# Tài khoản HMSlab

Firebase project: `haomechatronicslab`. Cấu hình Web App thật đã được nối, Google và Email/Password đã bật, miền `haodaide.github.io` đã được thêm. Rules Playground đã xác nhận đọc/ghi đúng chủ được phép; chưa đăng nhập, sai UID và email chưa xác minh bị từ chối. Cần người dùng hoàn tất đăng nhập để kiểm thử toàn bộ luồng tài khoản trên website.

## Thiết lập dịch vụ

Có thể dùng plugin Firebase đã kết nối để quản lý dự án. Nếu thiết lập thủ công:

1. Mở https://console.firebase.google.com và tạo/chọn project do bạn quản lý. Đăng ký Web App; lấy đối tượng `firebaseConfig` trong Project settings. Đây là cấu hình công khai của ứng dụng web; không gửi service-account JSON hay private key vào chat hoặc đưa lên GitHub.
2. Trong Authentication → Sign-in method, bật **Google** và **Email/Password**. Chọn support email cho Google. Trong Settings → Authorized domains thêm `haodaide.github.io`; thêm `localhost` chỉ nếu cần thử local.
3. Trong Authentication → Settings, đặt Password policy ở chế độ **Require**, tối thiểu **12 ký tự**; bật Email enumeration protection. Giao diện cũng yêu cầu tối thiểu 12 ký tự khi đăng ký, nhưng chính sách trên dịch vụ mới bảo vệ được việc gọi API trực tiếp.
4. Tạo Firestore database `(default)` ở vị trí phù hợp, chọn **Production mode**, không chọn Test mode.
5. Project này dùng chung với ứng dụng quản lý lab. **Không thay toàn bộ rules đang chạy bằng `firestore.rules`**. Tệp đó chỉ chứa phần dành cho HMSlab ở `hmslabCalendar/{uid}`. Xuất rules hiện tại ra tệp riêng, chạy `python tools/merge_firestore_rules.py PATH_TO_CURRENT_RULES`, kiểm tra `.tmp/firestore.merged.rules`, rồi triển khai bằng Firebase CLI đã đăng nhập: `firebase deploy --only firestore:rules --project PROJECT_ID`. Cấu hình `firebase.json` trỏ đến bản ghép; script từ chối nếu thấy rules HMSlab đã tồn tại hoặc có wildcard cần kiểm tra thủ công. Có thể bổ sung phần HMSlab vào Rules trên console rồi kiểm thử và Publish, giữ nguyên toàn bộ phần của ứng dụng khác.
6. `web/config.js` đã có đối tượng cấu hình Web App thật; giữ nguyên `googleClientId` dành riêng cho Calendar.
7. Xác nhận cả hai phương thức đăng nhập, xác minh email, reset mật khẩu và phân quyền thực tế trước khi merge bản đăng nhập vào `main`.

## Các kiểm thử bắt buộc trên dịch vụ thật

Kiểm thử giao diện tích hợp với Firebase SDK giả lập: `python tests/test_accounts.py` (Windows có Microsoft Edge; dùng hồ sơ trình duyệt riêng và hai cổng local 8091/8092). Đây không thay thế kiểm thử rules và OAuth trên dịch vụ thật.

- Người chưa đăng nhập không đọc hay ghi được bất cứ workspace nào.
- Email/password chưa xác minh không đọc/ghi được, kể cả gọi Firestore trực tiếp.
- Tài khoản A chỉ đọc/ghi được `hmslabCalendar/A/workspaces/main` và các chunks của nó; không được đọc/ghi của B. Không được list dữ liệu của người khác hoặc collection chung.
- Google và email/password đã xác minh tải được dữ liệu riêng; phiên được giữ khi đóng và mở lại trình duyệt; đăng xuất xóa giao diện và dữ liệu trong bộ nhớ.
- Mở hai tab cùng tài khoản, lưu ở A: B tự nhận dữ liệu mới. Khi B có popup đang mở, cập nhật được chờ tới khi đóng popup. Nếu B lưu bản cũ trước khi nhận cập nhật, phải báo xung đột, không ghi đè A.
- Khi mất mạng hoặc bị từ chối quyền ghi: giao diện không báo đã lưu; có thể xuất JSON để giữ thay đổi. Không đăng xuất khi còn thay đổi chưa lưu.
- Kiểm tra upload ảnh lớn, nhập JSON, đặt lại mật khẩu và CSP trên tên miền GitHub Pages thật.

## Cách lưu và giới hạn

Firebase Authentication xử lý mật khẩu và giữ phiên bằng browserLocalPersistence. Hãy đăng xuất khi dùng máy chung. Firestore dùng cache trong bộ nhớ, không bật persistent offline cache. Mã ứng dụng không tự lưu mật khẩu, token hay workspace vào localStorage; phiên do Firebase SDK quản lý. Dữ liệu cũ dưới khóa `nhip.research.v1` được giữ nguyên để tránh mất dữ liệu và không tự gán cho người đăng nhập mới: hãy xuất JSON từ bản cũ rồi chủ động nhập khi đã đăng nhập.

Workspace tối đa 5 MB, chia thành các document chunks, cập nhật cùng manifest bằng transaction. Rules kiểm tra UID và `email_verified` trên mỗi yêu cầu; các đường dẫn khác bị từ chối. Revision phát hiện ghi từ bản cũ trên thiết bị khác. Thanh trạng thái chỉ báo đã lưu sau khi transaction được máy chủ xác nhận. Khi xung đột hoặc lỗi ghi, xuất JSON trước khi tải lại.

Đăng nhập website và cấp quyền Google Calendar là hai thao tác riêng. Đăng nhập website không tự cấp quyền đọc hay ghi lịch Google.

Tài liệu chính thức: https://firebase.google.com/docs/auth/web/password-auth, https://firebase.google.com/docs/auth/web/auth-state-persistence, https://firebase.google.com/docs/firestore/security/rules-conditions.
