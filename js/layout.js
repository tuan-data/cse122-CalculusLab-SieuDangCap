/* ==========================================================================
   CALCULUSLAB v3.0 — SHARED APP SHELL, AVATAR ENGINE, APPEARANCE & CONFETTI (js/layout.js)
   - Render GuestTopNav + Footer 4 cột cho vai trò Khách
   - Render Sidebar trái cố định + Topbar + Mobile Offcanvas + Footer cho SV/GV/Admin
   - Hệ thống renderUserAvatar(user, options) đồng bộ Ảnh tải lên / 10 SVG Toán học / Chữ cái + 6 Khung viền XP
   - Khôi phục tức thì (Zero-FOUC) Bảng màu Accent, Họa tiết nền, Card Skin & Xem thử 5 giây
   ========================================================================== */

import { getRootPrefix, getCollection, isJsonServerOnline, DEFAULT_REWARDS } from './api.js';
import {
  getCurrentSession,
  getRoleHomePath,
  getRoleLabel,
  syncSessionUser,
  logout,
  APPEARANCE_CACHE_KEY
} from './auth.js';

const THEME_KEY = 'calculuslab_theme_v30';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------- 1. BỘ 10 AVATAR SVG CHỦ ĐỀ TOÁN / GIẢI TÍCH / STEM ---------- */
export const AVATAR_PRESETS = [
  {
    id: 'integral',
    name: 'Tích phân ∫',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4F46E5"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g1)"/><path d="M37 14c-4 0-6 2.5-6.8 8.5l-2.4 19C27 47.5 25 50 21 50" fill="none" stroke="#FFF" stroke-width="4.5" stroke-linecap="round"/><circle cx="43" cy="20" r="2.8" fill="#FDE047"/><text x="38" y="45" fill="#E0F2FE" font-size="12" font-weight="700" font-family="Roboto,sans-serif">dx</text></svg>`
  },
  {
    id: 'infinity',
    name: 'Vô cực ∞',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g2)"/><path d="M21 25c-4.5 0-8 3.2-8 7s3.5 7 8 7c5.5 0 9.5-14 15-14 4.5 0 8 3.2 8 7s-3.5 7-8 7c-5.5 0-9.5-14-15-14z" transform="translate(3.5,0)" fill="none" stroke="#FFF" stroke-width="4.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'parabola',
    name: 'Đồ thị Parabol',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F766E"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g3)"/><line x1="10" y1="46" x2="54" y2="46" stroke="#99F6E4" stroke-width="1.8"/><line x1="32" y1="12" x2="32" y2="54" stroke="#99F6E4" stroke-width="1.8"/><path d="M14 18 Q32 62 50 18" fill="none" stroke="#FFF" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="40" r="3.8" fill="#FDE047"/></svg>`
  },
  {
    id: 'pi',
    name: 'Hằng số Pi π',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#B45309"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g4)"/><path d="M17 23h30M25 23v22M39 23v18c0 3 2 4 5 3" fill="none" stroke="#FFF" stroke-width="4.5" stroke-linecap="round"/></svg>`
  },
  {
    id: 'sigma',
    name: 'Tổng Chuỗi ∑',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g5" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#3B82F6"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g5)"/><path d="M44 17H20l13 15-13 15h24" fill="none" stroke="#FFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    id: 'euler',
    name: 'Số Euler e^x',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g6" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#047857"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g6)"/><text x="15" y="43" fill="#FFF" font-size="27" font-weight="700" font-family="Roboto,sans-serif">e</text><text x="33" y="27" fill="#FEF08A" font-size="15" font-weight="700" font-family="Roboto,sans-serif">iπ</text></svg>`
  },
  {
    id: 'robot',
    name: 'Robot Toán AI',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g7" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="100%" stop-color="#4F46E5"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g7)"/><line x1="32" y1="11" x2="32" y2="19" stroke="#67E8F9" stroke-width="3"/><circle cx="32" cy="10" r="3.5" fill="#FDE047"/><rect x="16" y="19" width="32" height="27" rx="8" fill="#EEF2FF"/><circle cx="25" cy="31" r="3.8" fill="#4F46E5"/><circle cx="39" cy="31" r="3.8" fill="#4F46E5"/><path d="M25 39h14" stroke="#06B6D4" stroke-width="3" stroke-linecap="round"/></svg>`
  },
  {
    id: 'astronaut',
    name: 'Phi hành gia STEM',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g8" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#4338CA"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g8)"/><circle cx="15" cy="16" r="1.5" fill="#FDE047"/><circle cx="50" cy="19" r="2" fill="#67E8F9"/><circle cx="32" cy="31" r="16" fill="#F8FAFC"/><rect x="21" y="23" width="22" height="14" rx="7" fill="#1E1B4B"/><path d="M24 27c3-2 7-2 10 0" stroke="#38BDF8" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M18 52c4-6 24-6 28 0" fill="#E2E8F0"/></svg>`
  },
  {
    id: 'owl',
    name: 'Cú Đêm Học Giả',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g9" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#881337"/><stop offset="100%" stop-color="#E11D48"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g9)"/><circle cx="24" cy="31" r="9" fill="#FFF"/><circle cx="40" cy="31" r="9" fill="#FFF"/><circle cx="24" cy="31" r="4.2" fill="#1E293B"/><circle cx="40" cy="31" r="4.2" fill="#1E293B"/><polygon points="32,35 28,42 36,42" fill="#FBBF24"/><polygon points="32,13 18,20 32,25 46,20" fill="#1E293B"/></svg>`
  },
  {
    id: 'compass',
    name: 'Compa Hình Học',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av-g10" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0E7490"/><stop offset="100%" stop-color="#3B82F6"/></linearGradient></defs><rect width="64" height="64" fill="url(#av-g10)"/><circle cx="32" cy="16" r="4" fill="#FDE047"/><path d="M32 20L20 49M32 20l12 29M22 37h20" stroke="#FFF" stroke-width="3.8" stroke-linecap="round"/></svg>`
  }
];

export const AVATAR_INITIAL_COLORS = [
  { id: 'indigo', name: 'Indigo Chuẩn', gradient: 'linear-gradient(135deg, #4F46E5, #06B6D4)' },
  { id: 'teal', name: 'Ngọc Phòng Lab', gradient: 'linear-gradient(135deg, #0F766E, #2DD4BF)' },
  { id: 'emerald', name: 'Lục Ma Trận', gradient: 'linear-gradient(135deg, #047857, #34D399)' },
  { id: 'rose', name: 'Hồng Học Thuật', gradient: 'linear-gradient(135deg, #9F1239, #FB7185)' },
  { id: 'amber', name: 'Vàng Tích Phân', gradient: 'linear-gradient(135deg, #B45309, #F59E0B)' },
  { id: 'violet', name: 'Tím Hoàng Gia', gradient: 'linear-gradient(135deg, #6D28D9, #EC4899)' },
  { id: 'slate', name: 'Xám Kỹ Thuật', gradient: 'linear-gradient(135deg, #334155, #64748B)' }
];

/**
 * Lấy 2 chữ cái viết tắt từ họ tên người dùng để hiển thị Avatar mặc định.
 * @param {string} [name='CL'] Họ và tên người dùng
 * @returns {string}
 */
export function getInitials(name = 'CL') {
  const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getUserTitleLabel(titleId) {
  if (!titleId) return '';
  const found = DEFAULT_REWARDS.find((r) => r.id === titleId && r.titleText);
  return found ? found.titleText : '';
}

function getFrameEmblemHtml(frameId) {
  if (frameId === 'frame-golden-integral') {
    return '<span class="cl-av-frame-emblem" title="Vòng Tích Phân Vàng Kim">∫</span>';
  }
  if (frameId === 'frame-taylor-legend') {
    return '<span class="cl-av-frame-emblem" title="Vòng Chuỗi Taylor">∑</span>';
  }
  if (frameId === 'frame-calculus-scholar') {
    return '<span class="cl-av-frame-emblem" title="Học Giả Giải Tích">♛</span>';
  }
  return '';
}

let avatarSvgUidCounter = 0;

export function uniquifyAvatarSvg(svgHtml) {
  const uid = ++avatarSvgUidCounter;
  return String(svgHtml || '')
    .replace(/\bid="av-g(\d+)"/g, `id="av-g$1-${uid}"`)
    .replace(/url\(#av-g(\d+)\)/g, `url(#av-g$1-${uid})`);
}

/**
 * Kiểm tra một thông báo có thuộc phạm vi hiển thị của người dùng / vai trò hiện tại hay không.
 * @param {object} n Bản ghi thông báo
 * @param {object|null} user Người dùng hiện tại
 * @param {string} role Vai trò hiện tại
 * @returns {boolean}
 */
export function isNotificationForUser(n, user, role) {
  if (!n || n.status === 'archived') return false;
  if (n.userId != null && n.userId !== '') {
    return Boolean(user && Number(n.userId) === Number(user.id));
  }
  return n.role === role;
}

/**
 * Render Avatar người dùng đồng bộ kèm Khung viền XP ở mọi kích thước (30px -> 96px)
 */
export function renderUserAvatar(user, options = {}) {
  const safeUser = user || { fullName: 'Calculus Lab', avatarType: 'initials', avatarValue: 'indigo', equippedFrame: 'frame-default' };
  const size = Number(options.size) || 38;
  const frameId = options.frameOverride ?? safeUser.equippedFrame ?? 'frame-default';
  const avType = options.avatarTypeOverride ?? safeUser.avatarType ?? 'initials';
  const avVal = options.avatarValueOverride ?? safeUser.avatarValue ?? 'indigo';
  const frameClass = `cl-${frameId}`;

  let innerHtml = '';
  if (avType === 'upload' && String(avVal).startsWith('data:image/')) {
    const safeAlt = escapeHtml(safeUser.fullName || 'Avatar');
    innerHtml = `<img src="${escapeHtml(avVal)}" alt="${safeAlt}" class="cl-user-avatar-img" />`;
  } else if (avType === 'preset') {
    const preset = AVATAR_PRESETS.find((p) => p.id === avVal) || AVATAR_PRESETS[0];
    innerHtml = `<span class="cl-user-avatar-svg">${uniquifyAvatarSvg(preset.svg)}</span>`;
  } else {
    const colorObj = AVATAR_INITIAL_COLORS.find((c) => c.id === avVal) || AVATAR_INITIAL_COLORS[0];
    innerHtml = `<span class="cl-user-avatar-initials" style="background: ${colorObj.gradient};">${getInitials(safeUser.fullName)}</span>`;
  }

  return `
    <span class="cl-user-avatar-wrap ${frameClass} ${options.extraClass || ''}" style="--cl-av-size: ${size}px;">
      <span class="cl-user-avatar-core">${innerHtml}</span>
      ${getFrameEmblemHtml(frameId)}
    </span>
  `;
}

/* ---------- 2. ĐỒNG BỘ GIAO DIỆN SÁNG/TỐI & GÓI TÙY BIẾN XP (ZERO-FOUC) ---------- */
/**
 * Đọc chế độ giao diện Sáng/Tối đã lưu trong localStorage (mặc định 'light').
 * @returns {'light'|'dark'}
 */
export function getSavedTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

/**
 * Áp dụng chế độ giao diện Sáng/Tối lên thẻ <html> và đồng bộ nút chuyển đổi trên Shell.
 * @param {'light'|'dark'} theme Chế độ màu cần áp dụng
 */
export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-bs-theme', next);
  localStorage.setItem(THEME_KEY, next);

  document.querySelectorAll('[data-cl-theme-switch]').forEach((input) => {
    input.checked = next === 'dark';
  });
  document.querySelectorAll('[data-cl-theme-btn]').forEach((btn) => {
    btn.innerHTML =
      next === 'dark'
        ? '<i class="bi bi-sun-fill text-warning"></i><span class="d-none d-xl-inline">Sáng</span>'
        : '<i class="bi bi-moon-stars-fill"></i><span class="d-none d-xl-inline">Tối</span>';
    btn.setAttribute('aria-label', next === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối');
  });

  window.dispatchEvent(new CustomEvent('calculuslab:theme-changed', { detail: { theme: next } }));
}

/**
 * Chuyển đổi qua lại giữa chế độ Sáng (light) và Tối (dark).
 * @returns {'light'|'dark'} Chế độ mới sau khi chuyển
 */
export function toggleTheme() {
  applyTheme(getSavedTheme() === 'dark' ? 'light' : 'dark');
}

/**
 * Áp dụng gói Bảng màu Accent, Họa tiết nền và Card Skin lên thẻ <html>
 */
export function applyUserAppearance(appearance = null) {
  let source = appearance;
  if (!source) {
    const session = getCurrentSession();
    if (session.isAuthenticated && session.user) {
      source = session.user;
    } else {
      try {
        source = JSON.parse(localStorage.getItem(APPEARANCE_CACHE_KEY) || 'null');
      } catch {
        source = null;
      }
    }
  }

  const rootEl = document.documentElement;
  if (!source) {
    rootEl.removeAttribute('data-accent');
    rootEl.removeAttribute('data-bg-pattern');
    rootEl.removeAttribute('data-card-skin');
    return;
  }

  const themeMap = {
    'theme-indigo': '',
    'theme-teal': 'teal',
    'theme-emerald': 'emerald',
    'theme-rose': 'rose',
    'theme-violet': 'violet'
  };
  const accentVal = themeMap[source.equippedTheme] ?? (source.accent || '');
  if (accentVal && accentVal !== 'indigo') rootEl.setAttribute('data-accent', accentVal);
  else rootEl.removeAttribute('data-accent');

  const patternMap = {
    'pattern-clean': '',
    'pattern-math-grid': 'math-grid',
    'pattern-dot-grid': 'dot-grid'
  };
  const patVal = patternMap[source.equippedPattern] ?? (source.pattern || '');
  if (patVal && patVal !== 'clean') rootEl.setAttribute('data-bg-pattern', patVal);
  else rootEl.removeAttribute('data-bg-pattern');

  const skinVal = source.equippedSkin === 'skin-glass' || source.skin === 'glass' ? 'glass' : '';
  if (skinVal) rootEl.setAttribute('data-card-skin', skinVal);
  else rootEl.removeAttribute('data-card-skin');

  window.dispatchEvent(new CustomEvent('calculuslab:theme-changed'));
}

// Khởi tạo ngay lập tức khi nạp module để chống chớp giao diện (Zero-FOUC)
applyTheme(getSavedTheme());
applyUserAppearance();

/* ---------- 3. XEM THỬ VẬT PHẨM 5 GIÂY & PHÁO GIẤY CÔNG THỨC ---------- */
let previewTimerId = null;
let previewIntervalId = null;

/**
 * Hủy chế độ xem thử trực tiếp vật phẩm XP và khôi phục giao diện đang trang bị của người dùng.
 */
export function stopLiveRewardPreview() {
  clearTimeout(previewTimerId);
  clearInterval(previewIntervalId);
  document.getElementById('clLivePreviewBar')?.remove();
  const session = getCurrentSession();
  applyUserAppearance(session.user);
  refreshShellUserWidgets(session.user);
}

/**
 * Kích hoạt chế độ xem thử trực tiếp vật phẩm XP (bảng màu, họa tiết, skin) trong thời gian ngắn.
 * @param {object} reward Vật phẩm cần xem thử
 * @param {number} [durationSec=5] Thời lượng xem thử tính bằng giây
 */
export function startLiveRewardPreview(reward, durationSec = 5) {
  stopLiveRewardPreview();
  const session = getCurrentSession();
  const baseUser = session.user || {};
  const tempUser = { ...baseUser };

  if (reward.category === 'frame') tempUser.equippedFrame = reward.id;
  if (reward.category === 'theme') tempUser.equippedTheme = reward.id;
  if (reward.category === 'canvas') {
    if (reward.subtype === 'skin') tempUser.equippedSkin = reward.id;
    else tempUser.equippedPattern = reward.id;
  }
  if (reward.category === 'title') {
    if (reward.subtype === 'effect') {
      launchFormulaConfetti(true);
    } else {
      tempUser.equippedTitle = reward.id;
    }
  }

  applyUserAppearance(tempUser);
  refreshShellUserWidgets(tempUser);

  let left = durationSec;
  const bar = document.createElement('div');
  bar.id = 'clLivePreviewBar';
  bar.className = 'cl-preview-floating-bar';
  bar.innerHTML = `
    <span class="small fw-bold"><i class="bi bi-eye-fill text-primary me-1"></i>Đang xem thử: ${escapeHtml(reward.name)} (<span id="clPreviewSecLeft" class="tabular-nums">${left}</span>s)</span>
    <button type="button" class="btn btn-outline-neutral btn-sm py-0 px-2" id="clStopPreviewNowBtn" style="min-height:28px;">Dừng</button>
  `;
  document.body.appendChild(bar);
  document.getElementById('clStopPreviewNowBtn').onclick = () => stopLiveRewardPreview();

  previewIntervalId = setInterval(() => {
    left -= 1;
    const secEl = document.getElementById('clPreviewSecLeft');
    if (secEl && left >= 0) secEl.textContent = String(left);
  }, 1000);

  previewTimerId = setTimeout(() => {
    stopLiveRewardPreview();
  }, durationSec * 1000);
}

/**
 * Hiệu ứng Pháo giấy Công thức Giải tích (∫, ∑, π, ∞, ∂, Δx)
 */
export function launchFormulaConfetti(force = false) {
  const session = getCurrentSession();
  const hasEffect = force || session.user?.equippedEffect === 'effect-formula-confetti';
  if (!hasEffect) return;

  const symbols = ['∫', '∑', 'π', '∞', '∂', 'Δx', "f'(x)", '✨', 'dx'];
  const colors = ['#4F46E5', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

  const layer = document.createElement('div');
  layer.className = 'cl-confetti-layer';

  for (let i = 0; i < 32; i++) {
    const piece = document.createElement('span');
    piece.className = 'cl-confetti-piece';
    piece.textContent = symbols[i % symbols.length];
    piece.style.left = `${Math.random() * 96}%`;
    piece.style.color = colors[i % colors.length];
    piece.style.fontSize = `${14 + Math.random() * 12}px`;
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    piece.style.animationDuration = `${1.9 + Math.random() * 0.9}s`;
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2900);
}

/* ---------- 4. CẬP NHẬT TRỰC TIẾP AVATAR, DANH HIỆU & XP TRÊN SHELL ---------- */
/**
 * Cập nhật đồng bộ ảnh đại diện, danh hiệu và số điểm XP trên Topbar/Sidebar mà không cần tải lại trang.
 * @param {object|null} [customUser=null] Đối tượng người dùng mới nhất
 */
export function refreshShellUserWidgets(customUser = null) {
  const user = customUser || getCurrentSession().user;
  if (!user) return;

  document.querySelectorAll('[data-cl-topbar-avatar]').forEach((el) => {
    el.innerHTML = renderUserAvatar(user, { size: 30 });
  });
  document.querySelectorAll('[data-cl-dropdown-avatar]').forEach((el) => {
    el.innerHTML = renderUserAvatar(user, { size: 42 });
  });
  document.querySelectorAll('[data-cl-sidebar-avatar]').forEach((el) => {
    el.innerHTML = renderUserAvatar(user, { size: 40 });
  });
  document.querySelectorAll('[data-cl-user-xp]').forEach((el) => {
    el.textContent = `${Number(user.xp || 0).toLocaleString('vi-VN')} XP`;
  });
  document.querySelectorAll('[data-cl-user-name]').forEach((el) => {
    el.textContent = user.fullName;
  });

  const titleLabel = getUserTitleLabel(user.equippedTitle);
  document.querySelectorAll('[data-cl-sidebar-title]').forEach((el) => {
    if (titleLabel) {
      el.hidden = false;
      el.innerHTML = `<i class="bi bi-award-fill"></i> ${escapeHtml(titleLabel)}`;
    } else {
      el.hidden = true;
      el.textContent = '';
    }
  });
}

window.addEventListener('calculuslab:user-updated', (e) => {
  const updatedUser = e.detail?.user || getCurrentSession().user;
  applyUserAppearance(updatedUser);
  refreshShellUserWidgets(updatedUser);
});

window.addEventListener('calculuslab:remote-sync', async () => {
  const current = getCurrentSession();
  if (current.isAuthenticated) {
    const synced = await syncSessionUser();
    if (synced.isAuthenticated && synced.user) {
      applyUserAppearance(synced.user);
      refreshShellUserWidgets(synced.user);
    }
  }
  await refreshTopbarUnreadBadge();
});

/* ---------- 5. MENU ĐIỀU HƯỚNG & SHARED APP SHELL ---------- */
function getBrandHtml(root) {
  return `
    <a href="${root}/index.html" class="cl-brand" aria-label="CalculusLab Trang chủ">
      <img src="${root}/assets/icons/logo.svg" alt="CalculusLab Logo" width="36" height="36" />
      <span>Calculus<span class="cl-brand-lab">Lab</span></span>
    </a>
  `;
}

function getRoleMenu(role, root) {
  const menus = {
    student: [
      { section: 'Học tập & Mô phỏng' },
      { label: 'Tổng quan tiến độ', icon: 'bi-grid-1x2-fill', href: `${root}/pages/student-dashboard.html`, key: 'student-dashboard.html' },
      { label: 'Học bài tương tác', icon: 'bi-graph-up', href: `${root}/pages/lesson-view.html`, key: 'lesson-view.html' },
      { label: 'Luyện tập từng bước', icon: 'bi-journal-check', href: `${root}/pages/practice.html`, key: 'practice.html' },
      { label: 'Phòng thi bấm giờ', icon: 'bi-stopwatch-fill', href: `${root}/pages/exam-taking.html`, key: 'exam-taking.html' },
      { label: 'Flashcards công thức', icon: 'bi-layers-fill', href: `${root}/pages/flashcards.html`, key: 'flashcards.html' },
      { label: 'Bảng điểm & Lịch sử', icon: 'bi-bar-chart-line-fill', href: `${root}/pages/my-progress.html`, key: 'my-progress.html' },
      { section: 'Khám phá & Đổi thưởng' },
      { label: 'Đổi thưởng XP', icon: 'bi-gem', href: `${root}/pages/xp-shop.html`, key: 'xp-shop.html' },
      { label: 'Danh mục khóa học', icon: 'bi-collection-play-fill', href: `${root}/pages/courses.html`, key: 'courses.html' },
      { label: 'Gallery đồ thị 2D/3D', icon: 'bi-bounding-box-circles', href: `${root}/pages/gallery.html`, key: 'gallery.html' }
    ],
    lecturer: [
      { section: 'Giảng dạy & Học liệu' },
      { label: 'Tổng quan lớp học', icon: 'bi-easel2-fill', href: `${root}/pages/teacher-dashboard.html`, key: 'teacher-dashboard.html' },
      { label: 'Soạn bài & Đồ thị live', icon: 'bi-vector-pen', href: `${root}/pages/lesson-editor.html`, key: 'lesson-editor.html' },
      { label: 'Bài tập & Đề kiểm tra', icon: 'bi-clipboard2-data-fill', href: `${root}/pages/assignment-manager.html`, key: 'assignment-manager.html' },
      { label: 'Ngân hàng câu hỏi', icon: 'bi-archive-fill', href: `${root}/pages/question-bank.html`, key: 'question-bank.html' },
      { section: 'Đánh giá & Phân tích' },
      { label: 'Chấm bài & Cảnh báo SV', icon: 'bi-check2-square', href: `${root}/pages/grading.html`, key: 'grading.html' },
      { label: 'Thống kê phổ điểm', icon: 'bi-pie-chart-fill', href: `${root}/pages/class-stats.html`, key: 'class-stats.html' },
      { section: 'Cá nhân hóa' },
      { label: 'Đổi thưởng XP', icon: 'bi-gem', href: `${root}/pages/xp-shop.html`, key: 'xp-shop.html' }
    ],
    admin: [
      { section: 'Quản trị hệ thống' },
      { label: 'Bảng điều khiển tổng', icon: 'bi-speedometer2', href: `${root}/pages/admin-dashboard.html`, key: 'admin-dashboard.html' },
      { label: 'Quản lý tài khoản', icon: 'bi-people-fill', href: `${root}/pages/admin-users.html`, key: 'admin-users.html' },
      { label: 'Khóa học & Kiểm duyệt', icon: 'bi-book-half', href: `${root}/pages/admin-courses.html`, key: 'admin-courses.html' },
      { section: 'Cổng công khai & Giao diện' },
      { label: 'Đổi thưởng XP', icon: 'bi-gem', href: `${root}/pages/xp-shop.html`, key: 'xp-shop.html' },
      { label: 'Xem danh sách khóa học', icon: 'bi-globe2', href: `${root}/pages/courses.html`, key: 'courses.html' },
      { label: 'Xem Gallery đồ thị', icon: 'bi-activity', href: `${root}/pages/gallery.html`, key: 'gallery.html' }
    ]
  };

  const shared = [
    { section: 'Tài khoản' },
    { label: 'Thông báo', icon: 'bi-bell-fill', href: `${root}/pages/notifications.html`, key: 'notifications.html' },
    { label: 'Hồ sơ cá nhân', icon: 'bi-person-badge-fill', href: `${root}/pages/profile.html`, key: 'profile.html' },
    { label: 'Cài đặt hệ thống', icon: 'bi-sliders', href: `${root}/pages/settings.html`, key: 'settings.html' }
  ];

  return [...(menus[role] || menus.student), ...shared];
}

function buildNavItemsHtml(items, currentFile) {
  return items
    .map((item) => {
      if (item.section) {
        return `<div class="cl-nav-section-label">${escapeHtml(item.section)}</div>`;
      }
      const isActive = currentFile === item.key;
      return `
        <a href="${escapeHtml(item.href)}" class="cl-nav-item ${isActive ? 'active' : ''}" ${isActive ? 'aria-current="page"' : ''}>
          <span class="cl-nav-icon"><i class="bi ${escapeHtml(item.icon)}"></i></span>
          <span>${escapeHtml(item.label)}</span>
        </a>
      `;
    })
    .join('');
}

function buildBreadcrumbHtml(role, currentFile, pageTitle, root) {
  const menuItems = getRoleMenu(role, root);
  let currentSection = '';
  let matchedSection = '';
  let matchedLabel = '';

  for (const item of menuItems) {
    if (item.section) {
      currentSection = item.section;
    } else if (item.key === currentFile) {
      matchedSection = currentSection;
      matchedLabel = item.label;
      break;
    }
  }

  const roleHomeHref = getRoleHomePath(role);
  const roleHomeName = `Không gian ${getRoleLabel(role)}`;
  const isDashboardRoot = ['student-dashboard.html', 'teacher-dashboard.html', 'admin-dashboard.html'].includes(currentFile);
  const finalLabel = matchedLabel || pageTitle || 'Bảng điều khiển';

  if (isDashboardRoot) {
    return `
      <nav aria-label="Breadcrumb" class="cl-breadcrumb-wrap mb-3">
        <ol class="breadcrumb cl-breadcrumb mb-0 small">
          <li class="breadcrumb-item"><a href="${escapeHtml(root)}/index.html" class="text-decoration-none">Trang chủ</a></li>
          <li class="breadcrumb-item text-secondary">${escapeHtml(roleHomeName)}</li>
          <li class="breadcrumb-item active fw-medium" aria-current="page">${escapeHtml(finalLabel)}</li>
        </ol>
      </nav>
    `;
  }

  return `
    <nav aria-label="Breadcrumb" class="cl-breadcrumb-wrap mb-3">
      <ol class="breadcrumb cl-breadcrumb mb-0 small">
        <li class="breadcrumb-item"><a href="${escapeHtml(roleHomeHref)}" class="text-decoration-none">${escapeHtml(roleHomeName)}</a></li>
        ${matchedSection ? `<li class="breadcrumb-item text-secondary">${escapeHtml(matchedSection)}</li>` : ''}
        <li class="breadcrumb-item active fw-medium" aria-current="page">${escapeHtml(finalLabel)}</li>
      </ol>
    </nav>
  `;
}

/**
 * Đếm lại số thông báo chưa đọc và cập nhật chấm đỏ trên biểu tượng chuông ở thanh Topbar.
 * @returns {Promise<void>}
 */
export async function refreshTopbarUnreadBadge() {
  const btn = document.getElementById('clTopbarNotifBtn');
  if (!btn) return 0;
  const session = getCurrentSession();
  if (!session.isAuthenticated || !session.user) return 0;

  let unreadCount = 0;
  try {
    const notifications = await getCollection('notifications');
    unreadCount = notifications.filter((n) => !n.isRead && isNotificationForUser(n, session.user, session.role)).length;
  } catch {
    unreadCount = 0;
  }

  let badge = document.getElementById('clTopbarUnreadBadge');
  if (unreadCount > 0) {
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'clTopbarUnreadBadge';
      badge.className = 'position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger tabular-nums';
      btn.appendChild(badge);
    }
    badge.textContent = String(unreadCount);
  } else if (badge) {
    badge.remove();
  }
  return unreadCount;
}

/**
 * Dựng thanh điều hướng và bố cục chuẩn cho các trang công khai của vai trò Khách.
 */
export function renderGuestLayout() {
  const root = getRootPrefix();
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';
  const session = getCurrentSession();

  const headerHost = document.getElementById('clGuestHeader');
  if (headerHost) {
    const isAuthScreen = ['login.html', 'register.html', 'forgot-password.html'].includes(currentFile);
    const authButtons = session.isAuthenticated
      ? `
        <a href="${getRoleHomePath(session.role)}" class="btn btn-soft-primary">
          <i class="bi bi-grid-fill"></i> Bảng điều khiển (${getRoleLabel(session.role)})
        </a>
        <button type="button" class="btn btn-outline-neutral" data-cl-logout>
          <i class="bi bi-box-arrow-right"></i> Đăng xuất
        </button>
      `
      : isAuthScreen
      ? ''
      : `
        <a href="${root}/pages/login.html" class="btn btn-outline-neutral">Đăng nhập</a>
        <a href="${root}/pages/register.html" class="btn btn-primary">Đăng ký miễn phí</a>
      `;

    headerHost.innerHTML = `
      <header class="cl-guest-navbar">
        <div class="container d-flex align-items-center justify-content-between py-2">
          <div class="cl-guest-header-side d-flex align-items-center">
            ${getBrandHtml(root)}
          </div>

          <nav class="d-none d-lg-flex align-items-center justify-content-center gap-1" aria-label="Điều hướng chính">
            <a href="${root}/index.html" data-nav-label="Trang chủ" class="cl-guest-nav-link ${currentFile === 'index.html' || currentFile === '' ? 'active' : ''}">Trang chủ</a>
            <a href="${root}/pages/courses.html" data-nav-label="Khóa học Giải tích" class="cl-guest-nav-link ${currentFile === 'courses.html' ? 'active' : ''}">Khóa học Giải tích</a>
            <a href="${root}/pages/gallery.html" data-nav-label="Gallery đồ thị 2D/3D" class="cl-guest-nav-link ${currentFile === 'gallery.html' ? 'active' : ''}">Gallery đồ thị 2D/3D</a>
          </nav>

          <div class="d-none d-lg-flex align-items-center justify-content-end gap-2 cl-guest-header-side">
            <button type="button" class="btn btn-outline-neutral cl-desktop-theme-toggle" data-cl-theme-btn></button>
            ${authButtons}
          </div>

          <button
            class="btn btn-outline-neutral d-lg-none cl-icon-btn"
            type="button"
            data-bs-toggle="offcanvas"
            data-bs-target="#clGuestOffcanvas"
            aria-controls="clGuestOffcanvas"
            aria-label="Mở menu điều hướng"
          >
            <i class="bi bi-list fs-5"></i>
          </button>
        </div>
      </header>
    `;

    let offcanvasHost = document.getElementById('clGuestOffcanvasHost');
    if (!offcanvasHost) {
      offcanvasHost = document.createElement('div');
      offcanvasHost.id = 'clGuestOffcanvasHost';
      document.body.appendChild(offcanvasHost);
    }
    offcanvasHost.innerHTML = `
      <div class="offcanvas offcanvas-end" tabindex="-1" id="clGuestOffcanvas" aria-labelledby="clGuestOffcanvasLabel">
        <div class="offcanvas-header border-bottom">
          <div id="clGuestOffcanvasLabel">${getBrandHtml(root)}</div>
          <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Đóng"></button>
        </div>
        <div class="offcanvas-body d-flex flex-column gap-3">
          <div class="d-flex flex-column gap-1">
            <a href="${root}/index.html" class="cl-nav-item ${currentFile === 'index.html' || currentFile === '' ? 'active' : ''}">
              <i class="bi bi-house-door-fill"></i> Trang chủ giới thiệu
            </a>
            <a href="${root}/pages/courses.html" class="cl-nav-item ${currentFile === 'courses.html' ? 'active' : ''}">
              <i class="bi bi-collection-play-fill"></i> Khóa học Giải tích 1–2
            </a>
            <a href="${root}/pages/gallery.html" class="cl-nav-item ${currentFile === 'gallery.html' ? 'active' : ''}">
              <i class="bi bi-graph-up-arrow"></i> Gallery đồ thị công khai
            </a>
          </div>

          <div class="p-3 rounded-3 border bg-body-tertiary d-flex align-items-center justify-content-between">
            <span class="fw-medium"><i class="bi bi-moon-stars me-2"></i>Chế độ tối dịu mắt</span>
            <div class="form-check form-switch m-0">
              <input class="form-check-input" type="checkbox" role="switch" data-cl-theme-switch aria-label="Bật tắt chế độ tối">
            </div>
          </div>

          ${authButtons ? `<div class="mt-auto d-grid gap-2">${authButtons}</div>` : ''}
        </div>
      </div>
    `;
  }

  const footerHost = document.getElementById('clGuestFooter');
  if (footerHost) {
    footerHost.innerHTML = `
      <footer class="cl-footer mt-5">
        <div class="container">
          <div class="row g-4 pb-4 border-bottom">
            <div class="col-12 col-md-6 col-lg-4">
              ${getBrandHtml(root)}
              <p class="mt-3 mb-2 small">
                Hệ thống hỗ trợ giảng dạy và học tập trực quan môn Toán cao cấp (Giải tích 1 &amp; Giải tích 2) — Đồ án học phần CSE122 BTL-01.
              </p>
              <span class="cl-badge cl-badge-primary">Chuẩn thiết kế Figma v3.0 · WCAG AA</span>
            </div>
            <div class="col-6 col-lg-2">
              <h2 class="h6 fw-bold text-body mb-3">Khám phá</h2>
              <ul class="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><a href="${root}/index.html" class="text-decoration-none text-secondary">Trang chủ</a></li>
                <li><a href="${root}/pages/courses.html" class="text-decoration-none text-secondary">Danh mục khóa học</a></li>
                <li><a href="${root}/pages/gallery.html" class="text-decoration-none text-secondary">Gallery đồ thị 2D/3D</a></li>
              </ul>
            </div>
            <div class="col-6 col-lg-3">
              <h2 class="h6 fw-bold text-body mb-3">Công cụ Giải tích</h2>
              <ul class="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><a href="${root}/pages/lesson-view.html" class="text-decoration-none text-secondary">Mô phỏng Tiếp tuyến &amp; Riemann</a></li>
                <li><a href="${root}/pages/practice.html" class="text-decoration-none text-secondary">Lời giải tự luận từng bước</a></li>
                <li><a href="${root}/pages/flashcards.html" class="text-decoration-none text-secondary">Flashcards công thức 3D</a></li>
              </ul>
            </div>
            <div class="col-12 col-md-6 col-lg-3">
              <h2 class="h6 fw-bold text-body mb-3">Nhóm thực hiện (ĐH Thủy Lợi)</h2>
              <ul class="list-unstyled d-flex flex-column gap-1 small mb-0">
                <li><strong>SV1:</strong> Nguyễn Mạnh Cường (Nhóm trưởng)</li>
                <li><strong>SV2:</strong> Doãn Tuấn Anh (Giảng viên &amp; API)</li>
                <li><strong>SV3:</strong> Từ Thị Trà My (Quản trị &amp; Auth)</li>
              </ul>
            </div>
          </div>
          <div class="d-flex flex-wrap justify-content-between align-items-center pt-3 small gap-2">
            <span>© 2026 CalculusLab · Học phần Phát triển Web cơ bản (CSE122).</span>
            <span>Mock API: <strong id="clFooterApiMode">LocalStorage Sync</strong></span>
          </div>
        </div>
      </footer>
    `;
  }

  ensureGlobalOverlays();
  bindShellEvents();
  applyTheme(getSavedTheme());
  applyUserAppearance();
  renderStaticPageMath();
}

/**
 * Dựng Shared App Shell (Sidebar, Topbar, Breadcrumb, Offcanvas mobile) cho các trang nội bộ đã đăng nhập.
 * @param {string} [pageTitle='Bảng điều khiển'] Tiêu đề trang hiển thị trên Breadcrumb
 * @returns {Promise<object|null>}
 */
export async function renderAuthenticatedShell(pageTitle = 'Bảng điều khiển') {
  const root = getRootPrefix();
  const session = getCurrentSession();
  const role = session.role || 'student';
  const user = session.user || { fullName: 'Khách dùng thử', email: 'guest@tlu.edu.vn', streakDays: 1, xp: 50 };
  const currentFile = window.location.pathname.split('/').pop() || '';
  const navItemsHtml = buildNavItemsHtml(getRoleMenu(role, root), currentFile);
  const titleLabel = getUserTitleLabel(user.equippedTitle);

  const simState = (new URLSearchParams(window.location.search).get('state') || '').toLowerCase();
  let unreadCount = 0;
  if (simState !== 'empty' && simState !== 'error' && simState !== 'loading') {
    try {
      const notifications = await getCollection('notifications');
      unreadCount = notifications.filter((n) => !n.isRead && isNotificationForUser(n, user, role)).length;
    } catch {
      unreadCount = 0;
    }
  }

  const shellHost = document.getElementById('clAppShell');
  const mainTemplate = document.getElementById('clPageContent');
  if (!shellHost || !mainTemplate) return;

  const contentHtml = mainTemplate.innerHTML;
  mainTemplate.remove();

  const breadcrumbHtml = buildBreadcrumbHtml(role, currentFile, pageTitle, root);

  const xpFormatted = `${Number(user.xp ?? 0).toLocaleString('vi-VN')} XP`;

  const topbarRoleBadges =
    role === 'student'
      ? `
        <a href="${root}/pages/xp-shop.html" class="cl-badge cl-badge-warning text-decoration-none d-inline-flex tabular-nums" title="Mở Cửa hàng Đổi thưởng XP">
          <i class="bi bi-fire d-none d-md-inline"></i>
          <span class="d-none d-md-inline">${escapeHtml(user.streakDays ?? 0)} ngày ·</span>
          <i class="bi bi-gem"></i>
          <span data-cl-user-xp>${escapeHtml(xpFormatted)}</span>
        </a>
        <a href="${root}/pages/lesson-view.html" class="btn btn-primary btn-sm d-none d-sm-inline-flex">
          <i class="bi bi-lightning-charge-fill"></i> Học nhanh
        </a>
      `
      : `
        <a href="${root}/pages/xp-shop.html" class="cl-badge cl-badge-warning text-decoration-none d-inline-flex tabular-nums" title="Mở Cửa hàng Đổi thưởng XP & Giao diện">
          <i class="bi bi-gem"></i> <span data-cl-user-xp>${escapeHtml(xpFormatted)}</span>
        </a>
        <span class="cl-badge cl-badge-primary d-none d-md-inline-flex">
          <i class="bi bi-shield-check"></i> ${escapeHtml(getRoleLabel(role))}
        </span>
      `;

  shellHost.innerHTML = `
    <div class="cl-app-shell">
      <!-- Sidebar trái cố định trên Desktop (>= 992px) -->
      <aside class="cl-sidebar" aria-label="Thanh điều hướng vai trò">
        <div class="cl-sidebar-brand">
          ${getBrandHtml(root)}
        </div>
        <nav class="cl-sidebar-nav">
          ${navItemsHtml}
        </nav>
        <div class="cl-sidebar-footer">
          <a href="${root}/pages/profile.html#avatar-studio" class="d-flex align-items-center gap-2 px-2 py-1 text-decoration-none rounded-3" title="Nhấn để đổi Avatar & Khung viền">
            <span data-cl-sidebar-avatar>${renderUserAvatar(user, { size: 40 })}</span>
            <div class="overflow-hidden">
              <div class="fw-bold text-body text-truncate small" data-cl-user-name>${escapeHtml(user.fullName)}</div>
              <div class="cl-user-title-pill text-truncate my-1" data-cl-sidebar-title ${titleLabel ? '' : 'hidden'}>
                ${titleLabel ? `<i class="bi bi-award-fill"></i> ${escapeHtml(titleLabel)}` : ''}
              </div>
              <div class="text-secondary text-truncate cl-caption">${escapeHtml(getRoleLabel(role))}</div>
            </div>
          </a>
        </div>
      </aside>

      <!-- Vùng nội dung chính bên phải Sidebar -->
      <div class="cl-main-wrap">
        <header class="cl-topbar">
          <div class="d-flex align-items-center gap-2 flex-grow-1">
            <button
              type="button"
              class="btn btn-outline-neutral d-lg-none cl-icon-btn"
              data-bs-toggle="offcanvas"
              data-bs-target="#clMobileSidebar"
              aria-controls="clMobileSidebar"
              aria-label="Mở menu điều hướng"
            >
              <i class="bi bi-list fs-5"></i>
            </button>

            <div class="cl-search-box">
              <i class="bi bi-search cl-search-icon"></i>
              <input
                type="search"
                id="clQuickSearchInput"
                class="form-control form-control-sm"
                placeholder="Tìm nhanh bài giảng, khóa học, cửa hàng XP..."
                autocomplete="off"
                aria-label="Tìm kiếm nhanh toàn hệ thống"
              />
              <div id="clQuickSearchDropdown" class="cl-search-results" hidden></div>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2">
            ${topbarRoleBadges}

            <a
              href="${root}/pages/notifications.html"
              id="clTopbarNotifBtn"
              class="btn btn-outline-neutral position-relative cl-icon-btn"
              aria-label="Thông báo"
              title="Thông báo"
            >
              <i class="bi bi-bell"></i>
              ${
                unreadCount > 0
                  ? `<span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger tabular-nums" id="clTopbarUnreadBadge">${unreadCount}</span>`
                  : ''
              }
            </a>

            <!-- Nút đổi Theme chỉ hiện trên Desktop (>= 992px), ẩn trên Mobile Topbar -->
            <button
              type="button"
              class="btn btn-outline-neutral cl-desktop-theme-toggle"
              data-cl-theme-btn
            ></button>

            <div class="dropdown">
              <button
                class="btn btn-outline-neutral dropdown-toggle d-flex align-items-center gap-2 py-1 px-2"
                type="button"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                <span data-cl-topbar-avatar>${renderUserAvatar(user, { size: 30 })}</span>
                <span class="d-none d-xl-inline small fw-medium text-truncate" style="max-width:140px;" data-cl-user-name>${escapeHtml(user.fullName)}</span>
              </button>
              <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 245px;">
                <li class="px-3 py-2 border-bottom d-flex align-items-center gap-2">
                  <span data-cl-dropdown-avatar>${renderUserAvatar(user, { size: 42 })}</span>
                  <div class="overflow-hidden">
                    <div class="fw-bold small text-truncate" data-cl-user-name>${escapeHtml(user.fullName)}</div>
                    <div class="text-secondary cl-caption text-truncate">${escapeHtml(user.email)}</div>
                  </div>
                </li>
                <li><a class="dropdown-item py-2" href="${root}/pages/profile.html#avatar-studio"><i class="bi bi-camera-fill me-2 text-primary"></i>Đổi ảnh đại diện &amp; Khung</a></li>
                <li><a class="dropdown-item py-2" href="${root}/pages/xp-shop.html"><i class="bi bi-gem me-2 text-warning"></i>Cửa hàng Đổi thưởng XP</a></li>
                <li><a class="dropdown-item py-2" href="${root}/pages/profile.html"><i class="bi bi-person me-2"></i>Hồ sơ cá nhân</a></li>
                <li><a class="dropdown-item py-2" href="${root}/pages/settings.html"><i class="bi bi-gear me-2"></i>Cài đặt giao diện &amp; thông báo</a></li>
                <li><hr class="dropdown-divider" /></li>
                <li><button type="button" class="dropdown-item py-2 text-danger" data-cl-logout><i class="bi bi-box-arrow-right me-2"></i>Đăng xuất</button></li>
              </ul>
            </div>
          </div>
        </header>

        <main class="cl-content" id="clMainArea" aria-label="${escapeHtml(pageTitle)}">
          ${breadcrumbHtml}
          ${contentHtml}
        </main>

        <footer class="cl-app-footer d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span><strong>CalculusLab v3.0</strong> · Hệ thống hỗ trợ giảng dạy &amp; học tập Giải tích 1–2 (CSE122).</span>
          <span class="tabular-nums">Nguồn dữ liệu: <strong id="clFooterApiMode">${isJsonServerOnline() ? 'JSON Server (:3000)' : 'LocalStorage Sync (db.json)'}</strong></span>
        </footer>
      </div>
    </div>

    <!-- Mobile Offcanvas Sidebar (< 992px) có công tắc Sáng/Tối gọn bên trong -->
    <div class="offcanvas offcanvas-start" tabindex="-1" id="clMobileSidebar" aria-labelledby="clMobileSidebarLabel">
      <div class="offcanvas-header border-bottom">
        <div id="clMobileSidebarLabel">${getBrandHtml(root)}</div>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Đóng"></button>
      </div>
      <div class="offcanvas-body d-flex flex-column gap-2">
        <a href="${root}/pages/profile.html#avatar-studio" class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex align-items-center gap-2 text-decoration-none mb-1">
          <span data-cl-sidebar-avatar>${renderUserAvatar(user, { size: 40 })}</span>
          <div class="overflow-hidden">
            <div class="fw-bold small text-body text-truncate" data-cl-user-name>${escapeHtml(user.fullName)}</div>
            <div class="cl-caption text-primary">Nhấn để đổi Avatar · <span data-cl-user-xp>${escapeHtml(xpFormatted)}</span></div>
          </div>
        </a>
        <div class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex align-items-center justify-content-between mb-2">
          <span class="small fw-medium"><i class="bi bi-moon-stars-fill me-2"></i>Giao diện Tối</span>
          <div class="form-check form-switch m-0">
            <input class="form-check-input" type="checkbox" role="switch" data-cl-theme-switch aria-label="Chuyển chế độ Sáng/Tối">
          </div>
        </div>
        <nav class="d-flex flex-column gap-1">
          ${navItemsHtml}
        </nav>
        <div class="mt-auto pt-3 border-top d-grid">
          <button type="button" class="btn btn-outline-danger" data-cl-logout>
            <i class="bi bi-box-arrow-right"></i> Đăng xuất (${escapeHtml(user.fullName)})
          </button>
        </div>
      </div>
    </div>
  `;

  ensureGlobalOverlays();
  bindShellEvents();
  bindGlobalQuickSearch();
  applyTheme(getSavedTheme());
  applyUserAppearance(user);
  renderStaticPageMath();
}

function renderStaticPageMath() {
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    } catch {
      // Bỏ qua nếu có biểu thức không hợp lệ
    }
  }
}

export function ensureGlobalOverlays() {
  if (document.getElementById('clGlobalOverlays')) return;
  const root = getRootPrefix();
  const wrap = document.createElement('div');
  wrap.id = 'clGlobalOverlays';
  wrap.innerHTML = `
    <div class="toast-container position-fixed bottom-0 end-0 p-3" id="clToastContainer" style="z-index: 1090;"></div>

    <button type="button" class="cl-back-to-top" id="clBackToTopBtn" aria-label="Cuộn lên đầu trang" title="Lên đầu trang">
      <i class="bi bi-arrow-up"></i>
    </button>

    <!-- Modal xác nhận thao tác CRUD mềm & Đổi thưởng XP -->
    <div class="modal fade" id="clConfirmModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5 fw-bold" id="clConfirmModalTitle">Xác nhận thao tác</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Đóng"></button>
          </div>
          <div class="modal-body">
            <p id="clConfirmModalMessage" class="mb-2" style="white-space: pre-line;"></p>
            <div id="clConfirmReasonWrap" class="mt-3" hidden>
              <label for="clConfirmReasonInput" class="form-label fw-medium small">Lý do từ chối / vô hiệu hóa <span class="text-danger">*</span></label>
              <textarea id="clConfirmReasonInput" class="form-control" rows="2" placeholder="Nhập lý do cụ thể để thông báo cho người dùng..."></textarea>
              <div class="invalid-feedback">Vui lòng nhập lý do tối thiểu 5 ký tự.</div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-neutral" data-bs-dismiss="modal">Hủy bỏ</button>
            <button type="button" class="btn btn-primary" id="clConfirmModalOkBtn">Xác nhận</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal nhắc Khách đăng nhập sau 3 lượt dùng thử -->
    <div class="modal fade" id="clGuestLimitModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header border-0 pb-0">
            <span class="cl-badge cl-badge-primary">Hết 3/3 lượt dùng thử Khách</span>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Đóng"></button>
          </div>
          <div class="modal-body pt-2">
            <h2 class="h5 fw-bold mb-2">Đăng nhập để mở khóa không giới hạn công cụ Giải tích</h2>
            <p class="text-secondary small mb-0">
              Tài khoản Sinh viên miễn phí cho phép kéo thanh trượt đạo hàm &amp; tổng Riemann không giới hạn, xem lời giải từng bước, lật 120 Flashcards và lưu lịch sử điểm thi.
            </p>
          </div>
          <div class="modal-footer border-0 pt-0">
            <a href="${root}/pages/login.html" class="btn btn-outline-neutral">Đăng nhập Demo ngay</a>
            <a href="${root}/pages/register.html" class="btn btn-primary">Tạo tài khoản miễn phí</a>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);
}

