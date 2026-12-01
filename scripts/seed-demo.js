'use strict';

// Additive, repeatable demo data. Existing users and records are preserved.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { scryptSync } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
const dbFile = path.join(dataDir, 'db.json');
const cvDir = path.join(dataDir, 'cv-files');
const seedTag = 'ketnoi-demo-v1';
const password = 'KetnoiDemo2026!';
const now = new Date();
const iso = days => new Date(now.getTime() + days * 86400000).toISOString();

const students = [
  { name: 'Nguyễn Minh Anh', email: 'student01@example.test', school: 'Đại học Bách khoa Hà Nội', major: 'Công nghệ thông tin', year: '2026', location: 'Hà Nội', skills: ['JavaScript', 'React', 'TypeScript', 'HTML', 'CSS'], role: 'Frontend Developer', project: 'Xây dựng trang thương mại điện tử bằng React, có tìm kiếm sản phẩm và giỏ hàng.' },
  { name: 'Trần Gia Bảo', email: 'student02@example.test', school: 'Đại học Kinh tế Quốc dân', major: 'Phân tích dữ liệu', year: '2026', location: 'Hà Nội', skills: ['SQL', 'Python', 'Excel', 'Power BI', 'Statistics'], role: 'Data Analyst', project: 'Phân tích dữ liệu bán hàng và thiết kế dashboard theo dõi doanh thu.' },
  { name: 'Lê Thảo Nhi', email: 'student03@example.test', school: 'Đại học Đà Nẵng', major: 'Thiết kế đồ họa', year: '2027', location: 'Đà Nẵng', skills: ['Figma', 'UX Research', 'Prototyping', 'Illustrator'], role: 'Product Designer', project: 'Thiết kế prototype ứng dụng đặt lịch, kiểm thử luồng với người dùng.' },
  { name: 'Phạm Quốc Huy', email: 'student04@example.test', school: 'Đại học Công nghệ TP.HCM', major: 'Kỹ thuật phần mềm', year: '2026', location: 'TP. Hồ Chí Minh', skills: ['Node.js', 'Express', 'PostgreSQL', 'REST API', 'Git'], role: 'Backend Developer', project: 'Phát triển REST API quản lý thư viện với Node.js và PostgreSQL.' },
  { name: 'Võ Khánh Linh', email: 'student05@example.test', school: 'Đại học Quốc gia TP.HCM', major: 'Trí tuệ nhân tạo', year: '2027', location: 'TP. Hồ Chí Minh', skills: ['Python', 'Machine Learning', 'Pandas', 'Scikit-learn'], role: 'AI Engineer', project: 'Huấn luyện mô hình phân loại văn bản và đánh giá bằng cross-validation.' },
  { name: 'Đặng Hoàng Nam', email: 'student06@example.test', school: 'Đại học FPT', major: 'An toàn thông tin', year: '2026', location: 'Hà Nội', skills: ['Linux', 'Python', 'Network Security', 'OWASP'], role: 'Security Analyst Intern', project: 'Thực hành rà soát bảo mật ứng dụng web trong môi trường lab.' },
  { name: 'Bùi Ngọc Mai', email: 'student07@example.test', school: 'Đại học Thương mại', major: 'Marketing', year: '2027', location: 'Hà Nội', skills: ['Content Marketing', 'SEO', 'Google Analytics', 'Canva'], role: 'Marketing Intern', project: 'Lập kế hoạch nội dung mạng xã hội và theo dõi chỉ số tương tác.' },
  { name: 'Ngô Đức Long', email: 'student08@example.test', school: 'Đại học Bách khoa TP.HCM', major: 'Kỹ thuật máy tính', year: '2026', location: 'TP. Hồ Chí Minh', skills: ['C++', 'Embedded C', 'Arduino', 'Linux'], role: 'Embedded Software Intern', project: 'Lập trình bộ đo nhiệt độ dùng vi điều khiển và hiển thị dữ liệu.' },
  { name: 'Phan Hà My', email: 'student09@example.test', school: 'Đại học Ngoại thương', major: 'Kinh doanh quốc tế', year: '2027', location: 'Hà Nội', skills: ['Excel', 'PowerPoint', 'Market Research', 'English'], role: 'Business Analyst Intern', project: 'Nghiên cứu thị trường và trình bày đề xuất mở rộng kênh bán hàng.' },
  { name: 'Đỗ Tuấn Kiệt', email: 'student10@example.test', school: 'Đại học Công nghệ - ĐHQGHN', major: 'Khoa học máy tính', year: '2026', location: 'Hà Nội', skills: ['Java', 'Spring Boot', 'MySQL', 'Git'], role: 'Java Developer Intern', project: 'Xây dựng dịch vụ quản lý đơn hàng bằng Spring Boot và MySQL.' },
  { name: 'Vũ Yến Nhi', email: 'student11@example.test', school: 'Đại học Kiến trúc TP.HCM', major: 'Thiết kế đồ họa', year: '2027', location: 'TP. Hồ Chí Minh', skills: ['Photoshop', 'Illustrator', 'Figma', 'Brand Design'], role: 'Graphic Designer Intern', project: 'Thiết kế bộ nhận diện thương hiệu và bộ ấn phẩm truyền thông.' },
  { name: 'Đinh Minh Khang', email: 'student12@example.test', school: 'Đại học Cần Thơ', major: 'Hệ thống thông tin', year: '2026', location: 'Cần Thơ', skills: ['SQL', 'Python', 'Tableau', 'Data Cleaning'], role: 'Business Intelligence Intern', project: 'Chuẩn hóa dữ liệu và tạo báo cáo trực quan cho cửa hàng bán lẻ.' },
  { name: 'Lý Thanh Trúc', email: 'student13@example.test', school: 'Đại học Sư phạm Kỹ thuật TP.HCM', major: 'Thương mại điện tử', year: '2027', location: 'TP. Hồ Chí Minh', skills: ['E-commerce', 'SEO', 'Excel', 'Customer Service'], role: 'E-commerce Intern', project: 'Tối ưu nội dung sản phẩm và theo dõi hiệu quả gian hàng trực tuyến.' },
  { name: 'Nguyễn Nhật Quang', email: 'student14@example.test', school: 'Đại học Bách khoa Đà Nẵng', major: 'Kỹ thuật phần mềm', year: '2026', location: 'Đà Nẵng', skills: ['Kotlin', 'Android', 'Firebase', 'REST API'], role: 'Android Developer Intern', project: 'Phát triển ứng dụng Android ghi chú có đồng bộ dữ liệu Firebase.' },
  { name: 'Trương Bảo Châu', email: 'student15@example.test', school: 'Đại học Khoa học Tự nhiên TP.HCM', major: 'Toán tin', year: '2027', location: 'TP. Hồ Chí Minh', skills: ['Python', 'Statistics', 'R', 'Machine Learning'], role: 'Data Science Intern', project: 'Phân tích dữ liệu khảo sát và thử nghiệm mô hình dự báo cơ bản.' },
];

