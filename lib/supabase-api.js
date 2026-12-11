import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { isCalendarDay, isTestOrder, koreaDay, salesReport, transactionStates } from '../accounting.js';
import { WORKSHOPS } from '../catalog.js';
import { createOrderMailer } from '../order-mail.js';

const CSRF_COOKIE = 'kongne_csrf';
const CSRF_MAX_AGE = 8 * 60 * 60;
const orderMailerPromise = createOrderMailer().catch(() => null);

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw Object.assign(new Error('Supabase 환경변수가 설정되지 않았습니다.'), { status: 500 });
  }
  return { url, key };
}

function isSecureRequest(req) {
  return process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https';
}

function appendSetCookie(res, cookieHeader) {
  const current = res.getHeader('set-cookie');
  if (!current) {
    res.setHeader('set-cookie', [cookieHeader]);
  } else if (Array.isArray(current)) {
    res.setHeader('set-cookie', [...current, cookieHeader]);
  } else {
    res.setHeader('set-cookie', [String(current), cookieHeader]);
  }
}

function createSupabaseForRequest(req, res) {
  const { url, key } = getSupabaseConfig();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return parseCookieHeader(req.headers.cookie ?? '').map(({ name, value }) => ({ name, value: value ?? '' }));
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          appendSetCookie(res, serializeCookieHeader(name, value, {
            ...options,
            path: options?.path || '/',
            httpOnly: options?.httpOnly ?? true,
            sameSite: options?.sameSite ?? 'lax',
            secure: options?.secure ?? isSecureRequest(req),
          }));
        }
      },
    },
  });
}

function send(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
  res.end(body);
}

function getCookieMap(req) {
  const map = new Map();
  for (const { name, value } of parseCookieHeader(req.headers.cookie ?? '')) {
    if (name) map.set(name, value ?? '');
  }
  return map;
}

function ensureCsrfToken(req, res) {
  const existing = getCookieMap(req).get(CSRF_COOKIE);
  if (existing && /^[a-f0-9]{48}$/.test(existing)) return existing;
  const token = randomBytes(24).toString('hex');
  appendSetCookie(res, serializeCookieHeader(CSRF_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureRequest(req),
    maxAge: CSRF_MAX_AGE,
  }));
  return token;
}

function requireCsrf(req, res) {
  const cookieToken = getCookieMap(req).get(CSRF_COOKIE) || '';
  const headerToken = String(req.headers['x-csrf-token'] || '');
  if (!/^[a-f0-9]{48}$/.test(cookieToken) || cookieToken.length !== headerToken.length) {
    send(res, 403, { error: '요청을 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' });
    return null;
  }
  if (!timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) {
    send(res, 403, { error: '요청을 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.' });
    return null;
  }
  return cookieToken;
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!host) return false;
  return origin === `https://${host}` || origin === `http://${host}`;
}

async function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        const parsed = JSON.parse(req.body || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
        return parsed;
      } catch {
        throw Object.assign(new Error('JSON 요청을 읽을 수 없습니다.'), { status: 400 });
      }
    }
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      return req.body;
    }
  }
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
  } catch {
    throw Object.assign(new Error('JSON 요청을 읽을 수 없습니다.'), { status: 400 });
  }
}

function validText(value, max, label, required = false) {
  const result = String(value ?? '').trim();
  if ((required && !result) || result.length > max) {
    throw Object.assign(new Error(`${label} 입력을 확인해 주세요.`), { status: 400 });
  }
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

function addressLine(value, max, label, required = false) {
  if ((value != null && typeof value !== 'string') || /[\u0000-\u001f\u007f]/.test(value ?? '')) {
    throw Object.assign(new Error(`${label} 입력을 확인해 주세요.`), { status: 400 });
  }
  return validText(value, max, label, required);
}

function validOrderKey(key) {
  return typeof key === 'string' && /^[a-f0-9]{32}$/.test(key);
}

function guestOrderKeyHash(key) {
  return createHash('sha256').update('guest-order:').update(key).digest('hex');
}

function toAuthEmail(usernameOrEmail) {
  const trimmed = String(usernameOrEmail || '').trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  return `${trimmed.toLowerCase()}@users.kongne-shop.app`;
}

function mapPublicProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    categoryLabel: row.category_label,
    price: row.price,
    stock: row.stock,
    short: row.short,
    description: row.description,
    story: row.story,
    art: row.art,
    active: row.active,
    sample: row.sample,
  };
}

