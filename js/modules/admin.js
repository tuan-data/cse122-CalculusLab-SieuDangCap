/* ==========================================================================
   CALCULUSLAB v3.0 — ADMIN MODULE (js/modules/admin.js)
   - Điều khiển 3 màn hình Quản trị viên (SV3 — Từ Thị Trà My):
     1. admin-dashboard.html (KPI hệ thống, biểu đồ, nhật ký Audit live & cấu hình)
     2. admin-users.html (Quản lý tài khoản, duyệt/từ chối GV, gán role, khóa mềm, Sort + Pagination 10 dòng/trang, đổi Bảng/Thẻ)
     3. admin-courses.html (CRUD khóa học & chương mục, chống trùng mã HP, chuẩn hóa thứ tự chương & kiểm duyệt bài giảng)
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
  renderErrorState,
  debounce,
  renderPaginationBar,
  bindPaginationEvents,
  withSubmitLock,
  exportToCsvFile,
  exportToJsonFile
} from '../main.js';

/* ---------- 1. BẢNG ĐIỀU KHIỂN TỔNG QUẢN TRỊ (admin-dashboard.html) ---------- */
/**
 * Khởi tạo Bảng điều khiển Quản trị viên (pages/admin-dashboard.html): KPI hệ thống, biểu đồ và nhật ký kiểm toán.
 * @param {object} session Phiên đăng nhập Quản trị viên
 * @returns {Promise<void>}
 */
