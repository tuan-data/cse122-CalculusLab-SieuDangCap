/* ==========================================================================
   CalculusLab — Shared Cozy Navigation Shell for Admin & Design System
   (TASK-06 | SV3: Tu Thi Tra My)
   Dong bo hoan toan voi Cozy Sidebar, Cozy TopBar, Dark Mode (calculuslab_theme_v1)
   va Footer dung chung cua toan du an.
   ========================================================================== */

(function (global) {
  "use strict";

  const THEME_KEY = "calculuslab_theme_v1";

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    let toast = document.getElementById("adminToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "adminToast";
      toast.className = "toast-notification";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.hidden = true;
    }, 3400);
  }

  const NAV_GROUPS = [
    {
      title: "Quản trị viên (SV3)",
      items: [
        { id: "admin-dashboard", label: "Tổng quan Admin", href: "admin-dashboard.html", icon: "📊" },
        { id: "admin-users", label: "Quản lý tài khoản", href: "admin-users.html", icon: "👥" },
        { id: "admin-courses", label: "Khóa học & Chương", href: "admin-courses.html", icon: "📚" },
        { id: "design-system", label: "Design Tokens", href: "design-system.html", icon: "🎨" }
      ]
    },
    {
      title: "Học tập & Minh họa",
      items: [
        { id: "home", label: "Trang chủ Khách", href: "../index.html", icon: "🏠" },
        { id: "courses", label: "Danh mục khóa học", href: "courses.html", icon: "🎓" },
        { id: "gallery", label: "Gallery đồ thị", href: "gallery.html", icon: "📐" },
        { id: "lesson-view", label: "Bài giảng tương tác", href: "lesson-view.html", icon: "📈" },
        { id: "practice", label: "Luyện tập từng bước", href: "practice.html", icon: "🧩" }
      ]
    }
  ];

  function renderSidebar(activePage) {
    const groupsHtml = NAV_GROUPS.map(function (group) {
      const linksHtml = group.items
        .map(function (item) {
          const isActive = item.id === activePage ? " active" : "";
          const aria = item.id === activePage ? ' aria-current="page"' : "";
          return (
            '<a href="' +
            item.href +
            '" class="sidebar-link' +
            isActive +
            '"' +
            aria +
            ">" +
            '<span class="sidebar-icon" aria-hidden="true">' +
            item.icon +
            "</span>" +
            "<span>" +
            item.label +
            "</span>" +
            "</a>"
          );
        })
        .join("");

      return (
        '<div class="sidebar-group-title">' +
        group.title +
        "</div>" +
        '<nav class="sidebar-nav" aria-label="' +
        group.title +
        '">' +
        linksHtml +
        "</nav>"
      );
    }).join("");

    return (
      '<aside class="cozy-sidebar" id="appSidebar" aria-label="Điều hướng quản trị">' +
      '  <a href="../index.html" class="sidebar-brand">' +
      '    <span class="sidebar-logo-box">' +
      '      <img src="../assets/images/logo.png" alt="CalculusLab" class="sidebar-logo-img" onerror="this.style.display='none'" />' +
      "    </span>" +
      '    <span class="sidebar-brand-text">Calculus<span class="sidebar-brand-accent">Lab</span></span>' +
      "  </a>" +
      groupsHtml +
      '  <div class="sidebar-spacer"></div>' +
      '  <div class="sidebar-streak">' +
      '    <span class="streak-label">Vai trò hiện tại</span>' +
      '    <span class="streak-value">Admin · SV3</span>' +
      "  </div>" +
      "</aside>" +
      '<div class="sidebar-overlay" id="sidebarOverlay" hidden></div>'
    );
  }

  function renderTopbar(options) {
    const placeholder = (options && options.searchPlaceholder) || "Tìm nhanh trong khu vực Quản trị...";
    const quickHref = (options && options.quickHref) || "admin-courses.html";
    const quickLabel = (options && options.quickLabel) || "Khóa học";

    return (
      '<header class="cozy-topbar">' +
      '  <div class="topbar-left">' +
      '    <button type="button" class="app-sidebar-toggle" id="sidebarToggleBtn" aria-label="Mở menu" aria-expanded="false">☰</button>' +
      '    <div class="topbar-search">' +
      '      <input type="search" id="globalAdminSearch" class="topbar-search-input" placeholder="' +
      escapeHtml(placeholder) +
      '" aria-label="Tìm kiếm nhanh" />' +
      "    </div>" +
      "  </div>" +
      '  <div class="topbar-right">' +
      '    <button type="button" class="theme-switch" id="themeToggleBtn" aria-label="Chuyển chế độ Sáng/Tối" aria-pressed="false">' +
      '      <span class="theme-knob" aria-hidden="true">☀</span>' +
      '      <span class="theme-moon" aria-hidden="true">🌙</span>' +
      "    </button>" +
      '    <a href="' +
      quickHref +
      '" class="topbar-quick-btn">' +
      escapeHtml(quickLabel) +
      "</a>" +
      '    <div class="topbar-avatar" title="Từ Thị Trà My — Quản trị viên">TM</div>' +
      "  </div>" +
      "</header>"
    );
  }

  function renderFooter() {
    return (
      '<footer class="workspace-footer">' +
      '  <div class="footer-brand">' +
      '    <img src="../assets/images/logo.png" alt="" width="24" height="24" class="footer-logo" onerror="this.style.display='none'" />' +
      '    <span class="footer-title">CalculusLab · Khu vực Quản trị viên (SV3 — Từ Thị Trà My)</span>' +
      "  </div>" +
      '  <p class="footer-credits">' +
      "    CSE122 BTL-01 · Nhóm: Nguyễn Mạnh Cường, Doãn Tuấn Anh, Từ Thị Trà My · © 2026" +
      "  </p>" +
      "</footer>"
    );
  }

  function bindShellEvents(options) {
    const sidebar = document.getElementById("appSidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const toggleBtn = document.getElementById("sidebarToggleBtn");

    function setOpen(open) {
      if (!sidebar || !toggleBtn) return;
      sidebar.classList.toggle("is-open", open);
      toggleBtn.setAttribute("aria-expanded", String(open));
      if (overlay) overlay.hidden = !open;
    }

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        setOpen(toggleBtn.getAttribute("aria-expanded") !== "true");
      });
    }
    if (overlay) {
      overlay.addEventListener("click", function () {
        setOpen(false);
      });
    }

    const themeBtn = document.getElementById("themeToggleBtn");
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      if (themeBtn) themeBtn.setAttribute("aria-pressed", "true");
    }
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        if (isDark) {
          document.documentElement.removeAttribute("data-theme");
          localStorage.setItem(THEME_KEY, "light");
          themeBtn.setAttribute("aria-pressed", "false");
        } else {
          document.documentElement.setAttribute("data-theme", "dark");
          localStorage.setItem(THEME_KEY, "dark");
          themeBtn.setAttribute("aria-pressed", "true");
        }
      });
    }

    const topSearch = document.getElementById("globalAdminSearch");
    if (topSearch && options && typeof options.onTopSearch === "function") {
      topSearch.addEventListener("input", function (evt) {
        options.onTopSearch(evt.target.value || "");
      });
    }
  }

  function init(options) {
    const opts = options || {};
    const sideMount = document.getElementById("adminSidebarMount");
    const topMount = document.getElementById("adminTopbarMount");
    const footMount = document.getElementById("adminFooterMount");

    if (sideMount) sideMount.outerHTML = renderSidebar(opts.activePage || "");
    if (topMount) topMount.outerHTML = renderTopbar(opts);
    if (footMount) footMount.outerHTML = renderFooter();

    bindShellEvents(opts);
  }

  global.AdminLayout = {
    init,
    showToast,
    escapeHtml
  };
})(window);
