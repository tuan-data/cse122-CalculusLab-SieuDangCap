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
  updateCurrentUserProfile
} from './auth.js';
import {
  renderGuestLayout,
  renderAuthenticatedShell,
  renderUserAvatar,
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

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(isoString, includeTime = false) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const opts = includeTime
    ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' };
  return d.toLocaleDateString('vi-VN', opts);
}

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
      <h6 class="fw-bold mb-1">${escapeHtml(title)}</h6>
      <p class="text-secondary small mb-3 mx-auto" style="max-width: 440px;">${escapeHtml(message)}</p>
      ${
        actionId
          ? `<button type="button" class="btn btn-soft-primary btn-sm" id="${actionId}"><i class="bi bi-arrow-counterclockwise"></i> ${escapeHtml(actionText)}</button>`
          : ''
      }
    </div>
  `;
}

export function renderErrorState({
  message = 'Không thể kết nối tới nguồn dữ liệu Mock API.',
  retryId = 'clRetryLoadBtn'
} = {}) {
  return `
    <div class="cl-state-box border-danger my-2">
      <div class="fs-1 text-danger mb-2"><i class="bi bi-wifi-off"></i></div>
      <h6 class="fw-bold text-danger mb-1">Đã xảy ra lỗi tải dữ liệu</h6>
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
    const nextFile = new URLSearchParams(window.location.search).get('next');
    if (nextFile && !nextFile.includes('login')) {
      window.location.href = `${getRootPrefix()}/pages/${nextFile}`;
      return;
    }
    window.location.href = getRoleHomePath(user.role);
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
          <div class="fw-bold small">${escapeHtml(acc.fullName)}</div>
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
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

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
}

