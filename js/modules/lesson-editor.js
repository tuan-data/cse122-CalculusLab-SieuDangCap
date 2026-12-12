/* ==========================================================================
   CalculusLab — Lecturer Lesson Editor Controller (pages/lesson-editor.html)
   Full CRUD for db.lessons + Live Custom Formula Graph Preview & KaTeX
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let graphInstance = null;
  let pendingDeleteId = null;

  function getEl(id) {
    return document.getElementById(id);
  }

  function populateCourseAndChapterSelects() {
    const courses = Array.isArray(db && db.courses) ? db.courses : [];
    const chapters = Array.isArray(db && db.chapters) ? db.chapters : [];

    const filterSelect = getEl("filterCourseSelect");
    const courseSelect = getEl("lessonCourseSelect");

    filterSelect.innerHTML = '<option value="all">Tất cả khóa học</option>' +
      courses.map(function (c) {
        return '<option value="' + c.id + '">' + window.CalculusShell.escapeHtml(c.code + " · " + c.title) + "</option>";
      }).join("");

    courseSelect.innerHTML = courses.map(function (c) {
      return '<option value="' + c.id + '">' + window.CalculusShell.escapeHtml(c.code + " · " + c.title) + "</option>";
    }).join("");

    syncChapterOptions(Number(courseSelect.value));
    if (chapters.length === 0) {
      getEl("lessonChapterSelect").innerHTML = '<option value="1">Chương mặc định</option>';
    }
  }

  function syncChapterOptions(courseId) {
    const chapters = Array.isArray(db && db.chapters) ? db.chapters : [];
    const filtered = chapters.filter(function (ch) { return Number(ch.courseId) === Number(courseId); });
    const list = filtered.length > 0 ? filtered : chapters;
    getEl("lessonChapterSelect").innerHTML = list.map(function (ch) {
      return '<option value="' + ch.id + '">' + window.CalculusShell.escapeHtml(ch.title) + "</option>";
    }).join("");
  }

  function renderLessonList() {
    const container = getEl("lessonListContainer");
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];
    const courses = Array.isArray(db && db.courses) ? db.courses : [];
    const filterCourse = getEl("filterCourseSelect").value;
    const keyword = (getEl("lessonSearchInput").value || "").trim().toLowerCase();
    const editingId = Number(getEl("lessonIdInput").value) || null;

    const filtered = lessons.filter(function (item) {
      const matchCourse = filterCourse === "all" || Number(item.courseId) === Number(filterCourse);
      const matchText = !keyword ||
        String(item.title || "").toLowerCase().includes(keyword) ||
        String(item.formula || "").toLowerCase().includes(keyword);
      return matchCourse && matchText;
    });

    getEl("lessonTotalCount").textContent = String(filtered.length);

    if (filtered.length === 0) {
      container.innerHTML = '<p style="margin:8px 0;color:var(--color-stone-500);font-size:13.5px;">Không có bài giảng nào khớp bộ lọc hiện tại.</p>';
      return;
    }

    const esc = window.CalculusShell.escapeHtml;
    container.innerHTML = filtered.map(function (lesson) {
      const course = courses.find(function (c) { return Number(c.id) === Number(lesson.courseId); });
      const statusBadge = lesson.status === "published"
        ? '<span class="status-badge is-success">Đã xuất bản</span>'
        : '<span class="status-badge is-warning">Bản nháp</span>';
      const selectedCls = editingId === Number(lesson.id) ? " is-selected" : "";

      return (
        '<div class="lesson-list-item' + selectedCls + '">' +
          '<div style="min-width:0;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<strong style="font-size:14px;">' + esc(lesson.title) + "</strong>" +
              statusBadge +
            "</div>" +
            '<p style="margin:4px 0 0;font-size:12px;color:var(--color-stone-500);">' +
              esc(course ? course.code : "Khóa #" + lesson.courseId) + " · " +
              (lesson.durationMin || 20) + " phút · Hàm: <code>" + esc(lesson.formula || "—") + "</code>" +
            "</p>" +
          "</div>" +
          '<div class="action-group">' +
            '<button type="button" class="btn-sm" data-edit-lesson="' + lesson.id + '">Sửa</button>' +
            '<button type="button" class="btn-sm is-danger" data-delete-lesson="' + lesson.id + '">Xóa</button>' +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function updateLatexPreview() {
    const raw = getEl("lessonLatexInput").value || "";
    const previewEl = getEl("lessonLatexPreview");
    if (!raw.trim()) {
      previewEl.textContent = "Xem trước công thức sẽ hiển thị tại đây...";
      return;
    }
    window.CalculusLecturer.renderMathSafe(previewEl, raw);
  }

  function validateAndApplyFormula(showErrorToast) {
    const raw = (getEl("lessonFormulaInput").value || "").trim();
    const errEl = getEl("formulaSyntaxError");
    const inputEl = getEl("lessonFormulaInput");

    if (!raw) {
      inputEl.classList.add("is-invalid");
      errEl.textContent = "Vui lòng nhập biểu thức f(x), ví dụ: 0.25*x^3 - x + 1.5";
      errEl.hidden = false;
      return false;
    }

    const compiled = window.CalculusGraphEngine.compileCustomFormula(raw);
    if (!compiled) {
      inputEl.classList.add("is-invalid");
      errEl.textContent = "Cú pháp biểu thức chưa hợp lệ. Chỉ dùng biến x, số, phép toán (+ - * / ^) và hàm sin, cos, tan, sqrt, ln, exp.";
      errEl.hidden = false;
      if (showErrorToast) {
        window.CalculusShell.showToast("Biểu thức hàm số chưa đúng cú pháp!");
      }
      return false;
    }

    inputEl.classList.remove("is-invalid");
    errEl.hidden = true;

    if (graphInstance) {
      getEl("editorPresetSelect").value = "custom";
      graphInstance.setParams({ funcKey: "custom", customFormula: raw });
    }
    return true;
  }

  function resetForm() {
    getEl("lessonIdInput").value = "";
    getEl("lessonTitleInput").value = "";
    getEl("lessonTitleInput").classList.remove("is-invalid");
    getEl("lessonTitleError").hidden = true;
    getEl("lessonDurationInput").value = "25";
    getEl("lessonStatusSelect").value = "published";
    getEl("lessonFormulaInput").value = "0.25*x^3 - x + 1.5";
    getEl("lessonFormulaInput").classList.remove("is-invalid");
    getEl("formulaSyntaxError").hidden = true;
    getEl("lessonLatexInput").value = "";
    getEl("lessonHasGraphInput").checked = true;
    getEl("lessonFormHeading").textContent = "Soạn bài giảng mới";
    getEl("lessonEditBadge").textContent = "Chế độ Thêm mới";
    updateLatexPreview();
    validateAndApplyFormula(false);
    renderLessonList();
  }

  function loadLessonIntoForm(lessonId) {
    const lesson = (db.lessons || []).find(function (l) { return Number(l.id) === Number(lessonId); });
    if (!lesson) return;

    getEl("lessonIdInput").value = String(lesson.id);
    getEl("lessonTitleInput").value = lesson.title || "";
    getEl("lessonCourseSelect").value = String(lesson.courseId || 1);
    syncChapterOptions(lesson.courseId || 1);
    getEl("lessonChapterSelect").value = String(lesson.chapterId || 1);
    getEl("lessonDurationInput").value = String(lesson.durationMin || 20);
    getEl("lessonStatusSelect").value = lesson.status || "published";
    getEl("lessonFormulaInput").value = lesson.formula || "0.25*x^3 - x + 1.5";
    getEl("lessonLatexInput").value = lesson.latexNote || "";
    getEl("lessonHasGraphInput").checked = lesson.hasGraph !== false;

    getEl("lessonFormHeading").textContent = "Chỉnh sửa bài giảng #" + lesson.id;
    getEl("lessonEditBadge").textContent = "Đang sửa #" + lesson.id;
    updateLatexPreview();
    validateAndApplyFormula(false);
    renderLessonList();
  }

  function initGraphPreview() {
    graphInstance = window.CalculusGraphEngine.createGraph(getEl("editorGraphCanvas"), {
      width: 612,
      height: 310,
      funcKey: "custom",
      customFormula: getEl("lessonFormulaInput").value,
      enableTooltip: true,
      onUpdate: function (info) {
        getEl("editorFormulaLabel").textContent = info.label;
        getEl("editorSlopeMetric").textContent = info.slope.toFixed(3);
        getEl("editorRiemannMetric").textContent = info.riemannSum.toFixed(3);
        getEl("editorValX0").textContent = info.x0.toFixed(2);
        getEl("editorSliderX0").value = String(info.x0);
      }
    });

    function syncSliders() {
      const a = Number(getEl("editorSliderA").value);
      const b = Math.max(a + 0.1, Number(getEl("editorSliderB").value));
      const dx = Number(getEl("editorSliderDx").value);
      const x0 = Number(getEl("editorSliderX0").value);
      getEl("editorValA").textContent = a.toFixed(2);
      getEl("editorValB").textContent = b.toFixed(2);
      getEl("editorValDx").textContent = dx.toFixed(2);
      graphInstance.setParams({ riemannA: a, riemannB: b, dx: dx, x0: x0 });
    }

    ["editorSliderX0", "editorSliderA", "editorSliderB", "editorSliderDx"].forEach(function (id) {
      getEl(id).addEventListener("input", syncSliders);
    });

    getEl("editorPresetSelect").addEventListener("change", function (e) {
      const val = e.target.value;
      if (val === "custom") {
        validateAndApplyFormula(true);
      } else {
        graphInstance.setParams({ funcKey: val });
      }
    });
  }

  function bindEvents() {
    getEl("lessonCourseSelect").addEventListener("change", function (e) {
      syncChapterOptions(Number(e.target.value));
    });
    getEl("filterCourseSelect").addEventListener("change", renderLessonList);
    getEl("lessonSearchInput").addEventListener("input", renderLessonList);
    getEl("lessonLatexInput").addEventListener("input", updateLatexPreview);
    getEl("lessonFormulaInput").addEventListener("input", function () {
      validateAndApplyFormula(false);
    });
    getEl("newLessonBtn").addEventListener("click", resetForm);
    getEl("cancelLessonEditBtn").addEventListener("click", resetForm);

    getEl("lessonListContainer").addEventListener("click", function (evt) {
      const editBtn = evt.target.closest("[data-edit-lesson]");
      if (editBtn) {
        loadLessonIntoForm(Number(editBtn.getAttribute("data-edit-lesson")));
        return;
      }
      const delBtn = evt.target.closest("[data-delete-lesson]");
      if (delBtn) {
        pendingDeleteId = Number(delBtn.getAttribute("data-delete-lesson"));
        const target = (db.lessons || []).find(function (l) { return Number(l.id) === pendingDeleteId; });
        getEl("deleteLessonDesc").textContent = 'Bạn chắc chắn muốn xóa bài giảng "' + (target ? target.title : "#" + pendingDeleteId) + '"?';
        getEl("deleteLessonModal").hidden = false;
      }
    });

    function closeDeleteModal() {
      getEl("deleteLessonModal").hidden = true;
      pendingDeleteId = null;
    }

    getEl("closeDeleteLessonModal").addEventListener("click", closeDeleteModal);
    getEl("cancelDeleteLessonBtn").addEventListener("click", closeDeleteModal);
    getEl("confirmDeleteLessonBtn").addEventListener("click", function () {
      if (pendingDeleteId === null) return;
      db.lessons = (db.lessons || []).filter(function (l) { return Number(l.id) !== pendingDeleteId; });
      window.CalculusApi.saveDatabase(db);
      if (Number(getEl("lessonIdInput").value) === pendingDeleteId) {
        resetForm();
      } else {
        renderLessonList();
      }
      closeDeleteModal();
      window.CalculusShell.showToast("Đã xóa bài giảng khỏi kho học liệu.");
    });

    getEl("lessonEditorForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const titleInput = getEl("lessonTitleInput");
      const titleErr = getEl("lessonTitleError");
      const title = (titleInput.value || "").trim();

      if (title.length < 3) {
        titleInput.classList.add("is-invalid");
        titleErr.hidden = false;
        titleInput.focus();
        return;
      }
      titleInput.classList.remove("is-invalid");
      titleErr.hidden = true;

      if (!validateAndApplyFormula(true)) {
        getEl("lessonFormulaInput").focus();
        return;
      }

      const editingId = Number(getEl("lessonIdInput").value) || null;
      const payload = {
        id: editingId || window.CalculusLecturer.nextId(db.lessons),
        courseId: Number(getEl("lessonCourseSelect").value) || 1,
        chapterId: Number(getEl("lessonChapterSelect").value) || 1,
        title: title,
        formula: getEl("lessonFormulaInput").value.trim(),
        latexNote: getEl("lessonLatexInput").value.trim(),
        hasGraph: getEl("lessonHasGraphInput").checked,
        durationMin: Math.max(5, Number(getEl("lessonDurationInput").value) || 20),
        status: getEl("lessonStatusSelect").value || "published"
      };

      if (!Array.isArray(db.lessons)) db.lessons = [];
      if (editingId) {
        const idx = db.lessons.findIndex(function (l) { return Number(l.id) === editingId; });
        if (idx >= 0) db.lessons[idx] = payload;
        else db.lessons.push(payload);
        window.CalculusShell.showToast("Đã cập nhật bài giảng #" + payload.id + "!");
      } else {
        db.lessons.push(payload);
        window.CalculusShell.showToast("Đã tạo bài giảng mới #" + payload.id + "!");
      }

      window.CalculusApi.saveDatabase(db);
      loadLessonIntoForm(payload.id);
    });
  }

  async function loadPageData(options) {
    const banner = getEl("lecturerApiStatus");
    const forcedState = window.CalculusApi.getForcedState();
    if (forcedState === "loading") {
      window.CalculusLecturer.setStatusBanner(banner, "loading", "Đang tải danh sách bài giảng từ Mock API...");
    }

    try {
      db = await window.CalculusApi.loadDatabase(options);
      if (!db || (!Array.isArray(db.lessons) || db.lessons.length === 0) && (!Array.isArray(db.courses) || db.courses.length === 0)) {
        window.CalculusLecturer.setStatusBanner(banner, "empty", "Chưa có dữ liệu bài giảng trong kho lưu trữ.", function () {
          loadPageData({ forceRefresh: true, ignoreForcedState: true });
        });
      } else {
        window.CalculusLecturer.setStatusBanner(banner, null);
      }
      populateCourseAndChapterSelects();
      renderLessonList();
    } catch (err) {
      window.CalculusLecturer.setStatusBanner(banner, "error", err && err.message ? err.message : "Lỗi tải dữ liệu.", function () {
        loadPageData({ forceRefresh: true, ignoreForcedState: true });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.CalculusShell.initShell();
    initGraphPreview();
    bindEvents();
    window.CalculusLecturer.bindResetDbButton(getEl("resetMockDbBtn"), function (freshDb) {
      db = freshDb;
      populateCourseAndChapterSelects();
      resetForm();
    });
    loadPageData();
  });
})();
