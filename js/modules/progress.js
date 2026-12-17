(function () {
  "use strict";

  async function init() {
    window.CalculusShell.initShell();
    const db = await window.CalculusApi.loadDatabase();

    const prog = db && db.studentProgress;
    if (prog) {
      document.getElementById("progEstScore").textContent = prog.estimatedScore + " / 10";
      document.getElementById("progAccuracy").textContent = prog.accuracyPercent + "%";
      document.getElementById("progXp").textContent = Number(prog.xp || 0).toLocaleString("vi-VN") + " XP";

      const chList = document.getElementById("progChaptersList");
      chList.innerHTML = (prog.chapters || []).map(function (ch) {
        return (
          "<div>" +
          '  <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:6px;">' +
          "    <span>" + window.CalculusShell.escapeHtml(ch.title) + "</span>" +
          "    <span>" + ch.percent + "%</span>" +
          "  </div>" +
          '  <div class="course-progress-track"><div class="course-progress-fill fill-terracotta" style="width:' + ch.percent + '%"></div></div>' +
          "</div>"
        );
      }).join("");
    }

    const subs = Array.isArray(db && db.submissions) ? db.submissions : [];
    const tbody = document.getElementById("progSubmissionsBody");
    if (subs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" style="color:var(--color-stone-500);">Chưa có bài nộp nào.</td></tr>';
      return;
    }

    tbody.innerHTML = subs.map(function (s) {
      return (
        "<tr>" +
        "  <td>" + window.CalculusShell.escapeHtml(s.title || ("Bài tập #" + s.assignmentId)) + "</td>" +
        "  <td><strong>" + (s.score !== undefined ? s.score : "—") + "</strong></td>" +
        '  <td><span class="course-pill pill-emerald">' + (s.status === "graded" ? "Đã chấm" : "Chờ chấm") + "</span></td>" +
        "</tr>"
      );
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
