/* ==========================================================================
   CALCULUSLAB v3.0 — GUEST MODULE (js/modules/guest.js)
   - Điều khiển 3 màn hình công khai của Khách (SV1):
     1. index.html (Trang chủ Long-scroll + Đồ thị mô phỏng trực tiếp)
     2. pages/courses.html (Danh mục khóa học, lọc học kỳ, xem syllabus, đăng ký học)
     3. pages/gallery.html (Gallery đồ thị 2D/3D, phóng to, giới hạn 3 lượt dùng thử Khách)
   ========================================================================== */

import {
  getCollection,
  createRecord,
  updateRecord,
  getRootPrefix,
  getSimulatedUiState
} from '../api.js';
import { getCurrentSession, syncSessionUser, getGuestTrialInfo, consumeGuestTrial, GUEST_TRIAL_LIMIT } from '../auth.js';
import { renderGuestLayout, renderAuthenticatedShell, showToast, showGuestLimitModal } from '../layout.js';
import {
  escapeHtml,
  renderMath,
  renderStatusBadge,
  renderLoadingSkeleton,
  renderEmptyState,
  renderErrorState,
  withSubmitLock
} from '../main.js';
import { CalculusGraphEngine, compileMathExpression } from './graph-engine.js';

let guestTrialAllowedByAdmin = true;
let guestTrialLimitByAdmin = GUEST_TRIAL_LIMIT;
let lastWheelTrialApprovedAt = 0;

/**
 * Trì hoãn thực thi hàm xử lý tìm kiếm khi người dùng đang gõ liên tục.
 * @param {Function} fn Hàm callback cần debounce
 * @param {number} [delay=250] Thời gian trễ tính bằng mili-giây
 * @returns {Function}
 */
function debounceInput(fn, delay = 250) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Trì hoãn vẽ lại Canvas một khung hình khi có yêu cầu cập nhật giao diện thủ công.
 * (CalculusGraphEngine đã tự đăng ký MutationObserver cho thuộc tính theme).
 * @param {CalculusGraphEngine} engine Instance đồ thị cần vẽ lại
 */
function observeThemeRedraw(engine) {
  if (!engine || typeof engine.draw !== 'function') return;
  requestAnimationFrame(() => engine.draw());
}

/**
 * Chỉ hiển thị khung Skeleton nếu tải dữ liệu mất > 90ms hoặc đang test ?state=loading,
 * giúp chuyển trang từ cache localStorage mượt tức thì không bị chớp giật bố cục.
 */
function scheduleDeferredSkeleton(hostEl, rows = 3) {
  if (!hostEl) return () => {};
  const html = `<div class="col-12">${renderLoadingSkeleton(rows)}</div>`;
  if (getSimulatedUiState() === 'loading') {
    hostEl.innerHTML = html;
    return () => {};
  }
  const timerId = setTimeout(() => {
    hostEl.innerHTML = html;
  }, 90);
  return () => clearTimeout(timerId);
}

/**
 * Kiểm tra và tiêu thụ lượt dùng thử của Khách (tối đa 3 lượt) trước khi tương tác công cụ.
 * @param {string} [actionType='action'] Loại thao tác đang thực hiện
 * @returns {boolean} true nếu được phép tiếp tục
 */
function checkTrialBeforeAction(actionType = 'action') {
  const session = getCurrentSession();
  if (session.isAuthenticated) return true;
  if (!guestTrialAllowedByAdmin) {
    showGuestLimitModal();
    return false;
  }

  // Gom các xung cuộn chuột liên tiếp trong 450ms thành 1 lượt thu phóng duy nhất
  const now = Date.now();
  if (actionType === 'zoom' && now - lastWheelTrialApprovedAt < 450) {
    return true;
  }

  const res = consumeGuestTrial(guestTrialLimitByAdmin);
  updateTrialBadges();
  if (!res.allowed) {
    showGuestLimitModal();
    return false;
  }
  if (actionType === 'zoom') {
    lastWheelTrialApprovedAt = now;
  }
  return true;
}

/**
 * Cập nhật huy hiệu hiển thị số lượt dùng thử còn lại của Khách trên giao diện.
 */
function updateTrialBadges() {
  const info = getGuestTrialInfo(guestTrialLimitByAdmin);
  document.querySelectorAll('[data-guest-trial-badge]').forEach((el) => {
    if (!info.isGuest) {
      el.textContent = 'Không giới hạn (Đã đăng nhập)';
      el.className = 'cl-badge cl-badge-completed';
    } else if (!guestTrialAllowedByAdmin) {
      el.textContent = 'Yêu cầu đăng nhập để vẽ thử';
      el.className = 'cl-badge cl-badge-warning';
    } else {
      el.textContent = `Khách dùng thử: còn ${info.remaining}/${info.limit} lượt`;
      el.className = `cl-badge ${info.remaining > 0 ? 'cl-badge-primary' : 'cl-badge-warning'} tabular-nums`;
    }
  });
}

