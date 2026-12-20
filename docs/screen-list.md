# Danh mục Kiểm kê 27 Màn hình Hệ thống CalculusLab (`screen-list.md`)

> Đồng bộ 100% với [screen-inventory.md](screen-inventory.md) (18 màn hình chức năng theo 4 vai trò + 9 màn hình dùng chung).

| STT | Mã màn | Tệp HTML | Vai trò | Chức năng & Thao tác CRUD mềm | Trạng thái UI bao phủ | Phụ trách |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `G-01` | `index.html` | Khách | Trang chủ Long-scroll, đồ thị Canvas Hero trực tiếp, khóa học & gallery nổi bật | Loading, Empty, Error, Completed | SV1 |
| 2 | `G-02` | `pages/courses.html` | Khách | Tìm kiếm, lọc học kỳ/trạng thái, xem Modal Syllabus, Form đăng ký học phần | Loading, Empty, Error, Active, Archived, Toast | SV1 |
| 3 | `G-03` | `pages/gallery.html` | Khách | Gallery đồ thị 2D/3D, thu phóng, tooltip `(x, f(x))`, giới hạn 3 lượt Khách | Loading, Empty, Error, Modal Limit | SV1 |
| 4 | `S-01` | `pages/student-dashboard.html` | Sinh viên | 4 KPI tiến độ, biểu đồ Chart.js, lộ trình chương, cảnh báo học tập từ GV | Loading, Empty, Error, Warning, Completed | SV1 |
| 5 | `S-02` | `pages/lesson-view.html` | Sinh viên | Lý thuyết KaTeX, thanh trượt `x₀, Δx, a, b, n`, đánh dấu hoàn thành, ghi chú | Completed, Pending, Toast, Error | SV1 |
| 6 | `S-03` | `pages/practice.html` | Sinh viên | Lời giải từng bước Tiến/Lùi (ẩn đáp án cuối), trắc nghiệm & nộp bài cho GV | Loading, Empty, Disabled, Pending, Toast | SV1 |
| 7 | `S-04` | `pages/exam-taking.html` | Sinh viên | Phòng thi bấm giờ, giám sát chuyển tab, nộp bài chấm điểm ngay & giải thích | Active, Cancelled/Disabled, Completed, Warning | SV1 |
| 8 | `S-05` | `pages/my-progress.html` | Sinh viên | Bảng điểm, biểu đồ lịch sử & radar chuyên đề, xem nhận xét chi tiết của GV | Loading, Empty, Pending, Completed | SV1 |
| 9 | `S-06` | `pages/flashcards.html` | Sinh viên | Thẻ công thức 2 mặt lật 3D, đánh dấu Đã thuộc/Cần ôn, Mini Quiz cuối kỳ | Empty, Completed, Warning, Toast | SV1 |
| 10 | `L-01` | `pages/teacher-dashboard.html` | Giảng viên | KPI lớp học, biểu đồ điểm chương, danh sách SV cảnh báo, bài nộp mới | Loading, Empty, Pending, Completed | SV2 |
| 11 | `L-02` | `pages/lesson-editor.html` | Giảng viên | Tạo/Sửa/Lưu trữ mềm bài giảng, xem trước đồ thị Canvas & KaTeX trực tiếp | Pending, Completed, Rejected (+lý do), Archived | SV2 |
| 12 | `L-03` | `pages/assignment-manager.html` | Giảng viên | Phát hành bài tập tuần & đề kiểm tra từ ngân hàng câu hỏi, Đóng/Hủy mềm | Active, Closed, Cancelled, Confirm Modal | SV2 |
| 13 | `L-04` | `pages/grading.html` | Giảng viên | Chấm điểm bài tự luận, viết nhận xét & bật cờ cảnh báo SV yếu đồng bộ chéo | Loading, Empty, Pending, Completed, Toast | SV2 |
| 14 | `L-05` | `pages/class-stats.html` | Giảng viên | Biểu đồ phổ điểm lớp, tỷ lệ làm đúng từng câu hỏi & bảng theo dõi học vụ | Loading, Completed, Rejected/Warning, Disabled | SV2 |
| 15 | `L-06` | `pages/question-bank.html` | Giảng viên | Thêm câu hỏi mới có validation, lọc độ khó/loại câu, Lưu trữ/Khôi phục mềm | Loading, Empty, Active, Archived, Toast | SV2 |
| 16 | `A-01` | `pages/admin-dashboard.html` | Quản trị | KPI toàn hệ thống, biểu đồ quy mô, bảng Audit Logs & công tắc cấu hình | Loading, Completed, Pending, Rejected | SV3 |
| 17 | `A-02` | `pages/admin-users.html` | Quản trị | Cấp tài khoản, chuyển đổi Bảng/Thẻ, duyệt/từ chối GV kèm lý do, đổi Role, khóa mềm | Active, Pending, Rejected (+lý do), Disabled | SV3 |
| 18 | `A-03` | `pages/admin-courses.html` | Quản trị | Tạo/Lưu trữ khóa học, sắp xếp thứ tự Chương, duyệt/từ chối bài giảng của GV | Active, Archived, Pending, Completed, Rejected | SV3 |
| 19 | `SH-01` | `pages/login.html` | Dùng chung | Đăng nhập Email/Password + Chọn nhanh 4 tài khoản Demo 1-Click | Validation Error, Disabled/Pending Block, Toast | SV3 |
| 20 | `SH-02` | `pages/register.html` | Dùng chung | Đăng ký Sinh viên (kích hoạt ngay) hoặc Giảng viên (chuyển sang Chờ duyệt) | Active, Pending, Validation Error | SV3 |
| 21 | `SH-03` | `pages/forgot-password.html` | Dùng chung | Khôi phục mật khẩu 3 bước hoạt động thật: Email → OTP 6 số → Mật khẩu mới | Step Progress, Error, Toast Success | SV3 |
| 22 | `SH-04` | `pages/profile.html` | Dùng chung | Xem định danh học vụ, chuỗi Streak/XP và cập nhật thông tin hồ sơ | Active, Validation, Toast | SV3 |
| 23 | `SH-05` | `pages/settings.html` | Dùng chung | Công tắc Toggle Switch thật (Dark Mode, thông báo, lưu nháp) & Reset `db.json` | Toggle On/Off, Confirm Modal, Toast | SV3 |
| 24 | `SH-06` | `pages/notifications.html` | Dùng chung | Lọc Tất cả/Chưa đọc, đánh dấu đã đọc toàn bộ và lưu trữ mềm thông báo | Empty, Unread, Archived | SV3 |
| 25 | `SH-07` | `pages/403.html` | Dùng chung | Cảnh báo chặn truy cập trái vai trò RBAC kèm lối tắt đổi tài khoản Demo | Forbidden 403 | SV3 |
| 26 | `SH-08` | `pages/404.html` | Dùng chung | Trang báo đường dẫn không tồn tại kèm điều hướng quay về an toàn | Not Found 404 | SV3 |
| 27 | `SH-09` | `pages/xp-shop.html` | Dùng chung | Cửa hàng Đổi thưởng XP (6 Khung viền, 5 Bảng màu, 4 Nền/Card Skin, 4 Danh hiệu & Pháo giấy) + Xem thử 5s | Loading, Locked, Confirm Modal, Equipped, Toast | SV1 / SV3 |
