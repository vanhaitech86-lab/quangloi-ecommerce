const nodemailer = require('nodemailer');

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function moneyVnd(n) {
  const v = Number(n) || 0;
  return v > 0 ? v.toLocaleString('vi-VN') + ' đ' : 'Liên hệ';
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve(null); }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 200000) resolve(null);
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

function isValidEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim());
}

function buildBillHtml(order, shop) {
  const items = Array.isArray(order.items) ? order.items : [];
  const rowsHtml = items.map((it, idx) => {
    const qty = Number(it.quantity) || 1;
    const price = Number(it.price) || 0;
    return `
      <tr>
        <td style="padding:10px;border:1px solid #e2e8f0;text-align:center;">${idx + 1}</td>
        <td style="padding:10px;border:1px solid #e2e8f0;"><b>${escHtml(it.name || '')}</b></td>
        <td style="padding:10px;border:1px solid #e2e8f0;text-align:center;">${qty}</td>
        <td style="padding:10px;border:1px solid #e2e8f0;text-align:right;">${escHtml(moneyVnd(price))}</td>
        <td style="padding:10px;border:1px solid #e2e8f0;text-align:right;font-weight:700;color:#DA251D;">${escHtml(moneyVnd(price * qty))}</td>
      </tr>`;
  }).join('');

  return `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:20px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:#DA251D;color:#ffffff;padding:20px 24px;">
      <div style="font-size:18px;font-weight:800;letter-spacing:.3px;">${escHtml(shop.name)}</div>
      <div style="font-size:13px;opacity:.92;margin-top:4px;">HÓA ĐƠN XÁC NHẬN ĐƠN HÀNG (BILL) — MÃ: ${escHtml(order.id)}</div>
    </div>
    <div style="padding:22px 24px;">
      <p style="margin:0 0 14px;font-size:14px;">Kính chào Quý khách <b>${escHtml(order.customerName || 'Quý khách')}</b>,</p>
      <p style="margin:0 0 16px;font-size:13.5px;color:#475569;line-height:1.55;">
        Cảm ơn Quý khách đã đặt hàng tại <b>${escHtml(shop.name)}</b>. Dưới đây là thông tin chi tiết đơn hàng của Quý khách:
      </p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;background:#f8fafc;">
        <tr><td style="padding:8px 12px;border:1px solid #e2e8f0;width:36%;color:#64748b;">Mã đơn hàng</td><td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:700;color:#DA251D;">${escHtml(order.id)}</td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Thời gian đặt</td><td style="padding:8px 12px;border:1px solid #e2e8f0;">${escHtml(order.createdAt || '')}</td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Khách hàng</td><td style="padding:8px 12px;border:1px solid #e2e8f0;"><b>${escHtml(order.customerName || '')}</b> — ${escHtml(order.customerPhone || '')}</td></tr>
        ${order.company ? `<tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Công ty / MST</td><td style="padding:8px 12px;border:1px solid #e2e8f0;">${escHtml(order.company)}</td></tr>` : ''}
        <tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Địa chỉ giao hàng</td><td style="padding:8px 12px;border:1px solid #e2e8f0;">${escHtml(order.address || '')}</td></tr>
        <tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Phương thức thanh toán</td><td style="padding:8px 12px;border:1px solid #e2e8f0;"><b>${escHtml(order.paymentMethod || '')}</b></td></tr>
        ${order.notes ? `<tr><td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Ghi chú</td><td style="padding:8px 12px;border:1px solid #e2e8f0;">${escHtml(order.notes)}</td></tr>` : ''}
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="padding:9px;border:1px solid #0f172a;width:44px;">STT</th>
            <th style="padding:9px;border:1px solid #0f172a;text-align:left;">Sản phẩm</th>
            <th style="padding:9px;border:1px solid #0f172a;width:54px;">SL</th>
            <th style="padding:9px;border:1px solid #0f172a;text-align:right;width:115px;">Đơn giá</th>
            <th style="padding:9px;border:1px solid #0f172a;text-align:right;width:125px;">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr style="background:#fff5f5;">
            <td colspan="4" style="padding:11px 12px;border:1px solid #fecaca;text-align:right;font-weight:700;font-size:14px;">TỔNG THANH TOÁN</td>
            <td style="padding:11px 12px;border:1px solid #fecaca;text-align:right;font-weight:800;font-size:15px;color:#DA251D;">${escHtml(moneyVnd(order.total))}</td>
          </tr>
        </tbody>
      </table>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;font-size:12.5px;color:#475569;line-height:1.6;">
        <b>${escHtml(shop.name)}</b><br>
        Địa chỉ: ${escHtml(shop.address)}<br>
        Hotline / Zalo: <b>${escHtml(shop.hotline)}</b> · Email: ${escHtml(shop.email)}<br>
        Website: https://quangloi.com.vn
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildBillPlainText(order, shop) {
  const items = Array.isArray(order.items) ? order.items : [];
  const lines = [
    `XÁC NHẬN ĐƠN HÀNG (BILL) — ${shop.name}`,
    `Mã đơn hàng: ${order.id}`,
    `Thời gian: ${order.createdAt || ''}`,
    `Khách hàng: ${order.customerName || ''} | SĐT: ${order.customerPhone || ''}`,
    order.customerEmail ? `Email: ${order.customerEmail}` : '',
    order.company ? `Công ty/MST: ${order.company}` : '',
    `Địa chỉ: ${order.address || ''}`,
    `Thanh toán: ${order.paymentMethod || ''}`,
    '----------------------------------------',
    ...items.map((it, i) => `${i + 1}. ${it.name} | SL: ${it.quantity || 1} x ${moneyVnd(it.price)} = ${moneyVnd((Number(it.price) || 0) * (Number(it.quantity) || 1))}`),
    '----------------------------------------',
    `TỔNG THANH TOÁN: ${moneyVnd(order.total)}`,
    order.notes ? `Ghi chú: ${order.notes}` : '',
    `Hotline/Zalo hỗ trợ: ${shop.hotline} | https://quangloi.com.vn`
  ].filter(Boolean);
  return lines.join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const body = await readJsonBody(req);
  const order = body && body.order;
  if (!order || !order.id || !Array.isArray(order.items) || !order.items.length) {
    return res.status(400).json({ ok: false, message: 'Thiếu thông tin đơn hàng hợp lệ.' });
  }

  const shop = {
    name: String((body.shop && body.shop.name) || 'CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI').slice(0, 140),
    hotline: String((body.shop && body.shop.hotline) || '0913 524 260').slice(0, 40),
    email: String((body.shop && body.shop.email) || process.env.SHOP_NOTIFY_EMAIL || 'quangloi2010@gmail.com').slice(0, 120),
    address: String((body.shop && body.shop.address) || 'C11, Lô 9, Khu đô thị mới Định Công, P. Phương Liệt, TP. Hà Nội').slice(0, 200)
  };

  const customerEmail = isValidEmail(order.customerEmail) ? String(order.customerEmail).trim() : '';
  const shopEmail = isValidEmail(shop.email) ? shop.email : '';
  const recipients = Array.from(new Set([customerEmail, shopEmail].filter(Boolean)));
  const subject = `[Quảng Lợi] Hóa đơn xác nhận đơn hàng ${order.id} — ${moneyVnd(order.total)}`;
  const html = buildBillHtml(order, shop);
  const text = buildBillPlainText(order, shop);

  let emailSent = false;
  let emailMode = 'client_fallback';
  let emailError = '';

  // 1. Resend API (nếu đã cấu hình RESEND_API_KEY trên Vercel)
  if (process.env.RESEND_API_KEY && recipients.length) {
    try {
      const fromAddr = process.env.BILL_FROM_EMAIL || 'Quảng Lợi <onboarding@resend.dev>';
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + process.env.RESEND_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddr,
          to: recipients,
          reply_to: shopEmail || undefined,
          subject,
          html,
          text
        })
      });
      if (r.ok) {
        emailSent = true;
        emailMode = 'resend';
      } else {
        emailError = 'Resend HTTP ' + r.status;
      }
    } catch (e) {
      emailError = e && e.message ? e.message : 'Resend error';
    }
  }

  // 2. Gmail / SMTP (nếu đã cấu hình SMTP_USER + SMTP_PASS trên Vercel)
  if (!emailSent && process.env.SMTP_USER && process.env.SMTP_PASS && recipients.length) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 465),
        secure: String(process.env.SMTP_SECURE || 'true') !== 'false',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      await transporter.sendMail({
        from: `"${shop.name}" <${process.env.SMTP_USER}>`,
        to: customerEmail || shopEmail,
        cc: customerEmail && shopEmail && customerEmail.toLowerCase() !== shopEmail.toLowerCase() ? shopEmail : undefined,
        replyTo: shopEmail || process.env.SMTP_USER,
        subject,
        text,
        html
      });
      emailSent = true;
      emailMode = 'smtp';
    } catch (e) {
      emailError = e && e.message ? e.message : 'SMTP error';
    }
  }

  // 3. Zalo OA / Webhook tự động (nếu đã cấu hình ZALO_WEBHOOK_URL trên Vercel)
  let zaloWebhookSent = false;
  if (process.env.ZALO_WEBHOOK_URL) {
    try {
      const zr = await fetch(process.env.ZALO_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'order_bill', order, billText: text, shop })
      });
      if (zr.ok) zaloWebhookSent = true;
    } catch (e) { /* ignore */ }
  }

  return res.status(200).json({
    ok: true,
    emailSent,
    emailMode,
    emailTo: recipients,
    zaloWebhookSent,
    emailError: emailSent ? '' : emailError
  });
};
