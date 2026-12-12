/* ==========================================================================
   CalculusLab — Lecturer Class Statistics Controller (pages/class-stats.html)
   KPI Summary, Score Distribution Histogram, Assignment Bar Chart & CSV Export
   ========================================================================== */
(function () {
  "use strict";

  let db = null;
  let latestStudentRows = [];

  function getEl(id) {
    return document.getElementById(id);
  }

  function populateCourseFilter() {
    const courses = Array.isArray(db && db.courses) ? db.courses : [];
    const esc = window.CalculusShell.escapeHtml;
    getEl("statsCourseFilter").innerHTML = '<option value="all">Tất cả khóa học</option>' +
      courses.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.code + " · " + c.title) + "</option>";
      }).join("");
  }

  function getFilteredAssignmentsAndSubmissions() {
    const courseFilter = getEl("statsCourseFilter").value;
    const lessons = Array.isArray(db && db.lessons) ? db.lessons : [];
    const assignments = Array.isArray(db && db.assignments) ? db.assignments : [];
    const submissions = Array.isArray(db && db.submissions) ? db.submissions : [];

    const filteredAssignments = courseFilter === "all"
      ? assignments
      : assignments.filter(function (a) {
          const lesson = lessons.find(function (l) { return Number(l.id) === Number(a.lessonId); });
          return lesson && Number(lesson.courseId) === Number(courseFilter);
        });

    const assignIds = new Set(filteredAssignments.map(function (a) { return Number(a.id); }));
    const filteredSubs = courseFilter === "all"
      ? submissions
      : submissions.filter(function (s) { return assignIds.has(Number(s.assignmentId)); });

    return { assignments: filteredAssignments, submissions: filteredSubs };
  }

  function drawHistogram(gradedScores) {
    const canvas = getEl("scoreHistogramCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = 520;
    const h = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#faf6f0";
    ctx.fillRect(0, 0, w, h);

    const buckets = [
      { label: "0–4", min: 0, max: 4, color: "#e11d48", count: 0 },
      { label: "4–5.5", min: 4, max: 5.5, color: "#d97706", count: 0 },
      { label: "5.5–7", min: 5.5, max: 7, color: "#c2591f", count: 0 },
      { label: "7–8.5", min: 7, max: 8.5, color: "#0d9488", count: 0 },
      { label: "8.5–10", min: 8.5, max: 10.1, color: "#059669", count: 0 }
    ];

    gradedScores.forEach(function (score) {
      const b = buckets.find(function (item) { return score >= item.min && score < item.max; });
      if (b) b.count += 1;
    });

    const maxCount = Math.max(1, Math.max.apply(null, buckets.map(function (b) { return b.count; })));
    const pad = { top: 26, right: 24, bottom: 38, left: 36 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.strokeStyle = "#e8ddd0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, h - pad.bottom);
    ctx.lineTo(w - pad.right, h - pad.bottom);
    ctx.stroke();

    const slotW = plotW / buckets.length;
    const barW = Math.min(54, slotW * 0.58);

    buckets.forEach(function (b, idx) {
      const barH = (b.count / maxCount) * plotH;
      const x = pad.left + idx * slotW + (slotW - barW) / 2;
      const y = h - pad.bottom - barH;

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, barH, [8, 8, 0, 0]) : ctx.rect(x, y, barW, barH);
      ctx.fill();

      ctx.fillStyle = "#1c1917";
      ctx.font = "700 12px 'Be Vietnam Pro', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(b.count), x + barW / 2, Math.max(16, y - 6));

      ctx.fillStyle = "#57534e";
      ctx.font = "600 11.5px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(b.label, x + barW / 2, h - 14);
    });

    ctx.restore();
  }

  function drawAssignmentBars(assignments, submissions) {
    const canvas = getEl("assignmentBarCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = 520;
    const h = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#faf6f0";
    ctx.fillRect(0, 0, w, h);

    if (assignments.length === 0) {
      ctx.fillStyle = "#78716c";
      ctx.font = "600 13px 'Be Vietnam Pro', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Chưa có dữ liệu bài tập", w / 2, h / 2);
      ctx.restore();
      return;
    }

    const items = assignments.slice(0, 5).map(function (a) {
      const subs = submissions.filter(function (s) { return Number(s.assignmentId) === Number(a.id); });
      const graded = subs.filter(function (s) { return s.status === "graded"; }).length;
      return {
        label: "BT #" + a.id,
        total: subs.length,
        graded: graded
      };
    });

    const maxVal = Math.max(1, Math.max.apply(null, items.map(function (i) { return i.total; })));
    const pad = { top: 28, right: 24, bottom: 38, left: 36 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.strokeStyle = "#e8ddd0";
    ctx.beginPath();
    ctx.moveTo(pad.left, h - pad.bottom);
    ctx.lineTo(w - pad.right, h - pad.bottom);
    ctx.stroke();

    const slotW = plotW / items.length;
    const barW = Math.min(46, slotW * 0.5);

    items.forEach(function (item, idx) {
      const x = pad.left + idx * slotW + (slotW - barW) / 2;
      const totalH = (item.total / maxVal) * plotH;
      const gradedH = (item.graded / maxVal) * plotH;

      ctx.fillStyle = "#f5c9a6";
      ctx.fillRect(x, h - pad.bottom - totalH, barW, totalH);

      ctx.fillStyle = "#0d9488";
      ctx.fillRect(x, h - pad.bottom - gradedH, barW, gradedH);

      ctx.fillStyle = "#1c1917";
      ctx.font = "700 11.5px 'Be Vietnam Pro', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(item.graded + "/" + item.total, x + barW / 2, Math.max(16, h - pad.bottom - totalH - 6));

      ctx.fillStyle = "#57534e";
      ctx.font = "600 11.5px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(item.label, x + barW / 2, h - 14);
    });

    ctx.restore();
  }

  function renderStats() {
    const users = Array.isArray(db && db.users) ? db.users : [];
    const students = users.filter(function (u) { return u.role === "student"; });
    const data = getFilteredAssignmentsAndSubmissions();
    const submissions = data.submissions;

    const gradedSubs = submissions.filter(function (s) {
      return s.status === "graded" && typeof s.score === "number";
    });
    const scores = gradedSubs.map(function (s) { return s.score; });
    const avg = scores.length ? scores.reduce(function (a, b) { return a + b; }, 0) / scores.length : 0;
    const passCount = scores.filter(function (sc) { return sc >= 5.0; }).length;
    const passRate = scores.length ? Math.round((passCount / scores.length) * 100) : 0;

    getEl("kpiStudentCount").textContent = String(students.length);
    getEl("kpiGradedRatio").textContent = gradedSubs.length + " / " + submissions.length;
    getEl("kpiClassAvg").textContent = avg.toFixed(1);
    getEl("kpiPassRate").textContent = passRate + "%";

    drawHistogram(scores);
    drawAssignmentBars(data.assignments, submissions);

    const tbody = getEl("statsStudentTableBody");
    const esc = window.CalculusShell.escapeHtml;

    latestStudentRows = students.map(function (stu) {
      const stuSubs = submissions.filter(function (s) { return Number(s.studentId) === Number(stu.id); });
      const stuGraded = stuSubs.filter(function (s) { return s.status === "graded" && typeof s.score === "number"; });
      const stuAvg = stuGraded.length
        ? stuGraded.reduce(function (sum, s) { return sum + s.score; }, 0) / stuGraded.length
        : null;

      let statusBadge = '<span class="status-badge is-neutral">Chưa có điểm</span>';
      let evalText = "Chưa có điểm";
      if (stuAvg !== null) {
        if (stuAvg >= 8.0) {
          statusBadge = '<span class="status-badge is-success">Xuất sắc</span>';
          evalText = "Xuất sắc";
        } else if (stuAvg >= 5.0) {
          statusBadge = '<span class="status-badge is-success">Đạt</span>';
          evalText = "Đạt";
        } else {
          statusBadge = '<span class="status-badge is-danger">Cần hỗ trợ</span>';
          evalText = "Cần hỗ trợ";
        }
      }

      return {
        fullName: stu.fullName,
        email: stu.email,
        totalSub: stuSubs.length,
        gradedSub: stuGraded.length,
        avgText: stuAvg !== null ? stuAvg.toFixed(1) : "—",
        evalText: evalText,
        badgeHtml: statusBadge
      };
    });

    if (latestStudentRows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--color-stone-500);padding:24px;">Chưa có sinh viên nào.</td></tr>';
      return;
    }

    tbody.innerHTML = latestStudentRows.map(function (row) {
      return (
        "<tr>" +
          "<td><strong>" + esc(row.fullName) + "</strong></td>" +
          "<td>" + esc(row.email) + "</td>" +
          "<td>" + row.totalSub + "</td>" +
          "<td>" + row.gradedSub + "</td>" +
          "<td><strong>" + row.avgText + "</strong></td>" +
          "<td>" + row.badgeHtml + "</td>" +
        "</tr>"
      );
    }).join("");
  }

  function exportCsv() {
    if (latestStudentRows.length === 0) {
      window.CalculusShell.showToast("Không có dữ liệu để xuất CSV.");
      return;
    }
    const header = ["Ho va ten", "Email", "So bai nop", "Da cham", "Diem TB", "Danh gia"];
    const lines = [header.join(",")].concat(
      latestStudentRows.map(function (r) {
        return [
          '"' + String(r.fullName || "").replace(/"/g, '""') + '"',
          '"' + String(r.email || "").replace(/"/g, '""') + '"',
          r.totalSub,
          r.gradedSub,
          r.avgText,
          '"' + r.evalText + '"'
        ].join(",");
      })
    );
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "calculuslab-class-stats.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    window.CalculusShell.showToast("Đã xuất file báo cáo CSV!");
  }

  async function loadPageData(options) {
    const banner = getEl("lecturerApiStatus");
    if (window.CalculusApi.getForcedState() === "loading") {
      window.CalculusLecturer.setStatusBanner(banner, "loading", "Đang tổng hợp thống kê lớp học...");
    }

    try {
      db = await window.CalculusApi.loadDatabase(options);
      if (!db || (!Array.isArray(db.users) || db.users.length === 0)) {
        window.CalculusLecturer.setStatusBanner(banner, "empty", "Chưa có dữ liệu lớp học để thống kê.", function () {
          loadPageData({ forceRefresh: true, ignoreForcedState: true });
        });
      } else {
        window.CalculusLecturer.setStatusBanner(banner, null);
      }
      populateCourseFilter();
      renderStats();
    } catch (err) {
      window.CalculusLecturer.setStatusBanner(banner, "error", err && err.message ? err.message : "Lỗi tải dữ liệu.", function () {
        loadPageData({ forceRefresh: true, ignoreForcedState: true });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    window.CalculusShell.initShell();
    getEl("statsCourseFilter").addEventListener("change", renderStats);
    getEl("exportStatsCsvBtn").addEventListener("click", exportCsv);
    window.CalculusLecturer.bindResetDbButton(getEl("resetMockDbBtn"), function (freshDb) {
      db = freshDb;
      populateCourseFilter();
      renderStats();
    });
    loadPageData();
  });
})();
