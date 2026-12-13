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

})();
