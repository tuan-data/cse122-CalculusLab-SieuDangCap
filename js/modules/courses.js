/* ==========================================================================
   CalculusLab — Courses Catalog Controller (pages/courses.html)
   Features: Mock API R/C, Semester Filter + Search, Syllabus Modal,
             Form Validation, Loading/Empty/Error States, Mobile Sidebar & Dark Mode
   ========================================================================== */

(function () {
  "use strict";

  const THEME_KEY = "calculuslab_theme_v1";
  let currentDb = null;
  let allCourses = [];
  let activeSemester = "all";
  let searchKeyword = "";
  let selectedSyllabusCourseId = null;

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    const toast = document.getElementById("coursesToast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.hidden = true;
    }, 3600);
  }

  /* 1. Mobile Sidebar Drawer & Dark Mode Toggle */
  function initShellControls() {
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

  /* 2. Render Course Cards & Empty Filter State */
  function getAccentClasses(accent) {
    if (accent === "emerald") {
      return { pill: "pill-emerald", text: "text-emerald", fill: "fill-emerald" };
    }
    if (accent === "amber") {
      return { pill: "pill-amber", text: "text-amber", fill: "fill-amber" };
    }
    return { pill: "pill-terracotta", text: "text-terracotta", fill: "fill-terracotta" };
  }

  function renderCourses() {
    const grid = document.getElementById("coursesGrid");
    const statusBanner = document.getElementById("coursesApiStatus");
    if (!grid || !statusBanner) return;

    const kw = searchKeyword.trim().toLowerCase();
    const filtered = allCourses.filter(function (course) {
      if (course.status && course.status !== "active") return false;
      const matchSem = activeSemester === "all" || course.semester === activeSemester;
      if (!matchSem) return false;
      if (!kw) return true;
      const haystack = (
        (course.title || "") +
        " " +
        (course.semesterBadge || "") +
        " " +
        (course.metaText || "") +
        " " +
        (course.summary || "")
      ).toLowerCase();
      return haystack.includes(kw);
    });

    if (filtered.length === 0) {
      grid.innerHTML = "";
      statusBanner.hidden = false;
      statusBanner.className = "api-status-banner";
      statusBanner.innerHTML =
        "<span>Chưa có khóa học nào khớp với bộ lọc hiện tại. Thử đổi học kỳ hoặc đặt lại bộ lọc.</span>" +
        '<button type="button" class="status-retry-btn" id="resetCourseFilterBtn">Đặt lại bộ lọc</button>';
      const resetBtn = document.getElementById("resetCourseFilterBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", resetFilters);
      }
      return;
    }

    statusBanner.hidden = true;
    grid.innerHTML = filtered
      .map(function (course) {
        const cls = getAccentClasses(course.accent);
        const pct = Math.max(0, Math.min(100, Number(course.progressPercent) || 0));
        const badgeText = course.semesterBadge || (course.semester + " · Giải tích");
        const meta =
          course.metaText ||
          ((course.lessonsCount || 10) + " bài giảng · " + (course.studentsCount || 100) + " SV");

        return (
          '<article class="course-card" data-course-id="' +
          escapeHtml(course.id) +
          '" data-semester="' +
          escapeHtml(course.semester) +
          '">' +
          '  <div class="course-pill ' +
          cls.pill +
          '">' +
          escapeHtml(badgeText) +
          "</div>" +
          '  <h2 class="course-title">' +
          escapeHtml(course.title) +
          "</h2>" +
          '  <p class="course-meta">' +
          escapeHtml(meta) +
          "</p>" +
          '  <div class="course-progress-block">' +
          '    <span class="course-progress-label ' +
          cls.text +
          '">' +
          pct +
          "% hoàn thành</span>" +
          '    <div class="course-progress-track" role="progressbar" aria-valuenow="' +
          pct +
          '" aria-valuemin="0" aria-valuemax="100">' +
          '      <div class="course-progress-fill ' +
          cls.fill +
          '" style="width: ' +
          pct +
          '%"></div>' +
          "    </div>" +
          "  </div>" +
          '  <div class="course-actions">' +
          '    <a href="lesson-view.html?courseId=' +
          encodeURIComponent(course.id) +
          '" class="btn btn-course-primary">Vào học ngay</a>' +
          '    <button type="button" class="btn btn-course-syllabus" data-syllabus-id="' +
          escapeHtml(course.id) +
          '">Đề cương</button>' +
          "  </div>" +
          "</article>"
        );
      })
      .join("");
  }

  function resetFilters() {
    activeSemester = "all";
    searchKeyword = "";
    const searchInput = document.getElementById("courseSearchInput");
    if (searchInput) searchInput.value = "";
    document.querySelectorAll(".filter-chip").forEach(function (chip) {
      chip.classList.toggle("active", chip.getAttribute("data-semester") === "all");
    });

    if (allCourses.length === 0) {
      loadCoursesFromApi({ forceRefresh: true, ignoreForcedState: true });
      return;
    }
    renderCourses();
  }

  /* 3. Syllabus Viewer Modal */
  function openSyllabusModal(courseId) {
    const course = allCourses.find(function (c) {
      return String(c.id) === String(courseId);
    });
    const modal = document.getElementById("syllabusModal");
    if (!course || !modal) return;

    selectedSyllabusCourseId = course.id;
    const badge = document.getElementById("syllabusSemesterBadge");
    const title = document.getElementById("syllabusModalTitle");
    const summary = document.getElementById("syllabusModalSummary");
    const list = document.getElementById("syllabusChapterList");
    const startLink = document.getElementById("syllabusStartLink");

    if (badge) badge.textContent = course.semesterBadge || course.semester;
    if (title) title.textContent = course.title;
    if (summary) summary.textContent = course.summary || "";
    if (startLink) startLink.href = "lesson-view.html?courseId=" + encodeURIComponent(course.id);

    const syllabusItems = Array.isArray(course.syllabus) && course.syllabus.length > 0
      ? course.syllabus
      : [{ week: "Chương trọng tâm", topic: "Bài giảng đồ thị động, bài tập từng bước & kiểm tra định kỳ" }];

    if (list) {
      list.innerHTML = syllabusItems
        .map(function (item) {
          return (
            '<li class="syllabus-chapter-item">' +
            "<strong>" +
            escapeHtml(item.week) +
            "</strong>" +
            "<span>" +
            escapeHtml(item.topic) +
            "</span>" +
            "</li>"
          );
        })
        .join("");
    }

    modal.hidden = false;
  }

  /* 4. Course Enrollment Modal + Form Validation (Create action in R/C) */
  function initModalsAndEnrollment() {
    const syllabusModal = document.getElementById("syllabusModal");
    const enrollModal = document.getElementById("enrollModal");
    const grid = document.getElementById("coursesGrid");

    if (grid) {
      grid.addEventListener("click", function (evt) {
        const btn = evt.target.closest("[data-syllabus-id]");
        if (!btn) return;
        openSyllabusModal(btn.getAttribute("data-syllabus-id"));
      });
    }

    const closeSylBtn = document.getElementById("closeSyllabusModalBtn");
    if (closeSylBtn && syllabusModal) {
      closeSylBtn.addEventListener("click", function () {
        syllabusModal.hidden = true;
      });
    }

    const openEnrollBtn = document.getElementById("openEnrollModalBtn");
    const closeEnrollBtn = document.getElementById("closeEnrollModalBtn");
    const cancelEnrollBtn = document.getElementById("cancelEnrollBtn");
    const switchToEnrollBtn = document.getElementById("syllabusEnrollSwitchBtn");
    const courseSelect = document.getElementById("enrollCourseSelect");

    function openEnrollModal(preselectedId) {
      if (!enrollModal) return;
      if (syllabusModal) syllabusModal.hidden = true;
      if (courseSelect && preselectedId) {
        courseSelect.value = String(preselectedId);
      }
      enrollModal.hidden = false;
    }

    function closeEnrollModal() {
      if (enrollModal) enrollModal.hidden = true;
    }

    if (openEnrollBtn) {
      openEnrollBtn.addEventListener("click", function () {
        openEnrollModal("");
      });
    }
    if (switchToEnrollBtn) {
      switchToEnrollBtn.addEventListener("click", function () {
        openEnrollModal(selectedSyllabusCourseId);
      });
    }
    if (closeEnrollBtn) closeEnrollBtn.addEventListener("click", closeEnrollModal);
    if (cancelEnrollBtn) cancelEnrollBtn.addEventListener("click", closeEnrollModal);

    [syllabusModal, enrollModal].forEach(function (modalEl) {
      if (!modalEl) return;
      modalEl.addEventListener("click", function (evt) {
        if (evt.target === modalEl) modalEl.hidden = true;
      });
    });

    document.addEventListener("keydown", function (evt) {
      if (evt.key === "Escape") {
        if (syllabusModal) syllabusModal.hidden = true;
        if (enrollModal) enrollModal.hidden = true;
      }
    });

    /* Client-side validation & save to Mock API */
    const form = document.getElementById("courseEnrollForm");
    if (!form) return;

    function setFieldError(inputId, errId, message) {
      const input = document.getElementById(inputId);
      const err = document.getElementById(errId);
      if (input) input.classList.toggle("is-invalid", Boolean(message));
      if (err) {
        err.textContent = message || "";
        err.hidden = !message;
      }
      return !message;
    }

    form.addEventListener("submit", function (evt) {
      evt.preventDefault();

      const fullName = (document.getElementById("enrollFullName").value || "").trim();
      const email = (document.getElementById("enrollEmail").value || "").trim();
      const courseIdVal = document.getElementById("enrollCourseSelect").value;
      const goalVal = Number(document.getElementById("enrollGoal").value);

      const v1 = setFieldError(
        "enrollFullName",
        "errFullName",
        fullName.length < 3 ? "Vui lòng nhập đầy đủ họ và tên (tối thiểu 3 ký tự)." : ""
      );
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const v2 = setFieldError(
        "enrollEmail",
        "errEmail",
        !emailRegex.test(email) ? "Email không đúng định dạng (ví dụ: 241001@e.tlu.edu.vn)." : ""
      );
      const v3 = setFieldError(
        "enrollCourseSelect",
        "errCourseSelect",
        !courseIdVal ? "Vui lòng chọn một học phần Giải tích để đăng ký." : ""
      );
      const v4 = setFieldError(
        "enrollGoal",
        "errGoal",
        Number.isNaN(goalVal) || goalVal < 4 || goalVal > 10
          ? "Mục tiêu điểm số phải nằm trong khoảng từ 4.0 đến 10.0."
          : ""
      );

      if (!v1 || !v2 || !v3 || !v4) return;

      const targetCourse = allCourses.find(function (c) {
        return String(c.id) === String(courseIdVal);
      });

      if (targetCourse) {
        targetCourse.studentsCount = (Number(targetCourse.studentsCount) || 300) + 1;
        if (typeof targetCourse.metaText === "string" && /\d+\s*SV/.test(targetCourse.metaText)) {
          targetCourse.metaText = targetCourse.metaText.replace(/\d+\s*SV/, targetCourse.studentsCount + " SV");
        }
      }

      if (currentDb) {
        if (!Array.isArray(currentDb.enrollments)) currentDb.enrollments = [];
        currentDb.enrollments.push({
          id: Date.now(),
          courseId: Number(courseIdVal),
          fullName: fullName,
          email: email,
          targetScore: goalVal,
          createdAt: new Date().toISOString()
        });
        if (window.CalculusApi && typeof window.CalculusApi.saveDatabase === "function") {
          window.CalculusApi.saveDatabase(currentDb);
        }
      }

      renderCourses();
      form.reset();
      document.getElementById("enrollGoal").value = "8.5";
      closeEnrollModal();
      showToast(
        "Đăng ký thành công học phần: " +
          (targetCourse ? targetCourse.title : "Giải tích") +
          " cho " +
          fullName +
          "!"
      );
    });
  }

  /* 5. Filters & Mock API Loading / Empty / Error States */
  function initFilterControls() {
    const searchInput = document.getElementById("courseSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", function (evt) {
        searchKeyword = evt.target.value || "";
        renderCourses();
      });
    }

    document.querySelectorAll(".filter-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeSemester = chip.getAttribute("data-semester") || "all";
        document.querySelectorAll(".filter-chip").forEach(function (c) {
          c.classList.toggle("active", c === chip);
        });
        renderCourses();
      });
    });
  }

  async function loadCoursesFromApi(options = {}) {
    const statusBanner = document.getElementById("coursesApiStatus");
    const grid = document.getElementById("coursesGrid");
    if (!window.CalculusApi || !statusBanner) return;

    const forcedState = options.ignoreForcedState ? null : window.CalculusApi.getForcedState();
    if (forcedState === "loading") {
      if (grid) grid.innerHTML = "";
      statusBanner.hidden = false;
      statusBanner.className = "api-status-banner is-loading";
      statusBanner.textContent = "Đang tải danh sách khóa học Giải tích 1–2 từ Mock API (db.json)...";
    }

    try {
      const db = await window.CalculusApi.loadDatabase(options);
      currentDb = db;
      allCourses = Array.isArray(db && db.courses) ? db.courses : [];

      const selectEl = document.getElementById("enrollCourseSelect");
      if (selectEl && allCourses.length > 0) {
        selectEl.innerHTML =
          '<option value="">-- Chọn khóa học --</option>' +
          allCourses
            .map(function (c) {
              return (
                '<option value="' +
                escapeHtml(c.id) +
                '">' +
                escapeHtml((c.semester || "HK") + " · " + c.title) +
                "</option>"
              );
            })
            .join("");
      }

      renderCourses();
    } catch (err) {
      if (grid) grid.innerHTML = "";
      statusBanner.hidden = false;
      statusBanner.className = "api-status-banner is-error";
      statusBanner.innerHTML =
        "<span>" +
        escapeHtml(err && err.message ? err.message : "Không thể tải dữ liệu khóa học từ db.json.") +
        "</span>" +
        '<button type="button" class="status-retry-btn" id="retryCoursesApiBtn">Thử tải lại</button>';
      const retryBtn = document.getElementById("retryCoursesApiBtn");
      if (retryBtn) {
        retryBtn.addEventListener("click", function () {
          loadCoursesFromApi({ forceRefresh: true, ignoreForcedState: true });
        });
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initShellControls();
    initFilterControls();
    initModalsAndEnrollment();
    loadCoursesFromApi();
  });
})();
