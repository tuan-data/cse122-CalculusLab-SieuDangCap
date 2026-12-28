/* ==========================================================================
   CALCULUSLAB v3.0 — DATA LAYER & MOCK API CLIENT (js/api.js)
   - Tự động kết nối JSON Server (http://localhost:3000) nếu đang bật
   - Tự động fallback & đồng bộ hai chiều với localStorage từ db.json
     (kèm fallback an toàn khi mở trực tiếp qua giao thức file://)
   - Tự động migrate dữ liệu người dùng cũ trong localStorage để bổ sung
     Avatar, Khung viền XP, Kho giao diện mà không làm mất dữ liệu đang lưu
   ========================================================================== */

const STORAGE_KEY = 'calculuslab_db_v30';
const JSON_SERVER_URL = 'http://localhost:3000';

let serverMode = null;
let memoryDb = null;

export const DEFAULT_REWARDS = [
  {
    id: 'frame-default',
    category: 'frame',
    name: 'Khung Mặc Định Tinh Gọn',
    cost: 0,
    badge: 'Mặc định',
    cssValue: 'frame-default',
    description: 'Viền mảnh trung tính gọn gàng, phù hợp mọi chế độ Sáng và Tối.'
  },
  {
    id: 'frame-indigo-energy',
    category: 'frame',
    name: 'Vòng Tím Indigo Năng Lượng',
    cost: 300,
    badge: 'Phổ biến',
    cssValue: 'frame-indigo-energy',
    description: 'Viền gradient Indigo–Cyan xoay nhẹ mượt mà quanh ảnh đại diện.'
  },
  {
    id: 'frame-golden-integral',
    category: 'frame',
    name: 'Vòng Tích Phân Vàng Kim',
    cost: 800,
    badge: 'Tinh hoa',
    cssValue: 'frame-golden-integral',
    description: 'Viền ánh kim vàng sang trọng kèm huy hiệu tích phân ∫ ở góc dưới.'
  },
  {
    id: 'frame-neon-cyber',
    category: 'frame',
    name: 'Vòng Đồ Thị Neon Cyber',
    cost: 1200,
    badge: 'Nổi bật Dark Mode',
    cssValue: 'frame-neon-cyber',
    description: 'Hiệu ứng phát sáng Neon Cyan–Violet sắc nét lấy cảm hứng từ hệ trục số.'
  },
  {
    id: 'frame-taylor-legend',
    category: 'frame',
    name: 'Vòng Chuỗi Taylor Huyền Thoại',
    cost: 2000,
    badge: 'Sử thi',
    cssValue: 'frame-taylor-legend',
    description: 'Viền đa sắc hội tụ chuyển động kèm huy hiệu tổng chuỗi ∑ ở góc Avatar.'
  },
  {
    id: 'frame-calculus-scholar',
    category: 'frame',
    name: 'Vòng Học Giả Giải Tích',
    cost: 3500,
    badge: 'Huyền thoại',
    cssValue: 'frame-calculus-scholar',
    description: 'Khung vòng nguyệt quế vàng kim & vương miện học thuật cao cấp nhất.'
  },
  {
    id: 'theme-indigo',
    category: 'theme',
    name: 'Indigo Chuẩn Phòng Lab',
    cost: 0,
    badge: 'Mặc định',
    cssValue: 'indigo',
    swatchLight: '#4F46E5',
    swatchDark: '#5258B8',
    description: 'Bảng màu Indigo tiêu chuẩn Figma v3.0 cân bằng thị giác.'
  },
  {
    id: 'theme-teal',
    category: 'theme',
    name: 'Deep Teal Phòng Lab',
    cost: 500,
    badge: 'Dịu mắt',
    cssValue: 'teal',
    swatchLight: '#0F766E',
    swatchDark: '#2DD4BF',
    description: 'Sắc xanh ngọc lục bảo đậm chất phòng thí nghiệm khoa học (WCAG AA).'
  },
  {
    id: 'theme-emerald',
    category: 'theme',
    name: 'Emerald Ma Trận',
    cost: 900,
    badge: 'Tập trung',
    cssValue: 'emerald',
    swatchLight: '#047857',
    swatchDark: '#34D399',
    description: 'Sắc xanh lá ma trận giúp giảm mỏi mắt khi giải tích phân dài giờ.'
  },
  {
    id: 'theme-rose',
    category: 'theme',
    name: 'Academic Rose Đại Học',
    cost: 1400,
    badge: 'Cá tính',
    cssValue: 'rose',
    swatchLight: '#9F1239',
    swatchDark: '#FB7185',
    description: 'Tông đỏ hồng học thuật sang trọng, độ tương phản cao trên mọi màn hình.'
  },
  {
    id: 'theme-violet',
    category: 'theme',
    name: 'Midnight Royal Violet',
    cost: 2200,
    badge: 'Cao cấp',
    cssValue: 'violet',
    swatchLight: '#7C3AED',
    swatchDark: '#A78BFA',
    description: 'Sắc tím hoàng gia hiện đại cho nút bấm, thanh tiến độ và đường cong đồ thị.'
  },
  {
    id: 'pattern-clean',
    category: 'canvas',
    subtype: 'pattern',
    name: 'Nền Trắng Phẳng Tinh Gọn',
    cost: 0,
    badge: 'Mặc định',
    cssValue: 'clean',
    description: 'Mặt nền phẳng tối giản, tập trung tối đa vào nội dung bài giảng.'
  },
  {
    id: 'pattern-math-grid',
    category: 'canvas',
    subtype: 'pattern',
    name: 'Giấy Ô Ly Tọa Độ Toán Học',
    cost: 600,
    badge: 'Toán học',
    cssValue: 'math-grid',
    description: 'Họa tiết lưới trục tọa độ Oxy siêu mảnh tinh tế cho vùng nền chính.'
  },
  {
    id: 'pattern-dot-grid',
    category: 'canvas',
    subtype: 'pattern',
    name: 'Chấm Bi Dot-Grid Kỹ Thuật',
    cost: 800,
    badge: 'Kỹ thuật',
    cssValue: 'dot-grid',
    description: 'Nền chấm bi phong cách sổ tay kỹ sư STEM / Notion hiện đại.'
  },
  {
    id: 'skin-glass',
    category: 'canvas',
    subtype: 'skin',
    name: 'Thẻ Kính Mờ Glassmorphism',
    cost: 1500,
    badge: 'Hiệu ứng Kính',
    cssValue: 'glass',
    description: 'Hiệu ứng kính mờ backdrop-blur nhẹ, bo góc mềm 18px và đổ bóng nổi khối cho Card & Topbar.'
  },
  {
    id: 'title-limit-conqueror',
    category: 'title',
    subtype: 'title',
    name: 'Danh hiệu: Kẻ chinh phục Giới hạn',
    titleText: 'Kẻ chinh phục Giới hạn',
    cost: 400,
    badge: 'Danh hiệu',
    cssValue: 'title-limit-conqueror',
    description: 'Hiển thị huy hiệu danh giá dưới tên của bạn ở Sidebar, Hồ sơ và Bảng xếp hạng lớp.'
  },
  {
    id: 'effect-formula-confetti',
    category: 'title',
    subtype: 'effect',
    name: 'Hiệu ứng: Pháo giấy Công thức (Confetti)',
    cost: 700,
    badge: 'Hiệu ứng',
    cssValue: 'effect-formula-confetti',
    description: 'Bắn pháo giấy ký hiệu Giải tích (∫, ∑, π, ∞) khi hoàn thành bài học, đạt điểm cao hoặc đổi thưởng.'
  },
  {
    id: 'title-derivative-master',
    category: 'title',
    subtype: 'title',
    name: 'Danh hiệu: Bậc thầy Đạo hàm',
    titleText: 'Bậc thầy Đạo hàm',
    cost: 1000,
    badge: 'Danh hiệu',
    cssValue: 'title-derivative-master',
    description: 'Khẳng định đẳng cấp làm chủ tiếp tuyến, vi phân và quy tắc L\'Hôpital.'
  },
  {
    id: 'title-integral-architect',
    category: 'title',
    subtype: 'title',
    name: 'Danh hiệu: Kiến trúc sư Tích phân',
    titleText: 'Kiến trúc sư Tích phân',
    cost: 1800,
    badge: 'Danh hiệu Hiếm',
    cssValue: 'title-integral-architect',
    description: 'Danh hiệu cao quý dành cho chiến binh chinh phục tổng Riemann và chuỗi Taylor.'
  }
];

