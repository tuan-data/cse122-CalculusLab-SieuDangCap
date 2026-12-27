/* ==========================================================================
   CALCULUSLAB v3.0 — STUDENT MODULE (js/modules/student.js)
   - Điều khiển 6 màn hình vai trò Sinh viên (SV1 — Nguyễn Mạnh Cường):
     1. student-dashboard.html (Tổng quan tiến độ, KPI, biểu đồ Chart.js)
     2. lesson-view.html (Học bài tương tác + Mô phỏng Đạo hàm & Tổng Riemann)
     3. practice.html (Lời giải từng bước Tiến/Lùi + Nộp bài tập cho Giảng viên)
     4. exam-taking.html (Phòng thi bấm giờ, giám sát chuyển tab, chấm điểm ngay)
     5. my-progress.html (Bảng điểm, lịch sử bài nộp, phản hồi của Giảng viên)
     6. flashcards.html (Thẻ công thức 2 mặt lật 3D + Mini Quiz ôn tập cuối kỳ)
   ========================================================================== */

import {
  getFullDb,
  getCollection,
  createRecord,
  pushNotification,
  recalculateStudentAcademicMetrics
} from '../api.js';
import { enforceRole, updateCurrentUserProfile } from '../auth.js';
import {
  renderAuthenticatedShell,
  renderUserAvatar,
  getUserTitleLabel,
  launchFormulaConfetti,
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
  renderErrorState,
  withSubmitLock,
  exportToCsvFile,
  exportToJsonFile
} from '../main.js';
import { CalculusGraphEngine } from './graph-engine.js';
import {
  mountDashboardSavedStudyPlan,
  mountStudentAiStudyPlanner
} from './ai-engine.js';