function mapAdminProduct(row, costPrice = null) {
  return {
    ...mapPublicProduct(row),
    costPrice,
    archivedAt: row.archived_at ?? null,
  };
}

function mapOrderRow(row) {
  const lines = Array.isArray(row.order_items)
    ? row.order_items.map((item) => ({
      productId: item.product_id,
      name: item.name,
      category: item.category,
      qty: item.qty,
      unitPrice: item.unit_price,
      unitCostSnapshot: item.unit_cost_snapshot ?? null,
    }))
    : (row.lines || []);
  return {
    id: row.id,
    buyerUserId: row.buyer_user_id ?? null,
    buyerName: row.buyer_name ?? null,
    createdAt: row.created_at ?? row.createdAt,
    total: row.total,
    currency: row.currency || 'KRW',
    paymentMethod: row.payment_method ?? row.paymentMethod,
    paymentStatus: row.payment_status ?? row.paymentStatus,
    paidAt: row.paid_at ?? row.paidAt ?? null,
    paidAmount: row.paid_amount ?? row.paidAmount ?? null,
    refunds: Array.isArray(row.refunds) ? row.refunds : [],
    deliveredAt: row.delivered_at ?? row.deliveredAt ?? null,
    source: row.source,
    status: row.status,
    emailStatus: row.email_status ?? row.emailStatus ?? null,
    emailSentAt: row.email_sent_at ?? null,
    stockReserved: Boolean(row.stock_reserved ?? row.stockReserved),
    lines,
  };
}

function buyerOrder(order) {
  const { id, createdAt, source, status, total, lines, paymentStatus, emailStatus } = order;
  return {
    id,
    createdAt,
    source,
    status,
    total,
    paymentStatus,
    emailStatus,
    ...transactionStates(order),
    demo: isTestOrder(order),
    lines: lines.map(({ productId, name, category, qty, unitPrice }) => ({
      productId, name, category, qty, unitPrice,
    })),
  };
}

function transactionOrder(order, username) {
  const name = typeof order.buyerName === 'string' ? order.buyerName.trim() : '';
  return { ...buyerOrder(order), buyerName: name || username || '비회원' };
}

function sendOrderResult(res, status, order) {
  return send(res, status, {
    order: buyerOrder(order),
    payment: { mode: isTestOrder(order) ? 'demo' : 'unconfigured' },
  });
}

async function getAuthContext(supabase) {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const claims = data.claims;
  const appMetadata = claims.app_metadata && typeof claims.app_metadata === 'object' ? claims.app_metadata : {};
  const role = appMetadata.role === 'admin' ? 'admin' : 'customer';
  const email = typeof claims.email === 'string' ? claims.email : null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', claims.sub)
    .maybeSingle();
  const fallbackName = email ? email.split('@')[0] : 'member';
  return {
    id: claims.sub,
    email,
    username: profile?.username || fallbackName,
    role,
    mustChangePassword: false,
  };
}

function mapRpcError(error) {
  const code = error?.code;
  if (code === '42501') return Object.assign(new Error(error.message || '관리자 권한이 필요합니다.'), { status: 403 });
  if (code === 'P0002') return Object.assign(new Error(error.message || '요청한 항목을 찾을 수 없습니다.'), { status: 409 });
  if (code === 'P0001') return Object.assign(new Error(error.message || '요청을 확인해 주세요.'), { status: 400 });
  return Object.assign(new Error(error?.message || '데이터베이스 처리 중 오류가 발생했습니다.'), { status: 500 });
}

