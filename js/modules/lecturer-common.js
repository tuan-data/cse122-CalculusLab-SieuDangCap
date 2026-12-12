/* ==========================================================================
   CalculusLab — Shared Lecturer Utilities
   Provides: Safe KaTeX rendering with offline fallback, Mock DB Reset,
             Forced UI state banner (?state=loading|empty|error), and ID helper.
   ========================================================================== */
(function (global) {
  "use strict";

  /**
   * Renders text containing $...$ or $$...$$ with KaTeX if available,
   * falling back safely to plain text when offline or on syntax error.
   */
  function renderMathSafe(containerEl, rawText) {
    if (!containerEl) return;
    const text = String(rawText || "");
    containerEl.textContent = text;

    if (!text.trim()) return;
    if (typeof global.renderMathInElement === "function") {
      try {
        global.renderMathInElement(containerEl, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch (_err) {
        containerEl.textContent = text;
      }
    }
  }

  /**
   * Renders Loading / Empty / Error status banner inside #lecturerApiStatus.
   */
  function setStatusBanner(bannerEl, kind, message, onRetry) {
    if (!bannerEl) return;
    if (!kind) {
      bannerEl.hidden = true;
      bannerEl.innerHTML = "";
      return;
    }
    bannerEl.hidden = false;
    bannerEl.className = "api-status-banner" +
      (kind === "loading" ? " is-loading" : kind === "error" ? " is-error" : "");

    const esc = global.CalculusShell ? global.CalculusShell.escapeHtml : function (s) { return String(s || ""); };
    let html = "<span>" + esc(message) + "</span>";
    if (typeof onRetry === "function") {
      const label = kind === "error" ? "Thử tải lại" : "Khôi phục dữ liệu mẫu";
      html += '<button type="button" class="status-retry-btn" data-banner-retry="true">' + label + "</button>";
    }
    bannerEl.innerHTML = html;

    const btn = bannerEl.querySelector("[data-banner-retry]");
    if (btn && typeof onRetry === "function") {
      btn.addEventListener("click", onRetry);
    }
  }

  /**
   * Wires up a "Khôi phục dữ liệu mẫu" button to reload db.json into localStorage.
   */
  function bindResetDbButton(buttonEl, onReloaded) {
    if (!buttonEl || !global.CalculusApi) return;
    buttonEl.addEventListener("click", async function () {
      try {
        const freshDb = await global.CalculusApi.loadDatabase({
          forceRefresh: true,
          ignoreForcedState: true
        });
        if (global.CalculusShell) {
          global.CalculusShell.showToast("Đã khôi phục dữ liệu mẫu từ db.json!");
        }
        if (typeof onReloaded === "function") {
          onReloaded(freshDb);
        }
      } catch (err) {
        if (global.CalculusShell) {
          global.CalculusShell.showToast(err && err.message ? err.message : "Không thể nạp lại db.json.");
        }
      }
    });
  }

  function nextId(items) {
    if (!Array.isArray(items) || items.length === 0) return 1;
    return items.reduce(function (max, item) {
      const id = Number(item && item.id) || 0;
      return id > max ? id : max;
    }, 0) + 1;
  }

  global.CalculusLecturer = {
    renderMathSafe,
    setStatusBanner,
    bindResetDbButton,
    nextId
  };
})(window);