/* ---------- 1. TỔNG QUAN TIẾN ĐỘ SINH VIÊN (student-dashboard.html) ---------- */
/**
 * Khởi tạo trang Tổng quan tiến độ Sinh viên (pages/student-dashboard.html): KPI học tập, biểu đồ điểm số, XP và lộ trình AI.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initStudentDashboard(session) {
  const host = document.getElementById('studentDashboardHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  try {
    const db = await getFullDb();
    const user = session.user;
    const publishedLessons = db.lessons.filter((l) => l.status === 'completed');
    const completedIds = user.completedLessonIds || [];
    const mySubs = db.submissions.filter((s) => Number(s.studentId) === Number(user.id));
    const gradedSubs = mySubs.filter((s) => s.score !== null && s.score !== undefined && s.score !== '');
    const hasGradedSubs = gradedSubs.length > 0;
    const numericAvg = hasGradedSubs
      ? gradedSubs.reduce((acc, s) => acc + Number(s.score), 0) / gradedSubs.length
      : null;
    const avgScoreDisplay = hasGradedSubs ? `${numericAvg.toFixed(1)}/10` : 'Chưa có điểm';
    const avgBadgeClass = !hasGradedSubs
      ? 'cl-badge-draft'
      : numericAvg >= 5
      ? 'cl-badge-completed'
      : 'cl-badge-rejected';
    const avgBadgeText = !hasGradedSubs
      ? 'Chưa có bài chấm'
      : numericAvg >= 8
      ? 'Học lực Giỏi'
      : numericAvg >= 5
      ? 'Đạt chuẩn'
      : 'Cần cố gắng';

    const sortedGradedSubs = [...gradedSubs].sort(
      (a, b) => new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0)
    );
    const masteredCount = (user.masteredFlashcardIds || []).length;
    const activeExams = db.exams.filter((e) => e.status === 'active');
    const activeCourses = db.courses.filter((c) => c.status === 'active');
    const activeStudents = db.users
      .filter((u) => u.role === 'student' && u.status === 'active')
      .sort((a, b) => Number(b.xp ?? 0) - Number(a.xp ?? 0));
    const sysMaxTabSwitches =
      Number.isFinite(Number(db.settings?.maxExamTabSwitches)) && Number(db.settings.maxExamTabSwitches) > 0
        ? Number(db.settings.maxExamTabSwitches)
        : null;

    host.innerHTML = `
      ${
        user.weakFlag
          ? `
          <div class="alert alert-warning d-flex align-items-center gap-3 mb-4" role="alert">
            <i class="bi bi-exclamation-triangle-fill fs-4"></i>
            <div>
              <strong>Cảnh báo học tập từ Giảng viên:</strong> Bạn có bài kiểm tra dưới ngưỡng đạt hoặc cần củng cố kỹ năng khử dạng vô định. Hãy ôn lại <strong>Chương 2</strong> và bộ <strong>Flashcards Đạo hàm</strong>.
            </div>
          </div>
        `
          : ''
      }

      <!-- Hàng 4 thẻ KPI -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Bài giảng đã hoàn thành</span>
            <div class="cl-kpi-value tabular-nums">${completedIds.length}/${publishedLessons.length}</div>
            <span class="cl-badge cl-badge-primary tabular-nums">${publishedLessons.length ? Math.round((completedIds.length / publishedLessons.length) * 100) : 0}% lộ trình</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Điểm trung bình tích lũy</span>
            <div class="cl-kpi-value tabular-nums">${avgScoreDisplay}</div>
            <span class="cl-badge ${avgBadgeClass}">${avgBadgeText}</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Flashcards đã thuộc</span>
            <div class="cl-kpi-value tabular-nums">${masteredCount}/${db.flashcards.length}</div>
            <a href="flashcards.html" class="small text-decoration-none">Ôn thẻ công thức →</a>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Chuỗi học tập &amp; XP</span>
            <div class="cl-kpi-value tabular-nums">${user.streakDays ?? 0} ngày</div>
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-1">
              <span class="cl-badge cl-badge-warning tabular-nums"><i class="bi bi-gem"></i> ${Number(user.xp ?? 0).toLocaleString('vi-VN')} XP</span>
              <a href="xp-shop.html" class="small text-decoration-none">Đổi thưởng →</a>
            </div>
          </div>
        </div>
      </div>

      <!-- Lộ trình ôn tập Giải tích 7 ngày từ AI Study Planner (đồng bộ bền vững qua F5) -->
      <div id="studentSavedAiPlanHost"></div>

      <!-- Biểu đồ xu hướng & Tiến độ khóa học -->
      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <div class="cl-card-header">
              <div>
                <h2 class="h6 fw-bold mb-0">Biểu đồ điểm số &amp; tần suất luyện tập</h2>
                <span class="text-secondary cl-caption">Đồng bộ trực tiếp 100% từ kết quả chấm bài và phòng thi ảo</span>
              </div>
              <span class="cl-badge cl-badge-accent">HK1 2026-2027</span>
            </div>
            ${
              sortedGradedSubs.length === 0
                ? renderEmptyState({
                    icon: 'bi-graph-up',
                    title: 'Chưa có dữ liệu điểm số thực tế',
                    message: 'Hãy hoàn thành bài kiểm tra bấm giờ hoặc chờ Giảng viên chấm bài tự luận để hệ thống vẽ biểu đồ tiến độ.'
                  })
                : `<div style="height: 250px;"><canvas id="studentTrendChart" aria-label="Biểu đồ tiến độ điểm số"></canvas></div>`
            }
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <div class="cl-card-header">
              <h2 class="h6 fw-bold mb-0">Lộ trình học phần đang theo học</h2>
              <a href="courses.html" class="small text-decoration-none">Xem tất cả</a>
            </div>
            ${
              activeCourses.length === 0
                ? renderEmptyState({ title: 'Chưa có học phần nào đang mở' })
                : `
                <div class="d-flex flex-column gap-3">
                  ${activeCourses
                    .map((c) => {
                      const cLessons = publishedLessons.filter((l) => Number(l.courseId) === Number(c.id));
                      const doneCount = cLessons.filter((l) => completedIds.includes(Number(l.id))).length;
                      const pct = cLessons.length ? Math.round((doneCount / cLessons.length) * 100) : 0;
                      return `
                        <div class="p-3 rounded-3 border bg-body-tertiary">
                          <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="fw-bold small">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</span>
                            <span class="small fw-bold tabular-nums">${pct}%</span>
                          </div>
                          <div class="progress mb-2" style="height: 8px;">
                            <div class="progress-bar" role="progressbar" style="width: ${pct}%" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
                          </div>
                          <div class="d-flex justify-content-between align-items-center small">
                            <span class="text-secondary">${doneCount}/${cLessons.length} bài hoàn thành</span>
                            <a href="lesson-view.html?courseId=${encodeURIComponent(c.id)}" class="btn btn-soft-primary btn-sm py-1">Học tiếp →</a>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
            }
          </div>
        </div>
      </div>

      <!-- Đề thi sắp tới & Phản hồi chấm bài gần đây -->
      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <div class="cl-card-header">
              <h2 class="h6 fw-bold mb-0">Đề kiểm tra đang mở (${activeExams.length})</h2>
              <a href="exam-taking.html" class="btn btn-primary btn-sm">Vào phòng thi</a>
            </div>
            ${
              activeExams.length === 0
                ? renderEmptyState({
                    icon: 'bi-clipboard2-check',
                    title: 'Hiện chưa có đề kiểm tra nào đang mở',
                    message: 'Đề kiểm tra bấm giờ mới sẽ xuất hiện tại đây khi Giảng viên phát hành.'
                  })
                : `
                <div class="d-flex flex-column gap-2">
                  ${activeExams
                    .map((ex) => {
                      const tabLimit = sysMaxTabSwitches ?? ex.maxTabSwitches ?? 3;
                      return `
                      <div class="p-3 rounded-3 border d-flex justify-content-between align-items-center gap-2">
                        <div>
                          <div class="fw-bold small">${escapeHtml(ex.title)}</div>
                          <div class="text-secondary cl-caption tabular-nums">Mã đề: ${escapeHtml(ex.code)} · ${escapeHtml(ex.durationMin)} phút · Tối đa ${escapeHtml(tabLimit)} lần chuyển tab</div>
                        </div>
                        <a href="exam-taking.html?examId=${encodeURIComponent(ex.id)}" class="btn btn-soft-primary btn-sm">Thi ngay</a>
                      </div>
                    `;
                    })
                    .join('')}
                </div>
              `
            }
          </div>
        </div>

        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <div class="cl-card-header">
              <h2 class="h6 fw-bold mb-0">Lịch sử nộp bài &amp; nhận xét Giảng viên</h2>
              <a href="my-progress.html" class="small text-decoration-none">Bảng điểm chi tiết</a>
            </div>
            ${
              mySubs.length === 0
                ? renderEmptyState({ title: 'Bạn chưa có bài nộp nào' })
                : `
                <div class="table-responsive">
                  <table class="table cl-table table-sm">
                    <thead><tr><th>Bài tập / Đề thi</th><th class="num">Điểm</th><th>Trạng thái</th></tr></thead>
                    <tbody>
                      ${mySubs
                        .slice(0, 4)
                        .map(
                          (s) => `
                          <tr>
                            <td>
                              <div class="fw-medium small">${escapeHtml(s.targetTitle)}</div>
                              ${s.feedback ? `<div class="text-secondary cl-caption text-truncate" style="max-width:240px;">GV: ${escapeHtml(s.feedback)}</div>` : ''}
                            </td>
                            <td class="num fw-bold tabular-nums">${formatScore(s.score)}</td>
                            <td>${renderStatusBadge(s.status)}</td>
                          </tr>
                        `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              `
            }
          </div>
        </div>
      </div>

      <!-- Bảng xếp hạng Lớp học XP (Đồng bộ Avatar + Khung viền + Danh hiệu) -->
      <div class="cl-card">
        <div class="cl-card-header flex-wrap">
          <div>
            <h2 class="h6 fw-bold mb-0"><i class="bi bi-trophy-fill text-warning me-1"></i>Bảng xếp hạng Học viên Tiêu biểu (XP Leaderboard)</h2>
            <span class="text-secondary cl-caption">Đồng bộ trực tiếp Ảnh đại diện, Khung viền XP và Danh hiệu học thuật của cả lớp</span>
          </div>
          <div class="d-flex gap-2">
            <a href="profile.html#avatar-studio" class="btn btn-outline-neutral btn-sm"><i class="bi bi-camera"></i> Đổi Avatar</a>
            <a href="xp-shop.html" class="btn btn-soft-primary btn-sm"><i class="bi bi-gem"></i> Cửa hàng XP</a>
          </div>
        </div>
        ${
          activeStudents.length === 0
            ? renderEmptyState({ title: 'Chưa có dữ liệu bảng xếp hạng học viên' })
            : `
            <div class="table-responsive">
              <table class="table cl-table">
                <thead>
                  <tr>
                    <th style="width: 72px;">Hạng</th>
                    <th>Học viên &amp; Danh hiệu</th>
                    <th>Lớp</th>
                    <th class="num">Chuỗi Streak</th>
                    <th class="num">ĐTB</th>
                    <th class="num">Điểm kinh nghiệm</th>
                  </tr>
                </thead>
                <tbody>
                  ${activeStudents
                    .map((st, idx) => {
                      const isMe = Number(st.id) === Number(user.id);
                      const stTitle = getUserTitleLabel(st.equippedTitle);
                      const rankBadge =
                        idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`;
                      const stGradedCount = db.submissions.filter(
                        (s) => Number(s.studentId) === Number(st.id) && s.score !== null && s.score !== undefined && s.score !== ''
                      ).length;
                      const stNoScore =
                        (isMe && !hasGradedSubs) ||
                        st.avgScore === null ||
                        st.avgScore === undefined ||
                        (Number(st.avgScore) === 0 && stGradedCount === 0);
                      const stAvgDisplay = stNoScore ? 'Chưa có điểm' : formatScore(st.avgScore);
                      return `
                        <tr class="${isMe ? 'table-active' : ''}">
                          <td class="fw-bold tabular-nums">${rankBadge}</td>
                          <td>
                            <div class="d-flex align-items-center gap-2">
                              ${renderUserAvatar(st, { size: 38 })}
                              <div>
                                <div class="fw-bold small">
                                  ${escapeHtml(st.fullName)}
                                  ${isMe ? '<span class="cl-badge cl-badge-primary ms-1">Bạn</span>' : ''}
                                </div>
                                ${
                                  stTitle
                                    ? `<span class="cl-user-title-pill mt-1"><i class="bi bi-award-fill"></i> ${escapeHtml(stTitle)}</span>`
                                    : `<span class="cl-caption text-secondary">${escapeHtml(st.code || '')}</span>`
                                }
                              </div>
                            </div>
                          </td>
                          <td class="small">${escapeHtml(st.className || '66CNTT1')}</td>
                          <td class="num small tabular-nums"><i class="bi bi-fire text-warning"></i> ${st.streakDays ?? 0} ngày</td>
                          <td class="num fw-medium tabular-nums">${stAvgDisplay}</td>
                          <td class="num fw-bold text-primary tabular-nums">${Number(st.xp ?? 0).toLocaleString('vi-VN')} XP</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
        }
      </div>
    `;

    mountDashboardSavedStudyPlan(document.getElementById('studentSavedAiPlanHost'), user);

    // Vẽ biểu đồ Chart.js 100% từ bài nộp thực tế đã chấm (hủy instance cũ tránh xung đột khi remote-sync)
    const chartCanvas = document.getElementById('studentTrendChart');
    if (chartCanvas && window.Chart && sortedGradedSubs.length > 0) {
      window.Chart.getChart?.(chartCanvas)?.destroy();
      const rootStyles = getComputedStyle(document.documentElement);
      const primaryColor = rootStyles.getPropertyValue('--cl-primary').trim() || '#4F46E5';
      const primaryRgb = rootStyles.getPropertyValue('--cl-primary-rgb').trim() || '79, 70, 229';
      const labels = sortedGradedSubs.map((s, i) => {
        const title = String(s.targetTitle || `Bài ${i + 1}`);
        return title.length > 24 ? `${title.slice(0, 24)}…` : title;
      });
      const scores = sortedGradedSubs.map((s) => Number(s.score));

      new window.Chart(chartCanvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Điểm đánh giá thực tế (Thang 10)',
              data: scores,
              borderColor: primaryColor,
              backgroundColor: `rgba(${primaryRgb}, 0.14)`,

              fill: true,
              tension: 0.35,
              pointRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { min: 0, max: 10 }
          }
        }
      });
    }
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 2. HỌC BÀI TƯƠNG TÁC & ĐỒ THỊ ĐỘNG (lesson-view.html) ---------- */
/**
 * Khởi tạo trang Học bài tương tác (pages/lesson-view.html): nội dung KaTeX, đồ thị Canvas 2D động và đánh dấu hoàn thành bài học.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initLessonView(session) {
  const lessonSelect = document.getElementById('lessonSelector');
  const theoryHost = document.getElementById('lessonTheoryHost');
  const canvas = document.getElementById('lessonGraphCanvas');
  const tooltip = document.getElementById('lessonGraphTooltip');
  const markDoneBtn = document.getElementById('markLessonDoneBtn');
  const noteArea = document.getElementById('studentLessonNote');

  if (!lessonSelect || !canvas) return;

  let lessons = [];
  let courses = [];
  try {
    [lessons, courses] = await Promise.all([getCollection('lessons'), getCollection('courses')]);
  } catch (err) {
    theoryHost.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  // Chỉ hiển thị bài giảng đã được duyệt xuất bản (completed)
  const published = lessons.filter((l) => l.status === 'completed');
  if (published.length === 0) {
    theoryHost.innerHTML = renderEmptyState({ title: 'Chưa có bài giảng nào được xuất bản' });
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedLessonId = Number(params.get('lessonId'));
  const hasCourseParam = params.has('courseId') && params.get('courseId') !== '';
  const requestedCourseId = hasCourseParam ? Number(params.get('courseId')) : 0;

  let currentLesson = null;
  if (requestedLessonId) {
    currentLesson = published.find((l) => Number(l.id) === requestedLessonId) || null;
  }
  if (!currentLesson && hasCourseParam) {
    // Không tự động đẩy sang Bài 1 Khóa 1 nếu học phần được yêu cầu chưa có bài xuất bản
    currentLesson = published.find((l) => Number(l.courseId) === requestedCourseId) || null;
  }
  if (!currentLesson && !hasCourseParam) {
    currentLesson = published[0];
  }

  const buildLessonOptionsHtml = (selectedId) => {
    const placeholder =
      selectedId === null
        ? '<option value="" selected disabled>— Học phần này chưa có bài giảng xuất bản —</option>'
        : '';
    return (
      placeholder +
      published
        .map((l) => {
          const c = courses.find((item) => Number(item.id) === Number(l.courseId));
          return `<option value="${escapeHtml(l.id)}" ${selectedId !== null && Number(l.id) === Number(selectedId) ? 'selected' : ''}>${escapeHtml(c ? c.code : 'CALC')} — ${escapeHtml(l.title)}</option>`;
        })
        .join('')
    );
  };

  lessonSelect.innerHTML = buildLessonOptionsHtml(currentLesson ? currentLesson.id : null);

  const seedLesson = currentLesson || published[0];
  const engine = new CalculusGraphEngine(canvas, {
    tooltipEl: tooltip,
    expression: seedLesson.formula,
    x0: seedLesson.defaultX0 ?? 1.2,
    dx: seedLesson.defaultDx ?? 0.6,
    a: seedLesson.defaultA ?? -1.5,
    b: seedLesson.defaultB ?? 2.2,
    n: seedLesson.defaultN ?? 12,
    onMetricsChange: (m) => {
      const set = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      set('metricFx0', Number.isFinite(m.y0) ? m.y0.toFixed(4) : '—');
      set('metricSecant', Number.isFinite(m.slopeSecant) ? m.slopeSecant.toFixed(4) : '—');
      set('metricTangent', Number.isFinite(m.slopeTangent) ? m.slopeTangent.toFixed(4) : '—');
      set('metricRiemann', Number.isFinite(m.riemannSum) ? m.riemannSum.toFixed(4) : '—');
      set('metricExactIntegral', Number.isFinite(m.exactIntegral) ? m.exactIntegral.toFixed(4) : '—');
      set('metricError', Number.isFinite(m.riemannError) ? m.riemannError.toFixed(4) : '—');
    }
  });

  function syncSlidersFromLesson(lesson) {
    const map = [
      ['sliderX0', 'valX0', lesson.defaultX0 ?? 1.0],
      ['sliderDx', 'valDx', lesson.defaultDx ?? 0.6],
      ['sliderA', 'valA', lesson.defaultA ?? -1.5],
      ['sliderB', 'valB', lesson.defaultB ?? 2.0],
      ['sliderN', 'valN', lesson.defaultN ?? 12]
    ];
    map.forEach(([inputId, labelId, val]) => {
      const inp = document.getElementById(inputId);
      const lbl = document.getElementById(labelId);
      if (inp) inp.value = String(val);
      if (lbl) lbl.textContent = String(val);
    });
    const formulaInput = document.getElementById('lessonFormulaInput');
    if (formulaInput) formulaInput.value = lesson.formula;
  }

  function renderLessonDetails(lesson) {
    currentLesson = lesson;
    const isCompleted = (session.user.completedLessonIds || []).includes(Number(lesson.id));
    theoryHost.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <span class="cl-badge cl-badge-primary"><i class="bi bi-clock"></i> Thời lượng: ${escapeHtml(lesson.durationMin)} phút</span>
        ${isCompleted ? renderStatusBadge('completed', 'Đã học xong') : renderStatusBadge('pending', 'Đang học')}
      </div>
      <h2 class="h5 fw-bold mb-2">${escapeHtml(lesson.title)}</h2>
      <p class="mb-3">${escapeHtml(lesson.theoryHtml)}</p>
      <div class="p-3 rounded-3 border bg-body-tertiary text-center mb-3" data-latex="${escapeHtml(lesson.keyFormulaLatex)}" data-display="true"></div>
      <div class="small text-secondary"><i class="bi bi-lightbulb-fill text-warning me-1"></i><strong>Ứng dụng thực tiễn:</strong> ${escapeHtml(lesson.applicationNote || '')}</div>
    `;
    renderMath(theoryHost);

    if (markDoneBtn) {
      markDoneBtn.disabled = isCompleted;
      markDoneBtn.innerHTML = isCompleted
        ? '<i class="bi bi-check2-circle"></i> Đã hoàn thành bài học'
        : '<i class="bi bi-check-lg"></i> Đánh dấu Hoàn thành (+40 XP)';
    }

    if (noteArea) {
      try {
        noteArea.value = localStorage.getItem(`calculuslab_note_${session.user.id}_${lesson.id}`) || '';
      } catch {
        noteArea.value = '';
      }
    }

    engine.stopAnimation();
    syncSlidersFromLesson(lesson);
    engine.setExpression(lesson.formula);
    engine.updateParams({
      x0: lesson.defaultX0 ?? 1.0,
      dx: lesson.defaultDx ?? 0.6,
      a: lesson.defaultA ?? -1.5,
      b: lesson.defaultB ?? 2.0,
      n: lesson.defaultN ?? 12
    });
  }

  lessonSelect.addEventListener('change', () => {
    const selected = published.find((l) => Number(l.id) === Number(lessonSelect.value));
    if (selected) renderLessonDetails(selected);
  });

  const playSecantBtn = document.getElementById('playSecantAnimBtn');
  const playRiemannBtn = document.getElementById('playRiemannAnimBtn');

  function syncAnimationButtons({ isPlaying, mode }) {
    if (playSecantBtn) {
      const active = isPlaying && mode === 'secant';
      playSecantBtn.className = `btn ${active ? 'btn-primary' : 'btn-soft-primary'} btn-sm`;
      playSecantBtn.innerHTML = active
        ? '<i class="bi bi-pause-fill"></i> Tạm dừng Δx → 0'
        : '<i class="bi bi-play-fill"></i> Mô phỏng hội tụ Δx → 0';
    }
    if (playRiemannBtn) {
      const active = isPlaying && mode === 'riemann';
      playRiemannBtn.className = `btn ${active ? 'btn-primary' : 'btn-soft-primary'} btn-sm`;
      playRiemannBtn.innerHTML = active
        ? '<i class="bi bi-pause-fill"></i> Tạm dừng Riemann'
        : '<i class="bi bi-play-fill"></i> Mô phỏng Riemann n: 4 → 60';
    }
  }

  playSecantBtn?.addEventListener('click', () => {
    const secSw = document.getElementById('toggleSecantSwitch');
    const tanSw = document.getElementById('toggleTangentSwitch');
    if (secSw) secSw.checked = true;
    if (tanSw) tanSw.checked = true;
    engine.toggleConvergenceAnimation('secant', {
      onStep: ({ dx }) => {
        const inp = document.getElementById('sliderDx');
        const lbl = document.getElementById('valDx');
        if (inp) inp.value = String(dx);
        if (lbl) lbl.textContent = Number(dx).toFixed(2);
      },
      onStateChange: syncAnimationButtons
    });
  });

  playRiemannBtn?.addEventListener('click', () => {
    const rieSw = document.getElementById('toggleRiemannSwitch');
    if (rieSw) rieSw.checked = true;
    engine.toggleConvergenceAnimation('riemann', {
      onStep: ({ n }) => {
        const inp = document.getElementById('sliderN');
        const lbl = document.getElementById('valN');
        if (inp) inp.value = String(n);
        if (lbl) lbl.textContent = String(n);
      },
      onStateChange: syncAnimationButtons
    });
  });

  // Sự kiện kéo 5 thanh trượt x₀, Δx, a, b, n (giữ cận tích phân a < b hợp lệ)
  const bindSlider = (inputId, labelId, paramKey) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('input', () => {
      if (paramKey === 'dx' || paramKey === 'n') {
        engine.stopAnimation();
      }
      let nextVal = Number(el.value);
      const minVal = el.min !== '' ? Number(el.min) : -Infinity;
      const maxVal = el.max !== '' ? Number(el.max) : Infinity;
      if (paramKey === 'a') {
        const bEl = document.getElementById('sliderB');
        const curB = bEl ? Number(bEl.value) : 2.2;
        if (nextVal >= curB - 0.1) {
          nextVal = Math.max(minVal, Number((curB - 0.2).toFixed(1)));
          el.value = String(nextVal);
        }
      } else if (paramKey === 'b') {
        const aEl = document.getElementById('sliderA');
        const curA = aEl ? Number(aEl.value) : -1.5;
        if (nextVal <= curA + 0.1) {
          nextVal = Math.min(maxVal, Number((curA + 0.2).toFixed(1)));
          el.value = String(nextVal);
        }
      }
      const lbl = document.getElementById(labelId);
      if (lbl) lbl.textContent = String(nextVal);
      engine.updateParams({ [paramKey]: nextVal });
    });
  };
  bindSlider('sliderX0', 'valX0', 'x0');
  bindSlider('sliderDx', 'valDx', 'dx');
  bindSlider('sliderA', 'valA', 'a');
  bindSlider('sliderB', 'valB', 'b');
  bindSlider('sliderN', 'valN', 'n');

  document.getElementById('riemannMethodSelect')?.addEventListener('change', (e) => {
    engine.updateParams({ riemannMethod: e.target.value });
  });

  document.getElementById('toggleTangentSwitch')?.addEventListener('change', (e) => {
    engine.updateParams({ showTangent: e.target.checked });
  });
  document.getElementById('toggleSecantSwitch')?.addEventListener('change', (e) => {
    engine.updateParams({ showSecant: e.target.checked });
  });
  document.getElementById('toggleRiemannSwitch')?.addEventListener('change', (e) => {
    engine.updateParams({ showRiemann: e.target.checked });
  });
  document.getElementById('toggleDerivativeSwitch')?.addEventListener('change', (e) => {
    engine.updateParams({ showDerivative: e.target.checked });
  });

  document.getElementById('lessonZoomInBtn')?.addEventListener('click', () => engine.zoom(1.18));
  document.getElementById('lessonZoomOutBtn')?.addEventListener('click', () => engine.zoom(0.84));
  document.getElementById('lessonResetGraphBtn')?.addEventListener('click', () => engine.resetView());

  const lessonFormulaInput = document.getElementById('lessonFormulaInput');
  const lessonFormulaFeedback = document.getElementById('lessonFormulaFeedback');

  lessonFormulaInput?.addEventListener('input', () => {
    lessonFormulaInput.classList.remove('is-invalid');
  });

  document.getElementById('lessonFormulaForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const expr = (lessonFormulaInput?.value || '').trim();
    if (!expr) {
      if (lessonFormulaFeedback) lessonFormulaFeedback.textContent = 'Vui lòng nhập biểu thức hàm số f(x).';
      lessonFormulaInput?.classList.add('is-invalid');
      return;
    }
    try {
      engine.setExpression(expr);
      lessonFormulaInput?.classList.remove('is-invalid');
      showToast(`Đã cập nhật hàm số y = ${expr}`, 'success');
    } catch (err) {
      if (lessonFormulaFeedback) lessonFormulaFeedback.textContent = err.message;
      lessonFormulaInput?.classList.add('is-invalid');
      showToast(err.message, 'danger');
    }
  });

  document.querySelectorAll('[data-lesson-formula]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const expr = String(chip.dataset.lessonFormula || '').trim();
      if (!expr) return;
      try {
        engine.setExpression(expr);
        if (lessonFormulaInput) {
          lessonFormulaInput.value = expr;
          lessonFormulaInput.classList.remove('is-invalid');
        }
        showToast(`Đã nạp hàm mẫu y = ${expr}`, 'info');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  });

  markDoneBtn?.addEventListener('click', async () => {
    if (!currentLesson) return;
    await withSubmitLock(markDoneBtn, async () => {
      try {
        const doneSet = new Set(session.user.completedLessonIds || []);
        doneSet.add(Number(currentLesson.id));
        const updatedList = Array.from(doneSet);
        const nextXp = Number(session.user.xp ?? 0) + 40;
        const nextHistory = [
          ...(Array.isArray(session.user.xpHistory) ? session.user.xpHistory : []),
          {
            id: Date.now(),
            title: `Hoàn thành bài giảng: ${currentLesson.title}`,
            delta: 40,
            balanceAfter: nextXp,
            type: 'earn',
            createdAt: new Date().toISOString()
          }
        ];
        await recalculateStudentAcademicMetrics(session.user.id, {
          completedLessonIds: updatedList,
          xp: nextXp,
          xpHistory: nextHistory
        });
        const updatedUser = await updateCurrentUserProfile({
          completedLessonIds: updatedList,
          xp: nextXp,
          xpHistory: nextHistory
        });
        session.user = updatedUser;
        launchFormulaConfetti(false);
        renderLessonDetails(currentLesson);
        showToast('Chúc mừng! Bạn đã hoàn thành bài giảng và nhận +40 XP.', 'success');
      } catch (err) {
        showToast(err?.message || 'Không thể lưu tiến độ hoàn thành bài giảng.', 'danger');
      }
    });
  });

  const noteStatusEl = document.getElementById('lessonNoteStatus');
  const persistCurrentNote = (silent = false) => {
    if (!noteArea || !currentLesson) return;
    try {
      localStorage.setItem(`calculuslab_note_${session.user.id}_${currentLesson.id}`, noteArea.value);
    } catch {
      if (!silent) showToast('Không thể lưu ghi chú do bộ nhớ cục bộ trình duyệt bị giới hạn.', 'warning');
      return;
    }
    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    if (noteStatusEl) {
      noteStatusEl.textContent = silent ? `Đã tự động lưu nháp lúc ${timeStr}.` : `Đã lưu ghi chú lúc ${timeStr}.`;
    }
    if (!silent) showToast('Đã lưu ghi chú cá nhân cho bài học này.', 'success');
  };

  let noteAutosaveTimer = null;
  noteArea?.addEventListener('input', () => {
    if (noteStatusEl) noteStatusEl.textContent = 'Đang nhập ghi chú...';
    clearTimeout(noteAutosaveTimer);
    noteAutosaveTimer = setTimeout(() => persistCurrentNote(true), 600);
  });

  document.getElementById('saveLessonNoteBtn')?.addEventListener('click', () => {
    clearTimeout(noteAutosaveTimer);
    persistCurrentNote(false);
  });

  if (currentLesson) {
    renderLessonDetails(currentLesson);
  } else {
    const reqCourse = courses.find((c) => Number(c.id) === requestedCourseId);
    theoryHost.innerHTML = renderEmptyState({
      icon: 'bi-journal-x',
      title: `Học phần ${reqCourse ? reqCourse.code : ''} chưa có bài giảng xuất bản`,
      message: 'Bài giảng của học phần này đang trong quá trình biên soạn hoặc chờ Quản trị viên phê duyệt. Bạn có thể chọn một bài giảng đã xuất bản khác ở danh sách phía trên.',
      actionText: 'Mở bài giảng đã xuất bản đầu tiên',
      actionId: 'fallbackFirstPublishedLessonBtn'
    });
    if (markDoneBtn) {
      markDoneBtn.disabled = true;
      markDoneBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Chưa có bài giảng';
    }
    document.getElementById('fallbackFirstPublishedLessonBtn')?.addEventListener('click', () => {
      lessonSelect.innerHTML = buildLessonOptionsHtml(published[0].id);
      renderLessonDetails(published[0]);
    });
  }
}

/* ---------- 3. LUYỆN TẬP LỜI GIẢI TỪNG BƯỚC & NỘP BÀI TẬP (practice.html) ---------- */
/**
 * Khởi tạo trang Luyện tập lời giải từng bước & Nộp bài tập (pages/practice.html): mở từng bước highlight, lưu nháp tự luận và chấm điểm.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initPracticePage(session) {
  const stepHost = document.getElementById('stepProblemHost');
  const mcqHost = document.getElementById('mcqPracticeHost');
  const searchInput = document.getElementById('practiceSearchInput');
  const courseFilter = document.getElementById('practiceCourseFilter');
  const diffFilter = document.getElementById('practiceDifficultyFilter');
  const assignmentSelect = document.getElementById('submitAssignmentSelect');
  const essayForm = document.getElementById('submitAssignmentForm');

  if (!stepHost) return;
  stepHost.innerHTML = renderLoadingSkeleton(2);

  let questions = [];
  let assignments = [];
  let courses = [];
  try {
    [questions, assignments, courses] = await Promise.all([
      getCollection('questions'),
      getCollection('assignments'),
      getCollection('courses')
    ]);
  } catch (err) {
    stepHost.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  // Nạp động danh sách học phần cho bộ lọc #practiceCourseFilter từ DB
  if (courseFilter) {
    const prevCourseVal = courseFilter.value || 'ALL';
    courseFilter.innerHTML = [
      '<option value="ALL">Tất cả học phần</option>',
      ...courses
        .filter((c) => c.status !== 'archived')
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`)
    ].join('');
    if ([...courseFilter.options].some((o) => o.value === prevCourseVal)) {
      courseFilter.value = prevCourseVal;
    }
  }

  // Trạng thái chỉ số bước đang mở của từng bài tự luận (mặc định mở Bước 1 = index 0)
  const stepProgressMap = {};

  function getFilteredActiveQuestions() {
    const cId = courseFilter?.value || 'ALL';
    const diff = diffFilter?.value || 'ALL';
    const kw = (searchInput?.value || '').trim().toLowerCase();

    return questions.filter((q) => {
      if (q.status === 'archived') return false;
      const matchCourse = cId === 'ALL' || Number(q.courseId) === Number(cId);
      const matchDiff = diff === 'ALL' || q.difficulty === diff;
      const matchKw =
        !kw ||
        String(q.prompt || '').toLowerCase().includes(kw) ||
        String(q.topic || '').toLowerCase().includes(kw) ||
        String(q.promptLatex || '').toLowerCase().includes(kw);
      return matchCourse && matchDiff && matchKw;
    });
  }

  // Tách renderStepProblems() độc lập để bấm Bước trước / Bước tiếp không làm mất kết quả trắc nghiệm bên phải
  function renderStepProblems() {
    const stepQuestions = getFilteredActiveQuestions().filter((q) => q.type === 'step');

    if (stepQuestions.length === 0) {
      stepHost.innerHTML = renderEmptyState({
        title: 'Không có bài tập tự luận từng bước khớp bộ lọc',
        actionId: 'resetPracticeFilterBtn'
      });
      document.getElementById('resetPracticeFilterBtn')?.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (courseFilter) courseFilter.value = 'ALL';
        if (diffFilter) diffFilter.value = 'ALL';
        renderPracticeLists();
      });
      return;
    }

    stepHost.innerHTML = stepQuestions
      .map((q) => {
        const stepsList = Array.isArray(q.steps) ? q.steps : [];
        const totalSteps = Math.max(1, stepsList.length);
        const currentIdx = Math.min(totalSteps - 1, Math.max(0, stepProgressMap[q.id] ?? 0));
        const isLastStep = currentIdx >= totalSteps - 1;

        return `
          <article class="cl-card mb-3" data-step-card="${q.id}">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div class="d-flex gap-2 align-items-center">
                <span class="cl-badge cl-badge-primary">${escapeHtml(q.topic)}</span>
                <span class="cl-badge cl-badge-accent">${escapeHtml(q.difficulty)}</span>
              </div>
              <span class="small fw-bold text-secondary tabular-nums">Tiến trình: Bước ${currentIdx + 1}/${totalSteps}</span>
            </div>

            <p class="fw-medium mb-2">${escapeHtml(q.prompt)}</p>
            <div class="p-3 rounded-3 border bg-body-tertiary text-center mb-3" data-latex="${escapeHtml(q.promptLatex)}" data-display="true"></div>

            <!-- Các bước biến đổi: Chỉ mở tới currentIdx, các bước sau bị khóa & không lộ đáp án cuối -->
            <div class="d-flex flex-column gap-2 mb-3">
              ${(q.steps || [])
                .map((st, idx) => {
                  const isUnlocked = idx <= currentIdx;
                  const isCurrent = idx === currentIdx;
                  return `
                    <div class="cl-step-item ${isCurrent ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}">
                      <div class="fw-bold small mb-1">${escapeHtml(st.title)}</div>
                      ${
                        isUnlocked
                          ? `
                            <div class="small mb-2">${escapeHtml(st.detail)}</div>
                            <div class="p-2 rounded bg-body text-center" data-latex="${escapeHtml(st.latex)}"></div>
                          `
                          : `<div class="small text-secondary">Nhấn "Bước tiếp" sau khi tự nháp để mở khóa bước biến đổi này.</div>`
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>

            <!-- Kết luận đáp án chỉ hiện khi đã đi tới bước cuối cùng -->
            <div class="px-3 py-2 rounded-3 border mb-3 ${isLastStep ? 'bg-success-subtle border-success' : 'bg-body-tertiary'}">
              ${
                isLastStep
                  ? `<strong class="text-success"><i class="bi bi-check-circle-fill me-1"></i>Đáp án cuối cùng:</strong> <span class="fw-bold">${escapeHtml(q.finalAnswer)}</span>`
                  : `<span class="small text-secondary"><i class="bi bi-eye-slash me-1"></i>Đáp án cuối cùng được ẩn cho tới khi bạn hoàn thành Bước ${totalSteps}.</span>`
              }
            </div>

            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-auto">
              <button type="button" class="btn btn-outline-neutral btn-sm" data-step-reset="${q.id}" ${currentIdx === 0 ? 'disabled' : ''}>
                <i class="bi bi-arrow-counterclockwise"></i> Làm lại
              </button>
              <div class="d-flex gap-2">
                <button type="button" class="btn btn-outline-neutral btn-sm" data-step-prev="${q.id}" ${currentIdx === 0 ? 'disabled' : ''}>
                  ← Bước trước
                </button>
                <button type="button" class="btn btn-primary btn-sm" data-step-next="${q.id}" ${isLastStep ? 'disabled' : ''}>
                  Bước tiếp →
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    renderMath(stepHost);

    stepHost.querySelectorAll('[data-step-prev]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.dataset.stepPrev);
        stepProgressMap[id] = Math.max(0, (stepProgressMap[id] ?? 0) - 1);
        renderStepProblems();
      };
    });
    stepHost.querySelectorAll('[data-step-next]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.dataset.stepNext);
        const q = stepQuestions.find((item) => Number(item.id) === id);
        stepProgressMap[id] = Math.min((q?.steps?.length || 1) - 1, (stepProgressMap[id] ?? 0) + 1);
        renderStepProblems();
      };
    });
    stepHost.querySelectorAll('[data-step-reset]').forEach((btn) => {
      btn.onclick = () => {
        stepProgressMap[Number(btn.dataset.stepReset)] = 0;
        renderStepProblems();
      };
    });
  }

  function renderMcqPractice() {
    if (!mcqHost) return;
    const mcqQuestions = getFilteredActiveQuestions().filter((q) => q.type === 'mcq');
    if (mcqQuestions.length === 0) {
      mcqHost.innerHTML = renderEmptyState({ title: 'Không có câu hỏi trắc nghiệm khớp bộ lọc' });
      return;
    }

    mcqHost.innerHTML = mcqQuestions
      .map(
        (q, idx) => `
        <div class="cl-card mb-3" data-mcq-box="${q.id}">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="cl-badge cl-badge-primary">Câu ${idx + 1} · ${escapeHtml(q.topic)}</span>
            <span class="cl-badge cl-badge-accent">${escapeHtml(q.difficulty)}</span>
          </div>
          <p class="fw-medium mb-2">${escapeHtml(q.prompt)}</p>
          <div class="d-grid gap-2 mb-2">
            ${(q.options || [])
              .map(
                (opt, optIdx) => `
                <button type="button" class="btn btn-outline-neutral text-start justify-content-start" data-mcq-choice="${q.id}" data-opt-idx="${optIdx}">
                  <strong class="me-2">${String.fromCharCode(65 + optIdx)}.</strong> ${escapeHtml(opt)}
                </button>
              `
              )
              .join('')}
          </div>
          <div class="small mt-2" id="mcqFeedback_${q.id}" hidden></div>
        </div>
      `
      )
      .join('');

    renderMath(mcqHost);
    mcqHost.querySelectorAll('[data-mcq-choice]').forEach((btn) => {
      btn.onclick = () => {
        const qId = Number(btn.dataset.mcqChoice);
        const chosen = Number(btn.dataset.optIdx);
        const q = mcqQuestions.find((item) => Number(item.id) === qId);
        const fb = document.getElementById(`mcqFeedback_${qId}`);
        if (!q || !fb) return;

        const isRight = chosen === Number(q.correctIndex);
        const cardEl = btn.closest('[data-mcq-box]');
        cardEl?.querySelectorAll('[data-mcq-choice]').forEach((choiceBtn) => {
          choiceBtn.classList.remove('btn-primary', 'btn-outline-danger', 'btn-outline-success');
          choiceBtn.classList.add('btn-outline-neutral');
          choiceBtn.setAttribute('aria-pressed', 'false');
        });
        btn.classList.remove('btn-outline-neutral');
        btn.classList.add(isRight ? 'btn-outline-success' : 'btn-outline-danger');
        btn.setAttribute('aria-pressed', 'true');
        fb.hidden = false;
        fb.className = `px-3 py-2 rounded-3 small mt-2 ${isRight ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`;
        fb.innerHTML = `<strong>${isRight ? 'Chính xác!' : 'Chưa đúng.'}</strong> ${escapeHtml(q.explanation || '')}`;
        renderMath(fb);
      };
    });
  }

  function renderPracticeLists() {
    renderStepProblems();
    renderMcqPractice();
  }

  // Đổ danh sách bài tập đang mở để Sinh viên nộp tự luận cho Giảng viên chấm
  const essayInputEl = document.getElementById('studentEssayInput');
  const charCountEl = document.getElementById('studentEssayCharCount');
  const draftHintEl = document.getElementById('studentEssayDraftHint');

  const getDraftKey = () => {
    const aId = Number(assignmentSelect?.value || 0);
    return aId > 0 ? `calculuslab_essay_draft_${session.user.id}_${aId}` : '';
  };

  const updateEssayCharCount = () => {
    if (!charCountEl) return;
    const len = (essayInputEl?.value || '').trim().length;
    charCountEl.textContent = `${len} / 15+ ký tự`;
    charCountEl.className = `cl-caption tabular-nums ${len >= 15 ? 'text-success fw-medium' : 'text-secondary'}`;
  };

  const restoreEssayDraft = () => {
    if (!essayInputEl) return;
    const key = getDraftKey();
    let saved = '';
    if (key) {
      try {
        saved = localStorage.getItem(key) || '';
      } catch {
        saved = '';
      }
    }
    essayInputEl.value = saved;
    updateEssayCharCount();
    if (draftHintEl) {
      draftHintEl.textContent = saved
        ? 'Đã khôi phục bản nháp bài tự luận bạn đang làm dở.'
        : 'Bản nháp bài tự luận được tự động lưu theo bài tập đã chọn.';
    }
  };

  if (assignmentSelect) {
    const openAssignments = assignments.filter((a) => a.status === 'active');
    assignmentSelect.innerHTML = openAssignments.length
      ? openAssignments.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.title)} (Hạn: ${formatDate(a.dueDate)})</option>`).join('')
      : '<option value="">Hiện không có bài tập nào đang mở nộp</option>';
    restoreEssayDraft();
  }

  let essayDraftTimer = null;
  assignmentSelect?.addEventListener('change', () => {
    assignmentSelect.classList.remove('is-invalid');
    restoreEssayDraft();
  });
  essayInputEl?.addEventListener('input', () => {
    essayInputEl.classList.remove('is-invalid');
    updateEssayCharCount();
    clearTimeout(essayDraftTimer);
    essayDraftTimer = setTimeout(() => {
      const key = getDraftKey();
      if (!key) return;
      const val = essayInputEl.value;
      if (val.trim()) {
        localStorage.setItem(key, val);
        const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        if (draftHintEl) draftHintEl.textContent = `Đã tự động lưu nháp lúc ${timeStr}.`;
      } else {
        localStorage.removeItem(key);
        if (draftHintEl) draftHintEl.textContent = 'Bản nháp bài tự luận được tự động lưu theo bài tập đã chọn.';
      }
    }, 450);
  });

  essayForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const assignmentId = Number(assignmentSelect?.value || 0);
    const answerText = (essayInputEl?.value || '').trim();
    const assignValid = Number.isFinite(assignmentId) && assignmentId > 0;
    const essayValid = answerText.length >= 15;

    assignmentSelect?.classList.toggle('is-invalid', !assignValid);
    essayInputEl?.classList.toggle('is-invalid', !essayValid);

    if (!assignValid || !essayValid) {
      showToast('Vui lòng chọn bài tập đang mở và trình bày lời giải tối thiểu 15 ký tự.', 'danger');
      return;
    }

    const submitBtn = document.getElementById('submitAssignmentBtn') || essayForm.querySelector('[type="submit"]');
    await withSubmitLock(submitBtn, async () => {
      try {
        const targetAssign = assignments.find((a) => Number(a.id) === assignmentId);
        const targetCourse = courses.find((c) => Number(c.id) === Number(targetAssign?.courseId));
        await createRecord('submissions', {
          studentId: session.user.id,
          studentName: session.user.fullName,
          studentEmail: session.user.email,
          courseId: targetAssign?.courseId || 1,
          targetType: 'assignment',
          targetId: assignmentId,
          targetTitle: targetAssign?.title || 'Bài tập tự luận',
          submittedAt: new Date().toISOString(),
          score: null,
          maxScore: targetAssign?.maxScore || 10,
          tabSwitches: 0,
          essayAnswer: answerText,
          feedback: '',
          weakWarning: false,
          status: 'pending'
        });

        await pushNotification({
          userId: targetCourse?.lecturerId || 3,
          role: 'lecturer',
          type: 'submission',
          title: `Bài nộp mới từ ${session.user.fullName}`,
          message: `${session.user.fullName} vừa nộp lời giải cho "${targetAssign?.title}".`,
          link: 'pages/grading.html'
        });

        if (essayInputEl) {
          const draftKey = getDraftKey();
          if (draftKey) {
            try {
              localStorage.removeItem(draftKey);
            } catch {
              // Bỏ qua nếu bộ nhớ bị hạn chế
            }
          }
          essayInputEl.value = '';
          essayInputEl.classList.remove('is-invalid');
          updateEssayCharCount();
          if (draftHintEl) draftHintEl.textContent = 'Bài đã được gửi và bản nháp đã được dọn sạch.';
        }
        showToast('Đã nộp bài tự luận thành công! Giảng viên sẽ chấm điểm trong mục Chấm bài.', 'success');
      } catch (err) {
        showToast(err?.message || 'Không thể gửi bài nộp lúc này. Bản nháp của bạn vẫn được giữ nguyên.', 'danger');
      }
    });
  });

  let practiceSearchTimer = null;
  searchInput?.addEventListener('input', () => {
    clearTimeout(practiceSearchTimer);
    practiceSearchTimer = setTimeout(renderPracticeLists, 250);
  });
  courseFilter?.addEventListener('change', renderPracticeLists);
  diffFilter?.addEventListener('change', renderPracticeLists);
  renderPracticeLists();
}

/* ---------- 4. PHÒNG THI ẢO BẤM GIỜ & GIÁM SÁT CHUYỂN TAB (exam-taking.html) ---------- */
/**
 * Khởi tạo Phòng thi ảo bấm giờ (pages/exam-taking.html): đồng hồ đếm ngược, cảnh báo chuyển tab và tự động chấm điểm nộp bài.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initExamTakingPage(session) {
  const lobbyHost = document.getElementById('examLobbyHost');
  const roomHost = document.getElementById('examRoomHost');
  const resultHost = document.getElementById('examResultHost');
  if (!lobbyHost) return;

  lobbyHost.innerHTML = renderLoadingSkeleton(2);
  let exams = [];
  let questions = [];
  let sysSettings = {};
  try {
    [exams, questions, sysSettings] = await Promise.all([
      getCollection('exams'),
      getCollection('questions'),
      getCollection('settings').catch(() => ({}))
    ]);
  } catch (err) {
    lobbyHost.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  let activeExam = null;
  let examQuestions = [];
  let answers = {};
  let currentQuestionIdx = 0;
  let remainingSec = 0;
  let timerId = null;
  let tabSwitches = 0;
  let isExamRunning = false;
  let fullscreenSupportedAndEntered = false;
  let suppressFullscreenPenalty = false;
  let lastViolationTime = 0;

  function getEffectiveMaxTabSwitches(ex) {
    const sysLimit = Number(sysSettings?.maxExamTabSwitches);
    if (Number.isFinite(sysLimit) && sysLimit > 0) return sysLimit;
    return Number(ex?.maxTabSwitches) || 3;
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  async function requestExamFullscreen() {
    const docEl = document.documentElement;
    try {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
        fullscreenSupportedAndEntered = true;
        return true;
      }
      if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
        fullscreenSupportedAndEntered = true;
        return true;
      }
    } catch {
      fullscreenSupportedAndEntered = false;
    }
    return false;
  }

  async function exitExamFullscreen() {
    try {
      if (getFullscreenElement()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      }
    } catch {
      // Bỏ qua nếu trình duyệt đã thoát fullscreen
    }
  }

  function recordExamViolation(reasonText, showFsOverlay = false) {
    if (!isExamRunning || !activeExam) return;
    const maxAllowed = getEffectiveMaxTabSwitches(activeExam);
    const now = Date.now();
    // Chống cộng đúp khi thoát fullscreen và chuyển tab xảy ra đồng thời
    if (now - lastViolationTime > 450) {
      lastViolationTime = now;
      tabSwitches += 1;
    }

    const badge = document.getElementById('examTabSwitchBadge');
    if (badge) {
      badge.innerHTML = `<i class="bi bi-exclamation-triangle-fill"></i> Cảnh báo: ${tabSwitches}/${maxAllowed}`;
    }

    if (tabSwitches >= maxAllowed) {
      showToast(`Bạn đã vượt quá giới hạn vi phạm (${tabSwitches}/${maxAllowed} lần). Hệ thống tự động thu bài!`, 'danger');
      finishExam(true);
      return;
    }

    showToast(`${reasonText} (Cảnh báo ${tabSwitches}/${maxAllowed})`, 'warning');

    if (showFsOverlay) {
      const overlay = document.getElementById('examFullscreenGuardOverlay');
      const countEl = document.getElementById('examFsViolationCountText');
      if (countEl) {
        countEl.textContent = `${tabSwitches}/${maxAllowed}`;
      }
      if (overlay) {
        overlay.hidden = false;
      }
    }
  }

  // Cảnh báo trình duyệt nếu thí sinh đóng/tải lại trang khi đang làm bài thi
  window.addEventListener('beforeunload', (e) => {
    if (!isExamRunning) return;
    e.preventDefault();
    e.returnValue = '';
  });

  // Giám sát chuyển tab bằng Page Visibility API
  document.addEventListener('visibilitychange', () => {
    if (!isExamRunning || document.visibilityState !== 'hidden') return;
    recordExamViolation('Cảnh báo giám sát: Bạn vừa chuyển khỏi tab phòng thi', false);
  });

  // Giám sát thoát chế độ toàn màn hình (Fullscreen API) — bỏ qua khi Modal xác nhận nộp bài đang mở
  const onFullscreenChange = () => {
    if (!isExamRunning) return;
    const confirmModalEl = document.getElementById('clConfirmModal');
    const isConfirmModalOpen =
      suppressFullscreenPenalty || Boolean(confirmModalEl?.classList.contains('show'));

    if (!getFullscreenElement() && fullscreenSupportedAndEntered) {
      if (isConfirmModalOpen) return;
      recordExamViolation('Cảnh báo giám sát: Bạn đã thoát chế độ toàn màn hình khi chưa nộp bài', true);
    } else if (getFullscreenElement()) {
      const overlay = document.getElementById('examFullscreenGuardOverlay');
      if (overlay) overlay.hidden = true;
    }
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  const EXAM_QUESTION_TYPES = new Set(['mcq', 'true_false', 'short_answer']);

  /**
   * Phân tích đáp án trả lời ngắn dạng số nguyên (a, -a), phân số (a/b, -a/b) hoặc số thập phân làm tròn.
   * Không chấp nhận chữ cái / hằng số ký tự.
   * @param {string|number} raw Chuỗi đáp án sinh viên nhập
   * @returns {number|null}
   */
  function parseNumericShortAnswer(raw) {
    const cleaned = String(raw ?? '').trim().replace(/\s+/g, '').replace(/,/g, '.');
    if (!cleaned) return null;
    if (/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) {
      const val = Number(cleaned);
      return Number.isFinite(val) ? val : null;
    }
    const fracMatch = cleaned.match(/^([+-]?\d+)\/([+-]?\d+)$/);
    if (fracMatch) {
      const num = Number(fracMatch[1]);
      const den = Number(fracMatch[2]);
      if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
      return num / den;
    }
    return null;
  }

  function isQuestionAnswered(q, val) {
    if (!q) return false;
    if (q.type === 'short_answer') {
      return typeof val === 'string' && val.trim().length > 0;
    }
    return val !== undefined && val !== null && val !== '';
  }

  function isExamAnswerCorrect(q, userAns) {
    if (!q || !isQuestionAnswered(q, userAns)) return false;
    if (q.type === 'short_answer') {
      const parsed = parseNumericShortAnswer(userAns);
      const expected = Number(q.expectedValue);
      const tol = Number.isFinite(Number(q.tolerance)) ? Number(q.tolerance) : 0.01;
      if (parsed === null || !Number.isFinite(expected)) return false;
      return Math.abs(parsed - expected) <= tol;
    }
    return Number(userAns) === Number(q.correctIndex);
  }

  function getExamQuestionTypeBadge(type) {
    if (type === 'true_false') return { label: 'Phần II · Đúng / Sai', cls: 'cl-badge-warning' };
    if (type === 'short_answer') return { label: 'Phần III · Trả lời ngắn', cls: 'cl-badge-primary' };
    return { label: 'Phần I · Trắc nghiệm', cls: 'cl-badge-accent' };
  }

  function countValidExamQuestions(ex) {
    const matched = questions.filter((q) => (ex.questionIds || []).includes(Number(q.id)) && EXAM_QUESTION_TYPES.has(q.type));
    return matched.length || (ex.questionIds || []).length;
  }

  function formatExamCompositionLabel(ex) {
    const matched = questions.filter((q) => (ex.questionIds || []).includes(Number(q.id)) && EXAM_QUESTION_TYPES.has(q.type));
    const mcq = matched.filter((q) => q.type === 'mcq').length;
    const tf = matched.filter((q) => q.type === 'true_false').length;
    const sa = matched.filter((q) => q.type === 'short_answer').length;
    if (tf > 0 || sa > 0) {
      return `${matched.length} câu (${mcq} TN · ${tf} Đ/S · ${sa} TLN)`;
    }
    return `${countValidExamQuestions(ex)} câu trắc nghiệm`;
  }

  function renderLobby() {
    document.body.classList.remove('cl-exam-focus-mode');
    lobbyHost.hidden = false;
    roomHost.hidden = true;
    resultHost.hidden = true;

    const requestedExamId = Number(new URLSearchParams(window.location.search).get('examId'));
    const inMaintenance = Boolean(sysSettings?.maintenanceMode);

    if (!Array.isArray(exams) || exams.length === 0) {
      lobbyHost.innerHTML = renderEmptyState({
        icon: 'bi-clipboard2-x',
        title: 'Hiện chưa có đề kiểm tra nào trong sảnh thi',
        message: 'Các đề kiểm tra bấm giờ sẽ xuất hiện tại đây ngay khi Giảng viên phát hành. Bạn có thể ôn tập trước ở mục Luyện tập hoặc Flashcards.'
      });
      return;
    }

    lobbyHost.innerHTML = `
      ${
        inMaintenance
          ? `
          <div class="alert alert-warning d-flex align-items-center gap-2 mb-3">
            <i class="bi bi-cone-striped fs-5"></i>
            <span class="small"><strong>Hệ thống phòng thi đang trong chế độ bảo trì định kỳ:</strong> Quản trị viên tạm khóa mở lượt thi mới. Vui lòng quay lại sau!</span>
          </div>
        `
          : ''
      }
      <div class="row g-3">
        ${exams
          .map((ex) => {
            const isAvailable = ex.status === 'active' && !inMaintenance;
            const compositionLabel = formatExamCompositionLabel(ex);
            const maxAllowed = getEffectiveMaxTabSwitches(ex);
            const isTarget = Number(ex.id) === requestedExamId;
            return `
              <div class="col-12 col-md-6 col-lg-4" id="examCard_${ex.id}">
                <article class="cl-card ${isTarget ? 'border-primary' : ''}">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="cl-badge cl-badge-primary">${escapeHtml(ex.code)}</span>
                    ${renderStatusBadge(ex.status)}
                  </div>
                  <h2 class="h6 fw-bold mb-2">${escapeHtml(ex.title)}</h2>
                  <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(ex.description)}</p>
                  <div class="small text-secondary mb-3 tabular-nums">
                    <div><i class="bi bi-stopwatch me-1"></i>Thời gian: <strong>${escapeHtml(ex.durationMin)} phút</strong></div>
                    <div><i class="bi bi-shield-exclamation me-1"></i>Giới hạn vi phạm: <strong>${escapeHtml(maxAllowed)} lần</strong></div>
                    <div><i class="bi bi-list-ol me-1"></i>Cấu trúc: <strong>${escapeHtml(compositionLabel)}</strong></div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-primary w-100"
                    data-start-exam="${escapeHtml(ex.id)}"
                    ${!isAvailable ? 'disabled' : ''}
                  >
                    <i class="bi bi-arrows-fullscreen"></i> ${inMaintenance ? 'Đang bảo trì hệ thống' : isAvailable ? 'Bắt đầu làm bài bấm giờ' : 'Đề thi đã đóng / hủy'}
                  </button>
                </article>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    lobbyHost.querySelectorAll('[data-start-exam]').forEach((btn) => {
      btn.onclick = () => startExam(Number(btn.dataset.startExam));
    });

    if (requestedExamId) {
      document.getElementById(`examCard_${requestedExamId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function startExam(examId) {
    activeExam = exams.find((e) => Number(e.id) === examId);
    if (!activeExam) return;
    const byId = new Map(questions.map((q) => [Number(q.id), q]));
    examQuestions = (activeExam.questionIds || [])
      .map((id) => byId.get(Number(id)))
      .filter((q) => q && EXAM_QUESTION_TYPES.has(q.type));
    if (examQuestions.length === 0) {
      examQuestions = questions.filter((q) => EXAM_QUESTION_TYPES.has(q.type)).slice(0, 10);
    }

    answers = {};
    currentQuestionIdx = 0;
    tabSwitches = 0;
    lastViolationTime = 0;
    fullscreenSupportedAndEntered = false;
    remainingSec = (activeExam.durationMin || 15) * 60;

    // Bật chế độ thi tập trung (ẩn Navbar, Sidebar, Footer) và gọi Fullscreen API
    document.body.classList.add('cl-exam-focus-mode');
    const enteredFs = await requestExamFullscreen();
    if (!enteredFs) {
      showToast('Trình duyệt hạn chế mở toàn màn hình tự động — đã kích hoạt giao diện thi tập trung.', 'info');
    }

    isExamRunning = true;
    lobbyHost.hidden = true;
    resultHost.hidden = true;
    roomHost.hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });

    renderExamRoom();
    clearInterval(timerId);
    timerId = setInterval(() => {
      remainingSec -= 1;
      const timerEl = document.getElementById('examCountdownDisplay');
      if (timerEl) {
        const m = String(Math.floor(Math.max(0, remainingSec) / 60)).padStart(2, '0');
        const s = String(Math.max(0, remainingSec) % 60).padStart(2, '0');
        timerEl.innerHTML = `<i class="bi bi-stopwatch-fill"></i> ${m}:${s}`;
      }
      if (remainingSec <= 0) {
        finishExam(true);
      }
    }, 1000);
  }

  function updatePaletteAndProgress() {
    const total = examQuestions.length;
    const answeredCount = examQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
    const unansweredCount = Math.max(0, total - answeredCount);
    const pct = Math.round((answeredCount / Math.max(1, total)) * 100);

    const ansEl = document.getElementById('paletteAnsweredCount');
    const unansEl = document.getElementById('paletteUnansweredCount');
    const barEl = document.getElementById('paletteProgressBar');
    if (ansEl) ansEl.textContent = String(answeredCount);
    if (unansEl) unansEl.textContent = String(unansweredCount);
    if (barEl) barEl.style.width = `${pct}%`;

    roomHost.querySelectorAll('[data-palette-idx]').forEach((btn) => {
      const idx = Number(btn.dataset.paletteIdx);
      const q = examQuestions[idx];
      const isAnswered = isQuestionAnswered(q, answers[q?.id]);
      btn.classList.toggle('is-answered', Boolean(isAnswered));
      btn.classList.toggle('is-current', idx === currentQuestionIdx);
      if (idx === currentQuestionIdx) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });

    roomHost.querySelectorAll('.cl-exam-question-card').forEach((card, idx) => {
      card.classList.toggle('is-current', idx === currentQuestionIdx);
    });
  }

  function renderExamRoom() {
    const m = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const s = String(remainingSec % 60).padStart(2, '0');
    const maxAllowed = getEffectiveMaxTabSwitches(activeExam);

    roomHost.innerHTML = `
      <!-- Thanh trạng thái thi toàn màn hình duy nhất ở trên cùng -->
      <header class="cl-exam-focus-topbar">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mx-auto" style="max-width: 1380px;">
          <div class="d-flex align-items-center gap-2">
            <span class="cl-badge cl-badge-primary">${escapeHtml(activeExam.code)}</span>
            <strong class="small fs-6">${escapeHtml(activeExam.title)}</strong>
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <span class="cl-badge cl-badge-warning tabular-nums" id="examTabSwitchBadge">
              <i class="bi bi-exclamation-triangle-fill"></i> Cảnh báo: ${tabSwitches}/${maxAllowed}
            </span>
            <span class="cl-badge cl-badge-rejected fs-6 tabular-nums cl-timer" id="examCountdownDisplay">
              <i class="bi bi-stopwatch-fill"></i> ${m}:${s}
            </span>
            <button type="button" class="btn btn-primary btn-sm" id="submitExamNowBtn">
              <i class="bi bi-send-check-fill"></i> Nộp bài
            </button>
          </div>
        </div>
      </header>

      <!-- Không gian làm bài 2 cột: Danh sách câu hỏi & Question Palette -->
      <div class="cl-exam-workspace">
        <div class="row g-4">
          <!-- Cột trái: Danh sách câu hỏi -->
          <div class="col-12 col-lg-8 col-xl-9">
            <div class="d-flex flex-column gap-3">
              ${examQuestions
                .map((q, idx) => {
                  const typeMeta = getExamQuestionTypeBadge(q.type);
                  let inputAreaHtml = '';
                  if (q.type === 'short_answer') {
                    inputAreaHtml = `
                      <div class="mt-2">
                        <label for="examShortInput_${q.id}" class="form-label small text-secondary mb-1">
                          Đáp số (chỉ nhập số nguyên <code>a</code>, <code>-a</code>, phân số <code>a/b</code>, <code>-a/b</code> hoặc số thập phân làm tròn):
                        </label>
                        <input
                          type="text"
                          id="examShortInput_${q.id}"
                          class="form-control tabular-nums"
                          style="max-width: 320px;"
                          inputmode="decimal"
                          autocomplete="off"
                          data-short-qid="${q.id}"
                          data-q-idx="${idx}"
                          placeholder="VD: 4, -3, 1/3, -1/4 hoặc 0.5"
                        />
                        <div class="invalid-feedback" id="examShortFeedback_${q.id}">
                          Chỉ chấp nhận số nguyên, phân số (a/b, -a/b) hoặc số thập phân — không nhập chữ cái.
                        </div>
                      </div>
                    `;
                  } else if (q.type === 'true_false') {
                    const tfOpts = Array.isArray(q.options) && q.options.length === 2 ? q.options : ['Đúng', 'Sai'];
                    inputAreaHtml = `
                      <div class="row g-2">
                        ${tfOpts
                          .map(
                            (opt, optIdx) => `
                            <div class="col-6 col-sm-4">
                              <label class="cl-exam-option-label px-3 py-2 border rounded-3 d-flex align-items-center justify-content-center gap-2 w-100 fw-medium" data-opt-label="${q.id}_${optIdx}">
                                <input type="radio" class="form-check-input m-0" name="exam_q_${q.id}" data-q-idx="${idx}" value="${optIdx}" />
                                <span><i class="bi ${optIdx === 0 ? 'bi-check-circle text-success' : 'bi-x-circle text-danger'} me-1"></i>${escapeHtml(opt)}</span>
                              </label>
                            </div>
                          `
                          )
                          .join('')}
                      </div>
                    `;
                  } else {
                    inputAreaHtml = `
                      <div class="row g-2">
                        ${(q.options || [])
                          .map(
                            (opt, optIdx) => `
                            <div class="col-12 col-md-6">
                              <label class="cl-exam-option-label px-3 py-2 border rounded-3 d-flex align-items-center gap-2 w-100" data-opt-label="${q.id}_${optIdx}">
                                <input type="radio" class="form-check-input m-0" name="exam_q_${q.id}" data-q-idx="${idx}" value="${optIdx}" />
                                <span><strong>${String.fromCharCode(65 + optIdx)}.</strong> ${escapeHtml(opt)}</span>
                              </label>
                            </div>
                          `
                          )
                          .join('')}
                      </div>
                    `;
                  }

                  return `
                  <article class="cl-card cl-exam-question-card ${idx === 0 ? 'is-current' : ''}" id="examQuestionCard_${idx}" data-qcard-idx="${idx}">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                      <div class="d-flex flex-wrap align-items-center gap-2">
                        <span class="fw-bold text-primary tabular-nums">Câu ${idx + 1} / ${examQuestions.length}</span>
                        <span class="cl-badge ${typeMeta.cls}">${typeMeta.label}</span>
                      </div>
                      <div class="d-flex gap-2 align-items-center">
                        <span class="cl-badge cl-badge-accent">${escapeHtml(q.topic)}</span>
                        <span class="cl-caption text-secondary">${escapeHtml(q.difficulty || 'Chuẩn')}</span>
                      </div>
                    </div>
                    <p class="fw-medium mb-3">${escapeHtml(q.prompt)}</p>
                    ${inputAreaHtml}
                  </article>
                `;
                })
                .join('')}
            </div>
          </div>

          <!-- Cột phải: Bảng điều hướng câu hỏi (Question Palette) -->
          <div class="col-12 col-lg-4 col-xl-3">
            <aside class="cl-card cl-palette-sticky" style="height: auto;">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h2 class="h6 fw-bold mb-0"><i class="bi bi-grid-3x3-gap-fill text-primary me-1"></i>Bảng câu hỏi</h2>
                <span class="cl-caption text-secondary tabular-nums">${examQuestions.length} câu</span>
              </div>

              <div class="progress mb-2" style="height: 7px;">
                <div class="progress-bar" id="paletteProgressBar" role="progressbar" style="width: 0%"></div>
              </div>

              <div class="d-flex justify-content-between small text-secondary tabular-nums mb-3">
                <span>Đã làm: <strong class="text-primary" id="paletteAnsweredCount">0</strong></span>
                <span>Chưa làm: <strong class="text-body" id="paletteUnansweredCount">${examQuestions.length}</strong></span>
              </div>

              <div class="cl-question-palette-grid mb-3">
                ${examQuestions
                  .map(
                    (_, idx) => `
                    <button type="button" class="cl-palette-btn tabular-nums ${idx === 0 ? 'is-current' : ''}" data-palette-idx="${idx}">
                      ${idx + 1}
                    </button>
                  `
                  )
                  .join('')}
              </div>

              <div class="d-flex flex-wrap gap-2 cl-caption text-secondary border-top pt-2 mb-3">
                <span class="d-inline-flex align-items-center gap-1"><span class="rounded-1 d-inline-block" style="width:12px;height:12px;background:var(--cl-primary);"></span> Đã trả lời</span>
                <span class="d-inline-flex align-items-center gap-1"><span class="rounded-1 border d-inline-block" style="width:12px;height:12px;background:var(--cl-surface-sub);"></span> Chưa trả lời</span>
                <span class="d-inline-flex align-items-center gap-1"><span class="rounded-1 d-inline-block" style="width:12px;height:12px;border:2px solid var(--cl-accent-bright);"></span> Đang chọn</span>
              </div>

              <button type="button" class="btn btn-primary w-100" id="paletteSubmitExamBtn">
                <i class="bi bi-send-check-fill"></i> Nộp bài hoàn tất
              </button>
            </aside>
          </div>
        </div>
      </div>

      <!-- Lớp phủ cảnh báo bắt buộc quay lại Toàn màn hình khi thí sinh nhấn ESC -->
      <div id="examFullscreenGuardOverlay" class="cl-exam-fs-guard-overlay" hidden>
        <div class="cl-exam-fs-guard-card">
          <div class="fs-1 text-danger mb-2"><i class="bi bi-fullscreen-exit"></i></div>
          <span class="cl-badge cl-badge-rejected mb-2 tabular-nums">
            Vi phạm đã ghi nhận: <span id="examFsViolationCountText">${tabSwitches}/${maxAllowed}</span>
          </span>
          <h2 class="h5 fw-bold mb-2">Bạn vừa thoát chế độ Toàn màn hình!</h2>
          <p class="text-secondary small mb-4">
            Quy chế phòng khảo thí trực tuyến yêu cầu giữ chế độ toàn màn hình trong suốt thời gian làm bài. Vui lòng quay lại toàn màn hình để tiếp tục.
          </p>
          <button type="button" class="btn btn-primary w-100" id="resumeFullscreenExamBtn">
            <i class="bi bi-arrows-fullscreen"></i> Quay lại toàn màn hình
          </button>
        </div>
      </div>
    `;

    renderMath(roomHost);

    roomHost.querySelectorAll('.cl-exam-question-card').forEach((card) => {
      card.addEventListener('click', () => {
        currentQuestionIdx = Number(card.dataset.qcardIdx);
        updatePaletteAndProgress();
      });
    });

    roomHost.querySelectorAll('input[type="radio"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const qId = Number(radio.name.replace('exam_q_', ''));
        const optVal = Number(radio.value);
        answers[qId] = optVal;
        currentQuestionIdx = Number(radio.dataset.qIdx || 0);

        roomHost.querySelectorAll(`[data-opt-label^="${qId}_"]`).forEach((lbl) => {
          lbl.classList.remove('is-picked');
        });
        roomHost.querySelector(`[data-opt-label="${qId}_${optVal}"]`)?.classList.add('is-picked');
        updatePaletteAndProgress();
      });
    });

    roomHost.querySelectorAll('input[data-short-qid]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const qId = Number(inp.dataset.shortQid);
        const val = inp.value;
        currentQuestionIdx = Number(inp.dataset.qIdx || 0);
        if (val.trim()) {
          answers[qId] = val.trim();
          const parsed = parseNumericShortAnswer(val);
          inp.classList.toggle('is-invalid', parsed === null);
        } else {
          delete answers[qId];
          inp.classList.remove('is-invalid');
        }
        updatePaletteAndProgress();
      });
    });

    roomHost.querySelectorAll('[data-palette-idx]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.paletteIdx);
        currentQuestionIdx = idx;
        updatePaletteAndProgress();
        document.getElementById(`examQuestionCard_${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });

    document.getElementById('resumeFullscreenExamBtn')?.addEventListener('click', async () => {
      await requestExamFullscreen();
      const overlay = document.getElementById('examFullscreenGuardOverlay');
      if (overlay) overlay.hidden = true;
    });

    const promptSubmitExam = async () => {
      const answeredCount = examQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
      suppressFullscreenPenalty = true;
      let confirmed = false;
      try {
        const res = await confirmAction({
          title: 'Xác nhận nộp bài kiểm tra',
          message: `Bạn đã trả lời ${answeredCount}/${examQuestions.length} câu hỏi. Sau khi nộp hệ thống sẽ thoát toàn màn hình và chấm điểm ngay lập tức.`,
          confirmText: 'Nộp bài & Xem điểm'
        });
        confirmed = Boolean(res?.confirmed);
      } finally {
        setTimeout(() => {
          suppressFullscreenPenalty = false;
          if (!confirmed && isExamRunning && fullscreenSupportedAndEntered && !getFullscreenElement()) {
            const overlay = document.getElementById('examFullscreenGuardOverlay');
            const countEl = document.getElementById('examFsViolationCountText');
            if (countEl) countEl.textContent = `${tabSwitches}/${maxAllowed}`;
            if (overlay) overlay.hidden = false;
          }
        }, 180);
      }
      if (confirmed) finishExam(false);
    };

    document.getElementById('submitExamNowBtn')?.addEventListener('click', promptSubmitExam);
    document.getElementById('paletteSubmitExamBtn')?.addEventListener('click', promptSubmitExam);
  }

  async function finishExam(autoSubmitted = false) {
    if (!isExamRunning) return;
    isExamRunning = false;
    fullscreenSupportedAndEntered = false;
    clearInterval(timerId);

    // Khôi phục giao diện bình thường và tự động thoát chế độ toàn màn hình
    document.body.classList.remove('cl-exam-focus-mode');
    const guardOverlay = document.getElementById('examFullscreenGuardOverlay');
    if (guardOverlay) guardOverlay.hidden = true;
    await exitExamFullscreen();

    let correct = 0;
    examQuestions.forEach((q) => {
      if (isExamAnswerCorrect(q, answers[q.id])) correct += 1;
    });

    const score = Number(((correct / Math.max(1, examQuestions.length)) * 10).toFixed(1));
    const passed = score >= (activeExam.passScore || 5.0);

    await createRecord('submissions', {
      studentId: session.user.id,
      studentName: session.user.fullName,
      studentEmail: session.user.email,
      courseId: activeExam.courseId || 1,
      targetType: 'exam',
      targetId: activeExam.id,
      targetTitle: activeExam.title,
      submittedAt: new Date().toISOString(),
      score,
      maxScore: 10,
      tabSwitches,
      essayAnswer: `Đạt ${correct}/${examQuestions.length} câu (${autoSubmitted ? 'Tự động thu bài' : 'Nộp chủ động'}).`,
      feedback: passed ? 'Hoàn thành tốt bài kiểm tra bấm giờ.' : 'Điểm dưới ngưỡng đạt, cần ôn tập lại công thức chương.',
      weakWarning: !passed,
      status: 'completed'
    });

    // Đồng bộ lại điểm trung bình, số đề thi đã làm và trạng thái học tập của Sinh viên
    const recalced = await recalculateStudentAcademicMetrics(session.user.id);
    if (recalced) {
      session.user = await updateCurrentUserProfile({
        avgScore: recalced.avgScore,
        completedExamsCount: recalced.completedExamsCount,
        weakFlag: recalced.weakFlag,
        academicStatus: recalced.academicStatus
      });
    }

    if (passed) {
      const gainedXp = score >= 8 ? 80 : 50;
      const nextXp = Number(session.user.xp ?? 0) + gainedXp;
      const nextHistory = [
        ...(Array.isArray(session.user.xpHistory) ? session.user.xpHistory : []),
        {
          id: Date.now(),
          title: `Vượt qua kỳ thi: ${activeExam.title} (${score}/10)`,
          delta: gainedXp,
          balanceAfter: nextXp,
          type: 'earn',
          createdAt: new Date().toISOString()
        }
      ];
      session.user = await updateCurrentUserProfile({ xp: nextXp, xpHistory: nextHistory });
      if (score >= 8) launchFormulaConfetti(false);
    }

    roomHost.hidden = true;
    resultHost.hidden = false;
    resultHost.innerHTML = `
      <div class="cl-card text-center py-4 mb-4">
        <div class="mb-2">${renderStatusBadge(passed ? 'completed' : 'rejected', passed ? 'Đạt yêu cầu' : 'Chưa đạt ngưỡng qua môn')}</div>
        <h2 class="h4 fw-bold mb-1">Kết quả bài thi: <span class="text-primary tabular-nums">${score}/10 điểm</span></h2>
        <p class="text-secondary small tabular-nums mb-3">
          Số câu đúng: <strong>${correct}/${examQuestions.length}</strong> · Số lần chuyển tab: <strong>${tabSwitches}</strong>
        </p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-outline-neutral" id="backToExamLobbyBtn">← Quay lại danh sách đề</button>
          <a href="my-progress.html" class="btn btn-primary">Xem Bảng điểm tích lũy →</a>
        </div>
      </div>

      <h3 class="h6 fw-bold mb-3">Đáp án &amp; Giải thích chi tiết từng câu</h3>
      <div class="d-flex flex-column gap-3">
        ${examQuestions
          .map((q, idx) => {
            const userAns = answers[q.id];
            const isOk = isExamAnswerCorrect(q, userAns);
            const typeMeta = getExamQuestionTypeBadge(q.type);
            let pickedLabel = '<span class="text-secondary fst-italic">Chưa trả lời</span>';
            let correctLabel = '—';
            if (q.type === 'short_answer') {
              if (isQuestionAnswered(q, userAns)) {
                pickedLabel = escapeHtml(String(userAns));
              }
              correctLabel = escapeHtml(String(q.answerDisplay ?? q.expectedValue ?? '—'));
            } else {
              if (userAns !== undefined && q.options?.[userAns] !== undefined) {
                pickedLabel = escapeHtml(q.options[userAns]);
              }
              correctLabel = escapeHtml(q.options?.[q.correctIndex] ?? '—');
            }
            return `
              <div class="cl-card">
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                  <div class="d-flex flex-wrap align-items-center gap-2">
                    <strong>Câu ${idx + 1}: ${escapeHtml(q.topic)}</strong>
                    <span class="cl-badge ${typeMeta.cls}">${typeMeta.label}</span>
                  </div>
                  ${renderStatusBadge(isOk ? 'completed' : 'rejected', isOk ? 'Đúng' : 'Sai / Chưa trả lời')}
                </div>
                <p class="small mb-2">${escapeHtml(q.prompt)}</p>
                <div class="small mb-1">Bạn trả lời: <strong class="${isOk ? 'text-success' : 'text-danger'}">${pickedLabel}</strong></div>
                <div class="small mb-1">Đáp án đúng: <strong class="text-success">${correctLabel}</strong></div>
                <div class="small text-secondary">${escapeHtml(q.explanation || '')}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    renderMath(resultHost);
    document.getElementById('backToExamLobbyBtn')?.addEventListener('click', renderLobby);
    showToast(`Đã ghi nhận điểm bài thi ${score}/10 vào bảng điểm!`, 'success');
  }

  renderLobby();
}

