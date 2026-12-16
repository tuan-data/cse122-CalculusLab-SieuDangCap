/* ==========================================================================
   CALCULUSLAB v3.0 — ADMIN MODULE (js/modules/admin.js)
   - Điều khiển 3 màn hình Quản trị viên (SV3 — Từ Thị Trà My):
     1. admin-dashboard.html (KPI hệ thống, biểu đồ, nhật ký Audit & cấu hình)
     2. admin-users.html (Quản lý tài khoản, duyệt/từ chối GV, gán role, khóa mềm, đổi Bảng/Thẻ)
     3. admin-courses.html (Quản lý khóa học, sắp xếp chương & kiểm duyệt bài giảng)
   ========================================================================== */

import {
  getFullDb,
  getCollection,
  createRecord,
  updateRecord,
  softChangeStatus,
  logAudit,
  pushNotification
} from '../api.js';
import { enforceRole, getRoleLabel } from '../auth.js';
import {
  renderAuthenticatedShell,
  renderUserAvatar,
  getUserTitleLabel,
  showToast,
  confirmAction
} from '../layout.js';
import {
  escapeHtml,
  formatDate,
  renderStatusBadge,
  renderLoadingSkeleton,
  renderEmptyState,
  renderErrorState
} from '../main.js';

/* ---------- 1. BẢNG ĐIỀU KHIỂN TỔNG QUẢN TRỊ (admin-dashboard.html) ---------- */
async function initAdminDashboard(session) {
  const host = document.getElementById('adminDashboardHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  try {
    const db = await getFullDb();
    const pendingUsers = db.users.filter((u) => u.status === 'pending');
    const pendingLessons = db.lessons.filter((l) => l.status === 'pending');
    const settings = db.settings || {};

    host.innerHTML = `
      <div class="row g-3 mb-4">
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Tổng tài khoản hệ thống</span>
            <div class="cl-kpi-value tabular-nums">${db.users.length}</div>
            <a href="admin-users.html" class="small text-decoration-none">Quản lý phân quyền →</a>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Khóa học &amp; Chương mục</span>
            <div class="cl-kpi-value tabular-nums">${db.courses.length} / ${db.chapters.length}</div>
            <a href="admin-courses.html" class="small text-decoration-none">Điều phối học liệu →</a>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Hàng đợi chờ kiểm duyệt</span>
            <div class="cl-kpi-value tabular-nums text-warning">${pendingUsers.length + pendingLessons.length}</div>
            <span class="cl-badge cl-badge-pending tabular-nums">${pendingUsers.length} GV · ${pendingLessons.length} Bài giảng</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Tổng bài nộp &amp; Lượt thi</span>
            <div class="cl-kpi-value tabular-nums">${db.submissions.length}</div>
            <span class="cl-badge cl-badge-completed">Hoạt động ổn định</span>
          </div>
        </div>
      </div>

      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Phân bố quy mô Sinh viên &amp; Học liệu theo Khóa học</h6>
            <div style="height: 250px;"><canvas id="adminSystemChart"></canvas></div>
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Cấu hình vận hành toàn hệ thống</h6>
            <div class="d-flex flex-column gap-3">
              <div class="d-flex justify-content-between align-items-center p-2.5 px-3 py-2 rounded-3 border bg-body-tertiary">
                <div>
                  <div class="fw-medium small">Cho phép Khách dùng thử (3 lượt)</div>
                  <div class="text-secondary cl-caption">Mở công cụ đồ thị công khai trên Gallery</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="admAllowGuestSwitch" ${settings.allowGuestTrial !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="d-flex justify-content-between align-items-center p-2.5 px-3 py-2 rounded-3 border bg-body-tertiary">
                <div>
                  <div class="fw-medium small">Chế độ bảo trì định kỳ</div>
                  <div class="text-secondary cl-caption">Tạm khóa nộp đề thi mới khi nâng cấp</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" id="admMaintenanceSwitch" ${settings.maintenanceMode ? 'checked' : ''} />
                </div>
              </div>

              <div class="p-2.5 px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center">
                <span class="small fw-medium">Giới hạn chuyển tab phòng thi mặc định</span>
                <select id="admMaxTabSelect" class="form-select form-select-sm tabular-nums" style="max-width: 110px;">
                  <option value="2" ${Number(settings.maxExamTabSwitches) === 2 ? 'selected' : ''}>2 lần</option>
                  <option value="3" ${Number(settings.maxExamTabSwitches || 3) === 3 ? 'selected' : ''}>3 lần</option>
                  <option value="5" ${Number(settings.maxExamTabSwitches) === 5 ? 'selected' : ''}>5 lần</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Nhật ký kiểm toán hệ thống (Audit Logs) -->
      <div class="cl-card">
        <div class="cl-card-header">
          <h6 class="fw-bold mb-0">Nhật ký hoạt động &amp; Kiểm duyệt hệ thống (Audit Logs)</h6>
          <span class="cl-badge cl-badge-primary tabular-nums">${db.auditLogs.length} bản ghi</span>
        </div>
        <div class="table-responsive">
          <table class="table cl-table table-sm">
            <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Vai trò</th><th>Hành động</th><th>Đối tượng</th><th>Kết quả</th></tr></thead>
            <tbody>
              ${db.auditLogs
                .slice()
                .reverse()
                .slice(0, 8)
                .map(
                  (log) => `
                  <tr>
                    <td class="small text-secondary tabular-nums">${formatDate(log.createdAt, true)}</td>
                    <td class="fw-medium small">${escapeHtml(log.actorName)}</td>
                    <td><span class="cl-badge cl-badge-accent">${getRoleLabel(log.actorRole)}</span></td>
                    <td class="small">${escapeHtml(log.action)}</td>
                    <td class="small text-secondary">${escapeHtml(log.target)}</td>
                    <td>${renderStatusBadge(log.status)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const saveSysConfig = async (patch) => {
      await updateRecord('settings', 1, patch);
      await logAudit({
        actorName: session.user.fullName,
        actorRole: 'admin',
        action: 'Cập nhật cấu hình hệ thống',
        target: JSON.stringify(patch)
      });
      showToast('Đã lưu cấu hình vận hành hệ thống!', 'success');
    };

    document.getElementById('admAllowGuestSwitch')?.addEventListener('change', (e) => saveSysConfig({ allowGuestTrial: e.target.checked }));
    document.getElementById('admMaintenanceSwitch')?.addEventListener('change', (e) => saveSysConfig({ maintenanceMode: e.target.checked }));
    document.getElementById('admMaxTabSelect')?.addEventListener('change', (e) => saveSysConfig({ maxExamTabSwitches: Number(e.target.value) }));

    if (window.Chart) {
      new window.Chart(document.getElementById('adminSystemChart'), {
        type: 'bar',
        data: {
          labels: db.courses.map((c) => c.code),
          datasets: [
            { label: 'Số sinh viên đăng ký', data: db.courses.map((c) => c.studentsCount), backgroundColor: '#4F46E5', borderRadius: 6 },
            { label: 'Số bài tập & bài giảng (x10)', data: db.courses.map((c) => (c.lessonsCount + (c.assignmentsCount || 2)) * 10), backgroundColor: '#06B6D4', borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });
    }
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 2. QUẢN LÝ TÀI KHOẢN & PHÂN QUYỀN (admin-users.html) ---------- */
async function initAdminUsersPage(session) {
  const host = document.getElementById('adminUsersHost');
  const searchInput = document.getElementById('userSearchInput');
  const roleFilter = document.getElementById('userRoleFilter');
  const statusFilter = document.getElementById('userStatusFilter');
  const viewModeBtn = document.getElementById('toggleUserViewModeBtn');
  const createUserForm = document.getElementById('adminCreateUserForm');
  if (!host) return;

  let users = [];
  let viewMode = 'table'; // 'table' hoặc 'card' (hỗ trợ demo đổi Bảng <-> Thẻ khi bảo vệ)

  async function loadUsers() {
    host.innerHTML = renderLoadingSkeleton(3);
    try {
      users = await getCollection('users');
      renderUsers();
    } catch (err) {
      host.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function renderUsers() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const r = roleFilter?.value || 'ALL';
    const st = statusFilter?.value || 'ALL';

    const filtered = users.filter((u) => {
      const matchQ =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.code || '').toLowerCase().includes(q);
      const matchR = r === 'ALL' || u.role === r;
      const matchS = st === 'ALL' || u.status === st;
      return matchQ && matchR && matchS;
    });

    if (filtered.length === 0) {
      host.innerHTML = renderEmptyState({
        title: 'Không có tài khoản nào khớp điều kiện lọc',
        actionId: 'resetAdminUserFilterBtn'
      });
      document.getElementById('resetAdminUserFilterBtn')?.addEventListener('click', () => {
        searchInput.value = '';
        roleFilter.value = 'ALL';
        statusFilter.value = 'ALL';
        renderUsers();
      });
      return;
    }

    if (viewMode === 'card') {
      host.innerHTML = `
        <div class="row g-3">
          ${filtered
            .map(
              (u) => {
                const uTitle = getUserTitleLabel(u.equippedTitle);
                return `
              <div class="col-12 col-md-6 col-xl-4">
                <div class="cl-card">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="cl-badge cl-badge-primary">${escapeHtml(u.code)}</span>
                    ${renderStatusBadge(u.status)}
                  </div>
                  <div class="d-flex align-items-center gap-2 mb-2">
                    ${renderUserAvatar(u, { size: 44 })}
                    <div class="overflow-hidden">
                      <h6 class="fw-bold mb-0 text-truncate">${escapeHtml(u.fullName)}</h6>
                      <div class="small text-secondary text-truncate">${escapeHtml(u.email)}</div>
                    </div>
                  </div>
                  ${uTitle ? `<div class="mb-2"><span class="cl-user-title-pill"><i class="bi bi-award-fill"></i> ${escapeHtml(uTitle)}</span></div>` : ''}
                  <div class="small mb-3">Đơn vị: ${escapeHtml(u.department || 'ĐH Thủy Lợi')}</div>
                  <div class="mt-auto pt-2 border-top d-flex flex-wrap gap-2 justify-content-between align-items-center">
                    <select class="form-select form-select-sm" style="max-width:135px;" data-change-role="${u.id}" ${Number(u.id) === Number(session.user.id) ? 'disabled' : ''}>
                      <option value="student" ${u.role === 'student' ? 'selected' : ''}>Sinh viên</option>
                      <option value="lecturer" ${u.role === 'lecturer' ? 'selected' : ''}>Giảng viên</option>
                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Quản trị viên</option>
                    </select>
                    <div class="d-flex gap-1">${buildUserActionsHtml(u, session.user.id)}</div>
                  </div>
                </div>
              </div>
            `;
              }
            )
            .join('')}
        </div>
      `;
    } else {
      host.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead>
              <tr><th>Mã số</th><th>Tài khoản &amp; Khung viền</th><th>Đơn vị / Lớp</th><th>Vai trò (RBAC)</th><th>Trạng thái</th><th>Thao tác quản trị</th></tr>
            </thead>
            <tbody>
              ${filtered
                .map(
                  (u) => {
                    const uTitle = getUserTitleLabel(u.equippedTitle);
                    return `
                  <tr>
                    <td class="tabular-nums fw-medium small">${escapeHtml(u.code)}</td>
                    <td>
                      <div class="d-flex align-items-center gap-2">
                        ${renderUserAvatar(u, { size: 36 })}
                        <div>
                          <div class="fw-bold small">${escapeHtml(u.fullName)}</div>
                          <div class="text-secondary cl-caption">${escapeHtml(u.email)}</div>
                          ${uTitle ? `<span class="cl-user-title-pill mt-1">${escapeHtml(uTitle)}</span>` : ''}
                          ${u.rejectReason ? `<div class="text-danger cl-caption">Ghi chú: ${escapeHtml(u.rejectReason)}</div>` : ''}
                        </div>
                      </div>
                    </td>
                    <td class="small">${escapeHtml(u.department || 'ĐH Thủy Lợi')}</td>
                    <td>
                      <select class="form-select form-select-sm" style="min-width: 135px;" data-change-role="${u.id}" ${Number(u.id) === Number(session.user.id) ? 'disabled' : ''}>
                        <option value="student" ${u.role === 'student' ? 'selected' : ''}>Sinh viên</option>
                        <option value="lecturer" ${u.role === 'lecturer' ? 'selected' : ''}>Giảng viên</option>
                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Quản trị viên</option>
                      </select>
                    </td>
                    <td>${renderStatusBadge(u.status)}</td>
                    <td><div class="d-flex flex-wrap gap-1">${buildUserActionsHtml(u, session.user.id)}</div></td>
                  </tr>
                `;
                  }
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    bindUserRowActions();
  }

  function buildUserActionsHtml(u, selfId) {
    if (Number(u.id) === Number(selfId)) {
      return '<span class="cl-caption text-secondary">Tài khoản của bạn</span>';
    }
    if (u.status === 'pending') {
      return `
        <button type="button" class="btn btn-primary btn-sm" data-approve-user="${u.id}">Duyệt GV</button>
        <button type="button" class="btn btn-outline-danger btn-sm" data-reject-user="${u.id}">Từ chối</button>
      `;
    }
    if (u.status === 'disabled' || u.status === 'rejected') {
      return `<button type="button" class="btn btn-soft-primary btn-sm" data-enable-user="${u.id}">Kích hoạt lại</button>`;
    }
    return `<button type="button" class="btn btn-outline-danger btn-sm" data-disable-user="${u.id}">Vô hiệu hóa</button>`;
  }

  function bindUserRowActions() {
    host.querySelectorAll('[data-change-role]').forEach((sel) => {
      sel.onchange = async () => {
        const uid = Number(sel.dataset.changeRole);
        const nextRole = sel.value;
        const target = users.find((u) => Number(u.id) === uid);
        await updateRecord('users', uid, { role: nextRole });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: `Gán vai trò mới: ${getRoleLabel(nextRole)}`,
          target: target?.fullName || `#${uid}`
        });
        showToast(`Đã cập nhật vai trò của ${target?.fullName} thành ${getRoleLabel(nextRole)}!`, 'success');
        loadUsers();
      };
    });

    host.querySelectorAll('[data-approve-user]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.approveUser);
        const target = users.find((u) => Number(u.id) === uid);
        await softChangeStatus('users', uid, 'active', { rejectReason: '' });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Phê duyệt tài khoản Giảng viên',
          target: target?.fullName
        });
        showToast(`Đã phê duyệt tài khoản ${target?.fullName}!`, 'success');
        loadUsers();
      };
    });

    host.querySelectorAll('[data-reject-user]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.rejectUser);
        const target = users.find((u) => Number(u.id) === uid);
        const { confirmed, reason } = await confirmAction({
          title: 'Từ chối yêu cầu cấp quyền Giảng viên',
          message: `Nhập lý do từ chối hồ sơ của "${target?.fullName}":`,
          confirmText: 'Từ chối hồ sơ',
          variant: 'danger',
          requireReason: true
        });
        if (!confirmed) return;
        await softChangeStatus('users', uid, 'rejected', { rejectReason: reason });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Từ chối tài khoản Giảng viên',
          target: `${target?.fullName} (${reason})`,
          status: 'rejected'
        });
        showToast('Đã từ chối hồ sơ và lưu lý do.', 'warning');
        loadUsers();
      };
    });

    host.querySelectorAll('[data-disable-user]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.disableUser);
        const target = users.find((u) => Number(u.id) === uid);
        const { confirmed, reason } = await confirmAction({
          title: 'Vô hiệu hóa mềm tài khoản',
          message: `Tài khoản "${target?.fullName}" sẽ bị chặn đăng nhập nhưng toàn bộ lịch sử học tập vẫn được bảo toàn.`,
          confirmText: 'Vô hiệu hóa',
          variant: 'danger',
          requireReason: true,
          defaultReason: 'Tạm khóa theo yêu cầu quản trị học vụ.'
        });
        if (!confirmed) return;
        await softChangeStatus('users', uid, 'disabled', { rejectReason: reason });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Vô hiệu hóa tài khoản',
          target: target?.fullName,
          status: 'disabled'
        });
        showToast(`Đã vô hiệu hóa tài khoản ${target?.fullName}.`, 'info');
        loadUsers();
      };
    });

    host.querySelectorAll('[data-enable-user]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.enableUser);
        await softChangeStatus('users', uid, 'active', { rejectReason: '' });
        showToast('Đã kích hoạt lại tài khoản thành công!', 'success');
        loadUsers();
      };
    });
  }

  viewModeBtn?.addEventListener('click', () => {
    viewMode = viewMode === 'table' ? 'card' : 'table';
    viewModeBtn.innerHTML =
      viewMode === 'table'
        ? '<i class="bi bi-grid-3x3-gap"></i> Chuyển dạng Thẻ'
        : '<i class="bi bi-table"></i> Chuyển dạng Bảng';
    renderUsers();
  });

  createUserForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('newUserName').value.trim();
    const email = document.getElementById('newUserEmail').value.trim().toLowerCase();
    const role = document.getElementById('newUserRole').value;
    const department = document.getElementById('newUserDept').value.trim();

    if (fullName.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Vui lòng nhập Họ tên (>=3 ký tự) và Email đúng định dạng.', 'danger');
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      showToast('Email này đã tồn tại trong hệ thống!', 'danger');
      return;
    }

    await createRecord('users', {
      code: `${role === 'admin' ? 'ADM' : role === 'lecturer' ? 'GV' : 'SV'}${Math.floor(1000 + Math.random() * 9000)}`,
      fullName,
      email,
      password: 'Password123!',
      role,
      department: department || 'ĐH Thủy Lợi',
      className: '66CNTT1',
      streakDays: 1,
      xp: 100,
      avgScore: role === 'student' ? 8.0 : null,
      status: 'active'
    });

    window.bootstrap.Modal.getInstance(document.getElementById('createUserModal'))?.hide();
    createUserForm.reset();
    showToast(`Đã tạo tài khoản ${fullName} (Mật khẩu mặc định: Password123!).`, 'success');
    loadUsers();
  });

  searchInput?.addEventListener('input', renderUsers);
  roleFilter?.addEventListener('change', renderUsers);
  statusFilter?.addEventListener('change', renderUsers);
  loadUsers();
}

