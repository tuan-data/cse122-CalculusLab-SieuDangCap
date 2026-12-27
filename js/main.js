/* ==========================================================================
   CALCULUSLAB v3.0 — SHARED HELPERS, KATEX, 9 UI STATES & SHARED PAGES (js/main.js)
   - Render công thức Toán học KaTeX tự động
   - Chuẩn hóa hiển thị 9 trạng thái UI bắt buộc của đồ án CSE122 BTL-01
   - Điều khiển 8 màn hình dùng chung: login, register, forgot-password,
     profile, settings, notifications, 403, 404
   ========================================================================== */

import {
  getCollection,
  updateRecord,
  softChangeStatus,
  resetDatabase,
  getRootPrefix,
  DEFAULT_REWARDS
} from './api.js';
import {
  DEMO_ACCOUNTS,
  getCurrentSession,
  getRoleHomePath,
  getRoleLabel,
  loginWithCredentials,
  registerAccount,
  resetUserPassword,
  enforceRole,
  syncSessionUser,
  updateCurrentUserProfile,
  resolveSafeNextPath
} from './auth.js';
import {
  renderGuestLayout,
  renderAuthenticatedShell,
  renderUserAvatar,
  getInitials,
  uniquifyAvatarSvg,
  isNotificationForUser,
  refreshTopbarUnreadBadge,
  getUserTitleLabel,
  AVATAR_PRESETS,
  AVATAR_INITIAL_COLORS,
  launchFormulaConfetti,
  getSavedTheme,
  applyTheme,
  showToast,
  confirmAction
} from './layout.js';
import {
  cropAndCompressAvatarImage,
  buildEquipPatch
} from './modules/rewards.js';
const GEMINI_SESSION_KEY = 'calculuslab_gemini_api_key_v30';

/**
 * Đọc khóa Gemini API tạm từ sessionStorage dùng cho trang Cài đặt.
 * @returns {string}
 */
