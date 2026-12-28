/* ==========================================================================
   CALCULUSLAB v3.0 — AUTHENTICATION & 4-ROLE RBAC (js/auth.js)
   - 4 vai trò: guest, student, lecturer, admin
   - Protected Routes: Chặn truy cập URL trái phép -> chuyển hướng login / 403
   - Đồng bộ trực tiếp với bảng users trong db.json (kiểm tra khóa tài khoản/đổi role)
   - Giới hạn 3 lượt dùng thử công cụ mô phỏng cho Khách (Guest Trial Limit)
   ========================================================================== */

import {
  getCollection,
  createRecord,
  updateRecord,
  getRootPrefix,
  logAudit,
  pushNotification,
  normalizeUserRewardsSchema
} from './api.js';

const SESSION_KEY = 'calculuslab_session_v30';
export const APPEARANCE_CACHE_KEY = 'calculuslab_appearance_v30';
const GUEST_TRIAL_KEY = 'calculuslab_guest_trials_v30';
export const GUEST_TRIAL_LIMIT = 3;

/**
 * Lưu cấu hình giao diện cá nhân hóa (theme, pattern, card skin) vào localStorage
 * để script Zero-FOUC trong <head> áp dụng ngay trước khi vẽ DOM.
 * @param {object|null} user Đối tượng người dùng hiện tại (hoặc null để xóa cache)
 */
export function cacheUserAppearance(user) {
  if (!user) {
    localStorage.removeItem(APPEARANCE_CACHE_KEY);
    return;
  }
  const normalized = normalizeUserRewardsSchema(user);
  localStorage.setItem(
    APPEARANCE_CACHE_KEY,
    JSON.stringify({
      equippedTheme: normalized.equippedTheme || 'theme-indigo',
      equippedPattern: normalized.equippedPattern || 'pattern-clean',
      equippedSkin: normalized.equippedSkin || 'skin-default'
    })
  );
}

export const DEMO_ACCOUNTS = [
  {
    label: 'Sinh viên (SV1)',
    fullName: 'Nguyễn Mạnh Cường',
    email: '241001@e.tlu.edu.vn',
    password: 'Password123!',
    role: 'student',
    badgeClass: 'cl-badge-primary'
  },
  {
    label: 'Sinh viên 2 (Cần hỗ trợ)',
    fullName: 'Đỗ Minh Châu',
    email: '241008@e.tlu.edu.vn',
    password: 'Password123!',
    role: 'student',
    badgeClass: 'cl-badge-warning'
  },
  {
    label: 'Giảng viên (SV2)',
    fullName: 'TS. Doãn Tuấn Anh',
    email: 'gv.tuananh@tlu.edu.vn',
    password: 'Password123!',
    role: 'lecturer',
    badgeClass: 'cl-badge-accent'
  },
  {
    label: 'Quản trị viên (SV3)',
    fullName: 'Từ Thị Trà My',
    email: 'admin.tramy@tlu.edu.vn',
    password: 'Password123!',
    role: 'admin',
    badgeClass: 'cl-badge-completed'
  }
];

export const ROLE_ALLOWED_PAGES = {
  student: new Set([
    'student-dashboard.html',
    'lesson-view.html',
    'practice.html',
    'exam-taking.html',
    'my-progress.html',
    'flashcards.html',
    'xp-shop.html',
    'courses.html',
    'gallery.html',
    'profile.html',
    'settings.html',
    'notifications.html'
  ]),
  lecturer: new Set([
    'teacher-dashboard.html',
    'lesson-editor.html',
    'assignment-manager.html',
    'grading.html',
    'class-stats.html',
    'question-bank.html',
    'xp-shop.html',
    'courses.html',
    'gallery.html',
    'profile.html',
    'settings.html',
    'notifications.html'
  ]),
  admin: new Set([
    'admin-dashboard.html',
    'admin-users.html',
    'admin-courses.html',
    'xp-shop.html',
    'courses.html',
    'gallery.html',
    'profile.html',
    'settings.html',
    'notifications.html'
  ]),
  guest: new Set(['index.html', 'courses.html', 'gallery.html', 'login.html', 'register.html', 'forgot-password.html'])
};