function initRegisterPage() {
  renderGuestLayout();
  const form = document.getElementById('registerForm');
  const msgBox = document.getElementById('registerResultBox');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('regFullName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const role = document.getElementById('regRole').value;
    const department = document.getElementById('regDepartment').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPwd = document.getElementById('regConfirmPassword').value;

    if (fullName.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Vui lòng nhập Họ tên hợp lệ và địa chỉ Email đúng chuẩn.', 'danger');
      return;
    }
    if (password.length < 6 || password !== confirmPwd) {
      showToast('Mật khẩu cần tối thiểu 6 ký tự và khớp với ô xác nhận mật khẩu.', 'danger');
      return;
    }

    try {
      const created = await registerAccount({ fullName, email, password, role, department });
      if (created.status === 'pending') {
        form.hidden = true;
        msgBox.hidden = false;
        msgBox.innerHTML = `
          <div class="text-center py-3">
            <div class="mb-2">${renderStatusBadge('pending', 'Đang chờ Quản trị viên phê duyệt')}</div>
            <h5 class="fw-bold mb-2">Đã gửi hồ sơ đăng ký Giảng viên!</h5>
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
}

function initForgotPasswordPage() {
  renderGuestLayout();
  const step1 = document.getElementById('fpStep1Form');
  const step2 = document.getElementById('fpStep2Form');
  const step3 = document.getElementById('fpStep3Form');
  const badge = document.getElementById('fpStepIndicator');
  if (!step1) return;

  let targetEmail = '';
  let generatedOtp = '246810';

  step1.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('fpEmail').value.trim().toLowerCase();
    const users = await getCollection('users');
    const exists = users.find((u) => u.email.toLowerCase() === email);
    if (!exists) {
      showToast('Không tìm thấy tài khoản nào đăng ký với email này!', 'danger');
      return;
    }
    targetEmail = email;
    generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
    step1.hidden = true;
    step2.hidden = false;
    badge.textContent = 'Bước 2/3 · Xác thực OTP';
    document.getElementById('fpDemoOtpHint').textContent = generatedOtp;
    showToast(`Đã gửi mã OTP xác thực (${generatedOtp}) tới ${targetEmail}!`, 'info');
  });

  step2.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('fpOtpInput').value.trim();
    if (code !== generatedOtp) {
      showToast('Mã OTP chưa chính xác. Hãy nhập mã hiển thị trong hộp gợi ý Demo.', 'danger');
      return;
    }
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

  let rewards = DEFAULT_REWARDS;
  try {
    const loaded = await getCollection('rewards');
    if (Array.isArray(loaded) && loaded.length) rewards = loaded;
  } catch {
    rewards = DEFAULT_REWARDS;
  }

  let u = session.user;
  let draftType = u.avatarType || 'initials';
  let draftValue = u.avatarValue || 'indigo';
  let activeStudioTab = draftType === 'upload' ? 'upload' : draftType === 'preset' ? 'preset' : 'initials';
  let uploadMetaNote = '';

  function renderProfileView() {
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

            <h5 class="fw-bold mb-1">${escapeHtml(u.fullName)}</h5>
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
              <div><strong>Tích lũy:</strong> ${u.streakDays || 12} ngày · <strong class="text-primary">${Number(u.xp || 0).toLocaleString('vi-VN')} XP</strong></div>
            </div>

            <a href="xp-shop.html" class="btn btn-soft-primary btn-sm w-100">
              <i class="bi bi-gem"></i> Mở Cửa hàng Đổi thưởng XP
            </a>
          </div>

          <!-- Tủ đồ Khung viền & Danh hiệu đã mở khóa -->
          <div class="cl-card">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold mb-0"><i class="bi bi-stars text-warning me-1"></i>Khung viền &amp; Danh hiệu</h6>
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
                <h6 class="fw-bold mb-0"><i class="bi bi-person-bounding-box text-primary me-1"></i>Tùy chỉnh Ảnh đại diện cá nhân (Avatar Studio)</h6>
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
            <div class="d-flex flex-wrap gap-2 mb-3">
              <button type="button" class="btn btn-sm ${activeStudioTab === 'upload' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="upload">
                <i class="bi bi-upload"></i> 1. Tải ảnh lên (.JPG/.PNG/.WEBP)
              </button>
              <button type="button" class="btn btn-sm ${activeStudioTab === 'preset' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="preset">
                <i class="bi bi-bezier2"></i> 2. Bộ SVG Toán &amp; STEM (10 mẫu)
              </button>
              <button type="button" class="btn btn-sm ${activeStudioTab === 'initials' ? 'btn-primary' : 'btn-outline-neutral'}" data-av-tab="initials">
                <i class="bi bi-fonts"></i> 3. Chữ cái đầu &amp; Màu nền
              </button>
            </div>

            <!-- Nội dung Tab 1: Upload từ máy -->
            <div id="avTabUploadPane" ${activeStudioTab === 'upload' ? '' : 'hidden'}>
              <div class="p-4 rounded-3 border border-dashed text-center bg-body-tertiary">
                <i class="bi bi-cloud-arrow-up-fill fs-2 text-primary d-block mb-2"></i>
                <p class="small fw-medium mb-1">Chọn ảnh chân dung từ máy tính của bạn</p>
                <p class="cl-caption text-secondary mb-3">
                  Hệ thống tự động cắt vuông chính giữa <code>200×200px</code> (JPEG 0.8) sang Base64 — nhẹ dưới 25KB, không bao giờ lỗi đường dẫn trên <code>file://</code> hay Live Server.
                </p>
                <input type="file" id="avatarFileInput" accept="image/jpeg,image/png,image/webp" class="form-control form-control-sm mx-auto" style="max-width: 340px;" />
              </div>
            </div>

            <!-- Nội dung Tab 2: 10 Mẫu SVG Toán / Giải tích -->
            <div id="avTabPresetPane" ${activeStudioTab === 'preset' ? '' : 'hidden'}>
              <div class="row g-2">
                ${AVATAR_PRESETS.map(
                  (p) => `
                  <div class="col-6 col-sm-4 col-md-3 col-xl-2">
                    <div class="cl-preset-option ${draftType === 'preset' && draftValue === p.id ? 'active' : ''}" data-pick-preset="${p.id}">
                      <div class="mx-auto mb-1" style="width:48px;height:48px;border-radius:50%;overflow:hidden;">${p.svg}</div>
                      <div class="cl-caption fw-medium text-truncate">${escapeHtml(p.name)}</div>
                    </div>
                  </div>
                `
                ).join('')}
              </div>
            </div>

            <!-- Nội dung Tab 3: Chữ cái đầu & Bảng màu -->
            <div id="avTabInitialsPane" ${activeStudioTab === 'initials' ? '' : 'hidden'}>
              <p class="small text-secondary mb-2">Chọn màu nền chuyển sắc cho chữ cái viết tắt <strong>${escapeHtml(u.fullName.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase())}</strong>:</p>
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
          <form id="updateProfileForm" class="cl-card">
            <h6 class="fw-bold mb-3">Cập nhật thông tin học vụ</h6>
            <div class="row g-3 mb-3">
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfFullName">Họ và tên <span class="text-danger">*</span></label>
                <input type="text" id="pfFullName" class="form-control" value="${escapeHtml(u.fullName)}" required />
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium">Email đăng nhập (Cố định)</label>
                <input type="email" class="form-control" value="${escapeHtml(u.email)}" disabled />
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfDepartment">Khoa / Bộ môn</label>
                <input type="text" id="pfDepartment" class="form-control" value="${escapeHtml(u.department || '')}" />
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label small fw-medium" for="pfClassName">Lớp quản lý / Phụ trách</label>
                <input type="text" id="pfClassName" class="form-control" value="${escapeHtml(u.className || '')}" />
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

    document.getElementById('saveAvatarStudioBtn')?.addEventListener('click', async () => {
      u = await updateCurrentUserProfile({
        avatarType: draftType,
        avatarValue: draftValue
      });
      launchFormulaConfetti(false);
      renderProfileView();
      showToast('Đã lưu và đồng bộ Avatar mới trên Topbar, Sidebar, Hồ sơ & Bảng xếp hạng!', 'success');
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
      const fullName = document.getElementById('pfFullName').value.trim();
      const department = document.getElementById('pfDepartment').value.trim();
      const className = document.getElementById('pfClassName').value.trim();
      if (fullName.length < 3) {
        showToast('Họ và tên phải có tối thiểu 3 ký tự.', 'danger');
        return;
      }
      u = await updateCurrentUserProfile({ fullName, department, className });
      await syncSessionUser();
      renderProfileView();
      showToast('Đã lưu thông tin hồ sơ cá nhân thành công!', 'success');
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

  const [settings, loadedRewards] = await Promise.all([
    getCollection('settings'),
    getCollection('rewards').catch(() => DEFAULT_REWARDS)
  ]);
  const rewards = Array.isArray(loadedRewards) && loadedRewards.length ? loadedRewards : DEFAULT_REWARDS;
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
            <h6 class="fw-bold mb-3">Tùy chỉnh Giao diện Sáng/Tối &amp; Công tắc tính năng</h6>
            <div class="d-flex flex-column gap-3">
              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold small">Chế độ giao diện Tối (Soft Charcoal-Indigo)</div>
                  <div class="text-secondary cl-caption">Đồng bộ tức thì trên toàn bộ trang và đồ thị Canvas</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="stDarkSwitch" ${isDark ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold small">Thông báo điểm chấm &amp; nhận xét mới</div>
                  <div class="text-secondary cl-caption">Hiển thị huy hiệu số thông báo chưa đọc trên Topbar</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="stEmailNotifSwitch" ${settings.emailNotifications !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold small">Tự động lưu nháp bài luyện tập</div>
                  <div class="text-secondary cl-caption">Giữ nguyên sổ tay ghi chú và trạng thái thẻ Flashcards</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="stAutoSaveSwitch" ${settings.autoSavePractice !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-3 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold small">Nhắc nhở lịch thi bấm giờ trước 30 phút</div>
                  <div class="text-secondary cl-caption">Cảnh báo các đề kiểm tra sắp đóng nộp</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="stExamRemindSwitch" ${settings.examReminder !== false ? 'checked' : ''} />
                </div>
              </div>
            </div>
          </div>

          <!-- Kho giao diện đã mở khóa từ XP Shop -->
          <div class="cl-card" id="unlocked-skins">
            <div class="cl-card-header flex-wrap">
              <div>
                <h6 class="fw-bold mb-0"><i class="bi bi-palette2 text-primary me-1"></i>Kho giao diện đã mở khóa (XP Shop)</h6>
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
                <div class="p-2.5 px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                  <div>
                    <div class="small fw-medium">Thẻ kính mờ Glassmorphism</div>
                    <div class="cl-caption text-secondary">${hasGlassSkin ? 'Đã mở khóa' : 'Chưa mở khóa (1.500 XP)'}</div>
                  </div>
                  <div class="form-check form-switch m-0">
                    <input class="form-check-input" type="checkbox" id="stGlassSkinSwitch" ${u.equippedSkin === 'skin-glass' ? 'checked' : ''} ${hasGlassSkin ? '' : 'disabled'} />
                  </div>
                </div>
              </div>

              <div class="col-12 col-md-6">
                <div class="p-2.5 px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                  <div>
                    <div class="small fw-medium">Pháo giấy Công thức</div>
                    <div class="cl-caption text-secondary">${hasConfetti ? 'Đã mở khóa' : 'Chưa mở khóa (700 XP)'}</div>
                  </div>
                  <div class="form-check form-switch m-0">
                    <input class="form-check-input" type="checkbox" id="stConfettiSwitch" ${u.equippedEffect === 'effect-formula-confetti' ? 'checked' : ''} ${hasConfetti ? '' : 'disabled'} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <h6 class="fw-bold mb-2">Quản lý Dữ liệu Mock API (db.json)</h6>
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
    const all = await getCollection('notifications');
    list = all.filter(
      (n) =>
        n.status !== 'archived' &&
        (Number(n.userId) === Number(session.user.id) || n.role === session.role)
    );
    renderNotifs();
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
          const rawLink = n.link || 'index.html';
          const resolvedHref =
            rawLink.startsWith('pages/') || rawLink === 'index.html'
              ? `${root}/${rawLink}`
              : `${root}/pages/${rawLink}`;
          return `
        <div class="cl-card mb-2 ${!n.isRead ? 'border-primary' : ''}">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
            <div>
              <div class="d-flex align-items-center gap-2 mb-1">
                ${!n.isRead ? '<span class="cl-badge cl-badge-primary">Mới</span>' : '<span class="cl-badge cl-badge-archived">Đã đọc</span>'}
                <strong class="small">${escapeHtml(n.title)}</strong>
              </div>
              <p class="small text-secondary mb-1">${escapeHtml(n.message)}</p>
              <span class="cl-caption text-secondary tabular-nums">${formatDate(n.createdAt, true)}</span>
            </div>
            <div class="d-flex gap-2">
              <a href="${resolvedHref}" class="btn btn-soft-primary btn-sm" data-read-notif="${n.id}">Xem chi tiết</a>
              <button type="button" class="btn btn-outline-neutral btn-sm" data-archive-notif="${n.id}" title="Lưu trữ mềm"><i class="bi bi-archive"></i></button>
            </div>
          </div>
        </div>
      `;
        }
      )
      .join('');

    host.querySelectorAll('[data-read-notif]').forEach((a) => {
      a.addEventListener('click', async (e) => {
        e.preventDefault();
        const dest = a.getAttribute('href');
        await updateRecord('notifications', Number(a.dataset.readNotif), { isRead: true });
        window.location.href = dest;
      });
    });

    host.querySelectorAll('[data-archive-notif]').forEach((btn) => {
      btn.onclick = async () => {
        await softChangeStatus('notifications', Number(btn.dataset.archiveNotif), 'archived');
        showToast('Đã lưu trữ thông báo.', 'info');
        loadNotifs();
      };
    });
  }

  markAllBtn?.addEventListener('click', async () => {
    await Promise.all(list.filter((n) => !n.isRead).map((n) => updateRecord('notifications', n.id, { isRead: true })));
    showToast('Đã đánh dấu đọc toàn bộ thông báo!', 'success');
    loadNotifs();
  });

  filterSel?.addEventListener('change', renderNotifs);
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

document.addEventListener('DOMContentLoaded', () => {
  const shared = document.body.dataset.sharedPage;
  if (!shared) return;
  if (shared === 'login') initLoginPage();
  if (shared === 'register') initRegisterPage();
  if (shared === 'forgot-password') initForgotPasswordPage();
  if (shared === 'profile') initProfilePage();
  if (shared === 'settings') initSettingsPage();
  if (shared === 'notifications') initNotificationsPage();
  if (shared === '403' || shared === '404') initErrorPage();
});