function getGeminiSessionKey() {
  try {
    return (sessionStorage.getItem(GEMINI_SESSION_KEY) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Lưu khóa Gemini API tạm vào sessionStorage trong trang Cài đặt.
 * @param {string} rawKey Chuỗi khóa API người dùng nhập
 * @returns {boolean}
 */
function setGeminiSessionKey(rawKey) {
  const clean = String(rawKey || '').trim();
  if (!clean) {
    clearGeminiSessionKey();
    return false;
  }
  sessionStorage.setItem(GEMINI_SESSION_KEY, clean);
  return true;
}

function clearGeminiSessionKey() {
  try {
    sessionStorage.removeItem(GEMINI_SESSION_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

function hasGeminiSessionKey() {
  return getGeminiSessionKey().length >= 16;
}

function getMaskedGeminiKeyPreview() {
  const key = getGeminiSessionKey();
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

/**
 * Thoát các ký tự HTML đặc biệt (&, <, >, ", ') để hiển thị văn bản người dùng an toàn.
 * @param {string} str Chuỗi đầu vào
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Định dạng chuỗi thời gian ISO sang chuẩn ngày Việt Nam (dd/mm/yyyy, tùy chọn kèm giờ:phút).
 * @param {string} isoString Chuỗi thời gian ISO
 * @param {boolean} [includeTime=false] Có hiển thị giờ:phút hay không
 * @returns {string}
 */
export function formatDate(isoString, includeTime = false) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const opts = includeTime
    ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' };
  return d.toLocaleDateString('vi-VN', opts);
}

/**
 * Định dạng điểm số học tập với số chữ số thập phân cố định (trả về '—' nếu chưa có điểm).
 * @param {number|string|null} val Giá trị điểm số
 * @param {number} [digits=1] Số chữ số sau dấu phẩy
 * @returns {string}
 */
export function formatScore(val, digits = 1) {
  if (val === null || val === undefined || val === '') return 'Chờ chấm';
  const num = Number(val);
  return Number.isFinite(num) ? num.toFixed(digits) : '—';
}

/**
 * Render công thức Toán học bằng KaTeX (cả block độc lập lẫn inline $...$)
 */
export function renderMath(rootEl = document.body) {
  if (!rootEl) return;

  rootEl.querySelectorAll('[data-latex]').forEach((el) => {
    const tex = el.getAttribute('data-latex') || '';
    const displayMode = el.getAttribute('data-display') === 'true';
    if (window.katex && tex) {
      try {
        window.katex.render(tex, el, { throwOnError: false, displayMode });
      } catch {
        el.textContent = tex;
      }
    } else {
      el.textContent = tex;
    }
  });

  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(rootEl, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    } catch {
      // Bỏ qua lỗi cú pháp lẻ nếu có
    }
  }
}

/**
 * Sinh huy hiệu (Badge) chuẩn ngữ nghĩa cho đủ 9 trạng thái UI
 */
export function renderStatusBadge(status, customText = '') {
  const normalized = String(status || 'active').toLowerCase();
  const map = {
    active: { cls: 'cl-badge-active', icon: 'bi-check-circle-fill', text: 'Đang hoạt động' },
    completed: { cls: 'cl-badge-completed', icon: 'bi-patch-check-fill', text: 'Hoàn thành' },
    published: { cls: 'cl-badge-published', icon: 'bi-broadcast', text: 'Đã xuất bản' },
    graded: { cls: 'cl-badge-graded', icon: 'bi-check2-all', text: 'Đã chấm điểm' },
    pending: { cls: 'cl-badge-pending', icon: 'bi-hourglass-split', text: 'Đang chờ duyệt' },
    draft: { cls: 'cl-badge-draft', icon: 'bi-pencil-square', text: 'Bản nháp' },
    rejected: { cls: 'cl-badge-rejected', icon: 'bi-x-octagon-fill', text: 'Bị từ chối' },
    disabled: { cls: 'cl-badge-disabled', icon: 'bi-slash-circle', text: 'Vô hiệu hóa' },
    archived: { cls: 'cl-badge-archived', icon: 'bi-archive', text: 'Đã lưu trữ' },
    cancelled: { cls: 'cl-badge-cancelled', icon: 'bi-calendar-x', text: 'Đã hủy' },
    closed: { cls: 'cl-badge-closed', icon: 'bi-lock-fill', text: 'Đã đóng' },
    error: { cls: 'cl-badge-error', icon: 'bi-exclamation-triangle-fill', text: 'Lỗi' }
  };

  const cfg = map[normalized] || map.active;
  return `<span class="cl-badge ${cfg.cls}"><i class="bi ${cfg.icon}"></i> ${escapeHtml(customText || cfg.text)}</span>`;
}

/**
 * Sinh mã HTML cho trạng thái Loading Skeleton với số dòng tùy chỉnh.
 * @param {number} [rows=3] Số dòng khung chờ cần dựng
 * @returns {string}
 */
export function renderLoadingSkeleton(rows = 3) {
  let items = '';
  for (let i = 0; i < rows; i++) {
    items += `
      <div class="cl-card mb-3">
        <div class="cl-skeleton mb-2" style="height: 20px; width: 45%;"></div>
        <div class="cl-skeleton mb-2" style="height: 14px; width: 85%;"></div>
        <div class="cl-skeleton" style="height: 14px; width: 65%;"></div>
      </div>
    `;
  }
  return `
    <div role="status" aria-live="polite">
      <div class="d-flex align-items-center gap-2 text-secondary small mb-3">
        <div class="spinner-border spinner-border-sm text-primary" role="status"></div>
        <span>Đang đồng bộ dữ liệu học liệu CalculusLab...</span>
      </div>
      ${items}
    </div>
  `;
}

/**
 * Sinh mã HTML cho trạng thái Empty State kèm biểu tượng, mô tả và nút hành động khôi phục bộ lọc.
 * @param {object} [options] Cấu hình hiển thị Empty State
 * @returns {string}
 */
export function renderEmptyState({
  icon = 'bi-inbox',
  title = 'Không tìm thấy dữ liệu phù hợp',
  message = 'Hãy thử thay đổi từ khóa tìm kiếm, đặt lại bộ lọc hoặc thêm bản ghi mới.',
  actionText = 'Đặt lại bộ lọc',
  actionId = ''
} = {}) {
  return `
    <div class="cl-state-box my-2">
      <div class="fs-1 text-secondary mb-2"><i class="bi ${icon}"></i></div>
      <p class="h6 fw-bold mb-1">${escapeHtml(title)}</p>
      <p class="text-secondary small mb-3 mx-auto" style="max-width: 440px;">${escapeHtml(message)}</p>
      ${
        actionId
          ? `<button type="button" class="btn btn-soft-primary btn-sm" id="${actionId}"><i class="bi bi-arrow-counterclockwise"></i> ${escapeHtml(actionText)}</button>`
          : ''
      }
    </div>
  `;
}

/**
 * Trì hoãn thực thi hàm tìm kiếm (Debounce 250ms) để tối ưu hiệu năng DOM
 */
export function debounce(fn, delay = 250) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Sinh thanh phân trang chuẩn (mặc định 10 dòng/trang, tự khóa nút Đầu/Trước và Tiếp/Cuối ở biên)
 */
export function renderPaginationBar({ currentPage = 1, totalItems = 0, pageSize = 10 }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return '';

  const safePage = Math.min(totalPages, Math.max(1, Number(currentPage) || 1));
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);
  const isFirst = safePage <= 1;
  const isLast = safePage >= totalPages;

  const pages = [];
  const winStart = Math.max(1, safePage - 2);
  const winEnd = Math.min(totalPages, winStart + 4);
  const adjStart = Math.max(1, winEnd - 4);
  for (let p = adjStart; p <= winEnd; p++) {
    pages.push(p);
  }

  return `
    <nav class="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-2 border-top" aria-label="Phân trang danh sách">
      <span class="small text-secondary tabular-nums">
        Hiển thị <strong>${startIdx}–${endIdx}</strong> / <strong>${totalItems}</strong> bản ghi (Trang ${safePage}/${totalPages})
      </span>
      <div class="d-flex flex-wrap gap-1">
        <button type="button" class="btn btn-outline-neutral btn-sm" data-cl-page="1" ${isFirst ? 'disabled' : ''} aria-label="Trang đầu">« Đầu</button>
        <button type="button" class="btn btn-outline-neutral btn-sm" data-cl-page="${safePage - 1}" ${isFirst ? 'disabled' : ''} aria-label="Trang trước">‹ Trước</button>
        ${pages
          .map(
            (p) => `
            <button type="button" class="btn ${p === safePage ? 'btn-primary' : 'btn-outline-neutral'} btn-sm tabular-nums" data-cl-page="${p}" ${p === safePage ? 'aria-current="page"' : ''}>
              ${p}
            </button>
          `
          )
          .join('')}
        <button type="button" class="btn btn-outline-neutral btn-sm" data-cl-page="${safePage + 1}" ${isLast ? 'disabled' : ''} aria-label="Trang tiếp">Tiếp ›</button>
        <button type="button" class="btn btn-outline-neutral btn-sm" data-cl-page="${totalPages}" ${isLast ? 'disabled' : ''} aria-label="Trang cuối">Cuối »</button>
      </div>
    </nav>
  `;
}

/**
 * Gắn sự kiện click cho thanh phân trang và gọi callback khi người dùng đổi trang.
 * @param {HTMLElement|null} containerEl Phần tử chứa thanh phân trang
 * @param {(page: number) => void} onPageChange Callback nhận số trang mới
 */
export function bindPaginationEvents(containerEl, onPageChange) {
  if (!containerEl || typeof onPageChange !== 'function') return;
  containerEl.querySelectorAll('[data-cl-page]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.disabled) return;
      const targetPage = Number(btn.dataset.clPage);
      if (Number.isFinite(targetPage) && targetPage >= 1) {
        onPageChange(targetPage);
      }
    };
  });
}

/**
 * Khóa nút Submit (disabled + spinner) trong suốt quá trình xử lý bất đồng bộ để chống gửi trùng
 */
export async function withSubmitLock(btn, asyncFn) {
  if (!btn) return asyncFn();
  if (btn.disabled) return undefined;
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Đang xử lý...';
  try {
    return await asyncFn();
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btn.innerHTML = originalHtml;
  }
}

/**
 * Xuất bảng dữ liệu ra tệp CSV chuẩn UTF-8 kèm BOM (\uFEFF) để mở tiếng Việt trên Microsoft Excel không lỗi font
 */
export function exportToCsvFile(filename, headers = [], rows = []) {
  const sanitizeCsvCell = (val) => {
    let text = String(val ?? '').replace(/\r?\n/g, ' ').trim();
    if (/^[=+\-@]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  };

  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(','))
  ];
  const csvWithBom = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Xuất dữ liệu báo cáo ra tệp JSON định dạng đẹp (2 spaces)
 */
export function exportToJsonFile(filename, payload) {
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderErrorState({
  message = 'Không thể kết nối tới nguồn dữ liệu Mock API.',
  retryId = 'clRetryLoadBtn'
} = {}) {
  return `
    <div class="cl-state-box border-danger my-2" role="alert">
      <div class="fs-1 text-danger mb-2"><i class="bi bi-wifi-off"></i></div>
      <p class="h6 fw-bold text-danger mb-1">Đã xảy ra lỗi tải dữ liệu</p>
      <p class="text-secondary small mb-3">${escapeHtml(message)}</p>
      <a href="${window.location.pathname}" class="btn btn-primary btn-sm" id="${retryId}">
        <i class="bi bi-arrow-clockwise"></i> Kết nối &amp; Tải lại
      </a>
    </div>
  `;
}

/* ==========================================================================
   ĐIỀU KHIỂN 8 MÀN HÌNH DÙNG CHUNG (SHARED PAGES)
   ========================================================================== */

function initLoginPage() {
  renderGuestLayout();
  const demoHost = document.getElementById('demoAccountsHost');
  const form = document.getElementById('loginForm');
  const errBox = document.getElementById('loginErrorAlert');

  const navigateAfterLogin = (user) => {
    const nextParam = new URLSearchParams(window.location.search).get('next');
    window.location.href = resolveSafeNextPath(nextParam, user.role);
  };

  if (demoHost) {
    demoHost.innerHTML = DEMO_ACCOUNTS.map(
      (acc, idx) => `
      <div class="col-12 col-sm-6">
        <button type="button" class="cl-card p-3 w-100 text-start border" data-demo-idx="${idx}" style="cursor:pointer;">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="cl-badge ${acc.badgeClass}">${escapeHtml(acc.label)}</span>
            <i class="bi bi-arrow-right-circle text-primary"></i>
          </div>
          <div class="fw-bold small text-body">${escapeHtml(acc.fullName)}</div>
          <div class="text-secondary cl-caption">${escapeHtml(acc.email)}</div>
        </button>
      </div>
    `
    ).join('');

    demoHost.querySelectorAll('[data-demo-idx]').forEach((btn) => {
      btn.onclick = async () => {
        const acc = DEMO_ACCOUNTS[Number(btn.dataset.demoIdx)];
        try {
          const user = await loginWithCredentials(acc.email, acc.password);
          showToast(`Xin chào ${user.fullName}! Đang chuyển tới không gian ${getRoleLabel(user.role)}...`, 'success');
          setTimeout(() => navigateAfterLogin(user), 350);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      };
    });
  }

  document.getElementById('toggleLoginPwdBtn')?.addEventListener('click', () => {
    const inp = document.getElementById('loginPassword');
    if (!inp) return;
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errBox) errBox.hidden = true;
    const emailEl = document.getElementById('loginEmail');
    const pwdEl = document.getElementById('loginPassword');
    const email = emailEl?.value.trim() || '';
    const password = pwdEl?.value || '';

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const pwdValid = password.length >= 1;
    emailEl?.classList.toggle('is-invalid', !emailValid);
    pwdEl?.classList.toggle('is-invalid', !pwdValid);
    if (!emailValid || !pwdValid) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      try {
        const user = await loginWithCredentials(email, password);
        showToast(`Đăng nhập thành công (${user.fullName})!`, 'success');
        setTimeout(() => navigateAfterLogin(user), 350);
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        }
        showToast(err.message, 'danger');
      }
    });
  });
}

