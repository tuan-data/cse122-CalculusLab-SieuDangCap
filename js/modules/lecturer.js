/* ==========================================================================
   CALCULUSLAB v3.0 — LECTURER MODULE (js/modules/lecturer.js)
   - Điều khiển 6 màn hình vai trò Giảng viên (SV2 — TS. Doãn Tuấn Anh):
     1. teacher-dashboard.html (Tổng quan lớp học, bài chờ chấm, SV cần hỗ trợ)
     2. lesson-editor.html (Soạn bài giảng KaTeX + Nhúng đồ thị Canvas live)
     3. assignment-manager.html (CRUD mềm bài tập tuần & đề kiểm tra bấm giờ)
     4. grading.html (Chấm bài tự luận, nhận xét & gắn cờ cảnh báo SV yếu)
     5. class-stats.html (Thống kê phổ điểm Chart.js & phân tích độ khó câu hỏi)
     6. question-bank.html (Ngân hàng câu hỏi trắc nghiệm & tự luận từng bước)
   ========================================================================== */

import {
  getFullDb,
  getCollection,
  createRecord,
  updateRecord,
  softChangeStatus,
  logAudit,
  pushNotification,
  recalculateStudentAcademicMetrics
} from '../api.js';
import { enforceRole } from '../auth.js';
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
  formatScore,
  renderMath,
  renderStatusBadge,
  renderLoadingSkeleton,
  renderEmptyState,
  renderErrorState
} from '../main.js';
import { CalculusGraphEngine, expressionToLatex } from './graph-engine.js';

/* ---------- 1. TỔNG QUAN LỚP HỌC & QUẢN LÝ ĐA LỚP HỌC PHẦN (teacher-dashboard.html) ---------- */
/**
 * Phân loại trạng thái học tập của sinh viên dựa trên điểm trung bình và cờ cảnh báo.
 * @param {object} st Đối tượng sinh viên
 * @returns {string}
 */
function getStudentAcademicStatus(st) {
  if (st.academicStatus) return st.academicStatus;
  if (st.weakFlag || (st.avgScore !== null && Number(st.avgScore) < 5.5)) return 'Cần hỗ trợ';
  if (Number(st.avgScore || 0) >= 8.5 && Number(st.progressPercent || 80) >= 80) return 'Xuất sắc';
  return 'Đạt';
}

/**
 * Dựng huy hiệu màu ngữ nghĩa tương ứng với nhãn trạng thái học tập của sinh viên.
 * @param {string} statusLabel Nhãn trạng thái học tập
 * @returns {string}
 */
function renderAcademicStatusBadge(statusLabel) {
  if (statusLabel === 'Xuất sắc') {
    return '<span class="cl-badge cl-badge-completed"><i class="bi bi-stars"></i> Xuất sắc</span>';
  }
  if (statusLabel === 'Cần hỗ trợ') {
    return '<span class="cl-badge cl-badge-rejected"><i class="bi bi-exclamation-triangle-fill"></i> Cần hỗ trợ</span>';
  }
  return '<span class="cl-badge cl-badge-primary"><i class="bi bi-check-circle-fill"></i> Đạt</span>';
}

/**
 * Khởi tạo trang Tổng quan lớp học Giảng viên (pages/teacher-dashboard.html) và bộ lọc đa lớp học phần.
 * @param {object} [session] Phiên đăng nhập hiện tại của Giảng viên
 * @returns {Promise<void>}
 */