async function initAdminDashboard(session) {
  const host = document.getElementById('adminDashboardHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  function buildAuditLogsHtml(auditLogs = []) {
    if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
      return renderEmptyState({
        icon: 'bi-journal-check',
        title: 'Chưa có nhật ký hoạt động (Audit Logs)',
        message: 'Mọi thao tác thay đổi cấu hình, phân quyền tài khoản và kiểm duyệt học liệu sẽ được ghi nhận tự động tại đây.'
      });
    }
    return `
      <div class="table-responsive">
        <table class="table cl-table table-sm">
          <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Vai trò</th><th>Hành động</th><th>Đối tượng</th><th>Kết quả</th></tr></thead>
          <tbody>
            ${auditLogs
              .slice()
              .reverse()
              .slice(0, 10)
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
    `;
  }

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
            <h2 class="h6 fw-bold mb-3">Phân bố quy mô Sinh viên &amp; Học liệu theo Khóa học</h2>
            ${
              db.courses.length === 0
                ? renderEmptyState({
                    icon: 'bi-bar-chart',
                    title: 'Chưa có dữ liệu khóa học để vẽ biểu đồ',
                    message: 'Hãy mở mới học phần tại trang Quản lý Khóa học để thống kê quy mô sinh viên.'
                  })
                : '<div style="height: 250px;"><canvas id="adminSystemChart"></canvas></div>'
            }
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <h2 class="h6 fw-bold mb-3">Cấu hình vận hành toàn hệ thống</h2>
            <div class="d-flex flex-column gap-3">
              <div class="d-flex justify-content-between align-items-center px-3 py-2 rounded-3 border bg-body-tertiary">
                <div>
                  <label for="admAllowGuestSwitch" class="fw-medium small d-block mb-0" style="cursor:pointer;">Cho phép Khách dùng thử (3 lượt)</label>
                  <div class="text-secondary cl-caption">Mở công cụ đồ thị công khai trên Gallery</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="admAllowGuestSwitch" aria-label="Cho phép Khách dùng thử 3 lượt" ${settings.allowGuestTrial !== false ? 'checked' : ''} />
                </div>
              </div>

              <div class="d-flex justify-content-between align-items-center px-3 py-2 rounded-3 border bg-body-tertiary">
                <div>
                  <label for="admMaintenanceSwitch" class="fw-medium small d-block mb-0" style="cursor:pointer;">Chế độ bảo trì định kỳ</label>
                  <div class="text-secondary cl-caption">Tạm khóa nộp đề thi mới khi nâng cấp</div>
                </div>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" role="switch" id="admMaintenanceSwitch" aria-label="Bật tắt chế độ bảo trì định kỳ" ${settings.maintenanceMode ? 'checked' : ''} />
                </div>
              </div>

              <div class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center gap-2">
                <label for="admMaxTabSelect" class="small fw-medium mb-0">Giới hạn chuyển tab phòng thi mặc định</label>
                <select id="admMaxTabSelect" class="form-select form-select-sm tabular-nums" style="max-width: 110px;" aria-label="Giới hạn chuyển tab phòng thi mặc định">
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
        <div class="cl-card-header flex-wrap">
          <div class="d-flex align-items-center gap-2">
            <h2 class="h6 fw-bold mb-0">Nhật ký hoạt động &amp; Kiểm duyệt hệ thống (Audit Logs)</h2>
            <span class="cl-badge cl-badge-primary tabular-nums" id="adminAuditCountBadge">${db.auditLogs.length} bản ghi</span>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-outline-neutral btn-sm" id="exportAdminAuditCsvBtn" title="Xuất nhật ký Audit Logs ra Excel CSV (UTF-8 BOM)">
              <i class="bi bi-filetype-csv text-success"></i> Xuất CSV
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="exportAdminAuditJsonBtn" title="Xuất nhật ký Audit Logs ra JSON">
              <i class="bi bi-filetype-json text-primary"></i> Xuất JSON
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="printAdminAuditBtn" title="In báo cáo quản trị (Ctrl + P)">
              <i class="bi bi-printer"></i> In
            </button>
          </div>
        </div>
        <div id="adminAuditLogsHost">
          ${buildAuditLogsHtml(db.auditLogs)}
        </div>
      </div>
    `;

    let latestAuditLogs = Array.isArray(db.auditLogs) ? [...db.auditLogs] : [];

    const refreshAuditLogsUI = async () => {
      try {
        const freshLogs = await getCollection('auditLogs');
        latestAuditLogs = Array.isArray(freshLogs) ? freshLogs : [];
        const logsHost = document.getElementById('adminAuditLogsHost');
        const badgeEl = document.getElementById('adminAuditCountBadge');
        if (logsHost) logsHost.innerHTML = buildAuditLogsHtml(latestAuditLogs);
        if (badgeEl) badgeEl.textContent = `${latestAuditLogs.length} bản ghi`;
      } catch {
        // Giữ nguyên bảng hiện tại nếu không đọc được
      }
    };

    document.getElementById('exportAdminAuditCsvBtn')?.addEventListener('click', () => {
      if (latestAuditLogs.length === 0) {
        showToast('Chưa có bản ghi Audit Logs nào để xuất CSV.', 'warning');
        return;
      }
      exportToCsvFile(
        'CalculusLab_AuditLogs.csv',
        ['ID', 'Thời gian', 'Người thực hiện', 'Vai trò', 'Hành động', 'Đối tượng', 'Trạng thái'],
        latestAuditLogs
          .slice()
          .reverse()
          .map((log) => [
            log.id || '',
            formatDate(log.createdAt, true),
            log.actorName || '',
            getRoleLabel(log.actorRole),
            log.action || '',
            log.target || '',
            log.status || 'completed'
          ])
      );
      showToast(`Đã xuất ${latestAuditLogs.length} bản ghi Audit Logs ra CSV (UTF-8 BOM)!`, 'success');
    });

    document.getElementById('exportAdminAuditJsonBtn')?.addEventListener('click', () => {
      exportToJsonFile('CalculusLab_AuditLogs.json', {
        exportedAt: new Date().toISOString(),
        exportedBy: session.user.fullName,
        totalRecords: latestAuditLogs.length,
        auditLogs: latestAuditLogs.slice().reverse()
      });
      showToast(`Đã xuất ${latestAuditLogs.length} bản ghi Audit Logs ra JSON!`, 'success');
    });

    document.getElementById('printAdminAuditBtn')?.addEventListener('click', () => window.print());

    const saveSysConfig = async (patch) => {
      await updateRecord('settings', 1, patch);
      await logAudit({
        actorName: session.user.fullName,
        actorRole: 'admin',
        action: 'Cập nhật cấu hình hệ thống',
        target: JSON.stringify(patch)
      });
      await refreshAuditLogsUI();
      showToast('Đã lưu cấu hình vận hành hệ thống và ghi nhận Audit Log!', 'success');
    };

    document.getElementById('admAllowGuestSwitch')?.addEventListener('change', (e) => saveSysConfig({ allowGuestTrial: e.target.checked }));
    document.getElementById('admMaintenanceSwitch')?.addEventListener('change', (e) => saveSysConfig({ maintenanceMode: e.target.checked }));
    document.getElementById('admMaxTabSelect')?.addEventListener('change', (e) => saveSysConfig({ maxExamTabSwitches: Number(e.target.value) }));

    const chartCanvas = document.getElementById('adminSystemChart');
    if (window.Chart && chartCanvas && db.courses.length > 0) {
      new window.Chart(chartCanvas, {
        type: 'bar',
        data: {
          labels: db.courses.map((c) => c.code),
          datasets: [
            { label: 'Số sinh viên đăng ký', data: db.courses.map((c) => c.studentsCount ?? 0), backgroundColor: '#4F46E5', borderRadius: 6 },
            { label: 'Số bài tập & bài giảng (x10)', data: db.courses.map((c) => ((c.lessonsCount ?? 0) + (c.assignmentsCount ?? 0)) * 10), backgroundColor: '#06B6D4', borderRadius: 6 }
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
/**
 * Khởi tạo trang Quản lý tài khoản & Phân quyền RBAC (pages/admin-users.html): duyệt Giảng viên, đổi vai trò và khóa mềm.
 * @param {object} session Phiên đăng nhập Quản trị viên
 * @returns {Promise<void>}
 */
async function initAdminUsersPage(session) {
  const host = document.getElementById('adminUsersHost');
  const searchInput = document.getElementById('userSearchInput');
  const roleFilter = document.getElementById('userRoleFilter');
  const statusFilter = document.getElementById('userStatusFilter');
  const sortSelect = document.getElementById('userSortSelect');
  const viewModeBtn = document.getElementById('toggleUserViewModeBtn');
  const createUserForm = document.getElementById('adminCreateUserForm');
  if (!host) return;

  let users = [];
  let viewMode = 'table'; // 'table' hoặc 'card'
  let currentPage = 1;
  const PAGE_SIZE = 10;

  async function loadUsers() {
    host.innerHTML = renderLoadingSkeleton(3);
    try {
      users = await getCollection('users');
      renderUsers();
    } catch (err) {
      host.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function sortUsersList(list) {
    const mode = sortSelect?.value || 'newest';
    const cloned = [...list];
    if (mode === 'name_asc') {
      return cloned.sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || ''), 'vi'));
    }
    if (mode === 'name_desc') {
      return cloned.sort((a, b) => String(b.fullName || '').localeCompare(String(a.fullName || ''), 'vi'));
    }
    if (mode === 'xp_desc') {
      return cloned.sort((a, b) => Number(b.xp ?? 0) - Number(a.xp ?? 0));
    }
    return cloned.sort((a, b) => Number(b.id) - Number(a.id));
  }

  function renderUsers() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const r = roleFilter?.value || 'ALL';
    const st = statusFilter?.value || 'ALL';

    const filtered = sortUsersList(
      users.filter((u) => {
        const matchQ =
          !q ||
          String(u.fullName || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.code || '').toLowerCase().includes(q);
        const matchR = r === 'ALL' || u.role === r;
        const matchS = st === 'ALL' || u.status === st;
        return matchQ && matchR && matchS;
      })
    );

    if (filtered.length === 0) {
      const hasActiveFilter = Boolean(q || r !== 'ALL' || st !== 'ALL');
      host.innerHTML = renderEmptyState({
        icon: 'bi-people',
        title: hasActiveFilter ? 'Không có tài khoản nào khớp điều kiện lọc' : 'Chưa có dữ liệu tài khoản nào',
        message: hasActiveFilter
          ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc vai trò và trạng thái.'
          : 'Danh sách tài khoản hiện đang trống. Hãy cấp tài khoản mới hoặc tải lại dữ liệu chuẩn.',
        actionText: hasActiveFilter ? 'Đặt lại bộ lọc' : 'Tải lại dữ liệu chuẩn',
        actionId: 'resetAdminUserFilterBtn'
      });
      document.getElementById('resetAdminUserFilterBtn')?.addEventListener('click', () => {
        if (!hasActiveFilter && window.location.search) {
          window.location.href = window.location.pathname;
          return;
        }
        if (searchInput) searchInput.value = '';
        if (roleFilter) roleFilter.value = 'ALL';
        if (statusFilter) statusFilter.value = 'ALL';
        if (sortSelect) sortSelect.value = 'newest';
        currentPage = 1;
        renderUsers();
      });
      return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pagedUsers = filtered.slice(startIdx, startIdx + PAGE_SIZE);
    const paginationHtml = renderPaginationBar({
      currentPage,
      totalItems: filtered.length,
      pageSize: PAGE_SIZE
    });

    if (viewMode === 'card') {
      host.innerHTML = `
        <div class="row g-3">
          ${pagedUsers
            .map((u) => {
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
                      <h2 class="h6 fw-bold mb-0 text-truncate">${escapeHtml(u.fullName)}</h2>
                      <div class="small text-secondary text-truncate">${escapeHtml(u.email)}</div>
                    </div>
                  </div>
                  ${uTitle ? `<div class="mb-2"><span class="cl-user-title-pill"><i class="bi bi-award-fill"></i> ${escapeHtml(uTitle)}</span></div>` : ''}
                  ${u.rejectReason ? `<div class="text-danger cl-caption mb-2"><i class="bi bi-info-circle me-1"></i>Ghi chú: ${escapeHtml(u.rejectReason)}</div>` : ''}
                  <div class="small mb-3">Đơn vị: ${escapeHtml(u.department || 'ĐH Thủy Lợi')}</div>
                  <div class="mt-auto pt-2 border-top d-flex flex-wrap gap-2 justify-content-between align-items-center">
                    <select class="form-select form-select-sm" style="max-width:135px;" data-change-role="${u.id}" aria-label="Đổi vai trò của ${escapeHtml(u.fullName)}" ${Number(u.id) === Number(session.user.id) ? 'disabled' : ''}>
                      <option value="student" ${u.role === 'student' ? 'selected' : ''}>Sinh viên</option>
                      <option value="lecturer" ${u.role === 'lecturer' ? 'selected' : ''}>Giảng viên</option>
                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Quản trị viên</option>
                    </select>
                    <div class="d-flex gap-1">${buildUserActionsHtml(u, session.user.id)}</div>
                  </div>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
        ${paginationHtml}
      `;
    } else {
      host.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead>
              <tr><th>Mã số</th><th>Tài khoản &amp; Khung viền</th><th>Đơn vị / Lớp</th><th>Vai trò (RBAC)</th><th>Trạng thái</th><th>Thao tác quản trị</th></tr>
            </thead>
            <tbody>
              ${pagedUsers
                .map((u) => {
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
                      <select class="form-select form-select-sm" style="min-width: 135px;" data-change-role="${u.id}" aria-label="Đổi vai trò của ${escapeHtml(u.fullName)}" ${Number(u.id) === Number(session.user.id) ? 'disabled' : ''}>
                        <option value="student" ${u.role === 'student' ? 'selected' : ''}>Sinh viên</option>
                        <option value="lecturer" ${u.role === 'lecturer' ? 'selected' : ''}>Giảng viên</option>
                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Quản trị viên</option>
                      </select>
                    </td>
                    <td>${renderStatusBadge(u.status)}</td>
                    <td><div class="d-flex flex-wrap gap-1">${buildUserActionsHtml(u, session.user.id)}</div></td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
        ${paginationHtml}
      `;
    }

    bindPaginationEvents(host, (page) => {
      currentPage = page;
      renderUsers();
    });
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
          target: `${target?.fullName} (${reason})`,
          status: 'disabled'
        });
        showToast(`Đã vô hiệu hóa tài khoản ${target?.fullName}.`, 'info');
        loadUsers();
      };
    });

    host.querySelectorAll('[data-enable-user]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = Number(btn.dataset.enableUser);
        const target = users.find((u) => Number(u.id) === uid);
        await softChangeStatus('users', uid, 'active', { rejectReason: '' });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Kích hoạt lại tài khoản',
          target: target?.fullName || `#${uid}`,
          status: 'active'
        });
        showToast(`Đã kích hoạt lại tài khoản ${target?.fullName || ''}!`, 'success');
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
    const nameEl = document.getElementById('newUserName');
    const emailEl = document.getElementById('newUserEmail');
    const roleEl = document.getElementById('newUserRole');
    const deptEl = document.getElementById('newUserDept');
    const emailErrEl = document.getElementById('newUserEmailFeedback');

    const fullName = nameEl.value.trim();
    const email = emailEl.value.trim().toLowerCase();
    const role = roleEl.value;
    const department = deptEl.value.trim();

    const nameOk = fullName.length >= 3;
    const emailFormatOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const emailDuplicate = emailFormatOk && users.some((u) => String(u.email || '').toLowerCase() === email);

    nameEl.classList.toggle('is-invalid', !nameOk);
    emailEl.classList.toggle('is-invalid', !emailFormatOk || emailDuplicate);
    if (emailErrEl) {
      emailErrEl.textContent = emailDuplicate
        ? 'Email này đã tồn tại trong hệ thống CalculusLab.'
        : 'Vui lòng nhập Email trường hợp lệ (VD: 241099@e.tlu.edu.vn).';
    }

    if (!nameOk || !emailFormatOk) {
      showToast('Vui lòng nhập Họ tên (>=3 ký tự) và Email đúng định dạng.', 'danger');
      return;
    }
    if (emailDuplicate) {
      showToast('Email này đã tồn tại trong hệ thống!', 'danger');
      return;
    }

    const submitBtn = createUserForm.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      const created = await createRecord('users', {
        code: `${role === 'admin' ? 'ADM' : role === 'lecturer' ? 'GV' : 'SV'}${Math.floor(1000 + Math.random() * 9000)}`,
        fullName,
        email,
        password: 'Password123!',
        role,
        department: department || 'ĐH Thủy Lợi',
        className: role === 'student' ? '66CNTT1' : 'Bộ môn Toán ứng dụng',
        streakDays: 1,
        xp: 100,
        avgScore: role === 'student' ? 0 : null,
        completedLessonIds: [],
        masteredFlashcardIds: [],
        weakFlag: false,
        status: 'active'
      });

      await logAudit({
        actorName: session.user.fullName,
        actorRole: 'admin',
        action: `Cấp tài khoản mới (${getRoleLabel(role)})`,
        target: `${created.fullName} (${created.email})`,
        status: 'active'
      });

      const modalEl = document.getElementById('createUserModal');
      if (modalEl && window.bootstrap?.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      }
      createUserForm.reset();
      nameEl.classList.remove('is-invalid');
      emailEl.classList.remove('is-invalid');
      currentPage = 1;
      showToast(`Đã tạo tài khoản ${fullName} (Mật khẩu mặc định: Password123!).`, 'success');
      await loadUsers();
    });
  });

  const debouncedUserSearch = debounce(() => {
    currentPage = 1;
    renderUsers();
  }, 250);

  searchInput?.addEventListener('input', debouncedUserSearch);
  roleFilter?.addEventListener('change', () => {
    currentPage = 1;
    renderUsers();
  });
  statusFilter?.addEventListener('change', () => {
    currentPage = 1;
    renderUsers();
  });
  sortSelect?.addEventListener('change', () => {
    currentPage = 1;
    renderUsers();
  });

  window.addEventListener('calculuslab:remote-sync', () => {
    const modalOpen = document.querySelector('.modal.show');
    if (!modalOpen) loadUsers();
  });

  loadUsers();
}

