# Đề cương Đề tài (Project Proposal) — CalculusLab

> **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122` — Bài tập lớn `BTL-01`)  
> **Đề tài:** CalculusLab — Hệ thống hỗ trợ giảng dạy và học tập môn Toán cao cấp (Giải tích 1 & Giải tích 2)  
> **Nhóm thực hiện:** SV1 Nguyễn Mạnh Cường · SV2 Doãn Tuấn Anh · SV3 Từ Thị Trà My

---

## 1. Bối cảnh & Vấn đề thực tiễn

Các học phần **Toán cao cấp (Giải tích 1 & Giải tích 2)** là nền tảng bắt buộc của sinh viên khối ngành Kỹ thuật và Công nghệ thông tin tại Trường Đại học Thủy Lợi. Tuy nhiên, trong quá trình học tập và giảng dạy thực tế tồn tại nhiều khó khăn:
- Sinh viên năm nhất khó hình dung trực quan các khái niệm trừu tượng như sự hội tụ của đường cát tuyến về đường tiếp tuyến khi $\Delta x \to 0$ hay ý nghĩa hình học của tổng diện tích $n$ hình chữ nhật Riemann hội tụ về tích phân xác định $\int_a^b f(x)\,dx$.
- Khi luyện giải các bài toán nhiều bước (quy tắc L'Hôpital, tích phân từng phần, chuỗi lũy thừa), sinh viên thường đọc luôn đáp án cuối thay vì rèn tư duy suy luận từng bước.
- Việc kiểm tra công thức, tổ chức đề thi bấm giờ, chấm bài tự luận và theo dõi sinh viên diện cảnh báo học vụ còn rời rạc, thiếu đồng bộ dữ liệu giữa Sinh viên, Giảng viên và Quản trị viên.

---

## 2. Mục tiêu của Hệ thống CalculusLab

Xây dựng ứng dụng Web Frontend nhiều trang, phân quyền **4 vai trò** với 4 trụ cột chính:
1. **Trực quan hóa Toán học bằng Đồ thị động Canvas 2D:** Kéo trượt tham số $x_0, \Delta x, a, b, n$ và quan sát tiếp tuyến $f'(x_0)$ cùng tổng Riemann cập nhật theo thời gian thực.
2. **Rèn luyện tư duy từng bước:** Lời giải tự luận tách bước có nút `Bước trước / Bước tiếp`, mở dần từng bước kèm tô sáng (`highlight`) và ẩn đáp án cuối cho tới bước kết luận.
3. **Ôn tập chủ động & Khảo thí nghiêm túc:** Thẻ công thức Flashcards 2 mặt lật 3D (KaTeX) kết hợp phòng thi bấm giờ có đếm ngược và giám sát chuyển tab (`Page Visibility API`).
4. **Quy trình đào tạo khép kín 4 vai trò với CRUD mềm:** Đồng bộ dữ liệu xuyên suốt qua `db.json` (JSON Server `:3000` / `localStorage`), bảo toàn lịch sử học vụ bằng các trạng thái `archived`, `disabled`, `closed`, `cancelled`, `rejected`.

---

## 3. Phân tích 4 Vai trò Người dùng (4 Roles & RBAC)

| STT | Vai trò | Đối tượng sử dụng | Quyền hạn & Chức năng trọng tâm |
| :---: | :--- | :--- | :--- |
| 1 | **Khách (`guest`)** | Người học vãng lai, sinh viên chưa có tài khoản | Xem trang chủ (`index.html`), tìm/lọc danh mục khóa học & xem đề cương (`courses.html`), tương tác thử Gallery đồ thị (`gallery.html` — giới hạn **3 lượt** trước khi hiện Modal nhắc đăng nhập), đăng ký/đăng nhập/quên mật khẩu. |
| 2 | **Sinh viên (`student`)** | Sinh viên đang theo học Giải tích 1–2 | Theo dõi bảng điều khiển tiến độ (`student-dashboard.html`), học bài có đồ thị động & thanh trượt (`lesson-view.html`), luyện tập lời giải từng bước (`practice.html`), làm đề thi bấm giờ (`exam-taking.html`), xem điểm & nhận xét GV (`my-progress.html`), ôn thẻ công thức 3D (`flashcards.html`), đổi thưởng XP (`xp-shop.html`). |
| 3 | **Giảng viên (`lecturer`)** | Giảng viên bộ môn Toán ứng dụng | Xem tổng quan lớp & sinh viên cảnh báo (`teacher-dashboard.html`), soạn bài giảng có KaTeX & đồ thị xem trước (`lesson-editor.html`), tạo/đóng/hủy bài tập & đề thi (`assignment-manager.html`), quản lý ngân hàng câu hỏi (`question-bank.html`), chấm bài tự luận + gắn cờ cảnh báo yếu (`grading.html`), phân tích phổ điểm Chart.js (`class-stats.html`). |
| 4 | **Quản trị viên (`admin`)** | Quản trị đào tạo / vận hành hệ thống | Xem tổng quan KPI toàn hệ thống, cấu hình vận hành & nhật ký Audit Logs xuất CSV/JSON (`admin-dashboard.html`), cấp tài khoản, duyệt/từ chối hồ sơ Giảng viên kèm lý do, đổi vai trò RBAC & vô hiệu hóa mềm (`admin-users.html`), mở/sửa/lưu trữ mềm khóa học, sắp xếp thứ tự chương & kiểm duyệt bài giảng của Giảng viên (`admin-courses.html`). |

---

## 4. Luồng Người dùng Trọng tâm (User Flows)

### Luồng 1 — Khách khám phá & Đăng ký / Đăng nhập (Guest → Auth → RBAC)
1. Khách mở `index.html` → thử tương tác đồ thị Hero hoặc mở `pages/courses.html` (xem Syllabus), `pages/gallery.html` (tối đa 3 lượt tương tác thử → vượt quá mở Modal gợi ý đăng nhập).
2. Khách chọn `pages/register.html`:
   - Đăng ký vai **Sinh viên** → kích hoạt ngay (`status: active`) → tự động vào `pages/student-dashboard.html`.
   - Đăng ký vai **Giảng viên** → tạo hồ sơ trạng thái **Chờ duyệt (`status: pending`)** → gửi thông báo & Audit Log tới Quản trị viên (`admin.tramy@tlu.edu.vn`).
3. Người dùng đã có tài khoản đăng nhập tại `pages/login.html` (hoặc chọn nhanh 1-Click 4 tài khoản Demo) → `enforceRole` định tuyến đúng không gian vai trò; nếu cố truy cập URL sai vai trò → tự chặn và chuyển sang `pages/403.html`.
4. Nếu quên mật khẩu → mở `pages/forgot-password.html` đi qua đủ 3 bước: *Xác minh Email → Nhập OTP 6 số → Đặt mật khẩu mới*.

### Luồng 2 — Học tập, Luyện tập & Kiểm tra của Sinh viên (Student Flow)
1. Sinh viên vào `pages/student-dashboard.html` kiểm tra tiến độ, chuỗi Streak/XP và cảnh báo từ Giảng viên.
2. Mở `pages/lesson-view.html` → đọc lý thuyết KaTeX, kéo thanh trượt $x_0, \Delta x, a, b, n$, đánh dấu hoàn thành bài giảng.
3. Mở `pages/practice.html` → tự giải và bấm `Bước trước / Bước tiếp` để kiểm chứng từng bước biến đổi, sau đó nộp bài tự luận về `submissions`.
4. Mở `pages/flashcards.html` ôn công thức 2 mặt lật 3D và làm Mini Quiz.
5. Vào `pages/exam-taking.html` làm đề thi có đồng hồ đếm ngược và đếm lượt chuyển tab → nộp bài chấm ngay câu trắc nghiệm, chuyển phần tự luận sang trạng thái `pending` (Chờ chấm).
6. Vào `pages/my-progress.html` xem điểm đã chấm, biểu đồ radar chuyên đề và nhận xét chi tiết từ Giảng viên.

### Luồng 3 — Giảng dạy, Chấm bài & Phân tích Lớp của Giảng viên (Lecturer Flow)
1. Giảng viên vào `pages/teacher-dashboard.html` nắm số bài nộp mới chờ chấm và danh sách sinh viên cần hỗ trợ.
2. Soạn bài giảng mới có công thức KaTeX và hàm đồ thị tại `pages/lesson-editor.html` → gửi trạng thái `pending` chờ Quản trị viên duyệt.
3. Thêm/lọc/lưu trữ mềm câu hỏi tại `pages/question-bank.html` → ghép thành bài tập tuần hoặc đề kiểm tra tại `pages/assignment-manager.html`.
4. Vào `pages/grading.html` chấm điểm bài nộp tự luận của sinh viên, viết nhận xét và bật cờ cảnh báo học vụ (`weakFlag`) → đồng bộ ngay sang `my-progress.html` và `notifications.html` của sinh viên.
5. Theo dõi phân bố điểm và độ khó câu hỏi qua biểu đồ Chart.js tại `pages/class-stats.html`.

### Luồng 4 — Quản trị Hệ thống & Kiểm duyệt Học liệu (Admin Flow — SV3)
1. Quản trị viên đăng nhập vào `pages/admin-dashboard.html` → theo dõi KPI tổng, hàng đợi chờ duyệt, bật/tắt cấu hình vận hành và xuất báo cáo Audit Logs (CSV/JSON/In).
2. Vào `pages/admin-users.html` → tìm kiếm/lọc/phân trang, chuyển đổi chế độ **Bảng ↔ Thẻ**, duyệt hoặc từ chối (kèm lý do) tài khoản Giảng viên `pending`, cấp tài khoản mới, đổi vai trò RBAC hoặc vô hiệu hóa mềm/kích hoạt lại.
3. Vào `pages/admin-courses.html` → tạo/sửa/lưu trữ mềm khóa học (chống trùng mã HP), thêm/sửa/đảo thứ tự chương (`↑/↓`), và **Duyệt xuất bản / Từ chối kèm lý do** bài giảng của Giảng viên (đồng bộ sang không gian Sinh viên và gửi thông báo ngược về Giảng viên).

---

## 5. Phạm vi Kỹ thuật Hệ thống

- **27 màn hình hoàn chỉnh** (18 màn hình chức năng theo 4 vai trò + 9 màn hình dùng chung).
- **Cấu trúc dữ liệu `db.json`:** `courses`, `chapters`, `lessons`, `assignments`, `exams`, `questions`, `submissions`, `users`, `flashcards`, `galleryGraphs`, `enrollments`, `notifications`, `auditLogs`, `settings`, `rewards`, `lecturerClasses`.
- **Responsive & Giao diện:** Hỗ trợ khung nhìn `390px → 1440px`, 2 chế độ **Sáng / Tối** đạt chuẩn tương phản WCAG AA ≥ 4.5:1 và kiểm thử đủ trạng thái `Loading / Empty / Error`.
