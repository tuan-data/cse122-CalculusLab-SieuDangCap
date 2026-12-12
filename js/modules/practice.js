(function () {
  "use strict";

  let questions = [];
  let currentQIndex = 0;
  let currentStepIndex = 0;

  function renderQuestion() {
    const q = questions[currentQIndex];
    if (!q) return;

    document.getElementById("practiceDifficultyBadge").textContent =
      q.difficulty === "trung_binh" ? "Trung bình" : "Cơ bản";
    document.getElementById("practiceQuestionText").textContent = q.content;
    document.getElementById("practiceAnswerInput").value = "";
    document.getElementById("practiceAnswerErr").hidden = true;
    document.getElementById("practiceAnswerInput").classList.remove("is-invalid");

    currentStepIndex = 0;
    renderSteps();

    document.querySelectorAll("#practiceQuestionTabs .filter-chip").forEach(function (btn, idx) {
      btn.classList.toggle("active", idx === currentQIndex);
    });
  }

  function renderSteps() {
    const q = questions[currentQIndex];
    const list = document.getElementById("practiceStepList");
    const counter = document.getElementById("stepCounterPill");
    if (!q || !list) return;

    const steps = Array.isArray(q.steps) ? q.steps : [];
    counter.textContent = "Bước " + (currentStepIndex + 1) + " / " + Math.max(1, steps.length);

    list.innerHTML = steps.map(function (s, idx) {
      return '<li class="step-item ' + (idx === currentStepIndex ? "is-active" : "") + '">' +
        window.CalculusShell.escapeHtml(s) + "</li>";
    }).join("");

    document.getElementById("prevStepBtn").disabled = currentStepIndex <= 0;
    document.getElementById("nextStepBtn").disabled = currentStepIndex >= steps.length - 1;
  }

  async function init() {
    window.CalculusShell.initShell();
    const db = await window.CalculusApi.loadDatabase();
    questions = Array.isArray(db && db.questions) ? db.questions : [];

    const tabs = document.getElementById("practiceQuestionTabs");
    tabs.innerHTML = questions.map(function (_q, idx) {
      return '<button type="button" class="filter-chip ' + (idx === 0 ? "active" : "") + '" data-q="' + idx + '">Bài ' + (idx + 1) + "</button>";
    }).join("");

    tabs.addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-q]");
      if (!btn) return;
      currentQIndex = Number(btn.getAttribute("data-q"));
      renderQuestion();
    });

    document.getElementById("prevStepBtn").addEventListener("click", function () {
      if (currentStepIndex > 0) {
        currentStepIndex -= 1;
        renderSteps();
      }
    });

    document.getElementById("nextStepBtn").addEventListener("click", function () {
      const steps = (questions[currentQIndex] && questions[currentQIndex].steps) || [];
      if (currentStepIndex < steps.length - 1) {
        currentStepIndex += 1;
        renderSteps();
      }
    });

    document.getElementById("toggleStepsBtn").addEventListener("click", function () {
      currentStepIndex = 0;
      renderSteps();
      window.CalculusShell.showToast("Đang hiển thị lời giải từng bước!");
    });

    document.getElementById("practiceAnswerForm").addEventListener("submit", function (evt) {
      evt.preventDefault();
      const input = document.getElementById("practiceAnswerInput");
      const err = document.getElementById("practiceAnswerErr");
      const val = (input.value || "").trim();

      if (!val) {
        input.classList.add("is-invalid");
        err.textContent = "Vui lòng nhập đáp án trước khi kiểm tra.";
        err.hidden = false;
        return;
      }

      input.classList.remove("is-invalid");
      err.hidden = true;
      const q = questions[currentQIndex];
      if (q && val.toLowerCase() === String(q.answer).toLowerCase()) {
        window.CalculusShell.showToast("Chính xác! Đáp án là " + q.answer + ".");
      } else {
        window.CalculusShell.showToast("Chưa chính xác, bạn hãy bấm Next để xem gợi ý từng bước!");
      }
    });

    renderQuestion();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