/* ---------- 5. BẢNG ĐIỂM, LỊCH SỬ & BIỂU ĐỒ TIẾN ĐỘ (my-progress.html) ---------- */
/**
 * Khởi tạo trang Bảng điểm, Lịch sử & Biểu đồ tiến độ (pages/my-progress.html) kèm tích hợp Trợ lý AI lập kế hoạch ôn tập.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initMyProgressPage(session) {
  const host = document.getElementById('myProgressHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  try {
    const [submissions, courses, assignments, exams, questions, lessons, flashcards] = await Promise.all([
      getCollection('submissions'),
      getCollection('courses'),
      getCollection('assignments'),
      getCollection('exams'),
      getCollection('questions'),
      getCollection('lessons'),
      getCollection('flashcards')
    ]);
    const mySubs = submissions.filter((s) => Number(s.studentId) === Number(session.user.id));
    const graded = mySubs.filter((s) => s.score !== null && s.score !== undefined && s.score !== '');
    const sortedGraded = [...graded].sort(
      (a, b) => new Date(a.submittedAt || 0) - new Date(b.submittedAt || 0)
    );
    const avgDisplay = sortedGraded.length
      ? (sortedGraded.reduce((a, b) => a + Number(b.score), 0) / sortedGraded.length).toFixed(2)
      : 'Chưa có điểm';

    // Tính 100% mức độ thành thạo theo chuyên đề từ các bài nộp thực tế đã có điểm
    const topicStatsMap = new Map();
    sortedGraded.forEach((sub) => {
      const pct = Math.max(0, Math.min(100, (Number(sub.score) / Number(sub.maxScore || 10)) * 100));
      const pool = sub.targetType === 'exam' ? exams : assignments;
      const targetItem = pool.find((t) => Number(t.id) === Number(sub.targetId));
      const relatedQs = (targetItem?.questionIds || [])
        .map((qId) => questions.find((q) => Number(q.id) === Number(qId)))
        .filter(Boolean);
      const topics = relatedQs.length
        ? Array.from(new Set(relatedQs.map((q) => q.topic).filter(Boolean)))
        : [sub.targetTitle || 'Giải tích tổng hợp'];

      topics.forEach((tp) => {
        const cur = topicStatsMap.get(tp) || { sum: 0, count: 0 };
        cur.sum += pct;
        cur.count += 1;
        topicStatsMap.set(tp, cur);
      });
    });
    const topicEntries = Array.from(topicStatsMap.entries())
      .map(([topic, stat]) => ({ topic, mastery: Math.round(stat.sum / stat.count) }))
      .slice(0, 6);

    host.innerHTML = `
      <div class="row g-3 mb-4">
        <div class="col-12 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Điểm trung bình hệ 10</span>
            <div class="cl-kpi-value tabular-nums">${avgDisplay}</div>
            <span class="cl-badge cl-badge-primary">Tổng hợp Bài tập &amp; Đề thi</span>
          </div>
        </div>
        <div class="col-6 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Bài đã được chấm</span>
            <div class="cl-kpi-value tabular-nums">${sortedGraded.length}/${mySubs.length}</div>
            <span class="cl-badge cl-badge-completed">Đồng bộ thời gian thực</span>
          </div>
        </div>
        <div class="col-6 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Bài đang chờ Giảng viên chấm</span>
            <div class="cl-kpi-value tabular-nums">${mySubs.length - sortedGraded.length}</div>
            <span class="cl-badge cl-badge-pending">Tự luận từng bước</span>
          </div>
        </div>
      </div>

      <!-- AI-1: AI Calculus Study Planner (6 bước AI UX + đồng bộ sang student-dashboard.html) -->
      <div id="studentAiPlannerHost"></div>

      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <h2 class="h6 fw-bold mb-3">Biểu đồ lịch sử điểm số qua các bài đánh giá</h2>
            ${
              sortedGraded.length === 0
                ? renderEmptyState({
                    icon: 'bi-bar-chart',
                    title: 'Chưa có bài nộp nào được chấm điểm',
                    message: 'Hãy hoàn thành một đề kiểm tra bấm giờ hoặc chờ Giảng viên chấm bài tự luận để xem biểu đồ điểm số.'
                  })
                : `<div style="height: 250px;"><canvas id="progressHistoryChart"></canvas></div>`
            }
          </div>
        </div>
        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <h2 class="h6 fw-bold mb-3">Mức độ thành thạo theo chuyên đề Giải tích</h2>
            ${
              topicEntries.length === 0
                ? renderEmptyState({
                    icon: 'bi-bullseye',
                    title: 'Chưa đủ dữ liệu chuyên đề thực tế',
                    message: 'Biểu đồ năng lực chuyên đề được tổng hợp trực tiếp từ các bài thi và bài tập đã chấm của bạn.'
                  })
                : `<div style="height: 250px;"><canvas id="progressTopicChart"></canvas></div>`
            }
          </div>
        </div>
      </div>

      <div class="cl-card">
        <div class="cl-card-header flex-wrap">
          <h2 class="h6 fw-bold mb-0">Lịch sử nộp bài &amp; Nhận xét chi tiết của Giảng viên</h2>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <select id="progressStatusFilter" class="form-select form-select-sm" style="max-width: 195px;" aria-label="Lọc trạng thái bài nộp">
              <option value="ALL">Tất cả trạng thái</option>
              <option value="completed">Đã chấm điểm</option>
              <option value="pending">Đang chờ chấm</option>
            </select>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="exportProgressCsvBtn" title="Xuất bảng điểm ra Excel CSV (UTF-8 BOM)">
              <i class="bi bi-filetype-csv text-success"></i> Xuất CSV
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="exportProgressJsonBtn" title="Xuất dữ liệu bảng điểm ra JSON">
              <i class="bi bi-filetype-json text-primary"></i> Xuất JSON
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="printProgressBtn" title="In bảng điểm (Ctrl + P)">
              <i class="bi bi-printer"></i> In
            </button>
          </div>
        </div>
        <div id="progressTableWrap"></div>
      </div>
    `;

    const renderTable = (filterVal = 'ALL') => {
      const list = mySubs
        .filter((s) => filterVal === 'ALL' || s.status === filterVal)
        .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
      const wrap = document.getElementById('progressTableWrap');
      if (!wrap) return;
      if (list.length === 0) {
        wrap.innerHTML = renderEmptyState({ title: 'Không có bản ghi điểm nào ở trạng thái này' });
        return;
      }
      wrap.innerHTML = `
        <div class="table-responsive">
          <table class="table cl-table">
            <thead>
              <tr>
                <th>Hạng mục đánh giá</th>
                <th>Phân loại</th>
                <th>Thời gian nộp</th>
                <th class="num">Điểm số</th>
                <th>Trạng thái</th>
                <th>Nhận xét của Giảng viên</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((s) => {
                  const subCourse = courses.find((c) => Number(c.id) === Number(s.courseId));
                  const waitingFeedback = subCourse?.lecturerName
                    ? `Đang chờ ${escapeHtml(subCourse.lecturerName)} nhận xét...`
                    : 'Đang chờ Giảng viên phụ trách nhận xét...';
                  return `
                  <tr>
                    <td class="fw-medium">${escapeHtml(s.targetTitle)}</td>
                    <td><span class="cl-badge cl-badge-accent">${s.targetType === 'exam' ? 'Đề thi bấm giờ' : 'Bài tập tự luận'}</span></td>
                    <td class="small text-secondary tabular-nums">${formatDate(s.submittedAt, true)}</td>
                    <td class="num fw-bold tabular-nums">${formatScore(s.score)} / ${escapeHtml(s.maxScore || 10)}</td>
                    <td>${renderStatusBadge(s.status)}</td>
                    <td class="small">${s.feedback ? escapeHtml(s.feedback) : `<span class="text-secondary">${waitingFeedback}</span>`}</td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    };

    renderTable('ALL');
    document.getElementById('progressStatusFilter')?.addEventListener('change', (e) => renderTable(e.target.value));

    const getFilteredProgressRows = () => {
      const fVal = document.getElementById('progressStatusFilter')?.value || 'ALL';
      return mySubs.filter((s) => fVal === 'ALL' || s.status === fVal);
    };

    document.getElementById('exportProgressCsvBtn')?.addEventListener('click', () => {
      const list = getFilteredProgressRows();
      if (list.length === 0) {
        showToast('Chưa có bản ghi điểm nào trong bộ lọc để xuất CSV.', 'warning');
        return;
      }
      exportToCsvFile(
        `CalculusLab_BangDiem_${session.user.code || session.user.id}.csv`,
        ['Mã SV', 'Họ và tên', 'Hạng mục đánh giá', 'Phân loại', 'Thời gian nộp', 'Điểm số', 'Thang điểm', 'Trạng thái', 'Nhận xét Giảng viên'],
        list.map((s) => [
          session.user.code || '',
          session.user.fullName,
          s.targetTitle,
          s.targetType === 'exam' ? 'Đề thi bấm giờ' : 'Bài tập tự luận',
          formatDate(s.submittedAt, true),
          s.score !== null && s.score !== undefined && s.score !== '' ? Number(s.score).toFixed(2) : 'Chờ chấm',
          s.maxScore || 10,
          s.status === 'completed' ? 'Đã chấm điểm' : 'Đang chờ chấm',
          s.feedback || ''
        ])
      );
      showToast('Đã xuất tệp CSV bảng điểm (chuẩn UTF-8 BOM mở trực tiếp trên Excel)!', 'success');
    });

    document.getElementById('exportProgressJsonBtn')?.addEventListener('click', () => {
      const list = getFilteredProgressRows();
      exportToJsonFile(`CalculusLab_BangDiem_${session.user.code || session.user.id}.json`, {
        exportedAt: new Date().toISOString(),
        student: {
          id: session.user.id,
          code: session.user.code,
          fullName: session.user.fullName,
          email: session.user.email,
          avgScore: avgDisplay
        },
        totalRecords: list.length,
        submissions: list
      });
      showToast('Đã xuất tệp JSON lịch sử điểm học tập!', 'success');
    });

    document.getElementById('printProgressBtn')?.addEventListener('click', () => window.print());

    mountStudentAiStudyPlanner(document.getElementById('studentAiPlannerHost'), {
      session,
      mySubs,
      gradedSubs: sortedGraded,
      lessons,
      questions,
      flashcards,
      exams
    });

    if (window.Chart) {
      const histCtx = document.getElementById('progressHistoryChart');
      if (histCtx && sortedGraded.length > 0) {
        window.Chart.getChart?.(histCtx)?.destroy();
        const barPrimary = getComputedStyle(document.documentElement).getPropertyValue('--cl-primary').trim() || '#4F46E5';
        new window.Chart(histCtx, {
          type: 'bar',
          data: {
            labels: sortedGraded.map((g, i) => {
              const title = String(g.targetTitle || `Lần ${i + 1}`);
              return title.length > 22 ? `${title.slice(0, 22)}…` : title;
            }),
            datasets: [
              {
                label: 'Điểm đạt được',
                data: sortedGraded.map((g) => Number(g.score)),
                backgroundColor: barPrimary,
                borderRadius: 6
              }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10 } } }
        });
      }

      const topicCtx = document.getElementById('progressTopicChart');
      if (topicCtx && topicEntries.length > 0) {
        window.Chart.getChart?.(topicCtx)?.destroy();
        const useRadar = topicEntries.length >= 3;
        new window.Chart(topicCtx, {
          type: useRadar ? 'radar' : 'bar',
          data: {
            labels: topicEntries.map((t) => t.topic),
            datasets: [
              {
                label: 'Năng lực thực tế (%)',
                data: topicEntries.map((t) => t.mastery),
                borderColor: '#06B6D4',
                backgroundColor: useRadar ? 'rgba(6, 182, 212, 0.20)' : '#06B6D4',
                borderRadius: useRadar ? 0 : 6
              }
            ]
          },
          options: useRadar
            ? { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100 } } }
            : { indexAxis: 'y', responsive: true, maintainAspectRatio: false, scales: { x: { min: 0, max: 100 } } }
        });
      }
    }
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 6. FLASHCARDS 3D & TRẮC NGHIỆM NHANH (flashcards.html) ---------- */
/**
 * Khởi tạo trang Flashcards 3D & Trắc nghiệm nhanh (pages/flashcards.html): lật thẻ KaTeX, trộn Fisher-Yates và đồng bộ trạng thái đã thuộc.
 * @param {object} session Phiên đăng nhập Sinh viên hiện tại
 * @returns {Promise<void>}
 */