/**
 * Kiểm tra một tệp HTML có nằm trong danh sách trang được phép của vai trò hay không.
 * @param {string} fileName Tên tệp hoặc đường dẫn trang
 * @param {string} role Vai trò người dùng ('guest' | 'student' | 'lecturer' | 'admin')
 * @returns {boolean}
 */
export function isPageAllowedForRole(fileName, role) {
  const cleanFile = String(fileName || '')
    .split('?')[0]
    .split('#')[0]
    .split('/')
    .pop();
  if (!cleanFile) return false;
  if (cleanFile === 'index.html') return true;
  const allowed = ROLE_ALLOWED_PAGES[role];
  return Boolean(allowed && allowed.has(cleanFile));
}

/**
 * Chuẩn hóa và kiểm tra an toàn đường dẫn chuyển hướng sau đăng nhập (?next=...),
 * ngăn chặn Open Redirect và đảm bảo trang đích phù hợp với vai trò người dùng.
 * @param {string} rawNext Tham số next thô từ query string
 * @param {string} role Vai trò người dùng sau khi đăng nhập
 * @returns {string} Đường dẫn nội bộ an toàn
 */
export function resolveSafeNextPath(rawNext, role) {
  if (!rawNext || typeof rawNext !== 'string') {
    return getRoleHomePath(role);
  }
  const trimmed = rawNext.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ||
    trimmed.startsWith('//')
  ) {
    return getRoleHomePath(role);
  }

  const [pathAndQuery, hashPart] = trimmed.split('#');
  const [rawPath, queryPart] = pathAndQuery.split('?');
  const fileName = rawPath.replace(/^\/+/, '').replace(/^pages\//, '');
  if (!/^[a-z0-9-]+\.html$/i.test(fileName)) {
    return getRoleHomePath(role);
  }
  if (['login.html', 'register.html', 'forgot-password.html', '403.html', '404.html'].includes(fileName.toLowerCase())) {
    return getRoleHomePath(role);
  }
  if (!isPageAllowedForRole(fileName, role)) {
    return getRoleHomePath(role);
  }

  const root = getRootPrefix();
  const suffix = `${queryPart ? `?${queryPart}` : ''}${hashPart ? `#${hashPart}` : ''}`;
  if (fileName.toLowerCase() === 'index.html') {
    return `${root}/index.html${suffix}`;
  }
  return `${root}/pages/${fileName}${suffix}`;
}

/**
 * Trả về đường dẫn trang chủ mặc định tương ứng với từng vai trò.
 * @param {string} role Vai trò người dùng
 * @returns {string}
 */
export function getRoleHomePath(role) {
  const root = getRootPrefix();
  switch (role) {
    case 'student':
      return `${root}/pages/student-dashboard.html`;
    case 'lecturer':
      return `${root}/pages/teacher-dashboard.html`;
    case 'admin':
      return `${root}/pages/admin-dashboard.html`;
    default:
      return `${root}/index.html`;
  }
}

/**
 * Chuyển đổi mã vai trò hệ thống sang nhãn hiển thị tiếng Việt.
 * @param {string} role Mã vai trò ('guest' | 'student' | 'lecturer' | 'admin')
 * @returns {string}
 */
export function getRoleLabel(role) {
  const map = {
    guest: 'Khách',
    student: 'Sinh viên',
    lecturer: 'Giảng viên',
    admin: 'Quản trị viên'
  };
  return map[role] || 'Khách';
}

/**
 * Lấy thông tin phiên đăng nhập hiện tại (mặc định là Khách nếu chưa đăng nhập)
 */
export function getCurrentSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    return { isAuthenticated: false, role: 'guest', user: null };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.user) {
      return { isAuthenticated: false, role: 'guest', user: null };
    }
    const normalized = normalizeUserRewardsSchema(parsed.user);
    return {
      isAuthenticated: true,
      role: normalized.role || 'student',
      user: normalized
    };
  } catch {
    return { isAuthenticated: false, role: 'guest', user: null };
  }
}

/**
 * Đồng bộ phiên đăng nhập với bảng users mới nhất (phản ánh ngay khi Admin đổi role hoặc khóa tài khoản)
 */
