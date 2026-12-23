# Ma trận Phân quyền RBAC 4 Vai trò & Protected Routes

Tài liệu đối chiếu cấu hình phân quyền triển khai tại [js/auth.js](../js/auth.js) (`ROLE_ALLOWED_PAGES`, `enforceRole`, `resolveSafeNextPath`).

---

## 1. Phạm vi truy cập theo vai trò

| Nhóm màn hình | Khách (`guest`) | Sinh viên (`student`) | Giảng viên (`lecturer`) | Quản trị viên (`admin`) |
| :--- | :---: | :---: | :---: | :---: |
| **Công khai (3 màn):** `index`, `courses`, `gallery` | Có *(tối đa 3 lượt thử)* | Có | Có | Có |
| **Xác thực (3 màn):** `login`, `register`, `forgot-password` | Có | Có | Có | Có |
| **Sinh viên (6 màn):** `student-dashboard`, `lesson-view`, `practice`, `exam-taking`, `my-progress`, `flashcards` | Chặn → `login` | **Có** | Chặn → `403` | Chặn → `403` |
| **Giảng viên (6 màn):** `teacher-dashboard`, `lesson-editor`, `assignment-manager`, `grading`, `class-stats`, `question-bank` | Chặn → `login` | Chặn → `403` | **Có** | Chặn → `403` |
| **Quản trị (3 màn):** `admin-dashboard`, `admin-users`, `admin-courses` | Chặn → `login` | Chặn → `403` | Chặn → `403` | **Có** |
| **Dùng chung nội bộ (4 màn):** `xp-shop`, `profile`, `settings`, `notifications` | Chặn → `login` | **Có** | **Có** | **Có** |

## 2. Luồng xử lý Protected Route (`enforceRole`)

1. Đọc phiên hiện tại và gọi `syncSessionUser()` để đồng bộ trạng thái tài khoản mới nhất từ bảng `users`.
2. Nếu tài khoản vừa bị Quản trị viên chuyển sang `disabled` → tự động đăng xuất và chuyển về trang đăng nhập.
3. Nếu chưa đăng nhập khi mở trang nội bộ → chuyển hướng sang `pages/login.html?next=<trang-hien-tai>`.
4. Nếu đã đăng nhập nhưng vai trò không nằm trong `allowedRoles` → chuyển hướng sang `pages/403.html?from=<trang-hien-tai>`.
5. Khi đang kiểm thử trạng thái giao diện (`?state=loading|empty|error`), phiên đăng nhập được giữ nguyên để tránh đăng xuất nhầm.
