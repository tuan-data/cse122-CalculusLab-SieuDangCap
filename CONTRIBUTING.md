# Hướng dẫn Đóng góp & Quy trình Git (CONTRIBUTING)

Tài liệu quy ước quy trình làm việc nhóm trên kho mã nguồn **CalculusLab** (`CSE122 — BTL-01`).

## 1. Quy ước nhánh (Branching Strategy)
- `main`: Nhánh phát hành ổn định; **không push trực tiếp**, chỉ merge qua Pull Request đã được review.
- `dev`: Nhánh tích hợp chung của nhóm.
- Nhánh công việc cá nhân đặt tên rõ tiền tố và phạm vi:
  - `feat/<mo-ta-ngan>` hoặc `feature/<thanh-vien>-<chuc-nang>`
  - `fix/<mo-ta-loi>`
  - `docs/<mo-ta-tai-lieu>`
  - `chore/<mo-ta-cau-hinh>`

## 2. Quy chuẩn Commit (Conventional Commits)
Mỗi commit chỉ giải quyết **1 mục tiêu cụ thể**, viết bằng tiếng Anh ngắn gọn theo mẫu:

```text
<type>(<scope>): <mo ta ngan gon>
```

Các loại `type` sử dụng trong dự án:
- `feat`: Thêm chức năng hoặc màn hình mới.
- `fix`: Sửa lỗi logic, bảo mật, UI, SEO hoặc accessibility.
- `docs`: Cập nhật tài liệu, README, JSDoc, checklist QA.
- `style`: Định dạng CSS/code không thay đổi hành vi.
- `refactor`: Tái cấu trúc mã nguồn giữ nguyên chức năng.
- `perf`: Tối ưu hiệu năng (debounce, cache, hủy instance Chart.js...).
- `chore`: Cấu hình repo (`.gitignore`, `.editorconfig`, template GitHub, `package.json`).

## 3. Quy chuẩn trước khi mở Pull Request
1. Kiểm tra không phát sinh lỗi trên DevTools Console.
2. Kiểm tra đầy đủ 2 chế độ **Light / Dark Mode** và responsive **`390px → 1440px`**.
3. Không phá vỡ quy tắc **CRUD mềm** và phân quyền **RBAC 4 vai trò**.
4. Điền đầy đủ mẫu [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) kèm link thẻ Trello và video OBS minh chứng (nếu có).
