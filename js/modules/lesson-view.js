(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    window.CalculusShell.initShell();

    const params = new URLSearchParams(window.location.search);
    const initialFunc = params.get("func") || "cubic";

    const selectEl = document.getElementById("lessonFuncSelect");
    if (selectEl && window.CalculusGraphEngine.FUNCTIONS[initialFunc]) {
      selectEl.value = initialFunc;
    }

    const graph = window.CalculusGraphEngine.createGraph(document.getElementById("lessonGraphCanvas"), {
      width: 612,
      height: 320,
      funcKey: initialFunc,
      enableTooltip: true,
      onUpdate: function (info) {
        document.getElementById("lessonFormulaLabel").textContent = info.label;
        document.getElementById("metricSlope").textContent = info.slope.toFixed(3);
        document.getElementById("metricRiemann").textContent = info.riemannSum.toFixed(3);
        document.getElementById("valX0").textContent = info.x0.toFixed(2);
        document.getElementById("sliderX0").value = String(info.x0);
      }
    });

    function syncFromSliders() {
      const a = Number(document.getElementById("sliderA").value);
      const b = Math.max(a + 0.1, Number(document.getElementById("sliderB").value));
      const dx = Number(document.getElementById("sliderDx").value);
      const x0 = Number(document.getElementById("sliderX0").value);
      document.getElementById("valA").textContent = a.toFixed(2);
      document.getElementById("valB").textContent = b.toFixed(2);
      document.getElementById("valDx").textContent = dx.toFixed(2);
      graph.setParams({ riemannA: a, riemannB: b, dx: dx, x0: x0 });
    }

    ["sliderX0", "sliderA", "sliderB", "sliderDx"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", syncFromSliders);
    });

    selectEl.addEventListener("change", function (e) {
      graph.setParams({ funcKey: e.target.value });
    });

    const doneBtn = document.getElementById("markLessonDoneBtn");
    doneBtn.addEventListener("click", function () {
      localStorage.setItem("calculuslab_lesson_done_" + selectEl.value, "true");
      doneBtn.textContent = "✓ Đã hoàn thành bài học";
      window.CalculusShell.showToast("Đã lưu trạng thái hoàn thành bài giảng!");
    });
  });
})();
