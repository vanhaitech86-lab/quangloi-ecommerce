const { put, get, del } = require('@vercel/blob');
const { verifyAdminToken } = require('./_auth');

const ALLOWED_KINDS = {
  products: 'ql-site/products.json',
  siteCms: 'ql-site/cms.json',
  settings: 'ql-site/settings.json',
  categories: 'ql-site/categories.json'
};

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve(null); }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 4800000) resolve(null);
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

async function readPrivateJson(pathname) {
  try {
    const res = await get(pathname, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return await new Response(res.stream).json();
  } catch (e) {
    return null;
  }
}

function sanitizePublicSettings(s) {
  if (!s || typeof s !== 'object') return s;
  const { notifyEmail, notifyOrders, notifyLeads, notifyLowStock, notifyDeviceMaintenance, ...pub } = s;
  return pub;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ ok: false, unconfigured: true, message: 'Vercel Blob chưa được kết nối.' });
  }

  if (req.method === 'GET') {
    try {
      const [productsRec, cmsRec, settingsRec, catsRec] = await Promise.all([
        readPrivateJson(ALLOWED_KINDS.products),
        readPrivateJson(ALLOWED_KINDS.siteCms),
        readPrivateJson(ALLOWED_KINDS.settings),
        readPrivateJson(ALLOWED_KINDS.categories)
      ]);
      return res.status(200).json({
        ok: true,
        products: productsRec ? { ts: Number(productsRec.ts) || 0, delta: productsRec.delta || null, data: Array.isArray(productsRec.data) ? productsRec.data : null } : null,
        siteCms: cmsRec ? { ts: Number(cmsRec.ts) || 0, data: cmsRec.data || null } : null,
        settings: settingsRec ? { ts: Number(settingsRec.ts) || 0, data: sanitizePublicSettings(settingsRec.data) } : null,
        categories: catsRec ? { ts: Number(catsRec.ts) || 0, data: Array.isArray(catsRec.data) ? catsRec.data : null } : null
      });
    } catch (e) {
      return res.status(500).json({ ok: false, message: e && e.message ? e.message : 'Lỗi đọc dữ liệu máy chủ.' });
    }
  }

  if (req.method === 'POST') {
    const auth = verifyAdminToken(req);
    if (!auth) {
      return res.status(401).json({ ok: false, message: 'Phiên đăng nhập quản trị chưa xác thực với máy chủ. Vui lòng đăng xuất và đăng nhập lại!' });
    }
    const body = await readJsonBody(req);
    if (!body || !ALLOWED_KINDS[body.kind]) {
      return res.status(400).json({ ok: false, message: 'Loại dữ liệu đồng bộ không hợp lệ.' });
    }
    const pathname = ALLOWED_KINDS[body.kind];
    // Luôn đóng dấu thời gian mới nhất từ máy chủ để mọi trình duyệt khách hàng luôn nhận được bản cập nhật
    const stamp = Date.now();
    try {
      if (body.reset === true) {
        await del(pathname).catch(() => {});
        return res.status(200).json({ ok: true, kind: body.kind, ts: stamp, reset: true });
      }
      const payload = JSON.stringify({
        ts: stamp,
        data: body.data !== undefined ? body.data : null,
        delta: body.delta || null,
        by: auth.u
      });
      await put(pathname, payload, {
        access: 'private',
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/json'
      });
      return res.status(200).json({ ok: true, kind: body.kind, ts: stamp });
    } catch (e) {
      return res.status(500).json({ ok: false, message: e && e.message ? e.message : 'Lỗi lưu dữ liệu lên Vercel Blob.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
};
