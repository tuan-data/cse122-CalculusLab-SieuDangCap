/* ==========================================================================
   CalculusLab — Admin Dashboard Controller (pages/admin-dashboard.html)
   TASK-09 | SV3: Tu Thi Tra My
   Doc du lieu dong bo tu window.CalculusApi (db.json + localStorage)
   ========================================================================== */

(function () {
  "use strict";

  let currentDb = null;
  let activeMode = "ready";

  function setStateButtons(mode) {
    document.querySelectorAll("[data-dash-state]").forEach(function (btn) {
      const isMatch = btn.getAttribute("data-dash-state") === mode;
      btn.classList.toggle("btn-soft-warm", isMatch);
      btn.classList.toggle("btn-outline-stone", !isMatch);
    });
  }

  function renderLoading(root) {
    root.innerHTML =
      '<section class="admin-panel"><div class="ui-state-box">' +
      '  <div class="ui-spinner" aria-label="Đang tải"></div>' +
      '  <h2 class="ui-state-title">Đang tổng hợp báo cáo hệ thống...</h2>' +
      '  <p class="ui-state-desc">Đang đọc số liệu người dùng, khóa học và bài nộp từ CalculusApi (db.json).</p>' +
      "</div></section>";
  }

  function renderEmpty(root) {
    root.innerHTML =
      '<section class="admin-panel"><div class="ui-state-box">' +
      '  <div class="ui-state-icon">📊</div>' +
      '  <h2 class="ui-state-title">Chưa có dữ liệu thống kê hệ thống</h2>' +
      '  <p class="ui-state-desc">Kho dữ liệu hiện chưa có khóa học hoặc người dùng nào. Hãy tải lại từ db.json hoặc tạo khóa học đầu tiên.</p>' +
      '  <div class="admin-action-row">' +
      '    <a href="admin-courses.html" class="btn btn-sm btn-terracotta">Tạo khóa học mới</a>' +
      '    <button type="button" class="btn btn-sm btn-outline-stone" id="dashEmptyResetBtn">Tải lại dữ liệu</button>' +
      "  </div>" +
      "</div></section>";
    const btn = document.getElementById("dashEmptyResetBtn");
    if (btn) btn.addEventListener("click", function () { loadDashboard({ forceRefresh: true, ignoreForcedState: true }); });
  }

  function renderError(root, msg) {
    const esc = window.AdminLayout.escapeHtml;
    root.innerHTML =
      '<section class="admin-panel"><div class="ui-state-box is-error">' +
      '  <div class="ui-state-icon">⚠️</div>' +
      '  <h2 class="ui-state-title">Không thể tải báo cáo tổng quan</h2>' +
      '  <p class="ui-state-desc">' + esc(msg || "Lỗi kết nối Mock API (db.json). Vui lòng mở bằng Live Server hoặc thử lại.") + "</p>" +
      '  <button type="button" class="btn btn-sm btn-terracotta" id="dashRetryBtn">Thử tải lại</button>' +
      "</div></section>";
    const btn = document.getElementById("dashRetryBtn");
    if (btn) btn.addEventListener("click", function () { loadDashboard({ forceRefresh: true, ignoreForcedState: true }); });
  }

  function getAccentBarClass(accent) {
    if (accent === "emerald") return "fill-emerald";
    if (accent === "amber") return "fill-amber";
    return "fill-terracotta";
  }

  function getRoleLabel(role) {
    if (role === "admin") return "Quản trị viên";
    if (role === "lecturer") return "Giảng viên";
    return "Sinh viên";
  }

})();
