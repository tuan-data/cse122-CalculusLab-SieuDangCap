/* ==========================================================================
   CALCULUSLAB v3.0 — 2D INTERACTIVE CALCULUS GRAPH ENGINE (js/modules/graph-engine.js)
   - Vẽ đồ thị hàm số động y = f(x) trên HTML5 Canvas sắc nét (Retina DPI)
   - Hỗ trợ kéo trượt hệ trục (Pan), phóng to/thu nhỏ (Zoom), Tooltip tọa độ (x, f(x))
   - Minh họa hình học Đạo hàm: Cát tuyến (x₀, x₀ + Δx) hội tụ về Tiếp tuyến f'(x₀)
   - Minh họa hình học Tích phân: Tổng Riemann n hình chữ nhật trên [a, b]
   ========================================================================== */

/**
 * Chuyển chuỗi công thức hàm số (VD: "0.25*x^3 - x + 1.5", "sin(x)/x")
 * sang cú pháp LaTeX chuẩn để hiển thị đẹp bằng KaTeX
 */
export function expressionToLatex(rawExpr) {
  const src = String(rawExpr || '').trim();
  if (!src) return '';

  // Tokenize
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < src.length && /[0-9.]/.test(src[i])) {
        num += src[i++];
      }
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let id = '';
      while (i < src.length && /[A-Za-z]/.test(src[i])) {
        id += src[i++];
      }
      tokens.push({ type: 'id', value: id });
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    // Ký tự lạ: trả về chuỗi gốc thay thế * thành \cdot
    return src.replace(/\*/g, ' \\cdot ');
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const KNOWN_FUNCS = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'abs', 'exp', 'ln', 'log']);

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = { type: 'bin', op, left, right };
    }
    return left;
  }

  function canStartImplicitMul(tok) {
    if (!tok) return false;
    return tok.type === 'id' || tok.type === 'num' || (tok.type === 'op' && tok.value === '(');
  }

  function parseMulDiv() {
    let left = parseUnary();
    while (peek()) {
      const tok = peek();
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        left = { type: 'bin', op, left, right };
      } else if (canStartImplicitMul(tok)) {
        const right = parseUnary();
        left = { type: 'bin', op: '*', left, right };
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const arg = parseUnary();
      return { type: 'unary', op, arg };
    }
    return parsePower();
  }

  function parsePower() {
    let base = parsePrimary();
    if (peek() && peek().type === 'op' && peek().value === '^') {
      consume();
      const exp = parseUnary();
      return { type: 'pow', base, exp };
    }
    return base;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end');

    if (tok.type === 'num') {
      consume();
      return { type: 'num', value: tok.value };
    }
    if (tok.type === 'id') {
      consume();
      const lower = tok.value.toLowerCase();
      if (KNOWN_FUNCS.has(lower) && peek() && peek().type === 'op' && peek().value === '(') {
        consume(); // '('
        const arg = parseAddSub();
        if (!peek() || peek().value !== ')') throw new Error('Missing )');
        consume(); // ')'
        return { type: 'call', name: lower, arg };
      }
      return { type: 'id', value: tok.value };
    }
    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const inner = parseAddSub();
      if (!peek() || peek().value !== ')') throw new Error('Missing )');
      consume();
      return { type: 'paren', inner };
    }
    throw new Error('Unexpected token');
  }

  function unwrap(node) {
    return node.type === 'paren' ? unwrap(node.inner) : node;
  }

  function startsWithNumber(node) {
    if (node.type === 'num') return true;
    if (node.type === 'pow') return startsWithNumber(node.base);
    if (node.type === 'bin' && node.op === '*') return startsWithNumber(node.left);
    return false;
  }

  function toLatex(node) {
    if (node.type === 'num') return node.value;
    if (node.type === 'id') {
      const lower = node.value.toLowerCase();
      if (lower === 'pi') return '\\pi';
      if (lower === 'x') return 'x';
      return node.value;
    }
    if (node.type === 'paren') {
      return `\\left(${toLatex(node.inner)}\\right)`;
    }
    if (node.type === 'unary') {
      const inner = toLatex(node.arg);
      return node.op === '-' ? `-${inner}` : inner;
    }
    if (node.type === 'call') {
      const argTex = toLatex(unwrap(node.arg));
      if (node.name === 'exp') return `e^{${argTex}}`;
      if (node.name === 'sqrt') return `\\sqrt{${argTex}}`;
      if (node.name === 'abs') return `\\left|${argTex}\\right|`;
      const fnMap = {
        sin: '\\sin',
        cos: '\\cos',
        tan: '\\tan',
        asin: '\\arcsin',
        acos: '\\arccos',
        atan: '\\arctan',
        ln: '\\ln',
        log: '\\log'
      };
      return `${fnMap[node.name] || node.name}\\left(${argTex}\\right)`;
    }
    if (node.type === 'pow') {
      const expTex = toLatex(unwrap(node.exp));
      const needsParens =
        node.base.type === 'bin' ||
        node.base.type === 'unary' ||
        node.base.type === 'call' ||
        node.base.type === 'pow';
      const baseTex = needsParens ? `\\left(${toLatex(node.base)}\\right)` : toLatex(node.base);
      return `${baseTex}^{${expTex}}`;
    }
    if (node.type === 'bin') {
      if (node.op === '/') {
        return `\\frac{${toLatex(unwrap(node.left))}}{${toLatex(unwrap(node.right))}}`;
      }
      if (node.op === '+' || node.op === '-') {
        return `${toLatex(node.left)} ${node.op} ${toLatex(node.right)}`;
      }
      if (node.op === '*') {
        const leftNode = node.left;
        const rightNode = node.right;
        const leftTex =
          leftNode.type === 'bin' && (leftNode.op === '+' || leftNode.op === '-')
            ? `\\left(${toLatex(leftNode)}\\right)`
            : toLatex(leftNode);
        const rightTex =
          rightNode.type === 'bin' && (rightNode.op === '+' || rightNode.op === '-')
            ? `\\left(${toLatex(rightNode)}\\right)`
            : toLatex(rightNode);
        if (startsWithNumber(rightNode) || rightNode.type === 'unary') {
          return `${leftTex} \\cdot ${rightTex}`;
        }
        return `${leftTex} ${rightTex}`;
      }
    }
    return '';
  }

  try {
    const ast = parseAddSub();
    if (pos !== tokens.length) throw new Error('Trailing tokens');
    return toLatex(ast);
  } catch {
    return src.replace(/\*/g, ' \\cdot ');
  }
}

