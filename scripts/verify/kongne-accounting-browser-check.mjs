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

const directory = await mkdtemp(join(tmpdir(), 'kongne-accounting-browser-'));
const work = directory;
const profile = join(directory, 'edge');
const initial = 'fixture-admin-initial-password';
const changed = 'fixture-admin-changed-password';
const backend = [];
const runtimeErrors = [];
let edge;
let socket;

async function until(check, label, timeout = 6500) {
  const limit = Date.now() + timeout;
  while (Date.now() < limit) {
    const result = await check();
    if (result) return result;
    await sleep(100);
  }
  throw new Error(`Timed out: ${label}`);
}

async function start(demo) {
  const app = spawn(process.execPath, demo ? ['server.js', '--accounting-demo'] : ['server.js'], {
    cwd: directory, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env, PORT: '0', HOST: '127.0.0.1', NODE_ENV: 'development', BOOTSTRAP_ADMIN_ID: 'cucuco21',
      BOOTSTRAP_ADMIN_PASSWORD: initial, DEMO_CUSTOMER_PASSWORD: 'aaa123', ORDER_SMTP_USER: '', ORDER_SMTP_PASSWORD: '',
    },
  });
  backend.push(app);
  let output = '';
  app.stdout.on('data', (chunk) => { output += chunk; });
  app.stderr.on('data', (chunk) => { output += chunk; });
  return until(() => {
    if (app.exitCode != null) throw new Error(output);
    return output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  }, 'server start');
}

