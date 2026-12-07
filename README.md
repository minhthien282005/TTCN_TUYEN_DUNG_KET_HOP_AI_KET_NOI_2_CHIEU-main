# Ketnoi — Nền tảng tuyển dụng kết hợp AI kết nối hai chiều

Đồ án nền tảng tuyển dụng thông minh kết nối hai chiều giữa **Sinh viên / Người tìm việc**, **Nhà tuyển dụng** và **Quản trị viên**, xây dựng xuyên suốt từ Sprint 0 đến Sprint 11 trên nền Node.js (`>= 20`) thuần không phụ thuộc thư viện ngoài.

## Khởi chạy nhanh

```bash
# Khởi tạo dữ liệu mẫu (nếu cần)
npm.cmd run seed:demo

# Chạy máy chủ (mặc định tại http://localhost:3000)
npm.cmd start
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000). Trong hộp thoại **Đăng nhập**, có sẵn bộ chọn **Tài khoản mẫu** cho cả 3 vai trò (Sinh viên, Nhà tuyển dụng, Quản trị viên — mật khẩu dùng chung: `KetnoiDemo2026!`).

## Bản đồ chức năng chính

| Phân hệ | Đường dẫn | Vai trò | Mô tả |
| :--- | :--- | :--- | :--- |
| **Trang chủ & Tài khoản** | `/` | Tất cả | Đăng ký, xác minh email, đăng nhập bảo mật theo trình duyệt, onboarding 3 bước, chuyển ngôn ngữ `VI · EN`, chuông thông báo thời gian thực, Trợ lý AI trang chủ. |
| **Tìm kiếm việc làm & Doanh nghiệp** | `/jobs.html`, `/job.html`, `/company.html` | Tất cả / Sinh viên | Tìm kiếm tiếng Việt không dấu, từ đồng nghĩa, trang thương hiệu doanh nghiệp công khai, biểu đồ Radar độ khớp cá nhân, SEO JSON-LD, lưu/báo cáo tin. |
| **Việc đã lưu & Riêng tư** | `/my-jobs.html` | Sinh viên | Quản lý nhóm tin đã lưu, lịch sử xem việc, chế độ hiển thị hồ sơ (`private` / `invited` / `public`). |
| **Không gian nhà tuyển dụng** | `/employer.html`, `/employer-profile.html` | Nhà tuyển dụng | Hồ sơ doanh nghiệp, AI tự sinh & rà soát chất lượng JD trực tiếp trong form đăng tuyển, nhân bản, gia hạn, cấu hình trọng số. |
| **Pipeline CV, Chấm điểm & Xuất PDF** | `/cv.html` | Sinh viên | Tải lên PDF/DOCX, bóc tách thông tin, chấm điểm CV 6 tiêu chí (`/100` + gợi ý) và trình tạo/xuất CV PDF chuẩn ATS. |
| **Ứng tuyển & ATS Kanban** | `/apply.html`, `/applications.html`, `/ats.html` | Sinh viên / Nhà tuyển dụng | Nộp đơn chống trùng (`Idempotency-Key`), câu hỏi Knock-out, phễu chuyển đổi ATS, so sánh ứng viên song song, xuất CSV & Kanban (`expectedVersion`). |
| **Matching & Công cụ AI** | `/matches.html`, `/ai-tools.html` | Sinh viên / Nhà tuyển dụng | Ghép nối hai chiều kèm biểu đồ Radar 5 trục Explainable AI; AI soạn JD, rà soát thiên kiến JD, viết câu CV & soạn thư ứng tuyển. |
| **Kết nối & Chat Realtime** | `/network.html` | Sinh viên / Nhà tuyển dụng | Sourcing hồ sơ công khai, gửi lời mời / bày tỏ quan tâm, tạo Mutual Match và nhắn tin trực tiếp qua SSE. |
| **Phỏng vấn & Offer** | `/interviews.html` | Sinh viên / Nhà tuyển dụng | Đề xuất/xác nhận/hoàn tất lịch phỏng vấn, xuất tệp lịch `.ics` (Google/Outlook), gửi và phản hồi Offer, cảnh báo nhắc lịch 24h. |
| **AI Career Coach** | `/coach.html` | Sinh viên | Phân tích khoảng trống kỹ năng, tạo lộ trình học 4 tuần và phòng luyện phỏng vấn chấm điểm theo khung STAR. |
| **Quản trị, Danh mục & Dữ liệu** | `/moderation.html`, `/admin.html`, `/privacy.html` | Admin / Tất cả | Kiểm duyệt doanh nghiệp & tin đăng, quét tin rủi ro lừa đảo, quản lý danh mục chuẩn (`AD-07`), đồng ý AI & xuất JSON cá nhân. |
| **Gợi ý AI thích nghi** | `/recommendations.html`, `/quality.html` | Sinh viên / NTD / Admin | Sắp xếp lại gợi ý theo embedding ngữ nghĩa + phản hồi cá nhân ("Hữu ích" / "Ít phù hợp") và bảng theo dõi chất lượng ranker. |

## Kiểm tra cú pháp & Chạy kiểm thử

```bash
npm.cmd run check
npm.cmd test
```

Xem chi tiết biến môi trường tại [Sprint 1 .env.example](<Sprint 1_ Tài khoản, Phân quyền & Hồ sơ Sinh viên/.env.example>) và tài liệu ổn định hệ thống tại [Sprint 11 readme.md](<Sprint 11_ Ổn định, Kiểm thử toàn diện & Triển khai Production/readme.md>).
