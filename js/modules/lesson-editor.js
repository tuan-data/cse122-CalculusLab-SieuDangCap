/* ==========================================================================
   CalculusLab — Lecturer Lesson Editor (CRUD + Interactive Graph + KaTeX)
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let selectedLessonId = null;
  let pendingDeleteId = null;
  let graphInstance = null;

  function renderLatex(element, rawText) {
    if (!element) return;
    element.textContent = rawText || "Nhập công thức với $...$ hoặc $$...$$ để xem trước.";
    if (typeof window.renderMathInElement === "function" && rawText) {
      try {
        window.renderMathInElement(element, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch (_err) {
        /* Fallback to plain Unicode text */
      }
    }
  }

  function guessFuncKey(formula) {
    const f = String(formula || "").toLowerCase();
    if (f.includes("sin")) return "sinc";
    if (f.includes("0.3*x^2") || f.includes("-0.3")) return "parabola";
    if (f.includes("x^3/6") || f.includes("taylor")) return "taylor";
    if (f.includes("ln(") || f.includes("log(")) return "log";
    if (f.includes("x^4")) return "quartic";
    return "cubic";
  }

  function showState(type, title, desc) {
    const stateBox = document.getElementById("lessonStateContainer");
    const workspace = document.getElementById("lessonEditorWorkspace");
    if (!stateBox || !workspace) return;
    if (!type) {
      stateBox.hidden = true;
      workspace.hidden = false;
      return;
    }
    workspace.hidden = type === "loading" || type === "error";
    stateBox.hidden = false;
    stateBox.innerHTML =
      "<h3>" + window.CalculusShell.escapeHtml(title) + "</h3>" +
      "<p>" + window.CalculusShell.escapeHtml(desc) + "</p>" +
      (type === "error"
        ? '<button type="button" class="btn-create-primary" onclick="window.location.search=\'\'">Tải lại dữ liệu</button>'
        : "");
  }

  function populateCourseAndChapterSelects() {
    const courses = db.courses || [];
    const chapters = db.chapters || [];

    const filterCourse = document.getElementById("filterLessonCourse");
    const formCourse = document.getElementById("lessonCourseSelect");

    filterCourse.innerHTML = '<option value="all">Tất cả khóa học</option>';
    formCourse.innerHTML = '<option value="">-- Chọn khóa học --</option>';

    courses.forEach(function (c) {
      const opt1 = new Option(c.code + " · " + c.title, String(c.id));
      const opt2 = new Option(c.code + " · " + c.title, String(c.id));
      filterCourse.add(opt1);
      formCourse.add(opt2);
    });

    syncFilterChapters();
    syncFormChapters();
  }

  function syncFilterChapters() {
    const courseVal = document.getElementById("filterLessonCourse").value;
    const filterChapter = document.getElementById("filterLessonChapter");
    const current = filterChapter.value;
    filterChapter.innerHTML = '<option value="all">Tất cả chương</option>';

    (db.chapters || [])
      .filter(function (ch) {
        return courseVal === "all" || String(ch.courseId) === courseVal;
      })
      .forEach(function (ch) {
        filterChapter.add(new Option(ch.title, String(ch.id)));
      });

    if ([...filterChapter.options].some(function (o) { return o.value === current; })) {
      filterChapter.value = current;
    }
  }

  function syncFormChapters() {
    const courseVal = document.getElementById("lessonCourseSelect").value;
    const formChapter = document.getElementById("lessonChapterSelect");
    const current = formChapter.value;
    formChapter.innerHTML = '<option value="">-- Chọn chương --</option>';

    (db.chapters || [])
      .filter(function (ch) {
        return !courseVal || String(ch.courseId) === courseVal;
      })
      .forEach(function (ch) {
        formChapter.add(new Option(ch.title, String(ch.id)));
      });

    if ([...formChapter.options].some(function (o) { return o.value === current; })) {
      formChapter.value = current;
    }
  }

  function renderLessonList() {
    const container = document.getElementById("lessonListContainer");
    const courseVal = document.getElementById("filterLessonCourse").value;
    const chapterVal = document.getElementById("filterLessonChapter").value;
    const keyword = document.getElementById("searchLessonInput").value.trim().toLowerCase();

    const filtered = (db.lessons || []).filter(function (lesson) {
      const matchCourse = courseVal === "all" || String(lesson.courseId) === courseVal;
      const matchChapter = chapterVal === "all" || String(lesson.chapterId) === chapterVal;
      const matchSearch = !keyword || (lesson.title || "").toLowerCase().includes(keyword);
      return matchCourse && matchChapter && matchSearch;
    });

    document.getElementById("lessonCountBadge").textContent = filtered.length + " bài giảng";

    if (filtered.length === 0) {
      container.innerHTML = '<p class="course-meta" style="margin:8px 0;">Không có bài giảng nào khớp bộ lọc hiện tại.</p>';
      return;
    }

    container.innerHTML = filtered
      .map(function (lesson) {
        const chapter = (db.chapters || []).find(function (c) { return c.id === lesson.chapterId; });
        const statusPill =
          lesson.status === "published"
            ? '<span class="course-pill pill-emerald">Published</span>'
            : '<span class="course-pill pill-amber">Draft</span>';
        const isSelected = selectedLessonId === lesson.id ? " is-selected" : "";
        return (
          '<div class="lesson-item-card' + isSelected + '" data-id="' + lesson.id + '">' +
            '<div>' +
              '<h3 class="lesson-item-title">' + window.CalculusShell.escapeHtml(lesson.title) + "</h3>" +
              '<p class="lesson-item-meta">' +
                window.CalculusShell.escapeHtml(chapter ? chapter.title : "Chưa gán chương") +
                " · " + (lesson.durationMin || 20) + " phút" +
                (lesson.hasGraph ? " · Có đồ thị" : "") +
              "</p>" +
              '<div style="margin-top:8px;">' + statusPill + "</div>" +
            "</div>" +
            '<div class="table-actions-cell">' +
              '<button type="button" class="btn-table-action" data-action="edit" data-id="' + lesson.id + '">Sửa</button>' +
              '<button type="button" class="btn-danger-outline" data-action="delete" data-id="' + lesson.id + '">Xóa</button>' +
            "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function clearFormErrors() {
    ["lessonTitleInput", "lessonCourseSelect", "lessonDurationInput", "lessonFormulaInput"].forEach(function (id) {
      document.getElementById(id).classList.remove("is-invalid");
    });
    ["lessonTitleErr", "lessonCourseErr", "lessonDurationErr", "lessonFormulaErr"].forEach(function (id) {
      const el = document.getElementById(id);
      el.hidden = true;
      el.textContent = "";
    });
  }

  function setFieldError(inputId, errId, msg) {
    document.getElementById(inputId).classList.add("is-invalid");
    const err = document.getElementById(errId);
    err.textContent = msg;
    err.hidden = false;
  }

  function resetForm() {
    selectedLessonId = null;
    clearFormErrors();
    document.getElementById("lessonEditId").value = "";
    document.getElementById("lessonTitleInput").value = "";
    document.getElementById("lessonCourseSelect").value = "";
    syncFormChapters();
    document.getElementById("lessonDurationInput").value = "25";
    document.getElementById("lessonStatusSelect").value = "published";
    document.getElementById("lessonFormulaInput").value = "0.25*x^3 - x + 1.5";
    document.getElementById("lessonHasGraphCheck").checked = true;
    document.getElementById("lessonLatexInput").value = "";
    document.getElementById("lessonFormTitle").textContent = "Tạo bài giảng mới";
    document.getElementById("lessonFormModeBadge").textContent = "Tạo mới";
    renderLatex(document.getElementById("lessonLatexPreview"), "");
    renderLessonList();
  }

  function loadLessonIntoForm(lessonId) {
    const lesson = (db.lessons || []).find(function (l) { return l.id === lessonId; });
    if (!lesson) return;
    selectedLessonId = lesson.id;
    clearFormErrors();
    document.getElementById("lessonEditId").value = String(lesson.id);
    document.getElementById("lessonTitleInput").value = lesson.title || "";
    document.getElementById("lessonCourseSelect").value = String(lesson.courseId || "");
    syncFormChapters();
    document.getElementById("lessonChapterSelect").value = String(lesson.chapterId || "");
    document.getElementById("lessonDurationInput").value = String(lesson.durationMin || 20);
    document.getElementById("lessonStatusSelect").value = lesson.status || "published";
    document.getElementById("lessonFormulaInput").value = lesson.formula || "0.25*x^3 - x + 1.5";
    document.getElementById("lessonHasGraphCheck").checked = Boolean(lesson.hasGraph);
    document.getElementById("lessonLatexInput").value = lesson.latexNote || "";
    document.getElementById("lessonFormTitle").textContent = "Chỉnh sửa bài giảng #" + lesson.id;
    document.getElementById("lessonFormModeBadge").textContent = "Đang sửa";
    renderLatex(document.getElementById("lessonLatexPreview"), lesson.latexNote || "");

    const funcKey = guessFuncKey(lesson.formula);
    document.getElementById("previewFuncSelect").value = funcKey;
    if (graphInstance) {
      graphInstance.setParams({ funcKey: funcKey });
    }
    renderLessonList();
  }

  function initGraphPreview() {
    const canvas = document.getElementById("editorGraphCanvas");
    if (!canvas || !window.CalculusGraphEngine) return;
    graphInstance = window.CalculusGraphEngine.createGraph(canvas, {
      width: 612,
      height: 320,
      funcKey: "cubic",
      enableTooltip: true,
      onUpdate: function (info) {
        document.getElementById("editorGraphFormulaLabel").textContent = info.label;
        document.getElementById("editorMetricSlope").textContent = info.slope.toFixed(3);
        document.getElementById("editorMetricRiemann").textContent = info.riemannSum.toFixed(3);
        document.getElementById("editorValX0").textContent = info.x0.toFixed(2);
        document.getElementById("editorSliderX0").value = String(info.x0);
      }
    });

    function syncSliders() {
      const a = Number(document.getElementById("editorSliderA").value);
      const b = Math.max(a + 0.1, Number(document.getElementById("editorSliderB").value));
      const dx = Number(document.getElementById("editorSliderDx").value);
      const x0 = Number(document.getElementById("editorSliderX0").value);
      document.getElementById("editorValA").textContent = a.toFixed(2);
      document.getElementById("editorValB").textContent = b.toFixed(2);
      document.getElementById("editorValDx").textContent = dx.toFixed(2);
      graphInstance.setParams({ riemannA: a, riemannB: b, dx: dx, x0: x0 });
    }

    ["editorSliderX0", "editorSliderA", "editorSliderB", "editorSliderDx"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", syncSliders);
    });

    document.getElementById("previewFuncSelect").addEventListener("change", function (e) {
      graphInstance.setParams({ funcKey: e.target.value });
    });
  }

  function openDeleteModal(lessonId) {
    const lesson = (db.lessons || []).find(function (l) { return l.id === lessonId; });
    if (!lesson) return;
    pendingDeleteId = lessonId;
    document.getElementById("deleteLessonModalText").textContent =
      'Bạn có chắc muốn xóa bài giảng "' + lesson.title + '"?';
    document.getElementById("deleteLessonModal").hidden = false;
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    document.getElementById("deleteLessonModal").hidden = true;
  }

  document.addEventListener("DOMContentLoaded", async function () {
    window.CalculusShell.initShell();
    initGraphPreview();

    const forced = window.CalculusApi.getForcedState();
    if (forced === "loading") {
      showState("loading", "Đang tải danh sách bài giảng...", "Vui lòng chờ trong giây lát.");
    }

    try {
      db = await window.CalculusApi.loadDatabase();
      if (forced === "empty" || !db.lessons) {
        db.lessons = db.lessons || [];
      }
      showState(null);
      populateCourseAndChapterSelects();
      renderLessonList();
      if (db.lessons.length > 0) {
        loadLessonIntoForm(db.lessons[0].id);
      } else if (forced === "empty") {
        showState("empty", "Chưa có bài giảng nào", "Nhấn '+ Tạo bài giảng mới' để bắt đầu soạn bài giảng đầu tiên.");
      }
    } catch (err) {
      showState("error", "Không thể tải dữ liệu bài giảng", err.message);
      return;
    }

    document.getElementById("filterLessonCourse").addEventListener("change", function () {
      syncFilterChapters();
      renderLessonList();
    });
    document.getElementById("filterLessonChapter").addEventListener("change", renderLessonList);
    document.getElementById("searchLessonInput").addEventListener("input", renderLessonList);
    document.getElementById("lessonCourseSelect").addEventListener("change", syncFormChapters);

    document.getElementById("lessonLatexInput").addEventListener("input", function (e) {
      renderLatex(document.getElementById("lessonLatexPreview"), e.target.value);
    });

    document.getElementById("newLessonBtn").addEventListener("click", function () {
      resetForm();
      document.getElementById("lessonTitleInput").focus();
    });

    document.getElementById("resetLessonFormBtn").addEventListener("click", resetForm);

    document.getElementById("lessonListContainer").addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-id"));
      if (btn.getAttribute("data-action") === "edit") {
        loadLessonIntoForm(id);
      } else if (btn.getAttribute("data-action") === "delete") {
        openDeleteModal(id);
      }
    });

    document.getElementById("lessonEditorForm").addEventListener("submit", function (e) {
      e.preventDefault();
      clearFormErrors();

      const editId = document.getElementById("lessonEditId").value;
      const title = document.getElementById("lessonTitleInput").value.trim();
      const courseId = Number(document.getElementById("lessonCourseSelect").value);
      const chapterId = Number(document.getElementById("lessonChapterSelect").value) || null;
      const durationMin = Number(document.getElementById("lessonDurationInput").value);
      const status = document.getElementById("lessonStatusSelect").value;
      const formula = document.getElementById("lessonFormulaInput").value.trim();
      const hasGraph = document.getElementById("lessonHasGraphCheck").checked;
      const latexNote = document.getElementById("lessonLatexInput").value.trim();

      let valid = true;
      if (!title) {
        setFieldError("lessonTitleInput", "lessonTitleErr", "Vui lòng nhập tiêu đề bài giảng.");
        valid = false;
      }
      if (!courseId) {
        setFieldError("lessonCourseSelect", "lessonCourseErr", "Vui lòng chọn khóa học.");
        valid = false;
      }
      if (!durationMin || durationMin < 5 || durationMin > 180) {
        setFieldError("lessonDurationInput", "lessonDurationErr", "Thời lượng phải từ 5 đến 180 phút.");
        valid = false;
      }
      if (!formula) {
        setFieldError("lessonFormulaInput", "lessonFormulaErr", "Vui lòng nhập biểu thức hàm số f(x).");
        valid = false;
      }
      if (!valid) return;

      db.lessons = db.lessons || [];
      if (editId) {
        const idx = db.lessons.findIndex(function (l) { return l.id === Number(editId); });
        if (idx !== -1) {
          db.lessons[idx] = Object.assign({}, db.lessons[idx], {
            title,
            courseId,
            chapterId,
            durationMin,
            status,
            formula,
            hasGraph,
            latexNote
          });
        }
        window.CalculusShell.showToast("Đã cập nhật bài giảng thành công!");
      } else {
        const nextId = db.lessons.reduce(function (m, l) { return Math.max(m, l.id || 0); }, 0) + 1;
        const created = {
          id: nextId,
          courseId,
          chapterId,
          title,
          formula,
          latexNote,
          hasGraph,
          durationMin,
          status
        };
        db.lessons.push(created);
        selectedLessonId = created.id;
        document.getElementById("lessonEditId").value = String(created.id);
        document.getElementById("lessonFormTitle").textContent = "Chỉnh sửa bài giảng #" + created.id;
        document.getElementById("lessonFormModeBadge").textContent = "Đang sửa";
        window.CalculusShell.showToast("Đã tạo bài giảng mới!");
      }

      window.CalculusApi.saveDatabase(db);
      showState(null);
      renderLessonList();
    });

    document.getElementById("closeDeleteLessonModalBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("cancelDeleteLessonBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("confirmDeleteLessonBtn").addEventListener("click", function () {
      if (pendingDeleteId == null) return;
      db.lessons = (db.lessons || []).filter(function (l) { return l.id !== pendingDeleteId; });
      window.CalculusApi.saveDatabase(db);
      if (selectedLessonId === pendingDeleteId) {
        resetForm();
      } else {
        renderLessonList();
      }
      closeDeleteModal();
      window.CalculusShell.showToast("Đã xóa bài giảng.");
    });
  });
})();