async function initTeacherDashboard(session) {
  const host = document.getElementById('teacherDashboardHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);
  const lecturerName = session?.user?.fullName || 'TS. Doãn Tuấn Anh';

  try {
    const db = await getFullDb();
    const defaultClasses = [
      { id: '66CNTT1', label: '66CNTT1 - Giải tích 1', className: '66CNTT1', courseId: 1, courseCode: 'CSE122-01' },
      { id: '66CNTT2', label: '66CNTT2 - Giải tích 1', className: '66CNTT2', courseId: 1, courseCode: 'CSE122-01' },
      { id: '66KTPM1', label: '66KTPM1 - Giải tích 2', className: '66KTPM1', courseId: 2, courseCode: 'CSE123-01' },
      { id: '66HTTT1', label: '66HTTT1 - Giải tích 2', className: '66HTTT1', courseId: 2, courseCode: 'CSE123-01' }
    ];
    const lecturerClasses =
      Array.isArray(db.lecturerClasses) && db.lecturerClasses.length
        ? db.lecturerClasses
        : defaultClasses;

    const allStudents = db.users
      .filter((u) => u.role === 'student' && u.status === 'active')
      .map((st) => ({
        ...st,
        className: st.className || '66CNTT1',
        classSection:
          st.classSection ||
          lecturerClasses.find((c) => c.className === (st.className || '66CNTT1'))?.label ||
          `${st.className || '66CNTT1'} - Giải tích 1`,
        progressPercent: Number.isFinite(Number(st.progressPercent)) ? Number(st.progressPercent) : 72,
        completedExamsCount: Number.isFinite(Number(st.completedExamsCount)) ? Number(st.completedExamsCount) : 2,
        academicStatus: getStudentAcademicStatus(st)
      }));

    let selectedClassId = 'ALL';
    let searchKeyword = '';
    let statusFilter = 'ALL';
    let overviewChartInstance = null;

    host.innerHTML = `
      <!-- Thanh chọn Lớp học phần (Tabs + Dropdown đồng bộ) -->
      <div class="cl-card p-3 mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div class="cl-caption text-secondary fw-bold text-uppercase">Giảng viên phụ trách: ${escapeHtml(lecturerName)}</div>
            <div class="d-flex flex-wrap gap-2 mt-2" id="lecturerClassTabs" role="tablist" aria-label="Chọn lớp học phần">
              <button type="button" class="btn btn-primary btn-sm" data-class-tab="ALL">
                Tất cả lớp (${lecturerClasses.length})
              </button>
              ${lecturerClasses
                .map(
                  (cls) => `
                  <button type="button" class="btn btn-outline-neutral btn-sm" data-class-tab="${escapeHtml(cls.id)}">
                    ${escapeHtml(cls.label)}
                  </button>
                `
                )
                .join('')}
            </div>
          </div>

          <div style="min-width: 240px;">
            <label for="lecturerClassSelect" class="form-label cl-caption text-secondary mb-1">Chuyển nhanh lớp học phần</label>
            <select id="lecturerClassSelect" class="form-select form-select-sm">
              <option value="ALL">Tất cả lớp học phần (${allStudents.length} SV)</option>
              ${lecturerClasses
                .map((cls) => {
                  const count = allStudents.filter((s) => s.className === cls.className).length;
                  return `<option value="${escapeHtml(cls.id)}">${escapeHtml(cls.label)} (${count} SV)</option>`;
                })
                .join('')}
            </select>
          </div>
        </div>
      </div>

      <!-- 4 Thẻ KPI tự động cập nhật theo Lớp đang chọn -->
      <div class="row g-3 mb-4" id="teacherKpiCardsHost"></div>

      <!-- Biểu đồ phân tích Lớp & Danh sách cảnh báo nhanh -->
      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <div class="cl-card-header">
              <div>
                <h6 class="fw-bold mb-0" id="teacherChartTitle">Thống kê kết quả học tập theo lớp</h6>
                <span class="text-secondary cl-caption">Tự động cập nhật khi chuyển lớp học phần</span>
              </div>
              <span class="cl-badge cl-badge-accent" id="teacherActiveClassBadge">Tất cả 4 lớp</span>
            </div>
            <div style="height: 250px;"><canvas id="teacherOverviewChart"></canvas></div>
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <div class="cl-card-header">
              <h6 class="fw-bold mb-0">Sinh viên cần hỗ trợ học tập</h6>
              <span class="cl-badge cl-badge-rejected tabular-nums" id="teacherWeakCountBadge">0 SV</span>
            </div>
            <div id="teacherWeakListHost" style="max-height: 250px; overflow-y: auto;"></div>
          </div>
        </div>
      </div>

      <!-- Bảng Danh sách Sinh viên Lớp học phần (Tìm kiếm Tên/MSV + Lọc Trạng thái) -->
      <div class="cl-card mb-4">
        <div class="cl-card-header flex-wrap">
          <div>
            <h6 class="fw-bold mb-0"><i class="bi bi-people-fill text-primary me-1"></i>Danh sách Sinh viên Lớp học phần</h6>
            <span class="text-secondary cl-caption" id="teacherRosterSubtitle">Hiển thị toàn bộ sinh viên</span>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <div class="input-group input-group-sm" style="width: 250px;">
              <span class="input-group-text bg-transparent"><i class="bi bi-search"></i></span>
              <input type="search" id="teacherStudentSearchInput" class="form-control" placeholder="Tìm theo tên hoặc MSV (241xxx)..." />
            </div>
            <select id="teacherStudentStatusFilter" class="form-select form-select-sm" style="width: 185px;" aria-label="Lọc trạng thái học tập">
              <option value="ALL">Tất cả trạng thái</option>
              <option value="Xuất sắc">Xuất sắc</option>
              <option value="Đạt">Đạt</option>
              <option value="Cần hỗ trợ">Cần hỗ trợ</option>
            </select>
          </div>
        </div>

        <div id="teacherStudentRosterTableHost"></div>
      </div>

      <!-- Hàng đợi bài nộp gần nhất -->
      <div class="cl-card">
        <div class="cl-card-header">
          <h6 class="fw-bold mb-0">Hàng đợi bài nộp gần nhất từ Sinh viên</h6>
          <a href="grading.html" class="btn btn-primary btn-sm">Mở bàn chấm bài (${db.submissions.filter((s) => s.status === 'pending').length} chờ chấm)</a>
        </div>
        <div id="teacherRecentSubmissionsHost"></div>
      </div>
    `;

    function getClassScopedStudents() {
      if (selectedClassId === 'ALL') return allStudents;
      return allStudents.filter((s) => s.className === selectedClassId);
    }

    function updateDashboardForClass() {
      const classStudents = getClassScopedStudents();
      const activeClsObj = lecturerClasses.find((c) => c.id === selectedClassId);
      const classLabel = activeClsObj ? activeClsObj.label : `Tất cả ${lecturerClasses.length} lớp học phần`;

      // Đồng bộ trạng thái nút Tab và Dropdown
      host.querySelectorAll('[data-class-tab]').forEach((btn) => {
        const active = btn.dataset.classTab === selectedClassId;
        btn.className = `btn btn-sm ${active ? 'btn-primary' : 'btn-outline-neutral'}`;
      });
      const selEl = document.getElementById('lecturerClassSelect');
      if (selEl && selEl.value !== selectedClassId) selEl.value = selectedClassId;
      document.getElementById('teacherActiveClassBadge').textContent = classLabel;

      // Tính toán 4 chỉ số KPI trực tiếp từ danh sách sinh viên của lớp đang chọn
      const totalCount = classStudents.length;
      const avgScore = totalCount
        ? (classStudents.reduce((sum, s) => sum + Number(s.avgScore || 0), 0) / totalCount).toFixed(2)
        : '0.00';
      const weakList = classStudents.filter((s) => s.academicStatus === 'Cần hỗ trợ');
      const excellentCount = classStudents.filter((s) => s.academicStatus === 'Xuất sắc').length;
      const avgProgress = totalCount
        ? Math.round(classStudents.reduce((sum, s) => sum + Number(s.progressPercent || 0), 0) / totalCount)
        : 0;

      document.getElementById('teacherKpiCardsHost').innerHTML = `
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Sĩ số sinh viên</span>
            <div class="cl-kpi-value tabular-nums">${totalCount} SV</div>
            <span class="cl-badge cl-badge-primary">${escapeHtml(classLabel)}</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Điểm trung bình lớp</span>
            <div class="cl-kpi-value tabular-nums">${avgScore} / 10</div>
            <span class="cl-badge cl-badge-completed tabular-nums">${excellentCount} SV Xuất sắc</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Số SV cần hỗ trợ</span>
            <div class="cl-kpi-value tabular-nums text-danger">${weakList.length} SV</div>
            <span class="cl-badge cl-badge-rejected tabular-nums">${totalCount ? Math.round((weakList.length / totalCount) * 100) : 0}% sĩ số lớp</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Tỷ lệ hoàn thành học liệu</span>
            <div class="cl-kpi-value tabular-nums">${avgProgress}%</div>
            <div class="progress" style="height: 7px;">
              <div class="progress-bar" role="progressbar" style="width: ${avgProgress}%"></div>
            </div>
          </div>
        </div>
      `;

      // Cập nhật danh sách SV cần hỗ trợ bên phải biểu đồ
      document.getElementById('teacherWeakCountBadge').textContent = `${weakList.length} SV`;
      const weakHost = document.getElementById('teacherWeakListHost');
      if (weakList.length === 0) {
        weakHost.innerHTML = renderEmptyState({ title: 'Không có sinh viên nào thuộc diện cần hỗ trợ trong lớp này' });
      } else {
        weakHost.innerHTML = `
          <div class="d-flex flex-column gap-2">
            ${weakList
              .map(
                (st) => `
                <div class="px-3 py-2 rounded-3 border bg-body-tertiary d-flex justify-content-between align-items-center gap-2">
                  <div class="d-flex align-items-center gap-2">
                    ${renderUserAvatar(st, { size: 34 })}
                    <div>
                      <div class="fw-bold small">${escapeHtml(st.fullName)} <span class="text-secondary tabular-nums">(${escapeHtml(st.code)})</span></div>
                      <div class="text-secondary cl-caption tabular-nums">${escapeHtml(st.className)} · ĐTB: ${formatScore(st.avgScore)} · Tiến độ: ${st.progressPercent}%</div>
                    </div>
                  </div>
                  <a href="grading.html?studentId=${encodeURIComponent(st.id)}" class="btn btn-soft-primary btn-sm">Hỗ trợ</a>
                </div>
              `
              )
              .join('')}
          </div>
        `;
      }

      // Cập nhật biểu đồ theo lớp
      if (window.Chart) {
        const ctx = document.getElementById('teacherOverviewChart');
        if (overviewChartInstance) overviewChartInstance.destroy();

        if (selectedClassId === 'ALL') {
          const labels = lecturerClasses.map((c) => c.label);
          const classAvgs = lecturerClasses.map((c) => {
            const list = allStudents.filter((s) => s.className === c.className);
            return list.length ? Number((list.reduce((a, b) => a + Number(b.avgScore || 0), 0) / list.length).toFixed(2)) : 0;
          });
          const classProgress = lecturerClasses.map((c) => {
            const list = allStudents.filter((s) => s.className === c.className);
            return list.length ? Number((list.reduce((a, b) => a + Number(b.progressPercent || 0), 0) / (list.length * 10)).toFixed(2)) : 0;
          });

          overviewChartInstance = new window.Chart(ctx, {
            type: 'bar',
            data: {
              labels,
              datasets: [
                { label: 'Điểm TB lớp (Hệ 10)', data: classAvgs, backgroundColor: '#4F46E5', borderRadius: 6 },
                { label: 'Tiến độ hoàn thành (Quy đổi /10)', data: classProgress, backgroundColor: '#06B6D4', borderRadius: 6 }
              ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10 } } }
          });
        } else {
          const countExc = classStudents.filter((s) => s.academicStatus === 'Xuất sắc').length;
          const countPass = classStudents.filter((s) => s.academicStatus === 'Đạt').length;
          const countWeak = weakList.length;

          overviewChartInstance = new window.Chart(ctx, {
            type: 'bar',
            data: {
              labels: ['Xuất sắc (>= 8.5)', 'Đạt (5.5 – 8.4)', 'Cần hỗ trợ (< 5.5)'],
              datasets: [
                {
                  label: `Số sinh viên (${classLabel})`,
                  data: [countExc, countPass, countWeak],
                  backgroundColor: ['#16A34A', '#4F46E5', '#DC2626'],
                  borderRadius: 8
                }
              ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
          });
        }
      }

      renderStudentRosterTable(classStudents, classLabel);
      renderRecentSubmissions(classStudents);
    }

    function renderStudentRosterTable(classStudents, classLabel) {
      const q = searchKeyword.trim().toLowerCase();
      const filtered = classStudents.filter((st) => {
        const matchSearch =
          !q ||
          st.fullName.toLowerCase().includes(q) ||
          String(st.code || '').toLowerCase().includes(q) ||
          st.email.toLowerCase().includes(q);
        const matchStatus = statusFilter === 'ALL' || st.academicStatus === statusFilter;
        return matchSearch && matchStatus;
      });

      document.getElementById('teacherRosterSubtitle').textContent =
        `${classLabel} · Đang hiển thị ${filtered.length}/${classStudents.length} sinh viên`;

      const tableHost = document.getElementById('teacherStudentRosterTableHost');
      if (filtered.length === 0) {
        tableHost.innerHTML = renderEmptyState({
          title: 'Không tìm thấy sinh viên phù hợp',
          message: 'Hãy thử tìm bằng mã sinh viên khác (VD: 241001, 241008) hoặc đặt lại bộ lọc trạng thái.',
          actionText: 'Xóa bộ lọc tìm kiếm',
          actionId: 'resetTeacherStudentFilterBtn'
        });
        document.getElementById('resetTeacherStudentFilterBtn')?.addEventListener('click', () => {
          searchKeyword = '';
          statusFilter = 'ALL';
          document.getElementById('teacherStudentSearchInput').value = '';
          document.getElementById('teacherStudentStatusFilter').value = 'ALL';
          renderStudentRosterTable(getClassScopedStudents(), classLabel);
        });
        return;
      }

      tableHost.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead>
              <tr>
                <th>MSV</th>
                <th>Họ và tên &amp; Email</th>
                <th>Lớp học phần</th>
                <th style="min-width: 150px;">Tiến độ học</th>
                <th class="num">Bài thi đã làm</th>
                <th class="num">Điểm TB</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((st) => {
                  const stTitle = getUserTitleLabel(st.equippedTitle);
                  return `
                    <tr>
                      <td class="fw-bold tabular-nums small">${escapeHtml(st.code)}</td>
                      <td>
                        <div class="d-flex align-items-center gap-2">
                          ${renderUserAvatar(st, { size: 36 })}
                          <div>
                            <div class="fw-bold small">${escapeHtml(st.fullName)}</div>
                            <div class="text-secondary cl-caption">${escapeHtml(st.email)}</div>
                            ${stTitle ? `<span class="cl-user-title-pill mt-1">${escapeHtml(stTitle)}</span>` : ''}
                          </div>
                        </div>
                      </td>
                      <td><span class="cl-badge cl-badge-accent">${escapeHtml(st.classSection)}</span></td>
                      <td>
                        <div class="d-flex align-items-center gap-2 tabular-nums small">
                          <div class="progress flex-grow-1" style="height: 7px;">
                            <div class="progress-bar" role="progressbar" style="width: ${st.progressPercent}%"></div>
                          </div>
                          <span class="fw-medium" style="min-width: 36px;">${st.progressPercent}%</span>
                        </div>
                      </td>
                      <td class="num small tabular-nums">${st.completedExamsCount} đề</td>
                      <td class="num fw-bold tabular-nums">${formatScore(st.avgScore)}</td>
                      <td>${renderAcademicStatusBadge(st.academicStatus)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    function renderRecentSubmissions(classStudents) {
      const allowedIds = new Set(classStudents.map((s) => Number(s.id)));
      const scopedSubs =
        selectedClassId === 'ALL'
          ? db.submissions
          : db.submissions.filter((s) => allowedIds.has(Number(s.studentId)));

      const subHost = document.getElementById('teacherRecentSubmissionsHost');
      if (scopedSubs.length === 0) {
        subHost.innerHTML = renderEmptyState({
          title: 'Lớp này chưa có bài nộp tự luận mới trong tuần',
          message: 'Chọn "Tất cả lớp" hoặc chuyển sang 66CNTT1 để xem các bài nộp đang chờ chấm.'
        });
        return;
      }

      subHost.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead>
              <tr><th>Sinh viên</th><th>Bài tập / Đề kiểm tra</th><th>Thời điểm nộp</th><th class="num">Điểm</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              ${scopedSubs
                .slice()
                .reverse()
                .slice(0, 6)
                .map((s) => {
                  const stUser = db.users.find((u) => Number(u.id) === Number(s.studentId)) || { fullName: s.studentName };
                  return `
                    <tr>
                      <td>
                        <div class="d-flex align-items-center gap-2">
                          ${renderUserAvatar(stUser, { size: 34 })}
                          <div>
                            <div class="fw-medium small">${escapeHtml(s.studentName)}</div>
                            <div class="text-secondary cl-caption">${escapeHtml(s.studentEmail)}</div>
                          </div>
                        </div>
                      </td>
                      <td class="small">${escapeHtml(s.targetTitle)}</td>
                      <td class="small text-secondary tabular-nums">${formatDate(s.submittedAt, true)}</td>
                      <td class="num fw-bold tabular-nums">${formatScore(s.score)}</td>
                      <td>${renderStatusBadge(s.status)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Gắn sự kiện đổi lớp, tìm kiếm tên/MSV và lọc trạng thái học tập
    host.querySelectorAll('[data-class-tab]').forEach((btn) => {
      btn.onclick = () => {
        selectedClassId = btn.dataset.classTab;
        updateDashboardForClass();
      };
    });

    document.getElementById('lecturerClassSelect')?.addEventListener('change', (e) => {
      selectedClassId = e.target.value;
      updateDashboardForClass();
    });

    document.getElementById('teacherStudentSearchInput')?.addEventListener('input', (e) => {
      searchKeyword = e.target.value;
      const activeClsObj = lecturerClasses.find((c) => c.id === selectedClassId);
      renderStudentRosterTable(getClassScopedStudents(), activeClsObj ? activeClsObj.label : `Tất cả ${lecturerClasses.length} lớp học phần`);
    });

    document.getElementById('teacherStudentStatusFilter')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      const activeClsObj = lecturerClasses.find((c) => c.id === selectedClassId);
      renderStudentRosterTable(getClassScopedStudents(), activeClsObj ? activeClsObj.label : `Tất cả ${lecturerClasses.length} lớp học phần`);
    });

    updateDashboardForClass();
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 2. SOẠN BÀI GIẢNG & ĐỒ THỊ LIVE (lesson-editor.html) ---------- */
/**
 * Khởi tạo trình biên soạn Bài giảng KaTeX & Đồ thị Live (pages/lesson-editor.html).
 * @param {object} session Phiên đăng nhập Giảng viên
 * @returns {Promise<void>}
 */
async function initLessonEditor(session) {
  const tableHost = document.getElementById('lessonEditorTableHost');
  const form = document.getElementById('lessonEditorForm');
  const canvas = document.getElementById('editorPreviewCanvas');
  const latexPreview = document.getElementById('editorLatexPreview');
  const theoryPreview = document.getElementById('editorTheoryPreview');
  const modeBadge = document.getElementById('edFormModeBadge');
  const submitBtn = document.getElementById('edSubmitBtn');
  const formulaInlineRender = document.getElementById('edFormulaInlineRender');
  const latexInlineRender = document.getElementById('edLatexInlineRender');
  if (!tableHost || !form) return;

  function setFormEditMode(lessonObj) {
    if (lessonObj) {
      if (modeBadge) {
        modeBadge.className = 'cl-badge cl-badge-accent';
        modeBadge.textContent = `Đang sửa bài #${lessonObj.id}`;
      }
      if (submitBtn) {
        submitBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Cập nhật bài giảng';
      }
    } else {
      if (modeBadge) {
        modeBadge.className = 'cl-badge cl-badge-primary';
        modeBadge.textContent = 'Chế độ tạo mới';
      }
      if (submitBtn) {
        submitBtn.innerHTML = '<i class="bi bi-save2-fill"></i> Lưu bài giảng';
      }
    }
  }

  function bindVisualMathField({
    inputId,
    fieldId,
    displayId,
    editorId,
    toggleBtnId,
    toolbarId,
    editLabel,
    viewLabel
  }) {
    const input = document.getElementById(inputId);
    const field = document.getElementById(fieldId);
    const display = document.getElementById(displayId);
    const editor = document.getElementById(editorId);
    const toggleBtn = document.getElementById(toggleBtnId);
    const toolbar = document.getElementById(toolbarId);
    let isEditing = false;

    function setEditMode(editing) {
      isEditing = Boolean(editing);
      display?.classList.toggle('d-none', isEditing);
      editor?.classList.toggle('d-none', !isEditing);
      if (toggleBtn) {
        toggleBtn.innerHTML = isEditing
          ? `<i class="bi bi-check2-circle"></i> ${viewLabel}`
          : `<i class="bi bi-pencil-square"></i> ${editLabel}`;
      }
      if (isEditing && input) {
        input.focus();
        const len = input.value.length;
        input.setSelectionRange(len, len);
      } else {
        updateLivePreview();
      }
    }

    display?.addEventListener('click', () => setEditMode(true));
    display?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setEditMode(true);
      }
    });
    toggleBtn?.addEventListener('click', () => setEditMode(!isEditing));
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        setEditMode(false);
      }
    });
    input?.addEventListener('invalid', () => setEditMode(true));
    form.querySelector(`label[for="${inputId}"]`)?.addEventListener('click', (e) => {
      if (!isEditing) {
        e.preventDefault();
        setEditMode(true);
      }
    });
    field?.addEventListener('focusout', (e) => {
      if (!isEditing) return;
      const nextTarget = e.relatedTarget;
      if (nextTarget && (field.contains(nextTarget) || toggleBtn?.contains(nextTarget))) return;
      setEditMode(false);
    });
    toolbar?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-insert]');
      if (!chip || !input) return;
      const snippet = chip.getAttribute('data-insert') || '';
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, start) + snippet + input.value.slice(end);
      input.focus();
      const nextPos = start + snippet.length;
      input.setSelectionRange(nextPos, nextPos);
      updateLivePreview();
    });

    return { setEditMode };
  }

  const formulaFieldCtrl = bindVisualMathField({
    inputId: 'edFormula',
    fieldId: 'edFormulaField',
    displayId: 'edFormulaDisplay',
    editorId: 'edFormulaEditor',
    toggleBtnId: 'edFormulaToggleBtn',
    toolbarId: 'edFormulaToolbar',
    editLabel: 'Sửa biểu thức',
    viewLabel: 'Xem công thức'
  });

  const latexFieldCtrl = bindVisualMathField({
    inputId: 'edLatex',
    fieldId: 'edLatexField',
    displayId: 'edLatexDisplay',
    editorId: 'edLatexEditor',
    toggleBtnId: 'edLatexToggleBtn',
    toolbarId: 'edLatexToolbar',
    editLabel: 'Sửa mã LaTeX',
    viewLabel: 'Xem công thức'
  });

  let lessons = [];
  let courses = [];
  let chapters = [];
  let engine = null;

  if (canvas) {
    engine = new CalculusGraphEngine(canvas, {
      expression: '0.25*x^3 - x + 1.5',
      x0: 1.0,
      dx: 0.5,
      a: -1.5,
      b: 2.0,
      n: 12
    });
  }

  async function reloadData() {
    tableHost.innerHTML = renderLoadingSkeleton(2);
    try {
      [lessons, courses, chapters] = await Promise.all([
        getCollection('lessons'),
        getCollection('courses'),
        getCollection('chapters')
      ]);
      populateDropdowns();
      renderTable();
    } catch (err) {
      tableHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function populateDropdowns() {
    const courseSel = document.getElementById('edCourseId');
    const chapSel = document.getElementById('edChapterId');
    if (courseSel) {
      courseSel.innerHTML = courses
        .filter((c) => c.status !== 'archived')
        .map((c) => `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`)
        .join('');
    }
    const syncChapters = () => {
      const cId = Number(courseSel.value || 1);
      const list = chapters.filter((ch) => Number(ch.courseId) === cId && ch.status !== 'archived');
      if (list.length === 0) {
        chapSel.innerHTML = '<option value="">(Học phần chưa có chương hoạt động)</option>';
      } else {
        chapSel.innerHTML = list.map((ch) => `<option value="${ch.id}">${escapeHtml(ch.title)}</option>`).join('');
      }
    };
    if (courseSel) courseSel.onchange = syncChapters;
    syncChapters();
  }

  function renderTable() {
    const statusFilterVal = document.getElementById('lessonStatusFilter')?.value || 'ALL';
    const filteredLessons = lessons.filter((l) => statusFilterVal === 'ALL' || l.status === statusFilterVal);

    if (filteredLessons.length === 0) {
      tableHost.innerHTML = renderEmptyState({
        title: lessons.length === 0 ? 'Chưa có bài giảng nào' : 'Không có bài giảng nào khớp trạng thái đang chọn'
      });
      return;
    }

    tableHost.innerHTML = `
      <div class="table-responsive">
        <table class="table cl-table">
          <thead>
            <tr><th>Tiêu đề bài giảng</th><th>Hàm đồ thị f(x)</th><th class="num">Thời lượng</th><th>Trạng thái kiểm duyệt</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            ${filteredLessons
              .map(
                (l) => `
                <tr>
                  <td>
                    <div class="fw-medium small">${escapeHtml(l.title)}</div>
                    ${
                      l.status === 'rejected' && l.rejectReason
                        ? `<div class="text-danger cl-caption"><i class="bi bi-info-circle"></i> Lý do từ chối: ${escapeHtml(l.rejectReason)}</div>`
                        : ''
                    }
                  </td>
                  <td class="text-nowrap"><span data-latex="${escapeHtml(expressionToLatex(l.formula))}">${escapeHtml(l.formula)}</span></td>
                  <td class="num tabular-nums small">${l.durationMin} phút</td>
                  <td>${renderStatusBadge(l.status)}</td>
                  <td>
                    <div class="d-flex gap-1">
                      <button type="button" class="btn btn-outline-neutral btn-sm" data-edit-lesson="${l.id}" title="Chỉnh sửa"><i class="bi bi-pencil"></i></button>
                      ${
                        l.status !== 'archived'
                          ? `<button type="button" class="btn btn-outline-danger btn-sm" data-archive-lesson="${l.id}" title="Lưu trữ mềm"><i class="bi bi-archive"></i></button>`
                          : `<button type="button" class="btn btn-soft-primary btn-sm" data-restore-lesson="${l.id}" title="Khôi phục gửi duyệt"><i class="bi bi-arrow-counterclockwise"></i></button>`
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
    renderMath(tableHost);

    tableHost.querySelectorAll('[data-edit-lesson]').forEach((btn) => {
      btn.onclick = () => {
        const l = lessons.find((item) => Number(item.id) === Number(btn.dataset.editLesson));
        if (!l) return;
        document.getElementById('edLessonId').value = String(l.id);
        document.getElementById('edCourseId').value = String(l.courseId);
        document.getElementById('edCourseId').dispatchEvent(new Event('change'));
        document.getElementById('edChapterId').value = String(l.chapterId);
        document.getElementById('edTitle').value = l.title;
        document.getElementById('edDuration').value = String(l.durationMin || 25);
        document.getElementById('edFormula').value = l.formula;
        document.getElementById('edLatex').value = l.keyFormulaLatex || '';
        document.getElementById('edTheory').value = l.theoryHtml || '';
        document.getElementById('edSubmitMode').value = l.status === 'completed' ? 'completed' : 'pending';
        setFormEditMode(l);
        formulaFieldCtrl.setEditMode(false);
        latexFieldCtrl.setEditMode(false);
        form.scrollIntoView({ behavior: 'smooth' });
      };
    });

    tableHost.querySelectorAll('[data-archive-lesson]').forEach((btn) => {
      btn.onclick = async () => {
        const l = lessons.find((item) => Number(item.id) === Number(btn.dataset.archiveLesson));
        const { confirmed } = await confirmAction({
          title: 'Lưu trữ mềm bài giảng',
          message: `Chuyển bài giảng "${l?.title}" sang trạng thái Đã lưu trữ (ẩn khỏi danh sách học của Sinh viên nhưng vẫn bảo toàn dữ liệu)?`,
          confirmText: 'Lưu trữ',
          variant: 'danger'
        });
        if (!confirmed) return;
        await softChangeStatus('lessons', l.id, 'archived');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'lecturer',
          action: 'Lưu trữ bài giảng',
          target: l.title
        });
        showToast('Đã chuyển bài giảng sang trạng thái Đã lưu trữ.', 'info');
        reloadData();
      };
    });

    tableHost.querySelectorAll('[data-restore-lesson]').forEach((btn) => {
      btn.onclick = async () => {
        await softChangeStatus('lessons', Number(btn.dataset.restoreLesson), 'pending');
        showToast('Đã khôi phục bài giảng và chuyển sang Chờ duyệt.', 'success');
        reloadData();
      };
    });
  }

  function updateLivePreview() {
    const expr = document.getElementById('edFormula').value.trim();
    const tex = document.getElementById('edLatex').value.trim();
    if (engine && expr) {
      try {
        engine.setExpression(expr);
      } catch {
        // Đợi người dùng gõ xong công thức
      }
    }
    if (formulaInlineRender) {
      if (expr) {
        formulaInlineRender.setAttribute('data-latex', `y = ${expressionToLatex(expr)}`);
        formulaInlineRender.setAttribute('data-display', 'false');
        renderMath(formulaInlineRender.parentElement);
      } else {
        formulaInlineRender.removeAttribute('data-latex');
        formulaInlineRender.innerHTML = '<span class="text-secondary small">Nhấn để nhập hàm số đồ thị y = f(x)...</span>';
      }
    }
    if (latexInlineRender) {
      if (tex) {
        latexInlineRender.setAttribute('data-latex', tex);
        latexInlineRender.setAttribute('data-display', 'true');
        renderMath(latexInlineRender.parentElement);
      } else {
        latexInlineRender.removeAttribute('data-latex');
        latexInlineRender.innerHTML = '<span class="text-secondary small">Nhấn để nhập công thức toán học (LaTeX / KaTeX)...</span>';
      }
    }
    if (latexPreview) {
      latexPreview.setAttribute('data-latex', tex || 'f(x) = 0.25x^3 - x + 1.5');
      latexPreview.setAttribute('data-display', 'true');
      renderMath(latexPreview.parentElement);
    }
    if (theoryPreview) {
      const theoryVal = document.getElementById('edTheory')?.value.trim() || '';
      if (theoryVal) {
        theoryPreview.textContent = theoryVal;
        renderMath(theoryPreview);
      } else {
        theoryPreview.innerHTML = '<span class="text-secondary">Nhập nội dung lý thuyết (hỗ trợ $...$) để xem trước trực tiếp...</span>';
      }
    }
  }

  document.getElementById('edFormula')?.addEventListener('input', updateLivePreview);
  document.getElementById('edLatex')?.addEventListener('input', updateLivePreview);
  document.getElementById('edTheory')?.addEventListener('input', updateLivePreview);
  document.getElementById('lessonStatusFilter')?.addEventListener('change', renderTable);
  document.getElementById('resetLessonEditorBtn')?.addEventListener('click', () => {
    form.reset();
    document.getElementById('edLessonId').value = '';
    setFormEditMode(null);
    formulaFieldCtrl.setEditMode(false);
    latexFieldCtrl.setEditMode(false);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = Number(document.getElementById('edLessonId').value || 0);
    const title = document.getElementById('edTitle').value.trim();
    const formula = document.getElementById('edFormula').value.trim();
    const theoryHtml = document.getElementById('edTheory').value.trim();
    const keyFormulaLatex = document.getElementById('edLatex').value.trim();
    const durationMin = Number(document.getElementById('edDuration').value || 25);
    const status = document.getElementById('edSubmitMode').value;

    if (title.length < 5 || !formula || theoryHtml.length < 15) {
      showToast('Vui lòng nhập đầy đủ Tiêu đề (>=5 ký tự), Công thức đồ thị và Nội dung lý thuyết.', 'danger');
      return;
    }

    // Kiểm tra công thức hàm số hợp lệ trước khi lưu
    try {
      engine?.setExpression(formula);
    } catch (err) {
      showToast(err.message, 'danger');
      return;
    }

    const existingLesson = id > 0 ? lessons.find((item) => Number(item.id) === id) : null;
    const payload = {
      courseId: Number(document.getElementById('edCourseId').value),
      chapterId: Number(document.getElementById('edChapterId').value),
      title,
      durationMin,
      formula,
      keyFormulaLatex,
      theoryHtml,
      applicationNote: existingLesson?.applicationNote || 'Ứng dụng mô phỏng trực quan Giải tích kỹ thuật.',
      defaultX0: existingLesson?.defaultX0 ?? 1.0,
      defaultDx: existingLesson?.defaultDx ?? 0.6,
      defaultA: existingLesson?.defaultA ?? -1.5,
      defaultB: existingLesson?.defaultB ?? 2.0,
      defaultN: existingLesson?.defaultN ?? 12,
      authorId: session.user.id,
      status,
      approvalStatus: status,
      rejectReason: ''
    };

    if (id > 0) {
      await updateRecord('lessons', id, payload);
      showToast('Đã cập nhật nội dung bài giảng thành công!', 'success');
    } else {
      await createRecord('lessons', payload);
      showToast(status === 'pending' ? 'Đã tạo bài giảng và gửi Quản trị viên kiểm duyệt!' : 'Đã xuất bản bài giảng mới!', 'success');
    }

    await logAudit({
      actorName: session.user.fullName,
      actorRole: 'lecturer',
      action: id > 0 ? 'Cập nhật bài giảng' : 'Tạo bài giảng mới',
      target: title,
      status
    });

    form.reset();
    document.getElementById('edLessonId').value = '';
    setFormEditMode(null);
    formulaFieldCtrl.setEditMode(false);
    latexFieldCtrl.setEditMode(false);
    reloadData();
  });

  renderMath(form);
  await reloadData();
  updateLivePreview();
}

