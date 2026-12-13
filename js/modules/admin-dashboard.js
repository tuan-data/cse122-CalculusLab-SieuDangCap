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

  function renderReady(root, db) {
    const esc = window.AdminLayout.escapeHtml;
    const users = Array.isArray(db.users) ? db.users : [];
    const courses = Array.isArray(db.courses) ? db.courses : [];
    const lessons = Array.isArray(db.lessons) ? db.lessons : [];
    const submissions = Array.isArray(db.submissions) ? db.submissions : [];
    const enrollments = Array.isArray(db.enrollments) ? db.enrollments : [];

    const activeCourses = courses.filter(function (c) { return c.status !== "archived"; });
    const pendingUsers = users.filter(function (u) { return u.status === "pending"; });
    const gradedCount = submissions.filter(function (s) { return s.status === "graded"; }).length;
    const totalStudents = courses.reduce(function (sum, c) { return sum + (Number(c.studentsCount) || 0); }, 0);
    const maxStudents = Math.max.apply(null, courses.map(function (c) { return Number(c.studentsCount) || 1; }).concat([1]));

    const barsHtml = courses.map(function (c) {
      const pct = Math.round(((Number(c.studentsCount) || 0) / maxStudents) * 100);
      return (
        "<div>" +
        '  <div class="admin-bar-head">' +
        '    <span><strong class="mono-code">' + esc(c.code || ("C-" + c.id)) + "</strong> · " + esc(c.title) + "</span>" +
        '    <span style="color:var(--color-stone-500); font-size:12px;">' + (c.studentsCount || 0) + " SV · " + (c.lessonsCount || 0) + " bài</span>" +
        "  </div>" +
        '  <div class="admin-bar-track">' +
        '    <div class="admin-bar-fill ' + getAccentBarClass(c.accent) + '" style="width:' + pct + '%"></div>' +
        "  </div>" +
        "</div>"
      );
    }).join("");

    const recentItems = [];
    submissions.slice(0, 3).forEach(function (sub) {
      recentItems.push({
        dot: "is-emerald",
        text: "Bài nộp #" + sub.id + " đạt " + sub.score + "/10 (" + (sub.status === "graded" ? "Đã chấm" : "Chờ chấm") + ")",
        meta: sub.feedback || "Đồng bộ từ khu vực Giảng viên & Sinh viên"
      });
    });
    enrollments.slice(0, 2).forEach(function (en) {
      recentItems.push({
        dot: "",
        text: en.fullName + " đăng ký khóa học #" + en.courseId + " (mục tiêu " + en.targetScore + "đ)",
        meta: en.email
      });
    });
    if (recentItems.length === 0) {
      recentItems.push({
        dot: "is-amber",
        text: "Hệ thống CalculusLab đã sẵn sàng vận hành",
        meta: "Đồng bộ db.json giữa SV1, SV2 và SV3"
      });
    }

    const activitiesHtml = recentItems.map(function (item) {
      return (
        '<li class="admin-activity-item">' +
        '  <span class="activity-dot ' + item.dot + '"></span>' +
        "  <div>" +
        "    <span>" + esc(item.text) + "</span>" +
        '    <span class="activity-meta">' + esc(item.meta) + "</span>" +
        "  </div>" +
        "</li>"
      );
    }).join("");

    const userRowsHtml = users.map(function (u) {
      const statusCls = u.status === "active" ? "status-success" : u.status === "pending" ? "status-warning" : "status-danger";
      const statusText = u.status === "active" ? "Hoạt động" : u.status === "pending" ? "Chờ duyệt" : "Đã khóa";
      const approveBtn = u.status === "pending"
        ? '<button type="button" class="btn btn-sm btn-terracotta" data-quick-approve="' + esc(u.id) + '">Duyệt ngay</button>'
        : '<a href="admin-users.html" class="btn btn-sm btn-outline-stone">Chi tiết</a>';

      return (
        "<tr>" +
        '  <td><span class="mono-code">#' + esc(u.id) + "</span></td>" +
        "  <td><strong>" + esc(u.fullName) + '</strong><br /><span style="font-size:12px; color:var(--color-stone-500);">' + esc(u.email) + "</span></td>" +
        '  <td><span class="status-pill status-info">' + getRoleLabel(u.role) + "</span></td>" +
        '  <td><span class="status-pill ' + statusCls + '">' + statusText + "</span></td>" +
        "  <td>" + approveBtn + "</td>" +
        "</tr>"
      );
    }).join("");

    root.innerHTML =
      '<section class="admin-kpi-grid" aria-label="Chỉ số tổng quan">' +
      '  <article class="admin-kpi-card">' +
      '    <div class="admin-kpi-head"><span>Tài khoản hệ thống</span><span class="admin-kpi-icon">👥</span></div>' +
      '    <div class="admin-kpi-value">' + users.length + "</div>" +
      '    <div class="admin-kpi-note">' + pendingUsers.length + " tài khoản đang chờ phê duyệt</div>" +
      "  </article>" +
      '  <article class="admin-kpi-card">' +
      '    <div class="admin-kpi-head"><span>Khóa học đang mở</span><span class="admin-kpi-icon">📚</span></div>' +
      '    <div class="admin-kpi-value">' + activeCourses.length + " / " + courses.length + "</div>" +
      '    <div class="admin-kpi-note">' + totalStudents + " lượt sinh viên theo học</div>" +
      "  </article>" +
      '  <article class="admin-kpi-card">' +
      '    <div class="admin-kpi-head"><span>Bài giảng đồ thị</span><span class="admin-kpi-icon">📐</span></div>' +
      '    <div class="admin-kpi-value">' + lessons.length + "</div>" +
      '    <div class="admin-kpi-note">' + (Array.isArray(db.chapters) ? db.chapters.length : 0) + " chương đã khởi tạo</div>" +
      "  </article>" +
      '  <article class="admin-kpi-card">' +
      '    <div class="admin-kpi-head"><span>Bài nộp &amp; Chấm điểm</span><span class="admin-kpi-icon">✅</span></div>' +
      '    <div class="admin-kpi-value">' + submissions.length + "</div>" +
      '    <div class="admin-kpi-note">' + gradedCount + " bài đã có điểm từ Giảng viên</div>" +
      "  </article>" +
      "</section>" +
      '<div class="admin-split-grid" style="margin-top:20px;">' +
      '  <section class="admin-panel">' +
      '    <div class="admin-panel-header">' +
      '      <h2 class="admin-panel-title">Quy mô sinh viên theo khóa học</h2>' +
      '      <a href="admin-courses.html" class="btn btn-sm btn-soft-warm">Quản lý khóa học →</a>' +
      "    </div>" +
      '    <div class="admin-panel-body"><div class="admin-bar-list">' + barsHtml + "</div></div>" +
      "  </section>" +
      '  <section class="admin-panel">' +
      '    <div class="admin-panel-header"><h2 class="admin-panel-title">Hoạt động liên kết gần đây</h2></div>' +
      '    <div class="admin-panel-body"><ul class="admin-activity-list">' + activitiesHtml + "</ul></div>" +
      "  </section>" +
      "</div>" +
      '<section class="admin-panel" style="margin-top:20px;">' +
      '  <div class="admin-panel-header">' +
      '    <h2 class="admin-panel-title">Danh sách tài khoản nhanh</h2>' +
      '    <a href="admin-users.html" class="btn btn-sm btn-outline-stone">Mở trang Quản lý tài khoản</a>' +
      "  </div>" +
      '  <div class="admin-table-wrap">' +
      '    <table class="data-table">' +
      "      <thead><tr><th>ID</th><th>Họ tên &amp; Email</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>" +
      "      <tbody>" + userRowsHtml + "</tbody>" +
      "    </table>" +
      "  </div>" +
      "</section>";

    root.querySelectorAll("[data-quick-approve]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const uid = btn.getAttribute("data-quick-approve");
        const target = (currentDb.users || []).find(function (u) { return String(u.id) === String(uid); });
        if (!target) return;
        target.status = "active";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã phê duyệt tài khoản " + target.fullName + "!");
        renderReady(root, currentDb);
      });
    });
  }

  async function loadDashboard(options) {
    const root = document.getElementById("dashboardRoot");
    if (!root) return;
    const opts = options || {};
    const forced = opts.ignoreForcedState ? null : (window.CalculusApi ? window.CalculusApi.getForcedState() : null);

    if (forced === "loading") {
      activeMode = "loading";
      setStateButtons("loading");
      renderLoading(root);
      return;
    }

    activeMode = "ready";
    setStateButtons("ready");
    renderLoading(root);

    try {
      const db = await window.CalculusApi.loadDatabase(opts);
      currentDb = db;
      const hasData = (db.users && db.users.length) || (db.courses && db.courses.length);
      if (!hasData) {
        activeMode = "empty";
        setStateButtons("empty");
        renderEmpty(root);
      } else {
        renderReady(root, db);
      }
    } catch (err) {
      activeMode = "error";
      setStateButtons("error");
      renderError(root, err && err.message);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.AdminLayout.init({
      activePage: "admin-dashboard",
      searchPlaceholder: "Tìm nhanh tài khoản hoặc khóa học...",
      quickHref: "admin-courses.html",
      quickLabel: "+ Khóa học"
    });

    const root = document.getElementById("dashboardRoot");
    document.querySelectorAll("[data-dash-state]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const mode = btn.getAttribute("data-dash-state");
        activeMode = mode;
        setStateButtons(mode);
        if (mode === "loading") return renderLoading(root);
        if (mode === "empty") return renderEmpty(root);
        if (mode === "error") return renderError(root, "Đang mô phỏng trạng thái lỗi kết nối Mock API để kiểm thử.");
        if (currentDb) renderReady(root, currentDb);
        else loadDashboard({ ignoreForcedState: true });
      });
    });

    const reloadBtn = document.getElementById("btnReloadDbJson");
    if (reloadBtn) {
      reloadBtn.addEventListener("click", function () {
        loadDashboard({ forceRefresh: true, ignoreForcedState: true });
        window.AdminLayout.showToast("Đã đồng bộ dữ liệu mới nhất từ db.json!");
      });
    }

    loadDashboard();
  });
})();
