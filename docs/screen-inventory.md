# Bảng Kiểm kê Màn hình Hệ thống — CalculusLab (`screen-inventory.md`)

> **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122` — `BTL-01`)  
> **Tổng số màn hình:** **27 màn hình** (18 màn hình chức năng theo 4 vai trò + 9 màn hình dùng chung)  
> **Nguyên tắc minh chứng:** Mọi màn hình đều dùng tên tệp tiếng Anh `kebab-case`, đáp ứng Responsive (`390px → 1440px`), hỗ trợ Sáng/Tối WCAG AA, CRUD mềm và kiểm thử trạng thái `?state=loading`, `?state=empty`, `?state=error`.

| STT | Mã màn | Tệp HTML | Vai trò | Chức năng & Thao tác CRUD mềm | Trạng thái UI bao phủ | Phụ trách | Mã Video OBS dự kiến |
| :---: | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | `G-01` | `index.html` | Khách | Trang chủ Long-scroll, đồ thị Canvas Hero trực tiếp, khóa học & gallery nổi bật (`R`) | Loading, Empty, Error, Completed | SV1 (Cường) | `SV1-01-index.mp4` |
| 2 | `G-02` | `pages/courses.html` | Khách | Tìm kiếm, lọc học kỳ/trạng thái, xem Modal Syllabus, đăng ký học phần (`R/C`) | Loading, Empty, Error, Active, Archived, Toast | SV1 (Cường) | `SV1-02-courses.mp4` |
| 3 | `G-03` | `pages/gallery.html` | Khách | Gallery đồ thị 2D/3D, thu phóng, tooltip `(x, f(x))`, giới hạn 3 lượt Khách (`R`) | Loading, Empty, Error, Modal Limit | SV1 (Cường) | `SV1-03-gallery.mp4` |
| 4 | `S-01` | `pages/student-dashboard.html` | Sinh viên | 4 KPI tiến độ, biểu đồ Chart.js, lộ trình chương, cảnh báo học tập từ GV (`R`) | Loading, Empty, Error, Warning, Completed | SV1 (Cường) | `SV1-04-student-dashboard.mp4` |
| 5 | `S-02` | `pages/lesson-view.html` | Sinh viên | Lý thuyết KaTeX, thanh trượt `x₀, Δx, a, b, n`, đánh dấu hoàn thành, ghi chú (`R/U`) | Loading, Completed, Pending, Toast, Error | SV1 (Cường) | `SV1-05-lesson-view.mp4` |
| 6 | `S-03` | `pages/practice.html` | Sinh viên | Lời giải từng bước Tiến/Lùi (ẩn đáp án cuối), trắc nghiệm & nộp bài cho GV (`R/C/U`) | Loading, Empty, Disabled, Pending, Toast | SV1 (Cường) | `SV1-06-practice.mp4` |
| 7 | `S-04` | `pages/exam-taking.html` | Sinh viên | Phòng thi bấm giờ, giám sát chuyển tab, nộp bài chấm điểm ngay & giải thích (`R/C`) | Active, Cancelled/Disabled, Completed, Warning | SV1 (Cường) | `SV1-07-exam-taking.mp4` |
| 8 | `S-05` | `pages/my-progress.html` | Sinh viên | Bảng điểm, biểu đồ lịch sử & radar chuyên đề, xem nhận xét chi tiết của GV (`R`) | Loading, Empty, Error, Pending, Completed | SV1 (Cường) | `SV1-08-my-progress.mp4` |
| 9 | `S-06` | `pages/flashcards.html` | Sinh viên | Thẻ công thức 2 mặt lật 3D, đánh dấu Đã thuộc/Cần ôn, Mini Quiz cuối kỳ (`R/U`) | Empty, Completed, Warning, Toast | SV1 (Cường) | `SV1-09-flashcards.mp4` |
| 10 | `L-01` | `pages/teacher-dashboard.html` | Giảng viên | KPI lớp học, biểu đồ điểm chương, danh sách SV cảnh báo, bài nộp mới (`R`) | Loading, Empty, Error, Pending, Completed | SV2 (Tuấn Anh) | `SV2-01-teacher-dashboard.mp4` |
| 11 | `L-02` | `pages/lesson-editor.html` | Giảng viên | Tạo/Sửa/Lưu trữ mềm bài giảng, xem trước đồ thị Canvas & KaTeX trực tiếp (`C/R/U/Soft-D`) | Pending, Completed, Rejected (+lý do), Archived | SV2 (Tuấn Anh) | `SV2-02-lesson-editor.mp4` |
| 12 | `L-03` | `pages/assignment-manager.html` | Giảng viên | Phát hành bài tập tuần & đề kiểm tra từ ngân hàng câu hỏi, Đóng/Hủy mềm (`C/R/U/Soft-D`) | Active, Closed, Cancelled, Confirm Modal | SV2 (Tuấn Anh) | `SV2-03-assignment-manager.mp4` |
| 13 | `L-04` | `pages/grading.html` | Giảng viên | Chấm điểm bài tự luận, viết nhận xét & bật cờ cảnh báo SV yếu đồng bộ chéo (`R/U`) | Loading, Empty, Error, Pending, Completed, Toast | SV2 (Tuấn Anh) | `SV2-04-grading.mp4` |
| 14 | `L-05` | `pages/class-stats.html` | Giảng viên | Biểu đồ phổ điểm lớp, tỷ lệ làm đúng từng câu hỏi & bảng theo dõi học vụ (`R`) | Loading, Empty, Error, Completed, Warning | SV2 (Tuấn Anh) | `SV2-05-class-stats.mp4` |
| 15 | `L-06` | `pages/question-bank.html` | Giảng viên | Thêm câu hỏi mới có validation, lọc độ khó/loại câu, Lưu trữ/Khôi phục mềm (`C/R/U/Soft-D`) | Loading, Empty, Error, Active, Archived, Toast | SV2 (Tuấn Anh) | `SV2-06-question-bank.mp4` |
| 16 | `A-01` | `pages/admin-dashboard.html` | Quản trị | KPI toàn hệ thống, biểu đồ quy mô, bảng Audit Logs (CSV/JSON/In) & cấu hình (`R/U`) | Loading, Empty, Error, Completed, Pending, Rejected | SV3 (Trà My) | `SV3-01-admin-dashboard.mp4` |
| 17 | `A-02` | `pages/admin-users.html` | Quản trị | Cấp tài khoản, phân trang & sắp xếp, đổi Bảng/Thẻ, duyệt/từ chối GV, đổi Role, khóa mềm (`C/R/U/Soft-D`) | Loading, Empty, Error, Active, Pending, Rejected, Disabled | SV3 (Trà My) | `SV3-02-admin-users.mp4` |
| 18 | `A-03` | `pages/admin-courses.html` | Quản trị | Tạo/Sửa/Lưu trữ khóa học, sắp xếp/sửa/lưu trữ Chương, duyệt/từ chối bài giảng GV (`C/R/U/Soft-D`) | Loading, Empty, Error, Active, Archived, Pending, Completed, Rejected | SV3 (Trà My) | `SV3-03-admin-courses.mp4` |
| 19 | `SH-01` | `pages/login.html` | Dùng chung | Đăng nhập Email/Password + Chọn nhanh 4 tài khoản Demo 1-Click | Validation Error, Disabled/Pending Block, Toast | SV3 (Trà My) | `SV3-04-login.mp4` |
| 20 | `SH-02` | `pages/register.html` | Dùng chung | Đăng ký Sinh viên (kích hoạt ngay) hoặc Giảng viên (chuyển sang Chờ duyệt) | Active, Pending, Validation Error, Toast | SV3 (Trà My) | `SV3-05-register.mp4` |
| 21 | `SH-03` | `pages/forgot-password.html` | Dùng chung | Khôi phục mật khẩu 3 bước hoạt động thật: Email → OTP 6 số → Mật khẩu mới | Step Progress, Validation Error, Toast Success | SV3 (Trà My) | `SV3-06-forgot-password.mp4` |
| 22 | `SH-04` | `pages/profile.html` | Dùng chung | Xem định danh học vụ, Avatar Studio (Upload/SVG/Initials), Khung viền & cập nhật hồ sơ (`R/U`) | Loading, Error, Active, Validation, Toast | SV3 (Trà My) | `SV3-07-profile.mp4` |
| 23 | `SH-05` | `pages/settings.html` | Dùng chung | Toggle Switch thật (Dark Mode, thông báo, lưu nháp), Kho giao diện XP, Gemini Key phiên & Reset `db.json` (`R/U`) | Loading, Error, Toggle On/Off, Confirm Modal, Toast | SV3 (Trà My) | `SV3-08-settings.mp4` |
| 24 | `SH-06` | `pages/notifications.html` | Dùng chung | Lọc Tất cả/Chưa đọc, đánh dấu đã đọc toàn bộ và lưu trữ mềm thông báo (`R/U/Soft-D`) | Loading, Empty, Error, Unread, Archived | SV3 (Trà My) | `SV3-09-notifications.mp4` |
| 25 | `SH-07` | `pages/403.html` | Dùng chung | Cảnh báo chặn truy cập trái vai trò RBAC kèm lối tắt đổi tài khoản Demo | Forbidden 403 | SV3 (Trà My) | `SV3-10-403-404.mp4` |
| 26 | `SH-08` | `pages/404.html` | Dùng chung | Trang báo đường dẫn không tồn tại kèm điều hướng quay về an toàn | Not Found 404 | SV3 (Trà My) | `SV3-10-403-404.mp4` |
| 27 | `SH-09` | `pages/xp-shop.html` | Dùng chung | Cửa hàng Đổi thưởng XP (Khung viền, Bảng màu, Nền/Card Skin, Danh hiệu & Pháo giấy) + Xem thử 5s (`R/U`) | Loading, Locked, Confirm Modal, Equipped, Toast | SV1 / SV3 | `SV1-10-xp-shop.mp4` |

---

## Tóm tắt Phân bổ Số lượng Màn hình
- **SV1 (Nguyễn Mạnh Cường):** 9 màn hình chính (`G-01..G-03`, `S-01..S-06`) + đồng phụ trách `SH-09` (`xp-shop.html`).
- **SV2 (Doãn Tuấn Anh):** 6 màn hình Giảng viên (`L-01..L-06`).
- **SV3 (Từ Thị Trà My):** 3 màn hình Quản trị viên (`A-01..A-03`) + 8 màn hình dùng chung (`SH-01..SH-08`).
