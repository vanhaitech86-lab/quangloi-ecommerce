# Bảo mật website Quảng Lợi

Bản vá ngày 19/12/2026 xử lý 10 lỗ hổng trong báo cáo kiểm tra bảo mật. Tài liệu này ghi lại những gì đã sửa, những gì **không thể** sửa triệt để trên một site tĩnh, và việc chủ website cần làm.

## Việc bắt buộc làm ngay

1. **Coi mọi mật khẩu cũ là đã lộ**: `quangloi123a@`, `QuangLoi@2026`, `quangloi2024`, `Sales@2026`, `Tech@2026`. Nếu bạn dùng lại các mật khẩu này ở nơi khác (email, hosting, ngân hàng...), hãy đổi ngay ở đó.
2. Mở trang Quản trị. Tài khoản nào còn dùng mật khẩu cũ sẽ **bị buộc đặt mật khẩu mới** khi đăng nhập. Trình duyệt chưa có tài khoản sẽ hiện màn hình tạo Super Admin.
3. **Thu hồi và tạo lại Gemini API Key** tại https://aistudio.google.com/apikey nếu đã từng nhập key vào CRM. Khi tạo key mới, hãy giới hạn key (API restrictions) chỉ cho Generative Language API.
4. **Xoá file zip khỏi lịch sử Git** (xem mục 10). Chỉ xoá ở commit mới thì file vẫn tải được từ lịch sử.

## Đã sửa

| # | Lỗi | Cách sửa |
|---|-----|----------|
| 1 | Mật khẩu admin ghi thẳng trong mã nguồn | Đã bỏ toàn bộ tài khoản/mật khẩu mặc định khỏi `admin-core.js`, `site.js`, `settings.html`, tài liệu hướng dẫn. Lần đầu mở CRM, người dùng tự tạo Super Admin. Mật khẩu cũ bị nhận diện qua mã băm và buộc đổi. |
| 2 | Vào CRM chỉ bằng `adminLoggedIn=true` | Bỏ cờ `adminLoggedIn`/`ql_auth_session`. Phiên dùng mã ngẫu nhiên 256 bit (`crypto.getRandomValues`) lưu trong `sessionStorage` và phải khớp với mã ghi trong tài khoản lúc nhập đúng mật khẩu. Phiên hết hạn sau 8 giờ hoặc khi đóng tab. Website bán hàng không còn tạo phiên CRM. |
| 3 | OTP đặt lại mật khẩu hiện ngay trên màn hình | Bỏ hẳn luồng OTP giả. "Quên mật khẩu" hướng khách liên hệ Hotline/Zalo/Email để nhân viên xác minh. |
| 4 | "Đăng nhập Google" cho nhập email bất kỳ | Bỏ form nhập email và danh sách "Gmail đã lưu". Chỉ còn Google Identity Services thật khi đã cấu hình Client ID hợp lệ. |
| 5 | Hàm băm tự viết, muối cố định, khoá "sai 5 lần" dễ xoá | Dùng PBKDF2-SHA256 qua WebCrypto, 600.000 vòng, muối ngẫu nhiên riêng từng tài khoản, so sánh thời gian hằng. Mật khẩu kiểu cũ tự nâng cấp khi đăng nhập đúng. Khoá đăng nhập ghi cả `localStorage` lẫn `sessionStorage`, thời gian khoá tăng dần (1, 2, 4... phút, tối đa 1 giờ). Mật khẩu admin tối thiểu 10 ký tự, có chữ và số. |
| 6 | XSS trong `sanitizeRichHTML` | HTML được phân tích bằng `DOMParser` trong tài liệu "trơ" nên `<img onerror>` không chạy trong lúc lọc. Lọc theo danh sách trắng thẻ và thuộc tính, `src` ảnh qua `safeImgUrl`. Trình soạn thảo mô tả trong CRM cũng lọc trước khi nạp. |
| 7 | Trang admin in dữ liệu chưa escape | ~180 vị trí `${...}` trong 9 trang admin được bọc `QLAdmin.escapeHTML(...)`; giá trị nằm trong `onclick="fn('...')"` dùng `QLAdmin.escapeJS(...)`. `sanitizeValue` giờ xoá mọi thẻ HTML (kể cả thuộc tính không có dấu nháy). Thông báo toast in dạng văn bản. |
| 8 | Link CMS không chặn `javascript:` | Link banner/khuyến mại đi qua `safeUrl()`: chỉ cho phép đường dẫn tương đối, `http(s)`, `mailto`, `tel`, `sms`. Lớp icon danh mục và mã sản phẩm trong link cũng được escape. |
| 9 | Không có CSP, Gemini key trong localStorage | Thêm thẻ `Content-Security-Policy` cho mọi trang. Trang bán hàng chặn mọi script nội tuyến. Trang admin vẫn phải cho phép script nội tuyến (còn nhiều `onclick`) nhưng chặn plugin, `base-uri`, `form-action` và iframe lạ. Gemini key chỉ giữ trong `sessionStorage` của tab, key cũ được chuyển ra khỏi `localStorage`. `vercel.json` thêm `frame-ancestors`. |
| 10 | File zip mã nguồn công khai | Gỡ `quangloi-ecommerce-full.zip` và `chauphong-tech-ecommerce-main (1).zip` khỏi repo, thêm `*.zip` vào `.gitignore`. |

