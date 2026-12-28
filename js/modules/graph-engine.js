/* ==========================================================================
   CALCULUSLAB v3.0 — 2D INTERACTIVE CALCULUS GRAPH ENGINE (js/modules/graph-engine.js)
   - Vẽ đồ thị hàm số động y = f(x) trên HTML5 Canvas sắc nét (Retina DPI)
   - Hỗ trợ kéo trượt hệ trục (Pan), phóng to/thu nhỏ (Zoom), Tooltip tọa độ (x, f(x))
   - Minh họa hình học Đạo hàm: Cát tuyến (x₀, x₀ + Δx) hội tụ về Tiếp tuyến f'(x₀)
   - Minh họa hình học Tích phân: Tổng Riemann n hình chữ nhật trên [a, b]
   ========================================================================== */

const ALLOWED_MATH_FUNCS = Object.assign(Object.create(null), {
  sin: { arity: 1, fn: Math.sin },
  cos: { arity: 1, fn: Math.cos },
  tan: { arity: 1, fn: Math.tan },
  cot: { arity: 1, fn: (v) => 1 / Math.tan(v) },
  sec: { arity: 1, fn: (v) => 1 / Math.cos(v) },
  csc: { arity: 1, fn: (v) => 1 / Math.sin(v) },
  asin: { arity: 1, fn: Math.asin },
  acos: { arity: 1, fn: Math.acos },
  atan: { arity: 1, fn: Math.atan },
  sinh: { arity: 1, fn: Math.sinh },
  cosh: { arity: 1, fn: Math.cosh },
  tanh: { arity: 1, fn: Math.tanh },
  sqrt: { arity: 1, fn: Math.sqrt },
  cbrt: { arity: 1, fn: Math.cbrt },
  abs: { arity: 1, fn: Math.abs },
  exp: { arity: 1, fn: Math.exp },
  ln: { arity: 1, fn: Math.log },
  log: { arity: 1, fn: Math.log10 },
  log10: { arity: 1, fn: Math.log10 },
  log2: { arity: 1, fn: Math.log2 },
  floor: { arity: 1, fn: Math.floor },
  ceil: { arity: 1, fn: Math.ceil },
  round: { arity: 1, fn: Math.round },
  sign: { arity: 1, fn: Math.sign },
  pow: { arity: 2, fn: Math.pow },
  min: { arity: 2, fn: Math.min },
  max: { arity: 2, fn: Math.max },
  atan2: { arity: 2, fn: Math.atan2 }
});

const OPERATOR_META = Object.assign(Object.create(null), {
  '+': { prec: 1, assoc: 'L', unary: false },
  '-': { prec: 1, assoc: 'L', unary: false },
  '*': { prec: 2, assoc: 'L', unary: false },
  '/': { prec: 2, assoc: 'L', unary: false },
  'u+': { prec: 3, assoc: 'R', unary: true },
  'u-': { prec: 3, assoc: 'R', unary: true },
  '^': { prec: 4, assoc: 'R', unary: false }
});

/**
 * Tách chuỗi biểu thức toán học thành danh sách token chuẩn hóa (số, biến x, hàm, toán tử, ngoặc)
 * và tự động chèn phép nhân ẩn (ví dụ: 2x, x(x+1), (x+1)sin(x)).
 * @param {string} expr Biểu thức toán học đầu vào
 * @returns {Array<{ type: string, value: string|number }>}
 */
