const { put, get, del } = require('@vercel/blob');
const { verifyAdminToken } = require('./_auth');

const ALLOWED_KINDS = {
  products: 'ql-site/products.json',
  siteCms: 'ql-site/cms.json',
  settings: 'ql-site/settings.json',
  categories: 'ql-site/categories.json'
};

// Cache ngắn hạn trên instance ấm (15 giây), tự động xóa ngay khi Admin lưu POST
const MEM_CACHE = { ts: 0, payload: null };
const CACHE_TTL_MS = 15000;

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

function hasGitHubStorage() {
  return Boolean(process.env.QL_GH_DATA_TOKEN && process.env.QL_GH_DATA_REPO);
}

function ghHeaders(rawMode) {
  return {
    'Authorization': 'Bearer ' + process.env.QL_GH_DATA_TOKEN,
    'Accept': rawMode ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'User-Agent': 'quangloi-ecommerce-sync/1.0',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

function ghContentsUrl(pathname) {
  const repo = String(process.env.QL_GH_DATA_REPO || '').trim();
  const cleanPath = String(pathname || '').replace(/^\/+/, '');
  return `https://api.github.com/repos/${repo}/contents/${cleanPath}`;
}

async function readGitHubJson(pathname) {
  try {
    const resp = await fetch(ghContentsUrl(pathname), {
      method: 'GET',
      headers: ghHeaders(true),
      cache: 'no-store'
    });
    if (resp.status === 404) return null;
    if (!resp.ok) return null;
    return await resp.json();
  } catch (e) {
    return null;
  }
}

async function getGitHubFileSha(pathname) {
  try {
    const resp = await fetch(ghContentsUrl(pathname), {
      method: 'GET',
      headers: ghHeaders(false),
      cache: 'no-store'
    });
    if (!resp.ok) return null;
    const meta = await resp.json().catch(() => null);
    return meta && meta.sha ? meta.sha : null;
  } catch (e) {
    return null;
  }
}

async function writeGitHubJson(pathname, jsonStr, message, retry) {
  const sha = await getGitHubFileSha(pathname);
  const body = {
    message: message || `sync: update ${pathname}`,
    content: Buffer.from(jsonStr, 'utf8').toString('base64')
  };
  if (sha) body.sha = sha;
  const resp = await fetch(ghContentsUrl(pathname), {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(false)),
    body: JSON.stringify(body)
  });
  if (resp.status === 409 && !retry) {
    return writeGitHubJson(pathname, jsonStr, message, true);
  }
  if (!resp.ok) {
    const errTxt = await resp.text().catch(() => '');
    throw new Error(`GitHub Storage HTTP ${resp.status}: ${errTxt.slice(0, 160)}`);
  }
  return true;
}

async function deleteGitHubFile(pathname, message) {
  const sha = await getGitHubFileSha(pathname);
  if (!sha) return true;
  const resp = await fetch(ghContentsUrl(pathname), {
    method: 'DELETE',
    headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(false)),
    body: JSON.stringify({ message: message || `sync: reset ${pathname}`, sha })
  });
  return resp.ok || resp.status === 404;
}

async function readPrivateJson(pathname) {
  if (hasGitHubStorage()) {
    return readGitHubJson(pathname);
  }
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

  const useGitHub = hasGitHubStorage();
  if (!useGitHub && !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ ok: false, unconfigured: true, message: 'Kho lưu trữ đám mây chưa được cấu hình.' });
  }

  if (req.method === 'GET') {
    try {
      const now = Date.now();
      if (MEM_CACHE.payload && (now - MEM_CACHE.ts) < CACHE_TTL_MS) {
        return res.status(200).json(MEM_CACHE.payload);
      }
      const [productsRec, cmsRec, settingsRec, catsRec] = await Promise.all([
        readPrivateJson(ALLOWED_KINDS.products),
        readPrivateJson(ALLOWED_KINDS.siteCms),
        readPrivateJson(ALLOWED_KINDS.settings),
        readPrivateJson(ALLOWED_KINDS.categories)
      ]);
      const out = {
        ok: true,
        storage: useGitHub ? 'github' : 'blob',
        products: productsRec ? { ts: Number(productsRec.ts) || 0, delta: productsRec.delta || null, data: Array.isArray(productsRec.data) ? productsRec.data : null } : null,
        siteCms: cmsRec ? { ts: Number(cmsRec.ts) || 0, data: cmsRec.data || null } : null,
        settings: settingsRec ? { ts: Number(settingsRec.ts) || 0, data: sanitizePublicSettings(settingsRec.data) } : null,
        categories: catsRec ? { ts: Number(catsRec.ts) || 0, data: Array.isArray(catsRec.data) ? catsRec.data : null } : null
      };
      MEM_CACHE.ts = now;
      MEM_CACHE.payload = out;
      return res.status(200).json(out);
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
    const stamp = Date.now();
    MEM_CACHE.ts = 0;
    MEM_CACHE.payload = null;

    try {
      if (body.reset === true) {
        if (useGitHub) {
          await deleteGitHubFile(pathname, `sync(${body.kind}): reset by ${auth.u}`);
        } else {
          await del(pathname).catch(() => {});
        }
        return res.status(200).json({ ok: true, kind: body.kind, ts: stamp, reset: true, storage: useGitHub ? 'github' : 'blob' });
      }
      const payload = JSON.stringify({
        ts: stamp,
        data: body.data !== undefined ? body.data : null,
        delta: body.delta || null,
        by: auth.u
      });
      if (useGitHub) {
        await writeGitHubJson(pathname, payload, `sync(${body.kind}): updated by ${auth.u} at ${new Date(stamp).toISOString()}`);
      } else {
        await put(pathname, payload, {
          access: 'private',
          allowOverwrite: true,
          addRandomSuffix: false,
          contentType: 'application/json'
        });
      }
      return res.status(200).json({ ok: true, kind: body.kind, ts: stamp, storage: useGitHub ? 'github' : 'blob' });
    } catch (e) {
      return res.status(500).json({ ok: false, message: e && e.message ? e.message : 'Lỗi lưu dữ liệu lên máy chủ.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
};
