# Sprint 7 — Phỏng vấn, Offer, ATS nâng cao, Thông báo & Cảnh báo

## Phạm vi đã triển khai

- Nhà tuyển dụng lên lịch phỏng vấn theo hồ sơ ứng tuyển, chọn thời gian, thời lượng, hình thức (`Online` / `Trực tiếp`), địa điểm/liên kết và ghi chú qua hộp thoại `<dialog>`.
- Ứng viên xác nhận hoặc từ chối lời mời. Nhà tuyển dụng có thể hủy lịch hoặc đánh dấu hoàn tất (`propose` / `confirmed` → `complete`). Các cập nhật được thông báo trong ứng dụng và ghi vào timeline ATS.
- Nhà tuyển dụng gửi Offer với khoảng lương, loại hình làm việc, ngày bắt đầu, điều khoản và hạn phản hồi. Ứng viên chấp nhận hoặc từ chối; khi chấp nhận, hồ sơ tự động cập nhật sang `hired`, ghi vết vào `applicationStageLogs` và đồng bộ sức chứa tuyển dụng (`headcount`).
- Dashboard `/interviews.html` (tương thích ngược với `/sprint7/interviews.html`) hiển thị phỏng vấn, offer, hồ sơ cần xử lý cho nhà tuyển dụng, timeline và cảnh báo hồ sơ tồn quá 7 ngày.
- Cảnh báo nhắc lịch phỏng vấn trong 24 giờ được tạo tự động cho ứng viên và nhà tuyển dụng; Offer hết hạn tự động chuyển sang `expired`.
- API Sprint 7 kiểm tra đăng nhập, vai trò và quyền sở hữu hồ sơ; tự động dọn dữ liệu khi xóa tài khoản.

## API

- `GET /api/sprint7/dashboard`
- `POST /api/sprint7/applications/:applicationId/interviews`
- `POST /api/sprint7/interviews/:id/{confirm|decline|cancel|complete}`
- `POST /api/sprint7/applications/:applicationId/offers`
- `POST /api/sprint7/offers/:id/{accept|decline}`

Mở trang sau khi chạy server: `http://localhost:3000/interviews.html`.
