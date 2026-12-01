/**
 * 骑士玩国 · 电玩城大促交互 H5 渲染引擎
 * 支持：连锁多门店自由切换与按店筛选 + 主会场 + 快捷入口专属大图专区
 */

import {
  THEME_PRESETS,
  SECTION_META,
  matchesStore,
  getStoreScopeBadge,
  getStoreScopeFullText
} from './default-config.js';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getQuickNavSvg(type) {
  switch (type) {
    case 'fire':
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.9 2.3c.2 2.4-1.3 4.3-2.6 5.6-1.5 1.5-2.6 3.1-2.6 5.3 0 2.5 1.9 4.6 4.4 4.8-1-.8-1.4-2.1-.9-3.4.4-1 1.3-1.8 1.9-2.8.8 1.2 1.8 2.1 2.2 3.5.4 1.3.1 2.6-.7 3.6 2.8-.8 4.8-3.4 4.8-6.4 0-3.8-2.6-7.4-6.5-10.2z"/></svg>`;
    case 'star':
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.1 6.7.9-4.9 4.7 1.2 6.6L12 17.1 6.1 20.3l1.2-6.6-4.9-4.7 6.7-.9L12 2z"/></svg>`;
    case 'coin':
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 16.5A6.5 6.5 0 1 1 18.5 12 6.51 6.51 0 0 1 12 18.5zm0-10.8l1.35 2.75 3.03.44-2.19 2.14.52 3.02L12 14.62l-2.71 1.43.52-3.02-2.19-2.14 3.03-.44L12 7.7z"/></svg>`;
    case 'gift':
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 7h-2.18A3 3 0 0 0 15 3c-1.3 0-2.4.84-2.82 2h-.36A3 3 0 0 0 9 3a3 3 0 0 0-2.82 4H4a2 2 0 0 0-2 2v2a1 1 0 0 0 1 1h1v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8h1a1 1 0 0 0 1-1V9a2 2 0 0 0-2-2zM9 5a1 1 0 0 1 1 1v1H9a1 1 0 0 1 0-2zm6 0a1 1 0 1 1 0 2h-1V6a1 1 0 0 1 1-1zm-4 15H6v-8h5v8zm7 0h-5v-8h5v8z"/></svg>`;
    case 'gamepad':
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 7h11a4.5 4.5 0 0 1 4.45 5.18l-.68 4.4A3 3 0 0 1 18.3 19c-1.08 0-2.08-.58-2.62-1.52L14.8 16H9.2l-.88 1.48A3.03 3.03 0 0 1 5.7 19a3 3 0 0 1-2.97-2.42l-.68-4.4A4.5 4.5 0 0 1 6.5 7zm1 3.5V9H6v1.5H4.5V12H6v1.5h1.5V12H9v-1.5H7.5zm9.5 2a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm2-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 10V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4zm-8 5h-2v-2h2v2zm0-4h-2V9h2v2z"/></svg>`;
  }
}

function getDefaultEggSvg() {
  return `<svg width="34" height="34" viewBox="0 0 36 36" fill="none">
    <rect x="6" y="15" width="24" height="15" rx="4" fill="#FFFDF5"/>
    <rect x="4" y="10" width="28" height="6.5" rx="3" fill="#FFF2B2"/>
    <rect x="15.5" y="10" width="5" height="20" fill="#FF4747"/>
    <path d="M18 10C15 10 11 8.5 11 6C11 4.2 12.6 3 14.3 3C16.2 3 17.5 5.2 18 7.5C18.5 5.2 19.8 3 21.7 3C23.4 3 25 4.2 25 6C25 8.5 21 10 18 10Z" fill="#FF4747"/>
  </svg>`;
}

/** 轻量级全屏礼花庆祝动画 */
export function burstConfetti() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'h5-confetti-canvas';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const colors = ['#FF5A2C', '#FFB800', '#1E90FF', '#FF3B7F', '#00D2A0', '#FFE600'];
  const pieces = [];
  const cx = canvas.width / 2;
  const cy = canvas.height * 0.45;

  for (let i = 0; i < 64; i++) {
    const angle = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.4;
    const speed = 4 + Math.random() * 9;
    pieces.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4,
      size: 6 + Math.random() * 6,
      color: colors[i % colors.length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.28,
      alpha: 1
    });
  }

  let frame = 0;
  function tick() {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = 0;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.rot += p.vrot;
      if (frame > 28) p.alpha -= 0.024;
      if (p.alpha > 0) {
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
        ctx.restore();
      }
    }
    if (alive > 0 && frame < 95) {
      requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  }
  requestAnimationFrame(tick);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {
    // fallback
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (_) {
    ok = false;
  }
  ta.remove();
  return ok;
}

let toastTimer = null;
export function showToast(msg) {
  let el = document.querySelector('.h5-toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'h5-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 2400);
}

export class H5Renderer {
  constructor(mountEl, options = {}) {
    this.mountEl = mountEl;
    this.scrollContainer = options.scrollContainer || null;
    this.contained = Boolean(options.contained);
    this.editMode = Boolean(options.editMode);
    this.selectedSectionId = options.selectedSectionId || null;
    this.selectedZoneBlockId = options.selectedZoneBlockId || null;
    this.activeSubpage = options.activeSubpage || null;
    this.activeStoreId = options.activeStoreId || 'all';
    this.onSelectSection = options.onSelectSection || null;
    this.onSelectEgg = options.onSelectEgg || null;
    this.onSubpageChange = options.onSubpageChange || null;
    this.onSelectZoneBlock = options.onSelectZoneBlock || null;
    this.onStoreChange = options.onStoreChange || null;
    this.config = null;

    this._timers = [];
    this._observers = [];
    this._scrollHandler = null;
    this._modalBackdrop = null;
    this._sheetBackdrop = null;
    this._shouldAnimateSubpage = false;
  }

  /** 是否启用多门店模式且配置了分店 */
  _isMultiStore(config) {
    const g = config?.global || {};
    return Boolean(g.multiStoreEnabled && Array.isArray(g.stores) && g.stores.length > 0);
  }

  _getStores(config) {
    return this._isMultiStore(config) ? config.global.stores : [];
  }

  /** 解析并校验当前选中的门店 ID */
  _resolveActiveStoreId(config) {
    const stores = this._getStores(config);
    if (!stores.length) return 'all';
    if (this.activeStoreId && this.activeStoreId !== 'all') {
      if (stores.some((s) => s.id === this.activeStoreId)) return this.activeStoreId;
    }
    return 'all';
  }

  setStore(storeId, { silent = false, toast = false } = {}) {
    this.activeStoreId = storeId || 'all';
    if (this.config) {
      this.render(this.config, { preserveScroll: true });
      if (toast) {
        const stores = this._getStores(this.config);
        const st = stores.find((s) => s.id === this.activeStoreId);
        showToast(st ? `📍 已切换到「${st.name}」，已筛选本店专属活动` : '🌐 已切换为查看全部门店活动');
      }
    }
    if (!silent && this.onStoreChange) {
      this.onStoreChange(this.activeStoreId);
    }
  }

  setEditMode(editMode, selectedSectionId = this.selectedSectionId) {
    this.editMode = Boolean(editMode);
    this.selectedSectionId = selectedSectionId;
    if (this.config) this.render(this.config, { preserveScroll: true });
  }

