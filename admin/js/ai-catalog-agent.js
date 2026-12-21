/**
 * QUẢNG LỢI E-COMMERCE - AI CATALOG AGENT & TEMPLATE BATCH IMPORTER (v2.0)
 * Tự động bóc tách Ảnh sản phẩm, Thông số kỹ thuật phân nhóm & Mô tả chi tiết
 * chuẩn bố cục sản phẩm Quảng Lợi (mẫu chuẩn QL126 / Canon iR2925i) từ:
 *  - File Catalog / Brochure PDF, Ảnh, HTML
 *  - Link Catalog PDF / Link trang sản phẩm web
 *  - File Template Excel (.xlsx) / CSV nhập hàng loạt
 */
(function (window) {
  'use strict';

  const AI_CFG_KEY = 'ql_ai_config';
  const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const XLSX_CDN = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';

  const BRAND_LIST = [
    'Canon', 'Fujifilm', 'Ricoh', 'Konica Minolta', 'Sharp', 'Kyocera',
    'Toshiba', 'Xerox', 'HP', 'Brother', 'Epson', 'Pantum', 'Oki', 'Samsung',
    'Lexmark', 'Plustek', 'Kodak', 'Fujitsu', 'Avision', 'Kosmen', 'FujiE',
    'Kasami', 'Coway', 'Bingo', 'Magitech', 'Silicon', 'Ziba', 'Balion', 'Newland', 'Olivetti'
  ];

  const CAT_LABELS = {
    'may-photocopy': 'Máy photocopy',
    'may-in': 'Máy in',
    'may-scan': 'Máy scan tài liệu',
    'may-huy': 'Máy hủy tài liệu',
    'hut-am': 'Máy hút ẩm - Lọc khí',
    'ma-vach': 'Máy quét mã vạch',
    'vat-tu-may-in': 'Vật tư - Linh kiện Máy in',
    'vat-tu-may-photo': 'Vật tư - Linh kiện Máy photo',
    'cho-thue': 'Cho thuê máy photocopy'
  };

  // BẢO MẬT: Gemini API Key KHÔNG còn lưu lâu dài trong localStorage (nơi dùng chung với mọi trang
  // trên cùng tên miền github.io). Key chỉ giữ trong sessionStorage của tab hiện tại, tự xoá khi đóng tab.
  const AI_KEY_SESSION = 'ql_ai_key';
  function getAIConfig() {
    let cfg = { apiKey: '', model: 'gemini-2.5-flash' };
    try {
      const stored = JSON.parse(localStorage.getItem(AI_CFG_KEY) || '{}') || {};
      if (stored.apiKey) {
        // Di chuyển key cũ ra khỏi localStorage
        sessionStorage.setItem(AI_KEY_SESSION, stored.apiKey);
        delete stored.apiKey;
        localStorage.setItem(AI_CFG_KEY, JSON.stringify(stored));
      }
      cfg = Object.assign(cfg, stored);
      cfg.apiKey = sessionStorage.getItem(AI_KEY_SESSION) || '';
    } catch (e) { /* ignore */ }
    return cfg;
  }

  function saveAIConfig(cfg) {
    const { apiKey, ...rest } = cfg || {};
    localStorage.setItem(AI_CFG_KEY, JSON.stringify(rest));
    if (apiKey) sessionStorage.setItem(AI_KEY_SESSION, apiKey);
    else sessionStorage.removeItem(AI_KEY_SESSION);
  }

  function normStr(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function loadScriptOnce(src, globalCheck) {
    if (globalCheck()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Không tải được thư viện: ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensurePdfJs() {
    await loadScriptOnce(PDFJS_URL, () => !!window.pdfjsLib);
    if (window.pdfjsLib && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    }
    return window.pdfjsLib;
  }

  async function ensureXlsx() {
    await loadScriptOnce(XLSX_CDN, () => !!window.XLSX);
    return window.XLSX;
  }

  function uint8ToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(new Error('Lỗi đọc file'));
      r.readAsDataURL(file);
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('Lỗi đọc file'));
      r.readAsDataURL(file);
    });
  }

  function parseGoogleDriveId(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/(?:drive\.google\.com|drive\.usercontent\.google\.com)\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=|download\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{15,})/);
    if (m) return { id: m[1], kind: 'file' };
    const doc = s.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{15,})/);
    if (doc) return { id: doc[2], kind: doc[1] };
    return null;
  }

  function normalizeTargetUrl(raw) {
    const s = String(raw || '').trim();
    const gd = parseGoogleDriveId(s);
    if (gd) {
      if (gd.kind === 'file') return `https://drive.google.com/uc?export=download&confirm=t&id=${gd.id}`;
      return `https://docs.google.com/${gd.kind}/d/${gd.id}/export?format=pdf`;
    }
    return s;
  }

  function isBlockedOrLoginContent(text, url) {
    const head = String(text || '').slice(0, 6000);
    const low = head.toLowerCase();
    const isDrive = /drive\.google\.com|drive\.usercontent\.google\.com|docs\.google\.com|accounts\.google\.com/i.test(String(url || '') + ' ' + head);
    if (
      /just a moment\.\.\.|attention required!\s*\|\s*cloudflare|cf-browser-verification|verify you are human/i.test(head) ||
      /<title[^>]*>\s*(403|404|access denied|just a moment)/i.test(head)
    ) {
      return { blocked: true, reason: 'Website nguồn đang bật tường lửa chống bot (Cloudflare). Hãy tải file PDF hoặc copy thông số dán vào ô Văn bản!' };
    }
    if (
      /<title[^>]*>[^<]*(google drive:\s*sign-?in|sign in\s*-\s*google accounts|đăng nhập\s*-\s*tài khoản google)/i.test(head) ||
      /^title:\s*(google drive:\s*sign-?in|sign in\s*-\s*google accounts)/im.test(head) ||
      (isDrive && (low.includes('accounts.google.com/servicelogin') || low.includes('you need access') || low.includes('request access') || low.includes('cần có quyền truy cập')))
    ) {
      return {
        blocked: true,
        isDriveLogin: true,
        reason: 'Link Google Drive đang để chế độ riêng tư (yêu cầu đăng nhập Google) nên hệ thống không tải được file! Hãy vào Google Drive -> Chia sẻ -> chọn "Bất kỳ ai có đường liên kết" (Anyone with the link), hoặc tải file PDF về máy rồi chọn trực tiếp từ máy tính.'
      };
    }
    return { blocked: false };
  }

  function isNoiseImageUrl(u) {
    const low = String(u || '').toLowerCase();
    if (!low || low.startsWith('data:image/svg') || low.startsWith('data:image/gif')) return true;
    return /(logo|favicon|icon|avatar|facebook|fb-|zalo|youtube|twitter|instagram|badge|spinner|loading|placeholder|1x1|pixel|bo-cong-thuong|bct|thong-bao|payment|visa|mastercard|cart|flag|star|rating|arrow|btn|button|banner-ads|close\.png|check\.png|ssl\.gstatic\.com|accounts\.google\.com|images\/branding\/product)/.test(low);
  }

  function scoreProductImage(u, nameHint) {
    const low = String(u || '').toLowerCase();
    if (isNoiseImageUrl(low)) return -100;
    let sc = 0;
    if (/\.(jpe?g|png|webp)(\?|$)/i.test(low)) sc += 15;
    if (/(product|san-pham|sanpham|uploads|media|catalog|images|img\/products)/i.test(low)) sc += 25;
    if (/(thumb|small|mini|50x50|60x60|80x80|100x100)/i.test(low)) sc -= 12;
    if (/(large|big|full|origin|800|1000|1200)/i.test(low)) sc += 12;
    const tokens = normStr(nameHint).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && /\d/.test(w));
    tokens.forEach(t => { if (low.includes(t)) sc += 30; });
    return sc;
  }

  function rankImages(imgList, nameHint) {
    const uniq = [];
    const seen = new Set();
    (imgList || []).forEach(u => {
      const clean = String(u || '').trim();
      if (!clean || seen.has(clean) || isNoiseImageUrl(clean)) return;
      seen.add(clean);
      uniq.push(clean);
    });
    return uniq
      .map(u => ({ u, sc: scoreProductImage(u, nameHint) }))
      .filter(x => x.sc > -50)
      .sort((a, b) => b.sc - a.sc)
      .map(x => x.u)
      .slice(0, 8);
  }

  function nameFromUrlSlug(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const segs = u.pathname.split('/').filter(Boolean);
      const last = decodeURIComponent(segs[segs.length - 1] || '')
        .replace(/\.(html?|php|aspx?|pdf|jpe?g|png|webp)$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b(id|sp|p)\d+\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (last.length >= 4 && !/^(index|home|product|products|catalog|download)$/i.test(last)) {
        return last.replace(/\b([a-z])/g, (m, c) => c.toUpperCase());
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  function detectCategory(text, fallback) {
    const n = normStr(text);
    if (!n) return fallback || 'may-photocopy';
    if (/(cho thue|thue may|rental)/i.test(n)) return 'cho-thue';
    if (/(muc in|hop muc|cartridge\s*\d|toner|cum trong|cum say|drum unit|linh kien)/.test(n)) {
      if (/(ir|im\s*\d|mp\s*\d|apeos|bizhub|photocopy|npg-|c-exv|tk-)/.test(n)) return 'vat-tu-may-photo';
      return 'vat-tu-may-in';
    }
    if (/(hut am|loc khong khi|kosmen|fujie|coway|kasami|dehumidifier)/.test(n)) return 'hut-am';
    if (/(huy tai lieu|huy giay|shredder|bingo|magitech|silicon ps)/.test(n)) return 'may-huy';
    if (/(ma vach|barcode|newland|dau doc ma)/.test(n)) return 'ma-vach';
    if (/(may scan|may quet|scanner|plustek|kodak i|dr-c|dr-s|fi-7|fi-8|ads-)/.test(n)) return 'may-scan';
    if (/(photocopy|imagerunner|ir\s*2|ir-adv|apeos|bizhub|taskalfa|ecosys m\d|ricoh mp|ricoh im)/.test(n)) return 'may-photocopy';
    if (/(may in|laserjet|lbp|ecotank|pixma|imageclass|printer|in phun|in laser)/.test(n)) return 'may-in';
    return fallback || 'may-photocopy';
  }

  function mapCategoryInput(val) {
    const v = normStr(val).trim();
    if (!v) return '';
    if (CAT_LABELS[v]) return v;
    if (window.QLAdmin && window.QLAdmin.DataStore) {
      const cats = window.QLAdmin.DataStore.getCategories();
      const hit = cats.find(c => normStr(c.id) === v || normStr(c.name) === v);
      if (hit) return hit.id;
    }
    return detectCategory(v, '');
  }

  function detectBrand(text, fallback) {
    const low = String(text || '').toLowerCase();
    for (const b of BRAND_LIST) {
      if (low.includes(b.toLowerCase())) return b;
    }
    return fallback || '';
  }

  /* ==================== PDF EXTRACTOR (TEXT + COVER & PAGE-2 IMAGES) ==================== */
  async function extractPdfDetails(arrayBuffer) {
    const pdfjs = await ensurePdfJs();
    const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const total = Math.min(doc.numPages, 8);
    let fullText = '';
    let firstPageImg = '';
    let secondPageImg = '';

    for (let i = 1; i <= total; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      let lastY = null;
      const pageLines = [];
      let curLine = '';
      for (const it of tc.items) {
        const y = it.transform ? Math.round(it.transform[5]) : 0;
        if (lastY !== null && Math.abs(y - lastY) > 4) {
          if (curLine.trim()) pageLines.push(curLine.trim());
          curLine = it.str || '';
        } else {
          curLine += (curLine && it.str && !curLine.endsWith(' ') ? ' ' : '') + (it.str || '');
        }
        lastY = y;
      }
      if (curLine.trim()) pageLines.push(curLine.trim());
      fullText += `\n--- Trang ${i} ---\n` + pageLines.join('\n');

      if (i === 1 || i === 2) {
        try {
          const vp = page.getViewport({ scale: 1.35 });
          const canvas = document.createElement('canvas');
          const maxW = i === 1 ? 760 : 680;
          const ratio = vp.width > maxW ? maxW / vp.width : 1;
          canvas.width = Math.round(vp.width * ratio);
          canvas.height = Math.round(vp.height * ratio);
          const svp = page.getViewport({ scale: 1.35 * ratio });
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: svp }).promise;
          let dUrl = canvas.toDataURL('image/jpeg', 0.82);
          if (dUrl.length > 180000) dUrl = canvas.toDataURL('image/jpeg', 0.66);
          if (i === 1) firstPageImg = dUrl;
          else secondPageImg = dUrl;
        } catch (e) { /* ignore render fail */ }
      }
    }
    return { text: fullText.trim(), firstPageImg, secondPageImg, numPages: doc.numPages };
  }

  /* ==================== HTML EXTRACTOR (JSON-LD + OG + TABLES + DL + LISTS) ==================== */
  function extractFromHtml(htmlStr, pageUrl) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlStr, 'text/html');

    const resolveRel = (u) => {
      try { return new URL(String(u || '').trim(), pageUrl).href; } catch (e) { return String(u || '').trim(); }
    };

    let ldName = '', ldBrand = '', ldPrice = 0, ldDesc = '';
    const rawImages = [];

    // 1. Parse JSON-LD Product Schema (most Vietnamese e-commerce sites include this!)
    doc.querySelectorAll('script[type="application/ld+json"]').forEach(sc => {
      try {
        const obj = JSON.parse(sc.textContent || '');
        const nodes = Array.isArray(obj) ? obj : (obj['@graph'] || [obj]);
        nodes.forEach(n => {
          if (!n || typeof n !== 'object') return;
          const t = String(n['@type'] || '').toLowerCase();
          if (t.includes('product')) {
            if (n.name && !ldName) ldName = String(n.name).trim();
            if (n.description && !ldDesc) ldDesc = String(n.description).replace(/<[^>]+>/g, ' ').trim();
            if (n.brand) ldBrand = typeof n.brand === 'string' ? n.brand : (n.brand.name || '');
            if (n.image) {
              const imgs = Array.isArray(n.image) ? n.image : [n.image];
              imgs.forEach(im => {
                const u = typeof im === 'string' ? im : (im && im.url);
                if (u) rawImages.push(resolveRel(u));
              });
            }
            if (n.offers) {
              const off = Array.isArray(n.offers) ? n.offers[0] : n.offers;
              const pr = parseInt(String(off && (off.price || off.lowPrice) || '').replace(/[^\d]/g, ''), 10) || 0;
              if (pr > 10000) ldPrice = pr;
            }
          }
        });
      } catch (e) { /* ignore invalid JSON-LD */ }
    });

    const title = (
      ldName ||
      doc.querySelector('h1')?.textContent ||
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      doc.title || ''
    ).replace(/\s+/g, ' ').replace(/\s*[\-|–|]\s*(Quảng Lợi|An Phát|Phúc Anh|HACOM|Nguyễn Kim|Canon|Ricoh).*$/i, '').trim();

    const metaDesc = (
      ldDesc ||
      doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
      doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || ''
    ).trim();

    const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content');
    if (ogImg) rawImages.push(resolveRel(ogImg));

    doc.querySelectorAll('img').forEach(im => {
      const cands = [
        im.getAttribute('data-original'),
        im.getAttribute('data-large-image'),
        im.getAttribute('data-zoom-image'),
        im.getAttribute('data-src'),
        im.getAttribute('data-lazy-src'),
        im.getAttribute('src')
      ];
      const srcset = im.getAttribute('srcset') || im.getAttribute('data-srcset') || '';
      if (srcset) {
        const parts = srcset.split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
        if (parts.length) cands.unshift(parts[parts.length - 1]);
      }
      const picked = cands.find(u => u && !/^data:image\/(svg|gif)/i.test(u));
      if (picked) rawImages.push(resolveRel(picked));
    });

    const images = rankImages(rawImages, title);

    // 2. Extract specs from <table>, <dl>, and key-value <li>
    const tableSpecs = [];
    const seenSpec = new Set();
    const pushSpec = (lbl, val) => {
      const l = String(lbl || '').replace(/\s+/g, ' ').replace(/[:：]+$/, '').trim();
      const v = String(val || '').replace(/\s+/g, ' ').trim();
      if (!l || !v || l.length > 70 || v.length > 550) return;
      if (/^(sản phẩm|giá|mua ngay|liên hệ|chia sẻ|bình luận)$/i.test(l)) return;
      const k = normStr(l);
      if (seenSpec.has(k)) return;
      seenSpec.add(k);
      tableSpecs.push({ type: 'row', label: l, valueText: v });
    };

    doc.querySelectorAll('table tr').forEach(tr => {
      const cells = Array.from(tr.querySelectorAll('th, td')).map(c => c.textContent.replace(/\s+/g, ' ').trim());
      if (cells.length >= 2) pushSpec(cells[0], cells.slice(1).join(' · '));
    });
    doc.querySelectorAll('dl').forEach(dl => {
      const dts = dl.querySelectorAll('dt');
      const dds = dl.querySelectorAll('dd');
      for (let i = 0; i < Math.min(dts.length, dds.length); i++) {
        pushSpec(dts[i].textContent, dds[i].textContent);
      }
    });
    doc.querySelectorAll('li').forEach(li => {
      const txt = li.textContent.replace(/\s+/g, ' ').trim();
      const ci = txt.indexOf(':');
      if (ci > 2 && ci < 42 && txt.length < 240) {
        pushSpec(txt.slice(0, ci), txt.slice(ci + 1));
      }
    });

    doc.querySelectorAll('script, style, nav, footer, header, noscript, iframe, svg').forEach(el => el.remove());
    const rawText = (doc.body ? doc.body.innerText || doc.body.textContent : '')
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 320)
      .join('\n');

    return { title, brand: ldBrand, price: ldPrice, metaDesc, images, tableSpecs, text: rawText };
  }

  /* ==================== MARKDOWN EXTRACTOR (FOR JINA READER r.jina.ai) ==================== */
  function extractFromMarkdown(mdStr, pageUrl) {
    const md = String(mdStr || '');
    const resolveRel = (u) => {
      try { return new URL(String(u || '').trim(), pageUrl).href; } catch (e) { return String(u || '').trim(); }
    };

    let title = '';
    const mTitle = md.match(/^Title:\s*(.+)$/m) || md.match(/^#\s+(.+)$/m);
    if (mTitle) {
      title = mTitle[1].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s*[\-|–|]\s*(Quảng Lợi|An Phát|Phúc Anh|HACOM|Canon|Ricoh).*$/i, '').trim();
    }

    // Extract ALL markdown images: ![alt](url) and raw image URLs
    const rawImages = [];
    const imgRx = /!\[[^\]]*\]\((https?:\/\/[^)\s]+(?:\.[^)\s]+)?)\)/gi;
    let im;
    while ((im = imgRx.exec(md)) !== null) {
      rawImages.push(resolveRel(im[1]));
    }
    const bareImgRx = /(https?:\/\/[^\s"'<>()]+\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()]*)?)/gi;
    while ((im = bareImgRx.exec(md)) !== null) {
      rawImages.push(resolveRel(im[1]));
    }
    const images = rankImages(rawImages, title);

    // Extract Markdown tables: | Label | Value |
    const tableSpecs = [];
    const seenSpec = new Set();
    const lines = md.split(/\r?\n/);
    const cleanTextLines = [];

    for (const rawLine of lines) {
      const l = rawLine.trim();
      if (!l) continue;
      if (/^(Title:|URL Source:|Markdown Content:|Published Time:)/i.test(l)) continue;
      if (/^\|[\s\-:|]+\|$/.test(l)) continue; // table divider

      if (l.startsWith('|') && l.endsWith('|')) {
        const cols = l.slice(1, -1).split('|').map(c => c.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').trim());
        if (cols.length >= 2 && cols[0] && cols[1] && cols[0].length < 70 && cols[1].length < 500) {
          const k = normStr(cols[0].replace(/:$/, ''));
          if (!seenSpec.has(k) && !/^(thong so|hang muc|chi tiet|ten|mo ta)$/i.test(k)) {
            seenSpec.add(k);
            tableSpecs.push({ type: 'row', label: cols[0].replace(/:$/, ''), valueText: cols[1] });
          }
        }
        continue;
      }

      // Clean markdown links/images for readable text
      const cleaned = l
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[#>*\-\s]+/, '')
        .replace(/[*_`]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 4) cleanTextLines.push(cleaned);
    }

    return {
      title,
      images,
      tableSpecs,
      text: cleanTextLines.slice(0, 320).join('\n')
    };
  }

  /* ==================== MULTI-STRATEGY REMOTE FETCHER ==================== */
  async function fetchRemoteResource(rawUrl, onStatus) {
    const gd = parseGoogleDriveId(rawUrl);
    const url = normalizeTargetUrl(rawUrl);
    const isLikelyPdf = /\.pdf(\?|$)/i.test(url) || !!gd;

    // 1. Check if URL points to a product on THIS website (e.g. product-detail.html?id=QL126)
    try {
      const parsedU = new URL(url);
      const pid = parsedU.searchParams.get('id');
      if (pid && window.QLAdmin && window.QLAdmin.DataStore) {
        const localHit = window.QLAdmin.DataStore.getProducts().find(p => p.id === pid);
        if (localHit) {
          return { kind: 'local-product', product: localHit, url };
        }
      }
    } catch (e) { /* ignore */ }

    const targetUrls = gd && gd.kind === 'file'
      ? [
          `https://drive.usercontent.google.com/download?id=${gd.id}&export=download&confirm=t`,
          `https://drive.google.com/uc?export=download&confirm=t&id=${gd.id}`
        ]
      : [url];

    const attempts = [];
    targetUrls.forEach(tu => {
      attempts.push({ url: tu, mode: 'direct', type: 'raw' });
      attempts.push({ url: 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(tu), mode: 'codetabs', type: 'raw' });
      attempts.push({ url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(tu), mode: 'allorigins-raw', type: 'raw' });
      attempts.push({ url: 'https://corsproxy.io/?url=' + encodeURIComponent(tu), mode: 'corsproxy', type: 'raw' });
    });
    if (!isLikelyPdf) {
      attempts.push({ url: 'https://api.allorigins.win/get?url=' + encodeURIComponent(url), mode: 'allorigins-json', type: 'json-wrap' });
    }

    let lastErr = null;
    for (const att of attempts) {
      try {
        if (onStatus) onStatus(att.mode === 'direct' ? 'Đang tải link trực tiếp...' : `Đang đọc trang nguồn (${att.mode})...`);
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 14000);
        const res = await fetch(att.url, { signal: ctrl.signal });
        clearTimeout(tid);
        if (!res.ok) { lastErr = new Error('HTTP ' + res.status); continue; }

        if (att.type === 'json-wrap') {
          const j = await res.json();
          if (j && typeof j.contents === 'string' && j.contents.length > 150) {
            const blk = isBlockedOrLoginContent(j.contents, url);
            if (blk.blocked) {
              if (blk.isDriveLogin) throw new Error(blk.reason);
              lastErr = new Error(blk.reason);
              continue;
            }
            return { kind: 'html', text: j.contents, url };
          }
          continue;
        }

        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const headAscii = String.fromCharCode.apply(null, bytes.subarray(0, 5));
        const isPdf = headAscii === '%PDF-' || (ct.includes('pdf') && bytes.length > 400);
        const isImg = (ct.startsWith('image/') && !ct.includes('svg') && bytes.length > 400) || (/\.(png|jpe?g|webp)(\?|$)/i.test(url) && headAscii[0] !== '<');

        if (isPdf && bytes.length > 400 && headAscii === '%PDF-') {
          return { kind: 'pdf', bytes, url, mimeType: 'application/pdf' };
        }
        if (isImg && bytes.length > 400) {
          const mime = ct.startsWith('image/') ? ct.split(';')[0] : 'image/jpeg';
          return { kind: 'image', bytes, url, mimeType: mime };
        }
        const txt = new TextDecoder('utf-8').decode(bytes);
        const blk = isBlockedOrLoginContent(txt, url);
        if (blk.blocked) {
          lastErr = new Error(blk.reason);
          if (blk.isDriveLogin) break; // Drive login page won't succeed on other CORS proxies either
          continue;
        }
        if (txt.length > 250 && !gd) {
          return { kind: 'html', text: txt, url };
        }
        // If Drive returned HTML virus-scan warning page, extract download confirm link
        if (gd && /<form[^>]+id="download-form"/i.test(txt)) {
          const uuidM = txt.match(/name="uuid"\s+value="([^"]+)"/i);
          const confUrl = `https://drive.usercontent.google.com/download?id=${gd.id}&export=download&confirm=t` + (uuidM ? `&uuid=${encodeURIComponent(uuidM[1])}` : '');
          try {
            const r2 = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(confUrl));
            if (r2.ok) {
              const b2 = new Uint8Array(await r2.arrayBuffer());
              if (String.fromCharCode.apply(null, b2.subarray(0, 5)) === '%PDF-') {
                return { kind: 'pdf', bytes: b2, url, mimeType: 'application/pdf' };
              }
            }
          } catch (e) { /* ignore */ }
        }
      } catch (e) {
        lastErr = e;
      }
    }

    // Jina AI Reader: works on public web pages, skip Drive links that already hit login
    if (!gd) {
      try {
        if (onStatus) onStatus('Đang bóc tách nội dung & hình ảnh qua Jina Reader...');
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 18000);
        const res = await fetch('https://r.jina.ai/' + url, {
          signal: ctrl.signal,
          headers: { 'Accept': 'text/plain' }
        });
        clearTimeout(tid);
        if (res.ok) {
          const md = await res.text();
          const blk = isBlockedOrLoginContent(md, url);
          if (blk.blocked) throw new Error(blk.reason);
          if (md && md.length > 120) {
            return { kind: 'markdown', text: md, url };
          }
        }
      } catch (e) { lastErr = e; }
    }

    throw lastErr || new Error(gd
      ? 'Không tải được file từ link Google Drive này! Hãy mở quyền chia sẻ "Bất kỳ ai có đường liên kết" hoặc tải file PDF về máy rồi nạp trực tiếp.'
      : 'Website nguồn chặn đọc tự động (CORS/Cloudflare)');
  }

  /* ==================== UNIFORM QUẢNG LỢI FORMATTER (QL126 STANDARD) ==================== */
  function buildRichDescriptionHtml(data, imgUrl) {
    const parts = [];
    const prodName = data.name || 'Thiết bị văn phòng chính hãng';
    const upName = prodName.toUpperCase();
    const banner = data.headline || `${upName} – VẬN HÀNH VƯỢT TRỘI VỚI KHẢ NĂNG TƯƠNG THÍCH CAO`;
    parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:19px">${escapeHtml(banner)}</h3>`);

    const blocks = Array.isArray(data.descriptionSections) ? data.descriptionSections : [];
    const secondImg = data.secondImageUrl || '';

    if (blocks.length) {
      let insertedMain = false;
      let insertedSecond = false;
      blocks.forEach((sec, idx) => {
        if (sec.heading) {
          parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">${escapeHtml(sec.heading)}</h3>`);
        }
        if (sec.text) {
          parts.push(`<p>${escapeHtml(sec.text)}</p>`);
        }
        if (Array.isArray(sec.bullets) && sec.bullets.length) {
          parts.push('<ul>' + sec.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('') + '</ul>');
        }
        if (!insertedMain && idx === 0 && imgUrl) {
          parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prodName)}"><figcaption>${escapeHtml(prodName)}</figcaption></figure>`);
          insertedMain = true;
        }
        if (!insertedSecond && idx >= 2 && secondImg && secondImg !== imgUrl) {
          parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(secondImg)}" alt="${escapeHtml(prodName + ' - Tính năng')}"><figcaption>Tổng quan tính năng ${escapeHtml(prodName)}</figcaption></figure>`);
          insertedSecond = true;
        }
      });
      if (!insertedMain && imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prodName)}"><figcaption>${escapeHtml(prodName)}</figcaption></figure>`);
      }
    } else {
      const catLabel = CAT_LABELS[data.category] || 'Thiết bị văn phòng';
      const specMap = {};
      (data.specItems || []).forEach(it => {
        if (it && it.type !== 'group' && it.label && it.valueText) {
          specMap[normStr(it.label)] = it.valueText;
        }
      });
      const speedVal = specMap['toc do'] || specMap['toc do in'] || specMap['toc do in / sao chup'] || 'tốc độ cao, ổn định';
      const resVal = specMap['do phan giai'] || 'sắc nét tiêu chuẩn hãng';
      const paperVal = specMap['kho giay'] || specMap['kho giay ho tro'] || 'A3 / A4 linh hoạt';
      const trayVal = specMap['khay giay tieu chuan'] || 'khay nạp giấy dung lượng lớn';
      const memVal = specMap['bo nho ram'] || specMap['bo nho'] || 'cấu hình xử lý ổn định';
      const connVal = specMap['chuan ket noi'] || specMap['ket noi'] || 'USB / Mạng LAN tiện lợi';

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">${escapeHtml(prodName)} – Thiết kế hiện đại, dễ dàng thiết lập</h3>`);
      parts.push(`<p><b>${escapeHtml(prodName)}</b> là dòng ${escapeHtml(catLabel.toLowerCase())} chính hãng <b>${escapeHtml(data.brand || 'Quảng Lợi')}</b>, được thiết kế tối ưu cho môi trường làm việc chuyên nghiệp tại các cơ quan Nhà nước, tập đoàn, trường học và doanh nghiệp hiện đại.</p>`);
      if (imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prodName)}"><figcaption>${escapeHtml(prodName)}</figcaption></figure>`);
      }

      const featBullets = (Array.isArray(data.highlights) && data.highlights.length >= 2)
        ? data.highlights.slice(0, 6)
        : [
            `Tốc độ xử lý ấn tượng: ${speedVal}, hỗ trợ khổ giấy ${paperVal}.`,
            `Hệ thống nạp giấy chuyên nghiệp với ${trayVal}, hạn chế tối đa kẹt giấy.`,
            `Cấu hình mạnh mẽ (${memVal}), hỗ trợ kết nối ${connVal}.`,
            `Độ phân giải ${resVal}, cho bản in văn bản và bảng biểu sắc nét đồng đều.`
          ];
      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">Hiệu suất vượt trội &amp; Chất lượng hình ảnh sắc nét</h3>`);
      parts.push(`<p>Trang bị công nghệ xử lý hình ảnh tiên tiến của <b>${escapeHtml(data.brand || 'hãng')}</b>, <b>${escapeHtml(prodName)}</b> mang lại tốc độ vận hành nhanh chóng, tiết kiệm điện năng và tối ưu chi phí trên từng bản in.</p>`);
      parts.push('<ul>' + featBullets.map(h => `<li>${escapeHtml(h)}</li>`).join('') + '</ul>');

      if (secondImg && secondImg !== imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(secondImg)}" alt="${escapeHtml(prodName + ' - Tổng quan')}"><figcaption>Chi tiết ${escapeHtml(prodName)}</figcaption></figure>`);
      }

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">Cam kết chính hãng tại Tổng Đại Lý Quảng Lợi</h3>`);
      parts.push(`<p>Quý khách mua <b>${escapeHtml(prodName)}</b> tại <b>Công ty TNHH Thương mại và Dịch vụ Quảng Lợi</b> được đảm bảo 100% hàng chính hãng đầy đủ chứng từ CO/CQ, hóa đơn GTGT (VAT), miễn phí giao lắp đặt &amp; hướng dẫn vận hành tận nơi tại Hà Nội, bảo hành chính hãng 12 tháng. Hotline tư vấn kỹ thuật &amp; báo giá dự án: <b>0913 524 260 · 0977277516 · 0987782626 · 0345887622</b>.</p>`);
    }
    return parts.join('');
  }

  function findSimilarCatalogProduct(name, brand, category) {
    if (!window.QLAdmin || !window.QLAdmin.DataStore) return null;
    const all = window.QLAdmin.DataStore.getProducts();
    const tokens = normStr(name).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && /\d/.test(w));
    if (!tokens.length) return null;
    let best = null, bestSc = 0;
    for (const p of all) {
      const pn = normStr(p.name);
      let sc = 0;
      tokens.forEach(t => { if (pn.includes(t)) sc += 10; });
      if (brand && normStr(p.brand) === normStr(brand)) sc += 2;
      if (sc > bestSc) { bestSc = sc; best = p; }
    }
    return bestSc >= 10 ? best : null;
  }

  function localSmartExtract(rawText, hints) {
    const text = String(rawText || '').trim();
    const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const firstNonEmpty = lines.find(l => !/^---\s*Trang/i.test(l) && l.length >= 5 && l.length <= 125 && !/^https?:/i.test(l)) || '';
    const slugName = hints.url ? nameFromUrlSlug(hints.url) : '';
    const name = hints.name || hints.title || slugName || firstNonEmpty || 'Thiết bị văn phòng chính hãng';
    const combined = [name, text.slice(0, 2400), hints.url || ''].join('\n');
    const brand = hints.brand || detectBrand(combined, 'Chính hãng');
    const category = hints.category || detectCategory(combined, 'may-photocopy');

    // If user didn't get an image from web, try matching same model in local catalog
    const similarProd = findSimilarCatalogProduct(name, brand, category);

    let price = Number(hints.price) || 0;
    if (!price) {
      const pm = text.match(/(\d{1,3}(?:[.,]\d{3}){2,3})\s*(?:đ|₫|vnd|vnđ)/i);
      if (pm) price = parseInt(pm[1].replace(/[.,]/g, ''), 10) || 0;
    }

    const standardProbes = [
      ['Loại máy', /(?:loại máy|dòng máy|type|machine type)[^\n:]{0,25}[:\-]\s*([^\n]{4,95})/i],
      ['Chức năng chuẩn', /(?:chức năng chuẩn|chức năng chính|chức năng|functions)[^\n:]{0,20}[:\-]\s*([^\n]{4,110})/i],
      ['Tốc độ', /(?:tốc độ\s*(?:in|copy|sao chụp|quét)?|print speed|copy speed)[^\n:]{0,20}[:\-]\s*([^\n]{3,95})/i],
      ['Khổ giấy', /(?:khổ giấy|kích thước giấy|paper size|media size)[^\n:]{0,20}[:\-]\s*([^\n]{2,95})/i],
      ['Bộ nhớ ram', /(?:bộ nhớ|memory|ram|ổ cứng|ssd|hdd)[^\n:]{0,20}[:\-]\s*([^\n]{3,95})/i],
      ['Khay giấy tiêu chuẩn', /(?:khay giấy tiêu chuẩn|khay giấy chính|khay chính|paper capacity|standard paper)[^\n:]{0,25}[:\-]\s*([^\n]{3,95})/i],
      ['Khay giấy tay', /(?:khay giấy tay|khay đa năng|bypass|multi-purpose)[^\n:]{0,25}[:\-]\s*([^\n]{2,90})/i],
      ['Độ phân giải', /(?:độ phân giải|resolution)[^\n:]{0,20}[:\-]\s*([^\n]{4,95})/i],
      ['Phóng to – thu nhỏ', /(?:phóng to|thu nhỏ|zoom|magnification)[^\n:]{0,20}[:\-]\s*([^\n]{4,70})/i],
      ['Bộ nạp và đảo mặt bản gốc', /(?:dadf|ardf|bộ nạp|nạp bản gốc)[^\n:]{0,25}[:\-]\s*([^\n]{3,100})/i],
      ['Bộ đảo bản sao', /(?:duplex|đảo bản sao|in 2 mặt|in hai mặt)[^\n:]{0,25}[:\-]\s*([^\n]{2,90})/i],
      ['Chức năng in', /(?:chức năng in|in qua mạng|ngôn ngữ in|ngôn ngữ mô tả trang|pdl)[^\n:]{0,25}[:\-]\s*([^\n]{4,110})/i],
      ['Chức năng scan', /(?:chức năng scan|scan màu|quét màu|scan to)[^\n:]{0,25}[:\-]\s*([^\n]{4,110})/i],
      ['Tốc độ scan', /(?:tốc độ scan|tốc độ quét|scan speed)[^\n:]{0,20}[:\-]\s*([^\n]{4,90})/i],
      ['Chuẩn kết nối', /(?:chuẩn kết nối|kết nối giao diện|cổng kết nối|kết nối|interface)[^\n:]{0,25}[:\-]\s*([^\n]{4,115})/i],
      ['Chức năng đặc biệt', /(?:màn hình|bảng điều khiển|chức năng đặc biệt)[^\n:]{0,25}[:\-]\s*([^\n]{4,125})/i],
      ['Kích thước & Trọng lượng', /(?:kích thước|dimensions|trọng lượng|weight)[^\n:]{0,25}[:\-]\s*([^\n]{5,115})/i],
      ['Sử dụng mực', /(?:sử dụng mực|hộp mực|mực in|toner|cartridge)[^\n:]{0,25}[:\-]\s*([^\n]{3,95})/i],
      ['Xuất xứ', /(?:xuất xứ|origin|made in|sản xuất tại)[^\n:]{0,20}[:\-]\s*([^\n]{3,75})/i]
    ];

    const cleanSpecVal = (v) => {
      const s = String(v || '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/\/\/[^\s)]+/g, '')
        .replace(/^[#*>\-\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!s || s.length < 2 || /^(thông số kỹ thuật|chi tiết|xem thêm)$/i.test(s)) return '';
      return s;
    };

    const probedMap = new Map();
    probedMap.set('Tên sản phẩm', name);
    standardProbes.forEach(([lbl, rx]) => {
      const m = text.match(rx);
      const v = m && m[1] ? cleanSpecVal(m[1]) : '';
      if (v) probedMap.set(lbl, v);
    });

    // Also pull from extracted HTML/Markdown tableSpecs into probedMap if missing
    if (Array.isArray(hints.tableSpecs) && hints.tableSpecs.length) {
      hints.tableSpecs.forEach(row => {
        const lk = normStr(row.label);
        if (!probedMap.has('Tốc độ') && /toc do/.test(lk)) probedMap.set('Tốc độ', row.valueText);
        else if (!probedMap.has('Khổ giấy') && /kho giay|paper size/.test(lk)) probedMap.set('Khổ giấy', row.valueText);
        else if (!probedMap.has('Độ phân giải') && /do phan giai|resolution/.test(lk)) probedMap.set('Độ phân giải', row.valueText);
        else if (!probedMap.has('Chuẩn kết nối') && /ket noi|interface/.test(lk)) probedMap.set('Chuẩn kết nối', row.valueText);
        else if (!probedMap.has('Bộ nhớ ram') && /bo nho|ram|memory/.test(lk)) probedMap.set('Bộ nhớ ram', row.valueText);
        else if (!probedMap.has('Chức năng chuẩn') && /chuc nang/.test(lk)) probedMap.set('Chức năng chuẩn', row.valueText);
        else if (!probedMap.has('Xuất xứ') && /xuat xu|origin/.test(lk)) probedMap.set('Xuất xứ', row.valueText);
      });
    }

    if (!probedMap.has('Loại máy')) probedMap.set('Loại máy', (CAT_LABELS[category] || 'Thiết bị văn phòng') + ' chính hãng ' + brand);
    if (!probedMap.has('Bảo hành')) probedMap.set('Bảo hành', '12 tháng chính hãng tại Quảng Lợi');

    const specItems = [{ type: 'group', label: 'THÔNG SỐ KỸ THUẬT CHI TIẾT' }];
    const seenLbl = new Set();

    probedMap.forEach((val, lbl) => {
      const k = normStr(lbl);
      if (val && !seenLbl.has(k)) {
        seenLbl.add(k);
        specItems.push({ type: 'row', label: lbl, valueText: val });
      }
    });

    if (Array.isArray(hints.tableSpecs) && hints.tableSpecs.length) {
      hints.tableSpecs.forEach(row => {
        const k = normStr(row.label);
        if (k && row.valueText && !seenLbl.has(k)) {
          seenLbl.add(k);
          specItems.push({ type: 'row', label: row.label, valueText: row.valueText });
        }
      });
    }

    lines.forEach(line => {
      if (/^---\s*Trang/i.test(line)) return;
      const ci = line.indexOf(':');
      if (ci > 1 && ci < 48 && line.length - ci > 2 && !/^https?$/i.test(line.slice(0, ci))) {
        const lbl = line.slice(0, ci).trim();
        const val = line.slice(ci + 1).trim();
        const k = normStr(lbl);
        if (val && val.length < 360 && !seenLbl.has(k) && !/^(gia|lien he|hotline|email|dia chi|chia se|luot xem)$/i.test(k)) {
          seenLbl.add(k);
          specItems.push({ type: 'row', label: lbl, valueText: val });
        }
      }
    });

    // If still very few specs and a matching model exists in catalog, enrich with its specs
    if (specItems.length <= 5 && similarProd && similarProd.specs) {
      const simLines = Array.isArray(similarProd.specs) ? similarProd.specs : String(similarProd.specs).split(/\r?\n/);
      simLines.forEach(l => {
        const ci = String(l).indexOf(':');
        if (ci > 1 && ci < 45) {
          const lbl = l.slice(0, ci).trim(), val = l.slice(ci + 1).trim();
          const k = normStr(lbl);
          if (val && !seenLbl.has(k)) { seenLbl.add(k); specItems.push({ type: 'row', label: lbl, valueText: val }); }
        }
      });
    }

    const highlights = [];
    if (hints.metaDesc && hints.metaDesc.length >= 25) highlights.push(hints.metaDesc.slice(0, 220));
    lines.forEach(l => {
      if (highlights.length >= 6) return;
      if (l.length >= 28 && l.length <= 195 && !/^---\s*Trang/i.test(l) && !/^https?:/i.test(l) && l.indexOf(':') === -1 && !/^(trang chủ|danh mục|giỏ hàng|đăng nhập)/i.test(l)) {
        highlights.push(l);
      }
    });

    const imgUrl = hints.imageUrl
      || (Array.isArray(hints.images) && hints.images[0])
      || hints.pdfThumb
      || (similarProd && similarProd.image)
      || '';
    const secondImg = (Array.isArray(hints.images) && hints.images[1])
      || hints.pdfThumb2
      || '';
    const origin = probedMap.get('Xuất xứ') || (similarProd && similarProd.origin) || '';

    const data = {
      name,
      brand,
      category,
      origin,
      price,
      oldPrice: Number(hints.oldPrice) || 0,
      specItems,
      highlights,
      imageUrl: imgUrl,
      secondImageUrl: secondImg,
      promoText: [
        'Giảm ngay 3-5% vật tư mực in chính hãng khi mua kèm máy',
        'Miễn phí giao hàng, lắp đặt & cài đặt in/scan mạng nội thành Hà Nội',
        'Tặng gói bảo trì định kỳ & hỗ trợ kỹ thuật tận nơi trong 12 tháng',
        'Đầy đủ CO/CQ chứng nhận xuất xứ, chất lượng & hóa đơn GTGT (VAT)'
      ]
    };
    data.descriptionHtml = buildRichDescriptionHtml(data, imgUrl);
    data.description = [hints.metaDesc].concat(highlights).filter(Boolean).join('\n\n')
      || `${name} chính hãng ${brand}, đầy đủ CO/CQ, bảo hành 12 tháng tại Công ty Quảng Lợi.`;
    return data;
  }

  async function callGeminiExtractor(parts, hints, aiCfg) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiCfg.model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`;
    const catList = Object.entries(CAT_LABELS).map(([k, v]) => `"${k}" (${v})`).join(', ');
    const prompt = [
      'Bạn là Chuyên gia Kỹ thuật Thiết bị Văn phòng của Công ty TNHH TM & DV Quảng Lợi (quangloi.com.vn).',
      'Hãy đọc kỹ tài liệu/brochure/webpage đính kèm và trích xuất ĐẦY ĐỦ thông số + bài mô tả theo ĐÚNG MẪU CHUẨN CỦA WEBSITE QUẢNG LỢI (giống trang sản phẩm Fujifilm Apeos 3560 QL126 / Canon iR2925i) bằng TIẾNG VIỆT thành 1 JSON thuần (không bọc markdown ```).',
      'Cấu trúc JSON bắt buộc:',
      '{',
      '  "name": "Tên đầy đủ của sản phẩm (VD: Máy photocopy Fujifilm Apeos 3560)",',
      '  "brand": "Tên hãng (Canon, Fujifilm, Ricoh, Konica Minolta, Sharp, Kyocera, HP, Brother, Epson, Kodak, Plustek, Kosmen, Bingo...)",',
      '  "category": "Chọn 1 mã chính xác trong: ' + catList + '",',
      '  "origin": "Xuất xứ (VD: Việt Nam, Nhật Bản, Hàn Quốc, Trung Quốc...)",',
      '  "price": 0,',
      '  "oldPrice": 0,',
      '  "headline": "Tiêu đề nổi bật in hoa kiểu: MÁY PHOTOCOPY [TÊN MÁY] SỬ DỤNG VƯỢT TRỘI VỚI KHẢ NĂNG TƯƠNG THÍCH CAO",',
      '  "specItems": [',
      '    {"type": "group", "label": "THÔNG SỐ CHUNG"},',
      '    {"type": "row", "label": "Tên sản phẩm", "valueText": "..."},',
      '    {"type": "row", "label": "Loại máy", "valueText": "..."},',
      '    {"type": "row", "label": "Chức năng chuẩn", "valueText": "..."},',
      '    {"type": "row", "label": "Tốc độ", "valueText": "..."},',
      '    {"type": "row", "label": "Khổ giấy", "valueText": "..."},',
      '    {"type": "row", "label": "Bộ nhớ ram", "valueText": "..."},',
      '    {"type": "row", "label": "Khay giấy tiêu chuẩn", "valueText": "..."},',
      '    {"type": "row", "label": "Khay giấy tay", "valueText": "..."},',
      '    {"type": "row", "label": "Độ phân giải", "valueText": "..."},',
      '    {"type": "row", "label": "Phóng to – thu nhỏ", "valueText": "..."},',
      '    {"type": "row", "label": "Bộ nạp và đảo mặt bản gốc", "valueText": "..."},',
      '    {"type": "row", "label": "Bộ đảo bản sao", "valueText": "..."},',
      '    {"type": "row", "label": "Chức năng in", "valueText": "..."},',
      '    {"type": "row", "label": "Chức năng scan", "valueText": "..."},',
      '    {"type": "row", "label": "Tốc độ scan", "valueText": "..."},',
      '    {"type": "row", "label": "Chuẩn kết nối", "valueText": "..."},',
      '    {"type": "row", "label": "Chức năng đặc biệt", "valueText": "..."},',
      '    {"type": "row", "label": "Kích thước & Trọng lượng", "valueText": "..."},',
      '    {"type": "row", "label": "Sử dụng mực", "valueText": "..."},',
      '    {"type": "row", "label": "Xuất xứ", "valueText": "..."},',
      '    {"type": "row", "label": "Bảo hành", "valueText": "12 tháng (theo tiêu chuẩn NSX)"},',
      '    {"type": "group", "label": "IN"},',
      '    {"type": "group", "label": "COPY"},',
      '    {"type": "group", "label": "QUÉT (SCAN)"}',
      '  ],',
      '  "descriptionSections": [',
      '    {"heading": "Thiết kế nhỏ gọn, hiện đại & dễ dàng thiết lập", "text": "Mô tả kiểu dáng, kích thước, khay giấy...", "bullets": ["Ưu điểm 1", "Ưu điểm 2"]},',
      '    {"heading": "Chất lượng hình ảnh vượt trội & bản in sắc nét", "text": "Phân tích độ phân giải, công nghệ in/mực...", "bullets": ["Ưu điểm 1", "Ưu điểm 2"]},',
      '    {"heading": "Khởi động nhanh & hiệu suất vận hành cao", "text": "Tốc độ in/scan 2 mặt, nạp giấy tự động...", "bullets": ["Hiệu suất 1", "Hiệu suất 2"]},',
      '    {"heading": "Kết nối thông minh & cam kết chính hãng tại Quảng Lợi", "text": "Kết nối LAN/Wi-Fi, bảo mật và cam kết CO/CQ, VAT, bảo hành 12 tháng tại Quảng Lợi.", "bullets": []}',
      '  ],',
      '  "promoText": ["Giảm ngay 3-5% vật tư mực in chính hãng khi mua kèm máy", "Miễn phí giao hàng, lắp đặt nội thành Hà Nội", "Bảo hành chính hãng 12 tháng, đầy đủ CO/CQ & VAT"]',
      '}',
      'Lưu ý: Chỉ đưa vào các hạng mục phù hợp với loại thiết bị, không bịa đặt thông số sai sự thật.',
      hints.name ? ('Gợi ý tên sản phẩm: ' + hints.name) : '',
      hints.brand ? ('Gợi ý hãng: ' + hints.brand) : '',
      hints.category ? ('Gợi ý danh mục: ' + hints.category) : ''
    ].filter(Boolean).join('\n');

    const reqParts = parts.concat([{ text: prompt }]);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: reqParts }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) {
      let msg = 'Gemini HTTP ' + res.status;
      try { const ej = await res.json(); if (ej.error && ej.error.message) msg = ej.error.message; } catch (e) { /* ignore */ }
      throw new Error(msg);
    }
    const json = await res.json();
    const rawOut = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawOut.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    parsed.category = mapCategoryInput(parsed.category) || hints.category || detectCategory(parsed.name || '', 'may-photocopy');
    parsed.brand = parsed.brand || hints.brand || detectBrand(parsed.name || '', 'Chính hãng');
    const imgUrl = hints.imageUrl || (Array.isArray(hints.images) && hints.images[0]) || hints.pdfThumb || '';
    const secondImg = (Array.isArray(hints.images) && hints.images[1]) || hints.pdfThumb2 || '';
    parsed.imageUrl = imgUrl;
    parsed.secondImageUrl = secondImg;
    parsed.descriptionHtml = buildRichDescriptionHtml(parsed, imgUrl);
    parsed.description = (parsed.descriptionSections || []).map(s => [s.heading, s.text, ...(s.bullets || [])].filter(Boolean).join('\n')).join('\n\n');
    return parsed;
  }

  /**
   * Core AI Agent pipeline: takes { file, url, rawText, hints, allowFallback }, returns structured product data
   */
  async function runCatalogAgent({ file, url, rawText, hints = {}, onStatus, allowFallback = true }) {
    const aiCfg = getAIConfig();
    const hasGemini = !!(aiCfg.apiKey && aiCfg.apiKey.trim().length > 10);
    const geminiParts = [];
    let collectedText = String(rawText || '').trim();
    const mergedHints = Object.assign({}, hints);
    if (url) mergedHints.url = normalizeTargetUrl(url);
    let fetchWarning = '';

    // 1. Acquire content from File
    if (file) {
      if (onStatus) onStatus(`Đang đọc file [${file.name}]...`);
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        try {
          const pdfInfo = await extractPdfDetails(buf);
          collectedText = [pdfInfo.text, collectedText].filter(Boolean).join('\n');
          if (pdfInfo.firstPageImg) mergedHints.pdfThumb = pdfInfo.firstPageImg;
          if (pdfInfo.secondPageImg) mergedHints.pdfThumb2 = pdfInfo.secondPageImg;
        } catch (e) { /* fallback to Gemini inline_data */ }
        if (bytes.length <= 18 * 1024 * 1024) {
          geminiParts.push({ inline_data: { mime_type: 'application/pdf', data: uint8ToBase64(bytes) } });
        }
        if (file.size <= 2.4 * 1024 * 1024) {
          mergedHints.catalogDataUrl = await fileToDataUrl(file);
          mergedHints.catalogFileName = file.name;
        }
      } else if (/^image\//.test(file.type) || /\.(png|jpe?g|webp)$/i.test(lower)) {
        const b64 = await fileToBase64(file);
        const dataUrl = await fileToDataUrl(file);
        mergedHints.imageUrl = mergedHints.imageUrl || dataUrl;
        geminiParts.push({ inline_data: { mime_type: file.type || 'image/jpeg', data: b64 } });
      } else {
        const txt = await file.text();
        if (/\.(html?|xhtml)$/i.test(lower)) {
          const parsedHtml = extractFromHtml(txt, '');
          mergedHints.title = mergedHints.title || parsedHtml.title;
          mergedHints.brand = mergedHints.brand || parsedHtml.brand;
          mergedHints.price = mergedHints.price || parsedHtml.price;
          mergedHints.metaDesc = parsedHtml.metaDesc;
          mergedHints.tableSpecs = parsedHtml.tableSpecs;
          mergedHints.images = parsedHtml.images;
          collectedText = [parsedHtml.text, collectedText].filter(Boolean).join('\n');
        } else {
          collectedText = [txt, collectedText].filter(Boolean).join('\n');
        }
      }
    }

    // 2. Acquire content from URL (ALWAYS fetch URL even if template notes/rawText exist!)
    if (!file && url) {
      mergedHints.catalogUrl = normalizeTargetUrl(url);
      try {
        const res = await fetchRemoteResource(url, onStatus);
        if (res.kind === 'local-product' && res.product) {
          const lp = res.product;
          mergedHints.title = mergedHints.title || lp.name;
          mergedHints.brand = mergedHints.brand || lp.brand;
          mergedHints.category = mergedHints.category || lp.category;
          mergedHints.price = mergedHints.price || lp.price;
          mergedHints.imageUrl = mergedHints.imageUrl || lp.image;
          const spLines = Array.isArray(lp.specs) ? lp.specs.join('\n') : String(lp.specs || '');
          collectedText = [lp.name, spLines, lp.description || '', collectedText].filter(Boolean).join('\n');
        } else if (res.kind === 'pdf') {
          if (onStatus) onStatus('Đang giải mã & trích xuất ảnh từ PDF Catalog...');
          try {
            const pdfInfo = await extractPdfDetails(res.bytes.buffer);
            collectedText = [pdfInfo.text, collectedText].filter(Boolean).join('\n');
            if (pdfInfo.firstPageImg) mergedHints.pdfThumb = pdfInfo.firstPageImg;
            if (pdfInfo.secondPageImg) mergedHints.pdfThumb2 = pdfInfo.secondPageImg;
          } catch (e) { /* ignore */ }
          if (res.bytes.length <= 18 * 1024 * 1024) {
            geminiParts.push({ inline_data: { mime_type: 'application/pdf', data: uint8ToBase64(res.bytes) } });
          }
        } else if (res.kind === 'image') {
          const b64 = uint8ToBase64(res.bytes);
          mergedHints.imageUrl = mergedHints.imageUrl || res.url;
          geminiParts.push({ inline_data: { mime_type: res.mimeType, data: b64 } });
        } else if (res.kind === 'html') {
          const h = extractFromHtml(res.text, res.url);
          mergedHints.title = mergedHints.title || h.title;
          mergedHints.brand = mergedHints.brand || h.brand;
          mergedHints.price = mergedHints.price || h.price;
          mergedHints.metaDesc = h.metaDesc;
          mergedHints.images = h.images;
          mergedHints.tableSpecs = h.tableSpecs;
          const tblTxt = h.tableSpecs.length ? ('\nBảng thông số:\n' + h.tableSpecs.map(r => `${r.label}: ${r.valueText}`).join('\n')) : '';
          collectedText = [h.text + tblTxt, collectedText].filter(Boolean).join('\n');
        } else if (res.kind === 'markdown') {
          const m = extractFromMarkdown(res.text, res.url);
          mergedHints.title = mergedHints.title || m.title;
          mergedHints.images = m.images;
          mergedHints.tableSpecs = m.tableSpecs;
          const tblTxt = m.tableSpecs.length ? ('\nBảng thông số:\n' + m.tableSpecs.map(r => `${r.label}: ${r.valueText}`).join('\n')) : '';
          collectedText = [m.text + tblTxt, collectedText].filter(Boolean).join('\n');
        } else {
          collectedText = [res.text, collectedText].filter(Boolean).join('\n');
        }
      } catch (fetchErr) {
        fetchWarning = fetchErr.message || 'Không tải trực tiếp được link';
        const slugFallback = parseGoogleDriveId(url) ? '' : nameFromUrlSlug(url);
        if ((!allowFallback && !collectedText && !mergedHints.name) || (!collectedText && !mergedHints.name && !slugFallback)) {
          throw fetchErr;
        }
        // Fallback: synthesize from URL slug + template hints/notes so batch rows still build uniform specs & description
        if (onStatus) onStatus('Web nguồn chặn CORS — đang tự nhận diện từ tên/URL & ghi chú...');
        if (slugFallback && !mergedHints.title) mergedHints.title = slugFallback;
      }
    }

    // 3. Run Gemini AI if configured, otherwise Local Smart Extractor
    if (hasGemini) {
      if (onStatus) onStatus(`AI (${aiCfg.model}) đang phân tích & soạn chuẩn bố cục Quảng Lợi...`);
      const parts = geminiParts.slice();
      if (collectedText) parts.push({ text: 'Nội dung trích xuất từ tài liệu/trang web:\n' + collectedText.slice(0, 45000) });
      if (!parts.length && (mergedHints.name || mergedHints.title)) {
        parts.push({ text: `Sản phẩm: ${mergedHints.name || mergedHints.title}\nHãng: ${mergedHints.brand || ''}\nLink nguồn: ${url || ''}` });
      }
      if (parts.length) {
        try {
          const aiResult = await callGeminiExtractor(parts, mergedHints, aiCfg);
          return { result: aiResult, mode: 'gemini', hints: mergedHints, warning: fetchWarning };
        } catch (err) {
          if (onStatus) onStatus('Gemini lỗi (' + err.message + '), chuyển sang bộ tách cục bộ...');
          return { result: localSmartExtract(collectedText, mergedHints), mode: 'local-fallback', hints: mergedHints, warning: err.message };
        }
      }
    }

    if (!collectedText && !mergedHints.imageUrl && !mergedHints.pdfThumb && !mergedHints.name && !mergedHints.title) {
      throw new Error('Không đọc được nội dung từ link/file này. Hãy tải file PDF về máy hoặc dán thông số vào ô Văn bản!');
    }
    if (onStatus) onStatus('Đang chuẩn hóa Thông số kỹ thuật, Ảnh & Mô tả theo mẫu Quảng Lợi...');
    return { result: localSmartExtract(collectedText, mergedHints), mode: 'local', hints: mergedHints, warning: fetchWarning };
  }

  // ==================== TEMPLATE EXCEL / CSV GENERATOR ====================
  async function downloadProductTemplate() {
    const headers = [
      'Danh muc (ID hoac Ten)',
      'Thuong hieu (Hang)',
      'Ten san pham (De trong neu lay tu link)',
      'Gia ban VND (0 = Lien he)',
      'Gia niem yet VND',
      'Ton kho',
      'Link Catalog / Link San Pham *',
      'Link Anh San Pham (Tuy chon)',
      'Thong so / Mo ta bo sung (Tuy chon)'
    ];
    const sampleRows = [
      [
        'Máy photocopy',
        'Fujifilm',
        'Máy photocopy Fujifilm Apeos 3560',
        0,
        0,
        10,
        'https://vanhaitech86-lab.github.io/quangloi-ecommerce/pages/product-detail.html?id=QL126',
        '',
        'Tốc độ: tối đa 35 trang/phút (A4)\nKhổ giấy: tối đa A3\nBộ nhớ ram: 4GB + SSD 128GB\nĐộ phân giải: 1200 x 1200 dpi'
      ],
      [
        'Máy in',
        'Brother',
        'Máy in laser Brother HL-L2366DW',
        4250000,
        4900000,
        15,
        '',
        '',
        'Loại máy: Máy in laser đen trắng A4\nTốc độ: 30 trang/phút\nBộ đảo bản sao: In 2 mặt tự động Duplex\nChuẩn kết nối: USB 2.0, LAN, Wi-Fi'
      ],
      [
        'Máy scan tài liệu',
        'Plustek',
        'Máy scan Plustek SmartOffice PS3150U',
        0,
        0,
        8,
        '',
        '',
        'Tốc độ scan: 50 trang/phút (100 ảnh/phút)\nKhổ giấy: A4\nChuẩn kết nối: USB 2.0'
      ]
    ];

    try {
      const XLSX = await ensureXlsx();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
      ws['!cols'] = [
        { wch: 24 }, { wch: 16 }, { wch: 32 }, { wch: 18 },
        { wch: 16 }, { wch: 10 }, { wch: 42 }, { wch: 30 }, { wch: 44 }
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Template_San_Pham');
      const catRows = [['Mã Danh Mục (ID)', 'Tên Danh Mục Trên Web']].concat(
        Object.entries(CAT_LABELS).map(([k, v]) => [k, v])
      );
      const wsCat = XLSX.utils.aoa_to_sheet(catRows);
      wsCat['!cols'] = [{ wch: 24 }, { wch: 32 }];
      XLSX.utils.book_append_sheet(wb, wsCat, 'Danh_Sach_Danh_Muc');
      XLSX.writeFile(wb, 'Template_Nhap_San_Pham_AI_Quang_Loi.xlsx');
      if (window.QLAdmin) window.QLAdmin.showToast('Đã tải Template Excel', 'Hãy điền danh sách link/sản phẩm rồi bấm "Nhập Template Tự Động"!', 'success');
    } catch (e) {
      let csv = '\uFEFF' + headers.map(h => `"${h}"`).join(',') + '\r\n';
      sampleRows.forEach(r => {
        csv += r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\r\n';
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Template_Nhap_San_Pham_AI_Quang_Loi.csv';
      document.body.appendChild(a); a.click(); a.remove();
    }
  }

  async function parseTemplateFile(file) {
    const lower = file.name.toLowerCase();
    let rows = [];
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const XLSX = await ensureXlsx();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    } else {
      const text = await file.text();
      const parsed = [];
      let cur = [], val = '', inQ = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], nx = text[i + 1];
        if (ch === '"' && inQ && nx === '"') { val += '"'; i++; }
        else if (ch === '"') inQ = !inQ;
        else if (ch === ',' && !inQ) { cur.push(val); val = ''; }
        else if ((ch === '\n' || ch === '\r') && !inQ) {
          if (ch === '\r' && nx === '\n') i++;
          cur.push(val); val = '';
          if (cur.some(x => String(x).trim() !== '')) parsed.push(cur);
          cur = [];
        } else val += ch;
      }
      if (val || cur.length) { cur.push(val); parsed.push(cur); }
      rows = parsed;
    }

    if (rows.length < 2) throw new Error('File template không có dòng dữ liệu nào.');
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.some(c => String(c || '').trim())) continue;
      const catRaw = String(r[0] || '').trim();
      const brand = String(r[1] || '').trim();
      const name = String(r[2] || '').trim();
      const price = parseInt(String(r[3] || '').replace(/[^\d]/g, ''), 10) || 0;
      const oldPrice = parseInt(String(r[4] || '').replace(/[^\d]/g, ''), 10) || 0;
      const stock = parseInt(String(r[5] || '').replace(/[^\d]/g, ''), 10) || 10;
      const url = String(r[6] || '').trim();
      const image = String(r[7] || '').trim();
      const notes = String(r[8] || '').trim();
      if (!name && !url && !notes) continue;
      out.push({
        rowIndex: i + 1,
        category: mapCategoryInput(catRaw) || '',
        brand,
        name,
        price,
        oldPrice,
        stock,
        url,
        image,
        notes,
        status: 'pending',
        extracted: null,
        error: ''
      });
    }
    return out;
  }

  window.QLAIAgent = {
    getAIConfig,
    saveAIConfig,
    runCatalogAgent,
    downloadProductTemplate,
    parseTemplateFile,
    detectCategory,
    detectBrand,
    extractFromMarkdown,
    extractFromHtml,
    CAT_LABELS
  };
})(window);
