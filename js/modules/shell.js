/* ==========================================================================
   CalculusLab — Shared App Shell (Sidebar Drawer, Dark Mode, Toast, Escape)
   ========================================================================== */
(function (global) {
  "use strict";

  const THEME_KEY = "calculuslab_theme_v1";

  function initShell() {
    const sidebar = document.getElementById("appSidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const toggleBtn = document.getElementById("sidebarToggleBtn");

    function setSidebarOpen(open) {
      if (!sidebar || !toggleBtn) return;
      sidebar.classList.toggle("is-open", open);
      toggleBtn.setAttribute("aria-expanded", String(open));
      if (overlay) overlay.hidden = !open;
    }

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const isOpen = toggleBtn.getAttribute("aria-expanded") === "true";
        setSidebarOpen(!isOpen);
      });
    }
    if (overlay) {
      overlay.addEventListener("click", function () {
        setSidebarOpen(false);
      });
    }

    const themeBtn = document.getElementById("themeToggleBtn");
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark") {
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
  }

  function showToast(message, toastId) {
    const toast = document.getElementById(toastId || "appToast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.hidden = true;
    }, 3500);
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  global.CalculusShell = {
    initShell,
    showToast,
    escapeHtml
  };
})(window);
