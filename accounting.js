const seoulDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
});
const settledStates = new Set(['paid', 'partially-refunded', 'refunded']);
const orderStates = new Set(['requested', 'preparing', 'completed', 'cancelled']);

function instant(value) {
  if (typeof value !== 'string' || !/T.+(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return NaN;
  return Date.parse(value);
}

export function koreaDay(date) { return seoulDate.format(new Date(date)); }

export function isCalendarDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isTestOrder(order) {
  return order.source === 'demo' || order.source === 'accounting-demo';
}

function settlement(order, now) {
  if (order.source !== 'live-provider' && order.source !== 'accounting-demo') return null;
  if (order.currency != null && order.currency !== 'KRW') return null;
  const state = order.paymentStatus ?? order.status;
  if (!settledStates.has(state)) return null;
  const paidAt = instant(order.paidAt);
  const paid = order.paidAmount ?? order.total;
  if (!Number.isFinite(paidAt) || paidAt > now || !Number.isSafeInteger(paid) || paid < 0) return null;

  // A legacy full refund may have a single timestamp. An explicit refund list is authoritative.
  const legacyAmount = order.refundedAmount ?? (state === 'partially-refunded' ? null : paid);
  const refundRows = order.refunds ?? [
    { id: 'legacy-refund', amount: legacyAmount, refundedAt: order.refundedAt, status: 'completed' },
  ];
  const completed = (Array.isArray(refundRows) ? refundRows : [])
    .filter((row) => row?.status === 'completed' && typeof row.id === 'string' && row.id.trim()
      && (row.currency == null || row.currency === 'KRW') && Number.isSafeInteger(row.amount) && row.amount > 0)
    .map((row) => ({ id: row.id.trim(), amount: row.amount, at: instant(row.refundedAt) }))
    .filter((row) => row.at >= paidAt && row.at <= now)
    .sort((a, b) => a.at - b.at);

  const refunds = [];
  const accepted = new Set();
  let refunded = 0;
  for (const row of completed) {
    if (accepted.has(row.id) || row.amount > paid - refunded) continue;
    accepted.add(row.id);
    refunded += row.amount;
    refunds.push(row);
  }
  const incompleteRefund = (state === 'refunded' && refunded < paid) || (state === 'partially-refunded' && refunded === 0);
  return { paid, paidAt, refunded, refunds, incompleteRefund };
}

export function transactionStates(order, now = Date.now()) {
  const payment = settlement(order, now);
  let paymentState = 'unpaid';
  if (payment?.incompleteRefund) paymentState = 'unverified';
  else if (payment?.refunded > 0) paymentState = payment.refunded === payment.paid ? 'refunded' : 'partially-refunded';
  else if (payment) paymentState = 'paid';
  else if (isTestOrder(order)) paymentState = 'test';
  else if (settledStates.has(order.paymentStatus ?? order.status)) paymentState = 'unverified';

  const deliveredAt = instant(order.deliveredAt);
  let fulfillmentState = orderStates.has(order.status) ? order.status : 'unrecorded';
  if (order.status === 'demo-requested') fulfillmentState = 'requested';
  if (fulfillmentState !== 'cancelled' && Number.isFinite(deliveredAt) && deliveredAt <= now) fulfillmentState = 'delivered';
  return { paymentState, fulfillmentState };
}

function sumBy(events, key) {
  const sums = new Map();
  for (const { day, amount } of events) {
    const label = key(day);
    sums.set(label, (sums.get(label) ?? 0) + amount);
  }
  return sums;
}

function isoDay(date) { return date.toISOString().slice(0, 10); }
function dayOffset(day, offset) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return isoDay(date);
}
function monthOffset(month, offset) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return isoDay(date).slice(0, 7);
}
function series(keys, sums, cumulative = false) {
  let running = 0;
  return keys.map((key) => {
    const amount = sums.get(key) ?? 0;
    running += amount;
    return { key, amount: cumulative ? running : amount };
  });
}

export function salesReport(orders, { demo = false, now = new Date() } = {}) {
  const latest = new Date(now).getTime();
  const today = koreaDay(latest);
  const thisMonth = today.slice(0, 7);
  const thisYear = today.slice(0, 4);
  const source = demo ? 'accounting-demo' : 'live-provider';
  const events = [];
  let paidOrderCount = 0;
  let cost = 0;
  let costKnown = true;
  for (const order of orders) {
    if (order.source !== source) continue;
    const payment = settlement(order, latest);
    if (!payment) continue;
    paidOrderCount += 1;
    events.push({ day: koreaDay(payment.paidAt), amount: payment.paid });
    for (const refund of payment.refunds) events.push({ day: koreaDay(refund.at), amount: -refund.amount });
    // A refund does not establish how much stock was returned or what costs were recovered.
    if (payment.incompleteRefund || payment.refunds.length || !order.lines?.length
        || order.lines.some((line) => !Number.isSafeInteger(line.unitCostSnapshot) || line.unitCostSnapshot < 0)) {
      costKnown = false;
    } else {
      cost += order.lines.reduce((sum, line) => sum + line.qty * line.unitCostSnapshot, 0);
    }
  }

  const daySums = sumBy(events, (day) => day);
  const monthSums = sumBy(events, (day) => day.slice(0, 7));
  const yearSums = sumBy(events, (day) => day.slice(0, 4));
  const days = Array.from({ length: 30 }, (_, index) => dayOffset(today, index - 29));
  const months = Array.from({ length: 12 }, (_, index) => monthOffset(thisMonth, index - 11));
  const firstMonth = [...monthSums.keys()].sort()[0] || thisMonth;
  const years = [];
  for (let year = Number(firstMonth.slice(0, 4)); year <= Number(thisYear); year += 1) years.push(String(year));
  const allMonths = [];
  for (let month = firstMonth; month <= thisMonth; month = monthOffset(month, 1)) allMonths.push(month);
  const revenue = events.reduce((sum, event) => sum + event.amount, 0);
  costKnown = paidOrderCount > 0 && costKnown;
  return {
    demo,
    revenue,
    grossProfit: costKnown ? revenue - cost : null,
    netProfit: null,
    paidOrderCount,
    costKnown,
    periods: {
      daily: { total: daySums.get(today) ?? 0, points: series(days, daySums) },
      monthly: { total: monthSums.get(thisMonth) ?? 0, points: series(months, monthSums) },
      yearly: { total: yearSums.get(thisYear) ?? 0, points: series(years, yearSums) },
      cumulative: { total: revenue, points: series(allMonths, monthSums, true) },
    },
  };
}
