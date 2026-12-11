(function () {
  "use strict";

  let allGraphs = [];
  let activeCategory = "all";
  let keyword = "";

  function renderGallery() {
    const grid = document.getElementById("galleryGrid");
    const status = document.getElementById("galleryApiStatus");
    if (!grid || !status) return;

    const kw = keyword.trim().toLowerCase();
    const filtered = allGraphs.filter(function (g) {
      const matchCat = activeCategory === "all" || g.category === activeCategory;
      if (!matchCat) return false;
      if (!kw) return true;
      return ((g.title || "") + " " + (g.formula || "") + " " + (g.category || "")).toLowerCase().includes(kw);
    });

    if (filtered.length === 0) {
      grid.innerHTML = "";
      status.hidden = false;
      status.className = "api-status-banner";
      status.innerHTML = '<span>Không tìm thấy đồ thị phù hợp.</span><button type="button" class="status-retry-btn" id="resetGalBtn">Đặt lại</button>';
      document.getElementById("resetGalBtn").addEventListener("click", function () {
        activeCategory = "all";
        keyword = "";
        document.getElementById("gallerySearchInput").value = "";
        renderGallery();
      });
      return;
    }

    status.hidden = true;
    grid.innerHTML = filtered.map(function (g) {
      return (
        '<article class="gallery-card">' +
        '  <div class="gallery-plot-box"><canvas id="galCanvas_' + g.id + '" width="332" height="160"></canvas></div>' +
        '  <div class="course-pill pill-terracotta">' + window.CalculusShell.escapeHtml(g.category) + '</div>' +
        '  <h2 class="gallery-card-title">' + window.CalculusShell.escapeHtml(g.title) + '</h2>' +
        '  <p class="course-meta" style="margin:0">' + window.CalculusShell.escapeHtml(g.formula) + '</p>' +
        '  <div class="gallery-card-footer">' +
        '    <button type="button" class="btn btn-course-syllabus" data-zoom-id="' + g.id + '">Phóng to</button>' +
        '    <a href="lesson-view.html?func=' + encodeURIComponent(g.funcKey) + '" class="btn btn-course-primary">Mô phỏng →</a>' +
        '  </div>' +
        '</article>'
      );
    }).join("");

    filtered.forEach(function (g) {
      const cv = document.getElementById("galCanvas_" + g.id);
      if (cv && window.CalculusGraphEngine) {
        window.CalculusGraphEngine.createGraph(cv, {
          width: 332,
          height: 160,
          funcKey: g.funcKey,
          enableTooltip: true
        });
      }
    });
  }

  function initZoomModal() {
    const modal = document.getElementById("graphZoomModal");
    const grid = document.getElementById("galleryGrid");
    const closeBtn = document.getElementById("closeZoomModalBtn");
    if (!modal || !grid) return;

    grid.addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-zoom-id]");
      if (!btn) return;
      const g = allGraphs.find(function (item) { return String(item.id) === btn.getAttribute("data-zoom-id"); });
      if (!g) return;
      document.getElementById("zoomModalCat").textContent = g.category;
      document.getElementById("zoomModalTitle").textContent = g.title + " — " + g.formula;
      document.getElementById("zoomModalDesc").textContent = g.description || "";
      modal.hidden = false;
      window.CalculusGraphEngine.createGraph(document.getElementById("zoomModalCanvas"), {
        width: 612,
        height: 296,
        funcKey: g.funcKey,
        enableTooltip: true
      });
    });

    if (closeBtn) closeBtn.addEventListener("click", function () { modal.hidden = true; });
    modal.addEventListener("click", function (evt) { if (evt.target === modal) modal.hidden = true; });
  }

  async function init() {
    window.CalculusShell.initShell();
    initZoomModal();

    document.getElementById("gallerySearchInput").addEventListener("input", function (e) {
      keyword = e.target.value || "";
      renderGallery();
    });

    document.querySelectorAll("#galleryCategoryFilters .filter-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCategory = btn.getAttribute("data-cat") || "all";
        document.querySelectorAll("#galleryCategoryFilters .filter-chip").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderGallery();
      });
    });

    const db = await window.CalculusApi.loadDatabase();
    allGraphs = Array.isArray(db && db.galleryGraphs) ? db.galleryGraphs : [];
    renderGallery();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
