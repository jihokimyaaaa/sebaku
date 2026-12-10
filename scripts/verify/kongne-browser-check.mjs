import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../../', import.meta.url));

function resolveBrowserExecutable() {
  const candidates = [
    process.env.BROWSER_PATH,
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error('Headless Chromium/Chrome/Edge executable not found. Set BROWSER_PATH to a browser binary.');
  }
  return found;
}

const directory = await mkdtemp(join(tmpdir(), 'kongne-ui-'));
const work = directory;
const profile = join(directory, 'edge');
const initial = 'browser-fixture-initial';
const password = 'browser-fixture-changed';
let app;
let edge;
let socket;
const runtimeErrors = [];

async function until(check, label, timeout = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await sleep(85);
  }
  throw new Error(`Timeout while checking ${label}`);
}

try {
  await mkdir(join(directory, 'images'));
  for (const name of ['server.js', 'package.json', 'order-mail.js', 'catalog.js', 'accounting.js', 'accounting-demo.js', 'index.html', 'app.js', 'styles.css', 'reference-overrides.css', 'favicon.svg', 'images/cookies.jpg', 'images/produce.jpg', 'images/silso.jpg', 'images/brand-logo.png']) {
    await copyFile(join(project, name), join(directory, name));
  }
  const mock = join(directory, 'node_modules', 'nodemailer');
  await mkdir(mock, { recursive: true });
  await writeFile(join(mock, 'package.json'), JSON.stringify({ type: 'module', exports: './index.js' }));
  await writeFile(join(mock, 'index.js'), "export default { createTransport: () => ({ sendMail: async () => ({ accepted: ['test@example.invalid'] }) }) };");
  app = spawn(process.execPath, ['server.js'], {
    cwd: directory, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env, PORT: '0', HOST: '127.0.0.1', NODE_ENV: 'development',
      BOOTSTRAP_ADMIN_ID: 'browser_admin', BOOTSTRAP_ADMIN_PASSWORD: initial,
      ORDER_SMTP_USER: 'fixture@example.invalid', ORDER_SMTP_PASSWORD: 'fixture-password',
    },
  });
  let appOutput = '';
  app.stdout.on('data', (chunk) => { appOutput += chunk; });
  app.stderr.on('data', (chunk) => { appOutput += chunk; });
  const origin = await until(() => appOutput.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0], 'server start');

  edge = spawn(resolveBrowserExecutable(), [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-background-networking',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let edgeOutput = '';
  edge.stderr.on('data', (chunk) => { edgeOutput = (edgeOutput + String(chunk)).slice(-2000); });
  let port;
  try {
    port = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0], 'Edge devtools port');
  } catch (error) {
    error.message += `\n${edgeOutput}`;
    throw error;
  }
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(({ type }) => type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const requests = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails);
    const pending = requests.get(message.id);
    if (pending) {
      requests.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    }
  });
  function cdp(method, params = {}) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      requests.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const response = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
    return response.result.value;
  }
  const waitFor = (expression, label, timeout) => until(() => evaluate(expression), label, timeout);
  const exists = (selector) => waitFor(`!!document.querySelector(${JSON.stringify(selector)})`, selector);
  const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const fill = (selector, value) => evaluate(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    field.value = ${JSON.stringify(value)};
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const visit = (hash) => evaluate(`location.hash = ${JSON.stringify(hash)}`);
  const read = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent || ''`);
  const selected = () => evaluate("Number(document.querySelector('.hero-dot[aria-current=true]').dataset.index)");
  const openMenus = () => evaluate("[...document.querySelectorAll('.nav-dropdown:not([hidden])')].map((menu) => menu.id)");
  const menuItems = (id) => evaluate(`[...document.querySelectorAll('#header-menu-${id} li')].map((row) => row.firstElementChild.firstChild.textContent.trim())`);
  const key = async (name, virtualCode) => {
    const params = { key: name, code: name, windowsVirtualKeyCode: virtualCode };
    const character = name === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {};
    await cdp('Input.dispatchKeyEvent', { ...params, ...character, type: 'keyDown' });
    await cdp('Input.dispatchKeyEvent', { ...params, type: 'keyUp' });
  };
  const noOverflow = async (label) => {
    const size = await evaluate('({ viewport: innerWidth, page: document.documentElement.scrollWidth })');
    assert.ok(size.page <= size.viewport + 1, `${label} overflows: ${JSON.stringify(size)}`);
  };

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: origin + '/' });
  await exists('.hero-dot');
  assert.equal(await evaluate("location.hash === '#home' && document.activeElement === document.body"), true);
  await noOverflow('desktop home');
  const motto = '학생의 손으로 만들고, 배움의 가치를 나눕니다';
  assert.equal(await read('.home-heading h1'), motto);
  assert.equal(await evaluate('document.querySelectorAll("main h1").length'), 1);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.hero-copy')).animationName"), 'carousel-enter');
  await evaluate("window.mottoNode = document.querySelector('.home-heading h1'); window.mottoTop = mottoNode.getBoundingClientRect().top");
  assert.equal(await evaluate("document.querySelectorAll('.hero-dot').length"), 5);
  const start = Date.now();
  await waitFor("document.querySelector('.hero-dot[aria-current=true]')?.dataset.index === '1'", '3.5 second advancement', 4800);
  assert.ok(Date.now() - start >= 2800, 'Banner advanced prematurely');
  await evaluate("document.querySelector('.hero-arrow-next').focus()");
  await click('.hero-arrow-next');
  assert.equal(await selected(), 2);
  assert.equal(await evaluate("document.activeElement.matches('.hero-arrow-next')"), true);
  await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))");
  assert.equal(await selected(), 1);
  await sleep(5500);
  assert.equal(await selected(), 1);
  await waitFor("document.querySelector('.hero-dot[aria-current=true]')?.dataset.index === '2'", 'resume after manual pause', 2600);
  await click('.hero-rotation');
  await sleep(3600);
  assert.equal(await selected(), 2);
  await click('.hero-dot[data-index="3"]');
  assert.equal(await selected(), 3);
  assert.equal(await evaluate("mottoNode === document.querySelector('.home-heading h1') && mottoTop === mottoNode.getBoundingClientRect().top"), true);
  console.log('PASS desktop: five centered slides, auto timing, keyboard focus, manual delay, pause');

  const desktopHeader = await evaluate(`(() => {
    const header = document.querySelector('.site-header').getBoundingClientRect();
    const logo = document.querySelector('.brand').getBoundingClientRect();
    const nav = document.querySelector('.main-nav').getBoundingClientRect();
    const actions = document.querySelector('.header-actions').getBoundingClientRect();
    return { height: header.height, leftGap: nav.left - logo.right, rightGap: actions.left - nav.right };
  })()`);
  assert.ok(desktopHeader.height < 68 && desktopHeader.leftGap <= 30 && desktopHeader.rightGap > 100, JSON.stringify(desktopHeader));
  await evaluate("document.querySelector('[data-menu=about]').focus()");
  assert.equal(await evaluate("document.activeElement.dataset.menu"), 'about');
  assert.deepEqual(await openMenus(), []);
  await key('Enter', 13);
  assert.deepEqual(await openMenus(), ['header-menu-about']);
  assert.deepEqual(await menuItems('about'), ['소개 전체 보기', '세바쿠', '낭만농부', '실소']);
  const anchored = await evaluate("(() => { const menu = document.querySelector('#header-menu-about').getBoundingClientRect(); const button = document.querySelector('[data-menu=about]').getBoundingClientRect(); return menu.top >= button.bottom && Math.abs(menu.left - button.left) <= 1; })()");
  assert.equal(anchored, true);
  await key('Tab', 9);
  assert.equal(await evaluate("document.activeElement.getAttribute('href')"), '#about');
  await key('Escape', 27);
  assert.deepEqual(await openMenus(), []);
  assert.equal(await evaluate("document.activeElement.dataset.menu"), 'about');
  await click('[data-menu=about]');
  await click('[data-menu=about]');
  assert.deepEqual(await openMenus(), []);
  await click('[data-menu=about]');
  await click('[data-menu=products]');
  assert.deepEqual(await openMenus(), ['header-menu-products']);
  assert.deepEqual(await menuItems('products'), ['상품 전체 보기', '세바쿠', '낭만농부', '실소']);
  await click('[data-menu=contact]');
  assert.deepEqual(await openMenus(), ['header-menu-contact']);
  assert.deepEqual(await menuItems('contact'), ['문의 페이지 보기', '학교 홈페이지', '새소식']);
  await click('.home-heading h1');
  assert.deepEqual(await openMenus(), []);
  await click('[data-menu=about]');
  await writeFile(join(work, 'kongne-desktop-menu-preview.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await click('#header-menu-about a[href="#about"]');
  await waitFor("location.hash === '#about' && document.querySelector('[data-menu=about]').getAttribute('aria-current') === 'page'", 'introduction navigation');
  await click('[data-menu=contact]');
  await click('#header-menu-contact a[href="#contact"]');
  await waitFor("location.hash === '#contact' && document.querySelector('[data-menu=contact]').getAttribute('aria-current') === 'page'", 'contact navigation');
  await click('.main-nav > a[href="#home"]');
  await exists('.home-heading h1');
  assert.deepEqual(await openMenus(), []);
  console.log('PASS desktop header: left grouped links, contact on right, one anchored dropdown, Enter/Tab/Escape, navigation and stable motto');

  await evaluate("document.querySelector('.workshop-grid').scrollIntoView({ block: 'center', behavior: 'instant' })");
  await waitFor("document.querySelectorAll('.workshop-grid img').length === 3 && [...document.querySelectorAll('.workshop-grid img')].every((img) => img.naturalWidth > 0) && document.querySelector('.brand-mark')?.naturalWidth > 0", 'workshop photographs and brand logo loaded');
  const workshopOverlay = await evaluate(`(() => {
    const card = document.querySelector('.workshop-card');
    const art = card.querySelector('.tile-art').getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const copy = card.querySelector('.photo-card-copy');
    const copyBox = copy.getBoundingClientRect();
    return {
      fullBleed: Math.abs(art.height - box.height) <= 1 && Math.abs(art.width - box.width) <= 1,
      textInPhoto: copyBox.top > art.top && copyBox.bottom <= art.bottom + 1,
      whiteText: getComputedStyle(copy.querySelector('h3')).color === 'rgb(255, 255, 255)',
      readableShadow: getComputedStyle(copy).textShadow !== 'none' && getComputedStyle(copy, '::before').backgroundImage.includes('gradient'),
    };
  })()`);
  assert.deepEqual(workshopOverlay, { fullBleed: true, textInPhoto: true, whiteText: true, readableShadow: true });
  const sources = await evaluate("[...document.querySelectorAll('.workshop-grid .workshop-card')].map((card) => [card.querySelector('h3').textContent, card.querySelector('img').getAttribute('src')])");
  assert.deepEqual(sources, [['세바쿠', 'images/cookies.jpg'], ['낭만농부', 'images/produce.jpg'], ['실소', 'images/silso.jpg']]);
  await writeFile(join(work, 'kongne-workshop-photo-preview.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await click('.workshop-card[href="#products?category=silso"]');
  await exists('.product-card .shop-photo-craft');
  assert.equal(await evaluate("document.querySelectorAll('.product-card').length"), 6);
  await visit('#products?category=farmer');
  await waitFor("document.querySelectorAll('.product-card').length === 2 && document.querySelector('.product-meta').textContent.includes('낭만농부')", 'farmer listing');
  assert.equal(await evaluate("document.querySelectorAll('.product-card-media svg').length"), 2);
  assert.equal(await evaluate("document.querySelectorAll('.product-card-media img').length"), 0);

  await visit('#products');
  await exists('#product-search');
  await waitFor("document.querySelectorAll('.product-card').length === 11", 'all products');
  const productCardChecks = await evaluate(`(() => {
    const card = document.querySelector('.product-card');
    card.scrollIntoView({ block: 'center', behavior: 'instant' });
    const media = card.querySelector('.product-card-media').getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const body = card.querySelector('.product-card-body');
    const bodyBox = body.getBoundingClientRect();
    const quickAdd = card.querySelector('.quick-add');
    const hitBox = quickAdd.getBoundingClientRect();
    const hit = document.elementFromPoint(hitBox.left + hitBox.width / 2, hitBox.top + hitBox.height / 2);
    return {
      mediaWidthMatches: Math.abs(media.width - box.width) <= 3,
      splitBelowMedia: bodyBox.top >= media.bottom - 1 && bodyBox.bottom <= box.bottom + 1,
      darkInkTitle: getComputedStyle(body.querySelector('h3')).color === 'rgb(31, 36, 32)',
      cartHit: hit?.closest('.quick-add') === quickAdd,
    };
  })()`);
  assert.deepEqual(productCardChecks, { mediaWidthMatches: true, splitBelowMedia: true, darkInkTitle: true, cartHit: true });
  const cookieLink = '.product-card-link[href="#product/sebaku-walnut-choco"]';
  await click(cookieLink);
  await exists('.detail-art .shop-photo-cookie');
  assert.match(await read('.detail-visual figcaption'), /대표 사진/);
  await visit('#products');
  await exists('#product-search');
  await fill('#product-search', '쿠키');
  const searchCount = await evaluate("document.querySelectorAll('.product-card').length");
  assert.equal(searchCount, 3);
  await click('.quick-add');
  assert.equal(await evaluate("document.querySelector('#product-search').value"), '쿠키');
  assert.equal(await evaluate("document.querySelectorAll('.product-card').length"), searchCount);
  assert.equal(await read('.cart-count'), '1');
  await click('.skip-link');
  assert.equal(await evaluate("document.activeElement.id"), 'main-content');
  assert.equal(await evaluate('location.hash'), '#products');
  await fill('#product-search', '없는 검색어');
  assert.match(await read('.empty-state'), /상품을 찾지 못했어요/);
  await visit('#product/%');
  await exists('.hero-wrap');
  console.log('PASS desktop: product search, add-to-cart keeps filters, empty state, skip link, malformed hash');

  await cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await cdp('Page.navigate', { url: origin + '/index.html#home' });
  await cdp('Page.reload');
  await exists('.hero-rotation');
  await noOverflow('mobile home');
  assert.equal(await read('.hero-rotation'), '배너 재생');
  const alignment = await evaluate("(() => { const hero = document.querySelector('.hero').getBoundingClientRect(); const dots = document.querySelector('.hero-dots').getBoundingClientRect(); const next = document.querySelector('.hero-arrow-next').getBoundingClientRect(); return { center: Math.abs((hero.left + hero.right - dots.left - dots.right) / 2), arrowOutside: next.left >= hero.right }; })()");
  assert.ok(alignment.center < 2, JSON.stringify(alignment));
  assert.equal(alignment.arrowOutside, true);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await noOverflow('320px home');
  assert.equal(await read('.home-heading h1'), motto);
  const wraps = await evaluate("(() => { const h = document.querySelector('.home-heading h1'); const range = document.createRange(); range.selectNodeContents(h); return range.getClientRects().length >= 2 && h.scrollWidth <= h.clientWidth + 1; })()");
  assert.equal(wraps, true);
  const dots = await evaluate("(() => { const dot = document.querySelector('.hero-dot').getBoundingClientRect(); const dots = document.querySelector('.hero-dots').getBoundingClientRect(); const pause = document.querySelector('.hero-rotation').getBoundingClientRect(); return { target: dot.width, overlaps: dots.right > pause.left }; })()");
  assert.ok(dots.target >= 24 && !dots.overlaps, JSON.stringify(dots));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await click('.menu-toggle');
  assert.equal(await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"), 'true');
  assert.deepEqual(await openMenus(), []);
  await click('[data-menu=about]');
  assert.deepEqual(await openMenus(), ['header-menu-about']);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#header-menu-about')).position"), 'static');
  await click('[data-menu=products]');
  assert.deepEqual(await openMenus(), ['header-menu-products']);
  await writeFile(join(work, 'kongne-mobile-menu-preview.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await click('[data-menu=contact]');
  assert.deepEqual(await openMenus(), ['header-menu-contact']);
  assert.equal(await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"), 'false');
  assert.equal(await evaluate("(() => { const menu = document.querySelector('#header-menu-contact').getBoundingClientRect(); const button = document.querySelector('[data-menu=contact]').getBoundingClientRect(); return menu.top >= button.bottom && menu.left >= 0 && menu.right <= innerWidth + 1; })()"), true);
  await click('#header-menu-contact a[href="#contact"]');
  await waitFor("location.hash === '#contact' && document.querySelector('[data-menu=contact]').getAttribute('aria-current') === 'page'", 'mobile contact page');
  await click('.menu-toggle');
  await click('[data-menu=products]');
  assert.deepEqual(await openMenus(), ['header-menu-products']);
  await evaluate("document.querySelector('#header-menu-products a').focus()");
  assert.equal(await evaluate("document.activeElement.closest('#header-menu-products') !== null"), true);
  await key('Escape', 27);
  assert.deepEqual(await openMenus(), []);
  const mobileFocus = await evaluate("({ menu: document.activeElement.dataset.menu, active: document.activeElement.tagName, className: document.activeElement.className, mobileOpen: document.querySelector('.menu-toggle').getAttribute('aria-expanded') })");
  assert.equal(mobileFocus.menu, 'products', JSON.stringify(mobileFocus));
  await key('Escape', 27);
  assert.equal(await evaluate("document.activeElement.matches('.menu-toggle')"), true);
  await click('.menu-toggle');
  await click('[data-menu=products]');
  await click('#header-menu-products a[href="#products"]');
  await exists('#product-search');
  await noOverflow('mobile products');
  console.log('PASS mobile header: inline selected submenus, contact dropdown and page, two-stage Escape, wrapping motto');
  await evaluate("document.querySelector('.product-grid').scrollIntoView({ block: 'start', behavior: 'instant' })");
  await waitFor("document.querySelector('.product-card .shop-photo-cookie')?.naturalWidth > 0", 'mobile product photo loaded');
  await writeFile(join(work, 'kongne-product-photo-mobile-preview.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await visit('#cart');
  await exists('.cart-item');
  await noOverflow('mobile cart');
  await click('.cart-item [data-delta="1"]');
  assert.match(await read('.cart-item .quantity-control'), /2/);
  await click('a[href="#checkout"]');
  await exists('#shipping-address');
  await fill('#shipping-address', '테스트 가상 주소');
  await fill('#shipping-detail', '예시 동호수');
  const id = await evaluate("JSON.parse(localStorage.getItem('kongne-demo-cart-v1'))[0].id");

  let cookie = '';
  let csrf = '';
  async function adminRequest(path, body) {
    const response = await fetch(origin + path, { method: body ? 'POST' : 'GET', headers: {
      'content-type': 'application/json', 'x-csrf-token': csrf, cookie,
    }, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json();
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    csrf = data.csrfToken ?? csrf;
    return { ok: response.ok, data };
  }
  assert.equal((await adminRequest('/api/auth/login', { username: 'browser_admin', password: initial })).ok, true);
  assert.equal((await adminRequest('/api/auth/change-password', { currentPassword: initial, newPassword: password })).ok, true);
  const { products } = (await adminRequest('/api/admin/products')).data;
  const product = products.find((entry) => entry.id === id);
  assert.equal((await adminRequest('/api/admin/products', { ...product, price: product.price + 1000, previousStock: product.stock })).ok, true);
  await click('.checkout-form button[type=submit]');
  await waitFor("document.querySelector('.form-error')?.textContent.includes('가격이 변경')", 'visible quote conflict');
  assert.equal(await evaluate("document.querySelector('#shipping-address').value"), '테스트 가상 주소');
  assert.match(await read('.summary-total'), /12,000원/);
  await noOverflow('mobile checkout');
  await click('.checkout-form button[type=submit]');
  await exists('#receipt-link');
  assert.match(await read('#receipt'), /접수됨/);
  assert.doesNotMatch(await read('#receipt'), /테스트 가상 주소|예시 동호수/);
  await noOverflow('mobile receipt');
  const receipt = await evaluate('location.href');
  await cdp('Page.reload');
  await exists('#receipt-link');
  assert.match(await read('#receipt'), /12,000원/);
  await writeFile(join(work, 'kongne-receipt-mobile-qa.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log('PASS mobile: stable header and carousel geometry, reduced motion, cart quantities, changed price with address preserved, receipt after reload');

  await visit('#login');
  await exists('#auth-username');
  await fill('#auth-username', 'browser_admin');
  await fill('#auth-password', password);
  await click('form[data-form=auth] button[type=submit]');
  await exists('.dashboard-tabs');
  assert.match(await read('.main-nav'), /회계/);
  await click('.dashboard-tabs [href="#manage?tab=orders"]');
  await exists('[data-status=preparing]');
  assert.match(await read('.order-row'), /테스트 가상 주소/);
  await click('[data-status=preparing]');
  await exists('[data-status=completed]');
  await noOverflow('mobile admin order');
  await click('[data-status=completed]');
  await waitFor("document.querySelector('.order-status')?.textContent === '처리 완료'", 'completed status on dashboard');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await noOverflow('320px signed-in header');
  const mobileTargets = await evaluate(`(() => {
    const controls = [...document.querySelectorAll('.header-actions a, .header-actions button')].filter((item) => item.getClientRects().length && !item.closest('[hidden]'));
    const rectangles = controls.map((item) => item.getBoundingClientRect());
    const logo = document.querySelector('.brand').getBoundingClientRect();
    return rectangles.length === 4 && rectangles[0].left >= logo.right
      && rectangles.every((box, i) => box.height >= 44 && box.width >= 44 && box.right <= innerWidth + 1 && (!i || box.left >= rectangles[i - 1].right));
  })()`);
  assert.equal(mobileTargets, true);
  await click('.menu-toggle');
  assert.equal(await evaluate("!!document.querySelector('.mobile-logout').getClientRects().length"), true);
  await click('.mobile-logout');
  await waitFor("location.hash === '#home' && !document.querySelector('.logout-button')", 'admin logout');
  await cdp('Page.navigate', { url: receipt });
  await exists('#receipt-link');
  assert.match(await read('#receipt'), /처리 완료/);
  await visit('#manage?tab=sales');
  await waitFor("document.querySelector('main')?.textContent.includes('관리자 로그인이 필요')", 'logged out sales guard');
  assert.doesNotMatch(await read('.main-nav'), /회계/);
  console.log('PASS mobile: authorized order updates, customer status refresh, logged out sales guard');
  await visit('#login');
  await exists('[data-mode=signup]');
  await click('[data-mode=signup]');
  await fill('#auth-username', 'buyer_qa');
  await fill('#auth-password', 'buyer-qa-test-password');
  await click('form[data-form=auth] button[type=submit]');
  await exists('#order-history .dashboard-empty');
  await visit('#products');
  await exists('.quick-add');
  await click('.quick-add');
  await visit('#checkout');
  await exists('#shipping-address');
  await fill('#shipping-address', '테스트 회원 주소');
  await click('.checkout-form button[type=submit]');
  await waitFor("document.querySelector('#receipt')?.textContent.includes('접수됨')", 'member checkout');
  assert.equal(await evaluate("location.hash.includes('?key=')"), false);
  await click('#receipt [href="#account"]');
  await exists('#order-history tbody tr');
  assert.equal(await evaluate("document.querySelectorAll('#order-history tbody tr').length"), 1);
  assert.doesNotMatch(await read('.main-nav'), /회계/);
  console.log('PASS mobile: member signup, checkout, one owned order in history, no admin navigation');
  console.log('PASS imagery: exact workshop mapping, full-bleed product copy, quick-add hit target, and mobile rendering');
  assert.deepEqual(runtimeErrors, []);
  console.log('PASS no unhandled browser exceptions');

  await Promise.race([cdp('Browser.close'), sleep(1000)]);
} finally {
  socket?.close();
  edge?.kill();
  app?.kill();
  await sleep(400);
  await rm(directory, { recursive: true, force: true, maxRetries: 4 }).catch(() => {});
}
