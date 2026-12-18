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
      const speedVal = specMap['toc do'] || specMap['toc do in / sao chup'] || 'tốc độ cao';
      const resVal = specMap['do phan giai'] || '1.200 x 1.200 dpi';
      const paperVal = specMap['kho giay'] || specMap['kho giay ho tro'] || 'A3 / A4';
      const trayVal = specMap['khay giay tieu chuan'] || 'khay nạp giấy dung lượng lớn';
      const memVal = specMap['bo nho ram'] || specMap['bo nho ram / o cung'] || 'hiệu năng ổn định';
      const specialVal = specMap['chuc nang dac biet'] || 'vận hành thân thiện, tiết kiệm điện năng';

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">${escapeHtml(prodName)} – Thiết bị ${escapeHtml(catLabel.toLowerCase())} thiết kế hiện đại, dễ dàng thiết lập</h3>`);
      parts.push(`<p><b>${escapeHtml(prodName)}</b> là dòng ${escapeHtml(catLabel.toLowerCase())} chính hãng ${escapeHtml(data.brand || '')}, đáp ứng tối đa nhu cầu xử lý tài liệu chuyên nghiệp trong các cơ quan Nhà nước, tập đoàn và văn phòng hiện đại.</p>`);
      if (imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prodName)}"><figcaption>${escapeHtml(prodName)}</figcaption></figure>`);
      }
      const featBullets = (Array.isArray(data.highlights) && data.highlights.length)
        ? data.highlights
        : [
            `Tốc độ xử lý ấn tượng: ${speedVal}, khổ giấy ${paperVal}.`,
            `Hệ thống nạp giấy chuyên nghiệp với ${trayVal}, vận hành bền bỉ liên tục.`,
            `Cấu hình mạnh mẽ (${memVal}) cùng tính năng nổi bật: ${specialVal}.`
          ];
      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">Hiệu suất vượt trội &amp; Chất lượng hình ảnh sắc nét</h3>`);
      parts.push(`<p>Trang bị công nghệ xử lý hình ảnh tiên tiến với độ phân giải <b>${escapeHtml(resVal)}</b>, thiết bị tái tạo sắc nét từng ký tự, bảng biểu và đồ họa kỹ thuật, hạn chế tối đa tình trạng kẹt giấy khi vận hành cường độ cao.</p>`);
      parts.push('<ul>' + featBullets.map(h => `<li>${escapeHtml(h)}</li>`).join('') + '</ul>');
      if (secondImg && secondImg !== imgUrl) {
        parts.push(`<figure class="pd-desc-fig"><img src="${escapeHtml(secondImg)}" alt="${escapeHtml(prodName + ' - Thông số')}"><figcaption>${escapeHtml(prodName)}</figcaption></figure>`);
      }
      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">Cam kết chính hãng tại Tổng Đại Lý Quảng Lợi</h3>`);
      parts.push(`<p>Quý khách mua <b>${escapeHtml(prodName)}</b> tại Công ty TNHH Thương mại và Dịch vụ Quảng Lợi được đảm bảo 100% hàng chính hãng đầy đủ chứng từ CO/CQ, hóa đơn GTGT (VAT), miễn phí giao lắp đặt &amp; hướng dẫn vận hành tận nơi tại Hà Nội, bảo hành 12 tháng. Hotline tư vấn kỹ thuật: <b>0913 524 260</b>.</p>`);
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

    const standardProbes = [
      ['Loại máy', /(?:loại máy|type|machine type)[^\n:]*[:\-]?\s*([^\n]{4,80})/i],
      ['Chức năng chuẩn', /(?:chức năng chuẩn|functions|chức năng chính|tính năng)[^\n:]*[:\-]?\s*([^\n]{4,95})/i],
      ['Tốc độ', /(?:tốc độ\s*(?:in|copy|sao chụp)?|print speed|copy speed|ppm)[^\n:]*[:\-]?\s*([^\n]{3,85})/i],
      ['Khổ giấy', /(?:khổ giấy|paper size|media size|tối đa a\d)[^\n:]*[:\-]?\s*([^\n]{2,80})/i],
      ['Bộ nhớ ram', /(?:bộ nhớ|memory|ram|ổ cứng|ssd|hdd)[^\n:]*[:\-]?\s*([^\n]{3,85})/i],
      ['Khay giấy tiêu chuẩn', /(?:khay giấy tiêu chuẩn|khay chính|paper capacity|standard paper)[^\n:]*[:\-]?\s*([^\n]{3,85})/i],
      ['Khay giấy tay', /(?:khay giấy tay|khay đa năng|bypass|multi-purpose)[^\n:]*[:\-]?\s*([^\n]{2,80})/i],
      ['Độ phân giải', /(?:độ phân giải|resolution|dpi)[^\n:]*[:\-]?\s*([^\n]{4,85})/i],
      ['Phóng to – thu nhỏ', /(?:phóng to|thu nhỏ|zoom|magnification)[^\n:]*[:\-]?\s*([^\n]{4,60})/i],
      ['Bộ nạp và đảo mặt bản gốc', /(?:dadf|ardf|bộ nạp|nạp bản gốc)[^\n:]*[:\-]?\s*([^\n]{3,90})/i],
      ['Bộ đảo bản sao', /(?:duplex|đảo bản sao|in hai mặt|2 mặt)[^\n:]*[:\-]?\s*([^\n]{3,80})/i],
      ['Chức năng in', /(?:chức năng in|in qua mạng|ngôn ngữ in|pdl)[^\n:]*[:\-]?\s*([^\n]{4,95})/i],
      ['Chức năng scan', /(?:chức năng scan|scan màu|quét màu|scan to)[^\n:]*[:\-]?\s*([^\n]{4,95})/i],
      ['Tốc độ scan', /(?:tốc độ scan|scan speed|ipm)[^\n:]*[:\-]?\s*([^\n]{4,80})/i],
      ['Chuẩn kết nối', /(?:chuẩn kết nối|kết nối giao diện|interface|ethernet|usb|wifi)[^\n:]*[:\-]?\s*([^\n]{4,95})/i],
      ['Chức năng đặc biệt', /(?:màn hình|cảm ứng|touchscreen|chức năng đặc biệt)[^\n:]*[:\-]?\s*([^\n]{4,120})/i],
      ['Kích thước & Trọng lượng', /(?:kích thước|dimensions|trọng lượng|weight)[^\n:]*[:\-]?\s*([^\n]{5,100})/i],
      ['Sử dụng mực', /(?:sử dụng mực|hộp mực|toner|cartridge|npg-|tk-)[^\n:]*[:\-]?\s*([^\n]{3,90})/i],
      ['Xuất xứ', /(?:xuất xứ|origin|made in|sản xuất tại)[^\n:]*[:\-]?\s*([^\n]{3,70})/i]
    ];

    const probedMap = new Map();
    probedMap.set('Tên sản phẩm', name);
    standardProbes.forEach(([lbl, rx]) => {
      const m = text.match(rx);
      if (m && m[1]) probedMap.set(lbl, m[1].trim());
    });
    if (!probedMap.has('Loại máy')) probedMap.set('Loại máy', (CAT_LABELS[category] || 'Thiết bị văn phòng') + ' chính hãng ' + brand);
    if (!probedMap.has('Bảo hành')) probedMap.set('Bảo hành', '12 tháng (theo tiêu chuẩn nhà sản xuất)');

    const specItems = [{ type: 'group', label: 'THÔNG SỐ KỸ THUẬT CHI TIẾT' }];
    const seenLbl = new Set();

    // Put standard Quang Loi rows first (matching QL126 order)
    probedMap.forEach((val, lbl) => {
      const k = normStr(lbl);
      if (val && !seenLbl.has(k)) {
        seenLbl.add(k);
        specItems.push({ type: 'row', label: lbl, valueText: val });
      }
    });

    // Append table rows & Key: Value lines extracted directly from brochure/webpage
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

    const highlights = lines
      .filter(l => l.length >= 24 && l.length <= 185 && !/^---\s*Trang/i.test(l) && !/^https?:/i.test(l) && l.indexOf(':') === -1)
      .slice(0, 6);

    const imgUrl = hints.imageUrl || (Array.isArray(hints.images) && hints.images[0]) || hints.pdfThumb || '';
    const secondImg = (Array.isArray(hints.images) && hints.images[1]) || '';
    const origin = probedMap.get('Xuất xứ') || '';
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
    data.description = lines.filter(l => !/^---\s*Trang/i.test(l)).slice(0, 12).join('\n');
    return data;
  }

  async function callGeminiExtractor(parts, hints, aiCfg) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiCfg.model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`;
    const catList = Object.entries(CAT_LABELS).map(([k, v]) => `"${k}" (${v})`).join(', ');
    const prompt = [
      'Bạn là Chuyên gia Kỹ thuật Thiết bị Văn phòng của Công ty TNHH TM & DV Quảng Lợi (quangloi.com.vn).',
      'Hãy đọc kỹ tài liệu/brochure/webpage đính kèm và trích xuất ĐẦY ĐỦ thông số + bài mô tả theo ĐÚNG MẪU CHUẨN CỦA WEBSITE QUẢNG LỢI (giống trang sản phẩm Fujifilm Apeos 3560 / Canon iR2925i) bằng TIẾNG VIỆT thành 1 JSON thuần (không bọc markdown ```).',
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
      '    {"type": "row", "label": "Bảo hành", "valueText": "12 tháng (theo số bản chụp / tiêu chuẩn NSX)"},',
      '    {"type": "group", "label": "IN"},',
      '    {"type": "row", "label": "Tốc độ in / Độ phân giải / Ngôn ngữ mô tả trang / Hệ điều hành...", "valueText": "Nếu 1 hạng mục có nhiều chuẩn (VD: UFR II\\nPCL6\\nPS), dùng \\n xuống dòng"},',
      '    {"type": "group", "label": "COPY"},',
      '    {"type": "group", "label": "QUÉT (SCAN)"}',
      '  ],',
      '  "descriptionSections": [',
      '    {"heading": "Thiết kế nhỏ gọn, hiện đại & dễ dàng thiết lập", "text": "Mô tả kiểu dáng, kích thước, khay giấy linh hoạt...", "bullets": ["Chi tiết thiết kế 1", "Chi tiết thiết kế 2"]},',
      '    {"heading": "Chất lượng hình ảnh vượt trội & bản in sắc nét", "text": "Phân tích độ phân giải, công nghệ mực/đầu in LED hoặc Laser...", "bullets": ["Ưu điểm bản in 1", "Ưu điểm bản in 2"]},',
      '    {"heading": "Khởi động và in ấn nhanh, mang lại hiệu suất cao hơn", "text": "Nêu các con số thời gian khởi động, bản đầu tiên, tốc độ in/scan 2 mặt...", "bullets": ["Hiệu suất 1", "Hiệu suất 2"]},',
      '    {"heading": "Kết nối thông minh, bảo mật & dịch vụ hậu mãi tại Quảng Lợi", "text": "In qua mạng/di động, bảo mật PIN và cam kết CO/CQ, bảo hành 12 tháng tại Quảng Lợi.", "bullets": []}',
      '  ],',
      '  "promoText": ["Giảm ngay 3-5% vật tư mực in chính hãng khi mua kèm máy", "Miễn phí giao hàng, lắp đặt nội thành Hà Nội", "Bảo hành chính hãng 12 tháng, đầy đủ CO/CQ & VAT"]',
      '}',
      'Lưu ý: Chỉ đưa vào các hạng mục phù hợp với loại thiết bị (VD máy in, máy scan, máy hủy tài liệu thì giữ đúng các thông số kỹ thuật đặc trưng của dòng máy đó, không bịa thông số không có trong tài liệu).',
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
    const secondImg = (Array.isArray(hints.images) && hints.images[1]) || '';
    parsed.imageUrl = imgUrl;
    parsed.secondImageUrl = secondImg;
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
