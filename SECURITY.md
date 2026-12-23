# Chính sách Bảo mật & An toàn Mã nguồn (SECURITY)

CalculusLab là ứng dụng thuần Frontend kèm Mock API phục vụ học phần `CSE122`, tuân thủ các nguyên tắc an toàn cơ bản sau:

## 1. Bảo vệ khóa API & Thông tin nhạy cảm
- **Không hardcode API key** trong mã nguồn hoặc `db.json`.
- Khóa API Gemini tùy chọn (tại `pages/settings.html`) chỉ được lưu tạm trong `sessionStorage` (`calculuslab_gemini_api_key_v30`) và tự động xóa khi đóng tab trình duyệt.
- Các mật khẩu demo trong `db.json` chỉ phục vụ dữ liệu mẫu học thuật cục bộ, không sử dụng cho môi trường sản xuất.

## 2. An toàn khi phân tích công thức Toán học
- Engine đồ thị (`js/modules/graph-engine.js`) sử dụng bộ phân tích tự cài đặt **Tokenizer → Shunting-Yard → RPN Evaluator** với whitelist hàm toán học cố định.
- **Tuyệt đối không dùng** `eval()` hoặc `new Function()` trên chuỗi công thức người dùng nhập.

## 3. Chống XSS & Open Redirect
- Văn bản người dùng nhập trước khi đưa vào `innerHTML` đều đi qua hàm `escapeHtml()` (`js/main.js`, `js/layout.js`, `js/modules/ai-engine.js`).
- Tham số chuyển hướng `?next=...` sau đăng nhập được kiểm tra nghiêm ngặt qua `resolveSafeNextPath()` trong `js/auth.js`: chặn giao thức ngoài (`http:`, `javascript:`), đường dẫn tương đối vượt cấp (`..`) và chỉ cho phép trang HTML hợp lệ thuộc quyền vai trò.

## 4. Quy trình OTP Quên mật khẩu (`pages/forgot-password.html`)
- Sinh mã OTP ngẫu nhiên bằng **Web Crypto API**, che bớt địa chỉ email hiển thị, áp dụng thời hạn hiệu lực **5 phút** và giới hạn tối đa **5 lần nhập sai**.