function bindShellEvents() {
  document.querySelectorAll('[data-cl-theme-btn]').forEach((btn) => {
    btn.onclick = () => toggleTheme();
  });

  document.querySelectorAll('[data-cl-theme-switch]').forEach((sw) => {
    sw.onchange = (e) => applyTheme(e.target.checked ? 'dark' : 'light');
  });

  document.querySelectorAll('[data-cl-logout]').forEach((btn) => {
    btn.onclick = () => logout(true);
  });

  const backBtn = document.getElementById('clBackToTopBtn');
  if (backBtn) {
    window.addEventListener('scroll', () => {
      backBtn.classList.toggle('show', window.scrollY > 280);
    });
    backBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

async function bindGlobalQuickSearch() {
  const input = document.getElementById('clQuickSearchInput');
  const dropdown = document.getElementById('clQuickSearchDropdown');
  if (!input || !dropdown) return;

  const root = getRootPrefix();
  let searchIndex = null;

  async function ensureIndex() {
    if (searchIndex) return searchIndex;
    const session = getCurrentSession();
    const role = session.role || 'student';
    const [courses, lessons, exams] = await Promise.all([
      getCollection('courses').catch(() => []),
      getCollection('lessons').catch(() => []),
      getCollection('exams').catch(() => [])
    ]);

    const activeCourses = courses.filter((c) => c.status === 'active');
    const publishedLessons = lessons.filter((l) => l.status === 'completed');
    const activeExams = exams.filter((ex) => ex.status === 'active');

    const sharedItems = [
      { title: 'Cửa hàng Đổi thưởng XP (Khung viền & Giao diện)', type: 'Đổi thưởng XP', href: `${root}/pages/xp-shop.html` },
      { title: 'Đổi Ảnh đại diện (Avatar) & Danh hiệu', type: 'Hồ sơ', href: `${root}/pages/profile.html#avatar-studio` },
      { title: 'Cài đặt giao diện & thông báo', type: 'Cài đặt', href: `${root}/pages/settings.html` },
      { title: 'Trung tâm Thông báo', type: 'Thông báo', href: `${root}/pages/notifications.html` },
      { title: 'Gallery đồ thị hàm số 2D/3D', type: 'Đồ thị', href: `${root}/pages/gallery.html` },
      ...activeCourses.map((c) => ({
        title: `${c.code} — ${c.title}`,
        type: 'Khóa học',
        href: `${root}/pages/courses.html?courseId=${c.id}`
      }))
    ];

    let roleSpecificItems = [];
    if (role === 'student') {
      roleSpecificItems = [
        ...publishedLessons.map((l) => ({
          title: l.title,
          type: 'Bài giảng tương tác',
          href: `${root}/pages/lesson-view.html?lessonId=${l.id}`
        })),
        ...activeExams.map((ex) => ({
          title: ex.title,
          type: 'Đề kiểm tra',
          href: `${root}/pages/exam-taking.html?examId=${ex.id}`
        })),
        { title: 'Flashcards công thức Giải tích 1–2', type: 'Công cụ ôn tập', href: `${root}/pages/flashcards.html` },
        { title: 'Luyện tập lời giải từng bước', type: 'Bài tập', href: `${root}/pages/practice.html` },
        { title: 'Bảng điểm & Lịch sử học tập', type: 'Tiến độ', href: `${root}/pages/my-progress.html` }
      ];
    } else if (role === 'lecturer') {
      roleSpecificItems = [
        { title: 'Tổng quan lớp học Giảng viên', type: 'Giảng dạy', href: `${root}/pages/teacher-dashboard.html` },
        { title: 'Soạn bài giảng & Đồ thị live', type: 'Học liệu', href: `${root}/pages/lesson-editor.html` },
        { title: 'Quản lý Bài tập & Đề kiểm tra', type: 'Đánh giá', href: `${root}/pages/assignment-manager.html` },
        { title: 'Ngân hàng câu hỏi Giải tích', type: 'Câu hỏi', href: `${root}/pages/question-bank.html` },
        { title: 'Chấm bài tự luận & Cảnh báo SV', type: 'Chấm điểm', href: `${root}/pages/grading.html` },
        { title: 'Thống kê phổ điểm lớp học', type: 'Phân tích', href: `${root}/pages/class-stats.html` },
        ...publishedLessons.map((l) => ({
          title: l.title,
          type: 'Soạn bài giảng',
          href: `${root}/pages/lesson-editor.html?lessonId=${l.id}`
        })),
        ...activeExams.map((ex) => ({
          title: ex.title,
          type: 'Quản lý đề thi',
          href: `${root}/pages/assignment-manager.html`
        }))
      ];
    } else if (role === 'admin') {
      roleSpecificItems = [
        { title: 'Bảng điều khiển tổng Quản trị', type: 'Quản trị', href: `${root}/pages/admin-dashboard.html` },
        { title: 'Quản lý Tài khoản & Phân quyền RBAC', type: 'Tài khoản', href: `${root}/pages/admin-users.html` },
        { title: 'Quản lý Khóa học & Kiểm duyệt Bài giảng', type: 'Kiểm duyệt', href: `${root}/pages/admin-courses.html` },
        ...publishedLessons.map((l) => ({
          title: l.title,
          type: 'Bài giảng đã duyệt',
          href: `${root}/pages/admin-courses.html`
        }))
      ];
    }

    searchIndex = [...roleSpecificItems, ...sharedItems];
    return searchIndex;
  }

  input.addEventListener('input', async () => {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      dropdown.hidden = true;
      return;
    }
    const items = await ensureIndex();
    const matched = items.filter((item) => item.title.toLowerCase().includes(q) || item.type.toLowerCase().includes(q)).slice(0, 6);

    if (matched.length === 0) {
      dropdown.innerHTML = `<div class="p-3 small text-secondary">Không tìm thấy kết quả cho "<strong>${escapeHtml(input.value.trim())}</strong>"</div>`;
    } else {
      dropdown.innerHTML = matched
        .map(
          (m) => `
          <a href="${escapeHtml(m.href)}" class="d-flex justify-content-between align-items-center px-3 py-2 text-decoration-none border-bottom">
            <span class="small fw-medium text-body text-truncate me-2">${escapeHtml(m.title)}</span>
            <span class="cl-badge cl-badge-primary">${escapeHtml(m.type)}</span>
          </a>
        `
        )
        .join('');
    }
    dropdown.hidden = false;
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.hidden = true;
    }
  });
}