export async function syncSessionUser() {
  const session = getCurrentSession();
  if (!session.isAuthenticated || !session.user) return session;

  // Giữ nguyên phiên khi đang giả lập trạng thái UI (?state=empty/loading/error)
  // để tránh bị đăng xuất nhầm khi ?state=empty trả về mảng users rỗng
  const simState = (new URLSearchParams(window.location.search).get('state') || '').toLowerCase();
  if (simState === 'empty' || simState === 'error' || simState === 'loading') {
    return session;
  }

  try {
    const users = await getCollection('users');
    const fresh = users.find((u) => Number(u.id) === Number(session.user.id) || u.email === session.user.email);
    if (!fresh || fresh.status !== 'active') {
      logout(false);
      return { isAuthenticated: false, role: 'guest', user: null, disabledBlocked: true };
    }
    const sanitized = normalizeUserRewardsSchema({ ...fresh });
    delete sanitized.password;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user: sanitized }));
    cacheUserAppearance(sanitized);
    return { isAuthenticated: true, role: sanitized.role, user: sanitized };
  } catch {
    return session;
  }
}

/**
 * Đăng nhập bằng Email & Mật khẩu
 */
export async function loginWithCredentials(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const users = await getCollection('users');
  const found = users.find((u) => String(u.email).toLowerCase() === cleanEmail);

  if (!found || found.password !== password) {
    throw new Error('Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.');
  }
  if (found.status === 'disabled') {
    throw new Error(`Tài khoản đã bị vô hiệu hóa. Lý do: ${found.rejectReason || 'Liên hệ Quản trị viên.'}`);
  }
  if (found.status === 'pending') {
    throw new Error('Tài khoản Giảng viên của bạn đang ở trạng thái Chờ duyệt bởi Quản trị viên.');
  }
  if (found.status === 'rejected') {
    throw new Error(`Yêu cầu tài khoản đã bị từ chối: ${found.rejectReason || 'Chưa đủ thông tin xác minh.'}`);
  }

  const sanitized = normalizeUserRewardsSchema({ ...found });
  delete sanitized.password;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user: sanitized }));
  cacheUserAppearance(sanitized);
  return sanitized;
}

/**
 * Đăng ký tài khoản mới (Sinh viên kích hoạt ngay; Giảng viên chuyển sang trạng thái Chờ duyệt)
 */
export async function registerAccount({ fullName, email, password, role = 'student', department = 'ĐH Thủy Lợi' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const users = await getCollection('users');
  if (users.some((u) => String(u.email).toLowerCase() === cleanEmail)) {
    throw new Error('Email này đã được đăng ký trong hệ thống CalculusLab.');
  }

  const isLecturer = role === 'lecturer';
  const codePrefix = isLecturer ? 'GV' : 'SV';
  const created = await createRecord('users', {
    code: `${codePrefix}${Math.floor(100000 + Math.random() * 899999)}`,
    fullName: fullName.trim(),
    email: cleanEmail,
    password,
    role: isLecturer ? 'lecturer' : 'student',
    department: department.trim() || 'Khoa CNTT - ĐH Thủy Lợi',
    className: isLecturer ? 'Chờ phân lớp' : '66CNTT1',
    streakDays: 1,
    xp: 50,
    avgScore: isLecturer ? null : 0,
    completedLessonIds: [],
    masteredFlashcardIds: [],
    weakFlag: false,
    status: isLecturer ? 'pending' : 'active'
  });

  if (isLecturer) {
    await pushNotification({
      userId: 4,
      role: 'admin',
      type: 'approval',
      title: `Yêu cầu duyệt tài khoản Giảng viên: ${created.fullName}`,
      message: `${created.fullName} (${created.email}) vừa đăng ký quyền Giảng viên.`,
      link: 'pages/admin-users.html'
    });
    await logAudit({
      actorName: created.fullName,
      actorRole: 'lecturer',
      action: 'Đăng ký tài khoản Giảng viên (Chờ duyệt)',
      target: created.email,
      status: 'pending'
    });
  } else {
    const sanitized = normalizeUserRewardsSchema({ ...created });
    delete sanitized.password;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user: sanitized }));
    cacheUserAppearance(sanitized);
  }

  return created;
}

/**
 * Đặt lại mật khẩu mới sau khi xác thực OTP (forgot-password.html)
 */
