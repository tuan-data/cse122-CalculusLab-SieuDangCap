/* ==========================================================================
   CalculusLab — User Profile Controller (pages/profile.html)
   Đọc phiên đăng nhập từ localStorage, đồng bộ cập nhật hồ sơ & đổi mật khẩu
   với CalculusApi (db.users[])
   ========================================================================== */

(function () {
  "use strict";

  const SESSION_KEY = "calculuslab_current_user_v1";
  const THEME_KEY = "calculuslab_theme_v1";

  let currentDb = null;
  let activeUser = null;

  const ROLE_LABEL = {
    admin: "Quản trị viên",
    lecturer: "Giảng viên",
    student: "Sinh viên"
  };

  const STATUS_LABEL = {
    active: { text: "Hoạt động", cls: "status-success" },
    pending: { text: "Chờ duyệt", cls: "status-warning" },
    locked: { text: "Đã khóa", cls: "status-danger" }
  };

  function getInitials(fullName) {
    const parts = String(fullName || "U").trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  function setFieldError(inputId, errId, msg) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle("is-invalid", Boolean(msg));
    if (err) {
      err.textContent = msg || "";
      err.hidden = !msg;
    }
    return !msg;
  }

  function showBanner(boxId, message, isError) {
    const box = document.getElementById(boxId);
    if (!box) return;
    box.hidden = false;
    box.className = "api-status-banner " + (isError ? "is-error" : "is-loading");
    box.textContent = message;
  }

  function readSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function saveSession(user) {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        status: user.status,
        loggedInAt: new Date().toISOString()
      })
    );
  }

  function renderProfile() {
    const guestNotice = document.getElementById("profileGuestNotice");
    const contentWrap = document.getElementById("profileContentWrap");
    if (!activeUser) {
      if (guestNotice) guestNotice.hidden = false;
      if (contentWrap) contentWrap.hidden = true;
      return;
    }

    if (guestNotice) guestNotice.hidden = true;
    if (contentWrap) contentWrap.hidden = false;

    const roleText = ROLE_LABEL[activeUser.role] || "Sinh viên";
    const stMeta = STATUS_LABEL[activeUser.status] || STATUS_LABEL.active;

    document.getElementById("profileAvatar").textContent = getInitials(activeUser.fullName);
    document.getElementById("profileDisplayName").textContent = activeUser.fullName;
    document.getElementById("profileDisplayEmail").textContent = activeUser.email;
    document.getElementById("profileRoleBadge").textContent = roleText;

    const statusBadge = document.getElementById("profileStatusBadge");
    statusBadge.textContent = stMeta.text;
    statusBadge.className = "status-pill " + stMeta.cls;

    const backBtn = document.getElementById("profileBackWorkspaceBtn");
    if (backBtn) {
      backBtn.href = activeUser.role === "admin" ? "admin-dashboard.html" : "courses.html";
      backBtn.textContent = activeUser.role === "admin" ? "Về trang Admin" : "Về trang Khóa học";
    }

    // Điền form thông tin
    document.getElementById("profFullName").value = activeUser.fullName || "";
    document.getElementById("profEmail").value = activeUser.email || "";
    document.getElementById("profRoleReadonly").value = roleText;
    document.getElementById("profStatusReadonly").value = stMeta.text;

    // Tính KPI cá nhân từ db.json
    const courses = Array.isArray(currentDb && currentDb.courses) ? currentDb.courses : [];
    const enrollments = Array.isArray(currentDb && currentDb.enrollments) ? currentDb.enrollments : [];
    const submissions = Array.isArray(currentDb && currentDb.submissions) ? currentDb.submissions : [];

    const activeCourses = courses.filter(function (c) { return c.status !== "archived"; }).length;
    const myEnrolls = enrollments.filter(function (en) {
      return String(en.email || "").toLowerCase() === String(activeUser.email || "").toLowerCase();
    }).length;
    const mySubs = submissions.filter(function (s) {
      return String(s.studentId) === String(activeUser.id);
    }).length;

    document.getElementById("statUserId").textContent = "#" + activeUser.id;
    document.getElementById("statCoursesCount").textContent = String(activeCourses);
    document.getElementById("statEnrollCount").textContent = String(myEnrolls);
    document.getElementById("statSubCount").textContent = String(mySubs);
  }

  async function init() {
    if (localStorage.getItem(THEME_KEY) === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    }

    try {
      currentDb = await window.CalculusApi.loadDatabase({ ignoreForcedState: true });
      if (!Array.isArray(currentDb.users)) currentDb.users = [];

      const session = readSession();
      if (session) {
        activeUser =
          currentDb.users.find(function (u) {
            return String(u.id) === String(session.id) || String(u.email).toLowerCase() === String(session.email).toLowerCase();
          }) || session;
      }
      renderProfile();
    } catch (err) {
      showBanner("profileInfoAlert", err && err.message ? err.message : "Không thể tải dữ liệu từ db.json.", true);
    }

    const demoBtn = document.getElementById("btnUseDemoSession");
    if (demoBtn) {
      demoBtn.addEventListener("click", function () {
        if (!currentDb || !currentDb.users.length) return;
        activeUser =
          currentDb.users.find(function (u) { return u.role === "admin"; }) || currentDb.users[0];
        saveSession(activeUser);
        renderProfile();
      });
    }

    const logoutBtn = document.getElementById("btnLogoutTop");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
      });
    }

    // Form cập nhật họ tên & email
    const infoForm = document.getElementById("profileInfoForm");
    if (infoForm) {
      infoForm.addEventListener("submit", function (evt) {
        evt.preventDefault();
        if (!currentDb || !activeUser) return;

        const fullName = (document.getElementById("profFullName").value || "").trim();
        const email = (document.getElementById("profEmail").value || "").trim().toLowerCase();

        const v1 = setFieldError("profFullName", "errProfName", fullName.length < 3 ? "Họ và tên tối thiểu 3 ký tự." : "");
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const v2 = setFieldError("profEmail", "errProfEmail", !emailOk ? "Email chưa đúng định dạng." : "");
        if (!v1 || !v2) return;

        const duplicate = currentDb.users.some(function (u) {
          return String(u.id) !== String(activeUser.id) && String(u.email || "").toLowerCase() === email;
        });
        if (duplicate) {
          setFieldError("profEmail", "errProfEmail", "Email này đã thuộc về tài khoản khác.");
          return;
        }

        const idx = currentDb.users.findIndex(function (u) { return String(u.id) === String(activeUser.id); });
        if (idx !== -1) {
          currentDb.users[idx].fullName = fullName;
          currentDb.users[idx].email = email;
          activeUser = currentDb.users[idx];
        } else {
          activeUser.fullName = fullName;
          activeUser.email = email;
        }

        window.CalculusApi.saveDatabase(currentDb);
        saveSession(activeUser);
        renderProfile();
        showBanner("profileInfoAlert", "Đã lưu thay đổi hồ sơ và đồng bộ hệ thống thành công!", false);
      });
    }

    // Form đổi mật khẩu
    const passForm = document.getElementById("profilePasswordForm");
    if (passForm) {
      passForm.addEventListener("submit", function (evt) {
        evt.preventDefault();
        if (!currentDb || !activeUser) return;

        const curPass = document.getElementById("profCurrentPass").value || "";
        const newPass = document.getElementById("profNewPass").value || "";
        const confirmPass = document.getElementById("profConfirmPass").value || "";

        const savedPass = activeUser.password || "123456";
        const v1 = setFieldError(
          "profCurrentPass",
          "errProfCurPass",
          curPass !== savedPass ? "Mật khẩu hiện tại chưa chính xác." : ""
        );
        const v2 = setFieldError(
          "profNewPass",
          "errProfNewPass",
          newPass.length < 6 ? "Mật khẩu mới phải có ít nhất 6 ký tự." : ""
        );
        const v3 = setFieldError(
          "profConfirmPass",
          "errProfConfirmPass",
          confirmPass !== newPass ? "Mật khẩu xác nhận chưa trùng khớp." : ""
        );
        if (!v1 || !v2 || !v3) return;

        const idx = currentDb.users.findIndex(function (u) { return String(u.id) === String(activeUser.id); });
        if (idx !== -1) {
          currentDb.users[idx].password = newPass;
          activeUser = currentDb.users[idx];
          window.CalculusApi.saveDatabase(currentDb);
        }

        passForm.reset();
        showBanner("profilePassAlert", "Đổi mật khẩu thành công! Bạn có thể dùng mật khẩu mới ở lần đăng nhập tới.", false);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();