/**
 * Chuyển chuỗi công thức Toán học thân thiện (VD: "0.25*x^3 - x + 1.5", "sin(x)/x")
 * thành hàm tính giá trị số f(x) an toàn trong JavaScript
 */
export function compileMathExpression(rawExpr) {
  const cleaned = String(rawExpr || 'x').trim();
  if (!cleaned) {
    throw new Error('Công thức hàm số không được để trống.');
  }

  // Kiểm tra ký tự hợp lệ để đảm bảo an toàn
  if (!/^[0-9xXtTrR+\-*/^().,\sA-Za-z]+$/.test(cleaned)) {
    throw new Error('Công thức chứa ký tự không hợp lệ.');
  }

  let jsExpr = cleaned
    .replace(/\br\b/g, 'x')
    .replace(/\bt\b/g, 'x')
    .replace(/X/g, 'x')
    .replace(/\^/g, '**')
    // Hỗ trợ nhân ngầm định: 2x -> 2*x, )x -> )*x, x( -> x*(
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2')
    .replace(/(\))([\dx(])/g, '$1*$2');

  const mathTokens = {
    sin: 'Math.sin',
    cos: 'Math.cos',
    tan: 'Math.tan',
    asin: 'Math.asin',
    acos: 'Math.acos',
    atan: 'Math.atan',
    sqrt: 'Math.sqrt',
    abs: 'Math.abs',
    exp: 'Math.exp',
    ln: 'Math.log',
    log: 'Math.log10',
    pi: 'Math.PI'
  };

  jsExpr = jsExpr.replace(/\b(sin|cos|tan|asin|acos|atan|sqrt|abs|exp|ln|log|pi|e|x)\b/gi, (match) => {
    const lower = match.toLowerCase();
    if (lower === 'x') return 'x';
    if (lower === 'e') return 'Math.E';
    return mathTokens[lower] || match;
  });

  // Kiểm tra biên dịch thử tại x = 1.23
  let fn;
  try {
    fn = new Function('x', `"use strict"; return Number(${jsExpr});`);
    fn(1.23);
  } catch {
    throw new Error('Không thể phân tích cú pháp hàm số. Ví dụ hợp lệ: 0.25*x^3 - x + 1.5');
  }

  return (x) => {
    try {
      // Xử lý điểm gián đoạn khử được quanh 0 cho sin(x)/x
      if (Math.abs(x) < 1e-7 && cleaned.replace(/\s+/g, '') === 'sin(x)/x') {
        return 1;
      }
      const y = fn(x);
      return Number.isFinite(y) && Math.abs(y) < 1e4 ? y : NaN;
    } catch {
      return NaN;
    }
  };
}

