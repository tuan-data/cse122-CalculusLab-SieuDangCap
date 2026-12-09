/* ==========================================================================
   CalculusLab — Interactive Calculus Graph Engine (Canvas 2D)
   Function: f(x) = 0.25x^3 - x + 1.5, Derivative: f'(x) = 0.75x^2 - 1
   Visualizes curve, Riemann sum rectangles [a, b], and moving tangent line at x0
   ========================================================================== */

(function (global) {
  "use strict";

  function evalCubic(x) {
    return 0.25 * x * x * x - x + 1.5;
  }

  function evalCubicDerivative(x) {
    return 0.75 * x * x - 1;
  }

  function createHeroGraph(canvas, options = {}) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");

    const state = {
      xMin: -1.6,
      xMax: 3.4,
      yMin: -0.45,
      yMax: 2.55,
      riemannA: 0.45,
      riemannB: 2.15,
      riemannCount: 4,
      x0: typeof options.initialX0 === "number" ? options.initialX0 : 1.05
    };

    const logicalWidth = 612;
    const logicalHeight = 296;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = logicalWidth + "px";

    const pad = { left: 26, right: 24, top: 20, bottom: 32 };
    const plotW = logicalWidth - pad.left - pad.right;
    const plotH = logicalHeight - pad.top - pad.bottom;

    function toCanvasX(x) {
      return pad.left + ((x - state.xMin) / (state.xMax - state.xMin)) * plotW;
    }

    function toCanvasY(y) {
      return pad.top + ((state.yMax - y) / (state.yMax - state.yMin)) * plotH;
    }

    function toMathX(px) {
      const ratio = (px - pad.left) / plotW;
      return state.xMin + ratio * (state.xMax - state.xMin);
    }

    function render() {
      ctx.save();
      ctx.scale(dpr, dpr);

      /* 1. Soft Stage Background */
      ctx.fillStyle = "#faf6f0";
      ctx.fillRect(0, 0, logicalWidth, logicalHeight);

      /* 2. Subtle Coordinate Grid */
      ctx.strokeStyle = "#efe6da";
      ctx.lineWidth = 1;
      for (let gx = -1; gx <= 3; gx += 1) {
        const cx = toCanvasX(gx);
        ctx.beginPath();
        ctx.moveTo(cx, pad.top);
        ctx.lineTo(cx, logicalHeight - pad.bottom);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 2; gy += 1) {
        const cy = toCanvasY(gy);
        ctx.beginPath();
        ctx.moveTo(pad.left, cy);
        ctx.lineTo(logicalWidth - pad.right, cy);
        ctx.stroke();
      }

      /* 3. X & Y Axes */
      const axisX0 = toCanvasX(0);
      const axisY0 = toCanvasY(0);
      ctx.strokeStyle = "#8c8279";
      ctx.lineWidth = 1.25;

      ctx.beginPath();
      ctx.moveTo(pad.left, axisY0);
      ctx.lineTo(logicalWidth - pad.right, axisY0);
      ctx.moveTo(axisX0, pad.top);
      ctx.lineTo(axisX0, logicalHeight - pad.bottom);
      ctx.stroke();

      /* 4. Riemann Sum Rectangles (Teal Integral #0D9488) */
      const dx = (state.riemannB - state.riemannA) / state.riemannCount;
      for (let i = 0; i < state.riemannCount; i += 1) {
        const xLeft = state.riemannA + i * dx;
        const xMid = xLeft + dx * 0.5;
        const yVal = Math.max(0, evalCubic(xMid));

        const rx = toCanvasX(xLeft);
        const rw = toCanvasX(xLeft + dx) - rx;
        const ry = toCanvasY(yVal);
        const rh = axisY0 - ry;

        ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
        ctx.strokeStyle = "#0d9488";
        ctx.lineWidth = 1.3;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      }

      /* 5. Cubic Function Curve y = 0.25x^3 - x + 1.5 */
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const samples = 180;
      for (let i = 0; i <= samples; i += 1) {
        const x = state.xMin + (i / samples) * (state.xMax - state.xMin);
        const y = evalCubic(x);
        const cx = toCanvasX(x);
        const cy = toCanvasY(y);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      /* 6. Dashed Tangent Line at x0 */
      const y0 = evalCubic(state.x0);
      const slope = evalCubicDerivative(state.x0);
      const span = 1.35;
      const tx1 = state.x0 - span;
      const ty1 = y0 - slope * span;
      const tx2 = state.x0 + span;
      const ty2 = y0 + slope * span;

      ctx.save();
      ctx.strokeStyle = "#c2591f";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(toCanvasX(tx1), toCanvasY(ty1));
      ctx.lineTo(toCanvasX(tx2), toCanvasY(ty2));
      ctx.stroke();
      ctx.restore();

      /* 7. Tangent Point Marker (x0, f(x0)) */
      const px = toCanvasX(state.x0);
      const py = toCanvasY(y0);
      ctx.fillStyle = "#ea580c";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      if (typeof options.onUpdate === "function") {
        options.onUpdate({
          x0: state.x0,
          y0,
          slope
        });
      }
    }

    function setX0(nextX0) {
      const clamped = Math.max(-1.3, Math.min(2.8, Number(nextX0)));
      state.x0 = Math.round(clamped * 100) / 100;
      render();
    }

    /* Pointer drag directly on Canvas */
    let dragging = false;
    function handlePointer(evt) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const localX = ((evt.clientX - rect.left) / rect.width) * logicalWidth;
      setX0(toMathX(localX));
    }

    canvas.addEventListener("pointerdown", function (evt) {
      dragging = true;
      canvas.setPointerCapture(evt.pointerId);
      handlePointer(evt);
    });

    canvas.addEventListener("pointermove", function (evt) {
      if (!dragging) return;
      handlePointer(evt);
    });

    canvas.addEventListener("pointerup", function () {
      dragging = false;
    });

    render();

    return {
      render,
      setX0,
      getState: function () {
        return Object.assign({}, state);
      }
    };
  }

  global.CalculusGraphEngine = {
    evalCubic,
    evalCubicDerivative,
    createHeroGraph
  };
})(window);
