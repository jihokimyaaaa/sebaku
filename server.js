import { createServer } from 'node:http';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isCalendarDay, isTestOrder, koreaDay, salesReport, transactionStates } from './accounting.js';
import { demoTransactions } from './accounting-demo.js';
import { migrateCatalog, WORKSHOPS } from './catalog.js';
import { createOrderMailer } from './order-mail.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const LOCAL_INSTANCE = createHash('sha256').update(realpathSync(ROOT)).digest('hex');
const IS_PROD = process.env.NODE_ENV === 'production';
const ACCOUNTING_DEMO = process.argv.includes('--accounting-demo');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || (ACCOUNTING_DEMO ? 4174 : 4173));
if (ACCOUNTING_DEMO && (IS_PROD || HOST !== '127.0.0.1' || PORT === 4173)) {
  throw new Error('회계 데모는 개발 환경의 127.0.0.1에서 별도 포트로 실행해 주세요.');
}
const DATA_DIR = join(ROOT, 'data', ACCOUNTING_DEMO ? 'accounting-demo' : '');
const DATA_FILE = join(DATA_DIR, 'store.json');
const LOCAL_RUN_ID = !ACCOUNTING_DEMO && !IS_PROD && HOST === '127.0.0.1' && PORT === 4173 ? randomBytes(16).toString('hex') : null;
const COOKIE_NAME = ACCOUNTING_DEMO ? 'kongne_accounting_demo_session' : 'kongne_session';
const SESSION_TTL = 8 * 60 * 60 * 1000;
const sessions = new Map();
const loginAttempts = new Map();
const orderMailer = ACCOUNTING_DEMO ? null : await createOrderMailer();
const sendingOrders = new Set();
let stopping = false;
let activeRequests = 0;

const seedBanners = [
  { label: '콩네상점 소개', title: '학생이 계획하고, 손으로 만들며 배웁니다', copy: '상품 기획부터 제작과 판매까지, 일의 가치와 자립의 힘을 경험합니다.', cta: '소개 보기', href: '#about', external: '' },
  { label: '작업장에서 온 상품', title: '배움이 담긴 상품을 만나보세요', copy: '세바쿠, 낭만농부, 실소의 손길이 담긴 상품을 둘러보세요.', cta: '상품 보기', href: '#products', external: '' },
  { label: '샬롬자유학교 홈페이지', title: '학교의 배움과 소식을 더 알아보세요', copy: '샬롬자유학교의 공식 홈페이지로 연결합니다.', cta: '학교 홈페이지', href: '', external: 'school' },
  { label: '행사와 새소식', title: '함께 만들어가는 학교 장터 이야기', copy: '콩네상점 행사와 배움의 소식을 확인하세요.', cta: '행사 안내', href: '#news', external: '' },
  { label: '샬롬자유학교 인스타그램', title: '콩네상점의 소식을 계속 만나보세요', copy: '샬롬자유학교의 공식 인스타그램으로 연결합니다.', cta: '인스타그램', href: '', external: 'instagram' },
];

function initialStore() {
  return {
    products: [],
    users: [],
    orders: [],
    content: {
      aboutIntro: '콩네상점은 학생들이 상품을 기획하고, 손으로 만들고, 판매와 홍보, 수익금 관리까지 경험하며 자립과 노동의 가치를 배우는 교육 프로그램입니다.',
      events: [
        { title: '꿈을꾸시게', label: '축제형 마켓', description: '학생들이 직접 만든 물품을 소개하고 공연과 배움을 나누는 학생 주도의 장터입니다. 운영 일정과 내용은 해마다 달라집니다.' },
        { title: '꿈백화점', label: '일일 카페 판매', description: '일일 카페에서 작업장 상품을 소개하고 판매를 경험합니다.' },
        { title: '교육공유회', label: '교육과정 나눔', description: '학교의 교육과정과 한 해의 진행 사항을 나누는 자리에서 작업장 상품을 소개합니다.' },
      ],
      banners: seedBanners,
      links: { school: '', instagram: '' },
      payment: { provider: 'demo', mode: 'test' },
    },
    auditLogs: [],
  };
}

