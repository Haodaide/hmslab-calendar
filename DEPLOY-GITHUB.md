# GitHub Pages

Repository dự kiến: `Haodaide/hmslab-calendar` (Public).
Địa chỉ dự kiến: `https://haodaide.github.io/hmslab-calendar/`.

1. Đẩy mã nguồn vào nhánh `main` của repository.
2. Trong repository, mở **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
3. Mở **Actions → Deploy GitHub Pages → Run workflow** nếu lần chạy đầu chưa thành công.
4. Đợi workflow hoàn tất rồi mở địa chỉ website mà bước Deploy trả về.

Workflow chỉ xuất bản nội dung ứng dụng trong `web/`, bỏ thư mục kiểm tra và tài liệu Markdown. Không cần Python trên GitHub Pages.

## Dữ liệu hiện có

Trên localhost, mở **Dữ liệu** và xuất bản sao JSON. Trên website mới, mở **Dữ liệu** để nhập lại bản sao. Dữ liệu được lưu riêng theo trình duyệt và địa chỉ website; GitHub Pages không đồng bộ dữ liệu giữa thiết bị.

## Đăng nhập Google

Trong Google Cloud Console, mở OAuth Client đang dùng trong `web/config.js` và thêm **Authorized JavaScript origins**:

```text
https://haodaide.github.io
```

Origin không bao gồm đường dẫn `/hmslab-calendar/`. Nếu ứng dụng OAuth đang ở Testing, tài khoản đăng nhập cần nằm trong danh sách Test users.
