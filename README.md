# CalculusLab — Hệ thống Hỗ trợ Giảng dạy và Học tập môn Toán cao cấp (Giải tích 1–2)

> **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122` — Bài tập lớn số `BTL-01`)  
> **Đơn vị:** Khoa Công nghệ thông tin — Trường Đại học Thủy Lợi (TLU)  
> **Phiên bản giao diện:** Figma Design System `v3.0` (Indigo Light `#FFFFFF` & Soft Charcoal-Indigo Dark `#121620`, tương phản WCAG AA ≥ 4.5:1)

---

## 1. Thông tin chung về Đề tài

- **Tên sản phẩm:** **CalculusLab** — Nền tảng web hỗ trợ giảng dạy và học tập trực quan môn Toán cao cấp (Giải tích 1 & Giải tích 2).
- **Mã đề tài:** `BTL-01` (Học phần `CSE122`).
- **Loại sản phẩm:** Ứng dụng Web Frontend nhiều trang, phân quyền **4 vai trò** (**Khách**, **Sinh viên**, **Giảng viên**, **Quản trị viên**), kết nối dữ liệu Mock API (`JSON Server :3000` tự động fallback sang `localStorage` từ `db.json`).
- **Phạm vi thực hiện:** **27 màn hình HTML5 ngữ nghĩa** (18 màn hình chức năng theo 4 vai trò + 9 màn hình dùng chung), đáp ứng đa thiết bị (`390px → 1440px`) và 2 chế độ giao diện Sáng/Tối.

---

## 2. Thành viên Nhóm & Phân công Nhiệm vụ

Nhóm phân công theo nguyên tắc **lát cắt dọc trọn gói** (*Figma → HTML → CSS → JS → Dữ liệu → Responsive → Nhánh Git → Commit → PR → Video OBS*) kết hợp **trách nhiệm chéo**:

| Mã SV | Họ và tên | Email học vụ / Tài khoản GitHub | Vai trò & Màn hình phụ trách chính | Trách nhiệm chéo bắt buộc |
| :---: | :--- | :--- | :--- | :--- |
| **SV1** *(Nhóm trưởng)* | **Nguyễn Mạnh Cường** | `241001@e.tlu.edu.vn`<br>`@mhczbz` | **Khách (3 màn):** `index.html`, `courses.html`, `gallery.html`<br>**Sinh viên (6 màn):** `student-dashboard.html`, `lesson-view.html`, `practice.html`, `exam-taking.html`, `my-progress.html`, `flashcards.html`<br>**Đồng phụ trách:** `xp-shop.html` | Engine đồ thị Canvas 2D (`graph-engine.js`), 3 điểm nhấn trực quan Giải tích, quản lý bảng Trello |
| **SV2** | **Doãn Tuấn Anh** | `gv.tuananh@tlu.edu.vn`<br>`@tuan-data` | **Giảng viên (6 màn):** `teacher-dashboard.html`, `lesson-editor.html`, `assignment-manager.html`, `grading.html`, `class-stats.html`, `question-bank.html` | Thiết kế `db.json` (Mock API), tầng dữ liệu `js/api.js`, quản trị kho GitHub & Review PR |
| **SV3** | **Từ Thị Trà My** | `admin.tramy@tlu.edu.vn`<br>`@bethotrang2811-coder` | **Quản trị viên (3 màn):** `admin-dashboard.html`, `admin-users.html`, `admin-courses.html`<br>**Dùng chung & Xác thực (8 màn):** `login.html`, `register.html`, `forgot-password.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html`, `404.html` | Hệ thống thiết kế Light/Dark (`theme.css`, `style.css`, `responsive.css`), Shared App Shell (`layout.js`), RBAC (`auth.js`), **nhất quán toàn dự án, kiểm thử tích hợp & phát hành `main`** |

Chi tiết xem thêm tại [docs/team-assignment.md](docs/team-assignment.md).

---

## 3. Bối cảnh, Vấn đề & Mục tiêu Sản phẩm