function tokenizeMathExpression(expr) {
  const rawTokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Số thực & số khoa học (VD: 0.25, .5, 1e-3, 2.5E+4) — không phá hỏng 2e^x
    if ((ch >= '0' && ch <= '9') || (ch === '.' && expr[i + 1] >= '0' && expr[i + 1] <= '9')) {
      const numMatch = expr.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!numMatch) {
        throw new Error('Định dạng số trong công thức không hợp lệ.');
      }
      const numVal = Number(numMatch[0]);
      if (!Number.isFinite(numVal)) {
        throw new Error('Giá trị hằng số vượt quá giới hạn tính toán.');
      }
      rawTokens.push({ type: 'NUMBER', value: numVal });
      i += numMatch[0].length;
      continue;
    }

    // Toán tử ** (tương đương ^)
    if (ch === '*' && expr[i + 1] === '*') {
      rawTokens.push({ type: 'OP', value: '^' });
      i += 2;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'OP', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      rawTokens.push({ type: 'LPAREN' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      rawTokens.push({ type: 'RPAREN' });
      i += 1;
      continue;
    }

    if (ch === ',') {
      rawTokens.push({ type: 'COMMA' });
      i += 1;
      continue;
    }

    // Định danh hàm, hằng số hoặc biến x/t/r (hỗ trợ cả tiền tố Math.<func>)
    if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_') {
      const idMatch = expr.slice(i).match(/^(?:Math\.)?[A-Za-z_][A-Za-z0-9_]*/);
      if (!idMatch) {
        throw new Error('Định danh trong công thức không hợp lệ.');
      }
      const rawIdent = idMatch[0];
      const hasMathPrefix = rawIdent.startsWith('Math.');
      const baseName = hasMathPrefix ? rawIdent.slice(5) : rawIdent;
      const lower = baseName.toLowerCase();

      if (!hasMathPrefix && (lower === 'x' || lower === 't' || lower === 'r')) {
        rawTokens.push({ type: 'VAR' });
      } else if (lower === 'pi') {
        rawTokens.push({ type: 'NUMBER', value: Math.PI });
      } else if (lower === 'e') {
        rawTokens.push({ type: 'NUMBER', value: Math.E });
      } else if (hasMathPrefix && baseName === 'log') {
        rawTokens.push({ type: 'FUNC', name: 'ln', arity: 1, fn: Math.log });
      } else if (ALLOWED_MATH_FUNCS[lower]) {
        const spec = ALLOWED_MATH_FUNCS[lower];
        rawTokens.push({ type: 'FUNC', name: lower, arity: spec.arity, fn: spec.fn });
      } else {
        throw new Error(`Định danh hoặc hàm "${rawIdent}" không được phép trong biểu thức.`);
      }

      i += rawIdent.length;
      continue;
    }

    throw new Error(`Ký tự "${ch}" không hợp lệ trong công thức hàm số.`);
  }

  if (rawTokens.length === 0) {
    throw new Error('Công thức hàm số không được để trống.');
  }

  // Chèn phép nhân ngầm định: 2x, x(x+1), (x+1)(x-1), (x+1)sin(x), 2sin(x), 2e^x
  const tokens = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const curr = rawTokens[idx];
    if (idx > 0) {
      const prev = rawTokens[idx - 1];
      const prevEndsValue =
        prev.type === 'NUMBER' || prev.type === 'VAR' || prev.type === 'RPAREN';
      const currStartsValue =
        curr.type === 'NUMBER' ||
        curr.type === 'VAR' ||
        curr.type === 'FUNC' ||
        curr.type === 'LPAREN';
      if (prevEndsValue && currStartsValue) {
        tokens.push({ type: 'OP', value: '*' });
      }
    }
    tokens.push(curr);
  }

  return tokens;
}

/**
 * Chuyển danh sách token trung tố (infix) sang ký pháp Ba Lan ngược (RPN) bằng thuật toán Shunting-Yard.
 * @param {Array<{ type: string, value: string|number }>} tokens Danh sách token đã chuẩn hóa
 * @returns {Array<{ type: string, value: string|number }>}
 */
function buildRpnFromTokens(tokens) {
  const output = [];
  const opStack = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : null;

    if (tok.type === 'NUMBER' || tok.type === 'VAR') {
      output.push(tok);
      continue;
    }

    if (tok.type === 'FUNC') {
      const next = tokens[i + 1];
      if (!next || next.type !== 'LPAREN') {
        throw new Error(`Hàm "${tok.name}" phải đi kèm dấu ngoặc tròn mở "(".`);
      }
      opStack.push(tok);
      continue;
    }

    if (tok.type === 'LPAREN') {
      const attachedFn = prev && prev.type === 'FUNC' ? prev : null;
      opStack.push({ type: 'LPAREN', fn: attachedFn, commas: 0 });
      continue;
    }

    if (tok.type === 'COMMA') {
      if (
        !prev ||
        prev.type === 'LPAREN' ||
        prev.type === 'COMMA' ||
        prev.type === 'OP'
      ) {
        throw new Error('Dấu phẩy phân tách tham số không hợp lệ.');
      }
      while (opStack.length > 0 && opStack[opStack.length - 1].type !== 'LPAREN') {
        output.push(opStack.pop());
      }
      const topParen = opStack[opStack.length - 1];
      if (!topParen || !topParen.fn) {
        throw new Error('Dấu phẩy chỉ được dùng bên trong hàm nhiều tham số (VD: pow(x, 2)).');
      }
      topParen.commas += 1;
      continue;
    }

    if (tok.type === 'RPAREN') {
      if (prev && (prev.type === 'OP' || prev.type === 'COMMA')) {
        throw new Error('Thiếu toán hạng trước dấu ngoặc đóng ")".');
      }
      while (opStack.length > 0 && opStack[opStack.length - 1].type !== 'LPAREN') {
        output.push(opStack.pop());
      }
      if (opStack.length === 0) {
        throw new Error('Dấu ngoặc tròn không cân xứng.');
      }
      const openParen = opStack.pop();
      const isEmptyParens = prev && prev.type === 'LPAREN';
      if (openParen.fn) {
        const argCount = isEmptyParens ? 0 : openParen.commas + 1;
        if (argCount !== openParen.fn.arity) {
          throw new Error(
            `Hàm "${openParen.fn.name}" yêu cầu đúng ${openParen.fn.arity} tham số.`
          );
        }
        output.push(opStack.pop()); // đẩy FUNC vào RPN
      } else if (isEmptyParens) {
        throw new Error('Cặp ngoặc rỗng "()" không hợp lệ.');
      }
      continue;
    }

    if (tok.type === 'OP') {
      const isUnarySlot =
        !prev ||
        prev.type === 'OP' ||
        prev.type === 'LPAREN' ||
        prev.type === 'COMMA';

      if (isUnarySlot) {
        if (tok.value !== '+' && tok.value !== '-') {
          throw new Error(`Toán tử "${tok.value}" thiếu toán hạng phía trước.`);
        }
        // Toán tử một ngôi tiền tố (u-, u+) có độ ưu tiên thấp hơn ^ nên -x^2 -> -(x^2),
        // đồng thời không pop toán tử phía trước khi nạp nên 2^-x -> 2^(-x).
        opStack.push({ type: 'OP', value: tok.value === '-' ? 'u-' : 'u+' });
        continue;
      }

      const currMeta = OPERATOR_META[tok.value];
      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (top.type !== 'OP') break;
        const topMeta = OPERATOR_META[top.value];
        const shouldPop =
          (currMeta.assoc === 'L' && currMeta.prec <= topMeta.prec) ||
          (currMeta.assoc === 'R' && currMeta.prec < topMeta.prec);
        if (!shouldPop) break;
        output.push(opStack.pop());
      }
      opStack.push(tok);
    }
  }

  while (opStack.length > 0) {
    const top = opStack.pop();
    if (top.type === 'LPAREN' || top.type === 'RPAREN') {
      throw new Error('Dấu ngoặc tròn không cân xứng.');
    }
    output.push(top);
  }

  return output;
}