function initRegisterPage() {
  renderGuestLayout();
  const form = document.getElementById('registerForm');
  const msgBox = document.getElementById('registerResultBox');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('regFullName');
    const emailEl = document.getElementById('regEmail');
    const roleEl = document.getElementById('regRole');
    const deptEl = document.getElementById('regDepartment');
    const pwdEl = document.getElementById('regPassword');
    const confirmEl = document.getElementById('regConfirmPassword');

    const fullName = nameEl.value.trim();
    const email = emailEl.value.trim();
    const role = roleEl.value;
    const department = deptEl.value.trim();
    const password = pwdEl.value;
    const confirmPwd = confirmEl.value;

    const nameOk = fullName.length >= 3;
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const pwdOk = password.length >= 6;
    const confirmOk = confirmPwd.length >= 6 && password === confirmPwd;

    nameEl.classList.toggle('is-invalid', !nameOk);
    emailEl.classList.toggle('is-invalid', !emailOk);
    pwdEl.classList.toggle('is-invalid', !pwdOk);
    confirmEl.classList.toggle('is-invalid', !confirmOk);

    if (!nameOk || !emailOk) {
      showToast('Vui lòng nhập Họ tên hợp lệ và địa chỉ Email đúng chuẩn.', 'danger');
      return;
    }
    if (!pwdOk || !confirmOk) {
      showToast('Mật khẩu cần tối thiểu 6 ký tự và khớp với ô xác nhận mật khẩu.', 'danger');
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      try {
        const created = await registerAccount({ fullName, email, password, role, department });
        if (created.status === 'pending') {
          form.hidden = true;
          msgBox.hidden = false;
          msgBox.innerHTML = `
            <div class="text-center py-3">
              <div class="mb-2">${renderStatusBadge('pending', 'Đang chờ Quản trị viên phê duyệt')}</div>
              <h2 class="h5 fw-bold mb-2">Đã gửi hồ sơ đăng ký Giảng viên!</h2>
              <p class="text-secondary small mb-3">Tài khoản <strong>${escapeHtml(created.email)}</strong> đã được chuyển vào hàng đợi duyệt của Quản trị viên Từ Thị Trà My.</p>
              <a href="login.html" class="btn btn-primary">Quay về trang Đăng nhập</a>
            </div>
          `;
        } else {
          showToast('Đăng ký tài khoản Sinh viên thành công!', 'success');
          setTimeout(() => {
            window.location.href = getRoleHomePath('student');
          }, 450);
        }
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });
}

function initForgotPasswordPage() {
  renderGuestLayout();
  const step1 = document.getElementById('fpStep1Form');
  const step2 = document.getElementById('fpStep2Form');
  const step3 = document.getElementById('fpStep3Form');
  const badge = document.getElementById('fpStepIndicator');
  const maskedEmailEl = document.getElementById('fpMaskedEmail');
  const otpInput = document.getElementById('fpOtpInput');
  const otpFeedback = document.getElementById('fpOtpFeedback');
  const resendBtn = document.getElementById('fpResendOtpBtn');
  const changeEmailBtn = document.getElementById('fpChangeEmailBtn');
  if (!step1) return;

  const OTP_TTL_MS = 5 * 60 * 1000;
  const OTP_MAX_ATTEMPTS = 5;
  const RESEND_COOLDOWN_SEC = 30;

  let targetEmail = '';
  let generatedOtp = '';
  let otpExpiresAt = 0;
  let otpAttempts = 0;
  let cooldownTimer = null;

  function maskEmail(email) {
    const [local = '', domain = ''] = String(email || '').split('@');
    if (!domain) return 'email của bạn';
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  function generateSecureOtp() {
    if (window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return String(buf[0] % 1000000).padStart(6, '0');
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function startResendCooldown() {
    if (!resendBtn) return;
    if (cooldownTimer) clearInterval(cooldownTimer);
    let left = RESEND_COOLDOWN_SEC;
    resendBtn.disabled = true;
    resendBtn.textContent = `Gửi lại sau ${left}s`;
    cooldownTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
        resendBtn.disabled = false;
        resendBtn.textContent = 'Gửi lại mã OTP';
      } else {
        resendBtn.textContent = `Gửi lại sau ${left}s`;
      }
    }, 1000);
  }

  function issueOtp() {
    generatedOtp = generateSecureOtp();
    otpExpiresAt = Date.now() + OTP_TTL_MS;
    otpAttempts = 0;
    const masked = maskEmail(targetEmail);
    if (maskedEmailEl) maskedEmailEl.textContent = masked;
    if (otpInput) {
      otpInput.value = '';
      otpInput.classList.remove('is-invalid');
    }
    startResendCooldown();
    showToast(`Đã gửi mã xác thực OTP tới ${masked}. Vui lòng kiểm tra hộp thư.`, 'info');
  }

  otpInput?.addEventListener('input', () => {
    otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6);
    otpInput.classList.remove('is-invalid');
  });

  resendBtn?.addEventListener('click', () => {
    if (!targetEmail || resendBtn.disabled) return;
    issueOtp();
  });

  changeEmailBtn?.addEventListener('click', () => {
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    targetEmail = '';
    generatedOtp = '';
    otpExpiresAt = 0;
    otpAttempts = 0;
    step2.hidden = true;
    step1.hidden = false;
    badge.textContent = 'Bước 1/3 · Xác minh Email';
    if (resendBtn) {
      resendBtn.disabled = false;
      resendBtn.textContent = 'Gửi lại mã OTP';
    }
  });

  step1.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById('fpEmail');
    const email = (emailEl?.value || '').trim().toLowerCase();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    emailEl?.classList.toggle('is-invalid', !emailValid);
    if (!emailValid) {
      showToast('Vui lòng nhập địa chỉ email tài khoản hợp lệ.', 'danger');
      return;
    }

    const submitBtn = step1.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      try {
        const users = await getCollection('users');
        const exists = users.find((u) => String(u.email || '').toLowerCase() === email);
        if (!exists) {
          emailEl?.classList.add('is-invalid');
          showToast('Không tìm thấy tài khoản nào đăng ký với email này!', 'danger');
          return;
        }
        emailEl?.classList.remove('is-invalid');
        targetEmail = email;
        step1.hidden = true;
        step2.hidden = false;
        badge.textContent = 'Bước 2/3 · Xác thực OTP';
        issueOtp();
      } catch (err) {
        showToast(err.message || 'Không thể kiểm tra email lúc này.', 'danger');
      }
    });
  });

  step2.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = (otpInput?.value || '').trim();
    if (!/^\d{6}$/.test(code)) {
      if (otpFeedback) otpFeedback.textContent = 'Vui lòng nhập đủ 6 chữ số OTP.';
      otpInput?.classList.add('is-invalid');
      showToast('Vui lòng nhập đủ 6 chữ số OTP.', 'danger');
      return;
    }
    if (!generatedOtp || Date.now() > otpExpiresAt) {
      if (otpFeedback) otpFeedback.textContent = 'Mã OTP đã hết hạn. Vui lòng bấm Gửi lại mã OTP.';
      otpInput?.classList.add('is-invalid');
      showToast('Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.', 'danger');
      return;
    }
    if (otpAttempts >= OTP_MAX_ATTEMPTS) {
      generatedOtp = '';
      if (otpFeedback) otpFeedback.textContent = 'Bạn đã nhập sai quá số lần quy định. Vui lòng gửi lại mã mới.';
      otpInput?.classList.add('is-invalid');
      showToast('Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã OTP mới.', 'danger');
      return;
    }
    if (code !== generatedOtp) {
      otpAttempts += 1;
      const remain = Math.max(0, OTP_MAX_ATTEMPTS - otpAttempts);
      if (remain === 0) {
        generatedOtp = '';
        if (otpFeedback) otpFeedback.textContent = 'Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã OTP mới.';
        showToast('Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã OTP mới.', 'danger');
      } else {
        if (otpFeedback) otpFeedback.textContent = `Mã OTP chưa chính xác (còn ${remain} lần thử).`;
        showToast(`Mã OTP chưa chính xác. Bạn còn ${remain} lần thử.`, 'danger');
      }
      otpInput?.classList.add('is-invalid');
      return;
    }
    generatedOtp = '';
    otpExpiresAt = 0;
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    otpInput?.classList.remove('is-invalid');
    step2.hidden = true;
    step3.hidden = false;
    badge.textContent = 'Bước 3/3 · Tạo mật khẩu mới';
    showToast('Xác thực OTP hợp lệ! Vui lòng đặt mật khẩu mới.', 'success');
  });

  step3.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPwd = document.getElementById('fpNewPassword').value;
    const confirmPwd = document.getElementById('fpConfirmPassword').value;
    if (newPwd.length < 6 || newPwd !== confirmPwd) {
      showToast('Mật khẩu mới phải từ 6 ký tự và trùng khớp ở cả hai ô.', 'danger');
      return;
    }
    await resetUserPassword(targetEmail, newPwd);
    showToast('Đặt lại mật khẩu thành công! Đang chuyển về trang Đăng nhập...', 'success');
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 600);
  });
}

