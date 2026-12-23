# Tài liệu Tham chiếu Hệ thống Thiết kế (Design System v3.0)

Tài liệu tóm tắt hệ thống biến CSS và quy tắc đáp ứng trong [css/theme.css](../css/theme.css), [css/style.css](../css/style.css) và [css/responsive.css](../css/responsive.css).

---

## 1. Chế độ Sáng / Tối & Tương phản WCAG AA

| Token CSS | Light Mode (`data-bs-theme="light"`) | Dark Mode (`data-bs-theme="dark"`) | Vai trò |
| :--- | :--- | :--- | :--- |
| `--cl-bg` | `#FFFFFF` | `#121620` | Nền trang chính |
| `--cl-card-bg` | `#FFFFFF` | `#191F2C` | Nền thẻ nội dung |
| `--cl-surface-sub` | `#F8FAFC` | `#161B26` | Bề mặt phụ / Sidebar |
| `--cl-text` | `#0F172A` | `#D8DEE9` | Chữ nội dung chính (tương phản ≥ 4.5:1) |
| `--cl-primary` | `#4F46E5` | `#5258B8` | Màu chủ đạo Indigo |
| `--cl-accent` | `#0E7490` | `#22D3EE` | Điểm nhấn kỹ thuật & đồ thị |

## 2. Gói Cá nhân hóa Cửa hàng XP (`<html>` Data Attributes)
- `data-accent`: `teal` | `emerald` | `rose` | `violet` *(mặc định Indigo)*.
- `data-bg-pattern`: `math-grid` | `dot-grid` *(họa tiết lưới toán học nhẹ)*.
- `data-card-skin`: `glass` *(hiệu ứng thẻ kính mờ)*.
- **Zero-FOUC:** Mọi trang HTML chạy đoạn script inline nhẹ trong `<head>` đọc `calculuslab_theme_v30` và `calculuslab_appearance_v30` trước khi trình duyệt vẽ DOM.

## 3. Breakpoints Responsive (`390px → 1440px`)
- **`≥ 992px` (Desktop):** Sidebar trái cố định, Topbar đầy đủ nút đổi Sáng/Tối và Quick Search.
- **`< 992px` (Tablet & Mobile):** Sidebar tự chuyển sang Bootstrap Offcanvas trượt ngang; nút đổi Sáng/Tối chuyển gọn vào Offcanvas; các nút chạm và ô nhập đảm bảo `min-height: 44px`.
- **`≤ 400px` (Mobile nhỏ `390px`):** Chống tràn ngang (`overflow-x: clip`), thu gọn Quick Search thành nút kính lúp.
