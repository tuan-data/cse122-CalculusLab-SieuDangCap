# Hướng dẫn Sử dụng cho Vai trò Khách & Sinh viên (Phần SV1)

Tài liệu tóm tắt nhanh luồng sử dụng các màn hình thuộc phạm vi phụ trách của **SV1 — Nguyễn Mạnh Cường** (`@mhczbz`).

---

## 1. Trải nghiệm Vai trò Khách (3 màn hình)
- **Trang chủ (`index.html`):** Thử trực tiếp đồ thị hàm số Canvas 2D trên Hero, kéo thanh trượt $x_0, \Delta x$ xem cát tuyến hội tụ về tiếp tuyến và bấm nút đặt lại góc nhìn.
- **Khóa học (`pages/courses.html`):** Tìm kiếm khóa học Giải tích 1–2 (có debounce), lọc theo trạng thái và xem đề cương từng chương.
- **Gallery đồ thị (`pages/gallery.html`):** Chọn nhanh chip hàm mẫu 2D/3D, phóng to/thu nhỏ, kéo trục tọa độ trên cả máy tính lẫn điện thoại *(Khách chưa đăng nhập có tối đa 3 lượt tương tác thử trước khi hiển thị lời mời đăng nhập)*.

## 2. Trải nghiệm Vai trò Sinh viên (6 màn hình + XP Shop)
- **Tổng quan (`pages/student-dashboard.html`):** Theo dõi số bài đã hoàn thành, điểm trung bình, chuỗi ngày học (streak), điểm XP, biểu đồ tiến độ và thẻ lộ trình ôn tập AI đã lưu.
- **Học bài tương tác (`pages/lesson-view.html`):** Đọc bài giảng công thức KaTeX, thử nhập hàm số mới vào đồ thị nhúng (có kiểm tra lỗi công thức inline và chặn cận Riemann sai), sau đó đánh dấu hoàn thành bài học để nhận XP.
- **Luyện tập từng bước (`pages/practice.html`):** Lọc câu hỏi theo từ khóa, mở dần lời giải từng bước có tô sáng (highlight), soạn bài tự luận có bộ đếm ký tự và tự động lưu nháp.
- **Phòng thi ảo (`pages/exam-taking.html`):** Làm đề kiểm tra bấm giờ, nhận cảnh báo nếu chuyển tab trong lúc thi và xem kết quả chấm tức thì sau khi nộp bài.
- **Bảng điểm & Tiến độ (`pages/my-progress.html`):** Xem lịch sử bài nộp, biểu đồ điểm theo thời gian và chạy **Trợ lý AI Giải tích** tạo kế hoạch ôn tập 7 ngày.
- **Flashcards 3D (`pages/flashcards.html`):** Lật thẻ công thức 2 mặt, trộn ngẫu nhiên bằng thuật toán Fisher-Yates, đánh dấu *Đã thuộc / Cần ôn lại* và làm Mini Quiz nhanh.
- **Cửa hàng Đổi thưởng XP (`pages/xp-shop.html`):** Dùng điểm XP đổi khung Avatar, bảng màu Accent, họa tiết nền và xem thử trực tiếp trước khi trang bị.