export async function handleApiRequest(req, res, pathname) {
  const url = new URL(req.url || '/', `https://${req.headers['x-forwarded-host'] || req.headers.host || 'localhost'}`);
  const path = pathname || url.pathname;
  const method = req.method || 'GET';

  try {
    const orderMailer = await orderMailerPromise;

    if (method === 'GET' && path === '/api/health') {
      return send(res, 200, {
        service: 'kongne-shop',
        backend: 'supabase',
        orderEmailEnabled: Boolean(orderMailer),
        stopping: false,
      });
    }

    if (path.startsWith('/api/') && method !== 'GET' && !isSameOrigin(req)) {
      return send(res, 403, { error: '허용되지 않은 출처입니다.' });
    }

    const supabase = createSupabaseForRequest(req, res);

    if (method === 'GET' && path === '/api/session') {
      const user = await getAuthContext(supabase);
      const csrfToken = ensureCsrfToken(req, res);
      return send(res, 200, { user, csrfToken, accountingDemo: false });
    }

    if (method === 'GET' && path === '/api/products') {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, category, category_label, price, stock, short, description, story, art, active, sample')
        .eq('active', true)
        .is('archived_at', null)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw mapRpcError(error);
      return send(res, 200, { products: (data || []).map(mapPublicProduct) });
    }

    if (method === 'GET' && path === '/api/content') {
      const { data, error } = await supabase
        .from('site_content')
        .select('about_intro, events, banners, links, payment')
        .eq('id', 'default')
        .single();
      if (error) throw mapRpcError(error);
      return send(res, 200, {
        aboutIntro: data.about_intro,
        events: data.events,
        banners: data.banners,
        links: data.links,
        payment: data.payment,
        orderEmailEnabled: Boolean(orderMailer),
      });
    }

    if (method === 'POST' && path === '/api/auth/signup') {
      const body = await readBody(req);
      const username = validText(body.username, 24, '아이디', true);
      const password = String(body.password || '');
      if (!/^[A-Za-z0-9_]{4,24}$/.test(username)) {
        return send(res, 400, { error: '아이디는 영문·숫자·밑줄 4~24자로 입력해 주세요.' });
      }
      if (password.length < 12 || password.length > 128) {
        return send(res, 400, { error: '비밀번호는 12자 이상 128자 이하로 설정해 주세요.' });
      }
      const { data, error } = await supabase.auth.signUp({
        email: toAuthEmail(username),
        password,
      });
      if (error) {
        const duplicate = /already registered|exists/i.test(error.message);
        return send(res, duplicate ? 409 : 400, {
          error: duplicate ? '이미 사용 중인 아이디입니다.' : '회원가입을 처리하지 못했습니다.',
        });
      }
      if (!data.session || !data.user) {
        return send(res, 400, { error: '이메일 인증 확인이 필요해 즉시 로그인할 수 없습니다.' });
      }
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({ id: data.user.id, username });
      if (profileError) {
        await supabase.auth.signOut();
        return send(res, 409, { error: '이미 사용 중인 아이디입니다.' });
      }
      const csrfToken = ensureCsrfToken(req, res);
      return send(res, 201, {
        user: { id: data.user.id, username, role: 'customer', mustChangePassword: false },
        csrfToken,
      });
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const body = await readBody(req);
      const username = validText(body.username, 100, '아이디', true);
      const password = String(body.password || '');
      const { error } = await supabase.auth.signInWithPassword({
        email: toAuthEmail(username),
        password,
      });
      if (error) {
        return send(res, 401, { error: '아이디 또는 비밀번호를 확인해 주세요.' });
      }
      const user = await getAuthContext(supabase);
      const csrfToken = ensureCsrfToken(req, res);
      return send(res, 200, { user, csrfToken });
    }

    if (method === 'POST' && path === '/api/auth/logout') {
      if (!requireCsrf(req, res)) return;
      await supabase.auth.signOut();
      return send(res, 200, { ok: true });
    }

    if (method === 'POST' && path === '/api/auth/change-password') {
      if (!requireCsrf(req, res)) return;
      const admin = await getAuthContext(supabase);
      if (!admin || admin.role !== 'admin') return send(res, 403, { error: '관리자 권한이 필요합니다.' });
      const body = await readBody(req);
      const current = String(body.currentPassword || '');
      const next = String(body.newPassword || '');
      if (next.length < 12 || next.length > 128 || next === current) {
        return send(res, 400, { error: '새 비밀번호는 현재 비밀번호와 다르게 12자 이상 입력해 주세요.' });
      }
      const { error: checkError } = await supabase.auth.signInWithPassword({
        email: admin.email || toAuthEmail(admin.username),
        password: current,
      });
      if (checkError) return send(res, 401, { error: '현재 비밀번호를 확인해 주세요.' });
      const { error: updateError } = await supabase.auth.updateUser({ password: next });
      if (updateError) return send(res, 400, { error: '비밀번호를 변경하지 못했습니다.' });
      return send(res, 200, { user: admin });
    }

    if (method === 'GET' && path === '/api/orders/mine') {
      const user = await getAuthContext(supabase);
      if (!user) return send(res, 401, { error: '내 주문을 확인하려면 로그인해 주세요.' });
      const { data, error } = await supabase
        .from('orders')
        .select('id, buyer_user_id, buyer_name, created_at, total, currency, payment_method, payment_status, paid_at, paid_amount, refunds, delivered_at, source, status, email_status, stock_reserved, order_items(product_id, name, category, qty, unit_price)')
        .eq('buyer_user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw mapRpcError(error);
      return send(res, 200, {
        orders: (data || []).map((row) => transactionOrder(mapOrderRow(row), user.username)),
      });
    }

    if (method === 'POST' && path === '/api/orders/lookup') {
      if (!requireCsrf(req, res)) return;
      const user = await getAuthContext(supabase);
      const { id, key } = await readBody(req);
      if (typeof id !== 'string' || !id.trim()) {
        return send(res, 404, { error: '주문을 찾을 수 없습니다. 저장한 조회 링크나 주문한 계정을 확인해 주세요.' });
      }
      let order = null;
      if (user) {
        const { data } = await supabase
          .from('orders')
          .select('id, buyer_user_id, buyer_name, created_at, total, currency, payment_method, payment_status, paid_at, paid_amount, refunds, delivered_at, source, status, email_status, stock_reserved, order_items(product_id, name, category, qty, unit_price)')
          .eq('id', id)
          .eq('buyer_user_id', user.id)
          .maybeSingle();
        if (data) order = mapOrderRow(data);
      }
      if (!order && validOrderKey(key)) {
        const { data, error } = await supabase.rpc('lookup_guest_order', {
          p_order_id: id,
          p_guest_key_hash: guestOrderKeyHash(key),
        });
        if (error) throw mapRpcError(error);
        if (data) order = mapOrderRow(data);
      }
      if (!order) {
        return send(res, 404, { error: '주문을 찾을 수 없습니다. 저장한 조회 링크나 주문한 계정을 확인해 주세요.' });
      }
      return sendOrderResult(res, 200, order);
    }

    if (method === 'POST' && path === '/api/orders') {
      const csrfToken = requireCsrf(req, res);
      if (!csrfToken) return;
      const user = await getAuthContext(supabase);
      const body = await readBody(req);
      if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 30) {
        return send(res, 400, { error: '주문 상품을 확인해 주세요.' });
      }
      if (body.mode != null && !['demo', 'email'].includes(body.mode)) {
        return send(res, 400, { error: '주문 방식을 확인해 주세요.' });
      }
      const emailOrder = body.mode === 'email';
      if ((emailOrder || body.requestId != null) && !validOrderKey(body.requestId)) {
        return send(res, 400, { error: '주문서를 새로 열고 다시 시도해 주세요.' });
      }
      let shipping = null;
      if (emailOrder) {
        if (!orderMailer) return send(res, 503, { error: '현재 주문 메일을 설정 중입니다. 잠시 후 다시 시도해 주세요.' });
        shipping = {
          address: addressLine(body.address, 180, '배송 주소', true),
          detail: addressLine(body.addressDetail, 100, '상세 주소'),
        };
      }
      const prefix = emailOrder ? 'ORDER' : 'DEMO';
      const orderId = `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
      const requestKey = body.requestId
        ? createHash('sha256').update(csrfToken).update(body.requestId).digest('hex')
        : null;
      const guestHash = !user && body.requestId ? guestOrderKeyHash(body.requestId) : null;

      const { data: rpcData, error: rpcError } = await supabase.rpc('create_order_atomic', {
        p_order_id: orderId,
        p_mode: emailOrder ? 'email' : 'demo',
        p_items: body.items,
        p_request_key: requestKey,
        p_guest_key_hash: guestHash,
        p_shipping: shipping,
      });
      if (rpcError) throw mapRpcError(rpcError);

      const order = mapOrderRow(rpcData.order);
      if (emailOrder && !rpcData.alreadyExists && orderMailer) {
        try {
          await orderMailer({ ...order, shipping });
          order.emailStatus = 'sent';
        } catch (err) {
          order.emailStatus = 'failed';
          console.error(`주문 메일 발송 실패 (${order.id}):`, err.code || 'SMTP_ERROR');
        }
      }
      return sendOrderResult(res, rpcData.alreadyExists ? 200 : 201, order);
    }

    if (path.startsWith('/api/admin/')) {
      if (!requireCsrf(req, res)) return;
      const admin = await getAuthContext(supabase);
      if (!admin || admin.role !== 'admin') {
        return send(res, 403, { error: '관리자 권한이 필요합니다.' });
      }

      if (method === 'GET' && path === '/api/admin/products') {
        const [{ data: prodRows, error: prodError }, { data: costRows, error: costError }] = await Promise.all([
          supabase.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
          supabase.from('product_costs').select('product_id, cost_price'),
        ]);
        if (prodError) throw mapRpcError(prodError);
        if (costError) throw mapRpcError(costError);
        const costs = new Map((costRows || []).map((c) => [c.product_id, c.cost_price]));
        return send(res, 200, {
          products: (prodRows || []).map((row) => mapAdminProduct(row, costs.get(row.id) ?? null)),
        });
      }

      if (method === 'POST' && path === '/api/admin/products') {
        const body = await readBody(req);
        if (typeof body?.category !== 'string' || !Object.hasOwn(WORKSHOPS, body.category)) {
          return send(res, 400, { error: '작업장을 선택해 주세요.' });
        }
        const workshop = WORKSHOPS[body.category];
        const id = body.id ? String(body.id) : `product-${randomBytes(8).toString('hex')}`;
        const { data: existing } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
        if (body.id && !existing) return send(res, 404, { error: '상품을 찾을 수 없습니다.' });
        if (existing?.archived_at) return send(res, 409, { error: '제거한 상품은 복구한 뒤 수정할 수 있습니다.' });
        if (existing && Object.hasOwn(body, 'previousStock') && optionalInteger(body.previousStock, '이전 재고') !== (existing.stock ?? null)) {
          return send(res, 409, { error: '상품 재고가 변경됐습니다. 상품 편집 화면을 새로 열어 확인해 주세요.', code: 'STOCK_UPDATED' });
        }
        const row = {
          id,
          name: validText(body.name, 60, '상품명', true),
          category: body.category,
          category_label: workshop.name,
          short: validText(body.short, 100, '구성 또는 짧은 설명'),
          description: validText(body.description, 500, '상품 설명'),
          story: validText(body.story, 300, '제작 이야기'),
          price: optionalInteger(body.price, '판매가'),
          stock: optionalInteger(body.stock, '재고'),
          art: existing?.category === body.category ? existing.art || workshop.art : workshop.art,
          active: typeof body.active === 'boolean' ? body.active : existing?.active !== false,
          sample: false,
          sort_order: existing?.sort_order ?? 100,
          updated_at: new Date().toISOString(),
        };
        const costPrice = optionalInteger(body.costPrice, '원가');
        const { data: savedProd, error: saveError } = await supabase
          .from('products')
          .upsert(row)
          .select('*')
          .single();
        if (saveError) throw mapRpcError(saveError);
        const { error: costSaveError } = await supabase
          .from('product_costs')
          .upsert({ product_id: id, cost_price: costPrice, updated_at: row.updated_at });
        if (costSaveError) throw mapRpcError(costSaveError);
        await supabase.from('audit_logs').insert({
          action: existing ? 'product-updated' : 'product-created',
          actor: admin.username,
          target: id,
          before_data: existing || null,
          after_data: { ...row, costPrice },
        });
        return send(res, existing ? 200 : 201, { product: mapAdminProduct(savedProd, costPrice) });
      }

      const removal = method === 'DELETE' && path.match(/^\/api\/admin\/products\/([^/]+)$/);
      const restoration = method === 'POST' && path.match(/^\/api\/admin\/products\/([^/]+)\/restore$/);
      if (removal || restoration) {
        const id = decodeURIComponent((removal || restoration)[1]);
        const { data: existing } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
        if (!existing) return send(res, 404, { error: '상품을 찾을 수 없습니다.' });
        if (Boolean(existing.archived_at) === Boolean(removal)) {
          return send(res, 200, { product: mapAdminProduct(existing) });
        }
        const archivedAt = removal ? new Date().toISOString() : null;
        const { data: updated, error } = await supabase
          .from('products')
          .update({ archived_at: archivedAt, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select('*')
          .single();
        if (error) throw mapRpcError(error);
        await supabase.from('audit_logs').insert({
          action: removal ? 'product-archived' : 'product-restored',
          actor: admin.username,
          target: id,
          before_data: existing,
          after_data: updated,
        });
        return send(res, 200, { product: mapAdminProduct(updated) });
      }

      if (method === 'GET' && path === '/api/admin/orders') {
        const { data, error } = await supabase
          .from('orders')
          .select('*, order_items(product_id, name, category, qty, unit_price, unit_cost_snapshot)')
          .order('created_at', { ascending: false });
        if (error) throw mapRpcError(error);
        const orders = (data || []).map((row) => {
          const mapped = mapOrderRow(row);
          return { ...mapped, shipping: row.shipping, ...transactionStates(mapped) };
        });
        return send(res, 200, { orders });
      }

      if (method === 'GET' && path === '/api/admin/transactions') {
        const from = url.searchParams.get('from') || '';
        const to = url.searchParams.get('to') || '';
        const status = url.searchParams.get('status') || '';
        if ((from && !isCalendarDay(from)) || (to && !isCalendarDay(to)) || (from && to && from > to)) {
          return send(res, 400, { error: '시작일과 종료일을 확인해 주세요.' });
        }
        const { data, error } = await supabase
          .from('orders')
          .select('id, buyer_user_id, buyer_name, created_at, total, currency, payment_method, payment_status, paid_at, paid_amount, refunds, delivered_at, source, status, email_status, stock_reserved, order_items(product_id, name, category, qty, unit_price)')
          .order('created_at', { ascending: false });
        if (error) throw mapRpcError(error);
        const orders = (data || [])
          .map(mapOrderRow)
          .filter((order) => {
            if (!from && !to) return true;
            if (!Number.isFinite(Date.parse(order.createdAt))) return false;
            const day = koreaDay(order.createdAt);
            return (!from || day >= from) && (!to || day <= to);
          })
          .map((order) => transactionOrder(order, order.buyerName))
          .filter((order) => !status || status === `payment:${order.paymentState}` || status === `order:${order.fulfillmentState}`);
        return send(res, 200, { orders });
      }

      const statusChange = method === 'PATCH' && path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
      if (statusChange) {
        const { status } = await readBody(req);
        const { data, error } = await supabase.rpc('admin_update_order_status', {
          p_order_id: decodeURIComponent(statusChange[1]),
          p_status: status,
        });
        if (error) {
          if (error.code === 'P0002') return send(res, 404, { error: error.message });
          if (error.code === 'P0001') return send(res, 409, { error: error.message });
          throw mapRpcError(error);
        }
        return sendOrderResult(res, 200, mapOrderRow(data));
      }

      const resend = method === 'POST' && path.match(/^\/api\/admin\/orders\/([^/]+)\/email$/);
      if (resend) {
        if (!orderMailer) return send(res, 503, { error: '서버의 주문 메일 발신 설정을 확인해 주세요.' });
        const orderId = decodeURIComponent(resend[1]);
        const { data: row, error } = await supabase
          .from('orders')
          .select('*, order_items(product_id, name, category, qty, unit_price)')
          .eq('id', orderId)
          .eq('source', 'email-order')
          .maybeSingle();
        if (error) throw mapRpcError(error);
        if (!row) return send(res, 404, { error: '주문 요청을 찾을 수 없습니다.' });
        if (row.status === 'cancelled') return send(res, 409, { error: '취소한 주문의 메일은 다시 보낼 수 없습니다.' });
        const mapped = { ...mapOrderRow(row), shipping: row.shipping };
        let emailStatus = 'failed';
        let emailSentAt = row.email_sent_at;
        try {
          await orderMailer(mapped);
          emailStatus = 'sent';
          emailSentAt = new Date().toISOString();
        } catch (err) {
          console.error(`주문 메일 재발송 실패 (${orderId}):`, err.code || 'SMTP_ERROR');
        }
        await supabase.from('orders').update({ email_status: emailStatus, email_sent_at: emailSentAt }).eq('id', orderId);
        await supabase.from('audit_logs').insert({
          action: 'order-email-attempted',
          actor: admin.username,
          target: orderId,
          before_data: { emailStatus: row.email_status },
          after_data: { emailStatus },
        });
        return send(res, 200, { emailStatus });
      }

      if (method === 'GET' && path === '/api/admin/sales') {
        const { data, error } = await supabase
          .from('orders')
          .select('id, created_at, total, currency, payment_status, paid_at, paid_amount, refunds, delivered_at, source, status, order_items(qty, unit_cost_snapshot)');
        if (error) throw mapRpcError(error);
        return send(res, 200, salesReport((data || []).map(mapOrderRow), { demo: false }));
      }

      if (method === 'GET' && path === '/api/admin/audit') {
        const { data, error } = await supabase
          .from('audit_logs')
          .select('id, action, actor, target, before_data, after_data, created_at')
          .order('created_at', { ascending: false })
          .limit(500);
        if (error) throw mapRpcError(error);
        return send(res, 200, {
          entries: (data || []).map((row) => ({
            id: String(row.id),
            action: row.action,
            actor: row.actor,
            target: row.target,
            before: row.before_data,
            after: row.after_data,
            at: row.created_at,
          })),
        });
      }

      if (method === 'GET' && path === '/api/admin/content') {
        const { data, error } = await supabase
          .from('site_content')
          .select('about_intro, events, banners, links, payment')
          .eq('id', 'default')
          .single();
        if (error) throw mapRpcError(error);
        return send(res, 200, {
          content: {
            aboutIntro: data.about_intro,
            events: data.events,
            banners: data.banners,
            links: data.links,
            payment: data.payment,
          },
        });
      }

      if (method === 'PUT' && path === '/api/admin/content') {
        const body = await readBody(req);
        const { data: current, error: loadError } = await supabase
          .from('site_content')
          .select('*')
          .eq('id', 'default')
          .single();
        if (loadError) throw mapRpcError(loadError);

        const aboutIntro = validText(body.aboutIntro, 2000, '소개글', true);
        if (!Array.isArray(body.banners) || body.banners.length !== 5) {
          return send(res, 400, { error: '배너는 5개가 필요합니다.' });
        }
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

        if (banners.some((banner) => banner.href && !/^#[A-Za-z0-9_/?=&%-]+$/.test(banner.href))) {
          return send(res, 400, { error: '배너 내부 이동 경로는 사이트 내부 해시 링크만 허용합니다.' });
        }
        if (!banners.some((banner) => banner.active)) {
          return send(res, 400, { error: '배너를 하나 이상 표시해야 합니다.' });
        }
        const events = Array.isArray(body.events)
          ? body.events.slice(0, 20).map((item) => ({
            title: validText(item.title, 80, '행사 제목', true),
            label: validText(item.label, 80, '행사 분류'),
            description: validText(item.description, 600, '행사 설명'),
          }))
          : current.events;
        const links = { school: '', instagram: '' };
        for (const key of Object.keys(links)) {
          const candidate = String(body.links?.[key] || '').trim();
          if (candidate && !/^https:\/\//i.test(candidate)) {
            return send(res, 400, { error: '외부 링크는 https:// 주소만 사용할 수 있습니다.' });
          }
          links[key] = candidate.slice(0, 500);
        }
        const next = {
          about_intro: aboutIntro,
          banners,
          events,
          links,
          updated_at: new Date().toISOString(),
        };
        const { error: updateError } = await supabase
          .from('site_content')
          .update(next)
          .eq('id', 'default');
        if (updateError) throw mapRpcError(updateError);
        const contentPayload = { aboutIntro, banners, events, links, payment: current.payment };
        await supabase.from('audit_logs').insert({
          action: 'site-content-updated',
          actor: admin.username,
          target: 'site-content',
          before_data: {
            aboutIntro: current.about_intro,
            banners: current.banners,
            events: current.events,
            links: current.links,
          },
          after_data: contentPayload,
        });
        return send(res, 200, { content: contentPayload });
      }

      return send(res, 404, { error: '관리자 API를 찾을 수 없습니다.' });
    }

    return send(res, 404, { error: '요청 경로를 찾을 수 없습니다.' });
  } catch (error) {
    console.error('API request failed:', error.message);
    return send(res, error.status || 500, {
      error: error.status ? error.message : '서버에서 요청을 처리하지 못했습니다.',
    });
  }
}
