# Sprint 9 — Quản trị, kiểm duyệt tự động, an toàn & tuân thủ dữ liệu

## Phạm vi triển khai

- **Chấm điểm rủi ro tin tuyển dụng tự động (`AD-04`)**: Quét theo bộ luật nội bộ gồm yêu cầu phí/đặt cọc/chuyển tiền, yêu cầu OTP hoặc thông tin tài chính nhạy cảm, lời hứa thu nhập bất thường và tin trùng tiêu đề trong cùng doanh nghiệp. Tin có điểm từ `40/100` trở lên được gắn cờ để Admin ưu tiên kiểm tra; quyết định cuối cùng luôn thuộc về con người tại `/moderation.html`.
- **Trung tâm An toàn & Danh mục Admin (`/admin.html` hoặc `/sprint9/admin.html`)**:
  - Hiển thị số tin rủi ro cao, tin cần xem lại, thống kê đồng ý AI và 80 sự kiện `audit` gần nhất (`AD-12`).
  - Bảng quản lý danh mục chuẩn (`AD-07`): Cho phép Admin thêm/gỡ trực tiếp ngành nghề, trường học, địa điểm và kỹ năng kèm alias mà không cần sửa mã nguồn.
- **Trung tâm Quyền riêng tư & Dữ liệu cá nhân (`/privacy.html` hoặc `/sprint9/privacy.html`)**:
  - Cho phép cả **Sinh viên** và **Nhà tuyển dụng** xem lịch sử đồng ý (`AUTH-14`), bật/tắt quyền gửi nội dung tới dịch vụ AI bên ngoài (`SAI-14`), và tải bản sao JSON toàn bộ dữ liệu cá nhân của chính tài khoản (`AUTH-15`).
  - Bản export tự động loại bỏ mật khẩu băm, token phiên và đường dẫn tệp nội bộ, đồng thời ghi sự kiện vào `audit`.

## API

- `GET /api/sprint9/admin/overview` — tổng quan rủi ro, thống kê và audit (chỉ `admin`).
- `GET/POST/DELETE /api/admin/categories` — đọc, thêm và xóa danh mục mở rộng (chỉ `admin`).
- `GET /api/sprint9/privacy/consents` — lịch sử đồng ý của tài khoản hiện tại.
- `GET /api/sprint9/privacy/export` — tải bản sao JSON dữ liệu tài khoản hiện tại.