/**
 * Tính giá trị biểu thức RPN tại tọa độ x mà không sử dụng eval/Function.
 * @param {Array<{ type: string, value: string|number }>} rpn Danh sách token RPN
 * @param {number} x Giá trị biến số x
 * @param {boolean} [strictCheck=false] Ném lỗi nếu RPN không hợp lệ
 * @returns {number}
 */
function evaluateRpn(rpn, x, strictCheck = false) {
  const stack = [];

  for (let i = 0; i < rpn.length; i++) {
    const tok = rpn[i];
    if (tok.type === 'NUMBER') {
      stack.push(tok.value);
    } else if (tok.type === 'VAR') {
      stack.push(x);
    } else if (tok.type === 'OP') {
      if (tok.value === 'u-' || tok.value === 'u+') {
        if (stack.length < 1) {
          if (strictCheck) throw new Error('Thiếu toán hạng cho dấu âm/dương.');
          return NaN;
        }
        const a = stack.pop();
        stack.push(tok.value === 'u-' ? -a : +a);
      } else {
        if (stack.length < 2) {
          if (strictCheck) throw new Error(`Toán tử "${tok.value}" thiếu toán hạng.`);
          return NaN;
        }
        const b = stack.pop();
        const a = stack.pop();
        if (tok.value === '+') stack.push(a + b);
        else if (tok.value === '-') stack.push(a - b);
        else if (tok.value === '*') stack.push(a * b);
        else if (tok.value === '/') stack.push(a / b);
        else if (tok.value === '^') stack.push(a ** b);
      }
    } else if (tok.type === 'FUNC') {
      if (stack.length < tok.arity) {
        if (strictCheck) throw new Error(`Hàm "${tok.name}" thiếu tham số.`);
        return NaN;
      }
      if (tok.arity === 1) {
        stack.push(tok.fn(stack.pop()));
      } else {
        const args = stack.splice(stack.length - tok.arity, tok.arity);
        stack.push(tok.fn(...args));
      }
    }
  }

  if (stack.length !== 1) {
    if (strictCheck) throw new Error('Biểu thức toán học không hợp lệ.');
    return NaN;
  }
  return Number(stack[0]);
}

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
 * Chuyển chuỗi công thức Toán học thân thiện (VD: "0.25*x^3 - x + 1.5", "-x^2", "x(x+1)", "(x+1)sin(x)")
 * thành hàm tính giá trị số f(x) an toàn bằng thuật toán Shunting-Yard + RPN (chặn tuyệt đối thực thi mã động)
 */
