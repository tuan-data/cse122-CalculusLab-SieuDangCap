## Mô tả thay đổi
<!-- Mô tả ngắn gọn mục tiêu và phạm vi thay đổi của Pull Request này -->

## Liên kết liên quan
- **Thẻ Trello:** <!-- Dán link thẻ Trello tại đây -->
- **Màn hình / Module liên quan:** <!-- VD: pages/lesson-view.html, js/modules/graph-engine.js -->
- **Video OBS minh chứng (nếu có):** <!-- Tên file hoặc link video OBS -->

## Loại thay đổi
- [ ] `feat`: Tính năng mới
- [ ] `fix`: Sửa lỗi
- [ ] `style` / `a11y`: Giao diện, responsive, accessibility
- [ ] `refactor` / `perf`: Tái cấu trúc / tối ưu hiệu năng
- [ ] `docs` / `chore`: Tài liệu, cấu hình repo

## Checklist kiểm thử trước khi Review (CSE122)
- [ ] Không làm thay đổi sai cấu trúc thư mục và quy ước đặt tên `kebab-case`
- [ ] Đã kiểm tra phân quyền RBAC 4 vai trò (`guest`, `student`, `lecturer`, `admin`)
- [ ] Đã kiểm tra cả 2 chế độ giao diện **Light / Dark Mode** (không lỗi tương phản)
- [ ] Đã kiểm tra Responsive từ `390px` đến `1440px` (không tràn ngang)
- [ ] Đã kiểm tra đồng bộ dữ liệu (`db.json` / `localStorage`) và nguyên tắc CRUD mềm
- [ ] Không để lại lỗi Console hay thông tin nhạy cảm / API key trong mã nguồn
