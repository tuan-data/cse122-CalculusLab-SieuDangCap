# Bảng Phân công Nhiệm vụ Nhóm (`team-assignment.md`)

## Thông tin Nhóm thực hiện — Học phần CSE122 (`BTL-01`)

- **Tên đề tài:** CalculusLab — Hệ thống hỗ trợ giảng dạy và học tập môn Toán cao cấp (Giải tích 1–2)
- **Tổng số màn hình:** **27 màn hình** (18 màn hình theo 4 vai trò + 9 màn hình dùng chung) — chi tiết tại [screen-inventory.md](screen-inventory.md)
- **Quy trình làm việc Git:** Nhánh chính `main` / `dev`, phát triển trên nhánh tính năng `feature/*`, tạo Pull Request và review chéo trước khi merge. Thông điệp commit tuân thủ chuẩn Conventional Commits bằng tiếng Anh (`feat:`, `style:`, `fix:`, `refactor:`, `docs:`).

---

## Chi tiết Phân công 3 Thành viên

### 1. Sinh viên 1 (Nhóm trưởng): Nguyễn Mạnh Cường (`241001@e.tlu.edu.vn` · `@mhczbz`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Khách (3 màn): `index.html`, `pages/courses.html`, `pages/gallery.html`
  - Giao diện Sinh viên (6 màn): `pages/student-dashboard.html`, `pages/lesson-view.html`, `pages/practice.html`, `pages/exam-taking.html`, `pages/my-progress.html`, `pages/flashcards.html`
  - Đồng phụ trách (1 màn): `pages/xp-shop.html`
  - Module JS: `js/modules/graph-engine.js`, `js/modules/guest.js`, `js/modules/student.js`, `js/modules/rewards.js`
- **Trách nhiệm chéo & Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - Quản lý bảng Trello 5 cột; xây dựng Engine vẽ đồ thị HTML5 Canvas 2D (`pan`, `zoom`, `tooltip`, biến đổi hệ tọa độ Toán học sang Pixel).
  - Mô phỏng hình học cát tuyến tiến về tiếp tuyến $f'(x_0)$ và tổng Riemann $n$ hình chữ nhật.
  - Điều khiển lời giải từng bước Tiến/Lùi và thẻ Flashcards lật 3D.

### 2. Sinh viên 2: Doãn Tuấn Anh (`gv.tuananh@tlu.edu.vn` · `@tuan-data`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Giảng viên (6 màn): `pages/teacher-dashboard.html`, `pages/lesson-editor.html`, `pages/assignment-manager.html`, `pages/grading.html`, `pages/class-stats.html`, `pages/question-bank.html`
  - Dữ liệu & API: `db.json` (8 thực thể cốt lõi + dữ liệu mở rộng), `package.json`, `js/api.js`, `js/modules/lecturer.js`
- **Trách nhiệm chéo & Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - Quản trị kho GitHub, cấu trúc nhánh & Review Pull Request chéo cho nhóm.
  - Cơ chế kết nối kép `JSON Server (:3000)` tự động fallback sang `localStorage` và đồng bộ đa tab.
  - Quy tắc CRUD mềm (`archived`, `closed`, `cancelled`), chấm điểm nhận xét đồng bộ sang Bảng điểm Sinh viên và thống kê Chart.js.

### 3. Sinh viên 3: Từ Thị Trà My (`admin.tramy@tlu.edu.vn` · `@bethotrang2811-coder`)
- **Tệp mã nguồn phụ trách:**
  - Giao diện Quản trị viên (3 màn): `pages/admin-dashboard.html`, `pages/admin-users.html`, `pages/admin-courses.html`
  - Màn hình dùng chung (8 màn): `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/profile.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`
  - Hệ thống khung, thiết kế & điều hướng: `css/theme.css`, `css/style.css`, `css/responsive.css`, `js/auth.js`, `js/layout.js`, `js/main.js`, `js/modules/admin.js`
- **Trách nhiệm chéo & Hạng mục kỹ thuật trọng tâm khi bảo vệ:**
  - **Nhất quán toàn dự án, kiểm thử tích hợp & phát hành `main`:** Tổng hợp bộ tài liệu chuẩn (`README.md` 16 mục, `docs/screen-inventory.md`, `docs/obs-evidence.md`, `docs/project-proposal.md`), rà soát toàn bộ link nội bộ, Responsive `390px` và 0 lỗi console trên `dev` trước khi merge vào `main`.
  - Phân quyền 4 vai trò RBAC và bảo vệ tuyến đường (`enforceRole` chặn URL trái phép sang `403.html` / `login.html`, giữ phiên khi test `?state=empty/loading/error`).
  - Hệ thống biến màu Light/Dark Mode đạt chuẩn WCAG AA, chống chớp giao diện Zero-FOUC và Offcanvas Mobile `390px`.
  - Kiểm duyệt tài khoản Giảng viên, quản lý khóa học/chương, kiểm duyệt bài giảng kèm lý do từ chối, xuất Audit Logs CSV/JSON và chuyển đổi chế độ xem Bảng/Thẻ.
