/* ==========================================================================
   CalculusLab — Lecturer Question Bank Controller (pages/question-bank.html)
   Full CRUD for db.questions (synced with practice.html & exams)
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let pendingDeleteId = null;

  function getEl(id) {
    return document.getElementById(id);
  }

  function diffLabel(diff) {
    if (diff === "trung_binh") return '<span class="status-badge is-warning">Trung bình</span>';
    if (diff === "nang_cao") return '<span class="status-badge is-danger">Nâng cao</span>';
    return '<span class="status-badge is-success">Cơ bản</span>';
  }

  function populateLessonSelect() {
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];
    const esc = window.CalculusShell.escapeHtml;
    getEl("qLessonSelect").innerHTML = lessons.length
      ? lessons.map(function (l) {
          return '<option value="' + l.id + '">' + esc(l.title) + "</option>";
        }).join("")
      : '<option value="1">Bài giảng mặc định</option>';
  }

  function renderTable() {
    const tbody = getEl("questionTableBody");
    const questions = Array.isArray(db && db.questions) ? db.questions : [];
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];

    const typeFilter = getEl("filterQType").value;
    const diffFilter = getEl("filterQDiff").value;
    const keyword = (getEl("filterQSearch").value || "").trim().toLowerCase();

    const filtered = questions.filter(function (q) {
      const mType = typeFilter === "all" || q.type === typeFilter;
      const mDiff = diffFilter === "all" || q.difficulty === diffFilter;
      const mText = !keyword ||
        String(q.content || "").toLowerCase().includes(keyword) ||
        String(q.answer || "").toLowerCase().includes(keyword);
      return mType && mDiff && mText;
    });

    getEl("questionCountLabel").textContent = String(filtered.length);

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--color-stone-500);padding:24px;">Không có câu hỏi nào phù hợp.</td></tr>';
      return;
    }

    const esc = window.CalculusShell.escapeHtml;
    tbody.innerHTML = filtered.map(function (q) {
      const lesson = lessons.find(function (l) { return Number(l.id) === Number(q.lessonId); });
      const typeBadge = q.type === "trac_nghiem"
        ? '<span class="status-badge is-neutral">Trắc nghiệm</span>'
        : '<span class="status-badge is-neutral">Tự luận</span>';

      return (
        "<tr>" +
          "<td><strong>#" + q.id + "</strong></td>" +
          '<td style="max-width:300px;" data-math-cell="true">' + esc(q.content) + "</td>" +
          "<td>" + esc(lesson ? lesson.title : "Bài #" + q.lessonId) + "</td>" +
          "<td>" + typeBadge + "</td>" +
          "<td>" + diffLabel(q.difficulty) + "</td>" +
          "<td><code>" + esc(q.answer) + "</code></td>" +
          "<td>" +
            '<div class="action-group">' +
              '<button type="button" class="btn-sm" data-edit-q="' + q.id + '">Sửa</button>' +
              '<button type="button" class="btn-sm" data-clone-q="' + q.id + '" title="Nhân bản">Nhân bản</button>' +
              '<button type="button" class="btn-sm is-danger" data-del-q="' + q.id + '">Xóa</button>' +
            "</div>" +
          "</td>" +
        "</tr>"
      );
    }).join("");

    tbody.querySelectorAll("[data-math-cell]").forEach(function (cell) {
      window.CalculusLecturer.renderMathSafe(cell, cell.textContent);
    });
  }

  function toggleOptionsVisibility() {
    const isMcq = getEl("qTypeSelect").value === "trac_nghiem";
    getEl("qOptionsGroup").style.display = isMcq ? "block" : "none";
  }

  function updateContentPreview() {
    const val = getEl("qContentInput").value || "";
    const box = getEl("qContentPreview");
    if (!val.trim()) {
      box.textContent = "Xem trước công thức câu hỏi...";
      return;
    }
    window.CalculusLecturer.renderMathSafe(box, val);
  }

  function openQuestionModal(question) {
    const modal = getEl("questionModal");
    getEl("qContentInput").classList.remove("is-invalid");
    getEl("qContentErr").hidden = true;
    getEl("qAnswerInput").classList.remove("is-invalid");
    getEl("qAnswerErr").hidden = true;

    if (question) {
      getEl("questionModalTitle").textContent = "Chỉnh sửa câu hỏi #" + question.id;
      getEl("qIdInput").value = String(question.id);
      getEl("qLessonSelect").value = String(question.lessonId || 1);
      getEl("qTypeSelect").value = question.type || "trac_nghiem";
      getEl("qDiffSelect").value = question.difficulty || "co_ban";
      getEl("qStatusSelect").value = question.status || "active";
      getEl("qContentInput").value = question.content || "";
      getEl("qAnswerInput").value = question.answer || "";
      getEl("qStepsInput").value = Array.isArray(question.steps) ? question.steps.join("\n") : "";
      const opts = Array.isArray(question.options) ? question.options : [];
      for (let i = 0; i < 4; i++) {
        getEl("qOpt" + i).value = opts[i] || "";
      }
    } else {
      getEl("questionModalTitle").textContent = "Thêm câu hỏi mới";
      getEl("qIdInput").value = "";
      getEl("qTypeSelect").value = "trac_nghiem";
      getEl("qDiffSelect").value = "co_ban";
      getEl("qStatusSelect").value = "active";
      getEl("qContentInput").value = "";
      getEl("qAnswerInput").value = "";
      getEl("qStepsInput").value = "";
      for (let i = 0; i < 4; i++) {
        getEl("qOpt" + i).value = "";
      }
    }

    toggleOptionsVisibility();
    updateContentPreview();
    modal.hidden = false;
  }

  function closeQuestionModal() {
    getEl("questionModal").hidden = true;
  }

  function bindEvents() {
    getEl("filterQType").addEventListener("change", renderTable);
    getEl("filterQDiff").addEventListener("change", renderTable);
    getEl("filterQSearch").addEventListener("input", renderTable);
    getEl("qTypeSelect").addEventListener("change", toggleOptionsVisibility);
    getEl("qContentInput").addEventListener("input", updateContentPreview);

    getEl("openAddQuestionBtn").addEventListener("click", function () {
      openQuestionModal(null);
    });
    getEl("closeQuestionModalBtn").addEventListener("click", closeQuestionModal);
    getEl("cancelQuestionModalBtn").addEventListener("click", closeQuestionModal);

    getEl("questionTableBody").addEventListener("click", function (evt) {
      const editBtn = evt.target.closest("[data-edit-q]");
      if (editBtn) {
        const q = (db.questions || []).find(function (item) { return Number(item.id) === Number(editBtn.getAttribute("data-edit-q")); });
        if (q) openQuestionModal(q);
        return;
      }

      const cloneBtn = evt.target.closest("[data-clone-q]");
      if (cloneBtn) {
        const src = (db.questions || []).find(function (item) { return Number(item.id) === Number(cloneBtn.getAttribute("data-clone-q")); });
        if (src) {
          const copy = Object.assign({}, src, {
            id: window.CalculusLecturer.nextId(db.questions),
            content: src.content + " (Bản sao)"
          });
          db.questions.push(copy);
          window.CalculusApi.saveDatabase(db);
          renderTable();
          window.CalculusShell.showToast("Đã nhân bản câu hỏi #" + copy.id);
        }
        return;
      }

      const delBtn = evt.target.closest("[data-del-q]");
      if (delBtn) {
        pendingDeleteId = Number(delBtn.getAttribute("data-del-q"));
        getEl("deleteQuestionDesc").textContent = "Bạn chắc chắn muốn xóa câu hỏi #" + pendingDeleteId + "?";
        getEl("deleteQuestionModal").hidden = false;
      }
    });

    function closeDeleteModal() {
      getEl("deleteQuestionModal").hidden = true;
      pendingDeleteId = null;
    }

    getEl("closeDeleteQModal").addEventListener("click", closeDeleteModal);
    getEl("cancelDeleteQBtn").addEventListener("click", closeDeleteModal);
    getEl("confirmDeleteQBtn").addEventListener("click", function () {
      if (pendingDeleteId === null) return;
      db.questions = (db.questions || []).filter(function (q) { return Number(q.id) !== pendingDeleteId; });
      window.CalculusApi.saveDatabase(db);
      closeDeleteModal();
      renderTable();
      window.CalculusShell.showToast("Đã xóa câu hỏi khỏi ngân hàng.");
    });

    getEl("questionForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const content = (getEl("qContentInput").value || "").trim();
      const answer = (getEl("qAnswerInput").value || "").trim();
      let valid = true;

      if (!content) {
        getEl("qContentInput").classList.add("is-invalid");
        getEl("qContentErr").hidden = false;
        valid = false;
      } else {
        getEl("qContentInput").classList.remove("is-invalid");
        getEl("qContentErr").hidden = true;
      }

      if (!answer) {
        getEl("qAnswerInput").classList.add("is-invalid");
        getEl("qAnswerErr").hidden = false;
        valid = false;
      } else {
        getEl("qAnswerInput").classList.remove("is-invalid");
        getEl("qAnswerErr").hidden = true;
      }

      if (!valid) return;

      const type = getEl("qTypeSelect").value;
      const steps = (getEl("qStepsInput").value || "")
        .split(/\r?\n/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);

      const editingId = Number(getEl("qIdInput").value) || null;
      const payload = {
        id: editingId || window.CalculusLecturer.nextId(db.questions),
        lessonId: Number(getEl("qLessonSelect").value) || 1,
        type: type,
        difficulty: getEl("qDiffSelect").value,
        content: content,
        answer: answer,
        steps: steps,
        status: getEl("qStatusSelect").value || "active"
      };

      if (type === "trac_nghiem") {
        payload.options = [
          getEl("qOpt0").value.trim() || "A",
          getEl("qOpt1").value.trim() || "B",
          getEl("qOpt2").value.trim() || "C",
          getEl("qOpt3").value.trim() || "D"
        ];
      }

      if (!Array.isArray(db.questions)) db.questions = [];
      if (editingId) {
        const idx = db.questions.findIndex(function (q) { return Number(q.id) === editingId; });
        if (idx >= 0) db.questions[idx] = payload;
        else db.questions.push(payload);
        window.CalculusShell.showToast("Đã cập nhật câu hỏi #" + payload.id + "!");
      } else {
        db.questions.push(payload);
        window.CalculusShell.showToast("Đã thêm câu hỏi #" + payload.id + "!");
      }

      window.CalculusApi.saveDatabase(db);
      closeQuestionModal();
      renderTable();
    });
  }

  async function loadPageData(options) {
    const banner = getEl("lecturerApiStatus");
    if (window.CalculusApi.getForcedState() === "loading") {
      window.CalculusLecturer.setStatusBanner(banner, "loading", "Đang tải ngân hàng câu hỏi...");
    }

    try {
      db = await window.CalculusApi.loadDatabase(options);
      if (!db || (!Array.isArray(db.questions) || db.questions.length === 0)) {
        window.CalculusLecturer.setStatusBanner(banner, "empty", "Ngân hàng câu hỏi đang trống.", function () {
          loadPageData({ forceRefresh: true, ignoreForcedState: true });
        });
      } else {
        window.CalculusLecturer.setStatusBanner(banner, null);
      }
      populateLessonSelect();
      renderTable();
    } catch (err) {
      window.CalculusLecturer.setStatusBanner(banner, "error", err && err.message ? err.message : "Lỗi tải dữ liệu.", function () {
        loadPageData({ forceRefresh: true, ignoreForcedState: true });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.CalculusShell.initShell();
    bindEvents();
    window.CalculusLecturer.bindResetDbButton(getEl("resetMockDbBtn"), function (freshDb) {
      db = freshDb;
      populateLessonSelect();
      renderTable();
    });
    loadPageData();
  });
})();
