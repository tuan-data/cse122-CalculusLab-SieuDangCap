# Báo cáo Khai báo Sử dụng Trí tuệ Nhân tạo (`ai-usage-report.md`)

> Thực hiện nghiêm túc theo quy định liêm chính học thuật (Mục 21 — Hướng dẫn BTL học phần Phát triển ứng dụng Web cơ bản `CSE122`).  
> **Đề tài:** `BTL-01` — CalculusLab (Hệ thống hỗ trợ giảng dạy và học tập môn Toán cao cấp — Giải tích 1 & 2)  
> **Nhóm thực hiện:** SV1 Nguyễn Mạnh Cường · SV2 Doãn Tuấn Anh · SV3 Từ Thị Trà My

---

## 1. Công cụ AI đã hỗ trợ trong quá trình phát triển

- **Công cụ sử dụng:** Trợ lý lập trình AI (Google Gemini / Antigravity IDE) & công cụ kiểm tra tương phản màu WCAG AA.
- **Nguyên tắc sử dụng của nhóm:** Chỉ dùng AI để tham khảo kiến trúc, gợi ý mẫu dữ liệu Giải tích, rà soát lỗi responsive/logic và kiểm tra chéo liên kết; mọi mã nguồn đưa vào dự án đều được từng thành viên đọc hiểu, tự kiểm thử trên trình duyệt và sẵn sàng chỉnh sửa trực tiếp tại buổi bảo vệ.

---

## 2. Nhật ký Khai báo Chi tiết Theo Thành viên

### A. Sinh viên 1 — Nguyễn Mạnh Cường (Khách, Sinh viên & Đồ thị Canvas)
- **Hạng mục dùng AI hỗ trợ:**
  1. Tham khảo quy chuẩn cấu trúc thư mục, nhánh Git (`main` / `dev` / `feature/*`) và khung bảng kiểm kê màn hình ban đầu.
  2. Hỗ trợ chuyển bản thiết kế Figma các màn `index.html`, `courses.html`, `gallery.html`, `lesson-view.html`, `practice.html`, `exam-taking.html`, `my-progress.html`, `flashcards.html` sang HTML5 ngữ nghĩa và kết nối `CalculusGraphEngine`.
- **Phần SV1 tự thiết kế, kiểm chứng & chỉnh sửa:**
  - Trực tiếp kiểm chứng hệ số góc tiếp tuyến $f'(x_0)$, tổng Riemann trái/phải/điểm giữa trên `lesson-view.html` theo giáo trình Giải tích 1–2 ĐH Thủy Lợi.
  - Kiểm thử trực tiếp đồng hồ đếm ngược, giám sát chuyển tab trên `exam-taking.html`, lật thẻ 3D trên `flashcards.html` và Responsive Mobile `390px` trên Live Server.

### B. Sinh viên 2 — Doãn Tuấn Anh (Giảng viên & Tầng dữ liệu Mock API)
- **Hạng mục dùng AI hỗ trợ:**
  1. Gợi ý dữ liệu mẫu câu hỏi, bài giảng và đề thi Giải tích 1–2 chuẩn cú pháp LaTeX/KaTeX cho `db.json`.
  2. Tham khảo cơ chế kết nối kép `JSON Server (:3000)` tự động fallback sang `localStorage` và đồng bộ đa tab `BroadcastChannel` trong `js/api.js`.
- **Phần SV2 tự thiết kế, kiểm chứng & chỉnh sửa:**
  - Thiết kế lược đồ thực thể `db.json` (8 thực thể cốt lõi + dữ liệu mở rộng), thực hiện CRUD mềm (`archived`, `closed`, `cancelled`) và đồng bộ điểm chấm/nhận xét từ `grading.html` sang `my-progress.html`.
  - Quản trị kho GitHub, cấu trúc nhánh v3.0 và review Pull Request chéo cho các thành viên.

### C. Sinh viên 3 — Từ Thị Trà My (Quản trị viên, Shared Shell, RBAC & Nhất quán Dự án)
- **Hạng mục dùng AI hỗ trợ:**
  1. Tham khảo cấu trúc Design Tokens Light/Dark đạt chuẩn WCAG AA (`css/theme.css`, `css/style.css`, `css/responsive.css`) và bố cục Offcanvas Mobile `390px`.
  2. Rà soát lỗi tương thích ES Modules giữa nhánh `feature/sv3-v3-update` và nhánh `origin/dev`, kiểm tra tự động toàn bộ liên kết nội bộ trên **27 tệp HTML** (kết quả: 0 link hỏng).
  3. Rà soát và sửa lỗi giả lập trạng thái UI (`?state=empty`, `?state=loading`, `?state=error`) trong `js/auth.js`, `js/layout.js`, `js/modules/admin.js`, `js/main.js` và chuẩn hóa bộ tài liệu nộp bài (`README.md` 16 mục, `docs/project-proposal.md`, `docs/screen-inventory.md`, `docs/obs-evidence.md`).
- **Phần SV3 tự thiết kế, kiểm chứng & làm chủ:**
  - Trực tiếp thiết kế và kiểm soát luồng **RBAC 4 vai trò** (`enforceRole`, `ROLE_ALLOWED_PAGES`, `resolveSafeNextPath`, chặn URL trái quyền sang `403.html`).
  - Kiểm chứng đầy đủ nghiệp vụ **3 màn Quản trị viên** (`admin-dashboard.html`: KPI, biểu đồ, cấu hình, xuất CSV/JSON Audit Logs; `admin-users.html`: lọc/sắp xếp/phân trang/đổi Bảng-Thẻ/duyệt & từ chối GV kèm lý do/khóa mềm; `admin-courses.html`: tạo-sửa-lưu trữ khóa học & chương, đổi thứ tự chương, kiểm duyệt bài giảng) và **8 màn dùng chung**.
  - Kiểm thử trực tiếp 3 trạng thái `?state=loading`, `?state=empty`, `?state=error` không bị văng đăng xuất và kiểm thử Responsive `390px`.

---

## 3. Lưu ý về Cấu hình Cổng AI Tùy chọn trong Sản phẩm

- Trong `pages/settings.html` (mục *Cổng AI Giải tích Hybrid*), người dùng có thể tùy chọn nhập Gemini API Key tạm thời nếu muốn thử nghiệm mở rộng.
- Khóa này **tuyệt đối không hardcode trong mã nguồn** — chỉ lưu tạm trong `sessionStorage` (`calculuslab_gemini_api_key_v30`) và tự xóa khi đóng tab trình duyệt. Khi không nhập khóa, toàn bộ hệ thống chạy hoàn toàn độc lập bằng dữ liệu thật từ `db.json`.

---

## 4. Cam kết Liêm chính Học thuật & Sẵn sàng Bảo vệ

Cả 3 thành viên cam kết nắm vững cấu trúc mã nguồn phần việc của mình (`api.js`, `auth.js`, `layout.js`, `main.js`, `graph-engine.js`, `guest.js`, `student.js`, `lecturer.js`, `admin.js`) và sẵn sàng thực hiện yêu cầu chỉnh sửa trực tiếp trong 5–10 phút tại buổi bảo vệ (thêm bộ lọc, đổi chế độ Bảng ↔ Thẻ, thêm trường form + validation, giả lập trạng thái rỗng/lỗi).