async function initFlashcardsPage(session) {
  const scene = document.getElementById('flashcardScene');
  const filterSelect = document.getElementById('flashcardFilterSelect');
  const quizHost = document.getElementById('flashcardMiniQuizHost');
  if (!scene) return;

  let cards = [];
  let questions = [];
  try {
    const [loadedCards, loadedQuestions] = await Promise.all([
      getCollection('flashcards'),
      getCollection('questions')
    ]);
    cards = loadedCards.filter((c) => c.status !== 'archived');
    questions = loadedQuestions;
  } catch (err) {
    scene.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  scene.setAttribute('role', 'button');
  scene.setAttribute('tabindex', '0');

  let masteredSet = new Set((session.user.masteredFlashcardIds || []).map(Number));
  let currentIndex = 0;

  function flipCurrentCard() {
    if (getFilteredCards().length === 0) return;
    const flipped = scene.classList.toggle('is-flipped');
    scene.setAttribute('aria-pressed', String(flipped));
  }

  function getFilteredCards() {
    const mode = filterSelect?.value || 'ALL';
    if (mode === 'MASTERED') return cards.filter((c) => masteredSet.has(Number(c.id)));
    if (mode === 'REVIEW') return cards.filter((c) => !masteredSet.has(Number(c.id)));
    return cards;
  }

  function renderCurrentCard() {
    const list = getFilteredCards();
    const progressEl = document.getElementById('flashcardMasteryCounter');
    if (progressEl) {
      progressEl.textContent = `Đã thuộc: ${masteredSet.size}/${cards.length} thẻ`;
    }

    if (list.length === 0) {
      scene.classList.remove('is-flipped');
      scene.setAttribute('aria-pressed', 'false');
      scene.innerHTML = renderEmptyState({
        title: 'Không có thẻ nào trong nhóm lọc này',
        message: 'Bạn đã thuộc hết thẻ cần ôn hoặc chưa đánh dấu thẻ nào.',
        actionText: 'Xem tất cả thẻ',
        actionId: 'resetFlashcardFilterBtn'
      });
      document.getElementById('resetFlashcardFilterBtn')?.addEventListener('click', () => {
        if (filterSelect) filterSelect.value = 'ALL';
        currentIndex = 0;
        renderCurrentCard();
      });
      return;
    }

    currentIndex = ((currentIndex % list.length) + list.length) % list.length;
    const card = list[currentIndex];
    const isMastered = masteredSet.has(Number(card.id));

    scene.classList.remove('is-flipped');
    scene.setAttribute('aria-pressed', 'false');
    scene.innerHTML = `
      <div class="cl-flashcard-inner">
        <!-- Mặt trước: Khái niệm / Quy tắc -->
        <div class="cl-flashcard-face">
          <div class="d-flex gap-2 mb-3">
            <span class="cl-badge cl-badge-primary">${escapeHtml(card.topic)}</span>
            <span class="cl-badge ${isMastered ? 'cl-badge-completed' : 'cl-badge-warning'}">${isMastered ? 'Đã thuộc' : 'Cần ôn lại'}</span>
          </div>
          <h2 class="h4 fw-bold mb-2">${escapeHtml(card.frontTitle)}</h2>
          <p class="text-secondary mb-3">${escapeHtml(card.frontHint)}</p>
          <span class="cl-caption text-primary fw-medium"><i class="bi bi-arrow-repeat me-1"></i>Nhấn vào thẻ (Space / Enter để lật · ← / → đổi thẻ) (${currentIndex + 1}/${list.length})</span>
        </div>

        <!-- Mặt sau: Công thức KaTeX đầy đủ + Ví dụ áp dụng -->
        <div class="cl-flashcard-face cl-flashcard-back">
          <span class="cl-badge cl-badge-accent mb-2">Công thức chuẩn &amp; Ví dụ</span>
          <div class="my-3 fs-5" data-latex="${escapeHtml(card.backLatex)}" data-display="true"></div>
          <p class="small text-secondary mb-0">${escapeHtml(card.example)}</p>
        </div>
      </div>
    `;
    renderMath(scene);
  }

  scene.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    flipCurrentCard();
  });

  scene.addEventListener('keydown', (e) => {
    if (e.target !== scene) return;
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      flipCurrentCard();
    }
  });

  document.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    const tag = active?.tagName || '';
    const isInteractiveControl =
      ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag) ||
      Boolean(active?.isContentEditable);
    if (isInteractiveControl) return;

    if (e.code === 'Space' && active !== scene) {
      e.preventDefault();
      flipCurrentCard();
    } else if (e.key === 'ArrowLeft' && getFilteredCards().length > 0) {
      e.preventDefault();
      currentIndex -= 1;
      renderCurrentCard();
    } else if (e.key === 'ArrowRight' && getFilteredCards().length > 0) {
      e.preventDefault();
      currentIndex += 1;
      renderCurrentCard();
    }
  });

  document.getElementById('prevFlashcardBtn')?.addEventListener('click', () => {
    currentIndex -= 1;
    renderCurrentCard();
  });
  document.getElementById('nextFlashcardBtn')?.addEventListener('click', () => {
    currentIndex += 1;
    renderCurrentCard();
  });
  document.getElementById('shuffleFlashcardsBtn')?.addEventListener('click', () => {
    if (cards.length < 2) return;
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    currentIndex = 0;
    renderCurrentCard();
    showToast('Đã xáo trộn ngẫu nhiên thứ tự bộ thẻ Flashcards!', 'info');
  });

  async function saveMastery(mastered) {
    const list = getFilteredCards();
    if (!list.length) return;
    const card = list[currentIndex];
    const cardId = Number(card.id);
    const hadBefore = masteredSet.has(cardId);
    if (mastered) masteredSet.add(cardId);
    else masteredSet.delete(cardId);

    try {
      const arr = Array.from(masteredSet);
      session.user = await updateCurrentUserProfile({ masteredFlashcardIds: arr });
      showToast(mastered ? 'Đã đánh dấu Đã thuộc thẻ công thức!' : 'Đã đưa thẻ vào danh sách Cần ôn lại.', 'info');
      renderCurrentCard();
    } catch (err) {
      if (hadBefore) masteredSet.add(cardId);
      else masteredSet.delete(cardId);
      showToast(err?.message || 'Không thể cập nhật trạng thái thẻ Flashcard.', 'danger');
    }
  }

  document.getElementById('markMasteredBtn')?.addEventListener('click', () => saveMastery(true));
  document.getElementById('markReviewBtn')?.addEventListener('click', () => saveMastery(false));
  filterSelect?.addEventListener('change', () => {
    currentIndex = 0;
    renderCurrentCard();
  });

  // Mini Quiz ôn tập nhanh 4 câu cuối trang (chặn farm +25 XP nhiều lần/phiên & xử lý quizPool rỗng)
  if (quizHost) {
    const quizPool = questions.filter((q) => q.type === 'mcq' && q.status !== 'archived').slice(0, 4);
    if (quizPool.length === 0) {
      quizHost.innerHTML = renderEmptyState({
        icon: 'bi-patch-question',
        title: 'Chưa có câu hỏi Mini Quiz',
        message: 'Ngân hàng câu hỏi trắc nghiệm ôn tập nhanh hiện đang trống.'
      });
    } else {
      const miniQuizClaimKey = `calculuslab_miniquiz_xp_claimed_${session.user.id}`;
      let miniQuizXpClaimed = false;
      try {
        miniQuizXpClaimed = sessionStorage.getItem(miniQuizClaimKey) === '1';
      } catch {
        miniQuizXpClaimed = false;
      }

      quizHost.innerHTML = `
        <form id="miniQuizForm" class="d-flex flex-column gap-3">
          ${quizPool
            .map(
              (q, idx) => `
              <div class="p-3 rounded-3 border bg-body-tertiary">
                <div class="fw-bold small mb-2">Câu ${idx + 1}: ${escapeHtml(q.prompt)}</div>
                <div class="row g-2">
                  ${(q.options || [])
                    .map(
                      (opt, oIdx) => `
                      <div class="col-12 col-sm-6">
                        <label class="d-flex align-items-center gap-2 small" style="cursor:pointer;">
                          <input type="radio" class="form-check-input m-0" name="mini_q_${q.id}" value="${oIdx}" required />
                          <span>${escapeHtml(opt)}</span>
                        </label>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              </div>
            `
            )
            .join('')}
          <div id="miniQuizScoreBanner" class="d-none" aria-live="polite"></div>
          <div class="d-flex flex-wrap justify-content-end align-items-center gap-2">
            <button type="button" class="btn btn-outline-neutral btn-sm" id="miniQuizResetBtn"><i class="bi bi-arrow-counterclockwise"></i> Làm lại</button>
            <button type="submit" class="btn btn-primary btn-sm" id="miniQuizSubmitBtn"><i class="bi bi-check2-all"></i> Chấm điểm Mini Quiz</button>
          </div>
        </form>
      `;
      renderMath(quizHost);

      const miniQuizForm = document.getElementById('miniQuizForm');
      document.getElementById('miniQuizResetBtn')?.addEventListener('click', () => {
        miniQuizForm?.reset();
        const banner = document.getElementById('miniQuizScoreBanner');
        if (banner) {
          banner.innerHTML = '';
          banner.className = 'd-none';
        }
      });
      miniQuizForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (quizPool.length === 0) return;

        let right = 0;
        quizPool.forEach((q) => {
          const picked = quizHost.querySelector(`input[name="mini_q_${q.id}"]:checked`);
          if (picked && Number(picked.value) === Number(q.correctIndex)) right += 1;
        });

        const passThreshold = Math.max(1, Math.ceil(quizPool.length * 0.75));
        const score10 = ((right / quizPool.length) * 10).toFixed(1);
        const passed = right >= passThreshold;
        const banner = document.getElementById('miniQuizScoreBanner');
        if (banner) {
          banner.className = `p-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-center gap-2 tabular-nums ${
            passed
              ? 'bg-success-subtle border-success text-success-emphasis'
              : 'bg-warning-subtle border-warning text-warning-emphasis'
          }`;
          banner.innerHTML = `
            <div class="d-flex align-items-center gap-2">
              <i class="bi ${passed ? 'bi-trophy-fill text-success' : 'bi-exclamation-circle-fill text-warning'} fs-3"></i>
              <div>
                <div class="fw-bold fs-5 lh-sm">Kết quả Mini Quiz: Đúng ${right}/${quizPool.length} câu</div>
                <div class="small opacity-75">${passed ? 'Xuất sắc! Bạn đã vượt qua mức đạt chuẩn ôn tập.' : 'Hãy ôn lại thẻ công thức và thử lại nhé!'}</div>
              </div>
            </div>
            <div class="fs-3 fw-bold px-3 py-1 rounded-3 border bg-body ${passed ? 'text-success border-success' : 'text-warning border-warning'}">
              ${score10}/10 điểm
            </div>
          `;
        }

        if (right >= passThreshold) {
          if (miniQuizXpClaimed) {
            showToast(`Bạn đạt ${right}/${quizPool.length} câu! (Đã nhận thưởng +25 XP trong phiên học này).`, 'info');
            return;
          }
          const quizSubmitBtn = document.getElementById('miniQuizSubmitBtn');
          await withSubmitLock(quizSubmitBtn, async () => {
            try {
              const nextXp = Number(session.user.xp ?? 0) + 25;
              const nextHistory = [
                ...(Array.isArray(session.user.xpHistory) ? session.user.xpHistory : []),
                {
                  id: Date.now(),
                  title: `Hoàn thành xuất sắc Mini Quiz Flashcards (${right}/${quizPool.length})`,
                  delta: 25,
                  balanceAfter: nextXp,
                  type: 'earn',
                  createdAt: new Date().toISOString()
                }
              ];
              session.user = await updateCurrentUserProfile({ xp: nextXp, xpHistory: nextHistory });
              miniQuizXpClaimed = true;
              try {
                sessionStorage.setItem(miniQuizClaimKey, '1');
              } catch {
                // Bỏ qua nếu sessionStorage bị hạn chế
              }
              launchFormulaConfetti(false);
              showToast(`Xuất sắc! Bạn đạt ${right}/${quizPool.length} câu và nhận +25 XP thưởng!`, 'success');
            } catch (err) {
              showToast(err?.message || 'Không thể cộng thưởng XP lúc này. Vui lòng thử lại.', 'danger');
            }
          });
        } else {
          showToast(`Bạn đạt ${right}/${quizPool.length} câu trong bài trắc nghiệm ôn tập nhanh!`, 'info');
        }
      });
    }
  }

  renderCurrentCard();
}

/* ---------- KHỞI ĐỘNG MODULE SINH VIÊN ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await enforceRole(['student']);
  if (!session) return;

  await renderAuthenticatedShell('Không gian học tập Sinh viên');
  const page = document.body.dataset.page;
  if (page === 'student-dashboard') {
    initStudentDashboard(session);
    window.addEventListener('calculuslab:remote-sync', async () => {
      const freshSession = await enforceRole(['student']);
      if (freshSession) initStudentDashboard(freshSession);
    });
  }
  if (page === 'lesson-view') initLessonView(session);
  if (page === 'practice') initPracticePage(session);
  if (page === 'exam-taking') initExamTakingPage(session);
  if (page === 'my-progress') {
    initMyProgressPage(session);
    window.addEventListener('calculuslab:remote-sync', async () => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const freshSession = await enforceRole(['student']);
      if (freshSession) initMyProgressPage(freshSession);
    });
  }
  if (page === 'flashcards') initFlashcardsPage(session);
});
