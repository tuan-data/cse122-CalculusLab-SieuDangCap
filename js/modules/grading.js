/* ==========================================================================
   CalculusLab — Lecturer Grading & Feedback Controller (pages/grading.html)
   Full CRUD for db.submissions (Score 0-10, Feedback, Pending/Graded)
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let pendingDeleteId = null;

  function getEl(id) {
    return document.getElementById(id);
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    } catch (_e) {
      return String(iso);
    }
  }

  function populateDropdowns() {
    const assignments = Array.isArray(db && db.assignments) ? db.assignments : [];
    const students = (Array.isArray(db && db.users) ? db.users : []).filter(function (u) {
      return u.role === "student";
    });
    const esc = window.CalculusShell.escapeHtml;

    getEl("filterSubAssign").innerHTML = '<option value="all">Tất cả bài tập</option>' +
      assignments.map(function (a) {
        return '<option value="' + a.id + '">' + esc(a.title) + "</option>";
      }).join("");

    getEl("subAssignSelect").innerHTML = assignments.map(function (a) {
      return '<option value="' + a.id + '">' + esc(a.title) + "</option>";
    }).join("");

    getEl("subStudentSelect").innerHTML = students.map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.fullName + " (" + s.email + ")") + "</option>";
    }).join("");
  }

  function updateSummaryMetrics(submissions) {
    const total = submissions.length;
    const pending = submissions.filter(function (s) { return s.status !== "graded"; }).length;
    const gradedList = submissions.filter(function (s) { return s.status === "graded" && typeof s.score === "number"; });
    const avg = gradedList.length
      ? gradedList.reduce(function (sum, s) { return sum + s.score; }, 0) / gradedList.length
      : 0;

    getEl("statSubTotal").textContent = String(total);
    getEl("statSubPending").textContent = String(pending);
    getEl("statSubGraded").textContent = String(gradedList.length);
    getEl("statSubAvg").textContent = avg.toFixed(1);
  }

  function renderTable() {
    const submissions = Array.isArray(db && db.submissions) ? db.submissions : [];
    const users = Array.isArray(db && db.users) ? db.users : [];
    const assignments = Array.isArray(db && db.assignments) ? db.assignments : [];

    updateSummaryMetrics(submissions);

    const assignFilter = getEl("filterSubAssign").value;
    const statusFilter = getEl("filterSubStatus").value;
    const keyword = (getEl("filterSubSearch").value || "").trim().toLowerCase();

    const filtered = submissions.filter(function (s) {
      const student = users.find(function (u) { return Number(u.id) === Number(s.studentId); });
      const mAssign = assignFilter === "all" || Number(s.assignmentId) === Number(assignFilter);
      const mStatus = statusFilter === "all" || s.status === statusFilter;
      const mText = !keyword || (student && (
        String(student.fullName || "").toLowerCase().includes(keyword) ||
        String(student.email || "").toLowerCase().includes(keyword)
      ));
      return mAssign && mStatus && mText;
    });

    const tbody = getEl("gradingTableBody");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--color-stone-500);padding:24px;">Không có bài nộp nào khớp bộ lọc.</td></tr>';
      return;
    }

    const esc = window.CalculusShell.escapeHtml;
    tbody.innerHTML = filtered.map(function (s) {
      const student = users.find(function (u) { return Number(u.id) === Number(s.studentId); });
      const assign = assignments.find(function (a) { return Number(a.id) === Number(s.assignmentId); });
      const isGraded = s.status === "graded";
      const badge = isGraded
        ? '<span class="status-badge is-success">Đã chấm</span>'
        : '<span class="status-badge is-warning">Chờ chấm</span>';
      const scoreText = isGraded && typeof s.score === "number" ? "<strong>" + s.score.toFixed(1) + "</strong>" : "—";

      return (
        "<tr>" +
          "<td><strong>#" + s.id + "</strong></td>" +
          "<td><div><strong>" + esc(student ? student.fullName : "SV #" + s.studentId) + "</strong></div>" +
          '<div style="font-size:11.5px;color:var(--color-stone-500);">' + esc(student ? student.email : "") + "</div></td>" +
          "<td>" + esc(assign ? assign.title : "Bài tập #" + s.assignmentId) + "</td>" +
          "<td>" + esc(formatDateTime(s.submittedAt)) + "</td>" +
          "<td>" + badge + "</td>" +
          "<td>" + scoreText + "</td>" +
          '<td style="max-width:220px;">' + esc(s.feedback || "Chưa có nhận xét") + "</td>" +
          "<td>" +
            '<div class="action-group">' +
              '<button type="button" class="btn-sm is-primary" data-grade-sub="' + s.id + '">' + (isGraded ? "Sửa điểm" : "Chấm bài") + "</button>" +
              '<button type="button" class="btn-sm is-danger" data-del-sub="' + s.id + '">Xóa</button>' +
            "</div>" +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function openGradeModal(submission) {
    getEl("gradeScoreInput").classList.remove("is-invalid");
    getEl("gradeScoreErr").hidden = true;

    if (submission) {
      const users = db.users || [];
      const assigns = db.assignments || [];
      const student = users.find(function (u) { return Number(u.id) === Number(submission.studentId); });
      const assign = assigns.find(function (a) { return Number(a.id) === Number(submission.assignmentId); });

      getEl("gradeModalTitle").textContent = "Chấm bài #" + submission.id;
      getEl("gradeModalSub").textContent = (student ? student.fullName : "SV") + " · " + (assign ? assign.title : "Bài tập");
      getEl("gradeSubIdInput").value = String(submission.id);
      getEl("newSubFields").hidden = true;
      getEl("gradeAnswerPreview").value = submission.answerText || "(Sinh viên chưa đính kèm văn bản bài làm)";
      getEl("gradeScoreInput").value = typeof submission.score === "number" ? String(submission.score) : "";
      getEl("gradeFeedbackInput").value = submission.feedback || "";
    } else {
      getEl("gradeModalTitle").textContent = "Thêm bài nộp mới";
      getEl("gradeModalSub").textContent = "Tạo bản ghi bài nộp để chấm điểm hoặc kiểm thử.";
      getEl("gradeSubIdInput").value = "";
      getEl("newSubFields").hidden = false;
      getEl("gradeAnswerPreview").value = "";
      getEl("gradeScoreInput").value = "";
      getEl("gradeFeedbackInput").value = "";
    }

    getEl("gradeModal").hidden = false;
  }

  function bindEvents() {
    getEl("filterSubAssign").addEventListener("change", renderTable);
    getEl("filterSubStatus").addEventListener("change", renderTable);
    getEl("filterSubSearch").addEventListener("input", renderTable);

    getEl("openNewSubBtn").addEventListener("click", function () { openGradeModal(null); });
    getEl("closeGradeModal").addEventListener("click", function () { getEl("gradeModal").hidden = true; });
    getEl("cancelGradeModal").addEventListener("click", function () { getEl("gradeModal").hidden = true; });

    getEl("quickFeedbackChips").addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-quick-fb]");
      if (!btn) return;
      const fb = btn.getAttribute("data-quick-fb");
      const area = getEl("gradeFeedbackInput");
      area.value = area.value.trim() ? area.value.trim() + " " + fb : fb;
    });

    getEl("gradingTableBody").addEventListener("click", function (evt) {
      const gradeBtn = evt.target.closest("[data-grade-sub]");
      if (gradeBtn) {
        const sub = (db.submissions || []).find(function (s) { return Number(s.id) === Number(gradeBtn.getAttribute("data-grade-sub")); });
        if (sub) openGradeModal(sub);
        return;
      }

      const delBtn = evt.target.closest("[data-del-sub]");
      if (delBtn) {
        pendingDeleteId = Number(delBtn.getAttribute("data-del-sub"));
        getEl("deleteSubDesc").textContent = "Bạn chắc chắn muốn xóa bài nộp #" + pendingDeleteId + "?";
        getEl("deleteSubModal").hidden = false;
      }
    });

    function closeDeleteModal() {
      getEl("deleteSubModal").hidden = true;
      pendingDeleteId = null;
    }

    getEl("closeDeleteSubModal").addEventListener("click", closeDeleteModal);
    getEl("cancelDeleteSubBtn").addEventListener("click", closeDeleteModal);
    getEl("confirmDeleteSubBtn").addEventListener("click", function () {
      if (pendingDeleteId === null) return;
      db.submissions = (db.submissions || []).filter(function (s) { return Number(s.id) !== pendingDeleteId; });
      window.CalculusApi.saveDatabase(db);
      closeDeleteModal();
      renderTable();
      window.CalculusShell.showToast("Đã xóa bản ghi bài nộp.");
    });

    getEl("gradeForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const rawScore = getEl("gradeScoreInput").value;
      const score = Number(rawScore);
      if (rawScore === "" || Number.isNaN(score) || score < 0 || score > 10) {
        getEl("gradeScoreInput").classList.add("is-invalid");
        getEl("gradeScoreErr").hidden = false;
        return;
      }
      getEl("gradeScoreInput").classList.remove("is-invalid");
      getEl("gradeScoreErr").hidden = true;

      const editingId = Number(getEl("gradeSubIdInput").value) || null;
      const feedback = (getEl("gradeFeedbackInput").value || "").trim();
      const answerText = (getEl("gradeAnswerPreview").value || "").trim();

      if (!Array.isArray(db.submissions)) db.submissions = [];

      if (editingId) {
        const idx = db.submissions.findIndex(function (s) { return Number(s.id) === editingId; });
        if (idx >= 0) {
          db.submissions[idx].score = Math.round(score * 10) / 10;
          db.submissions[idx].feedback = feedback;
          db.submissions[idx].answerText = answerText;
          db.submissions[idx].status = "graded";
        }
        window.CalculusShell.showToast("Đã lưu điểm bài #" + editingId + "!");
      } else {
        const nextId = window.CalculusLecturer.nextId(db.submissions);
        db.submissions.push({
          id: nextId,
          studentId: Number(getEl("subStudentSelect").value) || 10,
          assignmentId: Number(getEl("subAssignSelect").value) || 1,
          answerText: answerText || "Bài làm do giảng viên nhập trực tiếp.",
          score: Math.round(score * 10) / 10,
          feedback: feedback,
          status: "graded",
          submittedAt: new Date().toISOString()
        });
        window.CalculusShell.showToast("Đã thêm và chấm bài nộp #" + nextId + "!");
      }

      window.CalculusApi.saveDatabase(db);
      getEl("gradeModal").hidden = true;
      renderTable();
    });
  }

  async function loadPageData(options) {
    const banner = getEl("lecturerApiStatus");
    if (window.CalculusApi.getForcedState() === "loading") {
      window.CalculusLecturer.setStatusBanner(banner, "loading", "Đang tải danh sách bài nộp...");
    }

    try {
      db = await window.CalculusApi.loadDatabase(options);
      if (!db || (!Array.isArray(db.submissions) || db.submissions.length === 0)) {
        window.CalculusLecturer.setStatusBanner(banner, "empty", "Chưa có bài nộp nào cần chấm.", function () {
          loadPageData({ forceRefresh: true, ignoreForcedState: true });
        });
      } else {
        window.CalculusLecturer.setStatusBanner(banner, null);
      }
      populateDropdowns();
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
      populateDropdowns();
      renderTable();
    });
    loadPageData();
  });
})();
