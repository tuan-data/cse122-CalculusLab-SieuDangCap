# Tài liệu Kỹ thuật Engine Đồ thị Giải tích (`js/modules/graph-engine.js`)

Tài liệu mô tả kiến trúc xử lý toán học và dựng hình Canvas 2D/3D do **SV1 (Nguyễn Mạnh Cường)** phụ trách trong hệ thống **CalculusLab v3.0**.

---

## 1. Luồng phân tích & tính toán biểu thức an toàn (Không dùng `eval`)

Thay vì thực thi chuỗi công thức bằng `eval()` hoặc `new Function()` (tiềm ẩn rủi ro XSS), `graph-engine.js` tự cài đặt bộ biên dịch 3 bước:

1. **Tokenization (`tokenizeMathExpression`):**
   - Tách số thực, số khoa học (`1e-3`), hằng số (`pi`, `e`), biến `x`, toán tử (`+`, `-`, `*`, `/`, `^`, `**`), hàm toán học trong whitelist (`sin`, `cos`, `tan`, `ln`, `exp`, `sqrt`, `abs`...).
   - Tự động chèn phép nhân ẩn cho biểu thức tự nhiên như `2x`, `x(x+1)`, `(x+1)sin(x)`.
2. **Shunting-Yard (`buildRpnFromTokens`):**
   - Chuyển danh sách token trung tố (infix) sang ký pháp Ba Lan ngược (RPN), xử lý đúng độ ưu tiên toán tử, tính kết hợp phải của lũy thừa (`^`) và dấu âm/dương một ngôi (`u-`, `u+`).
3. **RPN Evaluator (`evaluateRpn`):**
   - Tính giá trị $f(x)$ bằng ngăn xếp (stack) với tốc độ cao khi quét hàng trăm điểm trên mỗi khung hình Canvas.

## 2. Các phép tính Giải tích số học

- **Đạo hàm số học (`numericalDerivative`):** Sử dụng sai phân trung tâm bậc cao để ước lượng $f'(x_0)$ ổn định và chính xác phục vụ vẽ tiếp tuyến và đường cong $y = f'(x)$.
- **Tích phân xác định (`numericalIntegralSimpson`):** Áp dụng quy tắc Simpson 1/3 trên đoạn $[a, b]$ để tính giá trị tham chiếu so sánh với tổng Riemann.
- **Tổng Riemann (`computeRiemannSum`):** Chia đoạn $[a, b]$ thành $n$ khoảng đều $\Delta x = \frac{b-a}{n}$ theo phương pháp điểm trái (`left`), điểm giữa (`midpoint`) hoặc điểm phải (`right`), trả về cả tổng diện tích và tọa độ từng hình chữ nhật để vẽ minh họa.

## 3. Dựng hình HTML5 Canvas DPI-Aware & Tương tác

- **HiDPI / Retina Scaling (`resize`):** Tự động nhân kích thước bộ đệm Canvas theo `window.devicePixelRatio` để đường cong và chữ số trục tọa độ luôn sắc nét.
- **Hệ tọa độ hai chiều (`mathToScreenX`, `mathToScreenY`, `screenToMathX`):** Ánh xạ mượt mà giữa tọa độ toán học $(x, y)$ và pixel trên màn hình khi kéo (`pan`) hoặc thu phóng (`zoom`).
- **Hỗ trợ Desktop & Mobile (`bindEvents`):**
  - Chuột: kéo trục, lăn chuột phóng to/thu nhỏ, rê chuột xem tooltip $(x, f(x))$, nhấp đúp để `resetView()`.
  - Cảm ứng mobile: kéo 1 ngón để trượt hệ trục 2D hoặc xoay góc nhìn mặt cong 3D Wireframe (`renderSurface3D` sử dụng thuật toán Painter's Algorithm).
- **Đồng bộ Sáng/Tối (`observeTheme`, `getPalette`):** Theo dõi thay đổi `data-bs-theme` và `data-accent` trên `<html>` để đổi bảng màu lưới, trục và đường cong tức thời.
