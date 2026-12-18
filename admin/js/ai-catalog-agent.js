/**
 * QUẢNG LỢI E-COMMERCE - AI CATALOG AGENT & TEMPLATE BATCH IMPORTER
 * Tự động quét file PDF/Ảnh/HTML hoặc Link Catalog/Sản phẩm -> tạo Thông số kỹ thuật,
 * Mô tả chi tiết, Ảnh đại diện & phân loại Danh mục tự động.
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
    'Kasami', 'Coway', 'Bingo', 'Magitech', 'Silicon', 'Ziba', 'Balion', 'Newland'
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

  function getAIConfig() {
    try {
      return Object.assign(
        { apiKey: '', model: 'gemini-2.5-flash' },
        JSON.parse(localStorage.getItem(AI_CFG_KEY) || '{}')
      );
    } catch (e) {
      return { apiKey: '', model: 'gemini-2.5-flash' };
    }
  }

  function saveAIConfig(cfg) {
    localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg));
  }

  function normStr(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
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

  function normalizeTargetUrl(raw) {
    const s = String(raw || '').trim();
    const gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{15,})/);
    if (gd) return `https://drive.google.com/uc?export=download&id=${gd[1]}`;
    return s;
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

  async function extractPdfDetails(arrayBuffer) {
    const pdfjs = await ensurePdfJs();
    const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const total = Math.min(doc.numPages, 8);
    let fullText = '';
    let firstPageImg = '';

    for (let i = 1; i <= total; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      // Preserve line breaks by comparing Y coordinates
      let lastY = null;
      let pageLines = [];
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

      if (i === 1) {
        try {
          const vp = page.getViewport({ scale: 1.2 });
          const canvas = document.createElement('canvas');
          const maxW = 700;
          const ratio = vp.width > maxW ? maxW / vp.width : 1;
          canvas.width = Math.round(vp.width * ratio);
          canvas.height = Math.round(vp.height * ratio);
          const svp = page.getViewport({ scale: 1.2 * ratio });
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: svp }).promise;
          let dUrl = canvas.toDataURL('image/jpeg', 0.8);
          if (dUrl.length > 160000) dUrl = canvas.toDataURL('image/jpeg', 0.65);
          firstPageImg = dUrl;
        } catch (e) { /* ignore render fail */ }
      }
    }
    return { text: fullText.trim(), firstPageImg, numPages: doc.numPages };
  }

  function extractFromHtml(htmlStr, pageUrl) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlStr, 'text/html');
    const title = (
      doc.querySelector('h1')?.textContent ||
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      doc.title || ''
    ).replace(/\s+/g, ' ').trim();

    const metaDesc = (
      doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
      doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || ''
    ).trim();

    const resolveRel = (u) => {
      try { return new URL(u, pageUrl).href; } catch (e) { return u; }
    };

    const images = [];
    const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
    if (ogImg) images.push(resolveRel(ogImg));
    doc.querySelectorAll('img').forEach(im => {
      const src = im.getAttribute('data-src') || im.getAttribute('data-lazy-src') || im.getAttribute('src') || '';
      if (!src || /^data:image\/svg/i.test(src)) return;
      if (/logo|icon|avatar|facebook|zalo|badge|spinner|loading|banner-ads/i.test(src)) return;
      const abs = resolveRel(src);
      if (!images.includes(abs)) images.push(abs);
    });

    // Extract tables cleanly as spec items
    const tableSpecs = [];
    doc.querySelectorAll('table tr').forEach(tr => {
      const cells = Array.from(tr.querySelectorAll('th, td')).map(c => c.textContent.replace(/\s+/g, ' ').trim());
      if (cells.length >= 2 && cells[0] && cells[1] && cells[0].length < 70 && cells[1].length < 500) {
        tableSpecs.push({ type: 'row', label: cells[0].replace(/:$/, ''), valueText: cells[1] });
      }
    });

    // Remove noisy layout sections for cleaner text extraction
    doc.querySelectorAll('script, style, nav, footer, header, noscript, iframe, svg').forEach(el => el.remove());
    const rawText = (doc.body ? doc.body.innerText || doc.body.textContent : '')
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 260)
      .join('\n');

    return { title, metaDesc, images: images.slice(0, 6), tableSpecs, text: rawText };
  }

  async function fetchRemoteResource(rawUrl, onStatus) {
    const url = normalizeTargetUrl(rawUrl);
    const attempts = [
      { url, mode: 'direct' },
      { url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url), mode: 'proxy' },
      { url: 'https://corsproxy.io/?' + encodeURIComponent(url), mode: 'proxy' }
    ];

    let lastErr = null;
    for (const att of attempts) {
      try {
        if (onStatus) onStatus(att.mode === 'direct' ? 'Đang tải link trực tiếp...' : 'Đang tải qua cổng trung gian vượt CORS...');
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 16000);
        const res = await fetch(att.url, { signal: ctrl.signal });
        clearTimeout(tid);
        if (!res.ok) { lastErr = new Error('HTTP ' + res.status); continue; }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const headAscii = String.fromCharCode.apply(null, bytes.subarray(0, 5));
        const isPdf = ct.includes('pdf') || headAscii === '%PDF-' || /\.pdf(\?|$)/i.test(url);
        const isImg = ct.startsWith('image/') || /\.(png|jpe?g|webp)(\?|$)/i.test(url);

        if (isPdf) {
          return { kind: 'pdf', bytes, url, mimeType: 'application/pdf' };
        }
        if (isImg) {
          const mime = ct.startsWith('image/') ? ct.split(';')[0] : 'image/jpeg';
          return { kind: 'image', bytes, url, mimeType: mime };
        }
        const txt = new TextDecoder('utf-8').decode(bytes);
        if (txt.length > 80) {
          return { kind: 'html', text: txt, url };
        }
      } catch (e) {
        lastErr = e;
      }
    }

    // Last resort for web pages (not PDFs): Jina AI Markdown reader (CORS-friendly)
    if (!/\.pdf(\?|$)/i.test(url)) {
      try {
        if (onStatus) onStatus('Đang đọc nội dung trang qua Jina Reader...');
        const res = await fetch('https://r.jina.ai/' + url);
        if (res.ok) {
          const md = await res.text();
          if (md && md.length > 120) {
            return { kind: 'text', text: md, url };
          }
        }
      } catch (e) { /* ignore */ }
    }

    throw lastErr || new Error('Không tải được link (website nguồn chặn truy cập tự động). Hãy tải file PDF về máy hoặc copy nội dung dán vào ô Văn bản!');
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function buildRichDescriptionHtml(data, imgUrl) {
    const parts = [];
    if (data.name) {
      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:20px">${escapeHtml(data.name)}</h3>`);
    }
    const blocks = Array.isArray(data.descriptionSections) ? data.descriptionSections : [];
    if (blocks.length) {
      blocks.forEach((sec, idx) => {
        if (sec.heading) {
          parts.push(`<h3 style="color:#1D4ED8;font-size:16px">${escapeHtml(sec.heading)}</h3>`);
        }
        if (sec.text) {
          parts.push(`<p>${escapeHtml(sec.text)}</p>`);
        }
        if (Array.isArray(sec.bullets) && sec.bullets.length) {
          parts.push('<ul>' + sec.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('') + '</ul>');
        }
        if (idx === 0 && imgUrl) {
          parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(data.name || 'Ảnh sản phẩm')}"><figcaption>${escapeHtml(data.name || '')}</figcaption></figure>`);
        }
      });
    } else {
      const catLabel = CAT_LABELS[data.category] || 'Thiết bị văn phòng';
      parts.push(`<p><b>${escapeHtml(data.name || 'Sản phẩm')}</b> là dòng ${escapeHtml(catLabel.toLowerCase())} chính hãng ${escapeHtml(data.brand || '')}, được phân phối đầy đủ CO/CQ và bảo hành 12 tháng tại Công ty TNHH TM &amp; DV Quảng Lợi.</p>`);
      if (imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(data.name || 'Ảnh sản phẩm')}"><figcaption>${escapeHtml(data.name || '')}</figcaption></figure>`);
      }
      if (Array.isArray(data.highlights) && data.highlights.length) {
        parts.push('<h3 style="color:#1D4ED8;font-size:16px">Tính năng &amp; Ưu điểm nổi bật</h3>');
        parts.push('<ul>' + data.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('') + '</ul>');
      }
    }
    return parts.join('');
  }

  function localSmartExtract(rawText, hints) {
    const text = String(rawText || '').trim();
    const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const firstNonEmpty = lines.find(l => !/^---\s*Trang/i.test(l) && l.length >= 4 && l.length <= 120) || '';
    const name = hints.name || hints.title || firstNonEmpty || 'Sản phẩm văn phòng mới';
    const combined = [name, text.slice(0, 1800), hints.url || ''].join('\n');
    const brand = hints.brand || detectBrand(combined, 'Chính hãng');
    const category = hints.category || detectCategory(combined, 'may-photocopy');

    // Parse price if visible (e.g., "25.500.000 đ")
    let price = Number(hints.price) || 0;
    if (!price) {
      const pm = text.match(/(\d{1,3}(?:[.,]\d{3}){2,3})\s*(?:đ|vnd|vnđ)/i);
      if (pm) price = parseInt(pm[1].replace(/[.,]/g, ''), 10) || 0;
    }

    // Build specItems from tableSpecs or Key: Value lines
    const specItems = [];
    const seenLbl = new Set();
    if (Array.isArray(hints.tableSpecs) && hints.tableSpecs.length) {
      hints.tableSpecs.forEach(row => {
        const k = normStr(row.label);
        if (!seenLbl.has(k)) { seenLbl.add(k); specItems.push(row); }
      });
    }

    lines.forEach(line => {
      if (/^---\s*Trang/i.test(line)) return;
      const ci = line.indexOf(':');
      if (ci > 1 && ci < 48 && line.length - ci > 2 && !/^https?$/i.test(line.slice(0, ci))) {
        const lbl = line.slice(0, ci).trim();
        const val = line.slice(ci + 1).trim();
        if (val && val.length < 350 && !seenLbl.has(normStr(lbl))) {
          seenLbl.add(normStr(lbl));
          specItems.push({ type: 'row', label: lbl, valueText: val });
        }
      }
    });

    // If few structured specs extracted, probe common technical keywords
    const probeRules = [
      ['Tốc độ in / sao chụp', /(?:tốc độ|speed|ppm)[^\n:]*[:\-]?\s*([^\n]{4,80})/i],
      ['Khổ giấy hỗ trợ', /(?:khổ giấy|paper size)[^\n:]*[:\-]?\s*([^\n]{2,80})/i],
      ['Độ phân giải', /(?:độ phân giải|resolution)[^\n:]*[:\-]?\s*([^\n]{4,80})/i],
      ['Bộ nhớ RAM / Ổ cứng', /(?:bộ nhớ|memory|ram)[^\n:]*[:\-]?\s*([^\n]{3,80})/i],
      ['Kết nối giao diện', /(?:kết nối|interface|cổng)[^\n:]*[:\-]?\s*([^\n]{3,90})/i],
      ['Kích thước & Trọng lượng', /(?:kích thước|dimensions)[^\n:]*[:\-]?\s*([^\n]{5,90})/i]
    ];
    if (specItems.length < 4) {
      probeRules.forEach(([lbl, rx]) => {
        const m = text.match(rx);
        if (m && m[1] && !seenLbl.has(normStr(lbl))) {
          seenLbl.add(normStr(lbl));
          specItems.push({ type: 'row', label: lbl, valueText: m[1].trim() });
        }
      });
    }

    if (specItems.length && specItems[0].type !== 'group') {
      specItems.unshift({ type: 'group', label: 'THÔNG SỐ KỸ THUẬT CHÍNH' });
    }

    const highlights = lines
      .filter(l => l.length >= 22 && l.length <= 180 && !/^---\s*Trang/i.test(l) && !/^https?:/i.test(l))
      .slice(0, 5);

    const imgUrl = hints.imageUrl || (Array.isArray(hints.images) && hints.images[0]) || hints.pdfThumb || '';
    const data = {
      name,
      brand,
      category,
      price,
      oldPrice: Number(hints.oldPrice) || 0,
      specItems,
      highlights,
      imageUrl: imgUrl,
      promoText: [
        'Hàng chính hãng 100%, đầy đủ CO/CQ & hóa đơn GTGT (VAT)',
        'Miễn phí giao hàng, lắp đặt & hướng dẫn sử dụng nội thành Hà Nội',
        'Bảo hành chính hãng 12 tháng, hỗ trợ kỹ thuật nhanh tận nơi'
      ]
    };
    data.descriptionHtml = buildRichDescriptionHtml(data, imgUrl);
    data.description = lines.filter(l => !/^---\s*Trang/i.test(l)).slice(0, 12).join('\n');
    return data;
  }

  async function callGeminiExtractor(parts, hints, aiCfg) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiCfg.model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`;
    const catList = Object.entries(CAT_LABELS).map(([k, v]) => `"${k}" (${v})`).join(', ');
    const prompt = [
      'Bạn là Chuyên gia Kỹ thuật Thiết bị Văn phòng (Máy photocopy, Máy in, Máy scan, Máy hủy tài liệu, Máy hút ẩm) của Công ty Quảng Lợi.',
      'Hãy đọc kỹ tài liệu/brochure/webpage đính kèm và trích xuất ĐẦY ĐỦ, CHÍNH XÁC thông tin sản phẩm bằng TIẾNG VIỆT thành một JSON thuần (không bọc markdown ```).',
      'Cấu trúc JSON bắt buộc:',
      '{',
      '  "name": "Tên đầy đủ của sản phẩm (VD: Máy photocopy Canon iR 2925i)",',
      '  "brand": "Tên hãng (Canon, Fujifilm, Ricoh, Konica Minolta, Sharp, Kyocera, HP, Brother, Epson, Kodak, Plustek, Kosmen, Bingo...)",',
      '  "category": "Chọn 1 mã chính xác trong: ' + catList + '",',
      '  "price": 0,',
      '  "oldPrice": 0,',
      '  "specItems": [',
      '    {"type": "group", "label": "THÔNG SỐ CHUNG"},',
      '    {"type": "row", "label": "Tên hạng mục", "valueText": "Giá trị chi tiết (dùng \\n xuống dòng nếu 1 hạng mục có nhiều chuẩn như UFR II\\nPCL\\nPS)"},',
      '    {"type": "group", "label": "CHỨC NĂNG IN / COPY / QUÉT (nếu có)"}',
      '  ],',
      '  "descriptionSections": [',
      '    {"heading": "Tổng quan sản phẩm", "text": "Đoạn giới thiệu hấp dẫn, chuyên nghiệp cho doanh nghiệp...", "bullets": []},',
      '    {"heading": "Tính năng & hiệu suất nổi bật", "text": "", "bullets": ["Ý chính 1", "Ý chính 2", "Ý chính 3"]},',
      '    {"heading": "Ứng dụng & Lợi ích đầu tư", "text": "Phân tích đối tượng sử dụng phù hợp...", "bullets": []}',
      '  ],',
      '  "promoText": ["Ưu đãi 1", "Ưu đãi 2", "Ưu đãi 3"]',
      '}',
      hints.name ? ('Gợi ý tên sản phẩm: ' + hints.name) : '',
      hints.brand ? ('Gợi ý hãng: ' + hints.brand) : '',
      hints.category ? ('Gợi ý danh mục: ' + hints.category) : ''
    ].filter(Boolean).join('\n');

    const reqParts = parts.concat([{ text: prompt }]);
    const body = {
      contents: [{ parts: reqParts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      let msg = 'Gemini HTTP ' + res.status;
      try {
        const ej = await res.json();
        if (ej.error && ej.error.message) msg = ej.error.message;
      } catch (e) { /* ignore */ }
      throw new Error(msg);
    }
    const json = await res.json();
    const rawOut = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawOut.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    parsed.category = mapCategoryInput(parsed.category) || hints.category || detectCategory(parsed.name || '', 'may-photocopy');
    parsed.brand = parsed.brand || hints.brand || detectBrand(parsed.name || '', 'Chính hãng');
    const imgUrl = hints.imageUrl || (Array.isArray(hints.images) && hints.images[0]) || hints.pdfThumb || '';
    parsed.imageUrl = imgUrl;
    parsed.descriptionHtml = buildRichDescriptionHtml(parsed, imgUrl);
    parsed.description = (parsed.descriptionSections || []).map(s => [s.heading, s.text, ...(s.bullets || [])].filter(Boolean).join('\n')).join('\n\n');
    return parsed;
  }

  /**
   * Core AI Agent pipeline: takes { file, url, rawText, hints }, returns structured product data
   */
  async function runCatalogAgent({ file, url, rawText, hints = {}, onStatus }) {
    const aiCfg = getAIConfig();
    const hasGemini = !!(aiCfg.apiKey && aiCfg.apiKey.trim().length > 10);
    const geminiParts = [];
    let collectedText = String(rawText || '').trim();
    const mergedHints = Object.assign({}, hints);
    if (url) mergedHints.url = normalizeTargetUrl(url);

    // 1. Acquire content from File or URL
    if (file) {
      if (onStatus) onStatus(`Đang đọc file [${file.name}]...`);
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        try {
          const pdfInfo = await extractPdfDetails(buf);
          collectedText = [collectedText, pdfInfo.text].filter(Boolean).join('\n');
          if (pdfInfo.firstPageImg) mergedHints.pdfThumb = pdfInfo.firstPageImg;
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
          mergedHints.tableSpecs = parsedHtml.tableSpecs;
          mergedHints.images = parsedHtml.images;
          collectedText = [collectedText, parsedHtml.text].filter(Boolean).join('\n');
        } else {
          collectedText = [collectedText, txt].filter(Boolean).join('\n');
        }
      }
    } else if (url && !collectedText) {
      const res = await fetchRemoteResource(url, onStatus);
      mergedHints.catalogUrl = normalizeTargetUrl(url);
      if (res.kind === 'pdf') {
        if (onStatus) onStatus('Đang giải mã PDF Catalog...');
        try {
          const pdfInfo = await extractPdfDetails(res.bytes.buffer);
          collectedText = pdfInfo.text;
          if (pdfInfo.firstPageImg) mergedHints.pdfThumb = pdfInfo.firstPageImg;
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
        mergedHints.title = h.title;
        mergedHints.images = h.images;
        mergedHints.tableSpecs = h.tableSpecs;
        collectedText = h.text;
        if (h.tableSpecs.length) {
          collectedText += '\nBảng thông số:\n' + h.tableSpecs.map(r => `${r.label}: ${r.valueText}`).join('\n');
        }
      } else {
        collectedText = res.text;
      }
    }

    // 2. Run Gemini AI if configured, otherwise Local Smart Parser
    if (hasGemini) {
      if (onStatus) onStatus(`AI (${aiCfg.model}) đang phân tích & soạn thông số + mô tả...`);
      const parts = geminiParts.slice();
      if (collectedText) parts.push({ text: 'Nội dung trích xuất từ tài liệu/trang web:\n' + collectedText.slice(0, 45000) });
      if (!parts.length) throw new Error('Không có dữ liệu đầu vào để AI phân tích.');
      try {
        const aiResult = await callGeminiExtractor(parts, mergedHints, aiCfg);
        return { result: aiResult, mode: 'gemini', hints: mergedHints };
      } catch (err) {
        if (!collectedText) throw err;
        if (onStatus) onStatus('Gemini lỗi (' + err.message + '), chuyển sang bộ tách cục bộ...');
        return { result: localSmartExtract(collectedText, mergedHints), mode: 'local-fallback', hints: mergedHints, warning: err.message };
      }
    }

    if (!collectedText && !mergedHints.imageUrl && !mergedHints.pdfThumb) {
      throw new Error('Không đọc được văn bản từ tài liệu/ảnh này. Hãy cấu hình Gemini API Key miễn phí để AI đọc trực tiếp PDF scan & hình ảnh!');
    }
    if (onStatus) onStatus('Đang tự động phân tách thông số & tạo mô tả chuẩn B2B...');
    return { result: localSmartExtract(collectedText, mergedHints), mode: 'local', hints: mergedHints };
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
        'Canon',
        'Máy photocopy Canon iR 2925i',
        55900000,
        79900000,
        10,
        'https://quangloi.com.vn/',
        '',
        'Tốc độ: 25 trang/phút A4\nKhổ giấy: Tối đa A3\nMàn hình: Cảm ứng màu 7 inch'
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
        'Tốc độ in: 30 trang/phút\nIn 2 mặt tự động: Có\nKết nối: USB, LAN, Wi-Fi'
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
        'Tốc độ quét: 50 trang/phút\nKhổ giấy: A4'
      ]
    ];

    try {
      const XLSX = await ensureXlsx();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
      ws['!cols'] = [
        { wch: 24 }, { wch: 16 }, { wch: 32 }, { wch: 18 },
        { wch: 16 }, { wch: 10 }, { wch: 38 }, { wch: 30 }, { wch: 42 }
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Template_San_Pham');
      // Add Reference Categories Sheet
      const catRows = [['Mã Danh Mục (ID)', 'Tên Danh Mục Trên Web']].concat(
        Object.entries(CAT_LABELS).map(([k, v]) => [k, v])
      );
      const wsCat = XLSX.utils.aoa_to_sheet(catRows);
      wsCat['!cols'] = [{ wch: 24 }, { wch: 32 }];
      XLSX.utils.book_append_sheet(wb, wsCat, 'Danh_Sach_Danh_Muc');
      XLSX.writeFile(wb, 'Template_Nhap_San_Pham_AI_Quang_Loi.xlsx');
      if (window.QLAdmin) window.QLAdmin.showToast('Đã tải Template Excel', 'Hãy điền danh sách link/sản phẩm rồi bấm "Nhập Template Tự Động"!', 'success');
    } catch (e) {
      // Fallback UTF-8 CSV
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
      // Simple RFC4180 CSV parser supporting quoted newlines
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
    CAT_LABELS
  };
})(window);