const store = initialStore();
if (existsSync(DATA_FILE)) {
  const saved = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
  if (Boolean(saved.accountingDemo) !== ACCOUNTING_DEMO) throw new Error('회계 데모와 일반 실행은 각자의 저장 파일을 사용해야 합니다.');
  Object.assign(store, saved);
}
if (ACCOUNTING_DEMO) {
  store.accountingDemo = true;
  if (!store.users.some((user) => user.role === 'admin') && !process.env.BOOTSTRAP_ADMIN_PASSWORD) {
    throw new Error('최초 회계 데모 실행 전에 BOOTSTRAP_ADMIN_PASSWORD를 설정해 주세요.');
  }
  if (!store.users.some((user) => user.username === 'aaa123') && !process.env.DEMO_CUSTOMER_PASSWORD) {
    throw new Error('최초 회계 데모 실행 전에 DEMO_CUSTOMER_PASSWORD를 설정해 주세요.');
  }
}
mkdirSync(DATA_DIR, { recursive: true });
if (!Array.isArray(store.products)) store.products = [];
if (!store.content.banners?.length) store.content.banners = seedBanners;

function persist() {
  const temp = `${DATA_FILE}.tmp`;
  writeFileSync(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  renameSync(temp, DATA_FILE);
}
function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 64).toString('hex') };
}
function passwordMatches(password, user) {
  const candidate = Buffer.from(hashPassword(password, user.salt).hash, 'hex');
  const expected = Buffer.from(user.passwordHash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}
function createUser(username, password, role, mustChangePassword = false) {
  const { salt, hash } = hashPassword(password);
  return {
    id: randomBytes(12).toString('hex'), username, role, salt, passwordHash: hash,
    mustChangePassword, createdAt: new Date().toISOString(),
  };
}
function addAudit(action, actor, target, before, after) {
  store.auditLogs.push({ id: randomBytes(12).toString('hex'), action, actor: actor?.username || 'system', target, before, after, at: new Date().toISOString() });
  if (store.auditLogs.length > 3000) store.auditLogs.splice(0, store.auditLogs.length - 3000);
}
function seedAdmin() {
  if (store.users.some((user) => user.role === 'admin')) return;
  const username = ACCOUNTING_DEMO ? 'cucuco21' : process.env.BOOTSTRAP_ADMIN_ID || '';
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
  if (!username || !password) {
    console.error('No admin exists yet. Set BOOTSTRAP_ADMIN_ID and BOOTSTRAP_ADMIN_PASSWORD before first start.');
    return;
  }
  if (!/^[A-Za-z0-9_]{4,24}$/.test(username) || (IS_PROD && password.length < 12)) {
    console.error('Invalid bootstrap admin credentials. Use a 4–24 character username and a 12+ character production password.');
    return;
  }
  store.users.push(createUser(username, password, 'admin', true));
  persist();
  console.log(`Initial admin ${username} created. Change its password on first login.`);
}
function seedAccountingDemo() {
  if (store.users.some((user) => user.username === 'aaa123')) return false;
  const customer = { ...createUser('aaa123', process.env.DEMO_CUSTOMER_PASSWORD, 'customer'), demoOnly: true };
  const other = { ...createUser('demo_buyer', randomBytes(24).toString('base64url'), 'customer'), demoOnly: true };
  const orders = demoTransactions(store.products, customer.id, other.id);
  store.users.push(customer, other);
  store.orders.push(...orders);
  return true;
}
function send(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(body);
}
function cookieSession(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!match) return null;
  const session = sessions.get(match.slice(COOKIE_NAME.length + 1));
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(match.slice(COOKIE_NAME.length + 1));
    return null;
  }
  return session;
}
function currentUser(session) { return store.users.find((user) => user.id === session?.userId) || null; }
function publicUser(user) { return user ? { id: user.id, username: user.username, role: user.role, mustChangePassword: Boolean(user.mustChangePassword) } : null; }
function setSession(res, user) {
  const id = randomBytes(32).toString('base64url');
  const session = { userId: user?.id || null, csrf: randomBytes(24).toString('base64url'), expiresAt: Date.now() + SESSION_TTL };
  sessions.set(id, session);
  res.setHeader('set-cookie', `${COOKIE_NAME}=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL / 1000}${IS_PROD ? '; Secure' : ''}`);
  return session;
}
function requireCsrf(req, res, session) {
  if (!session || req.headers['x-csrf-token'] !== session.csrf) { send(res, 403, { error: '요청을 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' }); return false; }
  return true;
}
function requireAdmin(req, res, session, { allowPasswordChange = false } = {}) {
  const user = currentUser(session);
  if (!user || user.role !== 'admin') { send(res, 403, { error: '관리자 권한이 필요합니다.' }); return null; }
  if (user.mustChangePassword && !allowPasswordChange) { send(res, 403, { error: '관리자 비밀번호를 먼저 변경해 주세요.', code: 'PASSWORD_CHANGE_REQUIRED' }); return null; }
  return user;
}
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw Object.assign(new Error('요청이 너무 큽니다.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  }
  catch { throw Object.assign(new Error('JSON 요청을 읽을 수 없습니다.'), { status: 400 }); }
}
function rateLimited(key, limit = 10) {
  const now = Date.now();
  const entry = loginAttempts.get(key) || { count: 0, until: now + 10 * 60 * 1000 };
  if (entry.until < now) { entry.count = 0; entry.until = now + 10 * 60 * 1000; }
  entry.count += 1;
  loginAttempts.set(key, entry);
  return entry.count > limit;
}
function validText(value, max, label, required = false) {
  const result = String(value ?? '').trim();
  if ((required && !result) || result.length > max) throw Object.assign(new Error(`${label} 입력을 확인해 주세요.`), { status: 400 });
  return result;
}
function optionalInteger(value, label) {
  const input = typeof value === 'string' ? value.trim() : value;
  if (input == null || input === '') return null;
  const amount = typeof input === 'string' && /^\d+$/.test(input) ? Number(input) : input;
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw Object.assign(new Error(`${label}은 0 이상의 정수로 입력해 주세요.`), { status: 400 });
  }
  return amount;
}
function isVisible(product) { return product.active !== false && !product.archivedAt; }
function publicProduct({ costPrice, archivedAt, ...product }) { return product; }

