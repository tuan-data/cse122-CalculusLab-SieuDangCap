/* ==========================================================================
   CalculusLab — Lecturer Assignment & Exam Manager (pages/assignment-manager.html)
   Full CRUD for db.assignments & db.exams
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let activeTab = "assignments";
  let pendingDelete = null; // { kind: "assignment"|"exam", id: number }

  function getEl(id) {
    return document.getElementById(id);
  }

  function switchTab(tab) {
    activeTab = tab;
    const isAssign = tab === "assignments";
    getEl("tabAssignmentsBtn").classList.toggle("active", isAssign);
    getEl("tabAssignmentsBtn").setAttribute("aria-selected", String(isAssign));
    getEl("tabExamsBtn").classList.toggle("active", !isAssign);
    getEl("tabExamsBtn").setAttribute("aria-selected", String(!isAssign));
    getEl("assignmentsTableWrap").hidden = !isAssign;
    getEl("examsTableWrap").hidden = isAssign;
  }

  function populateLessonDropdown() {
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];
    const esc = window.CalculusShell.escapeHtml;
    getEl("assignLessonSelect").innerHTML = lessons.length
      ? lessons.map(function (l) {
          return '<option value="' + l.id + '">' + esc(l.title) + "</option>";
        }).join("")
      : '<option value="1">Bài giảng mặc định</option>';
  }

  function renderTables() {
    const assignments = Array.isArray(db && db.assignments) ? db.assignments : [];
    const exams = Array.isArray(db && db.exams) ? db.exams : [];
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];
    const submissions = Array.isArray(db && db.submissions) ? db.submissions : [];
    const keyword = (getEl("managerSearchInput").value || "").trim().toLowerCase();
    const esc = window.CalculusShell.escapeHtml;

    const filteredAssign = assignments.filter(function (a) {
      return !keyword || String(a.title || "").toLowerCase().includes(keyword);
    });
    const filteredExams = exams.filter(function (e) {
      return !keyword || String(e.title || "").toLowerCase().includes(keyword);
    });

    getEl("assignCountSpan").textContent = String(filteredAssign.length);
    getEl("examCountSpan").textContent = String(filteredExams.length);

    const assignBody = getEl("assignmentsTableBody");
    if (filteredAssign.length === 0) {
      assignBody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--color-stone-500);padding:24px;">Chưa có bài tập nào.</td></tr>';
    } else {
      assignBody.innerHTML = filteredAssign.map(function (a) {
        const lesson = lessons.find(function (l) { return Number(l.id) === Number(a.lessonId); });
        const subCount = submissions.filter(function (s) { return Number(s.assignmentId) === Number(a.id); }).length;
        const statusBadge = a.status === "open"
          ? '<span class="status-badge is-success">Đang mở</span>'
          : '<span class="status-badge is-neutral">Đã đóng</span>';
        const diffText = a.difficulty === "nang_cao" ? "Nâng cao" : a.difficulty === "trung_binh" ? "Trung bình" : "Cơ bản";

        return (
          "<tr>" +
            "<td><strong>#" + a.id + "</strong></td>" +
            "<td><strong>" + esc(a.title) + "</strong></td>" +
            "<td>" + esc(lesson ? lesson.title : "Bài #" + a.lessonId) + "</td>" +
            "<td>" + (a.type === "trac_nghiem" ? "Trắc nghiệm" : "Tự luận") + "</td>" +
            "<td>" + diffText + "</td>" +
            "<td>" + subCount + " bài</td>" +
            "<td>" + statusBadge + "</td>" +
            "<td>" +
              '<div class="action-group">' +
                '<button type="button" class="btn-sm" data-toggle-assign="' + a.id + '">' + (a.status === "open" ? "Đóng" : "Mở") + "</button>" +
                '<button type="button" class="btn-sm" data-edit-assign="' + a.id + '">Sửa</button>' +
                '<button type="button" class="btn-sm is-danger" data-del-assign="' + a.id + '">Xóa</button>' +
              "</div>" +
            "</td>" +
          "</tr>"
        );
      }).join("");
    }

    const examBody = getEl("examsTableBody");
    if (filteredExams.length === 0) {
      examBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--color-stone-500);padding:24px;">Chưa có đề kiểm tra nào.</td></tr>';
    } else {
      examBody.innerHTML = filteredExams.map(function (ex) {
        const mins = Math.round((Number(ex.durationSec) || 900) / 60);
        const qCount = Array.isArray(ex.questions) ? ex.questions.length : 0;
        return (
          "<tr>" +
            "<td><strong>#" + ex.id + "</strong></td>" +
            "<td><strong>" + esc(ex.title) + "</strong></td>" +
            "<td>" + mins + " phút</td>" +
            "<td>" + qCount + " câu</td>" +
            "<td>" +
              '<div class="action-group">' +
                '<button type="button" class="btn-sm" data-edit-exam="' + ex.id + '">Sửa</button>' +
                '<button type="button" class="btn-sm is-danger" data-del-exam="' + ex.id + '">Xóa</button>' +
              "</div>" +
            "</td>" +
          "</tr>"
        );
      }).join("");
    }
  }

  function openAssignModal(item) {
    getEl("assignTitleInput").classList.remove("is-invalid");
    getEl("assignTitleErr").hidden = true;
    if (item) {
      getEl("assignModalTitle").textContent = "Chỉnh sửa bài tập #" + item.id;
      getEl("assignIdInput").value = String(item.id);
      getEl("assignTitleInput").value = item.title || "";
      getEl("assignLessonSelect").value = String(item.lessonId || 1);
      getEl("assignTypeSelect").value = item.type || "tu_luan";
      getEl("assignDiffSelect").value = item.difficulty || "co_ban";
      getEl("assignStatusSelect").value = item.status || "open";
    } else {
      getEl("assignModalTitle").textContent = "Giao bài tập mới";
      getEl("assignIdInput").value = "";
      getEl("assignTitleInput").value = "";
      getEl("assignTypeSelect").value = "tu_luan";
      getEl("assignDiffSelect").value = "co_ban";
      getEl("assignStatusSelect").value = "open";
    }
    getEl("assignModal").hidden = false;
  }

  function renderExamQuestionPicker(selectedContents) {
    const bank = Array.isArray(db && db.questions) ? db.questions : [];
    const esc = window.CalculusShell.escapeHtml;
    const container = getEl("examQuestionPickList");

    if (bank.length === 0) {
      container.innerHTML = '<p style="margin:6px;color:var(--color-stone-500);font-size:13px;">Ngân hàng câu hỏi đang trống.</p>';
      getEl("pickedQCount").textContent = "0";
      return;
    }

    container.innerHTML = bank.map(function (q) {
      const checked = selectedContents.includes(q.content) ? " checked" : "";
      return (
        '<label class="question-pick-item">' +
          '<input type="checkbox" name="examPickQ" value="' + q.id + '"' + checked + " />" +
          "<span><strong>#" + q.id + "</strong> " + esc(q.content) + "</span>" +
        "</label>"
      );
    }).join("");

    updatePickedCount();
  }

  function updatePickedCount() {
    const count = getEl("examQuestionPickList").querySelectorAll('input[name="examPickQ"]:checked').length;
    getEl("pickedQCount").textContent = String(count);
  }

  function openExamModal(exam) {
    getEl("examTitleInput").classList.remove("is-invalid");
    getEl("examTitleErr").hidden = true;
    getEl("examQuestionsErr").hidden = true;

    if (exam) {
      getEl("examModalTitle").textContent = "Chỉnh sửa đề kiểm tra #" + exam.id;
      getEl("examIdInput").value = String(exam.id);
      getEl("examTitleInput").value = exam.title || "";
      getEl("examDurationMinInput").value = String(Math.round((Number(exam.durationSec) || 900) / 60));
      const existingContents = (exam.questions || []).map(function (q) { return q.content; });
      renderExamQuestionPicker(existingContents);
    } else {
      getEl("examModalTitle").textContent = "Tạo đề kiểm tra bấm giờ";
      getEl("examIdInput").value = "";
      getEl("examTitleInput").value = "";
      getEl("examDurationMinInput").value = "15";
      renderExamQuestionPicker([]);
    }
    getEl("examModal").hidden = false;
  }

  function bindEvents() {
    getEl("tabAssignmentsBtn").addEventListener("click", function () { switchTab("assignments"); });
    getEl("tabExamsBtn").addEventListener("click", function () { switchTab("exams"); });
    getEl("managerSearchInput").addEventListener("input", renderTables);

    getEl("openNewAssignBtn").addEventListener("click", function () {
      switchTab("assignments");
      openAssignModal(null);
    });
    getEl("openNewExamBtn").addEventListener("click", function () {
      switchTab("exams");
      openExamModal(null);
    });

    getEl("closeAssignModal").addEventListener("click", function () { getEl("assignModal").hidden = true; });
    getEl("cancelAssignModal").addEventListener("click", function () { getEl("assignModal").hidden = true; });
    getEl("closeExamModal").addEventListener("click", function () { getEl("examModal").hidden = true; });
    getEl("cancelExamModal").addEventListener("click", function () { getEl("examModal").hidden = true; });
    getEl("examQuestionPickList").addEventListener("change", updatePickedCount);

    getEl("assignmentsTableBody").addEventListener("click", function (evt) {
      const toggleBtn = evt.target.closest("[data-toggle-assign]");
      if (toggleBtn) {
        const id = Number(toggleBtn.getAttribute("data-toggle-assign"));
        const item = (db.assignments || []).find(function (a) { return Number(a.id) === id; });
        if (item) {
          item.status = item.status === "open" ? "closed" : "open";
          window.CalculusApi.saveDatabase(db);
          renderTables();
          window.CalculusShell.showToast("Đã cập nhật trạng thái bài tập #" + id);
        }
        return;
      }

      const editBtn = evt.target.closest("[data-edit-assign]");
      if (editBtn) {
        const item = (db.assignments || []).find(function (a) { return Number(a.id) === Number(editBtn.getAttribute("data-edit-assign")); });
        if (item) openAssignModal(item);
        return;
      }

      const delBtn = evt.target.closest("[data-del-assign]");
      if (delBtn) {
        pendingDelete = { kind: "assignment", id: Number(delBtn.getAttribute("data-del-assign")) };
        getEl("deleteItemDesc").textContent = "Bạn chắc chắn muốn xóa bài tập #" + pendingDelete.id + "?";
        getEl("deleteItemModal").hidden = false;
      }
    });

    getEl("examsTableBody").addEventListener("click", function (evt) {
      const editBtn = evt.target.closest("[data-edit-exam]");
      if (editBtn) {
        const ex = (db.exams || []).find(function (e) { return Number(e.id) === Number(editBtn.getAttribute("data-edit-exam")); });
        if (ex) openExamModal(ex);
        return;
      }

      const delBtn = evt.target.closest("[data-del-exam]");
      if (delBtn) {
        pendingDelete = { kind: "exam", id: Number(delBtn.getAttribute("data-del-exam")) };
        getEl("deleteItemDesc").textContent = "Bạn chắc chắn muốn xóa đề kiểm tra #" + pendingDelete.id + "?";
        getEl("deleteItemModal").hidden = false;
      }
    });

    function closeDeleteModal() {
      getEl("deleteItemModal").hidden = true;
      pendingDelete = null;
    }

    getEl("closeDeleteItemModal").addEventListener("click", closeDeleteModal);
    getEl("cancelDeleteItemBtn").addEventListener("click", closeDeleteModal);
    getEl("confirmDeleteItemBtn").addEventListener("click", function () {
      if (!pendingDelete) return;
      if (pendingDelete.kind === "assignment") {
        db.assignments = (db.assignments || []).filter(function (a) { return Number(a.id) !== pendingDelete.id; });
      } else {
        db.exams = (db.exams || []).filter(function (e) { return Number(e.id) !== pendingDelete.id; });
      }
      window.CalculusApi.saveDatabase(db);
      closeDeleteModal();
      renderTables();
      window.CalculusShell.showToast("Đã xóa mục đã chọn.");
    });

    getEl("assignForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const title = (getEl("assignTitleInput").value || "").trim();
      if (!title) {
        getEl("assignTitleInput").classList.add("is-invalid");
        getEl("assignTitleErr").hidden = false;
        return;
      }
      const editingId = Number(getEl("assignIdInput").value) || null;
      const payload = {
        id: editingId || window.CalculusLecturer.nextId(db.assignments),
        lessonId: Number(getEl("assignLessonSelect").value) || 1,
        title: title,
        difficulty: getEl("assignDiffSelect").value,
        type: getEl("assignTypeSelect").value,
        status: getEl("assignStatusSelect").value
      };

      if (!Array.isArray(db.assignments)) db.assignments = [];
      if (editingId) {
        const idx = db.assignments.findIndex(function (a) { return Number(a.id) === editingId; });
        if (idx >= 0) db.assignments[idx] = payload;
        else db.assignments.push(payload);
        window.CalculusShell.showToast("Đã cập nhật bài tập #" + payload.id + "!");
      } else {
        db.assignments.push(payload);
        window.CalculusShell.showToast("Đã giao bài tập mới #" + payload.id + "!");
      }

      window.CalculusApi.saveDatabase(db);
      getEl("assignModal").hidden = true;
      renderTables();
    });

    getEl("examForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const title = (getEl("examTitleInput").value || "").trim();
      if (!title) {
        getEl("examTitleInput").classList.add("is-invalid");
        getEl("examTitleErr").hidden = false;
        return;
      }
      getEl("examTitleInput").classList.remove("is-invalid");
      getEl("examTitleErr").hidden = true;

      const checkedIds = Array.from(getEl("examQuestionPickList").querySelectorAll('input[name="examPickQ"]:checked'))
        .map(function (el) { return Number(el.value); });

      if (checkedIds.length === 0) {
        getEl("examQuestionsErr").hidden = false;
        return;
      }
      getEl("examQuestionsErr").hidden = true;

      const selectedQuestions = (db.questions || [])
        .filter(function (q) { return checkedIds.includes(Number(q.id)); })
        .map(function (q, idx) {
          return {
            id: 100 + idx + 1,
            content: q.content,
            options: Array.isArray(q.options) && q.options.length ? q.options : [q.answer, "Khác 1", "Khác 2", "Không xác định"],
            answer: q.answer
          };
        });

      const editingId = Number(getEl("examIdInput").value) || null;
      const mins = Math.max(5, Number(getEl("examDurationMinInput").value) || 15);
      const payload = {
        id: editingId || window.CalculusLecturer.nextId(db.exams),
        title: title,
        durationSec: mins * 60,
        questions: selectedQuestions
      };

      if (!Array.isArray(db.exams)) db.exams = [];
      if (editingId) {
        const idx = db.exams.findIndex(function (e) { return Number(e.id) === editingId; });
        if (idx >= 0) db.exams[idx] = payload;
        else db.exams.push(payload);
        window.CalculusShell.showToast("Đã cập nhật đề kiểm tra #" + payload.id + "!");
      } else {
        db.exams.push(payload);
        window.CalculusShell.showToast("Đã tạo đề kiểm tra mới #" + payload.id + "!");
      }

      window.CalculusApi.saveDatabase(db);
      getEl("examModal").hidden = true;
      renderTables();
    });
  }

  async function loadPageData(options) {
    const banner = getEl("lecturerApiStatus");
    if (window.CalculusApi.getForcedState() === "loading") {
      window.CalculusLecturer.setStatusBanner(banner, "loading", "Đang tải danh sách bài tập & đề thi...");
    }

    try {
      db = await window.CalculusApi.loadDatabase(options);
      const isEmpty = !db || ((!db.assignments || db.assignments.length === 0) && (!db.exams || db.exams.length === 0));
      if (isEmpty) {
        window.CalculusLecturer.setStatusBanner(banner, "empty", "Chưa có bài tập hoặc đề kiểm tra nào.", function () {
          loadPageData({ forceRefresh: true, ignoreForcedState: true });
        });
      } else {
        window.CalculusLecturer.setStatusBanner(banner, null);
      }
      populateLessonDropdown();
      renderTables();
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
      populateLessonDropdown();
      renderTables();
    });
    loadPageData();
  });
})();
