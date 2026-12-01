# Sprint 1 — Tài khoản, phân quyền và hồ sơ sinh viên

Mã prototype Sprint 1 nằm trong thư mục này:

- `server.js`: HTTP API, đăng ký/xác minh/đăng nhập, session, consent, hồ sơ, taxonomy, audit và giới hạn request.
- `app.js`: giao diện modal tài khoản, onboarding ba bước, dashboard và hồ sơ.
- `migrations/`: schema PostgreSQL mục tiêu cùng migration rollback. Chưa áp dụng; runtime hiện vẫn dùng JSON local.
- `data/skills.json`: taxonomy kỹ năng chuẩn, alias và nhóm.
- `scripts/backup.js`: sao lưu dữ liệu JSON local.
- `.env.example`: mẫu biến môi trường để sao chép ra file `.env` ở root khi cấu hình môi trường.

Chạy từ thư mục gốc bằng `npm.cmd start`; không chạy server từ thư mục này để giữ đúng đường dẫn đến `public/` và `data/`.

## Tài liệu Sprint 1

- [Kế hoạch công việc](Sprint%201%20-%20K%E1%BA%BF%20ho%E1%BA%A1ch%20c%C3%B4ng%20vi%E1%BB%87c.md)
- [Trạng thái bàn giao](docs/delivery-status.md)
- [Biên bản bàn giao Sprint 1](docs/ban-giao.md)
- [OpenAPI](docs/openapi.yaml)
- [ERD và thiết kế UX](docs/design-and-erd.md)
- [QA checklist và demo](docs/qa-checklist.md)
- [AI và dữ liệu](docs/ai-and-data-note.md)
- [Vận hành, backup và staging](docs/operations.md)

## Phạm vi prototype

- Đăng ký sinh viên/nhà tuyển dụng, xác minh email, đăng nhập/đăng xuất, khóa đăng nhập sai, quên/đặt lại mật khẩu, đổi email/mật khẩu và xoay phiên.
- Phiên đăng nhập dùng cookie `HttpOnly; SameSite=Lax` dạng session-only kết hợp khóa vân tay trình duyệt (`uaHash`) và `localStorage` session binding (`kn_session_bind`), tự động yêu cầu đăng nhập lại khi dán URL sang trình duyệt khác.
- Onboarding ba bước; hồ sơ có thông tin, học vấn, kỹ năng, kinh nghiệm, dự án, ngoại ngữ, nguyện vọng, loại hình việc làm và quyền riêng tư.
- Quản lý danh mục chuẩn (`AD-07`): 42 nhóm kỹ năng chuẩn trong `data/skills.json` cùng API `GET/POST/DELETE /api/admin/categories` để Admin bổ sung/gỡ ngành, trường, địa điểm và kỹ năng mở rộng ngay trên giao diện `/admin.html`.
- Chuyển đổi ngôn ngữ giao diện điều hướng Việt – Anh (`VI · EN`, `SYS-01`) trực tiếp trên thanh header.
- API kiểm tra quyền chủ hồ sơ, bảo vệ CSRF (`Origin` / `Sec-Fetch-Site`), consent theo mục đích/phiên bản, audit log, xóa mềm tài khoản và giới hạn request.
- Trang chủ responsive theo thiết kế Horizon UI; được nối liền mạch với toàn bộ phân hệ Sprint 2–11.

### REQ-S1-02/03/04/05 bổ sung

- Bộ đếm đăng nhập sai (`loginAttempts`) được lưu bền vững trong `securityState` của `data/db.json`, trong khi cửa sổ giới hạn tần suất request (`requestWindows`) chạy trên `Map` trong bộ nhớ RAM để tối ưu I/O; migration SQL có bảng `auth_throttle_state` cho triển khai PostgreSQL.
- Migration tạo từ điển `skills(name, category)` và liên kết `student_skills(student_id, skill_id, level, verified)`; hồ sơ onboarding nhận điều kiện lương tối thiểu, giờ làm Sáng/Chiều và hình thức Remote/Hybrid/Onsite.
- Hồ sơ có URL GitHub, Behance/Figma và dự án đã triển khai; API chỉ chấp nhận URL HTTP/HTTPS có hostname và từ chối credential nhúng trong URL.
- `student_deal_breakers` và `student_portfolio_links` là bảng chuẩn hóa cho triển khai PostgreSQL; runtime JSON vẫn giữ profile document cho tới khi chuyển đổi DB hoàn tất.

## Giới hạn prototype so với production

`data/db.json` là cơ chế lưu trữ đơn tiến trình cho bản prototype/demo; mật khẩu dùng `crypto.scrypt` của Node.js thay vì thư viện ngoài Argon2/bcrypt để giữ kiến trúc *zero-dependency*. Email thật cần cấu hình `RESEND_API_KEY` và `MAIL_FROM`; khi triển khai multi-instance trên internet cần chuyển sang PostgreSQL và kho lưu phiên/rate-limit dùng chung. Xem `docs/delivery-status.md`.
