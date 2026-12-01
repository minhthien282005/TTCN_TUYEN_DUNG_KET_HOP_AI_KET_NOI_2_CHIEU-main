# Sprint 6 — Lời mời, Mutual Match, Chat Realtime & Sourcing

## Phạm vi đã triển khai

- Nhà tuyển dụng đã xác minh tìm hồ sơ sinh viên **đang bật chế độ công khai**, lọc theo từ khóa, kỹ năng và địa điểm; tự động ẩn hồ sơ của sinh viên đã chặn doanh nghiệp (`blockedCompanyIds`); chỉ dữ liệu nghề nghiệp công khai được trả về, không lộ email, số điện thoại hay đường dẫn CV riêng tư.
- Nhà tuyển dụng gửi lời mời gắn với tin đang tuyển. Sinh viên đồng ý hoặc từ chối; lời mời hết hạn sau 14 ngày và giới hạn 30 lời mời/ngày/tài khoản.
- Sinh viên có thể chủ động gửi quan tâm tới tin đang tuyển; nhà tuyển dụng đồng ý hoặc từ chối. Mutual match chỉ được tạo khi phía nhận chấp nhận.
- Người gửi có thể thu hồi lời mời/quan tâm khi yêu cầu còn đang chờ; người nhận được thông báo về việc thu hồi.
- Khi hai bên kết nối, hệ thống tạo một cuộc trò chuyện riêng và thông báo trong ứng dụng cho cả hai bên.
- Chat văn bản tối đa 2.000 ký tự, giới hạn 30 tin/phút/tài khoản, tải lịch sử và cập nhật thời gian thực qua Server-Sent Events (SSE); giao diện tự đồng bộ dự phòng mỗi 12 giây.
- Thành viên có thể chặn kết nối qua hộp thoại xác nhận hiện đại; cuộc trò chuyện đóng ngay lập tức, hai bên không thể gửi tin nhắn hoặc tạo kết nối mới với nhau.
- Xóa tài khoản hoặc đăng xuất sẽ đóng luồng SSE và dọn dữ liệu kết nối theo chính sách bảo mật.

## Chạy trong dự án

1. Từ thư mục gốc chạy `npm.cmd start` (hoặc `npm.cmd run dev`).
2. Mở `http://localhost:3000/network.html` và đăng nhập bằng tài khoản sinh viên hoặc nhà tuyển dụng.
3. Sinh viên bật hiển thị hồ sơ công khai ở `/my-jobs.html` để xuất hiện trong sourcing. Nhà tuyển dụng cần có doanh nghiệp đã xác minh và tin tuyển dụng đang công khai để gửi lời mời.

## API

- `GET /api/sprint6/sourcing?q=&skill=&location=` — danh sách ứng viên công khai (nhà tuyển dụng đã xác minh).
- `POST /api/sprint6/invitations`, `GET /api/sprint6/invitations`, `POST /api/sprint6/invitations/:id/respond`, `DELETE /api/sprint6/invitations/:id`.
- `GET /api/sprint6/jobs`, `POST /api/sprint6/interests`, `POST /api/sprint6/interests/:id/respond`, `DELETE /api/sprint6/interests/:id`.
- `GET /api/sprint6/matches`, `GET /api/sprint6/conversations`, `GET /api/sprint6/conversations/:id`, `POST /api/sprint6/conversations/:id/messages`.
- `POST /api/sprint6/conversations/:id/block` — chặn thành viên và đóng kết nối/hội thoại.
- `GET /api/sprint6/events` — luồng SSE có xác thực phiên trình duyệt.
