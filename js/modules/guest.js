/* ==========================================================================
   CALCULUSLAB v3.0 — GUEST MODULE (js/modules/guest.js)
   - Điều khiển 3 màn hình công khai của Khách (SV1):
     1. index.html (Trang chủ Long-scroll + Đồ thị mô phỏng trực tiếp)
     2. pages/courses.html (Danh mục khóa học, lọc học kỳ, xem syllabus, đăng ký học)
     3. pages/gallery.html (Gallery đồ thị 2D/3D, phóng to, giới hạn 3 lượt dùng thử Khách)
   ========================================================================== */

import { getCollection, createRecord, getRootPrefix } from '../api.js';
import { getCurrentSession, getGuestTrialInfo, consumeGuestTrial } from '../auth.js';
import { renderGuestLayout, showToast, showGuestLimitModal } from '../layout.js';
import {
  escapeHtml,
  renderMath,
  renderStatusBadge,
  renderLoadingSkeleton,
  renderEmptyState,
  renderErrorState
} from '../main.js';
import { CalculusGraphEngine } from './graph-engine.js';

let guestTrialAllowedByAdmin = true;

function checkTrialBeforeAction() {
  const session = getCurrentSession();
  if (!session.isAuthenticated && !guestTrialAllowedByAdmin) {
    showGuestLimitModal();
    return false;
  }
  const res = consumeGuestTrial();
  updateTrialBadges();
  if (!res.allowed) {
    showGuestLimitModal();
    return false;
  }
  return true;
}