function saveProduct(admin, product, previous, action) {
  const previousProducts = store.products;
  const previousAudit = store.auditLogs.slice();
  store.products = previous
    ? store.products.map((entry) => entry.id === product.id ? product : entry)
    : [product, ...store.products];
  addAudit(action, admin, product.id, previous ?? null, product);
  try {
    persist();
  } catch (error) {
    store.products = previousProducts;
    store.auditLogs = previousAudit;
    throw error;
  }
}

function addressLine(value, max, label, required = false) {
  if ((value != null && typeof value !== 'string') || /[\u0000-\u001f\u007f]/.test(value ?? '')) {
    throw Object.assign(new Error(`${label} 입력을 확인해 주세요.`), { status: 400 });
  }
  return validText(value, max, label, required);
}

function saveNewOrder(order, buyer) {
  const previousProducts = store.products;
  const previousAudit = store.auditLogs.slice();
  if (order.stockReserved) changeOrderStock(order, -1);
  store.orders.push(order);
  addAudit(order.source === 'demo' ? 'demo-order-created' : 'order-requested', buyer, order.id, null, { total: order.total, status: order.status });
  try {
    persist();
  } catch (error) {
    store.orders.pop();
    store.products = previousProducts;
    store.auditLogs = previousAudit;
    throw error;
  }
}

function changeOrderStock(order, direction) {
  const quantities = new Map(order.lines.map((line) => [line.productId, line.qty]));
  store.products = store.products.map((product) => {
    const qty = quantities.get(product.id);
    if (!qty || !Number.isSafeInteger(product.stock)) return product;
    const stock = product.stock + direction * qty;
    if (!Number.isSafeInteger(stock) || stock < 0) {
      throw Object.assign(new Error('상품 재고를 다시 확인해 주세요.'), { status: 409 });
    }
    return { ...product, stock };
  });
}

const orderTransitions = {
  requested: ['preparing', 'cancelled'],
  preparing: ['completed', 'cancelled'],
};

function updateOrderStatus(order, status, admin) {
  const previousProducts = store.products;
  const previousAudit = store.auditLogs.slice();
  const before = { status: order.status, stockReserved: order.stockReserved };
  try {
    if (status === 'cancelled' && order.stockReserved) {
      changeOrderStock(order, 1);
      order.stockReserved = false;
    }
    order.status = status;
    addAudit('order-status-updated', admin, order.id, before, { status: order.status, stockReserved: order.stockReserved });
    persist();
  } catch (error) {
    Object.assign(order, before);
    store.products = previousProducts;
    store.auditLogs = previousAudit;
    throw error;
  }
}

async function deliverOrderEmail(order, actor) {
  if (order.emailStatus === 'sent' || sendingOrders.has(order.id)) return;
  sendingOrders.add(order.id);
  const previous = order.emailStatus;
  try {
    try {
      await orderMailer(order);
      order.emailStatus = 'sent';
      order.emailSentAt = new Date().toISOString();
    } catch (error) {
      order.emailStatus = 'failed';
      console.error(`주문 메일 발송 실패 (${order.id}):`, error.code || 'SMTP_ERROR');
    }
    addAudit('order-email-attempted', actor, order.id, { emailStatus: previous }, { emailStatus: order.emailStatus });
    persist();
  } finally {
    sendingOrders.delete(order.id);
  }
}

