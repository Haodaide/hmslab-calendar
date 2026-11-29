# HMSlab — Không gian nghiên cứu cá nhân

Bố cục được xây dựng lại theo website HMSlab.store: logo gốc, chữ HMS đen/lab cam, phông Inter, điều hướng phía trên, phần mở đầu căn giữa và thẻ dự án có ảnh. Điện thoại dùng menu thu gọn; thao tác công việc và dự án tiếp tục qua popup. Các kiểu giao diện cũ đã được thay bằng `web/style.css` cùng `web/popups.css`.

Dữ liệu từ các bản trước vẫn được đọc qua khóa lưu trữ hiện có, không cần nhập lại hay xóa dữ liệu khi đổi tên app.

Ứng dụng web chạy local cho nghiên cứu khoa học và phát triển sản phẩm, không cần cài thư viện.

## Chạy app

Yêu cầu Python 3.9 trở lên và trình duyệt hiện đại (Chrome, Edge, Firefox).

```powershell
cd C:\Users\nhath\Documents\AppHMS\Calendarapp
python server.py
```

Mở **http://localhost:8080**. Dừng bằng Ctrl+C. Luôn dùng cùng địa chỉ này vì dữ liệu trình duyệt được phân tách theo origin. Không mở trực tiếp tệp HTML.

## Cách dùng

1. Dữ liệu ban đầu là mẫu dành cho nghiên cứu. Xóa dữ liệu mẫu trong **Kết nối & dữ liệu** nếu muốn bắt đầu trống.
2. Tạo dự án; thêm việc với nhóm, ưu tiên, ngày dự kiến, thời lượng và năng lượng cần thiết. Ghi một **bước tiếp theo** thật cụ thể.
3. Trong **Hôm nay**, chọn năng lượng và thời gian, bấm **Gợi ý lại**. Việc quá hạn được xét trước, tiếp theo là ưu tiên và ngày dự kiến. Chỉ chọn việc đến hạn hoặc chưa có ngày, vừa sức và vừa quỹ thời gian. Thời gian của việc đã hoàn thành trong kế hoạch được trừ khỏi ngân sách khi gợi ý lại. Thời lượng nghỉ chưa tính vào ngân sách này.
4. Tự chọn hoặc bỏ chọn việc. Chuyển sang **Công việc**, bật **Gom theo nhóm** để xử lý việc tương tự trong cùng phiên.
5. Kế hoạch được giữ khi tải lại trang; bắt đầu ngày mới sẽ bỏ lựa chọn hôm trước, các việc và tiến độ vẫn còn.
6. Xuất bản sao JSON định kỳ. Nhập JSON thay thế dữ liệu hiện tại sau xác nhận. Tệp được kiểm tra cấu trúc trước khi thay thế.

### Tương tác bằng popup

Giao diện chính được tối giản: hình minh họa cục bộ, chọn năng lượng và thời gian, một danh sách kế hoạch. Dự án thu gọn phía dưới; thông tin phụ của công việc và biểu mẫu chỉ hiện khi mở thêm tùy chọn. Thông tin ảnh và prompt nằm trong `web/assets/README.md`.

### Ảnh cho từng dự án và phong cách HMSlab

