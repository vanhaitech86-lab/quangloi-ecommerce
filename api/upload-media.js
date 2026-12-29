const crypto = require('crypto');
const { verifyAdminToken } = require('./_auth');

const ALLOWED_MIMES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf'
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
      if (raw.length > 4400000) resolve(null);
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const auth = verifyAdminToken(req);
  if (!auth) {
    return res.status(401).json({ ok: false, message: 'Chưa xác thực Admin với máy chủ.' });
  }

  const token = process.env.QL_GH_DATA_TOKEN;
  const repo = String(process.env.QL_GH_DATA_REPO || '').trim();
  if (!token || !repo) {
    return res.status(503).json({ ok: false, message: 'Chưa cấu hình kho lưu trữ media.' });
  }

  const body = await readJsonBody(req);
  const dataUrl = String((body && body.dataUrl) || '').trim();
  const m = dataUrl.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) {
    return res.status(400).json({ ok: false, message: 'Định dạng dữ liệu ảnh/PDF không hợp lệ.' });
  }
  const mime = m[1].toLowerCase();
  const ext = ALLOWED_MIMES[mime];
  if (!ext) {
    return res.status(400).json({ ok: false, message: 'Chỉ hỗ trợ ảnh JPG/PNG/WebP/GIF hoặc PDF.' });
  }

  const b64Clean = m[2].replace(/\s+/g, '');
  if (b64Clean.length > 4200000) {
    return res.status(413).json({ ok: false, message: 'Tệp quá lớn (tối đa ~3MB sau nén).' });
  }

  // Dùng hash SHA-256 rút gọn để tránh trùng lặp file ảnh giống nhau
  const hash = crypto.createHash('sha256').update(b64Clean).digest('hex').slice(0, 16);
  const fileName = `m-${hash}.${ext}`;
  const ghPath = `ql-media/${fileName}`;
  const ghUrl = `https://api.github.com/repos/${repo}/contents/${ghPath}`;
  const headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'quangloi-ecommerce-media/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json'
  };

  try {
    // Nếu tệp có cùng hash đã tồn tại, trả về URL ngay không cần ghi lại
    const headResp = await fetch(ghUrl, { method: 'GET', headers });
    if (headResp.ok) {
      return res.status(200).json({ ok: true, url: `/api/media?f=${fileName}`, fileName, dedup: true });
    }

    const putResp = await fetch(ghUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: `media: upload ${fileName} by ${auth.u}`,
        content: b64Clean
      })
    });

    if (!putResp.ok && putResp.status !== 422) {
      const errTxt = await putResp.text().catch(() => '');
      return res.status(500).json({ ok: false, message: `Lỗi lưu ảnh lên máy chủ (HTTP ${putResp.status}): ${errTxt.slice(0, 120)}` });
    }

    return res.status(200).json({ ok: true, url: `/api/media?f=${fileName}`, fileName });
  } catch (e) {
    return res.status(500).json({ ok: false, message: e && e.message ? e.message : 'Lỗi tải ảnh lên máy chủ.' });
  }
};