Thư viện dùng chung: `js/ql-security.js` (nạp trước `site.js` và `admin-core.js`).

## Giới hạn của site tĩnh (cần đọc)

Website chạy trên GitHub Pages, **không có máy chủ**. Mọi dữ liệu (đơn hàng, khách hàng, tài khoản) nằm trong `localStorage` của từng trình duyệt. Vì vậy:

- Kiểm tra đăng nhập vẫn chạy bằng JavaScript trên máy người dùng. Người rành kỹ thuật có thể tự sửa `localStorage` trên **trình duyệt của chính họ**, nhưng họ chỉ thấy dữ liệu trong trình duyệt đó, không thấy dữ liệu trên máy của cửa hàng.
- Rủi ro thật nằm ở **máy tính của cửa hàng**: ai dùng chung máy/trình duyệt đó, hoặc một lỗi XSS, đều đọc được dữ liệu. Hãy dùng hồ sơ trình duyệt riêng cho CRM và khoá máy khi rời đi.
- Không thể gửi OTP qua SMS/Email thật, không thể chặn dò mật khẩu tuyệt đối, không thể đặt header HTTP trên GitHub Pages (`frame-ancestors`, HSTS chỉ có hiệu lực khi chạy trên Vercel).
- Mọi repo của tài khoản chạy chung origin `vanhaitech86-lab.github.io`, nên **dùng chung localStorage**. Không đưa trang không tin cậy lên các repo khác của tài khoản này.

## Khuyến nghị tiếp theo

1. **Tách origin**: gắn tên miền riêng (ví dụ `shop.quangloi.com.vn`) cho GitHub Pages, hoặc triển khai lên Vercel (đã có `vercel.json` với header bảo mật).
2. **Khoá trang /admin bằng lớp ngoài**: Cloudflare Access (miễn phí đến 50 người dùng) hoặc Vercel Password Protection, để người lạ không tải được trang CRM.
3. **Chuyển CRM lên backend thật** khi cần nhiều người dùng chung dữ liệu: Firebase Auth + Firestore, Supabase (Auth + Postgres + Row Level Security), hoặc một API nhỏ. Khi đó mới có: xác thực phía máy chủ, OTP qua SMS/Email, giới hạn đăng nhập theo IP, phân quyền thật.
4. **Gọi Gemini qua proxy phía máy chủ** (Cloudflare Worker/Vercel Function) để key không bao giờ nằm trên trình duyệt.
5. Dần thay các `onclick="..."` trong trang admin bằng `addEventListener` để bỏ được `'unsafe-inline'` khỏi CSP của admin.

## Xoá file zip khỏi lịch sử Git (lỗi 10)

```bash
pip install git-filter-repo
git clone --mirror https://github.com/vanhaitech86-lab/quangloi-ecommerce.git
cd quangloi-ecommerce.git
git filter-repo --invert-paths \
  --path quangloi-ecommerce-full.zip \
  --path "chauphong-tech-ecommerce-main (1).zip"
git push --force --mirror
```

Sau đó nhờ GitHub Support xoá bộ nhớ đệm (cached views) nếu cần. Các bản fork/clone cũ vẫn có thể còn file, nên đổi mọi bí mật từng nằm trong các file zip đó.
