# Lược đồ Dữ liệu Mock API (`db.json`) & Quy tắc CRUD mềm

Tài liệu mô tả 16 tập dữ liệu trong [db.json](../db.json) được đồng bộ hai chiều giữa **JSON Server (`:3000`)** và **`localStorage`** qua [js/api.js](../js/api.js).

---

## 1. Danh mục các bảng dữ liệu chính

| Bảng (`collection`) | Mô tả vai trò nghiệp vụ | Vai trò thao tác chính |
| :--- | :--- | :--- |
| `users` | Tài khoản 4 vai trò (`student`, `lecturer`, `admin`), hồ sơ XP, danh hiệu, khung Avatar, tiến độ học | Admin, Tất cả (hồ sơ cá nhân) |
| `courses` | Danh mục môn học Giải tích 1 & Giải tích 2 | Admin, Giảng viên, Khách/SV (xem) |
| `chapters` | Các chương học thuộc từng khóa học | Admin, Giảng viên |
| `lessons` | Bài giảng KaTeX kèm cấu hình đồ thị Canvas 2D nhúng và trạng thái kiểm duyệt | Giảng viên (soạn), Admin (duyệt), SV (học) |
| `assignments` | Bài tập tuần giao cho lớp học phần | Giảng viên, Sinh viên |
| `exams` | Đề kiểm tra bấm giờ trong phòng thi ảo | Giảng viên, Sinh viên |
| `questions` | Ngân hàng câu hỏi trắc nghiệm & tự luận có lời giải từng bước | Giảng viên, Sinh viên |
| `submissions` | Bài nộp bài tập/kiểm tra của sinh viên, điểm số và nhận xét | Sinh viên (nộp), Giảng viên (chấm) |
| `flashcards` | Bộ thẻ công thức Giải tích lật 3D (KaTeX) | Sinh viên |
| `galleryGraphs` | Thư viện hàm số mẫu 2D/3D công khai cho trang Gallery | Khách, Sinh viên |
| `enrollments` | Liên kết ghi danh sinh viên vào khóa học | Hệ thống, Sinh viên |
| `lecturerClasses` | Danh sách lớp học phần do Giảng viên phụ trách | Giảng viên |
| `notifications` | Thông báo học vụ, cảnh báo sinh viên yếu, duyệt tài khoản/bài giảng | Tất cả vai trò |
| `auditLogs` | Nhật ký thao tác quan trọng (đăng ký, duyệt, khóa mềm, đổi thưởng XP) | Admin |
| `rewards` | Danh mục vật phẩm Cửa hàng Đổi thưởng XP (khung Avatar, bảng màu, họa tiết, skin) | Sinh viên, Giảng viên, Admin |
| `settings` | Cấu hình chung hệ thống (giới hạn lượt Khách, tham số mặc định) | Admin |

## 2. Quy ước CRUD mềm (Soft Delete / Status Lifecycle)

Hệ thống **không xóa cứng** dữ liệu nghiệp vụ nhằm bảo toàn lịch sử học tập và nhật ký kiểm toán:
- **Tài khoản (`users.status`):** `active` ↔ `pending` / `rejected` *(kèm `rejectReason`)* / `disabled`.
- **Khóa học, Chương, Câu hỏi, Flashcards, Thông báo:** `active` ↔ `archived`.
- **Bài giảng (`lessons.status`):** `pending` → `completed` *(đã duyệt)* / `rejected` / `archived`.
- **Bài tập & Đề thi:** `active` → `closed` / `cancelled`.

## 3. Đồng bộ đa tab & Khôi phục dữ liệu
- Mọi thao tác `createRecord`, `updateRecord`, `softChangeStatus` phát tín hiệu qua `BroadcastChannel` và `localStorage` để các tab đang mở tự cập nhật tức thì.
- Người dùng có thể bấm **Khôi phục dữ liệu gốc `db.json`** tại `pages/settings.html` (`resetDatabase()`) để đưa toàn bộ dữ liệu thử nghiệm về trạng thái chuẩn.
