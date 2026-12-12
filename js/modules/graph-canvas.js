/* ==========================================================================
   CalculusLab — Interactive Calculus Graph Engine (Canvas 2D)
   Supports multiple functions, Riemann sum [a, b] with dx, tangent at x0,
   zoom, and hover coordinate tooltip.
   ========================================================================== */

(function (global) {
  "use strict";

  const FUNCTIONS = {
    cubic: {
      label: "f(x) = 0.25x³ − x + 1.5",
      fn: function (x) { return 0.25 * x * x * x - x + 1.5; },
      dfn: function (x) { return 0.75 * x * x - 1; }
    },
    sinc: {
      label: "f(x) = sin(x) / x",
      fn: function (x) { return Math.abs(x) < 1e-4 ? 1 : Math.sin(x) / x; },
      dfn: function (x) {
        if (Math.abs(x) < 1e-4) return 0;
        return (x * Math.cos(x) - Math.sin(x)) / (x * x);
      }
    },
    parabola: {
      label: "f(x) = −0.3x² + x + 1",
      fn: function (x) { return -0.3 * x * x + x + 1; },
      dfn: function (x) { return -0.6 * x + 1; }
    },
    taylor: {
      label: "P₃(x) = 1 + x + x²/2 + x³/6",
      fn: function (x) { return 1 + x + (x * x) / 2 + (x * x * x) / 6; },
      dfn: function (x) { return 1 + x + (x * x) / 2; }
    },
    log: {
      label: "f(x) = ln(x + 1)",
      fn: function (x) { return x > -0.95 ? Math.log(x + 1) : NaN; },
      dfn: function (x) { return x > -0.95 ? 1 / (x + 1) : NaN; }
    },
    quartic: {
      label: "f(x) = 0.15x⁴ − 0.8x² + 1.5",
      fn: function (x) { return 0.15 * Math.pow(x, 4) - 0.8 * x * x + 1.5; },
      dfn: function (x) { return 0.6 * Math.pow(x, 3) - 1.6 * x; }
    }
  };

  function compileCustomFormula(rawExpr) {
    const cleaned = String(rawExpr || "").trim();
    if (!cleaned || !/^[0-9xX+\-*/^().,\sA-Za-z_]+$/.test(cleaned)) {
      return null;
    }
    const jsExpr = cleaned
      .replace(/\^/g, "**")
      .replace(/\bln\s*\(/gi, "Math.log(")
      .replace(/\blog\s*\(/gi, "Math.log10(")
      .replace(/\b(sin|cos|tan|asin|acos|atan|sqrt|abs|exp|floor|ceil|round|pow|min|max)\s*\(/gi, function (_m, fn) {
        return "Math." + fn.toLowerCase() + "(";
      })
      .replace(/\bpi\b/gi, "Math.PI")
      .replace(/\be\b/g, "Math.E")
      .replace(/\bX\b/g, "x");

    try {
      const fn = new Function("x", "\"use strict\"; return (" + jsExpr + ");");
      const testVal = fn(1);
      if (typeof testVal !== "number") return null;
      return {
        label: "f(x) = " + cleaned,
        fn: function (x) {
          try {
            const v = fn(x);
            return Number.isFinite(v) ? v : NaN;
          } catch (_e) {
            return NaN;
          }
        },
        dfn: function (x) {
          const h = 1e-4;
          try {
            const y1 = fn(x + h);
            const y0 = fn(x - h);
            if (!Number.isFinite(y1) || !Number.isFinite(y0)) return NaN;
            return (y1 - y0) / (2 * h);
          } catch (_e) {
            return NaN;
          }
        }
      };
    } catch (_err) {
      return null;
    }
  }

  function evalCubic(x) { return FUNCTIONS.cubic.fn(x); }
  function evalCubicDerivative(x) { return FUNCTIONS.cubic.dfn(x); }

  function createGraph(canvas, options = {}) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");

    const logicalWidth = options.width || 612;
    const logicalHeight = options.height || 296;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = logicalWidth + "px";

    const state = {
      funcKey: options.funcKey || "cubic",
      customFormula: options.customFormula || "",
      xMin: options.xMin !== undefined ? options.xMin : -1.6,
      xMax: options.xMax !== undefined ? options.xMax : 3.4,
      yMin: options.yMin !== undefined ? options.yMin : -0.45,
      yMax: options.yMax !== undefined ? options.yMax : 2.55,
      riemannA: options.riemannA !== undefined ? options.riemannA : 0.45,
      riemannB: options.riemannB !== undefined ? options.riemannB : 2.15,
      dx: options.dx !== undefined ? options.dx : 0.4,
      x0: options.initialX0 !== undefined ? options.initialX0 : 1.05,
      showRiemann: options.showRiemann !== false,
      showTangent: options.showTangent !== false,
      hoverX: null
    };

    const pad = { left: 28, right: 22, top: 20, bottom: 28 };
    const plotW = logicalWidth - pad.left - pad.right;
    const plotH = logicalHeight - pad.top - pad.bottom;

    function toCanvasX(x) {
      return pad.left + ((x - state.xMin) / (state.xMax - state.xMin)) * plotW;
    }

    function toCanvasY(y) {
      return pad.top + ((state.yMax - y) / (state.yMax - state.yMin)) * plotH;
    }

    function toMathX(px) {
      return state.xMin + ((px - pad.left) / plotW) * (state.xMax - state.xMin);
    }

    function resolveFunctionObj() {
      if (state.funcKey === "custom" && state.customFormula) {
        const compiled = compileCustomFormula(state.customFormula);
        if (compiled) return compiled;
      }
      return FUNCTIONS[state.funcKey] || FUNCTIONS.cubic;
    }

    function render() {
      const fObj = resolveFunctionObj();
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = "#faf6f0";
      ctx.fillRect(0, 0, logicalWidth, logicalHeight);

      /* Grid */
      ctx.strokeStyle = "#efe6da";
      ctx.lineWidth = 1;
      const xStep = (state.xMax - state.xMin) > 8 ? 2 : 1;
      for (let gx = Math.ceil(state.xMin); gx <= Math.floor(state.xMax); gx += xStep) {
        const cx = toCanvasX(gx);
        ctx.beginPath();
        ctx.moveTo(cx, pad.top);
        ctx.lineTo(cx, logicalHeight - pad.bottom);
        ctx.stroke();
      }
      for (let gy = Math.ceil(state.yMin); gy <= Math.floor(state.yMax); gy += 1) {
        const cy = toCanvasY(gy);
        ctx.beginPath();
        ctx.moveTo(pad.left, cy);
        ctx.lineTo(logicalWidth - pad.right, cy);
        ctx.stroke();
      }

      /* Axes */
      const axisX0 = toCanvasX(0);
      const axisY0 = toCanvasY(0);
      ctx.strokeStyle = "#8c8279";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      if (axisY0 >= pad.top && axisY0 <= logicalHeight - pad.bottom) {
        ctx.moveTo(pad.left, axisY0);
        ctx.lineTo(logicalWidth - pad.right, axisY0);
      }
      if (axisX0 >= pad.left && axisX0 <= logicalWidth - pad.right) {
        ctx.moveTo(axisX0, pad.top);
        ctx.lineTo(axisX0, logicalHeight - pad.bottom);
      }
      ctx.stroke();

      /* Riemann Sum */
      let riemannSum = 0;
      if (state.showRiemann && state.riemannB > state.riemannA && state.dx > 0.02) {
        const n = Math.min(80, Math.max(1, Math.round((state.riemannB - state.riemannA) / state.dx)));
        const step = (state.riemannB - state.riemannA) / n;
        for (let i = 0; i < n; i += 1) {
          const xL = state.riemannA + i * step;
          const xM = xL + step * 0.5;
          const yVal = fObj.fn(xM);
          if (Number.isNaN(yVal)) continue;
          riemannSum += yVal * step;

          const rx = toCanvasX(xL);
          const rw = toCanvasX(xL + step) - rx;
          const ry = toCanvasY(Math.max(0, yVal));
          const rBase = toCanvasY(0);
          const rh = rBase - ry;

          ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
          ctx.strokeStyle = "#0d9488";
          ctx.lineWidth = 1.2;
          ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeRect(rx, ry, rw, rh);
        }
      }

      /* Curve */
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      let started = false;
      const samples = 200;
      for (let i = 0; i <= samples; i += 1) {
        const x = state.xMin + (i / samples) * (state.xMax - state.xMin);
        const y = fObj.fn(x);
        if (Number.isNaN(y) || y < state.yMin - 3 || y > state.yMax + 3) {
          started = false;
          continue;
        }
        const cx = toCanvasX(x);
        const cy = toCanvasY(y);
        if (!started) {
          ctx.moveTo(cx, cy);
          started = true;
        } else {
          ctx.lineTo(cx, cy);
        }
      }
      ctx.stroke();

      /* Tangent Line */
      const y0 = fObj.fn(state.x0);
      const slope = fObj.dfn(state.x0);
      if (state.showTangent && !Number.isNaN(y0) && !Number.isNaN(slope)) {
        const span = (state.xMax - state.xMin) * 0.28;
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

        const px = toCanvasX(state.x0);
        const py = toCanvasY(y0);
        ctx.fillStyle = "#ea580c";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      /* Hover Tooltip */
      if (state.hoverX !== null) {
        const hy = fObj.fn(state.hoverX);
        if (!Number.isNaN(hy)) {
          const hxPx = toCanvasX(state.hoverX);
          const hyPx = toCanvasY(hy);
          ctx.fillStyle = "#1c1917";
          ctx.beginPath();
          ctx.arc(hxPx, hyPx, 4, 0, Math.PI * 2);
          ctx.fill();

          const label = "(" + state.hoverX.toFixed(2) + ", " + hy.toFixed(2) + ")";
          ctx.font = "600 11px 'Be Vietnam Pro', sans-serif";
          const tw = ctx.measureText(label).width + 12;
          const bx = Math.min(logicalWidth - tw - 8, Math.max(8, hxPx + 8));
          const by = Math.max(8, hyPx - 26);
          ctx.fillStyle = "rgba(28, 25, 23, 0.88)";
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(bx, by, tw, 20, 6) : ctx.rect(bx, by, tw, 20);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillText(label, bx + 6, by + 14);
        }
      }

      ctx.restore();

      if (typeof options.onUpdate === "function") {
        options.onUpdate({
          x0: state.x0,
          y0: Number.isNaN(y0) ? 0 : y0,
          slope: Number.isNaN(slope) ? 0 : slope,
          riemannSum: riemannSum,
          a: state.riemannA,
          b: state.riemannB,
          dx: state.dx,
          funcKey: state.funcKey,
          label: fObj.label
        });
      }
    }

    function setParams(next) {
      Object.assign(state, next);
      render();
    }

    function setX0(nextX0) {
      const clamped = Math.max(state.xMin + 0.2, Math.min(state.xMax - 0.2, Number(nextX0)));
      state.x0 = Math.round(clamped * 100) / 100;
      render();
    }

    let dragging = false;
    function getLocalMathX(evt) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return state.x0;
      const localX = ((evt.clientX - rect.left) / rect.width) * logicalWidth;
      return toMathX(localX);
    }

    canvas.addEventListener("pointerdown", function (evt) {
      dragging = true;
      canvas.setPointerCapture(evt.pointerId);
      setX0(getLocalMathX(evt));
    });

    canvas.addEventListener("pointermove", function (evt) {
      const mx = getLocalMathX(evt);
      if (dragging) {
        setX0(mx);
      } else if (options.enableTooltip) {
        state.hoverX = mx;
        render();
      }
    });

    canvas.addEventListener("pointerup", function () { dragging = false; });
    canvas.addEventListener("pointerleave", function () {
      if (state.hoverX !== null) {
        state.hoverX = null;
        render();
      }
    });

    render();

    return {
      render,
      setX0,
      setParams,
      getState: function () { return Object.assign({}, state); }
    };
  }

  global.CalculusGraphEngine = {
    FUNCTIONS,
    compileCustomFormula,
    evalCubic,
    evalCubicDerivative,
    createHeroGraph: createGraph,
    createGraph
  };
})(window);