async function initProfilePage() {
  const session = await enforceRole(['student', 'lecturer', 'admin']);
  if (!session) return;
  await renderAuthenticatedShell('Hồ sơ cá nhân');

  const host = document.getElementById('profilePageHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(2);

  let rewards = DEFAULT_REWARDS;
  try {
    const loaded = await getCollection('rewards');
    if (Array.isArray(loaded) && loaded.length) rewards = loaded;
  } catch (err) {
    if ((new URLSearchParams(window.location.search).get('state') || '').toLowerCase() === 'error') {
      host.innerHTML = renderErrorState({ message: err.message });
      return;
    }
    rewards = DEFAULT_REWARDS;
  }

  let u = session.user;
  let draftType = u.avatarType || 'initials';
  let draftValue = u.avatarValue || 'indigo';
  let activeStudioTab = draftType === 'upload' ? 'upload' : draftType === 'preset' ? 'preset' : 'initials';
  let uploadMetaNote = '';
  let draftProfileForm = {
    fullName: u.fullName || '',
    department: u.department || '',
    className: u.className || ''
  };

  function captureUnsavedProfileInputs() {
    const nameInp = document.getElementById('pfFullName');
    const deptInp = document.getElementById('pfDepartment');
    const classInp = document.getElementById('pfClassName');
    if (nameInp) draftProfileForm.fullName = nameInp.value;
    if (deptInp) draftProfileForm.department = deptInp.value;
    if (classInp) draftProfileForm.className = classInp.value;
  }

  function renderProfileView() {
    captureUnsavedProfileInputs();
    const ownedSet = new Set(u.ownedRewards || ['frame-default', 'theme-indigo', 'pattern-clean', 'skin-default']);
    const ownedFrames = rewards.filter((r) => r.category === 'frame' && (ownedSet.has(r.id) || r.cost === 0));
    const ownedTitles = rewards.filter((r) => r.category === 'title' && r.subtype === 'title' && ownedSet.has(r.id));
    const titleLabel = getUserTitleLabel(u.equippedTitle);

    host.innerHTML = `
      <div class="row g-4">
        <!-- Cột trái: Thẻ định danh + Đổi nhanh Khung viền & Danh hiệu đã mở -->
        <div class="col-12 col-lg-4 d-flex flex-column gap-4">
          <div class="cl-card text-center">
            <div class="position-relative d-inline-block mx-auto mb-3">
              <div id="profileHeroAvatarBox">
                ${renderUserAvatar(u, { size: 96 })}
              </div>
              <button
                type="button"
                class="cl-av-quick-edit"
                id="quickJumpUploadBtn"
                title="Tải ảnh đại diện mới"
                aria-label="Đổi ảnh đại diện"
              >
                <i class="bi bi-camera-fill"></i>
              </button>
            </div>

            <h2 class="h5 fw-bold mb-1">${escapeHtml(u.fullName)}</h2>
            ${
              titleLabel
                ? `<div class="mb-2"><span class="cl-user-title-pill"><i class="bi bi-award-fill"></i> ${escapeHtml(titleLabel)}</span></div>`
                : ''
            }
            <p class="text-secondary small mb-2">${escapeHtml(u.email)}</p>
            <div class="d-flex justify-content-center gap-2 mb-3">
              <span class="cl-badge cl-badge-primary">${getRoleLabel(u.role)}</span>
              ${renderStatusBadge(u.status)}
            </div>

            <div class="p-3 rounded-3 bg-body-tertiary border text-start small tabular-nums mb-3">
              <div class="mb-1"><strong>Mã định danh:</strong> ${escapeHtml(u.code || 'CL-01')}</div>
              <div class="mb-1"><strong>Đơn vị:</strong> ${escapeHtml(u.department || 'ĐH Thủy Lợi')}</div>
              <div><strong>Tích lũy:</strong> ${u.streakDays ?? 0} ngày · <strong class="text-primary">${Number(u.xp ?? 0).toLocaleString('vi-VN')} XP</strong></div>
            </div>

            <a href="xp-shop.html" class="btn btn-soft-primary btn-sm w-100">
              <i class="bi bi-gem"></i> Mở Cửa hàng Đổi thưởng XP
            </a>
          </div>

          <!-- Tủ đồ Khung viền & Danh hiệu đã mở khóa -->
          <div class="cl-card">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h2 class="h6 fw-bold mb-0"><i class="bi bi-stars text-warning me-1"></i>Khung viền &amp; Danh hiệu</h2>
              <a href="xp-shop.html" class="cl-caption text-decoration-none">+Đổi thêm</a>
            </div>

            <label for="profileEquipFrameSelect" class="form-label cl-caption text-secondary mb-1">Khung viền đang sở hữu (${ownedFrames.length})</label>
            <select id="profileEquipFrameSelect" class="form-select form-select-sm mb-3">
              ${ownedFrames
                .map(
                  (f) => `<option value="${f.id}" ${(u.equippedFrame || 'frame-default') === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
                )
                .join('')}
            </select>

            <label for="profileEquipTitleSelect" class="form-label cl-caption text-secondary mb-1">Danh hiệu học thuật (${ownedTitles.length})</label>
            <select id="profileEquipTitleSelect" class="form-select form-select-sm">
              <option value="">— Không hiển thị danh hiệu —</option>
              ${ownedTitles
                .map(
                  (t) => `<option value="${t.id}" ${u.equippedTitle === t.id ? 'selected' : ''}>${escapeHtml(t.titleText || t.name)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>

        <!-- Cột phải: Studio Đổi Avatar 3 chế độ + Cập nhật Hồ sơ -->
        <div class="col-12 col-lg-8 d-flex flex-column gap-4">
          <section class="cl-card" id="avatar-studio">
            <div class="cl-card-header flex-wrap">
              <div>
                <h2 class="h6 fw-bold mb-0"><i class="bi bi-person-bounding-box text-primary me-1"></i>Tùy chỉnh Ảnh đại diện cá nhân (Avatar Studio)</h2>
                <span class="text-secondary cl-caption">Hỗ trợ tải ảnh từ máy (tự cắt vuông 200×200px nén Base64), 10 mẫu SVG Toán học và Chữ cái đầu</span>
              </div>
              <button type="button" class="btn btn-outline-neutral btn-sm" id="resetDefaultAvatarBtn">
                <i class="bi bi-arrow-counterclockwise"></i> Khôi phục mặc định
              </button>
            </div>

            <!-- Khung Xem trước trực tiếp (Live Preview lồng sẵn Khung viền XP đang đeo) -->
            <div class="p-3 rounded-3 border bg-body-tertiary d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
              <div class="d-flex align-items-center gap-3">
                <div id="avatarLivePreviewBox">
                  ${renderUserAvatar(u, { size: 84, avatarTypeOverride: draftType, avatarValueOverride: draftValue })}
                </div>
                <div>
                  <span class="cl-badge cl-badge-accent mb-1">Xem trước trực tiếp (Live Preview)</span>
                  <div class="fw-bold small">${escapeHtml(u.fullName)}</div>
                  <div class="text-secondary cl-caption" id="avatarPreviewModeText">
                    ${
                      draftType === 'upload'
                        ? `Ảnh tải lên từ máy ${uploadMetaNote ? `(${uploadMetaNote})` : '(200×200px Base64)'}`
                        : draftType === 'preset'
                        ? 'Avatar SVG chủ đề Toán / STEM'
                        : 'Avatar Chữ cái đầu (Initials)'
                    }
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-primary" id="saveAvatarStudioBtn">
                <i class="bi bi-check2-circle"></i> Lưu Avatar
              </button>
            </div>

            <!-- 3 Tab Chế độ chọn Avatar -->
            <div class="d-flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Chế độ chọn ảnh đại diện">
              <button type="button" role="tab" aria-selected="${activeStudioTab === 'upload' ? 'true' : 'false'}" class="btn btn-sm ${activeStudioTab === 'upload' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="upload">
                <i class="bi bi-upload"></i> 1. Tải ảnh lên (.JPG/.PNG/.WEBP)
              </button>
              <button type="button" role="tab" aria-selected="${activeStudioTab === 'preset' ? 'true' : 'false'}" class="btn btn-sm ${activeStudioTab === 'preset' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="preset">
                <i class="bi bi-bezier2"></i> 2. Bộ SVG Toán &amp; STEM (10 mẫu)
              </button>
              <button type="button" role="tab" aria-selected="${activeStudioTab === 'initials' ? 'true' : 'false'}" class="btn btn-sm ${activeStudioTab === 'initials' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="initials">
                <i class="bi bi-fonts"></i> 3. Chữ cái đầu &amp; Màu nền
              </button>
            </div>

            <!-- Nội dung Tab 1: Upload từ máy -->
            <div id="avTabUploadPane" ${activeStudioTab === 'upload' ? '' : 'hidden'}>
              <div class="p-4 rounded-3 border border-dashed text-center bg-body-tertiary">
                <i class="bi bi-cloud-arrow-up-fill fs-2 text-primary d-block mb-2"></i>
                <label for="avatarFileInput" class="small fw-medium mb-1 d-block">Chọn ảnh chân dung từ máy tính của bạn</label>
                <p class="cl-caption text-secondary mb-3">
                  Hệ thống tự động cắt vuông chính giữa <code>200×200px</code> (JPEG 0.8) sang Base64 — nhẹ dưới 25KB, không bao giờ lỗi đường dẫn trên <code>file://</code> hay Live Server.
                </p>
                <input type="file" id="avatarFileInput" accept="image/jpeg,image/png,image/webp" class="form-control form-control-sm mx-auto" style="max-width: 340px;" aria-label="Chọn tệp ảnh đại diện từ máy tính" />
              </div>
            </div>

            <!-- Nội dung Tab 2: 10 Mẫu SVG Toán / Giải tích -->
            <div id="avTabPresetPane" ${activeStudioTab === 'preset' ? '' : 'hidden'}>
              <div class="row g-2">
                ${AVATAR_PRESETS.map(
                  (p) => `
                  <div class="col-6 col-sm-4 col-md-3 col-xl-2">
                    <div class="cl-preset-option ${draftType === 'preset' && draftValue === p.id ? 'active' : ''}" data-pick-preset="${p.id}">
                      <div class="mx-auto mb-1" style="width:48px;height:48px;border-radius:50%;overflow:hidden;">${uniquifyAvatarSvg(p.svg)}</div>
                      <div class="cl-caption fw-medium text-truncate">${escapeHtml(p.name)}</div>
                    </div>
                  </div>
                `
                ).join('')}
              </div>
            </div>

            <!-- Nội dung Tab 3: Chữ cái đầu & Bảng màu -->
            <div id="avTabInitialsPane" ${activeStudioTab === 'initials' ? '' : 'hidden'}>
              <p class="small text-secondary mb-2">Chọn màu nền chuyển sắc cho chữ cái viết tắt <strong>${escapeHtml(getInitials(draftProfileForm.fullName || u.fullName))}</strong>:</p>
              <div class="d-flex flex-wrap gap-3 align-items-center py-1">
                ${AVATAR_INITIAL_COLORS.map(
                  (c) => `
                  <button
                    type="button"
                    class="cl-color-swatch-btn ${draftType === 'initials' && draftValue === c.id ? 'active' : ''}"
                    style="background: ${c.gradient};"
                    data-pick-initial-color="${c.id}"
                    title="${escapeHtml(c.name)}"
                    aria-label="${escapeHtml(c.name)}"
                  ></button>
                `
                ).join('')}
              </div>
            </div>
          </section>

          <!-- Form Cập nhật thông tin cá nhân -->
          <form id="updateProfileForm" class="cl-card" novalidate>
            <h2 class="h6 fw-bold mb-3">Cập nhật thông tin học vụ</h2>
            <div class="row g-3 mb-3">
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfFullName">Họ và tên <span class="text-danger">*</span></label>
                <input type="text" id="pfFullName" class="form-control" value="${escapeHtml(draftProfileForm.fullName)}" required />
                <div class="invalid-feedback">Họ và tên cần tối thiểu 3 ký tự.</div>
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfEmailFixed">Email đăng nhập (Cố định)</label>
                <input type="email" id="pfEmailFixed" class="form-control" value="${escapeHtml(u.email)}" disabled />
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfDepartment">Khoa / Bộ môn</label>
                <input type="text" id="pfDepartment" class="form-control" value="${escapeHtml(draftProfileForm.department)}" />
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfClassName">Lớp quản lý / Phụ trách</label>
                <input type="text" id="pfClassName" class="form-control" value="${escapeHtml(draftProfileForm.className)}" />
              </div>
            </div>
            <div class="d-flex justify-content-end">
              <button type="submit" class="btn btn-primary"><i class="bi bi-check2-circle"></i> Lưu thay đổi hồ sơ</button>
            </div>
          </form>
        </div>
      </div>
    `;

    bindProfileEvents();
  }

  function updateOnlyLivePreview() {
    const box = document.getElementById('avatarLivePreviewBox');
    if (box) {
      box.innerHTML = renderUserAvatar(u, {
        size: 84,
        avatarTypeOverride: draftType,
        avatarValueOverride: draftValue
      });
    }
  }

  function bindProfileEvents() {
    document.getElementById('quickJumpUploadBtn')?.addEventListener('click', () => {
      activeStudioTab = 'upload';
      renderProfileView();
      document.getElementById('avatarFileInput')?.click();
    });

    host.querySelectorAll('[data-av-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeStudioTab = btn.dataset.avTab;
        renderProfileView();
      };
    });

    document.getElementById('avatarFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const base64 = await cropAndCompressAvatarImage(file);
        draftType = 'upload';
        draftValue = base64;
        const approxKb = Math.max(1, Math.round((base64.length * 0.75) / 1024));
        uploadMetaNote = `200×200px · ~${approxKb} KB`;
        renderProfileView();
        showToast(`Đã cắt vuông & nén ảnh thành công (~${approxKb} KB). Nhấn "Lưu Avatar" để áp dụng!`, 'info');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    host.querySelectorAll('[data-pick-preset]').forEach((card) => {
      card.onclick = () => {
        draftType = 'preset';
        draftValue = card.dataset.pickPreset;
        host.querySelectorAll('[data-pick-preset]').forEach((el) => el.classList.remove('active'));
        card.classList.add('active');
        updateOnlyLivePreview();
      };
    });

    host.querySelectorAll('[data-pick-initial-color]').forEach((sw) => {
      sw.onclick = () => {
        draftType = 'initials';
        draftValue = sw.dataset.pickInitialColor;
        host.querySelectorAll('[data-pick-initial-color]').forEach((el) => el.classList.remove('active'));
        sw.classList.add('active');
        updateOnlyLivePreview();
      };
    });

    document.getElementById('saveAvatarStudioBtn')?.addEventListener('click', async (e) => {
      await withSubmitLock(e.currentTarget, async () => {
        u = await updateCurrentUserProfile({
          avatarType: draftType,
          avatarValue: draftValue
        });
        launchFormulaConfetti(false);
        renderProfileView();
        showToast('Đã lưu và đồng bộ Avatar mới trên Topbar, Sidebar, Hồ sơ & Bảng xếp hạng!', 'success');
      });
    });

    document.getElementById('resetDefaultAvatarBtn')?.addEventListener('click', async () => {
      draftType = 'initials';
      draftValue = 'indigo';
      activeStudioTab = 'initials';
      u = await updateCurrentUserProfile({
        avatarType: 'initials',
        avatarValue: 'indigo'
      });
      renderProfileView();
      showToast('Đã khôi phục Avatar chữ cái mặc định!', 'info');
    });

    document.getElementById('profileEquipFrameSelect')?.addEventListener('change', async (e) => {
      u = await updateCurrentUserProfile({ equippedFrame: e.target.value });
      renderProfileView();
      showToast('Đã cập nhật Khung viền Avatar đang đeo!', 'success');
    });

    document.getElementById('profileEquipTitleSelect')?.addEventListener('change', async (e) => {
      u = await updateCurrentUserProfile({ equippedTitle: e.target.value });
      renderProfileView();
      showToast('Đã cập nhật Danh hiệu hiển thị dưới tên!', 'success');
    });

    document.getElementById('updateProfileForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nameEl = document.getElementById('pfFullName');
      const fullName = nameEl.value.trim();
      const department = document.getElementById('pfDepartment').value.trim();
      const className = document.getElementById('pfClassName').value.trim();
      const nameOk = fullName.length >= 3;
      nameEl.classList.toggle('is-invalid', !nameOk);
      if (!nameOk) {
        showToast('Họ và tên phải có tối thiểu 3 ký tự.', 'danger');
        return;
      }
      const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
      await withSubmitLock(submitBtn, async () => {
        u = await updateCurrentUserProfile({ fullName, department, className });
        draftProfileForm = { fullName, department, className };
        await syncSessionUser();
        renderProfileView();
        showToast('Đã lưu thông tin hồ sơ cá nhân thành công!', 'success');
      });
    });
  }

  renderProfileView();
}