export async function resetUserPassword(email, newPassword) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const users = await getCollection('users');
  const found = users.find((u) => String(u.email).toLowerCase() === cleanEmail);
  if (!found) {
    throw new Error('Không tìm thấy tài khoản nào khớp với địa chỉ email này.');
  }
  await updateRecord('users', found.id, { password: newPassword });
  return true;
}

/**
 * Cập nhật đồng bộ dữ liệu của người dùng hiện tại vào cả db.users, Session và Appearance Cache
 */
export async function updateCurrentUserProfile(patch) {
  const session = getCurrentSession();
  if (!session.isAuthenticated || !session.user) {
    throw new Error('Bạn cần đăng nhập để thực hiện thao tác này.');
  }
  const updated = await updateRecord('users', session.user.id, patch);
  const sanitized = normalizeUserRewardsSchema({ ...updated });
  delete sanitized.password;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user: sanitized }));
  cacheUserAppearance(sanitized);
  window.dispatchEvent(new CustomEvent('calculuslab:user-updated', { detail: { user: sanitized } }));
  return sanitized;
}

/**
 * Đăng xuất và quay về trang đăng nhập hoặc trang chủ
 */
export function logout(redirect = true) {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(APPEARANCE_CACHE_KEY);
  document.documentElement.removeAttribute('data-accent');
  document.documentElement.removeAttribute('data-bg-pattern');
  document.documentElement.removeAttribute('data-card-skin');
  if (redirect) {
    window.location.href = `${getRootPrefix()}/pages/login.html`;
  }
}

/**
 * Kiểm tra phân quyền tuyến đường (Protected Route Guard)
 * - Nếu chưa đăng nhập vào trang nội bộ -> chuyển tới login.html kèm ?next=...
 * - Nếu đã đăng nhập nhưng sai vai trò -> chuyển tới 403.html
 */
export async function enforceRole(allowedRoles = []) {
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0 || allowedRoles.includes('guest')) {
    return syncSessionUser();
  }

  const session = await syncSessionUser();
  const root = getRootPrefix();
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';
  const nextTarget = `${currentFile}${window.location.search || ''}`;

  if (!session.isAuthenticated) {
    window.location.replace(`${root}/pages/login.html?next=${encodeURIComponent(nextTarget)}`);
    return null;
  }

  if (!allowedRoles.includes(session.role)) {
    window.location.replace(`${root}/pages/403.html?from=${encodeURIComponent(currentFile)}`);
    return null;
  }

  return session;
}

/**
 * Đếm và kiểm tra giới hạn 3 lượt tương tác thử dành cho Khách chưa đăng nhập
 */
export function getGuestTrialInfo(customLimit = GUEST_TRIAL_LIMIT) {
  const limit = Number.isFinite(Number(customLimit)) && Number(customLimit) > 0 ? Number(customLimit) : GUEST_TRIAL_LIMIT;
  const session = getCurrentSession();
  if (session.isAuthenticated) {
    return { isGuest: false, used: 0, remaining: Infinity, limit };
  }
  const used = Number(localStorage.getItem(GUEST_TRIAL_KEY) || 0);
  return {
    isGuest: true,
    used,
    remaining: Math.max(0, limit - used),
    limit
  };
}

/**
 * Tiêu thụ 1 lượt dùng thử của Khách chưa đăng nhập nếu chưa chạm giới hạn.
 * @param {number} [customLimit=GUEST_TRIAL_LIMIT] Giới hạn lượt dùng thử tối đa
 * @returns {{ allowed: boolean, used?: number, remaining: number, limit: number }}
 */
export function consumeGuestTrial(customLimit = GUEST_TRIAL_LIMIT) {
  const info = getGuestTrialInfo(customLimit);
  if (!info.isGuest) return { allowed: true, remaining: Infinity, limit: info.limit };
  if (info.used >= info.limit) {
    return { allowed: false, remaining: 0, limit: info.limit };
  }
  const nextUsed = info.used + 1;
  localStorage.setItem(GUEST_TRIAL_KEY, String(nextUsed));
  return {
    allowed: true,
    used: nextUsed,
    remaining: Math.max(0, info.limit - nextUsed),
    limit: info.limit
  };
}
