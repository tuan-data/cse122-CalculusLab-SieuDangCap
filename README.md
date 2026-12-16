# CalculusLab — Hệ thống Hỗ trợ Giảng dạy và Học tập môn Toán cao cấp (Giải tích 1–2)

> **Học phần:** Phát triển Web cơ bản (`CSE122` — Bài tập lớn số 01)  
> **Trường:** Đại học Thủy Lợi (TLU)  
> **Phiên bản giao diện:** Figma Design System `v3.0` (Indigo Light `#FFFFFF` & Soft Charcoal-Indigo Dark `#121620`, WCAG AA >= 4.5:1)

---

## 1. Liên kết Dự án Chính thức

- **Figma UI/UX v3.0:** https://www.figma.com/design/6sSAhE6WbNBbkRespnJSHX/CalculusLab-%E2%80%94-Demo-UI-UX--CSE122-BTL-01-?node-id=138-2
- **Trello Quản lý Tiến độ (Kanban):** https://trello.com/b/yuAPr5m4/calculuslabsieudangcap
- **GitHub Repository:** https://github.com/tuan-data/cse122-CalculusLab-SieuDangCap

---

## 2. Thành viên Nhóm & Phân công

| Mã vai trò | Họ và tên | Email | Phụ trách chính |
| :--- | :--- | :--- | :--- |
| **SV1 (Nhóm trưởng)** | **Nguyễn Mạnh Cường** | `241001@e.tlu.edu.vn` | Vai trò Khách (3 màn) + Vai trò Sinh viên (6 màn) + Đồ thị Canvas 2D, Tiếp tuyến, Tổng Riemann, Flashcards 3D |
| **SV2** | **Doãn Tuấn Anh** | `gv.tuananh@tlu.edu.vn` | Vai trò Giảng viên (6 màn) + Mock API `db.json` (8 thực thể), Soạn bài KaTeX, Chấm bài & Biểu đồ phổ điểm Chart.js |
| **SV3** | **Từ Thị Trà My** | `admin.tramy@tlu.edu.vn` | Vai trò Quản trị viên (3 màn) + Màn hình dùng chung & Xác thực RBAC (8 màn), Kiểm duyệt & Responsive Mobile `390px` |

---

## 3. Hướng dẫn Cài đặt & Chạy Dự án

Hệ thống hỗ trợ **2 chế độ chạy song song** nhờ tầng dữ liệu thông minh `js/api.js`:

### Cách 1: Mở nhanh bằng VS Code Live Server (Không cần cài đặt backend)
1. Mở thư mục `cse122-CalculusLab-SieuDangCap` trong **Visual Studio Code**.
2. Nhấn chuột phải vào `index.html` → chọn **Open with Live Server** (cổng `5500`).
3. Hệ thống tự động nạp dữ liệu từ `db.json` vào `localStorage` và đồng bộ đầy đủ mọi thao tác CRUD chéo giữa 4 vai trò.

### Cách 2: Chạy kèm JSON Server REST API (`:3000`)
```bash
npm install
npm run api
```
Sau khi `json-server --watch db.json --port 3000` khởi động tại `http://localhost:3000`, mở `index.html` qua Live Server — `js/api.js` sẽ tự động chuyển sang kết nối REST API trực tiếp với `db.json`.

---

## 4. Tài khoản Demo 4 Vai trò (Mật khẩu chung: `Password123!`)

Tại trang `pages/login.html`, giảng viên chấm bài có thể nhấn chọn nhanh **1-Click** vào 4 thẻ tài khoản mẫu:

1. **Khách (Guest):** Truy cập tự do `index.html`, `pages/courses.html`, `pages/gallery.html` (giới hạn 3 lượt vẽ/thu phóng thử trên Gallery trước khi mở Modal nhắc đăng nhập).
2. **Sinh viên (`student`):**
   - Nguyễn Mạnh Cường — `241001@e.tlu.edu.vn` / `Password123!`
   - Đỗ Minh Châu (SV diện cảnh báo học vụ) — `241008@e.tlu.edu.vn` / `Password123!`
3. **Giảng viên (`lecturer`):**
   - TS. Doãn Tuấn Anh — `gv.tuananh@tlu.edu.vn` / `Password123!`
4. **Quản trị viên (`admin`):**
   - Từ Thị Trà My — `admin.tramy@tlu.edu.vn` / `Password123!`

---

## 5. Công nghệ Sử dụng (Thuần Frontend chuẩn CSE122)

- **HTML5 ngữ nghĩa + CSS3 Custom Properties + Bootstrap 5.3.3 (CDN)**
- **Vanilla JavaScript (ES Modules)** — tách bạch `api.js`, `auth.js`, `layout.js`, `main.js` và `modules/{graph-engine,guest,student,lecturer,admin}.js`
- **HTML5 Canvas 2D DPI-aware** cho đồ thị hàm số động, tiếp tuyến $f'(x_0)$ và tổng Riemann
- **KaTeX 0.16.11 (CDN)** hiển thị công thức Giải tích sắc nét
- **Chart.js 4.4.3 (CDN)** cho biểu đồ tiến độ, phổ điểm và phân tích độ khó câu hỏi