- Giao diện tham khảo [HMSlab.store](https://www.hmslab.store/): nền trắng, chữ đen đậm, điểm nhấn cam và nút bo tròn; vẫn giữ bố cục quản lý công việc cá nhân và popup.
- Mỗi dự án có ảnh bìa trên thẻ, ảnh trong popup và thumbnail ở danh sách dự án thu gọn.
- Vào **Chỉnh sửa dự án** để chọn một trong ba ảnh mẫu hoặc tải ảnh riêng (JPG/PNG/WebP, tối đa 10 MB). Ảnh tải lên được thu nhỏ và nén WebP trên trình duyệt, lưu cùng dự án; chưa gửi tới máy chủ.
- Các bản sao JSON bao gồm ảnh đã tải lên. Bản sao cũ không có ảnh vẫn dùng được và nhận ảnh minh họa mặc định. Dữ liệu có ảnh lớn vẫn chịu giới hạn dung lượng localStorage của trình duyệt.
- Ba ảnh mẫu do image_gen tạo để minh họa, không phải ảnh chụp các dự án thực tế của bạn. Tệp nằm trong `web/assets/projects/`; prompt nằm ở `web/assets/projects/PROMPTS.md`.

- Bấm tên công việc ở Hôm nay, danh sách hoặc lịch tuần để mở popup chi tiết. Đổi trạng thái, thêm/bỏ khỏi kế hoạch và chuyển ngày dự kiến sang hôm nay ngay trong popup.
- Bấm tên dự án để mở popup tiến độ và danh sách công việc. Có thể đánh dấu hoàn thành hoặc thêm việc mới; app tự chọn đúng dự án.
- Chỉnh sửa từ popup rồi lưu sẽ trở về chi tiết vừa cập nhật. Xóa có popup xác nhận và nút giữ lại.
- Đóng bằng nút ×, phím Esc hoặc bấm vùng nền bên ngoài. Ctrl+K (Cmd+K trên Mac) mở nhanh popup thêm công việc.

### Kéo thả lịch tuần

- Trên máy tính, nắm thẻ công việc và kéo sang cột ngày khác. Cột nhận thẻ sáng lên trước khi thả; app lưu ngày dự kiến mới ngay trên trình duyệt.
- Trên điện thoại, kéo bằng nút ⠿ ở góc thẻ. Lịch tự cuộn ngang khi kéo sát mép; chạm phần nội dung thẻ vẫn mở popup chi tiết, không chặn cuộn trang thông thường.
- Bấm nút ⠿ để mở trình chọn ngày, có thể chuyển sang tuần khác. Bàn phím: Tab tới thẻ hoặc nút chuyển ngày, nhấn Alt + trái/phải để chuyển một ngày.
- Có nút **Hoàn tác chuyển ngày** cho lần chuyển gần nhất trong phiên. Nhấn Esc hoặc thả ra ngoài lịch để hủy khi đang kéo.
- Việc chưa hoàn thành được chuyển vào hôm nay sẽ vào kế hoạch hôm nay; chuyển khỏi hôm nay sẽ bỏ khỏi kế hoạch. Trạng thái hoàn thành được giữ.
- Kéo thả chỉ đổi ngày dự kiến trong HMSlab. Sự kiện Google đang hiển thị chỉ để đọc; thay đổi lịch Google qua thao tác xem trước và xác nhận gửi kế hoạch trong Kết nối.

## Google Calendar

Màn hình **Kết nối** dùng luồng **Đăng nhập bằng Google → Đồng bộ lịch**. Tài khoản được chọn và cấp quyền ở cửa sổ Google; HMSlab không có ô nhận mật khẩu Google.

### Thiết lập một lần cho chủ ứng dụng

1. Tạo project trong [Google Cloud Console](https://console.cloud.google.com/), bật **Google Calendar API**.
2. Cấu hình OAuth consent screen; nếu ở chế độ Testing, thêm email được dùng vào Test users.
3. Tạo OAuth Client ID loại **Web application**. Thêm Authorized JavaScript origins `http://localhost` và `http://localhost:8080`.
4. Đặt Client ID công khai trong `web/config.js`, thuộc tính `googleClientId`. Hoặc mở **Thiết lập Google cho HMSlab (một lần)** trên trang Kết nối để lưu mã cho trình duyệt này.
5. Khi host trên tên miền riêng, thêm origin HTTPS của tên miền vào cùng OAuth Client. Không đưa Client Secret vào mã phía trình duyệt.

Nếu chưa có Client ID, app thông báo đang chờ thiết lập, không giả lập đăng nhập thành công. Người dùng thông thường không cần nhập lại mã sau khi app đã được cấu hình.

### Sử dụng

1. Bấm **Đăng nhập bằng Google**, chọn tài khoản và cấp quyền Calendar. Sau khi thành công, app lấy tên/email từ Google và đọc lịch của tuần đang xem.
2. Chọn các việc vào kế hoạch hôm nay, đặt giờ bắt đầu trong trang Kết nối.
3. Bấm **Đồng bộ lịch**. App đọc lại giờ bận, xếp các việc chưa hoàn thành trong kế hoạch hôm nay, chừa 10 phút nghỉ và tạo/cập nhật phiên làm việc trên lịch chính. Khi không có việc để gửi, nút đồng bộ vẫn làm mới lịch tuần.
4. Có thể xem trước thay vì gửi ngay trong **Tùy chọn lịch**. **Đổi tài khoản Google** mở lại trình chọn tài khoản; **Ngắt kết nối** xóa phiên trong app và yêu cầu Google thu hồi quyền của token hiện tại.

Phạm vi đồng bộ: lịch Google được đọc vào HMSlab, kế hoạch hôm nay được gửi từ HMSlab lên Google. Sự kiện Google được hiển thị riêng, không tự chuyển thành công việc. Xóa hoặc hoàn thành việc trong app chưa tự xóa sự kiện Google. Dự án và công việc được lưu theo tài khoản Firebase; xem `AUTH-SETUP.md`. Đồng bộ Google không tự chạy khi app đóng.

### Nhận lịch dạy từ Google về web

- Kết nối Google, cấp thêm quyền đọc danh sách lịch. Trong popup Kết nối, bấm **Nhận lịch Google về web**. Mục **Lịch được hiển thị** cho phép chọn lịch chính và lịch phụ như Work. Lựa chọn này áp dụng trong phiên kết nối hiện tại, mặc định đọc tất cả lịch không ẩn có quyền đọc sự kiện.
- Lịch tuần tự cập nhật khi mở trang lịch, chuyển tuần, quay lại tab hoặc kết nối mạng trở lại; kiểm tra mỗi phút khi trang đang mở và phiên Google còn hiệu lực. Lịch dạy lặp hằng tuần được Google mở rộng thành từng buổi trong tuần đang xem. Khi buổi dạy đổi hoặc bị xóa trên Google, lần tải thành công tiếp theo thay thế dữ liệu đang hiển thị.
- Khi xếp phiên làm việc để gửi lên Google, app đọc mới giờ bận từ các lịch đã chọn. Sự kiện bị hủy, lời mời đã từ chối và sự kiện được đánh dấu rảnh không chặn lịch làm việc. Nếu một lịch không đọc được, app báo lỗi và dừng xếp/gửi kế hoạch, tránh coi giờ bận chưa đọc được là thời gian trống.
- Nút nhận lịch chỉ đọc Google. Nút **Gửi kế hoạch hôm nay lên Google** là thao tác ghi riêng. Sự kiện chỉ ở bộ nhớ phiên; cần kết nối lại Google sau khi tải lại trang hoặc token hết hạn.

ID sự kiện được lưu trước khi ghi lên Google để lần thử lại có thể cập nhật thay vì tạo trùng. Thay đổi bằng kéo thả chỉ đổi ngày dự kiến tại HMSlab; cần gửi kế hoạch để cập nhật Google.

Quyền: `openid email profile` để xác định tài khoản, `https://www.googleapis.com/auth/calendar.events` để đọc/ghi sự kiện và `https://www.googleapis.com/auth/calendar.calendarlist.readonly` để đọc danh sách lịch. Access token Google Calendar và thông tin tài khoản lịch chỉ ở bộ nhớ phiên, không lưu trong localStorage hoặc bản sao JSON. Tải lại trang hoặc hết phiên cần kết nối lại Google Calendar. Phiên đăng nhập website do Firebase quản lý riêng. App không có refresh token Calendar phía server.

Không có OAuth vẫn tải được `.ics` trong **Tùy chọn lịch**, rồi nhập tại Google Calendar → Settings → Import & export. Đây là xuất/nhập thủ công; chưa đọc giờ bận thì tệp ICS chưa tính lịch Google, và nhập lại không bảo đảm cập nhật bản cũ.

Tài liệu Google: [token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Calendar JavaScript quickstart](https://developers.google.com/workspace/calendar/api/quickstart/js).


## Dữ liệu và triển khai sau này

- Dữ liệu dự án và công việc được lưu lên Firestore theo tài khoản, nhận thay đổi từ thiết bị khác khi không có chỉnh sửa đang chờ hoặc popup đang mở. Lỗi lưu và xung đột được báo trên thanh tài khoản; xuất JSON để giữ thay đổi trước khi tải lại. Dữ liệu localStorage của bản cũ có thể nhập vào tài khoản bằng nút **Nhập dữ liệu cũ**.
- Font Google là tùy chọn; nếu không có mạng sẽ dùng font hệ thống. Chức năng quản lý việc không cần Google hay mạng.
- Server chỉ lắng nghe `127.0.0.1`. Không dùng server Python này làm máy chủ production.
- Để đưa lên tên miền riêng, có thể host tĩnh thư mục `web` (loại trừ `tests`), dùng HTTPS và thêm origin tên miền vào OAuth Client và Firebase Authentication. Giữ cùng Firebase project để dữ liệu tiếp tục theo tài khoản. Dữ liệu local của bản cũ không tự chuyển sang tên miền mới: xuất JSON và nhập lại.
- App dùng múi giờ trình duyệt cho lịch làm việc; Google nhận thời điểm ISO/UTC. Dùng múi giờ Asia/Ho_Chi_Minh trên máy nếu bạn làm việc theo giờ Việt Nam.

## Kiểm tra

`web/tests/browser.html` kiểm tra bằng trình duyệt thật: lập kế hoạch, ngân sách, năng lượng, tránh giờ bận, thời gian nghỉ, ICS Unicode, kiểm tra bản sao lưu, các trang, tạo/sửa/hoàn thành việc, tìm kiếm, lưu dữ liệu và Google API giả lập (xem trước rồi mới ghi).

Chạy bằng profile trình duyệt thử nghiệm riêng tại `http://localhost:8080/tests/browser.html`; trang kiểm tra tạo dữ liệu tạm rồi khôi phục dữ liệu cũ. Không chạy kiểm tra cùng lúc với chỉnh sửa công việc thật. Kết nối Google thật cần Client ID và thao tác cấp quyền của chủ tài khoản, chưa được kiểm tra tự động.

Phần Kết nối là popup gọn, giữ nguyên trang đang xem. Sao lưu, nhập dữ liệu và thiết lập Google nằm trong **Dữ liệu** ở cuối trang.