/* ---------- 1. TRANG CHỦ (index.html) ---------- */
/**
 * Khởi tạo Trang chủ Khách (index.html): đồ thị Hero Canvas 2D tương tác, thanh trượt đạo hàm/tích phân và liên kết nhanh.
 * @returns {Promise<void>}
 */
async function initHomePage() {
  const canvas = document.getElementById('heroGraphCanvas');
  const tooltip = document.getElementById('heroGraphTooltip');

  if (canvas) {
    const engine = new CalculusGraphEngine(canvas, {
      tooltipEl: tooltip,
      expression: '0.25*x^3 - x + 1.5',
      x0: 1.1,
      dx: 0.6,
      a: -1.5,
      b: 2.0,
      n: 12,
      onMetricsChange: (m) => {
        const setTxt = (id, v) => {
          const el = document.getElementById(id);
          if (el) el.textContent = v;
        };
        setTxt('heroMetricTangent', Number.isFinite(m.slopeTangent) ? m.slopeTangent.toFixed(3) : '—');
        setTxt('heroMetricRiemann', Number.isFinite(m.riemannSum) ? m.riemannSum.toFixed(3) : '—');
        setTxt('heroMetricExact', Number.isFinite(m.exactIntegral) ? m.exactIntegral.toFixed(3) : '—');
      }
    });

    const x0Slider = document.getElementById('heroX0Range');
    const nSlider = document.getElementById('heroNRange');
    const presetSelect = document.getElementById('heroPresetSelect');

    if (x0Slider) {
      x0Slider.addEventListener('input', () => {
        const x0Lbl = document.getElementById('heroX0Label');
        if (x0Lbl) x0Lbl.textContent = Number(x0Slider.value).toFixed(2);
        engine.updateParams({ x0: Number(x0Slider.value) });
      });
    }
    if (nSlider) {
      nSlider.addEventListener('input', () => {
        const nLbl = document.getElementById('heroNLabel');
        if (nLbl) nLbl.textContent = nSlider.value;
        engine.updateParams({ n: Number(nSlider.value) });
      });
    }
    if (presetSelect) {
      presetSelect.addEventListener('change', () => {
        try {
          engine.setExpression(presetSelect.value);
        } catch (err) {
          showToast(err.message || 'Không thể nạp hàm số mẫu.', 'danger');
        }
      });
    }
    document.getElementById('heroResetViewBtn')?.addEventListener('click', () => {
      engine.resetView();
    });
    observeThemeRedraw(engine);
  }

  // Render danh sách khóa học nổi bật và đồ thị tiêu biểu từ db.json
  const courseHost = document.getElementById('homeFeaturedCourses');
  const galleryHost = document.getElementById('homeFeaturedGallery');
  if (!courseHost) return;

  const cancelHomeSkeleton = scheduleDeferredSkeleton(courseHost, 2);
  try {
    const [courses, graphs, lessons, questions, flashcards] = await Promise.all([
      getCollection('courses'),
      getCollection('galleryGraphs'),
      getCollection('lessons'),
      getCollection('questions'),
      getCollection('flashcards')
    ]);
    cancelHomeSkeleton();

    // Hiển thị số liệu thống kê thực tế từ db.json trên Hero
    const activeLessonsCount = lessons.filter((l) => l.status !== 'archived').length;
    const stepQuestionsCount = questions.filter((q) => q.type === 'step' && q.status !== 'archived').length;
    const activeFlashcardsCount = flashcards.filter((f) => f.status !== 'archived').length;
    const setStat = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setStat('homeStatLessons', activeLessonsCount);
    setStat('homeStatSteps', stepQuestionsCount);
    setStat('homeStatFlashcards', activeFlashcardsCount);

    if (courses.length === 0) {
      courseHost.innerHTML = `<div class="col-12">${renderEmptyState({ title: 'Chưa có khóa học nào được mở' })}</div>`;
    } else {
      courseHost.innerHTML = courses
        .map((c) => {
          const realLessonsCount = lessons.filter(
            (l) => Number(l.courseId) === Number(c.id) && l.status === 'completed'
          ).length;
          return `
          <div class="col-12 col-md-6 col-lg-4">
            <article class="cl-card">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="cl-badge cl-badge-primary">${escapeHtml(c.code)} · ${escapeHtml(c.semester)}</span>
                ${renderStatusBadge(c.status)}
              </div>
              <h3 class="h5 fw-bold mb-2">${escapeHtml(c.title)}</h3>
              <p class="text-secondary small mb-3 flex-grow-1">${escapeHtml(c.summary)}</p>
              <div class="d-flex justify-content-between align-items-center pt-3 border-top small text-secondary tabular-nums">
                <span><i class="bi bi-book me-1"></i>${escapeHtml(realLessonsCount)} bài · ${escapeHtml(c.credits)} tín chỉ</span>
                <a href="pages/courses.html?courseId=${encodeURIComponent(c.id)}" class="btn btn-soft-primary btn-sm">Chi tiết →</a>
              </div>
            </article>
          </div>
        `;
        })
        .join('');
    }

    if (galleryHost) {
      if (graphs.length === 0) {
        galleryHost.innerHTML = `<div class="col-12">${renderEmptyState({ title: 'Chưa có mẫu đồ thị nào trong thư viện' })}</div>`;
      } else {
        galleryHost.innerHTML = graphs
          .slice(0, 3)
          .map(
            (g) => `
          <div class="col-12 col-md-4">
            <div class="cl-card">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="cl-badge cl-badge-accent">${escapeHtml(g.category)}</span>
                <span class="small text-secondary fw-bold">${escapeHtml(g.dimension)}</span>
              </div>
              <h3 class="h6 fw-bold mb-2">${escapeHtml(g.title)}</h3>
              <div class="p-2 rounded bg-body-tertiary mb-2 text-center" data-latex="${escapeHtml(g.latex)}"></div>
              <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(g.description)}</p>
              <a href="pages/gallery.html?graphId=${encodeURIComponent(g.id)}" class="btn btn-outline-neutral btn-sm w-100">
                <i class="bi bi-arrows-fullscreen"></i> Khảo sát đồ thị
              </a>
            </div>
          </div>
        `
          )
          .join('');
        renderMath(galleryHost);
      }
    }
  } catch (err) {
    cancelHomeSkeleton();
    courseHost.innerHTML = `<div class="col-12">${renderErrorState({ message: err.message })}</div>`;
  }

  renderMath(document.body);
}

