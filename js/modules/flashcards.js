(function () {
  "use strict";

  let cards = [];
  let idx = 0;
  const masteredSet = new Set();

  function renderCard() {
    const c = cards[idx];
    if (!c) return;
    document.getElementById("flashcardBox").classList.remove("is-flipped");
    document.getElementById("fcTopicBadge").textContent = c.topic || "Giải tích";
    document.getElementById("fcFrontText").textContent = c.front;
    document.getElementById("fcBackText").textContent = c.back;
    document.getElementById("fcExampleText").textContent = c.example || "";
    document.getElementById("fcProgressPill").textContent =
      "Thẻ " + (idx + 1) + " / " + cards.length + " · Đã thuộc: " + masteredSet.size;
  }

  async function init() {
    window.CalculusShell.initShell();
    const db = await window.CalculusApi.loadDatabase();
    cards = Array.isArray(db && db.flashcards) ? db.flashcards : [];

    const box = document.getElementById("flashcardBox");
    box.addEventListener("click", function () { box.classList.toggle("is-flipped"); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        box.classList.toggle("is-flipped");
      }
    });

    document.getElementById("fcPrevBtn").addEventListener("click", function () {
      if (cards.length === 0) return;
      idx = (idx - 1 + cards.length) % cards.length;
      renderCard();
    });

    document.getElementById("fcNextBtn").addEventListener("click", function () {
      if (cards.length === 0) return;
      idx = (idx + 1) % cards.length;
      renderCard();
    });

    document.getElementById("fcMasteredBtn").addEventListener("click", function () {
      if (cards[idx]) masteredSet.add(cards[idx].id);
      window.CalculusShell.showToast("Đã đánh dấu thuộc thẻ công thức!");
      idx = (idx + 1) % Math.max(1, cards.length);
      renderCard();
    });

    document.getElementById("fcReviewBtn").addEventListener("click", function () {
      if (cards[idx]) masteredSet.delete(cards[idx].id);
      window.CalculusShell.showToast("Đã đưa vào danh sách ôn lại.");
      idx = (idx + 1) % Math.max(1, cards.length);
      renderCard();
    });

    renderCard();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