function updateTrialBadges() {
  const info = getGuestTrialInfo();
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

/* Bảng câu trích dẫn động lực xoay vòng trên Trang chủ */
const HOME_QUOTES = [
  {
    text: 'Không có con đường vương giả nào dẫn đến hình học.',
    note: 'Mỗi giới hạn bạn chinh phục hôm nay là một bước gần hơn tới điểm 10 Giải tích.',
    author: 'Euclid',
    role: 'Nhà toán học Hy Lạp cổ đại'
  },
  {
    text: 'Nếu tôi nhìn xa hơn những người khác, đó là vì tôi đứng trên vai những người khổng lồ.',
    note: 'Mỗi lời giải tách bước trong CalculusLab chính là đôi vai khổng lồ nâng bạn lên.',
    author: 'Isaac Newton',
    role: 'Đồng sáng lập Giải tích'
  },
  {
    text: 'Cuốn sách của tự nhiên được viết bằng ngôn ngữ toán học.',
    note: 'Kéo thanh trượt, nhìn cát tuyến hóa tiếp tuyến — bạn đang đọc ngôn ngữ ấy bằng chính mắt mình.',
    author: 'Galileo Galilei',
    role: 'Nhà thiên văn học & vật lý học'
  },
  {
    text: 'Toán học là nữ hoàng của các khoa học.',
    note: 'Làm chủ đạo hàm và tích phân hôm nay là mở cánh cửa tới mọi ngành kỹ thuật ngày mai.',
    author: 'Carl Friedrich Gauss',
    role: 'Hoàng tử của Toán học'
  },
  {
    text: 'Cách duy nhất để học toán là làm toán.',
    note: 'Một bài luyện đề bấm giờ mỗi ngày giá trị hơn trăm trang lý thuyết đọc lướt qua.',
    author: 'Paul Halmos',
    role: 'Nhà toán học & nhà giáo dục'
  },
  {
    text: 'Thiên tài là 1% cảm hứng và 99% mồ hôi.',
    note: 'Tổng Riemann hội tụ về tích phân nhờ từng hình chữ nhật nhỏ — điểm số của bạn cũng vậy.',
    author: 'Thomas Edison',
    role: 'Nhà phát minh vĩ đại'
  }
];

function initQuotePanel() {
  const panel = document.getElementById('homeQuotePanel');
  if (!panel || panel.dataset.initialized === '1') return;
  panel.dataset.initialized = '1';

  const textEl = document.getElementById('quoteText');
  const noteEl = document.getElementById('quoteNote');
  const authorEl = document.getElementById('quoteAuthor');
  const roleEl = document.getElementById('quoteRole');
  const avatarEl = document.getElementById('quoteAvatar');
  const counterEl = document.getElementById('quoteCounter');
  const dotsHost = document.getElementById('quoteDots');
  const progressBar = document.getElementById('quoteProgressBar');
  const pauseBtn = document.getElementById('quotePauseBtn');

  const AUTO_MS = 8000;
  const TICK_MS = 100;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let index = 0;
  let elapsed = 0;
  let userPaused = false;
  let hoverPaused = false;
  let switchTimer = null;

  function initialsOf(name) {
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }

  const dots = HOME_QUOTES.map((q, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'cl-quote-dot';
    dot.setAttribute('aria-label', `Câu trích dẫn ${i + 1}: ${q.author}`);
    dot.addEventListener('click', () => goTo(i));
    dotsHost.appendChild(dot);
    return dot;
  });

  function applyQuote(i) {
    const q = HOME_QUOTES[i];
    textEl.textContent = q.text;
    noteEl.textContent = q.note;
    authorEl.textContent = q.author;
    roleEl.textContent = q.role;
    avatarEl.textContent = initialsOf(q.author);
    counterEl.textContent = `${i + 1} / ${HOME_QUOTES.length}`;
    dots.forEach((d, di) => {
      d.classList.toggle('is-active', di === i);
      if (di === i) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
  }

  function goTo(i) {
    index = (i + HOME_QUOTES.length) % HOME_QUOTES.length;
    elapsed = 0;
    if (progressBar) progressBar.style.width = '0%';
    if (reduceMotion) {
      applyQuote(index);
      return;
    }
    panel.classList.add('is-switching');
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => {
      applyQuote(index);
      panel.classList.remove('is-switching');
    }, 280);
  }

  document.getElementById('quotePrevBtn')?.addEventListener('click', () => goTo(index - 1));
  document.getElementById('quoteNextBtn')?.addEventListener('click', () => goTo(index + 1));

  pauseBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    pauseBtn.setAttribute('aria-label', userPaused ? 'Tiếp tục tự động chuyển câu' : 'Tạm dừng tự động chuyển câu');
    pauseBtn.innerHTML = userPaused ? '<i class="bi bi-play-fill"></i>' : '<i class="bi bi-pause-fill"></i>';
  });

  panel.addEventListener('mouseenter', () => { hoverPaused = true; });
  panel.addEventListener('mouseleave', () => { hoverPaused = false; });

  applyQuote(0);
  setInterval(() => {
    if (userPaused || hoverPaused || document.hidden) return;
    elapsed += TICK_MS;
    if (elapsed >= AUTO_MS) {
      goTo(index + 1);
    } else if (progressBar) {
      progressBar.style.width = `${(elapsed / AUTO_MS) * 100}%`;
    }
  }, TICK_MS);
}