/**
 * Tính đạo hàm số học f'(x₀) bằng sai phân trung tâm bậc cao
 */
export function numericalDerivative(fn, x0) {
  const h = 1e-5;
  const yPlus = fn(x0 + h);
  const yMinus = fn(x0 - h);
  if (!Number.isFinite(yPlus) || !Number.isFinite(yMinus)) return NaN;
  return (yPlus - yMinus) / (2 * h);
}

/**
 * Tính tích phân xác định gần đúng chính xác cao bằng quy tắc Simpson 1/3
 */
export function numericalIntegralSimpson(fn, a, b, steps = 300) {
  if (a === b) return 0;
  const sign = b >= a ? 1 : -1;
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (end - start) / n;

  let sum = (fn(start) || 0) + (fn(end) || 0);
  for (let i = 1; i < n; i++) {
    const val = fn(start + i * h);
    if (Number.isFinite(val)) {
      sum += (i % 2 === 0 ? 2 : 4) * val;
    }
  }
  return sign * (h / 3) * sum;
}

/**
 * Tính tổng Riemann n hình chữ nhật trên đoạn [a, b]
 */
export function computeRiemannSum(fn, a, b, n = 10, method = 'midpoint') {
  const count = Math.max(1, Math.min(200, Math.round(n)));
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const dx = (end - start) / count;
  if (dx === 0) return { sum: 0, dx: 0, rects: [] };

  let total = 0;
  const rects = [];
  for (let i = 0; i < count; i++) {
    const xLeft = start + i * dx;
    const sampleX =
      method === 'left' ? xLeft : method === 'right' ? xLeft + dx : xLeft + dx * 0.5;
    const height = fn(sampleX);
    if (Number.isFinite(height)) {
      total += height * dx;
      rects.push({ x: xLeft, width: dx, height, sampleX });
    }
  }
  return {
    sum: b >= a ? total : -total,
    dx,
    rects
  };
}

/**
 * Lớp điều khiển vẽ đồ thị tương tác trên HTML5 Canvas
 */
