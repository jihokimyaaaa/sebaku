import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCalendarDay, salesReport, transactionStates } from '../accounting.js';

const now = new Date('2026-02-03T03:00:00.000Z');

function liveOrder(paidAt, total, fields = {}) {
  return {
    source: 'live-provider', status: 'requested', paymentStatus: 'paid', paidAt, total,
    lines: [{ qty: 1, unitCostSnapshot: 1000 }], ...fields,
  };
}
function refund(id, amount, refundedAt, status = 'completed') { return { id, amount, refundedAt, status }; }

test('Seoul day, month and year series post refund events once on their completion date', () => {
  const partial = refund('partial-1', 3000, '2026-01-31T15:00:00.000Z');
  const earlier = liveOrder('2025-12-31T14:59:59.000Z', 8000, {
    status: 'cancelled', paymentStatus: 'refunded', refundedAt: '2025-12-31T15:00:00.000Z',
  });
  const orders = [
    earlier,
    liveOrder('2025-12-31T15:00:00.000Z', 12000),
    liveOrder('2026-01-31T14:59:59.000Z', 10000, {
      paymentStatus: 'partially-refunded',
      refunds: [partial, { ...partial }, refund('pending', 5000, '2026-02-01T00:00:00.000Z', 'pending')],
    }),
    liveOrder('2026-02-02T15:00:00.000Z', 15000),
    liveOrder('2026-02-03T04:00:00.000Z', 10000), // Future payment is excluded.
    liveOrder('2026-02-02T20:00:00.000Z', 150, { currency: 'USD' }),
    liveOrder('2026-02-02T20:00:00.000Z', 45000, { paymentStatus: 'unpaid', status: 'cancelled' }),
    ...['email-order', 'demo', 'accounting-demo'].map((source) => liveOrder('2026-02-02T20:00:00.000Z', 99000, { source })),
  ];
  const report = salesReport(orders, { now });
  const { daily, monthly, yearly, cumulative } = report.periods;
  assert.equal(report.paidOrderCount, 4);
  assert.equal(report.revenue, 34000);
  assert.equal(report.grossProfit, null);
  assert.equal(report.netProfit, null);
  assert.equal(daily.points.length, 30);
  assert.equal(daily.total, 15000);
  assert.equal(daily.points.find((point) => point.key === '2026-02-01').amount, -3000);
  assert.equal(monthly.points.length, 12);
  assert.equal(monthly.total, 12000);
  assert.equal(monthly.points.find((point) => point.key === '2026-01').amount, 14000);
  assert.equal(yearly.total, 26000);
  assert.deepEqual(yearly.points, [{ key: '2025', amount: 8000 }, { key: '2026', amount: 26000 }]);
  assert.deepEqual(cumulative.points, [
    { key: '2025-12', amount: 8000 }, { key: '2026-01', amount: 22000 }, { key: '2026-02', amount: 34000 },
  ]);
  assert.equal(cumulative.total, 34000);
  assert.equal(salesReport(orders, { now, demo: true }).revenue, 99000);
  assert.equal(transactionStates(earlier, now).paymentState, 'refunded');
});

test('uncertain status and missing data stay visible without inventing payments, delivery or profit', () => {
  const regular = liveOrder('2026-02-01T01:00:00.000Z', 5000);
  assert.equal(salesReport([regular], { now }).grossProfit, 4000);
  const unrecorded = { ...regular, paidAt: undefined, status: 'completed' };
  const empty = salesReport([unrecorded], { now });
  assert.equal(empty.paidOrderCount, 0);
  assert.equal(empty.revenue, 0);
  assert.ok(empty.periods.daily.points.every(({ amount }) => amount === 0));
  assert.deepEqual(transactionStates(unrecorded, now), { paymentState: 'unverified', fulfillmentState: 'completed' });
  assert.equal(transactionStates({ ...regular, paidAt: undefined, source: 'email-order', paymentStatus: 'unpaid' }, now).paymentState, 'unpaid');
  assert.equal(transactionStates({ ...regular, status: 'completed', deliveredAt: regular.paidAt }, now).fulfillmentState, 'delivered');
  assert.equal(salesReport([{ ...regular, paymentStatus: 'partially-refunded', refundedAt: now.toISOString() }], { now }).revenue, 5000);
  assert.equal(isCalendarDay('2024-02-29'), true);
  assert.equal(isCalendarDay('2026-02-29'), false);
});
