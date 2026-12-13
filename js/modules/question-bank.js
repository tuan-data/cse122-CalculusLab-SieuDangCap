/* ==========================================================================
   CalculusLab — Lecturer Question Bank (CRUD + KaTeX Preview + Filters)
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let pendingDeleteId = null;

  const DIFF_LABELS = {
    co_ban: { text: "Cơ bản", cls: "pill-emerald" },
    trung_binh: { text: "Trung bình", cls: "pill-amber" },
    nang_cao: { text: "Nâng cao", cls: "pill-rose" }
  };

  function renderLatex(element, text) {
    if (!element) return;
    element.textContent = text || "Nhập nội dung câu hỏi để xem trước công thức...";
    if (typeof window.renderMathInElement === "function" && text) {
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

  function showState(type, title, desc) {
    const stateBox = document.getElementById("questionStateContainer");
    const panel = document.getElementById("questionBankPanel");
    if (!type) {
      stateBox.hidden = true;
      panel.hidden = false;
      return;
    }
    panel.hidden = true;
    stateBox.hidden = false;
    stateBox.innerHTML =
      "<h3>" + window.CalculusShell.escapeHtml(title) + "</h3>" +
      "<p>" + window.CalculusShell.escapeHtml(desc) + "</p>" +
      (type === "error"
        ? '<button type="button" class="btn-create-primary" onclick="window.location.search=\'\'">Tải lại dữ liệu</button>'
        : "");
  }

  function populateSelects() {
    const chapterSelect = document.getElementById("filterQChapter");
    const lessonFilter = document.getElementById("filterQLesson");
    const modalLesson = document.getElementById("qLessonSelect");

    chapterSelect.innerHTML = '<option value="all">Tất cả chương</option>';
    (db.chapters || []).forEach(function (ch) {
      chapterSelect.add(new Option(ch.title, String(ch.id)));
    });

    lessonFilter.innerHTML = '<option value="all">Tất cả bài giảng</option>';
    modalLesson.innerHTML = '<option value="">-- Chọn bài giảng --</option>';
    (db.lessons || []).forEach(function (l) {
      lessonFilter.add(new Option(l.title, String(l.id)));
      modalLesson.add(new Option(l.title, String(l.id)));
    });
  }

  function renderQuestionsTable() {
    const tbody = document.getElementById("questionsTableBody");
    const typeVal = document.getElementById("filterQType").value;
    const diffVal = document.getElementById("filterQDiff").value;
    const chapterVal = document.getElementById("filterQChapter").value;
    const lessonVal = document.getElementById("filterQLesson").value;
    const keyword = document.getElementById("searchQuestionInput").value.trim().toLowerCase();

    const filtered = (db.questions || []).filter(function (q) {
      const lesson = (db.lessons || []).find(function (l) { return l.id === q.lessonId; });
      const matchType = typeVal === "all" || q.type === typeVal;
      const matchDiff = diffVal === "all" || q.difficulty === diffVal;
      const matchChapter = chapterVal === "all" || (lesson && String(lesson.chapterId) === chapterVal);
      const matchLesson = lessonVal === "all" || String(q.lessonId) === lessonVal;
      const matchSearch = !keyword || (q.content || "").toLowerCase().includes(keyword);
      return matchType && matchDiff && matchChapter && matchLesson && matchSearch;
    });

    document.getElementById("questionCountBadge").textContent = filtered.length + " câu hỏi";

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--color-stone-500);">Không có câu hỏi nào khớp bộ lọc.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (q) {
        const lesson = (db.lessons || []).find(function (l) { return l.id === q.lessonId; });
        const diff = DIFF_LABELS[q.difficulty] || { text: q.difficulty, cls: "pill-stone" };
        const typeLabel = q.type === "trac_nghiem" ? "Trắc nghiệm" : "Tự luận";
        const statusPill =
          q.status === "archived"
            ? '<span class="course-pill pill-stone">Lưu trữ</span>'
            : '<span class="course-pill pill-emerald">Đang dùng</span>';

        return (
          "<tr>" +
            '<td><span class="course-pill pill-blue">Q' + q.id + "</span></td>" +
            '<td class="q-content-cell">' + window.CalculusShell.escapeHtml(q.content) + "</td>" +
            "<td>" + typeLabel + "</td>" +
            '<td><span class="course-pill ' + diff.cls + '">' + diff.text + "</span></td>" +
            "<td>" + window.CalculusShell.escapeHtml(lesson ? lesson.title : "—") + "</td>" +
            "<td>" + statusPill + "</td>" +
            '<td><div class="table-actions-cell">' +
              '<button type="button" class="btn-table-action" data-action="edit" data-id="' + q.id + '">Sửa</button>' +
              '<button type="button" class="btn-table-action" data-action="duplicate" data-id="' + q.id + '">Nhân bản</button>' +
              '<button type="button" class="btn-danger-outline" data-action="delete" data-id="' + q.id + '">Xóa</button>' +
            "</div></td>" +
          "</tr>"
        );
      })
      .join("");

    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(tbody, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch (_err) {
        /* Ignore */
      }
    }
  }

  function syncOptionsVisibility() {
    const isMcq = document.getElementById("qTypeSelect").value === "trac_nghiem";
    document.getElementById("qOptionsGroup").hidden = !isMcq;
  }

  function syncAnswerFromSelectedRadio() {
    if (document.getElementById("qTypeSelect").value !== "trac_nghiem") return;
    const checked = document.querySelector('input[name="qCorrectOpt"]:checked');
    if (!checked) return;
    const inputs = document.querySelectorAll(".q-opt-input");
    const val = inputs[Number(checked.value)] ? inputs[Number(checked.value)].value.trim() : "";
    if (val) {
      document.getElementById("qAnswerInput").value = val;
    }
  }

  function openQuestionModal(qId) {
    const modal = document.getElementById("questionModal");
    ["qLessonSelect", "qContentInput", "qAnswerInput"].forEach(function (id) {
      document.getElementById(id).classList.remove("is-invalid");
    });
    ["qLessonErr", "qContentErr", "qAnswerErr"].forEach(function (id) {
      document.getElementById(id).hidden = true;
    });

    const optInputs = document.querySelectorAll(".q-opt-input");
    const radios = document.querySelectorAll('input[name="qCorrectOpt"]');

    if (qId) {
      const q = (db.questions || []).find(function (item) { return item.id === qId; });
      if (!q) return;
      document.getElementById("questionModalTitle").textContent = "Chỉnh sửa câu hỏi Q" + q.id;
      document.getElementById("qEditId").value = String(q.id);
      document.getElementById("qLessonSelect").value = String(q.lessonId || "");
      document.getElementById("qTypeSelect").value = q.type || "trac_nghiem";
      document.getElementById("qDiffSelect").value = q.difficulty || "co_ban";
      document.getElementById("qStatusSelect").value = q.status || "active";
      document.getElementById("qContentInput").value = q.content || "";
      document.getElementById("qAnswerInput").value = q.answer || "";
      document.getElementById("qStepsInput").value = Array.isArray(q.steps) ? q.steps.join("\n") : "";

      const opts = Array.isArray(q.options) ? q.options : [];
      optInputs.forEach(function (inp, idx) {
        inp.value = opts[idx] || "";
        if (radios[idx]) {
          radios[idx].checked = opts[idx] === q.answer || (idx === 0 && !opts.includes(q.answer));
        }
      });
    } else {
      document.getElementById("questionModalTitle").textContent = "Thêm câu hỏi mới";
      document.getElementById("qEditId").value = "";
      document.getElementById("qLessonSelect").value = "";
      document.getElementById("qTypeSelect").value = "trac_nghiem";
      document.getElementById("qDiffSelect").value = "co_ban";
      document.getElementById("qStatusSelect").value = "active";
      document.getElementById("qContentInput").value = "";
      document.getElementById("qAnswerInput").value = "";
      document.getElementById("qStepsInput").value = "";
      optInputs.forEach(function (inp, idx) {
        inp.value = "";
        if (radios[idx]) radios[idx].checked = idx === 0;
      });
    }

    syncOptionsVisibility();
    renderLatex(document.getElementById("qContentPreview"), document.getElementById("qContentInput").value);
    modal.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", async function () {
    window.CalculusShell.initShell();

    const forced = window.CalculusApi.getForcedState();
    if (forced === "loading") {
      showState("loading", "Đang tải ngân hàng câu hỏi...", "Vui lòng chờ trong giây lát.");
    }

    try {
      db = await window.CalculusApi.loadDatabase();
      db.questions = db.questions || [];
      showState(null);
      populateSelects();
      renderQuestionsTable();
      if (forced === "empty") {
        showState("empty", "Ngân hàng câu hỏi trống", "Nhấn '+ Thêm câu hỏi' để tạo câu hỏi đầu tiên.");
      }
    } catch (err) {
      showState("error", "Không thể tải ngân hàng câu hỏi", err.message);
      return;
    }

    ["filterQType", "filterQDiff", "filterQChapter", "filterQLesson"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", renderQuestionsTable);
    });
    document.getElementById("searchQuestionInput").addEventListener("input", renderQuestionsTable);

    document.getElementById("openCreateQuestionBtn").addEventListener("click", function () {
      openQuestionModal(null);
    });

    document.getElementById("qTypeSelect").addEventListener("change", syncOptionsVisibility);
    document.getElementById("qContentInput").addEventListener("input", function (e) {
      renderLatex(document.getElementById("qContentPreview"), e.target.value);
    });

    document.getElementById("qOptionsGroup").addEventListener("change", syncAnswerFromSelectedRadio);
    document.getElementById("qOptionsGroup").addEventListener("input", syncAnswerFromSelectedRadio);

    document.getElementById("questionsTableBody").addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-action");
      if (action === "edit") {
        openQuestionModal(id);
      } else if (action === "duplicate") {
        const orig = db.questions.find(function (q) { return q.id === id; });
        if (orig) {
          const nextId = db.questions.reduce(function (m, q) { return Math.max(m, q.id || 0); }, 0) + 1;
          const copy = Object.assign({}, orig, {
            id: nextId,
            content: orig.content + " (Bản sao)",
            options: Array.isArray(orig.options) ? orig.options.slice() : undefined,
            steps: Array.isArray(orig.steps) ? orig.steps.slice() : []
          });
          db.questions.push(copy);
          window.CalculusApi.saveDatabase(db);
          renderQuestionsTable();
          window.CalculusShell.showToast("Đã nhân bản câu hỏi Q" + id + " thành Q" + nextId + ".");
        }
      } else if (action === "delete") {
        pendingDeleteId = id;
        document.getElementById("deleteQuestionModalText").textContent = "Bạn có chắc muốn xóa câu hỏi Q" + id + "?";
        document.getElementById("deleteQuestionModal").hidden = false;
      }
    });

    document.getElementById("closeQuestionModalBtn").addEventListener("click", function () {
      document.getElementById("questionModal").hidden = true;
    });
    document.getElementById("cancelQuestionModalBtn").addEventListener("click", function () {
      document.getElementById("questionModal").hidden = true;
    });

    document.getElementById("questionForm").addEventListener("submit", function (e) {
      e.preventDefault();
      ["qLessonSelect", "qContentInput", "qAnswerInput"].forEach(function (id) {
        document.getElementById(id).classList.remove("is-invalid");
      });
      ["qLessonErr", "qContentErr", "qAnswerErr"].forEach(function (id) {
        document.getElementById(id).hidden = true;
      });

      const editId = document.getElementById("qEditId").value;
      const lessonId = Number(document.getElementById("qLessonSelect").value);
      const type = document.getElementById("qTypeSelect").value;
      const difficulty = document.getElementById("qDiffSelect").value;
      const status = document.getElementById("qStatusSelect").value;
      const content = document.getElementById("qContentInput").value.trim();
      const answer = document.getElementById("qAnswerInput").value.trim();
      const steps = document
        .getElementById("qStepsInput")
        .value.split(/\r?\n/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);

      let valid = true;
      if (!lessonId) {
        document.getElementById("qLessonSelect").classList.add("is-invalid");
        document.getElementById("qLessonErr").textContent = "Vui lòng chọn bài giảng liên kết.";
        document.getElementById("qLessonErr").hidden = false;
        valid = false;
      }
      if (!content) {
        document.getElementById("qContentInput").classList.add("is-invalid");
        document.getElementById("qContentErr").textContent = "Vui lòng nhập nội dung câu hỏi.";
        document.getElementById("qContentErr").hidden = false;
        valid = false;
      }
      if (!answer) {
        document.getElementById("qAnswerInput").classList.add("is-invalid");
        document.getElementById("qAnswerErr").textContent = "Vui lòng nhập đáp án chuẩn.";
        document.getElementById("qAnswerErr").hidden = false;
        valid = false;
      }
      if (!valid) return;

      const options =
        type === "trac_nghiem"
          ? [...document.querySelectorAll(".q-opt-input")].map(function (inp) { return inp.value.trim(); }).filter(Boolean)
          : undefined;

      const payload = { lessonId, type, difficulty, status, content, answer, steps };
      if (options && options.length) {
        payload.options = options;
      }

      if (editId) {
        const idx = db.questions.findIndex(function (q) { return q.id === Number(editId); });
        if (idx !== -1) {
          db.questions[idx] = Object.assign({}, db.questions[idx], payload);
        }
        window.CalculusShell.showToast("Đã cập nhật câu hỏi!");
      } else {
        const nextId = db.questions.reduce(function (m, q) { return Math.max(m, q.id || 0); }, 0) + 1;
        db.questions.push(Object.assign({ id: nextId }, payload));
        window.CalculusShell.showToast("Đã thêm câu hỏi mới Q" + nextId + "!");
      }

      window.CalculusApi.saveDatabase(db);
      document.getElementById("questionModal").hidden = true;
      showState(null);
      renderQuestionsTable();
    });

    function closeDeleteModal() {
      pendingDeleteId = null;
      document.getElementById("deleteQuestionModal").hidden = true;
    }

    document.getElementById("closeDeleteQuestionModalBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("cancelDeleteQuestionBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("confirmDeleteQuestionBtn").addEventListener("click", function () {
      if (pendingDeleteId == null) return;
      db.questions = db.questions.filter(function (q) { return q.id !== pendingDeleteId; });
      window.CalculusApi.saveDatabase(db);
      closeDeleteModal();
      renderQuestionsTable();
      window.CalculusShell.showToast("Đã xóa câu hỏi.");
    });
  });
})();
