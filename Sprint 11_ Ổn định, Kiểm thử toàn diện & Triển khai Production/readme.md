# Sprint 11 — Ổn định, Kiểm thử toàn diện & Triển khai Production

Sprint 11 hoàn thiện toàn bộ nền tảng **Ketnoi** từ Sprint 1–10, đồng bộ hệ thống thiết kế giao diện **Horizon UI**, chuẩn hóa kiểm thử tự động đầu-cuối (E2E) và gia cố bảo mật.

## 1. Các hạng mục ổn định & nâng cấp giao diện

- **Hệ thống giao diện Horizon UI đồng nhất**: Chuẩn hóa bảng màu SaaS chuyên nghiệp (Royal Blue `#1d4ed8` & Emerald `#0d9488`), thanh điều hướng kính mờ (glassmorphic) kèm avatar & huy hiệu thông báo chưa đọc, hộp thoại `<dialog>` hiện đại thay thế toàn bộ `prompt()`/`alert()`, và tối ưu bố cục từ Trang chủ, ATS Kanban, Matching đến Chat Realtime.
- **Bảo vệ CSRF & Phiên đăng nhập gắn theo trình duyệt**: Kiểm tra `Origin` và `Sec-Fetch-Site` cho mọi thao tác thay đổi dữ liệu (`POST`, `PUT`, `PATCH`, `DELETE`), kết hợp cookie `HttpOnly; SameSite=Lax` dạng session-only, băm token bằng HMAC-SHA256 kèm `TOKEN_PEPPER`, khóa vân tay trình duyệt (`uaHash`) và `localStorage` session binding (`kn_session_bind`).
- **Hoàn thiện các yêu cầu P1/P2 & Hạ tầng Sprint 0–8**: Quản lý danh mục động cho Admin (`AD-07`), chuyển đổi điều hướng song ngữ `VI · EN` (`SYS-01`), chấm điểm CV 6 tiêu chí + trình tạo/xuất CV PDF chuẩn ATS (`SAI-01`, `SP-13`), AI viết thư ứng tuyển & rà soát thiên kiến JD (`SAI-08`, `EMP-08`), sửa script sao lưu `npm.cmd run backup` (`SYS-09`) và nâng bộ dữ liệu mẫu đạt **≥ 100 hồ sơ sinh viên & ≥ 50 tin tuyển dụng** (`S0-15`).
- **Hiệu năng I/O & Bộ nhớ**: Tách bộ đếm giới hạn tần suất request (`requestWindows`) sang bộ nhớ trong (`Map`) thay vì ghi đĩa đồng bộ trên mỗi truy vấn; cơ chế ghi thay thế an toàn cho `db.json` tránh xung đột khóa tệp trên Windows.
- **Chuẩn hóa sức chứa tuyển dụng (`job-capacity.js`)**: Tin tuyển dụng nhận nhiều hồ sơ ứng viên song song và chỉ tự động đóng khi số lượng ứng viên đạt trạng thái `hired` bằng chỉ tiêu `headcount` (hoặc chạm ngưỡng `maxApplications`).
- **Đồng bộ quyền riêng tư & chặn doanh nghiệp**: Danh sách `blockedCompanyIds` của sinh viên được thực thi xuyên suốt Tìm việc (Sprint 2), Gợi ý hai chiều (Sprint 5), Sourcing & Kết nối (Sprint 6) và AI Coach (Sprint 8).
- **Định tuyến URL gọn**: Cung cấp đường dẫn ngắn gọn nhất quán `/interviews.html`, `/coach.html`, `/admin.html`, `/privacy.html`, `/recommendations.html`, `/quality.html` (vẫn tương thích ngược với `/sprint7/...` – `/sprint10/...`).

## 2. Kiểm thử toàn diện (Automated Test Suite)

```bash
npm.cmd run check
npm.cmd test
```

- `npm run test:sprint2` — Xác minh doanh nghiệp, vòng đời đăng/duyệt tin, tìm kiếm tiếng Việt không dấu/từ đồng nghĩa, benchmark p95 trên 10.000 tin tuyển dụng.
- `npm run test:sprint3` — Bóc tách CV PDF/DOCX, chống prompt-injection, chuẩn hóa kỹ năng, vector embedding cục bộ & hàng đợi Ollama loopback.
- `npm run test:sprint4` — Ứng tuyển có `Idempotency-Key`, câu hỏi sàng lọc Knock-out, ATS Kanban với khóa lạc quan (`expectedVersion`), quyền riêng tư CV và thông báo.
- `npm run test:sprint11` — Kiểm thử tích hợp liên Sprint (Sprint 5–11): chống CSRF, đồng bộ chặn doanh nghiệp, kết nối hai chiều & chat, quy trình phỏng vấn (`propose` → `confirm` → `complete`), gửi/nhận Offer tự động cập nhật `hired`, AI Coach, kiểm duyệt tin rủi ro cao, xuất dữ liệu cá nhân JSON và cá nhân hóa thứ tự gợi ý.