const employers = [
  { name: 'Công ty TNHH Aurora Tech', slug: 'aurora-tech-demo', industry: 'Công nghệ thông tin', location: 'TP. Hồ Chí Minh', size: '11-50', title: 'Frontend Developer Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['JavaScript', 'React', 'HTML', 'CSS'], salaryMin: 4000000, salaryMax: 7000000, description: 'Tham gia xây dựng giao diện sản phẩm web cùng đội ngũ kỹ sư và thiết kế.', requirements: 'Biết JavaScript cơ bản, đã làm quen React và Git; chủ động học hỏi.', benefits: 'Mentor hướng dẫn, hỗ trợ phụ cấp và cơ hội trở thành nhân viên chính thức.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên năm 3, năm 4', headcount: 2 },
  { name: 'Công ty TNHH GreenMetrics', slug: 'greenmetrics-demo', industry: 'Phân tích dữ liệu', location: 'Hà Nội', size: '11-50', title: 'Data Analyst Intern', type: 'Thực tập', level: 'Intern', workMode: 'onsite', skills: ['SQL', 'Python', 'Excel', 'Power BI'], salaryMin: 3500000, salaryMax: 6000000, description: 'Hỗ trợ phân tích dữ liệu vận hành, làm sạch dữ liệu và xây dựng báo cáo.', requirements: 'Có kiến thức SQL, Excel; tư duy logic và cẩn thận với số liệu.', benefits: 'Được hướng dẫn nghiệp vụ, phụ cấp thực tập và xác nhận thực tập.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên khối kinh tế, dữ liệu hoặc CNTT', headcount: 1 },
  { name: 'Công ty Cổ phần Northstar Labs', slug: 'northstar-labs-demo', industry: 'Phần mềm', location: 'Toàn quốc', size: '51-200', title: 'Backend Node.js Developer', type: 'Toàn thời gian', level: 'Fresher', workMode: 'remote', skills: ['Node.js', 'Express', 'PostgreSQL', 'REST API'], salaryMin: 12000000, salaryMax: 18000000, description: 'Phát triển và duy trì dịch vụ backend cho nền tảng SaaS phục vụ khách hàng trong nước.', requirements: 'Nắm vững JavaScript, REST API và SQL; biết viết mã rõ ràng, có trách nhiệm.', benefits: 'Làm việc từ xa, ngân sách học tập và bảo hiểm theo chính sách công ty.', experience: '0-1 năm', target: 'Ứng viên mới tốt nghiệp', headcount: 2 },
  { name: 'Công ty TNHH Lumina Studio', slug: 'lumina-studio-demo', industry: 'Thiết kế sản phẩm số', location: 'Đà Nẵng', size: '11-50', title: 'UX/UI Product Design Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Figma', 'UX Research', 'Prototyping', 'UI Design'], salaryMin: 3000000, salaryMax: 5000000, description: 'Cùng nhóm sản phẩm nghiên cứu trải nghiệm và thiết kế giao diện ứng dụng.', requirements: 'Có portfolio cá nhân, sử dụng Figma và sẵn sàng tiếp nhận phản hồi.', benefits: 'Mentor thiết kế đồng hành, lịch làm việc linh hoạt và phụ cấp thực tập.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên thiết kế hoặc ngành liên quan', headcount: 1 },
  { name: 'Công ty TNHH Mekong AI', slug: 'mekong-ai-demo', industry: 'Trí tuệ nhân tạo', location: 'TP. Hồ Chí Minh', size: '11-50', title: 'AI/ML Engineer Fresher', type: 'Toàn thời gian', level: 'Fresher', workMode: 'onsite', skills: ['Python', 'Machine Learning', 'Pandas', 'Scikit-learn'], salaryMin: 10000000, salaryMax: 16000000, description: 'Tham gia thử nghiệm và triển khai các mô hình học máy cho sản phẩm dữ liệu.', requirements: 'Có nền tảng Python, kiến thức ML cơ bản và hiểu cách đánh giá mô hình.', benefits: 'Được làm việc với dữ liệu thực tế, đào tạo chuyên môn và lộ trình phát triển.', experience: '0-1 năm', target: 'Sinh viên mới tốt nghiệp ngành AI, CNTT, Toán tin', headcount: 2 },
  { name: 'Công ty TNHH BlueOak Security', slug: 'blueoak-security-demo', industry: 'An toàn thông tin', location: 'Hà Nội', size: '11-50', title: 'Security Analyst Intern', type: 'Thực tập', level: 'Intern', workMode: 'onsite', skills: ['Linux', 'Python', 'Network Security', 'OWASP'], salaryMin: 4000000, salaryMax: 6500000, description: 'Hỗ trợ đội bảo mật kiểm tra cấu hình và rà soát lỗ hổng trong môi trường thử nghiệm.', requirements: 'Có kiến thức mạng máy tính, Linux và tinh thần học hỏi về bảo mật ứng dụng.', benefits: 'Được mentoring, tham gia workshop bảo mật và nhận phụ cấp thực tập.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên an toàn thông tin hoặc CNTT', headcount: 1 },
  { name: 'Công ty Cổ phần Chạm Media', slug: 'cham-media-demo', industry: 'Truyền thông', location: 'Hà Nội', size: '11-50', title: 'Marketing Content Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Content Marketing', 'SEO', 'Google Analytics', 'Canva'], salaryMin: 3000000, salaryMax: 5500000, description: 'Sáng tạo nội dung đa kênh và hỗ trợ theo dõi hiệu quả chiến dịch marketing.', requirements: 'Viết rõ ràng, biết tìm hiểu từ khóa và có khả năng làm việc theo kế hoạch.', benefits: 'Được hướng dẫn bởi đội ngũ marketing và tham gia dự án thực tế.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên marketing, truyền thông', headcount: 2 },
  { name: 'Công ty TNHH Vina Embedded', slug: 'vina-embedded-demo', industry: 'Điện tử và thiết bị', location: 'TP. Hồ Chí Minh', size: '51-200', title: 'Embedded Software Intern', type: 'Thực tập', level: 'Intern', workMode: 'onsite', skills: ['C++', 'Embedded C', 'Arduino', 'Linux'], salaryMin: 4500000, salaryMax: 7000000, description: 'Tham gia phát triển firmware và kiểm thử các thiết bị IoT của công ty.', requirements: 'Biết C/C++, có kiến thức điện tử cơ bản và yêu thích hệ thống nhúng.', benefits: 'Có thiết bị thực hành, kỹ sư hướng dẫn và phụ cấp theo năng lực.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên điện tử, máy tính hoặc tự động hóa', headcount: 2 },
  { name: 'Công ty TNHH Horizon Consulting', slug: 'horizon-consulting-demo', industry: 'Tư vấn kinh doanh', location: 'Hà Nội', size: '11-50', title: 'Business Analyst Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Excel', 'PowerPoint', 'Market Research', 'English'], salaryMin: 4000000, salaryMax: 6500000, description: 'Hỗ trợ phân tích yêu cầu khách hàng, nghiên cứu thị trường và chuẩn bị báo cáo.', requirements: 'Thành thạo Excel cơ bản, giao tiếp tốt và có tư duy phân tích.', benefits: 'Đào tạo kỹ năng tư vấn, phụ cấp thực tập và cơ hội làm dự án đa ngành.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên kinh tế, kinh doanh quốc tế', headcount: 1 },
  { name: 'Công ty Cổ phần JavaWorks', slug: 'javaworks-demo', industry: 'Phần mềm', location: 'Hà Nội', size: '51-200', title: 'Java Developer Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Java', 'Spring Boot', 'MySQL', 'Git'], salaryMin: 5000000, salaryMax: 8000000, description: 'Phát triển API và chức năng backend cho nền tảng quản trị doanh nghiệp.', requirements: 'Nắm kiến thức Java cơ bản, SQL và cấu trúc dữ liệu.', benefits: 'Code review định kỳ, mentor kỹ thuật và lộ trình lên Fresher.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên năm cuối ngành CNTT', headcount: 3 },
  { name: 'Công ty TNHH Mây Creative', slug: 'may-creative-demo', industry: 'Thiết kế và truyền thông', location: 'TP. Hồ Chí Minh', size: '11-50', title: 'Graphic Designer Intern', type: 'Thực tập', level: 'Intern', workMode: 'onsite', skills: ['Photoshop', 'Illustrator', 'Figma', 'Brand Design'], salaryMin: 3000000, salaryMax: 5000000, description: 'Thiết kế ấn phẩm số, hỗ trợ phát triển nhận diện thương hiệu cho khách hàng.', requirements: 'Có portfolio, sử dụng thành thạo công cụ thiết kế và tiếp nhận góp ý tốt.', benefits: 'Môi trường sáng tạo, được hướng dẫn quy trình thiết kế chuyên nghiệp.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên thiết kế đồ họa', headcount: 1 },
  { name: 'Công ty TNHH Delta Insight', slug: 'delta-insight-demo', industry: 'Phân tích dữ liệu', location: 'Cần Thơ', size: '11-50', title: 'Business Intelligence Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['SQL', 'Python', 'Tableau', 'Data Cleaning'], salaryMin: 3500000, salaryMax: 6000000, description: 'Chuẩn hóa nguồn dữ liệu và xây dựng báo cáo hỗ trợ quyết định kinh doanh.', requirements: 'Biết SQL cơ bản, cẩn thận và quan tâm đến trực quan hóa dữ liệu.', benefits: 'Làm việc với dữ liệu thực, có mentor và lịch làm linh hoạt.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên hệ thống thông tin, phân tích dữ liệu', headcount: 1 },
  { name: 'Công ty Cổ phần Sông Việt Commerce', slug: 'song-viet-commerce-demo', industry: 'Thương mại điện tử', location: 'TP. Hồ Chí Minh', size: '51-200', title: 'E-commerce Operations Intern', type: 'Thực tập', level: 'Intern', workMode: 'onsite', skills: ['E-commerce', 'SEO', 'Excel', 'Customer Service'], salaryMin: 3500000, salaryMax: 5500000, description: 'Hỗ trợ vận hành gian hàng trực tuyến, cập nhật sản phẩm và theo dõi đơn hàng.', requirements: 'Sử dụng Excel tốt, giao tiếp cẩn thận và yêu thích thương mại điện tử.', benefits: 'Được tìm hiểu quy trình vận hành sàn và nhận phụ cấp thực tập.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên thương mại điện tử, kinh doanh', headcount: 2 },
  { name: 'Công ty TNHH Sunbeam Mobile', slug: 'sunbeam-mobile-demo', industry: 'Phần mềm di động', location: 'Đà Nẵng', size: '11-50', title: 'Android Developer Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Kotlin', 'Android', 'Firebase', 'REST API'], salaryMin: 4000000, salaryMax: 6500000, description: 'Tham gia phát triển ứng dụng Android và tích hợp dịch vụ backend.', requirements: 'Biết Kotlin hoặc Java, có ứng dụng cá nhân là lợi thế.', benefits: 'Mentor Android đồng hành, phụ cấp và thiết bị làm việc.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên kỹ thuật phần mềm', headcount: 2 },
  { name: 'Công ty TNHH Lotus Data Lab', slug: 'lotus-data-lab-demo', industry: 'Khoa học dữ liệu', location: 'TP. Hồ Chí Minh', size: '11-50', title: 'Data Science Intern', type: 'Thực tập', level: 'Intern', workMode: 'hybrid', skills: ['Python', 'Statistics', 'R', 'Machine Learning'], salaryMin: 4500000, salaryMax: 7000000, description: 'Hỗ trợ phân tích dữ liệu, xây dựng thử nghiệm và trình bày kết quả mô hình.', requirements: 'Có nền tảng xác suất thống kê và sử dụng Python hoặc R.', benefits: 'Được hướng dẫn nghiên cứu ứng dụng và tham gia seminar nội bộ.', experience: 'Không yêu cầu kinh nghiệm', target: 'Sinh viên toán tin, thống kê, khoa học dữ liệu', headcount: 2 },
];

