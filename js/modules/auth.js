/* ==========================================================================
   CalculusLab — Authentication Controller (pages/login.html)
   Xác thực tài khoản từ CalculusApi (db.json -> users[]) và phân luồng theo role
   ========================================================================== */

(function () {
  "use strict";

  const SESSION_KEY = "calculuslab_current_user_v1";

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
    const alertBox = document.getElementById("loginAlert");
    if (!alertBox) return;
    alertBox.hidden = false;
    alertBox.className = "api-status-banner " + (isError ? "is-error" : "is-loading");
    alertBox.textContent = message;
  }

  function getRedirectUrlByRole(role) {
    if (role === "admin") return "admin-dashboard.html";
    return "courses.html";
  }

  document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("loginForm");
    const emailInput = document.getElementById("loginEmail");
    const passInput = document.getElementById("loginPassword");
    const submitBtn = document.getElementById("loginSubmitBtn");

    // Nút điền nhanh tài khoản mẫu
    document.querySelectorAll("[data-demo-email]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (emailInput) emailInput.value = btn.getAttribute("data-demo-email") || "";
        if (passInput) passInput.value = "123456";
        setFieldError("loginEmail", "errLoginEmail", "");
        setFieldError("loginPassword", "errLoginPassword", "");
      });
    });

    if (!form) return;

    form.addEventListener("submit", async function (evt) {
      evt.preventDefault();
      const alertBox = document.getElementById("loginAlert");
      if (alertBox) alertBox.hidden = true;

      const email = (emailInput.value || "").trim().toLowerCase();
      const password = passInput.value || "";

      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const v1 = setFieldError(
        "loginEmail",
        "errLoginEmail",
        !emailOk ? "Vui lòng nhập email hợp lệ (vd: admin@calculuslab.edu.vn)." : ""
      );
      const v2 = setFieldError(
        "loginPassword",
        "errLoginPassword",
        password.length < 6 ? "Mật khẩu phải có ít nhất 6 ký tự." : ""
      );
      if (!v1 || !v2) return;

      submitBtn.disabled = true;
      submitBtn.textContent = "Đang kiểm tra tài khoản...";

      try {
        const db = await window.CalculusApi.loadDatabase({ ignoreForcedState: true });
        const users = Array.isArray(db && db.users) ? db.users : [];
        const matchedUser = users.find(function (u) {
          return String(u.email || "").trim().toLowerCase() === email;
        });

        // Tài khoản mẫu trong db.json chưa có field password -> dùng mật khẩu mặc định 123456
        const isPasswordValid = matchedUser
          ? matchedUser.password
            ? matchedUser.password === password
            : password === "123456"
          : false;

        if (!matchedUser || !isPasswordValid) {
          showAlert("Email hoặc mật khẩu chưa chính xác. Thử dùng mật khẩu mặc định 123456.", true);
          return;
        }

        if (matchedUser.status === "locked") {
          showAlert("Tài khoản này đã bị quản trị viên khóa tạm thời.", true);
          return;
        }

        if (matchedUser.status === "pending") {
          showAlert("Tài khoản đang chờ quản trị viên phê duyệt.", true);
          return;
        }

        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            id: matchedUser.id,
            fullName: matchedUser.fullName,
            email: matchedUser.email,
            role: matchedUser.role,
            status: matchedUser.status,
            loggedInAt: new Date().toISOString()
          })
        );

        showAlert("Đăng nhập thành công! Đang chuyển hướng...", false);
        setTimeout(function () {
          window.location.href = getRedirectUrlByRole(matchedUser.role);
        }, 400);
      } catch (err) {
        showAlert(
          err && err.message ? err.message : "Không thể kết nối dữ liệu db.json. Hãy mở bằng Live Server.",
          true
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Đăng nhập ngay →";
      }
    });
  });
})();
