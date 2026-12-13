/* ==========================================================================
   CalculusLab — Lecturer Assignment & Exam Manager (CRUD + Filters)
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let activeTab = "assignments";
  let pendingDelete = null;

  const DIFF_LABELS = {
    co_ban: { text: "Cơ bản", cls: "pill-emerald" },
    trung_binh: { text: "Trung bình", cls: "pill-amber" },
    nang_cao: { text: "Nâng cao", cls: "pill-rose" }
  };

  function showState(type, title, desc) {
    const stateBox = document.getElementById("assignStateContainer");
    const assignPanel = document.getElementById("assignmentsPanel");
    const examPanel = document.getElementById("examsPanel");
    if (!type) {
      stateBox.hidden = true;
      assignPanel.hidden = activeTab !== "assignments";
      examPanel.hidden = activeTab !== "exams";
      return;
    }
    assignPanel.hidden = true;
    examPanel.hidden = true;
    stateBox.hidden = false;
    stateBox.innerHTML =
      "<h3>" + window.CalculusShell.escapeHtml(title) + "</h3>" +
      "<p>" + window.CalculusShell.escapeHtml(desc) + "</p>" +
      (type === "error"
        ? '<button type="button" class="btn-create-primary" onclick="window.location.search=\'\'">Tải lại dữ liệu</button>'
        : "");
  }

  function populateSelects() {
    const chapterSelect = document.getElementById("filterAssignChapter");
    chapterSelect.innerHTML = '<option value="all">Tất cả chương</option>';
    (db.chapters || []).forEach(function (ch) {
      chapterSelect.add(new Option(ch.title, String(ch.id)));
    });

    const lessonSelect = document.getElementById("assignLessonSelect");
    lessonSelect.innerHTML = '<option value="">-- Chọn bài giảng --</option>';
    (db.lessons || []).forEach(function (l) {
      lessonSelect.add(new Option(l.title, String(l.id)));
    });
  }

  function renderAssignmentsTable() {
    const tbody = document.getElementById("assignmentsTableBody");
    const chapterVal = document.getElementById("filterAssignChapter").value;
    const diffVal = document.getElementById("filterAssignDifficulty").value;
    const statusVal = document.getElementById("filterAssignStatus").value;
    const keyword = document.getElementById("searchAssignInput").value.trim().toLowerCase();

    const filtered = (db.assignments || []).filter(function (a) {
      const lesson = (db.lessons || []).find(function (l) { return l.id === a.lessonId; });
      const matchChapter = chapterVal === "all" || (lesson && String(lesson.chapterId) === chapterVal);
      const matchDiff = diffVal === "all" || a.difficulty === diffVal;
      const matchStatus = statusVal === "all" || a.status === statusVal;
      const matchSearch = !keyword || (a.title || "").toLowerCase().includes(keyword);
      return matchChapter && matchDiff && matchStatus && matchSearch;
    });

    document.getElementById("assignmentCountBadge").textContent = filtered.length + " bài tập";

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--color-stone-500);">Không có bài tập nào khớp bộ lọc.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (a) {
        const lesson = (db.lessons || []).find(function (l) { return l.id === a.lessonId; });
        const chapter = lesson ? (db.chapters || []).find(function (c) { return c.id === lesson.chapterId; }) : null;
        const diff = DIFF_LABELS[a.difficulty] || { text: a.difficulty, cls: "pill-stone" };
        const typeLabel = a.type === "trac_nghiem" ? "Trắc nghiệm" : "Tự luận";
        const statusPill =
          a.status === "open"
            ? '<span class="course-pill pill-emerald">Đang mở</span>'
            : '<span class="course-pill pill-stone">Đã đóng</span>';
        const subCount = (db.submissions || []).filter(function (s) { return s.assignmentId === a.id; }).length;
        const toggleLabel = a.status === "open" ? "Đóng" : "Mở";

        return (
          "<tr>" +
            "<td><strong>" + window.CalculusShell.escapeHtml(a.title) + "</strong></td>" +
            "<td>" +
              window.CalculusShell.escapeHtml(lesson ? lesson.title : "—") +
              (chapter ? '<br><span class="course-meta">' + window.CalculusShell.escapeHtml(chapter.title) + "</span>" : "") +
            "</td>" +
            '<td><span class="course-pill ' + diff.cls + '">' + diff.text + "</span></td>" +
            "<td>" + typeLabel + "</td>" +
            "<td>" + statusPill + "</td>" +
            "<td><strong>" + subCount + "</strong> bài</td>" +
            '<td><div class="table-actions-cell">' +
              '<button type="button" class="btn-table-action" data-kind="assignment" data-action="edit" data-id="' + a.id + '">Sửa</button>' +
              '<button type="button" class="btn-table-action" data-kind="assignment" data-action="toggle" data-id="' + a.id + '">' + toggleLabel + "</button>" +
              '<button type="button" class="btn-danger-outline" data-kind="assignment" data-action="delete" data-id="' + a.id + '">Xóa</button>' +
            "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderExamsTable() {
    const tbody = document.getElementById("examsTableBody");
    const keyword = document.getElementById("searchAssignInput").value.trim().toLowerCase();

    const filtered = (db.exams || []).filter(function (ex) {
      return !keyword || (ex.title || "").toLowerCase().includes(keyword);
    });

    document.getElementById("examCountBadge").textContent = filtered.length + " đề thi";

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--color-stone-500);">Chưa có đề kiểm tra nào khớp từ khóa.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (ex) {
        const mins = Math.round((ex.durationSec || 900) / 60);
        const qCount = Array.isArray(ex.questions) ? ex.questions.length : 0;
        return (
          "<tr>" +
            '<td><span class="course-pill pill-blue">EX-' + ex.id + "</span></td>" +
            "<td><strong>" + window.CalculusShell.escapeHtml(ex.title) + "</strong></td>" +
            "<td>" + mins + " phút</td>" +
            "<td><strong>" + qCount + "</strong> câu</td>" +
            '<td><div class="table-actions-cell">' +
              '<button type="button" class="btn-table-action" data-kind="exam" data-action="edit" data-id="' + ex.id + '">Sửa</button>' +
              '<button type="button" class="btn-danger-outline" data-kind="exam" data-action="delete" data-id="' + ex.id + '">Xóa</button>' +
            "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function switchTab(tabName) {
    activeTab = tabName;
    const isAssign = tabName === "assignments";
    document.getElementById("tabAssignmentsBtn").classList.toggle("is-active", isAssign);
    document.getElementById("tabAssignmentsBtn").setAttribute("aria-selected", String(isAssign));
    document.getElementById("tabExamsBtn").classList.toggle("is-active", !isAssign);
    document.getElementById("tabExamsBtn").setAttribute("aria-selected", String(!isAssign));

    document.getElementById("assignmentsPanel").hidden = !isAssign;
    document.getElementById("examsPanel").hidden = isAssign;
    document.getElementById("filterAssignChapter").hidden = !isAssign;
    document.getElementById("filterAssignDifficulty").hidden = !isAssign;
    document.getElementById("filterAssignStatus").hidden = !isAssign;
    document.getElementById("openCreateAssignOrExamBtn").textContent = isAssign ? "+ Thêm bài tập" : "+ Tạo đề kiểm tra";
  }

  function openAssignmentModal(assignId) {
    const modal = document.getElementById("assignmentModal");
    document.getElementById("assignTitleInput").classList.remove("is-invalid");
    document.getElementById("assignLessonSelect").classList.remove("is-invalid");
    document.getElementById("assignTitleErr").hidden = true;
    document.getElementById("assignLessonErr").hidden = true;

    if (assignId) {
      const a = (db.assignments || []).find(function (item) { return item.id === assignId; });
      if (!a) return;
      document.getElementById("assignmentModalTitle").textContent = "Chỉnh sửa bài tập #" + a.id;
      document.getElementById("assignEditId").value = String(a.id);
      document.getElementById("assignTitleInput").value = a.title || "";
      document.getElementById("assignLessonSelect").value = String(a.lessonId || "");
      document.getElementById("assignDifficultySelect").value = a.difficulty || "co_ban";
      document.getElementById("assignTypeSelect").value = a.type || "tu_luan";
      document.getElementById("assignStatusSelect").value = a.status || "open";
    } else {
      document.getElementById("assignmentModalTitle").textContent = "Thêm bài tập mới";
      document.getElementById("assignEditId").value = "";
      document.getElementById("assignTitleInput").value = "";
      document.getElementById("assignLessonSelect").value = "";
      document.getElementById("assignDifficultySelect").value = "co_ban";
      document.getElementById("assignTypeSelect").value = "tu_luan";
      document.getElementById("assignStatusSelect").value = "open";
    }
    modal.hidden = false;
  }

  function openExamModal(examId) {
    const modal = document.getElementById("examModal");
    document.getElementById("examTitleInput").classList.remove("is-invalid");
    document.getElementById("examDurationMinInput").classList.remove("is-invalid");
    document.getElementById("examTitleErr").hidden = true;
    document.getElementById("examDurationErr").hidden = true;
    document.getElementById("examQuestionsErr").hidden = true;

    const existing = examId ? (db.exams || []).find(function (ex) { return ex.id === examId; }) : null;
    const selectedContents = new Set(
      existing && Array.isArray(existing.questions)
        ? existing.questions.map(function (q) { return q.content; })
        : []
    );

    if (existing) {
      document.getElementById("examModalTitle").textContent = "Chỉnh sửa đề kiểm tra #" + existing.id;
      document.getElementById("examEditId").value = String(existing.id);
      document.getElementById("examTitleInput").value = existing.title || "";
      document.getElementById("examDurationMinInput").value = String(Math.round((existing.durationSec || 900) / 60));
    } else {
      document.getElementById("examModalTitle").textContent = "Tạo đề kiểm tra mới";
      document.getElementById("examEditId").value = "";
      document.getElementById("examTitleInput").value = "";
      document.getElementById("examDurationMinInput").value = "15";
    }

    const picker = document.getElementById("examQuestionPickerList");
    const bank = db.questions || [];
    if (bank.length === 0) {
      picker.innerHTML = '<p class="course-meta" style="margin:0;">Ngân hàng câu hỏi hiện đang trống.</p>';
    } else {
      picker.innerHTML = bank
        .map(function (q) {
          const checked = selectedContents.has(q.content) ? " checked" : "";
          return (
            '<label class="question-picker-item">' +
              '<input type="checkbox" name="examQuestionId" value="' + q.id + '"' + checked + " />" +
              "<span><strong>[Q" + q.id + "]</strong> " + window.CalculusShell.escapeHtml(q.content) + "</span>" +
            "</label>"
          );
        })
        .join("");
    }
    modal.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", async function () {
    window.CalculusShell.initShell();

    const forced = window.CalculusApi.getForcedState();
    if (forced === "loading") {
      showState("loading", "Đang tải bài tập & đề kiểm tra...", "Vui lòng chờ trong giây lát.");
    }

    try {
      db = await window.CalculusApi.loadDatabase();
      db.assignments = db.assignments || [];
      db.exams = db.exams || [];
      showState(null);
      populateSelects();
      renderAssignmentsTable();
      renderExamsTable();
      if (forced === "empty") {
        showState("empty", "Chưa có bài tập hoặc đề thi nào", "Nhấn '+ Thêm bài tập' để tạo học liệu mới.");
      }
    } catch (err) {
      showState("error", "Không thể tải dữ liệu", err.message);
      return;
    }

    document.getElementById("tabAssignmentsBtn").addEventListener("click", function () {
      switchTab("assignments");
    });
    document.getElementById("tabExamsBtn").addEventListener("click", function () {
      switchTab("exams");
    });

    ["filterAssignChapter", "filterAssignDifficulty", "filterAssignStatus"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", renderAssignmentsTable);
    });
    document.getElementById("searchAssignInput").addEventListener("input", function () {
      renderAssignmentsTable();
      renderExamsTable();
    });

    document.getElementById("openCreateAssignOrExamBtn").addEventListener("click", function () {
      if (activeTab === "assignments") {
        openAssignmentModal(null);
      } else {
        openExamModal(null);
      }
    });

    document.getElementById("assignmentsTableBody").addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-action");
      if (action === "edit") {
        openAssignmentModal(id);
      } else if (action === "toggle") {
        const item = db.assignments.find(function (a) { return a.id === id; });
        if (item) {
          item.status = item.status === "open" ? "closed" : "open";
          window.CalculusApi.saveDatabase(db);
          renderAssignmentsTable();
          window.CalculusShell.showToast("Đã chuyển trạng thái bài tập.");
        }
      } else if (action === "delete") {
        pendingDelete = { kind: "assignment", id: id };
        document.getElementById("deleteAssignModalText").textContent = "Bạn có chắc muốn xóa bài tập #" + id + "?";
        document.getElementById("deleteAssignModal").hidden = false;
      }
    });

    document.getElementById("examsTableBody").addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-action");
      if (action === "edit") {
        openExamModal(id);
      } else if (action === "delete") {
        pendingDelete = { kind: "exam", id: id };
        document.getElementById("deleteAssignModalText").textContent = "Bạn có chắc muốn xóa đề kiểm tra #" + id + "?";
        document.getElementById("deleteAssignModal").hidden = false;
      }
    });

    document.getElementById("closeAssignModalBtn").addEventListener("click", function () {
      document.getElementById("assignmentModal").hidden = true;
    });
    document.getElementById("cancelAssignModalBtn").addEventListener("click", function () {
      document.getElementById("assignmentModal").hidden = true;
    });

    document.getElementById("assignmentForm").addEventListener("submit", function (e) {
      e.preventDefault();
      const editId = document.getElementById("assignEditId").value;
      const title = document.getElementById("assignTitleInput").value.trim();
      const lessonId = Number(document.getElementById("assignLessonSelect").value);
      const difficulty = document.getElementById("assignDifficultySelect").value;
      const type = document.getElementById("assignTypeSelect").value;
      const status = document.getElementById("assignStatusSelect").value;

      let valid = true;
      if (!title) {
        document.getElementById("assignTitleInput").classList.add("is-invalid");
        document.getElementById("assignTitleErr").textContent = "Vui lòng nhập tiêu đề bài tập.";
        document.getElementById("assignTitleErr").hidden = false;
        valid = false;
      }
      if (!lessonId) {
        document.getElementById("assignLessonSelect").classList.add("is-invalid");
        document.getElementById("assignLessonErr").textContent = "Vui lòng chọn bài giảng liên kết.";
        document.getElementById("assignLessonErr").hidden = false;
        valid = false;
      }
      if (!valid) return;

      if (editId) {
        const idx = db.assignments.findIndex(function (a) { return a.id === Number(editId); });
        if (idx !== -1) {
          db.assignments[idx] = Object.assign({}, db.assignments[idx], { title, lessonId, difficulty, type, status });
        }
        window.CalculusShell.showToast("Đã cập nhật bài tập!");
      } else {
        const nextId = db.assignments.reduce(function (m, a) { return Math.max(m, a.id || 0); }, 0) + 1;
        db.assignments.push({ id: nextId, lessonId, title, difficulty, type, status });
        window.CalculusShell.showToast("Đã thêm bài tập mới!");
      }

      window.CalculusApi.saveDatabase(db);
      document.getElementById("assignmentModal").hidden = true;
      showState(null);
      renderAssignmentsTable();
    });

    document.getElementById("closeExamModalBtn").addEventListener("click", function () {
      document.getElementById("examModal").hidden = true;
    });
    document.getElementById("cancelExamModalBtn").addEventListener("click", function () {
      document.getElementById("examModal").hidden = true;
    });

    document.getElementById("examForm").addEventListener("submit", function (e) {
      e.preventDefault();
      const editId = document.getElementById("examEditId").value;
      const title = document.getElementById("examTitleInput").value.trim();
      const durationMin = Number(document.getElementById("examDurationMinInput").value);
      const checkedIds = [...document.querySelectorAll('input[name="examQuestionId"]:checked')].map(function (el) {
        return Number(el.value);
      });

      let valid = true;
      if (!title) {
        document.getElementById("examTitleInput").classList.add("is-invalid");
        document.getElementById("examTitleErr").textContent = "Vui lòng nhập tiêu đề đề kiểm tra.";
        document.getElementById("examTitleErr").hidden = false;
        valid = false;
      }
      if (!durationMin || durationMin < 5 || durationMin > 180) {
        document.getElementById("examDurationMinInput").classList.add("is-invalid");
        document.getElementById("examDurationErr").textContent = "Thời lượng phải từ 5 đến 180 phút.";
        document.getElementById("examDurationErr").hidden = false;
        valid = false;
      }
      if (checkedIds.length === 0) {
        document.getElementById("examQuestionsErr").textContent = "Vui lòng chọn ít nhất 1 câu hỏi cho đề thi.";
        document.getElementById("examQuestionsErr").hidden = false;
        valid = false;
      }
      if (!valid) return;

      const selectedQuestions = (db.questions || [])
        .filter(function (q) { return checkedIds.includes(q.id); })
        .map(function (q, idx) {
          return {
            id: 100 + idx + 1,
            content: q.content,
            options: Array.isArray(q.options) && q.options.length ? q.options : [q.answer, "0", "1", "Không xác định"],
            answer: q.answer
          };
        });

      if (editId) {
        const idx = db.exams.findIndex(function (ex) { return ex.id === Number(editId); });
        if (idx !== -1) {
          db.exams[idx] = Object.assign({}, db.exams[idx], {
            title,
            durationSec: durationMin * 60,
            questions: selectedQuestions
          });
        }
        window.CalculusShell.showToast("Đã cập nhật đề kiểm tra!");
      } else {
        const nextId = db.exams.reduce(function (m, ex) { return Math.max(m, ex.id || 0); }, 0) + 1;
        db.exams.push({ id: nextId, title, durationSec: durationMin * 60, questions: selectedQuestions });
        window.CalculusShell.showToast("Đã tạo đề kiểm tra mới!");
      }

      window.CalculusApi.saveDatabase(db);
      document.getElementById("examModal").hidden = true;
      showState(null);
      renderExamsTable();
    });

    function closeDeleteModal() {
      pendingDelete = null;
      document.getElementById("deleteAssignModal").hidden = true;
    }

    document.getElementById("closeDeleteAssignModalBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("cancelDeleteAssignBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("confirmDeleteAssignBtn").addEventListener("click", function () {
      if (!pendingDelete) return;
      if (pendingDelete.kind === "assignment") {
        db.assignments = db.assignments.filter(function (a) { return a.id !== pendingDelete.id; });
        renderAssignmentsTable();
      } else {
        db.exams = db.exams.filter(function (ex) { return ex.id !== pendingDelete.id; });
        renderExamsTable();
      }
      window.CalculusApi.saveDatabase(db);
      closeDeleteModal();
      window.CalculusShell.showToast("Đã xóa thành công.");
    });
  });
})();
