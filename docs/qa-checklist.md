# Checklist Kiểm thử Thủ công (Manual QA) — CalculusLab v3.0

Tài liệu dùng để kiểm chứng nhanh toàn bộ hệ thống trước khi merge PR hoặc quay video OBS bảo vệ học phần `CSE122`.

---

## 1. Phân quyền 4 vai trò (RBAC) & Protected Routes
- [ ] **Khách (`guest`):** Truy cập được `index.html`, `pages/courses.html`, `pages/gallery.html`; bị giới hạn đúng 3 lượt dùng thử công cụ mô phỏng.
- [ ] **Chặn chưa đăng nhập:** Mở trực tiếp `pages/student-dashboard.html` khi chưa đăng nhập → tự chuyển về `pages/login.html?next=...`.
- [ ] **Chặn trái vai trò (`403`):** Đăng nhập Sinh viên rồi mở `pages/admin-users.html` hoặc `pages/grading.html` → tự chuyển sang `pages/403.html?from=...`.
- [ ] **Khóa mềm tài khoản:** Quản trị viên chuyển tài khoản sang `disabled` → tài khoản bị chặn đăng nhập và hiển thị đúng lý do.
- [ ] **Tài khoản chờ duyệt:** Đăng ký mới với vai trò Giảng viên → trạng thái `pending`, nhận thông báo chờ duyệt, xuất hiện trong hàng đợi Quản trị viên.

## 2. Ba Điểm nhấn Trực quan hóa Giải tích
- [ ] **Đồ thị Canvas 2D (`index.html`, `gallery.html`, `lesson-view.html`, `lesson-editor.html`):**
  - Nhập hàm $y = f(x)$, kéo trục (`pan`), phóng to/thu nhỏ (`zoom`), xem tooltip tọa độ $(x, f(x))$.
  - Trượt tham số $x_0, \Delta x$ thấy đường cát tuyến hội tụ về tiếp tuyến $f'(x_0)$.
  - Trượt $a, b, n$ thấy tổng diện tích $n$ hình chữ nhật Riemann cập nhật tức thời.
- [ ] **Lời giải tự luận từng bước (`pages/practice.html`):** Nút `Bước trước / Bước tiếp` mở từng bước có highlight, ẩn kết quả cuối cho đến bước kết luận.
- [ ] **Flashcards 3D (`pages/flashcards.html`):** Lật 2 mặt công thức KaTeX rõ nét, phân loại *Đã thuộc / Cần ôn lại*, trộn thẻ và làm lại Mini Quiz hoạt động bình thường.

## 3. Kiểm thử 9 Trạng thái Giao diện (UI States)
Kiểm tra trên các trang dữ liệu động với tham số URL (không bị đăng xuất nhầm):
- [ ] `?state=loading` — Hiển thị Skeleton / Spinner tải dữ liệu rồi nạp nội dung bình thường.
- [ ] `?state=empty` — Hiển thị Empty State kèm nút đặt lại bộ lọc / tải lại dữ liệu chuẩn.
- [ ] `?state=error` — Hiển thị Error State kèm nút kết nối & tải lại.

## 4. Quy tắc CRUD mềm & Đồng bộ dữ liệu
- [ ] Không có thao tác xóa cứng dữ liệu nghiệp vụ (chỉ chuyển trạng thái `archived` / `disabled` / `closed` / `cancelled`).
- [ ] Mở 2 tab trình duyệt cùng lúc → thay đổi dữ liệu ở tab 1 được đồng bộ sang tab 2 qua `BroadcastChannel` / `storage` event.
- [ ] Nút **Khôi phục dữ liệu gốc `db.json`** tại `pages/settings.html` đưa dữ liệu thử nghiệm về trạng thái chuẩn ban đầu.

## 5. Giao diện Sáng / Tối & Responsive (`390px → 1440px`)
- [ ] Chuyển đổi **Light Mode ↔ Dark Mode** trên mọi màn hình không bị chớp trắng (Zero-FOUC) và đảm bảo độ tương phản đọc rõ.
- [ ] Trên màn hình mobile `390px`: không tràn ngang (`overflow-x`), Sidebar chuyển sang Offcanvas trượt mượt, các nút bấm đạt vùng chạm tối thiểu `44×44px`.
- [ ] Kiểm tra DevTools Console: không phát sinh lỗi `Uncaught Error` hay lỗi 404 tài nguyên cục bộ.