export class CalculusGraphEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tooltipEl = options.tooltipEl || null;
    this.onMetricsChange = options.onMetricsChange || null;
    this.onInteract = options.onInteract || null;

    this.state = {
      expression: options.expression || '0.25*x^3 - x + 1.5',
      x0: options.x0 ?? 1.2,
      dx: options.dx ?? 0.7,
      a: options.a ?? -1.5,
      b: options.b ?? 2.2,
      n: options.n ?? 12,
      riemannMethod: options.riemannMethod || 'midpoint',
      showTangent: options.showTangent ?? true,
      showSecant: options.showSecant ?? true,
      showRiemann: options.showRiemann ?? true,
      scale: options.scale || 56, // số pixel trên 1 đơn vị Toán học
      offsetX: 0,
      offsetY: 20,
      hoverMathX: null
    };

    this.fn = compileMathExpression(this.state.expression);
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0, offsetX: 0, offsetY: 0 };

    this.bindEvents();
    this.observeTheme();
    this.resize();
  }

  // Chuyển đổi hệ tọa độ Toán học (x, y) <-> Pixel trên Canvas (px, py)
  mathToScreenX(x) {
    return this.width / 2 + this.state.offsetX + x * this.state.scale;
  }

  mathToScreenY(y) {
    return this.height / 2 + this.state.offsetY - y * this.state.scale;
  }

  screenToMathX(px) {
    return (px - this.width / 2 - this.state.offsetX) / this.state.scale;
  }

  getPalette() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
    return {
      bg: read('--cl-canvas-bg', '#FFFFFF'),
      grid: read('--cl-canvas-grid', '#F1F5F9'),
      axis: read('--cl-canvas-axis', '#64748B'),
      curve: read('--cl-canvas-curve', '#4F46E5'),
      tangent: read('--cl-canvas-tangent', '#D97706'),
      secant: read('--cl-canvas-secant', '#0E7490'),
      riemannFill: read('--cl-canvas-riemann', 'rgba(6, 182, 212, 0.24)'),
      riemannStroke: read('--cl-canvas-riemann-stroke', '#0891B2'),
      text: read('--cl-text-muted', '#475569')
    };
  }

  setExpression(expr) {
    const compiled = compileMathExpression(expr);
    this.state.expression = expr;
    this.fn = compiled;
    this.render();
  }

  updateParams(partial) {
    Object.assign(this.state, partial);
    this.render();
  }

  zoom(factor) {
    this.state.scale = Math.max(18, Math.min(180, this.state.scale * factor));
    this.render();
  }

  resetView() {
    this.state.scale = 56;
    this.state.offsetX = 0;
    this.state.offsetY = 20;
    this.render();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = Math.max(280, rect.width || 600);
    this.height = Math.max(220, rect.height || 340);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.onInteract && this.onInteract('pan') === false) return;
      this.isDragging = true;
      this.dragStart = {
        x: e.clientX,
        y: e.clientY,
        offsetX: this.state.offsetX,
        offsetY: this.state.offsetY
      };
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;

      if (this.isDragging) {
        this.state.offsetX = this.dragStart.offsetX + (e.clientX - this.dragStart.x);
        this.state.offsetY = this.dragStart.offsetY + (e.clientY - this.dragStart.y);
        this.render();
        return;
      }

      this.state.hoverMathX = this.screenToMathX(px);
      this.updateTooltip(px);
      this.render();
    });

    const stopDrag = () => {
      this.isDragging = false;
    };
    this.canvas.addEventListener('pointerup', stopDrag);
    this.canvas.addEventListener('pointercancel', stopDrag);

    this.canvas.addEventListener('pointerleave', () => {
      this.isDragging = false;
      this.state.hoverMathX = null;
      if (this.tooltipEl) this.tooltipEl.hidden = true;
      this.render();
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.onInteract && this.onInteract('zoom') === false) return;
        this.zoom(e.deltaY < 0 ? 1.12 : 0.89);
      },
      { passive: false }
    );
  }

  observeTheme() {
    const observer = new MutationObserver(() => this.render());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-bs-theme']
    });
  }

  updateTooltip(px) {
    if (!this.tooltipEl || this.state.hoverMathX === null) return;
    const x = this.state.hoverMathX;
    const y = this.fn(x);
    if (!Number.isFinite(y)) {
      this.tooltipEl.hidden = true;
      return;
    }
    const py = this.mathToScreenY(y);
    if (py < 0 || py > this.height) {
      this.tooltipEl.hidden = true;
      return;
    }
    this.tooltipEl.hidden = false;
    this.tooltipEl.textContent = `(x = ${x.toFixed(2)}, f(x) = ${y.toFixed(3)})`;
    const clampedLeft = Math.min(this.width - 165, Math.max(8, px + 12));
    const clampedTop = Math.min(this.height - 36, Math.max(8, py - 34));
    this.tooltipEl.style.left = `${clampedLeft}px`;
    this.tooltipEl.style.top = `${clampedTop}px`;
  }

  render() {
    if (!this.ctx || !this.width) return;
    const ctx = this.ctx;
    const pal = this.getPalette();

    // 1. Xóa nền Canvas
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Vẽ lưới tọa độ & Hệ trục Oxy
    this.drawGridAndAxes(ctx, pal);

    // 3. Vẽ các hình chữ nhật Tổng Riemann trên [a, b]
    const riemann = computeRiemannSum(
      this.fn,
      this.state.a,
      this.state.b,
      this.state.n,
      this.state.riemannMethod
    );
    if (this.state.showRiemann) {
      this.drawRiemannRects(ctx, pal, riemann.rects);
    }

    // 4. Vẽ đường cong hàm số y = f(x)
    this.drawFunctionCurve(ctx, pal);

    // 5. Vẽ Cát tuyến & Tiếp tuyến tại P₀(x₀, f(x₀))
    const x0 = Number(this.state.x0);
    const dx = Number(this.state.dx);
    const y0 = this.fn(x0);
    const slopeTangent = numericalDerivative(this.fn, x0);
    let slopeSecant = slopeTangent;

    if (Math.abs(dx) >= 1e-4) {
      const yQ = this.fn(x0 + dx);
      if (Number.isFinite(yQ) && Number.isFinite(y0)) {
        slopeSecant = (yQ - y0) / dx;
        if (this.state.showSecant) {
          this.drawLineThroughPoint(ctx, x0, y0, slopeSecant, pal.secant, [5, 4], 1.8);
          this.drawPoint(ctx, x0 + dx, yQ, pal.secant, 4.5, 'Q');
        }
      }
    }

    if (this.state.showTangent && Number.isFinite(y0) && Number.isFinite(slopeTangent)) {
      this.drawLineThroughPoint(ctx, x0, y0, slopeTangent, pal.tangent, [], 2.2);
      this.drawPoint(ctx, x0, y0, pal.tangent, 5.5, 'P₀');
    }

    // 6. Vẽ điểm di chuột (Hover point)
    if (this.state.hoverMathX !== null) {
      const hy = this.fn(this.state.hoverMathX);
      if (Number.isFinite(hy)) {
        this.drawPoint(ctx, this.state.hoverMathX, hy, pal.curve, 4.5, '');
      }
    }

    // 7. Gửi số liệu tính toán thực tế ra giao diện KPI
    if (typeof this.onMetricsChange === 'function') {
      const exactIntegral = numericalIntegralSimpson(this.fn, this.state.a, this.state.b);
      this.onMetricsChange({
        x0,
        y0,
        dx,
        slopeTangent,
        slopeSecant,
        riemannSum: riemann.sum,
        exactIntegral,
        riemannError: Math.abs(riemann.sum - exactIntegral)
      });
    }
  }

  drawGridAndAxes(ctx, pal) {
    const stepUnit = this.state.scale >= 90 ? 0.5 : this.state.scale < 30 ? 2 : 1;
    const xMin = Math.floor(this.screenToMathX(0) / stepUnit) * stepUnit;
    const xMax = Math.ceil(this.screenToMathX(this.width) / stepUnit) * stepUnit;

    const yTop = (this.height / 2 + this.state.offsetY) / this.state.scale;
    const yBottom = (this.height / 2 + this.state.offsetY - this.height) / this.state.scale;
    const yMin = Math.floor(Math.min(yBottom, yTop) / stepUnit) * stepUnit;
    const yMax = Math.ceil(Math.max(yBottom, yTop) / stepUnit) * stepUnit;

    ctx.lineWidth = 1;
    ctx.strokeStyle = pal.grid;
    ctx.fillStyle = pal.text;
    ctx.font = '12px Roboto, sans-serif';

    const originX = this.mathToScreenX(0);
    const originY = this.mathToScreenY(0);

    for (let x = xMin; x <= xMax; x += stepUnit) {
      const px = this.mathToScreenX(x);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.height);
      ctx.stroke();
      if (Math.abs(x) > 1e-6) {
        const labelY = Math.min(this.height - 6, Math.max(14, originY + 15));
        ctx.fillText(Number(x.toFixed(1)).toString(), px - 6, labelY);
      }
    }

    for (let y = yMin; y <= yMax; y += stepUnit) {
      const py = this.mathToScreenY(y);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(this.width, py);
      ctx.stroke();
      if (Math.abs(y) > 1e-6) {
        const labelX = Math.min(this.width - 28, Math.max(6, originX + 6));
        ctx.fillText(Number(y.toFixed(1)).toString(), labelX, py + 4);
      }
    }

    // Trục Ox và Oy đậm hơn
    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(this.width, originY);
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, this.height);
    ctx.stroke();
  }

  drawRiemannRects(ctx, pal, rects) {
    const zeroY = this.mathToScreenY(0);
    ctx.fillStyle = pal.riemannFill;
    ctx.strokeStyle = pal.riemannStroke;
    ctx.lineWidth = 1;

    for (const r of rects) {
      const px = this.mathToScreenX(r.x);
      const pw = r.width * this.state.scale;
      const py = this.mathToScreenY(r.height);
      const top = Math.min(zeroY, py);
      const h = Math.abs(zeroY - py);
      ctx.fillRect(px, top, pw, h);
      ctx.strokeRect(px, top, pw, h);
    }
  }

  drawFunctionCurve(ctx, pal) {
    ctx.strokeStyle = pal.curve;
    ctx.lineWidth = 2.8;
    ctx.beginPath();

    let penDown = false;
    let prevPy = 0;

    for (let px = 0; px <= this.width; px += 2) {
      const x = this.screenToMathX(px);
      const y = this.fn(x);
      if (!Number.isFinite(y)) {
        penDown = false;
        continue;
      }
      const py = this.mathToScreenY(y);
      if (py < -this.height || py > this.height * 2 || (penDown && Math.abs(py - prevPy) > this.height * 0.9)) {
        penDown = false;
        continue;
      }
      if (!penDown) {
        ctx.moveTo(px, py);
        penDown = true;
      } else {
        ctx.lineTo(px, py);
      }
      prevPy = py;
    }
    ctx.stroke();
  }

  drawLineThroughPoint(ctx, x0, y0, slope, color, dash = [], width = 2) {
    const xLeft = this.screenToMathX(0);
    const xRight = this.screenToMathX(this.width);
    const yLeft = y0 + slope * (xLeft - x0);
    const yRight = y0 + slope * (xRight - x0);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(0, this.mathToScreenY(yLeft));
    ctx.lineTo(this.width, this.mathToScreenY(yRight));
    ctx.stroke();
    ctx.restore();
  }

  drawPoint(ctx, x, y, color, radius = 5, label = '') {
    const px = this.mathToScreenX(x);
    const py = this.mathToScreenY(y);
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (label) {
      ctx.fillStyle = color;
      ctx.font = '700 12px Roboto, sans-serif';
      ctx.fillText(label, px + 8, py - 8);
    }
    ctx.restore();
  }
}
