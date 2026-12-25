const crypto = require('crypto');

const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

function getSigningSecret() {
  const explicit = process.env.QL_AUTH_SECRET || '';
  if (explicit.length >= 16) return explicit;
  const passHash = process.env.QL_ADMIN_PASS_HASH || '';
  const blobTok = process.env.BLOB_READ_WRITE_TOKEN || '';
  if (!passHash && !blobTok) return '';
  return crypto.createHash('sha256').update('QL_HMAC_KEY::' + passHash + '::' + blobTok).digest('hex');
}

function b64url(bufOrStr) {
  return Buffer.from(bufOrStr).toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function unb64url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

function signAdminToken(account) {
  const secret = getSigningSecret();
  if (!secret) return '';
  const payload = {
    u: String(account && account.username || 'admin'),
    role: String(account && account.role || 'Super Admin'),
    exp: Date.now() + SESSION_TTL_MS
  };
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  return body + '.' + sig;
}

function parseCookies(req) {
  const header = String(req && req.headers && req.headers.cookie || '');
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function verifyAdminToken(req) {
  const secret = getSigningSecret();
  if (!secret || !req || !req.headers) return null;
  let token = '';
  const authHeader = String(req.headers.authorization || '');
  if (/^Bearer\s+/i.test(authHeader)) {
    token = authHeader.replace(/^Bearer\s+/i, '').trim();
  }
  if (!token) {
    token = parseCookies(req).ql_admin_tok || '';
  }
  const parts = String(token).split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expectedSig = b64url(crypto.createHmac('sha256', secret).update(parts[0]).digest());
  const a = Buffer.from(parts[1], 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(unb64url(parts[0]).toString('utf8'));
    if (!payload || !payload.u || !payload.exp || Date.now() > Number(payload.exp)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

module.exports = {
  signAdminToken,
  verifyAdminToken,
  SESSION_TTL_MS
};
