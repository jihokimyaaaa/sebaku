const ORDER_RECIPIENT = 'acucuco21@gmail.com';

function won(value) {
  return `${value.toLocaleString('ko-KR')}원`;
}

export async function createOrderMailer({ verify = false } = {}) {
  const user = process.env.ORDER_SMTP_USER?.trim();
  const pass = process.env.ORDER_SMTP_PASSWORD?.replace(/\s/g, '');
  if (!user || !pass) {
    if (user || pass) console.warn('주문 메일을 사용하려면 ORDER_SMTP_USER와 ORDER_SMTP_PASSWORD를 모두 설정해 주세요.');
    return null;
  }

  const { default: nodemailer } = await import('nodemailer');
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    dnsTimeout: 10_000,
  });
  if (verify) await transport.verify();

  return async function sendOrderMail(order) {
    const orderTime = new Date(order.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
    const lines = order.lines.map(({ name, qty, unitPrice }) => `- ${name} × ${qty} · ${won(unitPrice * qty)}`);
    const email = await transport.sendMail({
      from: { name: '콩네상점', address: user },
      to: ORDER_RECIPIENT,
      subject: `[콩네상점] 주문 요청 ${order.id}`,
      text: [
        `주문 번호: ${order.id}`,
        `접수 시각: ${orderTime} (한국 시간)`,
        '',
        ...lines,
        '',
        `상품 합계: ${won(order.total)}`,
        `배송 주소: ${[order.shipping.address, order.shipping.detail].filter(Boolean).join(' ')}`,
        '상태: 주문 요청 접수 · 온라인 결제 없음',
      ].join('\n'),
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    if (!email.accepted?.length) throw new Error('SMTP에서 주문 메일을 수락하지 않았습니다.');
  };
}