/* ---------- 3. QUẢN LÝ BÀI TẬP & ĐỀ KIỂM TRA (assignment-manager.html) ---------- */
/**
 * Khởi tạo trang Quản lý Bài tập tuần & Đề kiểm tra bấm giờ (pages/assignment-manager.html).
 * @param {object} session Phiên đăng nhập Giảng viên
 * @returns {Promise<void>}
 */
async function initAssignmentManager(session) {
  const assignHost = document.getElementById('assignmentsTableHost');
  const examHost = document.getElementById('examsTableHost');
  const createForm = document.getElementById('createAssessmentForm');
  const kindSelect = document.getElementById('asKind');
  const durationLabel = document.getElementById('asDurationLabel');
  const durationInput = document.getElementById('asDuration');
  const courseSelect = document.getElementById('asCourseId');
  if (!assignHost || !examHost) return;

  function syncKindFields() {
    const isExam = kindSelect?.value === 'exam';
    if (durationLabel) {
      durationLabel.textContent = isExam ? 'Thời gian (phút)' : 'Hạn nộp (số ngày)';
    }
    if (durationInput) {
      durationInput.min = isExam ? '10' : '1';
      durationInput.max = isExam ? '180' : '60';
      durationInput.value = isExam ? '30' : '7';
    }
  }
  kindSelect?.addEventListener('change', syncKindFields);
  syncKindFields();

  async function renderAll() {
    assignHost.innerHTML = renderLoadingSkeleton(2);
    try {
      const [assignments, exams, questions, courses] = await Promise.all([
        getCollection('assignments'),
        getCollection('exams'),
        getCollection('questions'),
        getCollection('courses')
      ]);

      if (courseSelect && Array.isArray(courses) && courses.length) {
        const activeCourses = courses.filter((c) => c.status !== 'archived');
        if (activeCourses.length) {
          const prevVal = courseSelect.value;
          courseSelect.innerHTML = activeCourses
            .map((c) => `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`)
            .join('');
          if (activeCourses.some((c) => String(c.id) === String(prevVal))) {
            courseSelect.value = prevVal;
          }
        }
      }

      assignHost.innerHTML =
        assignments.length === 0
          ? renderEmptyState({ title: 'Chưa có bài tập tuần nào được phát hành' })
          : `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead><tr><th>Tiêu đề bài tập</th><th>Hạn nộp</th><th class="num">Thang điểm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${assignments
                .map(
                  (a) => `
                  <tr>
                    <td class="fw-medium small">${escapeHtml(a.title)}</td>
                    <td class="small tabular-nums">${formatDate(a.dueDate)}</td>
                    <td class="num tabular-nums">${a.maxScore}</td>
                    <td>${renderStatusBadge(a.status)}</td>
                    <td>
                      ${
                        a.status === 'active'
                          ? `<button type="button" class="btn btn-outline-danger btn-sm" data-close-assign="${a.id}">Đóng nộp bài</button>`
                          : `<button type="button" class="btn btn-soft-primary btn-sm" data-open-assign="${a.id}">Mở lại</button>`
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

      examHost.innerHTML =
        exams.length === 0
          ? renderEmptyState({ title: 'Chưa có đề kiểm tra nào trong phòng thi ảo' })
          : `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead><tr><th>Mã đề</th><th>Tên kỳ kiểm tra</th><th class="num">Thời gian</th><th class="num">Giới hạn tab</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${exams
                .map(
                  (ex) => `
                  <tr>
                    <td><span class="cl-badge cl-badge-primary">${escapeHtml(ex.code)}</span></td>
                    <td class="fw-medium small">${escapeHtml(ex.title)}</td>
                    <td class="num tabular-nums small">${ex.durationMin} phút</td>
                    <td class="num tabular-nums small">${ex.maxTabSwitches} lần</td>
                    <td>${renderStatusBadge(ex.status)}</td>
                    <td>
                      ${
                        ex.status === 'active'
                          ? `<button type="button" class="btn btn-outline-danger btn-sm" data-cancel-exam="${ex.id}">Hủy / Đóng đề</button>`
                          : `<button type="button" class="btn btn-soft-primary btn-sm" data-activate-exam="${ex.id}">Kích hoạt</button>`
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

      assignHost.querySelectorAll('[data-close-assign]').forEach((btn) => {
        btn.onclick = async () => {
          const targetId = Number(btn.dataset.closeAssign);
          const target = assignments.find((a) => Number(a.id) === targetId);
          const { confirmed } = await confirmAction({
            title: 'Đóng nhận bài tập',
            message: 'Sinh viên sẽ không thể nộp bổ sung sau khi bài tập chuyển sang Đã đóng. Tiếp tục?',
            confirmText: 'Đóng bài tập',
            variant: 'danger'
          });
          if (!confirmed) return;
          await softChangeStatus('assignments', targetId, 'closed');
          await logAudit({
            actorName: session.user.fullName,
            actorRole: 'lecturer',
            action: 'Đóng bài tập tuần',
            target: target?.title || `#${targetId}`
          });
          showToast('Đã đóng bài tập thành công.', 'info');
          renderAll();
        };
      });
      assignHost.querySelectorAll('[data-open-assign]').forEach((btn) => {
        btn.onclick = async () => {
          const targetId = Number(btn.dataset.openAssign);
          const target = assignments.find((a) => Number(a.id) === targetId);
          await softChangeStatus('assignments', targetId, 'active');
          await logAudit({
            actorName: session.user.fullName,
            actorRole: 'lecturer',
            action: 'Mở lại bài tập tuần',
            target: target?.title || `#${targetId}`
          });
          showToast('Đã mở lại bài tập cho Sinh viên.', 'success');
          renderAll();
        };
      });

      examHost.querySelectorAll('[data-cancel-exam]').forEach((btn) => {
        btn.onclick = async () => {
          const targetId = Number(btn.dataset.cancelExam);
          const target = exams.find((ex) => Number(ex.id) === targetId);
          const { confirmed } = await confirmAction({
            title: 'Hủy / Đóng đề kiểm tra',
            message: 'Chuyển đề thi này sang trạng thái Đã hủy (bảo toàn lịch sử điểm cũ)?',
            confirmText: 'Xác nhận hủy',
            variant: 'danger'
          });
          if (!confirmed) return;
          await softChangeStatus('exams', targetId, 'cancelled');
          await logAudit({
            actorName: session.user.fullName,
            actorRole: 'lecturer',
            action: 'Hủy / đóng đề kiểm tra',
            target: target?.title || `#${targetId}`
          });
          showToast('Đã chuyển đề kiểm tra sang trạng thái Đã hủy.', 'info');
          renderAll();
        };
      });
      examHost.querySelectorAll('[data-activate-exam]').forEach((btn) => {
        btn.onclick = async () => {
          const targetId = Number(btn.dataset.activateExam);
          const target = exams.find((ex) => Number(ex.id) === targetId);
          await softChangeStatus('exams', targetId, 'active');
          await logAudit({
            actorName: session.user.fullName,
            actorRole: 'lecturer',
            action: 'Kích hoạt đề kiểm tra',
            target: target?.title || `#${targetId}`
          });
          showToast('Đã kích hoạt đề kiểm tra trong Phòng thi ảo!', 'success');
          renderAll();
        };
      });

      const qCheckHost = document.getElementById('assessmentQuestionChecklist');
      const countBadge = document.getElementById('asPickedCountBadge');
      const toggleAllBtn = document.getElementById('asToggleAllQuestionsBtn');
      const syncPickedCount = () => {
        if (!qCheckHost) return;
        const allBoxes = Array.from(qCheckHost.querySelectorAll('input[name="picked_q"]'));
        const checkedCount = allBoxes.filter((b) => b.checked).length;
        if (countBadge) countBadge.textContent = `${checkedCount}/${allBoxes.length} đã chọn`;
        if (toggleAllBtn) {
          toggleAllBtn.textContent = checkedCount === allBoxes.length && allBoxes.length > 0 ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
        }
      };

      if (qCheckHost && !qCheckHost.dataset.loaded) {
        qCheckHost.dataset.loaded = '1';
        const activeQuestions = questions.filter((q) => q.status !== 'archived');
        qCheckHost.innerHTML =
          activeQuestions.length === 0
            ? '<div class="text-secondary small">Chưa có câu hỏi hoạt động trong ngân hàng đề.</div>'
            : activeQuestions
                .map(
                  (q) => `
                  <label class="d-flex align-items-center gap-2 small py-1">
                    <input type="checkbox" class="form-check-input m-0" name="picked_q" value="${q.id}" checked />
                    <span>[${q.type === 'mcq' ? 'Trắc nghiệm' : 'Từng bước'}] ${escapeHtml(q.topic)} — ${escapeHtml(q.difficulty)}</span>
                  </label>
                `
                )
                .join('');
        qCheckHost.addEventListener('change', syncPickedCount);
        toggleAllBtn?.addEventListener('click', () => {
          const allBoxes = Array.from(qCheckHost.querySelectorAll('input[name="picked_q"]'));
          const shouldCheck = allBoxes.some((b) => !b.checked);
          allBoxes.forEach((b) => {
            b.checked = shouldCheck;
          });
          syncPickedCount();
        });
        syncPickedCount();
      }
    } catch (err) {
      assignHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  createForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const kind = document.getElementById('asKind').value;
    const courseId = Number(document.getElementById('asCourseId').value);
    const title = document.getElementById('asTitle').value.trim();
    const durationOrDue = Number(document.getElementById('asDuration').value || (kind === 'exam' ? 30 : 7));
    const pickedIds = Array.from(createForm.querySelectorAll('input[name="picked_q"]:checked')).map((el) => Number(el.value));

    if (title.length < 5 || pickedIds.length === 0) {
      showToast('Vui lòng nhập tiêu đề (>=5 ký tự) và chọn ít nhất 1 câu hỏi từ ngân hàng.', 'danger');
      return;
    }

    if (kind === 'exam') {
      await createRecord('exams', {
        courseId,
        code: `EX-${Math.floor(100 + Math.random() * 899)}`,
        title,
        durationMin: Math.max(10, durationOrDue),
        maxTabSwitches: 3,
        passScore: 5.0,
        questionIds: pickedIds,
        status: 'active',
        scheduledAt: new Date().toISOString(),
        description: `Đề kiểm tra gồm ${pickedIds.length} câu hỏi do ${session.user.fullName} phát hành.`
      });
    } else {
      const dueDays = Math.max(1, durationOrDue);
      const due = new Date(Date.now() + dueDays * 86400000).toISOString();
      await createRecord('assignments', {
        courseId,
        chapterId: 2,
        title,
        type: 'essay_mixed',
        dueDate: due,
        maxScore: 10,
        questionIds: pickedIds,
        submissionsCount: 0,
        status: 'active',
        description: `Bài tập gồm ${pickedIds.length} câu hỏi luyện tập (hạn nộp ${dueDays} ngày).`
      });
    }

    await logAudit({
      actorName: session.user.fullName,
      actorRole: 'lecturer',
      action: kind === 'exam' ? 'Phát hành đề thi mới' : 'Giao bài tập tuần mới',
      target: title
    });

    createForm.reset();
    syncKindFields();
    showToast('Đã phát hành thành công! Sinh viên có thể thấy ngay trên Dashboard.', 'success');
    renderAll();
  });

  renderAll();
}

/* ---------- 4. CHẤM BÀI TỰ LUẬN & CẢNH BÁO SV YẾU (grading.html) ---------- */
/**
 * Khởi tạo trang Chấm bài tự luận, gửi nhận xét và cảnh báo sinh viên yếu (pages/grading.html).
 * @param {object} session Phiên đăng nhập Giảng viên
 * @returns {Promise<void>}
 */
async function initGradingPage(session) {
  const listHost = document.getElementById('gradingQueueHost');
  const statusFilter = document.getElementById('gradingStatusFilter');
  const form = document.getElementById('gradingDetailForm');
  if (!listHost || !form) return;

  let submissions = [];
  let users = [];
  let selectedSub = null;
  const queryStudentId = Number(new URLSearchParams(window.location.search).get('studentId') || 0);
  let deepLinkApplied = false;

  function clearSelectedSubmission() {
    selectedSub = null;
    document.getElementById('gradeSubId').value = '';
    document.getElementById('gradeStudentInfo').textContent = 'Không có bài nộp nào được chọn';
    document.getElementById('gradeTargetTitle').textContent = '—';
    document.getElementById('gradeEssayContent').textContent = '(Chưa có nội dung bài nộp)';
    document.getElementById('gradeScoreInput').value = '';
    document.getElementById('gradeFeedbackInput').value = '';
    document.getElementById('gradeWeakFlagSwitch').checked = false;
  }

  async function loadSubmissions() {
    listHost.innerHTML = renderLoadingSkeleton(3);
    try {
      [submissions, users] = await Promise.all([
        getCollection('submissions'),
        getCollection('users')
      ]);
      if (selectedSub) {
        selectedSub = submissions.find((s) => Number(s.id) === Number(selectedSub.id)) || null;
      }
      renderQueue();
    } catch (err) {
      listHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function renderQueue() {
    const st = statusFilter?.value || 'ALL';
    const filtered = submissions.filter((s) => st === 'ALL' || s.status === st);

    if (filtered.length === 0) {
      clearSelectedSubmission();
      listHost.innerHTML = renderEmptyState({ title: 'Không có bài nộp nào trong bộ lọc này' });
      return;
    }

    if (!deepLinkApplied && queryStudentId > 0) {
      deepLinkApplied = true;
      const matchedSub = filtered.find((s) => Number(s.studentId) === queryStudentId);
      if (matchedSub) {
        selectSubmission(matchedSub.id);
        return;
      }
    }

    if (!selectedSub || !filtered.some((s) => Number(s.id) === Number(selectedSub.id))) {
      selectSubmission(filtered[0].id);
      return;
    }

    listHost.innerHTML = filtered
      .map(
        (s) => {
          const stUser = users.find((u) => Number(u.id) === Number(s.studentId)) || { fullName: s.studentName };
          return `
        <div class="p-3 rounded-3 border mb-2 ${selectedSub?.id === s.id ? 'border-primary bg-primary-subtle' : 'bg-body'}" style="cursor:pointer;" data-pick-sub="${s.id}">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <div class="d-flex align-items-center gap-2">
              ${renderUserAvatar(stUser, { size: 32 })}
              <strong class="small">${escapeHtml(s.studentName)}</strong>
            </div>
            ${renderStatusBadge(s.status)}
          </div>
          <div class="small text-secondary mb-1">${escapeHtml(s.targetTitle)}</div>
          <div class="d-flex justify-content-between align-items-center cl-caption text-secondary tabular-nums">
            <span>Nộp: ${formatDate(s.submittedAt, true)}</span>
            <strong class="text-body">Điểm: ${formatScore(s.score)}/10</strong>
          </div>
        </div>
      `;
        }
      )
      .join('');

    listHost.querySelectorAll('[data-pick-sub]').forEach((el) => {
      el.onclick = () => selectSubmission(Number(el.dataset.pickSub));
    });
  }

  function selectSubmission(id) {
    selectedSub = submissions.find((s) => Number(s.id) === id);
    if (!selectedSub) return;
    document.getElementById('gradeSubId').value = String(selectedSub.id);
    document.getElementById('gradeStudentInfo').textContent = `${selectedSub.studentName} (${selectedSub.studentEmail})`;
    document.getElementById('gradeTargetTitle').textContent = selectedSub.targetTitle;
    const essayEl = document.getElementById('gradeEssayContent');
    essayEl.textContent = selectedSub.essayAnswer || '(Không có nội dung văn bản)';
    renderMath(essayEl);
    document.getElementById('gradeScoreInput').value = selectedSub.score ?? '';
    document.getElementById('gradeFeedbackInput').value = selectedSub.feedback || '';
    document.getElementById('gradeWeakFlagSwitch').checked = Boolean(selectedSub.weakWarning);
    renderQueue();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedSub) return;
    const scoreVal = Number(document.getElementById('gradeScoreInput').value);
    const feedback = document.getElementById('gradeFeedbackInput').value.trim();
    const weakWarning = document.getElementById('gradeWeakFlagSwitch').checked;

    if (Number.isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10 || feedback.length < 5) {
      showToast('Vui lòng nhập Điểm hợp lệ (0.0 – 10.0) và Nhận xét tối thiểu 5 ký tự.', 'danger');
      return;
    }

    await updateRecord('submissions', selectedSub.id, {
      score: scoreVal,
      feedback,
      weakWarning,
      status: 'completed'
    });

    // Đồng bộ lại điểm trung bình, trạng thái học tập và cờ cảnh báo trực tiếp sang hồ sơ Sinh viên
    if (selectedSub.studentId) {
      await recalculateStudentAcademicMetrics(selectedSub.studentId, {
        weakFlag: weakWarning
      });
      await pushNotification({
        userId: selectedSub.studentId,
        role: 'student',
        type: 'grade',
        title: `Đã có điểm chấm: ${scoreVal.toFixed(1)}/10 — ${selectedSub.targetTitle}`,
        message: `${session.user.fullName}: "${feedback}"`,
        link: 'pages/my-progress.html'
      });
    }

    await logAudit({
      actorName: session.user.fullName,
      actorRole: 'lecturer',
      action: `Chấm điểm ${scoreVal.toFixed(1)}/10${weakWarning ? ' (Gắn cảnh báo học tập)' : ''}`,
      target: `${selectedSub.studentName} — ${selectedSub.targetTitle}`
    });

    showToast(`Đã lưu điểm ${scoreVal.toFixed(1)}/10 và gửi thông báo tới Sinh viên ${selectedSub.studentName}!`, 'success');
    await loadSubmissions();
  });

  statusFilter?.addEventListener('change', renderQueue);
  loadSubmissions();
}

/* ---------- 5. THỐNG KÊ PHỔ ĐIỂM & ĐỘ KHÓ CÂU HỎI (class-stats.html) ---------- */
/**
 * Khởi tạo trang Thống kê phổ điểm lớp học & độ khó câu hỏi (pages/class-stats.html).
 * @returns {Promise<void>}
 */
async function initClassStatsPage() {
  const host = document.getElementById('classStatsHost');
  const classFilter = document.getElementById('classStatsFilter');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  try {
    const [submissions, questions, users, fetchedClasses] = await Promise.all([
      getCollection('submissions'),
      getCollection('questions'),
      getCollection('users'),
      getCollection('lecturerClasses')
    ]);

    const defaultClasses = [
      { id: '66CNTT1', label: '66CNTT1 - Giải tích 1', className: '66CNTT1' },
      { id: '66CNTT2', label: '66CNTT2 - Giải tích 1', className: '66CNTT2' },
      { id: '66KTPM1', label: '66KTPM1 - Giải tích 2', className: '66KTPM1' },
      { id: '66HTTT1', label: '66HTTT1 - Giải tích 2', className: '66HTTT1' }
    ];
    const lecturerClasses =
      Array.isArray(fetchedClasses) && fetchedClasses.length ? fetchedClasses : defaultClasses;

    const allStudents = users.filter((u) => u.role === 'student');
    if (classFilter) {
      classFilter.innerHTML = [
        `<option value="ALL">Tất cả lớp học phần (${allStudents.length} SV)</option>`,
        ...lecturerClasses.map((cls) => {
          const count = allStudents.filter((s) => (s.className || '66CNTT1') === cls.className).length;
          return `<option value="${escapeHtml(cls.className)}">${escapeHtml(cls.label)} (${count} SV)</option>`;
        })
      ].join('');
    }

    const graded = submissions.filter((s) => s.score !== null && s.score !== undefined && s.score !== '');
    const mcqList = questions.filter((q) => q.type === 'mcq');
    let scoreDistChartInstance = null;

    host.innerHTML = `
      <div class="row g-3 mb-4" id="classStatsKpiRow"></div>

      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Phổ điểm bài nộp &amp; bài kiểm tra của lớp</h6>
            <div style="height: 260px;"><canvas id="scoreDistChart"></canvas></div>
          </div>
        </div>
        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Tỷ lệ trả lời đúng theo câu hỏi (%)</h6>
            <div style="height: 260px;"><canvas id="questionDifficultyChart"></canvas></div>
          </div>
        </div>
      </div>

      <div class="cl-card">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h6 class="fw-bold mb-0">Bảng theo dõi năng lực Sinh viên toàn khóa</h6>
          <span class="cl-caption text-secondary tabular-nums" id="classStatsTableMeta"></span>
        </div>
        <div id="classStatsStudentTableHost"></div>
      </div>
    `;

    function renderScopedSummary() {
      const selectedClass = classFilter?.value || 'ALL';
      const students =
        selectedClass === 'ALL'
          ? allStudents
          : allStudents.filter((st) => (st.className || '66CNTT1') === selectedClass);

      const studentIds = new Set(students.map((st) => Number(st.id)));
      const scopedGraded =
        selectedClass === 'ALL'
          ? graded
          : graded.filter((s) => studentIds.has(Number(s.studentId)));
      const scopedBuckets = [0, 0, 0, 0]; // <5, 5-6.4, 6.5-7.9, 8-10
      scopedGraded.forEach((s) => {
        const sc = Number(s.score);
        if (sc < 5) scopedBuckets[0] += 1;
        else if (sc < 6.5) scopedBuckets[1] += 1;
        else if (sc < 8) scopedBuckets[2] += 1;
        else scopedBuckets[3] += 1;
      });

      const totalCount = students.length;
      const avgScore = totalCount
        ? (students.reduce((sum, st) => sum + Number(st.avgScore || 0), 0) / totalCount).toFixed(2)
        : '0.00';
      const weakCount = students.filter((st) => st.weakFlag || Number(st.avgScore || 0) < 5.5).length;
      const passRate = totalCount ? Math.round(((totalCount - weakCount) / totalCount) * 100) : 0;

      const kpiRow = document.getElementById('classStatsKpiRow');
      if (kpiRow) {
        kpiRow.innerHTML = `
          <div class="col-6 col-xl-3">
            <div class="cl-kpi-card">
              <span class="cl-kpi-label">Sĩ số thống kê</span>
              <div class="cl-kpi-value tabular-nums">${totalCount} SV</div>
              <span class="cl-badge cl-badge-primary">${selectedClass === 'ALL' ? 'Toàn khóa' : escapeHtml(selectedClass)}</span>
            </div>
          </div>
          <div class="col-6 col-xl-3">
            <div class="cl-kpi-card">
              <span class="cl-kpi-label">Điểm TB tích lũy</span>
              <div class="cl-kpi-value tabular-nums">${avgScore} / 10</div>
              <span class="cl-badge cl-badge-accent tabular-nums">${scopedGraded.length} bài đã chấm</span>
            </div>
          </div>
          <div class="col-6 col-xl-3">
            <div class="cl-kpi-card">
              <span class="cl-kpi-label">Tỷ lệ đạt chuẩn (>= 5.5)</span>
              <div class="cl-kpi-value tabular-nums">${passRate}%</div>
              <span class="cl-badge cl-badge-completed tabular-nums">${totalCount - weakCount}/${totalCount} SV đạt</span>
            </div>
          </div>
          <div class="col-6 col-xl-3">
            <div class="cl-kpi-card">
              <span class="cl-kpi-label">Diện cảnh báo điểm yếu</span>
              <div class="cl-kpi-value tabular-nums text-danger">${weakCount} SV</div>
              <span class="cl-badge cl-badge-rejected">Cần theo dõi sớm</span>
            </div>
          </div>
        `;
      }

      const metaEl = document.getElementById('classStatsTableMeta');
      if (metaEl) metaEl.textContent = `Hiển thị ${totalCount} sinh viên`;

      const tableHost = document.getElementById('classStatsStudentTableHost');
      if (!tableHost) return;
      if (students.length === 0) {
        tableHost.innerHTML = renderEmptyState({ title: 'Chưa có sinh viên nào trong lớp học phần này' });
        return;
      }

      tableHost.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead><tr><th>Mã SV</th><th>Họ và tên</th><th>Lớp</th><th class="num">Chuỗi Streak</th><th class="num">ĐTB tích lũy</th><th>Tình trạng học vụ</th></tr></thead>
            <tbody>
              ${students
                .map((st) => {
                  const stTitle = getUserTitleLabel(st.equippedTitle);
                  return `
                  <tr>
                    <td class="tabular-nums fw-medium">${escapeHtml(st.code)}</td>
                    <td>
                      <div class="d-flex align-items-center gap-2">
                        ${renderUserAvatar(st, { size: 34 })}
                        <div>
                          <div class="fw-medium small">${escapeHtml(st.fullName)}</div>
                          ${stTitle ? `<span class="cl-user-title-pill">${escapeHtml(stTitle)}</span>` : ''}
                        </div>
                      </div>
                    </td>
                    <td>${escapeHtml(st.className || '66CNTT1')}</td>
                    <td class="num tabular-nums">${st.streakDays || 0} ngày</td>
                    <td class="num fw-bold tabular-nums">${formatScore(st.avgScore)}</td>
                    <td>${st.status === 'disabled' ? renderStatusBadge('disabled') : st.weakFlag ? renderStatusBadge('rejected', 'Cảnh báo điểm yếu') : renderStatusBadge('completed', 'Tiến độ tốt')}</td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      if (window.Chart) {
        const distCanvas = document.getElementById('scoreDistChart');
        if (scoreDistChartInstance) {
          scoreDistChartInstance.destroy();
          scoreDistChartInstance = null;
        }
        if (distCanvas) {
          scoreDistChartInstance = new window.Chart(distCanvas, {
            type: 'bar',
            data: {
              labels: ['Yếu (< 5.0)', 'Trung bình (5.0–6.4)', 'Khá (6.5–7.9)', 'Giỏi (8.0–10)'],
              datasets: [
                {
                  label: `Số bài nộp (${selectedClass === 'ALL' ? 'Toàn khóa' : selectedClass})`,
                  data: scopedBuckets,
                  backgroundColor: ['#EF4444', '#F59E0B', '#06B6D4', '#4F46E5'],
                  borderRadius: 6
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
          });
        }
      }
    }

    classFilter?.addEventListener('change', renderScopedSummary);
    renderScopedSummary();

    if (window.Chart) {
      const topHardestMcq = [...mcqList]
        .sort((a, b) => Number(a.correctRate || 75) - Number(b.correctRate || 75))
        .slice(0, 10);

      new window.Chart(document.getElementById('questionDifficultyChart'), {
        type: 'bar',
        data: {
          labels: topHardestMcq.map((q) => q.topic),
          datasets: [
            {
              label: 'Tỷ lệ làm đúng (%)',
              data: topHardestMcq.map((q) => q.correctRate || 75),
              backgroundColor: '#0E7490',
              borderRadius: 6
            }
          ]
        },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, scales: { x: { min: 0, max: 100 } } }
      });
    }
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 6. NGÂN HÀNG CÂU HỎI (question-bank.html) ---------- */
/**
 * Khởi tạo trang Ngân hàng câu hỏi trắc nghiệm và tự luận từng bước (pages/question-bank.html).
 * @param {object} session Phiên đăng nhập Giảng viên
 * @returns {Promise<void>}
 */
async function initQuestionBankPage(session) {
  const listHost = document.getElementById('questionBankListHost');
  const form = document.getElementById('questionBankForm');
  const typeFilter = document.getElementById('qbTypeFilter');
  const difficultyFilter = document.getElementById('qbDifficultyFilter');
  const countBadge = document.getElementById('qbCountBadge');
  const searchInput = document.getElementById('qbSearchInput');
  const courseSelect = document.getElementById('qbCourseId');
  const latexInput = document.getElementById('qbLatex');
  const latexPreviewBox = document.getElementById('qbLatexPreview');
  if (!listHost || !form) return;

  function updateQbLatexPreview() {
    if (!latexPreviewBox || !latexInput) return;
    const raw = latexInput.value.trim();
    if (!raw) {
      latexPreviewBox.classList.add('d-none');
      latexPreviewBox.innerHTML = '';
      return;
    }
    latexPreviewBox.classList.remove('d-none');
    latexPreviewBox.innerHTML = `<div data-latex="${escapeHtml(raw)}" data-display="true"></div>`;
    renderMath(latexPreviewBox);
  }

  let questions = [];
  async function loadQuestions() {
    listHost.innerHTML = renderLoadingSkeleton(3);
    try {
      const [fetchedQuestions, courses] = await Promise.all([
        getCollection('questions'),
        getCollection('courses')
      ]);
      questions = fetchedQuestions;
      if (courseSelect && Array.isArray(courses) && courses.length) {
        const activeCourses = courses.filter((c) => c.status !== 'archived');
        if (activeCourses.length) {
          const prevVal = courseSelect.value;
          courseSelect.innerHTML = activeCourses
            .map((c) => `<option value="${c.id}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`)
            .join('');
          if (activeCourses.some((c) => String(c.id) === String(prevVal))) {
            courseSelect.value = prevVal;
          }
        }
      }
      renderQuestions();
    } catch (err) {
      listHost.innerHTML = renderErrorState({ message: err.message });
    }
  }

  function renderQuestions() {
    const t = typeFilter?.value || 'ALL';
    const diff = difficultyFilter?.value || 'ALL';
    const qStr = (searchInput?.value || '').trim().toLowerCase();
    const filtered = questions.filter((q) => {
      const matchT = t === 'ALL' || q.type === t;
      const matchDiff = diff === 'ALL' || q.difficulty === diff;
      const matchQ = !qStr || q.topic.toLowerCase().includes(qStr) || q.prompt.toLowerCase().includes(qStr);
      return matchT && matchDiff && matchQ;
    });
    if (countBadge) {
      countBadge.textContent = `${filtered.length}/${questions.length} câu`;
    }

    if (filtered.length === 0) {
      listHost.innerHTML = renderEmptyState({ title: 'Không tìm thấy câu hỏi nào khớp bộ lọc' });
      return;
    }

    listHost.innerHTML = filtered
      .map(
        (q) => `
        <div class="cl-card mb-3">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <div class="d-flex gap-2">
              <span class="cl-badge cl-badge-primary">${q.type === 'mcq' ? 'Trắc nghiệm' : 'Tự luận từng bước'}</span>
              <span class="cl-badge cl-badge-accent">${escapeHtml(q.topic)} · ${escapeHtml(q.difficulty)}</span>
            </div>
            <div class="d-flex align-items-center gap-2">
              ${renderStatusBadge(q.status)}
              ${
                q.status !== 'archived'
                  ? `<button type="button" class="btn btn-outline-danger btn-sm" data-archive-q="${q.id}"><i class="bi bi-archive"></i> Lưu trữ</button>`
                  : `<button type="button" class="btn btn-soft-primary btn-sm" data-restore-q="${q.id}">Khôi phục</button>`
              }
            </div>
          </div>
          <p class="small fw-medium mb-2">${escapeHtml(q.prompt || '')}</p>
          ${
            q.promptLatex
              ? `<div class="p-2 rounded bg-body-tertiary text-center small mb-2" data-latex="${escapeHtml(q.promptLatex)}"></div>`
              : ''
          }
          ${
            q.type === 'mcq' && Array.isArray(q.options) && q.options.length
              ? `<div class="row g-2 mt-1">
                  ${q.options
                    .map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const isCorrect = idx === Number(q.correctIndex);
                      return `
                        <div class="col-12 col-sm-6">
                          <div class="px-2 py-1 rounded border small ${isCorrect ? 'border-success bg-success-subtle fw-medium' : 'bg-body-tertiary'}">
                            <span class="me-1 fw-bold">${letter}.</span>${escapeHtml(opt)}
                            ${isCorrect ? '<i class="bi bi-check-circle-fill text-success ms-1" title="Đáp án đúng"></i>' : ''}
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : ''
          }
          ${
            q.explanation
              ? `<div class="cl-caption text-secondary mt-2"><i class="bi bi-lightbulb text-warning me-1"></i><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>`
              : ''
          }
        </div>
      `
      )
      .join('');

    renderMath(listHost);

    listHost.querySelectorAll('[data-archive-q]').forEach((btn) => {
      btn.onclick = async () => {
        const qId = Number(btn.dataset.archiveQ);
        const targetQ = questions.find((item) => Number(item.id) === qId);
        const { confirmed } = await confirmAction({
          title: 'Lưu trữ câu hỏi',
          message: 'Ẩn câu hỏi này khỏi đợt sinh đề mới nhưng vẫn giữ nguyên trong lịch sử bài thi cũ?',
          confirmText: 'Lưu trữ mềm',
          variant: 'danger'
        });
        if (!confirmed) return;
        await softChangeStatus('questions', qId, 'archived');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'lecturer',
          action: 'Lưu trữ câu hỏi',
          target: targetQ?.topic || `#${qId}`
        });
        showToast('Đã lưu trữ câu hỏi.', 'info');
        loadQuestions();
      };
    });
    listHost.querySelectorAll('[data-restore-q]').forEach((btn) => {
      btn.onclick = async () => {
        const qId = Number(btn.dataset.restoreQ);
        const targetQ = questions.find((item) => Number(item.id) === qId);
        await softChangeStatus('questions', qId, 'active');
        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'lecturer',
          action: 'Khôi phục câu hỏi',
          target: targetQ?.topic || `#${qId}`
        });
        showToast('Đã khôi phục câu hỏi vào ngân hàng hoạt động.', 'success');
        loadQuestions();
      };
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const topic = document.getElementById('qbTopic').value.trim();
    const difficulty = document.getElementById('qbDifficulty').value;
    const courseId = Number(document.getElementById('qbCourseId').value);
    const prompt = document.getElementById('qbPrompt').value.trim();
    const promptLatex = document.getElementById('qbLatex').value.trim();
    const optA = document.getElementById('qbOptA').value.trim();
    const optB = document.getElementById('qbOptB').value.trim();
    const optC = document.getElementById('qbOptC').value.trim();
    const optD = document.getElementById('qbOptD').value.trim();
    const correctIndex = Number(document.getElementById('qbCorrectIndex').value);
    const explanation = document.getElementById('qbExplanation').value.trim();

    if (topic.length < 3 || prompt.length < 10 || !optA || !optB || !optC || !optD) {
      showToast('Vui lòng điền đầy đủ Chủ đề, Nội dung câu hỏi và cả 4 phương án A, B, C, D.', 'danger');
      return;
    }

    await createRecord('questions', {
      courseId,
      chapterId: 2,
      type: 'mcq',
      difficulty,
      topic,
      prompt,
      promptLatex: promptLatex || 'f(x)',
      options: [optA, optB, optC, optD],
      correctIndex,
      explanation: explanation || 'Áp dụng quy tắc đạo hàm và tích phân cơ bản.',
      correctRate: 80,
      status: 'active'
    });

    await logAudit({
      actorName: session.user.fullName,
      actorRole: 'lecturer',
      action: 'Thêm câu hỏi mới vào Ngân hàng đề',
      target: topic
    });

    form.reset();
    updateQbLatexPreview();
    showToast('Đã thêm câu hỏi mới vào Ngân hàng đề thành công!', 'success');
    loadQuestions();
  });

  latexInput?.addEventListener('input', updateQbLatexPreview);
  typeFilter?.addEventListener('change', renderQuestions);
  difficultyFilter?.addEventListener('change', renderQuestions);
  searchInput?.addEventListener('input', renderQuestions);
  loadQuestions();
}

/* ---------- KHỞI ĐỘNG MODULE GIẢNG VIÊN ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await enforceRole(['lecturer']);
  if (!session) return;

  await renderAuthenticatedShell('Không gian Giảng viên');
  const page = document.body.dataset.page;
  if (page === 'teacher-dashboard') initTeacherDashboard(session);
  if (page === 'lesson-editor') initLessonEditor(session);
  if (page === 'assignment-manager') initAssignmentManager(session);
  if (page === 'grading') initGradingPage(session);
  if (page === 'class-stats') initClassStatsPage(session);
  if (page === 'question-bank') initQuestionBankPage(session);
});
