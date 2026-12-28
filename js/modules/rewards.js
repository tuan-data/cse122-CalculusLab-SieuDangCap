/* ==========================================================================
   CALCULUSLAB v3.0 — AVATAR STUDIO & XP REWARD SHOP MODULE (js/modules/rewards.js)
   - Xử lý nén & cắt vuông ảnh tải lên 200x200px (chất lượng 0.8) sang Base64 bằng HTML5 Canvas
   - Quản lý Cửa hàng Đổi thưởng XP (4 danh mục: Khung viền, Bảng màu, Họa tiết/Card Skin, Danh hiệu/Hiệu ứng)
   - Hỗ trợ Xem thử 5 giây (Live Preview), Đổi thưởng trừ XP thật, Trang bị / Tháo gỡ tức thì
   ========================================================================== */

import { getCollection, DEFAULT_REWARDS, logAudit } from '../api.js';
import { enforceRole, updateCurrentUserProfile } from '../auth.js';
import {
  renderAuthenticatedShell,
  renderUserAvatar,
  getUserTitleLabel,
  startLiveRewardPreview,
  stopLiveRewardPreview,
  launchFormulaConfetti,
  showToast,
  confirmAction
} from '../layout.js';
import {
  escapeHtml,
  formatDate,
  renderLoadingSkeleton,
  renderEmptyState,
  renderErrorState,
  withSubmitLock
} from '../main.js';

/**
 * Đọc file ảnh (.jpg, .png, .webp), kiểm tra định dạng, cắt vuông chính giữa (center-crop)
 * về đúng kích thước 200x200px và nén JPEG chất lượng 0.8 sang chuỗi Base64 gọn nhẹ
 */
