/* ==========================================================
   QUẢNG LỢI - site.js (E-Commerce, Web Analytics, AI Chatbot & Auto Payment)
   Dữ liệu sản phẩm: data/products.js (219 sản phẩm thật từ quangloi.com.vn) + Admin Sync
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Cấu hình doanh nghiệp ---------- */
  var CFG = {
    name: 'CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI',
    short: 'Quảng Lợi',
    slogan: 'Tổng đại lý máy photocopy & thiết bị văn phòng chính hãng',
    founded: '2002-09-25',
    mst: '0101292334',
    license: '0102006404',
    address: 'C11, Lô 9, Khu đô thị mới Định Công, P. Phương Liệt, TP. Hà Nội',
    hotline: '0913 524 260',
    hotline2: '0977277516',
    hotline3: '0987782626',
    hotline4: '0345887622',
    tels: ['024 3565 7494', '024 3565 7495', '024 3662 3681'],
    email: 'quangloi2010@gmail.com',
    web: 'quangloi.com.vn',
    siteUrl: 'https://quangloi.com.vn/',
    zalo: 'https://zalo.me/0913524260',
    facebook: 'https://www.facebook.com/quangloi.com.vn/',
    youtube: 'https://www.youtube.com/@thietbimayvanphongquangloi2847',
    messenger: 'https://m.me/quangloi.com.vn',
    salesStaff: [
      { name: 'Mrs Ngọc Tú', phone: '09 8778 2626', zalo: 'https://zalo.me/0987782626' },
      { name: 'Mrs Hiếu', phone: '09 772 775 16', zalo: 'https://zalo.me/0977277516' },
      { name: 'Mrs Đỗ Hiền', phone: '0345 887 622', zalo: 'https://zalo.me/0345887622' }
    ],
    techStaff: [
      { name: 'Phòng Kỹ Thuật', phones: ['024 3565 7495', '024 3565 7494'], zalo: 'https://zalo.me/0913524260' }
    ],
    leadEndpoint: '',
    googleClientId: '',
    bank: {
      bin: '970436',
      name: 'Vietcombank - Sở giao dịch',
      account: '0011004305358',
      holder: 'CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI',
      branch: 'Sở giao dịch'
    },
    momo: {
      phone: '0913524260',
      holder: 'CÔNG TY TNHH TM VÀ DV QUẢNG LỢI'
    }
  };

  var ROOT = document.body.getAttribute('data-root') || '';
  var PAGE = document.body.getAttribute('data-page') || '';

  /* ---------- Helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // BẢO MẬT: chỉ cho phép link tương đối, http(s), mailto, tel — chặn javascript:, data:, vbscript:...
  function safeLink(u, fallback) { return window.QLSec ? window.QLSec.safeUrl(u, fallback || '#') : (/^\s*(javascript|data|vbscript)\s*:/i.test(String(u)) ? (fallback || '#') : String(u || '')); }
  function safeImg(u) { return window.QLSec ? window.QLSec.safeImgUrl(u, '') : String(u || ''); }
  function money(n) { return n ? Number(n).toLocaleString('vi-VN') + ' đ' : 'Liên hệ'; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
  function tel(s) { return 'tel:' + s.replace(/\s/g, ''); }
  function qs(k) { return new URLSearchParams(location.search).get(k) || ''; }
  function nowStr() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function todayKey() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function jget(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function validPhone(s) { return /^(0|\+?84)\d{9,10}$/.test(String(s).replace(/[\s.\-]/g, '')); }
  /* Security: Strip HTML/Script payloads & enforce max length before saving to CRM */
  function cleanInput(s, maxLen) {
    return String(s == null ? '' : s)
      .replace(/<[^>]*>?/gm, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim()
      .slice(0, maxLen || 250);
  }
  function checkRateLimit(key, cooldownMs) {
    var now = Date.now(), last = Number(sessionStorage.getItem('rl_' + key) || 0);
    if (now - last < (cooldownMs || 4000)) return false;
    sessionStorage.setItem('rl_' + key, String(now));
    return true;
  }

  /* ---------- Đồng bộ Cài đặt & Nội dung CMS từ Admin ---------- */
  function applySavedSettingsObj(s) {
    if (!s || typeof s !== 'object') return;
    if (s.companyName) CFG.name = s.companyName;
    if (s.shortName) CFG.short = s.shortName;
    if (s.subBrand !== undefined) CFG.subBrand = s.subBrand;
    if (s.slogan !== undefined) CFG.slogan = s.slogan;
    if (s.taxId !== undefined) CFG.mst = s.taxId;
    if (s.license !== undefined) CFG.license = s.license;
    if (s.licenseDate !== undefined) CFG.licenseDate = s.licenseDate;
    if (Array.isArray(s.hotlines)) {
      CFG.hotlines = s.hotlines.filter(Boolean);
      if (CFG.hotlines[0]) CFG.hotline = CFG.hotlines[0];
      if (CFG.hotlines[1]) CFG.hotline2 = CFG.hotlines[1];
      if (CFG.hotlines[2]) CFG.hotline3 = CFG.hotlines[2];
      if (CFG.hotlines[3]) CFG.hotline4 = CFG.hotlines[3];
    } else if (s.hotline) {
      CFG.hotline = s.hotline;
    }
    if (Array.isArray(s.landlines)) {
      CFG.tels = s.landlines.filter(Boolean);
    }
    if (s.email !== undefined) CFG.email = s.email;
    if (s.website) CFG.web = String(s.website).replace(/^https?:\/\//i, '');
    if (s.address !== undefined) CFG.address = s.address;
    if (s.zaloUrl !== undefined) CFG.zalo = s.zaloUrl;
    if (s.facebookUrl !== undefined) CFG.facebook = s.facebookUrl;
    if (s.youtubeUrl !== undefined) CFG.youtube = s.youtubeUrl;
    if (Array.isArray(s.footerPolicies)) CFG.footerPolicies = s.footerPolicies;
    if (Array.isArray(s.footerCommitments)) CFG.footerCommitments = s.footerCommitments;
    if (Array.isArray(s.bankAccounts)) {
      CFG.bankAccounts = s.bankAccounts;
      var qrBk = s.bankAccounts.filter(function (b) { return b && b.isVietQR; })[0] || s.bankAccounts[0];
      if (qrBk) {
        if (qrBk.bin) CFG.bank.bin = qrBk.bin;
        if (qrBk.bankName) CFG.bank.name = qrBk.bankName;
        if (qrBk.account) CFG.bank.account = String(qrBk.account).replace(/\s+/g, '');
        if (qrBk.desc) CFG.bank.branch = qrBk.desc;
      }
    } else {
      if (s.bankName) CFG.bank.name = s.bankName;
      if (s.bankAccount) CFG.bank.account = s.bankAccount;
      if (s.bankBranch) CFG.bank.branch = s.bankBranch;
    }
    if (s.bankHolder) CFG.bank.holder = s.bankHolder;
    if (s.googleClientId) CFG.googleClientId = s.googleClientId;
  }
  var savedCfg = jget('ql_settings', null);
  applySavedSettingsObj(savedCfg);
  var SITE_CMS = jget('ql_site_cms', {}) || {};
  var _cloudCmsTs = 0;
  var _cloudProductsTs = 0;
  function refreshCmsFromIDB() {
    if (!window.QLSec || !window.QLSec.idb) return;
    window.QLSec.idb.get('quangloi_site_cms').then(function (rec) {
      if (!rec || typeof rec !== 'object') return;
      var payload = rec.cms && typeof rec.cms === 'object' ? rec.cms : rec;
      var recTs = Number(rec.ts) || 0;
      if (_cloudCmsTs && recTs < _cloudCmsTs) return;
      var lsTs = Number(localStorage.getItem('ql_site_cms_updated_at') || 0);
      var idbFlag = localStorage.getItem('ql_site_cms_idb') === '1' || localStorage.getItem('quangloi_site_cms_idb') === '1';
      if (idbFlag || recTs > lsTs || !Object.keys(SITE_CMS).length) {
        SITE_CMS = payload;
        header(); footer(); syncWebAuthUI();
        if (PAGE === 'home' && typeof initHome === 'function') initHome();
        if (PAGE === 'products' && typeof initProducts === 'function') initProducts();
        if (PAGE === 'rental' && typeof initRental === 'function') initRental();
        if (typeof renderNews === 'function') renderNews();
      }
    }).catch(function () {});
  }
  function parseYoutubeId(input) {
    var s = String(input || '').trim();
    if (!s) return '';
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    var m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{6,15})/);
    return m ? m[1] : '';
  }
  function loadCmsVideoBlob(mediaId, cb) {
    if (!window.indexedDB || !mediaId) return cb('');
    try {
      var req = indexedDB.open('QL_MediaDB', 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos', { keyPath: 'id' });
      };
      req.onsuccess = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('videos')) return cb('');
        var tx = db.transaction('videos', 'readonly');
        var getReq = tx.objectStore('videos').get(mediaId);
        getReq.onsuccess = function () {
          var rec = getReq.result;
          if (rec && rec.blob) cb(URL.createObjectURL(rec.blob));
          else cb('');
        };
        getReq.onerror = function () { cb(''); };
      };
      req.onerror = function () { cb(''); };
    } catch (e) { cb(''); }
  }

  /* ---------- Đồng bộ 219 Sản phẩm giữa Web & Admin ---------- */
  var CATALOG_VER = '2026.12.v1';
  if (localStorage.getItem('ql_catalog_ver') !== CATALOG_VER) {
    localStorage.removeItem('ql_categories');
    localStorage.setItem('ql_catalog_ver', CATALOG_VER);
  }
  function loadCatalog() {
    if (Array.isArray(window.__QL_IDB_PRODUCTS)) {
      return window.__QL_IDB_PRODUCTS.filter(function (p) { return p.status !== 'Ẩn'; }).map(function (p) {
        if (p.id === 'QL025' || p.id === 'QL026') p.category = 'vat-tu-may-in';
        if (p.id === 'QL027') p.category = 'vat-tu-may-photo';
        return p;
      });
    }
    var base = (window.QL_PRODUCTS || []).slice();
    var adminList = null;
    if (window.QLSec && window.QLSec.readSyncedProductsSync) {
      var synced = window.QLSec.readSyncedProductsSync(base, false);
      if (synced && Array.isArray(synced.list)) adminList = synced.list;
    } else {
      adminList = jget('ql_products', null);
    }
    if (Array.isArray(adminList)) {
      return adminList.filter(function (p) { return p.status !== 'Ẩn'; }).map(function (p) {
        if (p.id === 'QL025' || p.id === 'QL026') p.category = 'vat-tu-may-in';
        if (p.id === 'QL027') p.category = 'vat-tu-may-photo';
        return p;
      });
    }
    return base;
  }
  function hydrateStorefrontFromIDB() {
    if (!window.QLSec || !window.QLSec.idb) return;
    window.QLSec.idb.get('ql_products').then(function (rec) {
      if (!rec || !Array.isArray(rec.products)) return;
      var lsTs = Number(localStorage.getItem('ql_products_updated_at') || 0);
      var idbTs = Number(rec.ts) || 0;
      if (_cloudProductsTs && idbTs < _cloudProductsTs) return;
      var idbOnly = localStorage.getItem('ql_products_idb_only') === '1';
      var hasLsDelta = !!localStorage.getItem('ql_products_delta');
      var hasLsLegacy = !!localStorage.getItem('ql_products');
      var hasSlim = false;
      try {
        var d = JSON.parse(localStorage.getItem('ql_products_delta') || 'null');
        if (d && d.hasIdbMedia) hasSlim = true;
      } catch (e) { /* ignore */ }
      if (idbOnly || idbTs > lsTs || (hasSlim && idbTs >= lsTs) || (!hasLsDelta && !hasLsLegacy)) {
        window.__QL_IDB_PRODUCTS = window.QLSec.normalizeListForSide
          ? window.QLSec.normalizeListForSide(rec.products, false)
          : rec.products;
        P = loadCatalog();
        if (window.QL) window.QL.products = P;
        if (PAGE === 'home') initHome();
        if (PAGE === 'products') initProducts();
        if (PAGE === 'detail') initDetail();
        Compare.renderTray();
      }
    }).catch(function () {});
  }
  var P = loadCatalog();
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }

  /* ---------- Danh mục (có thể quản lý từ Admin, tách rõ Vật tư Máy in & Máy photo) ---------- */
  var DEFAULT_CATS = [
    { id: 'may-photocopy', name: 'Máy photocopy', icon: 'fa-files-o', desc: 'Máy photocopy Canon, Ricoh, Fujifilm, Sharp, Konica Minolta chính hãng, bảo hành 12 tháng.' },
    { id: 'may-in', name: 'Máy in', icon: 'fa-print', desc: 'Máy in laser đen trắng A4/A3, máy in đa chức năng, máy in laser màu và phun màu chính hãng.' },
    { id: 'may-scan', name: 'Máy scan tài liệu', icon: 'fa-file-image-o', desc: 'Máy quét tài liệu chuyên dụng Canon, Fujitsu, Plustek, Kodak tốc độ cao.' },
    { id: 'may-huy', name: 'Máy hủy tài liệu', icon: 'fa-scissors', desc: 'Máy hủy tài liệu văn phòng cắt sợi, cắt vụn bảo mật cao.' },
    { id: 'hut-am', name: 'Máy hút ẩm - Lọc khí', icon: 'fa-tint', desc: 'Máy hút ẩm dân dụng & công nghiệp Kosmen, FujiE, Kasami và máy lọc không khí Coway.' },
    { id: 'ma-vach', name: 'Máy quét mã vạch', icon: 'fa-barcode', desc: 'Đầu đọc mã vạch cầm tay có dây và không dây Newland chính hãng.' },
    { id: 'vat-tu-may-in', name: 'Vật tư - Linh kiện Máy in', icon: 'fa-tint', desc: 'Hộp mực in, trống (drum) và linh kiện thay thế chính hãng cho máy in laser / phun màu.' },
    { id: 'vat-tu-may-photo', name: 'Vật tư - Linh kiện Máy photo', icon: 'fa-cogs', desc: 'Mực photocopy, cụm trống, cụm sấy và vật tư linh kiện chính hãng cho máy photocopy.' },
    { id: 'cho-thue', name: 'Cho thuê máy photocopy', icon: 'fa-handshake-o', desc: 'Dịch vụ cho thuê máy photocopy trọn gói tại Hà Nội, miễn phí mực in và bảo trì.' }
  ];
  var CATS = jget('ql_categories', null);
  if (!Array.isArray(CATS) || !CATS.length) {
    CATS = DEFAULT_CATS;
    jset('ql_categories', CATS);
  }
  function catObj(id) {
    if (id === 'vat-tu') return { id: 'vat-tu', name: 'Vật tư - Linh kiện', desc: 'Mực in, mực photocopy và vật tư linh kiện chính hãng.' };
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i];
    return null;
  }
  function catName(id) { var c = catObj(id); return c ? c.name : 'Tất cả sản phẩm'; }
  function matchCat(pCat, targetCat) {
    if (!targetCat) return true;
    if (targetCat === 'vat-tu') return pCat === 'vat-tu' || pCat === 'vat-tu-may-in' || pCat === 'vat-tu-may-photo';
    return pCat === targetCat;
  }
  function inCat(id) { return P.filter(function (p) { return matchCat(p.category, id); }); }
  var PRINTER_BRANDS = ['Canon', 'HP', 'Brother', 'Epson', 'Fujifilm', 'Ricoh', 'Pantum', 'Kyocera', 'Xerox', 'Samsung', 'Sharp', 'Olivetti'];
  var PRINTER_NEEDS = [
    { id: 'laser-a4', name: 'Máy in laser đen trắng A4' },
    { id: 'laser-a3', name: 'Máy in laser đen trắng A3' },
    { id: 'da-chuc-nang', name: 'Máy in đa chức năng' },
    { id: 'laser-mau', name: 'Máy in laser màu' },
    { id: 'phun-mau', name: 'Máy in phun màu' }
  ];
  function printerNeedName(id) {
    for (var i = 0; i < PRINTER_NEEDS.length; i++) if (PRINTER_NEEDS[i].id === id) return PRINTER_NEEDS[i].name;
    return '';
  }
  function toLineArr(val) {
    if (Array.isArray(val)) return val.map(function (x) { return Array.isArray(x) ? x.join(': ') : String(x || ''); });
    if (typeof val === 'string' && val.trim()) return val.split(/\r?\n/).filter(Boolean);
    return [];
  }
  function matchPrinterNeed(p, t) {
    if (!t) return true;
    var nm = norm(p.name);
    var shortArr = toLineArr(p.short);
    var specArr = toLineArr(p.specs);
    if (!specArr.length && Array.isArray(p.specItems)) {
      specArr = p.specItems.map(function (it) {
        return it ? ((it.label ? it.label + ': ' : '') + (it.valueText || '')) : '';
      });
    }
    var topSpecs = norm(shortArr.join(' ') + ' ' + specArr.slice(0, 6).join(' '));
    var allSpecs = norm(p.name + ' ' + shortArr.join(' ') + ' ' + specArr.slice(0, 14).join(' '));
    var isPhunMau = /phun mau|pixma|in phun|inkjet|ecotank|\bl15150\b|\bl\d{4}\b/.test(allSpecs);
    var isLaserMau = /laser mau|color laser|lbp\s*7018|lbp\s*611|lbp\s*623|lbp\s*674|m750dn|m254dw|mf\s*645|635cx/.test(allSpecs);
    var isKim = /may in kim|lq-310|olivetti/.test(nm);
    var isMfp = /da chuc nang|da chung nang|da nang|mfp|\bmf\s*\d|\bir\s*\d|\bir\d|l15150|m125|m130|m135|m227|m236|m426|m440|4103|635cx/.test(nm) ||
      /chuc nang[^:\n]*:\s*[^.\n]*(copy|scan)/.test(topSpecs) ||
      /da chuc nang/.test(norm(shortArr.join(' ')));
    var isA3 = /\ba3\b/.test(nm) || /kho giay[^:\n]*:\s*[^.\n]*a3|lbp\s*8780|lbp\s*458|m706n|m440dn|ir\s*2006|ir\s*2206|ir\s*2224/.test(allSpecs);
    if (t === 'phun-mau') return isPhunMau;
    if (t === 'laser-mau') return isLaserMau;
    if (t === 'da-chuc-nang') return isMfp;
    if (t === 'laser-a3') return !isPhunMau && !isLaserMau && !isKim && isA3;
    if (t === 'laser-a4') return !isPhunMau && !isLaserMau && !isKim && !isA3;
    return true;
  }
  var BRAND_PRIORITY = ['Canon', 'Fujifilm', 'Ricoh', 'Konica Minolta', 'Toshiba', 'Sharp'];
  function brandPriorityRank(name) {
    var key = norm(name).trim();
    for (var i = 0; i < BRAND_PRIORITY.length; i++) {
      if (norm(BRAND_PRIORITY[i]) === key) return i;
    }
    return 999;
  }
  function sortBrandsByPriority(arr) {
    return arr.slice().sort(function (a, b) {
      var ra = brandPriorityRank(a.b), rb = brandPriorityRank(b.b);
      if (ra !== rb) return ra - rb;
      return (b.n || 0) - (a.n || 0);
    });
  }
  function brandsOf(list) {
    var m = {};
    list.forEach(function (p) {
      var br = p.brand ? String(p.brand).trim() : '';
      if (br && !/^chính hãng$/i.test(br)) m[br] = (m[br] || 0) + 1;
    });
    return sortBrandsByPriority(Object.keys(m).map(function (b) { return { b: b, n: m[b] }; }));
  }
  function pricedFirst(list) {
    return list.slice().sort(function (a, b) { return (b.price > 0) - (a.price > 0); });
  }
  function plink(p) { return ROOT + 'pages/product-detail.html?id=' + encodeURIComponent(p.id); }
  function listLink(cat, brand, type) {
    var u = [];
    if (cat) u.push('cat=' + encodeURIComponent(cat));
    if (brand) u.push('brand=' + encodeURIComponent(brand));
    if (type) u.push('type=' + encodeURIComponent(type));
    return ROOT + 'pages/products.html' + (u.length ? '?' + u.join('&') : '');
  }
  function resolveImg(src) {
    if (!src) return ROOT + 'img/site/logo.png';
    var s = String(src).trim();
    var gd = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{15,})/);
    if (gd) return 'https://drive.google.com/thumbnail?id=' + gd[1] + '&sz=w1000';
    if (/^(https?:|data:)/i.test(s)) return s;
    return ROOT + s.replace(/^(\.\.\/)+/, '');
  }
  function sanitizeRichHTML(rawHtml) {
    // BẢO MẬT: phân tích HTML trong tài liệu "trơ" (DOMParser) — <img onerror>, <svg onload>...
    // KHÔNG được thực thi trong lúc lọc (khác với gán innerHTML vào phần tử của trang).
    var inert = window.QLSec ? window.QLSec.parseInert(rawHtml) : { doc: document.implementation.createHTMLDocument(''), body: null };
    if (!inert.body) { inert.body = inert.doc.body; inert.body.innerHTML = String(rawHtml || ''); }
    var box = inert.body;
    var idoc = inert.doc;
    box.querySelectorAll('script,style,iframe,object,embed,link,meta,template,noscript,svg,math,form,input,button,textarea,select,base,frame,frameset').forEach(function (el) { el.remove(); });
    var allowed = { P: 1, DIV: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, FIGURE: 1, FIGCAPTION: 1, IMG: 1, SPAN: 1 };
    var extracted = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
        if (ch.nodeType !== 1) return;
        if (!allowed[ch.tagName]) {
          var rep = idoc.createElement('span');
          rep.textContent = ch.textContent || '';
          ch.replaceWith(rep);
          return;
        }
        Array.prototype.slice.call(ch.attributes).forEach(function (at) {
          var nm = at.name.toLowerCase();
          if (nm === 'style') {
            var safeCss = [];
            var ma = at.value.match(/text-align\s*:\s*(left|center|right|justify)/i);
            if (ma) safeCss.push('text-align:' + ma[1].toLowerCase());
            var mf = at.value.match(/font-size\s*:\s*(1[0-9]|2[0-9]|3[0-9]|4[0-8])px/i);
            if (mf) safeCss.push('font-size:' + mf[1] + 'px');
            var mc = at.value.match(/(?:^|;)\s*color\s*:\s*(#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/i);
            if (mc) safeCss.push('color:' + mc[1]);
            if (safeCss.length) ch.setAttribute('style', safeCss.join(';'));
            else ch.removeAttribute('style');
          } else if (ch.tagName === 'IMG' && (nm === 'src' || nm === 'alt')) {
            // handled below
          } else if (ch.tagName === 'FIGURE' && nm === 'class') {
            ch.setAttribute('class', 'pd-desc-fig');
          } else {
            ch.removeAttribute(at.name);
          }
        });
        if (ch.tagName === 'IMG') {
          var src = ch.getAttribute('src') || '';
          var safeSrc = safeImg(resolveImg(src));
          if (!safeSrc) { ch.remove(); return; }
          ch.setAttribute('src', safeSrc);
          ch.setAttribute('loading', 'lazy');
          var capNode = ch.closest('figure') && ch.closest('figure').querySelector('figcaption');
          extracted.push({ url: src, caption: capNode ? capNode.textContent.trim() : (ch.getAttribute('alt') || '') });
        }
        walk(ch);
      });
    })(box);
    return { html: box.innerHTML, images: extracted };
  }

  /* ---------- Hệ thống Đo lường Hiệu quả Website (Web Analytics Engine) ---------- */
  var Analytics = {
    get: function () {
      var a = jget('ql_analytics', null);
      if (!a || typeof a !== 'object') {
        a = {
          pageviews: 0,
          sessions: 0,
          addToCarts: 0,
          checkouts: 0,
          leadSubmits: 0,
          chatOpens: 0,
          zaloClicks: 0,
          fanpageClicks: 0,
          hotlineClicks: 0,
          pages: {},
          productViews: {},
          searches: {},
          daily: {}
        };
      }
      return a;
    },
    save: function (a) { jset('ql_analytics', a); },
    track: function (type, meta) {
      var a = Analytics.get(), tk = todayKey();
      a.daily[tk] = a.daily[tk] || { pv: 0, leads: 0, orders: 0, carts: 0, chats: 0 };
      if (type === 'pageview') {
        a.pageviews = (a.pageviews || 0) + 1;
        a.daily[tk].pv += 1;
        if (!sessionStorage.getItem('ql_sess')) {
          sessionStorage.setItem('ql_sess', '1');
          a.sessions = (a.sessions || 0) + 1;
        }
        var pg = meta || PAGE || 'other';
        a.pages[pg] = (a.pages[pg] || 0) + 1;
      } else if (type === 'product_view' && meta) {
        a.productViews[meta] = (a.productViews[meta] || 0) + 1;
      } else if (type === 'add_to_cart') {
        a.addToCarts = (a.addToCarts || 0) + 1;
        a.daily[tk].carts += 1;
      } else if (type === 'checkout') {
        a.checkouts = (a.checkouts || 0) + 1;
        a.daily[tk].orders += 1;
      } else if (type === 'lead') {
        a.leadSubmits = (a.leadSubmits || 0) + 1;
        a.daily[tk].leads += 1;
      } else if (type === 'chat') {
        a.chatOpens = (a.chatOpens || 0) + 1;
        a.daily[tk].chats += 1;
      } else if (type === 'zalo') {
        a.zaloClicks = (a.zaloClicks || 0) + 1;
      } else if (type === 'fanpage') {
        a.fanpageClicks = (a.fanpageClicks || 0) + 1;
      } else if (type === 'hotline') {
        a.hotlineClicks = (a.hotlineClicks || 0) + 1;
      } else if (type === 'search' && meta) {
        var k = meta.toLowerCase().slice(0, 32);
        a.searches[k] = (a.searches[k] || 0) + 1;
      }
      Analytics.save(a);
    }
  };

  /* ---------- SEO Helpers (Meta, Canonical, JSON-LD) ---------- */
  function setMeta(name, content, isProp) {
    if (!content) return;
    var attr = isProp ? 'property' : 'name';
    var m = $('meta[' + attr + '="' + name + '"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute(attr, name); document.head.appendChild(m); }
    m.setAttribute('content', content);
  }
  function setCanonical(url) {
    var link = $('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = url;
  }
  function addJsonLd(obj) {
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }
  function injectBaseSEO() {
    addJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': ['Organization', 'Store'],
          '@id': CFG.siteUrl + '#organization',
          name: CFG.name,
          alternateName: CFG.short,
          url: CFG.siteUrl,
          logo: CFG.siteUrl + 'img/site/logo.png',
          image: CFG.siteUrl + 'img/site/slide-31.jpg',
          foundingDate: CFG.founded,
          taxID: CFG.mst,
          telephone: '+84-913-524-260',
          email: CFG.email,
          priceRange: '₫₫',
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'C11, Lô 9, Khu đô thị mới Định Công, Phường Phương Liệt',
            addressLocality: 'Hà Nội',
            addressCountry: 'VN'
          },
          sameAs: [CFG.facebook, CFG.zalo, 'https://' + CFG.web]
        },
        {
          '@type': 'WebSite',
          '@id': CFG.siteUrl + '#website',
          url: CFG.siteUrl,
          name: 'Quảng Lợi E-Commerce',
          publisher: { '@id': CFG.siteUrl + '#organization' },
          potentialAction: {
            '@type': 'SearchAction',
            target: CFG.siteUrl + 'pages/products.html?q={search_term_string}',
            'query-input': 'required name=search_term_string'
          }
        }
      ]
    });
  }

  /* ---------- Toast ---------- */
  function toast(msg, err) {
    var w = $('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    var t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.textContent = msg;
    w.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, 2800);
  }

  /* ---------- Giỏ hàng ---------- */
  var Cart = {
    get: function () { return jget('ql_cart', []); },
    set: function (c) { jset('ql_cart', c); Cart.badge(); },
    add: function (id, q) {
      var c = Cart.get(), f = c.filter(function (i) { return i.id === id; })[0];
      if (f) f.qty += q || 1; else c.push({ id: id, qty: q || 1 });
      Cart.set(c);
      Analytics.track('add_to_cart', id);
    },
    setQty: function (id, q) {
      var c = Cart.get();
      c.forEach(function (i) { if (i.id === id) i.qty = Math.max(1, q); });
      Cart.set(c);
    },
    remove: function (id) { Cart.set(Cart.get().filter(function (i) { return i.id !== id; })); },
    clear: function () { Cart.set([]); },
    items: function () {
      return Cart.get().map(function (i) { var p = byId(i.id); return p ? { p: p, qty: i.qty } : null; }).filter(Boolean);
    },
    total: function () { return Cart.items().reduce(function (s, i) { return s + i.p.price * i.qty; }, 0); },
    count: function () { return Cart.get().reduce(function (s, i) { return s + i.qty; }, 0); },
    badge: function () { $$('.cart-count').forEach(function (e) { var n = Cart.count(); e.textContent = n; e.style.display = 'inline-grid'; }); }
  };

  /* ---------- So sánh Sản phẩm & Điểm khác biệt (Kiểu thanh nổi 3 ô chọn + Thêm sản phẩm) ---------- */
  var Compare = {
    collapsed: !!jget('ql_compare_collapsed', false),
    get: function () { return jget('ql_compare', []); },
    set: function (arr) {
      var next = arr.slice(0, 3);
      if (!next.length) { Compare.collapsed = false; jset('ql_compare_collapsed', false); }
      jset('ql_compare', next);
      Compare.renderTray();
      Compare.syncButtons();
    },
    has: function (id) { return Compare.get().indexOf(id) > -1; },
    toggle: function (id) {
      var list = Compare.get(), idx = list.indexOf(id);
      if (idx > -1) list.splice(idx, 1);
      else {
        if (list.length >= 3) { toast('Chỉ chọn tối đa 3 sản phẩm để so sánh cùng lúc', true); return; }
        list.push(id);
        Compare.collapsed = false;
        jset('ql_compare_collapsed', false);
      }
      Compare.set(list);
      toast(idx > -1 ? 'Đã bỏ khỏi danh sách so sánh' : 'Đã thêm vào so sánh (' + list.length + '/3)');
    },
    collapse: function (flag) {
      Compare.collapsed = !!flag;
      jset('ql_compare_collapsed', Compare.collapsed);
      Compare.renderTray();
    },
    syncButtons: function () {
      var list = Compare.get();
      $$('[data-cmp]').forEach(function (b) {
        b.classList.toggle('active', list.indexOf(b.getAttribute('data-cmp')) > -1);
      });
    },
    parseSpecs: function (p) {
      var map = {}, extra = [];
      if (Array.isArray(p.specItems) && p.specItems.length) {
        p.specItems.forEach(function (it) {
          if (!it || it.type === 'group') return;
          var k = String(it.label || '').trim();
          var v = String(it.valueText || '').replace(/\s*\n+\s*/g, '; ').trim();
          if (k && v && k.length < 55) map[k] = v;
        });
        return { map: map, extra: extra };
      }
      var arr = Array.isArray(p.specs) ? p.specs : (p.specs ? String(p.specs).split('\n') : []);
      arr.forEach(function (line) {
        var idx = line.indexOf(':');
        if (idx > 0 && idx < 45) {
          var k = line.slice(0, idx).trim(), v = line.slice(idx + 1).trim();
          if (k && v && k.length < 42) map[k] = v;
        } else if (line.trim().length > 6 && line.trim().length < 120) {
          extra.push(line.trim());
        }
      });
      return { map: map, extra: extra };
    },
    renderTray: function () {
      var tray = $('#ql-compare-tray');
      if (!tray) {
        tray = document.createElement('div');
        tray.id = 'ql-compare-tray';
        tray.className = 'compare-tray';
        document.body.appendChild(tray);
      }
      var pill = $('#ql-compare-pill');
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.id = 'ql-compare-pill';
        pill.className = 'compare-reopen-pill';
        pill.setAttribute('data-cmp-show', '1');
        document.body.appendChild(pill);
      }
      var list = Compare.get().map(byId).filter(Boolean);
      if (!list.length) {
        tray.classList.remove('open');
        pill.classList.remove('open');
        return;
      }
      if (Compare.collapsed) {
        tray.classList.remove('open');
        pill.textContent = 'So sánh (' + list.length + ')';
        pill.title = 'Mở lại thanh so sánh (' + list.length + ' sản phẩm)';
        pill.classList.add('open');
        return;
      }
      pill.classList.remove('open');
      tray.classList.add('open');
      var slotsHTML = [];
      for (var i = 0; i < 3; i++) {
        var p = list[i];
        if (p) {
          slotsHTML.push(
            '<div class="cmp-slot filled">' +
              '<button type="button" class="cmp-slot-rm" data-cmp-rm="' + p.id + '" title="Bỏ sản phẩm này" aria-label="Xóa">&times;</button>' +
              '<a class="cmp-slot-img" href="' + plink(p) + '"><img src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '"></a>' +
              '<a class="cmp-slot-name" href="' + plink(p) + '" title="' + esc(p.name) + '">' + esc(p.name) + '</a>' +
              (p.price ? '<div class="cmp-slot-price">' + money(p.price) + '</div>' : '<div class="cmp-slot-price contact">Liên hệ báo giá</div>') +
            '</div>'
          );
        } else {
          slotsHTML.push(
            '<button type="button" class="cmp-slot empty" data-cmp-pick title="Chọn thêm sản phẩm để so sánh">' +
              '<span class="cmp-add-box"><i class="fa fa-plus"></i></span>' +
              '<span class="cmp-add-lbl">Thêm sản phẩm</span>' +
            '</button>'
          );
        }
      }
      tray.innerHTML =
        '<div class="cmp-tray-head">' +
          '<span class="cmp-tray-title">SO SÁNH SẢN PHẨM</span>' +
          '<button type="button" class="cmp-tray-close" data-cmp-hide title="Thu gọn thanh so sánh" aria-label="Đóng">&times;</button>' +
        '</div>' +
        '<div class="cmp-tray-body">' +
          '<div class="cmp-slots">' + slotsHTML.join('') + '</div>' +
          '<div class="cmp-actions">' +
            '<button type="button" class="cmp-go-btn" data-cmp-now>SO SÁNH NGAY</button>' +
            '<button type="button" class="cmp-clear-btn" data-cmp-clr>Xoá tất cả sản phẩm</button>' +
          '</div>' +
        '</div>';
    },
    openPicker: function () {
      var list = Compare.get().map(byId).filter(Boolean);
      if (list.length >= 3) { toast('Đã đủ 3 sản phẩm so sánh', true); return; }
      var pm = $('#cmp-picker-modal');
      if (!pm) {
        pm = document.createElement('div');
        pm.id = 'cmp-picker-modal';
        pm.className = 'modal';
        document.body.appendChild(pm);
        pm.addEventListener('click', function (e) {
          if (e.target === pm || e.target.closest('[data-close]')) pm.classList.remove('open');
        });
      }
      var defaultCat = list.length ? (list[0].cat || '') : '';
      pm.innerHTML =
        '<div class="modal-card cmp-picker-card">' +
          '<div class="modal-head cmp-picker-head">' +
            '<button type="button" class="modal-x" data-close aria-label="Đóng">&times;</button>' +
            '<h3><i class="fa fa-plus-circle"></i> Thêm Sản Phẩm So Sánh</h3>' +
            '<p>Chọn máy cùng dòng hoặc tìm theo tên để thêm vào bảng so sánh.</p>' +
          '</div>' +
          '<div class="modal-body">' +
            '<div class="cmp-picker-bar">' +
              '<input type="search" id="cmp-pick-q" placeholder="Tìm tên máy (VD: Canon 6030w, iR 2425, Ricoh...)" autocomplete="off">' +
              '<select id="cmp-pick-cat">' +
                '<option value="">Tất cả danh mục</option>' +
                CATS.filter(function (c) { return c.id !== 'cho-thue'; }).map(function (c) {
                  return '<option value="' + c.id + '"' + (c.id === defaultCat ? ' selected' : '') + '>' + esc(c.name) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
            '<div class="cmp-picker-list" id="cmp-pick-list"></div>' +
          '</div>' +
        '</div>';
      pm.classList.add('open');

      function renderPickList() {
        var box = $('#cmp-pick-list'); if (!box) return;
        var q = norm(($('#cmp-pick-q') ? $('#cmp-pick-q').value : '').trim());
        var cat = $('#cmp-pick-cat') ? $('#cmp-pick-cat').value : '';
        var selected = Compare.get();
        var items = P.filter(function (p) {
          if (selected.indexOf(p.id) > -1) return false;
          if (cat && p.cat !== cat) return false;
          if (q && norm(p.name + ' ' + (p.brand || '') + ' ' + p.id).indexOf(q) < 0) return false;
          return true;
        });
        items = pricedFirst(items).slice(0, 36);
        if (!items.length) {
          box.innerHTML = '<div class="empty" style="padding:28px 12px"><i class="fa fa-search" style="font-size:28px"></i>Không tìm thấy sản phẩm phù hợp. Thử chọn "Tất cả danh mục" hoặc từ khóa khác.</div>';
          return;
        }
        box.innerHTML = items.map(function (p) {
          return '<div class="cmp-pick-item">' +
            '<img src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '">' +
            '<div class="cmp-pick-info">' +
              '<div class="cmp-pick-name">' + esc(p.name) + '</div>' +
              '<div class="cmp-pick-meta"><span>' + esc(p.brand || '') + '</span> · <strong style="color:#DA251D">' + money(p.price) + '</strong></div>' +
            '</div>' +
            '<button type="button" class="cmp-pick-add" data-cmp-pick-id="' + p.id + '"><i class="fa fa-plus"></i> Thêm</button>' +
          '</div>';
        }).join('');
      }
      renderPickList();
      var inp = $('#cmp-pick-q'), sel = $('#cmp-pick-cat');
      if (inp) { inp.addEventListener('input', renderPickList); setTimeout(function () { inp.focus(); }, 60); }
      if (sel) sel.addEventListener('change', renderPickList);
      $('#cmp-pick-list').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cmp-pick-id]');
        if (!btn) return;
        Compare.toggle(btn.getAttribute('data-cmp-pick-id'));
        pm.classList.remove('open');
      });
    },
    open: function (customIds) {
      var ids = (Array.isArray(customIds) && customIds.length) ? customIds : Compare.get();
      if (ids.length) { Compare.collapsed = false; jset('ql_compare_collapsed', false); Compare.set(ids); }
      var list = ids.map(byId).filter(Boolean);
      if (list.length < 2) {
        toast('Vui lòng chọn thêm ít nhất 1 sản phẩm nữa để so sánh!', true);
        Compare.openPicker();
        return;
      }
      var parsed = list.map(function (p) { return Compare.parseSpecs(p); });
      var allKeys = [], keyNormMap = {};
      parsed.forEach(function (ps) {
        Object.keys(ps.map).forEach(function (k) {
          var nk = norm(k).replace(/[^a-z0-9]/g, '');
          if (!keyNormMap[nk]) { keyNormMap[nk] = k; allKeys.push({ nk: nk, label: k }); }
        });
      });
      var baseRows = [
        { label: 'Giá bán thực tế', vals: list.map(function (p) { return p.price ? '<b style="color:#DA251D">' + money(p.price) + '</b>' : '<b style="color:#B45309">Liên hệ báo giá</b>'; }), raw: list.map(function (p) { return String(p.price || 0); }) },
        { label: 'Giá niêm yết', vals: list.map(function (p) { var lp = p.listPrice || p.oldPrice || 0; return lp ? money(lp) : 'Theo hãng'; }), raw: list.map(function (p) { return String(p.listPrice || p.oldPrice || 0); }) },
        { label: 'Tình trạng kho', vals: list.map(function (p) { var st = getStatusInfo(p); return '<span class="pstock ' + st.cls + '">' + esc(st.label) + '</span>'; }), raw: list.map(function (p) { return getStatusInfo(p).label; }) },
        { label: 'Thương hiệu', vals: list.map(function (p) { return esc(p.brand || 'Chính hãng'); }), raw: list.map(function (p) { return p.brand || ''; }) },
        { label: 'Xuất xứ / Bảo hành', vals: list.map(function (p) { return esc((p.origin || 'Chính hãng') + ' · Bảo hành 12 tháng'); }), raw: list.map(function (p) { return p.origin || ''; }) }
      ];
      var specRows = [];
      allKeys.slice(0, 18).forEach(function (kObj) {
        var vals = parsed.map(function (ps) {
          for (var k in ps.map) {
            if (norm(k).replace(/[^a-z0-9]/g, '') === kObj.nk) return ps.map[k];
          }
          return '—';
        });
        specRows.push({ label: kObj.label, vals: vals.map(esc), raw: vals });
      });
      var highlightDiffs = [];
      baseRows.concat(specRows).forEach(function (r) {
        var uniq = [];
        r.raw.forEach(function (v) { var s = norm(v); if (s && s !== '-' && uniq.indexOf(s) < 0) uniq.push(s); });
        r.diff = uniq.length > 1;
        if (r.diff && r.label !== 'Giá niêm yết') highlightDiffs.push('<b>' + esc(r.label) + ':</b> ' + r.raw.map(function (v, idx) { return esc(list[idx].name.split(' ').slice(-2).join(' ')) + ' (' + esc(v) + ')'; }).join(' <b>vs</b> '));
      });
      var m = $('#cmp-modal');
      if (!m) {
        m = document.createElement('div');
        m.id = 'cmp-modal';
        m.className = 'modal';
        document.body.appendChild(m);
        m.addEventListener('click', function (e) {
          if (e.target === m || e.target.closest('[data-close]')) {
            m.classList.remove('open');
            Compare.collapse(true);
          }
        });
      }
      m.innerHTML =
        '<div class="modal-card cmp-modal-card">' +
          '<div class="modal-head">' +
            '<button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
            '<h3><i class="fa fa-balance-scale"></i> So Sánh Chi Tiết Sản Phẩm</h3>' +
            '<p>Các thông số khác nhau giữa các máy được tô vàng nổi bật để Quý khách dễ lựa chọn.</p>' +
          '</div>' +
          '<div class="modal-body">' +
            (highlightDiffs.length ? '<div class="alert warn" style="font-size:13px"><b><i class="fa fa-lightbulb-o"></i> Điểm khác biệt chính:</b><br>' + highlightDiffs.slice(0, 5).join('<br>') + '</div>' : '') +
            '<div style="overflow-x:auto"><table class="cmp-table"><thead><tr><th style="width:210px">Tiêu chí so sánh</th>' +
              list.map(function (p) {
                return '<th><div style="text-align:center"><img src="' + esc(resolveImg(p.image)) + '" alt="" style="height:82px;margin:0 auto 6px;object-fit:contain"><a href="' + plink(p) + '" style="color:#DA251D;font-size:13px;display:block">' + esc(p.name) + '</a></div></th>';
              }).join('') +
            '</tr></thead><tbody>' +
            baseRows.concat(specRows).map(function (r) {
              return '<tr class="' + (r.diff ? 'cmp-diff' : '') + '"><td>' + esc(r.label) + '</td>' + r.vals.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>';
            }).join('') +
            '</tbody></table></div>' +
          '</div>' +
        '</div>';
      m.classList.add('open');
    }
  };

  /* ---------- Lead -> CRM (ql_leads) ---------- */
  function saveLead(d) {
    if (!checkRateLimit('lead', 3000)) return null;
    var leads = jget('ql_leads', []);
    var lead = {
      id: 'LEAD-' + Date.now().toString(36).toUpperCase(),
      name: cleanInput(d.name, 100) || 'Khách hàng',
      phone: cleanInput(d.phone, 25),
      email: cleanInput(d.email, 120),
      company: cleanInput(d.company, 150),
      interestedProduct: cleanInput(d.product, 180) || 'Tư vấn chung',
      source: cleanInput(d.source, 60) || 'Website',
      stage: 'Mới',
      createdAt: nowStr(),
      notes: cleanInput(d.note, 500),
      followUpDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    };
    leads.unshift(lead);
    jset('ql_leads', leads);
    Analytics.track('lead');
    if (CFG.leadEndpoint) {
      try {
        fetch(CFG.leadEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(lead) });
      } catch (e) { /* ignore */ }
    }
    return lead;
  }

  /* ---------- Thẻ sản phẩm chuẩn E-Commerce (Giá niêm yết, Giá bán, 3 Trạng thái & So sánh) ---------- */
  function specLine(p) {
    var arr = Array.isArray(p.short) && p.short.length ? p.short : (Array.isArray(p.specs) ? p.specs : (p.specs ? String(p.specs).split('\n') : []));
    var s = arr.slice(0, 2).join(' · ');
    return s || 'Chính hãng · Bảo hành 12 tháng';
  }
  function getStatusInfo(p) {
    var st = p.status || 'Còn hàng';
    if (st === 'Đang bán') st = 'Còn hàng';
    if (st === 'Hết hàng') return { label: 'Hết hàng', cls: 'st-out', icon: 'fa-times-circle', canBuy: false };
    if (st === 'Liên hệ' || !p.price) return { label: 'Liên hệ', cls: 'st-call', icon: 'fa-phone', canBuy: false };
    return { label: 'Còn hàng', cls: 'st-in', icon: 'fa-check-circle', canBuy: true };
  }
  function card(p) {
    var stInfo = getStatusInfo(p), call = !p.price || stInfo.label !== 'Còn hàng', tag = '';
    var listPrice = p.listPrice || p.oldPrice || 0;
    var hasOld = listPrice > 0 && p.price > 0 && listPrice > p.price;
    if (p.category === 'cho-thue') tag = '<span class="tag green">Cho thuê</span>';
    else if (/\bcũ\b|nhập khẩu/i.test(p.name)) tag = '<span class="tag blue">Nhập khẩu</span>';
    else if (hasOld) tag = '<span class="tag">-' + Math.round((1 - p.price / listPrice) * 100) + '%</span>';
    var cmpActive = Compare.has(p.id) ? ' active' : '';
    return '<article class="pcard" data-pid="' + p.id + '" itemscope itemtype="https://schema.org/Product">' + tag +
      '<a class="pimg" href="' + plink(p) + '" title="' + esc(p.name) + '">' +
        '<img loading="lazy" width="180" height="180" itemprop="image" src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '">' +
      '</a>' +
      '<div class="pbody">' +
        '<div class="pmeta">' +
          (p.brand ? '<span class="pbrand" itemprop="brand">' + esc(p.brand) + '</span>' : '<span></span>') +
          '<span class="pstock ' + stInfo.cls + '"><i class="fa ' + stInfo.icon + '"></i> ' + esc(stInfo.label) + '</span>' +
        '</div>' +
        '<h3 class="pname"><a itemprop="url" href="' + plink(p) + '" title="' + esc(p.name) + '"><span itemprop="name">' + esc(p.name) + '</span></a></h3>' +
        '<p class="pspec" itemprop="description">' + esc(specLine(p)) + '</p>' +
        '<div class="pprice-row">' +
          (hasOld ? '<div class="old-price">Niêm yết: ' + money(listPrice) + '</div>' : '') +
          (!p.price || stInfo.label === 'Liên hệ'
            ? '<div class="price call"><i class="fa fa-phone"></i> Liên hệ báo giá</div>'
            : '<div class="price">' + money(p.price) + '</div>') +
        '</div>' +
        '<div class="pact">' +
          (call ? '<button class="btn btn-red" data-quote="' + p.id + '"><i class="fa fa-file-text-o"></i> Báo giá</button>'
                : '<button class="btn btn-red" data-add="' + p.id + '"><i class="fa fa-cart-plus"></i> Chọn mua</button>') +
          '<button type="button" class="btn btn-line btn-cmp' + cmpActive + '" data-cmp="' + p.id + '" title="So sánh sản phẩm"><i class="fa fa-plus-circle"></i> So sánh</button>' +
          '<a class="btn btn-line" href="' + plink(p) + '" title="Xem thông số kỹ thuật">Chi tiết</a>' +
        '</div>' +
      '</div></article>';
  }
  function grid(list, cls) {
    if (!list.length) return '<div class="empty"><i class="fa fa-search"></i>Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.</div>';
    return '<div class="grid ' + (cls || '') + '">' + list.map(card).join('') + '</div>';
  }

  /* ---------- Mega Menu Danh mục ---------- */
  function catListHTML(includeMobileExtra) {
    var extra = includeMobileExtra
      ? '<li class="cat-mob-extra"><a href="' + ROOT + 'index.html"><i class="fa fa-home ci"></i><span>Trang chủ</span></a></li>' +
        '<li class="cat-mob-extra"><a href="' + ROOT + 'pages/about.html"><i class="fa fa-building ci"></i><span>Về Quảng Lợi</span></a></li>' +
        '<li class="cat-mob-extra"><a href="' + ROOT + 'pages/contact.html"><i class="fa fa-phone ci"></i><span>Liên hệ &amp; Bản đồ</span></a></li>' +
        '<li class="cat-mob-extra"><a href="#" data-open-auth><i class="fa fa-user-circle ci"></i><span>Đăng ký / Đăng nhập</span></a></li>'
      : '';
    return '<ul class="catlist">' + CATS.map(function (c) {
      var list = inCat(c.id); if (!list.length && c.id !== 'cho-thue') return '';
      var noSub = c.id === 'vat-tu-may-in' || c.id === 'vat-tu-may-photo' || c.id === 'cho-thue';
      var br = noSub ? [] : brandsOf(list).slice(0, 12);
      if (c.id === 'may-photocopy') {
        var existingC = {};
        br.forEach(function (x) { existingC[norm(x.b)] = true; });
        BRAND_PRIORITY.forEach(function (cb) {
          if (!existingC[norm(cb)]) { br.push({ b: cb, n: 0 }); existingC[norm(cb)] = true; }
        });
        br = sortBrandsByPriority(br);
      } else if (c.id === 'may-in') {
        var existingB = {};
        br.forEach(function (x) { existingB[norm(x.b)] = true; });
        PRINTER_BRANDS.forEach(function (pb) {
          if (!existingB[norm(pb)]) { br.push({ b: pb, n: 0 }); existingB[norm(pb)] = true; }
        });
        br = sortBrandsByPriority(br);
      }
      var needsBlock = c.id === 'may-in'
        ? '<h5 style="margin-top:14px">Máy in theo nhu cầu</h5><div class="sub-grid">' +
            PRINTER_NEEDS.map(function (nd) {
              return '<a href="' + listLink('may-in', '', nd.id) + '"><span>' + esc(nd.name) + '</span></a>';
            }).join('') +
          '</div>'
        : '';
      var sub = br.length ? '<div class="sub"><h5>' + esc(c.name) + ' theo thương hiệu</h5><div class="sub-grid' + (c.id === 'may-in' ? ' cols3' : '') + '">' +
        br.map(function (x) { return '<a href="' + listLink(c.id, x.b) + '"><span>' + esc(x.b) + '</span></a>'; }).join('') +
        '</div>' + needsBlock + '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #F1F5F9"><a href="' + listLink(c.id) + '" style="color:#DA251D;font-weight:700">Xem tất cả ' + esc(c.name.toLowerCase()) + ' »</a></div></div>' : '';
      return '<li><a href="' + (c.id === 'cho-thue' ? ROOT + 'pages/rental-service.html' : listLink(c.id)) + '"><i class="fa ' + esc(c.icon || 'fa-folder') + ' ci"></i><span>' + esc(c.name) + '</span>' + (sub ? '<i class="fa fa-angle-right arr"></i>' : '') + '</a>' + sub + '</li>';
    }).join('') + extra + '</ul>';
  }

  /* ---------- Header / Footer (đã ẩn search-tags & tích hợp Zalo/Fanpage/Admin) ---------- */
  function header() {
    var el = $('#ql-top'); if (!el) return;
    var act = function (k) { return PAGE === k ? ' active' : ''; };
    var tbCms = SITE_CMS.topbar || {};
    var defaultHotlines = Array.isArray(CFG.hotlines)
      ? CFG.hotlines
      : [CFG.hotline, CFG.hotline2, CFG.hotline3, CFG.hotline4].filter(Boolean);
    var tbPhones = Array.isArray(tbCms.phones) && tbCms.phones.length
      ? tbCms.phones
      : defaultHotlines;
    var tbPhoneHtml = tbPhones.filter(Boolean).map(function (ph, idx) {
      var s = String(ph).trim();
      return '<a href="' + tel(s) + '" data-track="hotline">' + (idx === 0 ? '<strong>' + esc(s) + '</strong>' : esc(s)) + '</a>';
    }).join(' · ');
    var tbAddr = tbCms.address || CFG.address;
    var tbEmail = tbCms.email || CFG.email;
    var tbSlogan = (tbCms.slogan !== undefined) ? String(tbCms.slogan).trim() : 'Chất lượng dịch vụ - Đạo đức kinh doanh';
    var tickerSegment =
      (tbSlogan ? '<span class="tb-item" style="color:#FDE047;font-weight:700"><i class="fa fa-star"></i>' + esc(tbSlogan) + '</span><span class="tb-sep">•</span>' : '') +
      '<span class="tb-item"><i class="fa fa-map-marker"></i>' + esc(tbAddr) + '</span>' +
      '<span class="tb-sep">•</span>' +
      '<span class="tb-item"><i class="fa fa-envelope"></i><a href="mailto:' + esc(tbEmail) + '">' + esc(tbEmail) + '</a></span>' +
      '<span class="tb-sep">•</span>' +
      '<span class="tb-item"><i class="fa fa-phone"></i>Hotline: ' + tbPhoneHtml + '</span>' +
      '<span class="tb-sep">•</span>' +
      '<span class="tb-item"><i class="fa fa-facebook-square"></i><a href="' + CFG.facebook + '" target="_blank" rel="noopener" data-track="fanpage">Fanpage Quảng Lợi</a></span>' +
      '<span class="tb-sep">•</span>' +
      '<span class="tb-item"><i class="fa fa-comments"></i><a href="' + CFG.zalo + '" target="_blank" rel="noopener" data-track="zalo">Zalo OA: ' + CFG.hotline + '</a></span>' +
      '<span class="tb-sep">•</span>';
    el.innerHTML =
      '<div class="topbar"><div class="container">' +
        '<div class="tb-marquee"><div class="tb-track">' + tickerSegment + tickerSegment + '</div></div>' +
      '</div></div>' +
      '<header class="header"><div class="container">' +
        '<a class="logo" href="' + ROOT + 'index.html" title="' + esc(CFG.name) + '">' +
          '<img width="74" height="68" src="' + ROOT + 'img/site/logo.png" alt="Logo Quảng Lợi">' +
          '<span class="logo-brand"><strong>QUẢNG LỢI</strong><span>Thiết bị văn phòng</span><small>Tổng đại lý chính hãng</small></span>' +
        '</a>' +
        '<div class="search-wrap">' +
          '<form class="search" action="' + ROOT + 'pages/products.html" method="get" role="search">' +
            '<input type="search" id="q-input" name="q" placeholder="Nhập từ khóa tìm kiếm..." autocomplete="off" value="' + esc(qs('q')) + '">' +
            '<select name="cat" aria-label="Chọn danh mục"><option value="">Sản phẩm</option>' +
              CATS.filter(function (c) { return c.id !== 'cho-thue'; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') +
            '</select>' +
            '<button type="submit" aria-label="Tìm kiếm"><i class="fa fa-search"></i></button>' +
          '</form>' +
          '<div class="suggest" id="q-suggest"></div>' +
        '</div>' +
        '<div class="h-actions">' +
          '<a class="hotline h-pill" href="' + tel(CFG.hotline) + '" data-track="hotline"><span class="ic"><i class="fa fa-phone"></i></span><span>HOTLINE ' + CFG.hotline + '</span></a>' +
          '<button class="btn-quote-top h-pill" data-lead="Báo giá nhanh" data-title="Yêu cầu báo giá nhanh"><i class="fa fa-file-text-o"></i><span>BÁO GIÁ NHANH</span></button>' +
          '<button type="button" class="mob-auth-btn" data-open-auth aria-label="Đăng ký / Đăng nhập" title="Đăng ký / Đăng nhập"><i class="fa fa-user-circle"></i></button>' +
          '<a class="cart-link h-pill" href="' + ROOT + 'pages/cart.html"><i class="fa fa-shopping-bag"></i><span>GIỎ HÀNG</span><span class="cart-count">0</span></a>' +
        '</div>' +
      '</div></header>' +
      '<nav class="nav" aria-label="Điều hướng chính"><div class="container">' +
        '<div class="nav-cat"><button type="button" class="nav-cat-btn" data-catbtn><i class="fa fa-bars"></i><span>Danh mục sản phẩm</span><i class="fa fa-angle-down"></i></button>' + catListHTML(true) + '</div>' +
        '<div class="nav-links" id="nav-links">' +
          '<a class="' + act('home') + '" href="' + ROOT + 'index.html"><i class="fa fa-home"></i> Trang chủ</a>' +
          '<a href="' + listLink('may-photocopy') + '">Máy photocopy</a>' +
          '<a href="' + listLink('may-in') + '">Máy in</a>' +
          '<a href="' + listLink('may-scan') + '">Máy scan</a>' +
          '<a href="' + listLink('hut-am') + '">Máy hút ẩm</a>' +
          '<a class="' + act('rental') + '" href="' + ROOT + 'pages/rental-service.html">Cho thuê máy</a>' +
          '<a class="' + act('about') + '" href="' + ROOT + 'pages/about.html">Về Quảng Lợi</a>' +
          '<a class="' + act('contact') + '" href="' + ROOT + 'pages/contact.html">Liên hệ</a>' +
          '<a href="#" id="ql-nav-auth" class="nav-auth-pill" data-open-auth><i class="fa fa-user-circle"></i> Đăng ký / Đăng nhập</a>' +
        '</div>' +
      '</div></nav>';
    var sel = $('.search select'); if (sel && qs('cat')) sel.value = qs('cat');
    initAutocomplete();
  }

  /* ---------- Gợi ý tìm kiếm tức thì ---------- */
  function initAutocomplete() {
    var inp = $('#q-input'), box = $('#q-suggest');
    if (!inp || !box) return;
    inp.addEventListener('input', function () {
      var q = norm(inp.value.trim());
      if (q.length < 2) { box.classList.remove('open'); box.innerHTML = ''; return; }
      var matches = P.filter(function (p) { return norm(p.name + ' ' + p.brand).indexOf(q) > -1; }).slice(0, 7);
      if (!matches.length) { box.classList.remove('open'); return; }
      box.innerHTML = matches.map(function (p) {
        return '<a href="' + plink(p) + '">' +
          '<img src="' + esc(resolveImg(p.image)) + '" alt="">' +
          '<div><div class="sn">' + esc(p.name) + '</div><div class="sp">' + money(p.price) + '</div></div>' +
        '</a>';
      }).join('') + '<a href="' + ROOT + 'pages/products.html?q=' + encodeURIComponent(inp.value.trim()) + '" style="justify-content:center;color:#DA251D;font-weight:700">Xem tất cả kết quả cho "' + esc(inp.value.trim()) + '" »</a>';
      box.classList.add('open');
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.search-wrap')) box.classList.remove('open');
    });
  }

  function footer() {
    var el = $('#ql-foot'); if (!el) return;
    var mapsOpenUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Công ty TNHH Thương mại và Dịch vụ Quảng Lợi, Khu đô thị Định Công, Hà Nội');
    var mapsEmbedUrl = 'https://www.google.com/maps?q=' + encodeURIComponent('Công ty TNHH Thương mại và Dịch vụ Quảng Lợi, Khu đô thị Định Công, Hà Nội') + '&output=embed';
    var bankList = Array.isArray(CFG.bankAccounts) ? CFG.bankAccounts : [
      {
        bankName: 'Techcombank',
        bin: '970407',
        account: '103 21 36 36 76 013',
        desc: 'Ngân hàng Techcombank Thành phố Hà Nội - CN Nam Hà Nội',
        logo: 'img/site/logo-techcombank.png'
      },
      {
        bankName: CFG.bank.name,
        bin: CFG.bank.bin || '970436',
        account: CFG.bank.account,
        desc: CFG.bank.name + (CFG.bank.branch && CFG.bank.name.indexOf(CFG.bank.branch) === -1 ? ' - ' + CFG.bank.branch : ''),
        logo: 'img/site/logo-vietcombank.svg'
      }
    ];
    var bankRowsHtml = bankList.length
      ? bankList.map(function (bk) {
          var rawAcc = String(bk.account || '').replace(/\s+/g, '');
          var autoLogo = bk.logo || (bk.bin === '970407' ? 'img/site/logo-techcombank.png' : (bk.bin === '970436' ? 'img/site/logo-vietcombank.svg' : ''));
          var logoHtml = autoLogo
            ? '<img loading="lazy" src="' + esc(resolveImg(autoLogo)) + '" alt="' + esc(bk.bankName || '') + '">'
            : '<span style="font-size:11px;font-weight:800;color:#1d4ed8;text-align:center;line-height:1.1">' + esc(bk.bankName || 'BANK') + '</span>';
          return '<div class="pfc-bank-row">' +
            '<div class="pfc-bank-logo">' + logoHtml + '</div>' +
            '<div class="pfc-bank-info">' +
              '<div class="pfc-bank-stk">STK: ' + esc(bk.account || '') + ' <button type="button" class="pfc-bank-copy" data-copy="' + esc(rawAcc) + '" title="Sao chép số tài khoản"><i class="fa fa-copy"></i> Copy</button></div>' +
              '<div class="pfc-bank-desc">' + esc(bk.desc || bk.bankName || '') + '</div>' +
            '</div>' +
          '</div>';
        }).join('')
      : '<div style="font-size:12px;color:#64748B;padding:8px 0">Chưa cấu hình tài khoản ngân hàng.</div>';

    var hotlinesList = Array.isArray(CFG.hotlines)
      ? CFG.hotlines
      : [CFG.hotline, CFG.hotline2, CFG.hotline3, CFG.hotline4].filter(Boolean);
    var hotlinesHtml = hotlinesList.map(function (ph, idx) {
      var s = String(ph || '').trim();
      return '<a href="' + tel(s) + '" data-track="hotline">' + (idx === 0 ? '<strong>' + esc(s) + '</strong>' : esc(s)) + '</a>';
    }).join(' · ');
    var landlinesList = Array.isArray(CFG.tels) ? CFG.tels.filter(Boolean) : [];
    var policiesList = Array.isArray(CFG.footerPolicies)
      ? CFG.footerPolicies
      : [
          { label: 'Giới thiệu Cty Quảng Lợi', url: 'pages/about.html' },
          { label: 'Dịch vụ cho thuê máy photocopy', url: 'pages/rental-service.html' },
          { label: 'Chính sách bảo hành & vận chuyển', url: 'pages/contact.html' },
          { label: 'Liên hệ & Nhận báo giá dự án', url: 'pages/contact.html' },
          { label: 'Giỏ hàng & Thanh toán VietQR', url: 'pages/cart.html' }
        ];
    var commitmentsList = Array.isArray(CFG.footerCommitments)
      ? CFG.footerCommitments
      : [
          'Sản phẩm chính hãng, đầy đủ CO/CQ',
          'Bảo hành 12 tháng theo tiêu chuẩn NSX',
          'Miễn phí giao & lắp đặt nội thành Hà Nội'
        ];
    var licPart = (CFG.mst ? 'MST: ' + esc(CFG.mst) : '') +
      (CFG.mst && CFG.license ? ' · ' : '') +
      (CFG.license ? 'GPKD: ' + esc(CFG.license) + (CFG.licenseDate ? ' (' + esc(CFG.licenseDate) + ')' : '') : '');

    el.innerHTML =
      '<section class="pre-footer-connect" aria-label="Bản đồ, Mạng xã hội, Fanpage và Tài khoản ngân hàng">' +
        '<div class="container pfc-grid">' +
          '<div class="pfc-col">' +
            '<h4>Bản đồ</h4>' +
            '<div class="pfc-map-box">' +
              '<a class="pfc-map-btn" href="' + mapsOpenUrl + '" target="_blank" rel="noopener">Mở trong Maps <i class="fa fa-external-link"></i></a>' +
              '<iframe loading="lazy" title="Bản đồ Công ty TNHH Thương mại và Dịch vụ Quảng Lợi" referrerpolicy="no-referrer-when-downgrade" src="' + mapsEmbedUrl + '"></iframe>' +
            '</div>' +
          '</div>' +
          '<div class="pfc-col">' +
            '<h4>Mạng xã hội</h4>' +
            '<div class="pfc-social-list">' +
              '<a href="' + safeLink(CFG.facebook, '#') + '" target="_blank" rel="noopener" data-track="fanpage"><span class="pfc-social-ic" style="background:#1877F2"><i class="fa fa-facebook"></i></span> Facebook</a>' +
              '<a href="https://www.instagram.com/" target="_blank" rel="noopener"><span class="pfc-social-ic" style="background:linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)"><i class="fa fa-instagram"></i></span> Instagram</a>' +
              '<a href="' + safeLink(CFG.youtube, '#') + '" target="_blank" rel="noopener"><span class="pfc-social-ic" style="background:#FF0000"><i class="fa fa-youtube-play"></i></span> Youtube</a>' +
              '<a href="https://x.com/" target="_blank" rel="noopener"><span class="pfc-social-ic" style="background:#1DA1F2"><i class="fa fa-twitter"></i></span> Twitter</a>' +
            '</div>' +
          '</div>' +
          '<div class="pfc-col">' +
            '<h4>Fanpage Facebook</h4>' +
            '<div class="pfc-fb-card">' +
              '<div class="pfc-fb-top">' +
                '<img src="' + ROOT + 'img/site/logo.png" alt="Fanpage Quảng Lợi">' +
                '<div>' +
                  '<a class="pfc-fb-name" href="' + safeLink(CFG.facebook, '#') + '" target="_blank" rel="noopener" data-track="fanpage">Thiết bị máy văn phòng Quảng Lợi</a>' +
                  '<div class="pfc-fb-sub">417+ người theo dõi</div>' +
                '</div>' +
              '</div>' +
              '<a class="pfc-fb-btn" href="' + safeLink(CFG.facebook, '#') + '" target="_blank" rel="noopener" data-track="fanpage"><i class="fa fa-facebook-square" style="color:#1877F2"></i> Theo dõi Fanpage</a>' +
            '</div>' +
          '</div>' +
          '<div class="pfc-col">' +
            '<h4>Tài khoản ngân hàng</h4>' +
            '<div class="pfc-bank-card">' +
              '<div class="pfc-bank-holder">' + esc(CFG.bank.holder || CFG.name) + '</div>' +
              bankRowsHtml +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<footer class="footer"><div class="container cols">' +
        '<div>' +
          '<a class="flogo" href="' + ROOT + 'index.html" title="' + esc(CFG.name) + '"><img width="62" height="57" src="' + ROOT + 'img/site/logo.png" alt="Logo Quảng Lợi"><span class="logo-brand"><strong>' + esc(CFG.short || 'QUẢNG LỢI') + '</strong><span>' + esc(CFG.subBrand !== undefined ? CFG.subBrand : 'Thiết bị văn phòng') + '</span><small>' + esc(CFG.slogan !== undefined ? CFG.slogan : 'Tổng đại lý chính hãng') + '</small></span></a>' +
          '<p style="color:#fff;font-weight:800;margin-bottom:8px">' + esc(CFG.name) + '</p>' +
          '<ul>' +
            (CFG.address ? '<li><i class="fa fa-map-marker"></i>' + esc(CFG.address) + '</li>' : '') +
            (hotlinesHtml ? '<li><i class="fa fa-phone"></i>Hotline: ' + hotlinesHtml + '</li>' : '') +
            (landlinesList.length ? '<li><i class="fa fa-phone-square"></i>Điện thoại: ' + landlinesList.map(esc).join(' · ') + '</li>' : '') +
            (CFG.email ? '<li><i class="fa fa-envelope"></i><a href="mailto:' + esc(CFG.email) + '">' + esc(CFG.email) + '</a></li>' : '') +
            (licPart ? '<li><i class="fa fa-id-card-o"></i>' + licPart + '</li>' : '') +
          '</ul>' +
          '<div class="bct-badge-wrap"><img loading="lazy" src="' + ROOT + 'img/site/da-thong-bao-bct.svg" alt="Đã thông báo Bộ Công Thương" width="187" height="66"></div>' +
        '</div>' +
        '<div><h4>Danh mục chính</h4><ul>' +
          CATS.map(function (c) { return '<li><a href="' + (c.id === 'cho-thue' ? ROOT + 'pages/rental-service.html' : listLink(c.id)) + '">' + esc(c.name) + '</a></li>'; }).join('') +
        '</ul></div>' +
        '<div><h4>Chính sách & Quản trị</h4><ul>' +
          policiesList.map(function (it) {
            var u = String(it.url || '').trim();
            var href = /^(https?:|mailto:|tel:|#)/i.test(u) ? safeLink(u, '#') : (ROOT + u.replace(/^\/+/, ''));
            return '<li><a href="' + esc(href) + '">' + esc(it.label || '') + '</a></li>';
          }).join('') +
          '<li><a href="#" data-open-auth style="color:#FDE047;font-weight:600"><i class="fa fa-user-circle"></i> Đăng ký / Đăng nhập &amp; CRM</a></li>' +
        '</ul></div>' +
        '<div><h4>Kết nối Zalo & Fanpage</h4><ul>' +
          commitmentsList.map(function (cTxt) { return '<li><i class="fa fa-check-circle"></i>' + esc(cTxt) + '</li>'; }).join('') +
        '</ul>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
          (CFG.zalo ? '<a class="btn" style="background:#0068FF;color:#fff" href="' + safeLink(CFG.zalo, '#') + '" target="_blank" rel="noopener" data-track="zalo"><i class="fa fa-comments"></i> Chat Zalo</a>' : '') +
          (CFG.facebook ? '<a class="btn" style="background:#1877F2;color:#fff" href="' + safeLink(CFG.facebook, '#') + '" target="_blank" rel="noopener" data-track="fanpage"><i class="fa fa-facebook-square"></i> Fanpage</a>' : '') +
        '</div>' +
        '</div>' +
      '</div>' +
      '<div class="copy">© ' + new Date().getFullYear() + ' ' + esc(CFG.name) + '. Tổng đại lý máy photocopy & thiết bị văn phòng tại Việt Nam.</div></footer>' +
      '<div class="float-btns">' +
        '<a class="fb-phone" href="' + tel(CFG.hotline) + '" data-tip="Gọi Hotline ' + CFG.hotline + '" data-track="hotline" aria-label="Gọi hotline"><i class="fa fa-phone"></i></a>' +
        '<a class="fb-zalo" href="' + CFG.zalo + '" target="_blank" rel="noopener" data-tip="Chat Zalo ' + CFG.hotline + '" data-track="zalo">Zalo</a>' +
        '<a class="fb-fanpage" href="' + CFG.facebook + '" target="_blank" rel="noopener" data-tip="Fanpage Facebook Quảng Lợi" data-track="fanpage" aria-label="Fanpage Facebook"><i class="fa fa-facebook"></i></a>' +
        '<button type="button" class="fb-admin" id="ql-float-auth" data-open-auth data-tip="Đăng ký / Đăng nhập" aria-label="Tài khoản"><i class="fa fa-user"></i></button>' +
        '<button class="fb-top" data-top data-tip="Lên đầu trang" aria-label="Lên đầu trang"><i class="fa fa-angle-up"></i></button>' +
      '</div>';
  }

  /* ---------- Modal Lead ---------- */
  function leadModal() {
    if ($('#lead-modal')) return;
    var m = document.createElement('div');
    m.className = 'modal'; m.id = 'lead-modal';
    m.innerHTML = '<div class="modal-card"><div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
      '<h3 id="lead-title">Nhận báo giá nhanh</h3><p>Để lại thông tin, phòng kinh doanh Quảng Lợi sẽ báo giá ngay.</p></div>' +
      '<form class="modal-body" id="lead-form" novalidate>' +
      '<div class="form-g"><label>Họ và tên *</label><input name="name" required placeholder="Nguyễn Văn A"></div>' +
      '<div class="form-row"><div class="form-g"><label>Số điện thoại *</label><input name="phone" type="tel" required placeholder="09xx xxx xxx"></div>' +
      '<div class="form-g"><label>Email</label><input name="email" type="email" placeholder="email@congty.vn"></div></div>' +
      '<div class="form-g"><label>Công ty / Cơ quan</label><input name="company" placeholder="Tên đơn vị (nếu cần xuất hóa đơn VAT / hồ sơ thầu)"></div>' +
      '<div class="form-g"><label>Sản phẩm quan tâm</label><input name="product" placeholder="VD: Canon iR2224N"></div>' +
      '<div class="form-g"><label>Ghi chú nhu cầu</label><textarea name="note" rows="2" placeholder="Số lượng, yêu cầu cấu hình, mua hay thuê..."></textarea></div>' +
      '<button class="btn btn-red btn-lg btn-block" type="submit"><i class="fa fa-paper-plane"></i> Gửi yêu cầu báo giá</button>' +
      '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px">' +
        '<a class="btn btn-sm" style="background:#0068FF;color:#fff;font-size:12px" href="' + CFG.zalo + '" target="_blank" data-track="zalo">Chat Zalo ' + CFG.hotline + '</a>' +
        '<a class="btn btn-sm" style="background:#1877F2;color:#fff;font-size:12px" href="' + CFG.facebook + '" target="_blank" data-track="fanpage"><i class="fa fa-facebook-square"></i> Nhắn Fanpage</a>' +
      '</div></form></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) m.classList.remove('open'); });
    $('#lead-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, d = {
        name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(),
        company: f.company.value.trim(), product: f.product.value.trim(), note: f.note.value.trim(), source: 'Website - Form báo giá'
      };
      if (!d.name) { toast('Vui lòng nhập họ tên', true); f.name.focus(); return; }
      if (!validPhone(d.phone)) { toast('Số điện thoại chưa đúng định dạng', true); f.phone.focus(); return; }
      saveLead(d); f.reset(); m.classList.remove('open');
      jset('ql_lead_done', Date.now());
      toast('Đã gửi yêu cầu! Phòng kinh doanh sẽ liên hệ ngay.');
    });
  }
  function openLead(productName, title) {
    leadModal();
    var m = $('#lead-modal'); $('#lead-title').textContent = title || 'Nhận báo giá nhanh';
    $('#lead-form').product.value = productName || '';
    m.classList.add('open');
  }

  /* ---------- Đăng ký / Đăng nhập (Khách hàng & Quản trị Admin -> CRM) ---------- */
  // BẢO MẬT: mật khẩu khách hàng băm bằng PBKDF2-SHA256 (js/ql-security.js), muối ngẫu nhiên riêng từng tài khoản.
  // Không còn danh sách tài khoản/mật khẩu Admin trong mã nguồn website.
  function isAdminIdentifier(idLow) {
    if (idLow === 'admin' || idLow === 'quangloi2010@gmail.com') return true;
    var a = jget('ql_admin_accounts', []);
    if (!Array.isArray(a)) return false;
    return a.some(function (x) {
      return x && (String(x.username || '').toLowerCase() === idLow || (x.email && String(x.email).toLowerCase() === idLow));
    });
  }

  var QLAuth = {
    current: function () {
      var u = jget('ql_web_user', null);
      // Website chỉ còn tài khoản Khách hàng; Admin đăng nhập riêng tại trang /admin/
      if (u && u.type !== 'customer') {
        localStorage.removeItem('ql_web_user');
        return null;
      }
      return u;
    },
    members: function () {
      var m = jget('ql_member_accounts', []);
      return Array.isArray(m) ? m : [];
    },
    clearCrmSession: function () {
      // Dọn các khóa phiên kiểu cũ (dễ giả mạo); phiên CRM mới chỉ do trang Admin tạo
      localStorage.removeItem('adminLoggedIn');
      localStorage.removeItem('ql_auth_session');
    },
    login: function (identifier, password) {
      var wait = window.QLSec.guardCheck('web');
      if (wait) return Promise.resolve({ ok: false, msg: 'Tạm khóa đăng nhập do nhập sai nhiều lần! Thử lại sau ' + wait + ' giây.' });
      var idLow = String(identifier || '').trim().toLowerCase();
      var idDigits = idLow.replace(/\s+/g, '');

      if (isAdminIdentifier(idLow)) {
        if (typeof window.fetch === 'function' && /^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
          return window.fetch('/api/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ username: idLow, password: password })
          }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, data: d }; });
          }).then(function (resp) {
            if (!resp.ok || !resp.data || !resp.data.ok || !resp.data.account) {
              window.QLSec.guardFail('web');
              return { ok: false, adminRedirect: true, msg: 'Sai mật khẩu tài khoản Quản trị! Nếu quên mật khẩu, bấm vào đây:' };
            }
            window.QLSec.guardReset('web');
            if (resp.data.token) {
              try { sessionStorage.setItem('ql_admin_server_token', resp.data.token); } catch (e) { /* ignore */ }
            }
            return window.QLSec.hashPassword(password).then(function (pwHash) {
              var accs = jget('ql_admin_accounts', []);
              if (!Array.isArray(accs)) accs = [];
              var uname = resp.data.account.username || 'admin';
              var found = accs.filter(function (x) { return x && String(x.username || '').toLowerCase() === uname.toLowerCase(); })[0];
              var tok = window.QLSec.randomToken(32);
              var exp = Date.now() + 8 * 3600 * 1000;
              if (!found) {
                found = {
                  username: uname,
                  passwordHash: pwHash,
                  name: resp.data.account.name || 'Quản Trị Viên Quảng Lợi',
                  role: resp.data.account.role || 'Super Admin',
                  permissions: resp.data.account.permissions || 'Toàn quyền hệ thống (Full Access)',
                  email: CFG.email || 'quangloi2010@gmail.com',
                  phone: '',
                  status: 'Đang hoạt động',
                  createdAt: nowStr(),
                  lastLogin: nowStr(),
                  avatar: '',
                  sessions: [{ token: tok, expiresAt: exp }]
                };
                accs.push(found);
              } else {
                found.passwordHash = pwHash;
                delete found.mustChangePassword;
                delete found.legacyHash;
                found.lastLogin = nowStr();
                found.sessions = (Array.isArray(found.sessions) ? found.sessions : []).filter(function (s) { return s && Date.now() < s.expiresAt; }).slice(-4).concat([{ token: tok, expiresAt: exp }]);
              }
              jset('ql_admin_accounts', accs);
              sessionStorage.setItem('ql_admin_session', JSON.stringify({ username: found.username, token: tok, expiresAt: exp }));
              return { ok: true, isAdmin: true, user: { name: found.name, type: 'admin' } };
            });
          }).catch(function () {
            return { ok: false, adminRedirect: true, msg: 'Tài khoản Quản trị vui lòng đăng nhập tại trang Quản trị CRM.' };
          });
        }
        return Promise.resolve({ ok: false, adminRedirect: true, msg: 'Tài khoản Quản trị vui lòng đăng nhập tại trang Quản trị CRM.' });
      }

      var members = QLAuth.members();
      var mem = members.filter(function (m) {
        var ph = String(m.phone || '').replace(/\s+/g, '');
        var em = String(m.email || '').toLowerCase();
        return ph === idDigits || (em && em === idLow);
      })[0];
      if (mem && !mem.passwordHash && mem.provider === 'google') {
        return Promise.resolve({ ok: false, msg: 'Tài khoản này được tạo qua Google. Vui lòng bấm "Đăng nhập bằng Google".' });
      }
      var check = (mem && mem.passwordHash)
        ? window.QLSec.verifyPassword(password, mem.passwordHash)
        : window.QLSec.hashPassword(password).then(function () { return { ok: false }; });
      return check.then(function (res) {
        if (!mem || !res.ok) {
          window.QLSec.guardFail('web');
          return { ok: false, msg: 'Thông tin đăng nhập hoặc mật khẩu chưa chính xác!' };
        }
        window.QLSec.guardReset('web');
        var upgrade = res.legacy
          ? window.QLSec.hashPassword(password).then(function (h) { mem.passwordHash = h; jset('ql_member_accounts', members); })
          : Promise.resolve();
        return upgrade.then(function () {
          QLAuth.clearCrmSession();
          var custUser = {
            type: 'customer',
            id: mem.id,
            name: mem.name,
            phone: mem.phone,
            email: mem.email || '',
            company: mem.company || '',
            address: mem.address || ''
          };
          jset('ql_web_user', custUser);
          return { ok: true, user: custUser };
        });
      });
    },
    register: function (data) {
      var name = cleanInput(data.name, 100);
      var phone = cleanInput(data.phone, 25);
      var email = cleanInput(data.email, 120);
      var company = cleanInput(data.company, 150);
      var address = cleanInput(data.address, 250);
      var pass = String(data.password || '');
      var confirmPass = String(data.confirmPassword || '');

      if (!name) return Promise.resolve({ ok: false, msg: 'Vui lòng nhập họ và tên' });
      if (!validPhone(phone)) return Promise.resolve({ ok: false, msg: 'Số điện thoại không hợp lệ' });
      if (pass.length < 8) return Promise.resolve({ ok: false, msg: 'Mật khẩu phải từ 8 ký tự trở lên' });
      if (pass !== confirmPass) return Promise.resolve({ ok: false, msg: 'Mật khẩu nhập lại chưa khớp' });

      var phNorm = phone.replace(/\s+/g, '');
      var emLow = email.toLowerCase();
      // Không cho trùng thông tin định danh tài khoản Admin
      if (emLow && isAdminIdentifier(emLow)) return Promise.resolve({ ok: false, msg: 'Email này thuộc tài khoản quản trị hệ thống' });

      var members = QLAuth.members();
      var exists = members.some(function (m) {
        return String(m.phone || '').replace(/\s+/g, '') === phNorm || (emLow && String(m.email || '').toLowerCase() === emLow);
      });
      if (exists) return Promise.resolve({ ok: false, msg: 'Số điện thoại hoặc Email đã được đăng ký, vui lòng đăng nhập!' });

      return window.QLSec.hashPassword(pass).then(function (passHash) {
      var newMem = {
        id: 'TV-' + Date.now().toString().slice(-6),
        name: name,
        phone: phone,
        email: email,
        company: company,
        address: address,
        passwordHash: passHash,
        createdAt: nowStr()
      };
      members.unshift(newMem);
      jset('ql_member_accounts', members);

      // Đồng bộ khách hàng mới sang CRM
      var custs = jget('ql_customers', []);
      var hasC = custs.some(function (c) { return String(c.phone || '').replace(/\s+/g, '') === phNorm; });
      if (!hasC) {
        custs.unshift({
          id: 'KH-' + String(custs.length + 1).padStart(3, '0'),
          name: name,
          company: company || 'Cá nhân',
          phone: phone,
          email: email,
          address: address,
          type: company ? 'Doanh nghiệp' : 'Cá nhân',
          tier: 'Thường',
          totalSpent: 0,
          ordersCount: 0,
          createdAt: todayKey(),
          status: 'Hoạt động',
          notes: 'Khách tự đăng ký tài khoản website'
        });
        jset('ql_customers', custs);
      }

      QLAuth.clearCrmSession();
      var custUser = { type: 'customer', id: newMem.id, name: name, phone: phone, email: email, company: company, address: address };
      jset('ql_web_user', custUser);
      return { ok: true, user: custUser };
      });
    },
    loginWithGoogle: function (profile) {
      var email = cleanInput(profile && profile.email, 120).toLowerCase();
      var name = cleanInput(profile && profile.name, 100);
      var phone = cleanInput(profile && profile.phone, 25);
      var avatar = cleanInput(profile && profile.picture, 300);
      var googleId = cleanInput(profile && profile.googleId, 120);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, msg: 'Vui lòng nhập địa chỉ Gmail / Email hợp lệ' };
      }
      if (phone && !validPhone(phone)) {
        return { ok: false, msg: 'Số điện thoại không hợp lệ (nếu để trống có thể bỏ qua)' };
      }
      // Không cho dùng Gmail để đăng nhập vào tài khoản Admin CRM
      if (isAdminIdentifier(email)) {
        return { ok: false, msg: 'Email này thuộc tài khoản Quản trị (Admin). Vui lòng đăng nhập bằng Tên đăng nhập & Mật khẩu Admin!' };
      }

      var members = QLAuth.members();
      var mem = members.filter(function (m) {
        return m.email && m.email.toLowerCase() === email;
      })[0];

      if (!mem) {
        var displayName = name || email.split('@')[0];
        mem = {
          id: 'TV-' + Date.now().toString().slice(-6),
          name: displayName,
          phone: phone || '',
          email: email,
          company: '',
          address: '',
          avatar: avatar || '',
          provider: 'google',
          googleId: googleId || '',
          passwordHash: '',
          createdAt: nowStr()
        };
        members.unshift(mem);
        jset('ql_member_accounts', members);

        var custs = jget('ql_customers', []);
        var hasC = custs.some(function (c) {
          return (c.email && c.email.toLowerCase() === email) || (phone && String(c.phone || '').replace(/\s+/g, '') === phone.replace(/\s+/g, ''));
        });
        if (!hasC) {
          custs.unshift({
            id: 'KH-' + String(custs.length + 1).padStart(3, '0'),
            name: displayName,
            company: 'Cá nhân',
            phone: phone || '',
            email: email,
            address: '',
            type: 'Cá nhân',
            tier: 'Thường',
            totalSpent: 0,
            ordersCount: 0,
            createdAt: todayKey(),
            status: 'Hoạt động',
            notes: 'Khách đăng nhập qua Google Gmail'
          });
          jset('ql_customers', custs);
        }
      } else {
        if (name && !mem.name) mem.name = name;
        if (phone && !mem.phone) mem.phone = phone;
        if (avatar) mem.avatar = avatar;
        if (googleId) mem.googleId = googleId;
        if (!mem.provider) mem.provider = 'google';
        jset('ql_member_accounts', members);
      }

      QLAuth.clearCrmSession();
      var custUser = {
        type: 'customer',
        id: mem.id,
        name: mem.name,
        phone: mem.phone || '',
        email: mem.email || email,
        company: mem.company || '',
        address: mem.address || '',
        avatar: mem.avatar || '',
        provider: 'google'
      };
      jset('ql_web_user', custUser);
      return { ok: true, user: custUser };
    },
    logout: function () {
      localStorage.removeItem('ql_web_user');
      QLAuth.clearCrmSession();
    }
  };

  function syncWebAuthUI() {
    var u = QLAuth.current();
    var navEl = $('#ql-nav-auth');
    if (navEl) {
      if (u) {
        navEl.innerHTML = u.type === 'admin'
          ? '<i class="fa fa-user-secret"></i> ' + esc(u.name) + ' (Admin)'
          : '<i class="fa fa-user-circle"></i> ' + esc(u.name);
      } else {
        navEl.innerHTML = '<i class="fa fa-user-circle"></i> Đăng ký / Đăng nhập';
      }
    }
    var flEl = $('#ql-float-auth');
    if (flEl) {
      if (u && u.type === 'admin') {
        flEl.setAttribute('data-tip', 'Tài khoản Admin · Vào CRM');
        flEl.innerHTML = '<i class="fa fa-cogs"></i>';
      } else if (u) {
        flEl.setAttribute('data-tip', 'Tài khoản: ' + u.name);
        flEl.innerHTML = '<i class="fa fa-user-circle"></i>';
      } else {
        flEl.setAttribute('data-tip', 'Đăng ký / Đăng nhập');
        flEl.innerHTML = '<i class="fa fa-user"></i>';
      }
    }
  }

  function openAuthModal(defaultTab) {
    var m = $('#auth-modal');
    if (!m) {
      m = document.createElement('div');
      m.className = 'modal';
      m.id = 'auth-modal';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) {
        if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('open');
      });
    }

    var googleSvg = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.39 0 3.41 2.65 1.46 6.5l3.66 2.84C5.98 6.72 8.74 5 12 5z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"/><path fill="#FBBC05" d="M5.12 14.66A7.2 7.2 0 0 1 4.74 12c0-.93.16-1.82.38-2.66L1.46 6.5A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.46 5.5l3.66-2.84z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-3.26 0-6.02-2.2-7.01-5.16L1.46 17.5C3.41 21.35 7.39 24 12 24z"/></svg>';
    function launchRealGoogleOAuth(clientId, errBox) {
      function runTokenClient() {
        try {
          var tc = window.google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'openid email profile',
            callback: function (resp) {
              if (!resp || !resp.access_token) {
                if (errBox) { errBox.textContent = 'Đăng nhập Google chưa hoàn tất hoặc đã bị hủy.'; errBox.classList.add('show'); }
                return;
              }
              fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: 'Bearer ' + resp.access_token }
              }).then(function (r) { return r.json(); }).then(function (info) {
                var res = QLAuth.loginWithGoogle({
                  email: info.email,
                  name: info.name,
                  picture: info.picture,
                  googleId: info.sub
                });
                if (!res.ok) {
                  if (errBox) { errBox.textContent = res.msg; errBox.classList.add('show'); }
                  return;
                }
                syncWebAuthUI();
                toast('Đăng nhập Google thành công! Xin chào ' + res.user.name);
                m.classList.remove('open');
                if (PAGE === 'cart') initCart();
              }).catch(function () {
                if (errBox) { errBox.textContent = 'Không thể lấy thông tin tài khoản Google. Vui lòng thử lại.'; errBox.classList.add('show'); }
              });
            }
          });
          tc.requestAccessToken();
        } catch (ex) {
          renderModal('google');
        }
      }
      if (window.google && window.google.accounts && window.google.accounts.oauth2) {
        runTokenClient();
        return;
      }
      var sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client';
      sc.async = true;
      sc.onload = runTokenClient;
      sc.onerror = function () { renderModal('google'); };
      document.head.appendChild(sc);
    }

    function renderModal(tab) {
      var u = QLAuth.current();
      if (u) {
        var orders = jget('ql_orders', []).filter(function (o) {
          var ph = String(u.phone || '').replace(/\s+/g, '');
          return (ph && String(o.customerPhone || '').replace(/\s+/g, '') === ph) ||
                 (u.email && o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase());
        });
        var initials = String(u.name || 'QL').trim().split(/\s+/).slice(-1)[0].charAt(0).toUpperCase();
        var avHTML = u.avatar
          ? '<img src="' + esc(u.avatar) + '" alt="" style="width:46px;height:46px;border-radius:50%;object-fit:cover;flex-shrink:0">'
          : '<div class="auth-av">' + esc(initials) + '</div>';
        m.innerHTML =
          '<div class="modal-card">' +
            '<div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
              '<h3>Tài Khoản Quảng Lợi</h3><p>Thông tin thành viên &amp; lịch sử giao dịch</p></div>' +
            '<div class="modal-body">' +
              '<div class="auth-profile-head">' +
                avHTML +
                '<div style="min-width:0;flex:1">' +
                  '<b style="font-size:15.5px;color:#0F172A;display:block">' + esc(u.name) + '</b>' +
                  '<span class="auth-role-badge ' + (u.type === 'admin' ? 'admin' : 'cust') + '">' +
                    (u.type === 'admin' ? '<i class="fa fa-shield"></i> ' + esc(u.role || 'Admin') + ' (Được phép vào CRM)' : (u.provider === 'google' ? googleSvg + ' Khách hàng Google Gmail' : '<i class="fa fa-user"></i> Khách hàng thành viên')) +
                  '</span>' +
                  '<div style="font-size:12px;color:#64748B;margin-top:4px">' +
                    (u.phone ? 'SĐT: ' + esc(u.phone) : '') + (u.email ? (u.phone ? ' · ' : '') + esc(u.email) : '') +
                  '</div>' +
                '</div>' +
              '</div>' +
              (u.type === 'admin'
                ? '<a class="btn btn-red btn-lg btn-block" href="' + ROOT + 'admin/index.html" style="margin-bottom:12px"><i class="fa fa-cogs"></i> Truy cập Hệ thống Quản trị CRM</a>'
                : '') +
              '<div style="font-size:13px;font-weight:700;color:#0F172A;margin-bottom:6px"><i class="fa fa-shopping-bag" style="color:var(--red)"></i> Đơn hàng gần đây của bạn (' + orders.length + ')</div>' +
              '<div class="auth-orders">' +
                (orders.length
                  ? orders.slice(0, 6).map(function (o) {
                      return '<div class="auth-order-it"><div><b>' + esc(o.id) + '</b><div style="font-size:11.5px;color:#64748B">' + esc(o.createdAt || '') + ' · ' + esc(o.orderStatus || 'Mới') + '</div></div><b style="color:#DA251D">' + money(o.total || 0) + '</b></div>';
                    }).join('')
                  : '<div style="font-size:12.5px;color:#64748B;text-align:center;padding:12px">Chưa có đơn hàng nào được đặt với tài khoản này.</div>') +
              '</div>' +
              '<button type="button" class="btn btn-line btn-block" id="auth-logout-btn"><i class="fa fa-sign-out"></i> Đăng xuất tài khoản</button>' +
            '</div>' +
          '</div>';
        $('#auth-logout-btn', m).onclick = function () {
          QLAuth.logout();
          syncWebAuthUI();
          toast('Đã đăng xuất tài khoản');
          renderModal('login');
        };
        return;
      }

      var curTab = tab || 'login';

      var bodyContent = '';
      if (curTab === 'login') {
        bodyContent =
          '<form id="auth-login-form" novalidate>' +
            '<div class="form-g"><label>Số điện thoại, Email hoặc Tên đăng nhập Admin *</label><input name="id" required placeholder="Nhập SĐT / Email / Username Admin..."></div>' +
            '<div class="form-g" style="margin-bottom:6px"><label>Mật khẩu *</label><div class="pw-wrap"><input name="password" type="password" required placeholder="Nhập mật khẩu..."><button type="button" class="pw-eye" data-eye aria-label="Hiện mật khẩu"><i class="fa fa-eye"></i></button></div></div>' +
            '<div class="auth-sub-row"><button type="button" class="auth-link-btn" data-atab="forgot"><i class="fa fa-key"></i> Quên mật khẩu?</button></div>' +
            '<button type="submit" class="btn btn-red btn-lg btn-block"><i class="fa fa-sign-in"></i> Đăng nhập</button>' +
            '<div class="auth-or"><span>Hoặc đăng nhập nhanh</span></div>' +
            '<button type="button" class="btn-google" id="btn-google-login">' + googleSvg + ' <span>Đăng nhập bằng Google</span></button>' +
            '<div class="auth-note"><i class="fa fa-shield" style="color:var(--red)"></i> <b>Phân quyền tự động:</b> Tài khoản <b>Khách hàng</b> đăng nhập bằng SĐT, Email hoặc <b>Google Gmail</b> để theo dõi đơn hàng; chỉ tài khoản <b>Admin</b> mới có quyền truy cập CRM.</div>' +
          '</form>';
      } else if (curTab === 'reg') {
        bodyContent =
          '<form id="auth-reg-form" novalidate>' +
            '<div class="form-g"><label>Họ và tên *</label><input name="name" required placeholder="Nguyễn Văn A"></div>' +
            '<div class="form-row">' +
              '<div class="form-g"><label>Số điện thoại *</label><input name="phone" type="tel" required placeholder="09xx xxx xxx"></div>' +
              '<div class="form-g"><label>Email (Gmail)</label><input name="email" type="email" placeholder="tenban@gmail.com"></div>' +
            '</div>' +
            '<div class="form-g"><label>Công ty / Đơn vị (không bắt buộc)</label><input name="company" placeholder="Tên công ty - Mã số thuế"></div>' +
            '<div class="form-g"><label>Địa chỉ giao hàng</label><input name="address" placeholder="Số nhà, đường, quận/huyện, tỉnh/thành"></div>' +
            '<div class="form-row">' +
              '<div class="form-g"><label>Mật khẩu * (>= 8 ký tự)</label><div class="pw-wrap"><input name="password" type="password" required placeholder="Tối thiểu 8 ký tự" autocomplete="new-password"><button type="button" class="pw-eye" data-eye aria-label="Hiện mật khẩu"><i class="fa fa-eye"></i></button></div></div>' +
              '<div class="form-g"><label>Nhập lại mật khẩu *</label><input name="confirmPassword" type="password" required placeholder="Nhập lại mật khẩu"></div>' +
            '</div>' +
            '<button type="submit" class="btn btn-red btn-lg btn-block"><i class="fa fa-user-plus"></i> Tạo tài khoản Khách hàng</button>' +
            '<div class="auth-or"><span>Hoặc</span></div>' +
            '<button type="button" class="btn-google" id="btn-google-login">' + googleSvg + ' <span>Đăng ký nhanh bằng Google</span></button>' +
          '</form>';
      } else if (curTab === 'google') {
        // BẢO MẬT: không còn form "nhập email bất kỳ" giả lập Google. Chỉ dùng Google Identity Services thật.
        bodyContent =
          '<div class="auth-subhead">' +
            '<span style="display:inline-flex;align-items:center;gap:8px;font-weight:700;color:#0F172A">' + googleSvg + ' Đăng nhập bằng Google</span>' +
            '<button type="button" class="auth-link-btn" data-atab="login">← Quay lại</button>' +
          '</div>' +
          '<div class="auth-note"><i class="fa fa-info-circle" style="color:#2563EB"></i> Đăng nhập Google hiện chưa được bật trên website này. Vui lòng đăng nhập bằng Số điện thoại / Email và mật khẩu, hoặc đăng ký tài khoản mới.</div>';
      } else if (curTab === 'forgot') {
        // BẢO MẬT: đặt lại mật khẩu cần xác minh qua kênh riêng (SMS/Email) phía máy chủ.
        // Site tĩnh không gửi được OTP, nên không cho tự đặt lại trên trình duyệt (trước đây OTP hiện thẳng lên màn hình).
        bodyContent =
          '<div class="auth-subhead">' +
            '<span style="font-weight:700;color:#0F172A"><i class="fa fa-unlock-alt" style="color:var(--red)"></i> Quên mật khẩu Khách hàng</span>' +
            '<button type="button" class="auth-link-btn" data-atab="login">← Quay lại đăng nhập</button>' +
          '</div>' +
          '<p style="font-size:13px;color:#475569;margin-bottom:12px">Để bảo vệ tài khoản, Quảng Lợi cần xác minh danh tính trước khi đặt lại mật khẩu. Vui lòng liên hệ bộ phận CSKH:</p>' +
          '<div class="auth-note"><i class="fa fa-headphones" style="color:var(--red)"></i> Hotline <a href="' + tel(CFG.hotline) + '" style="color:#DA251D;font-weight:700">' + esc(CFG.hotline) + '</a> · <a href="' + esc(CFG.zalo) + '" target="_blank" rel="noopener" style="color:#2563EB;font-weight:700">Chat Zalo</a> · Email <a href="mailto:' + esc(CFG.email) + '" style="font-weight:700">' + esc(CFG.email) + '</a></div>' +
          '<p style="font-size:12px;color:#64748B;margin-top:10px">Bạn cũng có thể tạo tài khoản mới để tiếp tục mua hàng ngay.</p>';
      }

      m.innerHTML =
        '<div class="modal-card">' +
          '<div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
            '<h3>Đăng Ký / Đăng Nhập</h3><p>Khách hàng mua sắm &amp; Quản trị viên Quảng Lợi</p></div>' +
          '<div class="modal-body">' +
            (curTab === 'login' || curTab === 'reg'
              ? '<div class="auth-tabs">' +
                  '<button type="button" class="auth-tab' + (curTab === 'login' ? ' on' : '') + '" data-atab="login">Đăng nhập</button>' +
                  '<button type="button" class="auth-tab' + (curTab === 'reg' ? ' on' : '') + '" data-atab="reg">Đăng ký Khách hàng</button>' +
                '</div>'
              : '') +
            '<div id="auth-err" class="auth-err"></div>' +
            bodyContent +
          '</div>' +
        '</div>';

      $$('[data-atab]', m).forEach(function (btn) {
        btn.onclick = function () { renderModal(btn.getAttribute('data-atab')); };
      });
      $$('[data-eye]', m).forEach(function (btn) {
        btn.onclick = function () {
          var inp = btn.parentNode.querySelector('input');
          if (!inp) return;
          inp.type = inp.type === 'password' ? 'text' : 'password';
          btn.innerHTML = inp.type === 'password' ? '<i class="fa fa-eye"></i>' : '<i class="fa fa-eye-slash"></i>';
        };
      });

      var gBtn = $('#btn-google-login', m);
      if (gBtn) {
        gBtn.onclick = function () {
          var stg = jget('ql_settings', null);
          var clientId = (stg && stg.googleClientId) || CFG.googleClientId || '';
          if (/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(clientId)) {
            launchRealGoogleOAuth(clientId, $('#auth-err', m));
          } else {
            renderModal('google');
          }
        };
      }

      function busy(form, on) {
        var b = form.querySelector('button[type="submit"]');
        if (b) b.disabled = !!on;
      }

      var lf = $('#auth-login-form', m);
      if (lf) {
        lf.onsubmit = function (e) {
          e.preventDefault();
          var err = $('#auth-err', m);
          busy(lf, true);
          QLAuth.login(lf.id.value, lf.password.value).then(function (res) {
            busy(lf, false);
            if (!res.ok) {
              err.textContent = res.msg; err.classList.add('show');
              if (res.adminRedirect) {
                var a = document.createElement('a');
                a.href = ROOT + 'admin/index.html'; a.textContent = ' → Mở trang Quản trị CRM'; a.style.fontWeight = '700';
                err.appendChild(a);
              }
              return;
            }
            if (res.isAdmin) {
              toast('Đăng nhập Quản trị thành công! Đang chuyển vào CRM...');
              m.classList.remove('open');
              setTimeout(function () { location.href = ROOT + 'admin/index.html'; }, 350);
              return;
            }
            syncWebAuthUI();
            toast('Xin chào ' + res.user.name + '!');
            m.classList.remove('open');
            if (PAGE === 'cart') initCart();
          }).catch(function (ex) { busy(lf, false); err.textContent = ex.message || 'Có lỗi xảy ra'; err.classList.add('show'); });
        };
      }
      var rf = $('#auth-reg-form', m);
      if (rf) {
        rf.onsubmit = function (e) {
          e.preventDefault();
          var err = $('#auth-err', m);
          busy(rf, true);
          QLAuth.register({
            name: rf.name.value, phone: rf.phone.value, email: rf.email.value,
            company: rf.company.value, address: rf.address.value,
            password: rf.password.value, confirmPassword: rf.confirmPassword.value
          }).then(function (res) {
            busy(rf, false);
            if (!res.ok) { err.textContent = res.msg; err.classList.add('show'); return; }
            syncWebAuthUI();
            toast('Đăng ký thành công! Chào mừng ' + res.user.name);
            m.classList.remove('open');
            if (PAGE === 'cart') initCart();
          }).catch(function (ex) { busy(rf, false); err.textContent = ex.message || 'Có lỗi xảy ra'; err.classList.add('show'); });
        };
      }
    }

    renderModal(defaultTab || 'login');
    m.classList.add('open');
  }

  /* ---------- Chatbot AI Tư vấn Tự động (Tích hợp Zalo OA & Fanpage + Thêm giỏ hàng trực tiếp) ---------- */
  function chatbot() {
    var fab = document.createElement('button');
    fab.className = 'chat-fab'; fab.innerHTML = '<i class="fa fa-comments"></i> Trợ lý AI Quảng Lợi';
    var box = document.createElement('div');
    box.className = 'chat';
    box.innerHTML =
      '<div class="chat-head"><span class="av"><i class="fa fa-headphones"></i></span><div><b>Trợ lý AI Quảng Lợi 24/7</b><small>Tư vấn cấu hình, báo giá & đặt hàng tự động</small></div><button class="x" data-cx aria-label="Đóng">&times;</button></div>' +
      '<div class="chat-channels">' +
        '<span style="color:#7F1D1D;font-weight:700">Kết nối nhanh:</span>' +
        '<div style="display:flex;gap:6px">' +
          '<a href="' + CFG.zalo + '" target="_blank" rel="noopener" style="background:#0068FF" data-track="zalo">Zalo OA</a>' +
          '<a href="' + CFG.facebook + '" target="_blank" rel="noopener" style="background:#1877F2" data-track="fanpage"><i class="fa fa-facebook-square"></i> Fanpage</a>' +
          '<a href="' + tel(CFG.hotline) + '" style="background:#16A34A" data-track="hotline"><i class="fa fa-phone"></i> Gọi</a>' +
        '</div>' +
      '</div>' +
      '<div class="chat-body" id="cb"></div>' +
      '<div class="quick" id="cq"></div>' +
      '<form class="chat-in" id="cf"><input id="ci" placeholder="Nhập nhu cầu, ngân sách, tên máy hoặc SĐT..." autocomplete="off"><button type="submit" aria-label="Gửi"><i class="fa fa-paper-plane"></i></button></form>';
    document.body.appendChild(fab); document.body.appendChild(box);
    var body = $('#cb'), started = false;
    function add(html, me) {
      var d = document.createElement('div'); d.className = 'msg ' + (me ? 'me' : 'bot'); d.innerHTML = html;
      body.appendChild(d); body.scrollTop = body.scrollHeight; return d;
    }
    function bot(html) {
      var t = add('<span class="typing"><i></i><i></i><i></i></span>');
      setTimeout(function () { t.innerHTML = html; body.scrollTop = body.scrollHeight; }, 420);
    }
    function find(text) {
      var tokens = norm(text).split(/[^a-z0-9]+/).filter(function (t) { return t.length > 1 && !/^(may|cho|toi|gia|bao|nhieu|la|va|cua|co|khong|can|mua|xem|muon|tu|van|ve|nao|loai|chiec|cai)$/.test(t); });
      if (!tokens.length) return [];
      return P.map(function (p) {
        var n = norm(p.name + ' ' + p.brand + ' ' + p.category), s = 0;
        tokens.forEach(function (t) { if (n.indexOf(t) > -1) s += (/\d/.test(t) ? 3 : 1); });
        return { p: p, s: s };
      }).filter(function (x) { return x.s >= (tokens.length > 1 ? 2 : 1); }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4).map(function (x) { return x.p; });
    }
    function formatSuggestedList(list, intro) {
      return intro + '<br>' + list.map(function (p) {
        var actBtn = p.price
          ? '<button type="button" data-add="' + p.id + '" style="background:#DA251D;color:#fff;padding:2px 7px;border-radius:4px;font-size:11px;font-weight:700;margin-left:6px">+ Giỏ</button>'
          : '<button type="button" data-quote="' + p.id + '" style="background:#0284C7;color:#fff;padding:2px 7px;border-radius:4px;font-size:11px;font-weight:700;margin-left:6px">Báo giá</button>';
        return '• <a href="' + plink(p) + '">' + esc(p.name) + '</a> — <b style="color:#DA251D">' + money(p.price) + '</b>' + actBtn;
      }).join('<br>') + '<br><small style="color:#64748B">Quý khách có thể bấm <b>+ Giỏ</b> để mua ngay hoặc nhập <b>Số điện thoại</b> để nhận báo giá chiết khấu.</small>';
    }
    function reply(text) {
      var raw = text.trim(), n = norm(raw);
      // 1. Tự động bắt Số điện thoại -> Lưu Lead CRM
      var ph = raw.match(/(?:\+?84|0)[\s.\-]?\d[\d\s.\-]{7,12}/);
      if (ph && validPhone(ph[0])) {
        saveLead({ name: 'Khách chat AI', phone: ph[0], product: 'Tư vấn qua AI Chatbot', note: 'Nội dung chat: ' + raw, source: 'AI Chatbot' });
        return '✅ Hệ thống AI đã ghi nhận SĐT <b>' + esc(ph[0]) + '</b> vào CRM Quảng Lợi. Chuyên viên kinh doanh sẽ gọi lại trong ít phút! Quý khách cũng có thể chat trực tiếp qua <a href="' + CFG.zalo + '" target="_blank">Zalo ' + CFG.hotline + '</a> hoặc <a href="' + CFG.facebook + '" target="_blank">Fanpage</a>.';
      }
      // 2. Tư vấn theo ngân sách (VD: "dưới 10 triệu", "20 triệu", "30tr")
      var budgetMatch = n.match(/(\d+)\s*(tr|trieu)/);
      if (budgetMatch) {
        var maxVnd = parseInt(budgetMatch[1], 10) * 1000000;
        var inBudget = P.filter(function (p) { return p.price > 0 && p.price <= maxVnd * 1.15; })
          .sort(function (a, b) { return Math.abs(maxVnd - a.price) - Math.abs(maxVnd - b.price); }).slice(0, 4);
        if (inBudget.length) {
          return formatSuggestedList(inBudget, 'Với ngân sách khoảng <b>' + budgetMatch[1] + ' triệu</b>, AI gợi ý các model tối ưu nhất:');
        }
      }
      // 3. Tư vấn theo quy mô văn phòng
      if (/van phong nho|it nguoi|10 nguoi|20 nguoi|gia dinh|ca nhan/.test(n)) {
        var smallList = P.filter(function (p) { return /lbp6030|lbp243|ir2224|mp 2014|km-20n/i.test(p.slug); }).slice(0, 4);
        if (smallList.length) return formatSuggestedList(smallList, 'Cho <b>văn phòng vừa & nhỏ (5–20 nhân sự)</b>, các model bền bỉ và tiết kiệm mực nhất:');
      }
      if (/thue/.test(n)) {
        return 'Quảng Lợi cho thuê máy photocopy trọn gói chỉ từ <b>650.000đ/tháng</b> (miễn phí 100% mực in, linh kiện, bảo trì định kỳ):<br>• <b>Gói Văn phòng nhỏ:</b> 650.000đ/tháng<br>• <b>Gói Tiêu chuẩn (Ricoh MP 3352/4002/5002):</b> 1.200.000đ/tháng<br>• <b>Gói Công suất lớn (Ricoh MP 7502 / Toshiba):</b> từ 2.000.000đ/tháng<br><a href="' + ROOT + 'pages/rental-service.html">Xem chi tiết gói thuê »</a> hoặc để lại SĐT để nhận hợp đồng mẫu.';
      }
      if (/thanh toan|vietqr|chuyen khoan|momo|vnpay|cod|hoa don|vat/.test(n)) {
        return 'Quảng Lợi hỗ trợ <b>thanh toán tự động</b>:<br>• <b>Quét mã VietQR tự động:</b> Vietcombank `' + CFG.bank.account + '` (' + CFG.bank.holder + ') — tự động điền số tiền & mã đơn.<br>• <b>Ví MoMo / ZaloPay / VNPay QR</b><br>• <b>COD:</b> Nhận máy, lắp đặt nghiệm thu rồi thanh toán.<br>• Xuất đầy đủ <b>hóa đơn GTGT (VAT) & chứng nhận CO/CQ</b>.';
      }
      if (/zalo|fanpage|facebook|fb/.test(n)) {
        return 'Quý khách kết nối trực tiếp với Quảng Lợi tại:<br>• <b>Zalo Official:</b> <a href="' + CFG.zalo + '" target="_blank">' + CFG.hotline + ' (Bấm để mở Zalo)</a><br>• <b>Fanpage Facebook:</b> <a href="' + CFG.facebook + '" target="_blank">fb.com/quangloi.com.vn</a><br>• <b>Hotline 24/7:</b> <a href="' + tel(CFG.hotline) + '">' + CFG.hotline + '</a>';
      }
      if (/bao hanh|sua chua|bao tri|bao duong/.test(n)) {
        return 'Tất cả thiết bị chính hãng được <b>bảo hành 12 tháng</b> theo tiêu chuẩn nhà sản xuất, hỗ trợ kỹ thuật tận nơi trong ngày tại Hà Nội. Hotline kỹ thuật: <a href="' + tel(CFG.hotline) + '">' + CFG.hotline + '</a>.';
      }
      if (/giao hang|van chuyen|ship|lap dat/.test(n)) {
        return 'Quảng Lợi <b>miễn phí vận chuyển & lắp đặt tận nơi nội thành Hà Nội</b>, kỹ sư hướng dẫn vận hành chi tiết.';
      }
      if (/dia chi|o dau|showroom|cua hang/.test(n)) {
        return 'Trụ sở & Showroom Quảng Lợi: <b>' + esc(CFG.address) + '</b>.<br><a href="' + ROOT + 'pages/contact.html">Xem bản đồ chỉ đường »</a>';
      }
      if (/^(xin chao|chao|hello|hi|alo)\b/.test(n)) {
        return 'Xin chào Quý khách! Em là Trợ lý AI của <b>Quảng Lợi</b>. Quý khách có thể hỏi theo <b>tên máy</b> (VD: Canon 2425, Ricoh 3000), theo <b>ngân sách</b> (VD: "máy dưới 10 triệu") hoặc chọn nhanh chủ đề bên dưới ạ!';
      }
      var found = find(raw);
      if (found.length) {
        return formatSuggestedList(found, 'AI tìm thấy <b>' + found.length + ' sản phẩm</b> khớp với yêu cầu của Quý khách:');
      }
      return 'Quý khách có thể nhập:<br>• <b>Tên model máy</b> (VD: <i>Canon 2425, LBP 6030, Ricoh IM 2702, Kosmen</i>)<br>• <b>Ngân sách dự kiến</b> (VD: <i>máy dưới 5 triệu, máy 30 triệu</i>)<br>• Hoặc để lại <b>Số điện thoại</b> để chuyên viên gọi lại ngay!';
    }
    function open() {
      box.classList.add('open'); fab.style.display = 'none';
      Analytics.track('chat');
      if (!started) {
        started = true;
        bot('Xin chào Quý khách! Em là <b>Trợ lý AI Quảng Lợi</b>. Em có thể tư vấn chọn máy theo ngân sách, tra cứu 219 sản phẩm, tạo đơn hàng hoặc kết nối Zalo / Fanpage.');
        $('#cq').innerHTML = ['Photocopy Canon', 'Photocopy Ricoh', 'Máy dưới 10 triệu', 'Cho thuê máy', 'Thanh toán VietQR', 'Chat Zalo / Fanpage'].map(function (q) { return '<button type="button">' + q + '</button>'; }).join('');
      }
      setTimeout(function () { $('#ci').focus(); }, 100);
    }
    function send(t) { if (!t.trim()) return; add(esc(t), true); bot(reply(t)); }
    fab.addEventListener('click', open);
    box.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-cx')) { box.classList.remove('open'); fab.style.display = ''; }
      if (e.target.closest('.quick button')) send(e.target.textContent);
    });
    $('#cf').addEventListener('submit', function (e) { e.preventDefault(); var i = $('#ci'); send(i.value); i.value = ''; });
  }

  /* ---------- Sự kiện chung ---------- */
  function globalEvents() {
    document.addEventListener('click', function (e) {
      var trk = e.target.closest('[data-track]');
      if (trk) Analytics.track(trk.getAttribute('data-track'));

      var cp = e.target.closest('[data-copy]');
      if (cp) {
        var val = cp.getAttribute('data-copy');
        if (navigator.clipboard) navigator.clipboard.writeText(val);
        toast('Đã sao chép: ' + val);
        return;
      }

      if (!e.target.closest('.nav-cat')) {
        $$('.nav-cat.open').forEach(function (n) { n.classList.remove('open'); });
      }

      var t = e.target.closest('[data-add],[data-quote],[data-top],[data-menu],[data-catbtn],[data-lead],[data-cmp],[data-cmp-rm],[data-cmp-now],[data-cmp-clr],[data-cmp-pick],[data-cmp-hide],[data-cmp-show],[data-open-compare],[data-open-chat],[data-open-auth],[data-news-id],[data-catalog],[data-award-idx]');
      if (!t) return;
      if (t.hasAttribute('data-open-auth')) {
        e.preventDefault();
        $$('.nav-cat.open').forEach(function (n) { n.classList.remove('open'); });
        openAuthModal();
        return;
      }
      if (t.hasAttribute('data-add')) {
        var p = byId(t.getAttribute('data-add')); if (!p) return;
        var q = $('#pd-qty') ? parseInt($('#pd-qty').value, 10) || 1 : 1;
        Cart.add(p.id, q); toast('Đã thêm vào giỏ: ' + p.name);
        if (t.hasAttribute('data-buy')) location.href = ROOT + 'pages/cart.html';
      } else if (t.hasAttribute('data-catalog')) {
        var pcat = byId(t.getAttribute('data-catalog'));
        if (pcat) deliverCatalog(pcat);
      } else if (t.hasAttribute('data-award-idx')) {
        openAwardLightbox(+t.getAttribute('data-award-idx'));
      } else if (t.hasAttribute('data-cmp')) {
        Compare.toggle(t.getAttribute('data-cmp'));
      } else if (t.hasAttribute('data-cmp-rm')) {
        Compare.toggle(t.getAttribute('data-cmp-rm'));
      } else if (t.hasAttribute('data-cmp-pick')) {
        Compare.openPicker();
      } else if (t.hasAttribute('data-cmp-hide')) {
        Compare.collapse(true);
      } else if (t.hasAttribute('data-cmp-show')) {
        Compare.collapse(false);
      } else if (t.hasAttribute('data-cmp-now')) {
        Compare.open();
      } else if (t.hasAttribute('data-cmp-clr')) {
        Compare.set([]);
      } else if (t.hasAttribute('data-open-compare')) {
        Compare.open(t.getAttribute('data-open-compare').split(','));
      } else if (t.hasAttribute('data-open-chat')) {
        var cfab = $('.chat-fab'); if (cfab) cfab.click();
      } else if (t.hasAttribute('data-news-id')) {
        openNewsArticle(+t.getAttribute('data-news-id'));
      } else if (t.hasAttribute('data-quote')) {
        var pq = byId(t.getAttribute('data-quote')); openLead(pq ? pq.name : '', 'Nhận báo giá sản phẩm');
      } else if (t.hasAttribute('data-lead')) {
        openLead(t.getAttribute('data-lead') || '', t.getAttribute('data-title') || '');
      } else if (t.hasAttribute('data-top')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (t.hasAttribute('data-menu')) {
        $('#nav-links').classList.toggle('open');
      } else if (t.hasAttribute('data-catbtn')) {
        t.parentNode.classList.toggle('open');
      }
    });

    // Hiệu ứng nghiêng 3D (3D Spatial Tilt & Specular Glare) + Hover Quick-View Popup thông số & khuyến mại
    if (window.matchMedia('(hover:hover)').matches) {
      var qhc = document.createElement('div');
      qhc.id = 'ql-hover-card';
      qhc.setAttribute('aria-hidden', 'true');
      document.body.appendChild(qhc);
      var lastHoverPid = '';

      function buildQuickHoverHTML(p) {
        var stInfo = getStatusInfo(p);
        var listPrice = p.listPrice || p.oldPrice || 0;
        var specsSrc = [];
        if (Array.isArray(p.short) && p.short.length) specsSrc = p.short.slice(0, 6);
        else if (Array.isArray(p.specs) && p.specs.length) {
          specsSrc = p.specs.slice(0, 6).map(function (s) {
            return Array.isArray(s) ? (s[0] + ': ' + s[1]) : String(s);
          });
        } else if (typeof p.specs === 'string' && p.specs.trim()) {
          specsSrc = p.specs.split(/\r?\n/).filter(Boolean).slice(0, 6);
        }
        if (!specsSrc.length && p.description) specsSrc = [p.description.slice(0, 140)];
        var promos = getProductPromos(p).slice(0, 4);

        return '<div class="qhc-head">' + esc(p.name) + '</div>' +
          '<div class="qhc-body">' +
            (listPrice > 0 && p.price > 0 && listPrice > p.price ? '<div class="qhc-row"><span>Giá niêm yết:</span><span style="text-decoration:line-through;color:#94A3B8">' + money(listPrice) + '</span></div>' : '') +
            '<div class="qhc-row">' +
              '<span>' + (p.price && stInfo.label !== 'Liên hệ' ? 'Giá khuyến mãi:' : 'Giá bán:') + '</span>' +
              '<span style="display:flex;align-items:center;gap:6px">' +
                '<span class="qhc-price">' + (!p.price || stInfo.label === 'Liên hệ' ? 'Liên hệ báo giá' : money(p.price)) + '</span>' +
                (p.price && stInfo.label !== 'Liên hệ' ? '<span class="qhc-vat">Đã có VAT</span>' : '') +
              '</span>' +
            '</div>' +
            '<div class="qhc-meta">' +
              '<span><i class="fa fa-shield" style="color:var(--red)"></i> Bảo hành: <b>12 Tháng</b></span>' +
              '<span>Kho hàng: <b class="pstock ' + stInfo.cls + '"><i class="fa ' + stInfo.icon + '"></i> ' + esc(stInfo.label) + '</b></span>' +
            '</div>' +
            (specsSrc.length ? '<div class="qhc-sec"><div class="qhc-title"><i class="fa fa-list-ul"></i> Mô tả tóm tắt</div><ul class="qhc-list">' + specsSrc.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' : '') +
            '<div class="qhc-promo"><div class="qhc-title"><i class="fa fa-gift"></i> Khuyến mại</div><ul class="qhc-list">' + promos.map(function (pr) { return '<li>' + esc(pr) + '</li>'; }).join('') + '</ul></div>' +
          '</div>';
      }

      function positionQuickCard(cardEl) {
        var r = cardEl.getBoundingClientRect();
        var w = qhc.offsetWidth || 350;
        var h = qhc.offsetHeight || 300;
        var left = r.right + 12;
        if (left + w > window.innerWidth - 10) left = r.left - w - 12;
        if (left < 10) left = Math.max(10, Math.min(window.innerWidth - w - 10, r.left + 20));
        var top = r.top;
        if (top + h > window.innerHeight - 10) top = Math.max(10, window.innerHeight - h - 10);
        if (top < 10) top = 10;
        qhc.style.left = Math.round(left) + 'px';
        qhc.style.top = Math.round(top) + 'px';
      }

      document.addEventListener('mousemove', function (e) {
        var c = e.target.closest && e.target.closest('.pcard');
        if (!c) {
          if (lastHoverPid) { lastHoverPid = ''; qhc.classList.remove('show'); }
          return;
        }
        var pid = c.getAttribute('data-pid');
        if (pid) {
          if (pid !== lastHoverPid) {
            var prod = byId(pid);
            if (prod) {
              lastHoverPid = pid;
              qhc.innerHTML = buildQuickHoverHTML(prod);
              positionQuickCard(c);
              qhc.classList.add('show');
            }
          } else {
            positionQuickCard(c);
          }
        }
      });
      document.addEventListener('mouseout', function (e) {
        var c = e.target.closest && e.target.closest('.pcard');
        if (c && !c.contains(e.relatedTarget)) {
          lastHoverPid = '';
          qhc.classList.remove('show');
        }
      });
      window.addEventListener('scroll', function () {
        if (lastHoverPid) { lastHoverPid = ''; qhc.classList.remove('show'); }
      }, { passive: true });
    }
  }

  /* ---------- Tin tức & Kiến thức liên quan ---------- */
  var NEWS_ITEMS = [
    {
      id: 0,
      tag: 'Tư vấn chọn máy',
      title: 'So sánh Canon LBP6030 và Canon LBP6030w: Khác nhau điểm gì?',
      summary: 'Cùng tốc độ 18 trang/phút và hộp mực 325, bản 6030w bổ sung Wi-Fi không dây tiện in từ điện thoại & laptop nhiều người dùng.',
      img: 'img/products/QL011-33389e.png',
      date: 'Cập nhật 2026',
      content: 'Cả hai model Canon LBP6030 và Canon LBP6030w đều sử dụng hộp mực Cartridge 325 (~1.600 trang), tốc độ 18 trang/phút A4 và độ phân giải 600x600 dpi. Điểm khác biệt cốt lõi là Canon LBP6030 chỉ kết nối qua cáp USB 2.0 cho 1 máy tính cố định, trong khi Canon LBP6030w tích hợp sẵn Wi-Fi 802.11b/g/n và nút WPS giúp cả văn phòng 5–15 người có thể in chung không dây từ laptop và smartphone.'
    },
    {
      id: 1,
      tag: 'Giải pháp tiết kiệm',
      title: 'Nên mua hay thuê máy photocopy cho doanh nghiệp vừa và nhỏ?',
      summary: 'Phân tích bài toán chi phí đầu tư, mực in, linh kiện hao mòn và kỹ thuật bảo trì trong 36 tháng vận hành thực tế.',
      img: 'img/site/hero-cutout-canon.png',
      date: 'Kinh nghiệm B2B',
      content: 'Nếu doanh nghiệp in từ 3.000 đến 15.000 bản/tháng và chưa muốn bỏ 35–80 triệu đồng vốn ban đầu, gói thuê máy photocopy từ 650.000đ – 1.200.000đ/tháng tại Quảng Lợi giúp tiết kiệm 40–60% tổng chi phí sở hữu vì đã bao gồm 100% mực in, trống (drum), cụm sấy và kỹ sư sửa chữa tận nơi trong 2 giờ.'
    },
    {
      id: 2,
      tag: 'Bảo quản thiết bị',
      title: 'Cách chống kẹt giấy và bảo vệ máy photocopy mùa nồm ẩm miền Bắc',
      summary: 'Độ ẩm trên 75% khiến giấy in hút ẩm gây kẹt khay và mờ bản in. Kết hợp máy hút ẩm Kosmen giúp tăng tuổi thọ linh kiện.',
      img: 'img/site/hero-cutout-office.png',
      date: 'Kỹ thuật Quảng Lợi',
      content: 'Vào mùa nồm ẩm tại Hà Nội, giấy A4/A3 dễ bị cong mép dẫn đến kẹt giấy liên tục ở cụm sấy máy photocopy. Kỹ sư Quảng Lợi khuyến nghị giữ độ ẩm phòng máy ở mức 45–55% bằng máy hút ẩm chuyên dụng (Kosmen / FujiE) và cất giữ gram giấy trong tủ kín trước khi nạp vào khay.'
    },
    {
      id: 3,
      tag: 'Hồ sơ & Pháp lý',
      title: 'Quy trình cung cấp thiết bị có CO, CQ và hóa đơn VAT cho cơ quan Nhà nước',
      summary: 'Quảng Lợi hỗ trợ trọn gói hồ sơ năng lực, chứng nhận xuất xứ CO, chất lượng CQ và nghiệm thu bàn giao tận nơi.',
      img: 'img/site/hero-cutout-copiers.png',
      date: 'Dự án & Thầu',
      content: 'Với hơn 22 năm kinh nghiệm (từ 2002) cung cấp cho Bộ Tài Chính, Bộ KH&ĐT, Viện Dầu Khí và các UBND tỉnh/huyện, Công ty Quảng Lợi cam kết cung cấp đầy đủ giấy chứng nhận đại lý ủy quyền, CO/CQ bản sao y, hóa đơn GTGT điện tử và biên bản bàn giao hướng dẫn sử dụng chuẩn quy định.'
    }
  ];
  if (Array.isArray(SITE_CMS.newsItems) && SITE_CMS.newsItems.length) {
    NEWS_ITEMS = SITE_CMS.newsItems.map(function (it, idx) {
      return {
        id: idx,
        tag: it.tag || 'Tin tức Quảng Lợi',
        title: it.title || '',
        summary: it.summary || '',
        img: it.img || 'img/site/logo.png',
        date: it.date || 'Cập nhật 2026',
        content: it.content || it.summary || ''
      };
    });
  }
  function openNewsArticle(idx) {
    var art = NEWS_ITEMS[idx]; if (!art) return;
    var m = $('#news-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'news-modal'; m.className = 'modal'; document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) m.classList.remove('open'); });
    }
    m.innerHTML =
      '<div class="modal-card" style="max-width:620px">' +
        '<div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
          '<h3>' + esc(art.tag) + '</h3><p>' + esc(art.date) + ' · Quảng Lợi E-Commerce</p></div>' +
        '<div class="modal-body">' +
          '<h2 style="font-size:18px;color:#0F172A;margin-bottom:10px;line-height:1.4">' + esc(art.title) + '</h2>' +
          '<img src="' + esc(resolveImg(art.img)) + '" alt="" style="max-height:190px;margin:0 auto 14px;object-fit:contain">' +
          '<p style="line-height:1.7;color:#334155;font-size:14px">' + esc(art.content) + '</p>' +
          '<div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-red" data-lead="' + esc(art.title) + '" data-title="Tư vấn chi tiết"><i class="fa fa-phone"></i> Nhận tư vấn từ kỹ sư</button>' +
            (idx === 0 ? '<button type="button" class="btn btn-line" data-open-compare="QL010,QL011"><i class="fa fa-balance-scale"></i> Mở bảng so sánh Canon 6030 vs 6030w</button>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
    m.classList.add('open');
  }
  /* ---------- Khuyến mại sản phẩm, Catalog & Vinh danh ---------- */
  function getProductPromos(p) {
    if (p && p.promoText) {
      var arr = Array.isArray(p.promoText) ? p.promoText : String(p.promoText).split(/\r?\n/);
      arr = arr.map(function (s) { return s.trim(); }).filter(Boolean);
      if (arr.length) return arr;
    }
    var cat = p ? p.category : '';
    if (cat === 'may-photocopy' || cat === 'may-in') {
      return [
        'Giảm ngay 3-5% vật tư mực in chính hãng khi mua kèm máy',
        'Miễn phí giao hàng, lắp đặt & cài đặt in/scan mạng nội thành Hà Nội',
        'Tặng gói bảo trì định kỳ & hỗ trợ kỹ thuật tận nơi trong 12 tháng',
        'Đầy đủ CO/CQ chứng nhận xuất xứ, chất lượng & hóa đơn GTGT (VAT)'
      ];
    }
    if (cat === 'may-hut-am') {
      return [
        'Tặng gói lắp đặt & hướng dẫn vận hành an toàn tại kho xưởng/văn phòng',
        'Miễn phí vận chuyển nhanh nội thành Hà Nội trong ngày',
        'Bảo hành chính hãng 12 tháng, đầy đủ chứng từ CO/CQ & VAT'
      ];
    }
    return [
      'Miễn phí giao hàng & lắp đặt tận nơi nội thành Hà Nội',
      'Hỗ trợ kỹ thuật cài đặt & bảo hành chính hãng 12 tháng',
      'Cam kết hàng chính hãng 100%, đầy đủ CO/CQ & hóa đơn GTGT (VAT)'
    ];
  }

  /* Tải Catalog trực tiếp (không yêu cầu nhập họ tên / số điện thoại) */
  function deliverCatalog(p) {
    var u = String(p.catalogUrl || '').trim();
    if (!u) { openCatalogSheet(p); return; }
    var fname = p.catalogName || ((norm(p.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'catalog') + '.pdf');
    function dl(href) {
      var a = document.createElement('a');
      a.href = href; a.download = fname; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    }
    if (/^data:/i.test(u)) { dl(u); toast('Đang tải catalog về máy...'); return; }
    var gd = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{15,})/);
    if (gd) { window.open('https://drive.google.com/uc?export=download&id=' + gd[1], '_blank', 'noopener'); return; }
    if (/^https?:/i.test(u)) { window.open(u, '_blank', 'noopener'); return; }
    dl(ROOT + u.replace(/^(\.\.\/)+/, ''));
    toast('Đang tải catalog về máy...');
  }

  function openCatalogSheet(p) {
    if (!p) return;
    var w = window.open('', '_blank', 'width=920,height=780');
    if (!w) return toast('Trình duyệt đang chặn cửa sổ bật lên, vui lòng cho phép để tải Catalog', true);
    var stInfo = getStatusInfo(p);
    var listPrice = p.listPrice || p.oldPrice || 0;
    var specRows = '';
    if (Array.isArray(p.specItems) && p.specItems.length) {
      specRows = p.specItems.map(function (it) {
        if (!it) return '';
        if (it.type === 'group') return it.label ? '<tr><td colspan="2" style="background:#E2E8F0;font-weight:700">' + esc(it.label) + '</td></tr>' : '';
        var lbl = String(it.label || '').trim();
        var val = it.valueHtml ? sanitizeRichHTML(it.valueHtml).html : esc(it.valueText || '').replace(/\n/g, '<br>');
        return lbl ? '<tr><th>' + esc(lbl) + '</th><td>' + val + '</td></tr>' : '<tr><td colspan="2">' + val + '</td></tr>';
      }).join('');
    } else if (Array.isArray(p.specs) && p.specs.length) {
      specRows = p.specs.map(function (s) {
        if (Array.isArray(s)) return '<tr><th>' + esc(s[0]) + '</th><td>' + esc(s[1]) + '</td></tr>';
        var parts = String(s).split(':');
        return parts.length > 1
          ? '<tr><th>' + esc(parts[0]) + '</th><td>' + esc(parts.slice(1).join(':')) + '</td></tr>'
          : '<tr><td colspan="2">' + esc(s) + '</td></tr>';
      }).join('');
    } else if (typeof p.specs === 'string' && p.specs.trim()) {
      specRows = p.specs.split(/\r?\n/).filter(Boolean).map(function (line) {
        var parts = line.split(':');
        return parts.length > 1
          ? '<tr><th>' + esc(parts[0]) + '</th><td>' + esc(parts.slice(1).join(':')) + '</td></tr>'
          : '<tr><td colspan="2">' + esc(line) + '</td></tr>';
      }).join('');
    } else {
      specRows = '<tr><th>Thông số nổi bật</th><td>' + esc(specLine(p)) + '</td></tr>';
    }
    var promos = getProductPromos(p);
    var imgAbs = new URL(resolveImg(p.image), location.href).href;
    var logoAbs = new URL(ROOT + 'img/site/logo.png', location.href).href;
    var html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Catalog - ' + esc(p.name) + '</title>' +
      '<style>body{font-family:Arial,Helvetica,sans-serif;color:#1E293B;margin:0;padding:24px;background:#F1F5F9}' +
      '.sheet{max-width:820px;margin:0 auto;background:#fff;padding:28px 34px;border-radius:10px;box-shadow:0 8px 28px rgba(15,23,42,.12)}' +
      '.hd{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #DA251D;padding-bottom:14px;margin-bottom:18px;gap:16px}' +
      '.hd img{height:52px}.hd-info{text-align:right;font-size:12px;line-height:1.5;color:#475569}' +
      '.hd-info b{color:#0F172A;font-size:13.5px;display:block}' +
      '.hero{display:grid;grid-template-columns:250px 1fr;gap:22px;align-items:center;margin-bottom:18px}' +
      '.hero img{width:100%;max-height:220px;object-fit:contain;border:1px solid #E2E8F0;border-radius:8px;padding:10px;background:#fff}' +
      'h1{font-size:21px;color:#0F172A;margin:0 0 8px}.meta{font-size:13px;color:#475569;margin-bottom:10px}' +
      '.price-box{background:#FFF5F5;border:1px solid #FECACA;padding:10px 14px;border-radius:8px;margin-bottom:10px}' +
      '.price-box b{color:#DA251D;font-size:20px}' +
      'h2{font-size:15px;color:#DA251D;border-bottom:1px solid #E2E8F0;padding-bottom:6px;margin:18px 0 10px;text-transform:uppercase}' +
      'table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #CBD5E1;padding:8px 10px;text-align:left}' +
      'th{width:34%;background:#F8FAFC;color:#0F172A}ul{margin:6px 0;padding-left:20px;font-size:13px;line-height:1.6}' +
      '.bar{display:flex;justify-content:flex-end;gap:10px;max-width:820px;margin:0 auto 12px}' +
      '.btn{padding:9px 18px;border:0;border-radius:6px;font-weight:700;cursor:pointer;font-size:13px}' +
      '.btn-p{background:#DA251D;color:#fff}.btn-c{background:#fff;border:1px solid #CBD5E1;color:#334155}' +
      '@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;padding:10px}.bar{display:none}}</style></head><body>' +
      '<div class="bar"><button class="btn btn-p" id="ql-print-btn">In / Lưu PDF Catalog</button><button class="btn btn-c" id="ql-close-btn">Đóng</button></div>' +
      '<div class="sheet">' +
        '<div class="hd"><img src="' + logoAbs + '" alt="Quảng Lợi"><div class="hd-info"><b>CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI</b>MST: 0101292334 · Trụ sở: C11, Lô 9, KĐT Định Công, Hà Nội<br>Hotline: ' + CFG.hotline + ' · ' + CFG.hotline2 + ' · ' + CFG.hotline3 + ' · ' + CFG.hotline4 + ' · Website: www.quangloi.com.vn</div></div>' +
        '<div class="hero"><img src="' + imgAbs + '" alt="' + esc(p.name) + '"><div>' +
          '<h1>' + esc(p.name) + '</h1>' +
          '<div class="meta">Mã SP: <b>' + esc(p.id) + '</b> · Thương hiệu: <b>' + esc(p.brand || 'Chính hãng') + '</b> · Tình trạng: <b>' + esc(stInfo.label) + '</b> · Bảo hành: <b>12 Tháng</b></div>' +
          '<div class="price-box">' + (listPrice > 0 ? '<div style="font-size:12px;color:#64748B">Giá niêm yết: <del>' + money(listPrice) + '</del></div>' : '') + '<b>' + (!p.price || stInfo.label === 'Liên hệ' ? 'Liên hệ báo giá dự án' : 'Giá bán: ' + money(p.price)) + '</b> <span style="font-size:12px;color:#059669">(Hỗ trợ xuất hóa đơn VAT & CO/CQ)</span></div>' +
        '</div></div>' +
        '<h2>Thông Số Kỹ Thuật Chi Tiết</h2><table><tbody>' + specRows + '</tbody></table>' +
        '<h2>Ưu Đãi & Chính Sách Quảng Lợi</h2><ul>' + promos.map(function (pr) { return '<li>' + esc(pr) + '</li>'; }).join('') + '</ul>' +
      '</div></body></html>';
    w.document.open();
    w.document.write(html);
    w.document.close();
    // Gắn sự kiện bằng JS (CSP chặn onclick="..." nội tuyến)
    var pb = w.document.getElementById('ql-print-btn'); if (pb) pb.addEventListener('click', function () { w.print(); });
    var cb = w.document.getElementById('ql-close-btn'); if (cb) cb.addEventListener('click', function () { w.close(); });
  }

  var AWARDS_DATA = [
    { year: '2026', title: 'Chứng nhận Đại lý Ủy quyền FUJIFILM Business Innovation 2026', org: 'FUJIFILM Business Innovation Việt Nam (01/01/2026 – 31/12/2026)', img: 'img/awards/giay-chung-nhan-fujifilm-2026.jpg' },
    { year: '2026', title: 'Chứng nhận Đại lý Phân phối Ủy quyền KOSMEN', org: 'Công ty Cổ phần Kosmen Việt Nam (Vô thời hạn)', img: 'img/awards/chung-nhan-dai-ly-kosmen.jpg' },
    { year: '2025', title: 'Cúp Giải Vàng FUJIFILM FY25 – Đại lý Doanh số Xuất sắc', org: 'Connected for Growth · FUJIFILM Business Innovation Vietnam', img: 'img/awards/cup-giai-vang-fujifilm-fy25.jpg' },
    { year: '2024', title: 'Cúp Giải Vàng FUJIFILM LH24 – Race for Growth', org: 'Together We Lead · FUJIFILM Business Innovation', img: 'img/awards/z6741005066544_bc6957264bc2a9587cb9b94f6c13fcc7.jpg' },
    { year: '2017', title: 'Top 10 Thương Hiệu Tin Cậy, Sản Phẩm Chất Lượng, Dịch Vụ Tận Tâm', org: 'Trung tâm Chống hàng giả & Câu lạc bộ Doanh nhân Đất Việt', img: 'img/awards/chung-nhan.jpg' },
    { year: '2017', title: 'Cúp Vàng Vinh Danh Thương Hiệu Tin Cậy 2017', org: 'Giải thưởng Thương hiệu Tin Cậy Quốc gia', img: 'img/awards/vinh-danh.jpg' },
    { year: '2015', title: 'Top 100 Giải Thưởng Thương Hiệu Vàng Thăng Long Lần III', org: 'Hiệp hội Doanh nghiệp & Bảo vệ Người tiêu dùng Hà Nội', img: 'img/awards/giai-thuong-thuong-hieu-vang.jpg' },
    { year: '2015', title: 'Bảng Vàng & Lễ Trao Giải Thương Hiệu Vàng Thăng Long', org: 'Vinh danh doanh nghiệp tiêu biểu Thủ đô 2015', img: 'img/awards/thuong-hieu-vang.jpg' },
    { year: '2013', title: 'Cúp Ngôi Sao Pha Lê Canon – Xuất Sắc Ngành Hàng Copier', org: 'Hội nghị Đại lý Canon Toàn quốc 2013', img: 'img/awards/cup2013.jpg' },
    { year: '2013', title: 'Chứng nhận Đại Lý Bạc Canon – Công ty Quảng Lợi 2013', org: 'Canon Marketing Vietnam · Công ty TNHH TM & DV Quảng Lợi', img: 'img/awards/dai-ly-bac.jpg' },
    { year: '2012', title: 'Đại Lý Bán Hàng Xuất Sắc Nhất Miền Bắc – Máy Photocopy Canon', org: 'Công ty TNHH TM & DV Quảng Lợi – Tổng đại lý Canon tại miền Bắc', img: 'img/awards/le-bao-minh.png' },
    { year: '2010', title: 'Giải Nhì Kinh Doanh Máy Photocopy Bảng A – Canon Singapore', org: 'Canon Singapore Pte. Ltd. · Lễ vinh danh đối tác', img: 'img/awards/doat-giai-nhi.jpg' }
  ];

  function openAwardLightbox(idx) {
    var aw = AWARDS_DATA[idx];
    if (!aw) return;
    var m = $('#award-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'award-modal'; m.className = 'modal'; document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) m.classList.remove('open'); });
    }
    m.innerHTML =
      '<div class="modal-card" style="max-width:680px">' +
        '<div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
          '<h3>Vinh Danh Quảng Lợi · ' + esc(aw.year) + '</h3><p>' + esc(aw.org) + '</p></div>' +
        '<div class="modal-body" style="text-align:center">' +
          '<img class="aw-lightbox-img" src="' + esc(resolveImg(aw.img)) + '" alt="' + esc(aw.title) + '">' +
          '<h4 style="font-size:16px;color:#0F172A;margin-top:12px">' + esc(aw.title) + '</h4>' +
        '</div>' +
      '</div>';
    m.classList.add('open');
  }

  function renderAwardsGallery() {
    var html =
      '<div class="awards-showcase">' +
        '<div class="awards-sh-head">' +
          '<h3><i class="fa fa-trophy"></i> Vinh Danh, Cúp Vàng & Chứng Nhận Ủy Quyền Chính Hãng</h3>' +
          '<span class="awards-sh-sub">Nhấn vào từng chứng nhận hoặc cúp vinh danh để phóng to xem chi tiết</span>' +
        '</div>' +
        '<div class="awards-photo-grid">' +
          AWARDS_DATA.map(function (aw, idx) {
            return '<button type="button" class="aw-photo-card" data-award-idx="' + idx + '" title="' + esc(aw.title) + '">' +
              '<div class="aw-photo-wrap">' +
                '<span class="aw-year-badge">' + esc(aw.year) + '</span>' +
                '<img loading="lazy" src="' + esc(resolveImg(aw.img)) + '" alt="' + esc(aw.title) + '">' +
              '</div>' +
              '<div class="aw-photo-body">' +
                '<div class="aw-photo-title">' + esc(aw.title) + '</div>' +
                '<div class="aw-photo-org">' + esc(aw.org) + '</div>' +
              '</div>' +
            '</button>';
          }).join('') +
        '</div>' +
      '</div>';
    var h1 = $('#home-awards-gallery'); if (h1) h1.innerHTML = html;
    var h2 = $('#about-awards-gallery'); if (h2) h2.innerHTML = html;
  }

  function syncNewsItemsFromCms() {
    if (Array.isArray(SITE_CMS.newsItems) && SITE_CMS.newsItems.length) {
      NEWS_ITEMS = SITE_CMS.newsItems.map(function (it, idx) {
        return {
          id: idx,
          tag: it.tag || 'Tin tức Quảng Lợi',
          title: it.title || '',
          summary: it.summary || '',
          img: it.img || 'img/site/logo.png',
          date: it.date || 'Cập nhật 2026',
          content: it.content || it.summary || ''
        };
      });
    }
  }
  function renderNews() {
    syncNewsItemsFromCms();
    var box = $('#home-news'); if (!box) return;
    box.innerHTML = NEWS_ITEMS.map(function (n) {
      return '<article class="news-card" data-news-id="' + n.id + '">' +
        '<div class="news-thumb"><span class="news-tag">' + esc(n.tag) + '</span><img loading="lazy" src="' + esc(resolveImg(n.img)) + '" alt="' + esc(n.title) + '"></div>' +
        '<div class="news-body">' +
          '<h3>' + esc(n.title) + '</h3>' +
          '<p>' + esc(n.summary) + '</p>' +
          '<div class="news-meta">' + esc(n.date) + ' · Đọc tiếp »</div>' +
        '</div>' +
      '</article>';
    }).join('');
    box.scrollLeft = 0;

    var prevBtns = [$('#news-prev'), $('#news-side-prev')].filter(Boolean);
    var nextBtns = [$('#news-next'), $('#news-side-next')].filter(Boolean);
    function updateNewsArrows() {
      var maxScroll = Math.max(0, box.scrollWidth - box.clientWidth - 4);
      var atStart = box.scrollLeft <= 4;
      var atEnd = box.scrollLeft >= maxScroll || maxScroll <= 2;
      prevBtns.forEach(function (b) { b.disabled = atStart; });
      nextBtns.forEach(function (b) { b.disabled = atEnd; });
    }
    function scrollNews(dir) {
      var card = box.querySelector('.news-card');
      var step = card ? (card.offsetWidth + 16) : 300;
      box.scrollBy({ left: dir * step, behavior: 'smooth' });
      setTimeout(updateNewsArrows, 340);
    }
    if (!box.dataset.carouselBound) {
      box.dataset.carouselBound = '1';
      prevBtns.forEach(function (b) { b.addEventListener('click', function () { scrollNews(-1); }); });
      nextBtns.forEach(function (b) { b.addEventListener('click', function () { scrollNews(1); }); });
      box.addEventListener('scroll', updateNewsArrows, { passive: true });
      window.addEventListener('resize', updateNewsArrows);
    }
    setTimeout(updateNewsArrows, 60);
  }
  function renderVisitorCounter() {
    var el = $('#ql-visitor-counter'); if (!el) return;
    var a = Analytics.get(), tk = todayKey();
    var todayPv = (a.daily && a.daily[tk]) ? a.daily[tk].pv : 1;
    var onlineCount = 14 + (new Date().getMinutes() % 9) + (a.sessions % 5);
    el.innerHTML =
      '<div class="fc-inner">' +
        '<div><i class="fa fa-bar-chart" style="color:#FDE047"></i> <strong>Thống kê truy cập hệ thống Quảng Lợi</strong></div>' +
        '<div class="fc-stats">' +
          '<span class="fc-pill"><span class="fc-dot"></span> Đang truy cập: <b>' + onlineCount + '</b></span>' +
          '<span class="fc-pill"><i class="fa fa-calendar-check-o" style="color:#38BDF8"></i> Hôm nay: <b>' + Number(todayPv).toLocaleString('vi-VN') + '</b> lượt</span>' +
          '<span class="fc-pill"><i class="fa fa-users" style="color:#FDE047"></i> Tổng lượt truy cập: <b>' + Number(a.pageviews || 1250).toLocaleString('vi-VN') + '</b></span>' +
        '</div>' +
      '</div>';
  }

  /* ---------- Trang chủ ---------- */
  function initHome() {
    var cl = $('#home-catlist'); if (cl) cl.innerHTML = catListHTML();
    var stg = jget('ql_settings', null);
    if (stg) {
      if (stg.svcBanner1 && $('#svc-banner-1')) $('#svc-banner-1').src = resolveImg(stg.svcBanner1);
      if (stg.svcBanner2 && $('#svc-banner-2')) $('#svc-banner-2').src = resolveImg(stg.svcBanner2);
      if (stg.svcBanner3 && $('#svc-banner-3')) $('#svc-banner-3').src = resolveImg(stg.svcBanner3);
      if (stg.svcBanner4 && $('#svc-banner-4')) $('#svc-banner-4').src = resolveImg(stg.svcBanner4);
    }
    // 1. Hydrate Hero Slides from Admin CMS (supports full-image banner 1200x430 & 3D cutout slide)
    var slRoot = $('#hero-3d-slider');
    if (slRoot && Array.isArray(SITE_CMS.heroSlides) && SITE_CMS.heroSlides.length) {
      var slidesWrap = $('.slides', slRoot);
      if (slidesWrap) {
        slidesWrap.innerHTML = SITE_CMS.heroSlides.map(function (s, idx) {
          var actCls = idx === 0 ? ' active' : '';
          var href = safeLink(s.link || 'pages/products.html?cat=may-photocopy', 'pages/products.html?cat=may-photocopy');
          if (s.mode === 'full' && s.image) {
            return '<div class="hero-slide hs-full-banner' + actCls + '">' +
              '<a class="hs-full-link" href="' + esc(href) + '" title="' + esc(s.title || 'Banner Quảng Lợi') + '">' +
                '<img class="hs-full-img" src="' + esc(resolveImg(s.image)) + '" alt="' + esc(s.title || 'Banner Quảng Lợi') + '">' +
              '</a></div>';
          }
          var perks = Array.isArray(s.perks) ? s.perks : String(s.perks || '').split(/\r?\n/).filter(Boolean);
          return '<div class="hero-slide' + actCls + '">' +
            '<div class="hs-info">' +
              (s.badge ? '<span class="hs-badge"><i class="fa fa-trophy"></i> ' + esc(s.badge) + '</span>' : '') +
              '<h2 class="hs-title">' + esc(s.title || '') + (s.highlight ? ' <span>' + esc(s.highlight) + '</span>' : '') + (s.titleSuffix ? ' ' + esc(s.titleSuffix) : '') + '</h2>' +
              (s.desc ? '<p class="hs-desc">' + esc(s.desc) + '</p>' : '') +
              (perks.length ? '<div class="hs-perks">' + perks.map(function (pk) { return '<span><i class="fa fa-check-circle"></i> ' + esc(pk) + '</span>'; }).join('') + '</div>' : '') +
              '<div class="hs-cta">' +
                '<a class="btn btn-red btn-lg" href="' + esc(href) + '"><i class="fa fa-th-large"></i> ' + esc(s.ctaText || 'Xem chi tiết') + '</a>' +
                '<button class="btn btn-hero-ghost btn-lg" data-lead="' + esc(s.title || 'Tư vấn báo giá') + '" data-title="Nhận báo giá ưu đãi đại lý"><i class="fa fa-file-text-o"></i> ' + esc(s.cta2Text || 'Nhận báo giá') + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="hs-visual">' +
              '<div class="hs-orb hs-orb-1"></div><div class="hs-orb hs-orb-2"></div>' +
              '<a class="hs-stage-3d" href="' + esc(href) + '" title="' + esc(s.title || '') + '">' +
                '<img class="hs-cutout-img" src="' + esc(resolveImg(s.image || 'img/site/hero-cutout-copiers.png')) + '" alt="' + esc(s.title || '') + '">' +
                '<div class="hs-podium"></div>' +
                (s.captionTitle ? '<div class="hs-caption-pill"><strong>' + esc(s.captionTitle) + '</strong><span>' + esc(s.captionSub || '') + '</span></div>' : '') +
              '</a>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

    // 2. Hydrate Chương trình Khuyến mại from Admin CMS (hỗ trợ cả Ảnh Banner Toàn Phần & Thẻ Chữ + Ảnh)
    var promoWrap = $('#home-promo-banners');
    if (promoWrap && Array.isArray(SITE_CMS.promoBanners) && SITE_CMS.promoBanners.length) {
      promoWrap.innerHTML = SITE_CMS.promoBanners.map(function (pb) {
        var href = safeLink(pb.link || 'pages/products.html?cat=may-photocopy', 'pages/products.html?cat=may-photocopy');
        var slugAttr = pb.slug ? ' data-slug="' + esc(pb.slug) + '"' : '';
        if (pb.mode === 'full' && pb.image) {
          return '<a class="promo-card promo-card-full"' + slugAttr + ' href="' + esc(href) + '" title="' + esc(pb.title || 'Chương trình khuyến mại Quảng Lợi') + '">' +
            '<img class="promo-full-img" loading="lazy" src="' + esc(resolveImg(pb.image)) + '" alt="' + esc(pb.title || 'Khuyến mại Quảng Lợi') + '">' +
          '</a>';
        }
        var themeCls = pb.theme === 'navy' ? 'promo-theme-navy' : (pb.theme === 'dark' ? 'promo-theme-dark' : 'promo-theme-red');
        return '<a class="promo-card ' + themeCls + '"' + slugAttr + ' href="' + esc(href) + '">' +
          '<div class="promo-glow"></div>' +
          '<div class="promo-info">' +
            '<span class="promo-tag">' + esc(pb.tag || 'Khuyến mại') + '</span>' +
            '<h3>' + esc(pb.title || '') + '</h3>' +
            '<p>' + esc(pb.desc || '') + '</p>' +
            '<span class="promo-cta">' + esc(pb.cta || 'Xem ưu đãi') + ' <i class="fa fa-arrow-right"></i></span>' +
          '</div>' +
          '<div class="promo-img-wrap"><img loading="lazy" src="' + esc(resolveImg(pb.image || 'img/site/hero-cutout-canon.png')) + '" alt="' + esc(pb.title || '') + '"></div>' +
        '</a>';
      }).join('');
    }

    // 3. Hydrate Video Thực Tế (YouTube link OR Local video uploaded from PC via IndexedDB / direct mp4)
    var videoWrap = $('#home-videos');
    if (videoWrap && Array.isArray(SITE_CMS.videos) && SITE_CMS.videos.length) {
      videoWrap.innerHTML = SITE_CMS.videos.map(function (v, idx) {
        var mediaHtml = '';
        if (v.sourceType === 'local' && v.mediaId) {
          mediaHtml = '<video id="cms-vid-' + idx + '" controls playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>';
        } else if (v.sourceType === 'mp4' && v.url) {
          mediaHtml = '<video controls playsinline preload="metadata" src="' + esc(v.url) + '" style="width:100%;height:100%;object-fit:cover"></video>';
        } else {
          var ytId = parseYoutubeId(v.url || v.youtubeId) || 'm-Mk58r3yEU';
          mediaHtml = '<iframe loading="lazy" src="https://www.youtube.com/embed/' + esc(ytId) + '?rel=0" title="' + esc(v.title || 'Video Quảng Lợi') + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
        }
        return '<div class="vcard"><div class="vframe">' + mediaHtml + '</div>' +
          '<div class="vbody"><div class="vtitle">' + esc(v.title || 'Video Quảng Lợi') + '</div>' +
          '<div class="vsub">' + esc(v.sub || '') + '</div></div></div>';
      }).join('');
      SITE_CMS.videos.forEach(function (v, idx) {
        if (v.sourceType === 'local' && v.mediaId) {
          loadCmsVideoBlob(v.mediaId, function (blobUrl) {
            var vel = $('#cms-vid-' + idx);
            if (vel && blobUrl) vel.src = blobUrl;
          });
        }
      });
    }

    // Top Sản phẩm bán chạy nhất (cột phải Hero - có thể tùy chọn trong Admin)
    var topBox = $('#hero-top-bestsellers');
    if (topBox) {
      var topIds = (Array.isArray(SITE_CMS.bestsellerIds) && SITE_CMS.bestsellerIds.length)
        ? SITE_CMS.bestsellerIds
        : ['QL009', 'QL177', 'QL011', 'QL014'];
      var topList = topIds.map(byId).filter(Boolean);
      if (topList.length < 4) {
        topList = topList.concat(pricedFirst(P).filter(function (x) { return topList.indexOf(x) === -1; })).slice(0, 4);
      }
      topBox.innerHTML = topList.map(function (p, idx) {
        var actBtn = p.price
          ? '<button type="button" class="ht-btn" data-add="' + p.id + '"><i class="fa fa-cart-plus"></i> +Giỏ</button>'
          : '<button type="button" class="ht-btn" data-quote="' + p.id + '">Báo giá</button>';
        return '<div class="ht-item">' +
          '<span class="ht-rank">#' + (idx + 1) + '</span>' +
          '<a class="ht-thumb" href="' + plink(p) + '"><img loading="lazy" src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '"></a>' +
          '<div class="ht-body">' +
            '<a class="ht-name" href="' + plink(p) + '" title="' + esc(p.name) + '">' + esc(p.name) + '</a>' +
            '<div class="ht-foot">' +
              '<span class="ht-price">' + money(p.price) + '</span>' +
              actBtn +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    var qb = $('#home-qcat');
    if (qb) {
      qb.innerHTML = CATS.slice(0, 8).map(function (c) {
        var cnt = inCat(c.id).length;
        var href = c.id === 'cho-thue' ? 'pages/rental-service.html' : listLink(c.id);
        return '<a class="qcat" href="' + href + '"><span class="qi"><i class="fa ' + esc(c.icon || 'fa-folder') + '"></i></span><span>' + esc(c.name) + '</span><small>' + cnt + ' sản phẩm</small></a>';
      }).join('');
    }
    var sl = $('.slider'); if (sl) {
      var slides = $$('.hero-slide', sl), n = slides.length, i = 0, dots = $('.sl-dots', sl), thumbs = $$('.sl-thumb', sl);
      if (sl._qlTimer) clearInterval(sl._qlTimer);
      if (dots) dots.innerHTML = Array.apply(null, Array(n)).map(function (_, k) { return '<button aria-label="Slide ' + (k + 1) + '" data-k="' + k + '"></button>'; }).join('');
      sl._qlGo = function (k) {
        if (!n) return;
        i = (k + n) % n;
        slides.forEach(function (s, j) { s.classList.toggle('active', j === i); });
        if (dots) $$('button', dots).forEach(function (b, j) { b.className = j === i ? 'on' : ''; });
        thumbs.forEach(function (t, j) { t.classList.toggle('on', j === i); });
      };
      sl._qlNext = function () { return (i + 1) % Math.max(1, n); };
      sl._qlPrev = function () { return (i - 1 + Math.max(1, n)) % Math.max(1, n); };
      sl._qlPlay = function () {
        if (sl._qlTimer) clearInterval(sl._qlTimer);
        if (n > 1) sl._qlTimer = setInterval(function () { sl._qlGo(sl._qlNext()); }, 5500);
      };
      if (!sl._qlSliderBound) {
        sl._qlSliderBound = true;
        sl.addEventListener('click', function (e) {
          var th = e.target.closest('[data-k]');
          if (e.target.closest('.sl-prev')) { sl._qlGo(sl._qlPrev()); sl._qlPlay(); }
          else if (e.target.closest('.sl-next')) { sl._qlGo(sl._qlNext()); sl._qlPlay(); }
          else if (th) { sl._qlGo(+th.getAttribute('data-k')); sl._qlPlay(); }
        });
      }
      sl._qlGo(0); sl._qlPlay();
    }
    $$('[data-slug]').forEach(function (a) {
      var s = a.getAttribute('data-slug'), f = P.filter(function (p) { return (p.slug || '').indexOf(s) > -1; })[0];
      a.href = f ? plink(f) : listLink('may-photocopy');
    });
    var blocks = [
      { key: 'may-photocopy', t: 'Máy Photocopy Chính Hãng', icon: 'fa-files-o', cats: ['may-photocopy'], brandOrder: ['Canon', 'Fujifilm', 'Ricoh', 'Konica Minolta', 'Sharp', 'Kyocera'] },
      { key: 'may-in', t: 'Máy In Văn Phòng', icon: 'fa-print', cats: ['may-in'] },
      { key: 'may-scan', t: 'Máy Scan Tài Liệu', icon: 'fa-file-image-o', cats: ['may-scan'] },
      { key: 'may-huy', t: 'Máy Hủy Tài Liệu', icon: 'fa-scissors', cats: ['may-huy'] },
      { key: 'hut-am', t: 'Máy Hút Ẩm & Lọc Không Khí', icon: 'fa-tint', cats: ['hut-am'] },
      { key: 'ma-vach', t: 'Máy Quét Mã Vạch', icon: 'fa-barcode', cats: ['ma-vach'] },
      {
        key: 'vat-tu',
        t: 'Vật Tư – Linh Kiện Chính Hãng',
        icon: 'fa-cogs',
        cats: ['vat-tu-may-in', 'vat-tu-may-photo', 'vat-tu'],
        subTabs: [
          { id: 'vat-tu-may-in', label: 'Vật tư - Linh kiện Máy in' },
          { id: 'vat-tu-may-photo', label: 'Vật tư - Linh kiện Máy photo' }
        ]
      }
    ];
    var host = $('#home-blocks'); if (!host) return;
    host.innerHTML = blocks.map(function (b, i) {
      var list = P.filter(function (p) { return b.cats.indexOf(p.category) > -1; });
      if (!list.length) return '';
      var tabsHtml = '';
      if (b.subTabs) {
        tabsHtml = '<button class="on" data-subcat="">Tất cả</button>' +
          b.subTabs.map(function (st) {
            return '<button data-subcat="' + st.id + '">' + esc(st.label) + '</button>';
          }).join('');
      } else {
        var br = b.brandOrder
          ? b.brandOrder.map(function (name) { return { b: name }; })
          : brandsOf(list).filter(function (x) { return !/^xerox$/i.test(x.b); }).slice(0, 6);
        tabsHtml = '<button class="on" data-brand="">Nổi bật</button>' + br.map(function (x) { return '<button data-brand="' + esc(x.b) + '">' + esc(x.b) + '</button>'; }).join('');
      }
      return '<section class="section" data-b="' + i + '"><div class="sec-head"><h2 class="sec-title"><i class="fa ' + b.icon + '"></i> ' + esc(b.t) + '</h2>' +
        '<div class="sec-tabs">' + tabsHtml +
        '<a class="view-all" href="' + listLink(b.cats[0]) + '">Xem tất cả »</a></div></div><div class="sec-body"></div>' +
        '<div class="sec-more"><a class="btn-more" href="' + listLink(b.cats[0]) + '">Xem toàn bộ ' + list.length + ' sản phẩm ' + esc(b.t.toLowerCase()) + ' <i class="fa fa-angle-right"></i></a></div></section>';
    }).join('');
    function getHomeCols() {
      var w = window.innerWidth || 1440;
      if (w >= 1660) return 6;
      if (w > 1280) return 5;
      if (w > 900) return 4;
      if (w > 600) return 3;
      return 2;
    }
    function calcHomeSliceCount(total, cols) {
      var target = cols <= 2 ? 6 : cols * 2;
      if (total >= target) return target;
      if (total > cols) return Math.floor(total / cols) * cols;
      return total;
    }
    function fill(sec, brand, subcat) {
      var b = blocks[+sec.getAttribute('data-b')];
      sec.setAttribute('data-cur-brand', brand || '');
      sec.setAttribute('data-cur-subcat', subcat || '');
      var list = pricedFirst(P.filter(function (p) {
        if (subcat) return p.category === subcat;
        return b.cats.indexOf(p.category) > -1 && (!brand || (p.brand && p.brand.toLowerCase() === brand.toLowerCase()));
      }));
      // Nếu đang ở tab "Nổi bật" (hoặc "Tất cả" vật tư) và Admin đã ghim sản phẩm nổi bật -> đưa đúng thứ tự lên đầu
      if (!brand && !subcat && SITE_CMS && SITE_CMS.featuredByBlock && Array.isArray(SITE_CMS.featuredByBlock[b.key]) && SITE_CMS.featuredByBlock[b.key].length) {
        var pinnedIds = SITE_CMS.featuredByBlock[b.key];
        var byIdInBlock = {};
        list.forEach(function (item) { byIdInBlock[item.id] = item; });
        var pinnedItems = [];
        var seenPinned = {};
        pinnedIds.forEach(function (pid) {
          if (byIdInBlock[pid] && !seenPinned[pid]) {
            pinnedItems.push(byIdInBlock[pid]);
            seenPinned[pid] = true;
          }
        });
        if (pinnedItems.length) {
          list = pinnedItems.concat(list.filter(function (item) { return !seenPinned[item.id]; }));
        }
      }
      if (!list.length && brand) {
        $('.sec-body', sec).innerHTML = '<div class="empty"><i class="fa fa-print" style="color:#DA251D"></i><p>Các dòng máy <b>' + esc(brand) + '</b> chính hãng đang được cập nhật giá đại lý mới nhất.</p><br><button type="button" class="btn btn-red" data-lead="Báo giá thiết bị ' + esc(brand) + ' chính hãng" data-title="Nhận báo giá ' + esc(brand) + ' chính hãng"><i class="fa fa-file-text-o"></i> Nhận báo giá ' + esc(brand) + ' ngay</button></div>';
      } else {
        var cols = getHomeCols();
        var take = calcHomeSliceCount(list.length, cols);
        $('.sec-body', sec).innerHTML = grid(list.slice(0, take));
      }
    }
    $$('.section[data-b]', host).forEach(function (s) { fill(s, '', ''); });
    var lastHomeCols = getHomeCols();
    window.addEventListener('resize', function () {
      var c = getHomeCols();
      if (c !== lastHomeCols) {
        lastHomeCols = c;
        $$('.section[data-b]', host).forEach(function (s) {
          fill(s, s.getAttribute('data-cur-brand') || '', s.getAttribute('data-cur-subcat') || '');
        });
      }
    });
    host.addEventListener('click', function (e) {
      var t = e.target.closest('[data-brand],[data-subcat]'); if (!t) return;
      var sec = t.closest('.section');
      $$('.sec-tabs button', sec).forEach(function (x) { x.classList.remove('on'); });
      t.classList.add('on');
      if (t.hasAttribute('data-subcat')) fill(sec, '', t.getAttribute('data-subcat'));
      else fill(sec, t.getAttribute('data-brand'), '');
    });
  }

  /* ---------- Trang danh sách sản phẩm ---------- */
  function initProducts() {
    var state = { cat: qs('cat'), brand: qs('brand'), type: qs('type'), q: qs('q'), sort: qs('sort') || 'default', price: qs('price') || '', page: parseInt(qs('page'), 10) || 1 };
    if (state.type && !state.cat) state.cat = 'may-in';
    if (state.q) Analytics.track('search', state.q);
    var per = (window.innerWidth <= 900 && window.innerWidth > 600) ? 18 : 20;
    var RANGES = [['', 'Tất cả mức giá'], ['0-5', 'Dưới 5 triệu'], ['5-20', 'Từ 5 - 20 triệu'], ['20-50', 'Từ 20 - 50 triệu'], ['50-100', 'Từ 50 - 100 triệu'], ['100-', 'Trên 100 triệu'], ['call', 'Sản phẩm liên hệ báo giá']];
    var RANGE_LABEL = {}; RANGES.forEach(function (r) { RANGE_LABEL[r[0]] = r[1]; });

    function filtered(ignoreBrand) {
      var q = norm(state.q);
      var bNorm = norm(state.brand);
      return P.filter(function (p) {
        if (state.cat && !matchCat(p.category, state.cat)) return false;
        if (state.cat === 'may-in' && state.type && !matchPrinterNeed(p, state.type)) return false;
        if (!ignoreBrand && state.brand) {
          var pB = norm(p.brand);
          if (pB ? pB !== bNorm : norm(p.name).indexOf(bNorm) === -1) return false;
        }
        if (q && norm(p.name + ' ' + p.brand).indexOf(q) === -1) return false;
        if (state.price) {
          if (state.price === 'call') { if (p.price) return false; }
          else {
            if (!p.price) return false;
            var r = state.price.split('-'), mn = (+r[0] || 0) * 1e6, mx = r[1] ? +r[1] * 1e6 : Infinity;
            if (p.price < mn || p.price >= mx) return false;
          }
        }
        return true;
      });
    }
    function sync() {
      var u = new URLSearchParams();
      ['cat', 'brand', 'type', 'q', 'price'].forEach(function (k) { if (state[k]) u.set(k, state[k]); });
      if (state.sort !== 'default') u.set('sort', state.sort);
      if (state.page > 1) u.set('page', state.page);
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    }
    function buildTitle() {
      if (state.q) return 'Tìm kiếm: "' + state.q + '"';
      var base = (state.cat === 'may-in' && state.type) ? (printerNeedName(state.type) || catName(state.cat)) : (state.cat ? catName(state.cat) : 'Tất cả sản phẩm');
      return state.brand ? base + ' ' + state.brand : base;
    }
    function renderChips() {
      var host = $('#pl-chips'); if (!host) return;
      var chips = [];
      if (state.cat) chips.push('<span class="chip">Danh mục: ' + esc(catName(state.cat)) + ' <button type="button" data-clr="cat" aria-label="Bỏ lọc danh mục">&times;</button></span>');
      if (state.cat === 'may-in' && state.type) chips.push('<span class="chip">Nhu cầu: ' + esc(printerNeedName(state.type) || state.type) + ' <button type="button" data-clr="type" aria-label="Bỏ lọc nhu cầu">&times;</button></span>');
      if (state.brand) chips.push('<span class="chip">Thương hiệu: ' + esc(state.brand) + ' <button type="button" data-clr="brand" aria-label="Bỏ lọc hãng">&times;</button></span>');
      if (state.price) chips.push('<span class="chip">Giá: ' + esc(RANGE_LABEL[state.price] || state.price) + ' <button type="button" data-clr="price" aria-label="Bỏ lọc giá">&times;</button></span>');
      if (state.q) chips.push('<span class="chip">Từ khóa: "' + esc(state.q) + '" <button type="button" data-clr="q" aria-label="Bỏ từ khóa">&times;</button></span>');
      if (chips.length > 1) chips.push('<button type="button" class="chip-clear" data-clr="all">Xóa tất cả bộ lọc</button>');
      host.innerHTML = chips.join('');
      host.style.display = chips.length ? 'flex' : 'none';
    }
    function render() {
      var list = filtered(false);
      if (state.sort === 'asc') list.sort(function (a, b) { return (a.price || 9e12) - (b.price || 9e12); });
      else if (state.sort === 'desc') list.sort(function (a, b) { return b.price - a.price; });
      else if (state.sort === 'name') list.sort(function (a, b) { return a.name.localeCompare(b.name, 'vi'); });
      else list = pricedFirst(list);
      var pages = Math.max(1, Math.ceil(list.length / per)); state.page = Math.min(state.page, pages);
      var cur = list.slice((state.page - 1) * per, state.page * per);

      var base = P.filter(function (p) { return !state.q || norm(p.name).indexOf(norm(state.q)) > -1; });
      $('#f-cats').innerHTML = '<label><input type="radio" name="fc" value=""' + (!state.cat ? ' checked' : '') + '> <span>Tất cả danh mục</span></label>' +
        CATS.map(function (c) {
          var n = base.filter(function (p) { return matchCat(p.category, c.id); }).length; if (!n) return '';
          return '<label><input type="radio" name="fc" value="' + c.id + '"' + (state.cat === c.id ? ' checked' : '') + '> <span>' + esc(c.name) + '</span></label>';
        }).join('');
      var needsBox = $('#f-needs-box'), needsEl = $('#f-needs');
      if (needsBox && needsEl) {
        if (state.cat === 'may-in') {
          var allPrinters = P.filter(function (p) { return matchCat(p.category, 'may-in'); });
          needsBox.style.display = 'block';
          needsEl.innerHTML = '<label><input type="radio" name="ft" value=""' + (!state.type ? ' checked' : '') + '> <span>Tất cả nhu cầu máy in <small style="color:#64748B">(' + allPrinters.length + ')</small></span></label>' +
            PRINTER_NEEDS.map(function (nd) {
              var cnt = allPrinters.filter(function (p) { return matchPrinterNeed(p, nd.id); }).length;
              return '<label><input type="radio" name="ft" value="' + nd.id + '"' + (state.type === nd.id ? ' checked' : '') + '> <span>' + esc(nd.name) + ' <small style="color:#64748B">(' + cnt + ')</small></span></label>';
            }).join('');
        } else {
          needsBox.style.display = 'none';
        }
      }
      var bl = brandsOf(filtered(true));
      if (state.cat === 'may-photocopy' || !state.cat) {
        var cSeen = {};
        bl.forEach(function (x) { cSeen[norm(x.b)] = true; });
        BRAND_PRIORITY.forEach(function (cb) {
          if (!cSeen[norm(cb)]) { bl.push({ b: cb, n: 0 }); cSeen[norm(cb)] = true; }
        });
        bl = sortBrandsByPriority(bl);
      } else if (state.cat === 'may-in') {
        var bSeen = {};
        bl.forEach(function (x) { bSeen[norm(x.b)] = true; });
        PRINTER_BRANDS.forEach(function (pb) {
          if (!bSeen[norm(pb)]) { bl.push({ b: pb, n: 0 }); bSeen[norm(pb)] = true; }
        });
        bl = sortBrandsByPriority(bl);
      } else if (state.cat === 'vat-tu-may-in' || state.cat === 'vat-tu-may-photo') {
        var vSeen = {};
        bl.forEach(function (x) { vSeen[norm(x.b)] = true; });
        ['Canon', 'Fujifilm'].forEach(function (vb) {
          if (!vSeen[norm(vb)]) { bl.push({ b: vb, n: 0 }); vSeen[norm(vb)] = true; }
        });
        bl = sortBrandsByPriority(bl);
      }
      $('#f-brands').innerHTML = bl.length ? '<label><input type="radio" name="fb" value=""' + (!state.brand ? ' checked' : '') + '> <span>Tất cả thương hiệu</span></label>' +
        bl.map(function (x) { return '<label><input type="radio" name="fb" value="' + esc(x.b) + '"' + (norm(state.brand) === norm(x.b) ? ' checked' : '') + '> <span>' + esc(x.b) + '</span></label>'; }).join('') : '<p class="note">Không có dữ liệu hãng</p>';
      $('#f-price').innerHTML = RANGES.map(function (r) { return '<label><input type="radio" name="fp" value="' + r[0] + '"' + (state.price === r[0] ? ' checked' : '') + '> <span>' + r[1] + '</span></label>'; }).join('');

      var title = buildTitle();
      var cObj = catObj(state.cat);
      $('#pl-title').textContent = title;
      var descEl = $('#pl-desc');
      if (descEl) descEl.textContent = cObj ? cObj.desc : 'Phân phối máy photocopy, máy in, máy scan, thiết bị văn phòng chính hãng Canon, Ricoh, Fujifilm, Sharp, Konica Minolta, HP, Brother.';
      document.title = title + ' Chính Hãng Giá Tốt | Quảng Lợi';
      setMeta('description', (cObj ? cObj.desc : title) + ' Cam kết chính hãng 100%, đầy đủ CO/CQ, bảo hành 12 tháng, giao lắp tận nơi tại Hà Nội. Hotline: ' + CFG.hotline);
      $('#pl-count').textContent = 'Hiển thị ' + cur.length + ' / ' + list.length + ' sản phẩm';
      $('#pl-crumb').textContent = title;
      renderChips();
      if (!cur.length && state.cat === 'may-in' && state.brand) {
        $('#pl-grid').innerHTML =
          '<div class="empty">' +
            '<i class="fa fa-print"></i>' +
            '<div style="font-size:15px;font-weight:700;color:#0F172A;margin-bottom:6px">Sản phẩm ' + esc(title) + ' đang được cập nhật lên Website</div>' +
            '<p style="max-width:520px;margin:0 auto 14px">Công ty Quảng Lợi phân phối chính hãng máy in <b>' + esc(state.brand) + '</b> theo đơn đặt hàng &amp; dự án với đầy đủ CO/CQ và hóa đơn VAT. Liên hệ ngay <b>' + CFG.hotline + '</b> để nhận báo giá tốt nhất!</p>' +
            '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
              '<button type="button" class="btn btn-red" data-lead="Báo giá ' + esc(title) + '" data-title="Nhận báo giá ' + esc(title) + '"><i class="fa fa-file-text-o"></i> Nhận báo giá ' + esc(state.brand) + '</button>' +
              '<a class="btn btn-line" href="' + listLink('may-in') + '">Xem tất cả máy in có sẵn »</a>' +
            '</div>' +
          '</div>';
      } else {
        $('#pl-grid').innerHTML = grid(cur, 'g4');
      }

      var pg = '';
      if (pages > 1) {
        if (state.page > 1) pg += '<button data-p="' + (state.page - 1) + '" aria-label="Trang trước"><i class="fa fa-angle-left"></i></button>';
        for (var i = 1; i <= pages; i++) pg += '<button data-p="' + i + '" class="' + (i === state.page ? 'on' : '') + '">' + i + '</button>';
        if (state.page < pages) pg += '<button data-p="' + (state.page + 1) + '" aria-label="Trang sau"><i class="fa fa-angle-right"></i></button>';
      }
      $('#pl-pager').innerHTML = pg;
      $('#pl-sort').value = state.sort;
      sync();
    }

    var sbEl = $('.sidebar');
    if (sbEl && !sbEl._qlProdBound) {
      sbEl._qlProdBound = true;
      sbEl.addEventListener('change', function (e) {
        if (window._qlProdRender) window._qlProdOnSidebarChange(e);
      });
    }
    window._qlProdOnSidebarChange = function (e) {
      var n = e.target.name;
      if (n === 'fc') { state.cat = e.target.value; if (state.cat !== 'may-in') state.type = ''; }
      if (n === 'ft') {
        state.cat = 'may-in';
        state.type = e.target.value;
        // Nếu đang lọc hãng mà hãng đó không có dòng máy in thuộc nhu cầu mới chọn, tự động bỏ lọc hãng để hiện đủ kết quả
        if (state.brand && state.type && !filtered(false).length && filtered(true).length) {
          state.brand = '';
        }
      }
      if (n === 'fb') state.brand = e.target.value;
      if (n === 'fp') state.price = e.target.value;
      state.page = 1; render();
    };

    // Hydrate hộp Tư vấn & Báo giá dự án từ Admin CMS
    var cBox = $('#ql-consult-box');
    if (cBox) {
      var cCms = SITE_CMS.consult || {};
      var cTitle = $('.box-title', cBox);
      if (cTitle && cCms.title) cTitle.innerHTML = '<i class="fa fa-phone"></i> ' + esc(cCms.title);
      var cDesc = $('#ql-consult-desc');
      if (cDesc && cCms.desc) cDesc.textContent = cCms.desc;
      var cPhones = $('#ql-consult-phones');
      if (cPhones) {
        var mainPh = cCms.mainPhone || CFG.hotline;
        var extraPhs = Array.isArray(cCms.extraPhones) && cCms.extraPhones.length
          ? cCms.extraPhones
          : [CFG.hotline2, CFG.hotline3, CFG.hotline4];
        cPhones.innerHTML =
          '<a href="' + tel(mainPh) + '" style="color:#DA251D;font-size:17px;font-weight:800;display:block;text-decoration:none">' + esc(mainPh) + '</a>' +
          '<div class="note" style="line-height:1.7;margin-top:4px">' +
            extraPhs.filter(Boolean).map(function (ph) {
              var s = String(ph).trim();
              return '<a href="' + tel(s) + '" style="color:#334155;font-weight:600">' + esc(s) + '</a>';
            }).join(' · ') +
          '</div>';
      }
      var cBtn = $('#ql-consult-btn');
      if (cBtn && cCms.ctaText) cBtn.innerHTML = '<i class="fa fa-file-text-o"></i> ' + esc(cCms.ctaText);
    }
    var chipHost = $('#pl-chips');
    if (chipHost && !chipHost._qlBound) {
      chipHost._qlBound = true;
      chipHost.addEventListener('click', function (e) {
        if (window._qlProdOnChip) window._qlProdOnChip(e);
      });
    }
    window._qlProdOnChip = function (e) {
      var b = e.target.closest('[data-clr]'); if (!b) return;
      var k = b.getAttribute('data-clr');
      if (k === 'all') { state.cat = ''; state.brand = ''; state.type = ''; state.price = ''; state.q = ''; }
      else state[k] = '';
      if (k === 'cat' && state.cat !== 'may-in') state.type = '';
      if (k === 'q' || k === 'all') { var qi = $('#q-input'); if (qi) qi.value = ''; }
      state.page = 1; render();
    };
    var sortEl = $('#pl-sort');
    if (sortEl && !sortEl._qlBound) {
      sortEl._qlBound = true;
      sortEl.addEventListener('change', function (e) { if (window._qlProdOnSort) window._qlProdOnSort(e); });
    }
    window._qlProdOnSort = function (e) { state.sort = e.target.value; state.page = 1; render(); };
    var pagerEl = $('#pl-pager');
    if (pagerEl && !pagerEl._qlBound) {
      pagerEl._qlBound = true;
      pagerEl.addEventListener('click', function (e) { if (window._qlProdOnPager) window._qlProdOnPager(e); });
    }
    window._qlProdOnPager = function (e) { var b = e.target.closest('[data-p]'); if (b) { state.page = +b.dataset.p; render(); window.scrollTo({ top: 120, behavior: 'smooth' }); } };
    window._qlProdRender = render;
    render();
  }

  /* ---------- Trang chi tiết sản phẩm ---------- */
  function splitLegacySpecs(p) {
    if (!p || Array.isArray(p.specItems) && p.specItems.length) return { specLines: p && p.specs || [], narrative: [] };
    var hasDesc = (p.description && String(p.description).trim()) || (p.descriptionHtml && String(p.descriptionHtml).trim());
    var arr = Array.isArray(p.specs) ? p.specs : (p.specs ? String(p.specs).split('\n') : []);
    var firstKvIdx = -1, lastKvIdx = -1, kvCount = 0;
    for (var idx = 0; idx < arr.length; idx++) {
      var t = String(arr[idx] || '').trim();
      var ci = t.indexOf(':');
      if (ci > 0 && ci < 45 && t.length - ci > 1 && !/^\*\d/.test(t) && !/^thong so ky thuat/i.test(norm(t))) {
        if (firstKvIdx === -1) firstKvIdx = idx;
        lastKvIdx = idx;
        kvCount++;
      }
    }
    if (kvCount >= 3 && firstKvIdx >= 0) {
      var specStart = firstKvIdx;
      // Keep an immediate heading right above firstKvIdx (e.g., "THÔNG SỐ KỸ THUẬT...") in specLines
      if (specStart > 0 && /^thong so ky thuat/i.test(norm(arr[specStart - 1]))) specStart--;
      var leadNarr = arr.slice(0, specStart).filter(function (x) { return String(x || '').trim().length > 0; });
      var trailNarr = arr.slice(lastKvIdx + 1).filter(function (x) { return String(x || '').trim().length > 0; });
      var specPart = arr.slice(specStart, lastKvIdx + 1);
      if (leadNarr.length >= 2 || trailNarr.length >= 2) {
        return {
          specLines: specPart,
          narrative: hasDesc ? [] : leadNarr.concat(trailNarr)
        };
      }
    }
    return { specLines: arr, narrative: [] };
  }
  function buildNarrativeHTMLFromLines(lines, p) {
    var html = [], imgInserted = false;
    lines.forEach(function (raw, idx) {
      var t = String(raw || '').trim();
      if (!t) return;
      var isUpperHead = t === t.toUpperCase() && t.length >= 10 && /[A-ZÀ-Ỹ]/.test(t);
      var isSubHead = !isUpperHead && t.length <= 92 && !/[.!?]$/.test(t) && !/^\*/.test(t) && (/[–\-:]/.test(t) || idx === 0);
      if (isUpperHead) {
        html.push('<h3 style="text-align:center;color:#2563EB;font-size:19px">' + esc(t) + '</h3>');
      } else if (isSubHead) {
        html.push('<h3 style="text-align:center;color:#2563EB;font-size:16px">' + esc(t) + '</h3>');
      } else {
        html.push('<p>' + esc(t) + '</p>');
      }
      if (!imgInserted && idx >= 1 && p && p.image) {
        html.push('<figure class="pd-desc-fig"><img loading="lazy" src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '"><figcaption>' + esc(p.name) + '</figcaption></figure>');
        imgInserted = true;
      }
    });
    return '<div class="pd-desc-rich">' + html.join('') + '</div>';
  }
  function specTable(pOrLines) {
    if (pOrLines && !Array.isArray(pOrLines) && typeof pOrLines === 'object') {
      if (Array.isArray(pOrLines.specItems) && pOrLines.specItems.length) {
        return '<table class="spec"><tbody>' + pOrLines.specItems.map(function (it) {
          if (!it) return '';
          if (it.type === 'group') {
            return it.label ? '<tr class="spec-sec"><td colspan="2">' + esc(it.label) + '</td></tr>' : '';
          }
          var lbl = String(it.label || '').trim();
          var valHtml = it.valueHtml ? sanitizeRichHTML(it.valueHtml).html : esc(it.valueText || '').replace(/\n/g, '<br>');
          if (!lbl && !valHtml) return '';
          if (!lbl) return '<tr class="spec-note"><td colspan="2"><div class="spec-rich">' + valHtml + '</div></td></tr>';
          return '<tr><td>' + esc(lbl) + '</td><td><div class="spec-rich">' + valHtml + '</div></td></tr>';
        }).join('') + '</tbody></table>';
      }
      pOrLines = splitLegacySpecs(pOrLines).specLines;
    }
    var arr = Array.isArray(pOrLines) ? pOrLines : (pOrLines ? String(pOrLines).split('\n') : []);
    if (!arr.length) return '<p class="note">Thông số kỹ thuật chi tiết đang được cập nhật. Quý khách vui lòng gọi <a href="' + tel(CFG.hotline) + '" style="color:#DA251D;font-weight:700">' + CFG.hotline + '</a> để được kỹ sư tư vấn trực tiếp.</p>';
    return '<table class="spec"><tbody>' + arr.map(function (l) {
      var txt = String(l || '').trim();
      if (!txt) return '';
      var i = txt.indexOf(':');
      if (i > 0 && i < 60 && txt.length - i > 1) return '<tr><td>' + esc(txt.slice(0, i).trim()) + '</td><td>' + esc(txt.slice(i + 1).trim()) + '</td></tr>';
      var isHeading = txt.length <= 75 && !/[.!?]$/.test(txt);
      return '<tr class="' + (isHeading ? 'spec-sec' : 'spec-note') + '"><td colspan="2">' + esc(txt) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function getProductVideoId(p) {
    if (p && p.videoUrl) {
      var m = String(p.videoUrl).match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,15})/);
      if (m) return m[1];
    }
    if (p && p.videoId) return p.videoId;
    var s = norm((p && p.name || '') + ' ' + (p && p.brand || '') + ' ' + (p && p.category || ''));
    // Khớp chính xác theo các video thực tế trên kênh YouTube Thiết bị máy văn phòng Quảng Lợi
    if (/2425|2224/.test(s)) return 'm-Mk58r3yEU';
    if (/2645|2745|2945/.test(s)) return 'AKX4zmT-UIk';
    if (/2630|2730|2930/.test(s)) return 'Kz8xXedJrQM';
    if (/2625|2725|2925/.test(s)) return '_y_2oL8bw_Y';
    if (/2600|2700|2900|dadf|az1/.test(s)) return 'w3y7PcFBjvE';
    if (/c35|c37|c58|c38|mau|color|apeos/.test(s)) return 'Hd6t_mU5jOY';
    if (/mf\d|imageclass|da nang/.test(s) && /may-in/.test(s)) return 'PSkN0rMwFso';
    if (/may-in|lbp|laser|canon/.test(s) && !/photocopy/.test(s) && /may-in/.test(s)) return 'ygQFgSkDcH0';
    if (/vat-tu|muc|linh kien|say|trong|drum/.test(s)) return 'An80koJUDf0';
    if (/cho-thue|thue/.test(s)) return 'bn9uY420GHA';
    if (/ricoh/.test(s)) return 'n-oKejnd6qw';
    if (/kosmen|hut am|fujie|coway|kasami/.test(s)) return 'lfQdyJmrzXU';
    return 'rOwTm7Kns7k';
  }
  function findComparablePeers(p) {
    var tokens = norm(p.name).replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(function (w) { return /\d/.test(w) && w.length >= 3; });
    var scored = P.filter(function (x) { return x.id !== p.id && x.category === p.category; }).map(function (x) {
      var nx = norm(x.name), sc = x.brand === p.brand ? 2 : 0;
      tokens.forEach(function (t) {
        var rootNum = t.replace(/[a-z]+$/i, '');
        if (nx.indexOf(t) > -1) sc += 8;
        else if (rootNum.length >= 3 && nx.indexOf(rootNum) > -1) sc += 6;
      });
      return { p: x, sc: sc };
    }).sort(function (a, b) { return b.sc - a.sc; });
    return scored.slice(0, 3).map(function (x) { return x.p; });
  }
  function getHighlightSpecs(p) {
    var out = [], seenKey = {}, seenLine = {};
    var pnameNorm = norm(p.name || '');
    function add(line) {
      line = String(line || '').trim().replace(/^[-•✓✔*]+\s*/, '').replace(/\s*:\s*/, ': ');
      if (!line || line.length < 6) return;
      var n = norm(line);
      if (n === pnameNorm) return;
      if (/^(san pham san hang|san pham dang khuyen mai|gioi thieu |thong so ky thuat)/i.test(n)) return;
      if (/:$/.test(line)) return;
      if (seenLine[n]) return;
      var ci = line.indexOf(':');
      if (ci > 0 && ci < 42) {
        var k = norm(line.slice(0, ci));
        if (k === 'ten san pham') return;
        if (seenKey[k]) return;
        seenKey[k] = true;
      }
      seenLine[n] = true;
      out.push(line);
    }
    (Array.isArray(p.short) ? p.short : []).forEach(function (s) { if (s.length <= 165) add(s); });
    var sp = Array.isArray(p.specs) ? p.specs : (p.specs ? String(p.specs).split('\n') : []);
    sp.forEach(function (s) { var ci = s.indexOf(':'); if (ci > 0 && ci < 42 && s.length <= 160) add(s); });
    if (out.length < 6) {
      sp.forEach(function (s) { if (s.length >= 12 && s.length <= 140) add(s); });
    }
    return out.slice(0, 9);
  }
  function initDetail() {
    var p = byId(qs('id')), root = $('#pd-root');
    if (!p) { root.innerHTML = '<div class="main-box empty"><i class="fa fa-exclamation-circle"></i>Không tìm thấy sản phẩm.<br><br><a class="btn btn-red" href="' + listLink() + '">Xem tất cả sản phẩm</a></div>'; return; }

    Analytics.track('product_view', p.id);
    var pageTitle = p.name + (p.brand ? ' Chính Hãng ' + p.brand : '') + ' | Quảng Lợi';
    var pageDesc = p.name + ' - ' + (p.price ? 'Giá: ' + money(p.price) + '. ' : 'Liên hệ báo giá ưu đãi. ') + specLine(p) + '. Bảo hành 12 tháng tại Quảng Lợi.';
    document.title = pageTitle;
    setMeta('description', pageDesc);
    setMeta('og:title', pageTitle, true);
    setMeta('og:description', pageDesc, true);
    setMeta('og:image', CFG.siteUrl + p.image, true);
    setCanonical(CFG.siteUrl + 'pages/product-detail.html?id=' + p.id);

    $('#pd-crumb').innerHTML = '<a href="' + listLink(p.category) + '">' + esc(catName(p.category)) + '</a>' +
      (p.brand ? '<span class="sep">›</span><a href="' + listLink(p.category, p.brand) + '">' + esc(p.brand) + '</a>' : '') +
      '<span class="sep">›</span><span>' + esc(p.name) + '</span>';

    var stInfo = getStatusInfo(p);
    var call = !p.price || stInfo.label !== 'Còn hàng';
    var listPrice = p.listPrice || p.oldPrice || 0;
    var vidId = getProductVideoId(p);
    var ytSearch = CFG.youtube;
    var viewCount = 1280 + ((parseInt(String(p.id).replace(/\D/g, ''), 10) || 12) * 19);
    var promos = getProductPromos(p);
    var cmpOn = Compare.has(p.id) ? ' active' : '';
    var hiSpecs = getHighlightSpecs(p);
    var hiSpecsHTML = hiSpecs.length
      ? '<div class="pd-hi-specs-wrap" id="pd-hi-specs-wrap">' +
          '<ul class="pd-hi-specs">' +
            hiSpecs.map(function (s, idx) {
              return '<li' + (idx >= 4 ? ' class="pd-spec-extra"' : '') + '>' + esc(s) + '</li>';
            }).join('') +
          '</ul>' +
          (hiSpecs.length > 4 ? '<button type="button" class="pd-spec-toggle" id="pd-spec-toggle" aria-expanded="false">Xem thêm &gt;</button>' : '') +
        '</div>'
      : '';
    var descImgs = Array.isArray(p.descImages)
      ? p.descImages.filter(Boolean).map(function (x) {
          return typeof x === 'string' ? { url: x, caption: '' } : { url: x.url || '', caption: x.caption || '' };
        }).filter(function (x) { return x.url; })
      : [];
    var richDescRes = (p.descriptionHtml && String(p.descriptionHtml).trim())
      ? sanitizeRichHTML(p.descriptionHtml)
      : null;
    var allGalleryImgs = richDescRes ? richDescRes.images.concat(descImgs) : descImgs;
    var thumbItems = [{ url: p.image, caption: p.name }].concat(allGalleryImgs);
    var pdThumbsHTML = allGalleryImgs.length
      ? '<div class="pd-thumbs" id="pd-thumbs">' +
          thumbItems.map(function (it, idx) {
            return '<button type="button" class="pd-thumb' + (idx === 0 ? ' on' : '') + '" data-pd-src="' + esc(resolveImg(it.url)) + '" title="' + esc(it.caption || p.name) + '">' +
              '<img loading="lazy" src="' + esc(resolveImg(it.url)) + '" alt="' + esc(it.caption || p.name) + '">' +
            '</button>';
          }).join('') +
        '</div>'
      : '';
    var descBodyHTML = '';
    if (richDescRes && richDescRes.html) {
      descBodyHTML = '<div class="pd-desc-rich">' + richDescRes.html + '</div>';
    } else {
      var legacySplit = splitLegacySpecs(p);
      if (legacySplit.narrative.length) {
        descBodyHTML = buildNarrativeHTMLFromLines(legacySplit.narrative, p);
      } else {
        var descTextHTML = p.description
          ? '<div class="pd-desc-text">' + esc(p.description).replace(/\[img:([^\]]+)\]/gi, function (_, u) {
              return '</div><figure class="pd-desc-fig" style="margin:12px 0"><img loading="lazy" src="' + esc(resolveImg(u.trim())) + '" alt="' + esc(p.name) + '"></figure><div class="pd-desc-text">';
            }) + '</div>'
          : '';
        var descGalleryHTML = descImgs.length
          ? '<div class="pd-desc-gallery">' +
              descImgs.map(function (it, idx) {
                return '<figure class="pd-desc-fig">' +
                  '<img loading="lazy" src="' + esc(resolveImg(it.url)) + '" alt="' + esc(it.caption || (p.name + ' - Ảnh ' + (idx + 1))) + '">' +
                  (it.caption ? '<figcaption>' + esc(it.caption) + '</figcaption>' : '') +
                '</figure>';
              }).join('') +
            '</div>'
          : '';
        descBodyHTML = descTextHTML + descGalleryHTML;
      }
    }
    var descSectionHTML = descBodyHTML
      ? '<div class="pd-desc-block">' +
          '<h3 class="pd-desc-head">Mô tả sản phẩm</h3>' +
          '<div class="pd-desc-collapse" id="pd-desc-collapse">' + descBodyHTML + '</div>' +
          '<div class="pd-desc-morewrap"><button type="button" class="pd-desc-more" data-desc-toggle>Xem thêm <i class="fa fa-angle-double-down"></i></button></div>' +
        '</div>'
      : '<div class="pd-desc-block"><h3 class="pd-desc-head">Mô tả sản phẩm</h3><p class="note">Nội dung mô tả sản phẩm đang được cập nhật. Quý khách vui lòng gọi <a href="' + tel(CFG.hotline) + '" style="color:#DA251D;font-weight:700">' + CFG.hotline + '</a> để được kỹ sư tư vấn trực tiếp.</p></div>';
    var hasSpecData = (Array.isArray(p.specItems) && p.specItems.length) ||
      (Array.isArray(p.specs) ? p.specs.length > 0 : !!(p.specs && String(p.specs).trim()));
    var specCardHTML = hasSpecData
      ? '<div class="pd-spec-card" id="pd-spec-card">' +
          '<h3 class="pd-spec-title">Thông số kỹ thuật</h3>' +
          '<div class="pd-spec-clip">' + specTable(p) + '</div>' +
          '<button type="button" class="pd-spec-more" data-spec-modal>Xem thêm thông số <i class="fa fa-angle-double-down"></i></button>' +
          '<div class="pd-fb-wrap"><a class="pd-fb-share" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(location.href) + '"><i class="fa fa-facebook-square"></i> Share</a></div>' +
        '</div>'
      : '';
    var zaloLogoSvg = '<span class="pd-zalo-logo" aria-hidden="true"><svg viewBox="0 0 36 36" width="24" height="24"><path d="M18 4C10.268 4 4 9.505 4 16.3c0 3.748 1.91 7.1 4.92 9.354-.22 1.65-.89 3.455-2.06 4.748-.19.21-.05.55.23.51 2.41-.34 4.82-1.26 6.42-2.25A15.8 15.8 0 0 0 18 28.6c7.732 0 14-5.505 14-12.3S25.732 4 18 4z" fill="#fff"/><text x="18" y="19.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="9.5" fill="#0068FF">Zalo</text></svg></span>';
    root.innerHTML =
      '<div class="pd"><div>' +
        '<div class="pd-view-toggle">' +
          '<button type="button" class="on" id="btn-view-2d"><i class="fa fa-picture-o"></i> Hình ảnh sản phẩm</button>' +
          '<button type="button" id="btn-view-vid"><i class="fa fa-play-circle"></i> Xem Video</button>' +
        '</div>' +
        '<div class="pd-img" id="pd-img"><img width="380" height="380" src="' + esc(resolveImg(p.image)) + '" alt="' + esc(p.name) + '"></div>' +
        pdThumbsHTML +
        '<div class="pd-video-stage" id="pd-video-stage">' +
          '<iframe id="pd-video-iframe" title="Video giới thiệu ' + esc(p.name) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' +
          '<div class="pd-video-bar">' +
            '<span><i class="fa fa-youtube-play" style="color:#EF4444"></i> Video từ kênh YouTube Quảng Lợi</span>' +
            '<a href="' + ytSearch + '" target="_blank" rel="noopener">Mở kênh YouTube Quảng Lợi »</a>' +
          '</div>' +
        '</div>' +
        '<p class="pd-hint" id="pd-hint"><i class="fa fa-picture-o"></i> Chọn <b>Hình ảnh sản phẩm</b> hoặc <b>Xem Video</b> giới thiệu thực tế</p>' +
        specCardHTML +
      '</div>' +
      '<div><h1>' + esc(p.name) + '</h1>' +
      '<div class="pd-meta-bar">' +
        '<span>Mã SP: <b style="color:#0F172A">' + esc(p.id) + '</b></span>' +
        '<span>Đánh giá: <span class="pd-stars" aria-label="5 sao">★★★★★</span></span>' +
        '<span>Lượt xem: <b>' + viewCount.toLocaleString('vi-VN') + '</b></span>' +
        '<button type="button" class="pd-inline-cmp' + cmpOn + '" data-cmp="' + p.id + '" title="Thêm vào so sánh"><i class="fa fa-plus-circle"></i> So sánh</button>' +
      '</div>' +
      '<div class="meta">' +
        (p.brand ? '<span>Thương hiệu: <a href="' + listLink(p.category, p.brand) + '" style="color:#DA251D;font-weight:600">' + esc(p.brand) + '</a></span>' : '') +
        (p.origin ? '<span>Xuất xứ: <b>' + esc(p.origin) + '</b></span>' : '') +
        '<span>Tình trạng: <b class="pstock ' + stInfo.cls + '"><i class="fa ' + stInfo.icon + '"></i> ' + esc(stInfo.label) + '</b></span>' +
      '</div>' +
      hiSpecsHTML +
      '<div class="pprice">' +
        '<div class="pd-price-table">' +
          '<span class="pd-price-lbl">Giá niêm yết:</span>' +
          (listPrice > 0
            ? '<del class="pd-old-val">' + money(listPrice) + '</del>'
            : (p.price && stInfo.label !== 'Liên hệ'
              ? '<span class="pd-list-note">' + money(p.price) + '</span>'
              : '<span class="pd-list-note">Liên hệ hãng</span>')) +
          '<span class="pd-price-lbl">Giá khuyến mại:</span>' +
          '<span class="pd-new-wrap">' +
            (!p.price || stInfo.label === 'Liên hệ'
              ? '<strong class="pd-new-val">Liên hệ báo giá</strong><span class="pd-vat-tag">[Giá đã có VAT]</span>'
              : '<strong class="pd-new-val">' + money(p.price) + '</strong><span class="pd-vat-tag">[Giá đã có VAT]</span>') +
          '</span>' +
        '</div>' +
      '</div>' +
      (call ? '' : '<div style="margin-bottom:14px;display:flex;align-items:center;gap:12px"><b>Số lượng:</b><span class="qty"><button type="button" id="q-" aria-label="Giảm">−</button><input id="pd-qty" value="1" inputmode="numeric" aria-label="Số lượng"><button type="button" id="q+" aria-label="Tăng">+</button></span></div>') +
      '<div class="acts">' +
        (call ? '<button class="btn btn-red btn-lg" data-quote="' + p.id + '"><i class="fa fa-file-text-o"></i> Nhận báo giá tốt nhất</button>'
              : '<button class="btn btn-red btn-lg" data-add="' + p.id + '" data-buy="1"><i class="fa fa-shopping-cart"></i> Đặt mua ngay</button><button class="btn btn-line btn-lg" data-add="' + p.id + '"><i class="fa fa-cart-plus"></i> Thêm vào giỏ</button>') +
        '<button type="button" class="btn btn-catalog btn-lg" data-catalog="' + p.id + '"><i class="fa fa-file-pdf-o"></i> Tải Catalog</button>' +
        '<a class="btn btn-lg" style="background:#0068FF;color:#fff" href="' + CFG.zalo + '" target="_blank" data-track="zalo"><i class="fa fa-comments"></i> Tư vấn Zalo</a>' +
        '<a class="btn btn-green btn-lg" href="' + tel(CFG.hotline) + '" data-track="hotline"><i class="fa fa-phone"></i> ' + CFG.hotline + '</a>' +
      '</div>' +
      '<div class="perks"><b><i class="fa fa-shield"></i> Quyền lợi khi mua hàng tại Tổng đại lý Quảng Lợi</b><ul>' +
        '<li><i class="fa fa-check"></i>Hàng chính hãng 100%, đầy đủ chứng nhận xuất xứ & chất lượng (CO/CQ)</li>' +
        '<li><i class="fa fa-check"></i>Bảo hành 12 tháng theo tiêu chuẩn nhà sản xuất, bảo trì dài hạn</li>' +
        '<li><i class="fa fa-check"></i>Miễn phí vận chuyển, lắp đặt và hướng dẫn vận hành nội thành Hà Nội</li>' +
      '</ul></div>' +
      '<div class="pd-promo-box">' +
        '<div class="pd-promo-head"><i class="fa fa-gift"></i> Khuyến Mại & Ưu Đãi Kèm Theo</div>' +
        '<div class="pd-promo-body"><ul>' +
          promos.map(function (pr) { return '<li><i class="fa fa-check-circle"></i><span>' + esc(pr) + '</span></li>'; }).join('') +
        '</ul></div>' +
      '</div></div>' +
      '<aside class="pd-support" aria-label="Hỗ trợ trực tuyến">' +
        '<div class="pd-sup-head"><span>Hỗ trợ trực tuyến</span><span class="pd-sup-rot-tag" id="pd-sup-rot-badge">Tự động xoay STT</span></div>' +
        '<div id="pd-sup-sales"></div>' +
        '<div class="pd-sup-group"><i class="fa fa-wrench" style="color:var(--red)"></i> Hỗ trợ bảo hành</div>' +
        CFG.techStaff.map(function (t) {
          return '<div class="pd-sup-item">' +
            '<div class="pd-sup-row" style="flex-direction:column;align-items:flex-start;gap:2px">' +
              '<span class="pd-sup-name">' + esc(t.name) + ':</span>' +
              '<div>' + t.phones.map(function (ph) { return '<a class="pd-sup-phone" style="margin-right:8px" href="' + tel(ph) + '" data-track="hotline">' + esc(ph) + '</a>'; }).join('') + '</div>' +
            '</div>' +
            '<a class="pd-zalo-btn" href="' + t.zalo + '" target="_blank" rel="noopener" data-track="zalo">' + zaloLogoSvg + '<span class="pd-zalo-txt">Chat để nhận tư vấn</span></a>' +
          '</div>';
        }).join('') +
      '</aside></div>' +
      '<div class="pd-desc-layout"><div class="pd-desc-main">' + descSectionHTML + '</div><aside class="pd-rel-aside"><h3 class="pd-desc-head">Sản phẩm liên quan</h3><div id="pd-rel-aside-list"></div></aside></div><div class="tabs"><button class="on" data-tab="t4"><i class="fa fa-play-circle"></i> Video giới thiệu & Hướng dẫn</button><button data-tab="t2"><i class="fa fa-shopping-bag"></i> Hướng dẫn mua hàng</button><button data-tab="t3"><i class="fa fa-cogs"></i> Vật tư & Bảo hành</button></div>' +
      '' +
      '<div class="tabpane on" id="t4">' +
        '<div style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:center">' +
          '<div style="aspect-ratio:16/9;background:#0F172A;border-radius:10px;overflow:hidden;box-shadow:0 8px 24px rgba(15,23,42,.15)">' +
            '<iframe style="width:100%;height:100%;border:0" loading="lazy" src="https://www.youtube.com/embed/' + vidId + '?rel=0" title="Video ' + esc(p.name) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' +
          '</div>' +
          '<div>' +
            '<h3 style="font-size:17px;color:#0F172A;margin-bottom:8px"><i class="fa fa-video-camera" style="color:#DA251D"></i> Video Vận Hành & Giới Thiệu Công Nghệ ' + esc(p.brand || 'Quảng Lợi') + '</h3>' +
            '<p style="margin-bottom:10px">Trải nghiệm thực tế khả năng sao chụp, in mạng tốc độ cao, màn hình điều khiển cảm ứng thông minh và quy trình vận hành ổn định của dòng máy <b>' + esc(p.name) + '</b>.</p>' +
            '<ul class="speclist" style="margin-bottom:14px">' +
              '<li>Kỹ sư Quảng Lợi giao máy, lắp đặt và hướng dẫn sử dụng trực tiếp tại văn phòng Quý khách.</li>' +
              '<li>Hỗ trợ cài đặt driver in qua mạng LAN/Wi-Fi, Scan to Folder/Email trọn gói.</li>' +
            '</ul>' +
            '<a class="btn btn-red" href="' + ytSearch + '" target="_blank" rel="noopener"><i class="fa fa-youtube-play"></i> Đăng ký Kênh YouTube Quảng Lợi</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="tabpane" id="t2"><ul class="speclist"><li><b>Đặt hàng & Thanh toán VietQR tự động:</b> Bấm "Đặt mua ngay", chọn phương thức VietQR hoặc COD để hoàn tất đơn hàng trực tuyến.</li><li><b>Hotline kinh doanh:</b> ' + CFG.hotline + ' · ' + CFG.hotline2 + ' · ' + CFG.hotline3 + ' (Văn phòng: ' + CFG.tels.join(', ') + ')</li><li><b>Chat Zalo / Fanpage:</b> <a href="' + CFG.zalo + '" target="_blank" style="color:#0068FF;font-weight:700">Zalo ' + CFG.hotline + '</a> · <a href="' + CFG.facebook + '" target="_blank" style="color:#1877F2;font-weight:700">Fanpage Quảng Lợi</a></li><li><b>Showroom & Trụ sở:</b> ' + esc(CFG.address) + '</li></ul></div>' +
      '<div class="tabpane" id="t3"><p>Quảng Lợi cung cấp đầy đủ hộp mực, trống (drum), cụm sấy và linh kiện thay thế chính hãng cho ' + esc(p.name) + '. <a href="' + listLink('vat-tu') + '" style="color:#DA251D;font-weight:700">Xem danh mục vật tư - linh kiện »</a></p></div>' +
      '<section class="section" style="margin-top:20px"><div class="sec-head"><h2 class="sec-title">Sản phẩm cùng danh mục</h2></div><div class="sec-body" id="pd-rel"></div></section>';

    var rel = pricedFirst(P.filter(function (x) { return x.id !== p.id && x.category === p.category && (!p.brand || x.brand === p.brand); }));
    if (rel.length < 6) rel = rel.concat(pricedFirst(P.filter(function (x) { return x.id !== p.id && x.category === p.category && rel.indexOf(x) < 0; })));
    if (rel.length < 6) rel = rel.concat(pricedFirst(P.filter(function (x) { return x.id !== p.id && rel.indexOf(x) < 0; })));
    $('#pd-rel').innerHTML = grid(rel.slice(0, 6));
    var relAside = $('#pd-rel-aside-list');
    if (relAside) {
      relAside.innerHTML = rel.slice(0, 4).map(function (x) {
        return '<a class="pd-rel-item" href="' + plink(x) + '">' +
          '<img loading="lazy" src="' + esc(resolveImg(x.image)) + '" alt="' + esc(x.name) + '">' +
          '<div class="pd-rel-name">' + esc(x.name) + '</div>' +
          '<div class="pd-rel-price">' + (x.price ? money(x.price) : 'Liên hệ báo giá') + '</div>' +
          '<span class="pd-rel-btn">' + (x.price ? 'XEM CHI TIẾT' : 'LIÊN HỆ') + '</span>' +
        '</a>';
      }).join('');
    }
    var descCol = $('#pd-desc-collapse');
    if (descCol) {
      var descTogWrap = $('.pd-desc-morewrap');
      $$('img', descCol).forEach(function (im) { im.loading = 'eager'; });
      var measureDesc = function () {
        if (descCol.classList.contains('open')) return;
        var need = descCol.scrollHeight > 400 || !!descCol.querySelector('img');
        descCol.classList.toggle('fits', !need);
        if (descTogWrap) descTogWrap.style.display = need ? '' : 'none';
      };
      measureDesc();
      $$('img', descCol).forEach(function (im) { im.addEventListener('load', measureDesc); });
      window.addEventListener('load', measureDesc);
    }

    // Hỗ trợ trực tuyến với số thứ tự nhảy tự động (Auto-rotating sales order)
    var supSalesHost = $('#pd-sup-sales');
    if (supSalesHost && CFG.salesStaff && CFG.salesStaff.length) {
      var staffLen = CFG.salesStaff.length;
      var rot = (parseInt(localStorage.getItem('ql_sales_rot') || '-1', 10) + 1) % staffLen;
      if (isNaN(rot) || rot < 0) rot = 0;
      localStorage.setItem('ql_sales_rot', String(rot));
      var supHovered = false;
      function renderSalesRot(offset) {
        var html = '<div class="pd-sup-group"><i class="fa fa-headphones" style="color:var(--red)"></i> Tư vấn bán hàng</div>';
        for (var k = 0; k < staffLen; k++) {
          var s = CFG.salesStaff[(k + offset) % staffLen];
          html += '<div class="pd-sup-item">' +
            '<div class="pd-sup-row">' +
              '<span class="pd-sup-stt">' + (k + 1) + '</span>' +
              '<span class="pd-sup-name">' + esc(s.name) + ':</span>' +
              '<a class="pd-sup-phone" href="' + tel(s.phone) + '" data-track="hotline">' + esc(s.phone) + '</a>' +
            '</div>' +
            '<a class="pd-zalo-btn" href="' + s.zalo + '" target="_blank" rel="noopener" data-track="zalo">' + zaloLogoSvg + '<span class="pd-zalo-txt">Chat để nhận tư vấn</span></a>' +
          '</div>';
        }
        supSalesHost.innerHTML = html;
      }
      renderSalesRot(rot);
      var supBox = $('.pd-support');
      if (supBox) {
        supBox.addEventListener('mouseenter', function () { supHovered = true; });
        supBox.addEventListener('mouseleave', function () { supHovered = false; });
      }
      setInterval(function () {
        if (supHovered || document.hidden) return;
        rot = (rot + 1) % staffLen;
        localStorage.setItem('ql_sales_rot', String(rot));
        renderSalesRot(rot);
      }, 15000);
    }

    if (!root._qlDetailBound) {
      root._qlDetailBound = true;
      root.addEventListener('click', function (e) {
        var curP = byId(qs('id')) || p;
        var pdTh = e.target.closest('[data-pd-src]');
        if (pdTh) {
          var mainImg = $('#pd-img img');
          if (mainImg) mainImg.src = pdTh.getAttribute('data-pd-src');
          $$('.pd-thumb', root).forEach(function (b) { b.classList.remove('on'); });
          pdTh.classList.add('on');
          if (typeof setViewMode === 'function') setViewMode('2d');
          return;
        }
        var dTog = e.target.closest('[data-desc-toggle]');
        if (dTog) {
          var dcc = $('#pd-desc-collapse');
          if (dcc) {
            var isOpen = !dcc.classList.contains('open');
            dcc.classList.toggle('open', isOpen);
            dcc.style.maxHeight = isOpen ? 'none' : '';
            dTog.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            dTog.innerHTML = isOpen ? 'Thu gọn <i class="fa fa-angle-double-up"></i>' : 'Xem thêm <i class="fa fa-angle-double-down"></i>';
            if (!isOpen) { var lay = $('.pd-desc-layout'); if (lay && lay.scrollIntoView) lay.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          }
          return;
        }
        var specMore = e.target.closest('[data-spec-modal]');
        if (specMore) {
          var sm = $('#spec-modal');
          if (!sm) {
            sm = document.createElement('div'); sm.id = 'spec-modal'; sm.className = 'modal'; document.body.appendChild(sm);
            sm.addEventListener('click', function (ev) { if (ev.target === sm || ev.target.closest('[data-close]')) sm.classList.remove('open'); });
            document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') sm.classList.remove('open'); });
          }
          sm.innerHTML =
            '<div class="modal-card spec-modal-card">' +
              '<div class="modal-head"><button class="modal-x" data-close aria-label="Đóng">&times;</button>' +
                '<h3>Thông số kỹ thuật</h3><p>' + esc(curP.name) + '</p></div>' +
              '<div class="modal-body">' + specTable(curP) + '</div>' +
            '</div>';
          sm.classList.add('open');
          return;
        }
        var spTog = e.target.closest('#pd-spec-toggle');
        if (spTog) {
          var wrap = $('#pd-hi-specs-wrap');
          if (wrap) {
            var isExp = !wrap.classList.contains('expanded');
            wrap.classList.toggle('expanded', isExp);
            spTog.setAttribute('aria-expanded', isExp ? 'true' : 'false');
            spTog.textContent = isExp ? '< Thu gọn' : 'Xem thêm >';
          }
          return;
        }
        var t = e.target.closest('[data-tab]'); if (!t) return;
        $$('.tabs button').forEach(function (b) { b.classList.remove('on'); }); $$('.tabpane').forEach(function (b) { b.classList.remove('on'); });
        t.classList.add('on'); $('#' + t.getAttribute('data-tab')).classList.add('on');
      });
    }
    var qi = $('#pd-qty'); if (qi) {
      $('#q-').onclick = function () { qi.value = Math.max(1, (parseInt(qi.value, 10) || 1) - 1); };
      $('#q\\+').onclick = function () { qi.value = Math.min(99, (parseInt(qi.value, 10) || 1) + 1); };
    }
    var box = $('#pd-img');

    // Chuyển đổi Ảnh sản phẩm <-> Xem Video
    var btn2d = $('#btn-view-2d'), btnVid = $('#btn-view-vid');
    var stageVid = $('#pd-video-stage'), vidFrame = $('#pd-video-iframe');
    function setViewMode(mode) {
      [btn2d, btnVid].forEach(function (b) { if (b) b.classList.remove('on'); });
      if (box) box.style.display = mode === '2d' ? 'flex' : 'none';
      if (stageVid) stageVid.classList.toggle('open', mode === 'vid');
      if (mode === '2d' && btn2d) btn2d.classList.add('on');
      if (mode === 'vid' && btnVid) {
        btnVid.classList.add('on');
        if (vidFrame && !vidFrame.getAttribute('src')) {
          vidFrame.setAttribute('src', 'https://www.youtube.com/embed/' + vidId + '?autoplay=1&rel=0');
        }
      } else if (vidFrame && vidFrame.getAttribute('src')) {
        // Dừng phát khi chuyển sang tab khác
        vidFrame.setAttribute('src', '');
      }
    }
    if (btn2d) btn2d.onclick = function () { setViewMode('2d'); };
    if (btnVid) btnVid.onclick = function () { setViewMode('vid'); };

    var prodLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      image: [CFG.siteUrl + p.image],
      sku: p.id,
      mpn: p.id,
      description: pageDesc,
      brand: { '@type': 'Brand', name: p.brand || 'Quảng Lợi' }
    };
    if (p.price) {
      prodLd.offers = {
        '@type': 'Offer',
        url: CFG.siteUrl + 'pages/product-detail.html?id=' + p.id,
        priceCurrency: 'VND',
        price: p.price,
        itemCondition: 'https://schema.org/NewCondition',
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: CFG.name }
      };
    }
    addJsonLd(prodLd);
    addJsonLd({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: CFG.siteUrl },
        { '@type': 'ListItem', position: 2, name: catName(p.category), item: CFG.siteUrl + 'pages/products.html?cat=' + p.category },
        { '@type': 'ListItem', position: 3, name: p.name, item: CFG.siteUrl + 'pages/product-detail.html?id=' + p.id }
      ]
    });
  }

  /* ---------- Giỏ hàng & Cổng Thanh Toán Tự Động (VietQR, MoMo, VNPay, COD) ---------- */
  function buildVietQRUrl(amount, content) {
    return 'https://img.vietqr.io/image/' + CFG.bank.bin + '-' + CFG.bank.account + '-compact2.png?amount=' + (amount || 0) + '&addInfo=' + encodeURIComponent(content || 'QUANGLOI') + '&accountName=' + encodeURIComponent(CFG.bank.holder);
  }
  function renderPaymentDetailBox(method, total, draftCode) {
    if (method === 'VietQR') {
      var qrUrl = buildVietQRUrl(total, draftCode);
      return '<div class="pay-detail-box">' +
        '<div class="qr-wrap">' +
          '<img class="qr-img" src="' + qrUrl + '" alt="Mã VietQR Quảng Lợi">' +
          '<div class="qr-info">' +
            '<div style="color:#DA251D;font-weight:800;margin-bottom:4px"><i class="fa fa-qrcode"></i> Quét mã VietQR tự động điền số tiền</div>' +
            '<div>Ngân hàng: <b>' + esc(CFG.bank.name || 'Vietcombank') + '</b></div>' +
            '<div>Số TK: <b>' + CFG.bank.account + '</b> <button type="button" class="copy-chip" data-copy="' + CFG.bank.account + '"><i class="fa fa-copy"></i> Copy</button></div>' +
            '<div>Chủ TK: <b>' + esc(CFG.bank.holder) + '</b></div>' +
            '<div>Số tiền: <b style="color:#DA251D">' + money(total) + '</b></div>' +
            '<div>Nội dung: <b>' + draftCode + '</b> <button type="button" class="copy-chip" data-copy="' + draftCode + '"><i class="fa fa-copy"></i> Copy</button></div>' +
          '</div>' +
        '</div></div>';
    }
    if (method === 'MoMo') {
      var momoQr = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent('2|99|' + CFG.momo.phone + '|QUANG LOI||0|0|' + total + '|' + draftCode + '|transfer_myqr');
      return '<div class="pay-detail-box">' +
        '<div class="qr-wrap">' +
          '<img class="qr-img" src="' + momoQr + '" alt="Mã QR MoMo">' +
          '<div class="qr-info">' +
            '<div style="color:#A50064;font-weight:800;margin-bottom:4px"><i class="fa fa-mobile"></i> Thanh toán Ví điện tử MoMo / ZaloPay</div>' +
            '<div>Số ví nhận: <b>' + CFG.momo.phone + '</b> <button type="button" class="copy-chip" data-copy="' + CFG.momo.phone + '">Copy</button></div>' +
            '<div>Đơn vị: <b>' + esc(CFG.momo.holder) + '</b></div>' +
            '<div>Số tiền: <b style="color:#A50064">' + money(total) + '</b></div>' +
            '<div>Lời nhắn: <b>' + draftCode + '</b></div>' +
          '</div>' +
        '</div></div>';
    }
    if (method === 'VNPay') {
      var vnpQr = buildVietQRUrl(total, 'VNPAY ' + draftCode);
      return '<div class="pay-detail-box">' +
        '<div class="qr-wrap">' +
          '<img class="qr-img" src="' + vnpQr + '" alt="VNPay QR">' +
          '<div class="qr-info">' +
            '<div style="color:#0284C7;font-weight:800;margin-bottom:4px"><i class="fa fa-credit-card"></i> Cổng thanh toán VNPay-QR (40+ Ngân hàng)</div>' +
            '<div>Mở ứng dụng Mobile Banking bất kỳ, chọn <b>VNPay-QR</b> và quét mã bên cạnh.</div>' +
            '<div>Số tiền tự động: <b style="color:#DA251D">' + money(total) + '</b></div>' +
            '<div>Mã giao dịch: <b>' + draftCode + '</b></div>' +
          '</div>' +
        '</div></div>';
    }
    return '';
  }

  function initCart() {
    var host = $('#cart-root');
    var draftId = 'QL' + Date.now().toString().slice(-6);
    var curPay = 'VietQR';

    function render() {
      var items = Cart.items();
      if (!items.length) {
        host.innerHTML = '<div class="main-box empty"><i class="fa fa-shopping-cart"></i><p>Giỏ hàng của Quý khách đang trống.</p><br><a class="btn btn-red" href="' + listLink('may-photocopy') + '">Khám phá sản phẩm</a></div>';
        return;
      }
      var total = Cart.total();
      var cu = QLAuth.current() || {};
      host.innerHTML = '<div class="cart-grid"><div class="main-box"><table class="cart"><thead><tr><th>Sản phẩm</th><th>Đơn giá</th><th>Số lượng</th><th>Thành tiền</th><th></th></tr></thead><tbody>' +
        items.map(function (i) {
          return '<tr><td><div class="cart-item"><img src="' + esc(resolveImg(i.p.image)) + '" alt="' + esc(i.p.name) + '"><div><a href="' + plink(i.p) + '"><b>' + esc(i.p.name) + '</b></a><div class="note">' + esc(i.p.brand) + ' · Mã: ' + i.p.id + '</div></div></div></td>' +
            '<td>' + money(i.p.price) + '</td><td><span class="qty"><button type="button" data-d="-1" data-id="' + i.p.id + '">−</button><input value="' + i.qty + '" data-q="' + i.p.id + '" inputmode="numeric" aria-label="Số lượng"><button type="button" data-d="1" data-id="' + i.p.id + '">+</button></span></td>' +
            '<td><b style="color:#DA251D">' + money(i.p.price * i.qty) + '</b></td><td><button type="button" class="rm" data-rm="' + i.p.id + '" title="Xóa"><i class="fa fa-trash"></i></button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<form class="sum" id="co" novalidate><h3>Thông tin nhận hàng & Hóa đơn</h3>' +
        '<div class="form-g"><label>Họ và tên người nhận *</label><input name="name" required value="' + esc(cu.name || '') + '" placeholder="Nguyễn Văn A"></div>' +
        '<div class="form-row"><div class="form-g"><label>Điện thoại (Zalo) *</label><input name="phone" type="tel" required value="' + esc(cu.phone || '') + '" placeholder="09xx xxx xxx"></div><div class="form-g"><label>Email nhận hóa đơn (Bill)</label><input name="email" type="email" value="' + esc(cu.email || '') + '" placeholder="email@congty.vn"></div></div>' +
        '<div class="form-g"><label>Tên công ty & MST (nếu xuất hóa đơn VAT)</label><input name="company" value="' + esc(cu.company || '') + '" placeholder="Tên công ty - Mã số thuế"></div>' +
        '<div class="form-g"><label>Địa chỉ giao & lắp đặt *</label><input name="address" required value="' + esc(cu.address || '') + '" placeholder="Số nhà, đường, quận/huyện, tỉnh/thành"></div>' +
        '<div class="form-g"><label>Ghi chú đơn hàng</label><textarea name="note" rows="2" placeholder="Thời gian nhận hàng, yêu cầu kỹ thuật..."></textarea></div>' +
        '<h3 style="margin-top:14px">Cổng thanh toán tự động</h3>' +
        '<label class="pay-opt"><input type="radio" name="pay" value="VietQR"' + (curPay === 'VietQR' ? ' checked' : '') + '><span><b>Chuyển khoản tự động VietQR (Khuyên dùng)</b><span>Tự động tạo mã QR Vietcombank đúng số tiền & nội dung đơn hàng</span></span></label>' +
        '<label class="pay-opt"><input type="radio" name="pay" value="VNPay"' + (curPay === 'VNPay' ? ' checked' : '') + '><span><b>Cổng VNPay-QR (40+ ứng dụng Ngân hàng)</b><span>Quét mã VNPay-QR thanh toán tức thì</span></span></label>' +
        '<label class="pay-opt"><input type="radio" name="pay" value="MoMo"' + (curPay === 'MoMo' ? ' checked' : '') + '><span><b>Ví điện tử MoMo / ZaloPay</b><span>Quét mã QR ví điện tử nhanh chóng</span></span></label>' +
        '<label class="pay-opt"><input type="radio" name="pay" value="COD"' + (curPay === 'COD' ? ' checked' : '') + '><span><b>Thanh toán khi nhận hàng & nghiệm thu (COD)</b><span>Kỹ thuật viên giao máy, lắp đặt và bàn giao tận nơi</span></span></label>' +
        '<div id="pay-preview">' + renderPaymentDetailBox(curPay, total, draftId) + '</div>' +
        '<div class="row"><span>Tạm tính</span><b>' + money(total) + '</b></div><div class="row"><span>Vận chuyển & Lắp đặt</span><span style="color:#16A34A;font-weight:700">Miễn phí nội thành HN</span></div>' +
        '<div class="row total"><span>Tổng thanh toán</span><span>' + money(total) + '</span></div>' +
        '<button class="btn btn-red btn-lg btn-block" type="submit" style="margin-top:12px"><i class="fa fa-check-circle"></i> Hoàn tất đặt hàng</button>' +
        '<p class="note" style="margin-top:8px;text-align:center">Đơn hàng và trạng thái thanh toán được đồng bộ tức thì vào hệ thống CRM Quảng Lợi.</p></form></div>';
    }
    host.addEventListener('click', function (e) {
      var d = e.target.closest('[data-d]'), r = e.target.closest('[data-rm]');
      if (d) { var it = Cart.get().filter(function (x) { return x.id === d.dataset.id; })[0]; Cart.setQty(d.dataset.id, it.qty + (+d.dataset.d)); render(); }
      if (r) { Cart.remove(r.dataset.rm); render(); }
    });
    host.addEventListener('change', function (e) {
      if (e.target.dataset.q) { Cart.setQty(e.target.dataset.q, parseInt(e.target.value, 10) || 1); render(); }
      if (e.target.name === 'pay') {
        curPay = e.target.value;
        var pv = $('#pay-preview');
        if (pv) pv.innerHTML = renderPaymentDetailBox(curPay, Cart.total(), draftId);
      }
    });
    host.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!checkRateLimit('order', 4000)) return toast('Hệ thống đang xử lý đơn hàng, vui lòng chờ giây lát', true);
      var f = e.target, items = Cart.items();
      var name = cleanInput(f.name.value, 100), phone = cleanInput(f.phone.value, 25), addr = cleanInput(f.address.value, 250);
      if (!name) return toast('Vui lòng nhập họ tên người nhận', true);
      if (!validPhone(phone)) return toast('Số điện thoại chưa đúng định dạng', true);
      if (!addr) return toast('Vui lòng nhập địa chỉ giao hàng', true);
      var id = 'DH-' + new Date().getFullYear() + '-' + draftId.slice(2);
      var payLabelMap = {
        VietQR: 'Chuyển khoản VietQR tự động',
        VNPay: 'Cổng thanh toán VNPay-QR',
        MoMo: 'Ví điện tử MoMo / ZaloPay',
        COD: 'Thanh toán khi nhận hàng (COD)'
      };
      var order = {
        id: id, draftCode: draftId, customerName: name, company: cleanInput(f.company.value, 150), customerPhone: phone, customerEmail: cleanInput(f.email.value, 120), address: addr,
        items: items.map(function (i) { return { id: i.p.id, name: i.p.name, price: i.p.price, quantity: i.qty }; }),
        total: Cart.total(), paymentCode: f.pay.value, paymentMethod: payLabelMap[f.pay.value] || f.pay.value,
        paymentStatus: f.pay.value === 'COD' ? 'Thanh toán khi nhận' : 'Đã tạo mã QR - Chờ đối soát',
        orderStatus: 'Mới', createdAt: nowStr(), notes: cleanInput(f.note.value, 400) || 'Đặt hàng trực tuyến qua website'
      };
      var orders = jget('ql_orders', []); orders.unshift(order); jset('ql_orders', orders);
      // Đồng bộ khách hàng mới vào danh sách Khách Hàng CRM (ql_customers)
      var custs = jget('ql_customers', []);
      var existCust = custs.filter(function (c) { return c.phone && c.phone.replace(/\s/g, '') === phone.replace(/\s/g, ''); })[0];
      if (existCust) {
        existCust.totalSpent = (existCust.totalSpent || 0) + order.total;
        existCust.ordersCount = (existCust.ordersCount || 0) + 1;
      } else {
        custs.unshift({
          id: 'KH-' + String(custs.length + 1).padStart(3, '0'),
          name: name, company: order.company || 'Cá nhân', phone: phone, email: order.customerEmail,
          address: addr, type: order.company ? 'Doanh nghiệp' : 'Cá nhân', tier: order.total >= 30000000 ? 'VIP' : 'Thường',
          totalSpent: order.total, ordersCount: 1, createdAt: todayKey(), status: 'Hoạt động', notes: 'Khách đặt đơn ' + id
        });
      }
      jset('ql_customers', custs);
      Analytics.track('checkout');
      saveLead({ name: name, phone: phone, email: order.customerEmail, company: order.company, product: 'Đơn hàng ' + id, note: order.notes, source: 'Website - Đặt hàng' });
      jset('ql_last_order', order); Cart.clear();
      location.href = ROOT + 'pages/thank-you.html?order=' + id;
    });
    render();
  }

  function buildOrderBillText(o) {
    var lines = [
      '=== HÓA ĐƠN XÁC NHẬN ĐƠN HÀNG (BILL) ===',
      CFG.name,
      'Mã đơn hàng: ' + o.id,
      'Thời gian: ' + (o.createdAt || nowStr()),
      'Khách hàng: ' + (o.customerName || '') + ' - SĐT: ' + (o.customerPhone || ''),
      o.customerEmail ? ('Email: ' + o.customerEmail) : '',
      o.company ? ('Công ty / MST: ' + o.company) : '',
      'Địa chỉ giao hàng: ' + (o.address || ''),
      'Phương thức thanh toán: ' + (o.paymentMethod || ''),
      '----------------------------------------'
    ];
    (o.items || []).forEach(function (it, idx) {
      var q = Number(it.quantity) || 1;
      var pr = Number(it.price) || 0;
      lines.push((idx + 1) + '. ' + it.name + ' | SL: ' + q + ' x ' + money(pr) + ' = ' + money(pr * q));
    });
    lines.push('----------------------------------------');
    lines.push('TỔNG THANH TOÁN: ' + money(o.total));
    if (o.notes) lines.push('Ghi chú: ' + o.notes);
    lines.push('Hotline / Zalo: ' + CFG.hotline + ' | Email: ' + CFG.email);
    lines.push('Website: https://quangloi.com.vn');
    return lines.filter(Boolean).join('\n');
  }

  function openOrderBillPrint(o) {
    var w = window.open('', '_blank', 'width=860,height=920');
    if (!w) { toast('Trình duyệt đang chặn cửa sổ bật lên — vui lòng cho phép để in hóa đơn!', true); return; }
    var logoAbs = new URL(ROOT + 'img/site/logo.png', location.href).href;
    var rows = (o.items || []).map(function (it, idx) {
      var q = Number(it.quantity) || 1;
      var pr = Number(it.price) || 0;
      return '<tr><td style="text-align:center">' + (idx + 1) + '</td><td><b>' + esc(it.name) + '</b></td><td style="text-align:center">' + q + '</td><td style="text-align:right">' + money(pr) + '</td><td style="text-align:right;font-weight:700;color:#DA251D">' + money(pr * q) + '</td></tr>';
    }).join('');
    var html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bill Đơn Hàng ' + esc(o.id) + ' - Quảng Lợi</title>' +
      '<style>body{font-family:Arial,Helvetica,sans-serif;color:#1E293B;margin:0;padding:24px;background:#F1F5F9}' +
      '.sheet{max-width:780px;margin:0 auto;background:#fff;padding:26px 32px;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.1)}' +
      '.hd{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #DA251D;padding-bottom:14px;margin-bottom:18px;gap:16px}' +
      '.hd img{height:50px}.hd-info{text-align:right;font-size:12px;line-height:1.5;color:#475569}.hd-info b{color:#0F172A;font-size:13.5px;display:block}' +
      'h1{text-align:center;font-size:20px;color:#DA251D;margin:0 0 4px;text-transform:uppercase}.sub{text-align:center;font-size:13px;color:#64748B;margin-bottom:16px}' +
      'table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:14px}th,td{border:1px solid #CBD5E1;padding:8px 10px}' +
      'th{background:#0F172A;color:#fff;text-align:left}.meta th{width:34%;background:#F8FAFC;color:#334155}' +
      '.bar{display:flex;justify-content:flex-end;gap:10px;max-width:780px;margin:0 auto 12px}.btn{padding:9px 18px;border:0;border-radius:6px;font-weight:700;cursor:pointer;font-size:13px}' +
      '.btn-p{background:#DA251D;color:#fff}.btn-c{background:#fff;border:1px solid #CBD5E1;color:#334155}' +
      '@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;padding:10px}.bar{display:none}}</style></head><body>' +
      '<div class="bar"><button class="btn btn-p" id="ql-bill-print">In / Lưu PDF Bill</button><button class="btn btn-c" id="ql-bill-close">Đóng</button></div>' +
      '<div class="sheet">' +
        '<div class="hd"><img src="' + logoAbs + '" alt="Quảng Lợi"><div class="hd-info"><b>' + esc(CFG.name) + '</b>MST: ' + esc(CFG.mst) + ' · ' + esc(CFG.address) + '<br>Hotline/Zalo: ' + esc(CFG.hotline) + ' · Email: ' + esc(CFG.email) + '</div></div>' +
        '<h1>HÓA ĐƠN XÁC NHẬN ĐƠN HÀNG (BILL)</h1><div class="sub">Mã đơn: <b>' + esc(o.id) + '</b> · Ngày đặt: ' + esc(o.createdAt || nowStr()) + '</div>' +
        '<table class="meta"><tbody>' +
          '<tr><th>Khách hàng</th><td><b>' + esc(o.customerName || '') + '</b> — SĐT: ' + esc(o.customerPhone || '') + '</td></tr>' +
          (o.customerEmail ? '<tr><th>Email</th><td>' + esc(o.customerEmail) + '</td></tr>' : '') +
          (o.company ? '<tr><th>Công ty / MST</th><td>' + esc(o.company) + '</td></tr>' : '') +
          '<tr><th>Địa chỉ giao hàng</th><td>' + esc(o.address || '') + '</td></tr>' +
          '<tr><th>Phương thức thanh toán</th><td><b>' + esc(o.paymentMethod || '') + '</b></td></tr>' +
        '</tbody></table>' +
        '<table><thead><tr><th style="width:44px;text-align:center">STT</th><th>Sản phẩm</th><th style="width:54px;text-align:center">SL</th><th style="width:120px;text-align:right">Đơn giá</th><th style="width:130px;text-align:right">Thành tiền</th></tr></thead>' +
        '<tbody>' + rows + '<tr style="background:#FFF5F5"><td colspan="4" style="text-align:right;font-weight:700">TỔNG THANH TOÁN</td><td style="text-align:right;font-weight:800;font-size:15px;color:#DA251D">' + money(o.total) + '</td></tr></tbody></table>' +
      '</div></body></html>';
    w.document.open(); w.document.write(html); w.document.close();
    var pb = w.document.getElementById('ql-bill-print'); if (pb) pb.addEventListener('click', function () { w.print(); });
    var cb = w.document.getElementById('ql-bill-close'); if (cb) cb.addEventListener('click', function () { w.close(); });
  }

  /* ---------- Trang cảm ơn (Hiển thị mã VietQR + Gửi Bill qua Zalo & Email) ---------- */
  function initThanks() {
    var o = jget('ql_last_order', null), root = $('#ty-root');
    if (!o || o.id !== qs('order')) { root.innerHTML = '<div class="main-box empty"><i class="fa fa-check-circle"></i><p>Cảm ơn Quý khách đã tin tưởng Quảng Lợi.</p><br><a class="btn btn-red" href="' + ROOT + 'index.html">Về trang chủ</a></div>'; return; }
    var qrBlock = (o.paymentCode && o.paymentCode !== 'COD') ? renderPaymentDetailBox(o.paymentCode, o.total, o.draftCode || o.id) : '';
    var billText = buildOrderBillText(o);
    var mailToTarget = o.customerEmail ? o.customerEmail : CFG.email;
    var mailCcParam = (o.customerEmail && CFG.email && o.customerEmail.toLowerCase() !== CFG.email.toLowerCase()) ? ('&cc=' + encodeURIComponent(CFG.email)) : '';
    var mailtoHref = 'mailto:' + encodeURIComponent(mailToTarget) + '?subject=' + encodeURIComponent('[Quảng Lợi] Hóa đơn xác nhận đơn hàng ' + o.id) + mailCcParam + '&body=' + encodeURIComponent(billText);

    root.innerHTML = '<div class="content-box" style="text-align:center"><div style="font-size:60px;color:#16A34A"><i class="fa fa-check-circle"></i></div><h1 style="border:0">Đặt Hàng Thành Công!</h1>' +
      '<p>Mã đơn hàng: <b style="color:#DA251D;font-size:20px">' + esc(o.id) + '</b></p><p>Đơn hàng đã được đồng bộ vào hệ thống Quản trị CRM Quảng Lợi. Phòng kinh doanh sẽ gọi xác nhận ngay.</p>' +
      '<div id="ty-bill-status" style="max-width:620px;margin:12px auto;padding:10px 14px;border-radius:8px;background:#EFF6FF;border:1px solid #BFDBFE;color:#1E40AF;font-size:13px;line-height:1.5;text-align:left;">' +
        '<i class="fa fa-spinner fa-spin"></i> Đang khởi tạo &amp; gửi Bill đơn hàng qua Email' + (o.customerEmail ? (' (' + esc(o.customerEmail) + ')') : '') + ' và Zalo...' +
      '</div>' +
      '<div style="text-align:left;max-width:620px;margin:14px auto">' + qrBlock + '</div>' +
      '<table class="spec" style="text-align:left;margin:16px 0"><tbody>' + o.items.map(function (i) { return '<tr><td>' + esc(i.name) + '</td><td>' + i.quantity + ' × ' + money(i.price) + '</td></tr>'; }).join('') +
      '<tr><td><b>Tổng thanh toán</b></td><td><b style="color:#DA251D">' + money(o.total) + '</b></td></tr>' +
      '<tr><td>Phương thức thanh toán</td><td>' + esc(o.paymentMethod) + '</td></tr>' +
      (o.customerEmail ? '<tr><td>Email nhận Bill</td><td>' + esc(o.customerEmail) + '</td></tr>' : '') +
      '<tr><td>Địa chỉ nhận hàng</td><td>' + esc(o.address) + '</td></tr></tbody></table>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
        '<a class="btn btn-red btn-lg" href="' + ROOT + 'index.html">Tiếp tục mua sắm</a>' +
        '<a class="btn btn-lg" id="btn-ty-zalo-bill" style="background:#0068FF;color:#fff" href="' + safeLink(CFG.zalo, 'https://zalo.me/0913524260') + '" target="_blank" rel="noopener" data-track="zalo"><i class="fa fa-comments"></i> Gửi bill qua Zalo</a>' +
        '<a class="btn btn-lg" id="btn-ty-email-bill" style="background:#EA580C;color:#fff" href="' + mailtoHref + '"><i class="fa fa-envelope"></i> Gửi bill qua Email</a>' +
        '<button type="button" class="btn btn-lg" id="btn-ty-print-bill" style="background:#334155;color:#fff"><i class="fa fa-print"></i> In / Lưu Bill (PDF)</button>' +
        '<a class="btn btn-green btn-lg" href="' + tel(CFG.hotline) + '" data-track="hotline"><i class="fa fa-phone"></i> Hotline ' + esc(CFG.hotline) + '</a>' +
      '</div></div>';

    var statusEl = $('#ty-bill-status');
    var serverEmailActive = false;
    function sendBillViaServer(isManual) {
      if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
        if (statusEl) {
          statusEl.style.background = '#F0FDF4';
          statusEl.style.borderColor = '#86EFAC';
          statusEl.style.color = '#166534';
          statusEl.innerHTML = '<i class="fa fa-check-circle"></i> <b>Bill đơn hàng đã sẵn sàng!</b> Bấm <b>"Gửi bill qua Zalo"</b> (tự sao chép nội dung Bill) hoặc <b>"Gửi bill qua Email"</b> bên dưới để gửi ngay.';
        }
        return Promise.resolve({ ok: false, offline: true });
      }
      return window.fetch('/api/send-order-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: o,
          shop: { name: CFG.name, hotline: CFG.hotline, email: CFG.email, address: CFG.address }
        })
      }).then(function (r) { return r && r.ok ? r.json() : null; }).then(function (res) {
        if (res && res.emailSent) {
          serverEmailActive = true;
          if (statusEl) {
            statusEl.style.background = '#F0FDF4';
            statusEl.style.borderColor = '#86EFAC';
            statusEl.style.color = '#166534';
            statusEl.innerHTML = '<i class="fa fa-check-circle"></i> <b>Đã tự động gửi Bill đơn hàng qua Email</b> tới ' +
              esc((res.emailTo || []).join(', ')) + '! Quý khách cũng có thể bấm <b>"Gửi bill qua Zalo"</b> bên dưới để gửi kèm ảnh chuyển khoản cho nhân viên xác nhận nhanh.';
          }
          if (isManual) toast('Đã gửi lại Bill đơn hàng qua Email thành công!');
        } else {
          if (statusEl) {
            statusEl.style.background = '#FFFBEB';
            statusEl.style.borderColor = '#FDE68A';
            statusEl.style.color = '#92400E';
            statusEl.innerHTML = '<i class="fa fa-paper-plane"></i> <b>Gửi Bill xác nhận đơn hàng:</b> Bấm <b>"Gửi bill qua Zalo"</b> (hệ thống tự sao chép toàn bộ thông tin Bill để dán vào Zalo) và <b>"Gửi bill qua Email"</b> bên dưới để lưu &amp; nhận hóa đơn.';
          }
        }
        return res;
      }).catch(function () {
        if (statusEl) {
          statusEl.style.background = '#FFFBEB';
          statusEl.style.borderColor = '#FDE68A';
          statusEl.style.color = '#92400E';
          statusEl.innerHTML = '<i class="fa fa-paper-plane"></i> <b>Bill đơn hàng đã sẵn sàng!</b> Bấm <b>"Gửi bill qua Zalo"</b> hoặc <b>"Gửi bill qua Email"</b> bên dưới.';
        }
        return null;
      });
    }

    var sentKey = 'ql_bill_sent_' + o.id;
    if (!sessionStorage.getItem(sentKey)) {
      sessionStorage.setItem(sentKey, '1');
      sendBillViaServer(false);
    } else if (statusEl) {
      statusEl.style.background = '#F0FDF4';
      statusEl.style.borderColor = '#86EFAC';
      statusEl.style.color = '#166534';
      statusEl.innerHTML = '<i class="fa fa-check-circle"></i> <b>Bill đơn hàng ' + esc(o.id) + ' đã sẵn sàng!</b> Bấm <b>"Gửi bill qua Zalo"</b> hoặc <b>"Gửi bill qua Email"</b> bên dưới.';
    }

    var btnZalo = $('#btn-ty-zalo-bill');
    if (btnZalo) {
      btnZalo.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(billText).catch(function () {});
        }
        toast('Đã sao chép nội dung Bill! Hãy dán (Ctrl+V) vào khung chat Zalo để gửi ngay.');
      });
    }
    var btnEmail = $('#btn-ty-email-bill');
    if (btnEmail) {
      btnEmail.addEventListener('click', function (ev) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(billText).catch(function () {});
        }
        if (serverEmailActive) {
          ev.preventDefault();
          sendBillViaServer(true);
        } else {
          toast('Đang mở ứng dụng Email với đầy đủ nội dung Bill đơn hàng ' + o.id + '!');
        }
      });
    }
    var btnPrint = $('#btn-ty-print-bill');
    if (btnPrint) {
      btnPrint.addEventListener('click', function () { openOrderBillPrint(o); });
    }
  }

  /* ---------- Cho thuê & Liên hệ ---------- */
  function initRental() {
    var plansHost = $('#rental-plans');
    if (plansHost && Array.isArray(SITE_CMS.rentalPlans) && SITE_CMS.rentalPlans.length) {
      plansHost.innerHTML = SITE_CMS.rentalPlans.map(function (pl) {
        var feats = Array.isArray(pl.features) ? pl.features : String(pl.features || '').split(/\r?\n/).filter(Boolean);
        var btnCls = pl.hot ? 'btn btn-red btn-block' : 'btn btn-line btn-block';
        return '<div class="plan' + (pl.hot ? ' hot' : '') + '">' +
          '<h3>' + esc(pl.name || '') + '</h3>' +
          '<div class="pr">' + esc(pl.price || '') + ' <small>' + esc(pl.unit || '/ tháng') + '</small></div>' +
          '<p class="note">' + esc(pl.sub || '') + '</p>' +
          '<ul>' + feats.map(function (f) { return '<li><i class="fa fa-check"></i>' + esc(f) + '</li>'; }).join('') + '</ul>' +
          '<button class="' + btnCls + '" data-lead="' + esc(pl.leadLabel || ('Thuê máy ' + pl.name)) + '" data-title="Đăng ký thuê máy photocopy">' + esc(pl.cta || 'Nhận báo giá gói này') + '</button>' +
        '</div>';
      }).join('');
    }
    var host = $('#rental-list'); if (!host) return;
    var rentalProds = [];
    if (Array.isArray(SITE_CMS.rentalProductIds) && SITE_CMS.rentalProductIds.length) {
      rentalProds = SITE_CMS.rentalProductIds.map(byId).filter(Boolean);
    }
    if (!rentalProds.length) rentalProds = inCat('cho-thue');
    host.innerHTML = grid(rentalProds);
  }
  function initContactForm() {
    var f = $('#contact-form'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), company: f.company ? f.company.value.trim() : '', product: f.product ? f.product.value.trim() : '', note: f.note.value.trim(), source: 'Website - Trang liên hệ' };
      if (!d.name) return toast('Vui lòng nhập họ tên', true);
      if (!validPhone(d.phone)) return toast('Số điện thoại chưa đúng định dạng', true);
      saveLead(d); f.reset(); toast('Đã gửi yêu cầu! Chúng tôi sẽ liên hệ sớm nhất.');
    });
    var pre = qs('product'); if (pre && f.product) f.product.value = pre;
  }

  /* ---------- Hiệu ứng đếm số từ 1 (Những Con Số Biết Nói) ---------- */
  function initStatsCounter() {
    var nums = $$('.stat-num[data-count]');
    if (!nums.length) return;
    function runCount(el) {
      if (el.getAttribute('data-done')) return;
      el.setAttribute('data-done', '1');
      var target = parseInt(el.getAttribute('data-count'), 10) || 1;
      var suffix = el.getAttribute('data-suffix') || '';
      var dur = 1400;
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        var val = Math.max(1, Math.round(1 + (target - 1) * eased));
        el.textContent = val + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target + suffix;
      }
      el.textContent = '1' + suffix;
      requestAnimationFrame(step);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            runCount(en.target);
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.25 });
      nums.forEach(function (el) { io.observe(el); });
    } else {
      nums.forEach(runCount);
    }
  }

  var _lastCloudSyncAt = 0;
  function syncFromCloudServer(force) {
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) return;
    var nowMs = Date.now();
    if (!force && nowMs - _lastCloudSyncAt < 2500) return;
    _lastCloudSyncAt = nowMs;
    window.fetch('/api/site-data?t=' + nowMs, { cache: 'no-store' }).then(function (r) {
      return r && r.ok ? r.json() : null;
    }).then(function (cloud) {
      if (!cloud || !cloud.ok) return;
      var needsUiRefresh = false;

      if (cloud.settings && cloud.settings.data && cloud.settings.ts) {
        var appliedStgTs = localStorage.getItem('ql_cloud_applied_settings_ts') || '';
        var stgLocalTs = Number(localStorage.getItem('ql_settings_updated_at') || 0);
        if (String(cloud.settings.ts) !== appliedStgTs || cloud.settings.ts > stgLocalTs) {
          jset('ql_settings', cloud.settings.data);
          localStorage.setItem('ql_settings_updated_at', String(cloud.settings.ts));
          localStorage.setItem('ql_cloud_applied_settings_ts', String(cloud.settings.ts));
          applySavedSettingsObj(cloud.settings.data);
          needsUiRefresh = true;
        }
      }
      if (cloud.categories && Array.isArray(cloud.categories.data) && cloud.categories.ts) {
        var appliedCatTs = localStorage.getItem('ql_cloud_applied_categories_ts') || '';
        var catLocalTs = Number(localStorage.getItem('ql_categories_updated_at') || 0);
        if (String(cloud.categories.ts) !== appliedCatTs || cloud.categories.ts > catLocalTs) {
          CATS = cloud.categories.data;
          jset('ql_categories', CATS);
          localStorage.setItem('ql_categories_updated_at', String(cloud.categories.ts));
          localStorage.setItem('ql_cloud_applied_categories_ts', String(cloud.categories.ts));
          needsUiRefresh = true;
        }
      }
      if (cloud.siteCms && cloud.siteCms.data && cloud.siteCms.ts) {
        var appliedCmsTs = localStorage.getItem('ql_cloud_applied_siteCms_ts') || '';
        var cmsLocalTs = Number(localStorage.getItem('ql_site_cms_updated_at') || 0);
        if (String(cloud.siteCms.ts) !== appliedCmsTs || cloud.siteCms.ts > cmsLocalTs) {
          _cloudCmsTs = Number(cloud.siteCms.ts) || 0;
          SITE_CMS = cloud.siteCms.data;
          if (window.QLSec && window.QLSec.idb) {
            window.QLSec.idb.set('quangloi_site_cms', { ts: cloud.siteCms.ts, cms: SITE_CMS }).catch(function () {});
          }
          try {
            localStorage.setItem('ql_site_cms', JSON.stringify(SITE_CMS));
            localStorage.removeItem('ql_site_cms_idb');
          } catch (e) {
            localStorage.removeItem('ql_site_cms');
            localStorage.setItem('ql_site_cms_idb', '1');
          }
          localStorage.setItem('ql_site_cms_updated_at', String(cloud.siteCms.ts));
          localStorage.setItem('ql_cloud_applied_siteCms_ts', String(cloud.siteCms.ts));
          needsUiRefresh = true;
        }
      }
      var cloudBase = (window.QL_PRODUCTS || []).slice();
      var cloudProds = (cloud.products && cloud.products.delta && window.QLSec && window.QLSec.mergeProductsDelta)
        ? window.QLSec.mergeProductsDelta(cloudBase, cloud.products.delta, false)
        : (cloud.products && Array.isArray(cloud.products.data) ? cloud.products.data : null);
      if (Array.isArray(cloudProds) && cloud.products.ts) {
        var appliedProdTs = localStorage.getItem('ql_cloud_applied_products_ts') || '';
        var prodLocalTs = Number(localStorage.getItem('ql_products_updated_at') || 0);
        if (String(cloud.products.ts) !== appliedProdTs || cloud.products.ts > prodLocalTs) {
          _cloudProductsTs = Number(cloud.products.ts) || 0;
          var normalized = (window.QLSec && window.QLSec.normalizeListForSide)
            ? window.QLSec.normalizeListForSide(cloudProds, false)
            : cloudProds;
          window.__QL_IDB_PRODUCTS = normalized;
          if (window.QLSec && window.QLSec.syncProductsStorage) {
            window.QLSec.syncProductsStorage(normalized, cloudBase, cloud.products.ts);
          } else {
            jset('ql_products', normalized);
            localStorage.setItem('ql_products_updated_at', String(cloud.products.ts));
          }
          localStorage.setItem('ql_cloud_applied_products_ts', String(cloud.products.ts));
          P = loadCatalog();
          if (window.QL) window.QL.products = P;
          needsUiRefresh = true;
        }
      }
      if (needsUiRefresh) {
        INITIAL_SYNC_STAMP = getAdminSyncStamp();
        header(); footer(); syncWebAuthUI(); renderNews(); Compare.renderTray();
        if (PAGE === 'home') initHome();
        if (PAGE === 'products') initProducts();
        if (PAGE === 'detail') initDetail();
        if (PAGE === 'rental') initRental();
      }
    }).catch(function () {});
  }

  /* ---------- Khởi động ---------- */
  function boot() {
    Analytics.track('pageview', PAGE || 'home');
    header(); footer(); syncWebAuthUI(); renderNews(); renderAwardsGallery(); initStatsCounter(); Cart.badge(); Compare.renderTray(); globalEvents(); leadModal(); chatbot(); injectBaseSEO();
    if (PAGE === 'home') initHome();
    if (PAGE === 'products') initProducts();
    if (PAGE === 'detail') initDetail();
    if (PAGE === 'cart') initCart();
    if (PAGE === 'thanks') initThanks();
    if (PAGE === 'rental') initRental();
    initContactForm();
    refreshCmsFromIDB();
    hydrateStorefrontFromIDB();
    syncFromCloudServer();
  }
  window.QL = { CFG: CFG, Cart: Cart, Compare: Compare, Analytics: Analytics, Auth: QLAuth, openAuth: openAuthModal, openLead: openLead, products: P, money: money };
  function getAdminSyncStamp() {
    return [
      localStorage.getItem('ql_products_updated_at') || '',
      localStorage.getItem('ql_site_cms_updated_at') || '',
      localStorage.getItem('ql_settings_updated_at') || '',
      localStorage.getItem('ql_categories_updated_at') || ''
    ].join('|');
  }
  var INITIAL_SYNC_STAMP = getAdminSyncStamp();
  function reloadIfAdminChanged() {
    if (getAdminSyncStamp() !== INITIAL_SYNC_STAMP) location.reload();
  }
  window.addEventListener('storage', function (e) {
    if (!e.key) return;
    if (/^ql_(products|site_cms|settings|categories)|^quangloi_site_cms_idb/.test(e.key)) location.reload();
  });
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      var qlCmsChannel = new BroadcastChannel('ql_cms_sync');
      qlCmsChannel.onmessage = function () { location.reload(); };
    }
  } catch (e) { /* ignore */ }
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) reloadIfAdminChanged();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      reloadIfAdminChanged();
      syncFromCloudServer(false);
    }
  });
  window.addEventListener('focus', function () {
    reloadIfAdminChanged();
    syncFromCloudServer(false);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
