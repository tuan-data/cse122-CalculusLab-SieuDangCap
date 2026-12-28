/* ==========================================================================
   CALCULUSLAB v3.0 — HYBRID CALCULUS AI ENGINE (js/modules/ai-engine.js)
   - Kiến trúc Hybrid an toàn (Sạch tuyệt đối VP-01: 0 hardcoded API key):
     + Nếu người dùng dán Gemini API Key vào sessionStorage (settings.html) -> gọi Gemini 2.5 Flash JSON Mode
     + Nếu không có Key hoặc lỗi mạng / sandbox / quota -> tự động fallback mượt sang Smart Rule-Based AI Engine đọc dữ liệu thật từ db.json
   - Tuân thủ nghiêm ngặt quy trình 6 bước AI UX:
     1. Input -> 2. Processing (600–900ms) -> 3. Output Card -> 4. Explainability (% độ tin cậy + 3 tiêu chí dẫn chứng)
     -> 5. User Control (Chấp nhận / Chỉnh sửa / Tạo lại / Từ chối) -> 6. Save/Apply lưu thật vào DB/localStorage
   - Tích hợp đầy đủ AI Failure / Uncertainty UX cho cả 3 tính năng:
     + AI-1: AI Calculus Study Planner (Sinh viên — my-progress.html -> đồng bộ student-dashboard.html)
     + AI-2: AI Early Academic Risk Detector (Giảng viên — teacher-dashboard.html)
     + AI-3: AI Grading Copilot (Giảng viên — grading.html)
   ========================================================================== */

import {
  updateRecord,
  pushNotification,
  logAudit
} from '../api.js';
import { updateCurrentUserProfile } from '../auth.js';
import { showToast } from '../layout.js';

export const GEMINI_SESSION_KEY = 'calculuslab_gemini_api_key_v30';

/**
 * Thoát ký tự HTML đặc biệt để chống XSS khi dựng thẻ kết quả AI.
 * @param {string} str Chuỗi văn bản thô
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------- 0. QUẢN LÝ GEMINI API KEY AN TOÀN TRONG SESSIONSTORAGE ---------- */
/**
 * Đọc Gemini API Key lưu tạm theo phiên từ sessionStorage (trả về chuỗi rỗng nếu chưa cấu hình).
 * @returns {string}
 */
export function getGeminiSessionKey() {
  try {
    return (sessionStorage.getItem(GEMINI_SESSION_KEY) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Lưu hoặc xóa Gemini API Key tạm thời trong sessionStorage (không bao giờ lưu xuống db.json).
 * @param {string} rawKey Khóa API người dùng nhập tại trang Cài đặt
 * @returns {boolean} true nếu đã lưu khóa hợp lệ
 */
export function setGeminiSessionKey(rawKey) {
  const clean = String(rawKey || '').trim();
  if (!clean) {
    clearGeminiSessionKey();
    return false;
  }
  sessionStorage.setItem(GEMINI_SESSION_KEY, clean);
  return true;
}

/**
 * Xóa Gemini API Key khỏi sessionStorage ngay lập tức.
 */
export function clearGeminiSessionKey() {
  try {
    sessionStorage.removeItem(GEMINI_SESSION_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

/**
 * Kiểm tra phiên trình duyệt hiện tại đã có Gemini API Key hay chưa.
 * @returns {boolean}
 */
export function hasGeminiSessionKey() {
  return getGeminiSessionKey().length >= 16;
}

/**
 * Trả về chuỗi hiển thị khóa API đã che bớt ký tự ở giữa để đảm bảo an toàn khi xem trên UI.
 * @returns {string}
 */
export function getMaskedGeminiKeyPreview() {
  const key = getGeminiSessionKey();
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Đảm bảo trạng thái xử lý AI hiển thị đủ mượt (tối thiểu minMs) để tránh nháy giao diện.
 * @param {number} startedAt Mốc thời gian bắt đầu (performance.now / Date.now)
 * @param {number} [minMs=660] Thời gian tối thiểu (ms)
 * @param {number} [maxMs=860] Thời gian tối đa (ms)
 * @returns {Promise<void>}
 */
async function ensureProcessingDuration(startedAt, minMs = 660, maxMs = 860) {
  const targetMs = Math.floor(minMs + Math.random() * (maxMs - minMs + 1));
  const elapsed = Date.now() - startedAt;
  if (elapsed < targetMs) {
    await sleep(targetMs - elapsed);
  }
}

/**
 * Gọi Gemini 2.5 Flash JSON Mode nếu có API Key trong sessionStorage;
 * Tự động fallback sang Smart Rule-Based Engine nếu không có Key hoặc gặp bất kỳ lỗi mạng/CORS/quota nào.
 */
async function runHybridCalculusAi({ systemInstruction, userPrompt, validateParsed, fallbackBuilder }) {
  const startedAt = Date.now();
  const apiKey = getGeminiSessionKey();

  if (apiKey.length >= 16 && typeof window.fetch === 'function') {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: userPrompt }]
              }
            ],
            generationConfig: {
              temperature: 0.35,
              responseMimeType: 'application/json'
            }
          }),
          signal: controller.signal
        }
      );
      clearTimeout(timeoutId);

      if (res.ok) {
        const payload = await res.json();
        const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(rawText);
        const normalized = validateParsed ? validateParsed(parsed) : parsed;
        if (normalized) {
          await ensureProcessingDuration(startedAt);
          return {
            ...normalized,
            engineSource: 'Gemini 2.5 Flash (Session Key)'
          };
        }
      }
    } catch {
      clearTimeout(timeoutId);
      // Tự động chuyển sang Smart Rule-Based AI Engine bên dưới
    }
  }

  const fallbackResult = fallbackBuilder();
  await ensureProcessingDuration(startedAt);
  return {
    ...fallbackResult,
    engineSource: apiKey.length >= 16
      ? 'Smart Rule-Based AI (Fallback tự động khi ngoại tuyến)'
      : 'Smart Rule-Based Calculus AI (db.json)'
  };
}

/* ---------- UI HELPERS CHUNG CHO 6 BƯỚC AI UX ---------- */
/**
 * Dựng thẻ trạng thái đang phân tích AI (bước trung gian trong quy trình 6 bước AI UX).
 * @param {string} title Tiêu đề trạng thái xử lý
 * @param {string} detailText Mô tả ngắn tác vụ AI đang thực hiện
 * @returns {string} Chuỗi HTML thẻ xử lý
 */
function renderAiProcessingCard(title, detailText) {
  return `
    <div class="cl-ai-processing-box my-2" role="status" aria-live="polite">
      <div class="d-flex align-items-center gap-2 mb-2">
        <div class="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></div>
        <strong class="small text-primary">${escapeHtml(title)}</strong>
      </div>
      <p class="cl-caption text-secondary mb-3">${escapeHtml(detailText)}</p>
      <div class="cl-skeleton mb-2" style="height: 16px; width: 58%;"></div>
      <div class="cl-skeleton mb-2" style="height: 13px; width: 88%;"></div>
      <div class="cl-skeleton" style="height: 13px; width: 72%;"></div>
    </div>
  `;
}

/**
 * Dựng khối giải thích minh bạch (Explainability): độ tin cậy, nguồn engine và tiêu chí phân tích.
 * @param {{ confidence: number, engineSource: string, criteria?: string[] }} options
 * @returns {string} Chuỗi HTML khối giải thích
 */
function renderExplainabilitySection({ confidence, engineSource, criteria = [] }) {
  const safeConf = Math.max(0, Math.min(99, Math.round(Number(confidence) || 0)));
  const badgeCls =
    safeConf >= 75 ? 'cl-badge-completed' : safeConf >= 50 ? 'cl-badge-warning' : 'cl-badge-rejected';
  const levelLabel =
    safeConf >= 75 ? 'Độ tin cậy cao' : safeConf >= 50 ? 'Độ tin cậy trung bình' : 'Độ tin cậy thấp';

  return `
    <div class="cl-ai-explain-box mt-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div class="small fw-bold">
          <i class="bi bi-shield-check text-primary me-1"></i>Giải thích quyết định của AI (Explainability)
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <span class="cl-badge cl-badge-accent">${escapeHtml(engineSource || 'Smart Rule-Based Calculus AI')}</span>
          <span class="cl-badge ${badgeCls} tabular-nums">Độ tin cậy: ${safeConf}% (${levelLabel})</span>
        </div>
      </div>
      <div class="progress mb-2" style="height: 6px;">
        <div class="progress-bar" role="progressbar" style="width: ${safeConf}%" aria-valuenow="${safeConf}" aria-valuemin="0" aria-valuemax="100"></div>
      </div>
      <ul class="small mb-0 ps-3 d-flex flex-column gap-1">
        ${criteria
          .slice(0, 3)
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}
      </ul>
    </div>
  `;
}

/* ==========================================================================
   1. AI-1: AI CALCULUS STUDY PLANNER (SINH VIÊN — my-progress.html & student-dashboard.html)
   ========================================================================== */

const STUDY_PLAN_PROMPT_CHIPS = [
  "Hay nhầm quy tắc L'Hôpital dạng vô định 0/0 và phương trình tiếp tuyến đồ thị bậc ba",
  'Cần củng cố tổng tích phân Riemann, định lý Newton-Leibniz và bài tự luận từng bước',
  'Muốn ôn chuỗi lũy thừa Taylor-Maclaurin, đạo hàm riêng hàm hai biến để đạt 8.5+ cuối kỳ'
];

/**
 * Tạo kế hoạch ôn tập Giải tích 7 ngày theo luật (fallback khi không có Gemini API Key).
 * @param {object} params Dữ liệu học tập của sinh viên (user, submissions, lessons, questions)
 * @returns {object}
 */
