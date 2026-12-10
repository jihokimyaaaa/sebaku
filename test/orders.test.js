import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { koreaDay } from '../accounting.js';

const initialPassword = 'fixture-bootstrap-password';
const adminPassword = 'fixture-new-admin-password';
const newKey = () => randomBytes(16).toString('hex');

async function fixture(t, { mail = false, accountingDemo = false } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'kongne-test-'));
  const files = ['package.json', 'server.js', 'catalog.js', 'order-mail.js', 'accounting.js', 'accounting-demo.js', 'index.html', 'app.js'];
  const mailLog = join(directory, 'mail.jsonl');
  let child;
  let origin;

  async function start(demoMode = accountingDemo) {
    child = spawn(process.execPath, demoMode ? ['server.js', '--accounting-demo'] : ['server.js'], {
      cwd: directory, windowsHide: true,
      env: {
        ...process.env, NODE_ENV: 'development', HOST: '127.0.0.1', PORT: '0',
        BOOTSTRAP_ADMIN_ID: 'fixture_admin', BOOTSTRAP_ADMIN_PASSWORD: initialPassword,
        DEMO_CUSTOMER_PASSWORD: 'aaa123',
        ORDER_SMTP_USER: mail ? 'fixture@example.invalid' : '',
        ORDER_SMTP_PASSWORD: mail ? 'fixture-password' : '',
        FIXTURE_MAIL_LOG: mailLog,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    origin = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error(`Server failed to start\n${output}`)), 5000);
      child.once('error', (error) => { clearTimeout(timer); reject(error); });
      child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Server exited with ${code}\n${output}`)); });
      child.stderr.on('data', (chunk) => { output += chunk; });
      child.stdout.on('data', (chunk) => {
        output += chunk;
        const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (url) { clearTimeout(timer); resolve(url); }
      });
    });
  }

  async function stop() {
    if (!child?.pid || child.exitCode != null || child.signalCode != null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
  t.after(async () => {
    await stop();
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  });

  await Promise.all(files.map((name) => copyFile(new URL(`../${name}`, import.meta.url), join(directory, name))));
  if (mail) {
    // The fixture runs the real mail adapter with a local transport. It cannot send mail to anyone.
    const stub = join(directory, 'node_modules', 'nodemailer');
    await mkdir(stub, { recursive: true });
    await writeFile(join(stub, 'package.json'), JSON.stringify({ type: 'module', exports: './index.js' }));
    await writeFile(join(stub, 'index.js'), `
      import { appendFileSync } from 'node:fs';
      const failed = new Set();
      export default {
        createTransport: () => ({
          async sendMail(message) {
            await new Promise((resolve) => setTimeout(resolve, 30));
            appendFileSync(process.env.FIXTURE_MAIL_LOG, JSON.stringify(message) + '\\n');
            if (message.text.includes('테스트 주소 - 발송 오류') && !failed.has(message.subject)) {
              failed.add(message.subject);
              throw Object.assign(new Error('Fixture SMTP failure'), { code: 'FIXTURE_SMTP' });
            }
            return { accepted: [message.to] };
          },
        }),
      };
    `);
  }
  await start();

  async function client() {
    let cookie = '';
    let token = '';
    const request = async (path, { method = 'GET', body, headers = {} } = {}) => {
      const response = await fetch(origin + path, {
        method, body: body === undefined ? undefined : JSON.stringify(body),
        headers: {
          cookie, 'x-csrf-token': token,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      const data = await response.json();
      token = data.csrfToken ?? token;
      return { status: response.status, ...data };
    };
    await request('/api/session');
    return request;
  }
  return {
    client, fetch: (path) => fetch(origin + path),
    restart: async (demoMode) => { await stop(); await start(demoMode); },
    mails: async () => (await readFile(mailLog, 'utf8')).trim().split('\n').map(JSON.parse),
  };
}

const post = (request, path, body) => request(path, { method: 'POST', body });
const submitOrder = (request, body) => post(request, '/api/orders', body);
const lookup = (request, id, key) => post(request, '/api/orders/lookup', { id, key });
const tryStatus = (request, id, status) => request(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status } });

function assertReceiptSafe(order) {
  for (const field of ['shipping', 'requestKey', 'guestKeyHash', 'stockReserved', 'buyerUserId']) {
    assert.equal(Object.hasOwn(order, field), false);
  }
  assert.equal(Object.hasOwn(order.lines[0], 'unitCostSnapshot'), false);
}

test('test checkout leaves stock unchanged and the guest link works after restart', { timeout: 20_000 }, async (t) => {
  const app = await fixture(t);
  const guest = await app.client();
  assert.match(await (await app.fetch('/')).text(), /콩네상점/);
  assert.equal((await app.fetch('/app.js')).headers.get('cache-control'), 'no-cache');
  assert.equal((await guest('/api/orders/mine')).status, 401);
  const { products } = await guest('/api/products');
  assert.equal(products.length, 11);
  const product = products.find((entry) => entry.price != null);
  const requestId = newKey();
  const body = { mode: 'demo', requestId, address: '저장하지 않는 예시 주소', items: [{ id: product.id, qty: 2, unitPrice: product.price }] };
  assert.equal((await submitOrder(guest, { ...body, mode: 'email' })).status, 503);
  assert.equal((await submitOrder(guest, null)).status, 400);
  const result = await submitOrder(guest, body);
  assert.equal(result.status, 201);
  assert.equal(result.order.source, 'demo');
  assert.equal(result.order.total, product.price * 2);
  assertReceiptSafe(result.order);
  assert.equal((await submitOrder(guest, body)).order.id, result.order.id);
  assert.equal((await guest('/api/products')).products.find((entry) => entry.id === product.id).stock, product.stock);
  await app.restart();
  const other = await app.client();
  assert.equal((await lookup(other, result.order.id)).status, 404);
  assert.equal((await lookup(other, result.order.id, newKey())).status, 404);
  const receipt = await lookup(other, result.order.id, requestId);
  assert.equal(receipt.status, 200);
  assertReceiptSafe(receipt.order);
});

test('mail checkout protects stock, quotes, customer receipts and admin transitions', { timeout: 20_000 }, async (t) => {
  const app = await fixture(t, { mail: true });
  const customer = await app.client();
  const guest = await app.client();
  const admin = await app.client();
  const newUser = await post(customer, '/api/auth/signup', {
    username: 'fixture_customer', password: 'fixture-customer-password', role: 'admin',
  });
  assert.equal(newUser.user.role, 'customer');
  assert.equal((await post(admin, '/api/auth/login', { username: 'fixture_admin', password: initialPassword })).status, 200);
  assert.equal((await admin('/api/admin/orders')).code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await post(admin, '/api/auth/change-password', { currentPassword: initialPassword, newPassword: adminPassword })).status, 200);
  assert.equal((await customer('/api/admin/orders')).status, 403);

  const [product, otherProduct] = (await customer('/api/products')).products.filter((entry) => entry.price != null);
  const stock = async (id) => (await customer('/api/products')).products.find((entry) => entry.id === id).stock;
  const body = { mode: 'email', address: '테스트 주소 1', requestId: newKey(), items: [{ id: product.id, qty: 60, unitPrice: product.price }] };
  const stale = await submitOrder(customer, { ...body, items: [{ ...body.items[0], unitPrice: product.price + 1 }] });
  assert.equal(stale.status, 409);
  assert.equal(await stock(product.id), 100);
  const [first, second] = await Promise.all([submitOrder(customer, body), submitOrder(guest, { ...body, requestId: newKey() })]);
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);
  const { order } = first.status === 201 ? first : second;
  assertReceiptSafe(order);
  assert.equal(order.emailStatus, 'sent');
  assert.equal(await stock(product.id), 40);
  assert.equal((await app.mails()).length, 1);
  assert.match((await app.mails())[0].text, /테스트 주소 1/);
  const edited = await post(admin, '/api/admin/products', { ...product, previousStock: 100 });
  assert.equal(edited.code, 'STOCK_UPDATED');
  assert.equal((await tryStatus(customer, order.id, 'cancelled')).status, 403);
  assert.equal((await tryStatus(admin, order.id, 'completed')).status, 409);
  assert.equal((await tryStatus(admin, order.id, 'cancelled')).status, 200);
  assert.equal((await tryStatus(admin, order.id, 'cancelled')).status, 200);
  assert.equal(await stock(product.id), 100);
  assert.equal((await post(admin, `/api/admin/orders/${order.id}/email`)).status, 409);

  const retryBody = {
    ...body, requestId: newKey(), address: '테스트 주소 - 발송 오류',
    items: [{ id: otherProduct.id, qty: 1, unitPrice: otherProduct.price }],
  };
  const retryOrder = await submitOrder(customer, retryBody);
  assert.equal(retryOrder.status, 201);
  assert.equal(retryOrder.order.emailStatus, 'failed');
  const alreadySaved = await submitOrder(customer, retryBody);
  assert.equal(alreadySaved.order.id, retryOrder.order.id);
  assert.equal(await stock(otherProduct.id), 99);
  assert.equal((await lookup(guest, retryOrder.order.id, retryBody.requestId)).status, 404);
  assert.equal((await lookup(customer, retryOrder.order.id)).status, 200);
  assert.equal((await post(admin, `/api/admin/orders/${retryOrder.order.id}/email`)).emailStatus, 'sent');
  assert.equal((await post(admin, `/api/admin/orders/${retryOrder.order.id}/email`)).emailStatus, 'sent');
  assert.equal((await app.mails()).length, 3);
  assert.equal((await tryStatus(admin, retryOrder.order.id, 'preparing')).status, 200);
  assert.equal((await tryStatus(admin, retryOrder.order.id, 'completed')).status, 200);
  assert.equal((await admin('/api/admin/sales')).revenue, 0);
  const { orders } = await admin('/api/admin/orders');
  assert.equal(orders.length, 2);
  assert.ok(orders.every((entry) => entry.shipping && !Object.hasOwn(entry, 'guestKeyHash')));
  const { entries } = await admin('/api/admin/audit');
  assert.equal(entries.filter((entry) => entry.action === 'order-status-updated' && entry.target === order.id).length, 1);

  await app.restart();
  const returning = await app.client();
  assert.equal((await post(returning, '/api/auth/login', { username: 'fixture_customer', password: 'fixture-customer-password' })).status, 200);
  const history = (await returning('/api/orders/mine')).orders;
  assert.equal(history[0].id, retryOrder.order.id);
  assert.equal(history[0].status, 'completed');
  assertReceiptSafe(history[0]);
  assert.equal((await returning('/api/products')).products.find((entry) => entry.id === otherProduct.id).stock, 99);
  assert.equal((await post(returning, '/api/auth/logout')).status, 200);
  assert.equal((await returning('/api/orders/mine')).status, 401);
});

test('accounting demo exposes separate role views and leaves the regular data store isolated', { timeout: 20_000 }, async (t) => {
  const app = await fixture(t, { accountingDemo: true, mail: true });
  assert.equal((await (await app.fetch('/api/health')).json()).orderEmailEnabled, false);
  assert.match((await app.fetch('/api/session')).headers.get('set-cookie'), /^kongne_accounting_demo_session=/);
  const customer = await app.client();
  const admin = await app.client();
  const guest = await app.client();
  assert.equal((await guest('/api/orders/mine')).status, 401);
  assert.equal((await guest('/api/admin/transactions')).status, 403);
  assert.equal((await post(customer, '/api/auth/login', { username: 'aaa123', password: 'aaa123' })).user.role, 'customer');
  const own = (await customer('/api/orders/mine')).orders;
  assert.deepEqual(own.map(({ id, buyerName }) => [id, buyerName]), [
    ['DEMO-ACCOUNT-01', 'aaa123'], ['DEMO-ACCOUNT-02', 'aaa123'],
  ]);
  assert.ok(own.every((order) => order.demo));
  assert.equal(own[0].lines.length, 2);
  assert.equal((await lookup(customer, 'DEMO-ACCOUNT-03')).status, 404);
  assert.equal((await customer('/api/admin/sales')).status, 403);
  assert.equal((await customer('/api/admin/transactions')).status, 403);

  assert.equal((await post(admin, '/api/auth/login', { username: 'cucuco21', password: initialPassword })).user.role, 'admin');
  assert.equal((await admin('/api/admin/sales')).code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await post(admin, '/api/auth/change-password', { currentPassword: initialPassword, newPassword: adminPassword })).status, 200);
  const all = (await admin('/api/admin/transactions')).orders;
  assert.equal(all.length, 6);
  assert.ok(all.some((order) => order.buyerName === '비회원'));
  assert.ok(all.some((order) => order.buyerName === 'demo_buyer'));
  assert.ok(all.every((order) => !Object.hasOwn(order, 'shipping')));
  assert.ok(all.every((order, index) => index === 0 || order.createdAt <= all[index - 1].createdAt));
  const day = koreaDay(own[0].createdAt);
  const filtered = await admin(`/api/admin/transactions?from=${day}&to=${day}&status=payment%3Apaid`);
  assert.deepEqual(filtered.orders.map(({ id }) => id), ['DEMO-ACCOUNT-01']);
  assert.equal((await admin('/api/admin/transactions?from=2026-02-30')).status, 400);
  const report = await admin('/api/admin/sales');
  assert.equal(report.demo, true);
  assert.equal(report.periods.cumulative.total, 56000);
  assert.equal(report.periods.daily.points.find((point) => point.key === day).amount, 11000);

  await app.restart();
  const returning = await app.client();
  assert.equal((await post(returning, '/api/auth/login', { username: 'cucuco21', password: adminPassword })).status, 200);
  assert.equal((await returning('/api/admin/transactions')).orders.length, 6);
  await app.restart(false);
  const regular = await app.client();
  assert.equal((await regular('/api/session')).accountingDemo, false);
  assert.equal((await post(regular, '/api/auth/login', { username: 'aaa123', password: 'aaa123' })).status, 401);
  assert.equal((await post(regular, '/api/auth/signup', { username: 'aaa123', password: 'aaa123' })).status, 400);
  assert.equal((await post(regular, '/api/auth/login', { username: 'fixture_admin', password: initialPassword })).status, 200);
  assert.equal((await post(regular, '/api/auth/change-password', { currentPassword: initialPassword, newPassword: adminPassword })).status, 200);
  assert.deepEqual((await regular('/api/admin/transactions')).orders, []);
  assert.equal((await regular('/api/admin/sales')).revenue, 0);
});