const EXTRA_LEADERBOARD_STUDENTS = [
  {
    id: 7,
    code: 'SV241015',
    fullName: 'Lê Thu Hà',
    email: '241015@e.tlu.edu.vn',
    password: 'Password123!',
    role: 'student',
    department: 'Khoa Công nghệ thông tin - ĐH Thủy Lợi',
    className: '66CNTT1',
    streakDays: 19,
    xp: 2150,
    avgScore: 9.2,
    completedLessonIds: [1, 2, 3],
    masteredFlashcardIds: [1, 2, 3, 4, 5],
    avatarType: 'preset',
    avatarValue: 'infinity',
    equippedFrame: 'frame-taylor-legend',
    equippedTheme: 'theme-violet',
    equippedPattern: 'pattern-clean',
    equippedSkin: 'skin-default',
    equippedTitle: 'title-integral-architect',
    equippedEffect: 'effect-formula-confetti',
    ownedRewards: ['frame-default', 'frame-taylor-legend', 'theme-indigo', 'theme-violet', 'pattern-clean', 'skin-default', 'title-integral-architect', 'effect-formula-confetti'],
    xpHistory: [],
    weakFlag: false,
    status: 'active',
    createdAt: '2026-09-05T08:20:00Z'
  },
  {
    id: 8,
    code: 'SV241022',
    fullName: 'Trần Hoàng Minh',
    email: '241022@e.tlu.edu.vn',
    password: 'Password123!',
    role: 'student',
    department: 'Khoa Công nghệ thông tin - ĐH Thủy Lợi',
    className: '66CNTT1',
    streakDays: 9,
    xp: 1190,
    avgScore: 7.9,
    completedLessonIds: [1, 2],
    masteredFlashcardIds: [1, 3],
    avatarType: 'preset',
    avatarValue: 'robot',
    equippedFrame: 'frame-neon-cyber',
    equippedTheme: 'theme-teal',
    equippedPattern: 'pattern-clean',
    equippedSkin: 'skin-default',
    equippedTitle: 'title-derivative-master',
    equippedEffect: '',
    ownedRewards: ['frame-default', 'frame-neon-cyber', 'theme-indigo', 'theme-teal', 'pattern-clean', 'skin-default', 'title-derivative-master'],
    xpHistory: [],
    weakFlag: false,
    status: 'active',
    createdAt: '2026-09-05T08:25:00Z'
  }
];

