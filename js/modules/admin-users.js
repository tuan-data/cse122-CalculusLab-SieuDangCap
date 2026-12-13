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

})();
