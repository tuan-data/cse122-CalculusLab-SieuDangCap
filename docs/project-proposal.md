# Đề cương Đề tài (Project Proposal) — CalculusLab

## 1. Bối cảnh & Vấn đề thực tiễn

Các học phần **Toán cao cấp (Giải tích 1 & Giải tích 2)** là nền tảng bắt buộc của sinh viên khối ngành Kỹ thuật và Công nghệ thông tin. Tuy nhiên, nhiều sinh viên năm nhất gặp khó khăn khi tiếp cận các khái niệm trừu tượng như:
- Sự hội tụ của đường cát tuyến về đường tiếp tuyến khi $\Delta x \to 0$.
- Bản chất hình học của tổng diện tích $n$ hình chữ nhật Riemann hội tụ về tích phân xác định $\int_a^b f(x)\,dx$.
- Các bước biến đổi giải tích phức tạp (quy tắc L'Hôpital, tích phân từng phần, bán kính hội tụ chuỗi lũy thừa) thường bị xem đáp án ngay thay vì tự suy luận từng bước.

## 2. Mục tiêu của Hệ thống CalculusLab

Xây dựng nền tảng web hỗ trợ giảng dạy và học tập trực quan môn Giải tích 1–2 với 4 trụ cột:
1. **Trực quan hóa Toán học bằng Đồ thị động Canvas 2D:** Kéo trượt tham số $x_0, \Delta x, a, b, n$ và quan sát kết quả giải tích thay đổi theo thời gian thực.
2. **Rèn luyện tư duy từng bước:** Lời giải tự luận tách bước có nút `Bước trước / Bước tiếp`, khóa các bước sau và ẩn đáp án cuối cho đến bước kết luận.
3. **Ôn tập chủ động & Khảo thí nghiêm túc:** Thẻ công thức Flashcards 2 mặt lật 3D kết hợp phòng thi bấm giờ có giám sát chuyển tab (`Page Visibility API`).
4. **Quy trình đào tạo khép kín 4 vai trò:** Đồng bộ dữ liệu xuyên suốt giữa **Khách — Sinh viên — Giảng viên — Quản trị viên** qua quy tắc CRUD mềm bảo toàn lịch sử học vụ.

## 3. Phạm vi Hệ thống

- **26 màn hình hoàn chỉnh** (18 màn hình chức năng theo 4 vai trò + 8 màn hình dùng chung).
- **8 thực thể cốt lõi trong `db.json`:** `courses`, `chapters`, `lessons`, `assignments`, `exams`, `questions`, `submissions`, `users` (cùng `flashcards`, `galleryGraphs`, `notifications`, `auditLogs`, `settings`).
- **Hỗ trợ đa thiết bị (`390px → 1440px`)** và **2 chế độ giao diện Sáng / Tối** đạt chuẩn tương phản WCAG AA.