/* ---------- 3. QUẢN LÝ KHÓA HỌC, CHƯƠNG & KIỂM DUYỆT BÀI GIẢNG (admin-courses.html) ---------- */
async function initAdminCoursesPage(session) {
  const coursesHost = document.getElementById('adminCoursesTableHost');
  const chaptersHost = document.getElementById('adminChaptersHost');
  const moderationHost = document.getElementById('adminLessonModerationHost');
  const courseForm = document.getElementById('adminCourseForm');
  const chapterForm = document.getElementById('adminChapterForm');
  if (!coursesHost) return;

  let courses = [];
  let chapters = [];
  let lessons = [];

  async function reloadAll() {
    coursesHost.innerHTML = renderLoadingSkeleton(2);
    try {
      [courses, chapters, lessons] = await Promise.all([
        getCollection('courses'),
        getCollection('chapters'),
        getCollection('lessons')
      ]);
      renderCourses();
      renderChapters();
      renderModeration();
    } catch (err) {
      coursesHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function renderCourses() {
    const chCourseSelect = document.getElementById('newChapterCourseId');
    if (chCourseSelect) {
      chCourseSelect.innerHTML = courses.map((c) => `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`).join('');
    }

    coursesHost.innerHTML = `
      <div class="table-responsive">
        <table class="table cl-table">
          <thead><tr><th>Mã HP</th><th>Tên học phần</th><th>Học kỳ</th><th class="num">Tín chỉ</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>
            ${courses
              .map(
                (c) => `
                <tr>
                  <td><span class="cl-badge cl-badge-primary">${escapeHtml(c.code)}</span></td>
                  <td class="fw-medium small">${escapeHtml(c.title)}</td>
                  <td class="small">${escapeHtml(c.semester)}</td>
                  <td class="num tabular-nums">${c.credits}</td>
                  <td>${renderStatusBadge(c.status)}</td>
                  <td>
                    ${
                      c.status === 'active'
                        ? `<button type="button" class="btn btn-outline-danger btn-sm" data-archive-course="${c.id}">Lưu trữ</button>`
                        : `<button type="button" class="btn btn-soft-primary btn-sm" data-restore-course="${c.id}">Mở lại</button>`
                    }
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    coursesHost.querySelectorAll('[data-archive-course]').forEach((btn) => {
      btn.onclick = async () => {
        const { confirmed } = await confirmAction({
          title: 'Lưu trữ mềm khóa học',
          message: 'Chuyển khóa học sang trạng thái Đã lưu trữ (ngừng nhận đăng ký mới nhưng giữ nguyên dữ liệu)?',
          confirmText: 'Lưu trữ',
          variant: 'danger'
        });
        if (!confirmed) return;
        await softChangeStatus('courses', Number(btn.dataset.archiveCourse), 'archived');
        showToast('Đã lưu trữ khóa học.', 'info');
        reloadAll();
      };
    });
    coursesHost.querySelectorAll('[data-restore-course]').forEach((btn) => {
      btn.onclick = async () => {
        await softChangeStatus('courses', Number(btn.dataset.restoreCourse), 'active');
        showToast('Đã mở lại khóa học thành công!', 'success');
        reloadAll();
      };
    });
  }

  function renderChapters() {
    if (!chaptersHost) return;
    const sorted = [...chapters].sort((a, b) => Number(a.courseId) - Number(b.courseId) || Number(a.order) - Number(b.order));
    chaptersHost.innerHTML = sorted
      .map((ch) => {
        const c = courses.find((item) => Number(item.id) === Number(ch.courseId));
        const sameCourseChaps = sorted.filter((item) => Number(item.courseId) === Number(ch.courseId));
        const posInCourse = sameCourseChaps.findIndex((item) => Number(item.id) === Number(ch.id));
        const isFirst = posInCourse <= 0;
        const isLast = posInCourse >= sameCourseChaps.length - 1;
        return `
          <div class="p-2.5 px-3 py-2 rounded-3 border mb-2 d-flex justify-content-between align-items-center gap-2">
            <div>
              <span class="cl-badge cl-badge-accent me-1">${escapeHtml(c?.code || 'CALC')}</span>
              <strong class="small">Thứ tự #${ch.order}: ${escapeHtml(ch.title)}</strong>
            </div>
            <div class="d-flex gap-1">
              <button type="button" class="btn btn-outline-neutral btn-sm py-1" data-move-chap="${ch.id}" data-dir="-1" ${isFirst ? 'disabled' : ''} title="Đẩy lên">↑</button>
              <button type="button" class="btn btn-outline-neutral btn-sm py-1" data-move-chap="${ch.id}" data-dir="1" ${isLast ? 'disabled' : ''} title="Đẩy xuống">↓</button>
            </div>
          </div>
        `;
      })
      .join('');

    chaptersHost.querySelectorAll('[data-move-chap]').forEach((btn) => {
      btn.onclick = async () => {
        const ch = chapters.find((item) => Number(item.id) === Number(btn.dataset.moveChap));
        if (!ch) return;
        const dir = Number(btn.dataset.dir);
        const sameCourseChaps = sorted.filter((item) => Number(item.courseId) === Number(ch.courseId));
        const idx = sameCourseChaps.findIndex((item) => Number(item.id) === Number(ch.id));
        const swapTarget = sameCourseChaps[idx + dir];
        if (!swapTarget) return;

        const orderA = Number(ch.order || idx + 1);
        const orderB = Number(swapTarget.order || idx + dir + 1);
        const nextOrderA = orderA === orderB ? Math.max(1, orderA + dir) : orderB;
        const nextOrderB = orderA === orderB ? orderA : orderA;

        await Promise.all([
          updateRecord('chapters', ch.id, { order: nextOrderA }),
          updateRecord('chapters', swapTarget.id, { order: nextOrderB })
        ]);
        showToast(`Đã hoán đổi thứ tự chương trong học phần!`, 'info');
        reloadAll();
      };
    });
  }

  function renderModeration() {
    if (!moderationHost) return;
    if (lessons.length === 0) {
      moderationHost.innerHTML = renderEmptyState({ title: 'Chưa có bài giảng nào cần kiểm duyệt' });
      return;
    }

    moderationHost.innerHTML = `
      <div class="table-responsive">
        <table class="table cl-table">
          <thead><tr><th>Bài giảng</th><th>Hàm mô phỏng</th><th>Trạng thái</th><th>Quyết định kiểm duyệt</th></tr></thead>
          <tbody>
            ${lessons
              .map(
                (l) => `
                <tr>
                  <td>
                    <div class="fw-medium small">${escapeHtml(l.title)}</div>
                    ${l.rejectReason ? `<div class="text-danger cl-caption">Lý do từ chối: ${escapeHtml(l.rejectReason)}</div>` : ''}
                  </td>
                  <td><code>${escapeHtml(l.formula)}</code></td>
                  <td>${renderStatusBadge(l.status)}</td>
                  <td>
                    <div class="d-flex gap-1">
                      ${
                        l.status !== 'completed'
                          ? `<button type="button" class="btn btn-primary btn-sm" data-approve-lesson="${l.id}">Duyệt xuất bản</button>`
                          : ''
                      }
                      ${
                        l.status !== 'rejected'
                          ? `<button type="button" class="btn btn-outline-danger btn-sm" data-reject-lesson="${l.id}">Từ chối</button>`
                          : ''
                      }
                    </div>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    moderationHost.querySelectorAll('[data-approve-lesson]').forEach((btn) => {
      btn.onclick = async () => {
        const lid = Number(btn.dataset.approveLesson);
        const l = lessons.find((item) => Number(item.id) === lid);
        await softChangeStatus('lessons', lid, 'completed', { approvalStatus: 'completed', rejectReason: '' });
        await pushNotification({
          userId: l?.authorId || 3,
          role: 'lecturer',
          type: 'approval',
          title: `Bài giảng "${l?.title}" đã được duyệt xuất bản`,
          message: 'Sinh viên hiện đã có thể học và tương tác đồ thị của bài giảng này.',
          link: 'pages/lesson-editor.html'
        });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Duyệt xuất bản bài giảng',
          target: l?.title
        });
        showToast('Đã duyệt xuất bản bài giảng sang không gian Sinh viên!', 'success');
        reloadAll();
      };
    });

    moderationHost.querySelectorAll('[data-reject-lesson]').forEach((btn) => {
      btn.onclick = async () => {
        const lid = Number(btn.dataset.rejectLesson);
        const l = lessons.find((item) => Number(item.id) === lid);
        const { confirmed, reason } = await confirmAction({
          title: 'Từ chối xuất bản bài giảng',
          message: `Nhập yêu cầu chỉnh sửa gửi tới Giảng viên cho bài "${l?.title}":`,
          confirmText: 'Từ chối kèm lý do',
          variant: 'danger',
          requireReason: true
        });
        if (!confirmed) return;
        await softChangeStatus('lessons', lid, 'rejected', { approvalStatus: 'rejected', rejectReason: reason });
        await pushNotification({
          userId: l?.authorId || 3,
          role: 'lecturer',
          type: 'approval',
          title: `Bài giảng "${l?.title}" cần chỉnh sửa thêm`,
          message: `Quản trị viên góp ý: ${reason}`,
          link: 'pages/lesson-editor.html'
        });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Từ chối bài giảng',
          target: `${l?.title} (${reason})`,
          status: 'rejected'
        });
        showToast('Đã trả bài giảng kèm lý do cho Giảng viên.', 'warning');
        reloadAll();
      };
    });
  }

  courseForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('newCourseCode').value.trim().toUpperCase();
    const title = document.getElementById('newCourseTitle').value.trim();
    const semester = document.getElementById('newCourseSemester').value;
    const credits = Number(document.getElementById('newCourseCredits').value || 3);
    const summary = document.getElementById('newCourseSummary').value.trim();

    if (code.length < 4 || title.length < 6) {
      showToast('Vui lòng nhập Mã học phần (>=4 ký tự) và Tên học phần đầy đủ.', 'danger');
      return;
    }

    await createRecord('courses', {
      code,
      title,
      semester,
      credits,
      lecturerId: 3,
      lecturerName: 'TS. Doãn Tuấn Anh',
      studentsCount: 0,
      lessonsCount: 0,
      assignmentsCount: 0,
      progressPercent: 0,
      level: 'Cơ sở ngành',
      status: 'active',
      summary: summary || 'Học phần Giải tích trực quan trên nền tảng CalculusLab.',
      syllabus: [{ week: 'Tuần 1-4', topic: 'Nội dung nền tảng và mô phỏng đồ thị' }]
    });

    courseForm.reset();
    showToast(`Đã tạo khóa học mới ${code} — đồng bộ ngay sang trang Khóa học!`, 'success');
    reloadAll();
  });

  chapterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const courseId = Number(document.getElementById('newChapterCourseId').value);
    const title = document.getElementById('newChapterTitle').value.trim();
    if (title.length < 4) {
      showToast('Tên chương cần tối thiểu 4 ký tự.', 'danger');
      return;
    }
    const existingCount = chapters.filter((ch) => Number(ch.courseId) === courseId).length;
    await createRecord('chapters', {
      courseId,
      order: existingCount + 1,
      title,
      status: 'active'
    });
    chapterForm.reset();
    showToast('Đã thêm chương mới vào khóa học!', 'success');
    reloadAll();
  });

  reloadAll();
}

/* ---------- KHỞI ĐỘNG MODULE QUẢN TRỊ VIÊN ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await enforceRole(['admin']);
  if (!session) return;

  await renderAuthenticatedShell('Trung tâm Quản trị hệ thống');
  const page = document.body.dataset.page;
  if (page === 'admin-dashboard') initAdminDashboard(session);
  if (page === 'admin-users') initAdminUsersPage(session);
  if (page === 'admin-courses') initAdminCoursesPage(session);
});
