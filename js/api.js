/* ==========================================================================
   CalculusLab — Mock API Data Client (JSON Server / db.json + LocalStorage)
   Supports forced UI states via URL query: ?state=loading | ?state=empty | ?state=error
   ========================================================================== */

(function (global) {
  "use strict";

  const STORAGE_KEY = "calculuslab_mock_db_v2";

  function resolveDbPath() {
    const inPagesDir = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
    return inPagesDir ? "../db.json" : "./db.json";
  }

  function getForcedState() {
    const params = new URLSearchParams(window.location.search);
    return params.get("state");
  }

  async function loadDatabase(options = {}) {
    const forcedState = options.ignoreForcedState ? null : getForcedState();

    if (forcedState === "loading") {
      await new Promise((resolve) => setTimeout(resolve, 60000));
    }

    if (forcedState === "error") {
      throw new Error("Không thể kết nối dữ liệu Mock API (chế độ kiểm thử trạng thái lỗi).");
    }

    if (forcedState === "empty") {
      return {
        siteStats: null,
        courses: [],
        chapters: [],
        lessons: [],
        assignments: [],
        questions: [],
        flashcards: [],
        submissions: [],
        users: []
      };
    }

    if (!options.forceRefresh) {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (_err) {
        /* Fallback to network fetch if localStorage is unavailable */
      }
    }

    const response = await fetch(resolveDbPath(), { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Không thể tải tệp db.json (HTTP " + response.status + ").");
    }

    const data = await response.json();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      /* Ignore quota errors */
    }
    return data;
  }

  function saveDatabase(nextDb) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDb));
    } catch (_err) {
      /* Ignore storage quota error */
    }
    return nextDb;
  }

  global.CalculusApi = {
    loadDatabase,
    saveDatabase,
    getForcedState
  };
})(window);