  setSelectedSection(sectionId) {
    this.selectedSectionId = sectionId;
    this.mountEl.querySelectorAll('.h5-section-wrap').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.sectionId === sectionId);
    });
  }

  setSelectedZoneBlock(blockId) {
    this.selectedZoneBlockId = blockId;
    this.mountEl.querySelectorAll('.h5-sub-zone-block').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.zoneBlockId === blockId);
    });
  }

  openSubpage(secId, itemId, { silent = false } = {}) {
    this.activeSubpage = { secId, itemId };
    this._shouldAnimateSubpage = true;
    if (this.config) {
      this.render(this.config, { preserveScroll: false });
      this._scrollToTop();
    }
    this._shouldAnimateSubpage = false;
    if (!silent && this.onSubpageChange) {
      this.onSubpageChange(this.activeSubpage);
    }
  }

  closeSubpage({ silent = false } = {}) {
    if (!this.activeSubpage) return;
    this.activeSubpage = null;
    if (this.config) {
      this.render(this.config, { preserveScroll: false });
      this._scrollToTop();
    }
    if (!silent && this.onSubpageChange) {
      this.onSubpageChange(null);
    }
  }

  _scrollToTop() {
    if (this.scrollContainer) this.scrollContainer.scrollTo({ top: 0, behavior: 'auto' });
    else window.scrollTo({ top: 0, behavior: 'auto' });
  }

  scrollToSection(sectionId) {
    const target = this.mountEl.querySelector(`[data-section-id="${CSS.escape(sectionId)}"]`);
    if (!target) return;
    const nav = this.mountEl.querySelector('.h5-sticky-nav');
    const offset = nav ? nav.offsetHeight + 8 : 10;

    if (this.scrollContainer) {
      this.scrollContainer.scrollTo({ top: Math.max(0, target.offsetTop - offset), behavior: 'smooth' });
    } else {
      const top = window.scrollY + target.getBoundingClientRect().top - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  scrollToZoneBlock(blockId) {
    const target = this.mountEl.querySelector(`[data-zone-block-id="${CSS.escape(blockId)}"]`);
    if (!target) return;
    const topbar = this.mountEl.querySelector('.h5-sub-sticky');
    const offset = topbar ? topbar.offsetHeight + 8 : 12;
    if (this.scrollContainer) {
      this.scrollContainer.scrollTo({ top: Math.max(0, target.offsetTop - offset), behavior: 'smooth' });
    } else {
      const top = window.scrollY + target.getBoundingClientRect().top - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  destroy() {
    this._timers.forEach((id) => clearInterval(id));
    this._timers = [];
    this._observers.forEach((obs) => obs.disconnect());
    this._observers = [];
    if (this._scrollHandler) {
      const sc = this.scrollContainer || window;
      sc.removeEventListener('scroll', this._scrollHandler);
      this._scrollHandler = null;
    }
  }

  _findActiveSubpageContext(config) {
    if (!this.activeSubpage) return null;
    const sec = (config.sections || []).find((s) => s.id === this.activeSubpage.secId && s.type === 'quicknav');
    const item = sec?.items?.find((it) => it.id === this.activeSubpage.itemId);
    if (!sec || !item || !item.subpage) return null;
    return { sec, item, subpage: item.subpage };
  }

  /** 判断某栏目在当前选中门店下是否可见（顾客端自动过滤空栏目） */
  _isSectionVisibleForStore(sec, activeStoreId, stores) {
    if (!stores.length || activeStoreId === 'all') return true;
    if (!matchesStore(sec, activeStoreId, stores)) return false;
    // 带条目的栏目：如果所有条目都不属于当前门店，顾客端自动隐藏该栏目避免空白
    if (['flash_deals', 'new_arrivals', 'coin_tiers', 'banner'].includes(sec.type) && Array.isArray(sec.items) && sec.items.length > 0) {
      const matched = sec.items.some((it) => matchesStore(it, activeStoreId, stores));
      if (!matched) return false;
    }
    return true;
  }

  _renderStoreBar(config, activeStoreId) {
    const stores = this._getStores(config);
    if (!stores.length) return '';
    return `
      <div class="h5-store-strip" aria-label="按门店筛选">
        <span class="h5-store-strip-label">📍门店</span>
        <button type="button" class="h5-store-pill${activeStoreId === 'all' ? ' is-active' : ''}" data-pick-store-pill="all">全部门店</button>
        ${stores
          .map(
            (st) =>
              `<button type="button" class="h5-store-pill${activeStoreId === st.id ? ' is-active' : ''}" data-pick-store-pill="${escHtml(st.id)}">${escHtml(st.name)}</button>`
          )
          .join('')}
      </div>`;
  }

  _renderStoreTagHtml(entity, activeStoreId, stores) {
    if (!stores.length) return '';
    const badge = getStoreScopeBadge(entity, activeStoreId, stores);
    if (!badge) return '';
    const isExcl = badge === '本店专享';
    return `<span class="h5-store-tag${isExcl ? ' h5-store-tag--exclusive' : ''}">📍 ${escHtml(badge)}</span>`;
  }

  render(config, { preserveScroll = false } = {}) {
    const prevScroll = preserveScroll
      ? (this.scrollContainer ? this.scrollContainer.scrollTop : window.scrollY)
      : 0;

    this.destroy();
    this.config = config;

    const g = config.global || {};
    const theme = THEME_PRESETS[g.themeId] || THEME_PRESETS.carnival;
    const stores = this._getStores(config);
    const activeStoreId = this._resolveActiveStoreId(config);
    this.activeStoreId = activeStoreId;

    const app = document.createElement('div');
    app.className = `h5-app${this.contained ? ' is-contained' : ''}${this.editMode ? ' is-edit-mode' : ''}`;

    Object.entries(theme.vars).forEach(([k, v]) => app.style.setProperty(k, v));
    if (g.customPrimary) {
      app.style.setProperty('--primary', g.customPrimary);
      app.style.setProperty('--primary-grad', `linear-gradient(135deg, ${g.customPrimary} 0%, ${g.customPrimary}dd 100%)`);
    }
    if (g.customBgColor) {
      app.style.setProperty('--bg-page', g.customBgColor);
    }
    if (g.pageBgImage) {
      app.style.backgroundImage = `url("${g.pageBgImage}")`;
    }

    const subCtx = this._findActiveSubpageContext(config);
    if (subCtx) {
      if (!this.contained) {
        const st = stores.find((s) => s.id === activeStoreId);
        document.title = `${subCtx.item.label}${st ? `(${st.name})` : ''} · ${g.brandName || '骑士玩国'}`;
      }
      app.innerHTML = this._renderSubpageView(subCtx, g, activeStoreId, stores);
      this.mountEl.innerHTML = '';
      this.mountEl.appendChild(app);
      this._bindSubpageInteractions(app, subCtx, config, stores);
      this._setupModal();
    } else {
      this.activeSubpage = null;
      if (!this.contained && g.pageTitle) {
        document.title = g.pageTitle;
      }

      // 顶部连锁门店切换条
      if (stores.length) {
        app.insertAdjacentHTML('beforeend', this._renderStoreBar(config, activeStoreId));
      }

      if (g.particlesEnabled && g.particlesStyle !== 'none') {
        app.insertAdjacentHTML('beforeend', this._renderParticles(g.particlesStyle));
      }

      const baseSections = (config.sections || []).filter((s) => s.visible !== false);
      const visibleSections = this.editMode
        ? baseSections
        : baseSections.filter((s) => this._isSectionVisibleForStore(s, activeStoreId, stores));

      const navSections = visibleSections.filter((s) => s.navLabel && s.navLabel.trim());
      const hasHeroFirst = visibleSections[0]?.type === 'hero';
      let stickyInserted = false;

      visibleSections.forEach((sec, idx) => {
        if (g.stickyNavEnabled && navSections.length >= 2 && !stickyInserted) {
          if (!hasHeroFirst || idx === 1) {
            app.insertAdjacentHTML('beforeend', this._renderStickyNav(navSections));
            stickyInserted = true;
          }
        }

        const wrap = document.createElement('div');
        wrap.className = `h5-section-wrap${this.selectedSectionId === sec.id ? ' is-selected' : ''}`;
        wrap.dataset.sectionId = sec.id;
        wrap.dataset.secLabel = SECTION_META[sec.type]?.label || sec.type;
        wrap.innerHTML = this._renderSection(sec, g, activeStoreId, stores);
        app.appendChild(wrap);
      });

      if (g.stickyNavEnabled && navSections.length >= 2 && !stickyInserted) {
        app.insertAdjacentHTML('beforeend', this._renderStickyNav(navSections));
      }

      app.insertAdjacentHTML(
        'beforeend',
        `<div class="h5-footer-brand">✨ ${escHtml(g.brandName || '骑士玩国')} · 连锁亲子电玩大促页 ✨</div>`
      );

      if (g.floatingEgg && g.floatingEgg.enabled) {
        app.insertAdjacentHTML('beforeend', this._renderFloatingEgg(g.floatingEgg));
      }

      this.mountEl.innerHTML = '';
      this.mountEl.appendChild(app);
      this._bindInteractions(app, config, visibleSections, stores);
      this._setupModal();
    }

    if (preserveScroll) {
      requestAnimationFrame(() => {
        if (this.scrollContainer) this.scrollContainer.scrollTop = prevScroll;
        else window.scrollTo(0, prevScroll);
      });
    }
  }

  // ==========================================================================
  // 快捷入口专属「大图专区（二级子页）」渲染与交互
  // ==========================================================================

  _renderSubpageView(subCtx, g, activeStoreId, stores) {
    const { sec, item, subpage } = subCtx;
    const siblingTabs = (sec.items || []).filter((it) => it.actionType === 'subpage' && it.subpage);
    const allBlocks = subpage.blocks || [];

    const tabsHtml =
      siblingTabs.length > 1
        ? `<div class="h5-sub-tabs">
            ${siblingTabs
              .map(
                (sib) =>
                  `<button type="button" class="h5-nav-pill${sib.id === item.id ? ' is-active' : ''}" data-switch-subpage="${escHtml(sib.id)}">${escHtml(sib.label)}</button>`
              )
              .join('')}
          </div>`
        : '';

    const heroPure = Boolean(subpage.heroPureImage);
    const heroHtml = subpage.heroImage
      ? `
        <div class="h5-sub-hero${heroPure ? ' h5-sub-hero--pure' : ''}">
          <img class="h5-sub-hero-img" src="${escHtml(subpage.heroImage)}" alt="${escHtml(subpage.title || item.label)}" />
          ${
            heroPure
              ? ''
              : `
            <div class="h5-sub-hero-overlay">
              ${subpage.badge ? `<span class="h5-sub-hero-badge">${escHtml(subpage.badge)}</span>` : ''}
              ${subpage.title ? `<h1 class="h5-sub-hero-title">${escHtml(subpage.title)}</h1>` : ''}
              ${subpage.subtitle ? `<p class="h5-sub-hero-sub">${escHtml(subpage.subtitle)}</p>` : ''}
            </div>`
          }
        </div>`
      : '';

    const renderedBlocks = [];
    allBlocks.forEach((blk, bIdx) => {
      const blkMatches = matchesStore(blk, activeStoreId, stores);
      const matchedItems = (blk.items || [])
        .map((zItem, origIdx) => ({ zItem, origIdx }))
        .filter(({ zItem }) => matchesStore(zItem, activeStoreId, stores));

      if (!this.editMode && (!blkMatches || (blk.items?.length && matchedItems.length === 0))) {
        return;
      }

      const layoutClass =
        blk.layout === 'double'
          ? 'h5-banner-double'
          : blk.layout === 'collage-3'
          ? 'h5-banner-collage'
          : 'h5-banner-single';
      const pure = Boolean(blk.pureImage);

      const contentHtml =
        !blkMatches || (blk.items?.length && matchedItems.length === 0)
          ? `<div class="h5-store-filtered-hint">📍 此大图区仅限指定门店展示（当前预览门店不可见）</div>`
          : `<div class="${layoutClass}">
              ${matchedItems
                .map(({ zItem, origIdx }) => {
                  const storeTag = this._renderStoreTagHtml(zItem, activeStoreId, stores);
                  return `
                  <div class="h5-banner-tile h5-tap h5-reveal" data-open-sub-item="${bIdx}:${origIdx}">
                    ${
                      zItem.image
                        ? `<img src="${escHtml(zItem.image)}" alt="${escHtml(zItem.title || '专区大图')}" />`
                        : `<div style="height:170px;display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-size:12px;">请在此大区域上传设计师大图</div>`
                    }
                    ${!pure && zItem.badge ? `<span class="h5-ribbon-badge">${escHtml(zItem.badge)}</span>` : ''}
                    ${storeTag}
                    ${
                      !pure && zItem.price
                        ? `<span class="h5-sub-price-pill" style="${storeTag ? 'top:34px;' : ''}">${/^\d+(\.\d+)?$/.test(String(zItem.price).trim()) ? '¥' : ''}${escHtml(zItem.price)}</span>`
                        : ''
                    }
                    ${
                      !pure && (zItem.title || zItem.subtitle)
                        ? `<div class="h5-banner-overlay">
                            ${zItem.title ? `<h4>${escHtml(zItem.title)}</h4>` : ''}
                            ${zItem.subtitle ? `<p>${escHtml(zItem.subtitle)}</p>` : ''}
                          </div>`
                        : ''
                    }
                  </div>`;
                })
                .join('')}
            </div>`;

      const isSel = this.selectedZoneBlockId === blk.id;
      renderedBlocks.push(`
        <div class="h5-sub-zone-block${isSel ? ' is-selected' : ''}" data-zone-block-id="${escHtml(blk.id)}" data-zone-label="${escHtml(blk.title || `大图区 ${bIdx + 1}`)}">
          <section class="h5-block">
            ${this._renderSectionHeader(blk)}
            ${contentHtml}
          </section>
        </div>`);
    });

    const blocksHtml = renderedBlocks.length
      ? renderedBlocks.join('')
      : `<div class="h5-sub-empty">📍 当前门店在本专区暂无专属活动，可切换其他门店或返回主会场看看！</div>`;

    return `
      <div class="h5-subpage${this._shouldAnimateSubpage ? ' is-entering' : ''}">
        <div class="h5-sub-sticky">
          <div class="h5-sub-topbar">
            <button type="button" class="h5-sub-back h5-tap" data-sub-back>‹ 返回主会场</button>
            <div class="h5-sub-topbar-title">${escHtml(item.label || subpage.title || '专属专区')}</div>
            <div class="h5-sub-topbar-spacer"></div>
          </div>
          ${tabsHtml}
        </div>
        ${stores.length ? this._renderStoreBar(this.config, activeStoreId) : ''}
        ${heroHtml}
        <div class="h5-sub-blocks">${blocksHtml}</div>
        <div class="h5-sub-bottom-bar">
          <button type="button" class="h5-sub-return-btn h5-shimmer h5-tap" data-sub-back>← 返回「${escHtml(g.brandName || '骑士玩国')}」大促主会场</button>
        </div>
        <div class="h5-footer-brand">✨ ${escHtml(g.brandName || '骑士玩国')} · ${escHtml(item.label)}专场 ✨</div>
        ${g.floatingEgg && g.floatingEgg.enabled ? this._renderFloatingEgg(g.floatingEgg) : ''}
      </div>`;
  }

  _bindSubpageInteractions(app, subCtx, config, stores) {
    const reveals = app.querySelectorAll('.h5-reveal');
    if (this.editMode || typeof IntersectionObserver === 'undefined') {
      reveals.forEach((el) => el.classList.add('is-visible'));
    } else {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { root: this.scrollContainer, threshold: 0.05 }
      );
      reveals.forEach((el) => obs.observe(el));
      this._observers.push(obs);
    }

    app.querySelectorAll('[data-pick-store-pill]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setStore(el.getAttribute('data-pick-store-pill'), { toast: false });
      });
    });

    app.querySelectorAll('[data-sub-back]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeSubpage();
      });
    });

    app.querySelectorAll('[data-switch-subpage]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextItemId = btn.getAttribute('data-switch-subpage');
        this.openSubpage(subCtx.sec.id, nextItemId);
      });
    });

    if (this.editMode) {
      app.querySelectorAll('.h5-sub-zone-block').forEach((blkEl) => {
        blkEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const bid = blkEl.dataset.zoneBlockId;
          this.setSelectedZoneBlock(bid);
          if (this.onSelectZoneBlock) this.onSelectZoneBlock(bid);
        });
      });
      const eggBtn = app.querySelector('[data-open-egg]');
      if (eggBtn) {
        eggBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.onSelectEgg) this.onSelectEgg();
        });
      }
      return;
    }

    app.querySelectorAll('[data-open-sub-item]').forEach((tile) => {
      tile.addEventListener('click', () => {
        const [bIdx, iIdx] = tile.getAttribute('data-open-sub-item').split(':').map(Number);
        const zItem = subCtx.subpage.blocks?.[bIdx]?.items?.[iIdx];
        if (zItem) {
          this._openItemModal(zItem, { type: 'banner' }, stores);
        }
      });
    });

    const eggBtn = app.querySelector('[data-open-egg]');
    if (eggBtn) {
      eggBtn.addEventListener('click', () => {
        burstConfetti();
        this._openEggModal(config.global?.floatingEgg || {});
      });
    }
  }

  // ==========================================================================
  // 主会场各积木模块渲染
  // ==========================================================================

  _renderParticles(style) {
    const colors = ['#FFE44D', '#FF5A2C', '#38BDF8', '#FF4F8B', '#4ADE80'];
    const items = [];
    for (let i = 0; i < 16; i++) {
      const left = Math.round((i / 16) * 96 + (i % 3) * 1.8);
      const dur = (5.5 + (i % 5) * 1.1).toFixed(1);
      const delay = ((i * 0.55) % 5).toFixed(2);
      const size = 9 + (i % 4) * 3;
      const drift = (i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 10);
      const color = colors[i % colors.length];
      let kind = 'star';
      if (style === 'bubbles') kind = 'bubble';
      else kind = i % 3 === 0 ? 'coin' : i % 3 === 1 ? 'star' : 'confetti';
      items.push(
        `<span class="h5-particle h5-particle--${kind}" style="left:${left}%;--dur:${dur}s;--delay:-${delay}s;--size:${size}px;--drift:${drift}px;--pcolor:${color};"></span>`
      );
    }
    return `<div class="h5-particles" aria-hidden="true">${items.join('')}</div>`;
  }

  _renderStickyNav(navSections) {
    const pills = navSections
      .map(
        (s, i) =>
          `<button type="button" class="h5-nav-pill${i === 0 ? ' is-active' : ''}" data-nav-target="${escHtml(s.id)}">${escHtml(s.navLabel)}</button>`
      )
      .join('');
    return `<nav class="h5-sticky-nav" aria-label="活动楼层导航"><div class="h5-sticky-track">${pills}</div></nav>`;
  }

  _renderSectionHeader(sec, extraRightHtml = '') {
    if (sec.headerImage) {
      return `
        <div class="h5-sec-head-art h5-reveal">
          <img src="${escHtml(sec.headerImage)}" alt="${escHtml(sec.title || '楼层标题')}" />
        </div>`;
    }
    if (!sec.title && !sec.subtitle && !extraRightHtml) return '';
    return `
      <div class="h5-sec-head h5-reveal">
        <div class="h5-sec-title-wrap">
          ${sec.title ? `<h2 class="h5-sec-title"><span class="h5-sec-pill-bar"></span>${escHtml(sec.title)}</h2>` : ''}
          ${sec.subtitle ? `<p class="h5-sec-sub">${escHtml(sec.subtitle)}</p>` : ''}
        </div>
        ${extraRightHtml}
      </div>`;
  }

  _renderCountdownHtml(endIso, label = '', inline = false) {
    return `
      <div class="h5-countdown${inline ? ' h5-countdown--inline' : ''}" data-countdown-end="${escHtml(endIso || '')}">
        ${label ? `<span>${escHtml(label)}</span>` : ''}
        <span class="h5-cd-num" data-cd="d">02</span><span>天</span>
        <span class="h5-cd-num" data-cd="h">12</span><span>:</span>
        <span class="h5-cd-num" data-cd="m">30</span><span>:</span>
        <span class="h5-cd-num" data-cd="s">00</span>
      </div>`;
  }

  _renderSection(sec, g, activeStoreId, stores) {
    if (this.editMode && stores.length && activeStoreId !== 'all' && !matchesStore(sec, activeStoreId, stores)) {
      const scope = getStoreScopeFullText(sec, stores);
      return `<section class="h5-block"><div class="h5-store-filtered-hint">📍「${escHtml(sec.title || sec.navLabel || SECTION_META[sec.type]?.label)}」${escHtml(scope)}（当前预览门店隐藏）</div></section>`;
    }

    switch (sec.type) {
      case 'hero':
        return this._renderHero(sec);
      case 'quicknav':
        return this._renderQuickNav(sec);
      case 'flash_deals':
        return this._renderFlashDeals(sec, activeStoreId, stores);
      case 'new_arrivals':
        return this._renderNewArrivals(sec, activeStoreId, stores);
      case 'coin_tiers':
        return this._renderCoinTiers(sec, activeStoreId, stores);
      case 'banner':
        return this._renderBanner(sec, activeStoreId, stores);
      case 'store_info':
        return this._renderStoreInfo(sec, g, activeStoreId, stores);
      default:
        return '';
    }
  }

  _renderHero(sec) {
    const pure = Boolean(sec.pureImage);
    const tickerList = (sec.tickerItems || []).filter((t) => String(t).trim());
    const tickerHtml =
      sec.showTicker && tickerList.length
        ? `
        <div class="h5-ticker">
          <span class="h5-ticker-tag">实时播报</span>
          <div class="h5-ticker-viewport" data-ticker>
            ${tickerList
              .map((line, i) => `<div class="h5-ticker-item${i === 0 ? ' is-active' : ''}">${escHtml(line)}</div>`)
              .join('')}
          </div>
        </div>`
        : '';

    return `
      <section class="h5-hero${pure ? ' h5-hero--pure' : ''}">
        <div class="h5-hero-media">
          ${sec.image ? `<img class="h5-hero-img" src="${escHtml(sec.image)}" alt="${escHtml(sec.title || '活动主视觉')}" />` : ''}
          ${
            pure
              ? ''
              : `
            <div class="h5-hero-scrim"></div>
            <div class="h5-hero-content">
              <div class="h5-hero-top">
                ${sec.badge ? `<span class="h5-hero-badge"><span class="h5-hero-dot"></span>${escHtml(sec.badge)}</span>` : '<span></span>'}
              </div>
              <div class="h5-hero-bottom">
                ${sec.title ? `<h1 class="h5-hero-title">${escHtml(sec.title)}</h1>` : ''}
                ${sec.subtitle ? `<p class="h5-hero-sub">${escHtml(sec.subtitle)}</p>` : ''}
                <div class="h5-hero-bar">
                  ${sec.showCountdown ? this._renderCountdownHtml(sec.countdownEnd, sec.countdownLabel || '距结束') : ''}
                  ${
                    sec.ctaText
                      ? `<button type="button" class="h5-hero-cta h5-shimmer h5-tap" data-jump-target="${escHtml(sec.ctaTarget || '')}">${escHtml(sec.ctaText)}</button>`
                      : ''
                  }
                </div>
              </div>
            </div>`
          }
          <div class="h5-hero-wave" aria-hidden="true">
            <svg viewBox="0 0 390 20" preserveAspectRatio="none">
              <path d="M0,20 L0,8 Q97.5,0 195,8 T390,8 L390,20 Z" fill="var(--bg-page)"></path>
            </svg>
          </div>
        </div>
      </section>
      ${tickerHtml}`;
  }

  _renderQuickNav(sec) {
    const items = sec.items || [];
    const cols = Math.min(5, Math.max(2, Number(sec.columns) || items.length || 4));
    return `
      <section class="h5-block h5-reveal">
        <div class="h5-quicknav-card" style="--cols:${cols}">
          ${items
            .map((item) => {
              const isSubpage = item.actionType !== 'scroll' && item.subpage;
              return `
            <div class="h5-qn-item h5-tap"
                 ${isSubpage ? `data-open-subpage="${escHtml(sec.id)}:${escHtml(item.id)}"` : `data-jump-target="${escHtml(item.targetSectionId || '')}"`}>
              <div class="h5-qn-icon" style="background:${item.image ? 'transparent' : `linear-gradient(135deg, ${escHtml(item.color || '#FF5A2C')}, ${escHtml(item.color || '#FF5A2C')}cc)`};--icon-shadow:${escHtml(item.color || '#FF5A2C')}66;">
                ${item.image ? `<img src="${escHtml(item.image)}" alt="${escHtml(item.label)}" />` : getQuickNavSvg(item.iconType)}
              </div>
              <span class="h5-qn-label">${escHtml(item.label || '入口')}</span>
              ${item.sub ? `<span class="h5-qn-sub">${escHtml(item.sub)}</span>` : ''}
            </div>`;
            })
            .join('')}
        </div>
      </section>`;
  }

  _renderFlashDeals(sec, activeStoreId, stores) {
    const layoutClass =
      sec.layout === 'list-1'
        ? 'h5-deals-list-1'
        : sec.layout === 'scroll-x'
        ? 'h5-deals-scroll-x'
        : 'h5-deals-grid-2';
    const pure = Boolean(sec.pureImage);
    const cdHtml = sec.showCountdown ? this._renderCountdownHtml(sec.countdownEnd, '', true) : '';

    const matched = (sec.items || [])
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => matchesStore(item, activeStoreId, stores));

    if (matched.length === 0) {
      return `<section class="h5-block">${this._renderSectionHeader(sec, cdHtml)}<div class="h5-store-filtered-hint">📍 当前门店暂无打折商品（可在右侧给商品勾选此门店）</div></section>`;
    }

    const cards = matched
      .map(
        ({ item, origIdx }) => `
        <article class="h5-deal-card h5-tap h5-reveal${pure ? ' h5-card--pure' : ''}" data-open-modal="item" data-sec-id="${escHtml(sec.id)}" data-item-idx="${origIdx}">
          <div class="h5-deal-media">
            ${item.image ? `<img src="${escHtml(item.image)}" alt="${escHtml(item.title)}" loading="lazy" />` : ''}
            ${!pure && item.badge ? `<span class="h5-ribbon-badge">${escHtml(item.badge)}</span>` : ''}
            ${this._renderStoreTagHtml(item, activeStoreId, stores)}
            ${!pure && item.tag ? `<span class="h5-corner-tag">${escHtml(item.tag)}</span>` : ''}
          </div>
          ${
            pure
              ? ''
              : `
            <div class="h5-deal-body">
              <div>
                <h3 class="h5-deal-title">${escHtml(item.title)}</h3>
                ${item.subtitle ? `<p class="h5-deal-sub">${escHtml(item.subtitle)}</p>` : ''}
              </div>
              <div class="h5-deal-foot">
                <div class="h5-price-group">
                  ${item.price ? `<span class="h5-price-now"><small>¥</small>${escHtml(item.price)}</span>` : ''}
                  ${item.originalPrice ? `<span class="h5-price-orig">¥${escHtml(item.originalPrice)}</span>` : ''}
                </div>
                <button type="button" class="h5-btn-mini h5-shimmer">${escHtml(item.buttonText || '看详情')}</button>
              </div>
            </div>`
          }
        </article>`
      )
      .join('');

    return `
      <section class="h5-block">
        ${this._renderSectionHeader(sec, cdHtml)}
        <div class="${layoutClass}">${cards}</div>
      </section>`;
  }

  _renderNewArrivals(sec, activeStoreId, stores) {
    const layout = sec.layout || 'carousel-3d';
    const wrapClass =
      layout === 'grid-2'
        ? 'h5-arrivals-grid-2'
        : layout === 'showcase-wide'
        ? 'h5-arrivals-wide'
        : 'h5-arrivals-carousel';
    const pure = Boolean(sec.pureImage);

    const matched = (sec.items || [])
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => matchesStore(item, activeStoreId, stores));

    if (matched.length === 0) {
      return `<section class="h5-block">${this._renderSectionHeader(sec)}<div class="h5-store-filtered-hint">📍 当前门店暂无上新项目</div></section>`;
    }

    const cards = matched
      .map(
        ({ item, origIdx }) => `
        <article class="h5-arrival-card h5-tap h5-reveal${pure ? ' h5-card--pure' : ''}" data-open-modal="item" data-sec-id="${escHtml(sec.id)}" data-item-idx="${origIdx}">
          <div class="h5-arrival-media">
            ${item.image ? `<img src="${escHtml(item.image)}" alt="${escHtml(item.title)}" loading="lazy" />` : ''}
            ${!pure && item.badge ? `<span class="h5-new-badge h5-shimmer">${escHtml(item.badge)}</span>` : ''}
            ${this._renderStoreTagHtml(item, activeStoreId, stores)}
          </div>
          ${
            pure
              ? ''
              : `
            <div class="h5-arrival-body">
              <div class="h5-arrival-info">
                <h3 class="h5-arrival-title">${escHtml(item.title)}</h3>
                ${item.subtitle ? `<p class="h5-arrival-sub">${escHtml(item.subtitle)}</p>` : ''}
              </div>
              <div class="h5-arrival-meta">
                ${item.tag ? `<span class="h5-arrival-chip">${escHtml(item.tag)}</span>` : ''}
                ${item.price ? `<span style="font-size:12px;font-weight:800;color:var(--price-color);">${escHtml(item.price)}</span>` : ''}
              </div>
            </div>`
          }
        </article>`
      )
      .join('');

    const dots =
      layout === 'carousel-3d' && matched.length > 1
        ? `<div class="h5-carousel-dots" data-dots-for="${escHtml(sec.id)}">${matched
            .map((_, i) => `<span class="h5-carousel-dot${i === 0 ? ' is-active' : ''}"></span>`)
            .join('')}</div>`
        : '';

    return `
      <section class="h5-block">
        ${this._renderSectionHeader(sec)}
        <div class="${wrapClass}" ${layout === 'carousel-3d' ? `data-carousel="${escHtml(sec.id)}"` : ''}>${cards}</div>
        ${dots}
      </section>`;
  }

  _renderCoinTiers(sec, activeStoreId, stores) {
    const pure = Boolean(sec.pureImage);
    const matched = (sec.items || [])
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => matchesStore(item, activeStoreId, stores));

    if (matched.length === 0) {
      return `<section class="h5-block">${this._renderSectionHeader(sec)}<div class="h5-store-filtered-hint">📍 当前门店暂无游戏币套餐</div></section>`;
    }

    const cards = matched
      .map(({ item, origIdx }) => {
        const coins = Number(item.coins) || 0;
        const priceNum = parseFloat(item.price);
        const unit = coins > 0 && !isNaN(priceNum) ? `¥${(priceNum / coins).toFixed(2)}/币` : '';
        const storeBadge = getStoreScopeBadge(item, activeStoreId, stores);
        if (pure && item.image) {
          return `
            <article class="h5-tier-card h5-card--pure h5-tap h5-reveal${item.recommended ? ' is-recommended' : ''}" data-open-modal="item" data-sec-id="${escHtml(sec.id)}" data-item-idx="${origIdx}">
              <img src="${escHtml(item.image)}" alt="${escHtml(item.title)}" />
            </article>`;
        }
        return `
          <article class="h5-tier-card h5-tap h5-reveal${item.recommended ? ' is-recommended' : ''}" data-open-modal="item" data-sec-id="${escHtml(sec.id)}" data-item-idx="${origIdx}">
            ${item.tag ? `<span class="h5-tier-crown">${item.recommended ? '👑 ' : ''}${escHtml(item.tag)}</span>` : ''}
            <div class="h5-tier-name">${escHtml(item.title)}</div>
            <div class="h5-tier-coins">${escHtml(item.coins || 0)}<span>币</span></div>
            ${storeBadge ? `<div class="h5-tier-unit" style="background:#EFF6FF;color:#1D4ED8;">📍 ${escHtml(storeBadge)}</div>` : unit ? `<div class="h5-tier-unit">折合 ${escHtml(unit)}</div>` : ''}
            <div class="h5-tier-price">
              <strong><small style="font-size:12px;">¥</small>${escHtml(item.price)}</strong>
              ${item.originalPrice ? `<s>¥${escHtml(item.originalPrice)}</s>` : ''}
            </div>
            <button type="button" class="h5-tier-btn${item.recommended ? ' h5-shimmer' : ''}">看详情</button>
          </article>`;
      })
      .join('');

    return `
      <section class="h5-block">
        ${this._renderSectionHeader(sec)}
        <div class="h5-tiers-grid" style="grid-template-columns:repeat(${Math.min(3, Math.max(1, matched.length))}, minmax(0,1fr));">
          ${cards}
        </div>
      </section>`;
  }

  _renderBanner(sec, activeStoreId, stores) {
    const layoutClass =
      sec.layout === 'double'
        ? 'h5-banner-double'
        : sec.layout === 'collage-3'
        ? 'h5-banner-collage'
        : 'h5-banner-single';
    const pure = Boolean(sec.pureImage);

    const matched = (sec.items || [])
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => matchesStore(item, activeStoreId, stores));

    if (matched.length === 0) {
      return `<section class="h5-block">${this._renderSectionHeader(sec)}<div class="h5-store-filtered-hint">📍 当前门店暂无海报活动</div></section>`;
    }

    const tiles = matched
      .map(
        ({ item, origIdx }) => `
        <div class="h5-banner-tile h5-tap h5-reveal" data-open-modal="item" data-sec-id="${escHtml(sec.id)}" data-item-idx="${origIdx}">
          ${item.image ? `<img src="${escHtml(item.image)}" alt="${escHtml(item.title || '活动海报')}" loading="lazy" />` : `<div style="height:150px;display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-size:12px;">请上传设计师海报图</div>`}
          ${!pure && item.badge ? `<span class="h5-ribbon-badge">${escHtml(item.badge)}</span>` : ''}
          ${this._renderStoreTagHtml(item, activeStoreId, stores)}
          ${
            !pure && (item.title || item.subtitle)
              ? `
            <div class="h5-banner-overlay">
              ${item.title ? `<h4>${escHtml(item.title)}</h4>` : ''}
              ${item.subtitle ? `<p>${escHtml(item.subtitle)}</p>` : ''}
            </div>`
              : ''
          }
        </div>`
      )
      .join('');

    return `
      <section class="h5-block">
        ${this._renderSectionHeader(sec)}
        <div class="${layoutClass}">${tiles}</div>
      </section>`;
  }

  _renderStoreInfo(sec, g, activeStoreId, stores) {
    // 多门店模式：选中具体门店时自动展示本店地址/营业时间/电话；全部门店时展示全部连锁分店卡片！
    if (stores.length > 0) {
      const current = stores.find((s) => s.id === activeStoreId);
      if (current) {
        return `
          <section class="h5-block h5-reveal">
            <div class="h5-store-card">
              ${sec.image ? `<img class="h5-store-photo" src="${escHtml(sec.image)}" alt="${escHtml(current.name)}" />` : ''}
              <div class="h5-store-body">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                  <h3 class="h5-store-name" style="margin:0;">🕹️ ${escHtml(g.brandName || '骑士玩国')} · ${escHtml(current.name)}</h3>
                  <button type="button" class="h5-store-action" data-quick-pick-store="all">看全部门店</button>
                </div>
                ${
                  current.address
                    ? `<div class="h5-store-row"><span>📍 ${escHtml(current.address)}</span></div>`
                    : ''
                }
                ${current.hours ? `<div class="h5-store-row"><span>⏰ ${escHtml(current.hours)}</span></div>` : ''}
                ${sec.notice ? `<div class="h5-store-notice">${escHtml(sec.notice)}</div>` : ''}
              </div>
            </div>
          </section>`;
      }

      // 全部门店总览模式：列出所有连锁分店，点任意分店立刻切入看本店专属活动！
      return `
        <section class="h5-block h5-reveal">
          <div class="h5-store-card">
            ${sec.image ? `<img class="h5-store-photo" src="${escHtml(sec.image)}" alt="${escHtml(sec.storeName)}" />` : ''}
            <div class="h5-store-body">
              <h3 class="h5-store-name">🕹️ ${escHtml(g.brandName || '骑士玩国')} · 全部连锁门店（${stores.length}家）</h3>
              <div class="h5-chain-list">
                ${stores
                  .map(
                    (st) => `
                  <div class="h5-chain-item">
                    <div class="h5-chain-info">
                      <div class="h5-chain-name">
                        <span>${escHtml(st.name)}</span>
                        ${st.tag ? `<span class="h5-store-subtag">${escHtml(st.tag)}</span>` : ''}
                      </div>
                      <div class="h5-chain-addr">📍 ${escHtml(st.address || '未填写地址')}</div>
                    </div>
                    <button type="button" class="h5-store-action" data-quick-pick-store="${escHtml(st.id)}">看本店</button>
                  </div>`
                  )
                  .join('')}
              </div>
              ${sec.notice ? `<div class="h5-store-notice">${escHtml(sec.notice)}</div>` : ''}
            </div>
          </div>
        </section>`;
    }

    // 单店模式保留原样
    return `
      <section class="h5-block h5-reveal">
        <div class="h5-store-card">
          ${sec.image ? `<img class="h5-store-photo" src="${escHtml(sec.image)}" alt="${escHtml(sec.storeName)}" />` : ''}
          <div class="h5-store-body">
            <h3 class="h5-store-name">🕹️ ${escHtml(sec.storeName || '骑士玩国门店')}</h3>
            ${
              sec.address
                ? `<div class="h5-store-row"><span>📍 ${escHtml(sec.address)}</span></div>`
                : ''
            }
            ${sec.hours ? `<div class="h5-store-row"><span>⏰ ${escHtml(sec.hours)}</span></div>` : ''}
            ${sec.notice ? `<div class="h5-store-notice">${escHtml(sec.notice)}</div>` : ''}
          </div>
        </div>
      </section>`;
  }

  _renderFloatingEgg(egg) {
    return `
      <div class="h5-floating-egg h5-tap" data-open-egg role="button" tabindex="0" aria-label="${escHtml(egg.label || '惊喜彩蛋')}">
        <div class="h5-egg-visual">
          ${egg.image ? `<img src="${escHtml(egg.image)}" alt="福利彩蛋" />` : getDefaultEggSvg()}
        </div>
        ${egg.label ? `<span class="h5-egg-label">${escHtml(egg.label)}</span>` : ''}
      </div>`;
  }

  _bindInteractions(app, config, visibleSections, stores) {
    // 顶部门店切换条（编辑模式与顾客模式均可点开快速切店！）
    app.querySelectorAll('[data-pick-store-pill]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setStore(el.getAttribute('data-pick-store-pill'), { toast: false });
      });
    });

    app.querySelectorAll('[data-quick-pick-store]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const stId = btn.getAttribute('data-quick-pick-store');
        this.setStore(stId, { toast: true });
        this._scrollToTop();
      });
    });

    // 1. 倒计时
    const countdownEls = app.querySelectorAll('[data-countdown-end]');
    const updateCountdowns = () => {
      const now = Date.now();
      countdownEls.forEach((el) => {
        const raw = el.getAttribute('data-countdown-end');
        const target = raw ? new Date(raw).getTime() : NaN;
        let diff = isNaN(target) ? 3 * 86400000 : Math.max(0, target - now);
        const d = Math.floor(diff / 86400000);
        diff %= 86400000;
        const h = Math.floor(diff / 3600000);
        diff %= 3600000;
        const m = Math.floor(diff / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        const dEl = el.querySelector('[data-cd="d"]');
        const hEl = el.querySelector('[data-cd="h"]');
        const mEl = el.querySelector('[data-cd="m"]');
        const sEl = el.querySelector('[data-cd="s"]');
        if (dEl) dEl.textContent = pad(d);
        if (hEl) hEl.textContent = pad(h);
        if (mEl) mEl.textContent = pad(m);
        if (sEl) sEl.textContent = pad(s);
      });
    };
    if (countdownEls.length) {
      updateCountdowns();
      this._timers.push(setInterval(updateCountdowns, 1000));
    }

    // 2. 顶部播报
    app.querySelectorAll('[data-ticker]').forEach((viewport) => {
      const lines = Array.from(viewport.querySelectorAll('.h5-ticker-item'));
      if (lines.length <= 1) return;
      let idx = 0;
      const timer = setInterval(() => {
        const prev = lines[idx];
        idx = (idx + 1) % lines.length;
        const next = lines[idx];
        prev.classList.remove('is-active');
        prev.classList.add('is-leave');
        next.classList.remove('is-leave');
        next.classList.add('is-active');
        setTimeout(() => prev.classList.remove('is-leave'), 480);
      }, 3200);
      this._timers.push(timer);
    });

    // 3. 入场渐显
    const reveals = app.querySelectorAll('.h5-reveal');
    if (this.editMode || typeof IntersectionObserver === 'undefined') {
      reveals.forEach((el) => el.classList.add('is-visible'));
    } else {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { root: this.scrollContainer, threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
      );
      reveals.forEach((el) => obs.observe(el));
      this._observers.push(obs);
    }

    // 4. 上新轮播圆点
    app.querySelectorAll('[data-carousel]').forEach((track) => {
      const secId = track.getAttribute('data-carousel');
      const dotsWrap = app.querySelector(`[data-dots-for="${CSS.escape(secId)}"]`);
      if (!dotsWrap) return;
      const dots = Array.from(dotsWrap.querySelectorAll('.h5-carousel-dot'));
      track.addEventListener(
        'scroll',
        () => {
          const card = track.firstElementChild;
          if (!card) return;
          const step = card.offsetWidth + 12;
          const active = Math.min(dots.length - 1, Math.max(0, Math.round(track.scrollLeft / step)));
          dots.forEach((d, i) => d.classList.toggle('is-active', i === active));
        },
        { passive: true }
      );
    });

    // 5. 吸顶导航联动
    const stickyNav = app.querySelector('.h5-sticky-nav');
    if (stickyNav) {
      const pills = Array.from(stickyNav.querySelectorAll('.h5-nav-pill'));
      pills.forEach((pill) => {
        pill.addEventListener('click', (e) => {
          if (this.editMode) return;
          e.stopPropagation();
          const targetId = pill.getAttribute('data-nav-target');
          pills.forEach((p) => p.classList.toggle('is-active', p === pill));
          this.scrollToSection(targetId);
        });
      });

      const scrollTarget = this.scrollContainer || window;
      this._scrollHandler = () => {
        const scrollTop = this.scrollContainer ? this.scrollContainer.scrollTop : window.scrollY;
        stickyNav.classList.toggle('is-stuck', scrollTop > 180);

        let currentId = pills[0]?.getAttribute('data-nav-target');
        const navOffset = stickyNav.offsetHeight + 48;
        for (const p of pills) {
          const sid = p.getAttribute('data-nav-target');
          const el = app.querySelector(`[data-section-id="${CSS.escape(sid)}"]`);
          if (!el) continue;
          const top = this.scrollContainer ? el.offsetTop - scrollTop : el.getBoundingClientRect().top;
          if (top <= navOffset) currentId = sid;
        }
        pills.forEach((p) => {
          const active = p.getAttribute('data-nav-target') === currentId;
          p.classList.toggle('is-active', active);
          if (active) {
            const track = stickyNav.querySelector('.h5-sticky-track');
            if (track) {
              const targetLeft = p.offsetLeft - (track.clientWidth - p.offsetWidth) / 2;
              track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
            }
          }
        });
      };
      scrollTarget.addEventListener('scroll', this._scrollHandler, { passive: true });
    }

    // 6. 装修点选 vs 顾客交互
    if (this.editMode) {
      app.querySelectorAll('.h5-section-wrap').forEach((wrap) => {
        wrap.addEventListener('click', (e) => {
          if (e.target.closest('[data-pick-store-pill]') || e.target.closest('[data-quick-pick-store]')) return;
          e.preventDefault();
          e.stopPropagation();
          const sid = wrap.dataset.sectionId;
          this.setSelectedSection(sid);
          if (this.onSelectSection) this.onSelectSection(sid);
        });
      });
      app.querySelectorAll('[data-open-subpage]').forEach((tile) => {
        tile.addEventListener('dblclick', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const [secId, itemId] = tile.getAttribute('data-open-subpage').split(':');
          this.openSubpage(secId, itemId);
        });
      });
      const eggBtn = app.querySelector('[data-open-egg]');
      if (eggBtn) {
        eggBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.onSelectEgg) this.onSelectEgg();
        });
      }
      return;
    }

    app.querySelectorAll('[data-open-subpage]').forEach((el) => {
      el.addEventListener('click', () => {
        const [secId, itemId] = el.getAttribute('data-open-subpage').split(':');
        this.openSubpage(secId, itemId);
      });
    });

    app.querySelectorAll('[data-jump-target]').forEach((el) => {
      el.addEventListener('click', () => {
        const targetId = el.getAttribute('data-jump-target');
        if (targetId) {
          this.scrollToSection(targetId);
        } else {
          const firstDeal = visibleSections.find((s) => s.type === 'flash_deals' || s.type === 'new_arrivals');
          if (firstDeal) this.scrollToSection(firstDeal.id);
        }
      });
    });

    app.querySelectorAll('[data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = btn.getAttribute('data-copy-text');
        await copyText(text);
        showToast('📍 门店地址已复制，快打开地图导航吧！');
      });
    });

    app.querySelectorAll('[data-open-modal="item"]').forEach((card) => {
      card.addEventListener('click', () => {
        const secId = card.getAttribute('data-sec-id');
        const idx = Number(card.getAttribute('data-item-idx'));
        const sec = (config.sections || []).find((s) => s.id === secId);
        const item = sec?.items?.[idx];
        if (item) this._openItemModal(item, sec, stores);
      });
    });

    const eggBtn = app.querySelector('[data-open-egg]');
    if (eggBtn) {
      eggBtn.addEventListener('click', () => {
        burstConfetti();
        this._openEggModal(config.global?.floatingEgg || {});
      });
    }
  }

  // ==========================================================================
  // 底部选店抽屉（Bottom Sheet）
  // ==========================================================================

  _setupStoreSheet() {
    let backdrop = document.getElementById('h5StoreSheet');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'h5StoreSheet';
      backdrop.className = 'h5-sheet-backdrop';
      backdrop.innerHTML = `<div class="h5-sheet" role="dialog" aria-modal="true" aria-label="选择门店"></div>`;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('is-open');
      });
      document.body.appendChild(backdrop);
    }
    this._sheetBackdrop = backdrop;
  }

  _openStoreSheet() {
    const backdrop = this._sheetBackdrop;
    if (!backdrop || !this.config) return;
    const stores = this._getStores(this.config);
    if (!stores.length) return;

    const sheet = backdrop.querySelector('.h5-sheet');
    const appEl = this.mountEl.querySelector('.h5-app');
    if (appEl) {
      const cs = getComputedStyle(appEl);
      sheet.style.setProperty('--primary', cs.getPropertyValue('--primary'));
    }

    const active = this.activeStoreId;
    sheet.innerHTML = `
      <div class="h5-sheet-head">
        <h4>📍 请选择你要去的门店</h4>
        <button type="button" class="h5-sheet-close" aria-label="关闭">×</button>
      </div>
      <button type="button" class="h5-sheet-option${active === 'all' ? ' is-active' : ''}" data-choose-store="all">
        <div>
          <div class="h5-sheet-opt-name">🌐 全部门店总览（共 ${stores.length} 家）</div>
          <div class="h5-sheet-opt-sub">查看全城所有分店的打折与上新活动</div>
        </div>
        ${active === 'all' ? '<span class="h5-sheet-check">✓</span>' : ''}
      </button>
      ${stores
        .map(
          (st) => `
        <button type="button" class="h5-sheet-option${active === st.id ? ' is-active' : ''}" data-choose-store="${escHtml(st.id)}">
          <div style="min-width:0;flex:1;">
            <div class="h5-sheet-opt-name">
              <span>${escHtml(st.name)}</span>
              ${st.tag ? `<span class="h5-store-subtag">${escHtml(st.tag)}</span>` : ''}
            </div>
            <div class="h5-sheet-opt-sub">📍 ${escHtml(st.address || '到店享专属优惠')}${st.hours ? ` · ⏰ ${escHtml(st.hours)}` : ''}</div>
          </div>
          ${active === st.id ? '<span class="h5-sheet-check">✓</span>' : ''}
        </button>`
        )
        .join('')}`;

    sheet.querySelector('.h5-sheet-close')?.addEventListener('click', () => backdrop.classList.remove('is-open'));
    sheet.querySelectorAll('[data-choose-store]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-choose-store');
        backdrop.classList.remove('is-open');
        this.setStore(chosen, { toast: true });
      });
    });

    backdrop.classList.add('is-open');
  }

  // ==========================================================================
  // 详情弹窗与彩蛋弹窗
  // ==========================================================================

  _setupModal() {
    let backdrop = document.getElementById('h5SharedModal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'h5SharedModal';
      backdrop.className = 'h5-modal-backdrop';
      backdrop.innerHTML = `<div class="h5-modal-card" role="dialog" aria-modal="true"></div>`;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('is-open');
      });
      document.body.appendChild(backdrop);
    }
    this._modalBackdrop = backdrop;
  }

  _openItemModal(item, sec, stores = []) {
    const backdrop = this._modalBackdrop;
    if (!backdrop) return;
    const card = backdrop.querySelector('.h5-modal-card');
    const poster = item.detailImage || item.image;
    const isCoinTier = sec.type === 'coin_tiers';
    const priceLabel = isCoinTier
      ? `<strong><small style="font-size:15px;">¥</small>${escHtml(item.price)}</strong><span style="font-size:13px;font-weight:800;color:var(--primary);">/ ${escHtml(item.coins)} 枚游戏币</span>`
      : item.price
      ? `<strong>${/^\d+(\.\d+)?$/.test(String(item.price).trim()) ? '<small style="font-size:15px;">¥</small>' : ''}${escHtml(item.price)}</strong>`
      : '';
    const storeScopeText = getStoreScopeFullText(item, stores);

    card.innerHTML = `
      <button type="button" class="h5-modal-close" aria-label="关闭">×</button>
      ${poster ? `<div class="h5-modal-media"><img src="${escHtml(poster)}" alt="${escHtml(item.title)}" /></div>` : ''}
      <div class="h5-modal-body">
        <div class="h5-modal-badge-row">
          ${item.badge ? `<span class="h5-modal-pill">${escHtml(item.badge)}</span>` : ''}
          ${item.tag ? `<span class="h5-modal-pill h5-modal-pill--soft">${escHtml(item.tag)}</span>` : ''}
        </div>
        <h3 class="h5-modal-title">${escHtml(item.title || '门店特惠活动')}</h3>
        ${item.subtitle ? `<p class="h5-modal-sub">${escHtml(item.subtitle)}</p>` : ''}
        ${storeScopeText ? `<div class="h5-modal-store-bar">📍 适用门店：${escHtml(storeScopeText)}</div>` : ''}
        ${
          priceLabel
            ? `<div class="h5-modal-price-box">
                ${priceLabel}
                ${item.originalPrice ? `<s>原价 ¥${escHtml(item.originalPrice)}</s>` : ''}
              </div>`
            : ''
        }
        ${item.rules ? `<div class="h5-modal-rules" style="margin-bottom:12px;"><strong>活动说明：</strong><br>${escHtml(item.rules)}</div>` : ''}
        <button type="button" class="h5-sub-return-btn h5-shimmer h5-tap" data-modal-demo-cta>✨ 立即领取 / 体验互动</button>
      </div>`;

    card.querySelector('.h5-modal-close')?.addEventListener('click', () => backdrop.classList.remove('is-open'));
    card.querySelector('[data-modal-demo-cta]')?.addEventListener('click', () => {
      burstConfetti();
      backdrop.classList.remove('is-open');
      showToast(`🎉 已体验「${item.title || '该活动'}」互动效果！`);
    });

    const appEl = this.mountEl.querySelector('.h5-app');
    if (appEl) {
      const cs = getComputedStyle(appEl);
      ['--bg-card', '--bg-soft', '--primary', '--primary-grad', '--text-main', '--text-sub', '--text-muted', '--price-color'].forEach((v) => {
        card.style.setProperty(v, cs.getPropertyValue(v));
      });
    }
    backdrop.classList.add('is-open');
  }

  _openEggModal(egg) {
    const backdrop = this._modalBackdrop;
    if (!backdrop) return;
    const card = backdrop.querySelector('.h5-modal-card');
    card.innerHTML = `
      <button type="button" class="h5-modal-close" aria-label="关闭">×</button>
      ${egg.posterImage ? `<div class="h5-modal-media"><img src="${escHtml(egg.posterImage)}" alt="惊喜海报" /></div>` : ''}
      <div class="h5-modal-body" style="text-align:center;">
        <div style="font-size:34px;margin-bottom:4px;">🎉</div>
        <h3 class="h5-modal-title">${escHtml(egg.modalTitle || '到店惊喜彩蛋')}</h3>
        ${egg.modalSubtitle ? `<p class="h5-modal-sub">${escHtml(egg.modalSubtitle)}</p>` : ''}
        ${
          egg.highlightText
            ? `<div style="padding:10px 14px;border-radius:14px;background:var(--primary-grad);color:#fff;font-size:16px;font-weight:900;margin-bottom:12px;">${escHtml(egg.highlightText)}</div>`
            : ''
        }
        ${egg.rules ? `<div class="h5-modal-rules" style="text-align:left;margin-bottom:12px;">${escHtml(egg.rules)}</div>` : ''}
        <button type="button" class="h5-sub-return-btn h5-shimmer h5-tap" data-modal-egg-cta>🎁 开心收下福利</button>
      </div>`;

    card.querySelector('.h5-modal-close')?.addEventListener('click', () => backdrop.classList.remove('is-open'));
    card.querySelector('[data-modal-egg-cta]')?.addEventListener('click', () => {
      burstConfetti();
      backdrop.classList.remove('is-open');
      showToast('🎁 惊喜彩蛋互动演示已触发！');
    });

    const appEl = this.mountEl.querySelector('.h5-app');
    if (appEl) {
      const cs = getComputedStyle(appEl);
      ['--bg-card', '--bg-soft', '--primary', '--primary-grad', '--text-main', '--text-sub', '--text-muted', '--price-color'].forEach((v) => {
        card.style.setProperty(v, cs.getPropertyValue(v));
      });
    }
    backdrop.classList.add('is-open');
  }
}