function buyerOrder(order) {
  const { id, createdAt, source, status, total, lines, paymentStatus, emailStatus } = order;
  return {
    id, createdAt, source, status, total, paymentStatus, emailStatus,
    ...transactionStates(order), demo: isTestOrder(order),
    lines: lines.map(({ productId, name, category, qty, unitPrice }) => ({ productId, name, category, qty, unitPrice })),
  };
}
function transactionOrder(order, username) {
  const name = typeof order.buyerName === 'string' ? order.buyerName.trim() : '';
  return { ...buyerOrder(order), buyerName: name || username || '비회원' };
}
function ordersByDate(a, b) { return Date.parse(b.createdAt) - Date.parse(a.createdAt); }

function sendOrderResult(res, status, order) {
  return send(res, status, {
    order: buyerOrder(order),
    payment: { mode: isTestOrder(order) ? 'demo' : 'unconfigured' },
  });
}
function validOrderKey(key) { return typeof key === 'string' && /^[a-f0-9]{32}$/.test(key); }
function guestOrderKey(key) { return createHash('sha256').update('guest-order:').update(key).digest(); }

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
}

const server = createServer(async (req, res) => {
  if (stopping && req.url !== '/api/health') {
    return send(res, 503, { error: '콩네상점 서버를 종료하고 있습니다.' }, { connection: 'close' });
  }
  activeRequests += 1;
  try {
    await handleRequest(req, res);
  } finally {
    activeRequests -= 1;
  }
});

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;
  const method = req.method || 'GET';
  const session = cookieSession(req);
  const user = currentUser(session);
  try {
    if (method === 'GET' && path === '/api/health') {
      return send(res, 200, {
        service: 'kongne-shop',
        instance: LOCAL_INSTANCE,
        runId: LOCAL_RUN_ID,
        orderEmailEnabled: Boolean(orderMailer),
        stopping,
      });
    }
    if (path.startsWith('/api/') && method !== 'GET' && !isSameOrigin(req)) return send(res, 403, { error: '허용되지 않은 출처입니다.' });
    if (method === 'GET' && path === '/api/session') {
      const currentSession = session || setSession(res, null);
      return send(res, 200, { user: publicUser(user), csrfToken: currentSession.csrf, accountingDemo: ACCOUNTING_DEMO });
    }
    if (method === 'GET' && path === '/api/products') return send(res, 200, { products: store.products.filter(isVisible).map(publicProduct) });
    if (method === 'GET' && path === '/api/content') return send(res, 200, { ...store.content, orderEmailEnabled: Boolean(orderMailer) });

    if (method === 'POST' && path === '/api/auth/signup') {
      const body = await readBody(req);
      if (rateLimited(`signup:${req.socket.remoteAddress || 'unknown'}`, 5)) return send(res, 429, { error: '회원가입 요청이 많습니다. 잠시 후 다시 시도해 주세요.' });
      const username = validText(body.username, 24, '아이디', true);
      const password = String(body.password || '');
      if (!/^[A-Za-z0-9_]{4,24}$/.test(username)) return send(res, 400, { error: '아이디는 영문·숫자·밑줄 4~24자로 입력해 주세요.' });
      if (password.length < 12 || password.length > 128) return send(res, 400, { error: '비밀번호는 12자 이상 128자 이하로 설정해 주세요.' });
      if (store.users.some((entry) => entry.username.toLowerCase() === username.toLowerCase())) return send(res, 409, { error: '이미 사용 중인 아이디입니다.' });
      const created = createUser(username, password, 'customer');
      store.users.push(created); persist();
      const nextSession = setSession(res, created);
      return send(res, 201, { user: publicUser(created), csrfToken: nextSession.csrf });
    }
    if (method === 'POST' && path === '/api/auth/login') {
      const body = await readBody(req);
      const username = validText(body.username, 100, '아이디', true);
      const key = `${req.socket.remoteAddress || 'unknown'}:${username.toLowerCase()}`;
      if (rateLimited(key)) return send(res, 429, { error: '로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.' });
      const found = store.users.find((entry) => entry.username.toLowerCase() === username.toLowerCase());
      if (!found || (!ACCOUNTING_DEMO && found.demoOnly) || !passwordMatches(String(body.password || ''), found)) {
        return send(res, 401, { error: '아이디 또는 비밀번호를 확인해 주세요.' });
      }
      loginAttempts.delete(key);
      const nextSession = setSession(res, found);
      return send(res, 200, { user: publicUser(found), csrfToken: nextSession.csrf });
    }
    if (method === 'POST' && path === '/api/auth/logout') {
      if (!requireCsrf(req, res, session)) return;
      const sid = (req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
      if (sid) sessions.delete(sid);
      return send(res, 200, { ok: true }, { 'set-cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${IS_PROD ? '; Secure' : ''}` });
    }
    if (method === 'POST' && path === '/api/auth/change-password') {
      if (!requireCsrf(req, res, session)) return;
      const admin = requireAdmin(req, res, session, { allowPasswordChange: true });
      if (!admin) return;
      const body = await readBody(req);
      const current = String(body.currentPassword || '');
      const next = String(body.newPassword || '');
      if (!passwordMatches(current, admin)) return send(res, 401, { error: '현재 비밀번호를 확인해 주세요.' });
      if (next.length < 12 || next.length > 128 || next === current) return send(res, 400, { error: '새 비밀번호는 현재 비밀번호와 다르게 12자 이상 입력해 주세요.' });
      const before = { mustChangePassword: admin.mustChangePassword };
      const credentials = hashPassword(next);
      Object.assign(admin, { salt: credentials.salt, passwordHash: credentials.hash, mustChangePassword: false });
      addAudit('admin-password-changed', admin, admin.id, before, { mustChangePassword: false }); persist();
      return send(res, 200, { user: publicUser(admin) });
    }
    if (method === 'GET' && path === '/api/orders/mine') {
      if (!user) return send(res, 401, { error: '내 주문을 확인하려면 로그인해 주세요.' });
      return send(res, 200, {
        orders: store.orders.filter((order) => order.buyerUserId === user.id).sort(ordersByDate).map((order) => transactionOrder(order, user.username)),
      });
    }
    if (method === 'POST' && path === '/api/orders/lookup') {
      if (!requireCsrf(req, res, session)) return;
      const { id, key } = await readBody(req);
      const order = typeof id === 'string' && store.orders.find((entry) => entry.id === id);
      const isOwner = order && user && order.buyerUserId === user.id;
      const hasGuestKey = order && !order.buyerUserId && validOrderKey(key) && order.guestKeyHash
        && timingSafeEqual(guestOrderKey(key), Buffer.from(order.guestKeyHash, 'hex'));
      if (!isOwner && !hasGuestKey) return send(res, 404, { error: '주문을 찾을 수 없습니다. 저장한 조회 링크나 주문한 계정을 확인해 주세요.' });
      return sendOrderResult(res, 200, order);
    }
    if (method === 'POST' && path === '/api/orders') {
      if (!requireCsrf(req, res, session)) return;
      const body = await readBody(req);
      if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 30) return send(res, 400, { error: '주문 상품을 확인해 주세요.' });
      if (body.mode != null && !['demo', 'email'].includes(body.mode)) return send(res, 400, { error: '주문 방식을 확인해 주세요.' });
      const emailOrder = body.mode === 'email';
      let requestKey;
      let shipping;
      if ((emailOrder || body.requestId != null) && !validOrderKey(body.requestId)) {
        return send(res, 400, { error: '주문서를 새로 열고 다시 시도해 주세요.' });
      }
      if (body.requestId) {
        requestKey = createHash('sha256').update(session.csrf).update(body.requestId).digest('hex');
        const saved = store.orders.find((order) => order.requestKey === requestKey);
        if (saved) return sendOrderResult(res, 200, saved);
      }
      if (emailOrder) {
        if (!orderMailer) return send(res, 503, { error: '현재 주문 메일을 설정 중입니다. 잠시 후 다시 시도해 주세요.' });
        shipping = {
          address: addressLine(body.address, 180, '배송 주소', true),
          detail: addressLine(body.addressDetail, 100, '상세 주소'),
        };
      }
      const lines = [];
      const productIds = new Set();
      for (const item of body.items) {
        const product = store.products.find((entry) => entry.id === item?.id && isVisible(entry));
        if (!product) return send(res, 409, { error: '판매 목록에서 내려간 상품이 있습니다. 장바구니를 확인해 주세요.' });
        if (productIds.has(product.id)) return send(res, 400, { error: '장바구니에 중복 상품이 있습니다.' });
        if (!Number.isSafeInteger(product.price) || product.price < 0) return send(res, 409, { error: '가격이 정해지지 않은 상품은 주문할 수 없습니다.' });
        if (emailOrder && !Number.isSafeInteger(item.unitPrice)) {
          return send(res, 400, { error: '주문가를 확인할 수 없습니다. 페이지를 새로고침해 주세요.' });
        }
        if (item.unitPrice != null && item.unitPrice !== product.price) {
          return send(res, 409, { error: '상품 가격이 변경됐습니다. 바뀐 금액을 확인한 뒤 다시 요청해 주세요.' });
        }
        const quantity = Number(item.qty);
        if (!Number.isSafeInteger(product.stock) || !Number.isInteger(quantity) || quantity < 1 || quantity > 999 || quantity > product.stock) {
          return send(res, 409, { error: '상품 재고를 다시 확인해 주세요.' });
        }
        productIds.add(product.id);
        lines.push({ productId: product.id, name: product.name, category: product.category, qty: quantity, unitPrice: product.price, unitCostSnapshot: product.costPrice == null ? null : Number(product.costPrice) });
      }
      const total = lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
      if (!Number.isSafeInteger(total)) return send(res, 400, { error: '주문 금액이 유효한 범위를 벗어났습니다.' });
      if (emailOrder && rateLimited(`order-email:${req.socket.remoteAddress || 'unknown'}`, 30)) {
        return send(res, 429, { error: '주문 요청이 많습니다. 잠시 후 다시 시도해 주세요.' });
      }
      const prefix = emailOrder ? 'ORDER' : 'DEMO';
      const order = {
        id: `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`,
        createdAt: new Date().toISOString(),
        lines,
        total,
        paymentMethod: emailOrder ? 'unconfigured' : 'virtual-account',
        paymentStatus: emailOrder ? 'unpaid' : 'demo-awaiting-provider',
        source: emailOrder ? 'email-order' : 'demo',
        buyerUserId: user?.id || null,
        status: emailOrder ? 'requested' : 'demo-requested',
      };
      if (requestKey) order.requestKey = requestKey;
      if (!user && body.requestId) order.guestKeyHash = guestOrderKey(body.requestId).toString('hex');
      if (emailOrder) Object.assign(order, { shipping, emailStatus: 'pending', stockReserved: true });
      saveNewOrder(order, user);
      if (emailOrder) await deliverOrderEmail(order, user);
      return sendOrderResult(res, 201, order);
    }

    if (path.startsWith('/api/admin/')) {
      if (!requireCsrf(req, res, session)) return;
      const admin = requireAdmin(req, res, session);
      if (!admin) return;
      if (method === 'GET' && path === '/api/admin/products') return send(res, 200, { products: store.products });
      if (method === 'GET' && path === '/api/admin/orders') {
        const orders = store.orders.map(({ requestKey, guestKeyHash, ...order }) => ({ ...order, ...transactionStates(order) }));
        return send(res, 200, { orders });
      }
      if (method === 'GET' && path === '/api/admin/transactions') {
        const from = url.searchParams.get('from') || '';
        const to = url.searchParams.get('to') || '';
        const status = url.searchParams.get('status') || '';
        if ((from && !isCalendarDay(from)) || (to && !isCalendarDay(to)) || (from && to && from > to)) {
          return send(res, 400, { error: '시작일과 종료일을 확인해 주세요.' });
        }
        const users = new Map(store.users.map((entry) => [entry.id, entry.username]));
        const orders = store.orders.filter((order) => {
          if (!from && !to) return true;
          if (!Number.isFinite(Date.parse(order.createdAt))) return false;
          const day = koreaDay(order.createdAt);
          return (!from || day >= from) && (!to || day <= to);
        }).sort(ordersByDate)
          .map((order) => transactionOrder(order, users.get(order.buyerUserId)))
          .filter((order) => !status || status === `payment:${order.paymentState}` || status === `order:${order.fulfillmentState}`);
        return send(res, 200, { orders });
      }
      const statusChange = method === 'PATCH' && path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
      if (statusChange) {
        const { status } = await readBody(req);
        const order = store.orders.find((entry) => entry.id === statusChange[1] && entry.source === 'email-order');
        if (!order) return send(res, 404, { error: '주문 요청을 찾을 수 없습니다.' });
        if (order.status === status) return sendOrderResult(res, 200, order);
        if (!Object.hasOwn(orderTransitions, order.status) || !orderTransitions[order.status].includes(status)) {
          return send(res, 409, { error: '현재 상태에서는 요청한 상태로 변경할 수 없습니다.' });
        }
        if (sendingOrders.has(order.id)) return send(res, 409, { error: '메일 발송이 끝난 뒤 상태를 변경해 주세요.' });
        updateOrderStatus(order, status, admin);
        return sendOrderResult(res, 200, order);
      }
      const resend = method === 'POST' && path.match(/^\/api\/admin\/orders\/([^/]+)\/email$/);
      if (resend) {
        if (!orderMailer) return send(res, 503, { error: '서버의 주문 메일 발신 설정을 확인해 주세요.' });
        const order = store.orders.find((entry) => entry.id === resend[1] && entry.source === 'email-order');
        if (!order) return send(res, 404, { error: '주문 요청을 찾을 수 없습니다.' });
        if (order.status === 'cancelled') return send(res, 409, { error: '취소한 주문의 메일은 다시 보낼 수 없습니다.' });
        if (sendingOrders.has(order.id)) return send(res, 409, { error: '이미 메일을 보내고 있습니다.' });
        await deliverOrderEmail(order, admin);
        return send(res, 200, { emailStatus: order.emailStatus });
      }
      if (method === 'GET' && path === '/api/admin/sales') {
        return send(res, 200, salesReport(store.orders, { demo: ACCOUNTING_DEMO }));
      }
      if (method === 'GET' && path === '/api/admin/audit') return send(res, 200, { entries: [...store.auditLogs].reverse().slice(0, 500) });
      if (method === 'GET' && path === '/api/admin/content') return send(res, 200, { content: store.content });
      if (method === 'PUT' && path === '/api/admin/content') {
        const body = await readBody(req);
        const before = JSON.parse(JSON.stringify(store.content));
        const aboutIntro = validText(body.aboutIntro, 2000, '소개글', true);
        if (!Array.isArray(body.banners) || body.banners.length !== 5) return send(res, 400, { error: '배너는 5개가 필요합니다.' });
        const banners = body.banners.map((banner, index) => ({
          label: validText(banner.label, 80, '배너 분류', true),
          title: validText(banner.title, 160, '배너 제목', true),
          copy: validText(banner.copy, 300, '배너 설명', true),
          cta: validText(banner.cta, 40, '버튼 문구', true),
          href: validText(banner.href, 300, '이동 경로'),
          external: ['school', 'instagram'].includes(banner.external) ? banner.external : '',
          active: banner.active !== false,
          order: Number.isInteger(Number(banner.order)) ? Math.max(0, Math.min(4, Number(banner.order))) : index,
        })).sort((a, b) => a.order - b.order);
        if (banners.some((banner) => banner.href && !/^#[A-Za-z0-9_/?=&%-]+$/.test(banner.href))) return send(res, 400, { error: '배너 내부 이동 경로는 사이트 내부 해시 링크만 허용합니다.' });
        if (!banners.some((banner) => banner.active)) return send(res, 400, { error: '배너를 하나 이상 표시해야 합니다.' });
        const events = Array.isArray(body.events) ? body.events.slice(0, 20).map((item) => ({ title: validText(item.title, 80, '행사 제목', true), label: validText(item.label, 80, '행사 분류'), description: validText(item.description, 600, '행사 설명') })) : store.content.events;
        const links = { school: '', instagram: '' };
        for (const key of Object.keys(links)) {
          const candidate = String(body.links?.[key] || '').trim();
          if (candidate && !/^https:\/\//i.test(candidate)) return send(res, 400, { error: '외부 링크는 https:// 주소만 사용할 수 있습니다.' });
          links[key] = candidate.slice(0, 500);
        }
        store.content = { ...store.content, aboutIntro, banners, events, links };
        addAudit('site-content-updated', admin, 'site-content', before, store.content); persist();
        return send(res, 200, { content: store.content });
      }
      if (method === 'POST' && path === '/api/admin/products') {
        const body = await readBody(req);
        if (typeof body?.category !== 'string' || !Object.hasOwn(WORKSHOPS, body.category)) {
          return send(res, 400, { error: '작업장을 선택해 주세요.' });
        }
        const workshop = WORKSHOPS[body.category];
        const id = body.id ? String(body.id) : `product-${randomBytes(8).toString('hex')}`;
        const existing = store.products.find((product) => product.id === id);
        if (body.id && !existing) return send(res, 404, { error: '상품을 찾을 수 없습니다.' });
        if (existing?.archivedAt) return send(res, 409, { error: '제거한 상품은 복구한 뒤 수정할 수 있습니다.' });
        if (existing && Object.hasOwn(body, 'previousStock') && optionalInteger(body.previousStock, '이전 재고') !== (existing.stock ?? null)) {
          return send(res, 409, { error: '상품 재고가 변경됐습니다. 상품 편집 화면을 새로 열어 확인해 주세요.', code: 'STOCK_UPDATED' });
        }
        const item = {
          ...existing,
          id,
          name: validText(body.name, 60, '상품명', true),
          category: body.category,
          categoryLabel: workshop.name,
          short: validText(body.short, 100, '구성 또는 짧은 설명'),
          description: validText(body.description, 500, '상품 설명'),
          story: validText(body.story, 300, '제작 이야기'),
          price: optionalInteger(body.price, '판매가'),
          costPrice: optionalInteger(body.costPrice, '원가'),
          stock: optionalInteger(body.stock, '재고'),
          art: existing?.category === body.category ? existing.art || workshop.art : workshop.art,
          active: typeof body.active === 'boolean' ? body.active : existing?.active !== false,
          sample: false,
        };
        saveProduct(admin, item, existing, existing ? 'product-updated' : 'product-created');
        return send(res, existing ? 200 : 201, { product: item });
      }
      const removal = method === 'DELETE' && path.match(/^\/api\/admin\/products\/([^/]+)$/);
      const restoration = method === 'POST' && path.match(/^\/api\/admin\/products\/([^/]+)\/restore$/);
      if (removal || restoration) {
        const id = decodeURIComponent((removal || restoration)[1]);
        const existing = store.products.find((product) => product.id === id);
        if (!existing) return send(res, 404, { error: '상품을 찾을 수 없습니다.' });
        if (Boolean(existing.archivedAt) === Boolean(removal)) return send(res, 200, { product: existing });
        const product = { ...existing, archivedAt: removal ? new Date().toISOString() : null };
        saveProduct(admin, product, existing, removal ? 'product-archived' : 'product-restored');
        return send(res, 200, { product });
      }
      return send(res, 404, { error: '관리자 API를 찾을 수 없습니다.' });
    }

    if (method === 'GET' && path === '/') {
      res.writeHead(302, { location: '/index.html' }); return res.end();
    }
    if (method === 'GET' && !path.startsWith('/api/')) {
      const requested = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1));
      const types = {
        'index.html': 'text/html; charset=utf-8',
        'app.js': 'text/javascript; charset=utf-8',
        'styles.css': 'text/css; charset=utf-8',
        'reference-overrides.css': 'text/css; charset=utf-8',
        'favicon.svg': 'image/svg+xml',
        'images/cookies.jpg': 'image/jpeg',
        'images/produce.jpg': 'image/jpeg',
        'images/silso.jpg': 'image/jpeg',
        'images/brand-logo.png': 'image/png',
      };
      if (!Object.hasOwn(types, requested)) return send(res, 404, { error: '파일을 찾을 수 없습니다.' });
      const filePath = join(ROOT, requested);
      if (!filePath.startsWith(ROOT)) return send(res, 403, { error: '접근할 수 없습니다.' });
      if (!existsSync(filePath)) return send(res, 404, { error: '파일을 찾을 수 없습니다.' });
      res.writeHead(200, { 'content-type': types[requested], 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
      return res.end(readFileSync(filePath));
    }
    send(res, 404, { error: '요청 경로를 찾을 수 없습니다.' });
  } catch (error) {
    console.error('Request failed:', error.message);
    send(res, error.status || 500, { error: error.status ? error.message : '서버에서 요청을 처리하지 못했습니다.' });
  }
}

function watchForLocalStop() {
  if (!LOCAL_RUN_ID) return;
  // Each run watches its own marker. Only a program with access to this data folder can ask it to stop.
  const requestedStop = join(DATA_DIR, `local-stop-${LOCAL_RUN_ID}`);
  const timer = setInterval(() => {
    if (!stopping && !existsSync(requestedStop)) return;
    stopping = true;
    if (activeRequests > 0) return;

    clearInterval(timer);
    server.close((error) => {
      if (error) {
        console.error('서버 종료를 확인하지 못했습니다:', error.code);
        return;
      }
      rmSync(requestedStop, { force: true });
      console.log('콩네상점 서버를 종료했습니다.');
    });
  }, 250);
  timer.unref();
}

server.listen(PORT, HOST, () => {
  const catalogChanged = migrateCatalog(store);
  const demoSeeded = ACCOUNTING_DEMO && seedAccountingDemo();
  if (catalogChanged || demoSeeded || !existsSync(DATA_FILE)) persist();
  seedAdmin();
  watchForLocalStop();
  console.log(`콩네상점 서버: http://${HOST}:${server.address().port}`);
});
