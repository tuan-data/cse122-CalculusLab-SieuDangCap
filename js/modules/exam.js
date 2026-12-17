(function () {
  "use strict";

  let currentDb = null;
  let exam = null;
  let qIdx = 0;
  const answers = {};
  let remainingSec = 900;
  let timerId = null;
  let submitted = false;

  function renderDots() {
    const grid = document.getElementById("examDotsGrid");
    if (!exam || !grid) return;
    grid.innerHTML = exam.questions.map(function (q, i) {
      const cls = ["exam-dot"];
      if (answers[q.id]) cls.push("is-answered");
      if (i === qIdx) cls.push("is-current");
      return '<button type="button" class="' + cls.join(" ") + '" data-dot="' + i + '">' + (i + 1) + "</button>";
    }).join("");
  }

  function renderQuestion() {
    if (!exam || !exam.questions[qIdx]) return;
    const q = exam.questions[qIdx];
    document.getElementById("examQNumberPill").textContent = "Câu " + (qIdx + 1) + " / " + exam.questions.length;
    document.getElementById("examQText").textContent = q.content;

    const list = document.getElementById("examOptionsList");
    list.innerHTML = q.options.map(function (opt) {
      const checked = answers[q.id] === opt ? "checked" : "";
      return (
        '<label class="exam-option">' +
        '  <input type="radio" name="examOpt" value="' + window.CalculusShell.escapeHtml(opt) + '" ' + checked + (submitted ? " disabled" : "") + " />" +
        "  <span>" + window.CalculusShell.escapeHtml(opt) + "</span>" +
        "</label>"
      );
    }).join("");

    list.querySelectorAll('input[name="examOpt"]').forEach(function (radio) {
      radio.addEventListener("change", function (e) {
        answers[q.id] = e.target.value;
        renderDots();
      });
    });

    renderDots();
  }

  function submitExam() {
    if (submitted || !exam) return;
    submitted = true;
    clearInterval(timerId);

    let correct = 0;
    exam.questions.forEach(function (q) {
      if (answers[q.id] === q.answer) correct += 1;
    });
    const score = Math.round((correct / exam.questions.length) * 100) / 10;

    if (currentDb) {
      if (!Array.isArray(currentDb.submissions)) currentDb.submissions = [];
      currentDb.submissions.unshift({
        id: Date.now(),
        studentId: 10,
        assignmentId: exam.id,
        title: exam.title,
        score: score,
        feedback: "Đúng " + correct + "/" + exam.questions.length + " câu (Chấm tự động).",
        status: "graded",
        submittedAt: new Date().toISOString()
      });
      window.CalculusApi.saveDatabase(currentDb);
    }

    document.getElementById("examResultBox").hidden = false;
    document.getElementById("examScoreText").textContent = "Kết quả: " + score + " / 10 (" + correct + "/" + exam.questions.length + " câu đúng)";
    window.CalculusShell.showToast("Đã nộp bài thi! Điểm của bạn: " + score + "/10");
    renderQuestion();
  }

  async function init() {
    window.CalculusShell.initShell();
    currentDb = await window.CalculusApi.loadDatabase();
    exam = Array.isArray(currentDb && currentDb.exams) ? currentDb.exams[0] : null;
    if (!exam) return;

    document.getElementById("examTitleHeader").textContent = exam.title;
    remainingSec = exam.durationSec || 900;

    timerId = setInterval(function () {
      if (remainingSec <= 0) {
        submitExam();
        return;
      }
      remainingSec -= 1;
      const m = String(Math.floor(remainingSec / 60)).padStart(2, "0");
      const s = String(remainingSec % 60).padStart(2, "0");
      document.getElementById("examTimerBadge").textContent = "⏱ " + m + ":" + s;
    }, 1000);

    document.getElementById("examDotsGrid").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-dot]");
      if (!btn) return;
      qIdx = Number(btn.getAttribute("data-dot"));
      renderQuestion();
    });

    document.getElementById("examPrevBtn").addEventListener("click", function () {
      if (qIdx > 0) { qIdx -= 1; renderQuestion(); }
    });
    document.getElementById("examNextBtn").addEventListener("click", function () {
      if (qIdx < exam.questions.length - 1) { qIdx += 1; renderQuestion(); }
    });
    document.getElementById("submitExamBtn").addEventListener("click", submitExam);

    renderQuestion();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