try {
  await mkdir(join(directory, 'images'));
  const files = ['server.js', 'package.json', 'accounting.js', 'accounting-demo.js', 'order-mail.js', 'catalog.js', 'index.html', 'app.js', 'styles.css', 'reference-overrides.css', 'favicon.svg', 'images/brand-logo.png'];
  for (const name of files) await copyFile(join(project, name), join(directory, name));
  const origin = await start(true);
  edge = spawn(resolveBrowserExecutable(), [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-background-networking',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
  const port = await until(async () => {
    const contents = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    return contents.split('\n')[0];
  }, 'Edge development port');
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(({ type }) => type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') runtimeErrors.push(message.params.exceptionDetails);
    const request = pending.get(message.id);
    if (request) {
      pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
  });
  function cdp(method, params = {}) {
    const command = ++id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(command); reject(new Error(`CDP timeout: ${method}`)); }, 5000);
      pending.set(command, { resolve, reject, timer });
      socket.send(JSON.stringify({ id: command, method, params }));
    });
  }
  async function evaluate(expression) {
    const data = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (data.exceptionDetails) throw new Error(data.exceptionDetails.exception?.description || data.exceptionDetails.text);
    return data.result.value;
  }
  const waitFor = (code, label = code) => until(async () => {
    try { return await evaluate(code); }
    catch (error) {
      if (/context was destroyed|Cannot find default execution context/i.test(error.message)) return false;
      throw error;
    }
  }, label);
  const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const field = (selector, value) => evaluate(`document.querySelector(${JSON.stringify(selector)}).value = ${JSON.stringify(value)}`);
  const visit = (hash) => evaluate(`location.hash = ${JSON.stringify(hash)}`);
  const read = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent || ''`);
  const count = (selector) => evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
  const exists = (selector) => waitFor(`!!document.querySelector(${JSON.stringify(selector)})`, selector);
  const size = (width, height, mobile) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  const noOverflow = async (label) => assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true, label);
  const screenshot = async (file) => writeFile(join(work, file), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  const headings = async () => evaluate("[...document.querySelectorAll('.transaction-table th')].map((node) => node.textContent)");
  async function login(username, password) {
    await visit('#login');
    await exists('#auth-username');
    await field('#auth-username', username);
    await field('#auth-password', password);
    await click('form[data-form=auth] button[type=submit]');
  }
  async function changePassword() {
    await exists('#new-password');
    await field('#current-password', initial);
    await field('#new-password', changed);
    await click('form[data-form=change-password] button[type=submit]');
    await exists('.main-nav a[href="#manage?tab=sales"]');
  }

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await size(1440, 1080, false);
  await cdp('Page.navigate', { url: origin + '/#login' });
  await login('aaa123', 'aaa123');
  await exists('#order-history tbody tr');
  assert.equal(await read('.header-actions [href="#account"]'), '마이페이지');
  assert.match(await read('.demo-bar'), /회계 데모/);
  assert.deepEqual(await headings(), ['성함', '날짜', '상품', '금액', '상태']);
  assert.equal(await count('#order-history tbody tr'), 2);
  assert.equal(await count('.main-nav a[href="#manage?tab=sales"]'), 0);
  assert.doesNotMatch(await read('#order-history'), /demo_buyer|DEMO-ACCOUNT-03/);
  await click('#order-history tr:first-child details summary');
  await exists('#order-history details[open]');
  assert.match(await read('#order-history details[open]'), /호두초코쿠키.*× 1[\s\S]*나비 키링 × 1/);
  await click('#order-history details[open] .text-link');
  await exists('#receipt .transaction-status');
  assert.match(await read('#receipt'), /결제 완료/);
  await visit('#order/DEMO-ACCOUNT-03');
  await waitFor("document.querySelector('#receipt')?.textContent.includes('주문을 찾을 수 없습니다')", 'another member receipt blocked');
  await visit('#manage?tab=sales&view=revenue');
  await waitFor("document.querySelector('main')?.textContent.includes('관리자 로그인이 필요합니다')", 'member route denied');
  await visit('#account');
  await exists('#order-history tbody tr');
  await cdp('Page.reload');
  await exists('#order-history tbody tr');
  assert.equal(await count('#order-history tbody tr'), 2);
  await size(375, 850, true);
  await noOverflow('member table');
  assert.equal(await evaluate("document.querySelector('.transaction-table-wrap').scrollWidth > document.querySelector('.transaction-table-wrap').clientWidth"), true);
  await screenshot('kongne-member-transactions-mobile.png');
  console.log('PASS member: role navigation, table and quantities, refresh, direct access denied, narrow screen');

  await click('.logout-button');
  await waitFor("location.hash === '#home' && !document.querySelector('.logout-button')", 'logout');
  await visit('#manage?tab=sales');
  await waitFor("document.querySelector('main')?.textContent.includes('관리자 로그인이 필요합니다')", 'guest route denied');
  await login('cucuco21', initial);
  await changePassword();
  await visit('#manage?tab=sales');
  await exists('#accounting-results tbody tr');
  assert.deepEqual(await headings(), ['성함', '날짜', '상품', '금액', '상태']);
  assert.equal(await count('#accounting-results tbody tr'), 6);
  assert.match(await read('#accounting-results'), /demo_buyer/);
  assert.match(await read('#accounting-results'), /배송 완료/);
  await field('select[name=status]', 'order:cancelled');
  await click('form[data-form=transaction-filter] button');
  await exists('#accounting-results tbody tr');
  assert.equal(await count('#accounting-results tbody tr'), 2);
  await field('input[name=from]', '2001-01-01');
  await field('input[name=to]', '2001-02-28');
  await click('form[data-form=transaction-filter] button');
  await exists('#accounting-results .dashboard-empty');
  assert.match(await read('#accounting-results'), /조건에 해당하는 거래 내역이 없습니다/);
  await click('a[href="#manage?tab=sales&view=revenue"]');
  await exists('.sales-bar');
  assert.equal(await count('.sales-bar'), 30);
  assert.equal(await read('.sales-summary strong'), '11,000원');
  await click('.sales-bar[data-amount="-8,000원"]');
  assert.match(await read('.sales-selection'), /-8,000원/);
  for (const [period, amountLabel] of [['monthly', '이번 달 합계'], ['yearly', '올해 합계'], ['cumulative', '전체 합계']]) {
    const selector = `.accounting-periods [href$="period=${period}"]`;
    await click(selector);
    await exists('.sales-bar');
    assert.equal(await read('.sales-summary p'), amountLabel);
    assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).getAttribute('aria-current')`), 'page');
    await noOverflow(period);
    if (period === 'monthly') assert.equal(await count('.sales-bar'), 12);
    if (period === 'yearly') assert.ok(await count('.sales-bar') >= 2);
  }
  assert.equal(await read('.sales-summary strong'), '56,000원');
  await size(320, 760, true);
  await noOverflow('320px chart');
  assert.equal(await evaluate("document.querySelector('.sales-scroll').scrollWidth > document.querySelector('.sales-scroll').clientWidth"), true);
  await waitFor("(() => { const chart = document.querySelector('.sales-scroll').getBoundingClientRect(); const bar = document.querySelector('.sales-bar[aria-pressed=true]').getBoundingClientRect(); return bar.right <= chart.right + 1 && bar.left >= chart.left - 1; })()", 'selected bar remains visible after resize');
  await evaluate("document.querySelector('#accounting-results').scrollIntoView({ block: 'center', behavior: 'instant' })");
  await screenshot('kongne-accounting-mobile.png');
  await size(1440, 1080, false);
  await noOverflow('desktop chart');
  await evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
  await screenshot('kongne-accounting-desktop.png');
  await cdp('Page.reload');
  await exists('.sales-bar');
  assert.equal(await read('.sales-summary strong'), '56,000원');
  console.log('PASS admin: first login, six orders, filters and empty state, four charts, signed amounts, reload, mobile and desktop');

  const regular = await start(false);
  await cdp('Page.navigate', { url: regular + '/#login' });
  await login('cucuco21', initial);
  await changePassword();
  await visit('#manage?tab=sales&view=revenue');
  await exists('.sales-empty');
  assert.match(await read('.sales-empty'), /확정된 매출이 없습니다/);
  assert.equal(await count('.demo-bar'), 0);
  assert.equal(await count('.sales-bar'), 0);
  assert.deepEqual(runtimeErrors, []);
  console.log('PASS regular view: no demo records or chart values; no JavaScript exceptions');
  await cdp('Browser.close').catch(() => {});
} finally {
  socket?.close();
  edge?.kill();
  for (const app of backend) app.kill();
  await sleep(350);
  await rm(directory, { recursive: true, force: true, maxRetries: 4 }).catch(() => {});
}
