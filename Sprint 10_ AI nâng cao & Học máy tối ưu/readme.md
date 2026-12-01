# Sprint 10 — AI nâng cao & tối ưu xếp hạng

## Phạm vi triển khai

- Bổ sung trang `/recommendations.html` (tương thích `/sprint10/recommendations.html`) cho cả Sinh viên và Nhà tuyển dụng, xây dựng trên nền bộ so khớp hai chiều Sprint 5.
- **Xếp hạng lai thích nghi (`adaptive-hybrid-v1`)**: Kết hợp điểm đa tiêu chí hồ sơ/tin hiện tại, độ tương đồng ngữ nghĩa từ vector Ollama (khi cả hai phía có embedding cùng model) và tín hiệu phản hồi cá nhân của người dùng (`MT-10`, `SAI-13`) với trọng số giảm dần theo thời gian.
- Người dùng đánh dấu gợi ý **Hữu ích** (`relevant`), **Ít phù hợp** (`not_relevant`) hoặc **Bỏ đánh giá** (`clear`). Phản hồi được cô lập theo từng tài khoản và tự động xóa khi xóa tài khoản.
- Trang `/quality.html` (hoặc `/sprint10/quality.html`) dành cho Admin hiển thị thống kê tổng hợp phản hồi và trạng thái cấu hình embedding (`AD-09`).

## API

- `GET /api/sprint10/recommendations` — danh sách gợi ý đã xếp hạng lại cho sinh viên hoặc nhà tuyển dụng.
- `POST /api/sprint10/feedback` — lưu `relevant`, `not_relevant` hoặc `clear` cho cặp gợi ý được phép xem.
- `GET /api/sprint10/admin/quality` — thống kê chất lượng bộ xếp hạng dành cho `admin`.
