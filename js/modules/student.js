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
  updateRecord,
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
  renderErrorState
} from '../main.js';
import { CalculusGraphEngine } from './graph-engine.js';

/* ---------- 1. TỔNG QUAN TIẾN ĐỘ SINH VIÊN (student-dashboard.html) ---------- */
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
    const gradedSubs = mySubs.filter((s) => s.score !== null && s.score !== undefined);
    const avgScore = gradedSubs.length
      ? (gradedSubs.reduce((acc, s) => acc + Number(s.score), 0) / gradedSubs.length).toFixed(1)
      : formatScore(user.avgScore || 8.5);

    const masteredCount = (user.masteredFlashcardIds || []).length;
    const activeExams = db.exams.filter((e) => e.status === 'active');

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
            <span class="cl-badge cl-badge-primary tabular-nums">${Math.round((completedIds.length / Math.max(1, publishedLessons.length)) * 100)}% lộ trình</span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Điểm trung bình tích lũy</span>
            <div class="cl-kpi-value tabular-nums">${avgScore}/10</div>
            <span class="cl-badge ${Number(avgScore) >= 5 ? 'cl-badge-completed' : 'cl-badge-rejected'}">${Number(avgScore) >= 8 ? 'Học lực Giỏi' : Number(avgScore) >= 5 ? 'Đạt chuẩn' : 'Cần cố gắng'}</span>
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
            <div class="cl-kpi-value tabular-nums">${user.streakDays || 12} ngày</div>
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-1">
              <span class="cl-badge cl-badge-warning tabular-nums"><i class="bi bi-gem"></i> ${Number(user.xp || 1480).toLocaleString('vi-VN')} XP</span>
              <a href="xp-shop.html" class="small text-decoration-none">Đổi thưởng →</a>
            </div>
          </div>
        </div>
      </div>

      <!-- Biểu đồ xu hướng & Tiến độ khóa học -->
      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <div class="cl-card-header">
              <div>
                <h6 class="fw-bold mb-0">Biểu đồ điểm số &amp; tần suất luyện tập</h6>
                <span class="text-secondary cl-caption">Đồng bộ trực tiếp từ kết quả chấm bài và phòng thi ảo</span>
              </div>
              <span class="cl-badge cl-badge-accent">HK1 2026-2027</span>
            </div>
            <div style="height: 250px;">
              <canvas id="studentTrendChart" aria-label="Biểu đồ tiến độ điểm số"></canvas>
            </div>
          </div>
        </div>

        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <div class="cl-card-header">
              <h6 class="fw-bold mb-0">Lộ trình học phần đang theo học</h6>
              <a href="courses.html" class="small text-decoration-none">Xem tất cả</a>
            </div>
            <div class="d-flex flex-column gap-3">
              ${db.courses
                .filter((c) => c.status === 'active')
                .map((c) => {
                  const cLessons = publishedLessons.filter((l) => Number(l.courseId) === Number(c.id));
                  const doneCount = cLessons.filter((l) => completedIds.includes(Number(l.id))).length;
                  const pct = cLessons.length ? Math.round((doneCount / cLessons.length) * 100) : c.progressPercent || 50;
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
                        <a href="lesson-view.html?courseId=${c.id}" class="btn btn-soft-primary btn-sm py-1">Học tiếp →</a>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Đề thi sắp tới & Phản hồi chấm bài gần đây -->
      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <div class="cl-card-header">
              <h6 class="fw-bold mb-0">Đề kiểm tra đang mở (${activeExams.length})</h6>
              <a href="exam-taking.html" class="btn btn-primary btn-sm">Vào phòng thi</a>
            </div>
            <div class="d-flex flex-column gap-2">
              ${activeExams
                .map(
                  (ex) => `
                  <div class="p-3 rounded-3 border d-flex justify-content-between align-items-center gap-2">
                    <div>
                      <div class="fw-bold small">${escapeHtml(ex.title)}</div>
                      <div class="text-secondary cl-caption tabular-nums">Mã đề: ${escapeHtml(ex.code)} · ${ex.durationMin} phút · Tối đa ${ex.maxTabSwitches} lần chuyển tab</div>
                    </div>
                    <a href="exam-taking.html?examId=${ex.id}" class="btn btn-soft-primary btn-sm">Thi ngay</a>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="col-12 col-lg-6">
          <div class="cl-card">
            <div class="cl-card-header">
              <h6 class="fw-bold mb-0">Lịch sử nộp bài &amp; nhận xét Giảng viên</h6>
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
            <h6 class="fw-bold mb-0"><i class="bi bi-trophy-fill text-warning me-1"></i>Bảng xếp hạng Học viên Tiêu biểu (XP Leaderboard)</h6>
            <span class="text-secondary cl-caption">Đồng bộ trực tiếp Ảnh đại diện, Khung viền XP và Danh hiệu học thuật của cả lớp</span>
          </div>
          <div class="d-flex gap-2">
            <a href="profile.html#avatar-studio" class="btn btn-outline-neutral btn-sm"><i class="bi bi-camera"></i> Đổi Avatar</a>
            <a href="xp-shop.html" class="btn btn-soft-primary btn-sm"><i class="bi bi-gem"></i> Cửa hàng XP</a>
          </div>
        </div>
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
              ${db.users
                .filter((u) => u.role === 'student' && u.status === 'active')
                .sort((a, b) => Number(b.xp || 0) - Number(a.xp || 0))
                .map((st, idx) => {
                  const isMe = Number(st.id) === Number(user.id);
                  const stTitle = getUserTitleLabel(st.equippedTitle);
                  const rankBadge =
                    idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`;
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
                      <td class="num small tabular-nums"><i class="bi bi-fire text-warning"></i> ${st.streakDays || 1} ngày</td>
                      <td class="num fw-medium tabular-nums">${formatScore(st.avgScore)}</td>
                      <td class="num fw-bold text-primary tabular-nums">${Number(st.xp || 0).toLocaleString('vi-VN')} XP</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Vẽ biểu đồ Chart.js
    const chartCanvas = document.getElementById('studentTrendChart');
    if (chartCanvas && window.Chart) {
      const labels = ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Giữa kỳ', 'Hiện tại'];
      const scores = gradedSubs.length >= 2
        ? [7.5, 8.0, 8.2, ...gradedSubs.map((s) => Number(s.score))].slice(-6)
        : [7.0, 7.5, 8.0, 8.4, 8.5, Number(avgScore) || 8.6];

      new window.Chart(chartCanvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Điểm đánh giá (Thang 10)',
              data: scores,
              borderColor: '#4F46E5',
              backgroundColor: 'rgba(79, 70, 229, 0.14)',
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
  const requestedCourseId = Number(params.get('courseId'));

  let currentLesson =
    published.find((l) => Number(l.id) === requestedLessonId) ||
    published.find((l) => Number(l.courseId) === requestedCourseId) ||
    published[0];

  lessonSelect.innerHTML = published
    .map((l) => {
      const c = courses.find((item) => Number(item.id) === Number(l.courseId));
      return `<option value="${l.id}" ${Number(l.id) === Number(currentLesson.id) ? 'selected' : ''}>${escapeHtml(c ? c.code : 'CALC')} — ${escapeHtml(l.title)}</option>`;
    })
    .join('');

  const engine = new CalculusGraphEngine(canvas, {
    tooltipEl: tooltip,
    expression: currentLesson.formula,
    x0: currentLesson.defaultX0 ?? 1.2,
    dx: currentLesson.defaultDx ?? 0.6,
    a: currentLesson.defaultA ?? -1.5,
    b: currentLesson.defaultB ?? 2.2,
    n: currentLesson.defaultN ?? 12,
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
        <span class="cl-badge cl-badge-primary"><i class="bi bi-clock"></i> Thời lượng: ${lesson.durationMin} phút</span>
        ${isCompleted ? renderStatusBadge('completed', 'Đã học xong') : renderStatusBadge('pending', 'Đang học')}
      </div>
      <h5 class="fw-bold mb-2">${escapeHtml(lesson.title)}</h5>
      <p class="mb-3">${lesson.theoryHtml}</p>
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
      noteArea.value = localStorage.getItem(`calculuslab_note_${session.user.id}_${lesson.id}`) || '';
    }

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

  // Sự kiện kéo 5 thanh trượt x₀, Δx, a, b, n
  const bindSlider = (inputId, labelId, paramKey) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('input', () => {
      document.getElementById(labelId).textContent = el.value;
      engine.updateParams({ [paramKey]: Number(el.value) });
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

  document.getElementById('lessonZoomInBtn')?.addEventListener('click', () => engine.zoom(1.18));
  document.getElementById('lessonZoomOutBtn')?.addEventListener('click', () => engine.zoom(0.84));
  document.getElementById('lessonResetGraphBtn')?.addEventListener('click', () => engine.resetView());

  document.getElementById('lessonFormulaForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const expr = document.getElementById('lessonFormulaInput').value.trim();
    try {
      engine.setExpression(expr);
      showToast(`Đã cập nhật hàm số y = ${expr}`, 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  markDoneBtn?.addEventListener('click', async () => {
    const doneSet = new Set(session.user.completedLessonIds || []);
    doneSet.add(Number(currentLesson.id));
    const updatedList = Array.from(doneSet);
    const nextXp = Number(session.user.xp || 1480) + 40;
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
  });

  document.getElementById('saveLessonNoteBtn')?.addEventListener('click', () => {
    if (!noteArea) return;
    localStorage.setItem(`calculuslab_note_${session.user.id}_${currentLesson.id}`, noteArea.value);
    showToast('Đã lưu ghi chú cá nhân cho bài học này.', 'success');
  });

  renderLessonDetails(currentLesson);
}

/* ---------- 3. LUYỆN TẬP LỜI GIẢI TỪNG BƯỚC & NỘP BÀI TẬP (practice.html) ---------- */
async function initPracticePage(session) {
  const stepHost = document.getElementById('stepProblemHost');
  const mcqHost = document.getElementById('mcqPracticeHost');
  const courseFilter = document.getElementById('practiceCourseFilter');
  const diffFilter = document.getElementById('practiceDifficultyFilter');
  const assignmentSelect = document.getElementById('submitAssignmentSelect');
  const essayForm = document.getElementById('submitAssignmentForm');

  if (!stepHost) return;
  stepHost.innerHTML = renderLoadingSkeleton(2);

  let questions = [];
  let assignments = [];
  try {
    [questions, assignments] = await Promise.all([
      getCollection('questions'),
      getCollection('assignments')
    ]);
  } catch (err) {
    stepHost.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  // Trạng thái chỉ số bước đang mở của từng bài tự luận (mặc định mở Bước 1 = index 0)
  const stepProgressMap = {};

  function renderPracticeLists() {
    const cId = courseFilter?.value || 'ALL';
    const diff = diffFilter?.value || 'ALL';

    const activeQuestions = questions.filter((q) => {
      if (q.status === 'archived') return false;
      const matchCourse = cId === 'ALL' || Number(q.courseId) === Number(cId);
      const matchDiff = diff === 'ALL' || q.difficulty === diff;
      return matchCourse && matchDiff;
    });

    const stepQuestions = activeQuestions.filter((q) => q.type === 'step');
    const mcqQuestions = activeQuestions.filter((q) => q.type === 'mcq');

    if (stepQuestions.length === 0) {
      stepHost.innerHTML = renderEmptyState({
        title: 'Không có bài tập tự luận từng bước khớp bộ lọc',
        actionId: 'resetPracticeFilterBtn'
      });
      document.getElementById('resetPracticeFilterBtn')?.addEventListener('click', () => {
        courseFilter.value = 'ALL';
        diffFilter.value = 'ALL';
        renderPracticeLists();
      });
    } else {
      stepHost.innerHTML = stepQuestions
        .map((q) => {
          const totalSteps = (q.steps || []).length;
          const currentIdx = stepProgressMap[q.id] ?? 0;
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

              <p class="fw-medium mb-2">${q.prompt}</p>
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
                              <div class="small mb-2">${st.detail}</div>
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
              <div class="p-2.5 px-3 py-2 rounded-3 border mb-3 ${isLastStep ? 'bg-success-subtle border-success' : 'bg-body-tertiary'}">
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
          renderPracticeLists();
        };
      });
      stepHost.querySelectorAll('[data-step-next]').forEach((btn) => {
        btn.onclick = () => {
          const id = Number(btn.dataset.stepNext);
          const q = stepQuestions.find((item) => Number(item.id) === id);
          stepProgressMap[id] = Math.min((q?.steps?.length || 1) - 1, (stepProgressMap[id] ?? 0) + 1);
          renderPracticeLists();
        };
      });
      stepHost.querySelectorAll('[data-step-reset]').forEach((btn) => {
        btn.onclick = () => {
          stepProgressMap[Number(btn.dataset.stepReset)] = 0;
          renderPracticeLists();
        };
      });
    }

    if (mcqHost) {
      if (mcqQuestions.length === 0) {
        mcqHost.innerHTML = renderEmptyState({ title: 'Không có câu hỏi trắc nghiệm khớp bộ lọc' });
      } else {
        mcqHost.innerHTML = mcqQuestions
          .map(
            (q, idx) => `
            <div class="cl-card mb-3" data-mcq-box="${q.id}">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="cl-badge cl-badge-primary">Câu ${idx + 1} · ${escapeHtml(q.topic)}</span>
                <span class="cl-badge cl-badge-accent">${escapeHtml(q.difficulty)}</span>
              </div>
              <p class="fw-medium mb-2">${q.prompt}</p>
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
            fb.hidden = false;
            fb.className = `p-2.5 px-3 py-2 rounded-3 small mt-2 ${isRight ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`;
            fb.innerHTML = `<strong>${isRight ? 'Chính xác!' : 'Chưa đúng.'}</strong> ${q.explanation || ''}`;
            renderMath(fb);
          };
        });
      }
    }
  }

  // Đổ danh sách bài tập đang mở để Sinh viên nộp tự luận cho Giảng viên chấm
  if (assignmentSelect) {
    const openAssignments = assignments.filter((a) => a.status === 'active');
    assignmentSelect.innerHTML = openAssignments.length
      ? openAssignments.map((a) => `<option value="${a.id}">${escapeHtml(a.title)} (Hạn: ${formatDate(a.dueDate)})</option>`).join('')
      : '<option value="">Hiện không có bài tập nào đang mở nộp</option>';
  }

  essayForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const assignmentId = Number(assignmentSelect.value);
    const answerText = document.getElementById('studentEssayInput').value.trim();
    if (!assignmentId || answerText.length < 15) {
      showToast('Vui lòng trình bày lời giải tự luận tối thiểu 15 ký tự trước khi nộp.', 'danger');
      return;
    }

    const targetAssign = assignments.find((a) => Number(a.id) === assignmentId);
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
      userId: 3,
      role: 'lecturer',
      type: 'submission',
      title: `Bài nộp mới từ ${session.user.fullName}`,
      message: `${session.user.fullName} vừa nộp lời giải cho "${targetAssign?.title}".`,
      link: 'pages/grading.html'
    });

    document.getElementById('studentEssayInput').value = '';
    showToast('Đã nộp bài tự luận thành công! Giảng viên sẽ chấm điểm trong mục Chấm bài.', 'success');
  });

  courseFilter?.addEventListener('change', renderPracticeLists);
  diffFilter?.addEventListener('change', renderPracticeLists);
  renderPracticeLists();
}

/* ---------- 4. PHÒNG THI ẢO BẤM GIỜ & GIÁM SÁT CHUYỂN TAB (exam-taking.html) ---------- */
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
  let lastViolationTime = 0;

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
    const now = Date.now();
    // Chống cộng đúp khi thoát fullscreen và chuyển tab xảy ra đồng thời
    if (now - lastViolationTime > 450) {
      lastViolationTime = now;
      tabSwitches += 1;
    }

    const badge = document.getElementById('examTabSwitchBadge');
    if (badge) {
      badge.innerHTML = `<i class="bi bi-exclamation-triangle-fill"></i> Cảnh báo: ${tabSwitches}/${activeExam.maxTabSwitches}`;
    }

    if (tabSwitches >= activeExam.maxTabSwitches) {
      showToast(`Bạn đã vượt quá giới hạn vi phạm (${tabSwitches}/${activeExam.maxTabSwitches} lần). Hệ thống tự động thu bài!`, 'danger');
      finishExam(true);
      return;
    }

    showToast(`${reasonText} (Cảnh báo ${tabSwitches}/${activeExam.maxTabSwitches})`, 'warning');

    if (showFsOverlay) {
      const overlay = document.getElementById('examFullscreenGuardOverlay');
      const countEl = document.getElementById('examFsViolationCountText');
      if (countEl) {
        countEl.textContent = `${tabSwitches}/${activeExam.maxTabSwitches}`;
      }
      if (overlay) {
        overlay.hidden = false;
      }
    }
  }

  // Giám sát chuyển tab bằng Page Visibility API
  document.addEventListener('visibilitychange', () => {
    if (!isExamRunning || document.visibilityState !== 'hidden') return;
    recordExamViolation('Cảnh báo giám sát: Bạn vừa chuyển khỏi tab phòng thi', false);
  });

  // Giám sát thoát chế độ toàn màn hình (Fullscreen API)
  const onFullscreenChange = () => {
    if (!isExamRunning) return;
    if (!getFullscreenElement() && fullscreenSupportedAndEntered) {
      recordExamViolation('Cảnh báo giám sát: Bạn đã thoát chế độ toàn màn hình khi chưa nộp bài', true);
    } else if (getFullscreenElement()) {
      const overlay = document.getElementById('examFullscreenGuardOverlay');
      if (overlay) overlay.hidden = true;
    }
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  function countValidMcqQuestions(ex) {
    const matched = questions.filter((q) => (ex.questionIds || []).includes(Number(q.id)) && q.type === 'mcq');
    return matched.length || (ex.questionIds || []).length;
  }

  function renderLobby() {
    document.body.classList.remove('cl-exam-focus-mode');
    lobbyHost.hidden = false;
    roomHost.hidden = true;
    resultHost.hidden = true;

    const requestedExamId = Number(new URLSearchParams(window.location.search).get('examId'));
    const inMaintenance = Boolean(sysSettings?.maintenanceMode);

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
            const realQuestionCount = countValidMcqQuestions(ex);
            const isTarget = Number(ex.id) === requestedExamId;
            return `
              <div class="col-12 col-md-6 col-lg-4" id="examCard_${ex.id}">
                <article class="cl-card ${isTarget ? 'border-primary' : ''}">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="cl-badge cl-badge-primary">${escapeHtml(ex.code)}</span>
                    ${renderStatusBadge(ex.status)}
                  </div>
                  <h6 class="fw-bold mb-2">${escapeHtml(ex.title)}</h6>
                  <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(ex.description)}</p>
                  <div class="small text-secondary mb-3 tabular-nums">
                    <div><i class="bi bi-stopwatch me-1"></i>Thời gian: <strong>${ex.durationMin} phút</strong></div>
                    <div><i class="bi bi-shield-exclamation me-1"></i>Giới hạn vi phạm: <strong>${ex.maxTabSwitches} lần</strong></div>
                    <div><i class="bi bi-list-ol me-1"></i>Số lượng: <strong>${realQuestionCount} câu trắc nghiệm</strong></div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-primary w-100"
                    data-start-exam="${ex.id}"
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
    examQuestions = questions.filter((q) => (activeExam.questionIds || []).includes(Number(q.id)) && q.type === 'mcq');
    if (examQuestions.length === 0) {
      examQuestions = questions.filter((q) => q.type === 'mcq').slice(0, 10);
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
    const answeredCount = Object.keys(answers).length;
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
      const isAnswered = q && answers[q.id] !== undefined;
      btn.classList.toggle('is-answered', Boolean(isAnswered));
      btn.classList.toggle('is-current', idx === currentQuestionIdx);
    });

    roomHost.querySelectorAll('.cl-exam-question-card').forEach((card, idx) => {
      card.classList.toggle('is-current', idx === currentQuestionIdx);
    });
  }

  function renderExamRoom() {
    const m = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const s = String(remainingSec % 60).padStart(2, '0');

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
              <i class="bi bi-exclamation-triangle-fill"></i> Cảnh báo: ${tabSwitches}/${activeExam.maxTabSwitches}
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
                .map(
                  (q, idx) => `
                  <article class="cl-card cl-exam-question-card ${idx === 0 ? 'is-current' : ''}" id="examQuestionCard_${idx}" data-qcard-idx="${idx}">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                      <span class="fw-bold text-primary tabular-nums">Câu ${idx + 1} / ${examQuestions.length}</span>
                      <div class="d-flex gap-2 align-items-center">
                        <span class="cl-badge cl-badge-accent">${escapeHtml(q.topic)}</span>
                        <span class="cl-caption text-secondary">${escapeHtml(q.difficulty || 'Chuẩn')}</span>
                      </div>
                    </div>
                    <p class="fw-medium mb-3">${q.prompt}</p>
                    <div class="row g-2">
                      ${(q.options || [])
                        .map(
                          (opt, optIdx) => `
                          <div class="col-12 col-md-6">
                            <label class="cl-exam-option-label p-2.5 px-3 py-2 border rounded-3 d-flex align-items-center gap-2 w-100" data-opt-label="${q.id}_${optIdx}">
                              <input type="radio" class="form-check-input m-0" name="exam_q_${q.id}" data-q-idx="${idx}" value="${optIdx}" />
                              <span><strong>${String.fromCharCode(65 + optIdx)}.</strong> ${escapeHtml(opt)}</span>
                            </label>
                          </div>
                        `
                        )
                        .join('')}
                    </div>
                  </article>
                `
                )
                .join('')}
            </div>
          </div>

          <!-- Cột phải: Bảng điều hướng câu hỏi (Question Palette) -->
          <div class="col-12 col-lg-4 col-xl-3">
            <aside class="cl-card cl-palette-sticky" style="height: auto;">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold mb-0"><i class="bi bi-grid-3x3-gap-fill text-primary me-1"></i>Bảng câu hỏi</h6>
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
            Vi phạm đã ghi nhận: <span id="examFsViolationCountText">1/${activeExam.maxTabSwitches}</span>
          </span>
          <h5 class="fw-bold mb-2">Bạn vừa thoát chế độ Toàn màn hình!</h5>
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
      const answeredCount = Object.keys(answers).length;
      const { confirmed } = await confirmAction({
        title: 'Xác nhận nộp bài kiểm tra',
        message: `Bạn đã trả lời ${answeredCount}/${examQuestions.length} câu hỏi. Sau khi nộp hệ thống sẽ thoát toàn màn hình và chấm điểm ngay lập tức.`,
        confirmText: 'Nộp bài & Xem điểm'
      });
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
      if (answers[q.id] === Number(q.correctIndex)) correct += 1;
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
      essayAnswer: `Đạt ${correct}/${examQuestions.length} câu trắc nghiệm (${autoSubmitted ? 'Tự động thu bài' : 'Nộp chủ động'}).`,
      feedback: passed ? 'Hoàn thành tốt bài kiểm tra trắc nghiệm.' : 'Điểm dưới ngưỡng đạt, cần ôn tập lại công thức chương.',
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
      const nextXp = Number(session.user.xp || 0) + gainedXp;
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
        <h4 class="fw-bold mb-1">Kết quả bài thi: <span class="text-primary tabular-nums">${score}/10 điểm</span></h4>
        <p class="text-secondary small tabular-nums mb-3">
          Số câu đúng: <strong>${correct}/${examQuestions.length}</strong> · Số lần chuyển tab: <strong>${tabSwitches}</strong>
        </p>
        <div class="d-flex justify-content-center gap-2">
          <button type="button" class="btn btn-outline-neutral" id="backToExamLobbyBtn">← Quay lại danh sách đề</button>
          <a href="my-progress.html" class="btn btn-primary">Xem Bảng điểm tích lũy →</a>
        </div>
      </div>

      <h6 class="fw-bold mb-3">Đáp án &amp; Giải thích chi tiết từng câu</h6>
      <div class="d-flex flex-column gap-3">
        ${examQuestions
          .map((q, idx) => {
            const userAns = answers[q.id];
            const isOk = userAns === Number(q.correctIndex);
            return `
              <div class="cl-card">
                <div class="d-flex justify-content-between mb-1">
                  <strong>Câu ${idx + 1}: ${escapeHtml(q.topic)}</strong>
                  ${renderStatusBadge(isOk ? 'completed' : 'rejected', isOk ? 'Đúng' : 'Sai / Chưa chọn')}
                </div>
                <p class="small mb-2">${q.prompt}</p>
                <div class="small mb-1">Đáp án đúng: <strong class="text-success">${escapeHtml(q.options[q.correctIndex])}</strong></div>
                <div class="small text-secondary">${q.explanation || ''}</div>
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
async function initMyProgressPage(session) {
  const host = document.getElementById('myProgressHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  try {
    const submissions = await getCollection('submissions');
    const mySubs = submissions.filter((s) => Number(s.studentId) === Number(session.user.id));
    const graded = mySubs.filter((s) => s.score !== null && s.score !== undefined);
    const avg = graded.length
      ? (graded.reduce((a, b) => a + Number(b.score), 0) / graded.length).toFixed(2)
      : '0.00';

    host.innerHTML = `
      <div class="row g-3 mb-4">
        <div class="col-12 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Điểm trung bình hệ 10</span>
            <div class="cl-kpi-value tabular-nums">${avg}</div>
            <span class="cl-badge cl-badge-primary">Tổng hợp Bài tập &amp; Đề thi</span>
          </div>
        </div>
        <div class="col-6 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Bài đã được chấm</span>
            <div class="cl-kpi-value tabular-nums">${graded.length}/${mySubs.length}</div>
            <span class="cl-badge cl-badge-completed">Đồng bộ thời gian thực</span>
          </div>
        </div>
        <div class="col-6 col-md-4">
          <div class="cl-kpi-card">
            <span class="cl-kpi-label">Bài đang chờ Giảng viên chấm</span>
            <div class="cl-kpi-value tabular-nums">${mySubs.length - graded.length}</div>
            <span class="cl-badge cl-badge-pending">Tự luận từng bước</span>
          </div>
        </div>
      </div>

      <div class="row g-4 mb-4">
        <div class="col-12 col-lg-7">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Biểu đồ lịch sử điểm số qua các bài đánh giá</h6>
            <div style="height: 250px;"><canvas id="progressHistoryChart"></canvas></div>
          </div>
        </div>
        <div class="col-12 col-lg-5">
          <div class="cl-card">
            <h6 class="fw-bold mb-3">Mức độ thành thạo theo chuyên đề Giải tích</h6>
            <div style="height: 250px;"><canvas id="progressTopicChart"></canvas></div>
          </div>
        </div>
      </div>

      <div class="cl-card">
        <div class="cl-card-header flex-wrap">
          <h6 class="fw-bold mb-0">Lịch sử nộp bài &amp; Nhận xét chi tiết của Giảng viên</h6>
          <select id="progressStatusFilter" class="form-select form-select-sm" style="max-width: 210px;">
            <option value="ALL">Tất cả trạng thái</option>
            <option value="completed">Đã chấm điểm</option>
            <option value="pending">Đang chờ chấm</option>
          </select>
        </div>
        <div id="progressTableWrap"></div>
      </div>
    `;

    const renderTable = (filterVal = 'ALL') => {
      const list = mySubs.filter((s) => filterVal === 'ALL' || s.status === filterVal);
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
                .map(
                  (s) => `
                  <tr>
                    <td class="fw-medium">${escapeHtml(s.targetTitle)}</td>
                    <td><span class="cl-badge cl-badge-accent">${s.targetType === 'exam' ? 'Đề thi bấm giờ' : 'Bài tập tự luận'}</span></td>
                    <td class="small text-secondary tabular-nums">${formatDate(s.submittedAt, true)}</td>
                    <td class="num fw-bold tabular-nums">${formatScore(s.score)} / ${s.maxScore || 10}</td>
                    <td>${renderStatusBadge(s.status)}</td>
                    <td class="small">${s.feedback ? escapeHtml(s.feedback) : '<span class="text-secondary">Đang chờ TS. Doãn Tuấn Anh nhận xét...</span>'}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    };

    renderTable('ALL');
    document.getElementById('progressStatusFilter')?.addEventListener('change', (e) => renderTable(e.target.value));

    if (window.Chart) {
      const histCtx = document.getElementById('progressHistoryChart');
      if (histCtx) {
        new window.Chart(histCtx, {
          type: 'bar',
          data: {
            labels: graded.length ? graded.map((g, i) => `Lần ${i + 1}`) : ['Bài 1', 'Giữa kỳ'],
            datasets: [
              {
                label: 'Điểm đạt được',
                data: graded.length ? graded.map((g) => Number(g.score)) : [8.5, 8.0],
                backgroundColor: '#4F46E5',
                borderRadius: 6
              }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10 } } }
        });
      }

      const topicCtx = document.getElementById('progressTopicChart');
      if (topicCtx) {
        new window.Chart(topicCtx, {
          type: 'radar',
          data: {
            labels: ['Giới hạn', 'Đạo hàm', 'Tiếp tuyến', 'Tổng Riemann', 'Chuỗi Taylor'],
            datasets: [
              {
                label: 'Năng lực (%)',
                data: [88, 92, 85, 80, 72],
                borderColor: '#06B6D4',
                backgroundColor: 'rgba(6, 182, 212, 0.20)'
              }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100 } } }
        });
      }
    }
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
  }
}

/* ---------- 6. FLASHCARDS 3D & TRẮC NGHIỆM NHANH (flashcards.html) ---------- */
async function initFlashcardsPage(session) {
  const scene = document.getElementById('flashcardScene');
  const filterSelect = document.getElementById('flashcardFilterSelect');
  const quizHost = document.getElementById('flashcardMiniQuizHost');
  if (!scene) return;

  let cards = [];
  let questions = [];
  try {
    [cards, questions] = await Promise.all([getCollection('flashcards'), getCollection('questions')]);
  } catch (err) {
    scene.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  let masteredSet = new Set((session.user.masteredFlashcardIds || []).map(Number));
  let currentIndex = 0;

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
      scene.innerHTML = renderEmptyState({
        title: 'Không có thẻ nào trong nhóm lọc này',
        message: 'Bạn đã thuộc hết thẻ cần ôn hoặc chưa đánh dấu thẻ nào.',
        actionText: 'Xem tất cả thẻ',
        actionId: 'resetFlashcardFilterBtn'
      });
      document.getElementById('resetFlashcardFilterBtn')?.addEventListener('click', () => {
        filterSelect.value = 'ALL';
        currentIndex = 0;
        renderCurrentCard();
      });
      return;
    }

    currentIndex = ((currentIndex % list.length) + list.length) % list.length;
    const card = list[currentIndex];
    const isMastered = masteredSet.has(Number(card.id));

    scene.classList.remove('is-flipped');
    scene.innerHTML = `
      <div class="cl-flashcard-inner">
        <!-- Mặt trước: Khái niệm / Quy tắc -->
        <div class="cl-flashcard-face">
          <div class="d-flex gap-2 mb-3">
            <span class="cl-badge cl-badge-primary">${escapeHtml(card.topic)}</span>
            <span class="cl-badge ${isMastered ? 'cl-badge-completed' : 'cl-badge-warning'}">${isMastered ? 'Đã thuộc' : 'Cần ôn lại'}</span>
          </div>
          <h4 class="fw-bold mb-2">${escapeHtml(card.frontTitle)}</h4>
          <p class="text-secondary mb-3">${escapeHtml(card.frontHint)}</p>
          <span class="cl-caption text-primary fw-medium"><i class="bi bi-arrow-repeat me-1"></i>Nhấn vào thẻ (hoặc phím Space) để lật xem công thức KaTeX (${currentIndex + 1}/${list.length})</span>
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
    scene.classList.toggle('is-flipped');
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      scene.classList.toggle('is-flipped');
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

  async function saveMastery(mastered) {
    const list = getFilteredCards();
    if (!list.length) return;
    const card = list[currentIndex];
    if (mastered) masteredSet.add(Number(card.id));
    else masteredSet.delete(Number(card.id));

    const arr = Array.from(masteredSet);
    await updateRecord('users', session.user.id, { masteredFlashcardIds: arr });
    session.user.masteredFlashcardIds = arr;
    showToast(mastered ? 'Đã đánh dấu Đã thuộc thẻ công thức!' : 'Đã đưa thẻ vào danh sách Cần ôn lại.', 'info');
    renderCurrentCard();
  }

  document.getElementById('markMasteredBtn')?.addEventListener('click', () => saveMastery(true));
  document.getElementById('markReviewBtn')?.addEventListener('click', () => saveMastery(false));
  filterSelect?.addEventListener('change', () => {
    currentIndex = 0;
    renderCurrentCard();
  });

  // Mini Quiz ôn tập nhanh 4 câu cuối trang
  if (quizHost) {
    const quizPool = questions.filter((q) => q.type === 'mcq').slice(0, 4);
    quizHost.innerHTML = `
      <form id="miniQuizForm" class="d-flex flex-column gap-3">
        ${quizPool
          .map(
            (q, idx) => `
            <div class="p-3 rounded-3 border bg-body-tertiary">
              <div class="fw-bold small mb-2">Câu ${idx + 1}: ${q.prompt}</div>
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
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div id="miniQuizScoreBanner" class="fw-bold tabular-nums"></div>
          <button type="submit" class="btn btn-primary btn-sm"><i class="bi bi-check2-all"></i> Chấm điểm Mini Quiz</button>
        </div>
      </form>
    `;
    renderMath(quizHost);

    document.getElementById('miniQuizForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      let right = 0;
      quizPool.forEach((q) => {
        const picked = quizHost.querySelector(`input[name="mini_q_${q.id}"]:checked`);
        if (picked && Number(picked.value) === Number(q.correctIndex)) right += 1;
      });
      const banner = document.getElementById('miniQuizScoreBanner');
      banner.className = `fw-bold tabular-nums ${right >= 3 ? 'text-success' : 'text-warning'}`;
      banner.textContent = `Kết quả Mini Quiz: Đúng ${right}/${quizPool.length} câu (${((right / quizPool.length) * 10).toFixed(1)}/10 điểm)`;
      if (right >= 3) {
        const nextXp = Number(session.user.xp || 0) + 25;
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
        launchFormulaConfetti(false);
        showToast(`Xuất sắc! Bạn đạt ${right}/${quizPool.length} câu và nhận +25 XP thưởng!`, 'success');
      } else {
        showToast(`Bạn đạt ${right}/${quizPool.length} câu trong bài trắc nghiệm ôn tập nhanh!`, 'info');
      }
    });
  }

  renderCurrentCard();
}

/* ---------- KHỞI ĐỘNG MODULE SINH VIÊN ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  const session = await enforceRole(['student']);
  if (!session) return;

  await renderAuthenticatedShell('Không gian học tập Sinh viên');
  const page = document.body.dataset.page;
  if (page === 'student-dashboard') initStudentDashboard(session);
  if (page === 'lesson-view') initLessonView(session);
  if (page === 'practice') initPracticePage(session);
  if (page === 'exam-taking') initExamTakingPage(session);
  if (page === 'my-progress') initMyProgressPage(session);
  if (page === 'flashcards') initFlashcardsPage(session);
});