export function compileMathExpression(rawExpr) {
  const cleaned = String(rawExpr ?? '')
    .trim()
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');
  if (!cleaned) {
    throw new Error('Công thức hàm số không được để trống.');
  }

  let rpn;
  try {
    const tokens = tokenizeMathExpression(cleaned);
    rpn = buildRpnFromTokens(tokens);
    evaluateRpn(rpn, 1.23, true);
  } catch (err) {
    throw new Error(
      err?.message || 'Không thể phân tích cú pháp hàm số. Ví dụ hợp lệ: 0.25*x^3 - x + 1.5'
    );
  }

  const normalizedCompact = cleaned.replace(/\s+/g, '').toLowerCase();
  return (x) => {
    try {
      // Xử lý điểm gián đoạn khử được quanh 0 cho sin(x)/x
      if (Math.abs(x) < 1e-7 && normalizedCompact === 'sin(x)/x') {
        return 1;
      }
      const y = evaluateRpn(rpn, x, false);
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
  if (!Number.isFinite(x0)) return NaN;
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
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (a === b) return 0;
  const sign = b >= a ? 1 : -1;
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const safeSteps = Math.max(2, Math.round(Number(steps) || 300));
  const n = safeSteps % 2 === 0 ? safeSteps : safeSteps + 1;
  const h = (end - start) / n;

  const yStart = fn(start);
  const yEnd = fn(end);
  let sum = (Number.isFinite(yStart) ? yStart : 0) + (Number.isFinite(yEnd) ? yEnd : 0);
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
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return { sum: 0, dx: 0, rects: [] };
  }
  const count = Math.max(1, Math.min(200, Math.round(Number(n) || 10)));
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
      showDerivative: options.showDerivative ?? false,
      surface3d: options.surface3d || null, // null | 'saddle' | 'sombrero'
      yaw: options.yaw ?? -0.68,
      pitch: options.pitch ?? 0.52,
      zoom3d: options.zoom3d ?? 1.0,
      scale: options.scale || 56, // số pixel trên 1 đơn vị Toán học
      offsetX: 0,
      offsetY: 20,
      hoverMathX: null
    };

    this.fn = compileMathExpression(this.state.expression);
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0, offsetX: 0, offsetY: 0, yaw: -0.68, pitch: 0.52 };
    this.animFrameId = null;
    this.animState = {
      isPlaying: false,
      mode: null, // 'secant' | 'riemann'
      lastTs: 0,
      riemannFloat: 4,
      onStep: null,
      onStateChange: null
    };

    this.bindEvents();
    this.observeTheme();
    this.resize();
  }

  // Chuyển đổi hệ tọa độ Toán học (x, y) <-> Pixel trên Canvas (px, py)
  /**
   * Đổi hoành độ toán học x sang tọa độ pixel ngang trên Canvas.
   * @param {number} x Hoành độ toán học
   * @returns {number}
   */
  mathToScreenX(x) {
    return this.width / 2 + this.state.offsetX + x * this.state.scale;
  }

  /**
   * Đổi tung độ toán học y sang tọa độ pixel dọc trên Canvas (trục y đảo chiều).
   * @param {number} y Tung độ toán học
   * @returns {number}
   */
  mathToScreenY(y) {
    return this.height / 2 + this.state.offsetY - y * this.state.scale;
  }

  /**
   * Đổi tọa độ pixel ngang trên Canvas về hoành độ toán học x.
   * @param {number} px Tọa độ pixel theo trục X
   * @returns {number}
   */
  screenToMathX(px) {
    return (px - this.width / 2 - this.state.offsetX) / this.state.scale;
  }

  getPalette() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
    const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
    return {
      isDark,
      bg: read('--cl-canvas-bg', '#FFFFFF'),
      grid: read('--cl-canvas-grid', '#F1F5F9'),
      axis: read('--cl-canvas-axis', '#64748B'),
      curve: read('--cl-canvas-curve', '#4F46E5'),
      derivative: isDark ? '#FB7185' : '#E11D48',
      tangent: read('--cl-canvas-tangent', '#D97706'),
      secant: read('--cl-canvas-secant', '#0E7490'),
      riemannFill: read('--cl-canvas-riemann', 'rgba(6, 182, 212, 0.24)'),
      riemannStroke: read('--cl-canvas-riemann-stroke', '#0891B2'),
      text: read('--cl-text-muted', '#475569')
    };
  }

  /**
   * Cập nhật biểu thức hàm số y = f(x) và biên dịch lại qua bộ Shunting-Yard.
   * @param {string} expr Chuỗi biểu thức toán học mới
   * @returns {void}
   */
  setExpression(expr) {
    const compiled = compileMathExpression(expr);
    this.stopAnimation();
    this.state.expression = expr;
    this.state.surface3d = null;
    this.fn = compiled;
    this.render();
  }

  /**
   * Chuyển đổi giữa chế độ đồ thị 2D và chế độ mặt cong 3D Wireframe.
   * @param {string|null} [surfaceMode=null] Chế độ mặt 3D ('saddle' | 'sombrero' | null)
   */
  setSurface3D(surfaceMode = null) {
    this.stopAnimation();
    this.state.surface3d = surfaceMode || null;
    if (this.tooltipEl) this.tooltipEl.hidden = true;
    this.render();
  }

  stopAnimation() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    const wasPlaying = this.animState.isPlaying;
    const prevCb = this.animState.onStateChange;
    this.animState.isPlaying = false;
    this.animState.mode = null;
    if (wasPlaying && typeof prevCb === 'function') {
      prevCb({ isPlaying: false, mode: null });
    }
  }

  toggleConvergenceAnimation(mode, { onStep = null, onStateChange = null } = {}) {
    if (this.animState.isPlaying && this.animState.mode === mode) {
      this.stopAnimation();
      return false;
    }

    this.stopAnimation();
    this.state.surface3d = null;
    this.animState.isPlaying = true;
    this.animState.mode = mode;
    this.animState.lastTs = 0;
    this.animState.onStep = onStep;
    this.animState.onStateChange = onStateChange;

    if (mode === 'secant') {
      this.state.showSecant = true;
      this.state.showTangent = true;
      if (Number(this.state.dx) <= 0.03 || Number(this.state.dx) > 2.0) {
        this.state.dx = 1.8;
      }
    } else if (mode === 'riemann') {
      this.state.showRiemann = true;
      if (Number(this.state.n) >= 59 || Number(this.state.n) < 4) {
        this.state.n = 4;
      }
      this.animState.riemannFloat = Number(this.state.n);
    }

    if (typeof onStateChange === 'function') {
      onStateChange({ isPlaying: true, mode });
    }
    if (typeof onStep === 'function') {
      onStep({ dx: this.state.dx, n: this.state.n, mode });
    }
    this.render();

    const stepLoop = (ts) => {
      if (!this.animState.isPlaying || this.animState.mode !== mode) return;
      if (!this.animState.lastTs) this.animState.lastTs = ts;
      const dt = Math.min(0.06, Math.max(0.004, (ts - this.animState.lastTs) / 1000));
      this.animState.lastTs = ts;

      let finished = false;
      if (mode === 'secant') {
        const nextDx = Math.max(0.02, Number(this.state.dx) - dt * 0.52);
        this.state.dx = Number(nextDx.toFixed(2));
        if (this.state.dx <= 0.02) finished = true;
      } else if (mode === 'riemann') {
        this.animState.riemannFloat = Math.min(60, this.animState.riemannFloat + dt * 15.5);
        this.state.n = Math.round(this.animState.riemannFloat);
        if (this.state.n >= 60) finished = true;
      }

      if (typeof this.animState.onStep === 'function') {
        this.animState.onStep({ dx: this.state.dx, n: this.state.n, mode });
      }
      this.render();

      if (finished) {
        this.stopAnimation();
        return;
      }
      this.animFrameId = requestAnimationFrame(stepLoop);
    };

    this.animFrameId = requestAnimationFrame(stepLoop);
    return true;
  }

  updateParams(partial) {
    Object.assign(this.state, partial);
    this.render();
  }

  /**
   * Phóng to hoặc thu nhỏ tỷ lệ hiển thị hệ trục tọa độ theo hệ số cho trước.
   * @param {number} factor Hệ số zoom (>1 phóng to, <1 thu nhỏ)
   */
  zoom(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    if (this.state.surface3d) {
      this.state.zoom3d = Math.max(0.55, Math.min(2.3, this.state.zoom3d * factor));
      this.render();
      return;
    }
    this.state.scale = Math.max(18, Math.min(180, this.state.scale * factor));
    this.render();
  }

  /**
   * Khôi phục góc nhìn, tỷ lệ zoom và tâm hệ trục về trạng thái mặc định ban đầu.
   */
  resetView() {
    if (this.state.surface3d) {
      this.state.yaw = -0.68;
      this.state.pitch = 0.52;
      this.state.zoom3d = 1.0;
      this.render();
      return;
    }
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
    this.canvas.style.touchAction = 'none';
    this._onWindowResize = () => this.resize();
    window.addEventListener('resize', this._onWindowResize);

    let pinchStartDist = 0;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.onInteract && this.onInteract('pan') === false) return;
      this.isDragging = true;
      this.dragStart = {
        x: e.clientX,
        y: e.clientY,
        offsetX: this.state.offsetX,
        offsetY: this.state.offsetY,
        yaw: this.state.yaw,
        pitch: this.state.pitch
      };
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Bỏ qua nếu trình duyệt cảm ứng không hỗ trợ pointer capture
      }
    });

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          this.isDragging = false;
        }
      },
      { passive: true }
    );

    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 10) {
          e.preventDefault();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const nextDist = Math.hypot(dx, dy);
          const ratio = nextDist / pinchStartDist;
          if (Math.abs(ratio - 1) > 0.04) {
            if (!this.onInteract || this.onInteract('zoom') !== false) {
              this.zoom(ratio > 1 ? 1.07 : 0.93);
            }
            pinchStartDist = nextDist;
          }
        }
      },
      { passive: false }
    );

    this.canvas.addEventListener('touchend', () => {
      pinchStartDist = 0;
    });

    this.canvas.addEventListener('dblclick', () => {
      this.resetView();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;

      if (this.isDragging) {
        if (this.state.surface3d) {
          const deltaX = e.clientX - this.dragStart.x;
          const deltaY = e.clientY - this.dragStart.y;
          this.state.yaw = this.dragStart.yaw + deltaX * 0.011;
          this.state.pitch = Math.max(0.1, Math.min(1.42, this.dragStart.pitch + deltaY * 0.009));
          this.render();
          return;
        }
        this.state.offsetX = this.dragStart.offsetX + (e.clientX - this.dragStart.x);
        this.state.offsetY = this.dragStart.offsetY + (e.clientY - this.dragStart.y);
        this.render();
        return;
      }

      if (this.state.surface3d) {
        if (this.tooltipEl) this.tooltipEl.hidden = true;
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
    this._themeObserver = new MutationObserver(() => this.render());
    this._themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-bs-theme', 'data-accent', 'data-card-skin', 'data-bg-pattern']
    });
    this._onThemeChanged = () => this.render();
    window.addEventListener('calculuslab:theme-changed', this._onThemeChanged);
  }

  /**
   * Hủy vòng lặp animation, MutationObserver và sự kiện window khi tháo dỡ đồ thị.
   */
  destroy() {
    this.stopAnimation();
    if (this._themeObserver) {
      this._themeObserver.disconnect();
      this._themeObserver = null;
    }
    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }
    if (this._onThemeChanged) {
      window.removeEventListener('calculuslab:theme-changed', this._onThemeChanged);
      this._onThemeChanged = null;
    }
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
    if (this.state.showDerivative) {
      const dy = numericalDerivative(this.fn, x);
      const dyStr = Number.isFinite(dy) ? `, f'(x) = ${dy.toFixed(3)}` : '';
      this.tooltipEl.textContent = `(x = ${x.toFixed(2)}, f(x) = ${y.toFixed(3)}${dyStr})`;
    } else {
      this.tooltipEl.textContent = `(x = ${x.toFixed(2)}, f(x) = ${y.toFixed(3)})`;
    }
    const maxLeft = Math.max(8, this.width - 210);
    const maxTop = Math.max(8, this.height - 36);
    const clampedLeft = Math.max(8, Math.min(maxLeft, px + 12));
    const clampedTop = Math.max(8, Math.min(maxTop, py - 34));
    this.tooltipEl.style.left = `${clampedLeft}px`;
    this.tooltipEl.style.top = `${clampedTop}px`;
  }

  draw() {
    return this.render();
  }

  /**
   * Vẽ toàn bộ khung hình Canvas: lưới tọa độ, tổng Riemann, đường cong f(x), đạo hàm và tiếp tuyến.
   */
  render() {
    if (!this.ctx || !this.width) return;
    const ctx = this.ctx;
    const pal = this.getPalette();

    // 1. Xóa nền Canvas
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Nhánh vẽ Phối cảnh Mặt cong 3D Wireframe xoay kéo chuột (Yên ngựa & Sombrero)
    if (this.state.surface3d) {
      this.renderSurface3D(ctx, pal);
      return;
    }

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

    // 4. Vẽ đường cong hàm số y = f(x) và đồ thị đạo hàm y = f'(x) (nét đứt)
    this.drawFunctionCurve(ctx, pal);
    if (this.state.showDerivative) {
      this.drawDerivativeCurve(ctx, pal);
    }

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

  /**
   * Vẽ lưới tọa độ nền, trục Ox/Oy và nhãn chia độ theo tỷ lệ zoom hiện tại.
   * @param {CanvasRenderingContext2D} ctx Ngữ cảnh vẽ 2D của Canvas
   * @param {object} pal Bảng màu hiện tại theo Light/Dark Mode
   */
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

  /**
   * Vẽ các hình chữ nhật minh họa tổng Riemann trên đoạn tích phân [a, b].
   * @param {CanvasRenderingContext2D} ctx Ngữ cảnh vẽ 2D của Canvas
   * @param {object} pal Bảng màu hiện tại theo Light/Dark Mode
   * @param {Array<{ x: number, width: number, height: number }>} rects Danh sách hình chữ nhật Riemann
   */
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

  /**
   * Vẽ đường cong hàm số chính y = f(x) kèm xử lý điểm gián đoạn tiệm cận đứng.
   * @param {CanvasRenderingContext2D} ctx Ngữ cảnh vẽ 2D của Canvas
   * @param {object} pal Bảng màu hiện tại theo Light/Dark Mode
   */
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

  /**
   * Vẽ đường cong đạo hàm y = f'(x) hoặc tiếp tuyến/cát tuyến tại điểm x0.
   * @param {CanvasRenderingContext2D} ctx Ngữ cảnh vẽ 2D của Canvas
   * @param {object} pal Bảng màu hiện tại theo Light/Dark Mode
   */
  drawDerivativeCurve(ctx, pal) {
    ctx.save();
    ctx.strokeStyle = pal.derivative;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();

    let penDown = false;
    let prevPy = 0;

    for (let px = 0; px <= this.width; px += 2) {
      const x = this.screenToMathX(px);
      const dy = numericalDerivative(this.fn, x);
      if (!Number.isFinite(dy) || Math.abs(dy) > 1e3) {
        penDown = false;
        continue;
      }
      const py = this.mathToScreenY(dy);
      if (py < -this.height || py > this.height * 2 || (penDown && Math.abs(py - prevPy) > this.height * 0.85)) {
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

    // Hộp chú giải trực quan ở góc trên phải khi bật f'(x)
    const boxW = 158;
    const boxH = 44;
    const boxX = this.width - boxW - 12;
    const boxY = 12;
    ctx.setLineDash([]);
    ctx.fillStyle = pal.isDark ? 'rgba(25, 31, 44, 0.88)' : 'rgba(255, 255, 255, 0.90)';
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(boxX, boxY, boxW, boxH, 8) : ctx.rect(boxX, boxY, boxW, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 11.5px Roboto, sans-serif';
    ctx.strokeStyle = pal.curve;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(boxX + 10, boxY + 15);
    ctx.lineTo(boxX + 34, boxY + 15);
    ctx.stroke();
    ctx.fillStyle = pal.text;
    ctx.fillText('Đồ thị gốc y = f(x)', boxX + 42, boxY + 19);

    ctx.strokeStyle = pal.derivative;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(boxX + 10, boxY + 32);
    ctx.lineTo(boxX + 34, boxY + 32);
    ctx.stroke();
    ctx.fillStyle = pal.derivative;
    ctx.fillText("Đạo hàm y = f'(x)", boxX + 42, boxY + 36);
    ctx.restore();
  }

  /**
   * Dựng hình chiếu phối cảnh 3D Wireframe có chiều sâu & sắp xếp mặt khuất (Painter's Algorithm)
   * cho mặt Yên ngựa z = x² - y² (chuẩn hóa biên độ) và mặt sóng đồng tâm Sombrero
   */
  renderSurface3D(ctx, pal) {
    const isSaddle = this.state.surface3d === 'saddle';
    const range = isSaddle ? 2.2 : 3.2;
    const steps = 24;
    const stepSize = (range * 2) / steps;

    const evalZ = (x, y) => {
      if (isSaddle) {
        return 0.36 * (x * x - y * y);
      }
      const r = Math.sqrt(x * x + y * y);
      return (2.0 * Math.cos(1.8 * r)) / (1 + 0.35 * r * r);
    };

    const zMin = isSaddle ? -1.75 : -0.85;
    const zMax = isSaddle ? 1.75 : 2.0;

    const cosYaw = Math.cos(this.state.yaw);
    const sinYaw = Math.sin(this.state.yaw);
    const cosPitch = Math.cos(this.state.pitch);
    const sinPitch = Math.sin(this.state.pitch);

    const baseScale = Math.min(this.width, this.height) * (isSaddle ? 0.145 : 0.115) * this.state.zoom3d;
    const cx = this.width * 0.5;
    const cy = this.height * 0.54;
    const camDist = 11.5;

    const project3D = (x, y, z) => {
      // Xoay quanh trục đứng Oz (yaw), sau đó nghiêng quanh trục ngang (pitch)
      const rx = x * cosYaw - y * sinYaw;
      const ry = x * sinYaw + y * cosYaw;
      const depth = ry * cosPitch - z * sinPitch;
      const vy = ry * sinPitch + z * cosPitch;
      const persp = camDist / Math.max(3.5, camDist + depth * 0.55);
      return {
        sx: cx + rx * baseScale * persp,
        sy: cy - vy * baseScale * persp,
        depth
      };
    };

    // 1. Vẽ 3 trục tọa độ không gian Oxyz phía sau/tham chiếu
    const axisLen = range * 1.18;
    const originP = project3D(0, 0, 0);
    const axes = [
      { end: project3D(axisLen, 0, 0), neg: project3D(-axisLen, 0, 0), label: 'x', color: pal.curve },
      { end: project3D(0, axisLen, 0), neg: project3D(0, -axisLen, 0), label: 'y', color: pal.secant },
      { end: project3D(0, 0, isSaddle ? 2.1 : 2.35), neg: project3D(0, 0, -1.6), label: 'z', color: pal.tangent }
    ];

    ctx.save();
    axes.forEach((ax) => {
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ax.neg.sx, ax.neg.sy);
      ctx.lineTo(originP.sx, originP.sy);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(originP.sx, originP.sy);
      ctx.lineTo(ax.end.sx, ax.end.sy);
      ctx.stroke();

      ctx.fillStyle = ax.color;
      ctx.font = '700 12.5px Roboto, sans-serif';
      ctx.fillText(ax.label, ax.end.sx + 6, ax.end.sy - 4);
    });

    // 2. Tạo lưới điểm 3D (steps + 1)^2 và danh sách các ô tứ giác (quads)
    const grid = [];
    for (let i = 0; i <= steps; i++) {
      const row = [];
      const x = -range + i * stepSize;
      for (let j = 0; j <= steps; j++) {
        const y = -range + j * stepSize;
        const z = evalZ(x, y);
        const p = project3D(x, y, z);
        row.push({ x, y, z, ...p });
      }
      grid.push(row);
    }

    const quads = [];
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < steps; j++) {
        const p00 = grid[i][j];
        const p10 = grid[i + 1][j];
        const p11 = grid[i + 1][j + 1];
        const p01 = grid[i][j + 1];
        const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
        const avgZ = (p00.z + p10.z + p11.z + p01.z) * 0.25;
        quads.push({ p00, p10, p11, p01, avgDepth, avgZ });
      }
    }

    // Sắp xếp từ xa tới gần (Painter's Algorithm) để mặt gần che mặt khuất tự nhiên
    quads.sort((a, b) => b.avgDepth - a.avgDepth);

    for (const q of quads) {
      const t = Math.max(0, Math.min(1, (q.avgZ - zMin) / (zMax - zMin)));
      // Bảng màu độ cao từ Xanh Cyan (đáy) -> Indigo (giữa) -> Tím/Vàng cam (đỉnh)
      const hue = Math.round(198 + t * 88); // 198 (cyan) -> 286 (violet-magenta)
      const light = pal.isDark ? Math.round(28 + t * 28) : Math.round(84 - t * 26);
      const wireLight = pal.isDark ? Math.round(56 + t * 26) : Math.round(36 + t * 18);

      ctx.fillStyle = `hsla(${hue}, 78%, ${light}%, ${pal.isDark ? 0.44 : 0.52})`;
      ctx.strokeStyle = `hsla(${hue}, 82%, ${wireLight}%, ${pal.isDark ? 0.88 : 0.82})`;
      ctx.lineWidth = 0.95;

      ctx.beginPath();
      ctx.moveTo(q.p00.sx, q.p00.sy);
      ctx.lineTo(q.p10.sx, q.p10.sy);
      ctx.lineTo(q.p11.sx, q.p11.sy);
      ctx.lineTo(q.p01.sx, q.p01.sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Đánh dấu điểm dừng đặc trưng tại tâm (0, 0, z(0,0))
    const zCenter = evalZ(0, 0);
    const centerProj = project3D(0, 0, zCenter);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = pal.tangent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(centerProj.sx, centerProj.sy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.tangent;
    ctx.font = '700 12px Roboto, sans-serif';
    ctx.fillText(
      isSaddle ? 'Điểm yên ngựa O(0, 0, 0)' : 'Cực đại toàn cục P(0, 0, 2)',
      centerProj.sx + 9,
      centerProj.sy - 8
    );

    // 4. Huy hiệu hướng dẫn xoay 3D góc trên trái
    const badgeText = isSaddle
      ? '3D Wireframe: z = 0.36(x² − y²) · Kéo chuột xoay 360°'
      : '3D Wireframe: z = 2cos(1.8r)/(1 + 0.35r²) · Kéo chuột xoay 360°';
    ctx.font = '600 11.5px Roboto, sans-serif';
    const textW = ctx.measureText(badgeText).width;
    ctx.fillStyle = pal.isDark ? 'rgba(25, 31, 44, 0.86)' : 'rgba(255, 255, 255, 0.88)';
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(12, 12, textW + 22, 28, 8) : ctx.rect(12, 12, textW + 22, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.text;
    ctx.fillText(badgeText, 23, 30);
    ctx.restore();

    if (typeof this.onMetricsChange === 'function') {
      const degYaw = Math.round(((this.state.yaw * 180) / Math.PI) % 360);
      const degPitch = Math.round((this.state.pitch * 180) / Math.PI);
      this.onMetricsChange({
        is3D: true,
        surfaceType: this.state.surface3d,
        yawDeg: degYaw,
        pitchDeg: degPitch,
        criticalValue: zCenter
      });
    }
  }

  drawLineThroughPoint(ctx, x0, y0, slope, color, dash = [], width = 2) {
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(slope)) return;
    const xLeft = this.screenToMathX(0);
    const xRight = this.screenToMathX(this.width);
    const yLeft = y0 + slope * (xLeft - x0);
    const yRight = y0 + slope * (xRight - x0);
    if (!Number.isFinite(yLeft) || !Number.isFinite(yRight)) return;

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

  /**
   * Vẽ một điểm nổi bật trên đồ thị kèm nhãn tọa độ tùy chọn.
   * @param {CanvasRenderingContext2D} ctx Ngữ cảnh vẽ 2D của Canvas
   * @param {number} x Hoành độ toán học
   * @param {number} y Tung độ toán học
   * @param {string} color Màu tô điểm
   * @param {number} [radius=5] Bán kính điểm (px)
   * @param {string} [label=''] Nhãn văn bản hiển thị cạnh điểm
   */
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
