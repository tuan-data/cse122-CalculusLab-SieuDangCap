# Bảng Minh chứng Chuỗi Màn hình – Task Trello – Git – Video OBS (`obs-evidence.md`)

> **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122` — `BTL-01`: CalculusLab)  
> **Bảng Trello:** https://trello.com/b/yuAPr5m4/calculuslabsieudangcap  
> **Kho GitHub:** https://github.com/tuan-data/cse122-CalculusLab-SieuDangCap  
> **Figma v3.0:** https://www.figma.com/design/6sSAhE6WbNBbkRespnJSHX/CalculusLab-%E2%80%94-Demo-UI-UX--CSE122-BTL-01-?node-id=8-4&t=p8CoOwrgdtLMoYiX-1

---

## Quy chuẩn Bắt buộc cho Mỗi Video OBS

1. **Đặt tên tệp chuẩn:** `SV1-01-index.mp4`, `SV2-01-grading.mp4`, `SV3-01-admin-dashboard.mp4`...
2. **Đủ 5 nội dung trong mỗi video:**
   - Có hình ảnh khuôn mặt (camera) + giọng nói giảng giải trực tiếp của chính thành viên phụ trách.
   - Mở **Figma** giải thích bố cục, màu sắc và trạng thái thiết kế của màn hình.
   - Mở **tệp mã nguồn HTML / CSS / JS** giải thích luồng dữ liệu, xử lý sự kiện và trạng thái `Loading / Empty / Error`.
   - **Sửa trực tiếp 1 chi tiết nhỏ** trong mã nguồn và chạy kiểm chứng lại trên trình duyệt.
   - **Commit lên GitHub** và nêu rõ tên Task Trello, Nhánh Git và mã Commit.

---

## 1. Minh chứng Phần SV3 — Từ Thị Trà My (`@bethotrang2811-coder`)

| STT | Mã màn | Màn hình / Tệp HTML | Task Trello | Nhánh Git | Commit chính / PR | Tên Video OBS & Liên kết | Trạng thái |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 0 | `CORE` | Hệ thống Design Tokens, Layout Shell & RBAC (`css/theme.css`, `css/style.css`, `css/responsive.css`, `js/auth.js`, `js/layout.js`, `js/main.js`) | [TASK-06](https://trello.com/c/WyL4hXL4) | `feature/task-06-design-tokens-layout` · `feature/sv3-v3-update` | `d487bf2`, `984ce40`, `c6476e6`, `4d7805c`, `00dec1f`, `b090fef`, `f0fcec9`, `0b213bf` | `SV3-00-design-system-rbac.mp4` *(chờ dán link)* | Đã code & PR |
| 1 | `A-01` | `pages/admin-dashboard.html` | [TASK-09](https://trello.com/c/kTDEpxTf) · [TASK-16](https://trello.com/c/d53Ifzm5) | `feature/task-09-admin-dashboard` · `feature/sv3-v3-update` | `bdda96d`, `0b450a1` | `SV3-01-admin-dashboard.mp4` *(chờ dán link)* | Chờ quay OBS |
| 2 | `A-02` | `pages/admin-users.html` | [TASK-09](https://trello.com/c/kTDEpxTf) · [TASK-16](https://trello.com/c/d53Ifzm5) | `feature/task-09-admin-users` · `feature/sv3-v3-update` | `158b4b2`, `0b450a1`, `a364e51` | `SV3-02-admin-users.mp4` *(chờ dán link)* | Chờ quay OBS |
| 3 | `A-03` | `pages/admin-courses.html` | [TASK-09](https://trello.com/c/kTDEpxTf) · [TASK-16](https://trello.com/c/d53Ifzm5) | `feature/task-09-admin-courses` (PR #14) · `feature/sv3-v3-update` | `95efb37`, `0b450a1`, `1d79cff` | `SV3-03-admin-courses.mp4` *(chờ dán link)* | Chờ quay OBS |
| 4 | `SH-01` | `pages/login.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feat/shared-login` (PR #16) · `feature/sv3-v3-update` | `cd61612`, `4d7805c` | `SV3-04-login.mp4` *(chờ dán link)* | Chờ quay OBS |
| 5 | `SH-02` | `pages/register.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feat/shared-register-reset` (PR #17) · `feature/sv3-v3-update` | `9b31cdb`, `4d7805c` | `SV3-05-register.mp4` *(chờ dán link)* | Chờ quay OBS |
| 6 | `SH-03` | `pages/forgot-password.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feature/sv3-v3-update` · `fix/forgot-password-otp` (PR #38) | `4722a85`, `36837a8`, `6e0e998` | `SV3-06-forgot-password.mp4` *(chờ dán link)* | Chờ quay OBS |
| 7 | `SH-04` | `pages/profile.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feat/shared-profile` (PR #18) · `feature/sv3-v3-update` | `dbb6463`, `f4374c2` | `SV3-07-profile.mp4` *(chờ dán link)* | Chờ quay OBS |
| 8 | `SH-05` | `pages/settings.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feature/sv3-v3-update` | `6df5169`, `b090fef` | `SV3-08-settings.mp4` *(chờ dán link)* | Chờ quay OBS |
| 9 | `SH-06` | `pages/notifications.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feature/sv3-v3-update` | `9ede683`, `b090fef` | `SV3-09-notifications.mp4` *(chờ dán link)* | Chờ quay OBS |
| 10 | `SH-07` / `SH-08` | `pages/403.html`, `pages/404.html` | [TASK-12](https://trello.com/c/LBTG9a22) | `feature/sv3-v3-update` | `faa4278`, `98c196d` | `SV3-10-403-404.mp4` *(chờ dán link)* | Chờ quay OBS |

---

## 2. Minh chứng Phần SV1 — Nguyễn Mạnh Cường (`@mhczbz`)

| STT | Mã màn | Màn hình / Tệp HTML | Task Trello | Nhánh Git | Commit chính / PR | Tên Video OBS & Liên kết | Trạng thái |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `G-01` | `index.html` | [TASK-07](https://trello.com/c/wdsLK5Cp) · [TASK-13](https://trello.com/c/zj5IFjpy) | `feature/home-page` · `feat/v3-09-guest` · `feature/sv1-guest-student-pages` (PR #37) | PR #1, `1ac68ca`, `71fd8a0` | `SV1-01-index.mp4` *(SV1 dán link)* | Đã code & PR |
| 2 | `G-02` | `pages/courses.html` | [TASK-07](https://trello.com/c/wdsLK5Cp) | `feature/courses-page` · `feat/v3-09-guest` · PR #37 | PR #3, `1ac68ca`, `b4502b4` | `SV1-02-courses.mp4` *(SV1 dán link)* | Đã code & PR |
| 3 | `G-03` | `pages/gallery.html` | [TASK-07](https://trello.com/c/wdsLK5Cp) · [TASK-13](https://trello.com/c/zj5IFjpy) | `feature/graph-gallery` · `feat/v3-09-guest` · PR #37 | PR #4, `0fdcbb9`, `049bb36` | `SV1-03-gallery.mp4` *(SV1 dán link)* | Đã code & PR |
| 4 | `S-01` | `pages/student-dashboard.html` | [TASK-10](https://trello.com/c/WqVssf1m) | `feat/v3-06-student` · PR #37 | `c54dbe5`, `4eed8e5` | `SV1-04-student-dashboard.mp4` *(SV1 dán link)* | Đã code & PR |
| 5 | `S-02` | `pages/lesson-view.html` | [TASK-07](https://trello.com/c/wdsLK5Cp) · [TASK-13](https://trello.com/c/zj5IFjpy) | `feature/lesson-view` · `feat/v3-06-student` · PR #37 | PR #5, `c54dbe5`, `d281d30` | `SV1-05-lesson-view.mp4` *(SV1 dán link)* | Đã code & PR |
| 6 | `S-03` | `pages/practice.html` | [TASK-10](https://trello.com/c/WqVssf1m) · [TASK-14](https://trello.com/c/xrlxUDDH) | `feature/practice-page` · `feat/v3-06-student` · PR #37 | PR #6, `c54dbe5`, `4d2e8a4` | `SV1-06-practice.mp4` *(SV1 dán link)* | Đã code & PR |
| 7 | `S-04` | `pages/exam-taking.html` | [TASK-10](https://trello.com/c/WqVssf1m) · [TASK-14](https://trello.com/c/xrlxUDDH) | `feature/exam-taking` · `feat/v3-06-student` · PR #37 | PR #7, `c54dbe5`, `ed706b5` | `SV1-07-exam-taking.mp4` *(SV1 dán link)* | Đã code & PR |
| 8 | `S-05` | `pages/my-progress.html` | [TASK-10](https://trello.com/c/WqVssf1m) · [TASK-18](https://trello.com/c/8806BI7I) | `feature/my-progress` · `feat/v3-06-student` · PR #37 | PR #8, `c54dbe5`, `12eb449`, `a30b509` | `SV1-08-my-progress.mp4` *(SV1 dán link)* | Đã code & PR |
| 9 | `S-06` | `pages/flashcards.html` | [TASK-10](https://trello.com/c/WqVssf1m) · [TASK-14](https://trello.com/c/xrlxUDDH) | `feature/flashcards-page` · `feat/v3-06-student` · PR #37 | PR #2, `c54dbe5`, `5e0f21f` | `SV1-09-flashcards.mp4` *(SV1 dán link)* | Đã code & PR |
| 10 | `SH-09` | `pages/xp-shop.html` *(SV1/SV3)* | [TASK-23](https://trello.com/c/vqtCLPOp) | `feat/v3-07-rewards` | `08b086a` | `SV1-10-xp-shop.mp4` *(SV1 dán link)* | Đã code & PR |
| 11 | `DOCS` | Chuẩn hóa Repo, JSDoc, SEO Metadata & Bộ Tài liệu Kỹ thuật | [TASK-24](https://trello.com/c/n3SgRxH9) | `docs/sv1-repo-hygiene-and-jsdoc` (PR #39) · `docs/sv1-docs-and-jsdoc-expansion` | `56e31e0`, `4e9f774` | — | Đã hoàn thành |

---

## 3. Minh chứng Phần SV2 — Doãn Tuấn Anh (`@tuan-data`)

| STT | Mã màn | Màn hình / Tệp HTML | Task Trello | Nhánh Git | Commit chính / PR | Tên Video OBS & Liên kết | Trạng thái |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 0 | `DATA` | Mock API `db.json` & `js/api.js` | [TASK-05](https://trello.com/c/RyBwMEi4) | `feat/sv2-mock-api-db` (PR #10) · `feat/v3-02-data` | `27213f1`, `ef168f1` | `SV2-00-mock-api-db.mp4` *(SV2 dán link)* | Đã code & PR |
| 1 | `L-01` | `pages/teacher-dashboard.html` | [TASK-11](https://trello.com/c/ktihAWPW) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feat/v3-05-lecturer-pages` | `24bc3af` | `SV2-01-teacher-dashboard.mp4` *(SV2 dán link)* | Đã code & PR |
| 2 | `L-02` | `pages/lesson-editor.html` | [TASK-08](https://trello.com/c/3DVj4yn8) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feature/sv2-lecturer-core-html` (PR #21) · `feat/v3-04-lecturer-crud` | `47be870`, `d29b8e9` | `SV2-02-lesson-editor.mp4` *(SV2 dán link)* | Đã code & PR |
| 3 | `L-03` | `pages/assignment-manager.html` | [TASK-08](https://trello.com/c/3DVj4yn8) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feature/sv2-lecturer-core-html` (PR #21) · `feat/v3-04-lecturer-crud` | `47be870`, `d29b8e9` | `SV2-03-assignment-manager.mp4` *(SV2 dán link)* | Đã code & PR |
| 4 | `L-04` | `pages/grading.html` | [TASK-11](https://trello.com/c/ktihAWPW) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feat/v3-05-lecturer-pages` | `24bc3af` | `SV2-04-grading.mp4` *(SV2 dán link)* | Đã code & PR |
| 5 | `L-05` | `pages/class-stats.html` | [TASK-11](https://trello.com/c/ktihAWPW) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feat/v3-05-lecturer-pages` | `24bc3af` | `SV2-05-class-stats.mp4` *(SV2 dán link)* | Đã code & PR |
| 6 | `L-06` | `pages/question-bank.html` | [TASK-08](https://trello.com/c/3DVj4yn8) · [TASK-15](https://trello.com/c/kSE8DP4a) | `feature/sv2-lecturer-core-html` (PR #21) · `feat/v3-04-lecturer-crud` | `47be870`, `d29b8e9` | `SV2-06-question-bank.mp4` *(SV2 dán link)* | Đã code & PR |

---

## 4. Checklist Đối chiếu Trước Khi Nộp Bài (SV3 Tổng hợp)

- [x] Khởi tạo đầy đủ bảng liên kết Màn hình – Nhánh Git – Commit cho cả 3 thành viên.
- [x] SV1, SV2, SV3 điền đủ link thẻ **Trello** tương ứng từng màn.
- [ ] SV1, SV2, SV3 hoàn thành quay đủ **Video OBS** đúng tên chuẩn và dán link vào bảng trên.
- [ ] Xuất ảnh mockup từ Figma vào `design/mockups/` cho đủ 4 vai trò.
- [ ] SV3 kiểm thử tích hợp toàn bộ nhánh `dev` (link, responsive `390px`, 0 lỗi console) rồi merge phát hành sang `main`.
