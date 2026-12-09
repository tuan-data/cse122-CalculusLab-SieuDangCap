/* ==========================================================================
   CalculusLab — Guest Home Page Controller (index.html)
   Handles: Mobile navigation toggle, interactive graph simulation, Mock API stats & UI states
   ========================================================================== */

(function () {
  "use strict";

  function initMobileMenu() {
    const toggleBtn = document.getElementById("mobileMenuToggle");
    const primaryNav = document.getElementById("guestPrimaryNav");
    const headerActions = document.getElementById("guestHeaderActions");
    if (!toggleBtn || !primaryNav) return;

    toggleBtn.addEventListener("click", function () {
      const isOpen = toggleBtn.getAttribute("aria-expanded") === "true";
      const nextState = !isOpen;
      toggleBtn.setAttribute("aria-expanded", String(nextState));
      primaryNav.classList.toggle("is-open", nextState);
      if (headerActions) {
        headerActions.classList.toggle("is-open", nextState);
      }
    });
  }

  function initHeroInteractivePreview() {
    const toggleBtn = document.getElementById("toggleInteractiveBtn");
    const staticSvg = document.getElementById("heroStaticSvg");
    const canvas = document.getElementById("heroInteractiveCanvas");
    const controls = document.getElementById("heroSliderControls");
    const rangeInput = document.getElementById("x0Range");
    const x0Text = document.getElementById("x0ValueText");
    const slopeText = document.getElementById("slopeValueText");

    if (!toggleBtn || !staticSvg || !canvas || !controls || !window.CalculusGraphEngine) {
      return;
    }

    toggleBtn.hidden = false;
    rangeInput.min = "-1.2";
    rangeInput.max = "2.6";
    rangeInput.value = "1.05";

    let graphInstance = null;
    let isLiveMode = false;

    function updateReadout(payload) {
      if (x0Text) x0Text.textContent = payload.x0.toFixed(2);
      if (slopeText) {
        const signSlope = payload.slope >= 0 ? payload.slope.toFixed(2) : "−" + Math.abs(payload.slope).toFixed(2);
        slopeText.textContent = "f′(x₀) = " + signSlope;
      }
      if (rangeInput && Math.abs(Number(rangeInput.value) - payload.x0) > 0.01) {
        rangeInput.value = String(payload.x0);
      }
    }

    function activateLiveGraph() {
      isLiveMode = true;
      staticSvg.hidden = true;
      canvas.hidden = false;
      controls.hidden = false;
      toggleBtn.textContent = "Xem bản vẽ gốc";

      if (!graphInstance) {
        graphInstance = window.CalculusGraphEngine.createHeroGraph(canvas, {
          initialX0: Number(rangeInput.value),
          onUpdate: updateReadout
        });
      } else {
        graphInstance.render();
      }
    }

    function showStaticPreview() {
      isLiveMode = false;
      canvas.hidden = true;
      controls.hidden = true;
      staticSvg.hidden = false;
      toggleBtn.textContent = "Mô phỏng trực tiếp";
    }

    toggleBtn.addEventListener("click", function () {
      if (isLiveMode) showStaticPreview();
      else activateLiveGraph();
    });

    /* Clicking directly on the static SVG preview also launches interactive Canvas */
    staticSvg.style.cursor = "pointer";
    staticSvg.title = "Nhấn để kéo thử thanh trượt tiếp tuyến trực tiếp";
    staticSvg.addEventListener("click", activateLiveGraph);

    rangeInput.addEventListener("input", function (evt) {
      if (graphInstance) {
        graphInstance.setX0(Number(evt.target.value));
      }
    });
  }

  async function initHomeMockData(options = {}) {
    const statusBanner = document.getElementById("homeApiStatus");
    const lessonStat = document.getElementById("lessonCountStat");
    const solutionStat = document.getElementById("solutionCountStat");
    if (!window.CalculusApi || !statusBanner) return;

    const forcedState = window.CalculusApi.getForcedState();
    if (forcedState === "loading") {
      statusBanner.hidden = false;
      statusBanner.className = "api-status-banner is-loading";
      statusBanner.textContent = "Đang tải dữ liệu học liệu Giải tích từ Mock API (db.json)...";
    }

    try {
      const db = await window.CalculusApi.loadDatabase(options);

      if (!db || (!db.siteStats && (!db.lessons || db.lessons.length === 0))) {
        statusBanner.hidden = false;
        statusBanner.className = "api-status-banner";
        statusBanner.innerHTML =
          "<span>Chưa có dữ liệu thống kê học liệu trong kho lưu trữ.</span>" +
          '<button type="button" class="status-retry-btn" id="resetMockStateBtn">Tải dữ liệu mẫu</button>';
        const resetBtn = document.getElementById("resetMockStateBtn");
        if (resetBtn) {
          resetBtn.addEventListener("click", function () {
            initHomeMockData({ forceRefresh: true, ignoreForcedState: true });
          });
        }
        return;
      }

      statusBanner.hidden = true;
      if (db.siteStats) {
        if (lessonStat && db.siteStats.interactiveLessonsLabel) {
          lessonStat.textContent = db.siteStats.interactiveLessonsLabel;
        }
        if (solutionStat && db.siteStats.stepByStepSolutionsLabel) {
          solutionStat.textContent = db.siteStats.stepByStepSolutionsLabel;
        }
      }
    } catch (err) {
      statusBanner.hidden = false;
      statusBanner.className = "api-status-banner is-error";
      statusBanner.innerHTML =
        "<span>" +
        (err && err.message ? err.message : "Không thể tải dữ liệu db.json.") +
        "</span>" +
        '<button type="button" class="status-retry-btn" id="retryMockApiBtn">Thử tải lại</button>';
      const retryBtn = document.getElementById("retryMockApiBtn");
      if (retryBtn) {
        retryBtn.addEventListener("click", function () {
          initHomeMockData({ forceRefresh: true, ignoreForcedState: true });
        });
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initMobileMenu();
    initHeroInteractivePreview();
    initHomeMockData();
  });
})();
