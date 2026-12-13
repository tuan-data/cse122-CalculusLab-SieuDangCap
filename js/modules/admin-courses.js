/* ==========================================================================
   CalculusLab — Admin Courses & Chapters Controller (pages/admin-courses.html)
   TASK-09 | SV3: Tu Thi Tra My
   Dong bo truc tiep db.courses[] va db.chapters[] qua CalculusApi.
   ========================================================================== */

(function () {
  "use strict";

  let currentDb = null;
  let uiState = "ready";
  let viewMode = "table";

  function setStateButtons(mode) {
    document.querySelectorAll("[data-course-state]").forEach(function (btn) {
      const active = btn.getAttribute("data-course-state") === mode;
      btn.classList.toggle("btn-soft-warm", active);
      btn.classList.toggle("btn-outline-stone", !active);
    });
  }

  function getChaptersForCourse(courseId) {
    const all = Array.isArray(currentDb && currentDb.chapters) ? currentDb.chapters : [];
    return all.filter(function (ch) { return String(ch.courseId) === String(courseId); });
  }

  function getFilteredCourses() {
    const courses = Array.isArray(currentDb && currentDb.courses) ? currentDb.courses : [];
    const kw = (document.getElementById("courseSearchInput").value || "").trim().toLowerCase();
    const sem = document.getElementById("courseSemFilter").value;
    const st = document.getElementById("courseStatusFilter").value;

    return courses.filter(function (c) {
      const matchSem = sem === "all" || c.semester === sem;
      const status = c.status || "active";
      const matchStatus = st === "all" || status === st;
      if (!matchSem || !matchStatus) return false;
      if (!kw) return true;
      return (
        String(c.code || "").toLowerCase().includes(kw) ||
        String(c.title || "").toLowerCase().includes(kw) ||
        String(c.summary || "").toLowerCase().includes(kw)
      );
    });
  }

  function renderActions(c) {
    const esc = window.AdminLayout.escapeHtml;
    const chCount = getChaptersForCourse(c.id).length;
    const isArchived = c.status === "archived";
    const archiveBtn = isArchived
      ? '<button type="button" class="btn btn-sm btn-soft-warm" data-cact="restore" data-id="' + esc(c.id) + '">Mở lại</button>'
      : '<button type="button" class="btn btn-sm btn-danger-soft" data-cact="archive" data-id="' + esc(c.id) + '">Lưu trữ</button>';

    return (
      '<div class="admin-action-row">' +
      '<button type="button" class="btn btn-sm btn-soft-warm" data-cact="chapters" data-id="' + esc(c.id) + '">Chương (' + chCount + ")</button>" +
      '<button type="button" class="btn btn-sm btn-outline-stone" data-cact="edit" data-id="' + esc(c.id) + '">Sửa</button>' +
      archiveBtn +
      "</div>"
    );
  }

  function render() {
    const container = document.getElementById("coursesContent");
    const countEl = document.getElementById("courseCountSummary");
    const esc = window.AdminLayout.escapeHtml;
    if (!container) return;

    setStateButtons(uiState);

    if (uiState === "loading") {
      if (countEl) countEl.textContent = "Đang tải...";
      container.innerHTML =
        '<div class="ui-state-box">' +
        '  <div class="ui-spinner"></div>' +
        '  <h2 class="ui-state-title">Đang tải danh mục khóa học...</h2>' +
        '  <p class="ui-state-desc">Đang đồng bộ danh sách khóa học và chương từ db.json.</p>' +
        "</div>";
      return;
    }

    if (uiState === "error") {
      if (countEl) countEl.textContent = "Lỗi kết nối";
      container.innerHTML =
        '<div class="ui-state-box is-error">' +
        '  <div class="ui-state-icon">⚠️</div>' +
        '  <h2 class="ui-state-title">Không thể tải danh sách khóa học</h2>' +
        '  <p class="ui-state-desc">Lỗi kết nối Mock API. Hãy kiểm tra Live Server hoặc thử tải lại.</p>' +
        '  <button type="button" class="btn btn-sm btn-terracotta" id="btnRetryCourses">Thử tải lại</button>' +
        "</div>";
      document.getElementById("btnRetryCourses").addEventListener("click", function () {
        loadCourses({ forceRefresh: true, ignoreForcedState: true });
      });
      return;
    }

    const list = uiState === "empty" ? [] : getFilteredCourses();
    const total = Array.isArray(currentDb && currentDb.courses) ? currentDb.courses.length : 0;
    if (countEl) countEl.textContent = "Hiển thị " + list.length + " / " + total + " khóa học";

    if (list.length === 0) {
      container.innerHTML =
        '<div class="ui-state-box">' +
        '  <div class="ui-state-icon">📚</div>' +
        '  <h2 class="ui-state-title">Chưa có khóa học nào phù hợp</h2>' +
        '  <p class="ui-state-desc">Thử đặt lại bộ lọc hoặc bấm "Tạo khóa học mới" để khởi tạo học phần.</p>' +
        '  <button type="button" class="btn btn-sm btn-outline-stone" id="btnResetCourseFilters">Đặt lại bộ lọc</button>' +
        "</div>";
      document.getElementById("btnResetCourseFilters").addEventListener("click", function () {
        document.getElementById("courseSearchInput").value = "";
        document.getElementById("courseSemFilter").value = "all";
        document.getElementById("courseStatusFilter").value = "all";
        uiState = "ready";
        render();
      });
      return;
    }

    if (viewMode === "table") {
      const rows = list.map(function (c) {
        const isArchived = c.status === "archived";
        const statusPill = isArchived
          ? '<span class="status-pill status-neutral">Đã lưu trữ</span>'
          : '<span class="status-pill status-success">Đang mở</span>';
        return (
          "<tr>" +
          '  <td><span class="mono-code" style="color:var(--color-terracotta);">' + esc(c.code || ("C-" + c.id)) + "</span></td>" +
          '  <td><strong>' + esc(c.title) + '</strong><br /><span style="font-size:12px; color:var(--color-stone-500);">' + esc(c.semesterBadge || c.semester) + "</span></td>" +
          "  <td>" + (c.lessonsCount || 0) + " bài · " + (c.studentsCount || 0) + " SV</td>" +
          "  <td>" + statusPill + "</td>" +
          "  <td>" + renderActions(c) + "</td>" +
          "</tr>"
        );
      }).join("");

      container.innerHTML =
        '<div class="admin-table-wrap">' +
        '  <table class="data-table">' +
        "    <thead><tr><th>Mã HP</th><th>Tên khóa học</th><th>Quy mô</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>" +
        "    <tbody>" + rows + "</tbody>" +
        "  </table>" +
        "</div>";
    } else {
      const cards = list.map(function (c) {
        const isArchived = c.status === "archived";
        const statusPill = isArchived
          ? '<span class="status-pill status-neutral">Đã lưu trữ</span>'
          : '<span class="status-pill status-success">Đang mở</span>';
        return (
          '<article class="admin-entity-card">' +
          '  <div class="admin-entity-head">' +
          '    <div><span class="mono-code" style="color:var(--color-terracotta);">' + esc(c.code || ("C-" + c.id)) + " · " + esc(c.semester) + '</span><h3 style="margin:4px 0 0; font-size:15.5px;">' + esc(c.title) + "</h3></div>" +
          statusPill +
          "  </div>" +
          '  <p style="margin:0; font-size:12.5px; color:var(--color-stone-600); line-height:1.5;">' + esc(c.summary || "Chưa có mô tả.") + "</p>" +
          '  <div style="font-size:12px; color:var(--color-stone-500);">' + esc(c.metaText || ((c.lessonsCount || 0) + " bài giảng · " + (c.studentsCount || 0) + " SV")) + "</div>" +
          '  <div class="admin-entity-foot">' + renderActions(c) + "</div>" +
          "</article>"
        );
      }).join("");

      container.innerHTML = '<div class="admin-card-grid">' + cards + "</div>";
    }
  }

  function setErr(inputId, errId, msg) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) input.classList.toggle("is-invalid", Boolean(msg));
    if (err) {
      err.textContent = msg || "";
      err.hidden = !msg;
    }
    return !msg;
  }

  function openCourseModal(course) {
    ["Code", "Title", "Lessons", "Summary"].forEach(function (k) {
      setErr("cField" + k, "cErr" + k, "");
    });
    if (course) {
      document.getElementById("courseModalTitle").textContent = "Chỉnh sửa khóa học (" + (course.code || course.id) + ")";
      document.getElementById("cFieldId").value = course.id;
      document.getElementById("cFieldCode").value = course.code || "";
      document.getElementById("cFieldSemester").value = course.semester || "HKI";
      document.getElementById("cFieldTitle").value = course.title || "";
      document.getElementById("cFieldLessons").value = course.lessonsCount || 10;
      document.getElementById("cFieldAccent").value = course.accent || "terracotta";
      document.getElementById("cFieldSummary").value = course.summary || "";
    } else {
      document.getElementById("courseModalTitle").textContent = "Tạo khóa học mới";
      document.getElementById("courseForm").reset();
      document.getElementById("cFieldId").value = "";
      document.getElementById("cFieldLessons").value = 10;
    }
    document.getElementById("courseModal").hidden = false;
    document.getElementById("cFieldCode").focus();
  }

  function openChapterModal(courseId) {
    const course = (currentDb.courses || []).find(function (c) { return String(c.id) === String(courseId); });
    if (!course) return;
    const esc = window.AdminLayout.escapeHtml;

    document.getElementById("chCourseId").value = course.id;
    document.getElementById("chapterModalTitle").textContent = "Chương mục · " + (course.code || ("C-" + course.id));
    setErr("chFieldTitle", "chErrTitle", "");

    const chapters = getChaptersForCourse(course.id);
    const box = document.getElementById("chapterListBox");
    if (chapters.length === 0) {
      box.innerHTML = '<div style="text-align:center; padding:12px; color:var(--color-stone-500); font-size:13px;">Khóa học này chưa có chương nào. Hãy thêm chương đầu tiên bên dưới.</div>';
    } else {
      box.innerHTML = chapters.map(function (ch) {
        const archived = ch.status === "archived";
        return (
          '<div class="chapter-row' + (archived ? " is-archived" : "") + '">' +
          '  <div><strong>' + esc(ch.title) + '</strong><br /><span style="font-size:11.5px; color:var(--color-stone-500);">Thứ tự #' + (ch.order || 1) + " · " + (archived ? "Đã lưu trữ" : "Đang mở") + "</span></div>" +
          '  <button type="button" class="btn btn-sm btn-outline-stone" data-toggle-ch="' + esc(ch.id) + '">' + (archived ? "Khôi phục" : "Lưu trữ") + "</button>" +
          "</div>"
        );
      }).join("");
    }
    document.getElementById("chapterModal").hidden = false;
  }

  async function loadCourses(options) {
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
      if (!Array.isArray(currentDb.courses)) currentDb.courses = [];
      if (!Array.isArray(currentDb.chapters)) currentDb.chapters = [];
      uiState = forced === "empty" ? "empty" : "ready";
      render();
    } catch (_err) {
      uiState = "error";
      render();
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.AdminLayout.init({
      activePage: "admin-courses",
      searchPlaceholder: "Tìm nhanh mã học phần...",
      quickHref: "courses.html",
      quickLabel: "Xem trang SV",
      onTopSearch: function (val) {
        document.getElementById("courseSearchInput").value = val;
        uiState = "ready";
        render();
      }
    });

    document.getElementById("courseSearchInput").addEventListener("input", function () { uiState = "ready"; render(); });
    document.getElementById("courseSemFilter").addEventListener("change", function () { uiState = "ready"; render(); });
    document.getElementById("courseStatusFilter").addEventListener("change", function () { uiState = "ready"; render(); });

    document.querySelectorAll("[data-course-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        viewMode = btn.getAttribute("data-course-view");
        document.querySelectorAll("[data-course-view]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        render();
      });
    });

    document.querySelectorAll("[data-course-state]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        uiState = btn.getAttribute("data-course-state");
        render();
      });
    });

    document.getElementById("coursesContent").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-cact]");
      if (!btn || !currentDb) return;
      const act = btn.getAttribute("data-cact");
      const id = btn.getAttribute("data-id");
      const course = currentDb.courses.find(function (c) { return String(c.id) === String(id); });
      if (!course) return;

      if (act === "edit") {
        openCourseModal(course);
      } else if (act === "chapters") {
        openChapterModal(course.id);
      } else if (act === "archive") {
        course.status = "archived";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã lưu trữ khóa học " + course.code + " (không xóa cứng dữ liệu).");
        render();
      } else if (act === "restore") {
        course.status = "active";
        window.CalculusApi.saveDatabase(currentDb);
        window.AdminLayout.showToast("Đã mở lại khóa học " + course.code + "!");
        render();
      }
    });

    document.getElementById("chapterListBox").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-toggle-ch]");
      if (!btn || !currentDb) return;
      const chId = btn.getAttribute("data-toggle-ch");
      const ch = currentDb.chapters.find(function (item) { return String(item.id) === String(chId); });
      if (!ch) return;
      ch.status = ch.status === "archived" ? "active" : "archived";
      window.CalculusApi.saveDatabase(currentDb);
      window.AdminLayout.showToast(ch.status === "archived" ? "Đã lưu trữ chương!" : "Đã khôi phục chương!");
      openChapterModal(document.getElementById("chCourseId").value);
      render();
    });

    document.getElementById("chapterForm").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!currentDb) return;
      const courseId = Number(document.getElementById("chCourseId").value);
      const title = (document.getElementById("chFieldTitle").value || "").trim();
      if (!setErr("chFieldTitle", "chErrTitle", title.length < 3 ? "Tên chương phải có ít nhất 3 ký tự." : "")) return;

      const existing = getChaptersForCourse(courseId);
      const maxId = currentDb.chapters.reduce(function (m, c) { return Math.max(m, Number(c.id) || 0); }, 0);
      currentDb.chapters.push({
        id: maxId + 1,
        courseId: courseId,
        order: existing.length + 1,
        title: title,
        status: "active"
      });
      window.CalculusApi.saveDatabase(currentDb);
      document.getElementById("chFieldTitle").value = "";
      window.AdminLayout.showToast("Đã thêm chương mới vào khóa học!");
      openChapterModal(courseId);
      render();
    });

    loadCourses();
  });
})();