function makePdf(lines) {
  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const text = ['BT', '/F1 11 Tf', '50 790 Td', ...lines.flatMap((line, i) => [i ? '0 -18 Td' : '', `(${esc(line)}) Tj`].filter(Boolean)), 'ET'].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(text, 'ascii')} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((obj, i) => { offsets.push(Buffer.byteLength(out, 'ascii')); out += `${i + 1} 0 obj\n${obj}\nendobj\n`; });
  const xref = Buffer.byteLength(out, 'ascii');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'ascii');
}

function hashPassword(value) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(value, salt, 64).toString('hex')}`;
}

const lastNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const middleNames = ['Minh', 'Quốc', 'Gia', 'Thanh', 'Hoàng', 'Ngọc', 'Phương', 'Thảo', 'Đức', 'Tuấn', 'Khánh', 'Hải'];
const firstNames = ['Anh', 'Bảo', 'Châu', 'Dũng', 'Giang', 'Hà', 'Hiếu', 'Huy', 'Khang', 'Khoa', 'Linh', 'Long', 'Mai', 'My', 'Nam', 'Ngân', 'Nhi', 'Phúc', 'Quang', 'Sơn', 'Tâm', 'Thư', 'Trang', 'Trúc', 'Uyên', 'Việt'];
const extraTracks = [
  { role: 'Frontend Developer Intern', major: 'Công nghệ thông tin', industry: 'Công nghệ thông tin', skills: ['JavaScript', 'React', 'TypeScript', 'HTML', 'CSS', 'Git'], project: 'Xây dựng ứng dụng quản lý công việc nhóm bằng React và TypeScript, tối ưu thời gian phản hồi giao diện.' },
  { role: 'Backend Node.js Intern', major: 'Kỹ thuật phần mềm', industry: 'Công nghệ thông tin', skills: ['Node.js', 'Express', 'PostgreSQL', 'REST API', 'Docker', 'Git'], project: 'Thiết kế hệ thống REST API đặt lịch phòng học tích hợp xác thực phiên và kiểm thử tự động.' },
  { role: 'Data Analyst Intern', major: 'Phân tích dữ liệu', industry: 'Tài chính - Ngân hàng', skills: ['SQL', 'Python', 'Excel', 'Power BI', 'Phân tích dữ liệu'], project: 'Làm sạch 50.000 dòng dữ liệu giao dịch giả lập và thiết kế dashboard theo dõi KPI tuần.' },
  { role: 'UI/UX Product Design Intern', major: 'Thiết kế', industry: 'Thiết kế', skills: ['Figma', 'UX Research', 'HTML', 'CSS', 'Giao tiếp'], project: 'Nghiên cứu hành vi người dùng và xây dựng design system 24 component trên Figma.' },
  { role: 'AI/ML Engineer Intern', major: 'Trí tuệ nhân tạo', industry: 'Công nghệ thông tin', skills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Git'], project: 'Thực nghiệm phân loại phản hồi tiếng Việt và đối sánh độ chính xác với baseline TF-IDF.' },
  { role: 'QA Automation Intern', major: 'Kỹ thuật phần mềm', industry: 'Công nghệ thông tin', skills: ['JavaScript', 'Playwright', 'SQL', 'Git', 'REST API'], project: 'Viết bộ kiểm thử tích hợp tự động cho luồng đăng nhập, giỏ hàng và thanh toán.' },
  { role: 'Java Backend Intern', major: 'Khoa học máy tính', industry: 'Công nghệ thông tin', skills: ['Java', 'Spring Boot', 'MySQL', 'REST API', 'Git'], project: 'Phát triển phân hệ quản lý kho và đơn hàng sử dụng Spring Boot và MySQL.' },
  { role: 'Mobile Flutter Intern', major: 'Công nghệ thông tin', industry: 'Công nghệ thông tin', skills: ['Flutter', 'Kotlin', 'Android', 'Firebase', 'REST API'], project: 'Xây dựng ứng dụng theo dõi lịch học đa nền tảng đồng bộ thông báo qua Firebase.' },
  { role: 'Digital Marketing Intern', major: 'Marketing', industry: 'Marketing', skills: ['SEO', 'Excel', 'Photoshop', 'Market Research', 'Giao tiếp'], project: 'Triển khai kế hoạch nội dung SEO cho dự án sinh viên, tăng lượng truy cập tự nhiên.' },
  { role: 'Business Analyst Intern', major: 'Hệ thống thông tin quản lý', industry: 'Kinh doanh', skills: ['SQL', 'Excel', 'Market Research', 'English', 'Giao tiếp'], project: 'Đặc tả tài liệu SRS, sơ đồ quy trình nghiệp vụ và wireframe cho hệ thống quản lý CLB.' }
];
const extraSchools = [
  'Đại học Bách khoa Hà Nội', 'Đại học Công nghệ - ĐHQGHN', 'Đại học Kinh tế Quốc dân',
  'Đại học Bách khoa TP.HCM', 'Đại học FPT', 'Đại học Khoa học Tự nhiên TP.HCM',
  'Đại học Đà Nẵng', 'Đại học Cần Thơ', 'Đại học Ngoại thương', 'Đại học Thương mại'
];
const extraLocations = ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ', 'Hà Nội', 'TP. Hồ Chí Minh'];
for (let idx = 16; idx <= 105; idx++) {
  const track = extraTracks[(idx - 16) % extraTracks.length];
  const name = `${lastNames[idx % lastNames.length]} ${middleNames[(idx * 3) % middleNames.length]} ${firstNames[(idx * 5) % firstNames.length]}`;
  students.push({
    name,
    email: `student${String(idx).padStart(2, '0')}@example.test`,
    school: extraSchools[idx % extraSchools.length],
    major: track.major,
    industry: track.industry,
    year: String(2026 + (idx % 3)),
    gpa: (3.05 + ((idx * 7) % 85) / 100).toFixed(2),
    location: extraLocations[idx % extraLocations.length],
    skills: track.skills,
    role: track.role,
    project: track.project,
    visibility: idx % 5 === 0 ? 'private' : 'public',
    withPdfCv: false
  });
}

const extraJobTemplates = [
  ['Frontend TypeScript Developer', 'Thực tập', 'Intern', 'Kết hợp', 4500000, 7500000, ['TypeScript', 'React', 'HTML', 'CSS']],
  ['Full-stack JavaScript Fresher', 'Toàn thời gian', 'Fresher', 'Kết hợp', 12000000, 18000000, ['React', 'Node.js', 'PostgreSQL', 'Git']],
  ['QA/QC Tester Intern', 'Thực tập', 'Intern', 'Tại văn phòng', 3500000, 6000000, ['Playwright', 'SQL', 'REST API', 'Git']],
  ['DevOps & Cloud Intern', 'Thực tập', 'Intern', 'Từ xa', 4500000, 8000000, ['Linux', 'Docker', 'AWS', 'Git']],
  ['Product Business Analyst', 'Toàn thời gian', 'Fresher', 'Kết hợp', 11000000, 17000000, ['SQL', 'Excel', 'Market Research', 'English']],
  ['Mobile Flutter Developer', 'Toàn thời gian', 'Fresher', 'Từ xa', 12000000, 19000000, ['Flutter', 'Firebase', 'REST API', 'Git']],
  ['SEO & Content Growth Intern', 'Thực tập', 'Intern', 'Kết hợp', 3500000, 6000000, ['SEO', 'Market Research', 'Excel', 'Giao tiếp']],
  ['Data Engineering Intern', 'Thực tập', 'Intern', 'Tại văn phòng', 5000000, 8000000, ['Python', 'SQL', 'PostgreSQL', 'Docker']]
];

function slugify(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

function main() {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = fs.existsSync(dbFile)
    ? JSON.parse(fs.readFileSync(dbFile, 'utf8'))
    : { users: [], sessions: [], consents: [], audit: [], companies: [], jobs: [], resumes: [] };
  for (const key of ['users', 'companies', 'jobs', 'resumes', 'consents']) if (!Array.isArray(db[key])) db[key] = [];
  fs.mkdirSync(cvDir, { recursive: true });
  let addedUsers = 0, addedCompanies = 0, addedJobs = 0, addedCvs = 0;
  const studentUsers = [];
  for (const [i, sample] of students.entries()) {
    let user = db.users.find(u => u.email === sample.email);
    if (!user) {
      user = { id: crypto.randomUUID(), email: sample.email, name: sample.name, role: 'student', passwordHash: hashPassword(password), verified: true, demoSeed: seedTag,
        profile: { fullName: sample.name, phone: `090${String(i + 1).padStart(7, '0')}`, industry: sample.industry || 'Công nghệ thông tin', school: sample.school, major: sample.major, gradYear: sample.year, gpa: sample.gpa || '3.45', location: sample.location, bio: `Sinh viên định hướng ${sample.role}, chủ động rèn luyện kỹ năng qua dự án thực tế và sẵn sàng học hỏi.`, desiredRoles: [sample.role], jobTypes: ['Thực tập', 'Toàn thời gian'], skills: sample.skills, experiences: [`Thực tập / Đồ án ${sample.role} tại ${sample.school}`], projects: [`Dự án ${sample.role}: ${sample.project}`], languages: ['Tiếng Việt — Bản ngữ', 'Tiếng Anh — Trung cấp (TOEIC 650+)'], visibility: sample.visibility || 'public', education: [`${sample.school} — ${sample.major} (Tốt nghiệp ${sample.year})`], certifications: [], activities: [], externalLinks: [], onboardingCompleted: true, updatedAt: iso(0) }, createdAt: iso(-2) };
      db.users.push(user); db.consents.push({ id: crypto.randomUUID(), userId: user.id, purpose: 'account_profile', granted: true, version: '1.0', at: iso(0), demoSeed: seedTag }); addedUsers++;
    }
    studentUsers.push({ user, sample, i });
  }
  const seededCompanies = [];
  for (const [i, sample] of employers.entries()) {
    const employerEmail = `employer${String(i + 1).padStart(2, '0')}@example.test`;
    let user = db.users.find(u => u.email === employerEmail || u.email === `employer0${i + 1}@example.test`);
    if (user && user.email !== employerEmail) user.email = employerEmail;
    if (!user) {
      user = { id: crypto.randomUUID(), email: employerEmail, name: sample.name, role: 'employer', passwordHash: hashPassword(password), verified: true, demoSeed: seedTag, profile: { fullName: sample.name, phone: `09100000${String(i + 1).padStart(2, '0')}`, location: sample.location, bio: `Đại diện tuyển dụng tại ${sample.name}.` }, createdAt: iso(-2) };
      db.users.push(user); addedUsers++;
    }
    let company = db.companies.find(c => c.slug === sample.slug || c.ownerId === user.id);
    if (!company) {
      company = { id: crypto.randomUUID(), ownerId: user.id, name: sample.name, slug: sample.slug, website: 'https://example.test', description: `${sample.name} là doanh nghiệp mẫu trong lĩnh vực ${sample.industry}, tạo dữ liệu demo cho sinh viên tìm hiểu cơ hội nghề nghiệp.`, industry: sample.industry, location: sample.location, size: sample.size, branches: [sample.location], culture: 'Cởi mở, học hỏi và hợp tác.', benefits: ['Đào tạo chuyên môn', 'Môi trường thân thiện'], socials: [], mediaUrls: [], verificationStatus: 'verified', updatedAt: iso(0), createdAt: iso(-2), demoSeed: seedTag };
      db.companies.push(company); addedCompanies++;
    }
    seededCompanies.push({ company, user, sample });
    if (!db.jobs.some(j => j.demoSeed === seedTag && j.companyId === company.id && j.title === sample.title)) {
      const publishedAt = iso(-i);
      const modeMap = { hybrid: 'Kết hợp', onsite: 'Tại văn phòng', remote: 'Từ xa' };
      db.jobs.push({ id: crypto.randomUUID(), ownerId: user.id, companyId: company.id, slug: slugify(`${sample.title}-${company.name}`), title: sample.title, description: sample.description, requirements: sample.requirements, benefits: sample.benefits, recruitmentProcess: 'Nộp hồ sơ → Phỏng vấn chuyên môn → Trao đổi kết quả.', industry: sample.industry, location: sample.location, type: sample.type, level: sample.level, experience: sample.experience, target: sample.target, headcount: sample.headcount, workMode: modeMap[sample.workMode] || sample.workMode, salaryMin: sample.salaryMin, salaryMax: sample.salaryMax, skillCriteria: sample.skills.map((skill, idx) => ({ skill, importance: idx < 2 ? 'required' : 'preferred', weight: idx < 2 ? 30 : 20 })), skills: sample.skills, criteriaWeights: { skills: 60, education: 15, experience: 15, languages: 5, projects: 5 }, languages: 'Tiếng Việt; ưu tiên tiếng Anh đọc hiểu', status: 'published', publishedAt, expiresAt: iso(60), createdAt: publishedAt, updatedAt: iso(0), demoSeed: seedTag });
      addedJobs++;
    }
  }
  let jobCursor = 0;
  while (db.jobs.filter(j => j.status === 'published').length < 52 && jobCursor < 60) {
    const { company, user, sample } = seededCompanies[jobCursor % seededCompanies.length];
    const tpl = extraJobTemplates[jobCursor % extraJobTemplates.length];
    const [baseTitle, type, level, workMode, salaryMin, salaryMax, skills] = tpl;
    const title = `${baseTitle} — Đợt ${(Math.floor(jobCursor / extraJobTemplates.length) + 1)}`;
    jobCursor++;
    if (db.jobs.some(j => j.companyId === company.id && j.title === title)) continue;
    const publishedAt = iso(-(jobCursor % 14));
    db.jobs.push({
      id: crypto.randomUUID(), ownerId: user.id, companyId: company.id, slug: slugify(`${title}-${company.name}`), title,
      description: `Tham gia phát triển sản phẩm thực tế tại ${company.name}, phối hợp chặt chẽ cùng mentor kỹ thuật và nhóm sản phẩm.`,
      requirements: `Nắm vững nền tảng ${skills.slice(0, 2).join(', ')}; chủ động học hỏi và sử dụng Git trong làm việc nhóm.`,
      benefits: 'Phụ cấp cạnh tranh, lộ trình đánh giá lên chính thức rõ ràng và hỗ trợ xác nhận thực tập.',
      recruitmentProcess: 'Sàng lọc CV → Bài tập ngắn / Phỏng vấn kỹ thuật → Đề nghị nhận việc.',
      industry: sample.industry, location: sample.location, type, level,
      experience: level === 'Intern' ? 'Không yêu cầu kinh nghiệm' : '0–1 năm',
      target: 'Sinh viên năm 3–4 hoặc mới tốt nghiệp', headcount: 2, workMode, salaryMin, salaryMax,
      skillCriteria: skills.map((skill, idx) => ({ skill, importance: idx < 2 ? 'required' : 'preferred', weight: idx < 2 ? 30 : 20 })),
      skills, criteriaWeights: { skills: 60, education: 15, experience: 15, languages: 5, projects: 5 },
      languages: ['Tiếng Việt', 'Tiếng Anh đọc hiểu'], status: 'published', publishedAt, expiresAt: iso(60), createdAt: publishedAt, updatedAt: iso(0), demoSeed: seedTag
    });
    addedJobs++;
  }
  let admin = db.users.find(user => user.email === 'admin01@example.test');
  if (!admin) {
    admin = { id: crypto.randomUUID(), email: 'admin01@example.test', name: 'Quản trị viên Ketnoi', role: 'admin', passwordHash: hashPassword(password), verified: true, demoSeed: seedTag, profile: { fullName: 'Quản trị viên Ketnoi', onboardingCompleted: true }, createdAt: iso(-1) };
    db.users.push(admin); db.consents.push({ id: crypto.randomUUID(), userId: admin.id, purpose: 'account_profile', granted: true, version: '1.0', at: iso(0), demoSeed: seedTag }); addedUsers++;
  }
  for (const { user, sample, i } of studentUsers) {
    if (sample.withPdfCv === false) continue;
    if (db.resumes.some(cv => cv.userId === user.id && cv.demoSeed === seedTag)) continue;
    const lines = [`RESUME - ${sample.name}`, sample.email, `Location: ${sample.location}`, `Education: ${sample.school} - ${sample.major} (${sample.year})`, `Target role: ${sample.role}`, `Skills: ${sample.skills.join(', ')}`, `Project: ${sample.project}`, 'Experience: Student project and coursework', 'Language: Vietnamese (native), English (intermediate)'];
    const bytes = makePdf(lines); const storageName = `${crypto.randomUUID()}.pdf`;
    fs.writeFileSync(path.join(cvDir, storageName), bytes, { flag: 'wx', mode: 0o600 });
    const fields = {};
    for (const [key, value] of Object.entries({ fullName: sample.name, email: sample.email, phone: user.profile.phone, skills: sample.skills, education: [`${sample.school} — ${sample.major} (${sample.year})`], experiences: [`${sample.role} — ${sample.project}`] })) fields[key] = { value, confidence: 1, source: 'CV mẫu' };
    db.resumes.push({ id: crypto.randomUUID(), userId: user.id, originalName: `CV_${String(i + 1).padStart(2, '0')}_${sample.name.replace(/\s+/g, '_')}.pdf`, mimeType: 'application/pdf', bytes: bytes.length, storageName, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), scanStatus: 'clean', status: 'confirmed', attempts: 1, isDefault: !db.resumes.some(cv => cv.userId === user.id && cv.isDefault), createdAt: iso(0), updatedAt: iso(0), parseResult: { fields, confidence: 1 }, extractedText: lines.join('\n'), demoSeed: seedTag });
    addedCvs++;
  }
  const temp = `${dbFile}.${process.pid}.tmp`;
  const payload = `${JSON.stringify(db, null, 2)}\n`;
  fs.writeFileSync(temp, payload, { mode: 0o600 });
  try { fs.renameSync(temp, dbFile); } catch { fs.writeFileSync(dbFile, payload, { mode: 0o600 }); try { fs.unlinkSync(temp); } catch {} }
  const totalStudents = db.users.filter(u => u.role === 'student' && !u.deletedAt).length;
  const totalJobs = db.jobs.filter(j => j.status === 'published').length;
  console.log(`Đã thêm ${addedUsers} tài khoản, ${addedCompanies} doanh nghiệp, ${addedJobs} tin tuyển dụng và ${addedCvs} CV mẫu.`);
  console.log(`Tổng cộng hiện có: ${totalStudents} hồ sơ sinh viên (yêu cầu >= 100) và ${totalJobs} tin đang đăng (yêu cầu >= 50).`);
  console.log(`Tài khoản demo đều dùng mật khẩu: ${password}`);
  console.log('Sinh viên: student01@example.test đến student105@example.test; nhà tuyển dụng: employer01@example.test đến employer15@example.test; admin: admin01@example.test.');
}

main();