async function initSettingsPage() {
  const session = await enforceRole(['student', 'lecturer', 'admin']);
  if (!session) return;
  await renderAuthenticatedShell('Cài đặt hệ thống');

  const host = document.getElementById('settingsPageHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  let settings = {};
  let rewards = DEFAULT_REWARDS;
  try {
    const [loadedSettings, loadedRewards] = await Promise.all([
      getCollection('settings'),
      getCollection('rewards')
    ]);
    settings = loadedSettings || {};
    rewards = Array.isArray(loadedRewards) && loadedRewards.length ? loadedRewards : DEFAULT_REWARDS;
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
    return;
  }
  let u = session.user;

  function renderSettingsView() {
    const isDark = getSavedTheme() === 'dark';
    const ownedSet = new Set(u.ownedRewards || ['frame-default', 'theme-indigo', 'pattern-clean', 'skin-default']);
    const ownedThemes = rewards.filter((r) => r.category === 'theme' && (ownedSet.has(r.id) || r.cost === 0));
    const ownedPatterns = rewards.filter((r) => r.category === 'canvas' && r.subtype === 'pattern' && (ownedSet.has(r.id) || r.cost === 0));
    const hasGlassSkin = ownedSet.has('skin-glass');
    const hasConfetti = ownedSet.has('effect-formula-confetti');

    host.innerHTML = `
      <div class="row g-4">
        <div class="col-12 col-lg-7 d-flex flex-column gap-4">
          <div class="cl-card">
            <h2 class="h6 fw-bold mb-3">Tùy chỉnh Giao diện Sáng/Tối &amp; Công tắc tính năng</h2>
            <div class="d-flex flex-column gap-3">
              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <label for="stDarkSwitch" class="fw-bold small d-block mb-0" style="cursor:pointer;">Chế độ giao diện Tối (Soft Charcoal-Indigo)</label>
                  <div class="text-secondary cl-caption">Đồng bộ tức thì trên toàn bộ trang và đồ thị Canvas</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="stDarkSwitch" aria-label="Bật tắt chế độ giao diện Tối" ${isDark ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <label for="stEmailNotifSwitch" class="fw-bold small d-block mb-0" style="cursor:pointer;">Thông báo điểm chấm &amp; nhận xét mới</label>
                  <div class="text-secondary cl-caption">Hiển thị huy hiệu số thông báo chưa đọc trên Topbar</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="stEmailNotifSwitch" aria-label="Thông báo điểm chấm và nhận xét mới" ${settings.emailNotifications !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <label for="stAutoSaveSwitch" class="fw-bold small d-block mb-0" style="cursor:pointer;">Tự động lưu nháp bài luyện tập</label>
                  <div class="text-secondary cl-caption">Giữ nguyên sổ tay ghi chú và trạng thái thẻ Flashcards</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="stAutoSaveSwitch" aria-label="Tự động lưu nháp bài luyện tập" ${settings.autoSavePractice !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <label for="stExamRemindSwitch" class="fw-bold small d-block mb-0" style="cursor:pointer;">Nhắc nhở lịch thi bấm giờ trước 30 phút</label>
                  <div class="text-secondary cl-caption">Cảnh báo các đề kiểm tra sắp đóng nộp</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="stExamRemindSwitch" aria-label="Nhắc nhở lịch thi bấm giờ trước 30 phút" ${settings.examReminder !== false ? 'checked' : ''} />
                </div>
              </div>
            </div>
          </div>

          <!-- Kho giao diện đã mở khóa từ XP Shop -->
          <div class="cl-card" id="unlocked-skins">
            <div class="cl-card-header flex-wrap">
              <div>
                <h2 class="h6 fw-bold mb-0"><i class="bi bi-palette2 text-primary me-1"></i>Kho giao diện đã mở khóa (XP Shop)</h2>
                <span class="text-secondary cl-caption">Chuyển đổi nhanh giữa các gói Bảng màu, Họa tiết nền và Thẻ kính mờ bạn đã sở hữu</span>
              </div>
              <a href="xp-shop.html" class="btn btn-soft-primary btn-sm"><i class="bi bi-gem"></i> Đổi thêm vật phẩm</a>
            </div>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label for="stAccentThemeSelect" class="form-label small fw-medium">Bảng màu chủ đạo (${ownedThemes.length} gói)</label>
                <select id="stAccentThemeSelect" class="form-select form-select-sm">
                  ${ownedThemes
                    .map(
                      (t) => `<option value="${t.id}" ${(u.equippedTheme || 'theme-indigo') === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="col-12 col-md-6">
                <label for="stPatternSelect" class="form-label small fw-medium">Nền họa tiết trang web (${ownedPatterns.length} gói)</label>
                <select id="stPatternSelect" class="form-select form-select-sm">
                  ${ownedPatterns
                    .map(
                      (p) => `<option value="${p.id}" ${(u.equippedPattern || 'pattern-clean') === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="col-12 col-md-6">
                <div class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                  <div>
                    <label for="stGlassSkinSwitch" class="small fw-medium d-block mb-0" style="cursor:pointer;">Thẻ kính mờ Glassmorphism</label>
                    <div class="cl-caption text-secondary">${hasGlassSkin ? 'Đã mở khóa' : 'Chưa mở khóa (1.500 XP)'}</div>
                  </div>
                  <div class="form-check form-switch m-0">
                    <input class="form-check-input" type="checkbox" role="switch" id="stGlassSkinSwitch" aria-label="Bật tắt thẻ kính mờ Glassmorphism" ${u.equippedSkin === 'skin-glass' ? 'checked' : ''} ${hasGlassSkin ? '' : 'disabled'} />
                  </div>
                </div>
              </div>

              <div class="col-12 col-md-6">
                <div class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                  <div>
                    <label for="stConfettiSwitch" class="small fw-medium d-block mb-0" style="cursor:pointer;">Pháo giấy Công thức</label>
                    <div class="cl-caption text-secondary">${hasConfetti ? 'Đã mở khóa' : 'Chưa mở khóa (700 XP)'}</div>
                  </div>
                  <div class="form-check form-switch m-0">
                    <input class="form-check-input" type="checkbox" role="switch" id="stConfettiSwitch" aria-label="Bật tắt hiệu ứng pháo giấy công thức" ${u.equippedEffect === 'effect-formula-confetti' ? 'checked' : ''} ${hasConfetti ? '' : 'disabled'} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-12 col-lg-5 d-flex flex-column gap-4">
          <!-- Cấu hình Cổng AI Hybrid an toàn qua sessionStorage (Sạch tuyệt đối VP-01) -->
          <div class="cl-card cl-ai-card" id="ai-gateway-settings">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <h2 class="h6 fw-bold mb-0"><i class="bi bi-stars text-primary me-1"></i>Cổng AI Giải tích Hybrid (Gemini Session Key)</h2>
              <span class="cl-badge ${hasGeminiSessionKey() ? 'cl-badge-completed' : 'cl-badge-accent'}" id="stAiModeBadge">
                ${hasGeminiSessionKey() ? 'Gemini 2.5 Flash Live' : 'Smart Rule-Based AI'}
              </span>
            </div>
            <p class="text-secondary small mb-3">
              Dán Gemini API Key của riêng bạn để nâng cấp sang mô hình ngôn ngữ trực tuyến. Khóa chỉ lưu tạm trong <code>sessionStorage</code> (tự xóa khi đóng tab, <strong>không hardcode</strong> trong mã nguồn). Khi để trống hoặc ngoại tuyến, cả 3 tính năng AI tự động chạy bằng <strong>Smart Rule-Based Calculus AI Engine</strong> đọc dữ liệu thật từ <code>db.json</code>.
            </p>
            <label for="stGeminiApiKeyInput" class="form-label small fw-medium mb-1">Gemini API Key tạm thời (Tùy chọn)</label>
            <div class="input-group input-group-sm mb-2">
              <input
                type="password"
                id="stGeminiApiKeyInput"
                class="form-control"
                placeholder="AIzaSy... (Để trống nếu dùng Smart Rule-Based AI)"
                value="${escapeHtml(getGeminiSessionKey())}"
                autocomplete="off"
              />
              <button type="button" class="btn btn-outline-neutral" id="stToggleGeminiKeyBtn" aria-label="Hiện hoặc ẩn Gemini API Key">
                <i class="bi bi-eye"></i>
              </button>
            </div>
            <div class="cl-caption text-secondary mb-3" id="stGeminiKeyHint">
              ${
                hasGeminiSessionKey()
                  ? `Đang kích hoạt khóa phiên: <strong>${escapeHtml(getMaskedGeminiKeyPreview())}</strong>`
                  : 'Chưa gắn API Key — hệ thống đang vận hành ổn định bằng Smart Rule-Based AI nội bộ.'
              }
            </div>
            <div class="d-flex flex-wrap gap-2">
              <button type="button" class="btn btn-primary btn-sm" id="stSaveGeminiKeyBtn">
                <i class="bi bi-key-fill"></i> Lưu vào sessionStorage
              </button>
              <button type="button" class="btn btn-outline-neutral btn-sm" id="stClearGeminiKeyBtn">
                <i class="bi bi-trash3"></i> Xóa Key phiên
              </button>
            </div>
          </div>

          <div class="cl-card">
            <h2 class="h6 fw-bold mb-2">Quản lý Dữ liệu Mock API (db.json)</h2>
            <p class="text-secondary small mb-3">
              Nếu bạn vừa thực hiện nhiều thao tác CRUD thử nghiệm (thêm bài giảng, đổi thưởng XP, nộp đề thi) và muốn đưa toàn bộ hệ thống về dữ liệu chuẩn ban đầu để quay video OBS:
            </p>
            <button type="button" class="btn btn-outline-danger mt-auto" id="resetMockDbBtn">
              <i class="bi bi-arrow-counterclockwise"></i> Khôi phục dữ liệu gốc db.json
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('stDarkSwitch')?.addEventListener('change', (e) => {
      const mode = e.target.checked ? 'dark' : 'light';
      applyTheme(mode);
      updateRecord('settings', 1, { theme: mode });
      showToast(`Đã chuyển sang chế độ giao diện ${mode === 'dark' ? 'Tối' : 'Sáng'}!`, 'info');
    });

    const bindToggle = (id, key) => {
      document.getElementById(id)?.addEventListener('change', async (e) => {
        await updateRecord('settings', 1, { [key]: e.target.checked });
        showToast('Đã lưu tùy chọn cài đặt thành công!', 'success');
      });
    };
    bindToggle('stEmailNotifSwitch', 'emailNotifications');
    bindToggle('stAutoSaveSwitch', 'autoSavePractice');
    bindToggle('stExamRemindSwitch', 'examReminder');

    document.getElementById('stAccentThemeSelect')?.addEventListener('change', async (e) => {
      const reward = rewards.find((r) => r.id === e.target.value);
      if (!reward) return;
      u = await updateCurrentUserProfile(buildEquipPatch(u, reward, false));
      showToast(`Đã áp dụng bảng màu "${reward.name}"!`, 'success');
    });

    document.getElementById('stPatternSelect')?.addEventListener('change', async (e) => {
      const reward = rewards.find((r) => r.id === e.target.value);
      if (!reward) return;
      u = await updateCurrentUserProfile({ equippedPattern: reward.id });
      showToast(`Đã áp dụng nền "${reward.name}"!`, 'success');
    });

    document.getElementById('stGlassSkinSwitch')?.addEventListener('change', async (e) => {
      u = await updateCurrentUserProfile({ equippedSkin: e.target.checked ? 'skin-glass' : 'skin-default' });
      showToast(e.target.checked ? 'Đã bật giao diện Thẻ kính mờ Glassmorphism!' : 'Đã quay về thẻ phẳng tiêu chuẩn.', 'info');
    });

    document.getElementById('stConfettiSwitch')?.addEventListener('change', async (e) => {
      u = await updateCurrentUserProfile({ equippedEffect: e.target.checked ? 'effect-formula-confetti' : '' });
      if (e.target.checked) launchFormulaConfetti(true);
      showToast(e.target.checked ? 'Đã bật hiệu ứng Pháo giấy Công thức!' : 'Đã tắt hiệu ứng Pháo giấy.', 'info');
    });

    document.getElementById('stToggleGeminiKeyBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('stGeminiApiKeyInput');
      if (!inp) return;
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    document.getElementById('stSaveGeminiKeyBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('stGeminiApiKeyInput');
      const val = (inp?.value || '').trim();
      if (!val) {
        clearGeminiSessionKey();
        renderSettingsView();
        showToast('Đã chuyển về chế độ Smart Rule-Based AI mặc định.', 'info');
        return;
      }
      if (val.length < 16) {
        showToast('Gemini API Key cần tối thiểu 16 ký tự hợp lệ (hoặc để trống để dùng Rule-Based AI).', 'warning');
        return;
      }
      setGeminiSessionKey(val);
      renderSettingsView();
      showToast('Đã lưu tạm Gemini API Key vào sessionStorage cho phiên làm việc hiện tại!', 'success');
    });

    document.getElementById('stClearGeminiKeyBtn')?.addEventListener('click', () => {
      clearGeminiSessionKey();
      renderSettingsView();
      showToast('Đã xóa Gemini API Key khỏi sessionStorage. Đang dùng Smart Rule-Based AI.', 'info');
    });

    document.getElementById('resetMockDbBtn')?.addEventListener('click', async () => {
      const { confirmed } = await confirmAction({
        title: 'Khôi phục dữ liệu gốc từ db.json',
        message: 'Mọi bản ghi thử nghiệm trong localStorage sẽ được đặt lại về dữ liệu chuẩn ban đầu của Giải tích 1 & 2. Tiếp tục?',
        confirmText: 'Khôi phục ngay',
        variant: 'danger'
      });
      if (!confirmed) return;
      await resetDatabase();
      await syncSessionUser();
      showToast('Đã khôi phục toàn bộ cơ sở dữ liệu mẫu ban đầu!', 'success');
      setTimeout(() => window.location.reload(), 500);
    });
  }

  renderSettingsView();
}

async function initNotificationsPage() {
  const session = await enforceRole(['student', 'lecturer', 'admin']);
  if (!session) return;
  await renderAuthenticatedShell('Trung tâm Thông báo');

  const host = document.getElementById('notificationsListHost');
  const filterSel = document.getElementById('notifFilterSelect');
  const markAllBtn = document.getElementById('markAllNotifReadBtn');
  if (!host) return;

  let list = [];
  async function loadNotifs() {
    host.innerHTML = renderLoadingSkeleton(3);
    try {
      const all = await getCollection('notifications');
      list = all.filter((n) => isNotificationForUser(n, session.user, session.role));
      renderNotifs();
    } catch (err) {
      host.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function renderNotifs() {
    const mode = filterSel?.value || 'ALL';
    const filtered = mode === 'UNREAD' ? list.filter((n) => !n.isRead) : list;
    if (filtered.length === 0) {
      host.innerHTML = renderEmptyState({
        icon: 'bi-bell-slash',
        title: 'Không có thông báo nào',
        message: 'Bạn đã đọc hết mọi thông báo quan trọng trong hộp thư.'
      });
      return;
    }

    const root = getRootPrefix();
    host.innerHTML = filtered
      .slice()
      .reverse()
      .map(
        (n) => {
          const rawLink = String(n.link || 'index.html').trim();
          const safeRelLink = /^(javascript|data|vbscript):/i.test(rawLink) ? 'index.html' : rawLink;
          const resolvedHref =
            safeRelLink.startsWith('pages/') || safeRelLink === 'index.html'
              ? `${root}/${safeRelLink}`
              : `${root}/pages/${safeRelLink}`;
          return `
        <div class="cl-card mb-3 ${!n.isRead ? 'border-primary' : ''}">
          <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-2">
            <div class="flex-grow-1 min-w-0">
              <div class="d-flex align-items-center justify-content-between justify-content-md-start gap-2 mb-1">
                ${!n.isRead ? '<span class="cl-badge cl-badge-primary">Mới</span>' : '<span class="cl-badge cl-badge-archived">Đã đọc</span>'}
                <span class="cl-caption text-secondary tabular-nums">${formatDate(n.createdAt, true)}</span>
              </div>
              <div class="fw-bold small mb-1">${escapeHtml(n.title)}</div>
              <p class="small text-secondary mb-0">${escapeHtml(n.message)}</p>
            </div>
            <div class="d-flex align-items-center gap-2 flex-shrink-0 cl-notif-actions">
              <a href="${escapeHtml(resolvedHref)}" class="btn btn-soft-primary btn-sm cl-notif-primary-btn" data-read-notif="${escapeHtml(n.id)}">Xem chi tiết</a>
              ${
                !n.isRead
                  ? `<button type="button" class="btn btn-outline-neutral btn-sm" data-mark-notif-read="${escapeHtml(n.id)}" title="Đánh dấu đã đọc"><i class="bi bi-check2"></i> Đã đọc</button>`
                  : ''
              }
              <button type="button" class="btn btn-outline-neutral btn-sm cl-icon-btn" data-archive-notif="${escapeHtml(n.id)}" title="Lưu trữ mềm" aria-label="Lưu trữ thông báo"><i class="bi bi-archive"></i></button>
            </div>
          </div>
        </div>
      `;
        }
      )
      .join('');

    host.querySelectorAll('[data-mark-notif-read]').forEach((btn) => {
      btn.onclick = async () => {
        await updateRecord('notifications', Number(btn.dataset.markNotifRead), { isRead: true });
        await refreshTopbarUnreadBadge();
        showToast('Đã đánh dấu thông báo là đã đọc.', 'success');
        loadNotifs();
      };
    });

    host.querySelectorAll('[data-read-notif]').forEach((a) => {
      a.addEventListener('click', async (e) => {
        e.preventDefault();
        const dest = a.getAttribute('href');
        await updateRecord('notifications', Number(a.dataset.readNotif), { isRead: true });
        await refreshTopbarUnreadBadge();
        window.location.href = dest;
      });
    });

    host.querySelectorAll('[data-archive-notif]').forEach((btn) => {
      btn.onclick = async () => {
        await softChangeStatus('notifications', Number(btn.dataset.archiveNotif), 'archived');
        await refreshTopbarUnreadBadge();
        showToast('Đã lưu trữ thông báo.', 'info');
        loadNotifs();
      };
    });
  }

  markAllBtn?.addEventListener('click', async () => {
    await Promise.all(list.filter((n) => !n.isRead).map((n) => updateRecord('notifications', n.id, { isRead: true })));
    await refreshTopbarUnreadBadge();
    showToast('Đã đánh dấu đọc toàn bộ thông báo!', 'success');
    loadNotifs();
  });

  filterSel?.addEventListener('change', renderNotifs);
  window.addEventListener('calculuslab:remote-sync', () => {
    loadNotifs();
  });
  loadNotifs();
}

function initErrorPage() {
  renderGuestLayout();
  const session = getCurrentSession();
  const homeBtn = document.getElementById('errorRoleHomeBtn');
  const infoEl = document.getElementById('errorRoleInfo');
  if (homeBtn) {
    homeBtn.href = getRoleHomePath(session.role);
    homeBtn.textContent = session.isAuthenticated
      ? `Về Bảng điều khiển (${getRoleLabel(session.role)})`
      : 'Về Trang chủ CalculusLab';
  }
  if (infoEl) {
    const from = new URLSearchParams(window.location.search).get('from');
    infoEl.textContent = `Vai trò hiện tại của bạn là "${getRoleLabel(session.role)}"${from ? ` — không có quyền mở trực tiếp tệp "${from}"` : ''}.`;
  }
}

function bootSharedPages() {
  const shared = document.body.dataset.sharedPage;
  if (!shared) return;
  if (shared === 'login') initLoginPage();
  if (shared === 'register') initRegisterPage();
  if (shared === 'forgot-password') initForgotPasswordPage();
  if (shared === 'profile') initProfilePage();
  if (shared === 'settings') initSettingsPage();
  if (shared === 'notifications') initNotificationsPage();
  if (shared === '403' || shared === '404') initErrorPage();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSharedPages, { once: true });
} else {
  bootSharedPages();
}