export function showToast(message, variant = 'success') {
  ensureGlobalOverlays();
  const container = document.getElementById('clToastContainer');
  if (!container) return;

  const palette = {
    success: { icon: 'bi-check-circle-fill text-success', title: 'Thành công' },
    danger: { icon: 'bi-exclamation-octagon-fill text-danger', title: 'Lỗi dữ liệu' },
    warning: { icon: 'bi-exclamation-triangle-fill text-warning', title: 'Lưu ý' },
    info: { icon: 'bi-info-circle-fill text-info', title: 'Thông tin' }
  };
  const cfg = palette[variant] || palette.success;

  const toastEl = document.createElement('div');
  toastEl.className = 'toast align-items-center border shadow-sm show';
  toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = `
    <div class="toast-header">
      <i class="bi ${cfg.icon} me-2"></i>
      <strong class="me-auto">${cfg.title}</strong>
      <small>Vừa xong</small>
      <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Đóng"></button>
    </div>
    <div class="toast-body small"></div>
  `;
  const toastBodyEl = toastEl.querySelector('.toast-body');
  if (toastBodyEl) {
    toastBodyEl.textContent = String(message ?? '');
  }
  container.appendChild(toastEl);

  if (window.bootstrap && window.bootstrap.Toast) {
    const bsToast = new window.bootstrap.Toast(toastEl, { delay: 3600 });
    bsToast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  } else {
    setTimeout(() => toastEl.remove(), 3600);
  }
}

