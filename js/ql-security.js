/* ==========================================================
   QUẢNG LỢI - ql-security.js
   Thư viện bảo mật dùng chung cho Website & CRM:
   - escapeHTML / escapeJS: chống XSS khi chèn dữ liệu vào HTML
   - safeUrl: chặn giao thức nguy hiểm (javascript:, data:, vbscript:...)
   - sanitizeHTML: lọc HTML giàu định dạng trong tài liệu "trơ" (DOMParser),
     không có thẻ/thuộc tính nào được thực thi trong lúc lọc
   - hashPassword / verifyPassword: PBKDF2-SHA256 (WebCrypto), muối ngẫu nhiên
     riêng từng tài khoản, 600.000 vòng lặp (khuyến nghị OWASP 2023)

   LƯU Ý: Đây là site tĩnh (GitHub Pages), mọi dữ liệu nằm trong trình duyệt.
   Các biện pháp ở đây chỉ GIẢM rủi ro; xác thực thật cần máy chủ (backend).
   ========================================================== */
(function (window) {
  'use strict';

  var PBKDF2_ITER = 600000;
  var PBKDF2_PREFIX = 'pbkdf2-sha256';

  function escapeHTML(str) {
    return String(str == null ? '' : str).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  // Dùng cho giá trị nằm trong chuỗi JS bên trong thuộc tính HTML, ví dụ onclick="fn('${...}')"
  function escapeJS(str) {
    var s = String(str == null ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '\\"')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    return escapeHTML(s);
  }

  /**
   * Trả về URL an toàn để gán vào href/src, hoặc fallback nếu URL dùng giao thức lạ.
   * Cho phép: đường dẫn tương đối, #anchor, ?query, http(s):, mailto:, tel:, sms:, zalo/viber links qua https.
   */
  function safeUrl(url, fallback) {
    var fb = fallback == null ? '#' : fallback;
    if (url == null) return fb;
    var raw = String(url).trim();
    if (!raw) return fb;
    // Bỏ ký tự điều khiển / khoảng trắng mà trình duyệt bỏ qua khi phân tích giao thức (vd "java\tscript:")
    var probe = raw.replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase();
    // Giải mã thực thể HTML phổ biến dùng để lách bộ lọc (&#106;avascript:, &colon;)
    probe = probe.replace(/&#x?[0-9a-f]+;?|&colon;?|&tab;?|&newline;?/gi, '');
    var m = probe.match(/^([a-z][a-z0-9+.\-]*):/);
    if (!m) {
      // Không có giao thức => đường dẫn tương đối. Chặn "//" (protocol-relative) và "\\" để tránh chuyển hướng lạ.
      if (/^[\\/]{2}/.test(probe)) return 'https:' + raw.replace(/^[\\/]+/, '//');
      return raw;
    }
    var scheme = m[1];
    if (scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel' || scheme === 'sms') return raw;
    return fb;
  }

  // URL cho ảnh: ngoài http(s) và đường dẫn tương đối, cho phép data:image/* và blob:
  function safeImgUrl(url, fallback) {
    var raw = String(url == null ? '' : url).trim();
    if (/^data:image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml);/i.test(raw)) return raw;
    if (/^blob:/i.test(raw)) return raw;
    var u = safeUrl(raw, fallback == null ? '' : fallback);
    return /^(mailto|tel|sms):/i.test(u) ? (fallback || '') : u;
  }

  /**
   * Lọc HTML theo danh sách trắng. Nội dung được phân tích bằng DOMParser trong một
   * tài liệu không gắn với trang => <img onerror>, <script>... KHÔNG chạy trong lúc lọc.
   * opts.allowedTags: {TAG:1}; opts.onElement(el): hook tuỳ biến từng phần tử (sau khi đã lọc thuộc tính)
   * Trả về { doc, body } để hàm gọi tiếp tục xử lý rồi lấy body.innerHTML.
   */
  // Bộ lọc CSS inline an toàn: chỉ giữ căn lề, cỡ chữ, màu chữ, độ rộng ảnh
  function basicStyleFilter(css) {
    var out = [];
    var v = String(css || '');
    var ma = v.match(/text-align\s*:\s*(left|center|right|justify)/i); if (ma) out.push('text-align:' + ma[1].toLowerCase());
    var mf = v.match(/font-size\s*:\s*(\d{1,2})px/i); if (mf) out.push('font-size:' + mf[1] + 'px');
    var mc = v.match(/(?:^|;)\s*color\s*:\s*(#[0-9a-f]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/i); if (mc) out.push('color:' + mc[1]);
    var mw = v.match(/(?:^|;)\s*(max-)?width\s*:\s*(\d{1,3})(%|px)/i); if (mw) out.push((mw[1] || '') + 'width:' + mw[2] + mw[3]);
    return out.join(';');
  }

  function parseInert(rawHtml) {
    var doc = new DOMParser().parseFromString('<!DOCTYPE html><html><head></head><body>' + String(rawHtml || '') + '</body></html>', 'text/html');
    return { doc: doc, body: doc.body };
  }

  var DEFAULT_TAGS = { P: 1, DIV: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, SPAN: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1 };
  var DROP_WITH_CONTENT = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, TEMPLATE: 1, NOSCRIPT: 1, SVG: 1, MATH: 1, FORM: 1, INPUT: 1, BUTTON: 1, TEXTAREA: 1, SELECT: 1, FRAME: 1, FRAMESET: 1, BASE: 1 };

  function sanitizeHTML(rawHtml, opts) {
    opts = opts || {};
    var allowed = opts.allowedTags || DEFAULT_TAGS;
    var p = parseInert(rawHtml);
    var doc = p.doc;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
        if (ch.nodeType === 8) { ch.remove(); return; } // comment
        if (ch.nodeType !== 1) return;
        var tag = ch.tagName.toUpperCase();
        if (DROP_WITH_CONTENT[tag]) { ch.remove(); return; }
        if (!allowed[tag]) {
          var rep = doc.createElement('span');
          rep.textContent = ch.textContent || '';
          ch.replaceWith(rep);
          return;
        }
        Array.prototype.slice.call(ch.attributes).forEach(function (at) {
          var nm = at.name.toLowerCase();
          var keep = false;
          if (tag === 'A' && nm === 'href') {
            var href = safeUrl(at.value, '');
            if (href) { ch.setAttribute('href', href); keep = true; }
          } else if (tag === 'IMG' && (nm === 'src' || nm === 'alt' || nm === 'width' || nm === 'height')) {
            if (nm === 'src') {
              var src = safeImgUrl(at.value, '');
              if (src) { ch.setAttribute('src', src); keep = true; }
            } else keep = true;
          } else if ((tag === 'TD' || tag === 'TH') && (nm === 'colspan' || nm === 'rowspan')) {
            keep = /^\d{1,2}$/.test(at.value);
          } else if (nm === 'class' && opts.allowClass) {
            keep = /^[A-Za-z0-9_\- ]{0,120}$/.test(at.value);
          } else if (nm === 'style' && opts.styleFilter) {
            var css = opts.styleFilter(at.value);
            if (css) { ch.setAttribute('style', css); keep = true; }
          }
          if (!keep) ch.removeAttribute(at.name);
        });
        if (tag === 'A') { ch.setAttribute('rel', 'noopener noreferrer nofollow'); ch.setAttribute('target', '_blank'); }
        if (opts.onElement) opts.onElement(ch, tag);
        walk(ch);
      });
    })(p.body);
    return opts.returnDom ? p : p.body.innerHTML;
  }

  /* ---------------- Mật khẩu: PBKDF2-SHA256 qua WebCrypto ---------------- */
  function b64(bytes) {
    var s = '';
    var arr = new Uint8Array(bytes);
    for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s);
  }
  function unb64(str) {
    var bin = atob(str), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function randomBytes(n) {
    var a = new Uint8Array(n);
    window.crypto.getRandomValues(a);
    return a;
  }
  function randomToken(n) {
    return b64(randomBytes(n || 32)).replace(/[+/=]/g, function (c) { return { '+': '-', '/': '_', '=': '' }[c]; });
  }
  function hasSubtle() {
    return !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false);
  }

  function pbkdf2(password, saltBytes, iterations) {
    var enc = new TextEncoder();
    return window.crypto.subtle.importKey('raw', enc.encode(String(password || '')), { name: 'PBKDF2' }, false, ['deriveBits'])
      .then(function (key) {
        return window.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iterations }, key, 256);
      });
  }

  function hashPassword(password) {
    if (!hasSubtle()) return Promise.reject(new Error('Trình duyệt không hỗ trợ WebCrypto (cần mở trang qua https:// hoặc http://localhost).'));
    var salt = randomBytes(16);
    return pbkdf2(password, salt, PBKDF2_ITER).then(function (bits) {
      return PBKDF2_PREFIX + '$' + PBKDF2_ITER + '$' + b64(salt) + '$' + b64(bits);
    });
  }

  function constantTimeEqual(a, b) {
    a = String(a); b = String(b);
    if (a.length !== b.length) return false;
    var r = 0;
    for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return r === 0;
  }

  // Hàm băm CŨ (không an toàn) — CHỈ dùng để nhận diện & nâng cấp mật khẩu đã lưu từ phiên bản trước.
  function legacyHash(rawPass) {
    var str = 'QL_SEC_2026_SALT::' + String(rawPass || '') + '::QUANGLOI_B2B';
    var h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length;
    var h3 = 0x9e3779b9 ^ str.length, h4 = 0x85ebca6b ^ str.length;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
      h3 = Math.imul(h3 ^ ch, 2246822519);
      h4 = Math.imul(h4 ^ ch, 3266489917);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
    h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);
    var hex = function (n) { return (n >>> 0).toString(16).padStart(8, '0'); };
    return 'sha256$' + hex(h1) + hex(h2) + hex(h3) + hex(h4);
  }

  // Băm (theo hàm cũ) của các mật khẩu mặc định đã bị lộ công khai trên GitHub.
  // Không lưu mật khẩu gốc: chỉ dùng để phát hiện tài khoản còn dùng mật khẩu bị lộ và buộc đổi.
  var LEAKED_LEGACY_HASHES = [
    'sha256$1178baa29416ae827a1766416cf63156',
    'sha256$89e73f7f95e1f42564600469242a6479',
    'sha256$efb8fe0ca627935d7ced31015bcb4e46',
    'sha256$3a473971b3f700216fb2c05d9470ef9d',
    'sha256$f24d6a90e040d64dde69f2a3be469150'
  ];

  /**
   * Kiểm tra mật khẩu với chuỗi băm đã lưu.
   * Trả về Promise<{ ok, legacy, leaked }>: legacy=true nghĩa là cần nâng cấp băm; leaked=true nghĩa là bắt buộc đổi mật khẩu.
   */
  function verifyPassword(password, stored) {
    stored = String(stored || '');
    if (stored.indexOf(PBKDF2_PREFIX + '$') === 0) {
      var parts = stored.split('$');
      var iter = parseInt(parts[1], 10);
      if (!(iter >= 100000) || !parts[2] || !parts[3]) return Promise.resolve({ ok: false });
      if (!hasSubtle()) return Promise.reject(new Error('Trình duyệt không hỗ trợ WebCrypto.'));
      return pbkdf2(password, unb64(parts[2]), iter).then(function (bits) {
        return { ok: constantTimeEqual(b64(bits), parts[3]), legacy: false, leaked: false };
      });
    }
    if (stored.indexOf('sha256$') === 0) {
      var h = legacyHash(password);
      var ok = constantTimeEqual(h, stored);
      return Promise.resolve({ ok: ok, legacy: ok, leaked: ok && LEAKED_LEGACY_HASHES.indexOf(h) > -1 });
    }
    return Promise.resolve({ ok: false });
  }

  function isLeakedLegacyHash(stored) {
    return LEAKED_LEGACY_HASHES.indexOf(String(stored || '')) > -1;
  }

  // Chính sách mật khẩu: >= 10 ký tự, có chữ và số, không trùng danh sách mật khẩu đã lộ / quá phổ biến
  var WEAK = ['quangloi123a@', 'quangloi2024', 'quangloi@2026', 'sales@2026', 'tech@2026', '1234567890', 'password123', 'admin12345', 'qwerty12345'];
  function checkPasswordPolicy(pw) {
    pw = String(pw || '');
    if (pw.length < 10) return 'Mật khẩu phải có tối thiểu 10 ký tự.';
    if (!/[A-Za-zÀ-ỹ]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu phải có cả chữ và số.';
    if (WEAK.indexOf(pw.toLowerCase()) > -1) return 'Mật khẩu này đã bị lộ hoặc quá phổ biến, vui lòng chọn mật khẩu khác.';
    return '';
  }

  // Chống dò mật khẩu: đếm lần sai trong sessionStorage + localStorage, độ trễ tăng dần.
  // (Trên site tĩnh không thể chặn tuyệt đối — kẻ tấn công có thể xoá bộ nhớ trình duyệt — nhưng PBKDF2 làm mỗi lần thử chậm.)
  function guardKey(scope) { return 'ql_guard_' + scope; }
  function readGuard(scope) {
    var g = { count: 0, lockUntil: 0 };
    try {
      var a = JSON.parse(localStorage.getItem(guardKey(scope)) || 'null');
      var b = JSON.parse(sessionStorage.getItem(guardKey(scope)) || 'null');
      [a, b].forEach(function (x) {
        if (x) { g.count = Math.max(g.count, x.count || 0); g.lockUntil = Math.max(g.lockUntil, x.lockUntil || 0); }
      });
    } catch (e) { /* ignore */ }
    return g;
  }
  function writeGuard(scope, g) {
    try {
      localStorage.setItem(guardKey(scope), JSON.stringify(g));
      sessionStorage.setItem(guardKey(scope), JSON.stringify(g));
    } catch (e) { /* ignore */ }
  }
  function guardCheck(scope) {
    var g = readGuard(scope);
    if (g.lockUntil && Date.now() < g.lockUntil) return Math.ceil((g.lockUntil - Date.now()) / 1000);
    return 0;
  }
  function guardFail(scope) {
    var g = readGuard(scope);
    g.count = (g.count || 0) + 1;
    if (g.count >= 5) {
      // 5 lần: 1 phút, 6: 2 phút, 7: 4 phút ... tối đa 1 giờ
      g.lockUntil = Date.now() + Math.min(3600, 60 * Math.pow(2, g.count - 5)) * 1000;
    }
    writeGuard(scope, g);
    return g;
  }
  function guardReset(scope) {
    try { localStorage.removeItem(guardKey(scope)); sessionStorage.removeItem(guardKey(scope)); } catch (e) { /* ignore */ }
  }

  // =========================================================================
  // INDEXEDDB UNLIMITED STORAGE + DELTA CATALOG SYNC (Tránh tràn 5MB localStorage)
  // =========================================================================
  var IDB_NAME = 'QuangLoiEcommerceDB';
  var IDB_STORE = 'kv';
  var _idbPromise = null;

  function openIDB() {
    if (_idbPromise) return _idbPromise;
    if (typeof window.indexedDB === 'undefined') return Promise.resolve(null);
    _idbPromise = new Promise(function (resolve) {
      try {
        var req = window.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = function (e) { resolve(e.target.result); };
        req.onerror = function () { _idbPromise = null; resolve(null); };
      } catch (e) { _idbPromise = null; resolve(null); }
    });
    return _idbPromise;
  }

  var idb = {
    get: function (key) {
      return openIDB().then(function (db) {
        if (!db) return null;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(IDB_STORE, 'readonly');
            var req = tx.objectStore(IDB_STORE).get(key);
            req.onsuccess = function () { resolve(req.result === undefined ? null : req.result); };
            req.onerror = function () { resolve(null); };
          } catch (e) { resolve(null); }
        });
      });
    },
    set: function (key, val) {
      return openIDB().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(val, key);
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
            tx.onabort = function () { resolve(false); };
          } catch (e) { resolve(false); }
        });
      });
    },
    del: function (key) {
      return openIDB().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete(key);
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
          } catch (e) { resolve(false); }
        });
      });
    }
  };

  function normImgPath(img, forAdmin) {
    var s = String(img || '').trim();
    if (!s) return forAdmin ? '../img/site/logo.png' : 'img/site/logo.png';
    if (/^(https?:|data:|blob:|\/)/i.test(s)) return s;
    if (forAdmin) return s.indexOf('../') === 0 ? s : '../' + s.replace(/^\.\//, '');
    return s.replace(/^(\.\.\/)+/, '');
  }

  function normBaseStatus(p) {
    if (!p) return 'Liên hệ';
    if (p.status === 'Ẩn' || p.status === 'Hết hàng' || p.status === 'Liên hệ') return p.status;
    return Number(p.price) > 0 ? 'Còn hàng' : 'Liên hệ';
  }

  function canonicalBaseProduct(p, forAdmin) {
    var specsStr = Array.isArray(p.specs) ? p.specs.join('\n') : String(p.specs || '');
    return {
      id: p.id,
      slug: p.slug,
      name: p.name || '',
      category: p.category || '',
      brand: p.brand || 'Chính hãng',
      price: Number(p.price) || 0,
      oldPrice: Number(p.oldPrice) || 0,
      listPrice: Number(p.listPrice || p.oldPrice) || 0,
      stock: p.stock != null ? p.stock : 15,
      status: normBaseStatus(p),
      image: p.image ? normImgPath(p.image, forAdmin) : '',
      videoUrl: p.videoUrl || '',
      specs: specsStr,
      specItems: Array.isArray(p.specItems) ? p.specItems : [],
      short: Array.isArray(p.short) ? p.short : [],
      description: p.description || '',
      descriptionHtml: p.descriptionHtml || '',
      descImages: Array.isArray(p.descImages) ? p.descImages : [],
      origin: p.origin || ''
    };
  }

  function prodContentSig(p) {
    if (!p) return '';
    var sp = Array.isArray(p.specs) ? p.specs.join('\n') : String(p.specs || '');
    return JSON.stringify([
      p.name || '',
      p.category || '',
      p.brand || '',
      Number(p.price) || 0,
      Number(p.oldPrice) || 0,
      Number(p.stock != null ? p.stock : 15),
      normBaseStatus(p),
      String(p.image || '').replace(/^(\.\.\/)+/, ''),
      sp,
      Array.isArray(p.specItems) ? p.specItems : [],
      p.description || '',
      p.descriptionHtml || '',
      p.catalogUrl || '',
      p.catalogName || '',
      p.promoText || '',
      p.origin || '',
      p.videoUrl || ''
    ]);
  }

  function slimProductForLocalStorage(p) {
    var clone = Object.assign({}, p);
    var BIG = 28000;
    if (typeof clone.image === 'string' && clone.image.indexOf('data:') === 0 && clone.image.length > BIG) {
      clone.image = '';
      clone._idbMedia = true;
    }
    if (typeof clone.catalogUrl === 'string' && clone.catalogUrl.indexOf('data:') === 0 && clone.catalogUrl.length > BIG) {
      clone.catalogUrl = '';
      clone._idbMedia = true;
    }
    if (typeof clone.descriptionHtml === 'string' && clone.descriptionHtml.indexOf('data:') !== -1 && clone.descriptionHtml.length > BIG) {
      clone.descriptionHtml = clone.descriptionHtml.replace(/src=(["'])data:[^"']{28000,}["']/gi, 'src="" data-idb-deferred="1"');
      clone._idbMedia = true;
    }
    if (Array.isArray(clone.specItems) && clone.specItems.length && typeof clone.specs === 'string' && clone.specs.length > 300) {
      clone.specs = '';
    }
    return clone;
  }

  function buildProductsDelta(products, baseProducts, opts) {
    opts = opts || {};
    var baseMap = new Map();
    (baseProducts || []).forEach(function (bp) {
      baseMap.set(bp.id, prodContentSig(bp));
    });
    var order = [];
    var items = [];
    (products || []).forEach(function (p) {
      if (!p || !p.id) return;
      order.push(p.id);
      var baseSig = baseMap.get(p.id);
      if (!baseSig || prodContentSig(p) !== baseSig) {
        items.push(opts.stripLargeMedia ? slimProductForLocalStorage(p) : p);
      }
    });
    return {
      v: 1,
      ts: opts.ts || Date.now(),
      hasIdbMedia: !!opts.stripLargeMedia,
      order: order,
      items: items
    };
  }

  function mergeProductsDelta(baseProducts, delta, forAdmin) {
    if (!delta || !Array.isArray(delta.order)) return null;
    var baseMap = new Map();
    (baseProducts || []).forEach(function (bp) {
      baseMap.set(bp.id, canonicalBaseProduct(bp, forAdmin));
    });
    var itemMap = new Map();
    (delta.items || []).forEach(function (it) {
      if (!it || !it.id) return;
      var copy = Object.assign({}, it);
      if (copy.image) copy.image = normImgPath(copy.image, forAdmin);
      if (!copy.specs && Array.isArray(copy.specItems) && copy.specItems.length) {
        copy.specs = copy.specItems.map(function (s) {
          return s.type === 'group' ? s.label : (s.label ? s.label + ': ' + s.valueText : s.valueText);
        }).join('\n');
      }
      itemMap.set(copy.id, copy);
    });
    var out = [];
    delta.order.forEach(function (id) {
      var prod = itemMap.get(id) || baseMap.get(id);
      if (prod) out.push(prod);
    });
    return out;
  }

  function trimLocalStorageBloat() {
    try {
      localStorage.removeItem('adminLoggedIn');
      localStorage.removeItem('ql_auth_session');
      localStorage.removeItem('ql_admin_cred_2026_v2');
      var an = localStorage.getItem('ql_analytics');
      if (an && an.length > 80000) localStorage.removeItem('ql_analytics');
      var logsRaw = localStorage.getItem('ql_security_logs');
      if (logsRaw && logsRaw.length > 20000) {
        try {
          var logs = JSON.parse(logsRaw);
          if (Array.isArray(logs) && logs.length > 30) {
            localStorage.setItem('ql_security_logs', JSON.stringify(logs.slice(0, 30)));
          }
        } catch (e) { localStorage.removeItem('ql_security_logs'); }
      }
    } catch (e) { /* ignore */ }
  }

  function syncProductsStorage(products, baseProducts, ts) {
    var stamp = Number(ts) || Date.now();
    // 1. Lưu bản đầy đủ không giới hạn dung lượng vào IndexedDB
    var idbPromise = idb.set('ql_products', { ts: stamp, products: products });

    // 2. Xóa khóa ql_products phình to (~1.1MB) và lưu bản Delta gọn nhẹ vào localStorage
    var lsMode = 'delta';
    try {
      localStorage.removeItem('ql_products');
      localStorage.removeItem('ql_products_idb_only');
    } catch (e) { /* ignore */ }

    var delta = buildProductsDelta(products, baseProducts, { ts: stamp, stripLargeMedia: false });
    try {
      localStorage.setItem('ql_products_delta', JSON.stringify(delta));
      localStorage.setItem('ql_products_updated_at', String(stamp));
    } catch (e1) {
      trimLocalStorageBloat();
      try {
        var slim = buildProductsDelta(products, baseProducts, { ts: stamp, stripLargeMedia: true });
        localStorage.setItem('ql_products_delta', JSON.stringify(slim));
        localStorage.setItem('ql_products_updated_at', String(stamp));
        lsMode = 'delta-slim';
      } catch (e2) {
        try {
          localStorage.removeItem('ql_products_delta');
          localStorage.setItem('ql_products_idb_only', '1');
          localStorage.setItem('ql_products_updated_at', String(stamp));
          lsMode = 'idb-only';
        } catch (e3) {
          lsMode = 'idb-only-silent';
        }
      }
    }
    return { ts: stamp, lsMode: lsMode, idbPromise: idbPromise };
  }

  function readSyncedProductsSync(baseProducts, forAdmin) {
    try {
      var rawDelta = localStorage.getItem('ql_products_delta');
      if (rawDelta) {
        var delta = JSON.parse(rawDelta);
        var merged = mergeProductsDelta(baseProducts, delta, forAdmin);
        if (merged && merged.length) return { list: merged, ts: Number(delta.ts) || 0, hasIdbMedia: !!delta.hasIdbMedia, source: 'delta' };
      }
    } catch (e) { /* ignore */ }
    try {
      var rawFull = localStorage.getItem('ql_products');
      if (rawFull) {
        var arr = JSON.parse(rawFull);
        if (Array.isArray(arr) && arr.length) {
          var normalized = arr.map(function (p) {
            var copy = Object.assign({}, p);
            if (copy.image) copy.image = normImgPath(copy.image, forAdmin);
            return copy;
          });
          return { list: normalized, ts: Number(localStorage.getItem('ql_products_updated_at') || 0), hasIdbMedia: false, source: 'legacy-full' };
        }
      }
    } catch (e) { /* ignore */ }
    return { list: null, ts: 0, hasIdbMedia: false, source: 'none' };
  }

  function normalizeListForSide(products, forAdmin) {
    return (products || []).map(function (p) {
      var copy = Object.assign({}, p);
      if (copy.image) copy.image = normImgPath(copy.image, forAdmin);
      return copy;
    });
  }

  window.QLSec = {
    escapeHTML: escapeHTML,
    escapeJS: escapeJS,
    safeUrl: safeUrl,
    safeImgUrl: safeImgUrl,
    parseInert: parseInert,
    sanitizeHTML: sanitizeHTML,
    basicStyleFilter: basicStyleFilter,
    // Lọc HTML cho trình soạn thảo mô tả sản phẩm trong CRM (giữ class & style cơ bản)
    sanitizeEditorHTML: function (raw) { return sanitizeHTML(raw, { allowClass: true, styleFilter: basicStyleFilter }); },
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
    isLeakedLegacyHash: isLeakedLegacyHash,
    checkPasswordPolicy: checkPasswordPolicy,
    randomToken: randomToken,
    guardCheck: guardCheck,
    guardFail: guardFail,
    guardReset: guardReset,
    PBKDF2_ITER: PBKDF2_ITER,
    idb: idb,
    trimLocalStorageBloat: trimLocalStorageBloat,
    buildProductsDelta: buildProductsDelta,
    mergeProductsDelta: mergeProductsDelta,
    syncProductsStorage: syncProductsStorage,
    readSyncedProductsSync: readSyncedProductsSync,
    normalizeListForSide: normalizeListForSide
  };
})(window);
