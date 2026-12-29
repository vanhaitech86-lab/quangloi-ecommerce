/**
 * QUẢNG LỢI ADMIN & CRM CORE JAVASCRIPT
 * Data Management, Authentication, Utilities, Formatting & Common UI Logic
 */

(function (window) {
  'use strict';

  // =========================================================================
  // CONSTANTS & KEYS
  // =========================================================================
  const STORAGE_KEYS = {
    AUTH: 'adminLoggedIn',
    AUTH_SESSION: 'ql_auth_session',
    ADMIN_USER: 'ql_admin_user',
    ADMIN_ACCOUNTS: 'ql_admin_accounts',
    LOGIN_GUARD: 'ql_login_guard',
    SECURITY_LOGS: 'ql_security_logs',
    ORDERS: 'ql_orders',
    CUSTOMERS: 'ql_customers',
    PRODUCTS: 'ql_products',
    DEVICES: 'ql_devices',
    LEADS: 'ql_leads',
    SETTINGS: 'ql_settings'
  };

  // Thư viện bảo mật dùng chung (js/ql-security.js) phải được nạp trước file này
  const Sec = window.QLSec;
  if (!Sec) {
    document.addEventListener('DOMContentLoaded', () => {
      document.body.innerHTML = '<p style="padding:24px;font-family:sans-serif;color:#b91c1c">Thiếu thư viện bảo mật js/ql-security.js — CRM bị khóa để đảm bảo an toàn.</p>';
    });
    throw new Error('QLSec missing');
  }

  // Anti-XSS HTML Entity Escaper & Record Sanitizer
  const escapeHTML = Sec.escapeHTML;
  const escapeJS = Sec.escapeJS;

  // Lớp phòng thủ thứ 2 cho dữ liệu đơn hàng/khách hàng/lead: loại bỏ HOÀN TOÀN thẻ HTML
  // (kể cả <img src=x onerror=...> không có dấu nháy). Lớp chính vẫn là escapeHTML khi hiển thị.
  function sanitizeValue(val) {
    if (typeof val === 'string') {
      return val
        .replace(/<[^>]*>?/g, '')
        .replace(/[<>]/g, '')
        .replace(/javascript\s*:/gi, '');
    }
    if (Array.isArray(val)) return val.map(sanitizeValue);
    if (val && typeof val === 'object') {
      const out = {};
      for (const k of Object.keys(val)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        out[k] = sanitizeValue(val[k]);
      }
      return out;
    }
    return val;
  }

  // KHÔNG còn tài khoản/mật khẩu mặc định trong mã nguồn.
  // Lần đầu mở CRM trên một trình duyệt, hệ thống yêu cầu tự tạo tài khoản Super Admin.
  const ADMIN_SESSION_KEY = 'ql_admin_session'; // sessionStorage (mất khi đóng tab/trình duyệt)
  const ADMIN_SERVER_TOKEN_KEY = 'ql_admin_server_token';
  const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

  function publicProfile(acc) {
    if (!acc) return null;
    const { passwordHash, legacyHash, sessions, mustChangePassword, ...rest } = acc;
    return rest;
  }

  // =========================================================================
  // SEED / SAMPLE DATA (Quảng Lợi Realistic Data)
  // =========================================================================
  const SEED_SETTINGS = {
    companyName: 'CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI',
    shortName: 'QUẢNG LỢI',
    subBrand: 'Thiết bị văn phòng',
    slogan: 'Tổng đại lý chính hãng',
    taxId: '0101292334',
    license: '0102006404',
    licenseDate: '25/09/2002',
    hotline: '0913 524 260',
    hotlines: ['0913 524 260', '0977277516', '0987782626', '0345887622'],
    phone: '024 3565 7494 · 024 3565 7495 · 024 3662 3681',
    landlines: ['024 3565 7494', '024 3565 7495', '024 3662 3681'],
    email: 'quangloi2010@gmail.com',
    website: 'https://www.quangloi.com.vn',
    address: 'C11, Lô 9, Khu đô thị mới Định Công, P. Phương Liệt, TP. Hà Nội',
    zaloUrl: 'https://zalo.me/0913524260',
    facebookUrl: 'https://www.facebook.com/quangloi.com.vn/',
    youtubeUrl: 'https://www.youtube.com/@thietbimayvanphongquangloi2847',
    footerPolicies: [
      { label: 'Giới thiệu Cty Quảng Lợi', url: 'pages/about.html' },
      { label: 'Dịch vụ cho thuê máy photocopy', url: 'pages/rental-service.html' },
      { label: 'Chính sách bảo hành & vận chuyển', url: 'pages/contact.html' },
      { label: 'Liên hệ & Nhận báo giá dự án', url: 'pages/contact.html' },
      { label: 'Giỏ hàng & Thanh toán VietQR', url: 'pages/cart.html' }
    ],
    footerCommitments: [
      'Sản phẩm chính hãng, đầy đủ CO/CQ',
      'Bảo hành 12 tháng theo tiêu chuẩn NSX',
      'Miễn phí giao & lắp đặt nội thành Hà Nội'
    ],
    bankName: 'Ngân hàng TMCP Ngoại Thương Việt Nam (Vietcombank)',
    bankBranch: 'Sở giao dịch',
    bankAccount: '0011004305358',
    bankHolder: 'CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ QUẢNG LỢI',
    bankAccounts: [
      {
        id: 'tcb',
        bankName: 'Techcombank',
        bin: '970407',
        account: '103 21 36 36 76 013',
        desc: 'Ngân hàng Techcombank Thành phố Hà Nội - CN Nam Hà Nội',
        logo: 'img/site/logo-techcombank.png',
        isVietQR: false
      },
      {
        id: 'vcb',
        bankName: 'Vietcombank',
        bin: '970436',
        account: '0011004305358',
        desc: 'Vietcombank - Sở giao dịch',
        logo: 'img/site/logo-vietcombank.svg',
        isVietQR: true
      }
    ],
    notifyEmail: 'quangloi2010@gmail.com',
    notifyOrders: true,
    notifyLeads: true,
    notifyLowStock: true,
    notifyDeviceMaintenance: true
  };

  const SEED_PRODUCTS = [
    {
      id: "can-pixma-g2010",
      name: "Máy In Phun Màu Canon PIXMA G2010",
      category: "Máy In Phun",
      brand: "Canon",
      price: 2850000,
      oldPrice: 3450000,
      discount: 17,
      stock: 35,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=400&auto=format&fit=crop&q=80",
      specs: "In, Scan, Copy\nHệ thống bình mực liên tục\nĐộ phân giải 4800x1200 dpi\nKết nối USB 2.0",
      description: "Máy in phun đa chức năng với bình mực lớn có thể nạp lại, tiết kiệm chi phí in ấn tối đa cho văn phòng và gia đình."
    },
    {
      id: "can-pixma-g3010",
      name: "Máy In Canon PIXMA G3010 Wi-Fi",
      category: "Máy In Phun",
      brand: "Canon",
      price: 3250000,
      oldPrice: 4060000,
      discount: 20,
      stock: 28,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1589739900243-4b52cd9b104e?w=400&auto=format&fit=crop&q=80",
      specs: "In, Scan, Copy, Wi-Fi\nIn qua điện thoại thông minh tiện lợi\nBình mực chống tràn\nTốc độ in 8.8 ipm",
      description: "Dòng máy in bán chạy nhất cho văn phòng và gia đình, in trực tiếp từ điện thoại không cần dây cáp."
    },
    {
      id: "can-lbp-6030",
      name: "Máy In Laser Trắng Đen Canon LBP6030",
      category: "Máy In Laser",
      brand: "Canon",
      price: 3150000,
      oldPrice: 3600000,
      discount: 12,
      stock: 42,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80",
      specs: "Công nghệ sấy theo nhu cầu\nTốc độ 18 trang/phút\nHộp mực Canon 325 phổ biến\nNhỏ gọn tiết kiệm diện tích",
      description: "Huyền thoại in ấn bền bỉ, khởi động tức thì, linh kiện và mực in cực kỳ phổ thông dễ thay thế."
    },
    {
      id: "ricoh-mp-2014",
      name: "Máy Photocopy Đa Năng Ricoh MP 2014",
      category: "Máy Photocopy",
      brand: "Ricoh",
      price: 15500000,
      oldPrice: 18500000,
      discount: 16,
      stock: 12,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&auto=format&fit=crop&q=80",
      specs: "Khổ giấy A3 - A6\nTốc độ 20 bản/phút\nĐộ bền máy cao\nMàn hình LCD 4 dòng trực quan",
      description: "Giải pháp sao chụp tài liệu đa chức năng A3 chuyên nghiệp cho doanh nghiệp vừa và nhỏ."
    },
    {
      id: "ricoh-mp-2014d",
      name: "Máy Photocopy Ricoh MP 2014D (Đảo Mặt Tự Động)",
      category: "Máy Photocopy",
      brand: "Ricoh",
      price: 17800000,
      oldPrice: 21000000,
      discount: 15,
      stock: 8,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1588702547923-7093a6c3ba33?w=400&auto=format&fit=crop&q=80",
      specs: "Đảo 2 mặt tự động Duplex\nKhay giấy 350 tờ tiêu chuẩn\nTiết kiệm năng lượng chuẩn Energy Star\nScan màu độ nét cao",
      description: "Tích hợp sẵn bộ đảo bản sao tự động Duplex, tối ưu hóa thời gian và giấy in văn phòng."
    },
    {
      id: "brother-hl-l2321d",
      name: "Máy In Laser Brother HL-L2321D (2 Mặt Tự Động)",
      category: "Máy In Laser",
      brand: "Brother",
      price: 3890000,
      oldPrice: 4400000,
      discount: 11,
      stock: 22,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&auto=format&fit=crop&q=80",
      specs: "In 2 mặt tự động Duplex\nTốc độ 30 trang/phút\nKhay nạp 250 tờ\nCổng kết nối Hi-speed USB 2.0",
      description: "Dòng máy in văn phòng laser đơn năng siêu tốc, vận hành bền bỉ với hộp mực lớn 2.600 trang."
    },
    {
      id: "epson-l3210",
      name: "Máy In Phun Màu Đa Năng Epson EcoTank L3210",
      category: "Máy In Phun",
      brand: "Epson",
      price: 4100000,
      oldPrice: 4700000,
      discount: 13,
      stock: 19,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&auto=format&fit=crop&q=80",
      specs: "In, Quét, Sao chép\nBình mực EcoTank chống tràn\nĐộ phân giải 5760 x 1440 dpi\nTiết kiệm chi phí in trang cực rẻ",
      description: "Công nghệ in không nhiệt Heat-Free giúp tăng tuổi thọ đầu phun và giảm tiêu thụ điện năng."
    },
    {
      id: "hp-laserjet-m404dn",
      name: "Máy In HP LaserJet Pro M404dn Network & Duplex",
      category: "Máy In Laser",
      brand: "HP",
      price: 8500000,
      oldPrice: 9600000,
      discount: 11,
      stock: 14,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1589739900243-4b52cd9b104e?w=400&auto=format&fit=crop&q=80",
      specs: "Tốc độ 38 trang/phút\nIn 2 mặt tự động\nCổng mạng LAN Gigabit\nBảo mật dữ liệu HP Sure Start",
      description: "Máy in công suất cao chuẩn văn phòng lớn, hỗ trợ in chia sẻ qua mạng nội bộ công ty mượt mà."
    },
    {
      id: "muc-hp-85a",
      name: "Hộp Mực In HP 85A Chính Hãng (CE285A)",
      category: "Mực In & Phụ Kiện",
      brand: "HP",
      price: 890000,
      oldPrice: 1050000,
      discount: 15,
      stock: 65,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1588702547923-7093a6c3ba33?w=400&auto=format&fit=crop&q=80",
      specs: "Dung lượng ~1.600 trang (độ phủ 5%)\nDùng cho HP P1102, M1212nf, M1132\nHạt mực siêu mịn, bảo vệ trống từ",
      description: "Mực in HP chính hãng cho bản in đen đậm sắc nét, không bị lem mực, tăng tuổi thọ linh kiện máy."
    },
    {
      id: "muc-canon-052",
      name: "Hộp Mực Cartridge Canon 052 Chính Hãng",
      category: "Mực In & Phụ Kiện",
      brand: "Canon",
      price: 1250000,
      oldPrice: 1450000,
      discount: 14,
      stock: 45,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=400&auto=format&fit=crop&q=80",
      specs: "Dung lượng ~3.100 trang tiêu chuẩn\nDùng cho Canon LBP 212dw, 214dw, MF426dw\nCông nghệ mực khô từ tính thế hệ mới",
      description: "Hộp mực dung lượng lớn chuyên dùng cho các dòng máy in laser tốc độ cao Canon."
    },
    {
      id: "scan-canon-dr-c225w",
      name: "Máy Quét Tài Liệu Canon DR-C225W II Wi-Fi",
      category: "Thiết Bị IT",
      brand: "Canon",
      price: 8900000,
      oldPrice: 10200000,
      discount: 13,
      stock: 7,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80",
      specs: "Scan 2 mặt tự động siêu tốc\nTốc độ quét 25 trang/phút (50 hình/phút)\nKết nối Wi-Fi & USB\nĐường dẫn giấy chữ U tiết kiệm diện tích",
      description: "Máy scan chuyên dụng cho phòng kế toán, lưu trữ hồ sơ công chứng, số hóa tài liệu doanh nghiệp."
    },
    {
      id: "huy-giay-bosai-8100c",
      name: "Máy Hủy Tài Liệu Cao Cấp Bosai 8100C",
      category: "Thiết Bị Văn Phòng",
      brand: "Bosai",
      price: 2350000,
      oldPrice: 2800000,
      discount: 16,
      stock: 16,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&auto=format&fit=crop&q=80",
      specs: "Hủy vụn 4x38 mm\nCông suất 10 tờ A4/lần\nHủy được ghim bấm, thẻ nhựa CD/DVD\nThùng chứa 21 Lít có bánh xe",
      description: "Bảo mật thông tin tối đa, ngăn ngừa rò rỉ dữ liệu mật công ty, vận hành êm ái dưới 58dB."
    },
    {
      id: "ricoh-im-2702",
      name: "Máy Photocopy Kỹ Thuật Số Ricoh IM 2702",
      category: "Máy Photocopy",
      brand: "Ricoh",
      price: 24500000,
      oldPrice: 28000000,
      discount: 12,
      stock: 4,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&auto=format&fit=crop&q=80",
      specs: "Màn hình cảm ứng màu 7 inch thông minh\nTốc độ 27 bản/phút\nTích hợp sẵn ARDF & Duplex\nBộ nhớ 2GB, in từ đám mây",
      description: "Thế hệ máy photocopy thông minh kết nối đám mây, bảo mật cấp doanh nghiệp hàng đầu từ Ricoh Nhật Bản."
    },
    {
      id: "epson-wf-c5290",
      name: "Máy In Phun Màu Siêu Tốc Epson WorkForce Pro WF-C5290",
      category: "Máy In Phun",
      brand: "Epson",
      price: 6850000,
      oldPrice: 7900000,
      discount: 13,
      stock: 9,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&auto=format&fit=crop&q=80",
      specs: "Tốc độ in màu 24 trang/phút\nTúi mực khủng in 10.000 trang\nIn 2 mặt tự động, LAN & Wi-Fi\nĐầu phun PrecisionCore cao cấp",
      description: "Thay thế hoàn hảo cho máy in laser màu đắt đỏ, chi phí bản in màu siêu tiết kiệm cho công ty thiết kế và văn phòng."
    },
    {
      id: "epson-l18050",
      name: "Máy In Ảnh Chuyên Nghiệp 6 Màu Epson L18050 A3+",
      category: "Máy In Phun",
      brand: "Epson",
      price: 11900000,
      oldPrice: 13500000,
      discount: 12,
      stock: 5,
      status: "Đang bán",
      image: "https://images.unsplash.com/photo-1589739900243-4b52cd9b104e?w=400&auto=format&fit=crop&q=80",
      specs: "Khổ giấy in tối đa A3+\nHệ thống 6 màu mực chuyên nghiệp\nIn thẻ PVC và đĩa CD/DVD\nĐộ phân giải siêu thực 5760 x 1440 dpi",
      description: "Dòng máy in chuyên dụng cho studio ảnh nghệ thuật, in catalogue, bản vẽ kiến trúc chất lượng cao."
    }
  ];

  const SEED_CUSTOMERS = [
    {
      id: "KH-001",
      name: "Nguyễn Văn Hùng",
      company: "Công ty CP Đầu Tư & Xây Dựng Nam Hải",
      phone: "0988 123 456",
      email: "hung.nv@namhaiinvest.com",
      address: "Tầng 8, Tòa tháp Golden, Cầu Giấy, Hà Nội",
      type: "Doanh nghiệp",
      tier: "VIP",
      region: "Hà Nội",
      totalSpent: 48500000,
      ordersCount: 5,
      createdAt: "2024-01-15",
      status: "Hoạt động",
      notes: "Khách hàng thân thiết từ 2022, ký hợp đồng thuê 2 máy photocopy Ricoh định kỳ theo năm.",
      devices: ["TB-001", "TB-004"]
    },
    {
      id: "KH-002",
      name: "Trần Thị Mai Anh",
      company: "Công ty TNHH Tư Vấn Luật Minh Khuê",
      phone: "0912 345 678",
      email: "maianh@luatminhkhue.vn",
      address: "Số 68 Bà Triệu, Hoàn Kiếm, Hà Nội",
      type: "Doanh nghiệp",
      tier: "VIP",
      region: "Hà Nội",
      totalSpent: 26300000,
      ordersCount: 3,
      createdAt: "2024-02-20",
      status: "Hoạt động",
      notes: "Khách hay đặt mực in chính hãng và dịch vụ scan số hóa hồ sơ.",
      devices: ["TB-002"]
    },
    {
      id: "KH-003",
      name: "Lê Hoàng Phúc",
      company: "Trường THCS & THPT Vinschool Harmony",
      phone: "0977 889 900",
      email: "phuc.lh@vinschool.edu.vn",
      address: "Khu đô thị Vinhomes Riverside, Long Biên, Hà Nội",
      type: "Doanh nghiệp",
      tier: "VIP",
      region: "Hà Nội",
      totalSpent: 52000000,
      ordersCount: 6,
      createdAt: "2024-03-05",
      status: "Hoạt động",
      notes: "Đơn vị đào tạo, nhu cầu in ấn tài liệu thi cử rất cao vào mùa tuyển sinh.",
      devices: ["TB-003"]
    },
    {
      id: "KH-004",
      name: "Phạm Quốc Cường",
      company: "Công ty Logistics Việt Nhật (VNJ)",
      phone: "0936 112 233",
      email: "cuong.pham@vnj-logistics.com",
      address: "Lô C2, KCN Đình Vũ, Hải Phòng",
      type: "Doanh nghiệp",
      tier: "Tiềm năng",
      region: "Hải Phòng",
      totalSpent: 18450000,
      ordersCount: 2,
      createdAt: "2024-04-12",
      status: "Hoạt động",
      notes: "Chi nhánh Hải Phòng, mua máy in mạng để in vận đơn liên tục.",
      devices: ["TB-005"]
    },
    {
      id: "KH-005",
      name: "Đặng Thị Thu Hằng",
      company: "Văn Phòng Công Chứng Hùng Vương",
      phone: "0904 556 778",
      email: "vpcc.thuhang@gmail.com",
      address: "Số 120 Hoàng Hoa Thám, Ba Đình, Hà Nội",
      type: "Doanh nghiệp",
      tier: "VIP",
      region: "Hà Nội",
      totalSpent: 34100000,
      ordersCount: 4,
      createdAt: "2024-04-28",
      status: "Hoạt động",
      notes: "Thuê máy photo Ricoh MP 2014D có bộ đảo mặt tự động.",
      devices: ["TB-006"]
    },
    {
      id: "KH-006",
      name: "Vũ Đình Trọng",
      company: "Công ty CP Dược Phẩm Á Châu",
      phone: "0982 990 011",
      email: "trong.vd@achaupharma.vn",
      address: "Km 10 Quốc lộ 1A, Thanh Trì, Hà Nội",
      type: "Doanh nghiệp",
      tier: "Thường",
      region: "Hà Nội",
      totalSpent: 12500000,
      ordersCount: 2,
      createdAt: "2024-05-18",
      status: "Hoạt động",
      notes: "Đặt máy hủy tài liệu và mực in Canon 052.",
      devices: []
    },
    {
      id: "KH-007",
      name: "Hoàng Minh Tuấn",
      company: "Kiến Trúc & Nội Thất Không Gian Đẹp",
      phone: "0915 223 344",
      email: "tuan.arch@kgd.vn",
      address: "24 Lê Văn Lương, Thanh Xuân, Hà Nội",
      type: "Doanh nghiệp",
      tier: "Tiềm năng",
      region: "Hà Nội",
      totalSpent: 15750000,
      ordersCount: 2,
      createdAt: "2024-06-10",
      status: "Hoạt động",
      notes: "Mua máy in màu Epson A3+ in bản vẽ phối cảnh cho khách.",
      devices: ["TB-007"]
    },
    {
      id: "KH-008",
      name: "Nguyễn Bích Ngọc",
      company: "Cá nhân",
      phone: "0944 776 655",
      email: "bichngoc.designer@gmail.com",
      address: "Chung cư Golden Land, 275 Nguyễn Trãi, Thanh Xuân, Hà Nội",
      type: "Cá nhân",
      tier: "Thường",
      region: "Hà Nội",
      totalSpent: 4100000,
      ordersCount: 1,
      createdAt: "2024-07-02",
      status: "Hoạt động",
      notes: "Freelancer thiết kế, mua máy in Epson L3210 in mẫu test.",
      devices: []
    },
    {
      id: "KH-009",
      name: "Bùi Thanh Sơn",
      company: "Công ty Cổ Phần Du Lịch Hà Nội Mới",
      phone: "0989 334 455",
      email: "thanhson@hanoimoi-tourist.vn",
      address: "42 Hàng Bạc, Hoàn Kiếm, Hà Nội",
      type: "Doanh nghiệp",
      tier: "Thường",
      region: "Hà Nội",
      totalSpent: 9650000,
      ordersCount: 1,
      createdAt: "2024-08-15",
      status: "Hoạt động",
      notes: "Trang bị máy in Canon Wi-Fi và máy scan tài liệu.",
      devices: []
    },
    {
      id: "KH-010",
      name: "Đỗ Mạnh Hùng",
      company: "Xí Nghiệp Cơ Khí 19-8",
      phone: "0973 118 899",
      email: "hung.dm@cokhi198.vn",
      address: "Khu công nghiệp Quang Minh, Mê Linh, Hà Nội",
      type: "Doanh nghiệp",
      tier: "VIP",
      region: "Hà Nội",
      totalSpent: 39800000,
      ordersCount: 3,
      createdAt: "2024-09-01",
      status: "Hoạt động",
      notes: "Ký hợp đồng thuê máy photocopy Ricoh công suất lớn.",
      devices: ["TB-008"]
    }
  ];

  const SEED_ORDERS = [
    {
      id: "DH-2024-1001",
      customerName: "Nguyễn Văn Hùng",
      company: "Công ty CP Đầu Tư & Xây Dựng Nam Hải",
      customerPhone: "0988 123 456",
      customerEmail: "hung.nv@namhaiinvest.com",
      address: "Tầng 8, Tòa tháp Golden, Cầu Giấy, Hà Nội",
      items: [
        { id: "can-lbp-6030", name: "Máy In Laser Trắng Đen Canon LBP6030", price: 3150000, quantity: 2 },
        { id: "muc-hp-85a", name: "Hộp Mực In HP 85A Chính Hãng", price: 890000, quantity: 4 }
      ],
      total: 9860000,
      paymentMethod: "Chuyển khoản ngân hàng",
      paymentStatus: "Đã thanh toán",
      orderStatus: "Hoàn thành",
      createdAt: "2024-10-28 09:15",
      notes: "Giao giờ hành chính, gọi trước 15 phút. Xuất hóa đơn đỏ VAT cho công ty."
    },
    {
      id: "DH-2024-1002",
      customerName: "Trần Thị Mai Anh",
      company: "Công ty TNHH Tư Vấn Luật Minh Khuê",
      customerPhone: "0912 345 678",
      customerEmail: "maianh@luatminhkhue.vn",
      address: "Số 68 Bà Triệu, Hoàn Kiếm, Hà Nội",
      items: [
        { id: "scan-canon-dr-c225w", name: "Máy Quét Tài Liệu Canon DR-C225W II Wi-Fi", price: 8900000, quantity: 1 },
        { id: "huy-giay-bosai-8100c", name: "Máy Hủy Tài Liệu Cao Cấp Bosai 8100C", price: 2350000, quantity: 1 }
      ],
      total: 11250000,
      paymentMethod: "Chuyển khoản ngân hàng",
      paymentStatus: "Đã thanh toán",
      orderStatus: "Hoàn thành",
      createdAt: "2024-10-29 11:30",
      notes: "Lắp đặt và hướng dẫn kỹ thuật scan qua mạng trực tiếp."
    },
    {
      id: "DH-2024-1003",
      customerName: "Lê Hoàng Phúc",
      company: "Trường THCS & THPT Vinschool Harmony",
      customerPhone: "0977 889 900",
      customerEmail: "phuc.lh@vinschool.edu.vn",
      address: "Khu đô thị Vinhomes Riverside, Long Biên, Hà Nội",
      items: [
        { id: "brother-hl-l2321d", name: "Máy In Laser Brother HL-L2321D", price: 3890000, quantity: 3 }
      ],
      total: 11670000,
      paymentMethod: "Chuyển khoản ngân hàng",
      paymentStatus: "Đã thanh toán",
      orderStatus: "Đang giao",
      createdAt: "2024-10-30 08:45",
      notes: "Giao tại phòng hành chính quản trị trường."
    },
    {
      id: "DH-2024-1004",
      customerName: "Đặng Thị Thu Hằng",
      company: "Văn Phòng Công Chứng Hùng Vương",
      customerPhone: "0904 556 778",
      customerEmail: "vpcc.thuhang@gmail.com",
      address: "Số 120 Hoàng Hoa Thám, Ba Đình, Hà Nội",
      items: [
        { id: "muc-canon-052", name: "Hộp Mực Cartridge Canon 052 Chính Hãng", price: 1250000, quantity: 5 }
      ],
      total: 6250000,
      paymentMethod: "COD (Tiền mặt)",
      paymentStatus: "Chưa thanh toán",
      orderStatus: "Đang xử lý",
      createdAt: "2024-10-30 14:10",
      notes: "Cần gấp trong chiều nay để làm hồ sơ công chứng."
    },
    {
      id: "DH-2024-1005",
      customerName: "Hoàng Minh Tuấn",
      company: "Kiến Trúc & Nội Thất Không Gian Đẹp",
      customerPhone: "0915 223 344",
      customerEmail: "tuan.arch@kgd.vn",
      address: "24 Lê Văn Lương, Thanh Xuân, Hà Nội",
      items: [
        { id: "epson-l18050", name: "Máy In Ảnh Chuyên Nghiệp 6 Màu Epson L18050 A3+", price: 11900000, quantity: 1 }
      ],
      total: 11900000,
      paymentMethod: "Chuyển khoản ngân hàng",
      paymentStatus: "Chờ xác nhận",
      orderStatus: "Mới",
      createdAt: "2024-10-31 07:15",
      notes: "Đơn hàng mới tạo từ website, khách đã chuyển khoản đang chờ đối soát."
    },
    {
      id: "DH-2024-1006",
      customerName: "Nguyễn Bích Ngọc",
      company: "Cá nhân",
      customerPhone: "0944 776 655",
      customerEmail: "bichngoc.designer@gmail.com",
      address: "Chung cư Golden Land, 275 Nguyễn Trãi, Thanh Xuân, Hà Nội",
      items: [
        { id: "can-pixma-g3010", name: "Máy In Canon PIXMA G3010 Wi-Fi", price: 3250000, quantity: 1 }
      ],
      total: 3250000,
      paymentMethod: "COD (Tiền mặt)",
      paymentStatus: "Chưa thanh toán",
      orderStatus: "Mới",
      createdAt: "2024-10-31 07:45",
      notes: "Giao sau 18h tối khi khách đi làm về."
    },
    {
      id: "DH-2024-1007",
      customerName: "Vũ Đình Trọng",
      company: "Công ty CP Dược Phẩm Á Châu",
      customerPhone: "0982 990 011",
      customerEmail: "trong.vd@achaupharma.vn",
      address: "Km 10 Quốc lộ 1A, Thanh Trì, Hà Nội",
      items: [
        { id: "can-pixma-g2010", name: "Máy In Phun Màu Canon PIXMA G2010", price: 2850000, quantity: 2 }
      ],
      total: 5700000,
      paymentMethod: "COD",
      paymentStatus: "Chưa thanh toán",
      orderStatus: "Đã hủy",
      createdAt: "2024-10-27 10:00",
      notes: "Khách đổi ý muốn chuyển sang model có Wi-Fi G3010."
    }
  ];

  const SEED_DEVICES = [
    {
      id: "TB-001",
      name: "Máy Photocopy Ricoh MP 2014D",
      serial: "RCH-MP2014D-88219",
      customerId: "KH-001",
      customerName: "Công ty CP Đầu Tư & Xây Dựng Nam Hải",
      customerPhone: "0988 123 456",
      type: "Thuê",
      handoverDate: "2024-01-20",
      warrantyExpiry: "2025-01-20",
      contractEndDate: "2024-11-20", // sắp hết hạn trong 20 ngày
      monthlyRental: 1500000,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-04-10", type: "Bảo dưỡng định kỳ", technician: "Lê Văn Tuấn", cost: 0, notes: "Thay gạt mực, vệ sinh dàn gương quang học, test chất lượng bản in đẹp." },
        { date: "2024-08-15", type: "Thay thế linh kiện", technician: "Trần Anh Đức", cost: 450000, notes: "Thay quả đào cuốn giấy khay 1 do mòn tự nhiên." }
      ]
    },
    {
      id: "TB-002",
      name: "Máy Quét Canon DR-C225W II",
      serial: "CAN-DRC225-44012",
      customerId: "KH-002",
      customerName: "Công ty TNHH Tư Vấn Luật Minh Khuê",
      customerPhone: "0912 345 678",
      type: "Bán",
      handoverDate: "2024-02-25",
      warrantyExpiry: "2025-02-25",
      contractEndDate: "",
      monthlyRental: 0,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-02-25", type: "Bàn giao & Lắp đặt", technician: "Nguyễn Văn Hùng", cost: 0, notes: "Cài đặt driver mạng Wi-Fi và phần mềm CaptureOnTouch cho 6 máy tính." }
      ]
    },
    {
      id: "TB-003",
      name: "Máy Photocopy Ricoh IM 2702",
      serial: "RCH-IM2702-99043",
      customerId: "KH-003",
      customerName: "Trường THCS & THPT Vinschool Harmony",
      customerPhone: "0977 889 900",
      type: "Thuê",
      handoverDate: "2024-03-10",
      warrantyExpiry: "2025-03-10",
      contractEndDate: "2025-03-10",
      monthlyRental: 2200000,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-06-15", type: "Bảo dưỡng định kỳ", technician: "Lê Văn Tuấn", cost: 0, notes: "Vệ sinh khay ARDF, cập nhật firmware mới nhất." }
      ]
    },
    {
      id: "TB-004",
      name: "Máy In Laser HP LaserJet Pro M404dn",
      serial: "HP-M404DN-33902",
      customerId: "KH-001",
      customerName: "Công ty CP Đầu Tư & Xây Dựng Nam Hải",
      customerPhone: "0988 123 456",
      type: "Bán",
      handoverDate: "2023-11-15",
      warrantyExpiry: "2024-11-15", // sắp hết hạn bảo hành trong 15 ngày!
      contractEndDate: "",
      monthlyRental: 0,
      status: "Bảo hành",
      serviceHistory: [
        { date: "2024-10-25", type: "Kiểm tra bảo hành", technician: "Trần Anh Đức", cost: 0, notes: "Khách báo kẹt giấy ở bộ đảo mặt, kỹ thuật đang xử lý căn chỉnh cò sấy." }
      ]
    },
    {
      id: "TB-005",
      name: "Máy In Brother HL-L2321D",
      serial: "BRO-L2321-77120",
      customerId: "KH-004",
      customerName: "Công ty Logistics Việt Nhật (VNJ)",
      customerPhone: "0936 112 233",
      type: "Bán",
      handoverDate: "2024-04-15",
      warrantyExpiry: "2025-04-15",
      contractEndDate: "",
      monthlyRental: 0,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-04-15", type: "Lắp đặt bàn giao", technician: "Phạm Văn Long", cost: 0, notes: "Bàn giao máy mới nguyên seal và phiếu bảo hành chính hãng." }
      ]
    },
    {
      id: "TB-006",
      name: "Máy Photocopy Ricoh MP 2014D",
      serial: "RCH-MP2014D-76192",
      customerId: "KH-005",
      customerName: "Văn Phòng Công Chứng Hùng Vương",
      customerPhone: "0904 556 778",
      type: "Thuê",
      handoverDate: "2024-05-02",
      warrantyExpiry: "2025-05-02",
      contractEndDate: "2024-11-02", // hợp đồng thuê sắp hết hạn trong 2 ngày!
      monthlyRental: 1600000,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-07-20", type: "Bảo dưỡng & nạp mực", technician: "Lê Văn Tuấn", cost: 0, notes: "Nạp 2 hộp mực Ricoh chính hãng theo định mức hợp đồng thuê." }
      ]
    },
    {
      id: "TB-007",
      name: "Máy In Ảnh Epson L18050 A3+",
      serial: "EPS-L18050-10928",
      customerId: "KH-007",
      customerName: "Kiến Trúc & Nội Thất Không Gian Đẹp",
      customerPhone: "0915 223 344",
      type: "Bán",
      handoverDate: "2024-06-15",
      warrantyExpiry: "2025-06-15",
      contractEndDate: "",
      monthlyRental: 0,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-06-15", type: "Cân màu màn hình & máy in", technician: "Nguyễn Văn Hùng", cost: 0, notes: "Setup profile màu chuẩn cho giấy in ảnh chuyên nghiệp." }
      ]
    },
    {
      id: "TB-008",
      name: "Máy Photocopy Ricoh MP 2014",
      serial: "RCH-MP2014-55410",
      customerId: "KH-010",
      customerName: "Xí Nghiệp Cơ Khí 19-8",
      customerPhone: "0973 118 899",
      type: "Thuê",
      handoverDate: "2024-09-05",
      warrantyExpiry: "2025-09-05",
      contractEndDate: "2025-09-05",
      monthlyRental: 1400000,
      status: "Đang sử dụng",
      serviceHistory: [
        { date: "2024-09-05", type: "Bàn giao hợp đồng mới", technician: "Trần Anh Đức", cost: 0, notes: "Vận chuyển và lắp đặt hoàn chỉnh tại phân xưởng cơ khí." }
      ]
    }
  ];

  const SEED_LEADS = [
    {
      id: "LEAD-001",
      name: "Trần Thị Thu Trang",
      phone: "0934 567 890",
      email: "trang.tran@vinatech.vn",
      company: "Công ty CP Giải Pháp Vinatech",
      interestedProduct: "Máy Photocopy Ricoh MP 2014D (Dịch vụ thuê máy văn phòng)",
      source: "Website",
      stage: "Mới", // Mới | Đang liên hệ | Đã báo giá | Thương lượng | Thành công | Thất bại
      createdAt: "2024-10-31 08:30",
      notes: "Khách để lại form liên hệ qua web cần thuê 2 máy photo phục vụ văn phòng mới 40 nhân sự tại Duy Tân, Cầu Giấy. Ngân sách ~3.5tr/tháng.",
      followUpDate: "2024-11-01"
    },
    {
      id: "LEAD-002",
      name: "Nguyễn Tuấn Kiệt",
      phone: "0978 223 344",
      email: "kietnt@namvietshipping.com",
      company: "Nam Việt Shipping & Logistics",
      interestedProduct: "Máy In HP LaserJet Pro M404dn (Số lượng 4 máy)",
      source: "Hotline",
      stage: "Đang liên hệ",
      createdAt: "2024-10-30 15:40",
      notes: "Đã gọi trao đổi lần 1, khách cần in bill vận đơn hai mặt liên tục qua cổng mạng LAN nội bộ. Hẹn sáng mai gửi báo giá chi tiết và chiết khấu.",
      followUpDate: "2024-10-31"
    },
    {
      id: "LEAD-003",
      name: "Lê Minh Đức",
      phone: "0912 889 900",
      email: "duc.lm@alphagroup.vn",
      company: "Tập Đoàn Đầu Tư Alpha",
      interestedProduct: "Máy Scan Siêu Tốc Canon DR-C225W II & Máy Hủy Giấy Bosai",
      source: "Zalo",
      stage: "Đã báo giá",
      createdAt: "2024-10-29 10:20",
      notes: "Đã gửi bảng báo giá kèm catalog chi tiết qua email và Zalo. Trưởng phòng IT đang trình Giám đốc phê duyệt dự toán.",
      followUpDate: "2024-11-02"
    },
    {
      id: "LEAD-004",
      name: "Phan Hoàng Yến",
      company: "Học Viện Thẩm Mỹ Quốc Tế Seoul",
      phone: "0909 332 211",
      email: "hoangyen@seoulacademy.edu.vn",
      interestedProduct: "Máy In Phun Màu Canon G3010 Wi-Fi (3 máy)",
      source: "Website",
      stage: "Thương lượng",
      createdAt: "2024-10-28 14:00",
      notes: "Khách đang thương lượng giảm 5% và tặng thêm 1 bộ mực dự phòng. Đã xin ý kiến giám đốc phê duyệt chính sách khuyến mãi.",
      followUpDate: "2024-10-31"
    },
    {
      id: "LEAD-005",
      name: "Hoàng Minh Trí",
      company: "Công ty Cổ Phần Phần Mềm F-Tech",
      phone: "0983 445 566",
      email: "tri.hm@ftech-software.com",
      interestedProduct: "Gói Thuê Máy Photocopy Ricoh IM 2702 Thông Minh",
      source: "Giới thiệu",
      stage: "Thành công",
      createdAt: "2024-10-25 09:00",
      notes: "Đã chốt hợp đồng thuê 1 năm, đặt cọc 2 tháng. Đã chuyển đổi thành khách hàng chính thức và bàn giao máy.",
      followUpDate: ""
    },
    {
      id: "LEAD-006",
      name: "Vũ Quốc Bảo",
      company: "Chuỗi Cà Phê Mộc Miên",
      phone: "0945 667 788",
      email: "baovu@mocmiancafe.vn",
      interestedProduct: "Máy In Hóa Đơn & Máy In Canon LBP6030",
      source: "Hotline",
      stage: "Thất bại",
      createdAt: "2024-10-24 16:30",
      notes: "Khách hoãn kế hoạch mở rộng chi nhánh mới do mặt bằng chưa bàn giao, hẹn liên hệ lại vào quý 1 năm sau.",
      followUpDate: ""
    },
    {
      id: "LEAD-007",
      name: "Đào Phương Thảo",
      company: "Công ty Truyền Thông Golden Bee",
      phone: "0916 554 433",
      email: "thao.dao@goldenbee.vn",
      interestedProduct: "Máy In Ảnh Epson EcoTank L18050 A3+ Chuyên Dụng",
      source: "Zalo",
      stage: "Đã báo giá",
      createdAt: "2024-10-29 16:15",
      notes: "Cần in brochure màu và test mẫu thiết kế. Đã gửi video test chất lượng in thực tế cho khách.",
      followUpDate: "2024-11-03"
    },
    {
      id: "LEAD-008",
      name: "Lâm Đình Trọng",
      company: "Chi nhánh Ngân Hàng ACB Tây Hồ",
      phone: "0981 776 655",
      email: "trong.ld@acb.com.vn",
      interestedProduct: "Máy Hủy Tài Liệu Công Suất Lớn & Dịch Vụ Thay Trống Ricoh",
      source: "Walk-in",
      stage: "Mới",
      createdAt: "2024-10-31 09:10",
      notes: "Khách trực tiếp ghé showroom Nguyên Hồng xem máy. Cần loại máy hủy có khả năng hủy thẻ tín dụng ngân hàng.",
      followUpDate: "2024-10-31"
    }
  ];

  // =========================================================================
  // INITIALIZATION & LOCALSTORAGE MANAGEMENT
  // =========================================================================
  // Bộ nhớ đệm RAM dùng chung & đồng bộ IndexedDB (vượt giới hạn 5MB localStorage)
  let _cachedProducts = null;

  function loadInitialProductsList() {
    if (Array.isArray(_cachedProducts)) return _cachedProducts;
    const base = Array.isArray(window.QL_PRODUCTS) ? window.QL_PRODUCTS : [];
    const synced = Sec.readSyncedProductsSync ? Sec.readSyncedProductsSync(base, true) : { list: null, ts: 0, source: 'none' };
    if (Array.isArray(synced.list)) {
      _cachedProducts = synced.list;
      return _cachedProducts;
    }
    return [];
  }

  function hydrateProductsFromIDB() {
    if (!Sec.idb) return;
    Sec.idb.get('ql_products').then((rec) => {
      if (!rec || !Array.isArray(rec.products)) return;
      const lsTs = Number(localStorage.getItem('ql_products_updated_at') || 0);
      const idbTs = Number(rec.ts) || 0;
      const idbOnly = localStorage.getItem('ql_products_idb_only') === '1';
      const hasLsDelta = !!localStorage.getItem('ql_products_delta');
      const hasLsLegacy = !!localStorage.getItem('ql_products');
      let hasSlimMedia = false;
      if (hasLsDelta) {
        try {
          const d = JSON.parse(localStorage.getItem('ql_products_delta'));
          if (d && d.hasIdbMedia) hasSlimMedia = true;
        } catch (e) { /* ignore */ }
      }
      const needsHydrate = idbOnly || idbTs > lsTs || (hasSlimMedia && idbTs >= lsTs) || (!hasLsDelta && !hasLsLegacy && !_cachedProducts);
      if (needsHydrate) {
        _cachedProducts = Sec.normalizeListForSide ? Sec.normalizeListForSide(rec.products, true) : rec.products;
        window.dispatchEvent(new CustomEvent('ql:products-ready', { detail: { count: _cachedProducts.length, ts: idbTs } }));
      }
    }).catch(() => {});
  }

  function initStorage() {
    if (Sec.trimLocalStorageBloat) Sec.trimLocalStorageBloat();
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(SEED_SETTINGS));
    }
    // Đồng bộ 219 sản phẩm thật từ window.QL_PRODUCTS vào Admin Store (dùng Delta + IndexedDB tránh đầy 5MB)
    const base = Array.isArray(window.QL_PRODUCTS) ? window.QL_PRODUCTS : [];
    const curSync = Sec.readSyncedProductsSync ? Sec.readSyncedProductsSync(base, true) : { list: null, source: 'none' };
    let storedProds = Array.isArray(curSync.list) ? curSync.list : [];

    const seededFlag = localStorage.getItem('ql_seed_v2_done') === '1';
    const prodsSeededFlag = localStorage.getItem('ql_products_seeded') === '1';

    if (!prodsSeededFlag && base.length && storedProds.length === 0 && localStorage.getItem('ql_products_idb_only') !== '1') {
      const syncedProds = Sec.normalizeListForSide ? Sec.normalizeListForSide(
        base.map(p => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          category: p.category,
          brand: p.brand || 'Chính hãng',
          price: p.price || 0,
          oldPrice: p.oldPrice || 0,
          listPrice: p.listPrice || p.oldPrice || 0,
          stock: p.stock || 15,
          status: (p.status === 'Ẩn' || p.status === 'Hết hàng' || p.status === 'Liên hệ') ? p.status : (p.price ? 'Còn hàng' : 'Liên hệ'),
          image: p.image ? (p.image.startsWith('http') || p.image.startsWith('../') ? p.image : '../' + p.image) : '',
          videoUrl: p.videoUrl || '',
          specs: Array.isArray(p.specs) ? p.specs.join('\n') : (p.specs || ''),
          specItems: Array.isArray(p.specItems) ? p.specItems : [],
          short: p.short || [],
          description: p.description || '',
          descriptionHtml: p.descriptionHtml || '',
          descImages: Array.isArray(p.descImages) ? p.descImages : [],
          origin: p.origin || ''
        })),
        true
      ) : [];
      storedProds = syncedProds.length ? syncedProds : SEED_PRODUCTS;
      _cachedProducts = storedProds;
      if (Sec.syncProductsStorage) {
        Sec.syncProductsStorage(storedProds, base, Date.now());
      } else {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(storedProds));
      }
      localStorage.setItem('ql_products_seeded', '1');
    } else if (!prodsSeededFlag && !storedProds.length && localStorage.getItem('ql_products_idb_only') !== '1') {
      storedProds = SEED_PRODUCTS;
      _cachedProducts = storedProds;
      if (Sec.syncProductsStorage) Sec.syncProductsStorage(storedProds, base, Date.now());
      else localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(storedProds));
      localStorage.setItem('ql_products_seeded', '1');
    } else {
      _cachedProducts = storedProds;
      localStorage.setItem('ql_products_seeded', '1');
      // Nâng cấp tự động từ bản ql_products cũ (~1.1MB) sang bản Delta + IndexedDB để giải phóng ngay 1MB+
      if (curSync.source === 'legacy-full' && Sec.syncProductsStorage) {
        Sec.syncProductsStorage(storedProds, base, curSync.ts || Date.now());
      }
    }
    hydrateProductsFromIDB();
    if (!seededFlag && localStorage.getItem(STORAGE_KEYS.CUSTOMERS) === null) {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(SEED_CUSTOMERS));
    }
    if (!seededFlag && localStorage.getItem(STORAGE_KEYS.DEVICES) === null) {
      localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(SEED_DEVICES));
    }
    if (!seededFlag && localStorage.getItem(STORAGE_KEYS.LEADS) === null) {
      localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(SEED_LEADS));
    }
    
    // Check orders and sync with website orders if present
    let orders = [];
    const existingOrdersRaw = localStorage.getItem(STORAGE_KEYS.ORDERS);
    try {
      if (existingOrdersRaw !== null) {
        orders = JSON.parse(existingOrdersRaw) || [];
      }
    } catch (e) {
      orders = [];
    }

    // Check main site orders key if user made checkout on cart page, then remove so deleted orders stay deleted
    try {
      const siteOrders = localStorage.getItem('orders');
      if (siteOrders) {
        const parsedSiteOrders = JSON.parse(siteOrders);
        if (Array.isArray(parsedSiteOrders) && parsedSiteOrders.length > 0) {
          parsedSiteOrders.forEach(so => {
            if (!orders.some(o => o.id === so.id)) {
              orders.unshift({
                id: so.id || `DH-${Date.now().toString().slice(-6)}`,
                customerName: so.name || so.customerName || 'Khách vãng lai',
                customerPhone: so.phone || so.customerPhone || '0900000000',
                customerEmail: so.email || so.customerEmail || 'khach@gmail.com',
                company: so.company || 'Cá nhân',
                address: so.address || 'Hà Nội',
                items: so.items || [],
                total: so.total || 0,
                paymentMethod: so.paymentMethod || 'COD',
                paymentStatus: 'Chờ thanh toán',
                orderStatus: 'Mới',
                createdAt: so.date || new Date().toISOString().replace('T', ' ').slice(0, 16),
                notes: so.notes || 'Đặt hàng trực tuyến qua website'
              });
            }
          });
        }
        localStorage.removeItem('orders');
      }
    } catch (e) {
      console.warn("Could not sync website orders:", e);
    }

    // CHỈ nạp SEED_ORDERS duy nhất lần đầu tiên khi chưa từng khởi tạo (không hồi sinh khi user xóa hết về 0!)
    if (!seededFlag && existingOrdersRaw === null && orders.length === 0) {
      orders = SEED_ORDERS;
    }
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    localStorage.setItem('ql_seed_v2_done', '1');

    // Dọn khóa phiên đăng nhập kiểu cũ (dễ giả mạo bằng DevTools)
    localStorage.removeItem('adminLoggedIn');
    localStorage.removeItem('ql_auth_session');
    localStorage.removeItem('ql_admin_cred_2026_v2');
    localStorage.removeItem(STORAGE_KEYS.LOGIN_GUARD);

    // Mở khóa một lần nếu trình duyệt từng bị kẹt Brute-Force Lock trước khi nâng cấp xác thực Vercel API
    if (!localStorage.getItem('ql_auth_migrated_20261224')) {
      Sec.guardReset('admin');
      localStorage.setItem('ql_auth_migrated_20261224', '1');
    }

    // Initialize Security Audit Logs
    if (!localStorage.getItem(STORAGE_KEYS.SECURITY_LOGS)) {
      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      localStorage.setItem(STORAGE_KEYS.SECURITY_LOGS, JSON.stringify([
        { id: 'SEC-001', time: now, actor: 'SYSTEM', action: 'Kích hoạt XSS Sanitizer & CSP Shield', status: 'An toàn' },
        { id: 'SEC-002', time: now, actor: 'SYSTEM', action: 'Băm mật khẩu Admin bằng PBKDF2-SHA256 (600.000 vòng, muối riêng)', status: 'An toàn' },
        { id: 'SEC-003', time: now, actor: 'SYSTEM', action: 'Kích hoạt Brute-Force Guard (khóa tăng dần sau 5 lần sai)', status: 'An toàn' }
      ]));
    }
  }

  // =========================================================================
  // AUTHENTICATION, MULTI-ADMIN & BRUTE-FORCE SECURITY
  // =========================================================================
  function getAdminAccountsList() {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMIN_ACCOUNTS));
      if (Array.isArray(list)) {
        // Tài khoản còn dùng mật khẩu mặc định đã bị lộ => bắt buộc đổi mật khẩu khi đăng nhập
        list.forEach(a => {
          if (a && Sec.isLeakedLegacyHash(a.passwordHash)) a.mustChangePassword = true;
        });
        return list.filter(a => a && a.username);
      }
    } catch (e) { /* ignore */ }
    return [];
  }

  function saveAdminAccounts(list) {
    localStorage.setItem(STORAGE_KEYS.ADMIN_ACCOUNTS, JSON.stringify(list));
  }

  function hasAnyAdmin() {
    return getAdminAccountsList().some(a => a.passwordHash);
  }

  function addSecurityLog(actor, action, status = 'An toàn') {
    try {
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.SECURITY_LOGS)) || [];
      logs.unshift({
        id: 'SEC-' + Date.now().toString(36).toUpperCase(),
        time: new Date().toISOString().replace('T', ' ').slice(0, 16),
        actor: escapeHTML(actor || 'admin'),
        action: escapeHTML(action),
        status: status
      });
      localStorage.setItem(STORAGE_KEYS.SECURITY_LOGS, JSON.stringify(logs.slice(0, 40)));
    } catch (e) { /* ignore */ }
  }

  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY));
    } catch (e) {
      return null;
    }
  }

  function findSessionAccount() {
    const sess = readSession();
    if (!sess || !sess.username || !sess.token || !sess.expiresAt || Date.now() > sess.expiresAt) return null;
    const acc = getAdminAccountsList().find(
      a => String(a.username).toLowerCase() === String(sess.username).toLowerCase()
    );
    if (!acc || acc.status === 'Đã khóa' || acc.mustChangePassword || !Array.isArray(acc.sessions)) return null;
    const ok = acc.sessions.some(s => s && s.token === sess.token && Date.now() < s.expiresAt);
    return ok ? acc : null;
  }

  /**
   * Lưu ý bảo mật: đây là site tĩnh, nên kiểm tra đăng nhập vẫn chạy trên trình duyệt.
   * Phiên giờ dùng mã ngẫu nhiên (crypto.getRandomValues) lưu trong sessionStorage và phải khớp
   * với mã đã ghi vào tài khoản lúc đăng nhập đúng mật khẩu — không thể "qua cửa" bằng cách đặt adminLoggedIn=true.
   * Muốn bảo vệ tuyệt đối cần xác thực phía máy chủ (xem SECURITY.md).
   */
  function isAuthenticated() {
    return !!findSessionAccount();
  }

  function setAuthenticated(status, accountObj) {
    const accounts = getAdminAccountsList();
    if (status && accountObj) {
      const targetLower = String(accountObj.username || '').toLowerCase();
      const acc = accounts.find(a => String(a.username || '').toLowerCase() === targetLower);
      if (!acc) return;
      const token = Sec.randomToken(32);
      const expiresAt = Date.now() + SESSION_TTL_MS;
      acc.sessions = (Array.isArray(acc.sessions) ? acc.sessions : [])
        .filter(s => s && Date.now() < s.expiresAt)
        .slice(-4)
        .concat([{ token, expiresAt }]);
      saveAdminAccounts(accounts);
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({ username: acc.username, token, expiresAt }));
      localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(publicProfile(acc)));
    } else {
      const sess = readSession();
      if (sess && sess.username) {
        const sessLower = String(sess.username || '').toLowerCase();
        const acc = accounts.find(a => String(a.username || '').toLowerCase() === sessLower);
        if (acc && Array.isArray(acc.sessions)) {
          acc.sessions = acc.sessions.filter(s => s && s.token !== sess.token);
          saveAdminAccounts(accounts);
        }
      }
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      sessionStorage.removeItem(ADMIN_SERVER_TOKEN_KEY);
      localStorage.removeItem(STORAGE_KEYS.ADMIN_USER);
    }
  }

  async function verifyRemoteServerLogin(cleanUser, password) {
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      return null;
    }
    try {
      const resp = await window.fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
        credentials: 'same-origin'
      });
      if (!resp) return null;
      const data = await resp.json().catch(() => null);
      if (resp.ok && data && data.ok && data.account) return { ok: true, token: data.token || '', account: data.account };
      return { ok: false, status: resp.status };
    } catch (e) {
      return null;
    }
  }

  async function login(username, password) {
    const wait = Sec.guardCheck('admin');
    if (wait) {
      return { success: false, message: `Tạm khóa đăng nhập do nhập sai nhiều lần! Vui lòng thử lại sau ${wait} giây.` };
    }

    const cleanUser = String(username || '').trim().toLowerCase();
    const accounts = getAdminAccountsList();
    let found = accounts.find(a => String(a.username).toLowerCase() === cleanUser && a.status !== 'Đã khóa');

    let res = { ok: false };
    try {
      if (found && found.passwordHash) {
        res = await Sec.verifyPassword(password, found.passwordHash);
      } else {
        await Sec.hashPassword(password); // giữ thời gian phản hồi tương đương, tránh dò tên đăng nhập
      }
    } catch (e) {
      return { success: false, message: e.message };
    }

    // Luôn kiểm tra với máy chủ /api/admin-login khi online để luôn nhận được token đồng bộ Vercel Blob
    // (kể cả khi trình duyệt đã có sẵn mật khẩu local trùng khớp ở lần đăng nhập trước)
    const remote = await verifyRemoteServerLogin(cleanUser, password);
    if (remote && remote.ok && remote.account) {
      Sec.guardReset('admin');
      if (remote.token) {
        try { sessionStorage.setItem(ADMIN_SERVER_TOKEN_KEY, remote.token); } catch (e) { /* ignore */ }
      }
      const newHash = res.ok && found && !res.legacy && !res.leaked ? found.passwordHash : await Sec.hashPassword(password);
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      if (found) {
        found.passwordHash = newHash;
        delete found.legacyHash;
        delete found.mustChangePassword;
        found.lastLogin = nowStr;
      } else {
        const lockedExists = accounts.find(a => String(a.username).toLowerCase() === cleanUser);
        if (lockedExists && lockedExists.status === 'Đã khóa') {
          return { success: false, message: 'Tài khoản này đang bị khóa trên trình duyệt.' };
        }
        found = {
          username: remote.account.username || cleanUser,
          passwordHash: newHash,
          name: remote.account.name || 'Quản Trị Viên Quảng Lợi',
          role: remote.account.role || 'Super Admin',
          permissions: remote.account.permissions || 'Toàn quyền hệ thống (Full Access)',
          email: 'quangloi2010@gmail.com',
          phone: '',
          status: 'Đang hoạt động',
          createdAt: nowStr,
          lastLogin: nowStr,
          avatar: ''
        };
        accounts.push(found);
      }
      saveAdminAccounts(accounts);
      setAuthenticated(true, found);
      addSecurityLog(found.username, `Đăng nhập thành công qua máy chủ xác thực (${found.role})`, 'Thành công');
      return { success: true, account: publicProfile(found) };
    }

    if (found && res.ok) {
      Sec.guardReset('admin');
      if (res.leaked || found.mustChangePassword) {
        addSecurityLog(found.username, 'Đăng nhập bằng mật khẩu đã bị lộ — yêu cầu đổi mật khẩu', 'Cảnh báo');
        return { success: false, mustChange: true, username: found.username, message: 'Mật khẩu này đã bị lộ công khai. Bạn phải đặt mật khẩu mới để tiếp tục.' };
      }
      if (res.legacy) {
        // Nâng cấp băm cũ (yếu) sang PBKDF2
        found.passwordHash = await Sec.hashPassword(password);
        delete found.legacyHash;
        addSecurityLog(found.username, 'Nâng cấp băm mật khẩu sang PBKDF2-SHA256', 'An toàn');
      }
      found.lastLogin = new Date().toISOString().replace('T', ' ').slice(0, 16);
      saveAdminAccounts(accounts);
      setAuthenticated(true, found);
      addSecurityLog(found.username, `Đăng nhập thành công (${found.role})`, 'Thành công');
      return { success: true, account: publicProfile(found) };
    }

    const g = Sec.guardFail('admin');
    addSecurityLog(cleanUser || 'unknown', g.count >= 5 ? 'Cảnh báo: Tạm khóa đăng nhập do sai nhiều lần' : `Đăng nhập thất bại (Lần ${g.count}/5)`, g.count >= 5 ? 'Cảnh báo' : 'Thất bại');
    return {
      success: false,
      message: g.count >= 5
        ? 'Sai tài khoản hoặc mật khẩu! Đăng nhập đã bị tạm khóa, vui lòng thử lại sau.'
        : `Sai tài khoản hoặc mật khẩu! (Còn ${Math.max(0, 5 - g.count)} lần thử trước khi tạm khóa)`
    };
  }

  // Đặt mật khẩu mới cho tài khoản đang bị buộc đổi (sau khi đã xác minh mật khẩu cũ trong login())
  async function forceChangePassword(username, oldPassword, newPassword) {
    const policy = Sec.checkPasswordPolicy(newPassword);
    if (policy) return { success: false, message: policy };
    if (newPassword === oldPassword) return { success: false, message: 'Mật khẩu mới phải khác mật khẩu cũ.' };
    const accounts = getAdminAccountsList();
    const uLower = String(username || '').toLowerCase();
    const acc = accounts.find(a => String(a.username || '').toLowerCase() === uLower);
    if (!acc) return { success: false, message: 'Không tìm thấy tài khoản.' };
    const v = await Sec.verifyPassword(oldPassword, acc.passwordHash);
    if (!v.ok) return { success: false, message: 'Mật khẩu hiện tại không đúng.' };
    acc.passwordHash = await Sec.hashPassword(newPassword);
    delete acc.legacyHash;
    delete acc.mustChangePassword;
    acc.sessions = [];
    acc.lastLogin = new Date().toISOString().replace('T', ' ').slice(0, 16);
    saveAdminAccounts(accounts);
    setAuthenticated(true, acc);
    addSecurityLog(acc.username, 'Đã đổi mật khẩu bị lộ sang mật khẩu mới (PBKDF2)', 'Thành công');
    return { success: true, account: publicProfile(acc) };
  }

  // Tạo Super Admin đầu tiên (chỉ khi trình duyệt này chưa có tài khoản quản trị nào)
  function generateRecoveryCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < 12; i++) bytes[i] = Math.floor(Math.random() * 256);
    let raw = '';
    for (let i = 0; i < 12; i++) raw += chars[bytes[i] % chars.length];
    return `QL-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  }

  function normRecoveryCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  async function setupFirstAdmin(data) {
    if (hasAnyAdmin()) return { success: false, message: 'Hệ thống đã có tài khoản quản trị.' };
    const uname = String(data.username || '').trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(uname)) return { success: false, message: 'Tên đăng nhập chỉ gồm chữ thường, số, dấu chấm/gạch (3–24 ký tự).' };
    const policy = Sec.checkPasswordPolicy(data.password);
    if (policy) return { success: false, message: policy };
    if (data.password !== data.confirm) return { success: false, message: 'Mật khẩu nhập lại chưa khớp.' };
    const recoveryCode = generateRecoveryCode();
    const acc = {
      username: uname,
      passwordHash: await Sec.hashPassword(data.password),
      recoveryHash: await Sec.hashPassword(normRecoveryCode(recoveryCode)),
      name: sanitizeValue(String(data.name || 'Quản Trị Viên').slice(0, 80)),
      role: 'Super Admin',
      permissions: 'Toàn quyền hệ thống (Full Access)',
      email: '',
      phone: '',
      status: 'Đang hoạt động',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      lastLogin: 'Hôm nay',
      avatar: ''
    };
    saveAdminAccounts([acc]);
    setAuthenticated(true, acc);
    try { sessionStorage.setItem('ql_last_recovery_code', JSON.stringify({ username: uname, code: recoveryCode })); } catch (e) { /* ignore */ }
    addSecurityLog(uname, 'Khởi tạo tài khoản Super Admin đầu tiên & mã khôi phục PBKDF2', 'Thành công');
    return { success: true, account: publicProfile(acc), recoveryCode };
  }

  async function recoverWithCode(username, recoveryCode, newPassword, confirmPassword) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const normCode = normRecoveryCode(recoveryCode);
    if (!cleanUser) return { success: false, message: 'Vui lòng nhập tên đăng nhập cần khôi phục.' };
    if (normCode.length < 8) return { success: false, message: 'Mã khôi phục không hợp lệ (dạng QL-XXXX-XXXX-XXXX).' };
    const policy = Sec.checkPasswordPolicy(newPassword);
    if (policy) return { success: false, message: policy };
    if (newPassword !== confirmPassword) return { success: false, message: 'Mật khẩu nhập lại chưa khớp.' };

    const accounts = getAdminAccountsList();
    const acc = accounts.find(a => String(a.username).toLowerCase() === cleanUser);
    if (!acc || !acc.recoveryHash) {
      return { success: false, message: 'Tài khoản này chưa có Mã Khôi Phục trên trình duyệt. Hãy chuyển sang tab "Đặt lại khẩn cấp" bên cạnh!' };
    }
    const check = await Sec.verifyPassword(normCode, acc.recoveryHash);
    if (!check.ok) {
      return { success: false, message: 'Mã Khôi Phục chưa đúng! Kiểm tra lại hoặc dùng tab "Đặt lại khẩn cấp".' };
    }
    const nextCode = generateRecoveryCode();
    acc.passwordHash = await Sec.hashPassword(newPassword);
    acc.recoveryHash = await Sec.hashPassword(normRecoveryCode(nextCode));
    delete acc.legacyHash;
    delete acc.mustChangePassword;
    acc.sessions = [];
    acc.lastLogin = new Date().toISOString().replace('T', ' ').slice(0, 16);
    saveAdminAccounts(accounts);
    Sec.guardReset('admin');
    setAuthenticated(true, acc);
    try { sessionStorage.setItem('ql_last_recovery_code', JSON.stringify({ username: acc.username, code: nextCode })); } catch (e) { /* ignore */ }
    addSecurityLog(acc.username, 'Khôi phục mật khẩu thành công bằng Mã Khôi Phục', 'Thành công');
    return { success: true, account: publicProfile(acc), recoveryCode: nextCode };
  }

  async function regenerateRecoveryCode(username) {
    const accounts = getAdminAccountsList();
    const acc = accounts.find(a => String(a.username).toLowerCase() === String(username || '').trim().toLowerCase());
    if (!acc) return { success: false, message: 'Không tìm thấy tài khoản.' };
    const code = generateRecoveryCode();
    acc.recoveryHash = await Sec.hashPassword(normRecoveryCode(code));
    saveAdminAccounts(accounts);
    try { sessionStorage.setItem('ql_last_recovery_code', JSON.stringify({ username: acc.username, code })); } catch (e) { /* ignore */ }
    addSecurityLog(acc.username, 'Tạo mới Mã Khôi Phục mật khẩu (PBKDF2)', 'An toàn');
    return { success: true, recoveryCode: code };
  }

  function logout() {
    try {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMIN_USER));
      if (cur && cur.username) addSecurityLog(cur.username, 'Đăng xuất khỏi hệ thống quản trị', 'An toàn');
      const webUser = JSON.parse(localStorage.getItem('ql_web_user'));
      if (webUser && webUser.type === 'admin') localStorage.removeItem('ql_web_user');
    } catch (e) { /* ignore */ }
    setAuthenticated(false);
    window.location.reload();
  }

  function syncSidebarUserProfile() {
    const cur = publicProfile(findSessionAccount());
    if (!cur) return;
    document.querySelectorAll('.sidebar-username').forEach(el => { el.textContent = cur.name || cur.username; });
    document.querySelectorAll('.sidebar-role').forEach(el => { el.textContent = `${cur.role} (${cur.username})`; });
    const av = Sec.safeImgUrl(cur.avatar, '');
    if (av) {
      document.querySelectorAll('.sidebar-avatar').forEach(el => { el.src = av; });
    }
  }

  function overlayShell(inner) {
    return `
      <div class="login-card" style="max-width: 450px;">
        <div class="login-logo">
          <div class="brand-icon-box">QL</div>
          <div>
            <div class="login-title">QUẢNG LỢI ADMIN & CRM</div>
            <div class="text-[12px] text-gray-500 font-medium">Hệ Thống Quản Trị Nội Bộ (Chỉ dành cho Admin)</div>
          </div>
        </div>
        ${inner}
        <div class="login-hint" style="text-align: center; margin-top: 16px;">
          <a href="../index.html" class="btn btn-sm btn-secondary" style="display: inline-flex; align-items: center; gap: 6px; text-decoration: none;">
            <i class="fa-solid fa-arrow-left"></i> Quay lại Website bán hàng
          </a>
        </div>
      </div>`;
  }

  function pwField(id, label, ph) {
    return `
      <div class="form-group" style="margin-top: 14px;">
        <label class="form-label required" for="${id}">${label}</label>
        <div style="position: relative;">
          <input type="password" id="${id}" class="form-control" style="padding-right: 38px;" required autocomplete="new-password" placeholder="${ph}">
          <button type="button" class="btn-pw-eye" data-eye-target="${id}" aria-label="Hiện mật khẩu" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:#64748b;cursor:pointer;padding:4px 6px;"><i class="fa-regular fa-eye"></i></button>
        </div>
      </div>`;
  }

  function renderOverlay(overlay, mode, ctx) {
    ctx = ctx || {};
    let inner = '';
    if (mode === 'setup') {
      inner = `
        <p class="login-subtitle">Trình duyệt trên tên miền này chưa có tài khoản quản trị. Tạo ngay tài khoản <b>Super Admin</b> của riêng anh (tối thiểu 10 ký tự, có chữ và số — không dùng lại mật khẩu cũ yếu như <code>quangloi123a@</code>).</p>
        <form id="login-form" autocomplete="off">
          <div class="form-group">
            <label class="form-label required" for="setup-username">Tên đăng nhập</label>
            <input type="text" id="setup-username" class="form-control" required value="admin" autocomplete="username">
          </div>
          <div class="form-group" style="margin-top: 14px;">
            <label class="form-label" for="setup-name">Tên hiển thị</label>
            <input type="text" id="setup-name" class="form-control" placeholder="Quản Trị Viên Quảng Lợi">
          </div>
          ${pwField('setup-password', 'Mật khẩu mới', 'VD: QuangLoi#2026! (tối thiểu 10 ký tự, gồm chữ & số)')}
          ${pwField('setup-confirm', 'Nhập lại mật khẩu', 'Nhập lại đúng mật khẩu vừa đặt')}
          <div id="login-error-msg" style="display: none; color: #ef4444; font-size: 12px; margin-top: 10px; font-weight: 600;"></div>
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 18px; padding: 12px;">
            <i class="fa-solid fa-user-shield"></i> Tạo tài khoản &amp; cấp Mã Khôi Phục
          </button>
          <div style="text-align:center; margin-top: 10px;">
            <button type="button" id="btn-switch-to-login" style="background:none;border:0;color:#1d4ed8;font-size:12px;font-weight:600;cursor:pointer;text-decoration:underline;">Đã có tài khoản Admin? Chuyển sang Đăng nhập →</button>
          </div>
        </form>`;
    } else if (mode === 'recovery-created') {
      inner = `
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:14px;margin-bottom:14px;">
          <div style="color:#166534;font-weight:800;font-size:14px;margin-bottom:6px;"><i class="fa-solid fa-circle-check"></i> Đã thiết lập mật khẩu &amp; tài khoản @${escapeHTML(ctx.username || 'admin')}!</div>
          <div style="font-size:12.5px;color:#334155;line-height:1.5;">Hãy lưu ngay <b>Mã Khôi Phục</b> dưới đây (dùng để đặt lại mật khẩu bất cứ lúc nào nếu quên):</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;background:#fff;border:1.5px dashed #16a34a;border-radius:8px;padding:10px 12px;">
            <code id="recovery-code-box" style="font-size:15px;font-weight:800;color:#0f172a;letter-spacing:1px;">${escapeHTML(ctx.recoveryCode || '')}</code>
            <button type="button" id="btn-copy-rec-code" class="btn btn-sm btn-secondary" style="white-space:nowrap;"><i class="fa-regular fa-copy"></i> Sao chép</button>
          </div>
        </div>
        <button type="button" id="btn-enter-crm-now" class="btn btn-primary" style="width:100%;padding:12px;font-weight:700;">
          <i class="fa-solid fa-arrow-right-to-bracket"></i> Tôi đã lưu mã — Vào trang Quản trị ngay
        </button>`;
    } else if (mode === 'forgot') {
      inner = `
        <p class="login-subtitle">Chọn 1 trong 2 cách bên dưới để khôi phục quyền truy cập Admin (không làm mất dữ liệu sản phẩm, đơn hàng, khách hàng):</p>
        <div style="display:flex;gap:6px;margin-bottom:12px;">
          <button type="button" class="btn btn-sm ${ctx.tab !== 'emergency' ? 'btn-primary' : 'btn-secondary'}" id="tab-forgot-code" style="flex:1;font-size:12px;"><i class="fa-solid fa-key"></i> Dùng Mã Khôi Phục</button>
          <button type="button" class="btn btn-sm ${ctx.tab === 'emergency' ? 'btn-danger' : 'btn-secondary'}" id="tab-forgot-emerg" style="flex:1;font-size:12px;"><i class="fa-solid fa-unlock-keyhole"></i> Quên cả Mã (Đặt lại)</button>
        </div>
        <form id="login-form" autocomplete="off">
          ${ctx.tab !== 'emergency' ? `
            <div class="form-group">
              <label class="form-label required" for="rec-username">Tên đăng nhập</label>
              <input type="text" id="rec-username" class="form-control" required value="admin">
            </div>
            <div class="form-group" style="margin-top:10px;">
              <label class="form-label required" for="rec-code">Mã Khôi Phục (QL-XXXX-XXXX-XXXX)</label>
              <input type="text" id="rec-code" class="form-control" required placeholder="Nhập mã khôi phục đã lưu...">
            </div>
            ${pwField('rec-new-pass', 'Mật khẩu mới', 'Tối thiểu 10 ký tự, có chữ và số')}
            ${pwField('rec-confirm-pass', 'Nhập lại mật khẩu mới', 'Nhập lại mật khẩu mới')}
            <div id="login-error-msg" style="display: none; color: #ef4444; font-size: 12px; margin-top: 10px; font-weight: 600;"></div>
            <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 14px; padding: 11px;">
              <i class="fa-solid fa-check-double"></i> Đặt Lại Mật Khẩu &amp; Đăng Nhập
            </button>
          ` : `
            <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:10px 12px;font-size:12px;color:#991b1b;line-height:1.5;margin-bottom:12px;">
              <b>Khôi phục khẩn cấp trên trình duyệt này:</b> Xóa mật khẩu cũ bị quên và mở form tạo lại Super Admin + Mã Khôi Phục mới. Toàn bộ Sản phẩm, Đơn hàng, Leads &amp; Giao diện Web vẫn giữ nguyên 100%.
            </div>
            <div class="form-group">
              <label class="form-label required" for="emerg-confirm-txt">Gõ chữ <code>QUANG LOI</code> để xác nhận đặt lại</label>
              <input type="text" id="emerg-confirm-txt" class="form-control" required placeholder="Nhập chính xác: QUANG LOI">
            </div>
            <div id="login-error-msg" style="display: none; color: #ef4444; font-size: 12px; margin-top: 10px; font-weight: 600;"></div>
            <button type="submit" class="btn btn-danger" style="width: 100%; margin-top: 14px; padding: 11px;">
              <i class="fa-solid fa-rotate-right"></i> Mở Khóa &amp; Tạo Lại Tài Khoản Admin
            </button>
          `}
        </form>
        <div style="text-align:center;margin-top:12px;">
          <button type="button" id="btn-back-to-login" style="background:none;border:0;color:#475569;font-size:12px;font-weight:600;cursor:pointer;text-decoration:underline;">← Quay lại màn hình đăng nhập</button>
        </div>`;
    } else if (mode === 'force') {
      inner = `
        <p class="login-subtitle" style="color:#b91c1c;font-weight:600">Tài khoản <b>${escapeHTML(ctx.username)}</b> đang dùng mật khẩu mặc định đã bị lộ công khai. Bạn bắt buộc phải đặt mật khẩu mới.</p>
        <form id="login-form" autocomplete="off">
          ${pwField('force-new', 'Mật khẩu mới', 'Tối thiểu 10 ký tự, có chữ và số')}
          ${pwField('force-confirm', 'Nhập lại mật khẩu mới', 'Nhập lại mật khẩu mới')}
          <div id="login-error-msg" style="display: none; color: #ef4444; font-size: 12px; margin-top: 10px; font-weight: 600;"></div>
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 18px; padding: 12px;">
            <i class="fa-solid fa-key"></i> Đổi mật khẩu & vào CRM
          </button>
        </form>`;
    } else {
      inner = `
        <p class="login-subtitle">Vui lòng đăng nhập tài khoản Quản trị viên được cấp quyền để truy cập CRM</p>
        ${ctx.customerWarn || ''}
        <form id="login-form">
          <div class="form-group">
            <label class="form-label required" for="login-username">Tên đăng nhập Admin</label>
            <div style="position: relative;">
              <i class="fa-solid fa-user-shield" style="position: absolute; left: 12px; top: 11px; color: #94a3b8; font-size: 14px;"></i>
              <input type="text" id="login-username" class="form-control" style="padding-left: 36px;" required autofocus autocomplete="username" value="admin" placeholder="Nhập tên đăng nhập quản trị...">
            </div>
          </div>
          <div class="form-group" style="margin-top: 14px;">
            <label class="form-label required" for="login-password">Mật khẩu bảo mật</label>
            <div style="position: relative;">
              <i class="fa-solid fa-lock" style="position: absolute; left: 12px; top: 11px; color: #94a3b8; font-size: 14px; pointer-events: none;"></i>
              <input type="password" id="login-password" class="form-control" style="padding-left: 36px; padding-right: 38px;" required autocomplete="current-password" placeholder="Nhập mật khẩu quản trị...">
              <button type="button" class="btn-pw-eye" data-eye-target="login-password" aria-label="Hiện mật khẩu" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:#64748b;cursor:pointer;padding:4px 6px;"><i class="fa-regular fa-eye"></i></button>
            </div>
          </div>
          <div id="login-error-msg" style="display: none; color: #ef4444; font-size: 12px; margin-top: 10px; font-weight: 600;"></div>
          <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 18px; padding: 12px;">
            <i class="fa-solid fa-right-to-bracket"></i> Đăng Nhập CRM
          </button>
        </form>
        <div style="text-align:center; margin-top: 12px;">
          <button type="button" id="btn-reset-local-admin" style="background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;border-radius:8px;padding:7px 14px;font-size:12.5px;font-weight:700;cursor:pointer;width:100%;">
            <i class="fa-solid fa-key"></i> Quên mật khẩu? Khôi phục hoặc đặt lại ngay
          </button>
        </div>
        <div style="font-size: 12px; color: #475569; margin-top: 10px; text-align:center">
          <i class="fa-solid fa-shield-halved" style="color: #DA251D; margin-right: 4px;"></i>
          Khu vực bảo mật — Tài khoản khách hàng không thể đăng nhập vào CRM.
        </div>`;
    }
    overlay.innerHTML = overlayShell(inner);

    overlay.querySelectorAll('.btn-pw-eye').forEach(eyeBtn => {
      eyeBtn.addEventListener('click', () => {
        const inp = overlay.querySelector('#' + eyeBtn.getAttribute('data-eye-target'));
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
        eyeBtn.innerHTML = inp.type === 'password' ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
      });
    });

    if (mode === 'recovery-created') {
      const copyBtn = overlay.querySelector('#btn-copy-rec-code');
      const enterBtn = overlay.querySelector('#btn-enter-crm-now');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          if (navigator.clipboard && ctx.recoveryCode) navigator.clipboard.writeText(ctx.recoveryCode).catch(() => {});
          copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Đã chép';
        });
      }
      if (enterBtn) {
        enterBtn.addEventListener('click', () => {
          overlay.classList.remove('show');
          window.location.reload();
        });
      }
      return;
    }

    const resetBtn = overlay.querySelector('#btn-reset-local-admin');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => renderOverlay(overlay, 'forgot', { tab: 'code' }));
    }
    const switchLoginBtn = overlay.querySelector('#btn-switch-to-login');
    if (switchLoginBtn) {
      switchLoginBtn.addEventListener('click', () => renderOverlay(overlay, 'login', { customerWarn: ctx.customerWarn }));
    }
    const tabCode = overlay.querySelector('#tab-forgot-code');
    const tabEmerg = overlay.querySelector('#tab-forgot-emerg');
    const backBtn = overlay.querySelector('#btn-back-to-login');
    if (tabCode) tabCode.addEventListener('click', () => renderOverlay(overlay, 'forgot', { tab: 'code' }));
    if (tabEmerg) tabEmerg.addEventListener('click', () => renderOverlay(overlay, 'forgot', { tab: 'emergency' }));
    if (backBtn) backBtn.addEventListener('click', () => renderOverlay(overlay, 'login', { customerWarn: ctx.customerWarn }));

    const form = overlay.querySelector('#login-form');
    if (!form) return;
    const errBox = overlay.querySelector('#login-error-msg');
    const btn = form.querySelector('button[type="submit"]');
    const showErr = (msg) => { errBox.textContent = msg; errBox.style.display = 'block'; };
    const done = async (res) => {
      overlay.classList.remove('show');
      if (ctx && ctx.isRelogin) {
        updateCloudStatusBadge('syncing');
        showToast('Đã kết nối lại máy chủ!', 'Đang tự động đẩy toàn bộ thay đổi lên quangloi.com.vn...', 'info');
        await syncAllLocalToCloud(false);
        return;
      }
      showToast('Đăng nhập thành công', `Xin chào ${res.account.name || res.account.username}!`, 'success');
      setTimeout(() => window.location.reload(), 400);
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      btn.disabled = true;
      errBox.style.display = 'none';
      try {
        let res;
        if (mode === 'setup') {
          res = await setupFirstAdmin({
            username: overlay.querySelector('#setup-username').value,
            name: overlay.querySelector('#setup-name').value,
            password: overlay.querySelector('#setup-password').value,
            confirm: overlay.querySelector('#setup-confirm').value
          });
          if (res.success && res.recoveryCode) {
            renderOverlay(overlay, 'recovery-created', { username: res.account.username, recoveryCode: res.recoveryCode });
            return;
          }
        } else if (mode === 'forgot') {
          if (ctx.tab === 'emergency') {
            const confTxt = (overlay.querySelector('#emerg-confirm-txt')?.value || '').trim().toUpperCase();
            if (confTxt !== 'QUANG LOI' && confTxt !== 'QUANGLOI') {
              res = { success: false, message: 'Vui lòng gõ đúng chữ QUANG LOI vào ô xác nhận.' };
            } else {
              localStorage.removeItem(STORAGE_KEYS.ADMIN_ACCOUNTS);
              Sec.guardReset('admin');
              showToast('Đã mở khóa khẩn cấp', 'Hãy đặt tên đăng nhập & mật khẩu Admin mới ngay bên dưới!', 'info');
              renderOverlay(overlay, 'setup', {});
              return;
            }
          } else {
            res = await recoverWithCode(
              overlay.querySelector('#rec-username').value,
              overlay.querySelector('#rec-code').value,
              overlay.querySelector('#rec-new-pass').value,
              overlay.querySelector('#rec-confirm-pass').value
            );
            if (res.success && res.recoveryCode) {
              renderOverlay(overlay, 'recovery-created', { username: res.account.username, recoveryCode: res.recoveryCode });
              return;
            }
          }
        } else if (mode === 'force') {
          const n = overlay.querySelector('#force-new').value;
          if (n !== overlay.querySelector('#force-confirm').value) {
            res = { success: false, message: 'Mật khẩu nhập lại chưa khớp.' };
          } else {
            res = await forceChangePassword(ctx.username, ctx.oldPassword, n);
          }
        } else {
          const u = overlay.querySelector('#login-username').value.trim();
          const p = overlay.querySelector('#login-password').value;
          res = await login(u, p);
          if (!res.success && res.mustChange) {
            renderOverlay(overlay, 'force', { username: res.username, oldPassword: p });
            return;
          }
        }
        if (res.success) done(res);
        else showErr(res.message);
      } catch (ex) {
        showErr(ex && ex.message ? ex.message : 'Có lỗi xảy ra, vui lòng thử lại.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function checkAuthAndRenderLoginOverlay() {
    syncSidebarUserProfile();

    let customerWarn = '';
    try {
      const wu = JSON.parse(localStorage.getItem('ql_web_user'));
      if (wu && wu.type === 'customer') {
        customerWarn = `<div style="background:#FFF7ED;border:1px solid #FED7AA;color:#9A3412;border-radius:8px;padding:9px 12px;font-size:12px;margin-bottom:12px;font-weight:600;">
          <i class="fa-solid fa-triangle-exclamation"></i> Bạn đang đăng nhập với tài khoản Khách hàng (${escapeHTML(wu.name || '')}). Chỉ tài khoản Quản trị viên (Admin) mới được phép truy cập CRM!
        </div>`;
      }
    } catch (e) { /* ignore */ }

    let overlay = document.getElementById('admin-login-overlay');
    if (!isAuthenticated()) {
      // Ẩn nội dung CRM phía sau khi chưa đăng nhập
      document.documentElement.classList.add('ql-locked');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'admin-login-overlay';
        overlay.className = 'login-overlay show';
        document.body.appendChild(overlay);
        const startMode = hasAnyAdmin() ? 'login' : 'setup';
        renderOverlay(overlay, startMode, { customerWarn });
        if (startMode === 'setup' && typeof window.fetch === 'function' && /^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
          window.fetch('/api/admin-login', { credentials: 'same-origin' })
            .then(r => (r && r.ok ? r.json() : null))
            .then(d => {
              const curPw = overlay.querySelector('#setup-password');
              if (d && d.configured && curPw && !curPw.value && !hasAnyAdmin()) {
                renderOverlay(overlay, 'login', { customerWarn });
              }
            })
            .catch(() => { /* offline fallback keeps setup screen */ });
        }
      } else {
        overlay.classList.add('show');
      }
      return false;
    }
    document.documentElement.classList.remove('ql-locked');
    if (overlay) overlay.remove();
    return true;
  }

  // =========================================================================
  // FORMATTERS & HELPERS
  // =========================================================================
  function formatVND(amount) {
    if (isNaN(amount) || amount === null || amount === undefined) return '0 ₫';
    return Number(amount).toLocaleString('vi-VN') + ' ₫';
  }

  function formatDate(dateStr) {
    if (!dateStr) return '--';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${day}/${month}/${year} ${hours}:${minutes}`;
    } catch (e) {
      return dateStr;
    }
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return '--';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch (e) {
      return dateStr;
    }
  }

  // =========================================================================
  // TOAST NOTIFICATIONS
  // =========================================================================
  function showToast(title, message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-circle-check';
    if (type === 'danger') iconClass = 'fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-triangle-exclamation';
    if (type === 'info') iconClass = 'fa-circle-info';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass} toast-icon"></i>
      <div class="toast-body">
        <div class="toast-title">${escapeHTML(title)}</div>
        <div class="toast-msg">${escapeHTML(message)}</div>
      </div>
      <button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // =========================================================================
  // DATA ACCESS LAYER (CRUD)
  // =========================================================================
  const DataStore = {
    // ORDERS
    getOrders() {
      try {
        return sanitizeValue(JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS)) || []);
      } catch (e) {
        return [];
      }
    },
    saveOrders(orders) {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(sanitizeValue(orders)));
      localStorage.setItem('ql_orders_updated_at', String(Date.now()));
    },
    getOrder(id) {
      return this.getOrders().find(o => o.id === id);
    },
    updateOrderStatus(id, newStatus, newPaymentStatus) {
      const orders = this.getOrders();
      const idx = orders.findIndex(o => o.id === id);
      if (idx !== -1) {
        orders[idx].orderStatus = newStatus;
        if (newPaymentStatus) orders[idx].paymentStatus = newPaymentStatus;
        this.saveOrders(orders);
        return orders[idx];
      }
      return null;
    },
    deleteOrder(id) {
      const orders = this.getOrders().filter(o => o.id !== id);
      this.saveOrders(orders);
    },
    deleteOrdersBatch(ids) {
      const idSet = new Set((ids || []).map(String));
      const orders = this.getOrders().filter(o => !idSet.has(String(o.id)));
      this.saveOrders(orders);
      return orders.length;
    },
    updateOrdersStatusBatch(ids, newStatus, newPaymentStatus) {
      const idSet = new Set((ids || []).map(String));
      const orders = this.getOrders();
      let updated = 0;
      orders.forEach(o => {
        if (idSet.has(String(o.id))) {
          if (newStatus) o.orderStatus = newStatus;
          if (newPaymentStatus) o.paymentStatus = newPaymentStatus;
          updated++;
        }
      });
      this.saveOrders(orders);
      return updated;
    },
    clearDemoCRMData() {
      localStorage.setItem('ql_seed_v2_done', '1');
      localStorage.setItem(STORAGE_KEYS.ORDERS, '[]');
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, '[]');
      localStorage.setItem(STORAGE_KEYS.DEVICES, '[]');
      localStorage.setItem(STORAGE_KEYS.LEADS, '[]');
      localStorage.removeItem('orders');
      localStorage.setItem('ql_analytics', JSON.stringify({
        pageviews: 0, sessions: 0, addToCarts: 0, checkouts: 0, leadSubmits: 0,
        chatOpens: 0, zaloClicks: 0, fanpageClicks: 0, hotlineClicks: 0,
        pages: {}, productViews: {}, searches: {}, daily: {}
      }));
      localStorage.setItem('ql_orders_updated_at', String(Date.now()));
    },

    // CUSTOMERS
    getCustomers() {
      try {
        return sanitizeValue(JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) || []);
      } catch (e) {
        return [];
      }
    },
    saveCustomers(customers) {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(sanitizeValue(customers)));
    },
    getCustomer(id) {
      return this.getCustomers().find(c => c.id === id);
    },
    saveCustomer(customerData) {
      const customers = this.getCustomers();
      if (!customerData.id) {
        customerData.id = `KH-${String(customers.length + 1).padStart(3, '0')}`;
        customerData.createdAt = customerData.createdAt || new Date().toISOString().slice(0, 10);
        customerData.totalSpent = customerData.totalSpent || 0;
        customerData.ordersCount = customerData.ordersCount || 0;
        customerData.devices = customerData.devices || [];
        customers.unshift(customerData);
      } else {
        const idx = customers.findIndex(c => c.id === customerData.id);
        if (idx !== -1) {
          customers[idx] = { ...customers[idx], ...customerData };
        } else {
          customers.unshift(customerData);
        }
      }
      this.saveCustomers(customers);
      return customerData;
    },
    deleteCustomer(id) {
      let customers = this.getCustomers();
      customers = customers.filter(c => c.id !== id);
      this.saveCustomers(customers);
    },

    // PRODUCTS (Kết hợp RAM + IndexedDB không giới hạn + Delta localStorage)
    lastCloudSync: Promise.resolve({ ok: true }),
    getProducts() {
      return loadInitialProductsList();
    },
    saveProducts(products) {
      const list = Array.isArray(products) ? products : [];
      _cachedProducts = list;
      const stamp = Date.now();
      const base = Array.isArray(window.QL_PRODUCTS) ? window.QL_PRODUCTS : [];
      const pingTabs = () => {
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            const bc = new BroadcastChannel('ql_cms_sync');
            bc.postMessage({ key: 'ql_products', ts: stamp });
            bc.close();
          }
        } catch (e) { /* ignore */ }
      };
      if (Sec.syncProductsStorage) {
        const res = Sec.syncProductsStorage(list, base, stamp);
        pingTabs();
        this.lastCloudSync = (async () => {
          const upgradedList = await upgradeProductsMediaForCloud(list, base);
          _cachedProducts = upgradedList;
          Sec.syncProductsStorage(upgradedList, base, stamp);
          const delta = Sec.buildProductsDelta ? Sec.buildProductsDelta(upgradedList, base, { ts: stamp, stripLargeMedia: false }) : null;
          const cRes = await pushCloudState('products', delta ? null : upgradedList, stamp, delta ? { delta } : undefined);
          if (cRes && cRes.status === 413 && Sec.buildProductsDelta) {
            const slim = Sec.buildProductsDelta(upgradedList, base, { ts: stamp, stripLargeMedia: true });
            const retryRes = await pushCloudState('products', null, stamp, { delta: slim });
            showToast('Ảnh/PDF quá lớn cho đám mây', 'Các thông số & xóa sản phẩm đã đẩy lên Web; các ảnh/PDF vượt quá 4MB nên lưu bằng Link URL.', 'warning');
            return retryRes;
          }
          return cRes;
        })();
        if (res.idbPromise) {
          res.idbPromise.then((ok) => {
            pingTabs();
            if (!ok && (res.lsMode === 'idb-only' || res.lsMode === 'idb-only-silent')) {
              showToast('Lỗi bộ nhớ trình duyệt', 'Trình duyệt từ chối lưu IndexedDB và localStorage đã đầy. Hãy xuất file products.js để sao lưu!', 'danger');
            }
          });
        }
        return true;
      }
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(list));
        localStorage.setItem('ql_products_updated_at', String(stamp));
        pingTabs();
        this.lastCloudSync = pushCloudState('products', list, stamp);
        return true;
      } catch (e) {
        showToast('Không thể lưu vào trình duyệt', 'Bộ nhớ trình duyệt đã đầy (giới hạn 5MB). Hãy chọn ảnh nhỏ hơn hoặc dán Link ảnh trực tiếp!', 'danger');
        this.lastCloudSync = Promise.resolve({ ok: false, error: 'quota' });
        return false;
      }
    },
    getProduct(id) {
      return this.getProducts().find(p => p.id === id);
    },
    saveProduct(prodData) {
      const products = this.getProducts();
      if (!prodData.id) {
        prodData.id = 'prod-' + Date.now().toString().slice(-6) + '-' + Math.floor(100 + Math.random() * 900);
        products.unshift(prodData);
      } else {
        const idx = products.findIndex(p => p.id === prodData.id);
        if (idx !== -1) {
          products[idx] = { ...products[idx], ...prodData };
        } else {
          products.unshift(prodData);
        }
      }
      if (!this.saveProducts(products)) return null;
      return prodData;
    },
    deleteProduct(id) {
      let products = this.getProducts();
      products = products.filter(p => p.id !== id);
      this.saveProducts(products);
    },

    // DEVICES
    getDevices() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.DEVICES)) || [];
      } catch (e) {
        return [];
      }
    },
    saveDevices(devices) {
      localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(devices));
    },
    getDevice(id) {
      return this.getDevices().find(d => d.id === id);
    },
    saveDevice(devData) {
      const devices = this.getDevices();
      if (!devData.id) {
        devData.id = `TB-${String(devices.length + 1).padStart(3, '0')}`;
        devData.serviceHistory = devData.serviceHistory || [];
        devices.unshift(devData);
      } else {
        const idx = devices.findIndex(d => d.id === devData.id);
        if (idx !== -1) {
          devices[idx] = { ...devices[idx], ...devData };
        } else {
          devices.unshift(devData);
        }
      }
      this.saveDevices(devices);
      return devData;
    },
    deleteDevice(id) {
      let devices = this.getDevices();
      devices = devices.filter(d => d.id !== id);
      this.saveDevices(devices);
    },

    // LEADS
    getLeads() {
      try {
        return sanitizeValue(JSON.parse(localStorage.getItem(STORAGE_KEYS.LEADS)) || []);
      } catch (e) {
        return [];
      }
    },
    saveLeads(leads) {
      localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(sanitizeValue(leads)));
    },
    getLead(id) {
      return this.getLeads().find(l => l.id === id);
    },
    saveLead(leadData) {
      const leads = this.getLeads();
      if (!leadData.id) {
        leadData.id = `LEAD-${String(leads.length + 1).padStart(3, '0')}`;
        leadData.createdAt = leadData.createdAt || new Date().toISOString().replace('T', ' ').slice(0, 16);
        leads.unshift(leadData);
      } else {
        const idx = leads.findIndex(l => l.id === leadData.id);
        if (idx !== -1) {
          leads[idx] = { ...leads[idx], ...leadData };
        } else {
          leads.unshift(leadData);
        }
      }
      this.saveLeads(leads);
      return leadData;
    },
    deleteLead(id) {
      let leads = this.getLeads();
      leads = leads.filter(l => l.id !== id);
      this.saveLeads(leads);
    },
    updateLeadStage(id, newStage) {
      const leads = this.getLeads();
      const lead = leads.find(l => l.id === id);
      if (lead) {
        lead.stage = newStage;
        this.saveLeads(leads);
        return lead;
      }
      return null;
    },
    convertLeadToCustomer(leadId) {
      const lead = this.getLead(leadId);
      if (!lead) return null;

      const customer = {
        name: lead.name,
        company: lead.company || 'Cá nhân',
        phone: lead.phone,
        email: lead.email || '',
        address: 'Hà Nội',
        type: lead.company ? 'Doanh nghiệp' : 'Cá nhân',
        tier: 'Tiềm năng',
        region: 'Hà Nội',
        totalSpent: 0,
        ordersCount: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        status: 'Hoạt động',
        notes: `Chuyển đổi từ Lead (${lead.id}). Quan tâm: ${lead.interestedProduct}. Ghi chú cũ: ${lead.notes || 'Không'}`,
        devices: []
      };

      const savedCust = this.saveCustomer(customer);
      this.updateLeadStage(leadId, 'Thành công');
      return savedCust;
    },

    // SETTINGS
    getSettings() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || SEED_SETTINGS;
      } catch (e) {
        return SEED_SETTINGS;
      }
    },
    saveSettings(settings) {
      const stamp = Date.now();
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      localStorage.setItem('ql_settings_updated_at', String(stamp));
      this.lastCloudSync = pushCloudState('settings', settings, stamp);
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('ql_cms_sync');
          bc.postMessage({ key: 'ql_settings', ts: stamp });
          bc.close();
        }
      } catch (e) { /* ignore */ }
      return this.lastCloudSync;
    },

    // CATEGORIES (Quản lý danh mục sản phẩm đồng bộ với trang chủ, tách Vật tư Máy in & Máy photo)
    getCategories() {
      const defaultCats = [
        { id: 'may-photocopy', name: 'Máy photocopy', icon: 'fa-files-o', desc: 'Máy photocopy Canon, Ricoh, Fujifilm, Sharp, Konica Minolta chính hãng, bảo hành 12 tháng.' },
        { id: 'may-in', name: 'Máy in', icon: 'fa-print', desc: 'Máy in laser đen trắng A4/A3, máy in đa chức năng, máy in laser màu và phun màu chính hãng.' },
        { id: 'may-scan', name: 'Máy scan tài liệu', icon: 'fa-file-image-o', desc: 'Máy quét tài liệu chuyên dụng Canon, Fujitsu, Plustek, Kodak tốc độ cao.' },
        { id: 'may-huy', name: 'Máy hủy tài liệu', icon: 'fa-scissors', desc: 'Máy hủy tài liệu văn phòng cắt sợi, cắt vụn bảo mật cao.' },
        { id: 'hut-am', name: 'Máy hút ẩm - Lọc khí', icon: 'fa-tint', desc: 'Máy hút ẩm dân dụng & công nghiệp Kosmen, FujiE, Kasami và máy lọc không khí Coway.' },
        { id: 'ma-vach', name: 'Máy quét mã vạch', icon: 'fa-barcode', desc: 'Đầu đọc mã vạch cầm tay có dây và không dây Newland chính hãng.' },
        { id: 'vat-tu-may-in', name: 'Vật tư - Linh kiện Máy in', icon: 'fa-tint', desc: 'Hộp mực in, trống (drum) và linh kiện thay thế chính hãng cho máy in.' },
        { id: 'vat-tu-may-photo', name: 'Vật tư - Linh kiện Máy photo', icon: 'fa-cogs', desc: 'Mực photocopy, cụm trống, cụm sấy và vật tư linh kiện chính hãng cho máy photocopy.' },
        { id: 'cho-thue', name: 'Cho thuê máy photocopy', icon: 'fa-handshake-o', desc: 'Dịch vụ cho thuê máy photocopy trọn gói tại Hà Nội, miễn phí mực in và bảo trì.' }
      ];
      try {
        if (localStorage.getItem('ql_catalog_ver') !== '2026.12.v1') {
          localStorage.removeItem('ql_categories');
          localStorage.setItem('ql_catalog_ver', '2026.12.v1');
        }
        return JSON.parse(localStorage.getItem('ql_categories')) || defaultCats;
      } catch (e) {
        return defaultCats;
      }
    },
    saveCategories(cats) {
      const stamp = Date.now();
      localStorage.setItem('ql_categories', JSON.stringify(cats));
      localStorage.setItem('ql_categories_updated_at', String(stamp));
      pushCloudState('categories', cats, stamp);
    },

    // WEB ANALYTICS (Đo lường hiệu quả thực tế từ website, mặc định 0 chứ không dùng số ảo)
    getAnalytics() {
      const def = {
        pageviews: 0, sessions: 0, addToCarts: 0, checkouts: 0, leadSubmits: 0,
        chatOpens: 0, zaloClicks: 0, fanpageClicks: 0, hotlineClicks: 0,
        pages: {}, productViews: {}, searches: {}, daily: {}
      };
      try {
        return JSON.parse(localStorage.getItem('ql_analytics')) || def;
      } catch (e) {
        return def;
      }
    },

    // ADMIN ACCOUNTS & SECURITY AUDIT (Quản lý tài khoản Admin & Bảo mật)
    getAdminAccounts() {
      return getAdminAccountsList().map(publicProfile);
    },
    getCurrentAdmin() {
      return publicProfile(findSessionAccount()) || { username: '', name: '', role: '' };
    },
    async createAdminAccount(accData) {
      const cur = findSessionAccount();
      if (!cur || cur.role !== 'Super Admin') {
        return { success: false, message: 'Chỉ Super Admin mới được tạo tài khoản quản trị!' };
      }
      const accounts = getAdminAccountsList();
      const uname = String(accData.username || '').trim().toLowerCase();
      if (!uname || !/^[a-z0-9_.-]{3,24}$/.test(uname)) {
        return { success: false, message: 'Tên đăng nhập chỉ gồm chữ thường, số (3–24 ký tự)!' };
      }
      if (accounts.some(a => a.username.toLowerCase() === uname)) {
        return { success: false, message: 'Tên đăng nhập này đã tồn tại trên hệ thống!' };
      }
      const policy = Sec.checkPasswordPolicy(accData.password);
      if (policy) return { success: false, message: policy };
      const rolePermMap = {
        'Super Admin': 'Toàn quyền hệ thống (Full Access)',
        'Quản Lý Kinh Doanh': 'Đơn hàng, Khách hàng, Leads CRM & Báo cáo',
        'Quản Lý Kỹ Thuật': 'Thiết bị cho thuê, Sản phẩm & Lịch bảo trì'
      };
      const role = rolePermMap[accData.role] ? accData.role : 'Quản Lý Kinh Doanh';
      const newAcc = {
        username: uname,
        passwordHash: await Sec.hashPassword(accData.password),
        name: sanitizeValue(String(accData.name || uname).slice(0, 80)),
        role,
        permissions: rolePermMap[role],
        email: sanitizeValue(String(accData.email || '').slice(0, 120)),
        phone: sanitizeValue(String(accData.phone || '').slice(0, 25)),
        status: 'Đang hoạt động',
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        lastLogin: 'Chưa đăng nhập',
        avatar: ''
      };
      accounts.push(newAcc);
      saveAdminAccounts(accounts);
      addSecurityLog(cur.username, `Tạo tài khoản Admin mới: ${uname} (${newAcc.role})`, 'Thành công');
      return { success: true, account: publicProfile(newAcc) };
    },
    deleteAdminAccount(username) {
      const cur = findSessionAccount();
      if (!cur || cur.role !== 'Super Admin') {
        return { success: false, message: 'Chỉ Super Admin mới được xóa tài khoản quản trị!' };
      }
      if (String(username).toLowerCase() === String(cur.username).toLowerCase()) {
        return { success: false, message: 'Không thể tự xóa tài khoản đang đăng nhập!' };
      }
      let accounts = getAdminAccountsList();
      const remainingSuper = accounts.filter(a => a.role === 'Super Admin' && a.username.toLowerCase() !== String(username).toLowerCase());
      if (!remainingSuper.length) {
        return { success: false, message: 'Phải còn ít nhất 1 tài khoản Super Admin!' };
      }
      accounts = accounts.filter(a => a.username.toLowerCase() !== String(username).toLowerCase());
      saveAdminAccounts(accounts);
      addSecurityLog(cur.username, `Xóa tài khoản quản trị: ${username}`, 'Cảnh báo');
      return { success: true };
    },
    async changeAdminPassword(username, currentPass, newPass) {
      const cur = findSessionAccount();
      if (!cur) return { success: false, message: 'Phiên đăng nhập đã hết hạn!' };
      const accounts = getAdminAccountsList();
      const target = accounts.find(a => a.username.toLowerCase() === String(username || cur.username).toLowerCase());
      if (!target) return { success: false, message: 'Không tìm thấy tài khoản quản trị!' };
      const policy = Sec.checkPasswordPolicy(newPass);
      if (policy) return { success: false, message: policy };
      const v = await Sec.verifyPassword(currentPass, target.passwordHash);
      if (!v.ok) {
        addSecurityLog(target.username, 'Đổi mật khẩu thất bại (Sai mật khẩu hiện tại)', 'Thất bại');
        return { success: false, message: 'Mật khẩu hiện tại không chính xác!' };
      }
      target.passwordHash = await Sec.hashPassword(newPass);
      delete target.legacyHash;
      delete target.mustChangePassword;
      target.sessions = [];
      saveAdminAccounts(accounts);
      if (target.username === cur.username) setAuthenticated(true, target);
      addSecurityLog(target.username, 'Đổi mật khẩu (PBKDF2-SHA256) thành công', 'Thành công');
      return { success: true };
    },
    getSecurityLogs() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SECURITY_LOGS)) || [];
      } catch (e) {
        return [];
      }
    },
    addSecurityLog
  };

  // =========================================================================
  // EXPORT TO CSV (with BOM UTF-8 for Excel support)
  // =========================================================================
  function exportToCSV(filename, rows, headers) {
    if (!rows || !rows.length) {
      showToast('Thông báo', 'Không có dữ liệu để xuất file!', 'warning');
      return;
    }

    let csvContent = '\uFEFF'; // UTF-8 BOM
    csvContent += headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',') + '\r\n';

    rows.forEach(row => {
      const line = row.map(val => {
        let str = (val === null || val === undefined) ? '' : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      }).join(',');
      csvContent += line + '\r\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename.endsWith('.csv') ? filename : filename + '.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Thành công', `Đã xuất ${rows.length} dòng ra tệp CSV!`, 'success');
  }

  // =========================================================================
  // CLOCK & UI HIGHLIGHTING
  // =========================================================================
  function initClock() {
    const el = document.getElementById('current-time-clock');
    if (!el) return;
    function update() {
      const now = new Date();
      const days = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
      const dayName = days[now.getDay()];
      const day = String(now.getDate()).padStart(2, '0');
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const year = now.getFullYear();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      const s = String(now.getSeconds()).padStart(2, '0');
      el.textContent = `${dayName}, ${day}/${month}/${year} - ${h}:${m}:${s}`;
    }
    update();
    setInterval(update, 1000);
  }

  function updateSidebarBadges() {
    const orders = DataStore.getOrders();
    const pendingOrdersCount = orders.filter(o => o.orderStatus === 'Mới' || o.orderStatus === 'Đang xử lý').length;
    const orderBadge = document.getElementById('badge-orders-count');
    if (orderBadge) {
      orderBadge.textContent = pendingOrdersCount;
      orderBadge.style.display = pendingOrdersCount > 0 ? 'inline-block' : 'none';
    }

    const leads = DataStore.getLeads();
    const newLeadsCount = leads.filter(l => l.stage === 'Mới').length;
    const leadsBadge = document.getElementById('badge-leads-count');
    if (leadsBadge) {
      leadsBadge.textContent = newLeadsCount;
      leadsBadge.style.display = newLeadsCount > 0 ? 'inline-block' : 'none';
    }
  }

  function initNavHighlight() {
    const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');
    navLinks.forEach(link => {
      const href = link.getAttribute('href').toLowerCase();
      const slug = href.replace(/\.html$/, '');
      const isMatch = currentPath.endsWith('/' + href) ||
        currentPath.endsWith('/' + slug) ||
        ((currentPath === '/admin' || currentPath.endsWith('/admin/')) && href === 'index.html');
      if (isMatch) {
        link.parentElement.classList.add('active');
      } else {
        link.parentElement.classList.remove('active');
      }
    });

    updateSidebarBadges();
  }

  function initMobileMenuToggle() {
    const toggleBtn = document.getElementById('btn-toggle-sidebar');
    const sidebar = document.querySelector('.admin-sidebar');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
      document.addEventListener('click', (e) => {
        if (window.innerWidth <= 992 && !sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
          sidebar.classList.remove('open');
        }
      });
    }
  }

  // =========================================================================
  // CLOUD SYNC (VERCEL BLOB API /api/site-data — ĐỒNG BỘ MỌI THIẾT BỊ)
  // =========================================================================
  let _warnedUnauthCloud = false;
  let _cloudBadgeState = 'checking';

  function updateCloudStatusBadge(state, detail) {
    _cloudBadgeState = state;
    const pill = document.getElementById('ql-cloud-status-pill');
    if (!pill) return;
    if (state === 'ok') {
      pill.style.background = '#ecfdf5';
      pill.style.color = '#065f46';
      pill.style.borderColor = '#6ee7b7';
      pill.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> <span>Đã kết nối Web</span>';
      pill.title = detail || 'Mọi thay đổi được tự động đẩy lên quangloi.com.vn';
      pill.onclick = () => syncAllLocalToCloud(false);
    } else if (state === 'unauth') {
      pill.style.background = '#fef2f2';
      pill.style.color = '#b91c1c';
      pill.style.borderColor = '#fca5a5';
      pill.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> <span>Chưa kết nối Web — Đăng nhập lại</span>';
      pill.title = detail || 'Phiên máy chủ đã hết hạn. Bấm để đăng nhập lại và đẩy toàn bộ thay đổi lên quangloi.com.vn';
      pill.onclick = () => openServerReloginModal();
    } else if (state === 'syncing') {
      pill.style.background = '#eff6ff';
      pill.style.color = '#1d4ed8';
      pill.style.borderColor = '#93c5fd';
      pill.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang đẩy lên Web...</span>';
    } else if (state === 'offline') {
      pill.style.background = '#f8fafc';
      pill.style.color = '#64748b';
      pill.style.borderColor = '#cbd5e1';
      pill.innerHTML = '<i class="fa-solid fa-laptop"></i> <span>Chế độ Offline</span>';
    }
  }

  function initCloudStatusBadge() {
    if (document.getElementById('ql-cloud-status-pill')) return;
    const header = document.querySelector('.admin-topbar') || document.querySelector('.top-header') || document.querySelector('.header-actions');
    if (!header) return;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'ql-cloud-status-pill';
    pill.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;transition:all .15s;';
    pill.innerHTML = '<i class="fa-solid fa-cloud"></i> <span>Đang kiểm tra Web...</span>';
    const rightBox = header.querySelector('.topbar-right') || header.querySelector('.header-actions') || header.querySelector('.top-header-right') || header;
    rightBox.insertBefore(pill, rightBox.firstChild);
    if (!/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      updateCloudStatusBadge('offline');
    }
  }

  function openServerReloginModal() {
    let overlay = document.getElementById('admin-login-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'admin-login-overlay';
      overlay.className = 'login-overlay show';
      document.body.appendChild(overlay);
    } else {
      overlay.classList.add('show');
    }
    const warnHtml = `<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:10px 12px;font-size:12.5px;margin-bottom:12px;line-height:1.45;">
      <b><i class="fa-solid fa-cloud-arrow-up"></i> Phiên đồng bộ máy chủ đã hết hạn!</b><br>
      Hãy nhập lại tài khoản <b>admin</b> &amp; mật khẩu máy chủ để kích hoạt lại đồng bộ lên <b>quangloi.com.vn</b>. Dữ liệu bạn vừa sửa vẫn được giữ nguyên và sẽ tự động đẩy lên ngay sau khi đăng nhập!
    </div>`;
    renderOverlay(overlay, 'login', { customerWarn: warnHtml, isRelogin: true });
  }

  async function pushCloudState(kind, data, ts, opts) {
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      updateCloudStatusBadge('offline');
      return { ok: false, offline: true };
    }
    updateCloudStatusBadge('syncing');
    const token = sessionStorage.getItem(ADMIN_SERVER_TOKEN_KEY) || '';
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    try {
      const payloadObj = {
        kind,
        ts: Number(ts) || Date.now(),
        reset: Boolean(opts && opts.reset)
      };
      if (opts && opts.delta) payloadObj.delta = opts.delta;
      else payloadObj.data = data;
      const bodyStr = JSON.stringify(payloadObj);
      if (bodyStr.length > 4200000) {
        updateCloudStatusBadge('ok');
        return { ok: false, status: 413, message: 'Dữ liệu vượt quá giới hạn 4.2MB.' };
      }
      const resp = await window.fetch('/api/site-data', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: bodyStr
      });
      const out = await resp.json().catch(() => null);
      if (resp.ok && out && out.ok) {
        _warnedUnauthCloud = false;
        updateCloudStatusBadge('ok');
        const srvTs = Number(out.ts) || Date.now();
        const tsKeyMap = {
          products: 'ql_products_updated_at',
          settings: 'ql_settings_updated_at',
          siteCms: 'ql_site_cms_updated_at',
          categories: 'ql_categories_updated_at'
        };
        if (tsKeyMap[kind]) {
          try {
            localStorage.setItem(tsKeyMap[kind], String(srvTs));
            localStorage.setItem('ql_cloud_applied_' + kind + '_ts', String(srvTs));
          } catch (e) { /* ignore */ }
        }
        return out;
      }
      if (resp.status === 401) {
        updateCloudStatusBadge('unauth');
        if (!_warnedUnauthCloud) {
          _warnedUnauthCloud = true;
          showToast('Chưa đồng bộ lên Web (Hết phiên máy chủ)', 'Bấm nút đỏ "Chưa kết nối Web — Đăng nhập lại" trên thanh tiêu đề để đẩy dữ liệu lên quangloi.com.vn!', 'danger');
        }
      } else if (resp.status !== 413) {
        updateCloudStatusBadge('ok');
        showToast('Lỗi đồng bộ lên máy chủ', (out && out.message) || (`Máy chủ trả mã lỗi HTTP ${resp.status}. Vui lòng thử bấm "Đẩy Lên Web Ngay".`), 'danger');
      }
      return out ? Object.assign({ status: resp.status }, out) : { ok: false, status: resp.status };
    } catch (e) {
      updateCloudStatusBadge('offline');
      return { ok: false, error: e && e.message };
    }
  }

  async function uploadMediaDataUrl(dataUrl) {
    const s = String(dataUrl || '').trim();
    if (!/^data:(image\/|application\/pdf)/i.test(s)) return s;
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      return s;
    }
    try {
      const token = sessionStorage.getItem(ADMIN_SERVER_TOKEN_KEY) || '';
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      const resp = await window.fetch('/api/upload-media', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ dataUrl: s })
      });
      const out = await resp.json().catch(() => null);
      if (resp.ok && out && out.ok && out.url) return out.url;
    } catch (e) { /* keep dataUrl fallback */ }
    return s;
  }

  async function upgradeProductsMediaForCloud(products, base) {
    const list = (Array.isArray(products) ? products : []).map(p => Object.assign({}, p));
    // 1. Bảo vệ tuyệt đối: nếu sản phẩm trong RAM bị lược ảnh (_idbMedia), tự khôi phục từ IndexedDB trước khi đẩy lên Cloud!
    if (Sec.idb) {
      try {
        const idbRec = await Sec.idb.get('ql_products');
        if (idbRec && Array.isArray(idbRec.products)) {
          const idbMap = new Map();
          idbRec.products.forEach(ip => { if (ip && ip.id) idbMap.set(ip.id, ip); });
          list.forEach(p => {
            const ip = idbMap.get(p.id);
            if (!ip) return;
            if ((!p.image || p._idbMedia) && ip.image && !ip._idbMedia) {
              p.image = ip.image;
            }
            if ((!p.catalogUrl || p._idbMedia) && ip.catalogUrl && !ip._idbMedia) {
              p.catalogUrl = ip.catalogUrl;
            }
            if (p.descriptionHtml && p.descriptionHtml.indexOf('data-idb-deferred="1"') !== -1 && ip.descriptionHtml && ip.descriptionHtml.indexOf('data-idb-deferred="1"') === -1) {
              p.descriptionHtml = ip.descriptionHtml;
            }
          });
        }
      } catch (e) { /* ignore */ }
    }

    // 2. Tự động tải mọi ảnh/PDF dạng base64 lên kho /api/upload-media để thay bằng link gọn 32 byte vĩnh viễn
    if (typeof window.fetch === 'function' && /^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      const baseSet = new Set((base || []).map(b => b && b.id));
      for (const p of list) {
        if (!p || !p.id) continue;
        if (typeof p.image === 'string' && p.image.indexOf('data:image/') === 0) {
          const uploaded = await uploadMediaDataUrl(p.image);
          if (uploaded && uploaded.indexOf('/api/media?') === 0) {
            p.image = uploaded;
            delete p._idbMedia;
          }
        }
        if (typeof p.catalogUrl === 'string' && p.catalogUrl.indexOf('data:application/pdf') === 0) {
          const uploadedPdf = await uploadMediaDataUrl(p.catalogUrl);
          if (uploadedPdf && uploadedPdf.indexOf('/api/media?') === 0) {
            p.catalogUrl = uploadedPdf;
            delete p._idbMedia;
          }
        }
        if (typeof p.descriptionHtml === 'string' && p.descriptionHtml.indexOf('data:image/') !== -1) {
          const matches = Array.from(new Set(p.descriptionHtml.match(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/gi) || []));
          let html = p.descriptionHtml;
          for (const dUrl of matches) {
            const uploadedImg = await uploadMediaDataUrl(dUrl);
            if (uploadedImg && uploadedImg.indexOf('/api/media?') === 0) {
              html = html.split(dUrl).join(uploadedImg);
            }
          }
          p.descriptionHtml = html;
          if (html.indexOf('data:image/') === -1) delete p._idbMedia;
        }
        if (p.image && !/^data:/i.test(p.image) && !baseSet.has(p.id)) {
          delete p._idbMedia;
        }
      }
    }
    return list;
  }

  async function syncAllLocalToCloud(silent) {
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      return { ok: false, offline: true };
    }
    const stamp = Date.now();
    const base = Array.isArray(window.QL_PRODUCTS) ? window.QL_PRODUCTS : [];
    const list = await upgradeProductsMediaForCloud(DataStore.getProducts(), base);
    _cachedProducts = list;
    if (Sec.syncProductsStorage) Sec.syncProductsStorage(list, base, stamp);
    const prodDelta = Sec.buildProductsDelta ? Sec.buildProductsDelta(list, base, { ts: stamp, stripLargeMedia: false }) : null;
    let siteCms = null;
    try { siteCms = JSON.parse(localStorage.getItem('ql_site_cms') || 'null'); } catch (e) { siteCms = null; }
    if (!siteCms && Sec.idb) {
      try {
        const rec = await Sec.idb.get('quangloi_site_cms');
        if (rec && rec.cms) siteCms = rec.cms;
      } catch (e) { /* ignore */ }
    }
    const tasks = [
      pushCloudState('products', prodDelta ? null : list, stamp, prodDelta ? { delta: prodDelta } : undefined),
      pushCloudState('settings', DataStore.getSettings(), stamp),
      pushCloudState('categories', DataStore.getCategories(), stamp)
    ];
    if (siteCms) {
      tasks.push(pushCloudState('siteCms', siteCms, stamp));
    }
    const results = await Promise.all(tasks);
    const allOk = results.every(r => r && r.ok);
    if (!silent) {
      if (allOk) showToast('Đã đồng bộ lên Web!', 'Toàn bộ Sản phẩm, Cài đặt, Danh mục & Giao diện đã được đẩy lên quangloi.com.vn cho mọi khách hàng!', 'success');
      else showToast('Đồng bộ chưa đầy đủ', 'Hãy đảm bảo đã đăng nhập bằng Admin / Quangloi@2027 và dung lượng ảnh không vượt 4MB.', 'warning');
    }
    return { ok: allOk, results };
  }

  async function pullCloudState() {
    if (typeof window.fetch !== 'function' || !/^https?:$/i.test(String(window.location && window.location.protocol || ''))) {
      return null;
    }
    try {
      const resp = await window.fetch('/api/site-data', { cache: 'no-store', credentials: 'same-origin' });
      if (!resp || !resp.ok) return null;
      const cloud = await resp.json().catch(() => null);
      if (!cloud || !cloud.ok) return null;
      let changed = false;
      let hasServerAuth = false;
      let serverConfigured = false;
      try {
        const tok = sessionStorage.getItem(ADMIN_SERVER_TOKEN_KEY) || '';
        const authHdrs = tok ? { Authorization: 'Bearer ' + tok } : {};
        const authChk = await window.fetch('/api/admin-login?t=' + Date.now(), { cache: 'no-store', credentials: 'same-origin', headers: authHdrs }).then(r => (r && r.ok ? r.json() : null));
        if (authChk) {
          serverConfigured = !!authChk.configured;
          hasServerAuth = !!authChk.authenticated;
        }
      } catch (e) { /* ignore */ }
      if (hasServerAuth) updateCloudStatusBadge('ok');
      else if (serverConfigured) updateCloudStatusBadge('unauth');
      else updateCloudStatusBadge('offline');
      const hasToken = hasServerAuth;
      const base = Array.isArray(window.QL_PRODUCTS) ? window.QL_PRODUCTS : [];

      if (cloud.settings && cloud.settings.data) {
        const localTs = Number(localStorage.getItem('ql_settings_updated_at') || 0);
        if (cloud.settings.ts > localTs) {
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(cloud.settings.data));
          localStorage.setItem('ql_settings_updated_at', String(cloud.settings.ts));
          changed = true;
        } else if (hasToken && localTs > cloud.settings.ts) {
          pushCloudState('settings', DataStore.getSettings(), localTs);
        }
      } else if (hasToken && localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
        pushCloudState('settings', DataStore.getSettings(), Number(localStorage.getItem('ql_settings_updated_at') || Date.now()));
      }

      if (cloud.categories && Array.isArray(cloud.categories.data)) {
        const localTs = Number(localStorage.getItem('ql_categories_updated_at') || 0);
        if (cloud.categories.ts > localTs) {
          localStorage.setItem('ql_categories', JSON.stringify(cloud.categories.data));
          localStorage.setItem('ql_categories_updated_at', String(cloud.categories.ts));
          changed = true;
        } else if (hasToken && localTs > cloud.categories.ts) {
          pushCloudState('categories', DataStore.getCategories(), localTs);
        }
      } else if (hasToken && localStorage.getItem('ql_categories_updated_at')) {
        pushCloudState('categories', DataStore.getCategories(), Number(localStorage.getItem('ql_categories_updated_at') || Date.now()));
      }

      if (cloud.siteCms && cloud.siteCms.data) {
        const localTs = Number(localStorage.getItem('ql_site_cms_updated_at') || 0);
        if (cloud.siteCms.ts > localTs) {
          if (Sec.idb) await Sec.idb.set('quangloi_site_cms', { ts: cloud.siteCms.ts, cms: cloud.siteCms.data });
          try {
            localStorage.setItem('ql_site_cms', JSON.stringify(cloud.siteCms.data));
            localStorage.removeItem('ql_site_cms_idb');
          } catch (e) {
            localStorage.removeItem('ql_site_cms');
            localStorage.setItem('ql_site_cms_idb', '1');
          }
          localStorage.setItem('ql_site_cms_updated_at', String(cloud.siteCms.ts));
          changed = true;
        }
      }

      const cloudProdTs = cloud.products ? (Number(cloud.products.ts) || 0) : 0;
      const cloudProds = (cloud.products && cloud.products.delta && Sec.mergeProductsDelta)
        ? Sec.mergeProductsDelta(base, cloud.products.delta, true)
        : (cloud.products && Array.isArray(cloud.products.data) ? cloud.products.data : null);

      const localProdTs = Number(localStorage.getItem('ql_products_updated_at') || 0);
      if (Array.isArray(cloudProds) && cloudProdTs > localProdTs) {
        const list = Sec.normalizeListForSide ? Sec.normalizeListForSide(cloudProds, true) : cloudProds;
        // Không bao giờ ghi đè ảnh thật trong IndexedDB bằng bản cloud bị thiếu ảnh (_idbMedia)
        if (Sec.idb) {
          try {
            const curIdb = await Sec.idb.get('ql_products');
            if (curIdb && Array.isArray(curIdb.products)) {
              const curMap = new Map();
              curIdb.products.forEach(ip => { if (ip && ip.id) curMap.set(ip.id, ip); });
              list.forEach(p => {
                const lp = curMap.get(p.id);
                if (lp && (!p.image || p._idbMedia) && lp.image && !lp._idbMedia) {
                  p.image = lp.image;
                  delete p._idbMedia;
                }
              });
            }
          } catch (e) { /* ignore */ }
        }
        _cachedProducts = list;
        if (Sec.syncProductsStorage) {
          Sec.syncProductsStorage(list, base, cloudProdTs);
        } else {
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(list));
          localStorage.setItem('ql_products_updated_at', String(cloudProdTs));
        }
        localStorage.setItem('ql_products_seeded', '1');
        window.dispatchEvent(new CustomEvent('ql:products-ready', { detail: { count: list.length, ts: cloudProdTs } }));
        changed = true;
      } else if (hasToken && (!cloud.products || localProdTs > cloudProdTs)) {
        const curList = DataStore.getProducts();
        const curDelta = Sec.buildProductsDelta ? Sec.buildProductsDelta(curList, base, { ts: localProdTs || Date.now(), stripLargeMedia: false }) : null;
        const hasDiff = curDelta && (curDelta.items.length > 0 || curDelta.order.length !== base.length);
        if (hasDiff || localProdTs > cloudProdTs) {
          pushCloudState('products', curDelta ? null : curList, Date.now(), curDelta ? { delta: curDelta } : undefined);
        }
      }

      if (changed) {
        window.dispatchEvent(new CustomEvent('ql:cloud-ready', { detail: cloud }));
      }
      return cloud;
    } catch (e) {
      return null;
    }
  }

  // =========================================================================
  // BOOTSTRAP ON DOM READY
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    initStorage();
    initCloudStatusBadge();
    const okAuth = checkAuthAndRenderLoginOverlay();
    if (okAuth) pullCloudState();
    initClock();
    initNavHighlight();
    initMobileMenuToggle();

    // Bind logout button
    document.querySelectorAll('.btn-logout-action').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (confirm('Bạn có chắc chắn muốn đăng xuất khỏi trang Quản trị Quảng Lợi?')) {
          logout();
        }
      });
    });
  });

  // Export to window
  window.QLAdmin = {
    DataStore,
    formatVND,
    formatDate,
    formatDateShort,
    showToast,
    exportToCSV,
    escapeHTML,
    escapeJS,
    safeUrl: Sec.safeUrl,
    safeImgUrl: Sec.safeImgUrl,
    login,
    logout,
    recoverWithCode,
    regenerateRecoveryCode,
    updateSidebarBadges,
    pushCloudState,
    pullCloudState,
    syncAllLocalToCloud,
    uploadMediaDataUrl,
    openServerReloginModal,
    updateCloudStatusBadge,
    isAuthenticated,
    checkAuth: checkAuthAndRenderLoginOverlay
  };

})(window);
