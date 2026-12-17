# Báo cáo Khai báo Sử dụng Công cụ AI (AI Usage Disclosure)

- **Học phần:** Phát triển ứng dụng Web cơ bản — CSE122
- **Đề tài:** BTL-01 — CalculusLab (Hệ thống hỗ trợ giảng dạy và học tập môn Toán cao cấp)
- **Nhóm thực hiện:** Nguyễn Mạnh Cường (SV1) · Doãn Tuấn Anh (SV2) · Từ Thị Trà My (SV3)

---

## Nhật ký sử dụng AI theo từng hạng mục

### 1. Khởi tạo cấu trúc kho mã nguồn & chuẩn hóa quy trình Git / Trello
- **Công cụ:** Gemini / Antigravity AI Assistant
- **Prompt chính:** Hướng dẫn tổ chức cấu trúc nhánh Git (`main` / `dev` / `feature/...`), quy chuẩn Conventional Commits và khởi tạo cây thư mục dự án theo Mục 16 & Mục 20 đề BTL-01.
- **Phần AI sinh:** Cấu trúc thư mục khởi tạo (`docs/`, `design/`, `pages/`, `assets/`, `css/`, `js/`) và khung tài liệu kiểm kê màn hình ban đầu.
- **Phần sinh viên tự thực hiện & chỉnh sửa:** Trực tiếp clone repo, tạo nhánh `dev` và `feature/home-page`, đối chiếu danh sách 16 màn hình nền tảng + 8 màn hình dùng chung với bản thiết kế Figma của nhóm.
- **Cách kiểm chứng:** Kiểm tra trạng thái nhánh bằng `git branch`, kiểm tra cây thư mục trong VS Code và đối chiếu với Mục 20 của đề bài.
- **Điều học được:** Cách tách nhánh `feature/...` từ `dev` để làm việc nhóm độc lập không ghi đè code của nhau và cách viết thông điệp commit rõ nghĩa theo chuẩn Conventional Commits.

### 2. Hiện thực màn hình Trang chủ giới thiệu (`index.html` — Vai Khách, SV1)
- **Công cụ:** Gemini / Antigravity AI Assistant + Figma MCP
- **Prompt chính:** Chuyển bản thiết kế Figma `G01 · index.html — Trang chủ giới thiệu (Khách)` sang HTML5 ngữ nghĩa, hệ thống biến màu CSS Design Tokens, mô phỏng đồ thị hàm số `f(x) = 0.25x³ − x + 1.5` trên Canvas kèm tổng Riemann và tiếp tuyến xoay theo `x₀`, kết nối `db.json` và hỗ trợ Responsive Mobile `390px`.
- **Phần AI sinh:** Khung HTML ngữ nghĩa (`index.html`), biến màu & bố cục (`css/style.css`, `css/responsive.css`), hàm vẽ đồ thị Canvas 2D (`js/modules/graph-canvas.js`) và bộ đọc dữ liệu giả lập (`js/api.js`, `db.json`).
- **Phần sinh viên tự thực hiện & chỉnh sửa:** Đối chiếu từng thành phần giao diện với frame Figma `148:3`, kiểm thử kéo thanh trượt `x₀` kiểm chứng hệ số góc đạo hàm `f'(x₀) = 0.75x₀² − 1`, kiểm thử 3 trạng thái `?state=loading`, `?state=empty`, `?state=error` và kiểm tra co giãn màn hình ở kích thước `390px`.
- **Cách kiểm chứng:** Mở trang qua VS Code Live Server, kiểm tra DevTools Console không có lỗi đỏ, thu nhỏ khung nhìn trình duyệt về `390px` kiểm tra menu hamburger và lưới 1 cột.
- **Điều học được:** Cách ánh xạ tọa độ Toán học `(x, y)` sang hệ tọa độ pixel của thẻ `<canvas>`, cách dùng CSS Grid/Flexbox chuyển từ 2–3 cột trên Desktop về 1 cột trên Mobile, và cách tách trạng thái giao diện khi gọi dữ liệu bất đồng bộ `fetch`.