/**
 * Chuẩn hóa / Migrate đối tượng người dùng để đảm bảo luôn có đủ trường Avatar & XP Shop
 */
export function normalizeUserRewardsSchema(user) {
  if (!user) return user;
  const baseOwned = new Set([
    'frame-default',
    'theme-indigo',
    'pattern-clean',
    'skin-default',
    ...(Array.isArray(user.ownedRewards) ? user.ownedRewards : [])
  ]);

  // Giá trị mặc định sinh động cho 4 tài khoản mẫu nếu migrate từ bản cũ
  let defaultAvatarType = 'initials';
  let defaultAvatarVal = 'indigo';
  let defaultFrame = 'frame-default';
  let defaultTitle = '';

  if (Number(user.id) === 1) {
    defaultFrame = 'frame-indigo-energy';
    defaultTitle = 'title-limit-conqueror';
    baseOwned.add('frame-indigo-energy');
    baseOwned.add('title-limit-conqueror');
  } else if (Number(user.id) === 2) {
    defaultAvatarType = 'preset';
    defaultAvatarVal = 'parabola';
  } else if (Number(user.id) === 3) {
    defaultAvatarType = 'preset';
    defaultAvatarVal = 'integral';
    defaultFrame = 'frame-golden-integral';
    defaultTitle = 'title-integral-architect';
    baseOwned.add('frame-golden-integral');
    baseOwned.add('title-integral-architect');
  } else if (Number(user.id) === 4) {
    defaultAvatarType = 'preset';
    defaultAvatarVal = 'astronaut';
    defaultFrame = 'frame-calculus-scholar';
    defaultTitle = 'title-derivative-master';
    baseOwned.add('frame-calculus-scholar');
    baseOwned.add('title-derivative-master');
  }

  return {
    ...user,
    xp: Number.isFinite(Number(user.xp)) ? Number(user.xp) : 100,
    avatarType: user.avatarType || defaultAvatarType,
    avatarValue: user.avatarValue || defaultAvatarVal,
    equippedFrame: user.equippedFrame || defaultFrame,
    equippedTheme: user.equippedTheme || 'theme-indigo',
    equippedPattern: user.equippedPattern || 'pattern-clean',
    equippedSkin: user.equippedSkin || 'skin-default',
    equippedTitle: user.equippedTitle !== undefined ? user.equippedTitle : defaultTitle,
    equippedEffect: user.equippedEffect !== undefined ? user.equippedEffect : '',
    ownedRewards: Array.from(baseOwned),
    xpHistory: Array.isArray(user.xpHistory) ? user.xpHistory : []
  };
}