export function cropAndCompressAvatarImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Không tìm thấy tệp ảnh tải lên.'));
      return;
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      reject(new Error('Định dạng không hợp lệ. Vui lòng chọn ảnh .JPG, .PNG hoặc .WEBP.'));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Dung lượng ảnh gốc tối đa 8MB. Vui lòng chọn tệp nhẹ hơn.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu tệp ảnh từ máy tính.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh bị hỏng hoặc không thể giải mã.'));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas 2D.'));
          return;
        }

        // Tô nền trắng dự phòng cho ảnh PNG trong suốt trước khi xuất JPEG 0.8
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);

        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - minSide) / 2);
        const sy = Math.max(0, (img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const base64 = canvas.toDataURL('image/jpeg', 0.8);
        resolve(base64);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Kiểm tra vật phẩm hiện có đang được trang bị trên người dùng hay không
 */
export function isRewardEquipped(user, reward) {
  if (!user || !reward) return false;
  if (reward.category === 'frame') return (user.equippedFrame || 'frame-default') === reward.id;
  if (reward.category === 'theme') return (user.equippedTheme || 'theme-indigo') === reward.id;
  if (reward.category === 'canvas') {
    if (reward.subtype === 'skin') return (user.equippedSkin || 'skin-default') === reward.id;
    return (user.equippedPattern || 'pattern-clean') === reward.id;
  }
  if (reward.category === 'title') {
    if (reward.subtype === 'effect') return user.equippedEffect === reward.id;
    return user.equippedTitle === reward.id;
  }
  return false;
}

/**
 * Tạo đối tượng patch để Trang bị hoặc Tháo gỡ vật phẩm đã sở hữu
 */
export function buildEquipPatch(user, reward, unequip = false) {
  if (reward.category === 'frame') {
    return { equippedFrame: unequip ? 'frame-default' : reward.id };
  }
  if (reward.category === 'theme') {
    return { equippedTheme: unequip ? 'theme-indigo' : reward.id };
  }
  if (reward.category === 'canvas') {
    if (reward.id === 'pattern-clean') {
      return { equippedPattern: 'pattern-clean' };
    }
    if (reward.subtype === 'skin') {
      return { equippedSkin: unequip ? 'skin-default' : reward.id };
    }
    return { equippedPattern: unequip ? 'pattern-clean' : reward.id };
  }
  if (reward.category === 'title') {
    if (reward.subtype === 'effect') {
      return { equippedEffect: unequip ? '' : reward.id };
    }
    return { equippedTitle: unequip ? '' : reward.id };
  }
  return {};
}

/**
 * Dựng hình minh họa trực quan riêng cho từng vật phẩm trong thẻ cửa hàng
 */
function renderRewardVisualPreview(user, reward) {
  if (reward.category === 'frame') {
    return `
      <div class="py-3 rounded-3 bg-body-tertiary border d-flex flex-column align-items-center justify-content-center mb-3">
        ${renderUserAvatar(user, { size: 70, frameOverride: reward.id })}
        <span class="cl-caption text-secondary mt-2">Xem trên Avatar của bạn</span>
      </div>
    `;
  }

  if (reward.category === 'theme') {
    const lightHex = reward.swatchLight || '#4F46E5';
    const darkHex = reward.swatchDark || '#818CF8';
    return `
      <div class="p-3 rounded-3 bg-body-tertiary border mb-3 d-flex flex-column align-items-center justify-content-center" style="min-height: 118px;">
        <div class="d-flex align-items-center gap-2 mb-2">
          <span class="rounded-circle border shadow-sm" style="width:36px;height:36px;background:${lightHex};" title="Màu Light Mode: ${lightHex}"></span>
          <span class="rounded-circle border shadow-sm" style="width:36px;height:36px;background:${darkHex};" title="Màu Dark Mode: ${darkHex}"></span>
        </div>
        <div class="w-75 rounded-pill overflow-hidden border" style="height: 8px; background: rgba(148,163,184,0.25);">
          <div style="width: 72%; height: 100%; background: ${lightHex};"></div>
        </div>
        <span class="cl-caption text-secondary mt-2 tabular-nums">${lightHex} · WCAG AA</span>
      </div>
    `;
  }

  if (reward.category === 'canvas') {
    let sampleStyle = 'background-color: var(--cl-card-bg);';
    if (reward.id === 'pattern-math-grid') {
      sampleStyle =
        'background-color: var(--cl-bg); background-image: linear-gradient(to right, rgba(79,70,229,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(79,70,229,0.16) 1px, transparent 1px); background-size: 16px 16px;';
    } else if (reward.id === 'pattern-dot-grid') {
      sampleStyle =
        'background-color: var(--cl-bg); background-image: radial-gradient(rgba(79,70,229,0.32) 1.4px, transparent 1.4px); background-size: 14px 14px;';
    } else if (reward.id === 'skin-glass') {
      sampleStyle =
        'background: linear-gradient(135deg, rgba(79,70,229,0.16), rgba(6,182,212,0.18));';
    }

    return `
      <div class="p-3 rounded-3 border mb-3 d-flex align-items-center justify-content-center" style="min-height: 118px; ${sampleStyle}">
        <div class="px-3 py-2 rounded-3 border shadow-sm small fw-medium" style="background: rgba(255,255,255,0.78); color:#0F172A; backdrop-filter: blur(8px);">
          <i class="bi bi-window-stack me-1"></i>${escapeHtml(reward.badge)}
        </div>
      </div>
    `;
  }

  // Tab 4: Danh hiệu & Hiệu ứng học tập
  if (reward.subtype === 'effect') {
    return `
      <div class="p-3 rounded-3 bg-body-tertiary border mb-3 text-center d-flex flex-column align-items-center justify-content-center" style="min-height: 118px;">
        <div class="fs-3 mb-1">∫ ∑ π ∞ ✨</div>
        <span class="cl-badge cl-badge-warning">Pháo giấy chúc mừng 60fps</span>
      </div>
    `;
  }

  return `
    <div class="p-3 rounded-3 bg-body-tertiary border mb-3 text-center d-flex flex-column align-items-center justify-content-center" style="min-height: 118px;">
      <div class="fw-bold small mb-1">${escapeHtml(user.fullName)}</div>
      <span class="cl-user-title-pill"><i class="bi bi-award-fill"></i> ${escapeHtml(reward.titleText || reward.name)}</span>
    </div>
  `;
}

/* ---------- KHỞI TẠO TRANG CỬA HÀNG ĐỔI THƯỞNG XP (xp-shop.html) ---------- */
/**
 * Khởi tạo trang Cửa hàng Đổi thưởng XP & Avatar Studio (pages/xp-shop.html):
 * hiển thị danh mục khung/theme/họa tiết, xem thử trực tiếp, mua bằng XP và tải ảnh đại diện.
 * @param {object} session Phiên đăng nhập hiện tại
 * @returns {Promise<void>}
 */
async function initXpShopPage(session) {
  const host = document.getElementById('xpShopPageHost');
  if (!host) return;
  host.innerHTML = renderLoadingSkeleton(3);

  let rewards = [];
  try {
    const loaded = await getCollection('rewards');
    rewards = Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_REWARDS;
  } catch (err) {
    host.innerHTML = renderErrorState({ message: err.message });
    return;
  }

  let currentUser = session.user;
  let activeTab = 'frame'; // 'frame' | 'theme' | 'canvas' | 'title' | 'owned'

  const earnMoreLink =
    currentUser.role === 'student' ? 'lesson-view.html' : 'profile.html';

  function renderShop() {
    const ownedSet = new Set(currentUser.ownedRewards || ['frame-default', 'theme-indigo', 'pattern-clean', 'skin-default']);
    const titleLabel = getUserTitleLabel(currentUser.equippedTitle);

    const tabs = [
      { key: 'frame', label: '1. Khung viền Avatar', icon: 'bi-person-bounding-box', count: rewards.filter((r) => r.category === 'frame').length },
      { key: 'theme', label: '2. Bảng màu Web', icon: 'bi-palette-fill', count: rewards.filter((r) => r.category === 'theme').length },
      { key: 'canvas', label: '3. Nền & Phong cách Thẻ', icon: 'bi-grid-3x3', count: rewards.filter((r) => r.category === 'canvas').length },
      { key: 'title', label: '4. Danh hiệu & Hiệu ứng', icon: 'bi-stars', count: rewards.filter((r) => r.category === 'title').length },
      { key: 'owned', label: 'Đã sở hữu', icon: 'bi-bag-check-fill', count: rewards.filter((r) => ownedSet.has(r.id)).length }
    ];

    const visibleRewards =
      activeTab === 'owned'
        ? rewards.filter((r) => ownedSet.has(r.id))
        : rewards.filter((r) => r.category === activeTab);

    const historyList = Array.isArray(currentUser.xpHistory) ? currentUser.xpHistory : [];

    host.innerHTML = `
      <!-- Banner Số dư XP & Trang bị hiện tại -->
      <div class="cl-card mb-4 border-primary">
        <div class="row g-3 align-items-center">
          <div class="col-12 col-md-7 d-flex align-items-center gap-3">
            ${renderUserAvatar(currentUser, { size: 74 })}
            <div>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
                <h2 class="h5 fw-bold mb-0">${escapeHtml(currentUser.fullName)}</h2>
                ${
                  titleLabel
                    ? `<span class="cl-user-title-pill"><i class="bi bi-award-fill"></i> ${escapeHtml(titleLabel)}</span>`
                    : '<span class="cl-caption text-secondary">(Chưa đeo danh hiệu)</span>'
                }
              </div>
              <p class="text-secondary small mb-1">
                Dùng điểm kinh nghiệm XP tích lũy từ học bài giảng, lật Flashcards và thi thử để mở khóa khung viền &amp; giao diện độc quyền.
              </p>
              <div class="d-flex flex-wrap gap-2 small tabular-nums">
                <span class="cl-badge cl-badge-completed"><i class="bi bi-unlock-fill"></i> Đã mở khóa: ${rewards.filter((r) => ownedSet.has(r.id)).length}/${rewards.length} vật phẩm</span>
                ${
                  currentUser.equippedEffect === 'effect-formula-confetti'
                    ? '<span class="cl-badge cl-badge-accent"><i class="bi bi-magic"></i> Pháo giấy Công thức: Bật</span>'
                    : ''
                }
              </div>
            </div>
          </div>

          <div class="col-12 col-md-5">
            <div class="p-3 rounded-3 bg-body-tertiary border d-flex justify-content-between align-items-center gap-2">
              <div>
                <div class="cl-caption text-secondary fw-medium">Số dư khả dụng hiện tại</div>
                <div class="fs-3 fw-bold text-primary tabular-nums">
                  <i class="bi bi-gem text-warning me-1"></i>${Number(currentUser.xp || 0).toLocaleString('vi-VN')} XP
                </div>
              </div>
              ${
                currentUser.role === 'student'
                  ? `<a href="lesson-view.html" class="btn btn-primary btn-sm"><i class="bi bi-lightning-charge-fill"></i> Học kiếm XP</a>`
                  : `<button type="button" class="btn btn-soft-primary btn-sm" id="testConfettiDemoBtn"><i class="bi bi-stars"></i> Bắn thử pháo giấy</button>`
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Thanh 4 Tab Danh mục Vật phẩm -->
      <div class="d-flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Danh mục cửa hàng XP">
        ${tabs
          .map(
            (t) => `
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === t.key ? 'true' : 'false'}"
              class="btn ${activeTab === t.key ? 'btn-primary' : 'btn-outline-neutral'} btn-sm"
              data-shop-tab="${t.key}"
            >
              <i class="bi ${t.icon}"></i> ${escapeHtml(t.label)}
              <span class="badge rounded-pill bg-dark bg-opacity-25 tabular-nums">${t.count}</span>
            </button>
          `
          )
          .join('')}
      </div>

      <!-- Lưới Thẻ Vật phẩm -->
      <div class="row g-4 mb-4">
        ${
          visibleRewards.length === 0
            ? `<div class="col-12">${renderEmptyState({ title: 'Chưa có vật phẩm nào trong mục này' })}</div>`
            : visibleRewards
                .map((item) => {
                  const isOwned = ownedSet.has(item.id) || Number(item.cost) === 0;
                  const equipped = isRewardEquipped(currentUser, item);
                  const xpBalance = Number(currentUser.xp || 0);
                  const missingXp = Math.max(0, Number(item.cost) - xpBalance);
                  const canRemove =
                    equipped &&
                    !['frame-default', 'theme-indigo', 'pattern-clean', 'skin-default'].includes(item.id);

                  let actionButtonsHtml = '';
                  if (isOwned) {
                    if (equipped) {
                      actionButtonsHtml = `
                        <button type="button" class="btn btn-success btn-sm flex-grow-1" disabled>
                          <i class="bi bi-check-circle-fill"></i> Đang dùng
                        </button>
                        ${
                          canRemove
                            ? `<button type="button" class="btn btn-outline-neutral btn-sm" data-unequip-reward="${item.id}" title="Tháo gỡ về mặc định">Tháo gỡ</button>`
                            : ''
                        }
                      `;
                    } else {
                      actionButtonsHtml = `
                        <button type="button" class="btn btn-soft-primary btn-sm flex-grow-1" data-equip-reward="${item.id}">
                          <i class="bi bi-magic"></i> Áp dụng ngay
                        </button>
                      `;
                    }
                  } else if (missingXp > 0) {
                    actionButtonsHtml = `
                      <button type="button" class="btn btn-outline-neutral btn-sm flex-grow-1" disabled>
                        <i class="bi bi-lock-fill"></i> Thiếu ${missingXp.toLocaleString('vi-VN')} XP
                      </button>
                      <a href="${earnMoreLink}" class="btn btn-soft-primary btn-sm" title="Làm bài tập & học bài để tích lũy thêm XP">
                        +Kiếm XP
                      </a>
                    `;
                  } else {
                    actionButtonsHtml = `
                      <button type="button" class="btn btn-primary btn-sm flex-grow-1 tabular-nums" data-buy-reward="${item.id}">
                        <i class="bi bi-cart-check-fill"></i> Đổi ngay (${Number(item.cost).toLocaleString('vi-VN')} XP)
                      </button>
                    `;
                  }

                  return `
                    <div class="col-12 col-md-6 col-xl-4">
                      <article class="cl-card ${equipped ? 'border-primary' : ''}">
                        <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                          <span class="cl-badge ${isOwned ? 'cl-badge-completed' : 'cl-badge-primary'}">
                            ${isOwned ? '<i class="bi bi-check2"></i> Đã sở hữu' : escapeHtml(item.badge)}
                          </span>
                          <span class="fw-bold small tabular-nums ${Number(item.cost) === 0 ? 'text-success' : 'text-primary'}">
                            ${Number(item.cost) === 0 ? 'Miễn phí (0 XP)' : `${Number(item.cost).toLocaleString('vi-VN')} XP`}
                          </span>
                        </div>

                        ${renderRewardVisualPreview(currentUser, item)}

                        <h3 class="h6 fw-bold mb-1">${escapeHtml(item.name)}</h3>
                        <p class="text-secondary small flex-grow-1 mb-3">${escapeHtml(item.description)}</p>

                        <div class="d-flex flex-wrap gap-2 pt-2 border-top mt-auto">
                          <button type="button" class="btn btn-outline-neutral btn-sm" data-preview-reward="${item.id}" title="Xem thử trực tiếp 5 giây trên trang">
                            <i class="bi bi-eye"></i> Xem thử 5s
                          </button>
                          ${actionButtonsHtml}
                        </div>
                      </article>
                    </div>
                  `;
                })
                .join('')
        }
      </div>

      <!-- Bảng Lịch sử Giao dịch & Đổi thưởng XP -->
      <div class="cl-card">
        <div class="cl-card-header flex-wrap">
          <div>
            <h2 class="h6 fw-bold mb-0"><i class="bi bi-clock-history text-primary me-1"></i>Lịch sử tích lũy &amp; Đổi thưởng XP</h2>
            <span class="text-secondary cl-caption">Ghi nhận mọi giao dịch cộng XP khi học tập và trừ XP khi mở khóa vật phẩm</span>
          </div>
          <span class="cl-badge cl-badge-accent tabular-nums">${historyList.length} giao dịch</span>
        </div>

        ${
          historyList.length === 0
            ? renderEmptyState({
                icon: 'bi-journal-album',
                title: 'Chưa có lịch sử đổi thưởng mới',
                message: 'Hãy chọn một khung viền hoặc bảng màu yêu thích ở trên để thực hiện giao dịch đổi thưởng đầu tiên!'
              })
            : `
            <div class="table-responsive">
              <table class="table cl-table table-sm">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Nội dung giao dịch</th>
                    <th class="num">Biến động XP</th>
                    <th class="num">Số dư sau GD</th>
                  </tr>
                </thead>
                <tbody>
                  ${historyList
                    .slice()
                    .reverse()
                    .slice(0, 10)
                    .map(
                      (h) => `
                      <tr>
                        <td class="small text-secondary tabular-nums">${formatDate(h.createdAt, true)}</td>
                        <td class="fw-medium small">${escapeHtml(h.title)}</td>
                        <td class="num fw-bold tabular-nums ${Number(h.delta) >= 0 ? 'text-success' : 'text-danger'}">
                          ${Number(h.delta) >= 0 ? `+${Number(h.delta).toLocaleString('vi-VN')}` : Number(h.delta).toLocaleString('vi-VN')} XP
                        </td>
                        <td class="num tabular-nums small">${Number(h.balanceAfter ?? currentUser.xp).toLocaleString('vi-VN')} XP</td>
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
    `;

    bindShopEvents();
  }

  function bindShopEvents() {
    host.querySelectorAll('[data-shop-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.shopTab;
        renderShop();
      };
    });

    document.getElementById('testConfettiDemoBtn')?.addEventListener('click', () => {
      launchFormulaConfetti(true);
    });

    host.querySelectorAll('[data-preview-reward]').forEach((btn) => {
      btn.onclick = () => {
        const reward = rewards.find((r) => r.id === btn.dataset.previewReward);
        if (!reward) return;
        startLiveRewardPreview(reward, 5);
      };
    });

    host.querySelectorAll('[data-equip-reward]').forEach((btn) => {
      btn.onclick = async () => {
        stopLiveRewardPreview();
        const reward = rewards.find((r) => r.id === btn.dataset.equipReward);
        if (!reward) return;
        await withSubmitLock(btn, async () => {
          try {
            const patch = buildEquipPatch(currentUser, reward, false);
            currentUser = await updateCurrentUserProfile(patch);
            if (reward.subtype === 'effect') launchFormulaConfetti(true);
            showToast(`Đã trang bị "${reward.name}" trên toàn hệ thống!`, 'success');
            renderShop();
          } catch (err) {
            showToast(err?.message || 'Không thể trang bị vật phẩm lúc này.', 'danger');
          }
        });
      };
    });

    host.querySelectorAll('[data-unequip-reward]').forEach((btn) => {
      btn.onclick = async () => {
        stopLiveRewardPreview();
        const reward = rewards.find((r) => r.id === btn.dataset.unequipReward);
        if (!reward) return;
        await withSubmitLock(btn, async () => {
          try {
            const patch = buildEquipPatch(currentUser, reward, true);
            currentUser = await updateCurrentUserProfile(patch);
            showToast(`Đã tháo gỡ "${reward.name}" về mặc định.`, 'info');
            renderShop();
          } catch (err) {
            showToast(err?.message || 'Không thể tháo gỡ vật phẩm lúc này.', 'danger');
          }
        });
      };
    });

    host.querySelectorAll('[data-buy-reward]').forEach((btn) => {
      btn.onclick = async () => {
        stopLiveRewardPreview();
        const reward = rewards.find((r) => r.id === btn.dataset.buyReward);
        if (!reward) return;

        const currentXp = Number(currentUser.xp || 0);
        const cost = Number(reward.cost || 0);
        if (currentXp < cost) {
          showToast(`Bạn còn thiếu ${(cost - currentXp).toLocaleString('vi-VN')} XP để đổi vật phẩm này.`, 'warning');
          return;
        }

        const remainingXp = currentXp - cost;
        const { confirmed } = await confirmAction({
          title: 'Xác nhận Đổi thưởng XP',
          message: `Vật phẩm: ${reward.name}\nGiá đổi thưởng: ${cost.toLocaleString('vi-VN')} XP\nSố dư XP còn lại sau khi đổi: ${remainingXp.toLocaleString('vi-VN')} XP\n\nVật phẩm sẽ được mở khóa vĩnh viễn và tự động trang bị ngay.`,
          confirmText: `Đổi ngay (-${cost.toLocaleString('vi-VN')} XP)`,
          variant: 'primary'
        });
        if (!confirmed) return;

        await withSubmitLock(btn, async () => {
          try {
            const nextOwned = Array.from(new Set([...(currentUser.ownedRewards || []), reward.id]));
            const nextHistory = [
              ...(Array.isArray(currentUser.xpHistory) ? currentUser.xpHistory : []),
              {
                id: Date.now(),
                title: `Đổi thưởng: ${reward.name}`,
                delta: -cost,
                balanceAfter: remainingXp,
                type: 'spend',
                createdAt: new Date().toISOString()
              }
            ];

            const equipPatch = buildEquipPatch(currentUser, reward, false);
            currentUser = await updateCurrentUserProfile({
              xp: remainingXp,
              ownedRewards: nextOwned,
              xpHistory: nextHistory,
              ...equipPatch
            });

            await logAudit({
              actorName: currentUser.fullName,
              actorRole: currentUser.role,
              action: `Đổi thưởng XP (-${cost} XP)`,
              target: reward.name
            });

            launchFormulaConfetti(true);
            showToast(`Đổi thưởng thành công "${reward.name}"! Số dư còn ${remainingXp.toLocaleString('vi-VN')} XP.`, 'success');
            renderShop();
          } catch (err) {
            showToast(err?.message || 'Giao dịch đổi thưởng XP gặp sự cố. Vui lòng thử lại.', 'danger');
          }
        });
      };
    });
  }

  renderShop();
}

/* ---------- TỰ ĐỘNG KHỞI ĐỘNG KHI MỞ TRANG xp-shop.html ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  if (document.body.dataset.page !== 'xp-shop') return;
  const session = await enforceRole(['student', 'lecturer', 'admin']);
  if (!session) return;
  await renderAuthenticatedShell('Cửa hàng Đổi thưởng XP');
  initXpShopPage(session);
});
