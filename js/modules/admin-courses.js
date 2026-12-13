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

})();