function migrateDatabaseSchema(db) {
  if (!db || typeof db !== 'object') return db;
  let changed = false;

  if (!Array.isArray(db.rewards) || db.rewards.length < DEFAULT_REWARDS.length) {
    db.rewards = JSON.parse(JSON.stringify(DEFAULT_REWARDS));
    changed = true;
  }

  if (Array.isArray(db.users)) {
    db.users = db.users.map((u) => {
      const migrated = normalizeUserRewardsSchema(u);
      if (u.avatarType === undefined || u.ownedRewards === undefined) changed = true;
      return migrated;
    });
    for (const extra of EXTRA_LEADERBOARD_STUDENTS) {
      if (!db.users.some((u) => u.email === extra.email)) {
        db.users.push(JSON.parse(JSON.stringify(extra)));
        changed = true;
      }
    }
  }

  if (changed) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Bỏ qua nếu bộ nhớ tạm đầy
    }
  }
  return db;
}

/**
 * Dữ liệu dự phòng tối giản khi mở trực tiếp bằng giao thức file:// (trình duyệt chặn fetch cục bộ)
 */
function buildFileProtocolFallbackDb() {
  return migrateDatabaseSchema({
    courses: [
      {
        id: 1,
        code: 'CSE122-01',
        title: 'Giải tích 1: Giới hạn, Đạo hàm & Tích phân một biến',
        semester: 'HK1 2026-2027',
        credits: 3,
        lecturerId: 3,
        lecturerName: 'TS. Doãn Tuấn Anh',
        studentsCount: 128,
        lessonsCount: 3,
        assignmentsCount: 2,
        progressPercent: 75,
        level: 'Cơ sở ngành',
        status: 'active',
        summary: 'Khám phá bản chất hình học của giới hạn, đạo hàm tiếp tuyến và tổng Riemann.',
        syllabus: [{ week: 'Tuần 1-6', topic: 'Giới hạn, Đạo hàm & Tổng Riemann' }]
      }
    ],
    chapters: [{ id: 1, courseId: 1, order: 1, title: 'Chương 1: Giới hạn & Đạo hàm', status: 'active' }],
    lessons: [
      {
        id: 1,
        courseId: 1,
        chapterId: 1,
        order: 1,
        title: 'Ý nghĩa hình học của Đạo hàm & Tổng Riemann',
        durationMin: 30,
        formula: '0.25*x^3 - x + 1.5',
        defaultX0: 1.2,
        defaultDx: 0.8,
        defaultA: -1.5,
        defaultB: 2.2,
        defaultN: 12,
        theoryHtml: 'Khi $\\Delta x \\to 0$, cát tuyến hội tụ về tiếp tuyến tại $P_0$.',
        keyFormulaLatex: "f'(x_0) = \\lim_{\\Delta x \\to 0} \\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}",
        applicationNote: 'Tối ưu hóa và mô phỏng cơ học.',
        authorId: 3,
        status: 'completed',
        approvalStatus: 'completed'
      }
    ],
    assignments: [],
    exams: [],
    questions: [],
    submissions: [],
    users: [
      {
        id: 1,
        code: 'SV241001',
        fullName: 'Nguyễn Mạnh Cường',
        email: '241001@e.tlu.edu.vn',
        password: 'Password123!',
        role: 'student',
        department: 'Khoa Công nghệ thông tin - ĐH Thủy Lợi',
        className: '66CNTT1',
        streakDays: 12,
        xp: 1480,
        avgScore: 8.6,
        completedLessonIds: [1],
        masteredFlashcardIds: [1],
        status: 'active'
      },
      {
        id: 2,
        code: 'SV241008',
        fullName: 'Đỗ Minh Châu',
        email: '241008@e.tlu.edu.vn',
        password: 'Password123!',
        role: 'student',
        department: 'Khoa Công nghệ thông tin - ĐH Thủy Lợi',
        className: '66CNTT1',
        streakDays: 3,
        xp: 520,
        avgScore: 4.5,
        completedLessonIds: [1],
        masteredFlashcardIds: [1],
        weakFlag: true,
        status: 'active'
      },
      {
        id: 3,
        code: 'GV0102',
        fullName: 'TS. Doãn Tuấn Anh',
        email: 'gv.tuananh@tlu.edu.vn',
        password: 'Password123!',
        role: 'lecturer',
        department: 'Bộ môn Toán ứng dụng - ĐH Thủy Lợi',
        className: 'CSE122-01',
        streakDays: 28,
        xp: 3200,
        status: 'active'
      },
      {
        id: 4,
        code: 'ADM001',
        fullName: 'Từ Thị Trà My',
        email: 'admin.tramy@tlu.edu.vn',
        password: 'Password123!',
        role: 'admin',
        department: 'Trung tâm Quản trị Học liệu Số',
        className: 'Hệ thống CalculusLab',
        streakDays: 45,
        xp: 5000,
        status: 'active'
      }
    ],
    flashcards: [],
    galleryGraphs: [],
    enrollments: [],
    notifications: [],
    auditLogs: [],
    settings: { id: 1, theme: 'light', emailNotifications: true, examReminder: true, autoSavePractice: true },
    rewards: JSON.parse(JSON.stringify(DEFAULT_REWARDS)),
    _schemaVersion: '3.3',
    lecturerClasses: [
      { id: '66CNTT1', label: '66CNTT1 - Giải tích 1', className: '66CNTT1', courseId: 1, courseCode: 'CSE122-01' },
      { id: '66CNTT2', label: '66CNTT2 - Giải tích 1', className: '66CNTT2', courseId: 1, courseCode: 'CSE122-01' },
      { id: '66KTPM1', label: '66KTPM1 - Giải tích 2', className: '66KTPM1', courseId: 2, courseCode: 'CSE123-01' },
      { id: '66HTTT1', label: '66HTTT1 - Giải tích 2', className: '66HTTT1', courseId: 2, courseCode: 'CSE123-01' }
    ]
  });
}

