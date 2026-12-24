# Đưa Vườn Chữ Hán lên web (miễn phí)

Trang web chạy trên **GitHub Pages**. Đăng nhập và lưu tiến độ dùng **Firebase** (gói Spark miễn phí): Authentication cho đăng nhập Google/email, Firestore để lưu vườn của từng người. Mỗi người chỉ đọc và ghi được dữ liệu của chính mình (file firestore.rules).

## A. Tạo Firebase (khoảng 10 phút, làm trên máy tính)
1. Vào https://console.firebase.google.com, đăng nhập Google cá nhân, bấm **Create a project**, đặt tên `vuon-chu-han`. Có thể tắt Google Analytics. Giữ gói **Spark (miễn phí)**, không cần thẻ.
2. Menu trái **Build → Authentication → Get started → Sign-in method**: bật **Google** (chọn email hỗ trợ là email của bạn) và bật **Email/Password**.
3. **Build → Firestore Database → Create database**: chọn vị trí `asia-southeast1 (Singapore)`, chọn **production mode**. Sang tab **Rules**, xóa hết, dán nội dung file `firestore.rules`, bấm **Publish**.
4. Bấm bánh răng **Project settings → Your apps → biểu tượng Web `</>`**, đặt tên app, bấm **Register app**. Chép đoạn `firebaseConfig = {...}`.
5. Mở file `config.js` bằng Notepad, thay `window.FIREBASE_CONFIG = null;` bằng `window.FIREBASE_CONFIG = {...};` (dán đoạn vừa chép, giữ dấu ngoặc nhọn). Lưu file.

## B. Đưa lên GitHub Pages
6. Vào https://github.com/new, đặt tên repo `vuon-chu-han`, chọn **Public**, bấm **Create repository**.
7. Bấm **uploading an existing file**, kéo **toàn bộ nội dung** thư mục `vuon-chu-han-web` (index.html, app.js, config.js, thư mục data và audio…) vào, đợi tải xong, bấm **Commit changes**.
8. Repo → **Settings → Pages** → Source: **Deploy from a branch**, Branch: **main**, thư mục **/(root)** → **Save**. Đợi 1–2 phút, trang có địa chỉ `https://<tên-github>.github.io/vuon-chu-han/`.
9. Quay lại Firebase → **Authentication → Settings → Authorized domains → Add domain**: thêm `<tên-github>.github.io` (không có https, không có /vuon-chu-han).

## C. Dùng
10. Mở địa chỉ trang bằng Chrome hoặc Safari, đăng nhập Google hoặc tạo tài khoản email. Muốn chuyển tiến độ từ Luyện Nói HSK: Cài đặt → Nhập tiến độ từ ứng dụng cũ.
11. Gửi địa chỉ cho bạn bè. Mỗi người đăng nhập sẽ có vườn, lịch ôn và chuỗi ngày riêng.

## Ghi chú
- Gói miễn phí của Firestore cho 50.000 lượt đọc và 20.000 lượt ghi mỗi ngày, đủ cho vài chục người chơi hằng ngày. Xem số liệu ở Firebase → Usage.
- Mã `apiKey` trong config.js được phép công khai; dữ liệu được bảo vệ bằng Rules ở bước 3.
- Trình duyệt bên trong Zalo hay Facebook có thể chặn đăng nhập Google; khi đó mở link bằng Chrome/Safari hoặc dùng email.
- Sửa nội dung sau này: tải file mới lên đè vào repo, Pages tự cập nhật sau 1–2 phút.
