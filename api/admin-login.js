const crypto = require('crypto');
const { signAdminToken, verifyAdminToken } = require('./_auth');

const ALLOWED_ROLES = new Set(['Super Admin', 'Quản Lý Kinh Doanh', 'Quản Lý Kỹ Thuật']);

function parsePbkdf2Hash(stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return null;
  const iter = parseInt(parts[1], 10);
  if (!Number.isFinite(iter) || iter < 100000) return null;
  try {
    const salt = Buffer.from(parts[2], 'base64');
    const hash = Buffer.from(parts[3], 'base64');
    if (salt.length < 8 || hash.length !== 32) return null;
    return { iter, salt, hash };
  } catch (e) {
    return null;
  }
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve(null); }
  }
  return new Promise((resolve) => {
    let raw = '';
    let aborted = false;
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 8192) {
        aborted = true;
        resolve(null);
      }
    });
    req.on('end', () => {
      if (aborted) return;
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET') {
    const configured = Boolean(parsePbkdf2Hash(process.env.QL_ADMIN_PASS_HASH || ''));
    const authenticated = Boolean(verifyAdminToken(req));
    return res.status(200).json({ ok: true, configured, authenticated });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const expectedUser = String(process.env.QL_ADMIN_USER || 'admin').trim().toLowerCase();
  const parsedHash = parsePbkdf2Hash(process.env.QL_ADMIN_PASS_HASH || '');
  if (!parsedHash) {
    return res.status(503).json({ ok: false, unconfigured: true, message: 'Chưa cấu hình xác thực Admin trên máy chủ.' });
  }

  const body = await readJsonBody(req);
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, message: 'Dữ liệu đăng nhập không hợp lệ.' });
  }

  const cleanUser = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!cleanUser || !password || password.length > 256) {
    return res.status(400).json({ ok: false, message: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' });
  }

  // Luôn băm mật khẩu kể cả khi sai username để chống timing-attack dò tài khoản
  const derived = crypto.pbkdf2Sync(password, parsedHash.salt, parsedHash.iter, 32, 'sha256');
  const passOk = crypto.timingSafeEqual(derived, parsedHash.hash);

  const uBuf = Buffer.from(cleanUser, 'utf8');
  const eBuf = Buffer.from(expectedUser, 'utf8');
  const userOk = uBuf.length === eBuf.length && crypto.timingSafeEqual(uBuf, eBuf);

  if (!userOk || !passOk) {
    return res.status(401).json({ ok: false, message: 'Sai tài khoản hoặc mật khẩu!' });
  }

  const role = ALLOWED_ROLES.has(process.env.QL_ADMIN_ROLE) ? process.env.QL_ADMIN_ROLE : 'Super Admin';
  const displayName = String(process.env.QL_ADMIN_NAME || 'Quản Trị Viên Quảng Lợi').slice(0, 80);
  const account = {
    username: expectedUser,
    name: displayName,
    role,
    permissions: 'Toàn quyền hệ thống (Full Access)'
  };
  const token = signAdminToken(account);
  if (token) {
    const isHttps = String(req.headers && (req.headers['x-forwarded-proto'] || '')).includes('https');
    res.setHeader('Set-Cookie', `ql_admin_tok=${encodeURIComponent(token)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=604800${isHttps ? '; Secure' : ''}`);
  }

  return res.status(200).json({
    ok: true,
    token,
    account
  });
};
