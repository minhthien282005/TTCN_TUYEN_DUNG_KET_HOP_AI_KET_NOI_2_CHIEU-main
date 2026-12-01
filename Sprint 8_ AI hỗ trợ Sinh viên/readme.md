# Sprint 8 — AI hỗ trợ Sinh viên

## Chức năng đã triển khai

- **AI Career Coach (`/coach.html` hoặc `/sprint8/coach.html`)**: Dành riêng cho vai trò sinh viên, hiển thị công việc công khai đã xác minh (loại trừ doanh nghiệp sinh viên đã chặn) và phân tích khoảng trống kỹ năng (`Skill Gap`, `SAI-04`) dựa trên hồ sơ/CV đã quét sạch.
- **Lộ trình học 4 tuần (`SAI-05`)**: Tạo kế hoạch học tập theo công việc mục tiêu hoặc định hướng nghề nghiệp; gồm kỹ năng ưu tiên, sản phẩm minh chứng và gợi ý cập nhật hồ sơ trung thực.
- **Phòng luyện phỏng vấn STAR (`SAI-09`)**: Sinh câu hỏi theo kỹ năng tuyển dụng và câu hỏi hành vi/động lực; lưu tiến độ, câu trả lời, chấm điểm cấu trúc STAR và lịch sử buổi tập.
- **Kết hợp hệ sinh thái công cụ AI sinh viên**: Liên kết chặt với trình chấm điểm CV 6 tiêu chí & xuất CV PDF chuẩn ATS tại `/cv.html` (`SAI-01`, `SP-13`) và công cụ viết câu kinh nghiệm / thư xin việc tại `/ai-tools.html` (`SAI-02`, `SAI-08`).
- **Quyền riêng tư AI**: Mặc định đánh giá bằng rubric nội bộ; nếu đã bật đồng ý AI ngoài và cấu hình `OPENAI_API_KEY`, câu trả lời có thể gửi tới mô hình sinh để góp ý sâu hơn và tự động quay về rubric nội bộ nếu dịch vụ lỗi.

## API

- `GET /api/sprint8/coach`
- `POST /api/sprint8/roadmap` với `jobId` tùy chọn
- `POST /api/sprint8/interviews` với `jobId` tùy chọn
- `GET /api/sprint8/interviews/:id`
- `POST /api/sprint8/interviews/:id/answer`
