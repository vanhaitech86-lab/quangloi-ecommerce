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

  function isMarketplaceUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return false;
    try {
      const host = new URL(raw).hostname.toLowerCase();
      return /(?:^|\.)(?:shopee\.vn|shp\.ee|lazada\.vn|tiki\.vn|sendo\.vn|tiktok\.com)$/.test(host);
    } catch (e) {
      return /(?:^|\/\/|\.)(?:shopee\.vn|shp\.ee|lazada\.vn|tiki\.vn|sendo\.vn|tiktok\.com)(?:[\/?#]|$)/i.test(raw);
    }
  }

  function cleanProductTitle(raw) {
    let s = String(raw || '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
    // Strip common e-commerce promo brackets and marketplace/store suffixes
    s = s
      .replace(/^(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF]|★|⚡|🔥|✅|👉|🛒|\s)+/gu, '')
      .replace(/^\[(?:hàng chính hãng|chính hãng|hỏa tốc|freeship|trả góp[^\]]*|mới\s*100%|giá tốt|hot|sale|full vat|vat)[^\]]*\]\s*/gi, '')
      .replace(/\s*[\-|–|·|•]\s*(?:Quảng Lợi|An Phát(?: Computer)?|Phúc Anh|HACOM|Nguyễn Kim|Meta(?:\.vn)?|Siêu thị[^\n|]*|Shopee(?:\s*Việt Nam)?|Lazada(?:\.vn)?|Tiki(?:\.vn)?|Sendo|Canon(?:\s*Việt Nam)?|Ricoh(?:\s*Việt Nam)?).*$/i, '')
      .replace(/\s*\|\s*(?:Shopee|Lazada|Tiki|Sendo|Quảng Lợi|An Phát|Phúc Anh|HACOM|Nguyễn Kim|Meta).*$/i, '')
      .replace(/\s*\((?:giá rẻ|chính hãng|full vat|hỏa tốc|free\s*ship|bảo hành[^\)]*)\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }

  function isNoiseTextLine(line) {
    const s = String(line || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length < 3) return true;
    const low = s.toLowerCase();
    if (/^!\[|^\[img\]|^\[image\]|^https?:\/\/|^mailto:|^tel:|^javascript:/i.test(low)) return true;
    if (/^(?:\*\s*\d+|[†‡])\s*(?:[:.\-]|$)/.test(s)) return true;
    if (/^(?:[a-z]\d+[.)]?\s*\*\s*\d+|ghi\s*chú|chú\s*thích|lưu\s*ý\s*[:*])/i.test(low)) return true;
    if (/(?:thông số kỹ thuật có thể thay đổi|giá trị đo theo|trademarks of|fujifilm business innovation|all rights reserved)/i.test(low)) return true;
    if (/^(trang chủ|danh mục|giỏ hàng|đăng nhập|đăng ký|tài khoản|tìm kiếm|liên hệ|hỗ trợ|tin tức|khuyến mãi|giới thiệu|chính sách|bảo mật|điều khoản|kết nối|tải ứng dụng|kênh người bán|thông báo|bản quyền|copyright|all rights reserved|xem thêm|thu gọn|chia sẻ|bình luận|đánh giá|hỏi đáp|sản phẩm liên quan|sản phẩm tương tự|sản phẩm đã xem|thêm vào giỏ|mua ngay|chọn mua|chat ngay|theo dõi shop|đã bán|tồn kho|còn hàng|hết hàng|vận chuyển|phí vận chuyển|miễn phí vận chuyển|mã giảm giá|voucher|shopee đảm bảo|lazmall|tikinow|trả hàng|hoàn tiền|hoàn xu|báo xấu|yêu thích|hotline|tổng đài|theo dõi chúng tôi|follow us|cookie)/i.test(low)) return true;
    if (/^(trang chủ|home)\s*[>»\/|]/i.test(low)) return true;
    if (/(shopee\s*việt\s*nam|kênh\s*người\s*bán|tải\s*ứng\s*dụng\s*shopee|bảo\s*vệ\s*quyền\s*lợi\s*người\s*mua|shopee\s*đảm\s*bảo|nhận\s*hàng\s*hoặc\s*hoàn\s*tiền|chat\s*ngay\s*với\s*shop|thêm\s*vào\s*giỏ\s*hàng|freeship\s*xtra|hoàn\s*xu\s*xtra|voucher\s*của\s*shop)/i.test(low)) return true;
    if (/^\d+(?:[.,]\d+)?\s*(?:k|tr)?\s*(?:đã bán|đánh giá|lượt thích|bình luận)/i.test(low)) return true;
    if (/^[\d\s.,₫đvnd%+\-*/|·•()]+$/i.test(low)) return true;
    return false;
  }

  function isJunkSpecPair(label, val) {
    const l = String(label || '').replace(/\s+/g, ' ').trim();
    const v = String(val || '').replace(/\s+/g, ' ').trim();
    if (!l || !v || l.length < 2 || l.length > 65 || v.length < 2 || v.length > 480) return true;
    // Reject PDF footnote codes such as "*1", "*4", "*13", "B5. *3", "†1"
    if (/\*\s*\d+|\d+\s*\*|[†‡]/.test(l)) return true;
    if (/^[*\d•\-.,()\s]+$/.test(l)) return true;
    const alphaLetters = (l.match(/[a-zA-ZÀ-ỹ]/g) || []).length;
    if (alphaLetters < 3 && !/^(ram|cpu|ssd|hdd|dpi|usb|lan|nfc|pin|lcd|led|ocr|adf|fax|ram\/ssd|rom)$/i.test(l)) return true;
    const lk = normStr(l).replace(/[.:;]+$/, '').trim();
    const vk = normStr(v);
    if (!lk || !vk) return true;
    if (/^(ghi chu|chu thich|note|notes|footnote|chuan|tuy chon|tuy chon them|luu y|thong so khac|ky hieu|xem ghi chu|ap dung|dieu kien|bang thong so|muc|phu kien|san pham|ten shop|shop|gian hang|nguoi ban|gia|gia ban|gia niem yet|gia khuyen mai|gia goc|khuyen mai|qua tang|uu dai|voucher|ma giam gia|tra gop|tinh trang|kho hang|ton kho|gui tu|van chuyen|phi van chuyen|giao hang|thanh toan|doi tra|hoan tien|danh gia|binh luan|luot xem|da ban|yeu thich|chia se|lien he|hotline|tong dai|email|dia chi|cua hang|chi nhanh|showroom|theo doi|trang chu|danh muc|tag|tu khoa|ma san pham|sku|id|url|link|anh|hinh anh|video|dang ky|dang nhap|gio hang|mua ngay|them vao gio|dat hang|tu van|ho tro|chinh sach|cam ket|thong so ky thuat|thong so|hang muc|chi tiet|mo ta|xem them|thu gon)$/.test(lk)) return true;
    if (/https?:\/\/|mailto:|tel:|javascript:|\[img\]|!\[|<script/i.test(v) || /https?:\/\/|!\[/i.test(l)) return true;
    if (isNoiseTextLine(v) || isNoiseTextLine(l)) return true;
    if (/(bảo hành chính hãng\s*\d+\s*tháng\s*tại\s*shopee|trả hàng miễn phí|shopee đảm bảo|liên hệ\s*để\s*có\s*giá)/i.test(v.toLowerCase())) return true;
    return false;
  }

  function isBlockedOrLoginContent(text, url) {
    const head = String(text || '').slice(0, 8000);
    const low = head.toLowerCase();
    const fullStr = String(url || '') + ' ' + head;
    const isDrive = /drive\.google\.com|drive\.usercontent\.google\.com|docs\.google\.com|accounts\.google\.com/i.test(fullStr);
    const isMkt = isMarketplaceUrl(url);
    if (
      /just a moment\.\.\.|attention required!\s*\|\s*cloudflare|cf-browser-verification|verify you are human|pardon our interruption|robot or human|unusual traffic/i.test(head) ||
      /<title[^>]*>\s*(403|404|429|access denied|just a moment)/i.test(head)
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
    const strippedLen = head.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ').trim().length;
    const hasJsonLdProduct = /"product"/i.test(head) && /application\/ld\+json/i.test(head);
    if (
      /\/buyer\/login|\/verify\/captcha|shopee\.vn\/verify|traffic\s*error|đăng\s*nhập\s*tài\s*khoản\s*shopee|vui\s*lòng\s*bật\s*javascript/i.test(fullStr) ||
      /<title[^>]*>\s*Shopee\s*Việt\s*Nam\s*\|\s*Mua\s*và\s*Bán/i.test(head) ||
      /^Title:\s*Shopee\s*Việt\s*Nam\s*\|\s*Mua\s*và\s*Bán/im.test(head) ||
      (isMkt && !hasJsonLdProduct && strippedLen < 350) ||
      (isMkt && low.includes('kênh người bán') && low.includes('đăng nhập') && !hasJsonLdProduct && strippedLen < 900)
    ) {
      return {
        blocked: true,
        isMarketplaceBlock: true,
        reason: 'Sàn TMĐT (Shopee/Lazada/Tiki) đang chặn quét tự động hoặc yêu cầu đăng nhập. Hãy dán thông số kỹ thuật vào ô Văn bản, tải ảnh/PDF trực tiếp từ máy, hoặc dán link từ website hãng/nhà phân phối (An Phát, Phúc Anh, HACOM, Canon, Quang Lợi...)!'
      };
    }
    return { blocked: false };
  }

  function isNoiseImageUrl(u, alt) {
    const urlStr = typeof u === 'object' && u ? u.url : u;
    const altStr = typeof u === 'object' && u ? (u.alt || alt || '') : (alt || '');
    const low = String(urlStr || '').toLowerCase();
    const lowAlt = String(altStr || '').toLowerCase();
    if (!low || low.startsWith('data:image/svg') || low.startsWith('data:image/gif')) return true;
    if (/(deo\.shopeemobile\.com|shopee-pcmall|shopee[_-]?logo|shopee[_-]?bag|lazada[_-]?logo|lzd[_-]?logo|slatic\.net\/g\/tps|salt\.tikicdn\.com\/ts\/brick|tikicdn\.com\/assets|tiki[_-]?logo|sendo[_-]?logo|tiktok[_-]?logo)/i.test(low)) return true;
    if (/(logo|favicon|icon|avatar|facebook|fb-|zalo|youtube|twitter|instagram|tiktok|messenger|telegram|badge|spinner|loading|placeholder|1x1|pixel|spacer|blank|bo-cong-thuong|bct|thong-bao|dmca|payment|visa|mastercard|momo|vnpay|zalopay|freeship|free-ship|voucher|flash-?sale|hot-?deal|slider|carousel|pop-?up|qr-?code|qrcode|app-store|google-play|download-app|cart|flag|star|rating|arrow|btn|button|banner-ads|close\.png|check\.png|ssl\.gstatic\.com|accounts\.google\.com|images\/branding\/product|default-image|no-image|noimage|not-found|og-default|share-img)/.test(low)) return true;
    if (lowAlt && /(^shopee$|^lazada$|^tiki$|^sendo$|shopee\s*việt\s*nam|logo|banner|icon|biểu tượng|bộ công thương|chứng nhận|thanh toán|tải ứng dụng|tải app|qr\s*code|zalo|facebook|hotline|freeship|voucher|mã giảm|hoàn xu|avatar)/i.test(lowAlt)) return true;
    return false;
  }

  function scoreProductImage(cand, nameHint, opts = {}) {
    const obj = typeof cand === 'string' ? { url: cand, alt: '', source: 'img', width: 0, height: 0 } : (cand || {});
    const low = String(obj.url || '').toLowerCase();
    const lowAlt = normStr(obj.alt || '');
    if (isNoiseImageUrl(obj)) return -100;
    if ((obj.width > 0 && obj.width < 85) || (obj.height > 0 && obj.height < 85)) return -100;
    // Generic OG/Twitter image on blocked or marketplace URLs without product tokens is almost always a site/app logo (e.g. Shopee bag)
    const tokens = normStr(nameHint).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && /\d/.test(w));
    const urlHasModel = tokens.some(t => low.includes(t));
    if (obj.source === 'og' && opts.isMarketplace && !urlHasModel) return -100;
    if (obj.source === 'og' && /(shopee|lazada|tiki|sendo|default|share|og[_-]image|home|site)/i.test(low) && !urlHasModel) return -100;

    let sc = 0;
    if (obj.source === 'jsonld') sc += 55;
    else if (obj.source === 'gallery') sc += 42;
    else if (obj.source === 'img') sc += 15;
    else if (obj.source === 'markdown') sc += 14;
    else if (obj.source === 'bare') sc += 8;
    else if (obj.source === 'og') sc += 3;

    if (/\.(jpe?g|png|webp)(\?|$)/i.test(low)) sc += 12;
    if (/(product|san-pham|sanpham|uploads\/product|media\/catalog|img\/products|susercontent\.com\/file|cf\.shopee\.[a-z.]+\/file)/i.test(low)) sc += 18;
    if (/(banner|promo|khuyen-mai|slider|background|cover)/i.test(low)) sc -= 35;
    if (/(thumb|small|mini|50x50|60x60|80x80|100x100|_tn$)/i.test(low)) sc -= 18;
    if (/(large|big|full|origin|800|1000|1200)/i.test(low)) sc += 12;
    if (obj.width >= 300 || obj.height >= 300) sc += 15;

    tokens.forEach(t => {
      if (low.includes(t)) sc += 32;
      if (lowAlt.includes(t)) sc += 38;
    });
    const nameWords = normStr(nameHint).split(/\s+/).filter(w => w.length >= 3);
    const matchedAltWords = nameWords.filter(w => lowAlt.includes(w)).length;
    if (matchedAltWords >= 2) sc += 25;
    else if (matchedAltWords === 1) sc += 10;

    return sc;
  }

  function rankImages(imgList, nameHint, opts = {}) {
    const byUrl = new Map();
    const srcRank = { jsonld: 5, gallery: 4, img: 3, markdown: 3, bare: 2, og: 1 };
    (imgList || []).forEach(item => {
      const obj = typeof item === 'string' ? { url: item, alt: '', source: 'img', width: 0, height: 0 } : (item || {});
      let clean = String(obj.url || '').trim();
      if (!clean) return;
      // Upgrade Shopee tiny thumbnail suffix _tn when found in real product image list
      if (/susercontent\.com\/file\/[a-z0-9_-]+_tn$/i.test(clean)) clean = clean.replace(/_tn$/i, '');
      const cleanObj = Object.assign({}, obj, { url: clean });
      if (isNoiseImageUrl(cleanObj)) return;
      const prev = byUrl.get(clean);
      if (!prev || (srcRank[cleanObj.source] || 0) > (srcRank[prev.source] || 0) || (cleanObj.alt && !prev.alt)) {
        byUrl.set(clean, cleanObj);
      }
    });
    return Array.from(byUrl.values())
      .map(o => ({ u: o.url, sc: scoreProductImage(o, nameHint, opts) }))
      .filter(x => x.sc >= 10)
      .sort((a, b) => b.sc - a.sc)
      .map(x => x.u)
      .slice(0, 8);
  }

  function nameFromUrlSlug(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const segs = u.pathname.split('/').filter(Boolean);
      const rawSeg = decodeURIComponent(segs[segs.length - 1] || '');
      // Handle Shopee/Lazada/Tiki product URLs gracefully without ugly i.12345.67890 tokens
      const stripped = rawSeg
        .replace(/-i\.\d+\.\d+.*$/i, '')
        .replace(/-i\d+-s\d+\.html?$/i, '')
        .replace(/-p\d+\.html?$/i, '')
        .replace(/\.(html?|php|aspx?|pdf|jpe?g|png|webp)$/i, '');
      const last = stripped
        .replace(/[-_]+/g, ' ')
        .replace(/\b(id|sp|p)\d+\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (last.length >= 4 && !/^(index|home|product|products|catalog|download|buyer|login|verify)$/i.test(last)) {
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
    if (/\b(?:apeos|apeosport|docucentre|docuprint|versalint)\b/.test(low)) return 'Fujifilm';
    if (/\b(?:imagerunner|ir-?adv|ir\s*\d{3,4}|imageclass|lbp\s*\d|pixma|maxify|dr-?[cmfs]\d)\b/.test(low)) return 'Canon';
    if (/\b(?:aficio|im\s*c?\d{3,4}|mp\s*c?\d{3,4}|sp\s*\d{3,4})\b/.test(low)) return 'Ricoh';
    if (/\bbizhub\b/.test(low)) return 'Konica Minolta';
    if (/\be-?studio\b/.test(low)) return 'Toshiba';
    if (/\b(?:taskalfa|ecosys)\b/.test(low)) return 'Kyocera';
    if (/\b(?:laserjet|officejet|deskjet|smart\s*tank|scanjet)\b/.test(low)) return 'HP';
    if (/\b(?:hl|mfc|dcp|ads)-[a-z0-9]+\b/.test(low)) return 'Brother';
    if (/\b(?:ecotank|workforce)\b/.test(low)) return 'Epson';
    if (/\bsmartoffice\b/.test(low)) return 'Plustek';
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
    const pdfImages = [];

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

      if (i <= 4) {
        try {
          const vp = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          const maxW = i === 1 ? 960 : 880;
          const ratio = vp.width > maxW ? maxW / vp.width : 1;
          canvas.width = Math.round(vp.width * ratio);
          canvas.height = Math.round(vp.height * ratio);
          const svp = page.getViewport({ scale: 2.0 * ratio });
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: svp }).promise;
          let dUrl = canvas.toDataURL('image/jpeg', 0.88);
          if (dUrl.length > 220000) dUrl = canvas.toDataURL('image/jpeg', 0.78);
          if (dUrl.length > 260000) dUrl = canvas.toDataURL('image/jpeg', 0.68);
          pdfImages.push(dUrl);
          if (i === 1) firstPageImg = dUrl;
          else if (i === 2) secondPageImg = dUrl;

          // Nếu PDF chỉ có 1 hoặc 2 trang, tạo thêm ảnh cắt sắc nét vùng trên/dưới để luôn đạt tối thiểu 3 ảnh đẹp rõ ràng
          if (doc.numPages <= 2 && i === 1 && canvas.height >= 500) {
            const makeCrop = (sy, sh) => {
              const c2 = document.createElement('canvas');
              c2.width = canvas.width;
              c2.height = Math.max(260, Math.round(sh));
              const ctx2 = c2.getContext('2d');
              ctx2.fillStyle = '#ffffff';
              ctx2.fillRect(0, 0, c2.width, c2.height);
              ctx2.drawImage(canvas, 0, Math.round(sy), canvas.width, Math.round(sh), 0, 0, c2.width, c2.height);
              let out = c2.toDataURL('image/jpeg', 0.88);
              if (out.length > 180000) out = c2.toDataURL('image/jpeg', 0.76);
              return out;
            };
            if (doc.numPages === 1) {
              pdfImages.push(makeCrop(0, canvas.height * 0.56));
              pdfImages.push(makeCrop(canvas.height * 0.44, canvas.height * 0.56));
            } else if (doc.numPages === 2) {
              pdfImages.push(makeCrop(0, canvas.height * 0.58));
            }
          }
        } catch (e) { /* ignore render fail */ }
      }
    }
    return { text: fullText.trim(), firstPageImg, secondPageImg, pdfImages, numPages: doc.numPages };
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
                if (u) rawImages.push({ url: resolveRel(u), alt: ldName || '', source: 'jsonld', width: 0, height: 0 });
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

    const title = cleanProductTitle(
      ldName ||
      doc.querySelector('h1')?.textContent ||
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      doc.title || ''
    );

    const rawMetaDesc = (
      ldDesc ||
      doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
      doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || ''
    ).replace(/\s+/g, ' ').trim();
    const metaDesc = /(mua\s+(ngay|hàng)|trên\s+shopee|trên\s+lazada|trên\s+tiki|giao\s+nhanh|freeship|voucher|hoàn\s+xu)/i.test(rawMetaDesc)
      ? ''
      : rawMetaDesc;

    const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content');
    if (ogImg) rawImages.push({ url: resolveRel(ogImg), alt: title, source: 'og', width: 0, height: 0 });

    const CHROME_SEL = 'header, footer, nav, aside, .header, .footer, .topbar, .top-bar, .navbar, .menu, .mega-menu, .social, .share, .payment, .bo-cong-thuong, .bct, .badge, .related-products, .similar-products, .recommend, .breadcrumbs, .breadcrumb';
    const GALLERY_SEL = '[class*="gallery" i], [class*="product-img" i], [class*="product-image" i], [class*="main-image" i], [class*="fotorama" i], [class*="swiper" i], [id*="product-image" i]';

    doc.querySelectorAll('img').forEach(im => {
      if (im.closest && im.closest(CHROME_SEL)) return;
      const wAttr = parseInt(im.getAttribute('width') || '0', 10) || 0;
      const hAttr = parseInt(im.getAttribute('height') || '0', 10) || 0;
      if ((wAttr > 0 && wAttr < 85) || (hAttr > 0 && hAttr < 85)) return;

      const cands = [
        im.getAttribute('data-large-image'),
        im.getAttribute('data-zoom-image'),
        im.getAttribute('data-original'),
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
      if (!picked) return;
      const isGallery = !!(im.getAttribute('data-large-image') || im.getAttribute('data-zoom-image') || (im.closest && im.closest(GALLERY_SEL)));
      rawImages.push({
        url: resolveRel(picked),
        alt: im.getAttribute('alt') || im.getAttribute('title') || '',
        source: isGallery ? 'gallery' : 'img',
        width: wAttr,
        height: hAttr
      });
    });

    const images = rankImages(rawImages, title, { isMarketplace: isMarketplaceUrl(pageUrl) });

    // 2. Extract specs from <table>, <dl>, and key-value <li>
    const tableSpecs = [];
    const seenSpec = new Set();
    const pushSpec = (lbl, val) => {
      const l = String(lbl || '').replace(/\s+/g, ' ').replace(/[:：]+$/, '').trim();
      const v = String(val || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (isJunkSpecPair(l, v)) return;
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
      if (li.closest && li.closest(CHROME_SEL)) return;
      const txt = li.textContent.replace(/\s+/g, ' ').trim();
      const ci = txt.indexOf(':');
      if (ci > 2 && ci < 42 && txt.length < 240) {
        pushSpec(txt.slice(0, ci), txt.slice(ci + 1));
      }
    });

    doc.querySelectorAll('script, style, nav, footer, header, aside, noscript, iframe, svg, .header, .footer, .navbar, .menu, .breadcrumb, .breadcrumbs, .related-products, .similar-products').forEach(el => el.remove());
    const rawText = (doc.body ? doc.body.innerText || doc.body.textContent : '')
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(l => l && !isNoiseTextLine(l))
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
      title = cleanProductTitle(mTitle[1]);
    }

    // Extract ALL markdown images: ![alt](url) and raw image URLs with alt metadata
    const rawImages = [];
    const imgRx = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+(?:\.[^)\s]+)?)\)/gi;
    let im;
    while ((im = imgRx.exec(md)) !== null) {
      rawImages.push({ url: resolveRel(im[2]), alt: im[1] || '', source: 'markdown', width: 0, height: 0 });
    }
    const bareImgRx = /(https?:\/\/[^\s"'<>()]+\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()]*)?)/gi;
    while ((im = bareImgRx.exec(md)) !== null) {
      rawImages.push({ url: resolveRel(im[1]), alt: '', source: 'bare', width: 0, height: 0 });
    }
    const images = rankImages(rawImages, title, { isMarketplace: isMarketplaceUrl(pageUrl) });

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
        const cols = l.slice(1, -1).split('|').map(c => c.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim());
        if (cols.length >= 2) {
          const lbl = cols[0].replace(/[:：]+$/, '').trim();
          const val = cols[1].trim();
          const k = normStr(lbl);
          if (!seenSpec.has(k) && !isJunkSpecPair(lbl, val)) {
            seenSpec.add(k);
            tableSpecs.push({ type: 'row', label: lbl, valueText: val });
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
      if (cleaned.length >= 4 && !isNoiseTextLine(cleaned)) cleanTextLines.push(cleaned);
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

  /* ==================== 19 THÔNG SỐ KỸ THUẬT CHUẨN QUẢNG LỢI ==================== */
  const REQUIRED_19_SPECS = [
    'Mã máy',
    'Tốc độ in',
    'Khổ giấy sao chụp',
    'Thu nhỏ - Phóng to',
    'Khay giấy vào',
    'Khay tay',
    'Khay giấy ra',
    'Sao chụp liên tục',
    'Chia bộ điện tử',
    'Tự động xoay ảnh',
    'Bộ nhớ tiêu chuẩn',
    'Ổ cứng',
    'Màn hình điều khiển',
    'Bộ nạp và đảo mặt bản gốc tự động',
    'Tự động đảo mặt bản sao',
    'Ngôn ngữ in chuẩn',
    'Độ phân giải',
    'Tốc độ scan',
    'Giao diện kết nối'
  ];

  function mapToCanonical19Label(rawLabel) {
    const lk = normStr(rawLabel);
    if (!lk) return '';
    if (/^(ma may|model|ten san pham|ma san pham|model name)$/.test(lk) || /ma may|model name/.test(lk)) return 'Mã máy';
    if (/toc do (scan|quet)|scan speed/.test(lk)) return 'Tốc độ scan';
    if (/toc do|print speed|copy speed/.test(lk)) return 'Tốc độ in';
    if (/kho giay|paper size|media size|kich thuoc giay/.test(lk)) return 'Khổ giấy sao chụp';
    if (/thu nho|phong to|zoom|magnification/.test(lk)) return 'Thu nhỏ - Phóng to';
    if (/khay (giay )?tay|khay da nang|bypass|multi.?purpose/.test(lk)) return 'Khay tay';
    if (/khay giay ra|output capacity|paper output|khay ra/.test(lk)) return 'Khay giấy ra';
    if (/khay giay vao|khay giay tieu chuan|khay giay chinh|paper capacity|paper input|standard paper|paper supply|khay nap giay/.test(lk)) return 'Khay giấy vào';
    if (/sao chup lien tuc|continuous copy|multiple copy|so ban sao/.test(lk)) return 'Sao chụp liên tục';
    if (/chia bo|electronic sort|collate|finishing/.test(lk)) return 'Chia bộ điện tử';
    if (/xoay anh|image rotation|auto rotation|rotate/.test(lk)) return 'Tự động xoay ảnh';
    if (/o cung|ssd|hdd|hard disk|storage/.test(lk)) return 'Ổ cứng';
    if (/bo nho|ram|memory/.test(lk)) return 'Bộ nhớ tiêu chuẩn';
    if (/man hinh|bang dieu khien|control panel|display|touchscreen/.test(lk)) return 'Màn hình điều khiển';
    if (/ban goc|dadf|ardf|adf|document feeder|nap.*dao.*ban goc/.test(lk)) return 'Bộ nạp và đảo mặt bản gốc tự động';
    if (/ban sao|duplex|in 2 mat|in hai mat|dao mat.*tu dong/.test(lk)) return 'Tự động đảo mặt bản sao';
    if (/ngon ngu in|page description|pdl|emulation|pcl|postscript/.test(lk)) return 'Ngôn ngữ in chuẩn';
    if (/do phan giai|resolution/.test(lk)) return 'Độ phân giải';
    if (/giao dien|ket noi|interface|connectivity|cong ket noi|network/.test(lk)) return 'Giao diện kết nối';
    return '';
  }

  function enforce19StandardSpecs(rawSpecItems, prodName) {
    const valMap = new Map();
    const extraRows = [];
    (rawSpecItems || []).forEach(it => {
      if (!it || it.type === 'group') return;
      const val = String(it.valueText || '').trim();
      if (!val || isJunkSpecPair(it.label, val)) return;
      const canon = mapToCanonical19Label(it.label);
      if (canon) {
        if (!valMap.has(canon)) valMap.set(canon, val);
      } else {
        extraRows.push({ type: 'row', label: it.label, valueText: val });
      }
    });
    if (!valMap.has('Mã máy') && prodName) {
      valMap.set('Mã máy', prodName);
    }
    const ordered = [{ type: 'group', label: 'THÔNG SỐ KỸ THUẬT CHI TIẾT' }];
    REQUIRED_19_SPECS.forEach(lbl => {
      if (valMap.has(lbl)) {
        ordered.push({ type: 'row', label: lbl, valueText: valMap.get(lbl) });
      }
    });
    // Nếu tìm thấy thêm thông số phụ hữu ích (như Xuất xứ, Bảo hành) chỉ bổ sung tối đa 3 dòng cuối
    const seen = new Set(ordered.map(x => normStr(x.label)));
    extraRows.slice(0, 3).forEach(r => {
      const k = normStr(r.label);
      if (!seen.has(k)) {
        seen.add(k);
        ordered.push(r);
      }
    });
    return ordered;
  }

  function collectGalleryImages(hints, similarProd, primaryImg) {
    const pool = [];
    const pushClean = (u) => {
      const s = String(u || '').trim();
      if (!s || isNoiseImageUrl(s)) return;
      if (!pool.includes(s)) pool.push(s);
    };
    pushClean(primaryImg);
    pushClean(hints.imageUrl);
    if (Array.isArray(hints.images)) hints.images.forEach(pushClean);
    if (Array.isArray(hints.pdfImages)) hints.pdfImages.forEach(pushClean);
    pushClean(hints.pdfThumb);
    pushClean(hints.pdfThumb2);
    if (similarProd && similarProd.image) pushClean(similarProd.image);
    // Nếu vẫn dưới 3 ảnh rõ ràng, bổ sung từ các ảnh khác của cùng hãng trong kho để không bị thiếu ảnh
    if (pool.length < 3 && window.QLAdmin && window.QLAdmin.DataStore) {
      const all = window.QLAdmin.DataStore.getProducts();
      const brandK = normStr(hints.brand || '');
      const catK = hints.category || '';
      all.filter(p => p && p.image && (!catK || p.category === catK) && (!brandK || normStr(p.brand) === brandK))
        .slice(0, 6)
        .forEach(p => { if (pool.length < 3) pushClean(p.image); });
    }
    return pool.slice(0, 5);
  }

  /* ==================== UNIFORM QUẢNG LỢI FORMATTER (QL126 STANDARD + >=3 IMAGES) ==================== */
  function buildRichDescriptionHtml(data, imgUrl) {
    const parts = [];
    const prodName = data.name || 'Thiết bị văn phòng chính hãng';
    const upName = prodName.toUpperCase();
    const banner = data.headline || `${upName} – VẬN HÀNH VƯỢT TRỘI, HIỆU SUẤT CHUYÊN NGHIỆP`;
    parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:19px">${escapeHtml(banner)}</h3>`);

    const gallery = [];
    if (Array.isArray(data.galleryImages)) {
      data.galleryImages.forEach(u => { if (u && !gallery.includes(u)) gallery.push(u); });
    }
    if (imgUrl && !gallery.includes(imgUrl)) gallery.unshift(imgUrl);
    if (data.secondImageUrl && !gallery.includes(data.secondImageUrl)) gallery.push(data.secondImageUrl);

    const img1 = gallery[0] || imgUrl || '';
    const img2 = gallery[1] || img1;
    const img3 = gallery[2] || img2 || img1;

    const figHtml = (src, caption) => src
      ? `<figure class="pd-desc-fig"><img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`
      : '';

    const blocks = Array.isArray(data.descriptionSections) ? data.descriptionSections : [];
    const specMap = {};
    (data.specItems || []).forEach(it => {
      if (it && it.type !== 'group' && it.label && it.valueText) {
        specMap[normStr(it.label)] = it.valueText;
      }
    });

    if (blocks.length) {
      let placed = 0;
      const imgsToPlace = [
        { src: img1, cap: `Tổng quan thiết kế ${prodName}` },
        { src: img2, cap: `Khay giấy & hiệu suất vận hành ${prodName}` },
        { src: img3, cap: `Chi tiết màn hình điều khiển & kết nối ${prodName}` }
      ].filter(x => x.src);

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
        if (placed < imgsToPlace.length && (idx === 0 || idx === 1 || idx === 2 || idx === blocks.length - 1)) {
          parts.push(figHtml(imgsToPlace[placed].src, imgsToPlace[placed].cap));
          placed++;
        }
      });
      while (placed < imgsToPlace.length) {
        parts.push(figHtml(imgsToPlace[placed].src, imgsToPlace[placed].cap));
        placed++;
      }
    } else {
      const catLabel = CAT_LABELS[data.category] || 'Thiết bị văn phòng';
      const speedVal = specMap['toc do in'] || specMap['toc do'] || 'tốc độ cao, ổn định';
      const paperVal = specMap['kho giay sao chup'] || specMap['kho giay'] || 'A3 / A4 linh hoạt';
      const zoomVal = specMap['thu nho - phong to'] || '25% – 400%';
      const trayInVal = specMap['khay giay vao'] || 'khay nạp giấy dung lượng lớn';
      const trayBypassVal = specMap['khay tay'] || 'khay tay đa năng tiện lợi';
      const trayOutVal = specMap['khay giay ra'] || 'khay giấy ra sắp xếp gọn gàng';
      const contCopyVal = specMap['sao chup lien tuc'] || 'sao chụp liên tục số lượng lớn';
      const memVal = specMap['bo nho tieu chuan'] || 'bộ nhớ tiêu chuẩn dung lượng cao';
      const hddVal = specMap['o cung'] || 'lưu trữ tài liệu tốc độ cao';
      const panelVal = specMap['man hinh dieu khien'] || 'màn hình điều khiển trực quan, dễ thao tác';
      const dadfVal = specMap['bo nap va dao mat ban goc tu dong'] || 'bộ nạp & đảo mặt bản gốc tự động';
      const duplexVal = specMap['tu dong dao mat ban sao'] || 'tự động đảo mặt bản sao (Duplex)';
      const pdlVal = specMap['ngon ngu in chuan'] || 'hỗ trợ ngôn ngữ in tiêu chuẩn doanh nghiệp';
      const resVal = specMap['do phan giai'] || 'độ phân giải sắc nét tiêu chuẩn hãng';
      const scanVal = specMap['toc do scan'] || 'quét tài liệu 2 mặt tốc độ cao';
      const connVal = specMap['giao dien ket noi'] || 'USB / Mạng LAN tốc độ cao';

      const brandDisplay = (data.brand && normStr(data.brand) !== 'chinh hang' && normStr(data.brand) !== 'quang loi') ? data.brand : '';
      const brandIntro = brandDisplay ? ` chính hãng <b>${escapeHtml(brandDisplay)}</b>` : ' chính hãng chất lượng cao';

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">1. Tổng quan thiết kế &amp; khả năng đáp ứng văn phòng của ${escapeHtml(prodName)}</h3>`);
      parts.push(`<p><b>${escapeHtml(prodName)}</b> là dòng ${escapeHtml(catLabel.toLowerCase())}${brandIntro}, được thiết kế chuyên biệt cho các cơ quan Nhà nước, tập đoàn, trường học và doanh nghiệp có nhu cầu in ấn – sao chụp chuyên nghiệp. Máy sở hữu <b>${escapeHtml(panelVal)}</b> giúp người dùng thao tác nhanh chóng, tiết kiệm thời gian và tối ưu quy trình làm việc hàng ngày.</p>`);
      parts.push(figHtml(img1, `Hình ảnh tổng quan ${prodName}`));

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">2. Hiệu suất in ấn, sao chụp &amp; hệ thống khay giấy chuyên nghiệp</h3>`);
      parts.push(`<p>Sở hữu <b>tốc độ in ${escapeHtml(speedVal)}</b> trên khổ giấy <b>${escapeHtml(paperVal)}</b> cùng khả năng <b>thu nhỏ - phóng to ${escapeHtml(zoomVal)}</b>, <b>${escapeHtml(prodName)}</b> xử lý mượt mà mọi khối lượng tài liệu lớn mà vẫn đảm bảo độ ổn định bền bỉ.</p>`);
      parts.push('<ul>' + [
        `Hệ thống nạp giấy mạnh mẽ: Khay giấy vào ${trayInVal}, kết hợp khay tay ${trayBypassVal} và khay giấy ra ${trayOutVal}.`,
        `Hỗ trợ sao chụp liên tục (${contCopyVal}), tính năng tự động đảo mặt bản sao (${duplexVal}) giúp tiết kiệm 50% chi phí giấy.`,
        `Tích hợp ${dadfVal}, hỗ trợ chia bộ điện tử và tự động xoay ảnh giúp đóng tập tài liệu khoa học, không cần sắp xếp thủ công.`
      ].map(h => `<li>${escapeHtml(h)}</li>`).join('') + '</ul>');
      parts.push(figHtml(img2, `Thiết kế khay giấy & vận hành mạnh mẽ trên ${prodName}`));

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">3. Cấu hình phần cứng, tốc độ Scan &amp; chuẩn kết nối linh hoạt</h3>`);
      parts.push(`<p>Trang bị <b>bộ nhớ tiêu chuẩn ${escapeHtml(memVal)}</b>, <b>ổ cứng ${escapeHtml(hddVal)}</b> và hỗ trợ <b>ngôn ngữ in chuẩn ${escapeHtml(pdlVal)}</b>, máy cho khả năng xử lý đồng thời nhiều lệnh in phức tạp từ nhiều phòng ban. Bản in đạt <b>độ phân giải ${escapeHtml(resVal)}</b> rõ nét từng ký tự, đồng thời <b>tốc độ scan ${escapeHtml(scanVal)}</b> qua <b>giao diện kết nối ${escapeHtml(connVal)}</b> giúp số hóa hồ sơ cực nhanh.</p>`);
      if (Array.isArray(data.highlights) && data.highlights.length >= 2) {
        parts.push('<ul>' + data.highlights.slice(0, 5).map(h => `<li>${escapeHtml(h)}</li>`).join('') + '</ul>');
      }
      parts.push(figHtml(img3, `Chi tiết công nghệ hình ảnh & kết nối của ${prodName}`));

      parts.push(`<h3 style="text-align:center;color:#2563EB;font-size:16px">4. Cam kết chính hãng &amp; dịch vụ hậu mãi tại Tổng Đại Lý Quảng Lợi</h3>`);
      parts.push(`<p>Quý khách mua <b>${escapeHtml(prodName)}</b> tại <b>Công ty TNHH Thương mại và Dịch vụ Quảng Lợi</b> được đảm bảo 100% hàng chính hãng đầy đủ chứng từ CO/CQ, hóa đơn GTGT (VAT), miễn phí giao lắp đặt &amp; hướng dẫn vận hành tận nơi tại Hà Nội, bảo hành chính hãng 12 tháng. Hotline tư vấn kỹ thuật &amp; báo giá dự án: <b>0913 524 260 · 0977277516 · 0987782626 · 0345887622</b>.</p>`);
    }
    return parts.join('');
  }

  function findSimilarCatalogProduct(name, brand, category) {
    if (!window.QLAdmin || !window.QLAdmin.DataStore) return null;
    const all = window.QLAdmin.DataStore.getProducts();
    const tokens = normStr(name)
      .split(/[^a-z0-9]+/)
      .filter(w => w.length >= 4 && /\d/.test(w) && !/^(?:a4|a3|100|200|300|600|1200|2400)$/.test(w));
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
    const lines = text
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(l => l && !isNoiseTextLine(l));
    const firstNonEmpty = lines.find(l => !/^---\s*Trang/i.test(l) && l.length >= 5 && l.length <= 125 && !/^https?:/i.test(l)) || '';
    const slugName = hints.url ? nameFromUrlSlug(hints.url) : '';
    const rawName = hints.name || hints.title || slugName || firstNonEmpty || 'Thiết bị văn phòng chính hãng';
    const name = cleanProductTitle(rawName) || rawName;
    const combined = [name, text.slice(0, 2400), hints.url || ''].join('\n');
    const brand = hints.brand || detectBrand(combined, 'Chính hãng');
    const category = hints.category || detectCategory(combined, 'may-photocopy');

    // Match model in local catalog so genuine photo/specs can fill gaps cleanly
    const similarProd = findSimilarCatalogProduct(name, brand, category);

    let price = Number(hints.price) || 0;
    if (!price) {
      const pm = text.match(/(\d{1,3}(?:[.,]\d{3}){2,3})\s*(?:đ|₫|vnd|vnđ)/i);
      if (pm) price = parseInt(pm[1].replace(/[.,]/g, ''), 10) || 0;
    }

    const standardProbes = [
      ['Mã máy', /(?:^|\n)\s*[-•*]?\s*(?:mã máy|model(?:\s*name)?|mã sản phẩm)[^\n:]{0,18}[:：]\s*([^\n]{2,85})/i],
      ['Tốc độ in', /(?:^|\n)\s*[-•*]?\s*(?:tốc độ\s*(?:in|copy|sao chụp)?|print speed|copy speed)[^\n:]{0,18}[:：]\s*([^\n]{3,95})/i],
      ['Khổ giấy sao chụp', /(?:^|\n)\s*[-•*]?\s*(?:khổ giấy(?:\s*sao chụp|\s*hỗ trợ)?|kích thước giấy|paper size|media size)[^\n:]{0,18}[:：]\s*([^\n]{2,95})/i],
      ['Thu nhỏ - Phóng to', /(?:^|\n)\s*[-•*]?\s*(?:thu nhỏ\s*[-–]\s*phóng to|phóng to(?:\s*[-–]\s*thu nhỏ)?|zoom|magnification)[^\n:]{0,18}[:：]\s*([^\n]{4,70})/i],
      ['Khay giấy vào', /(?:^|\n)\s*[-•*]?\s*(?:khay giấy vào|khay giấy tiêu chuẩn|khay giấy chính|khay chính|paper capacity|paper input|standard paper)[^\n:]{0,22}[:：]\s*([^\n]{3,110})/i],
      ['Khay tay', /(?:^|\n)\s*[-•*]?\s*(?:khay(?:\s*giấy)?\s*tay|khay đa năng|bypass|multi-purpose)[^\n:]{0,22}[:：]\s*([^\n]{2,95})/i],
      ['Khay giấy ra', /(?:^|\n)\s*[-•*]?\s*(?:khay giấy ra|khay ra|output capacity|paper output)[^\n:]{0,22}[:：]\s*([^\n]{2,95})/i],
      ['Sao chụp liên tục', /(?:^|\n)\s*[-•*]?\s*(?:sao chụp liên tục|continuous copy|multiple copy|số bản sao)[^\n:]{0,22}[:：]\s*([^\n]{2,90})/i],
      ['Chia bộ điện tử', /(?:^|\n)\s*[-•*]?\s*(?:chia bộ điện tử|chia bộ|electronic sort|collate)[^\n:]{0,22}[:：]\s*([^\n]{2,95})/i],
      ['Tự động xoay ảnh', /(?:^|\n)\s*[-•*]?\s*(?:tự động xoay ảnh|xoay ảnh|image rotation|auto rotation)[^\n:]{0,22}[:：]\s*([^\n]{2,90})/i],
      ['Bộ nhớ tiêu chuẩn', /(?:^|\n)\s*[-•*]?\s*(?:bộ nhớ(?:\s*tiêu chuẩn|\s*ram)?|memory|ram)[^\n:]{0,18}[:：]\s*([^\n]{2,95})/i],
      ['Ổ cứng', /(?:^|\n)\s*[-•*]?\s*(?:ổ cứng|ssd|hdd|hard disk|storage)[^\n:]{0,18}[:：]\s*([^\n]{2,95})/i],
      ['Màn hình điều khiển', /(?:^|\n)\s*[-•*]?\s*(?:màn hình(?:\s*điều khiển)?|bảng điều khiển|control panel|display)[^\n:]{0,22}[:：]\s*([^\n]{3,120})/i],
      ['Bộ nạp và đảo mặt bản gốc tự động', /(?:^|\n)\s*[-•*]?\s*(?:bộ nạp(?:\s*và đảo mặt bản gốc(?:\s*tự động)?)?|dadf|ardf|adf|nạp bản gốc)[^\n:]{0,24}[:：]\s*([^\n]{2,110})/i],
      ['Tự động đảo mặt bản sao', /(?:^|\n)\s*[-•*]?\s*(?:tự động đảo mặt bản sao|bộ đảo bản sao|duplex|in 2 mặt|in hai mặt)[^\n:]{0,22}[:：]\s*([^\n]{2,95})/i],
      ['Ngôn ngữ in chuẩn', /(?:^|\n)\s*[-•*]?\s*(?:ngôn ngữ in(?:\s*chuẩn)?|ngôn ngữ mô tả trang|pdl|page description|emulation)[^\n:]{0,22}[:：]\s*([^\n]{3,115})/i],
      ['Độ phân giải', /(?:^|\n)\s*[-•*]?\s*(?:độ phân giải|resolution)[^\n:]{0,18}[:：]\s*([^\n]{4,95})/i],
      ['Tốc độ scan', /(?:^|\n)\s*[-•*]?\s*(?:tốc độ scan|tốc độ quét|scan speed)[^\n:]{0,18}[:：]\s*([^\n]{3,95})/i],
      ['Giao diện kết nối', /(?:^|\n)\s*[-•*]?\s*(?:giao diện kết nối|chuẩn kết nối|kết nối giao diện|cổng kết nối|kết nối|interface)[^\n:]{0,22}[:：]\s*([^\n]{3,120})/i]
    ];

    const cleanSpecVal = (v) => {
      const s = String(v || '')
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/\/\/[^\s)]+/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/[*_`]+/g, '')
        .replace(/^[#*>\-\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!s || s.length < 2 || /^(thông số kỹ thuật|chi tiết|xem thêm|đang cập nhật|liên hệ)$/i.test(s) || isNoiseTextLine(s)) return '';
      return s;
    };

    const probedMap = new Map();
    probedMap.set('Mã máy', name);

    // 1. Prefer structured table/list specs first mapped to the exact 19 required spec labels
    if (Array.isArray(hints.tableSpecs) && hints.tableSpecs.length) {
      hints.tableSpecs.forEach(row => {
        const cleanV = cleanSpecVal(row.valueText);
        if (!cleanV || isJunkSpecPair(row.label, cleanV)) return;
        const canon = mapToCanonical19Label(row.label);
        if (canon && !probedMap.has(canon)) probedMap.set(canon, cleanV);
      });
    }

    // 2. Fill any remaining canonical rows from clean line-anchored regex probes
    standardProbes.forEach(([lbl, rx]) => {
      if (probedMap.has(lbl)) return;
      const m = text.match(rx);
      const v = m && m[1] ? cleanSpecVal(m[1]) : '';
      if (v && !isJunkSpecPair(lbl, v)) probedMap.set(lbl, v);
    });

    const rawSpecItems = [];
    probedMap.forEach((val, lbl) => {
      if (val) rawSpecItems.push({ type: 'row', label: lbl, valueText: val });
    });

    if (Array.isArray(hints.tableSpecs) && hints.tableSpecs.length) {
      hints.tableSpecs.forEach(row => {
        const cleanV = cleanSpecVal(row.valueText);
        if (cleanV && !isJunkSpecPair(row.label, cleanV)) {
          rawSpecItems.push({ type: 'row', label: row.label, valueText: cleanV });
        }
      });
    }

    lines.forEach(line => {
      if (rawSpecItems.length >= 36 || /^---\s*Trang/i.test(line)) return;
      if (/^(?:\*\s*\d+|[†‡]|ghi\s*chú|chú\s*thích|lưu\s*ý)\b/i.test(line)) return;
      const ci = line.indexOf(':');
      if (ci > 1 && ci < 44 && line.length - ci > 2 && !/^https?$/i.test(line.slice(0, ci))) {
        const rawLbl = line.slice(0, ci).trim();
        if (/\*\s*\d+|^[*\d•\-.,()\s]+$/.test(rawLbl)) return;
        const lbl = rawLbl.replace(/[*_`#>-]+/g, '').trim();
        const val = cleanSpecVal(line.slice(ci + 1));
        if (val && val.length < 260 && !isJunkSpecPair(lbl, val)) {
          rawSpecItems.push({ type: 'row', label: lbl, valueText: val });
        }
      }
    });

    if (rawSpecItems.length <= 5 && similarProd && similarProd.specs) {
      const simLines = Array.isArray(similarProd.specs) ? similarProd.specs : String(similarProd.specs).split(/\r?\n/);
      simLines.forEach(l => {
        const ci = String(l).indexOf(':');
        if (ci > 1 && ci < 45) {
          const lbl = l.slice(0, ci).trim(), val = cleanSpecVal(l.slice(ci + 1));
          if (val && !isJunkSpecPair(lbl, val)) rawSpecItems.push({ type: 'row', label: lbl, valueText: val });
        }
      });
    }

    const specItems = enforce19StandardSpecs(rawSpecItems, name);

    const highlights = [];
    if (hints.metaDesc && hints.metaDesc.length >= 25 && !isNoiseTextLine(hints.metaDesc)) {
      highlights.push(hints.metaDesc.slice(0, 220));
    }
    lines.forEach(l => {
      if (highlights.length >= 6) return;
      if (l.length >= 28 && l.length <= 195 && !/^---\s*Trang/i.test(l) && l.indexOf(':') === -1 && !isNoiseTextLine(l)) {
        highlights.push(l);
      }
    });
    if (!highlights.length) {
      specItems
        .filter(x => x.type === 'row' && !/^(tên sản phẩm|bảo hành)$/i.test(x.label))
        .slice(0, 4)
        .forEach(x => highlights.push(`${x.label}: ${x.valueText}`));
    }

    const galleryImages = collectGalleryImages(hints, similarProd, '');
    const imgUrl = galleryImages[0] || '';
    const secondImg = galleryImages[1] || '';
    const origin = (similarProd && similarProd.origin) || '';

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
      galleryImages,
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
      '    {"type": "group", "label": "THÔNG SỐ KỸ THUẬT CHI TIẾT"},',
      '    {"type": "row", "label": "Mã máy", "valueText": "..."},',
      '    {"type": "row", "label": "Tốc độ in", "valueText": "..."},',
      '    {"type": "row", "label": "Khổ giấy sao chụp", "valueText": "..."},',
      '    {"type": "row", "label": "Thu nhỏ - Phóng to", "valueText": "..."},',
      '    {"type": "row", "label": "Khay giấy vào", "valueText": "..."},',
      '    {"type": "row", "label": "Khay tay", "valueText": "..."},',
      '    {"type": "row", "label": "Khay giấy ra", "valueText": "..."},',
      '    {"type": "row", "label": "Sao chụp liên tục", "valueText": "..."},',
      '    {"type": "row", "label": "Chia bộ điện tử", "valueText": "..."},',
      '    {"type": "row", "label": "Tự động xoay ảnh", "valueText": "..."},',
      '    {"type": "row", "label": "Bộ nhớ tiêu chuẩn", "valueText": "..."},',
      '    {"type": "row", "label": "Ổ cứng", "valueText": "..."},',
      '    {"type": "row", "label": "Màn hình điều khiển", "valueText": "..."},',
      '    {"type": "row", "label": "Bộ nạp và đảo mặt bản gốc tự động", "valueText": "..."},',
      '    {"type": "row", "label": "Tự động đảo mặt bản sao", "valueText": "..."},',
      '    {"type": "row", "label": "Ngôn ngữ in chuẩn", "valueText": "..."},',
      '    {"type": "row", "label": "Độ phân giải", "valueText": "..."},',
      '    {"type": "row", "label": "Tốc độ scan", "valueText": "..."},',
      '    {"type": "row", "label": "Giao diện kết nối", "valueText": "..."}',
      '  ],',
      '  "descriptionSections": [',
      '    {"heading": "1. Tổng quan thiết kế hiện đại & dễ dàng vận hành", "text": "Viết chi tiết 3-5 câu về kiểu dáng, màn hình điều khiển, đối tượng doanh nghiệp phù hợp...", "bullets": ["Ưu điểm thiết kế 1", "Ưu điểm thiết kế 2", "Ưu điểm thiết kế 3"]},',
      '    {"heading": "2. Hiệu suất in ấn, sao chụp & hệ thống khay giấy chuyên nghiệp", "text": "Phân tích chi tiết tốc độ in, khổ giấy, khay giấy vào/tay/ra, sao chụp liên tục, chia bộ điện tử, tự động xoay ảnh & đảo mặt...", "bullets": ["Hiệu suất 1", "Hiệu suất 2", "Hiệu suất 3"]},',
      '    {"heading": "3. Cấu hình bộ nhớ, tốc độ scan & kết nối thông minh", "text": "Phân tích bộ nhớ tiêu chuẩn, ổ cứng, ngôn ngữ in chuẩn, độ phân giải, tốc độ scan và giao diện kết nối...", "bullets": ["Công nghệ 1", "Công nghệ 2", "Công nghệ 3"]},',
      '    {"heading": "4. Cam kết chính hãng & hậu mãi tại Tổng Đại Lý Quảng Lợi", "text": "Cam kết hàng chính hãng CO/CQ, hóa đơn VAT, miễn phí giao lắp Hà Nội và bảo hành 12 tháng tại Công ty TNHH TM & DV Quảng Lợi.", "bullets": []}',
      '  ],',
      '  "promoText": ["Giảm ngay 3-5% vật tư mực in chính hãng khi mua kèm máy", "Miễn phí giao hàng, lắp đặt nội thành Hà Nội", "Bảo hành chính hãng 12 tháng, đầy đủ CO/CQ & VAT"]',
      '}',
      'Lưu ý BẮT BUỘC: Giữ ĐÚNG TÊN 19 hạng mục thông số kỹ thuật như trên (chỉ bỏ hạng mục nào tài liệu hoàn toàn không có thông tin), không bịa đặt thông số sai sự thật, TUYỆT ĐỐI KHÔNG đưa các dòng chú thích chân trang PDF (*1, *2, *3, B5. *3, Ghi chú, Chuẩn, Lưu ý) thành hàng thông số kỹ thuật. Phần mô tả viết thật chi tiết, chuyên nghiệp bằng tiếng Việt.',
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
    parsed.name = cleanProductTitle(parsed.name || hints.name || hints.title || '');
    parsed.category = mapCategoryInput(parsed.category) || hints.category || detectCategory(parsed.name || '', 'may-photocopy');
    parsed.brand = parsed.brand || hints.brand || detectBrand(parsed.name || '', 'Chính hãng');
    const simProd = findSimilarCatalogProduct(parsed.name, parsed.brand, parsed.category);
    if (Array.isArray(parsed.specItems)) {
      parsed.specItems = enforce19StandardSpecs(parsed.specItems, parsed.name);
    }
    const galleryImages = collectGalleryImages(hints, simProd, '');
    const imgUrl = galleryImages[0] || '';
    const secondImg = galleryImages[1] || '';
    parsed.imageUrl = imgUrl;
    parsed.secondImageUrl = secondImg;
    parsed.galleryImages = galleryImages;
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
          if (Array.isArray(pdfInfo.pdfImages) && pdfInfo.pdfImages.length) mergedHints.pdfImages = pdfInfo.pdfImages;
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
        const simHit = slugFallback ? findSimilarCatalogProduct(slugFallback, mergedHints.brand, mergedHints.category) : null;
        const mktBlockedNoModel = isMarketplaceUrl(url) && !collectedText && !mergedHints.name && !simHit;
        if ((!allowFallback && !collectedText && !mergedHints.name) || (!collectedText && !mergedHints.name && !slugFallback) || mktBlockedNoModel) {
          throw fetchErr;
        }
        // Fallback: synthesize from URL slug + template hints/notes + local catalog match so valid rows still build uniform specs & description
        if (onStatus) onStatus('Web nguồn chặn CORS — đang tự nhận diện từ tên/URL & dữ liệu catalog...');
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
        'https://quangloi.com.vn/pages/product-detail.html?id=QL126',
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
