# Bảng Phân công Nhiệm vụ Nhóm (`team-assignment.md`)

## Thông tin Nhóm thực hiện — Học phần CSE122 (BTL-01)

- **Tên đề tài:** CalculusLab — Hệ thống hỗ trợ giảng dạy và học tập môn Toán cao cấp (Giải tích 1–2)
- **Quy trình làm việc Git:** Nhánh chính `main` / `dev`, phát triển trên nhánh tính năng `feature/*`, tạo Pull Request và review chéo trước khi merge. Thông điệp commit tuân thủ chuẩn Conventional Commits bằng tiếng Anh (`feat:`, `style:`, `fix:`, `docs:`).

---

## Chi tiết Phân công 3 Thành viên

### 1. Sinh viên 1 (Nhóm trưởng): Nguyễn Mạnh Cường (`241001@e.tlu.edu.vn`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Khách: `index.html`, `pages/courses.html`, `pages/gallery.html`
  - Giao diện Sinh viên: `pages/student-dashboard.html`, `pages/lesson-view.html`, `pages/practice.html`, `pages/exam-taking.html`, `pages/my-progress.html`, `pages/flashcards.html`
  - Module JS: `js/modules/graph-engine.js`, `js/modules/guest.js`, `js/modules/student.js`
- **Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - Engine vẽ đồ thị HTML5 Canvas 2D (`pan`, `zoom`, `tooltip`, biến đổi hệ tọa độ Toán học sang Pixel).
  - Mô phỏng hình học cát tuyến tiến về tiếp tuyến $f'(x_0)$ và tổng Riemann $n$ hình chữ nhật.
  - Điều khiển lời giải từng bước Tiến/Lùi và thẻ Flashcards lật 3D.

### 2. Sinh viên 2: Doãn Tuấn Anh (`gv.tuananh@tlu.edu.vn`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Giảng viên: `pages/teacher-dashboard.html`, `pages/lesson-editor.html`, `pages/assignment-manager.html`, `pages/grading.html`, `pages/class-stats.html`, `pages/question-bank.html`
  - Dữ liệu & API: `db.json` (8 thực thể chuẩn), `package.json`, `js/api.js`, `js/modules/lecturer.js`
- **Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - Cơ chế kết nối kép `JSON Server (:3000)` tự động fallback sang `localStorage`.
  - Quy tắc CRUD mềm (`archived`, `closed`, `cancelled`) và đồng bộ điểm chấm/nhận xét sang Bảng điểm Sinh viên.
  - Thống kê phổ điểm và độ khó câu hỏi bằng thư viện `Chart.js`.

### 3. Sinh viên 3: Từ Thị Trà My (`admin.tramy@tlu.edu.vn`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Quản trị: `pages/admin-dashboard.html`, `pages/admin-users.html`, `pages/admin-courses.html`
  - Màn hình dùng chung: `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/profile.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`
  - Hệ thống khung & giao diện: `css/theme.css`, `css/style.css`, `css/responsive.css`, `js/auth.js`, `js/layout.js`, `js/main.js`, `js/modules/admin.js`
- **Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - Phân quyền 4 vai trò RBAC và bảo vệ đường dẫn (`enforceRole` chặn URL trái phép sang `403.html` / `login.html`).
  - Hệ thống biến màu Light/Dark Mode đạt chuẩn tương phản WCAG AA và bố cục Offcanvas Mobile `390px`.
  - Kiểm duyệt tài khoản Giảng viên, kiểm duyệt bài giảng kèm lý do từ chối và chuyển đổi chế độ xem Bảng/Thẻ.
