# Hướng dẫn Chạy cục bộ & Triển khai (Deployment Guide)

Tài liệu hướng dẫn khởi chạy **CalculusLab v3.0** trên máy cá nhân và triển khai tĩnh lên GitHub Pages.

---

## 1. Chạy nhanh không cần Node.js (VS Code Live Server)
1. Mở thư mục dự án bằng Visual Studio Code.
2. Cài tiện ích **Live Server** (Ritwick Dey).
3. Chuột phải vào `index.html` → chọn **Open with Live Server**.
4. Hệ thống tự nạp dữ liệu chuẩn từ `db.json` vào `localStorage` và chạy đầy đủ 27 màn hình cùng đồng bộ đa tab.

## 2. Chạy kèm Mock REST API (`JSON Server :3000`)
Phù hợp khi cần ghi trực tiếp dữ liệu CRUD xuống tệp `db.json`:

```bash
npm install
npm run api
```

- API hoạt động tại `http://localhost:3000`.
- Mở `index.html` qua Live Server; tầng [js/api.js](../js/api.js) tự động phát hiện cổng `:3000` đang trực tuyến và ưu tiên đồng bộ với JSON Server.

## 3. Triển khai tĩnh trên GitHub Pages
Vì ứng dụng dùng đường dẫn tương đối (`./` và `../`) cùng cơ chế fallback `localStorage`, dự án có thể chạy trực tiếp trên GitHub Pages:
1. Vào **Settings → Pages** của repository trên GitHub.
2. Ở mục **Build and deployment**, chọn **Deploy from a branch** → nhánh `main`, thư mục `/ (root)`.
3. Lưu lại và truy cập địa chỉ trang tĩnh sau khi GitHub Actions hoàn tất build.

## 4. Đặt lại dữ liệu trước khi Demo / Quay OBS
Truy cập **Cài đặt (`pages/settings.html`)** → bấm **Khôi phục dữ liệu gốc `db.json`** để đưa toàn bộ tài khoản, bài nộp và thông báo về trạng thái chuẩn ban đầu.