function buildRuleBasedStudyPlan({
  user,
  mySubs,
  gradedSubs,
  lessons,
  questions,
  flashcards,
  exams,
  targetScore,
  hoursPerWeek,
  focusNote,
  variantSeed = 0
}) {
  const cleanNote = String(focusNote || '').trim();
  const noteLower = cleanNote.toLowerCase();
  const publishedLessons = lessons.filter((l) => l.status === 'completed');
  const stepQuestions = questions.filter((q) => q.type === 'step' && q.status !== 'archived');
  const activeFlashcards = flashcards.filter((f) => f.status !== 'archived');
  const activeExams = exams.filter((e) => e.status === 'active');

  const completedIds = (user.completedLessonIds || []).map(Number);
  const masteredIds = (user.masteredFlashcardIds || []).map(Number);

  const currentAvg = gradedSubs.length
    ? Number((gradedSubs.reduce((sum, s) => sum + Number(s.score || 0), 0) / gradedSubs.length).toFixed(2))
    : Number(user.avgScore ?? 0);
  const weakestSub = [...gradedSubs].sort((a, b) => Number(a.score) - Number(b.score))[0] || mySubs[0];

  // Phân tích chủ đề ưu tiên từ ghi chú của SV + bài có điểm thấp nhất
  const topicMatchers = [
    { key: 'limit', regex: /giới hạn|l'h[oô]pital|vô định|sinc|0\/0/i, label: "Giới hạn & Quy tắc L'Hôpital" },
    { key: 'derivative', regex: /đạo hàm|tiếp tuyến|cát tuyến|cực trị|bậc ba/i, label: 'Đạo hàm & Tiếp tuyến đồ thị' },
    { key: 'integral', regex: /tích phân|riemann|diện tích|nguyên hàm|newton/i, label: 'Tổng Riemann & Tích phân xác định' },
    { key: 'taylor', regex: /taylor|maclaurin|chuỗi|hội tụ|đa thức/i, label: 'Khai triển Chuỗi Taylor – Maclaurin' },
    { key: 'multivar', regex: /nhiều biến|đạo hàm riêng|yên ngựa|3d|gradient/i, label: 'Hàm nhiều biến & Cực trị mặt 3D' }
  ];

  const matchedTopics = topicMatchers.filter(
    (m) => m.regex.test(noteLower) || (weakestSub && m.regex.test(String(weakestSub.targetTitle || '')))
  );
  const primaryFocusLabel = matchedTopics.length
    ? matchedTopics.map((m) => m.label).join(' + ')
    : 'Đạo hàm, Tích phân Riemann & Kỹ năng giải tự luận Giải tích';

  const uncompletedLessons = publishedLessons.filter((l) => !completedIds.includes(Number(l.id)));
  const lessonPool = uncompletedLessons.length ? [...uncompletedLessons, ...publishedLessons] : publishedLessons;
  const unmasteredCards = activeFlashcards.filter((f) => !masteredIds.includes(Number(f.id)));
  const cardPool = unmasteredCards.length ? unmasteredCards : activeFlashcards;

  const pickByOffset = (arr, idx, fallbackTitle) => {
    if (!arr || arr.length === 0) return { title: fallbackTitle, id: '' };
    return arr[(idx + variantSeed) % arr.length];
  };

  const dailyMinutes = Math.max(25, Math.round((Number(hoursPerWeek || 8) * 60) / 7));
  const l1 = pickByOffset(lessonPool, 0, 'Ý nghĩa hình học của Đạo hàm & Tiếp tuyến');
  const l2 = pickByOffset(lessonPool, 1, 'Tổng tích phân Riemann & Định lý cơ bản');
  const l3 = pickByOffset(lessonPool, 2, 'Xấp xỉ hàm số bằng Đa thức Taylor – Maclaurin');
  const s1 = pickByOffset(stepQuestions, 0, "Khử dạng vô định bằng quy tắc L'Hôpital");
  const s2 = pickByOffset(stepQuestions, 1, 'Tích phân từng phần & Đổi biến số');
  const fc1 = pickByOffset(cardPool, 0, 'Bộ công thức Đạo hàm & Giới hạn cơ bản');
  const fc2 = pickByOffset(cardPool, 1, 'Bộ công thức Tích phân & Chuỗi Taylor');
  const ex1 = pickByOffset(activeExams, 0, 'Đề kiểm tra trắc nghiệm bấm giờ Giải tích');

  const days = [
    {
      day: 'Ngày 1',
      type: 'Bài giảng Canvas',
      title: `Học & kéo thanh trượt đồ thị: ${l1.title}`,
      detail: `Quan sát trực quan tiếp tuyến/cát tuyến trên Canvas (${dailyMinutes} phút) và ghi chú công thức cốt lõi.`,
      href: l1.id ? `lesson-view.html?lessonId=${l1.id}` : 'lesson-view.html',
      durationMin: dailyMinutes,
      done: false
    },
    {
      day: 'Ngày 2',
      type: 'Tự luận tách bước',
      title: `Luyện giải từng bước: ${s1.topic || s1.title}`,
      detail: `Tự nháp trước khi bấm "Bước tiếp" (${dailyMinutes} phút) để khắc phục lỗi trình bày biến đổi.`,
      href: 'practice.html',
      durationMin: dailyMinutes,
      done: false
    },
    {
      day: 'Ngày 3',
      type: 'Flashcards 3D',
      title: `Ôn thẻ công thức ưu tiên: ${fc1.frontTitle || fc1.title}`,
      detail: `Lật thẻ 3D KaTeX & hoàn thành Mini Quiz kiểm tra trí nhớ nhanh (${Math.max(20, dailyMinutes - 5)} phút).`,
      href: 'flashcards.html',
      durationMin: Math.max(20, dailyMinutes - 5),
      done: false
    },
    {
      day: 'Ngày 4',
      type: 'Bài giảng Canvas',
      title: `Mô phỏng chuyên sâu: ${l2.title}`,
      detail: `Tăng số phân hoạch n trên đồ thị để kiểm chứng sai số hội tụ (${dailyMinutes} phút).`,
      href: l2.id ? `lesson-view.html?lessonId=${l2.id}` : 'lesson-view.html',
      durationMin: dailyMinutes,
      done: false
    },
    {
      day: 'Ngày 5',
      type: 'Tự luận & Trắc nghiệm',
      title: `Rèn phản xạ chuyên đề: ${s2.topic || primaryFocusLabel}`,
      detail: `Giải bài tách bước kết hợp 5 câu trắc nghiệm phản xạ nhanh (${dailyMinutes} phút).`,
      href: 'practice.html',
      durationMin: dailyMinutes,
      done: false
    },
    {
      day: 'Ngày 6',
      type: 'Tổng hợp & Flashcards',
      title: `Hệ thống hóa: ${l3.title} & thẻ "${fc2.frontTitle || fc2.title}"`,
      detail: `Đối chiếu điều kiện áp dụng định lý và đánh dấu "Đã thuộc" các thẻ còn lại (${dailyMinutes} phút).`,
      href: 'flashcards.html',
      durationMin: dailyMinutes,
      done: false
    },
    {
      day: 'Ngày 7',
      type: 'Thi thử bấm giờ',
      title: `Kiểm tra tổng kết tuần: ${ex1.title}`,
      detail: `Làm bài chế độ Fullscreen (${dailyMinutes + 10} phút) để đo mức tiến bộ hướng tới mốc ${Number(targetScore).toFixed(1)}/10.`,
      href: ex1.id ? `exam-taking.html?examId=${ex1.id}` : 'exam-taking.html',
      durationMin: dailyMinutes + 10,
      done: false
    }
  ];

  const scoreGap = Number((Number(targetScore) - currentAvg).toFixed(2));
  const confidence = Math.min(
    94,
    76 + Math.min(10, gradedSubs.length * 4) + (matchedTopics.length > 0 ? 5 : 0) + (cleanNote.length >= 28 ? 3 : 0)
  );

  const criteria = [
    gradedSubs.length > 0
      ? `Điểm thực tế từ ${gradedSubs.length}/${mySubs.length} bài nộp đã chấm: ĐTB hiện tại ${currentAvg.toFixed(2)}/10 (${scoreGap > 0 ? `cần tăng +${scoreGap} điểm` : 'đang đạt trên ngưỡng mục tiêu'}${weakestSub ? `, ưu tiên bù kiến thức từ "${weakestSub.targetTitle}"` : ''}).`
      : `Hồ sơ có ${mySubs.length} bài nộp đang chờ chấm (ĐTB tạm tính ${currentAvg.toFixed(2)}/10), cần đối chiếu thêm qua đề thi bấm giờ Ngày 7.`,
    `Độ phủ học liệu hiện tại: đã hoàn thành ${completedIds.length}/${publishedLessons.length} bài giảng đồ thị Canvas và thuộc ${masteredIds.length}/${activeFlashcards.length} thẻ Flashcards công thức.`,
    `Khớp trọng tâm cá nhân "${cleanNote.slice(0, 85)}${cleanNote.length > 85 ? '…' : ''}" với quỹ thời gian ${hoursPerWeek} giờ/tuần (~${dailyMinutes} phút/ngày).`
  ];

  return {
    uncertain: false,
    summaryTitle: `Lộ trình 7 ngày chinh phục mục tiêu ${Number(targetScore).toFixed(1)}/10 (${primaryFocusLabel})`,
    targetScore: Number(targetScore),
    hoursPerWeek: Number(hoursPerWeek),
    focusNote: cleanNote,
    confidence,
    criteria,
    days
  };
}

/**
 * Hiển thị thẻ Lộ trình học tập AI 7 ngày đã lưu ngay trên student-dashboard.html (bền vững khi F5)
 */
export function mountDashboardSavedStudyPlan(hostEl, user) {
  if (!hostEl) return;
  const plan = user?.studyPlan;
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) {
    hostEl.innerHTML = `
      <div class="cl-card cl-ai-card mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span class="cl-badge cl-badge-primary mb-1"><i class="bi bi-stars"></i> AI CALCULUS STUDY PLANNER</span>
            <h2 class="h6 fw-bold mb-1">Bạn chưa kích hoạt Lộ trình ôn tập Giải tích 7 ngày cá nhân hóa</h2>
            <p class="text-secondary small mb-0">AI sẽ phân tích điểm bài nộp thực tế, tiến độ bài giảng Canvas và chuyên đề còn yếu để thiết kế kế hoạch học theo từng ngày.</p>
          </div>
          <a href="my-progress.html#aiStudyPlannerSection" class="btn btn-primary btn-sm">
            <i class="bi bi-magic"></i> Tạo lộ trình AI ngay →
          </a>
        </div>
      </div>
    `;
    return;
  }

  let currentPlan = structuredClone ? structuredClone(plan) : JSON.parse(JSON.stringify(plan));

  function renderWidget() {
    const doneCount = currentPlan.days.filter((d) => d.done).length;
    const pct = Math.round((doneCount / currentPlan.days.length) * 100);

    hostEl.innerHTML = `
      <section class="cl-card cl-ai-card mb-4" aria-label="Lộ trình ôn tập AI đang áp dụng">
        <div class="cl-card-header flex-wrap">
          <div>
            <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
              <span class="cl-badge cl-badge-primary"><i class="bi bi-stars"></i> LỘ TRÌNH AI 7 NGÀY ĐANG ÁP DỤNG</span>
              <span class="cl-badge cl-badge-completed tabular-nums">Mục tiêu: ${Number(currentPlan.targetScore || 8.5).toFixed(1)}/10 · ${escapeHtml(currentPlan.hoursPerWeek || 8)}h/tuần</span>
              ${currentPlan.isManual ? '<span class="cl-badge cl-badge-warning">Lộ trình tự chọn thủ công</span>' : `<span class="cl-badge cl-badge-accent tabular-nums">Độ tin cậy AI: ${escapeHtml(currentPlan.confidence || 85)}%</span>`}
            </div>
            <h2 class="h6 fw-bold mb-0">${escapeHtml(currentPlan.summaryTitle || 'Kế hoạch ôn tập Giải tích 7 ngày')}</h2>
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="small fw-bold text-primary tabular-nums">${doneCount}/${currentPlan.days.length} ngày (${pct}%)</span>
            <a href="my-progress.html#aiStudyPlannerSection" class="btn btn-outline-neutral btn-sm">
              <i class="bi bi-sliders"></i> Điều chỉnh lộ trình
            </a>
          </div>
        </div>

        <div class="progress mb-3" style="height: 7px;">
          <div class="progress-bar" role="progressbar" style="width: ${pct}%" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
        </div>

        <div class="row g-2">
          ${currentPlan.days
            .map(
              (d, idx) => `
              <div class="col-12 col-md-6 col-xl-3">
                <div class="cl-ai-day-item h-100 d-flex flex-column justify-content-between ${d.done ? 'border-success' : ''}">
                  <div>
                    <div class="d-flex justify-content-between align-items-center gap-1 mb-1">
                      <label class="d-inline-flex align-items-center gap-2 fw-bold small mb-0" style="cursor:pointer;">
                        <input type="checkbox" class="form-check-input m-0" data-toggle-plan-day="${idx}" aria-label="Đánh dấu hoàn thành ${escapeHtml(d.day)}" ${d.done ? 'checked' : ''} />
                        <span>${escapeHtml(d.day)}</span>
                      </label>
                      <span class="cl-caption text-secondary tabular-nums">${escapeHtml(d.durationMin || 60)}p</span>
                    </div>
                    <div class="small fw-medium mb-1 ${d.done ? 'text-decoration-line-through text-secondary' : ''}">${escapeHtml(d.title)}</div>
                  </div>
                  <a href="${escapeHtml(d.href || 'lesson-view.html')}" class="cl-caption text-decoration-none fw-medium mt-1">
                    Mở học liệu (${escapeHtml(d.type || 'Học tập')}) →
                  </a>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </section>
    `;

    hostEl.querySelectorAll('[data-toggle-plan-day]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        const idx = Number(chk.dataset.togglePlanDay);
        if (!currentPlan.days[idx]) return;
        currentPlan.days[idx].done = chk.checked;
        await updateCurrentUserProfile({ studyPlan: currentPlan });
        renderWidget();
        showToast(
          chk.checked
            ? `Đã hoàn thành ${currentPlan.days[idx].day} trong lộ trình ôn tập!`
            : `Đã bỏ đánh dấu ${currentPlan.days[idx].day}.`,
          'info'
        );
      });
    });
  }

  renderWidget();
}

/**
 * Gắn giao diện 6 bước AI-1: AI Calculus Study Planner vào trang my-progress.html
 */
export function mountStudentAiStudyPlanner(hostEl, context) {
  if (!hostEl) return;
  const {
    session,
    mySubs = [],
    gradedSubs = [],
    lessons = [],
    questions = [],
    flashcards = [],
    exams = []
  } = context;

  let currentUser = session.user;
  let draftPlan = null;
  let isEditingDraft = false;
  let isManualMode = false;
  let variantSeed = 0;

  const existingPlan = currentUser.studyPlan || null;

  hostEl.innerHTML = `
    <section class="cl-card cl-ai-card mb-4" id="aiStudyPlannerSection" aria-label="AI Calculus Study Planner">
      <div class="cl-card-header flex-wrap">
        <div>
          <span class="cl-badge cl-badge-primary mb-1"><i class="bi bi-stars"></i> AI-1 · AI CALCULUS STUDY PLANNER</span>
          <h2 class="h6 fw-bold mb-0">Trợ lý AI Thiết kế Lộ trình Ôn tập Giải tích 7 ngày cá nhân hóa</h2>
          <span class="text-secondary cl-caption">Phân tích điểm thực tế từ bài nộp, tiến độ bài giảng Canvas &amp; Flashcards để tối ưu hóa lịch tự học</span>
        </div>
        <span class="cl-badge ${hasGeminiSessionKey() ? 'cl-badge-completed' : 'cl-badge-accent'}">
          <i class="bi bi-cpu"></i> ${hasGeminiSessionKey() ? 'Gemini Live + Fallback' : 'Smart Rule-Based AI'}
        </span>
      </div>

      <div id="aiSavedPlanSummaryBar" class="mb-3" ${existingPlan ? '' : 'hidden'}></div>

      <!-- Bước 1: INPUT -->
      <form id="aiStudyPlannerForm" class="row g-3 align-items-end" novalidate>
        <div class="col-6 col-md-3">
          <label for="aiPlanTargetScore" class="form-label small fw-medium">Mục tiêu điểm (7.0 – 9.5)</label>
          <select id="aiPlanTargetScore" class="form-select form-select-sm tabular-nums">
            <option value="7.0" ${Number(existingPlan?.targetScore) === 7.0 ? 'selected' : ''}>7.0 / 10 (Khá)</option>
            <option value="7.5" ${Number(existingPlan?.targetScore) === 7.5 ? 'selected' : ''}>7.5 / 10 (Khá giỏi)</option>
            <option value="8.0" ${Number(existingPlan?.targetScore) === 8.0 ? 'selected' : ''}>8.0 / 10 (Giỏi)</option>
            <option value="8.5" ${!existingPlan || Number(existingPlan?.targetScore) === 8.5 ? 'selected' : ''}>8.5 / 10 (Xuất sắc)</option>
            <option value="9.0" ${Number(existingPlan?.targetScore) === 9.0 ? 'selected' : ''}>9.0 / 10 (Top lớp)</option>
            <option value="9.5" ${Number(existingPlan?.targetScore) === 9.5 ? 'selected' : ''}>9.5 / 10 (Thủ khoa)</option>
          </select>
        </div>

        <div class="col-6 col-md-3">
          <label for="aiPlanHoursInput" class="form-label small fw-medium">Số giờ tự học / tuần</label>
          <input type="number" id="aiPlanHoursInput" class="form-control form-control-sm tabular-nums" min="3" max="30" value="${escapeHtml(existingPlan?.hoursPerWeek || 8)}" required />
          <div class="invalid-feedback">Nhập từ 3 đến 30 giờ/tuần.</div>
        </div>

        <div class="col-12 col-md-6">
          <label for="aiPlanFocusInput" class="form-label small fw-medium">Chuyên đề yếu / Ghi chú mục tiêu (&gt;= 10 ký tự) <span class="text-danger">*</span></label>
          <input
            type="text"
            id="aiPlanFocusInput"
            class="form-control form-control-sm"
            placeholder="VD: Hay nhầm quy tắc L'Hôpital dạng 0/0 và tổng tích phân Riemann..."
            value="${escapeHtml(existingPlan?.focusNote || '')}"
          />
        </div>

        <div class="col-12 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div class="d-flex flex-wrap align-items-center gap-1">
            <span class="cl-caption text-secondary me-1">Gợi ý nhanh:</span>
            ${STUDY_PLAN_PROMPT_CHIPS.map(
              (chip, idx) => `
              <button type="button" class="cl-ai-chip" data-ai-plan-chip="${idx}">
                <i class="bi bi-lightning-charge text-primary"></i> ${escapeHtml(chip.slice(0, 44))}…
              </button>
            `
            ).join('')}
          </div>
          <button type="submit" class="btn btn-primary btn-sm" id="aiGeneratePlanBtn">
            <i class="bi bi-magic"></i> Phân tích &amp; Đề xuất lộ trình 7 ngày
          </button>
        </div>
      </form>

      <!-- Khu vực hiển thị Bước 2 (Processing), Failure UX hoặc Bước 3-4-5-6 (Output + Explainability + Controls) -->
      <div id="aiStudyPlannerResultHost" class="mt-3"></div>
    </section>
  `;

  const savedBar = document.getElementById('aiSavedPlanSummaryBar');
  const resultHost = document.getElementById('aiStudyPlannerResultHost');
  const focusInput = document.getElementById('aiPlanFocusInput');
  const hoursInput = document.getElementById('aiPlanHoursInput');
  const targetSelect = document.getElementById('aiPlanTargetScore');

  function renderSavedSummaryBar(plan) {
    if (!savedBar) return;
    if (!plan || !Array.isArray(plan.days)) {
      savedBar.hidden = true;
      savedBar.innerHTML = '';
      return;
    }
    savedBar.hidden = false;
    const doneCount = plan.days.filter((d) => d.done).length;
    savedBar.innerHTML = `
      <div class="px-3 py-2 rounded-3 border border-success bg-success-subtle d-flex flex-wrap justify-content-between align-items-center gap-2 small">
        <div>
          <i class="bi bi-check-circle-fill text-success me-1"></i>
          <strong>Đang áp dụng:</strong> ${escapeHtml(plan.summaryTitle)} · Tiến độ: <strong class="tabular-nums">${doneCount}/${plan.days.length} ngày</strong> (Đã đồng bộ lên Tổng quan Sinh viên)
        </div>
        <a href="student-dashboard.html" class="btn btn-soft-primary btn-sm py-0 px-2">Xem trên Dashboard →</a>
      </div>
    `;
  }

  renderSavedSummaryBar(existingPlan);

  hostEl.querySelectorAll('[data-ai-plan-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const chipText = STUDY_PLAN_PROMPT_CHIPS[Number(btn.dataset.aiPlanChip)] || '';
      if (focusInput) {
        focusInput.value = chipText;
        focusInput.focus();
      }
    });
  });

  function renderManualPlanBuilder() {
    isManualMode = true;
    const publishedLessons = lessons.filter((l) => l.status === 'completed');
    const defaultLesson = publishedLessons[0];
    const targetScore = Number(targetSelect?.value || 8.5);
    const hoursPerWeek = Math.max(3, Math.min(30, Number(hoursInput?.value || 8)));
    const dailyMin = Math.max(25, Math.round((hoursPerWeek * 60) / 7));

    const manualDays = [
      { day: 'Ngày 1', type: 'Bài giảng Canvas', title: `Học bài: ${defaultLesson?.title || 'Giới hạn & Đạo hàm'}`, href: defaultLesson ? `lesson-view.html?lessonId=${defaultLesson.id}` : 'lesson-view.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 2', type: 'Tự luận tách bước', title: 'Luyện giải bài tập tự luận từng bước Chương 1–2', href: 'practice.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 3', type: 'Flashcards 3D', title: 'Ôn tập bộ thẻ Flashcards công thức Giải tích cốt lõi', href: 'flashcards.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 4', type: 'Bài giảng Canvas', title: `Tương tác đồ thị: ${publishedLessons[1]?.title || 'Tổng tích phân Riemann'}`, href: publishedLessons[1] ? `lesson-view.html?lessonId=${publishedLessons[1].id}` : 'lesson-view.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 5', type: 'Trắc nghiệm phản xạ', title: 'Làm câu hỏi trắc nghiệm phản xạ nhanh theo độ khó', href: 'practice.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 6', type: 'Flashcards & Ghi chú', title: 'Hệ thống hóa sổ tay công thức & Mini Quiz cuối kỳ', href: 'flashcards.html', durationMin: dailyMin, done: false },
      { day: 'Ngày 7', type: 'Phòng thi bấm giờ', title: 'Thi thử đề kiểm tra trắc nghiệm bấm giờ đánh giá năng lực', href: 'exam-taking.html', durationMin: dailyMin + 10, done: false }
    ];

    draftPlan = {
      isManual: true,
      summaryTitle: `Lộ trình tự chọn thủ công 7 ngày (Mục tiêu ${targetScore.toFixed(1)}/10)`,
      targetScore,
      hoursPerWeek,
      focusNote: (focusInput?.value || '').trim() || 'Lộ trình tự thiết lập thủ công',
      confidence: 100,
      criteria: [],
      days: manualDays
    };
    isEditingDraft = true;
    renderDraftOutputCard();
  }

  function renderUncertaintyWarning(reasonType) {
    const reasonDesc =
      reasonType === 'NO_SUBMISSIONS'
        ? 'Hồ sơ của bạn hiện chưa có bài nộp hoặc bài thi nào trong hệ thống để AI đo lường chính xác lỗ hổng kiến thức thực tế.'
        : 'Mô tả chuyên đề yếu/mục tiêu quá ngắn (dưới 10 ký tự) nên AI chưa đủ ngữ cảnh học thuật để cá nhân hóa lộ trình.';

    resultHost.innerHTML = `
      <div class="cl-ai-uncertainty-box" role="alert">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <strong class="small text-warning-emphasis">
            <i class="bi bi-exclamation-triangle-fill text-warning me-1"></i>AI chưa đủ dữ liệu (Độ tin cậy 38%)
          </strong>
          <span class="cl-badge cl-badge-warning tabular-nums">Độ tin cậy: 38% (Ngưỡng an toàn &gt;= 60%)</span>
        </div>
        <p class="small mb-2">${escapeHtml(reasonDesc)}</p>
        <p class="cl-caption text-secondary mb-2">Hãy chọn một <strong>Prompt Chip mẫu</strong> bên dưới để bổ sung ngữ cảnh Giải tích chi tiết, hoặc tự thiết lập lộ trình thủ công:</p>
        <div class="d-flex flex-wrap gap-1 mb-3">
          ${STUDY_PLAN_PROMPT_CHIPS.map(
            (chip, idx) => `
            <button type="button" class="cl-ai-chip" data-uncertainty-chip="${idx}">
              <i class="bi bi-plus-circle text-primary"></i> ${escapeHtml(chip)}
            </button>
          `
          ).join('')}
        </div>
        <div class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-primary btn-sm" id="aiOpenManualPlanBtn">
            <i class="bi bi-pencil-square"></i> Tự chọn lộ trình thủ công (7 ngày)
          </button>
          <a href="exam-taking.html" class="btn btn-outline-neutral btn-sm">
            <i class="bi bi-stopwatch"></i> Làm 1 đề kiểm tra để tạo dữ liệu điểm
          </a>
        </div>
      </div>
    `;

    resultHost.querySelectorAll('[data-uncertainty-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = STUDY_PLAN_PROMPT_CHIPS[Number(btn.dataset.uncertaintyChip)] || '';
        if (focusInput) {
          focusInput.value = text;
          focusInput.focus();
        }
        showToast('Đã điền gợi ý chuyên đề chi tiết! Bạn có thể bấm Phân tích lại hoặc Tự chọn lộ trình.', 'info');
      });
    });

    document.getElementById('aiOpenManualPlanBtn')?.addEventListener('click', renderManualPlanBuilder);
  }

  function renderDraftOutputCard() {
    if (!draftPlan) {
      resultHost.innerHTML = '';
      return;
    }

    resultHost.innerHTML = `
      <div class="cl-ai-output-card">
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div class="flex-grow-1">
            <span class="cl-badge ${draftPlan.isManual ? 'cl-badge-warning' : 'cl-badge-primary'} mb-1">
              <i class="bi ${draftPlan.isManual ? 'bi-sliders' : 'bi-stars'}"></i>
              ${draftPlan.isManual ? 'Chế độ Tự chọn lộ trình thủ công' : 'Đề xuất từ AI Calculus Study Planner'}
            </span>
            ${
              isEditingDraft
                ? `<input type="text" id="aiEditPlanTitleInput" class="form-control form-control-sm fw-bold mt-1" aria-label="Tiêu đề lộ trình" value="${escapeHtml(draftPlan.summaryTitle)}" />`
                : `<h3 class="h6 fw-bold mb-0">${escapeHtml(draftPlan.summaryTitle)}</h3>`
            }
          </div>
          <span class="cl-badge cl-badge-accent tabular-nums">${escapeHtml(draftPlan.hoursPerWeek)} giờ/tuần · Mục tiêu ${Number(draftPlan.targetScore).toFixed(1)}/10</span>
        </div>

        <div class="row g-2">
          ${draftPlan.days
            .map(
              (d, idx) => `
              <div class="col-12 col-md-6">
                <div class="cl-ai-day-item h-100">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="fw-bold small text-primary">${escapeHtml(d.day)} · ${escapeHtml(d.type)}</span>
                    <span class="cl-caption text-secondary tabular-nums">${escapeHtml(d.durationMin)} phút</span>
                  </div>
                  ${
                    isEditingDraft
                      ? `<input type="text" class="form-control form-control-sm mb-1" data-edit-day-title="${idx}" aria-label="Nhiệm vụ ${escapeHtml(d.day)}" value="${escapeHtml(d.title)}" />`
                      : `<div class="small fw-medium mb-1">${escapeHtml(d.title)}</div>`
                  }
                  <div class="cl-caption text-secondary">${escapeHtml(d.detail || 'Hoàn thành bài học và đánh dấu tiến độ trên Dashboard.')}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>

        ${
          !draftPlan.isManual
            ? renderExplainabilitySection({
                confidence: draftPlan.confidence,
                engineSource: draftPlan.engineSource,
                criteria: draftPlan.criteria
              })
            : ''
        }

        <!-- Bước 5: USER CONTROL (Chấp nhận / Chỉnh sửa / Tạo lại / Từ chối) -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
          <span class="cl-caption text-secondary">
            <i class="bi bi-person-check me-1"></i>Bạn có toàn quyền chỉnh sửa nội dung từng ngày trước khi áp dụng vào hồ sơ.
          </span>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary btn-sm" id="aiAcceptPlanBtn">
              <i class="bi bi-check2-circle"></i> Chấp nhận &amp; Lưu lộ trình
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="aiToggleEditPlanBtn">
              <i class="bi bi-pencil"></i> ${isEditingDraft ? 'Xong chỉnh sửa' : 'Chỉnh sửa'}
            </button>
            ${
              !draftPlan.isManual
                ? `<button type="button" class="btn btn-soft-primary btn-sm" id="aiRegeneratePlanBtn"><i class="bi bi-arrow-repeat"></i> Tạo lại</button>`
                : ''
            }
            <button type="button" class="btn btn-outline-danger btn-sm" id="aiRejectPlanBtn">
              <i class="bi bi-x-lg"></i> Từ chối
            </button>
          </div>
        </div>
      </div>
    `;

    const syncEditedDraftFields = () => {
      if (!isEditingDraft || !draftPlan) return;
      const titleInp = document.getElementById('aiEditPlanTitleInput');
      if (titleInp && titleInp.value.trim()) {
        draftPlan.summaryTitle = titleInp.value.trim();
      }
      resultHost.querySelectorAll('[data-edit-day-title]').forEach((inp) => {
        const idx = Number(inp.dataset.editDayTitle);
        if (draftPlan.days[idx] && inp.value.trim()) {
          draftPlan.days[idx].title = inp.value.trim();
        }
      });
    };

    document.getElementById('aiToggleEditPlanBtn')?.addEventListener('click', () => {
      if (isEditingDraft) syncEditedDraftFields();
      isEditingDraft = !isEditingDraft;
      renderDraftOutputCard();
    });

    document.getElementById('aiRegeneratePlanBtn')?.addEventListener('click', () => {
      variantSeed += 1;
      runStudyPlannerGeneration();
    });

    document.getElementById('aiRejectPlanBtn')?.addEventListener('click', () => {
      draftPlan = null;
      isEditingDraft = false;
      isManualMode = false;
      resultHost.innerHTML = '';
      showToast('Đã hủy bản nháp lộ trình AI.', 'info');
    });

    // Bước 6: SAVE / APPLY thật vào users.studyPlan (đồng bộ sang student-dashboard.html & F5 không mất)
    document.getElementById('aiAcceptPlanBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      syncEditedDraftFields();
      const planToSave = {
        ...draftPlan,
        updatedAt: new Date().toISOString()
      };
      try {
        currentUser = await updateCurrentUserProfile({ studyPlan: planToSave });
        await logAudit({
          actorName: currentUser.fullName,
          actorRole: 'student',
          action: planToSave.isManual ? 'Lưu lộ trình ôn tập 7 ngày (Thủ công)' : 'Áp dụng Lộ trình ôn tập 7 ngày từ AI Study Planner',
          target: `${planToSave.targetScore}/10 (${planToSave.hoursPerWeek}h/tuần)`
        });
        isEditingDraft = false;
        renderSavedSummaryBar(planToSave);
        renderDraftOutputCard();
        showToast('Đã lưu Lộ trình ôn tập 7 ngày vào hồ sơ và đồng bộ sang Bảng điều khiển Sinh viên!', 'success');
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function runStudyPlannerGeneration() {
    const targetScore = Number(targetSelect?.value || 8.5);
    const hoursPerWeek = Number(hoursInput?.value || 8);
    const focusNote = (focusInput?.value || '').trim();

    const hoursValid = Number.isFinite(hoursPerWeek) && hoursPerWeek >= 3 && hoursPerWeek <= 30;
    hoursInput?.classList.toggle('is-invalid', !hoursValid);
    if (!hoursValid) return;

    isEditingDraft = false;
    isManualMode = false;

    // Bước 2: PROCESSING (600–900ms)
    resultHost.innerHTML = renderAiProcessingCard(
      'AI đang tổng hợp hồ sơ điểm số & thiết kế lộ trình Giải tích 7 ngày...',
      'Đang đối chiếu bài nộp thực tế, tiến độ bài giảng đồ thị Canvas, Flashcards công thức và mục tiêu điểm của bạn...'
    );

    const startedAt = Date.now();

    // Kiểm tra điều kiện AI Failure / Uncertainty UX: SV chưa có bài nộp nào HOẶC mô tả < 10 ký tự
    if (mySubs.length === 0 || focusNote.length < 10) {
      await ensureProcessingDuration(startedAt);
      renderUncertaintyWarning(mySubs.length === 0 ? 'NO_SUBMISSIONS' : 'SHORT_PROMPT');
      return;
    }

    const planResult = await runHybridCalculusAi({
      systemInstruction:
        'Bạn là Trợ lý Học thuật Giải tích đại học (CalculusLab). Trả về duy nhất JSON hợp lệ theo schema: { "summaryTitle": string, "confidence": number (70..95), "criteria": [string, string, string], "days": [{ "day": "Ngày 1".."Ngày 7", "type": string, "title": string, "detail": string, "href": "lesson-view.html"|"practice.html"|"flashcards.html"|"exam-taking.html", "durationMin": number }] }.',
      userPrompt: JSON.stringify({
        studentName: currentUser.fullName,
        targetScore,
        hoursPerWeek,
        focusNote,
        variantSeed,
        submissionsCount: mySubs.length,
        gradedAvg: gradedSubs.length
          ? Number((gradedSubs.reduce((a, b) => a + Number(b.score), 0) / gradedSubs.length).toFixed(2))
          : 0,
        availableLessons: lessons.filter((l) => l.status === 'completed').map((l) => ({ id: l.id, title: l.title }))
      }),
      validateParsed: (parsed) => {
        if (!parsed || !Array.isArray(parsed.days) || parsed.days.length < 7 || !Array.isArray(parsed.criteria)) {
          return null;
        }
        const allowedHrefs = ['lesson-view.html', 'practice.html', 'flashcards.html', 'exam-taking.html'];
        return {
          uncertain: false,
          summaryTitle: String(parsed.summaryTitle || `Lộ trình 7 ngày đạt ${targetScore.toFixed(1)}/10`),
          targetScore,
          hoursPerWeek,
          focusNote,
          confidence: Number(parsed.confidence) || 86,
          criteria: parsed.criteria.slice(0, 3).map(String),
          days: parsed.days.slice(0, 7).map((d, idx) => {
            const rawHref = String(d.href || 'lesson-view.html');
            const safeHref = allowedHrefs.some((prefix) => rawHref.startsWith(prefix)) ? rawHref : 'lesson-view.html';
            return {
              day: String(d.day || `Ngày ${idx + 1}`),
              type: String(d.type || 'Ôn tập Giải tích'),
              title: String(d.title || 'Hoàn thành nhiệm vụ ôn tập trong ngày'),
              detail: String(d.detail || ''),
              href: safeHref,
              durationMin: Math.max(20, Number(d.durationMin) || 60),
              done: false
            };
          })
        };
      },
      fallbackBuilder: () =>
        buildRuleBasedStudyPlan({
          user: currentUser,
          mySubs,
          gradedSubs,
          lessons,
          questions,
          flashcards,
          exams,
          targetScore,
          hoursPerWeek,
          focusNote,
          variantSeed
        })
    });

    draftPlan = planResult;
    renderDraftOutputCard();
  }

  document.getElementById('aiStudyPlannerForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    runStudyPlannerGeneration();
  });
}

/* ==========================================================================
   2. AI-2: AI EARLY ACADEMIC RISK DETECTOR (GIẢNG VIÊN — teacher-dashboard.html)
   ========================================================================== */

/**
 * Phân tích danh sách sinh viên có nguy cơ học vụ theo ngưỡng điểm và trạng thái nộp bài.
 * @param {object} params Dữ liệu lớp học, sinh viên, bài nộp và ngưỡng điểm
 * @returns {object}
 */
function buildRuleBasedRiskAnalysis({ scopedStudents, submissions, threshold, classLabel, variantSeed = 0 }) {
  const numThreshold = Number(threshold) || 5.5;
  const actionStyles = [
    'Yêu cầu ôn lại bài giảng Đồ thị Đạo hàm & làm lại bài tự luận tách bước Chương 2 trước kỳ thi.',
    'Mời trao đổi 10 phút cuối giờ thực hành và giao bộ Flashcards công thức Giới hạn – Tích phân.',
    'Nhắc hoàn thành các bài giảng Canvas còn thiếu và luyện đề trắc nghiệm bấm giờ không chuyển tab.'
  ];

  const evaluated = scopedStudents.map((st, idx) => {
    const stSubs = submissions.filter((s) => Number(s.studentId) === Number(st.id));
    const gradedSubs = stSubs.filter((s) => s.score !== null && s.score !== undefined && s.score !== '');
    const hasGraded = gradedSubs.length > 0;
    const avgScore = hasGraded
      ? Number((gradedSubs.reduce((sum, s) => sum + Number(s.score), 0) / gradedSubs.length).toFixed(2))
      : Number(st.avgScore ?? 0);
    const progressPct = Number(st.progressPercent ?? 0);
    const totalTabSwitches = stSubs.reduce((sum, s) => sum + Number(s.tabSwitches || 0), 0);
    const maxTabSwitches = stSubs.reduce((mx, s) => Math.max(mx, Number(s.tabSwitches || 0)), 0);

    let tier = 'safe';
    if (
      (avgScore > 0 && avgScore < numThreshold - 0.7) ||
      (avgScore < numThreshold && (progressPct < 40 || maxTabSwitches >= 2)) ||
      (st.weakFlag && avgScore < numThreshold)
    ) {
      tier = 'high';
    } else if (
      avgScore < numThreshold ||
      progressPct < 35 ||
      maxTabSwitches >= 2
    ) {
      tier = 'watch';
    }

    const reasons = [];
    if (avgScore < numThreshold) reasons.push(`ĐTB ${avgScore.toFixed(2)} < ${numThreshold.toFixed(1)}`);
    if (progressPct < 45) reasons.push(`Tiến độ ${progressPct}%`);
    if (maxTabSwitches > 0) reasons.push(`Chuyển tab thi ${maxTabSwitches} lần`);
    if (reasons.length === 0) reasons.push(`Cần duy trì tiến độ (${progressPct}%)`);

    return {
      id: st.id,
      code: st.code,
      fullName: st.fullName,
      className: st.className,
      avgScore,
      progressPct,
      maxTabSwitches,
      totalTabSwitches,
      tier,
      evidenceSummary: reasons.join(' · '),
      recommendation: actionStyles[(idx + variantSeed) % actionStyles.length]
    };
  });

  const highRisk = evaluated.filter((item) => item.tier === 'high');
  const watchList = evaluated.filter((item) => item.tier === 'watch');
  const flaggedAll = [...highRisk, ...watchList];

  const classAvg = Number(
    (scopedStudents.reduce((s, st) => s + Number(st.avgScore ?? 0), 0) / Math.max(1, scopedStudents.length)).toFixed(2)
  );
  const avgProgress = Math.round(
    scopedStudents.reduce((s, st) => s + Number(st.progressPercent ?? 0), 0) / Math.max(1, scopedStudents.length)
  );
  const totalExamTabViolations = evaluated.reduce((s, st) => s + st.totalTabSwitches, 0);

  const confidence = Math.min(93, 78 + Math.min(12, Math.floor(scopedStudents.length / 3)));

  return {
    uncertain: false,
    classLabel,
    threshold: numThreshold,
    confidence,
    defaultNotificationMessage: `Cảnh báo học vụ sớm từ Giảng viên: Điểm trung bình hoặc tiến độ học Giải tích của bạn đang dưới ngưỡng an toàn (${numThreshold.toFixed(1)}/10). Hãy ôn tập ngay bài giảng tương tác và bộ bài tập từng bước để cải thiện kết quả!`,
    criteria: [
      `Yếu tố 1 — Điểm trung bình tích lũy (ĐTB): Quét ${scopedStudents.length} SV của "${classLabel}" với ngưỡng < ${numThreshold.toFixed(1)}/10 (ĐTB chung nhóm: ${classAvg}/10), phát hiện ${highRisk.length} SV nguy cơ cao & ${watchList.length} SV cần theo dõi.`,
      `Yếu tố 2 — Tiến độ học liệu tương tác: Tiến độ hoàn thành bài giảng trung bình đạt ${avgProgress}%; các SV tiến độ < 35–40% được tự động đưa vào diện theo dõi sớm.`,
      `Yếu tố 3 — Giám sát phòng thi bấm giờ: Đối chiếu nhật ký chuyển tab/thoát Fullscreen (ghi nhận tổng ${totalExamTabViolations} lượt chuyển tab trên các bài thi đã nộp).`
    ],
    flaggedStudents: flaggedAll
  };
}

/**
 * Gắn giao diện Trợ lý AI phát hiện sớm sinh viên cần hỗ trợ vào trang Giảng viên.
 * @param {HTMLElement|null} hostEl Phần tử chứa widget AI
 * @param {object} context Dữ liệu lớp học và bài nộp hiện tại
 */
export function mountLecturerAiRiskDetector(hostEl, context) {
  if (!hostEl) return;
  const {
    session,
    lecturerClasses = [],
    getAllStudents,
    getCurrentFilteredStudents,
    submissions = [],
    onApplied,
    onExpandFilter
  } = context;

  let draftReport = null;
  let isEditingMessage = false;
  let selectedStudentIds = new Set();
  let variantSeed = 0;

  const allStudentsSnap = getAllStudents();

  hostEl.innerHTML = `
    <section class="cl-card cl-ai-card mb-4" id="aiRiskDetectorSection" aria-label="AI Early Academic Risk Detector">
      <div class="cl-card-header flex-wrap">
        <div>
          <span class="cl-badge cl-badge-primary mb-1"><i class="bi bi-shield-exclamation"></i> AI-2 · AI EARLY ACADEMIC RISK DETECTOR</span>
          <h2 class="h6 fw-bold mb-0">Trợ lý AI Phát hiện sớm Rủi ro Học vụ &amp; Phân tầng Sinh viên</h2>
          <span class="text-secondary cl-caption">Phân tích đa chiều từ ĐTB thực tế, % tiến độ bài giảng và số lần chuyển tab phòng thi để can thiệp kịp thời</span>
        </div>
        <span class="cl-badge ${hasGeminiSessionKey() ? 'cl-badge-completed' : 'cl-badge-accent'}">
          <i class="bi bi-cpu"></i> ${hasGeminiSessionKey() ? 'Gemini Live + Fallback' : 'Smart Rule-Based AI'}
        </span>
      </div>

      <!-- Bước 1: INPUT -->
      <form id="aiRiskDetectorForm" class="row g-2 align-items-end" novalidate>
        <div class="col-12 col-md-5">
          <label for="aiRiskScopeSelect" class="form-label small fw-medium mb-1">Phạm vi lớp học phần cần quét</label>
          <select id="aiRiskScopeSelect" class="form-select form-select-sm">
            <option value="ALL">Tất cả lớp học phần (${allStudentsSnap.length} SV)</option>
            ${lecturerClasses
              .map((cls) => {
                const count = allStudentsSnap.filter((s) => s.className === cls.className).length;
                return `<option value="${escapeHtml(cls.className)}">${escapeHtml(cls.label)} (${count} SV)</option>`;
              })
              .join('')}
            <option value="CURRENT_TABLE_FILTER">Theo bộ lọc tìm kiếm hiện tại trên bảng SV</option>
          </select>
        </div>

        <div class="col-12 col-sm-6 col-md-4">
          <label for="aiRiskThresholdSelect" class="form-label small fw-medium mb-1">Ngưỡng cảnh báo điểm trung bình</label>
          <select id="aiRiskThresholdSelect" class="form-select form-select-sm tabular-nums">
            <option value="5.5">ĐTB &lt; 5.5 (Ngưỡng cảnh báo học vụ chuẩn)</option>
            <option value="6.0">ĐTB &lt; 6.0 (Ngưỡng phòng ngừa sớm mở rộng)</option>
          </select>
        </div>

        <div class="col-12 col-sm-6 col-md-3 d-grid">
          <button type="submit" class="btn btn-primary btn-sm" id="aiRunRiskScanBtn">
            <i class="bi bi-radar"></i> Quét rủi ro bằng AI
          </button>
        </div>
      </form>

      <div id="aiRiskDetectorResultHost" class="mt-3"></div>
    </section>
  `;

  const scopeSelect = document.getElementById('aiRiskScopeSelect');
  const thresholdSelect = document.getElementById('aiRiskThresholdSelect');
  const resultHost = document.getElementById('aiRiskDetectorResultHost');

  function renderLowSampleWarning(sampleCount) {
    resultHost.innerHTML = `
      <div class="cl-ai-uncertainty-box" role="alert">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <strong class="small text-warning-emphasis">
            <i class="bi bi-exclamation-triangle-fill text-warning me-1"></i>AI cảnh báo độ tin cậy thấp (Độ tin cậy 41% &lt; 45%)
          </strong>
          <span class="cl-badge cl-badge-warning tabular-nums">Mẫu quá nhỏ: ${sampleCount} bản ghi (&lt; 2 SV)</span>
        </div>
        <p class="small mb-3">
          Tập dữ liệu lớp / bộ lọc hiện tại chỉ có <strong>${sampleCount} sinh viên</strong> (tối thiểu cần &gt;= 2 bản ghi để AI phân tầng tương quan ĐTB, tiến độ và hành vi phòng thi chính xác).
        </p>
        <div class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-outline-neutral btn-sm" id="aiInspectRosterManualBtn">
            <i class="bi bi-table"></i> Kiểm tra bảng thủ công
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="aiResetRiskFilterBtn">
            <i class="bi bi-arrow-counterclockwise"></i> Đổi ngưỡng lọc &amp; Quét toàn bộ lớp
          </button>
        </div>
      </div>
    `;

    document.getElementById('aiInspectRosterManualBtn')?.addEventListener('click', () => {
      document.getElementById('teacherStudentRosterTableHost')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    document.getElementById('aiResetRiskFilterBtn')?.addEventListener('click', () => {
      if (scopeSelect) scopeSelect.value = 'ALL';
      if (thresholdSelect) thresholdSelect.value = '6.0';
      if (typeof onExpandFilter === 'function') onExpandFilter();
      runRiskScan();
    });
  }

  function renderRiskOutputCard() {
    if (!draftReport) {
      resultHost.innerHTML = '';
      return;
    }

    const highList = draftReport.flaggedStudents.filter((s) => s.tier === 'high');
    const watchList = draftReport.flaggedStudents.filter((s) => s.tier === 'watch');

    resultHost.innerHTML = `
      <div class="cl-ai-output-card">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <span class="cl-badge cl-badge-rejected me-1 tabular-nums">Nguy cơ cao: ${highList.length} SV</span>
            <span class="cl-badge cl-badge-warning tabular-nums">Cần theo dõi: ${watchList.length} SV</span>
          </div>
          <span class="cl-caption text-secondary tabular-nums">Phạm vi: ${escapeHtml(draftReport.classLabel)} · Ngưỡng ĐTB &lt; ${draftReport.threshold.toFixed(1)}</span>
        </div>

        ${
          draftReport.flaggedStudents.length === 0
            ? `<div class="px-3 py-2 rounded-3 border bg-success-subtle text-success small mb-2"><i class="bi bi-check-circle-fill me-1"></i>Tuyệt vời! Không có sinh viên nào rơi vào ngưỡng rủi ro trong nhóm này.</div>`
            : `
            <div class="row g-2 mb-2" style="max-height: 290px; overflow-y: auto;">
              ${draftReport.flaggedStudents
                .map((st) => {
                  const isHigh = st.tier === 'high';
                  const checked = selectedStudentIds.has(Number(st.id));
                  return `
                    <div class="col-12 col-md-6">
                      <div class="cl-ai-day-item h-100 ${isHigh ? 'border-danger' : 'border-warning'}">
                        <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <label class="d-flex align-items-center gap-2 fw-bold small mb-0" style="cursor:pointer;">
                            <input type="checkbox" class="form-check-input m-0" data-ai-risk-pick="${st.id}" aria-label="Chọn cảnh báo sinh viên ${escapeHtml(st.fullName)}" ${checked ? 'checked' : ''} />
                            <span>${escapeHtml(st.fullName)} <span class="text-secondary tabular-nums">(${escapeHtml(st.code)})</span></span>
                          </label>
                          <span class="cl-badge ${isHigh ? 'cl-badge-rejected' : 'cl-badge-warning'}">${isHigh ? 'Nguy cơ cao' : 'Cần theo dõi'}</span>
                        </div>
                        <div class="cl-caption fw-medium text-body tabular-nums mb-1">${escapeHtml(st.className)} · ${escapeHtml(st.evidenceSummary)}</div>
                        <div class="cl-caption text-secondary">${escapeHtml(st.recommendation)}</div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
        }

        ${
          isEditingMessage
            ? `
            <div class="mt-2">
              <label for="aiRiskCustomMsgInput" class="form-label cl-caption fw-bold mb-1">Chỉnh sửa nội dung thông báo cảnh báo gửi tới Sinh viên đã chọn:</label>
              <textarea id="aiRiskCustomMsgInput" class="form-control form-control-sm" rows="2">${escapeHtml(draftReport.defaultNotificationMessage)}</textarea>
            </div>
          `
            : ''
        }

        ${renderExplainabilitySection({
          confidence: draftReport.confidence,
          engineSource: draftReport.engineSource,
          criteria: draftReport.criteria
        })}

        <!-- Bước 5: USER CONTROL -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
          <span class="cl-caption text-secondary tabular-nums">
            Đã chọn <strong id="aiRiskSelectedCountText">${selectedStudentIds.size}</strong>/${draftReport.flaggedStudents.length} sinh viên để gắn cờ hỗ trợ &amp; gửi thông báo riêng.
          </span>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary btn-sm" id="aiApplyRiskAlertBtn" ${draftReport.flaggedStudents.length === 0 ? 'disabled' : ''}>
              <i class="bi bi-bell-fill"></i> Chấp nhận &amp; Gửi cảnh báo
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="aiEditRiskMsgBtn" ${draftReport.flaggedStudents.length === 0 ? 'disabled' : ''}>
              <i class="bi bi-pencil"></i> ${isEditingMessage ? 'Xong chỉnh sửa' : 'Chỉnh sửa'}
            </button>
            <button type="button" class="btn btn-soft-primary btn-sm" id="aiRegenRiskBtn">
              <i class="bi bi-arrow-repeat"></i> Tạo lại
            </button>
            <button type="button" class="btn btn-outline-danger btn-sm" id="aiRejectRiskBtn">
              <i class="bi bi-x-lg"></i> Từ chối
            </button>
          </div>
        </div>
      </div>
    `;

    resultHost.querySelectorAll('[data-ai-risk-pick]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const sid = Number(chk.dataset.aiRiskPick);
        if (chk.checked) selectedStudentIds.add(sid);
        else selectedStudentIds.delete(sid);
        const countEl = document.getElementById('aiRiskSelectedCountText');
        if (countEl) countEl.textContent = String(selectedStudentIds.size);
      });
    });

    document.getElementById('aiEditRiskMsgBtn')?.addEventListener('click', () => {
      if (isEditingMessage) {
        const msgInp = document.getElementById('aiRiskCustomMsgInput');
        if (msgInp && msgInp.value.trim()) {
          draftReport.defaultNotificationMessage = msgInp.value.trim();
        }
      }
      isEditingMessage = !isEditingMessage;
      renderRiskOutputCard();
    });

    document.getElementById('aiRegenRiskBtn')?.addEventListener('click', () => {
      variantSeed += 1;
      runRiskScan();
    });

    document.getElementById('aiRejectRiskBtn')?.addEventListener('click', () => {
      draftReport = null;
      isEditingMessage = false;
      resultHost.innerHTML = '';
      showToast('Đã đóng bản phân tích rủi ro AI (chưa thay đổi dữ liệu).', 'info');
    });

    // Bước 6: SAVE / APPLY thật vào users.weakFlag = true & pushNotification riêng từng studentId
    document.getElementById('aiApplyRiskAlertBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const msgInp = document.getElementById('aiRiskCustomMsgInput');
      if (msgInp && msgInp.value.trim()) {
        draftReport.defaultNotificationMessage = msgInp.value.trim();
      }
      const pickedList = draftReport.flaggedStudents.filter((s) => selectedStudentIds.has(Number(s.id)));
      if (pickedList.length === 0) {
        showToast('Vui lòng tick chọn ít nhất 1 sinh viên để gửi cảnh báo hỗ trợ.', 'warning');
        return;
      }

      btn.disabled = true;
      try {
        for (const st of pickedList) {
          await updateRecord('users', st.id, { weakFlag: true });
          await pushNotification({
            userId: st.id,
            role: 'student',
            type: 'warning',
            title: `Cảnh báo học tập sớm từ ${session.user.fullName}`,
            message: `${draftReport.defaultNotificationMessage} (${st.evidenceSummary})`,
            link: 'pages/my-progress.html'
          });
        }

        await logAudit({
          actorName: session.user.fullName,
          actorRole: 'lecturer',
          action: `AI Risk Detector: Gắn cờ hỗ trợ & gửi thông báo cho ${pickedList.length} SV`,
          target: `${draftReport.classLabel} (Ngưỡng < ${draftReport.threshold.toFixed(1)})`
        });

        if (typeof onApplied === 'function') {
          onApplied(pickedList.map((s) => Number(s.id)));
        }
        showToast(`Đã cập nhật weakFlag = true và gửi thông báo riêng cho ${pickedList.length} sinh viên!`, 'success');
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function runRiskScan() {
    const scopeVal = scopeSelect?.value || 'ALL';
    const threshold = Number(thresholdSelect?.value || 5.5);
    const allStudents = getAllStudents();

    let scopedStudents = [];
    let classLabel = 'Tất cả lớp học phần';
    if (scopeVal === 'CURRENT_TABLE_FILTER') {
      scopedStudents = typeof getCurrentFilteredStudents === 'function' ? getCurrentFilteredStudents() : allStudents;
      classLabel = `Bộ lọc bảng hiện tại (${scopedStudents.length} SV)`;
    } else if (scopeVal === 'ALL') {
      scopedStudents = allStudents;
    } else {
      scopedStudents = allStudents.filter((s) => s.className === scopeVal);
      classLabel = lecturerClasses.find((c) => c.className === scopeVal)?.label || scopeVal;
    }

    isEditingMessage = false;
    resultHost.innerHTML = renderAiProcessingCard(
      'AI đang quét đa chiều ĐTB, tiến độ bài giảng & nhật ký phòng thi...',
      `Đang phân tầng rủi ro cho phạm vi "${classLabel}" với ngưỡng cảnh báo < ${threshold.toFixed(1)}/10...`
    );

    const startedAt = Date.now();

    // Kiểm tra điều kiện AI Failure / Uncertainty UX: lớp hoặc bộ lọc có < 2 bản ghi
    if (scopedStudents.length < 2) {
      await ensureProcessingDuration(startedAt);
      renderLowSampleWarning(scopedStudents.length);
      return;
    }

    const baseAnalysis = buildRuleBasedRiskAnalysis({
      scopedStudents,
      submissions,
      threshold,
      classLabel,
      variantSeed
    });

    const report = await runHybridCalculusAi({
      systemInstruction:
        'Bạn là Trợ lý Phân tích Học vụ Giải tích (CalculusLab). Trả về JSON: { "confidence": number (75..95), "defaultNotificationMessage": string, "criteria": [string, string, string] }.',
      userPrompt: JSON.stringify({
        classLabel,
        threshold,
        totalStudents: scopedStudents.length,
        flaggedCount: baseAnalysis.flaggedStudents.length,
        sampleFlagged: baseAnalysis.flaggedStudents.slice(0, 6)
      }),
      validateParsed: (parsed) => {
        if (!parsed || !Array.isArray(parsed.criteria) || parsed.criteria.length < 3) return null;
        return {
          ...baseAnalysis,
          confidence: Number(parsed.confidence) || baseAnalysis.confidence,
          defaultNotificationMessage: String(parsed.defaultNotificationMessage || baseAnalysis.defaultNotificationMessage),
          criteria: parsed.criteria.slice(0, 3).map(String)
        };
      },
      fallbackBuilder: () => baseAnalysis
    });

    draftReport = report;
    selectedStudentIds = new Set(report.flaggedStudents.map((s) => Number(s.id)));
    renderRiskOutputCard();
  }

  document.getElementById('aiRiskDetectorForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    runRiskScan();
  });
}

/* ==========================================================================
   3. AI-3: AI GRADING COPILOT (GIẢNG VIÊN — grading.html)
   ========================================================================== */

const CALCULUS_KEYWORD_PATTERNS = [
  { label: 'lim / Giới hạn', regex: /\blim\b|giới hạn|tiến tới|->|→/i },
  { label: "Quy tắc L'Hôpital", regex: /l'h[oô]pital|h[oô]pital|vô định|0\/0/i },
  { label: 'Đạo hàm / Tiếp tuyến', regex: /đạo hàm|tiếp tuyến|cát tuyến|f'\(|d\/dx|hệ số góc/i },
  { label: 'Tích phân / Riemann', regex: /tích phân|nguyên hàm|riemann|∫|\bdx\b|thế cận|từng phần|đổi biến/i },
  { label: 'Chuỗi Taylor / Maclaurin', regex: /taylor|maclaurin|chuỗi|hội tụ|khai triển/i },
  { label: 'Hàm nhiều biến / Cực trị', regex: /đạo hàm riêng|cực trị|yên ngựa|gradient|∂/i },
  { label: 'Hàm số & Biểu thức Giải tích', regex: /\b(sin|cos|tan|ln|log|exp|sqrt)\b|[xyz]\s*\^\s*\d|\bf\(x\)|=/i }
];

/**
 * Nhận diện các từ khóa thuật ngữ Giải tích quan trọng trong bài làm tự luận của sinh viên.
 * @param {string} text Nội dung bài tự luận
 * @returns {string[]}
 */
function detectCalculusKeywords(text) {
  const clean = String(text || '');
  return CALCULUS_KEYWORD_PATTERNS.filter((item) => item.regex.test(clean)).map((item) => item.label);
}

/**
 * Tạo gợi ý chấm điểm và nhận xét tự luận theo luật (fallback offline cho Giảng viên).
 * @param {object} params Bài nộp, danh sách bài tập và ngân hàng câu hỏi
 * @returns {object}
 */
function buildRuleBasedGradingSuggestion({ submission, assignments = [], questions = [], variantSeed = 0 }) {
  const essay = String(submission?.essayAnswer || '').trim();
  const matchedKeywords = detectCalculusKeywords(essay);

  // Tìm bài tập gốc và các bước chuẩn trong db.json nếu có
  const linkedAssign = assignments.find((a) => Number(a.id) === Number(submission?.targetId));
  const linkedQuestions = (linkedAssign?.questionIds || [])
    .map((qid) => questions.find((q) => Number(q.id) === Number(qid)))
    .filter(Boolean);

  const hasSetupStep = /ta có|đặt|xác định|dạng|áp dụng|tính|xét/i.test(essay);
  const hasEquationTransform = /=/.test(essay) && (/[+\-*/^]|\b(sin|cos|ln|exp|dx|lim)\b/i.test(essay));
  const hasFinalConclusion = /vậy|kết luận|đáp án|suy ra|=>|⇒|=\s*-?\d/i.test(essay);
  const lengthRich = essay.length >= 75;

  let rawScore = 4.5;
  if (hasSetupStep) rawScore += 1.5;
  if (hasEquationTransform) rawScore += 1.75;
  if (matchedKeywords.length >= 2) rawScore += 1.0;
  if (hasFinalConclusion) rawScore += 0.75;
  if (lengthRich) rawScore += 0.5;
  rawScore = Math.min(9.75, Math.max(3.5, Math.round(rawScore * 4) / 4));

  const expectedTopics = linkedQuestions.map((q) => q.topic).filter(Boolean);
  const missingNotes = [];
  if (!hasSetupStep) missingNotes.push('Thiếu bước nêu điều kiện xác định / nhận dạng bài toán ban đầu');
  if (!hasEquationTransform) missingNotes.push('Thiếu phép biến đổi đẳng thức trung gian rõ ràng');
  if (!hasFinalConclusion) missingNotes.push('Chưa tách rõ dòng kết luận đáp số cuối cùng');

  const checklist = [
    {
      ok: hasSetupStep || matchedKeywords.length >= 1,
      text: `Nhận diện phương pháp & công thức Giải tích (${matchedKeywords.slice(0, 2).join(', ')})`
    },
    {
      ok: hasEquationTransform,
      text: hasEquationTransform
        ? 'Có trình bày phép biến đổi biểu thức toán học trung gian'
        : 'Cần trình bày chi tiết hơn các bước biến đổi đạo hàm / thế cận trung gian'
    },
    {
      ok: hasFinalConclusion,
      text: hasFinalConclusion
        ? 'Có đối chiếu và nêu giá trị kết luận cuối bài'
        : 'Thiếu dòng kết luận đáp số cuối cùng hoặc kiểm tra điều kiện biên'
    }
  ];

  const feedbackTemplates = [
    `Bài làm nắm được hướng giải (${matchedKeywords.join(', ')}). ${
      missingNotes.length
        ? `Tuy nhiên lưu ý bổ sung: ${missingNotes.join('; ')}.`
        : 'Các bước biến đổi mạch lạc, ký hiệu toán học rõ ràng và kết luận hợp lý.'
    }`,
    `Đánh giá lời giải: ${hasEquationTransform ? 'Biến đổi công thức đúng trọng tâm' : 'Cần viết rõ bước biến đổi trung gian'}${
      expectedTopics.length ? ` cho chuyên đề ${expectedTopics[0]}` : ''
    }. ${hasFinalConclusion ? 'Kết quả cuối trình bày tốt.' : 'Hãy ghi rõ kết luận đáp số ở dòng cuối để đạt điểm tối đa.'}`
  ];

  const confidence = Math.min(92, 68 + matchedKeywords.length * 6 + (lengthRich ? 6 : 0));

  return {
    uncertain: false,
    suggestedScore: rawScore,
    suggestWeakWarning: rawScore < 5.5,
    suggestedFeedback: feedbackTemplates[variantSeed % feedbackTemplates.length],
    checklist,
    confidence,
    criteria: [
      `Từ khóa & ký hiệu Giải tích khớp (${matchedKeywords.length}): ${matchedKeywords.join(', ')}.`,
      missingNotes.length > 0
        ? `Điểm trừ / bước còn thiếu phát hiện được: ${missingNotes.join('; ')}.`
        : `Đối chiếu đầy đủ 3/3 cấu phần rubric chuẩn (nhận dạng công thức, biến đổi trung gian, kết luận đáp án).`,
      `Độ dài & cấu trúc bài tự luận: ${essay.length} ký tự${expectedTopics.length ? `, đối chiếu với chuyên đề "${expectedTopics.join(', ')}" trong ngân hàng đề` : ''}.`
    ]
  };
}

/**
 * Gắn giao diện AI Grading Copilot hỗ trợ gợi ý nhận xét vào trang Chấm bài (pages/grading.html).
 * @param {HTMLElement|null} hostEl Phần tử chứa widget AI
 * @param {object} context Ngữ cảnh bài nộp đang chấm
 */
export function mountLecturerAiGradingCopilot(hostEl, context) {
  if (!hostEl) return;
  const {
    session,
    getSelectedSubmission,
    getAssignmentsAndQuestions,
    onApplyToForm,
    onFocusManualScore
  } = context;

  let draftGrade = null;
  let isEditingSuggestion = false;
  let variantSeed = 0;

  hostEl.innerHTML = `
    <div class="px-3 py-2 rounded-3 border bg-body-tertiary mb-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <span class="cl-badge cl-badge-primary me-1"><i class="bi bi-stars"></i> AI-3 · AI GRADING COPILOT</span>
          <span class="small fw-medium">Phân tích các bước biến đổi Giải tích &amp; gợi ý điểm kèm nhận xét mẫu</span>
        </div>
        <button type="button" class="btn btn-soft-primary btn-sm" id="aiRunGradingCopilotBtn">
          <i class="bi bi-magic"></i> AI gợi ý chấm bài
        </button>
      </div>
      <div id="aiGradingCopilotResultHost"></div>
    </div>
  `;

  const resultHost = document.getElementById('aiGradingCopilotResultHost');

  // Reset gợi ý AI cũ mỗi khi Giảng viên chọn sang bài nộp khác
  hostEl.resetForNewSubmission = () => {
    draftGrade = null;
    isEditingSuggestion = false;
    if (resultHost) resultHost.innerHTML = '';
  };

  function renderGradingUncertainty(sub, reasonText) {
    resultHost.innerHTML = `
      <div class="cl-ai-uncertainty-box mt-2" role="alert">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <strong class="small text-warning-emphasis">
            <i class="bi bi-exclamation-triangle-fill text-warning me-1"></i>AI không chắc chắn (Độ tin cậy 32%)
          </strong>
          <span class="cl-badge cl-badge-warning tabular-nums">Độ tin cậy: 32% (Dưới ngưỡng chấm tự động)</span>
        </div>
        <p class="small mb-3">${escapeHtml(reasonText)}</p>
        <div class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-outline-neutral btn-sm" id="aiFallbackManualGradeBtn">
            <i class="bi bi-input-cursor-text"></i> Chấm thủ công
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="aiRequestResubmitBtn">
            <i class="bi bi-reply-fill"></i> Yêu cầu SV nộp bổ sung
          </button>
        </div>
      </div>
    `;

    document.getElementById('aiFallbackManualGradeBtn')?.addEventListener('click', () => {
      resultHost.innerHTML = '';
      if (typeof onFocusManualScore === 'function') onFocusManualScore();
    });

    document.getElementById('aiRequestResubmitBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      const resubmitFeedback =
        'Bài nộp hiện quá ngắn hoặc chưa trình bày các bước biến đổi công thức Giải tích. Em vui lòng trình bày rõ từng bước giải (công thức áp dụng, biến đổi trung gian và kết luận) rồi nộp bổ sung.';
      if (typeof onApplyToForm === 'function') {
        onApplyToForm({
          score: '',
          feedback: resubmitFeedback,
          weakWarning: true,
          keepScoreEmpty: true
        });
      }
      if (sub?.studentId) {
        await pushNotification({
          userId: sub.studentId,
          role: 'student',
          type: 'warning',
          title: `Yêu cầu trình bày bổ sung: ${sub.targetTitle}`,
          message: `${session.user.fullName}: "${resubmitFeedback}"`,
          link: 'pages/practice.html'
        });
      }
      showToast(`Đã điền nhận xét yêu cầu bổ sung và gửi thông báo nhắc Sinh viên ${sub?.studentName || ''}!`, 'info');
      btn.disabled = false;
    });
  }

  function renderGradingOutputCard() {
    if (!draftGrade) {
      resultHost.innerHTML = '';
      return;
    }

    resultHost.innerHTML = `
      <div class="cl-ai-output-card mt-2">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div class="d-flex align-items-center gap-2">
            <span class="cl-badge cl-badge-primary">Điểm gợi ý từ AI</span>
            ${
              isEditingSuggestion
                ? `<input type="number" id="aiEditSuggestedScoreInput" class="form-control form-control-sm tabular-nums fw-bold" style="width: 92px;" min="0" max="10" step="0.25" aria-label="Chỉnh sửa điểm gợi ý" value="${escapeHtml(draftGrade.suggestedScore)}" />`
                : `<strong class="fs-5 text-primary tabular-nums">${Number(draftGrade.suggestedScore).toFixed(2)} / 10</strong>`
            }
          </div>
          ${
            draftGrade.suggestWeakWarning
              ? '<span class="cl-badge cl-badge-warning"><i class="bi bi-exclamation-triangle"></i> Đề xuất bật cờ hỗ trợ học tập</span>'
              : '<span class="cl-badge cl-badge-completed"><i class="bi bi-check2"></i> Đạt ngưỡng an toàn</span>'
          }
        </div>

        <div class="mb-2">
          <div class="cl-caption fw-bold text-secondary mb-1">Checklist đối chiếu bước giải:</div>
          <div class="d-flex flex-column gap-1">
            ${draftGrade.checklist
              .map(
                (item) => `
                <div class="small d-flex align-items-start gap-2">
                  <i class="bi ${item.ok ? 'bi-check-circle-fill text-success' : 'bi-exclamation-circle-fill text-warning'} mt-1"></i>
                  <span>${escapeHtml(item.text)}</span>
                </div>
              `
              )
              .join('')}
          </div>
        </div>

        <div class="mb-1">
          <div class="cl-caption fw-bold text-secondary mb-1">Nhận xét mẫu gợi ý gửi Sinh viên:</div>
          ${
            isEditingSuggestion
              ? `<textarea id="aiEditSuggestedFeedbackInput" class="form-control form-control-sm" rows="2" aria-label="Chỉnh sửa nhận xét gợi ý">${escapeHtml(draftGrade.suggestedFeedback)}</textarea>`
              : `<div class="p-2 rounded border bg-body-tertiary small">${escapeHtml(draftGrade.suggestedFeedback)}</div>`
          }
        </div>

        ${renderExplainabilitySection({
          confidence: draftGrade.confidence,
          engineSource: draftGrade.engineSource,
          criteria: draftGrade.criteria
        })}

        <!-- Bước 5: USER CONTROL -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
          <span class="cl-caption text-secondary">Nhấn "Chấp nhận" để đổ vào form — Giảng viên kiểm tra lần cuối trước khi Lưu điểm.</span>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary btn-sm" id="aiAcceptGradeBtn">
              <i class="bi bi-arrow-down-circle"></i> Chấp nhận (Đổ vào form)
            </button>
            <button type="button" class="btn btn-outline-neutral btn-sm" id="aiEditGradeBtn">
              <i class="bi bi-pencil"></i> ${isEditingSuggestion ? 'Xong chỉnh sửa' : 'Chỉnh sửa'}
            </button>
            <button type="button" class="btn btn-soft-primary btn-sm" id="aiRegenGradeBtn">
              <i class="bi bi-arrow-repeat"></i> Tạo lại
            </button>
            <button type="button" class="btn btn-outline-danger btn-sm" id="aiRejectGradeBtn">
              <i class="bi bi-x-lg"></i> Từ chối
            </button>
          </div>
        </div>
      </div>
    `;

    const syncEditedGradeFields = () => {
      if (!isEditingSuggestion || !draftGrade) return;
      const scInp = document.getElementById('aiEditSuggestedScoreInput');
      const fbInp = document.getElementById('aiEditSuggestedFeedbackInput');
      if (scInp && scInp.value.trim() !== '') {
        const val = Number(scInp.value);
        if (Number.isFinite(val) && val >= 0 && val <= 10) {
          draftGrade.suggestedScore = val;
          draftGrade.suggestWeakWarning = val < 5.5;
        }
      }
      if (fbInp && fbInp.value.trim()) {
        draftGrade.suggestedFeedback = fbInp.value.trim();
      }
    };

    document.getElementById('aiEditGradeBtn')?.addEventListener('click', () => {
      if (isEditingSuggestion) syncEditedGradeFields();
      isEditingSuggestion = !isEditingSuggestion;
      renderGradingOutputCard();
    });

    document.getElementById('aiRegenGradeBtn')?.addEventListener('click', () => {
      variantSeed += 1;
      runGradingCopilot();
    });

    document.getElementById('aiRejectGradeBtn')?.addEventListener('click', () => {
      draftGrade = null;
      isEditingSuggestion = false;
      resultHost.innerHTML = '';
      showToast('Đã từ chối gợi ý chấm bài của AI.', 'info');
    });

    // Bước 6: APPLY đổ điểm & nhận xét vào form chấm để GV kiểm tra và Lưu
    document.getElementById('aiAcceptGradeBtn')?.addEventListener('click', () => {
      syncEditedGradeFields();
      if (typeof onApplyToForm === 'function') {
        onApplyToForm({
          score: draftGrade.suggestedScore,
          feedback: draftGrade.suggestedFeedback,
          weakWarning: draftGrade.suggestWeakWarning
        });
      }
      isEditingSuggestion = false;
      showToast(
        `Đã đổ điểm gợi ý ${Number(draftGrade.suggestedScore).toFixed(2)}/10 và nhận xét vào biểu mẫu. Hãy kiểm tra và nhấn "Lưu điểm"!`,
        'success'
      );
    });
  }

  async function runGradingCopilot() {
    const sub = typeof getSelectedSubmission === 'function' ? getSelectedSubmission() : null;
    if (!sub) {
      showToast('Vui lòng chọn một bài nộp từ danh sách bên trái trước khi dùng AI gợi ý chấm.', 'warning');
      return;
    }

    const essay = String(sub.essayAnswer || '').trim();
    const matchedKeywords = detectCalculusKeywords(essay);

    isEditingSuggestion = false;
    resultHost.innerHTML = renderAiProcessingCard(
      'AI Grading Copilot đang phân tích bài tự luận Giải tích...',
      `Đang kiểm tra các bước biến đổi công thức, ký hiệu đạo hàm/tích phân của Sinh viên ${sub.studentName}...`
    );

    const startedAt = Date.now();

    // Kiểm tra điều kiện AI Failure / Uncertainty UX: bài tự luận < 20 ký tự HOẶC không có từ khóa toán học
    if (essay.length < 20 || matchedKeywords.length === 0) {
      await ensureProcessingDuration(startedAt);
      const reason =
        essay.length < 20
          ? `Nội dung bài nộp quá ngắn (${essay.length} ký tự < 20 ký tự tối thiểu) nên AI không đủ căn cứ đánh giá các bước biến đổi.`
          : 'Không phát hiện từ khóa, ký hiệu hoặc phép biến đổi Toán Giải tích nào trong bài trình bày để đối chiếu rubric.';
      renderGradingUncertainty(sub, reason);
      return;
    }

    const { assignments = [], questions = [] } =
      typeof getAssignmentsAndQuestions === 'function' ? await getAssignmentsAndQuestions() : {};

    const baseSuggestion = buildRuleBasedGradingSuggestion({
      submission: sub,
      assignments,
      questions,
      variantSeed
    });

    const result = await runHybridCalculusAi({
      systemInstruction:
        'Bạn là Trợ giảng Chấm bài Giải tích đại học (CalculusLab). Trả về JSON: { "suggestedScore": number (0..10), "suggestedFeedback": string, "confidence": number (65..95), "checklist": [{ "ok": boolean, "text": string }], "criteria": [string, string, string] }.',
      userPrompt: JSON.stringify({
        targetTitle: sub.targetTitle,
        essayAnswer: essay,
        matchedKeywords,
        variantSeed
      }),
      validateParsed: (parsed) => {
        const sc = Number(parsed?.suggestedScore);
        if (!parsed || !Number.isFinite(sc) || sc < 0 || sc > 10 || !Array.isArray(parsed.criteria)) {
          return null;
        }
        const roundedScore = Math.round(sc * 4) / 4;
        return {
          uncertain: false,
          suggestedScore: roundedScore,
          suggestWeakWarning: roundedScore < 5.5,
          suggestedFeedback: String(parsed.suggestedFeedback || baseSuggestion.suggestedFeedback),
          checklist:
            Array.isArray(parsed.checklist) && parsed.checklist.length >= 2
              ? parsed.checklist.slice(0, 3).map((c) => ({ ok: Boolean(c.ok), text: String(c.text || '') }))
              : baseSuggestion.checklist,
          confidence: Number(parsed.confidence) || baseSuggestion.confidence,
          criteria: parsed.criteria.slice(0, 3).map(String)
        };
      },
      fallbackBuilder: () => baseSuggestion
    });

    draftGrade = result;
    renderGradingOutputCard();
  }

  document.getElementById('aiRunGradingCopilotBtn')?.addEventListener('click', runGradingCopilot);
}
