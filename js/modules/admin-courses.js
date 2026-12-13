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

})();
