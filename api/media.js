const EXT_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf'
};

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end('Method Not Allowed');
  }

  const rawFile = String((req.query && req.query.f) || '').trim();
  if (!/^m-[a-f0-9]{16}\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(rawFile)) {
    return res.status(400).end('Invalid media file');
  }

  const token = process.env.QL_GH_DATA_TOKEN;
  const repo = String(process.env.QL_GH_DATA_REPO || '').trim();
  if (!token || !repo) {
    return res.status(503).end('Media storage not configured');
  }

  const ext = rawFile.split('.').pop().toLowerCase();
  const mime = EXT_MIME[ext] || 'application/octet-stream';

  try {
    const ghUrl = `https://api.github.com/repos/${repo}/contents/ql-media/${rawFile}`;
    const resp = await fetch(ghUrl, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/vnd.github.raw+json',
        'User-Agent': 'quangloi-ecommerce-media/1.0',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    if (!resp.ok) {
      return res.status(resp.status === 404 ? 404 : 502).end('Not Found');
    }

    const buf = Buffer.from(await resp.arrayBuffer());
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', String(buf.length));
      return res.status(200).end();
    }
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(500).end('Media error');
  }
};