### 3. Hiện thực màn hình Danh sách khóa học (`pages/courses.html` — Vai Khách, SV1)
- **Công cụ:** Gemini / Antigravity AI Assistant + Figma MCP
- **Prompt chính:** Chuyển thiết kế Figma `G02 · courses.html — Danh sách khóa học (Khách)` (Node `143:506`) gồm khung `Cozy Sidebar`, `Cozy TopBar`, lưới 3 thẻ học phần Giải tích 1–2 và thẻ chứng nhận hoàn thành sang HTML5 ngữ nghĩa, CSS Responsive `390px` (drawer menu) và module JS lọc học kỳ, tìm kiếm, xem Đề cương (Syllabus) và biểu mẫu Đăng ký học phần (`R/C`) có kiểm tra hợp lệ.
- **Phần AI sinh:** Khung giao diện `pages/courses.html`, CSS dùng chung cho `Cozy Sidebar` / `Cozy TopBar` / hộp thoại Modal / Dark Mode trong `css/style.css` & `css/responsive.css`, cùng logic lọc và validate form trong `js/modules/courses.js`.
- **Phần sinh viên tự thực hiện & chỉnh sửa:** Đối chiếu 12 biểu tượng SVG và màu sắc thanh tiến độ (`#C2591F`, `#059669`, `#B45309`) với Figma, kiểm thử lọc theo `HKI` / `HKII`, thử nhập sai/bỏ trống form Đăng ký khóa học để kiểm chứng báo lỗi đỏ `#E11D48` và lưu dữ liệu mới vào `localStorage`.
- **Cách kiểm chứng:** Chạy trực tiếp trên VS Code Live Server, kiểm tra DevTools Console không có lỗi, thử nghiệm `?state=loading`, `?state=empty`, `?state=error` và kiểm tra ngăn kéo Sidebar ở màn hình Mobile `390px`.
- **Điều học được:** Cách tái sử dụng hệ thống khung Sidebar/TopBar đồng nhất cho các trang tiếp theo, kỹ thuật lọc mảng kết hợp nhiều điều kiện (từ khóa + học kỳ) và cách kiểm tra dữ liệu biểu mẫu phía client trước khi lưu vào Mock API.

### 4. Hiện thực cụm màn hình Học bài, Đồ thị, Luyện tập, Flashcards, Thi & Tiến độ (SV1)
- **Công cụ:** Gemini / Antigravity AI Assistant + Figma MCP
- **Prompt chính:** Xây dựng 6 màn hình còn lại của SV1 (`gallery.html`, `lesson-view.html`, `practice.html`, `flashcards.html`, `exam-taking.html`, `my-progress.html`) kèm `403.html`, `404.html` sử dụng chung `shell.js`, `api.js` và bộ vẽ đồ thị Canvas đa hàm số `graph-canvas.js`.
- **Phần AI sinh:** Khung HTML ngữ nghĩa, CSS tương tác (lật thẻ 3D, highlight từng bước, bảng câu hỏi thi) và các module JS kết nối `db.json` / `localStorage`.
- **Phần sinh viên tự thực hiện & chỉnh sửa:** Kiểm thử kéo 4 thanh trượt `a, b, Δx, x₀` trên `lesson-view.html`, kiểm thử nút `Prev/Next` trên `practice.html`, nộp bài thi tính điểm tự động trên `exam-taking.html` và kiểm tra cập nhật trên `my-progress.html`.
- **Cách kiểm chứng:** Chạy `node --check` toàn bộ file JS và mở từng trang trên VS Code Live Server ở cả Desktop và Mobile `390px`.
- **Điều học được:** Cách tổ chức module JS tách biệt theo từng màn hình và tái sử dụng hàm dùng chung để không lặp code.