async function initHomePage() {
  initQuotePanel();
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
        document.getElementById('heroX0Label').textContent = Number(x0Slider.value).toFixed(2);
        engine.updateParams({ x0: Number(x0Slider.value) });
      });
    }
    if (nSlider) {
      nSlider.addEventListener('input', () => {
        document.getElementById('heroNLabel').textContent = nSlider.value;
        engine.updateParams({ n: Number(nSlider.value) });
      });
    }
    if (presetSelect) {
      presetSelect.addEventListener('change', () => {
        engine.setExpression(presetSelect.value);
      });
    }
  }

  // Render danh sách khóa học nổi bật và đồ thị tiêu biểu từ db.json
  const courseHost = document.getElementById('homeFeaturedCourses');
  const galleryHost = document.getElementById('homeFeaturedGallery');
  if (!courseHost) return;

  courseHost.innerHTML = renderLoadingSkeleton(2);
  try {
    const [courses, graphs] = await Promise.all([
      getCollection('courses'),
      getCollection('galleryGraphs')
    ]);

    if (courses.length === 0) {
      courseHost.innerHTML = renderEmptyState({ title: 'Chưa có khóa học nào được mở' });
    } else {
      courseHost.innerHTML = courses
        .map(
          (c) => `
          <div class="col-12 col-md-6 col-lg-4">
            <article class="cl-card">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="cl-badge cl-badge-primary">${escapeHtml(c.code)} · ${escapeHtml(c.semester)}</span>
                ${renderStatusBadge(c.status)}
              </div>
              <h5 class="fw-bold mb-2">${escapeHtml(c.title)}</h5>
              <p class="text-secondary small mb-3 flex-grow-1">${escapeHtml(c.summary)}</p>
              <div class="d-flex justify-content-between align-items-center pt-3 border-top small text-secondary tabular-nums">
                <span><i class="bi bi-book me-1"></i>${c.lessonsCount} bài · ${c.credits} tín chỉ</span>
                <a href="pages/courses.html?courseId=${c.id}" class="btn btn-soft-primary btn-sm">Chi tiết →</a>
              </div>
            </article>
          </div>
        `
        )
        .join('');
    }

    if (galleryHost && graphs.length > 0) {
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
              <h6 class="fw-bold mb-2">${escapeHtml(g.title)}</h6>
              <div class="p-2 rounded bg-body-tertiary mb-2 text-center" data-latex="${escapeHtml(g.latex)}"></div>
              <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(g.description)}</p>
              <a href="pages/gallery.html?graphId=${g.id}" class="btn btn-outline-neutral btn-sm w-100">
                <i class="bi bi-arrows-fullscreen"></i> Khảo sát đồ thị
              </a>
            </div>
          </div>
        `
        )
        .join('');
      renderMath(galleryHost);
    }
  } catch (err) {
    courseHost.innerHTML = renderErrorState({ message: err.message });
  }

  renderMath(document.body);
}

/* ---------- 2. DANH SÁCH KHÓA HỌC & ĐỀ CƯƠNG (pages/courses.html) ---------- */
async function initCoursesPage() {
  const listHost = document.getElementById('coursesGridHost');
  const searchInput = document.getElementById('courseSearchInput');
  const semesterSelect = document.getElementById('courseSemesterFilter');
  const statusSelect = document.getElementById('courseStatusFilter');
  const countEl = document.getElementById('coursesCountBadge');

  if (!listHost) return;
  listHost.innerHTML = renderLoadingSkeleton(3);

  let allCourses = [];
  let allChapters = [];
  let allLessons = [];

  try {
    [allCourses, allChapters, allLessons] = await Promise.all([
      getCollection('courses'),
      getCollection('chapters'),
      getCollection('lessons')
    ]);
  } catch (err) {
    listHost.innerHTML = renderErrorState({ message: err.message });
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
          searchInput.value = '';
          semesterSelect.value = 'ALL';
          statusSelect.value = 'ALL';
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
        const isArchived = c.status === 'archived';
        const isHighlighted = Number(c.id) === requestedCourseId;
        const lessonLinkHref =
          session.role === 'lecturer'
            ? `${root}/pages/lesson-editor.html`
            : session.role === 'admin'
            ? `${root}/pages/admin-courses.html`
            : `${root}/pages/lesson-view.html?courseId=${c.id}`;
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

              <h5 class="fw-bold mb-2">${escapeHtml(c.title)}</h5>
              <p class="text-secondary small mb-3">${escapeHtml(c.summary)}</p>

              <div class="row g-2 mb-3 small text-secondary tabular-nums">
                <div class="col-6"><i class="bi bi-person-workspace me-1 text-primary"></i>${escapeHtml(c.lecturerName || 'TS. Doãn Tuấn Anh')}</div>
                <div class="col-6"><i class="bi bi-people me-1 text-primary"></i>${c.studentsCount} sinh viên theo học</div>
                <div class="col-6"><i class="bi bi-layers me-1 text-primary"></i>${courseChapters.length} chương · ${c.lessonsCount} bài giảng</div>
                <div class="col-6"><i class="bi bi-award me-1 text-primary"></i>${c.credits} tín chỉ (${escapeHtml(c.level || 'Cơ sở')})</div>
              </div>

              <div class="mt-auto pt-3 border-top d-flex flex-wrap gap-2 justify-content-between align-items-center">
                <button type="button" class="btn btn-outline-neutral btn-sm" data-view-syllabus="${c.id}">
                  <i class="bi bi-list-columns-reverse"></i> Xem Syllabus
                </button>
                <div class="d-flex gap-2">
                  <a href="${lessonLinkHref}" class="btn btn-soft-primary btn-sm">
                    <i class="bi bi-play-circle"></i> ${lessonLinkText}
                  </a>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-enroll-course="${c.id}"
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
    const chapters = allChapters.filter((ch) => Number(ch.courseId) === courseId);
    const lessons = allLessons.filter((l) => Number(l.courseId) === courseId && l.status === 'completed');

    document.getElementById('syllabusModalTitle').textContent = `${course.code} — ${course.title}`;
    const body = document.getElementById('syllabusModalBody');
    body.innerHTML = `
      <p class="text-secondary small mb-3">${escapeHtml(course.summary)}</p>
      <h6 class="fw-bold mb-2">Kế hoạch giảng dạy theo tuần</h6>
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
      <h6 class="fw-bold mb-2">Danh sách Chương &amp; Bài giảng xuất bản (${lessons.length} bài)</h6>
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
                            ? chLessons.map((l) => `• ${escapeHtml(l.title)} (${l.durationMin} phút)`).join('<br/>')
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
    new window.bootstrap.Modal(document.getElementById('syllabusModal')).show();
  }

  const enrollForm = document.getElementById('courseEnrollForm');
  function openEnrollModal(courseId) {
    const course = allCourses.find((c) => Number(c.id) === courseId);
    if (!course) return;
    const session = getCurrentSession();
    document.getElementById('enrollCourseId').value = String(course.id);
    document.getElementById('enrollCourseTitle').textContent = `${course.code} — ${course.title}`;
    document.getElementById('enrollFullName').value = session.user?.fullName || '';
    document.getElementById('enrollEmail').value = session.user?.email || '';
    document.getElementById('enrollTargetScore').value = '8.5';
    enrollForm.classList.remove('was-validated');
    new window.bootstrap.Modal(document.getElementById('courseEnrollModal')).show();
  }

  if (enrollForm) {
    enrollForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = document.getElementById('enrollFullName').value.trim();
      const email = document.getElementById('enrollEmail').value.trim();
      const targetScore = Number(document.getElementById('enrollTargetScore').value);
      const courseId = Number(document.getElementById('enrollCourseId').value);

      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (fullName.length < 3 || !emailValid || targetScore < 4 || targetScore > 10) {
        enrollForm.classList.add('was-validated');
        showToast('Vui lòng kiểm tra lại Họ tên, Email hợp lệ và Điểm mục tiêu (4.0 – 10.0).', 'danger');
        return;
      }

      await createRecord('enrollments', {
        courseId,
        fullName,
        email,
        targetScore,
        status: 'active'
      });

      window.bootstrap.Modal.getInstance(document.getElementById('courseEnrollModal'))?.hide();
      showToast(`Đăng ký học phần thành công cho ${fullName}!`, 'success');
    });
  }

  searchInput?.addEventListener('input', renderFilteredCourses);
  semesterSelect?.addEventListener('change', renderFilteredCourses);
  statusSelect?.addEventListener('change', renderFilteredCourses);

  renderFilteredCourses();

  const urlCourseId = Number(new URLSearchParams(window.location.search).get('courseId'));
  if (urlCourseId && allCourses.some((c) => Number(c.id) === urlCourseId)) {
    document.getElementById(`courseCard_${urlCourseId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    openSyllabusModal(urlCourseId);
  }
}

/* ---------- 3. GALLERY ĐỒ THỊ CÔNG KHAI 2D/3D (pages/gallery.html) ---------- */
async function initGalleryPage() {
  const gridHost = document.getElementById('galleryCardsHost');
  const searchInput = document.getElementById('gallerySearchInput');
  const categorySelect = document.getElementById('galleryCategoryFilter');

  if (!gridHost) return;
  gridHost.innerHTML = renderLoadingSkeleton(3);

  let graphs = [];
  try {
    const [loadedGraphs, sysSettings] = await Promise.all([
      getCollection('galleryGraphs'),
      getCollection('settings').catch(() => ({}))
    ]);
    graphs = loadedGraphs;
    guestTrialAllowedByAdmin = sysSettings?.allowGuestTrial !== false;
    updateTrialBadges();
  } catch (err) {
    gridHost.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  // Khởi tạo sân khấu đồ thị tương tác chính trên trang Gallery
  const stageCanvas = document.getElementById('galleryInteractiveCanvas');
  const stageTooltip = document.getElementById('galleryInteractiveTooltip');
  let stageEngine = null;

  if (stageCanvas) {
    const initial = graphs[0] || { formula: '0.25*x^3 - x + 1.5', x0: 1.15, a: -1.5, b: 2.0, n: 12 };
    stageEngine = new CalculusGraphEngine(stageCanvas, {
      tooltipEl: stageTooltip,
      expression: initial.formula,
      x0: initial.x0,
      a: initial.a,
      b: initial.b,
      n: initial.n,
      onMetricsChange: (m) => {
        const elT = document.getElementById('galleryMetricSlope');
        const elI = document.getElementById('galleryMetricIntegral');
        if (elT) elT.textContent = Number.isFinite(m.slopeTangent) ? m.slopeTangent.toFixed(3) : '—';
        if (elI) elI.textContent = Number.isFinite(m.riemannSum) ? m.riemannSum.toFixed(3) : '—';
      }
    });

    document.getElementById('galleryZoomInBtn')?.addEventListener('click', () => {
      if (checkTrialBeforeAction()) stageEngine.zoom(1.2);
    });
    document.getElementById('galleryZoomOutBtn')?.addEventListener('click', () => {
      if (checkTrialBeforeAction()) stageEngine.zoom(0.84);
    });
    document.getElementById('galleryResetBtn')?.addEventListener('click', () => {
      stageEngine.resetView();
    });

    const formulaForm = document.getElementById('galleryCustomFormulaForm');
    formulaForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!checkTrialBeforeAction()) return;
      const expr = document.getElementById('galleryFormulaInput').value.trim();
      try {
        stageEngine.setExpression(expr);
        document.getElementById('galleryActiveTitle').textContent = `Hàm tùy chỉnh: y = ${expr}`;
        showToast(`Đã vẽ đồ thị hàm số y = ${expr}`, 'success');
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });
  }

  function loadGraphToStage(g, countTrial = true) {
    if (countTrial && !checkTrialBeforeAction()) return;
    if (!stageEngine || !g) return;
    document.getElementById('galleryActiveTitle').textContent = `${g.title} (${g.dimension})`;
    document.getElementById('galleryFormulaInput').value = g.formula;
    stageEngine.setExpression(g.formula);
    stageEngine.updateParams({ x0: g.x0, a: g.a, b: g.b, n: g.n });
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
            <h6 class="fw-bold mb-2">${escapeHtml(g.title)}</h6>
            <div class="p-2.5 py-2 px-3 rounded-3 bg-body-tertiary text-center mb-2" data-latex="${escapeHtml(g.latex)}"></div>
            <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(g.description)}</p>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top small tabular-nums">
              <span class="text-secondary">x₀ = ${g.x0} · [${g.a}, ${g.b}]</span>
              <button type="button" class="btn btn-soft-primary btn-sm" data-inspect-graph="${g.id}">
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

  searchInput?.addEventListener('input', renderCards);
  categorySelect?.addEventListener('change', renderCards);
  renderCards();

  const urlGraphId = Number(new URLSearchParams(window.location.search).get('graphId'));
  if (urlGraphId) {
    const target = graphs.find((g) => Number(g.id) === urlGraphId);
    if (target) loadGraphToStage(target, false);
  }
}

/* ---------- KHỞI ĐỘNG MODULE KHÁCH ---------- */
document.addEventListener('DOMContentLoaded', () => {
  renderGuestLayout();
  const page = document.body.dataset.page;
  if (page === 'home') initHomePage();
  if (page === 'courses') initCoursesPage();
  if (page === 'gallery') initGalleryPage();
});
