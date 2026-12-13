/* ==========================================================================
   CalculusLab — Admin User Management Controller (pages/admin-users.html)
   TASK-09 | SV3: Tu Thi Tra My
   Tich hop truc tiep CalculusApi (db.json -> users[]), validate form,
   loc/tim kiem, doi Bang/The, Duyet & Khoa/Mo khoa mem.
   ========================================================================== */

(function () {
  "use strict";

  let currentDb = null;
  let uiState = "ready";
  let viewMode = "table";

  const ROLE_META = {
    admin: { label: "Quản trị viên", cls: "status-warning" },
    lecturer: { label: "Giảng viên", cls: "status-info" },
    student: { label: "Sinh viên", cls: "status-neutral" }
  };

  const STATUS_META = {
    active: { label: "Hoạt động", cls: "status-success" },
    pending: { label: "Chờ duyệt", cls: "status-warning" },
    locked: { label: "Đã khóa", cls: "status-danger" }
  };

  function getInitials(fullName) {
    const parts = String(fullName || "U").trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  function setStateButtons(mode) {
    document.querySelectorAll("[data-user-state]").forEach(function (btn) {
      const active = btn.getAttribute("data-user-state") === mode;
      btn.classList.toggle("btn-soft-warm", active);
      btn.classList.toggle("btn-outline-stone", !active);
    });
  }

  function getFilteredUsers() {
    const users = Array.isArray(currentDb && currentDb.users) ? currentDb.users : [];
    const kw = (document.getElementById("userSearchInput").value || "").trim().toLowerCase();
    const role = document.getElementById("userRoleFilter").value;
    const status = document.getElementById("userStatusFilter").value;

    return users.filter(function (u) {
      const matchRole = role === "all" || u.role === role;
      const matchStatus = status === "all" || u.status === status;
      if (!matchRole || !matchStatus) return false;
      if (!kw) return true;
      return (
        String(u.fullName || "").toLowerCase().includes(kw) ||
        String(u.email || "").toLowerCase().includes(kw) ||
        String(u.id || "").toLowerCase().includes(kw)
      );
    });
  }

  function renderActionButtons(u) {
    const esc = window.AdminLayout.escapeHtml;
    const approveBtn = u.status === "pending"
      ? '<button type="button" class="btn btn-sm btn-terracotta" data-act="approve" data-id="' + esc(u.id) + '">Duyệt</button>'
      : "";
    const lockBtn = u.role === "admin"
      ? ""
      : u.status === "locked"
        ? '<button type="button" class="btn btn-sm btn-soft-warm" data-act="unlock" data-id="' + esc(u.id) + '">Mở khóa</button>'
        : '<button type="button" class="btn btn-sm btn-danger-soft" data-act="lock" data-id="' + esc(u.id) + '">Khóa</button>';

    return (
      '<div class="admin-action-row">' +
      approveBtn +
      '<button type="button" class="btn btn-sm btn-outline-stone" data-act="edit" data-id="' + esc(u.id) + '">Sửa</button>' +
      lockBtn +
      "</div>"
    );
  }

  function render() {
    const container = document.getElementById("usersContent");
    const countLabel = document.getElementById("userCountSummary");
    const esc = window.AdminLayout.escapeHtml;
    if (!container) return;

    setStateButtons(uiState);

    if (uiState === "loading") {
      if (countLabel) countLabel.textContent = "Đang tải...";
      container.innerHTML =
        '<div class="ui-state-box">' +
        '  <div class="ui-spinner"></div>' +
        '  <h2 class="ui-state-title">Đang tải danh sách tài khoản...</h2>' +
        '  <p class="ui-state-desc">Đang truy xuất dữ liệu người dùng từ CalculusApi.</p>' +
        "</div>";
      return;
    }

    if (uiState === "error") {
      if (countLabel) countLabel.textContent = "Lỗi kết nối";
      container.innerHTML =
        '<div class="ui-state-box is-error">' +
        '  <div class="ui-state-icon">⚠️</div>' +
        '  <h2 class="ui-state-title">Không thể tải danh sách tài khoản</h2>' +
        '  <p class="ui-state-desc">Kết nối Mock API gặp lỗi. Vui lòng thử tải lại.</p>' +
        '  <button type="button" class="btn btn-sm btn-terracotta" id="btnRetryUsers">Thử tải lại</button>' +
        "</div>";
      document.getElementById("btnRetryUsers").addEventListener("click", function () {
        loadUsers({ forceRefresh: true, ignoreForcedState: true });
      });
      return;
    }

    const list = uiState === "empty" ? [] : getFilteredUsers();
    const total = Array.isArray(currentDb && currentDb.users) ? currentDb.users.length : 0;
    if (countLabel) countLabel.textContent = "Hiển thị " + list.length + " / " + total + " tài khoản";

    if (list.length === 0) {
      container.innerHTML =
        '<div class="ui-state-box">' +
        '  <div class="ui-state-icon">👥</div>' +
        '  <h2 class="ui-state-title">Chưa có tài khoản nào phù hợp</h2>' +
        '  <p class="ui-state-desc">Hãy đặt lại bộ lọc tìm kiếm hoặc bấm "Tạo tài khoản mới".</p>' +
        '  <button type="button" class="btn btn-sm btn-outline-stone" id="btnResetUserFilters">Đặt lại bộ lọc</button>' +
        "</div>";
      document.getElementById("btnResetUserFilters").addEventListener("click", function () {
        document.getElementById("userSearchInput").value = "";
        document.getElementById("userRoleFilter").value = "all";
        document.getElementById("userStatusFilter").value = "all";
        uiState = "ready";
        render();
      });
      return;
    }

    if (viewMode === "table") {
      const rows = list.map(function (u) {
        const r = ROLE_META[u.role] || ROLE_META.student;
        const s = STATUS_META[u.status] || STATUS_META.active;
        return (
          "<tr>" +
          '  <td><span class="mono-code">#' + esc(u.id) + "</span></td>" +
          "  <td>" +
          '    <div class="admin-user-cell">' +
          '      <span class="admin-avatar-sm">' + esc(getInitials(u.fullName)) + "</span>" +
          '      <div><strong>' + esc(u.fullName) + '</strong><br /><span style="font-size:12px; color:var(--color-stone-500);">' + esc(u.email) + "</span></div>" +
          "    </div>" +
          "  </td>" +
          '  <td><span class="status-pill ' + r.cls + '">' + r.label + "</span></td>" +
          '  <td><span class="status-pill ' + s.cls + '">' + s.label + "</span></td>" +
          "  <td>" + renderActionButtons(u) + "</td>" +
          "</tr>"
        );
      }).join("");

      container.innerHTML =
        '<div class="admin-table-wrap">' +
        '  <table class="data-table">' +
        "    <thead><tr><th>ID</th><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>" +
        "    <tbody>" + rows + "</tbody>" +
        "  </table>" +
        "</div>";
    } else {
      const cards = list.map(function (u) {
        const r = ROLE_META[u.role] || ROLE_META.student;
        const s = STATUS_META[u.status] || STATUS_META.active;
        return (
          '<article class="admin-entity-card">' +
          '  <div class="admin-entity-head">' +
          '    <div class="admin-user-cell">' +
          '      <span class="admin-avatar-sm">' + esc(getInitials(u.fullName)) + "</span>" +
          '      <div><strong>' + esc(u.fullName) + '</strong><br /><span style="font-size:12px; color:var(--color-stone-500);">' + esc(u.email) + "</span></div>" +
          "    </div>" +
          '    <span class="status-pill ' + s.cls + '">' + s.label + "</span>" +
          "  </div>" +
          '  <div style="display:flex; justify-content:space-between; align-items:center;">' +
          '    <span class="status-pill ' + r.cls + '">' + r.label + "</span>" +
          '    <span class="mono-code" style="color:var(--color-stone-500);">ID #' + esc(u.id) + "</span>" +
          "  </div>" +
          '  <div class="admin-entity-foot">' + renderActionButtons(u) + "</div>" +
          "</article>"
        );
      }).join("");

      container.innerHTML = '<div class="admin-card-grid">' + cards + "</div>";
    }
  }

  function setError(inputId, errId, msg) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle("is-invalid", Boolean(msg));
    if (err) {
      err.textContent = msg || "";
      err.hidden = !msg;
    }
    return !msg;
  }

  function openModal(user) {
    const modal = document.getElementById("userModal");
    setError("uFieldName", "uErrName", "");
    setError("uFieldEmail", "uErrEmail", "");

    if (user) {
      document.getElementById("userModalTitle").textContent = "Chỉnh sửa tài khoản #" + user.id;
      document.getElementById("uFieldId").value = user.id;
      document.getElementById("uFieldName").value = user.fullName || "";
      document.getElementById("uFieldEmail").value = user.email || "";
      document.getElementById("uFieldRole").value = user.role || "student";
      document.getElementById("uFieldStatus").value = user.status || "active";
    } else {
      document.getElementById("userModalTitle").textContent = "Tạo tài khoản mới";
      document.getElementById("userForm").reset();
      document.getElementById("uFieldId").value = "";
      document.getElementById("uFieldRole").value = "student";
      document.getElementById("uFieldStatus").value = "active";
    }
    modal.hidden = false;
    document.getElementById("uFieldName").focus();
  }

  function closeModal() {
    document.getElementById("userModal").hidden = true;
  }

  async function loadUsers(options) {
    const opts = options || {};
    const forced = opts.ignoreForcedState ? null : (window.CalculusApi ? window.CalculusApi.getForcedState() : null);

    if (forced === "loading") {
      uiState = "loading";
      render();
      return;
    }

    uiState = "loading";
    render();

    try {
      currentDb = await window.CalculusApi.loadDatabase(opts);
      if (!Array.isArray(currentDb.users)) currentDb.users = [];
      uiState = forced === "empty" ? "empty" : "ready";
      render();
    } catch (_err) {
      uiState = "error";
      render();
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.AdminLayout.init({
      activePage: "admin-users",
      searchPlaceholder: "Tìm nhanh tài khoản...",
      quickHref: "admin-dashboard.html",
      quickLabel: "Tổng quan",
      onTopSearch: function (val) {
        document.getElementById("userSearchInput").value = val;
        uiState = "ready";
        render();
      }
    });

    document.getElementById("userSearchInput").addEventListener("input", function () { uiState = "ready"; render(); });
    document.getElementById("userRoleFilter").addEventListener("change", function () { uiState = "ready"; render(); });
    document.getElementById("userStatusFilter").addEventListener("change", function () { uiState = "ready"; render(); });

    document.querySelectorAll("[data-user-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        viewMode = btn.getAttribute("data-user-view");
        document.querySelectorAll("[data-user-view]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        render();
      });
    });

    document.querySelectorAll("[data-user-state]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        uiState = btn.getAttribute("data-user-state");
        render();
      });
    });

    document.getElementById("usersContent").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-act]");
      if (!btn || !currentDb) return;
      const act = btn.getAttribute("data-act");
      const id = btn.getAttribute("data-id");
      const user = currentDb.users.find(function (u) { return String(u.id) === String(id); });
      if (!user) return;

      if (act === "edit") {
        openModal(user);
      } else if (act === "approve") {
        user.status = "active";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã duyệt tài khoản " + user.fullName + "!");
        render();
      } else if (act === "lock") {
        user.status = "locked";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã khóa tạm thời tài khoản " + user.fullName + " (bảo toàn dữ liệu).");
        render();
      } else if (act === "unlock") {
        user.status = "active";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã mở khóa tài khoản " + user.fullName + "!");
        render();
      }
    });

    document.getElementById("btnOpenUserModal").addEventListener("click", function () { openModal(null); });
    document.getElementById("btnCloseUserModal").addEventListener("click", closeModal);
    document.getElementById("btnCancelUserModal").addEventListener("click", closeModal);
    document.getElementById("userModal").addEventListener("click", function (e) {
      if (e.target.id === "userModal") closeModal();
    });

    document.getElementById("userForm").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!currentDb) return;

      const id = document.getElementById("uFieldId").value;
      const fullName = (document.getElementById("uFieldName").value || "").trim();
      const email = (document.getElementById("uFieldEmail").value || "").trim();
      const role = document.getElementById("uFieldRole").value;
      const status = document.getElementById("uFieldStatus").value;

      const v1 = setError("uFieldName", "uErrName", fullName.length < 3 ? "Họ và tên phải có ít nhất 3 ký tự." : "");
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const v2 = setError("uFieldEmail", "uErrEmail", !emailOk ? "Email chưa đúng định dạng (vd: ten@calculuslab.edu.vn)." : "");
      if (!v1 || !v2) return;

      if (id) {
        const idx = currentDb.users.findIndex(function (u) { return String(u.id) === String(id); });
        if (idx !== -1) {
          currentDb.users[idx] = Object.assign({}, currentDb.users[idx], { fullName, email, role, status });
          window.CalculusApi.saveDatabase(currentDb);
          window.AdminLayout.showToast("Đã cập nhật tài khoản " + fullName + "!");
        }
      } else {
        const maxId = currentDb.users.reduce(function (m, u) { return Math.max(m, Number(u.id) || 0); }, 10);
        currentDb.users.unshift({
          id: maxId + 1,
          fullName: fullName,
          email: email,
          role: role,
          status: status
        });
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã tạo tài khoản mới cho " + fullName + "!");
      }

      closeModal();
      uiState = "ready";
      render();
    });

    loadUsers();
  });
})();