export function confirmAction({
  title = 'Xác nhận thao tác',
  message = 'Bạn có chắc chắn muốn thực hiện thay đổi trạng thái này?',
  confirmText = 'Xác nhận',
  variant = 'primary',
  requireReason = false,
  defaultReason = ''
} = {}) {
  ensureGlobalOverlays();
  return new Promise((resolve) => {
    const modalEl = document.getElementById('clConfirmModal');
    const titleEl = document.getElementById('clConfirmModalTitle');
    const msgEl = document.getElementById('clConfirmModalMessage');
    const reasonWrap = document.getElementById('clConfirmReasonWrap');
    const reasonInput = document.getElementById('clConfirmReasonInput');
    const okBtn = document.getElementById('clConfirmModalOkBtn');

    titleEl.textContent = title;
    msgEl.textContent = message;
    reasonWrap.hidden = !requireReason;
    reasonInput.value = defaultReason;
    reasonInput.classList.remove('is-invalid');
    okBtn.textContent = confirmText;
    okBtn.className = `btn btn-${variant}`;

    const bsModal = new window.bootstrap.Modal(modalEl);
    let settled = false;

    const handleOk = () => {
      const reason = reasonInput.value.trim();
      if (requireReason && reason.length < 5) {
        reasonInput.classList.add('is-invalid');
        reasonInput.focus();
        return;
      }
      settled = true;
      bsModal.hide();
      resolve({ confirmed: true, reason });
    };

    okBtn.onclick = handleOk;
    modalEl.addEventListener(
      'hidden.bs.modal',
      () => {
        if (!settled) resolve({ confirmed: false, reason: '' });
      },
      { once: true }
    );

    bsModal.show();
  });
}

export function showGuestLimitModal() {
  ensureGlobalOverlays();
  const modalEl = document.getElementById('clGuestLimitModal');
  if (modalEl && window.bootstrap) {
    new window.bootstrap.Modal(modalEl).show();
  }
}
