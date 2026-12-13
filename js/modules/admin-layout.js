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

  global.AdminLayout = { showToast, escapeHtml };
})(window);
