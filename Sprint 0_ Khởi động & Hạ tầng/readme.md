# Sprint 0 — Khởi động & Hạ tầng

Sprint 0 thiết lập nền tảng kiến trúc, quy ước kỹ thuật, tài liệu đặc tả tổng thể, CI/CD, cơ chế ghi log – sao lưu và bộ dữ liệu giả lập ban đầu cho toàn bộ nền tảng **Ketnoi** (Sprint 1 → Sprint 11).

## Tài liệu & Đầu ra chính

- **Đặc tả yêu cầu & thiết kế tổng thể (SRS / ERD / Architecture)**: [PHÂN TÍCH VÀ THIẾT KẾ DỰ ÁN (1).pdf](../PHÂN%20TÍCH%20VÀ%20THIẾT%20KẾ%20DỰ%20ÁN%20(1).pdf) và [Sprint 0 - Kế hoạch công việc.md](Sprint%200%20-%20Kế%20hoạch%20công%20việc.md).
- **Quyết định kiến trúc runtime (ADR)**:
  - Sử dụng **Node.js (`>= 20`) thuần** (*zero external runtime dependencies*) cho máy chủ HTTP, băm mật khẩu (`crypto.scrypt`), ký phiên (`HMAC-SHA256`), hàng đợi xử lý nền và kiểm thử tích hợp (`node:test`).
  - Lưu trữ cục bộ nguyên tử qua `data/db.json` phục vụ chạy demo/kiểm thử một lệnh không cần cài dịch vụ ngoài; đồng thời cung cấp trọn bộ **20 tệp SQL migration up/down (`001`–`010`)** cho PostgreSQL + `pgvector` làm lược đồ đích khi chuyển sang môi trường staging/production.
- **Từ điển kỹ năng chuẩn hóa (`S0-09`)**: `Sprint 1_ Tài khoản, Phân quyền & Hồ sơ Sinh viên/data/skills.json` gồm **42 kỹ năng gốc**, danh sách alias tiếng Việt/Anh và phân nhóm chuyên môn.
- **CI tự động (`S0-12`)**: `.github/workflows/ci.yml` tự động kiểm tra cú pháp toàn bộ mã nguồn, kiểm tra JSON taxonomy và chạy trọn bộ kiểm thử tích hợp Sprint 2, 3, 4 và 11.
- **Log có cấu trúc & Sao lưu dữ liệu (`SYS-08`, `SYS-09`)**:
  - Mỗi HTTP request gắn `X-Request-Id` (UUID) và xuất JSON log ra `stdout` không chứa dữ liệu nhạy cảm.
  - Sao lưu nhanh cơ sở dữ liệu bằng một lệnh: `npm.cmd run backup` (lưu bản chụp vào thư mục `backups/`).
- **Bộ dữ liệu mẫu ban đầu (`S0-15`)**:
  - Lệnh `npm.cmd run seed:demo` tự động khởi tạo **≥ 100 hồ sơ sinh viên mẫu** (`student01` → `student105`), **15 doanh nghiệp đã xác minh**, **≥ 50 tin tuyển dụng đang mở**, **15 CV PDF mẫu** và **1 tài khoản quản trị viên** (`admin01@example.test`), không chứa dữ liệu cá nhân thật.

## Khởi tạo môi trường bằng một lệnh

```powershell
npm.cmd run seed:demo
npm.cmd start
```