/* ---------- 2. DANH SÁCH KHÓA HỌC & ĐỀ CƯƠNG (pages/courses.html) ---------- */
/**
 * Khởi tạo trang Danh sách Khóa học & Đề cương (pages/courses.html): lọc theo môn học, tìm kiếm có debounce và xem chi tiết chương.
 * @returns {Promise<void>}
 */
async function initCoursesPage() {
  const listHost = document.getElementById('coursesGridHost');
  const searchInput = document.getElementById('courseSearchInput');
  const semesterSelect = document.getElementById('courseSemesterFilter');
  const statusSelect = document.getElementById('courseStatusFilter');
  const countEl = document.getElementById('coursesCountBadge');

  if (!listHost) return;
  const cancelCoursesSkeleton = scheduleDeferredSkeleton(listHost, 3);

  let allCourses = [];
  let allChapters = [];
  let allLessons = [];
  let allEnrollments = [];

  try {
    [allCourses, allChapters, allLessons, allEnrollments] = await Promise.all([
      getCollection('courses'),
      getCollection('chapters'),
      getCollection('lessons'),
      getCollection('enrollments').catch(() => [])
    ]);
    cancelCoursesSkeleton();
  } catch (err) {
    cancelCoursesSkeleton();
    listHost.innerHTML = `<div class="col-12">${renderErrorState({ message: err.message })}</div>`;
    return;
  }

  function renderFilteredCourses() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const sem = semesterSelect?.value || 'ALL';
    const st = statusSelect?.value || 'ALL';

    const filtered = allCourses.filter((c) => {
      const matchText =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.summary || '').toLowerCase().includes(q);
      const matchSem = sem === 'ALL' || c.semester === sem;
      const matchSt = st === 'ALL' || c.status === st;
      return matchText && matchSem && matchSt;
    });

    if (countEl) countEl.textContent = `${filtered.length} học phần`;

    if (filtered.length === 0) {
      listHost.innerHTML = `<div class="col-12">${renderEmptyState({
        title: 'Không có khóa học khớp bộ lọc',
        message: 'Hãy xóa từ khóa hoặc chuyển học kỳ về Tất cả để xem đầy đủ học phần Giải tích.',
        actionText: 'Xóa bộ lọc',
        actionId: 'resetCourseFiltersBtn'
      })}</div>`;
      const resetBtn = document.getElementById('resetCourseFiltersBtn');
      if (resetBtn) {
        resetBtn.onclick = () => {
          if (searchInput) searchInput.value = '';
          if (semesterSelect) semesterSelect.value = 'ALL';
          if (statusSelect) statusSelect.value = 'ALL';
          renderFilteredCourses();
        };
      }
      return;
    }

    const root = getRootPrefix();
    const session = getCurrentSession();
    const requestedCourseId = Number(new URLSearchParams(window.location.search).get('courseId'));

    listHost.innerHTML = filtered
      .map((c) => {
        const courseChapters = allChapters.filter((ch) => Number(ch.courseId) === Number(c.id) && ch.status !== 'archived');
        const realLessonsCount = allLessons.filter(
          (l) => Number(l.courseId) === Number(c.id) && l.status === 'completed'
        ).length;
        const isArchived = c.status === 'archived';
        const isHighlighted = Number(c.id) === requestedCourseId;
        const lessonLinkHref =
          session.role === 'lecturer'
            ? `${root}/pages/lesson-editor.html`
            : session.role === 'admin'
            ? `${root}/pages/admin-courses.html`
            : `${root}/pages/lesson-view.html?courseId=${encodeURIComponent(c.id)}`;
        const lessonLinkText =
          session.role === 'lecturer'
            ? 'Quản lý bài giảng'
            : session.role === 'admin'
            ? 'Kiểm duyệt bài'
            : 'Vào bài học';

        return `
          <div class="col-12 col-lg-6" id="courseCard_${c.id}">
            <article class="cl-card ${isHighlighted ? 'border-primary' : ''}">
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <div class="d-flex align-items-center gap-2">
                  <span class="cl-badge cl-badge-primary">${escapeHtml(c.code)}</span>
                  <span class="cl-badge cl-badge-accent">${escapeHtml(c.semester)}</span>
                </div>
                ${renderStatusBadge(c.status)}
              </div>

              <h2 class="h5 fw-bold mb-2">${escapeHtml(c.title)}</h2>
              <p class="text-secondary small mb-3">${escapeHtml(c.summary)}</p>

              <div class="row g-2 mb-3 small text-secondary tabular-nums">
                <div class="col-6"><i class="bi bi-person-workspace me-1 text-primary"></i>${escapeHtml(c.lecturerName || 'Giảng viên Bộ môn Toán')}</div>
                <div class="col-6"><i class="bi bi-people me-1 text-primary"></i>${escapeHtml(c.studentsCount ?? 0)} sinh viên theo học</div>
                <div class="col-6"><i class="bi bi-layers me-1 text-primary"></i>${courseChapters.length} chương · ${escapeHtml(realLessonsCount)} bài giảng</div>
                <div class="col-6"><i class="bi bi-award me-1 text-primary"></i>${escapeHtml(c.credits)} tín chỉ (${escapeHtml(c.level || 'Cơ sở')})</div>
              </div>

              <div class="mt-auto pt-3 border-top d-flex flex-wrap gap-2 justify-content-between align-items-center">
                <button type="button" class="btn btn-outline-neutral btn-sm" data-view-syllabus="${escapeHtml(c.id)}">
                  <i class="bi bi-list-columns-reverse"></i> Xem Syllabus
                </button>
                <div class="d-flex gap-2">
                  <a href="${escapeHtml(lessonLinkHref)}" class="btn btn-soft-primary btn-sm">
                    <i class="bi bi-play-circle"></i> ${escapeHtml(lessonLinkText)}
                  </a>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-enroll-course="${escapeHtml(c.id)}"
                    ${isArchived ? 'disabled title="Học phần đã lưu trữ"' : ''}
                  >
                    <i class="bi bi-plus-circle"></i> ${isArchived ? 'Đã đóng ĐK' : 'Đăng ký học'}
                  </button>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join('');

    // Gắn sự kiện mở Modal Syllabus
    listHost.querySelectorAll('[data-view-syllabus]').forEach((btn) => {
      btn.onclick = () => openSyllabusModal(Number(btn.dataset.viewSyllabus));
    });

    // Gắn sự kiện mở Modal Đăng ký học phần
    listHost.querySelectorAll('[data-enroll-course]').forEach((btn) => {
      btn.onclick = () => openEnrollModal(Number(btn.dataset.enrollCourse));
    });
  }

  function openSyllabusModal(courseId) {
    const course = allCourses.find((c) => Number(c.id) === courseId);
    if (!course) return;
    const chapters = allChapters.filter(
      (ch) => Number(ch.courseId) === courseId && ch.status !== 'archived'
    );
    const lessons = allLessons.filter((l) => Number(l.courseId) === courseId && l.status === 'completed');

    const titleEl = document.getElementById('syllabusModalTitle');
    const body = document.getElementById('syllabusModalBody');
    if (!body) return;
    if (titleEl) titleEl.textContent = `${course.code} — ${course.title}`;
    body.innerHTML = `
      <p class="text-secondary small mb-3">${escapeHtml(course.summary)}</p>
      <h3 class="h6 fw-bold mb-2">Kế hoạch giảng dạy theo tuần</h3>
      <div class="table-responsive mb-3">
        <table class="table cl-table table-sm">
          <thead><tr><th>Thời lượng</th><th>Nội dung trọng tâm</th></tr></thead>
          <tbody>
            ${(course.syllabus || [])
              .map((s) => `<tr><td class="fw-medium tabular-nums">${escapeHtml(s.week)}</td><td>${escapeHtml(s.topic)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      </div>
      <h3 class="h6 fw-bold mb-2">Danh sách Chương &amp; Bài giảng xuất bản (${lessons.length} bài)</h3>
      <ul class="list-group list-group-flush border rounded-3">
        ${
          chapters.length === 0
            ? '<li class="list-group-item small text-secondary">Đang cập nhật danh mục chương.</li>'
            : chapters
                .map((ch) => {
                  const chLessons = lessons.filter((l) => Number(l.chapterId) === Number(ch.id));
                  return `
                    <li class="list-group-item">
                      <div class="fw-bold small">${escapeHtml(ch.title)}</div>
                      <div class="small text-secondary mt-1">
                        ${
                          chLessons.length
                            ? chLessons.map((l) => `• ${escapeHtml(l.title)} (${escapeHtml(l.durationMin)} phút)`).join('<br/>')
                            : '• Chưa có bài giảng xuất bản'
                        }
                      </div>
                    </li>
                  `;
                })
                .join('')
        }
      </ul>
    `;
    window.bootstrap.Modal.getOrCreateInstance(document.getElementById('syllabusModal')).show();
  }

  const enrollForm = document.getElementById('courseEnrollForm');
  const fullNameInput = document.getElementById('enrollFullName');
  const emailInput = document.getElementById('enrollEmail');
  const scoreInput = document.getElementById('enrollTargetScore');
  const emailFeedbackEl = document.getElementById('enrollEmailFeedback');

  [fullNameInput, emailInput, scoreInput].forEach((inp) => {
    inp?.addEventListener('input', () => {
      inp.classList.remove('is-invalid');
      if (inp === emailInput && emailFeedbackEl) {
        emailFeedbackEl.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
      }
    });
  });

  function openEnrollModal(courseId) {
    const course = allCourses.find((c) => Number(c.id) === courseId);
    if (!course) return;
    const session = getCurrentSession();
    document.getElementById('enrollCourseId').value = String(course.id);
    document.getElementById('enrollCourseTitle').textContent = `${course.code} — ${course.title}`;
    fullNameInput.value = session.user?.fullName || '';
    emailInput.value = session.user?.email || '';
    scoreInput.value = '8.5';
    enrollForm.classList.remove('was-validated');
    [fullNameInput, emailInput, scoreInput].forEach((inp) => inp?.classList.remove('is-invalid'));
    if (emailFeedbackEl) {
      emailFeedbackEl.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
    }
    window.bootstrap.Modal.getOrCreateInstance(document.getElementById('courseEnrollModal')).show();
  }

  if (enrollForm) {
    enrollForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = fullNameInput.value.trim();
      const cleanEmail = emailInput.value.trim().toLowerCase();
      const rawScore = scoreInput.value.trim();
      const targetScore = rawScore === '' ? NaN : Number(rawScore);
      const courseId = Number(document.getElementById('enrollCourseId').value);

      const nameValid = fullName.length >= 3;
      const emailFormatValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
      const scoreValid = Number.isFinite(targetScore) && targetScore >= 4 && targetScore <= 10;

      const isDuplicate =
        emailFormatValid &&
        allEnrollments.some(
          (en) =>
            en.status !== 'archived' &&
            Number(en.courseId) === courseId &&
            String(en.email || '').trim().toLowerCase() === cleanEmail
        );

      fullNameInput.classList.toggle('is-invalid', !nameValid);
      scoreInput.classList.toggle('is-invalid', !scoreValid);

      if (!emailFormatValid) {
        if (emailFeedbackEl) emailFeedbackEl.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
        emailInput.classList.add('is-invalid');
      } else if (isDuplicate) {
        if (emailFeedbackEl) emailFeedbackEl.textContent = 'Email này đã đăng ký học phần này trước đó.';
        emailInput.classList.add('is-invalid');
      } else {
        emailInput.classList.remove('is-invalid');
      }

      if (!nameValid || !emailFormatValid || !scoreValid) {
        showToast('Vui lòng kiểm tra lại các trường báo đỏ trong biểu mẫu đăng ký.', 'danger');
        return;
      }

      if (isDuplicate) {
        showToast('Email này đã đăng ký theo dõi học phần này rồi!', 'warning');
        return;
      }

      const submitBtn = document.getElementById('enrollSubmitBtn') || enrollForm.querySelector('[type="submit"]');
      await withSubmitLock(submitBtn, async () => {
        try {
          const session = getCurrentSession();
          const userId = session.isAuthenticated && session.user ? Number(session.user.id) : null;
          const createdEnrollment = await createRecord('enrollments', {
            courseId,
            userId,
            fullName,
            email: cleanEmail,
            targetScore,
            status: 'active'
          });
          allEnrollments.push(createdEnrollment);

          const targetCourse = allCourses.find((c) => Number(c.id) === courseId);
          if (targetCourse) {
            const nextStudentsCount = Number(targetCourse.studentsCount ?? 0) + 1;
            await updateRecord('courses', courseId, { studentsCount: nextStudentsCount });
            targetCourse.studentsCount = nextStudentsCount;
            renderFilteredCourses();
          }

          window.bootstrap.Modal.getOrCreateInstance(document.getElementById('courseEnrollModal')).hide();
          showToast(`Đăng ký học phần thành công cho ${fullName}!`, 'success');
        } catch (err) {
          showToast(err?.message || 'Không thể lưu đăng ký học phần lúc này. Vui lòng thử lại.', 'danger');
        }
      });
    });
  }

  const debouncedCourseSearch = debounceInput(renderFilteredCourses, 250);
  searchInput?.addEventListener('input', debouncedCourseSearch);
  semesterSelect?.addEventListener('change', renderFilteredCourses);
  statusSelect?.addEventListener('change', renderFilteredCourses);

  document.getElementById('courseClearFiltersBtn')?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    if (semesterSelect) semesterSelect.value = 'ALL';
    if (statusSelect) statusSelect.value = 'ALL';
    renderFilteredCourses();
    searchInput?.focus();
  });

  window.addEventListener('calculuslab:remote-sync', async () => {
    if (document.querySelector('.modal.show')) return;
    try {
      [allCourses, allChapters, allLessons, allEnrollments] = await Promise.all([
        getCollection('courses'),
        getCollection('chapters'),
        getCollection('lessons'),
        getCollection('enrollments').catch(() => [])
      ]);
      renderFilteredCourses();
    } catch {
      // Giữ danh sách hiện tại nếu ngoại tuyến tạm thời
    }
  });

  renderFilteredCourses();

  const urlCourseId = Number(new URLSearchParams(window.location.search).get('courseId'));
  if (urlCourseId && allCourses.some((c) => Number(c.id) === urlCourseId)) {
    document.getElementById(`courseCard_${urlCourseId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    openSyllabusModal(urlCourseId);
  }
}

/* ---------- 3. GALLERY ĐỒ THỊ CÔNG KHAI 2D/3D (pages/gallery.html) ---------- */
/**
 * Khởi tạo trang Gallery Đồ thị 2D/3D công khai (pages/gallery.html): danh mục hàm mẫu, chip công thức nhanh và mô phỏng trực tiếp.
 * @returns {Promise<void>}
 */
async function initGalleryPage() {
  const gridHost = document.getElementById('galleryCardsHost');
  const searchInput = document.getElementById('gallerySearchInput');
  const categorySelect = document.getElementById('galleryCategoryFilter');

  if (!gridHost) return;
  const cancelGallerySkeleton = scheduleDeferredSkeleton(gridHost, 3);

  let graphs = [];
  try {
    const [loadedGraphs, sysSettings] = await Promise.all([
      getCollection('galleryGraphs'),
      getCollection('settings').catch(() => ({}))
    ]);
    cancelGallerySkeleton();
    graphs = loadedGraphs;
    guestTrialAllowedByAdmin = sysSettings?.allowGuestTrial !== false;
    if (Number.isFinite(Number(sysSettings?.guestTrialLimit)) && Number(sysSettings.guestTrialLimit) > 0) {
      guestTrialLimitByAdmin = Number(sysSettings.guestTrialLimit);
    }
    updateTrialBadges();
  } catch (err) {
    cancelGallerySkeleton();
    gridHost.innerHTML = `<div class="col-12">${renderErrorState({ message: err.message })}</div>`;
    return;
  }

  // Khởi tạo sân khấu đồ thị tương tác chính trên trang Gallery (hỗ trợ cả 2D và 3D Wireframe xoay kéo chuột)
  const stageCanvas = document.getElementById('galleryInteractiveCanvas');
  const stageTooltip = document.getElementById('galleryInteractiveTooltip');
  const saddle3dBtn = document.getElementById('gallery3dSaddleBtn');
  const sombrero3dBtn = document.getElementById('gallery3dSombreroBtn');
  const back2dBtn = document.getElementById('galleryBack2dBtn');
  const metricLeftWrap = document.getElementById('galleryMetricLeftWrap');
  const metricRightWrap = document.getElementById('galleryMetricRightWrap');
  let stageEngine = null;

  function sync3dToolbarButtons(surfaceMode) {
    if (saddle3dBtn) {
      saddle3dBtn.className = `btn ${surfaceMode === 'saddle' ? 'btn-primary' : 'btn-soft-primary'} btn-sm`;
    }
    if (sombrero3dBtn) {
      sombrero3dBtn.className = `btn ${surfaceMode === 'sombrero' ? 'btn-primary' : 'btn-soft-primary'} btn-sm`;
    }
    if (back2dBtn) {
      back2dBtn.hidden = !surfaceMode;
    }
  }

  function detect3dSurfaceFromGraph(g) {
    if (!g) return null;
    const text = `${g.title || ''} ${g.category || ''} ${g.dimension || ''}`.toLowerCase();
    if (g.dimension !== '3D' && !text.includes('3d')) return null;
    if (text.includes('sombrero') || text.includes('sóng')) return 'sombrero';
    return 'saddle';
  }

  if (stageCanvas) {
    const initial = graphs[0] || { formula: '0.25*x^3 - x + 1.5', x0: 1.15, a: -1.5, b: 2.0, n: 12 };
    stageEngine = new CalculusGraphEngine(stageCanvas, {
      tooltipEl: stageTooltip,
      expression: initial.formula,
      x0: initial.x0,
      a: initial.a,
      b: initial.b,
      n: initial.n,
      onInteract: (kind) => checkTrialBeforeAction(kind),
      onMetricsChange: (m) => {
        if (m.is3D) {
          if (metricLeftWrap) {
            metricLeftWrap.innerHTML = `Góc chiếu phối cảnh 3D: <strong class="text-body">θ = ${m.yawDeg}°, φ = ${m.pitchDeg}°</strong>`;
          }
          if (metricRightWrap) {
            metricRightWrap.innerHTML =
              m.surfaceType === 'saddle'
                ? 'Điểm dừng Yên ngựa: <strong class="text-body">∇f(0,0) = (0, 0), D = −4ac &lt; 0</strong>'
                : `Đỉnh cực đại toàn cục: <strong class="text-body">z(0, 0) = ${Number(m.criticalValue).toFixed(3)}</strong>`;
          }
          return;
        }
        if (metricLeftWrap) {
          const valT = Number.isFinite(m.slopeTangent) ? m.slopeTangent.toFixed(3) : '—';
          metricLeftWrap.innerHTML = `Hệ số góc tiếp tuyến tại x₀: <strong class="text-body" id="galleryMetricSlope">${valT}</strong>`;
        }
        if (metricRightWrap) {
          const valI = Number.isFinite(m.riemannSum) ? m.riemannSum.toFixed(3) : '—';
          metricRightWrap.innerHTML = `Tổng diện tích Riemann trên [a, b]: <strong class="text-body" id="galleryMetricIntegral">${valI}</strong>`;
        }
      }
    });

    const activate3dSurface = (mode) => {
      if (!checkTrialBeforeAction('3d-surface')) return;
      stageEngine.setSurface3D(mode);
      sync3dToolbarButtons(mode);
      const titleEl = document.getElementById('galleryActiveTitle');
      const formulaInp = document.getElementById('galleryFormulaInput');
      if (mode === 'saddle') {
        if (titleEl) titleEl.textContent = 'Phối cảnh 3D Wireframe: Mặt Yên ngựa Hyperbolic Paraboloid z = x² − y²';
        if (formulaInp) formulaInp.value = '0.35*x^2 - 0.8';
      } else {
        if (titleEl) titleEl.textContent = 'Phối cảnh 3D Wireframe: Mặt sóng gợn đồng tâm Sombrero z(x, y)';
        if (formulaInp) formulaInp.value = '2*cos(1.8*x)/(1 + 0.35*x^2)';
      }
      showToast('Chế độ 3D Wireframe: Kéo chuột trên mặt lưới để xoay 360° trong không gian Oxyz!', 'info');
    };

    saddle3dBtn?.addEventListener('click', () => activate3dSurface('saddle'));
    sombrero3dBtn?.addEventListener('click', () => activate3dSurface('sombrero'));
    back2dBtn?.addEventListener('click', () => {
      const fallbackExpr = '0.25*x^3 - x + 1.5';
      const inputEl = document.getElementById('galleryFormulaInput');
      const rawExpr = (inputEl?.value || fallbackExpr).trim() || fallbackExpr;
      let exprToDraw = rawExpr;
      try {
        compileMathExpression(rawExpr);
      } catch {
        exprToDraw = fallbackExpr;
        if (inputEl) {
          inputEl.value = fallbackExpr;
          inputEl.classList.remove('is-invalid');
        }
      }
      stageEngine.setExpression(exprToDraw);
      sync3dToolbarButtons(null);
      const titleEl = document.getElementById('galleryActiveTitle');
      if (titleEl) titleEl.textContent = `Lát cắt đồ thị 2D: y = ${exprToDraw}`;
    });

    document.getElementById('galleryZoomInBtn')?.addEventListener('click', () => {
      if (checkTrialBeforeAction('zoom-btn')) stageEngine.zoom(1.2);
    });
    document.getElementById('galleryZoomOutBtn')?.addEventListener('click', () => {
      if (checkTrialBeforeAction('zoom-btn')) stageEngine.zoom(0.84);
    });
    document.getElementById('galleryResetBtn')?.addEventListener('click', () => {
      stageEngine.resetView();
    });

    const formulaForm = document.getElementById('galleryCustomFormulaForm');
    const formulaInput = document.getElementById('galleryFormulaInput');
    const formulaFeedback = document.getElementById('galleryFormulaFeedback');

    formulaInput?.addEventListener('input', () => {
      formulaInput.classList.remove('is-invalid');
    });

    formulaForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const expr = (formulaInput?.value || '').trim();

      // Kiểm tra công thức toán học hợp lệ TRƯỚC khi trừ lượt dùng thử của Khách
      try {
        compileMathExpression(expr);
        formulaInput?.classList.remove('is-invalid');
      } catch (err) {
        if (formulaFeedback) formulaFeedback.textContent = err.message;
        formulaInput?.classList.add('is-invalid');
        showToast(err.message, 'danger');
        return;
      }

      if (!checkTrialBeforeAction('formula')) return;
      stageEngine.setExpression(expr);
      sync3dToolbarButtons(null);
      document.getElementById('galleryActiveTitle').textContent = `Hàm tùy chỉnh: y = ${expr}`;
      showToast(`Đã vẽ đồ thị hàm số y = ${expr}`, 'success');
    });

    document.querySelectorAll('[data-gallery-formula]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const expr = String(chip.dataset.galleryFormula || '').trim();
        if (!expr) return;
        if (!checkTrialBeforeAction('formula-chip')) return;
        if (formulaInput) {
          formulaInput.value = expr;
          formulaInput.classList.remove('is-invalid');
        }
        stageEngine.setExpression(expr);
        sync3dToolbarButtons(null);
        document.getElementById('galleryActiveTitle').textContent = `Hàm mẫu nhanh: y = ${expr}`;
      });
    });

    observeThemeRedraw(stageEngine);
  }

  function loadGraphToStage(g, countTrial = true) {
    if (countTrial && !checkTrialBeforeAction()) return;
    if (!stageEngine || !g) return;
    const activeTitleEl = document.getElementById('galleryActiveTitle');
    const formulaInpEl = document.getElementById('galleryFormulaInput');
    if (activeTitleEl) activeTitleEl.textContent = `${g.title} (${g.dimension})`;
    if (formulaInpEl) {
      formulaInpEl.value = g.formula;
      formulaInpEl.classList.remove('is-invalid');
    }

    const surface3dMode = detect3dSurfaceFromGraph(g);
    if (surface3dMode) {
      stageEngine.updateParams({ x0: g.x0, a: g.a, b: g.b, n: g.n });
      stageEngine.setSurface3D(surface3dMode);
      sync3dToolbarButtons(surface3dMode);
    } else {
      stageEngine.setExpression(g.formula);
      stageEngine.updateParams({ x0: g.x0, a: g.a, b: g.b, n: g.n });
      sync3dToolbarButtons(null);
    }
    stageCanvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderCards() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const cat = categorySelect?.value || 'ALL';

    const filtered = graphs.filter((g) => {
      const matchQ =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.formula.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      const matchCat = cat === 'ALL' || g.category === cat || g.dimension === cat;
      return matchQ && matchCat;
    });

    if (filtered.length === 0) {
      gridHost.innerHTML = `<div class="col-12">${renderEmptyState({
        title: 'Không tìm thấy mẫu đồ thị nào',
        actionId: 'resetGalleryFilterBtn'
      })}</div>`;
      document.getElementById('resetGalleryFilterBtn')?.addEventListener('click', () => {
        searchInput.value = '';
        categorySelect.value = 'ALL';
        renderCards();
      });
      return;
    }

    gridHost.innerHTML = filtered
      .map(
        (g) => `
        <div class="col-12 col-md-6 col-lg-4">
          <article class="cl-card">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="cl-badge cl-badge-accent">${escapeHtml(g.category)}</span>
              <span class="cl-badge cl-badge-primary">${escapeHtml(g.dimension)}</span>
            </div>
            <h2 class="h6 fw-bold mb-2">${escapeHtml(g.title)}</h2>
            <div class="py-2 px-3 rounded-3 bg-body-tertiary text-center mb-2" data-latex="${escapeHtml(g.latex)}"></div>
            <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(g.description)}</p>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top small tabular-nums">
              <span class="text-secondary">x₀ = ${escapeHtml(g.x0)} · [${escapeHtml(g.a)}, ${escapeHtml(g.b)}]</span>
              <button type="button" class="btn btn-soft-primary btn-sm" data-inspect-graph="${escapeHtml(g.id)}">
                <i class="bi bi-arrows-angle-expand"></i> Nạp lên Canvas
              </button>
            </div>
          </article>
        </div>
      `
      )
      .join('');

    renderMath(gridHost);
    gridHost.querySelectorAll('[data-inspect-graph]').forEach((btn) => {
      btn.onclick = () => {
        const found = graphs.find((item) => Number(item.id) === Number(btn.dataset.inspectGraph));
        loadGraphToStage(found, true);
      };
    });
  }

  const debouncedGallerySearch = debounceInput(renderCards, 250);
  searchInput?.addEventListener('input', debouncedGallerySearch);
  categorySelect?.addEventListener('change', renderCards);
  renderCards();

  const urlGraphId = Number(new URLSearchParams(window.location.search).get('graphId'));
  if (urlGraphId) {
    const target = graphs.find((g) => Number(g.id) === urlGraphId);
    if (target) loadGraphToStage(target, false);
  }
}

/* ---------- KHỞI ĐỘNG MODULE KHÁCH / DUAL-SHELL ---------- */
async function bootGuestModule() {
  const page = document.body.dataset.page;
  const session = getCurrentSession();
  const shouldUseAuthShell = (page === 'courses' || page === 'gallery') && session.isAuthenticated;

  if (shouldUseAuthShell) {
    const synced = await syncSessionUser();
    if (synced.isAuthenticated) {
      const mainEl = document.querySelector('main');
      document.getElementById('clGuestHeader')?.remove();
      document.getElementById('clGuestFooter')?.remove();

      let shellHost = document.getElementById('clAppShell');
      if (!shellHost) {
        shellHost = document.createElement('div');
        shellHost.id = 'clAppShell';
        document.body.prepend(shellHost);
      }
      shellHost.hidden = false;

      if (mainEl) {
        const pageContent = document.createElement('div');
        pageContent.id = 'clPageContent';
        pageContent.hidden = true;
        pageContent.innerHTML = mainEl.innerHTML;
        mainEl.replaceWith(pageContent);
      }

      const pageTitle = page === 'courses' ? 'Danh mục khóa học' : 'Gallery đồ thị 2D/3D';
      await renderAuthenticatedShell(pageTitle);
    } else {
      renderGuestLayout();
    }
  } else {
    renderGuestLayout();
  }

  if (page === 'home') initHomePage();
  if (page === 'courses') initCoursesPage();
  if (page === 'gallery') initGalleryPage();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGuestModule, { once: true });
} else {
  bootGuestModule();
}