/**
 * Xác định tiền tố đường dẫn gốc ('.' ở trang index.html hoặc '..' trong thư mục pages/).
 * @returns {string}
 */
export function getRootPrefix() {
  const path = window.location.pathname.replace(/\\/g, '/');
  return path.includes('/pages/') ? '..' : '.';
}

/**
 * Đọc tham số giả lập trạng thái UI từ query string (?state=loading|empty|error).
 * @returns {string}
 */
export function getSimulatedUiState() {
  const params = new URLSearchParams(window.location.search);
  return params.get('state') || '';
}

async function checkJsonServer() {
  if (serverMode !== null) return serverMode;
  if (window.location.protocol === 'file:') {
    serverMode = false;
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 750);
  try {
    const res = await fetch(`${JSON_SERVER_URL}/courses`, {
      method: 'GET',
      signal: controller.signal
    });
    clearTimeout(timer);
    serverMode = res.ok;
  } catch {
    clearTimeout(timer);
    serverMode = false;
  }
  return serverMode;
}

function mergeUpgradeToV33(oldDb, freshDb) {
  const merged = JSON.parse(JSON.stringify(freshDb));
  merged._schemaVersion = '3.3';

  // Giữ lại các tùy chỉnh cá nhân của người dùng cũ (Avatar, XP, Kho vật phẩm, Tiến độ)
  if (Array.isArray(oldDb.users) && Array.isArray(merged.users)) {
    const oldMap = new Map(oldDb.users.map((u) => [String(u.email).toLowerCase(), u]));
    merged.users = merged.users.map((freshUser) => {
      const prev = oldMap.get(String(freshUser.email).toLowerCase());
      if (!prev) return normalizeUserRewardsSchema(freshUser);
      return normalizeUserRewardsSchema({
        ...freshUser,
        fullName: prev.fullName || freshUser.fullName,
        password: prev.password || freshUser.password,
        role: prev.role || freshUser.role,
        status: prev.status || freshUser.status,
        rejectReason: prev.rejectReason ?? freshUser.rejectReason,
        xp: prev.xp ?? freshUser.xp,
        streakDays: prev.streakDays ?? freshUser.streakDays,
        completedLessonIds: prev.completedLessonIds || freshUser.completedLessonIds,
        masteredFlashcardIds: prev.masteredFlashcardIds || freshUser.masteredFlashcardIds,
        avatarType: prev.avatarType || freshUser.avatarType,
        avatarValue: prev.avatarValue || freshUser.avatarValue,
        equippedFrame: prev.equippedFrame || freshUser.equippedFrame,
        equippedTheme: prev.equippedTheme || freshUser.equippedTheme,
        equippedPattern: prev.equippedPattern || freshUser.equippedPattern,
        equippedSkin: prev.equippedSkin || freshUser.equippedSkin,
        equippedTitle: prev.equippedTitle !== undefined ? prev.equippedTitle : freshUser.equippedTitle,
        equippedEffect: prev.equippedEffect !== undefined ? prev.equippedEffect : freshUser.equippedEffect,
        ownedRewards: Array.from(new Set([...(freshUser.ownedRewards || []), ...(prev.ownedRewards || [])])),
        xpHistory: Array.isArray(prev.xpHistory) && prev.xpHistory.length ? prev.xpHistory : freshUser.xpHistory
      });
    });

    // Giữ lại các tài khoản mới do người dùng tự đăng ký thêm
    const freshEmails = new Set(merged.users.map((u) => String(u.email).toLowerCase()));
    for (const oldU of oldDb.users) {
      if (oldU.email && !freshEmails.has(String(oldU.email).toLowerCase())) {
        merged.users.push(normalizeUserRewardsSchema(oldU));
      }
    }
  }

  // Giữ lại bài nộp, thông báo, nhật ký & câu hỏi mới do người dùng tạo thêm
  const appendExtraById = (key) => {
    if (!Array.isArray(oldDb[key]) || !Array.isArray(merged[key])) return;
    const existingIds = new Set(merged[key].map((x) => String(x.id)));
    for (const item of oldDb[key]) {
      if (!existingIds.has(String(item.id))) {
        merged[key].push(item);
      }
    }
  };
  appendExtraById('submissions');
  appendExtraById('lessons');
  appendExtraById('chapters');
  appendExtraById('assignments');
  appendExtraById('exams');
  appendExtraById('questions');
  appendExtraById('courses');
  appendExtraById('enrollments');
  appendExtraById('notifications');
  appendExtraById('auditLogs');

  if (oldDb.settings && typeof oldDb.settings === 'object') {
    merged.settings = { ...merged.settings, ...oldDb.settings };
  }
  return migrateDatabaseSchema(merged);
}

