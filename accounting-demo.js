import { koreaDay } from './accounting.js';

export function demoTransactions(products, customerId, otherId, now = new Date()) {
  const today = now.toISOString();
  const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const currentDay = koreaDay(now);
  const previousMonth = new Date(`${currentDay.slice(0, 7)}-01T03:00:00Z`);
  previousMonth.setUTCDate(0);
  const previousYear = `${Number(currentDay.slice(0, 4)) - 1}-12-20T03:00:00.000Z`;
  const byId = new Map(products.map((product) => [product.id, product]));

  function order(number, buyerUserId, createdAt, items, fields) {
    const lines = items.map(([id, qty]) => {
      const { name, category, price } = byId.get(id);
      return { productId: id, name, category, qty, unitPrice: price, unitCostSnapshot: null };
    });
    return {
      id: `DEMO-ACCOUNT-${number}`, buyerUserId, createdAt, lines, source: 'accounting-demo',
      total: lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0),
      paymentStatus: 'unpaid', status: 'requested', ...fields,
    };
  }

  return [
    order('01', customerId, today, [['sebaku-walnut-choco', 1], ['silso-butterfly-keyring', 1]], {
      paymentStatus: 'paid', paidAt: today,
    }),
    order('02', customerId, daysAgo(1), [['sebaku-walnut-cranberry', 2]], {
      paymentStatus: 'partially-refunded', paidAt: daysAgo(1), status: 'completed',
      refunds: [{ id: 'DEMO-REFUND-01', amount: 2000, status: 'completed', refundedAt: today }],
    }),
    order('03', otherId, previousMonth.toISOString(), [['farmer-eco-set-small', 1]], {
      paymentStatus: 'paid', paidAt: previousMonth.toISOString(), status: 'completed',
      deliveredAt: today,
    }),
    order('04', otherId, previousYear, [['silso-bouquet-coaster', 1]], {
      paymentStatus: 'paid', paidAt: previousYear, status: 'completed', deliveredAt: today,
    }),
    order('05', null, daysAgo(7), [['silso-lily-keyring', 1]], {
      paymentStatus: 'refunded', paidAt: daysAgo(7), status: 'cancelled',
      refunds: [{ id: 'DEMO-REFUND-02', amount: 8000, status: 'completed', refundedAt: daysAgo(5) }],
    }),
    order('06', otherId, daysAgo(2), [['sebaku-almond', 1]], { status: 'cancelled' }),
  ];
}
