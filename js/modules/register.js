/* ==========================================================================
   CalculusLab — Registration Controller (pages/register.html)
   Validate form, kiểm tra trùng email và lưu tài khoản mới qua CalculusApi
   ========================================================================== */

(function () {
  "use strict";

  function setFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle("is-invalid", Boolean(message));
    if (err) {
      err.textContent = message || "";
      err.hidden = !message;
    }
    return !message;
  }

  function showAlert(message, isError) {
    const alertBox = document.getElementById("registerAlert");
    if (!alertBox) return;
    alertBox.hidden = false;
    alertBox.className = "api-status-banner " + (isError ? "is-error" : "is-loading");
    alertBox.textContent = message;
  }

  document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("registerForm");
    const submitBtn = document.getElementById("registerSubmitBtn");
    if (!form) return;

    form.addEventListener("submit", async function (evt) {
      evt.preventDefault();
      const alertBox = document.getElementById("registerAlert");
      if (alertBox) alertBox.hidden = true;

      const fullName = (document.getElementById("regFullName").value || "").trim();
      const email = (document.getElementById("regEmail").value || "").trim().toLowerCase();
      const role = document.getElementById("regRole").value || "student";
      const password = document.getElementById("regPassword").value || "";
      const confirmPassword = document.getElementById("regConfirmPassword").value || "";

      const v1 = setFieldError(
        "regFullName",
        "errRegName",
        fullName.length < 3 ? "Họ và tên phải có ít nhất 3 ký tự." : ""
      );
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const v2 = setFieldError(
        "regEmail",
        "errRegEmail",
        !emailOk ? "Email chưa đúng định dạng (vd: ten@e.tlu.edu.vn)." : ""
      );
      const v3 = setFieldError(
        "regPassword",
        "errRegPassword",
        password.length < 6 ? "Mật khẩu phải có tối thiểu 6 ký tự." : ""
      );
      const v4 = setFieldError(
        "regConfirmPassword",
        "errRegConfirm",
        confirmPassword !== password ? "Mật khẩu xác nhận chưa trùng khớp." : ""
      );

      if (!v1 || !v2 || !v3 || !v4) return;

      submitBtn.disabled = true;
      submitBtn.textContent = "Đang khởi tạo tài khoản...";

      try {
        const db = await window.CalculusApi.loadDatabase({ ignoreForcedState: true });
        if (!Array.isArray(db.users)) db.users = [];

        const isDuplicate = db.users.some(function (u) {
          return String(u.email || "").trim().toLowerCase() === email;
        });

        if (isDuplicate) {
          setFieldError("regEmail", "errRegEmail", "Email này đã được đăng ký trong hệ thống.");
          return;
        }

        const maxId = db.users.reduce(function (m, u) {
          return Math.max(m, Number(u.id) || 0);
        }, 10);

        const initialStatus = role === "lecturer" ? "pending" : "active";

        db.users.unshift({
          id: maxId + 1,
          fullName: fullName,
          email: email,
          password: password,
          role: role,
          status: initialStatus
        });

        window.CalculusApi.saveDatabase(db);

        if (role === "lecturer") {
          showAlert(
            "Đã gửi đăng ký Giảng viên thành công! Tài khoản đang ở trạng thái Chờ Admin phê duyệt.",
            false
          );
        } else {
          showAlert("Đăng ký tài khoản Sinh viên thành công! Đang chuyển sang trang Đăng nhập...", false);
        }

        form.reset();
        setTimeout(function () {
          window.location.href = "login.html";
        }, 1200);
      } catch (err) {
        showAlert(
          err && err.message ? err.message : "Không thể lưu dữ liệu vào Mock API.",
          true
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Tạo tài khoản ngay →";
      }
    });
  });
})();