async function loadSeedDatabase() {
  if (memoryDb) return memoryDb;

  let oldCachedDb = null;
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.users)) {
        if (parsed._schemaVersion === '3.3') {
          memoryDb = migrateDatabaseSchema(parsed);
          return memoryDb;
        }
        oldCachedDb = parsed;
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  try {
    const res = await fetch(`${getRootPrefix()}/db.json`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('Không thể tải dữ liệu khởi tạo db.json.');
    }
    const freshJson = await res.json();
    memoryDb = oldCachedDb ? mergeUpgradeToV33(oldCachedDb, freshJson) : migrateDatabaseSchema(freshJson);
  } catch {
    memoryDb = oldCachedDb ? migrateDatabaseSchema(oldCachedDb) : buildFileProtocolFallbackDb();
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
  return memoryDb;
}

function saveLocalDb(db) {
  memoryDb = db;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  window.dispatchEvent(new CustomEvent('calculuslab:db-updated'));
}

async function withSimulatedState(fetcher) {
  const sim = getSimulatedUiState();
  if (sim === 'loading') {
    await new Promise((resolve) => setTimeout(resolve, 1400));
  }
  if (sim === 'error') {
    throw new Error('Lỗi kết nối Mock API (Chế độ kiểm thử trạng thái Lỗi). Vui lòng thử lại.');
  }
  const result = await fetcher();
  if (sim === 'empty' && Array.isArray(result)) {
    return [];
  }
  return JSON.parse(JSON.stringify(result));
}

/**
 * Lấy toàn bộ cơ sở dữ liệu hiện tại (ưu tiên JSON Server :3000, fallback sang localStorage/db.json).
 * @returns {Promise<object>}
 */
export async function getFullDb() {
  return withSimulatedState(async () => {
    const isOnline = await checkJsonServer();
    const localDb = await loadSeedDatabase();
    if (!isOnline) return localDb;

    try {
      const collections = [
        'courses',
        'chapters',
        'lessons',
        'assignments',
        'exams',
        'questions',
        'submissions',
        'users',
        'flashcards',
        'galleryGraphs',
        'enrollments',
        'notifications',
        'auditLogs',
        'settings',
        'rewards',
        'lecturerClasses'
      ];
      const entries = await Promise.all(
        collections.map(async (key) => {
          const r = await fetch(`${JSON_SERVER_URL}/${key}`);
          return [key, r.ok ? await r.json() : localDb[key]];
        })
      );
      const merged = migrateDatabaseSchema({
        _schemaVersion: '3.3',
        ...Object.fromEntries(entries)
      });
      saveLocalDb(merged);
      return merged;
    } catch {
      serverMode = false;
      return localDb;
    }
  });
}

/**
 * Đọc danh sách bản ghi của một bảng dữ liệu (VD: 'users', 'courses', 'lessons', 'submissions').
 * @param {string} collectionName Tên bảng trong db.json
 * @returns {Promise<Array<object>>}
 */
export async function getCollection(collectionName) {
  return withSimulatedState(async () => {
    const isOnline = await checkJsonServer();
    if (isOnline) {
      try {
        const res = await fetch(`${JSON_SERVER_URL}/${collectionName}`);
        if (res.ok) {
          let data = await res.json();
          if (collectionName === 'users' && Array.isArray(data)) {
            data = data.map(normalizeUserRewardsSchema);
          }
          const db = await loadSeedDatabase();
          db[collectionName] = data;
          saveLocalDb(db);
          return data;
        }
      } catch {
        serverMode = false;
      }
    }
    const db = await loadSeedDatabase();
    return db[collectionName] ?? [];
  });
}

/**
 * Tìm một bản ghi theo khóa chính id trong bảng dữ liệu.
 * @param {string} collectionName Tên bảng trong db.json
 * @param {string|number} id Mã định danh bản ghi
 * @returns {Promise<object|undefined>}
 */
export async function getById(collectionName, id) {
  const list = await getCollection(collectionName);
  return list.find((item) => String(item.id) === String(id)) || null;
}

/**
 * Tạo mới một bản ghi trong bảng dữ liệu và đồng bộ đa tab qua BroadcastChannel.
 * @param {string} collectionName Tên bảng đích
 * @param {object} payload Dữ liệu bản ghi mới
 * @returns {Promise<object>}
 */
export async function createRecord(collectionName, payload) {
  const db = await loadSeedDatabase();
  const list = Array.isArray(db[collectionName]) ? db[collectionName] : [];
  const maxId = list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0);
  const newItem = {
    id: payload.id ?? maxId + 1,
    createdAt: new Date().toISOString(),
    ...payload
  };

  if (await checkJsonServer()) {
    try {
      const res = await fetch(`${JSON_SERVER_URL}/${collectionName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem)
      });
      if (res.ok) {
        const created = await res.json();
        list.push(created);
        db[collectionName] = list;
        saveLocalDb(db);
        return created;
      }
    } catch {
      serverMode = false;
    }
  }

  list.push(newItem);
  db[collectionName] = list;
  saveLocalDb(db);
  return newItem;
}

/**
 * Cập nhật một phần (PATCH) bản ghi theo id trong bảng dữ liệu và đồng bộ đa tab.
 * @param {string} collectionName Tên bảng đích
 * @param {string|number} id Mã định danh bản ghi
 * @param {object} patch Các trường cần cập nhật
 * @returns {Promise<object>}
 */
export async function updateRecord(collectionName, id, patch) {
  const db = await loadSeedDatabase();

  if (collectionName === 'settings' && !Array.isArray(db.settings)) {
    const updatedSettings = { ...db.settings, ...patch };
    if (await checkJsonServer()) {
      try {
        await fetch(`${JSON_SERVER_URL}/settings`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch)
        });
      } catch {
        serverMode = false;
      }
    }
    db.settings = updatedSettings;
    saveLocalDb(db);
    return updatedSettings;
  }

  const list = Array.isArray(db[collectionName]) ? db[collectionName] : [];
  const idx = list.findIndex((item) => String(item.id) === String(id));
  if (idx === -1) {
    throw new Error(`Không tìm thấy bản ghi #${id} trong ${collectionName}.`);
  }

  const updated = {
    ...list[idx],
    ...patch,
    updatedAt: new Date().toISOString()
  };

  if (await checkJsonServer()) {
    try {
      const res = await fetch(`${JSON_SERVER_URL}/${collectionName}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      if (res.ok) {
        const remoteUpdated = await res.json();
        list[idx] = collectionName === 'users' ? normalizeUserRewardsSchema(remoteUpdated) : remoteUpdated;
        db[collectionName] = list;
        saveLocalDb(db);
        return list[idx];
      }
    } catch {
      serverMode = false;
    }
  }

  list[idx] = collectionName === 'users' ? normalizeUserRewardsSchema(updated) : updated;
  db[collectionName] = list;
  saveLocalDb(db);
  return list[idx];
}

/**
 * Thực hiện CRUD mềm bằng cách chuyển trạng thái bản ghi (VD: 'archived', 'disabled', 'closed') thay vì xóa cứng.
 * @param {string} collectionName Tên bảng đích
 * @param {string|number} id Mã định danh bản ghi
 * @param {string} [nextStatus='archived'] Trạng thái mới
 * @param {object} [extraPatch={}] Dữ liệu bổ sung đi kèm (VD: lý do từ chối)
 * @returns {Promise<object>}
 */
export async function softChangeStatus(collectionName, id, nextStatus = 'archived', extraPatch = {}) {
  return updateRecord(collectionName, id, {
    status: nextStatus,
    ...extraPatch
  });
}

export async function logAudit({ actorName, actorRole, action, target, status = 'completed' }) {
  return createRecord('auditLogs', {
    actorName,
    actorRole,
    action,
    target,
    status,
    createdAt: new Date().toISOString()
  });
}

export async function pushNotification({ userId, role, type = 'system', title, message, link = 'pages/notifications.html' }) {
  return createRecord('notifications', {
    userId,
    role,
    type,
    title,
    message,
    link,
    isRead: false,
    status: 'active',
    createdAt: new Date().toISOString()
  });
}

/**
 * Tự động tính toán lại Điểm trung bình (avgScore), Tiến độ học (progressPercent),
 * Số đề thi đã hoàn thành (completedExamsCount) và Trạng thái học tập (academicStatus)
 * của một sinh viên sau mỗi lần nộp bài thi, hoàn thành bài giảng hoặc được Giảng viên chấm điểm
 */
export async function recalculateStudentAcademicMetrics(studentId, extraUserPatch = {}) {
  const db = await loadSeedDatabase();
  const user = (db.users || []).find((u) => Number(u.id) === Number(studentId));
  if (!user) return null;

  const mySubs = (db.submissions || []).filter((s) => Number(s.studentId) === Number(studentId));
  const gradedSubs = mySubs.filter((s) => s.score !== null && s.score !== undefined && s.score !== '');
  const completedExamsCount = mySubs.filter((s) => s.targetType === 'exam' && s.status === 'completed').length;

  const avgScore = gradedSubs.length
    ? Number((gradedSubs.reduce((sum, s) => sum + Number(s.score), 0) / gradedSubs.length).toFixed(2))
    : Number(user.avgScore || 0);

  const publishedLessons = (db.lessons || []).filter((l) => l.status === 'completed');
  const completedIds = extraUserPatch.completedLessonIds ?? user.completedLessonIds ?? [];
  const lessonRatio = publishedLessons.length
    ? Math.round((completedIds.length / publishedLessons.length) * 100)
    : Number(user.progressPercent || 70);
  const progressPercent = Math.min(100, Math.max(Number(user.progressPercent || 0), lessonRatio));

  const hasScore =
    gradedSubs.length > 0 ||
    (user.avgScore !== null && user.avgScore !== undefined && user.avgScore !== '');
  const isLowScore = hasScore && avgScore < 5.5;

  const weakFlag =
    extraUserPatch.weakFlag !== undefined
      ? Boolean(extraUserPatch.weakFlag)
      : isLowScore;

  const academicStatus =
    weakFlag || isLowScore
      ? 'Cần hỗ trợ'
      : avgScore >= 8.5 && progressPercent >= 80
      ? 'Xuất sắc'
      : 'Đạt';

  return updateRecord('users', studentId, {
    avgScore,
    completedExamsCount: Math.max(Number(user.completedExamsCount || 0), completedExamsCount),
    progressPercent,
    weakFlag,
    academicStatus,
    ...extraUserPatch
  });
}

/**
 * Khôi phục toàn bộ dữ liệu localStorage về bản gốc db.json chuẩn để phục vụ kiểm thử / quay video OBS.
 * @returns {Promise<object>}
 */
export async function resetDatabase() {
  localStorage.removeItem(STORAGE_KEY);
  memoryDb = null;
  return loadSeedDatabase();
}

export function isJsonServerOnline() {
  return Boolean(serverMode);
}

export const api = {
  DEFAULT_REWARDS,
  normalizeUserRewardsSchema,
  getRootPrefix,
  getSimulatedUiState,
  getFullDb,
  getCollection,
  getById,
  createRecord,
  updateRecord,
  softChangeStatus,
  logAudit,
  pushNotification,
  recalculateStudentAcademicMetrics,
  resetDatabase,
  isJsonServerOnline
};

window.CalculusApi = api;