/* ---------- 3. QUẢN LÝ KHÓA HỌC, CHƯƠNG & KIỂM DUYỆT BÀI GIẢNG (admin-courses.html) ---------- */
/**
 * Khởi tạo trang Quản lý Khóa học, Chương & Kiểm duyệt bài giảng (pages/admin-courses.html).
 * @param {object} session Phiên đăng nhập Quản trị viên
 * @returns {Promise<void>}
 */
async function initAdminCoursesPage(session) {
  const coursesHost = document.getElementById('adminCoursesTableHost');
  const chaptersHost = document.getElementById('adminChaptersHost');
  const moderationHost = document.getElementById('adminLessonModerationHost');
  const courseForm = document.getElementById('adminCourseForm');
  const chapterForm = document.getElementById('adminChapterForm');

  const courseSearchInput = document.getElementById('adminCourseSearchInput');
  const courseStatusFilter = document.getElementById('adminCourseStatusFilter');
  const chapterCourseFilter = document.getElementById('adminChapterFilterCourse');
  const lessonSearchInput = document.getElementById('adminLessonSearchInput');
  const lessonStatusFilter = document.getElementById('adminLessonStatusFilter');
  if (!coursesHost) return;

  let courses = [];
  let chapters = [];
  let lessons = [];
  let editingCourseId = null;
  let editingChapterId = null;

  function resetCourseFormEditMode() {
    editingCourseId = null;
    courseForm?.reset();
    const headingEl = document.getElementById('adminCourseFormHeading');
    const submitBtn = document.getElementById('adminCourseSubmitBtn');
    const cancelBtn = document.getElementById('adminCourseCancelBtn');
    if (headingEl) headingEl.textContent = 'Mở học phần Giải tích mới';
    if (submitBtn) submitBtn.innerHTML = '<i class="bi bi-plus-circle"></i> Tạo học phần &amp; Đồng bộ công khai';
    if (cancelBtn) cancelBtn.hidden = true;
    ['newCourseCode', 'newCourseTitle', 'newCourseCredits'].forEach((id) => {
      document.getElementById(id)?.classList.remove('is-invalid');
    });
  }

  function resetChapterFormEditMode() {
    editingChapterId = null;
    const titleInp = document.getElementById('newChapterTitle');
    const submitBtn = document.getElementById('adminChapterSubmitBtn');
    const cancelBtn = document.getElementById('adminChapterCancelBtn');
    if (titleInp) {
      titleInp.value = '';
      titleInp.classList.remove('is-invalid');
    }
    if (submitBtn) submitBtn.textContent = 'Thêm chương';
    if (cancelBtn) cancelBtn.hidden = true;
  }

  async function reloadAll() {
    coursesHost.innerHTML = renderLoadingSkeleton(2);
    if (chaptersHost) chaptersHost.innerHTML = renderLoadingSkeleton(2);
    if (moderationHost) moderationHost.innerHTML = renderLoadingSkeleton(2);
    try {
      [courses, chapters, lessons] = await Promise.all([
        getCollection('courses'),
        getCollection('chapters'),
        getCollection('lessons')
      ]);
      populateCourseDropdowns();
      renderCourses();
      renderChapters();
      renderModeration();
    } catch (err) {
      coursesHost.innerHTML = renderErrorState({ message: err.message });
      if (chaptersHost) chaptersHost.innerHTML = renderErrorState({ message: err.message });
      if (moderationHost) moderationHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function populateCourseDropdowns() {
    const chCourseSelect = document.getElementById('newChapterCourseId');
    if (chCourseSelect) {
      const prevVal = chCourseSelect.value;
      chCourseSelect.innerHTML =
        courses.length === 0
          ? '<option value="">— Chưa có khóa học —</option>'
          : courses
              .map(
                (c) =>
                  `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}${c.status === 'archived' ? ' (Lưu trữ)' : ''}</option>`
              )
              .join('');
      if (prevVal && courses.some((c) => String(c.id) === String(prevVal))) {
        chCourseSelect.value = prevVal;
      }
    }

    if (chapterCourseFilter) {
      const prevFilter = chapterCourseFilter.value || 'ALL';
      chapterCourseFilter.innerHTML = `
        <option value="ALL">Tất cả học phần</option>
        ${courses.map((c) => `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`).join('')}
      `;
      if (prevFilter === 'ALL' || courses.some((c) => String(c.id) === String(prevFilter))) {
        chapterCourseFilter.value = prevFilter;
      }
    }
  }

  function renderCourses() {
    const q = (courseSearchInput?.value || '').trim().toLowerCase();
    const st = courseStatusFilter?.value || 'ALL';

    const filteredCourses = courses.filter((c) => {
      const matchQ =
        !q ||
        String(c.code || '').toLowerCase().includes(q) ||
        String(c.title || '').toLowerCase().includes(q) ||
        String(c.semester || '').toLowerCase().includes(q);
      const matchSt = st === 'ALL' || c.status === st;
      return matchQ && matchSt;
    });

    if (filteredCourses.length === 0) {
      coursesHost.innerHTML = renderEmptyState({
        icon: 'bi-journal-x',
        title: 'Không có học phần nào khớp điều kiện',
        message: 'Hãy thay đổi từ khóa tìm kiếm hoặc điền biểu mẫu bên trái để mở học phần mới.',
        actionId: q || st !== 'ALL' ? 'resetAdminCourseFilterBtn' : ''
      });
      document.getElementById('resetAdminCourseFilterBtn')?.addEventListener('click', () => {
        if (courseSearchInput) courseSearchInput.value = '';
        if (courseStatusFilter) courseStatusFilter.value = 'ALL';
        renderCourses();
      });
      return;
    }

    coursesHost.innerHTML = `
      <div class="table-responsive">
        <table class="table cl-table">
          <thead><tr><th>Mã HP</th><th>Tên học phần</th><th>Học kỳ</th><th class="num">Tín chỉ</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>
            ${filteredCourses
              .map(
                (c) => `
                <tr>
                  <td><span class="cl-badge cl-badge-primary">${escapeHtml(c.code)}</span></td>
                  <td class="fw-medium small">${escapeHtml(c.title)}</td>
                  <td class="small">${escapeHtml(c.semester)}</td>
                  <td class="num tabular-nums">${c.credits}</td>
                  <td>${renderStatusBadge(c.status)}</td>
                  <td>
                    <div class="d-flex flex-wrap gap-1">
                      <button type="button" class="btn btn-outline-neutral btn-sm" data-edit-course="${c.id}" title="Chỉnh sửa thông tin học phần">
                        <i class="bi bi-pencil-square"></i> Sửa
                      </button>
                      ${
                        c.status === 'active'
                          ? `<button type="button" class="btn btn-outline-danger btn-sm" data-archive-course="${c.id}">Lưu trữ</button>`
                          : `<button type="button" class="btn btn-soft-primary btn-sm" data-restore-course="${c.id}">Mở lại</button>`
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

    coursesHost.querySelectorAll('[data-edit-course]').forEach((btn) => {
      btn.onclick = () => {
        const target = courses.find((item) => Number(item.id) === Number(btn.dataset.editCourse));
        if (!target) return;
        editingCourseId = Number(target.id);
        const codeEl = document.getElementById('newCourseCode');
        const semEl = document.getElementById('newCourseSemester');
        const credEl = document.getElementById('newCourseCredits');
        const titleEl = document.getElementById('newCourseTitle');
        const sumEl = document.getElementById('newCourseSummary');
        const headingEl = document.getElementById('adminCourseFormHeading');
        const submitBtn = document.getElementById('adminCourseSubmitBtn');
        const cancelBtn = document.getElementById('adminCourseCancelBtn');

        if (codeEl) codeEl.value = target.code || '';
        if (semEl) {
          if (![...semEl.options].some((o) => o.value === target.semester) && target.semester) {
            const opt = document.createElement('option');
            opt.value = target.semester;
            opt.textContent = target.semester;
            semEl.appendChild(opt);
          }
          semEl.value = target.semester || semEl.options[0]?.value || '';
        }
        if (credEl) credEl.value = target.credits ?? 3;
        if (titleEl) titleEl.value = target.title || '';
        if (sumEl) sumEl.value = target.summary || '';
        if (headingEl) headingEl.textContent = `Chỉnh sửa học phần: ${target.code}`;
        if (submitBtn) submitBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Lưu cập nhật học phần';
        if (cancelBtn) cancelBtn.hidden = false;
        courseForm?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    coursesHost.querySelectorAll('[data-archive-course]').forEach((btn) => {
      btn.onclick = async () => {
        const cid = Number(btn.dataset.archiveCourse);
        const target = courses.find((c) => Number(c.id) === cid);
        const { confirmed } = await confirmAction({
          title: 'Lưu trữ mềm khóa học',
          message: 'Chuyển khóa học sang trạng thái Đã lưu trữ (ngừng nhận đăng ký mới nhưng giữ nguyên dữ liệu)?',
          confirmText: 'Lưu trữ',
          variant: 'danger'
        });
        if (!confirmed) return;
        await softChangeStatus('courses', cid, 'archived');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Lưu trữ mềm học phần',
          target: target?.code || `#${cid}`,
          status: 'archived'
        });
        showToast('Đã lưu trữ khóa học.', 'info');
        reloadAll();
      };
    });

    coursesHost.querySelectorAll('[data-restore-course]').forEach((btn) => {
      btn.onclick = async () => {
        const cid = Number(btn.dataset.restoreCourse);
        const target = courses.find((c) => Number(c.id) === cid);
        await softChangeStatus('courses', cid, 'active');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Mở lại học phần',
          target: target?.code || `#${cid}`,
          status: 'active'
        });
        showToast('Đã mở lại khóa học thành công!', 'success');
        reloadAll();
      };
    });
  }

  function renderChapters() {
    if (!chaptersHost) return;
    const filterCourse = chapterCourseFilter?.value || 'ALL';
    const sorted = [...chapters].sort(
      (a, b) =>
        Number(a.courseId) - Number(b.courseId) ||
        Number(a.order || 0) - Number(b.order || 0) ||
        Number(a.id) - Number(b.id)
    );

    const visibleChapters =
      filterCourse === 'ALL'
        ? sorted
        : sorted.filter((ch) => String(ch.courseId) === String(filterCourse));

    if (visibleChapters.length === 0) {
      chaptersHost.innerHTML = renderEmptyState({
        icon: 'bi-list-nested',
        title: 'Chưa có chương mục nào',
        message: 'Hãy chọn khóa học và nhập tên chương mới ở biểu mẫu phía trên.'
      });
      return;
    }

    chaptersHost.innerHTML = visibleChapters
      .map((ch) => {
        const c = courses.find((item) => Number(item.id) === Number(ch.courseId));
        const sameCourseChaps = sorted.filter((item) => Number(item.courseId) === Number(ch.courseId));
        const posInCourse = sameCourseChaps.findIndex((item) => Number(item.id) === Number(ch.id));
        const isFirst = posInCourse <= 0;
        const isLast = posInCourse >= sameCourseChaps.length - 1;
        const isArchived = ch.status === 'archived';
        return `
          <div class="px-3 py-2 rounded-3 border mb-2 d-flex flex-wrap justify-content-between align-items-center gap-2 ${isArchived ? 'opacity-75 bg-body-tertiary' : ''}">
            <div>
              <span class="cl-badge cl-badge-accent me-1">${escapeHtml(c?.code || 'CALC')}</span>
              <strong class="small">Thứ tự #${posInCourse + 1}: ${escapeHtml(ch.title)}</strong>
              ${isArchived ? `<span class="ms-1">${renderStatusBadge('archived')}</span>` : ''}
            </div>
            <div class="d-flex flex-wrap gap-1">
              <button type="button" class="btn btn-outline-neutral btn-sm py-1" data-move-chap="${ch.id}" data-dir="-1" ${isFirst ? 'disabled' : ''} title="Đẩy chương lên" aria-label="Đẩy chương lên">↑</button>
              <button type="button" class="btn btn-outline-neutral btn-sm py-1" data-move-chap="${ch.id}" data-dir="1" ${isLast ? 'disabled' : ''} title="Đẩy chương xuống" aria-label="Đẩy chương xuống">↓</button>
              <button type="button" class="btn btn-outline-neutral btn-sm py-1" data-edit-chap="${ch.id}" title="Đổi tên chương" aria-label="Sửa tên chương"><i class="bi bi-pencil"></i></button>
              ${
                isArchived
                  ? `<button type="button" class="btn btn-soft-primary btn-sm py-1" data-restore-chap="${ch.id}" title="Khôi phục chương">Mở lại</button>`
                  : `<button type="button" class="btn btn-outline-danger btn-sm py-1" data-archive-chap="${ch.id}" title="Lưu trữ mềm chương" aria-label="Lưu trữ chương"><i class="bi bi-archive"></i></button>`
              }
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
        const sameCourseChaps = sorted
          .filter((item) => Number(item.courseId) === Number(ch.courseId))
          .slice();
        const idx = sameCourseChaps.findIndex((item) => Number(item.id) === Number(ch.id));
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= sameCourseChaps.length) return;

        // Hoán đổi vị trí mảng và chuẩn hóa toàn bộ order = 1..N (khắc phục triệt để trường hợp nhiều chương trùng order = 1)
        const temp = sameCourseChaps[idx];
        sameCourseChaps[idx] = sameCourseChaps[targetIdx];
        sameCourseChaps[targetIdx] = temp;

        await Promise.all(
          sameCourseChaps.map((item, i) => updateRecord('chapters', item.id, { order: i + 1 }))
        );
        showToast('Đã cập nhật thứ tự chương trong học phần!', 'info');
        reloadAll();
      };
    });

    chaptersHost.querySelectorAll('[data-edit-chap]').forEach((btn) => {
      btn.onclick = () => {
        const ch = chapters.find((item) => Number(item.id) === Number(btn.dataset.editChap));
        if (!ch) return;
        editingChapterId = Number(ch.id);
        const courseSel = document.getElementById('newChapterCourseId');
        const titleInp = document.getElementById('newChapterTitle');
        const submitBtn = document.getElementById('adminChapterSubmitBtn');
        const cancelBtn = document.getElementById('adminChapterCancelBtn');
        if (courseSel) courseSel.value = String(ch.courseId);
        if (titleInp) {
          titleInp.value = ch.title || '';
          titleInp.focus();
        }
        if (submitBtn) submitBtn.textContent = 'Lưu tên';
        if (cancelBtn) cancelBtn.hidden = false;
      };
    });

    chaptersHost.querySelectorAll('[data-archive-chap]').forEach((btn) => {
      btn.onclick = async () => {
        const chapId = Number(btn.dataset.archiveChap);
        const ch = chapters.find((item) => Number(item.id) === chapId);
        const { confirmed } = await confirmAction({
          title: 'Lưu trữ mềm chương học',
          message: `Ẩn chương "${ch?.title || ''}" khỏi đề cương công khai nhưng vẫn giữ toàn bộ bài giảng liên quan?`,
          confirmText: 'Lưu trữ chương',
          variant: 'danger'
        });
        if (!confirmed) return;
        await softChangeStatus('chapters', chapId, 'archived');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Lưu trữ chương học',
          target: ch?.title || `#${chapId}`,
          status: 'archived'
        });
        showToast('Đã lưu trữ mềm chương học.', 'info');
        reloadAll();
      };
    });

    chaptersHost.querySelectorAll('[data-restore-chap]').forEach((btn) => {
      btn.onclick = async () => {
        const chapId = Number(btn.dataset.restoreChap);
        const ch = chapters.find((item) => Number(item.id) === chapId);
        await softChangeStatus('chapters', chapId, 'active');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Khôi phục chương học',
          target: ch?.title || `#${chapId}`,
          status: 'active'
        });
        showToast('Đã khôi phục chương học!', 'success');
        reloadAll();
      };
    });
  }

  function renderModeration() {
    if (!moderationHost) return;
    const q = (lessonSearchInput?.value || '').trim().toLowerCase();
    const st = lessonStatusFilter?.value || 'ALL';

    const filteredLessons = lessons.filter((l) => {
      const matchQ =
        !q ||
        String(l.title || '').toLowerCase().includes(q) ||
        String(l.formula || '').toLowerCase().includes(q);
      const matchSt = st === 'ALL' || l.status === st;
      return matchQ && matchSt;
    });

    if (filteredLessons.length === 0) {
      moderationHost.innerHTML = renderEmptyState({
        title: 'Không có bài giảng nào khớp bộ lọc kiểm duyệt',
        actionId: q || st !== 'ALL' ? 'resetAdminLessonFilterBtn' : ''
      });
      document.getElementById('resetAdminLessonFilterBtn')?.addEventListener('click', () => {
        if (lessonSearchInput) lessonSearchInput.value = '';
        if (lessonStatusFilter) lessonStatusFilter.value = 'ALL';
        renderModeration();
      });
      return;
    }

    moderationHost.innerHTML = `
      <div class="table-responsive">
        <table class="table cl-table">
          <thead><tr><th>Bài giảng</th><th>Hàm mô phỏng</th><th>Trạng thái</th><th>Quyết định kiểm duyệt</th></tr></thead>
          <tbody>
            ${filteredLessons
              .map((l) => {
                const isArchived = l.status === 'archived';
                return `
                <tr>
                  <td>
                    <div class="fw-medium small">${escapeHtml(l.title)}</div>
                    ${l.rejectReason ? `<div class="text-danger cl-caption">Lý do từ chối: ${escapeHtml(l.rejectReason)}</div>` : ''}
                  </td>
                  <td><code>${escapeHtml(l.formula)}</code></td>
                  <td>${renderStatusBadge(l.status)}</td>
                  <td>
                    ${
                      isArchived
                        ? '<span class="cl-caption text-secondary"><i class="bi bi-lock-fill me-1"></i>Đã lưu trữ (Không duyệt/từ chối)</span>'
                        : `
                        <div class="d-flex flex-wrap gap-1">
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
                      `
                    }
                  </td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    moderationHost.querySelectorAll('[data-approve-lesson]').forEach((btn) => {
      btn.onclick = async () => {
        const lid = Number(btn.dataset.approveLesson);
        const l = lessons.find((item) => Number(item.id) === lid);
        if (!l || l.status === 'archived') {
          showToast('Không thể duyệt bài giảng đang ở trạng thái Lưu trữ!', 'warning');
          return;
        }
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
        if (!l || l.status === 'archived') {
          showToast('Không thể từ chối bài giảng đang ở trạng thái Lưu trữ!', 'warning');
          return;
        }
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

  document.getElementById('adminCourseCancelBtn')?.addEventListener('click', resetCourseFormEditMode);
  document.getElementById('adminChapterCancelBtn')?.addEventListener('click', resetChapterFormEditMode);

  courseForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const codeEl = document.getElementById('newCourseCode');
    const titleEl = document.getElementById('newCourseTitle');
    const semEl = document.getElementById('newCourseSemester');
    const credEl = document.getElementById('newCourseCredits');
    const sumEl = document.getElementById('newCourseSummary');
    const codeFeedback = document.getElementById('newCourseCodeFeedback');

    const code = codeEl.value.trim().toUpperCase();
    const title = titleEl.value.trim();
    const semester = semEl.value;
    const credits = Number(credEl.value);
    const summary = sumEl.value.trim();

    const codeFormatOk = code.length >= 4;
    const codeDuplicate =
      codeFormatOk &&
      courses.some((c) => String(c.code || '').toUpperCase() === code && Number(c.id) !== Number(editingCourseId));
    const titleOk = title.length >= 6;
    const creditsOk = Number.isFinite(credits) && credits >= 1 && credits <= 10;

    codeEl.classList.toggle('is-invalid', !codeFormatOk || codeDuplicate);
    titleEl.classList.toggle('is-invalid', !titleOk);
    credEl.classList.toggle('is-invalid', !creditsOk);
    if (codeFeedback) {
      codeFeedback.textContent = codeDuplicate
        ? `Mã học phần "${code}" đã tồn tại trong danh mục!`
        : 'Mã học phần tối thiểu 4 ký tự (VD: CSE124-01).';
    }

    if (!codeFormatOk || !titleOk || !creditsOk) {
      showToast('Vui lòng nhập Mã học phần (>=4 ký tự), Tên học phần (>=6 ký tự) và Số tín chỉ hợp lệ.', 'danger');
      return;
    }
    if (codeDuplicate) {
      showToast(`Mã học phần "${code}" đã tồn tại! Vui lòng nhập mã khác.`, 'danger');
      return;
    }

    const submitBtn = courseForm.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      if (editingCourseId) {
        await updateRecord('courses', editingCourseId, {
          code,
          title,
          semester,
          credits,
          summary: summary || 'Học phần Giải tích trực quan trên nền tảng CalculusLab.'
        });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Cập nhật thông tin học phần',
          target: `${code} — ${title}`
        });
        showToast(`Đã cập nhật học phần ${code} thành công!`, 'success');
      } else {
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
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Mở học phần mới',
          target: `${code} — ${title}`
        });
        showToast(`Đã tạo khóa học mới ${code} — đồng bộ ngay sang trang Khóa học!`, 'success');
      }
      resetCourseFormEditMode();
      await reloadAll();
    });
  });

  chapterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const courseSel = document.getElementById('newChapterCourseId');
    const titleInp = document.getElementById('newChapterTitle');
    const courseId = Number(courseSel?.value);
    const title = (titleInp?.value || '').trim();

    const validCourse = Number.isFinite(courseId) && courseId > 0;
    const validTitle = title.length >= 4;
    titleInp?.classList.toggle('is-invalid', !validTitle);

    if (!validCourse) {
      showToast('Vui lòng tạo ít nhất 1 khóa học trước khi thêm chương.', 'warning');
      return;
    }
    if (!validTitle) {
      showToast('Tên chương cần tối thiểu 4 ký tự.', 'danger');
      return;
    }

    const submitBtn = chapterForm.querySelector('button[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      if (editingChapterId) {
        await updateRecord('chapters', editingChapterId, { courseId, title });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Cập nhật chương học',
          target: title
        });
        showToast('Đã cập nhật thông tin chương học!', 'success');
      } else {
        const sameCourseChaps = chapters.filter((ch) => Number(ch.courseId) === courseId);
        const maxOrder = sameCourseChaps.reduce((mx, ch) => Math.max(mx, Number(ch.order) || 0), 0);
        await createRecord('chapters', {
          courseId,
          order: Math.max(sameCourseChaps.length, maxOrder) + 1,
          title,
          status: 'active'
        });
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'admin',
          action: 'Thêm chương học mới',
          target: title
        });
        showToast('Đã thêm chương mới vào khóa học!', 'success');
      }
      resetChapterFormEditMode();
      await reloadAll();
    });
  });

  const debouncedCourseSearch = debounce(renderCourses, 250);
  const debouncedLessonSearch = debounce(renderModeration, 250);

  courseSearchInput?.addEventListener('input', debouncedCourseSearch);
  courseStatusFilter?.addEventListener('change', renderCourses);
  chapterCourseFilter?.addEventListener('change', renderChapters);
  lessonSearchInput?.addEventListener('input', debouncedLessonSearch);
  lessonStatusFilter?.addEventListener('change', renderModeration);

  window.addEventListener('calculuslab:remote-sync', () => {
    const tag = document.activeElement?.tagName;
    if (!editingCourseId && !editingChapterId && tag !== 'INPUT' && tag !== 'TEXTAREA') {
      reloadAll();
    }
  });

  reloadAll();
}

/* ---------- KHỞI ĐỘNG MODULE QUẢN TRỊ VIÊN ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await enforceRole(['admin']);
  if (!session) return;

  await renderAuthenticatedShell('Trung tâm Quản trị hệ thống');
  const page = document.body.dataset.page;
  if (page === 'admin-dashboard') {
    initAdminDashboard(session);
    window.addEventListener('calculuslab:remote-sync', () => initAdminDashboard(session));
  }
  if (page === 'admin-users') initAdminUsersPage(session);
  if (page === 'admin-courses') initAdminCoursesPage(session);
});
