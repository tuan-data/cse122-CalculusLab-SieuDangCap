# Changelog

Tài liệu ghi nhận các mốc phát triển chính của **CalculusLab** (`CSE122 — BTL-01`) theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/).

## [3.0.0] — Bản phát hành v3.0 (Indigo Light & Soft Charcoal-Indigo Dark)

### Added
- **Trợ lý AI Giải tích Hybrid (`js/modules/ai-engine.js`):** Bổ sung module lập kế hoạch học tập và gợi ý ôn luyện Giải tích cho Sinh viên (khóa API lưu tạm trong `sessionStorage`, không hardcode).
- **Trải nghiệm Khách & Sinh viên (SV1):**
  - Thêm nút reset đồ thị hero và vùng thông báo `aria-live` cho chỉ số đạo hàm/tích phân (`index.html`, `pages/gallery.html`, `pages/lesson-view.html`).
  - Hỗ trợ cảm ứng `pan` / xoay 3D trên thiết bị di động và nhấp đúp để đặt lại góc nhìn trong `js/modules/graph-engine.js`.
  - Bổ sung thanh tìm kiếm có debounce, bộ đếm ký tự trực tiếp và tự động lưu nháp tự luận (`pages/practice.html`).
  - Bổ sung trộn thẻ Fisher-Yates, reset Mini Quiz và thông báo tiến độ nắm vững thẻ công thức (`pages/flashcards.html`).
  - Bổ sung lối tắt Cửa hàng Đổi thưởng XP và các vùng `aria-live` cho phòng thi & tiến độ (`pages/student-dashboard.html`, `pages/exam-taking.html`, `pages/my-progress.html`).
- **Hệ thống Thiết kế & Quản trị (SV3):**
  - Hoàn thiện hệ thống biến CSS Light/Dark WCAG AA (`css/theme.css`, `css/style.css`, `css/responsive.css`) kèm Zero-FOUC.
  - Đồng bộ Shared App Shell (`js/layout.js`), phân quyền RBAC 4 vai trò (`js/auth.js`) và bộ 27 màn hình HTML5 ngữ nghĩa.
- **Giảng viên & Dữ liệu Mock API (SV2):**
  - Hoàn thiện 6 màn hình Giảng viên (`teacher-dashboard`, `lesson-editor`, `assignment-manager`, `grading`, `class-stats`, `question-bank`).
  - Cơ chế dữ liệu kép `JSON Server (:3000)` ↔ `localStorage` kèm đồng bộ đa tab `BroadcastChannel` (`js/api.js`, `db.json`).

### Fixed
- **Quên mật khẩu & OTP (`pages/forgot-password.html`):** Ẩn gợi ý OTP lộ trên UI, che địa chỉ email, sinh OTP bằng Web Crypto API, giới hạn hiệu lực 5 phút và tối đa 5 lần thử, bổ sung nút gửi lại mã / đổi email.
- **Biểu đồ & Canvas:** Hủy instance Chart.js cũ trước khi vẽ lại khi đồng bộ đa tab (`js/modules/student.js`); tự động vẽ lại Canvas khi chuyển đổi Sáng/Tối (`js/modules/guest.js`).
- **Xác thực công thức & Flashcards:** Kiểm tra công thức inline, chặn cận Riemann bất hợp lệ (`pages/lesson-view.html`) và lọc bỏ thẻ đã lưu trữ mềm (`archived`) trong `pages/flashcards.html`.
- **SEO & Metadata:** Bổ sung đầy đủ thẻ `<meta name="description">` đồng bộ cho cả 6 màn hình Giảng viên.
