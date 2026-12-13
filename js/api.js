/* ==========================================================================
   CalculusLab — Mock API Data Client (JSON Server + LocalStorage Fallback)
   Supports:
     - 8+ Calculus 1-2 entities: courses, chapters, lessons, assignments,
       exams, questions, submissions, users (+ flashcards, enrollments, galleryGraphs)
     - Standardized CRUD: getAll, getById, create, update, remove
     - Full DB helpers: loadDatabase, saveDatabase, resetDatabase, getMode
     - Forced UI states via URL query: ?state=loading | ?state=empty | ?state=error
   ========================================================================== */

(function (global) {
  "use strict";

  const STORAGE_KEY = "calculuslab_mock_db_v2";
  const DEFAULT_JSON_SERVER_URL = global.CALCULUS_API_BASE || "http://localhost:3000";
  const PROBE_TIMEOUT_MS = 1000;

  const COLLECTIONS = [
    "courses",
    "chapters",
    "lessons",
    "assignments",
    "exams",
    "questions",
    "submissions",
    "users",
    "flashcards",
    "enrollments",
    "galleryGraphs"
  ];

  let activeMode = "local-storage";
  let jsonServerAvailable = null;

  function resolveDbPath() {
    const inPagesDir = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
    return inPagesDir ? "../db.json" : "./db.json";
  }

  function getForcedState() {
    const params = new URLSearchParams(window.location.search);
    return params.get("state");
  }

  function createEmptyDatabase() {
    return {
      siteStats: null,
      courses: [],
      chapters: [],
      lessons: [],
      assignments: [],
      exams: [],
      questions: [],
      submissions: [],
      users: [],
      flashcards: [],
      enrollments: [],
      galleryGraphs: []
    };
  }

  async function handleForcedState(options = {}) {
    const forcedState = options.ignoreForcedState ? null : getForcedState();

    if (forcedState === "loading") {
      await new Promise(function (resolve) { setTimeout(resolve, 60000); });
    }
    if (forcedState === "error") {
      throw new Error("Không thể kết nối dữ liệu Mock API (chế độ kiểm thử trạng thái lỗi).");
    }
    if (forcedState === "empty") {
      return createEmptyDatabase();
    }
    return null;
  }

  async function fetchWithTimeout(url, fetchOptions = {}, timeoutMs = PROBE_TIMEOUT_MS) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;
    try {
      const opts = Object.assign({}, fetchOptions);
      if (controller) opts.signal = controller.signal;
      return await fetch(url, opts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function probeJsonServer(forceProbe = false) {
    if (!forceProbe && jsonServerAvailable !== null) {
      return jsonServerAvailable;
    }
    if (window.location.protocol === "file:") {
      jsonServerAvailable = false;
      activeMode = "local-storage";
      return false;
    }
    try {
      const res = await fetchWithTimeout(DEFAULT_JSON_SERVER_URL + "/courses?_limit=1", {
        cache: "no-store"
      }, PROBE_TIMEOUT_MS);
      jsonServerAvailable = res.ok;
      activeMode = res.ok ? "json-server" : "local-storage";
      return res.ok;
    } catch (_err) {
      jsonServerAvailable = false;
      activeMode = "local-storage";
      return false;
    }
  }

  function readLocalCache() {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch (_err) {
      return null;
    }
  }

  function saveDatabase(nextDb) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDb));
    } catch (_err) {
      /* Ignore storage quota error */
    }
    return nextDb;
  }

  async function fetchFromJsonServer() {
    const baseDb = createEmptyDatabase();
    const results = await Promise.all(
      COLLECTIONS.map(async function (col) {
        const res = await fetchWithTimeout(DEFAULT_JSON_SERVER_URL + "/" + col, { cache: "no-store" }, 2500);
        if (!res.ok) throw new Error("JSON Server HTTP " + res.status);
        return [col, await res.json()];
      })
    );
    results.forEach(function (pair) {
      baseDb[pair[0]] = Array.isArray(pair[1]) ? pair[1] : [];
    });

    try {
      const metaRes = await fetchWithTimeout(resolveDbPath(), { cache: "no-store" }, 1500);
      if (metaRes.ok) {
        const staticJson = await metaRes.json();
        if (staticJson && staticJson.siteStats) baseDb.siteStats = staticJson.siteStats;
        if (staticJson && staticJson.studentProgress) baseDb.studentProgress = staticJson.studentProgress;
      }
    } catch (_e) {
      /* Optional static metadata */
    }

    return baseDb;
  }

  async function loadDatabase(options = {}) {
    const forcedResult = await handleForcedState(options);
    if (forcedResult) return forcedResult;

    if (!options.forceRefresh) {
      const cached = readLocalCache();
      if (cached) return cached;
    }

    const hasJsonServer = await probeJsonServer(Boolean(options.forceRefresh));
    if (hasJsonServer) {
      try {
        const remoteDb = await fetchFromJsonServer();
        saveDatabase(remoteDb);
        return remoteDb;
      } catch (_err) {
        activeMode = "local-storage";
      }
    }

    const response = await fetch(resolveDbPath(), { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Không thể tải tệp db.json (HTTP " + response.status + ").");
    }

    const data = await response.json();
    saveDatabase(data);
    return data;
  }

  async function resetDatabase() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_err) {
      /* Ignore */
    }
    return loadDatabase({ forceRefresh: true, ignoreForcedState: true });
  }

  function matchesFilter(item, query) {
    if (!query || typeof query !== "object") return true;
    return Object.keys(query).every(function (key) {
      const expected = query[key];
      if (expected === undefined || expected === null || expected === "" || expected === "all") {
        return true;
      }
      return String(item[key]) === String(expected);
    });
  }

  function nextNumericId(list) {
    if (!Array.isArray(list) || list.length === 0) return 1;
    return list.reduce(function (max, item) {
      const n = Number(item && item.id) || 0;
      return n > max ? n : max;
    }, 0) + 1;
  }

  /* ========================================================================
     Standardized CRUD Operations (getAll, getById, create, update, remove)
     ======================================================================== */

  async function getAll(resource, query = {}, options = {}) {
    const forced = await handleForcedState(options);
    if (forced) {
      return Array.isArray(forced[resource]) ? forced[resource] : [];
    }

    if (await probeJsonServer()) {
      try {
        const params = new URLSearchParams();
        Object.keys(query || {}).forEach(function (k) {
          if (query[k] !== undefined && query[k] !== null && query[k] !== "" && query[k] !== "all") {
            params.set(k, String(query[k]));
          }
        });
        const qs = params.toString();
        const url = DEFAULT_JSON_SERVER_URL + "/" + resource + (qs ? "?" + qs : "");
        const res = await fetchWithTimeout(url, { cache: "no-store" }, 2000);
        if (res.ok) {
          return await res.json();
        }
      } catch (_err) {
        /* Fallback to LocalStorage */
      }
    }

    const db = await loadDatabase(options);
    const list = Array.isArray(db && db[resource]) ? db[resource] : [];
    return list.filter(function (item) { return matchesFilter(item, query); });
  }

  async function getById(resource, id, options = {}) {
    const list = await getAll(resource, {}, options);
    return list.find(function (item) { return String(item.id) === String(id); }) || null;
  }

  async function create(resource, payload) {
    const db = await loadDatabase({ ignoreForcedState: true });
    if (!Array.isArray(db[resource])) db[resource] = [];

    const record = Object.assign({}, payload);
    if (record.id === undefined || record.id === null || record.id === "") {
      record.id = nextNumericId(db[resource]);
    }

    if (await probeJsonServer()) {
      try {
        const res = await fetchWithTimeout(DEFAULT_JSON_SERVER_URL + "/" + resource, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record)
        }, 2000);
        if (res.ok) {
          const created = await res.json();
          db[resource].push(created);
          saveDatabase(db);
          return created;
        }
      } catch (_err) {
        /* Fallback to LocalStorage */
      }
    }

    db[resource].push(record);
    saveDatabase(db);
    return record;
  }

  async function update(resource, id, patch) {
    const db = await loadDatabase({ ignoreForcedState: true });
    if (!Array.isArray(db[resource])) db[resource] = [];

    const idx = db[resource].findIndex(function (item) { return String(item.id) === String(id); });
    const updatedRecord = idx >= 0
      ? Object.assign({}, db[resource][idx], patch, { id: db[resource][idx].id })
      : Object.assign({}, patch, { id: id });

    if (await probeJsonServer()) {
      try {
        const res = await fetchWithTimeout(DEFAULT_JSON_SERVER_URL + "/" + resource + "/" + id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch)
        }, 2000);
        if (res.ok) {
          const remoteUpdated = await res.json();
          if (idx >= 0) db[resource][idx] = remoteUpdated;
          else db[resource].push(remoteUpdated);
          saveDatabase(db);
          return remoteUpdated;
        }
      } catch (_err) {
        /* Fallback to LocalStorage */
      }
    }

    if (idx >= 0) db[resource][idx] = updatedRecord;
    else db[resource].push(updatedRecord);
    saveDatabase(db);
    return updatedRecord;
  }

  async function remove(resource, id) {
    const db = await loadDatabase({ ignoreForcedState: true });
    if (!Array.isArray(db[resource])) db[resource] = [];

    if (await probeJsonServer()) {
      try {
        await fetchWithTimeout(DEFAULT_JSON_SERVER_URL + "/" + resource + "/" + id, {
          method: "DELETE"
        }, 2000);
      } catch (_err) {
        /* Fallback to LocalStorage */
      }
    }

    db[resource] = db[resource].filter(function (item) { return String(item.id) !== String(id); });
    saveDatabase(db);
    return true;
  }

  global.CalculusApi = {
    COLLECTIONS,
    loadDatabase,
    saveDatabase,
    resetDatabase,
    getForcedState,
    getMode: function () { return activeMode; },
    getAll,
    getById,
    create,
    update,
    remove
  };
})(window);