- **Vấn đề thực tiễn:** Sinh viên kỹ thuật và CNTT thường khó hình dung các khái niệm trừu tượng của Giải tích 1–2 như hội tụ cát tuyến về tiếp tuyến khi $\Delta x \to 0$, ý nghĩa hình học tổng diện tích $n$ hình chữ nhật Riemann, hay các bước biến đổi dài (quy tắc L'Hôpital, tích phân từng phần, chuỗi lũy thừa).
- **Mục tiêu của CalculusLab:**
  1. Trực quan hóa đạo hàm, tích phân và đồ thị hàm số bằng **HTML5 Canvas 2D tương tác theo thời gian thực**.
  2. Rèn luyện tư duy giải toán qua **lời giải tự luận từng bước (Tiến/Lùi + Highlight)** và **thẻ Flashcards công thức 3D**.
  3. Khép kín quy trình đào tạo **4 vai trò** (Khách xem thử → Sinh viên học/thi → Giảng viên soạn bài/chấm điểm/cảnh báo → Quản trị viên duyệt tài khoản/kiểm duyệt bài giảng) với quy tắc **CRUD mềm** bảo toàn lịch sử học vụ.

Chi tiết đề cương xem tại [docs/project-proposal.md](docs/project-proposal.md).

---

## 4. Liên kết Dự án Chính thức

- **Kho mã nguồn GitHub:** https://github.com/tuan-data/cse122-CalculusLab-SieuDangCap
- **Bảng Trello Kanban (5 cột):** https://trello.com/b/yuAPr5m4/calculuslabsieudangcap
- **Thiết kế Figma UI/UX v3.0:** https://www.figma.com/design/6sSAhE6WbNBbkRespnJSHX/CalculusLab-%E2%80%94-Demo-UI-UX--CSE122-BTL-01-?node-id=8-4&t=p8CoOwrgdtLMoYiX-1 *(lưu tại [design/figma-link.txt](design/figma-link.txt))*
- **Thư mục ảnh xuất Mockup:** `design/mockups/`
- **Bộ tài liệu kỹ thuật & minh chứng:**
  - Đề cương & Luồng người dùng: [docs/project-proposal.md](docs/project-proposal.md)
  - Bảng kiểm kê 27 màn hình: [docs/screen-inventory.md](docs/screen-inventory.md) *(đồng bộ với [docs/screen-list.md](docs/screen-list.md))*
  - Phân công nhóm: [docs/team-assignment.md](docs/team-assignment.md)
  - Minh chứng chuỗi Git – Trello – Video OBS: [docs/obs-evidence.md](docs/obs-evidence.md)
  - Báo cáo khai báo sử dụng AI: [docs/ai-usage-report.md](docs/ai-usage-report.md)
  - Tài liệu kỹ thuật & vận hành bổ sung: [Kiến trúc Đồ thị](docs/graph-engine-guide.md) · [Lược đồ `db.json`](docs/data-schema.md) · [Ma trận RBAC](docs/rbac-matrix.md) · [Checklist QA](docs/qa-checklist.md) · [Hướng dẫn Khách/SV](docs/student-user-guide.md) · [Triển khai](docs/deployment-guide.md) · [Hệ thống Thiết kế](docs/design-system-reference.md) · [CHANGELOG](CHANGELOG.md) · [CONTRIBUTING](CONTRIBUTING.md) · [SECURITY](SECURITY.md)

---

## 5. Kiến trúc Hệ thống & Cấu trúc Thư mục

```text
cse122-CalculusLab-SieuDangCap/
├── index.html                  # Trang chủ giới thiệu (Vai trò Khách - G-01)
├── db.json                     # Cơ sở dữ liệu Mock API (courses, chapters, lessons, users, submissions, auditLogs...)
├── package.json                # Cấu hình script chạy json-server (:3000)
├── README.md                   # Tài liệu tổng quan dự án (đủ 16 mục Phụ lục E)
├── assets/
│   ├── icons/                  # Logo SVG & bộ biểu tượng điều hướng / phòng thi
│   └── images/                 # Hình minh họa đồ thị, lỗi 403/404, logo
├── css/
│   ├── theme.css               # Design Tokens Light/Dark Mode & các bảng màu Accent XP
│   ├── style.css               # Hệ thống bố cục Shared App Shell, Card, Table, Badge, Modal
│   └── responsive.css          # Quy tắc Responsive 390px -> 1440px, Offcanvas & Touch >= 44px
├── design/
│   ├── figma-link.txt          # Liên kết trực tiếp file Figma v3.0
│   └── mockups/                # Ảnh màn hình xuất từ Figma theo 4 vai trò
├── docs/
│   ├── project-proposal.md     # Bối cảnh, Vấn đề, Mục tiêu, 4 Vai trò & Luồng người dùng
│   ├── screen-inventory.md     # Bảng kiểm kê màn hình chuẩn (27 màn hình)
│   ├── screen-list.md          # Danh mục kiểm kê đồng bộ theo mã màn hình
│   ├── team-assignment.md      # Bảng phân công chi tiết SV1, SV2, SV3
│   ├── obs-evidence.md         # Bảng liên kết Màn hình - Task Trello - Nhánh - Commit - Video OBS
│   └── ai-usage-report.md      # Báo cáo khai báo sử dụng AI theo từng thành viên
├── js/
│   ├── api.js                  # Tầng dữ liệu kép JSON Server (:3000) <-> localStorage + BroadcastChannel
│   ├── auth.js                 # Xác thực, phân quyền RBAC 4 vai trò (enforceRole), giới hạn 3 lượt Khách
│   ├── layout.js               # Shared App Shell (GuestTopNav, Sidebar, Offcanvas, Avatar Engine, Toast/Confirm)
│   ├── main.js                 # KaTeX, 9 trạng thái UI, phân trang, xuất CSV/JSON & điều khiển 8 màn dùng chung
│   └── modules/
│       ├── graph-engine.js     # Engine vẽ đồ thị HTML5 Canvas 2D (pan, zoom, tiếp tuyến, tổng Riemann)
│       ├── guest.js            # Logic 3 màn Khách (index, courses, gallery)
│       ├── student.js          # Logic 6 màn Sinh viên (dashboard, lesson-view, practice, exam, progress, flashcards)
│       ├── lecturer.js         # Logic 6 màn Giảng viên (dashboard, editor, assignment, grading, stats, question-bank)
│       ├── admin.js            # Logic 3 màn Quản trị viên (dashboard, users, courses & kiểm duyệt bài giảng)
│       └── rewards.js          # Logic Cửa hàng Đổi thưởng XP & Avatar Studio
└── pages/                      # 26 tệp giao diện theo vai trò và dùng chung (kebab-case)
```

---

## 6. Công nghệ Sử dụng (Thuần Frontend chuẩn CSE122)

- **HTML5 ngữ nghĩa** (`header`, `nav`, `main`, `aside`, `section`, `article`, `footer`, thuộc tính ARIA).
- **CSS3 Custom Properties (`var(--cl-*)`) + Bootstrap 5.3.3 (CDN) + Bootstrap Icons 1.11.3** — tách rõ `theme.css`, `style.css`, `responsive.css`.
- **Vanilla JavaScript (ES Modules)** — kiến trúc module tách lớp sạch (`api.js` → `auth.js` → `layout.js` → `main.js` → `modules/*.js`), không phụ thuộc framework nặng.
- **HTML5 Canvas 2D DPI-aware (`devicePixelRatio`)** cho đồ thị hàm số động, tiếp tuyến và tổng Riemann.
- **KaTeX 0.16.11 (CDN)** hiển thị công thức Giải tích sắc nét.
- **Chart.js 4.4.3 (CDN)** cho biểu đồ tiến độ học tập, phổ điểm lớp học và thống kê quy mô quản trị.
- **JSON Server `^0.17.4` & `localStorage` Sync** (tự động đồng bộ đa tab qua `BroadcastChannel` và `storage` event).

---

## 7. Hướng dẫn Cài đặt & Chạy Dự án

Nhờ tầng dữ liệu kép trong `js/api.js`, hệ thống chạy được ngay theo **2 cách**:

### Cách 1: Chạy nhanh bằng VS Code Live Server (Khuyến nghị khi chấm nhanh)
1. Mở thư mục dự án `cse122-CalculusLab-SieuDangCap` trong **Visual Studio Code**.
2. Nhấn chuột phải vào `index.html` → chọn **Open with Live Server** (ví dụ `http://127.0.0.1:5500/index.html`).
3. Hệ thống tự động nạp dữ liệu gốc từ `db.json` vào `localStorage` và đồng bộ đầy đủ CRUD chéo giữa 4 vai trò.

### Cách 2: Chạy kèm JSON Server REST API (`http://localhost:3000`)
```bash
npm install
npm run api
```
1. Lệnh `npm run api` khởi chạy `json-server --watch db.json --port 3000`.
2. Mở `index.html` qua Live Server — `js/api.js` tự động phát hiện cổng `:3000` đang hoạt động và lưu trực tiếp mọi thao tác CRUD xuống `db.json`.
3. Để đưa dữ liệu thử nghiệm về trạng thái chuẩn ban đầu trước khi quay Video OBS, vào **Cài đặt (`pages/settings.html`)** → bấm **Khôi phục dữ liệu gốc `db.json`**.

---

## 8. Tài khoản Demo 4 Vai trò & Ma trận Phân quyền RBAC

Tại trang `pages/login.html`, có sẵn **4 thẻ Đăng nhập nhanh 1-Click** (mật khẩu chung: `Password123!`):

| Vai trò (`role`) | Tài khoản Demo | Email / Mật khẩu | Trang chủ sau đăng nhập | Phạm vi được phép truy cập (`ROLE_ALLOWED_PAGES`) |
| :--- | :--- | :--- | :--- | :--- |
| **Khách (`guest`)** | Truy cập tự do | *(Không cần đăng nhập)* | `index.html` | `index.html`, `courses.html`, `gallery.html` *(giới hạn 3 lượt tương tác thử)*, `login`, `register`, `forgot-password` |
| **Sinh viên (`student`)** | Nguyễn Mạnh Cường<br>Đỗ Minh Châu *(Cảnh báo)* | `241001@e.tlu.edu.vn`<br>`241008@e.tlu.edu.vn`<br>Pass: `Password123!` | `pages/student-dashboard.html` | 6 màn Sinh viên + `xp-shop`, `courses`, `gallery`, `profile`, `settings`, `notifications` |
| **Giảng viên (`lecturer`)** | TS. Doãn Tuấn Anh | `gv.tuananh@tlu.edu.vn`<br>Pass: `Password123!` | `pages/teacher-dashboard.html` | 6 màn Giảng viên + `xp-shop`, `courses`, `gallery`, `profile`, `settings`, `notifications` |
| **Quản trị viên (`admin`)** | Từ Thị Trà My | `admin.tramy@tlu.edu.vn`<br>Pass: `Password123!` | `pages/admin-dashboard.html` | 3 màn Quản trị (`admin-dashboard`, `admin-users`, `admin-courses`) + `xp-shop`, `courses`, `gallery`, `profile`, `settings`, `notifications` |

- **Bảo vệ tuyến đường (`enforceRole` trong `js/auth.js`):**
  - Chưa đăng nhập mà truy cập trang nội bộ → tự chuyển về `pages/login.html?next=...` (kiểm tra an toàn qua `resolveSafeNextPath`).
  - Đã đăng nhập nhưng mở URL trái vai trò (ví dụ Sinh viên mở `pages/admin-users.html`) → tự chuyển sang `pages/403.html?from=...`.
  - Tài khoản bị Quản trị viên chuyển sang `disabled` hoặc đang `pending`/`rejected` → bị chặn đăng nhập và hiển thị đúng lý do.

---

## 9. Danh mục 27 Màn hình Hệ thống

Hệ thống bao gồm **27 tệp HTML** đặt tên tiếng Anh chữ thường chuẩn `kebab-case`:
- **Vai trò Khách (3 màn — SV1):** `index.html`, `pages/courses.html`, `pages/gallery.html`.
- **Vai trò Sinh viên (6 màn — SV1):** `pages/student-dashboard.html`, `pages/lesson-view.html`, `pages/practice.html`, `pages/exam-taking.html`, `pages/my-progress.html`, `pages/flashcards.html`.
- **Vai trò Giảng viên (6 màn — SV2):** `pages/teacher-dashboard.html`, `pages/lesson-editor.html`, `pages/assignment-manager.html`, `pages/grading.html`, `pages/class-stats.html`, `pages/question-bank.html`.
- **Vai trò Quản trị viên (3 màn — SV3):** `pages/admin-dashboard.html`, `pages/admin-users.html`, `pages/admin-courses.html`.
- **Màn hình dùng chung (9 màn — SV3 phụ trách 8 màn, đồng phụ trách `xp-shop.html` với SV1):** `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/profile.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`, `pages/xp-shop.html`.

Bảng kiểm kê đầy đủ từng màn, thao tác CRUD mềm và trạng thái UI xem tại [docs/screen-inventory.md](docs/screen-inventory.md).

---

## 10. Ba Điểm nhấn Trực quan hóa Kiến thức Giải tích (25% điểm)

1. **Đồ thị hàm số động Canvas 2D & Mô phỏng hình học Đạo hàm / Tích phân** (`index.html`, `pages/gallery.html`, `pages/lesson-view.html`, `pages/lesson-editor.html`):
   - Cho phép chọn/nhập hàm $y = f(x)$, kéo trục tọa độ (`pan`), thu phóng (`zoom`), di chuột xem tooltip $(x, f(x))$.
   - Thanh trượt trực tiếp tham số $x_0, \Delta x$ minh họa đường cát tuyến hội tụ về tiếp tuyến $f'(x_0)$ và thanh trượt $a, b, n$ minh họa tổng diện tích $n$ hình chữ nhật Riemann.
2. **Lời giải tự luận từng bước Tiến/Lùi & Tô sáng (Highlight)** (`pages/practice.html`):
   - Tách lời giải Giải tích (giới hạn L'Hôpital, tích phân từng phần, chuỗi hội tụ) thành từng bước rõ ràng, bấm `Bước trước / Bước tiếp` để mở dần và ẩn đáp án cuối cho đến bước kết luận.
3. **Thẻ công thức Giải tích lật 3D (Flashcards)** (`pages/flashcards.html`):
   - Lật 2 mặt công thức sắc nét bằng KaTeX, phân loại *Đã thuộc / Cần ôn lại* đồng bộ vào hồ sơ sinh viên và tích hợp Mini Quiz ôn tập nhanh.

---

## 11. Quy tắc CRUD mềm & Kiểm thử 9 Trạng thái Giao diện (UI States)

- **Nguyên tắc CRUD mềm (không xóa cứng dữ liệu nghiệp vụ):**
  - Tài khoản: `active` ↔ `pending` / `rejected` *(kèm lý do)* / `disabled` *(khóa mềm, giữ lịch sử học tập)*.
  - Khóa học, Chương, Câu hỏi, Thông báo: `active` ↔ `archived` *(lưu trữ mềm / mở lại)*.
  - Bài giảng: `pending` → `completed` *(đã duyệt xuất bản)* / `rejected` *(từ chối kèm lý do)* / `archived`.
  - Bài tập & Đề kiểm tra: `active` → `closed` / `cancelled`.
- **Bao phủ trạng thái hệ thống & cách kiểm thử nhanh khi bảo vệ:**
  Mọi trang dữ liệu động đều hỗ trợ kiểm thử trực tiếp bằng tham số URL mà không bị văng đăng xuất:
  - `?state=loading` — hiển thị Spinner & Skeleton Loading trong `1.4s` trước khi nạp dữ liệu.
  - `?state=empty` — hiển thị Empty State kèm nút **Đặt lại bộ lọc / Tải lại dữ liệu chuẩn**.
  - `?state=error` — hiển thị Error State kèm thông báo lỗi và nút **Kết nối & Tải lại**.

---

## 12. Thiết kế Responsive (`390px → 1440px`) & Giao diện Sáng / Tối

- **Chuẩn tương phản WCAG AA (≥ 4.5:1):**
  - Chế độ Sáng (mặc định): nền `#FFFFFF`, bề mặt phụ `#F8FAFC`, chữ chính `#0F172A`, màu chủ đạo Indigo `#4F46E5`.
  - Chế độ Tối dịu mắt (Soft Charcoal-Indigo): nền `#121620`, thẻ `#191F2C`, chữ `#D8DEE9`.
- **Chống chớp màn hình (Zero-FOUC):** Đoạn script khởi tạo nhẹ trong `<head>` của mọi trang HTML đọc `calculuslab_theme_v30` trước khi vẽ DOM.
- **Tối ưu Mobile `390px` (`css/responsive.css`):**
  - Dưới `992px`, Sidebar trái cố định tự động chuyển thành **Bootstrap Offcanvas** trượt ngang; nút đổi Sáng/Tối nằm gọn trong Offcanvas.
  - Nút bấm, ô nhập liệu và mục menu đạt kích thước chạm tối thiểu `44×44px`, chống tràn ngang (`overflow-x: clip`), ô Quick Search thu gọn thành nút kính lúp trên màn `≤ 400px`.

---

## 13. Quy trình Git, Pull Request & Quản lý Trello

- **Cấu trúc nhánh:**
  - `main`: Nhánh phát hành cuối cùng (chỉ merge từ `dev` sau khi SV3 kiểm thử tích hợp hoàn tất).
  - `dev`: Nhánh tích hợp chung của nhóm.
  - `feature/*`, `feat/*`, `fix/*`: Nhánh tính năng riêng cho từng thành viên/task (ví dụ: `feature/home-page`, `feature/sv2-lecturer-core-html`, `feature/sv3-v3-update`).
- **Quy chuẩn commit:** Conventional Commits bằng tiếng Anh rõ ngữ nghĩa (`feat:`, `fix:`, `style:`, `refactor:`, `docs:`), không commit gộp kiểu `"update"` / `"done"` và không push trực tiếp lên `main`.
- **Quy trình Review & Kanban:** Mỗi thẻ công việc trên Trello đi qua đủ 5 cột (`Tồn đọng → Cần làm → Đang làm → Chờ duyệt → Hoàn thành`), gắn đúng người phụ trách, tên nhánh, link Pull Request đã được thành viên khác review và link Video OBS.

---

## 14. Minh chứng Video OBS & Luyện tập Bảo vệ

- **Nguyên tắc:** Mỗi màn hình đã duyệt trong bảng kiểm kê có 1 video OBS minh chứng đặt tên theo chuẩn `SV1-01-index.mp4`, `SV2-01-grading.mp4`, `SV3-01-admin-dashboard.mp4`...
- **Cấu trúc bắt buộc trong mỗi video:** Có mặt + giọng nói → Mở Figma giải thích thiết kế → Mở mã nguồn HTML/CSS/JS giải thích → Sửa trực tiếp 1 chi tiết nhỏ rồi chạy kiểm chứng → Commit lên GitHub nói rõ Task / Nhánh / Commit.
- **Bảng đối chiếu đầy đủ chuỗi minh chứng** lưu tại [docs/obs-evidence.md](docs/obs-evidence.md).

---

## 15. Khai báo Sử dụng Công cụ AI & Tính năng AI Tùy chọn

- Nhóm tuân thủ quy định liêm chính học thuật (Mục 21 — Hướng dẫn BTL CSE122): khai báo minh bạch mọi công cụ AI hỗ trợ thiết kế/lập trình, tách bạch phần sinh viên tự kiểm chứng và làm chủ mã nguồn tại [docs/ai-usage-report.md](docs/ai-usage-report.md).
- Đối với cấu hình khóa API tùy chọn tại `pages/settings.html` (Cổng AI Giải tích Hybrid), hệ thống **không hardcode bất kỳ API key nào trong mã nguồn** — khóa chỉ lưu tạm theo phiên trong `sessionStorage` (`calculuslab_gemini_api_key_v30`) và tự xóa khi đóng tab.

---

## 16. Hạn chế hiện tại & Hướng phát triển Tương lai

- **Hạn chế hiện tại:**
  - Chạy thuần Frontend kết hợp Mock API (`db.json` / `localStorage`), chưa có cơ sở dữ liệu quan hệ phía máy chủ và xác thực JWT/OAuth2 thực tế.
  - Biểu thức toán học nâng cao ở trang luyện tập chủ yếu dựa trên bộ ngân hàng câu hỏi mẫu của Giải tích 1–2.
- **Hướng phát triển tiếp theo:**
  - Xây dựng Backend REST API chuẩn (Node.js/Express hoặc Spring Boot + PostgreSQL) thay thế tầng Mock API mà vẫn giữ nguyên hợp đồng dữ liệu của `js/api.js`.
  - Bổ sung vẽ mặt cong 3D trực tiếp bằng WebGL cho Giải tích 2 (hàm hai biến, tích phân bội) và xuất bảng điểm/đề thi ra định dạng PDF/LaTeX.
