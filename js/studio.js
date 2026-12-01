/**
 * 骑士玩国 · 极简清爽版 H5 换图装修台逻辑
 * 支持：连锁多门店管理 + 按门店勾选活动商品 + 快捷入口专属大图专区 + 高频换图优先
 */

import {
  THEME_PRESETS,
  SECTION_META,
  DESIGNER_SPECS,
  createSectionTemplate,
  createSubpageTemplate,
  createZoneBlock,
  createDefaultStores,
  getValidStoreIds,
  migrateConfig,
  uid
} from './default-config.js';
import {
  loadConfig,
  saveConfig,
  resetConfig,
  cloneConfig,
  readImageFile,
  downloadConfigJson
} from './store.js';
import { H5Renderer, showToast } from './renderer.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SHORT_NAMES = {
  hero: '顶部大促头图',
  quicknav: '快捷入口',
  flash_deals: '产品促销',
  new_arrivals: '门店上新',
  banner: '自由大图海报',
  store_info: '门店信息底栏'
};

// 核心状态
let config = null;
let selectedTarget = { kind: 'section', id: null };
let previewMode = 'edit'; // 'edit' | 'interact'
let previewStoreId = 'all';
let undoStack = [];
let redoStack = [];
let expandedItems = new Set();
let expandedStores = new Set();
let saveDebounce = null;
let textHistoryDebounce = null;
let dragSectionId = null;

// DOM 引用
const phoneScroll = document.getElementById('phoneScroll');
const phoneMount = document.getElementById('phoneMount');
const wxNavTitle = document.getElementById('wxNavTitle');
const stageHint = document.getElementById('stageHint');
const saveStatus = document.getElementById('saveStatus');
const layerListEl = document.getElementById('layerList');
const addSectionGridEl = document.getElementById('addSectionGrid');
const addPopoverEl = document.getElementById('addSectionPopover');
const storesInspectorEl = document.getElementById('storesInspector');
const themeInspectorEl = document.getElementById('themeInspector');
const rightInspectorEl = document.getElementById('rightInspector');
const btnSelectEgg = document.getElementById('btnSelectEgg');
const toggleEggQuick = document.getElementById('toggleEggQuick');
const btnUndo = document.getElementById('btnUndo');
const btnRedo = document.getElementById('btnRedo');

const renderer = new H5Renderer(phoneMount, {
  scrollContainer: phoneScroll,
  contained: true,
  editMode: true,
  activeStoreId: 'all',
  onSelectSection: (secId) => selectSection(secId, { scrollPhone: false }),
  onSelectEgg: () => selectEgg(),
  onStoreChange: (storeId) => {
    previewStoreId = storeId || 'all';
    renderPreviewStoreSelect();
    updateStageHint();
  },
  onSubpageChange: (subRef) => {
    if (subRef) {
      const subCtx = findSubpageContext(subRef.secId, subRef.itemId);
      const firstBlockId = subCtx?.subpage?.blocks?.[0]?.id || null;
      selectedTarget = { kind: 'subpage', secId: subRef.secId, itemId: subRef.itemId, blockId: firstBlockId };
      if (firstBlockId) expandedItems.add(firstBlockId);
      wxNavTitle.textContent = subCtx
        ? `${subCtx.item.label} · ${config.global?.brandName || '骑士玩国'}`
        : config.global?.pageTitle || '骑士玩国';
    } else if (selectedTarget.kind === 'subpage') {
      selectedTarget = { kind: 'section', id: selectedTarget.secId };
      wxNavTitle.textContent = config.global?.pageTitle || '骑士玩国';
    }
    updateStageHint();
    renderLayerList();
    renderRightInspector();
  },
  onSelectZoneBlock: (blockId) => {
    if (selectedTarget.kind === 'subpage') {
      selectedTarget.blockId = blockId;
      expandedItems.add(blockId);
      renderRightInspector();
      rightInspectorEl
        .querySelector(`[data-zone-card-id="${CSS.escape(blockId)}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
});

// ============================================================================
// 状态管理与保存
// ============================================================================

function getActiveStores() {
  if (!config?.global?.multiStoreEnabled) return [];
  return Array.isArray(config.global.stores) ? config.global.stores : [];
}

function findSubpageContext(secId, itemId) {
  const sec = (config?.sections || []).find((s) => s.id === secId && s.type === 'quicknav');
  const item = sec?.items?.find((it) => it.id === itemId);
  if (!sec || !item) return null;
  if (!item.subpage) item.subpage = createSubpageTemplate(item.label || '专属专区');
  return { sec, item, subpage: item.subpage };
}

function pushUndoSnapshot(snapshot) {
  undoStack.push(cloneConfig(snapshot));
  if (undoStack.length > 30) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  btnUndo.disabled = undoStack.length === 0;
  btnRedo.disabled = redoStack.length === 0;
}

function scheduleSave() {
  saveStatus.textContent = '保存中...';
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(async () => {
    await saveConfig(config);
    saveStatus.textContent = '已自动保存';
  }, 160);
}

function commitChange(
  mutator,
  { reRenderInspector = true, reRenderLayers = true, reRenderTheme = false, reRenderStores = false } = {}
) {
  pushUndoSnapshot(config);
  mutator(config);
  renderPreviewStoreSelect();
  renderPhone({ preserveScroll: true });
  if (reRenderLayers) renderLayerList();
  if (reRenderStores) renderStoresInspector();
  if (reRenderTheme) renderThemeInspector();
  if (reRenderInspector) renderRightInspector();
  scheduleSave();
}

function commitTextInput(mutator, { syncLayers = false, syncStoreSelect = false } = {}) {
  if (!textHistoryDebounce) pushUndoSnapshot(config);
  clearTimeout(textHistoryDebounce);
  textHistoryDebounce = setTimeout(() => (textHistoryDebounce = null), 700);
  mutator(config);
  if (syncStoreSelect) renderPreviewStoreSelect();
  renderPhone({ preserveScroll: true });
  if (syncLayers) renderLayerList();
  scheduleSave();
}

function renderPreviewStoreSelect() {
  const stores = getActiveStores();
  if (!stores.length) {
    previewStoreId = 'all';
    return;
  }
  if (previewStoreId !== 'all' && !stores.some((s) => s.id === previewStoreId)) {
    previewStoreId = 'all';
  }
}

function updateStageHint() {
  const stores = getActiveStores();
  const activeSt = stores.find((s) => s.id === previewStoreId);
  const storePrefix = activeSt ? `正在按「${activeSt.name}」预览 · ` : '';
  if (selectedTarget.kind === 'subpage') {
    const ctx = findSubpageContext(selectedTarget.secId, selectedTarget.itemId);
    stageHint.textContent = `${storePrefix}编辑「${ctx?.item?.label || '专属专区'}」大图区 · 右侧可直接加区、换图或指定门店`;
    return;
  }
  stageHint.textContent =
    previewMode === 'edit'
      ? `${storePrefix}点手机里任意板块即可在右侧换图 · 顶部可切换不同门店预览`
      : `${storePrefix}真机体验模式：点击顶部门店条可体验顾客切店效果`;
}

function renderPhone({ preserveScroll = true } = {}) {
  renderer.activeStoreId = previewStoreId;
  if (selectedTarget.kind === 'subpage') {
    const ctx = findSubpageContext(selectedTarget.secId, selectedTarget.itemId);
    wxNavTitle.textContent = ctx ? `${ctx.item.label} · ${config.global?.brandName || '骑士玩国'}` : config.global?.pageTitle;
    renderer.activeSubpage = ctx ? { secId: selectedTarget.secId, itemId: selectedTarget.itemId } : null;
    renderer.selectedZoneBlockId = selectedTarget.blockId || null;
  } else {
    wxNavTitle.textContent = config.global?.pageTitle || '骑士玩国';
    renderer.activeSubpage = null;
    renderer.selectedSectionId = selectedTarget.kind === 'section' ? selectedTarget.id : null;
  }
  renderer.editMode = previewMode === 'edit';
  renderer.render(config, { preserveScroll });
}

function selectSection(secId, { scrollPhone = true } = {}) {
  const wasSubpage = selectedTarget.kind === 'subpage';
  selectedTarget = { kind: 'section', id: secId };
  if (wasSubpage) {
    renderer.activeSubpage = null;
    renderPhone({ preserveScroll: false });
  } else {
    renderer.setSelectedSection(secId);
  }
  updateStageHint();
  renderLayerList();
  renderRightInspector();
  if (scrollPhone) requestAnimationFrame(() => renderer.scrollToSection(secId));
}

function openSubpageEditor(secId, itemId) {
  const ctx = findSubpageContext(secId, itemId);
  if (!ctx) return;
  const firstBlockId = ctx.subpage.blocks?.[0]?.id || null;
  selectedTarget = { kind: 'subpage', secId, itemId, blockId: firstBlockId };
  if (firstBlockId) expandedItems.add(firstBlockId);
  renderer.activeSubpage = { secId, itemId };
  renderer.selectedZoneBlockId = firstBlockId;
  renderPhone({ preserveScroll: false });
  phoneScroll.scrollTo({ top: 0, behavior: 'auto' });
  updateStageHint();
  renderLayerList();
  renderRightInspector();
}

function selectEgg() {
  selectedTarget = { kind: 'egg' };
  renderer.setSelectedSection(null);
  updateStageHint();
  renderLayerList();
  renderRightInspector();
}

function getSelectedSection() {
  if (selectedTarget.kind !== 'section') return null;
  return (config.sections || []).find((s) => s.id === selectedTarget.id) || null;
}

// ============================================================================
// 通用极简「适用门店一键勾选」胶囊行（默认全部门店，点分店即限定）
// ============================================================================

function mountStoreScopePicker(container, { storeIds, onChange, label = '适用门店' }) {
  const stores = getActiveStores();
  if (!stores.length) {
    container.innerHTML = '';
    return;
  }
  const current = getValidStoreIds({ storeIds }, stores);
  const isAll = current.length === 0 || current.length >= stores.length;

  container.innerHTML = `
    <div class="st-field">
      <label class="st-label">
        <span>📍 ${esc(label)}</span>
        <span style="font-size:10.5px;color:#94A3B8;">${isAll ? '所有门店可见' : `仅选中 ${current.length} 家店可见`}</span>
      </label>
      <div class="st-store-chips">
        <button type="button" class="st-store-chip${isAll ? ' is-active' : ''}" data-pick-store="all">全部门店</button>
        ${stores
          .map(
            (st) =>
              `<button type="button" class="st-store-chip${!isAll && current.includes(st.id) ? ' is-active' : ''}" data-pick-store="${esc(st.id)}">${esc(st.name)}</button>`
          )
          .join('')}
      </div>
    </div>`;

  container.querySelectorAll('[data-pick-store]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pickStore;
      if (id === 'all') {
        onChange([]);
        return;
      }
      const next = isAll ? [id] : current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      // 全部取消或全部选满时，自动归位为“全部门店通用”
      if (next.length === 0 || next.length >= stores.length) {
        onChange([]);
      } else {
        onChange(next);
      }
    });
  });
}

// ============================================================================
// 左侧 Tab 1：内容目录树
// ============================================================================

function renderLayerList() {
  const sections = config.sections || [];
  toggleEggQuick.checked = Boolean(config.global?.floatingEgg?.enabled);
  btnSelectEgg.classList.toggle('is-selected', selectedTarget.kind === 'egg');

  layerListEl.innerHTML = sections
    .map((sec, idx) => {
      const meta = SECTION_META[sec.type] || { icon: '📦' };
      const label = sec.navLabel || SHORT_NAMES[sec.type] || sec.title || '栏目';
      const selected = selectedTarget.kind === 'section' && selectedTarget.id === sec.id;
      const hidden = sec.visible === false;

      let subTreeHtml = '';
      if (sec.type === 'quicknav' && Array.isArray(sec.items)) {
        const subItems = sec.items.filter((it) => it.actionType !== 'scroll');
        if (subItems.length) {
          subTreeHtml = `
            <div class="st-subpage-tree">
              ${subItems
                .map((it) => {
                  const isAct =
                    selectedTarget.kind === 'subpage' &&
                    selectedTarget.secId === sec.id &&
                    selectedTarget.itemId === it.id;
                  const count = it.subpage?.blocks?.length || 0;
                  return `
                    <button type="button" class="st-subpage-pill${isAct ? ' is-active' : ''}" data-open-sub-edit="${esc(sec.id)}:${esc(it.id)}">
                      <span>🖼️ ${esc(it.label || '入口')}专区</span>
                      <span class="st-subpage-pill-count">${count}区</span>
                    </button>`;
                })
                .join('')}
            </div>`;
        }
      }

      return `
        <div class="st-layer-item${selected ? ' is-selected' : ''}${hidden ? ' is-hidden' : ''}"
             draggable="true" data-layer-id="${esc(sec.id)}" data-idx="${idx}">
          <div class="st-layer-main">
            <span class="st-layer-icon">${meta.icon}</span>
            <span class="st-layer-name">${esc(label)}</span>
          </div>
          <div class="st-layer-ops">
            <button type="button" class="st-icon-btn" data-op="up" title="上移" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="st-icon-btn" data-op="down" title="下移" ${idx === sections.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="st-icon-btn" data-op="toggle" title="${hidden ? '显示' : '隐藏'}">${hidden ? '🙈' : '👁'}</button>
            <button type="button" class="st-icon-btn st-icon-btn--danger" data-op="del" title="删除">✕</button>
          </div>
        </div>
        ${subTreeHtml}`;
    })
    .join('');

  layerListEl.querySelectorAll('[data-open-sub-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [secId, itemId] = btn.dataset.openSubEdit.split(':');
      openSubpageEditor(secId, itemId);
    });
  });

  layerListEl.querySelectorAll('.st-layer-item').forEach((el) => {
    const sid = el.dataset.layerId;
    const idx = Number(el.dataset.idx);

    el.addEventListener('click', (e) => {
      if (e.target.closest('.st-icon-btn')) return;
      selectSection(sid, { scrollPhone: true });
    });

    el.querySelectorAll('.st-icon-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const op = btn.dataset.op;
        if (op === 'up' && idx > 0) {
          commitChange((cfg) => {
            const [m] = cfg.sections.splice(idx, 1);
            cfg.sections.splice(idx - 1, 0, m);
          });
        } else if (op === 'down' && idx < config.sections.length - 1) {
          commitChange((cfg) => {
            const [m] = cfg.sections.splice(idx, 1);
            cfg.sections.splice(idx + 1, 0, m);
          });
        } else if (op === 'toggle') {
          commitChange((cfg) => (cfg.sections[idx].visible = cfg.sections[idx].visible === false));
        } else if (op === 'del') {
          if (config.sections.length <= 1) {
            showToast('至少保留 1 个栏目');
            return;
          }
          commitChange((cfg) => {
            cfg.sections.splice(idx, 1);
            if (selectedTarget.id === sid || selectedTarget.secId === sid) {
              selectedTarget = { kind: 'section', id: cfg.sections[Math.max(0, idx - 1)]?.id || null };
            }
          });
          showToast('已删除栏目（可点顶部撤销）');
        }
      });
    });

    el.addEventListener('dragstart', (e) => {
      dragSectionId = sid;
      el.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    el.addEventListener('dragend', () => {
      dragSectionId = null;
      layerListEl.querySelectorAll('.st-layer-item').forEach((n) => n.classList.remove('is-dragging', 'is-drag-over'));
    });
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragSectionId && dragSectionId !== sid) el.classList.add('is-drag-over');
    });
    el.addEventListener('dragleave', () => el.classList.remove('is-drag-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('is-drag-over');
      if (!dragSectionId || dragSectionId === sid) return;
      commitChange((cfg) => {
        const from = cfg.sections.findIndex((s) => s.id === dragSectionId);
        const to = cfg.sections.findIndex((s) => s.id === sid);
        if (from === -1 || to === -1) return;
        const [moved] = cfg.sections.splice(from, 1);
        cfg.sections.splice(to, 0, moved);
      });
    });
  });
}

function renderAddSectionButtons() {
  const orderedTypes = ['banner', 'flash_deals', 'new_arrivals', 'quicknav', 'hero', 'store_info'];
  addSectionGridEl.innerHTML = orderedTypes
    .map((type) => {
      const meta = SECTION_META[type];
      return `
        <button type="button" class="st-add-btn" data-add-type="${esc(type)}">
          <strong>${meta.icon} ${esc(SHORT_NAMES[type])}</strong>
          <span>+ 添加</span>
        </button>`;
    })
    .join('');

  addSectionGridEl.querySelectorAll('[data-add-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.addType;
      const newSec = createSectionTemplate(type);
      addPopoverEl.classList.remove('is-open');
      commitChange((cfg) => {
        const lastIdx = cfg.sections.length - 1;
        if (type !== 'store_info' && cfg.sections[lastIdx]?.type === 'store_info') {
          cfg.sections.splice(lastIdx, 0, newSec);
        } else {
          cfg.sections.push(newSec);
        }
        selectedTarget = { kind: 'section', id: newSec.id };
      });
      updateStageHint();
      requestAnimationFrame(() => renderer.scrollToSection(newSec.id));
      showToast(`已添加「${SHORT_NAMES[type]}」`);
    });
  });
}

// ============================================================================
// 左侧 Tab 2：连锁门店管理（极简增删 + 一键预览本店 + 一键复制分店专属链接）
// ============================================================================

function renderStoresInspector() {
  const g = config.global;
  const enabled = Boolean(g.multiStoreEnabled);
  const stores = Array.isArray(g.stores) ? g.stores : [];

  storesInspectorEl.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="st-card st-card--highlight">
        <div class="st-switch-row">
          <div>
            <div style="font-weight:700;font-size:12.5px;color:#1E3A8A;">给商品标注所属门店</div>
            <div class="st-switch-desc">统一只发 1 个链接，配图时勾选门店即可</div>
          </div>
          <label class="st-mini-switch">
            <input type="checkbox" id="toggleMultiStore" ${enabled ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
      </div>

      ${
        enabled
          ? `
        <div id="storesCardStack" style="display:flex;flex-direction:column;gap:8px;"></div>
        <button type="button" class="st-add-trigger" id="btnAddStore">+ 新增一家分店</button>
        <div style="font-size:11px;color:#64748B;line-height:1.5;padding:0 2px;">
          💡 只需维护这 1 个活动页链接：在右侧配置商品图或海报图时点选对应门店，顾客打开后就能按门店清晰查看。
        </div>`
          : `<div style="font-size:12px;color:#64748B;text-align:center;padding:18px 8px;">已关闭多门店标签，所有商品默认全店通用</div>`
      }
    </div>`;

  storesInspectorEl.querySelector('#toggleMultiStore').addEventListener('change', (e) => {
    commitChange(
      (cfg) => {
        cfg.global.multiStoreEnabled = e.target.checked;
        if (e.target.checked && (!Array.isArray(cfg.global.stores) || cfg.global.stores.length === 0)) {
          cfg.global.stores = createDefaultStores();
        }
      },
      { reRenderStores: true, reRenderInspector: true }
    );
  });

  if (!enabled) return;

  const stack = storesInspectorEl.querySelector('#storesCardStack');
  if (stores.length && !stores.some((s) => expandedStores.has(s.id))) {
    expandedStores.add(stores[0].id);
  }

  stores.forEach((st, idx) => {
    const isOpen = expandedStores.has(st.id);
    const isPreviewing = previewStoreId === st.id;
    const card = document.createElement('div');
    card.className = `st-store-mgr-card${isOpen ? '' : ' is-collapsed'}`;
    card.innerHTML = `
      <div class="st-store-mgr-head">
        <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
          <span>📍</span>
          <strong class="st-item-title">${esc(st.name || '未命名门店')}</strong>
        </div>
        <span style="font-size:10.5px;color:${isPreviewing ? '#2563EB' : '#94A3B8'};font-weight:700;">${isPreviewing ? '预览中' : '展开'}</span>
      </div>
      <div class="st-store-mgr-body">
        <div class="st-field-row">
          <div class="st-field"><label class="st-label">门店名称</label><input class="st-input" data-sk="name" value="${esc(st.name)}" /></div>
          <div class="st-field"><label class="st-label">标签（选填）</label><input class="st-input" data-sk="tag" value="${esc(st.tag || '')}" placeholder="如：旗舰店" /></div>
        </div>
        <div class="st-field"><label class="st-label">详细地址</label><input class="st-input" data-sk="address" value="${esc(st.address || '')}" /></div>
        <div class="st-field"><label class="st-label">营业时间</label><input class="st-input" data-sk="hours" value="${esc(st.hours || '')}" /></div>
        <div class="st-store-mgr-actions">
          ${
            stores.length > 1
              ? `<button type="button" class="st-link-toggle" style="color:#DC2626;" data-del-store>删除这家门店</button>`
              : '<span style="font-size:11px;color:#94A3B8;">至少保留 1 家门店</span>'
          }
        </div>
      </div>`;

    card.querySelector('.st-store-mgr-head').addEventListener('click', () => {
      if (expandedStores.has(st.id)) expandedStores.delete(st.id);
      else expandedStores.add(st.id);
      card.classList.toggle('is-collapsed');
    });

    card.querySelectorAll('[data-sk]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const k = inp.dataset.sk;
        commitTextInput(
          (cfg) => {
            if (cfg.global.stores?.[idx]) cfg.global.stores[idx][k] = e.target.value;
          },
          { syncStoreSelect: k === 'name' }
        );
        if (k === 'name') {
          card.querySelector('.st-item-title').textContent = e.target.value || '未命名门店';
        }
      });
    });

    card.querySelector('[data-del-store]')?.addEventListener('click', () => {
      if (!confirm(`确定删除「${st.name}」吗？`)) return;
      commitChange(
        (cfg) => {
          cfg.global.stores.splice(idx, 1);
        },
        { reRenderStores: true, reRenderInspector: true }
      );
      showToast('已删除门店');
    });

    stack.appendChild(card);
  });

  storesInspectorEl.querySelector('#btnAddStore').addEventListener('click', () => {
    const fresh = {
      id: uid('st'),
      name: `新分店 ${stores.length + 1}`,
      tag: '新店',
      address: '请填写新分店商场与楼层地址',
      hours: '每日 10:00 - 22:00',
      phone: '400-888-0618'
    };
    expandedStores.add(fresh.id);
    commitChange(
      (cfg) => {
        cfg.global.stores = cfg.global.stores || [];
        cfg.global.stores.push(fresh);
      },
      { reRenderStores: true, reRenderInspector: true }
    );
    showToast('已新增一家门店');
  });
}

// ============================================================================
// 左侧 Tab 3：简洁换肤与动效面板
// ============================================================================

function renderThemeInspector() {
  const g = config.global;
  const presetsHtml = Object.values(THEME_PRESETS)
    .map(
      (t) => `
      <div class="st-theme-card${g.themeId === t.id ? ' is-active' : ''}" data-pick-theme="${esc(t.id)}">
        <div class="st-theme-swatches">
          ${t.previewColors.map((c) => `<span class="st-swatch" style="background:${esc(c)}"></span>`).join('')}
        </div>
        <div style="font-weight:700;font-size:12.5px;color:#0F172A;">${esc(t.name)}</div>
        <div style="font-size:11px;color:#64748B;">${esc(t.desc)}</div>
      </div>`
    )
    .join('');

  themeInspectorEl.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div class="st-theme-grid">${presetsHtml}</div>

      <div class="st-card">
        <div class="st-switch-row">
          <span style="font-weight:700;font-size:12.5px;">顶部氛围粒子动效</span>
          <label class="st-mini-switch"><input type="checkbox" id="gParticlesEnabled" ${g.particlesEnabled ? 'checked' : ''} /><span></span></label>
        </div>
        <div class="st-switch-row">
          <span style="font-weight:700;font-size:12.5px;">吸顶楼层导航条</span>
          <label class="st-mini-switch"><input type="checkbox" id="gStickyNav" ${g.stickyNavEnabled ? 'checked' : ''} /><span></span></label>
        </div>

        <details class="st-more">
          <summary>更多外观与上线设置</summary>
          <div class="st-more-body">
            <div class="st-field">
              <label class="st-label">粒子样式</label>
              <select class="st-select" id="gParticlesStyle">
                <option value="carnival" ${g.particlesStyle === 'carnival' ? 'selected' : ''}>金币与彩带</option>
                <option value="bubbles" ${g.particlesStyle === 'bubbles' ? 'selected' : ''}>梦幻泡泡</option>
                <option value="none" ${g.particlesStyle === 'none' ? 'selected' : ''}>关闭</option>
              </select>
            </div>
            <div class="st-field">
              <label class="st-label">品牌名称</label>
              <input class="st-input" id="gBrandName" value="${esc(g.brandName)}" />
            </div>
            <div class="st-field">
              <label class="st-label">页面顶部标题</label>
              <input class="st-input" id="gPageTitle" value="${esc(g.pageTitle)}" />
            </div>
            <div class="st-field-row">
              <div class="st-field">
                <label class="st-label">自定义主色</label>
                <div style="display:flex;gap:4px;">
                  <input type="color" id="gCustomPrimary" value="${esc(g.customPrimary || '#FF5A2C')}" style="width:34px;height:30px;padding:2px;border:1px solid #DDE3EE;border-radius:7px;" />
                  <button type="button" class="st-btn st-btn--ghost st-btn--sm" id="btnClearPrimary" style="flex:1;">默认</button>
                </div>
              </div>
              <div class="st-field">
                <label class="st-label">自定义底色</label>
                <div style="display:flex;gap:4px;">
                  <input type="color" id="gCustomBg" value="${esc(g.customBgColor || '#FFF8EE')}" style="width:34px;height:30px;padding:2px;border:1px solid #DDE3EE;border-radius:7px;" />
                  <button type="button" class="st-btn st-btn--ghost st-btn--sm" id="btnClearBg" style="flex:1;">默认</button>
                </div>
              </div>
            </div>
            <div id="globalBgUploader"></div>
            <div class="st-switch-row">
              <div>
                <div style="font-weight:700;font-size:12px;">顾客页显示后台按钮</div>
                <div class="st-switch-desc">正式上线小程序前可关闭</div>
              </div>
              <label class="st-mini-switch"><input type="checkbox" id="gShowStudioBtn" ${g.showStudioShortcut !== false ? 'checked' : ''} /><span></span></label>
            </div>
          </div>
        </details>
      </div>
    </div>`;

  themeInspectorEl.querySelectorAll('[data-pick-theme]').forEach((card) => {
    card.addEventListener('click', () => {
      const tid = card.dataset.pickTheme;
      commitChange(
        (cfg) => {
          cfg.global.themeId = tid;
          cfg.global.customPrimary = '';
          cfg.global.customBgColor = '';
        },
        { reRenderInspector: false, reRenderLayers: false, reRenderTheme: true }
      );
      showToast(`🎨 已切换到「${THEME_PRESETS[tid].name}」`);
    });
  });

  themeInspectorEl.querySelector('#gParticlesEnabled').addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.particlesEnabled = e.target.checked), { reRenderInspector: false, reRenderLayers: false });
  });
  themeInspectorEl.querySelector('#gStickyNav').addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.stickyNavEnabled = e.target.checked), { reRenderInspector: false, reRenderLayers: false });
  });
  themeInspectorEl.querySelector('#gParticlesStyle').addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.particlesStyle = e.target.value), { reRenderInspector: false, reRenderLayers: false });
  });
  themeInspectorEl.querySelector('#gBrandName').addEventListener('input', (e) => {
    commitTextInput((cfg) => (cfg.global.brandName = e.target.value));
  });
  themeInspectorEl.querySelector('#gPageTitle').addEventListener('input', (e) => {
    commitTextInput((cfg) => (cfg.global.pageTitle = e.target.value));
  });
  themeInspectorEl.querySelector('#gCustomPrimary').addEventListener('input', (e) => {
    commitTextInput((cfg) => (cfg.global.customPrimary = e.target.value));
  });
  themeInspectorEl.querySelector('#btnClearPrimary').addEventListener('click', () => {
    commitChange((cfg) => (cfg.global.customPrimary = ''), { reRenderInspector: false, reRenderLayers: false, reRenderTheme: true });
  });
  themeInspectorEl.querySelector('#gCustomBg').addEventListener('input', (e) => {
    commitTextInput((cfg) => (cfg.global.customBgColor = e.target.value));
  });
  themeInspectorEl.querySelector('#btnClearBg').addEventListener('click', () => {
    commitChange((cfg) => (cfg.global.customBgColor = ''), { reRenderInspector: false, reRenderLayers: false, reRenderTheme: true });
  });
  themeInspectorEl.querySelector('#gShowStudioBtn').addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.showStudioShortcut = e.target.checked), { reRenderInspector: false, reRenderLayers: false });
  });

  mountImageUploader(themeInspectorEl.querySelector('#globalBgUploader'), {
    label: '页面背景底纹图',
    spec: '750px 宽',
    value: g.pageBgImage,
    onChange: (val) => {
      commitChange((cfg) => (cfg.global.pageBgImage = val), { reRenderInspector: false, reRenderLayers: false, reRenderTheme: true });
    }
  });
}

// ============================================================================
// 极简换图上传框
// ============================================================================

function mountImageUploader(container, { label, spec, value, onChange, placeholder = '暂无图' }) {
  const inputId = uid('file');
  container.innerHTML = `
    <div class="st-field">
      <div class="st-label">
        <span>${esc(label)}</span>
        ${spec ? `<span class="st-spec-badge">${esc(spec)}</span>` : ''}
      </div>
      <div class="st-uploader">
        <div class="st-uploader-top">
          <div class="st-uploader-thumb">
            ${value ? `<img src="${esc(value)}" alt="预览图" />` : `<span>${esc(placeholder)}</span>`}
          </div>
          <div class="st-uploader-ctrl">
            <div class="st-uploader-btns">
              <label class="st-btn st-btn--soft st-btn--sm" for="${inputId}">📤 上传 / 换图</label>
              <input type="file" id="${inputId}" accept="image/*" hidden />
              ${value ? `<button type="button" class="st-btn st-btn--ghost st-btn--sm" data-clear-img>清除</button>` : ''}
              <button type="button" class="st-link-toggle" data-toggle-url>外链</button>
            </div>
            <div style="font-size:11px;color:#94A3B8;">可直接拖图片进来（支持 PNG / GIF）</div>
          </div>
        </div>
        <div class="st-uploader-url">
          <input class="st-input" data-url-input placeholder="粘贴图片网址 https://..." value="${value && !String(value).startsWith('data:') ? esc(value) : ''}" />
        </div>
      </div>
    </div>`;

  const box = container.querySelector('.st-uploader');
  const fileInput = container.querySelector(`#${inputId}`);
  const clearBtn = container.querySelector('[data-clear-img]');
  const toggleUrlBtn = container.querySelector('[data-toggle-url]');
  const urlInput = container.querySelector('[data-url-input]');

  async function handleFile(file) {
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file);
      onChange(dataUrl);
      showToast('✅ 图片已替换');
    } catch (err) {
      showToast(err.message || '图片读取失败');
    }
  }

  fileInput.addEventListener('change', (e) => handleFile(e.target.files?.[0]));
  box.addEventListener('dragover', (e) => {
    e.preventDefault();
    box.classList.add('is-dragover');
  });
  box.addEventListener('dragleave', () => box.classList.remove('is-dragover'));
  box.addEventListener('drop', (e) => {
    e.preventDefault();
    box.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.[0]) handleFile(e.dataTransfer.files[0]);
  });

  clearBtn?.addEventListener('click', () => {
    onChange('');
    showToast('已清除图片');
  });

  toggleUrlBtn.addEventListener('click', () => {
    box.classList.toggle('show-url');
    if (box.classList.contains('show-url')) urlInput.focus();
  });

  urlInput.addEventListener('change', (e) => onChange(e.target.value.trim()));
}

// ============================================================================
// 右侧面板路由
// ============================================================================

function renderRightInspector() {
  if (selectedTarget.kind === 'egg') {
    renderEggInspector();
    return;
  }
  if (selectedTarget.kind === 'subpage') {
    renderSubpageInspector();
    return;
  }

  const sec = getSelectedSection();
  if (!sec) {
    rightInspectorEl.innerHTML = `<div style="padding:40px 20px;text-align:center;color:#94A3B8;">点选左侧或手机里的板块开始换图</div>`;
    return;
  }

  const meta = SECTION_META[sec.type] || { icon: '📦' };
  const body = document.createElement('div');
  body.className = 'st-inspector-body';

  rightInspectorEl.innerHTML = `
    <div class="st-inspector-head">
      <h3>${meta.icon} ${esc(SHORT_NAMES[sec.type] || sec.type)}</h3>
      <label class="st-mini-switch" title="显示或隐藏">
        <input type="checkbox" id="secVisibleToggle" ${sec.visible !== false ? 'checked' : ''} />
        <span></span>
      </label>
    </div>`;
  rightInspectorEl.appendChild(body);

  rightInspectorEl.querySelector('#secVisibleToggle').addEventListener('change', (e) => {
    commitChange((cfg) => {
      const s = cfg.sections.find((x) => x.id === sec.id);
      if (s) s.visible = e.target.checked;
    });
  });

  switch (sec.type) {
    case 'hero':
      buildHeroInspector(body, sec);
      break;
    case 'quicknav':
      buildQuickNavInspector(body, sec);
      break;
    case 'flash_deals':
      buildFlashDealsInspector(body, sec);
      break;
    case 'new_arrivals':
      buildNewArrivalsInspector(body, sec);
      break;
    case 'coin_tiers':
      buildCoinTiersInspector(body, sec);
      break;
    case 'banner':
      buildBannerInspector(body, sec);
      break;
    case 'store_info':
      buildStoreInfoInspector(body, sec);
      break;
  }
}

function appendPureAndLayoutCard(container, sec, layoutOptions = null) {
  const card = document.createElement('div');
  card.className = 'st-card st-card--highlight';
  card.innerHTML = `
    <div class="st-switch-row">
      <div>
        <div style="font-weight:700;font-size:12.5px;color:#1E3A8A;">纯图展示（只放设计师图）</div>
        <div class="st-switch-desc">开启后隐藏文字叠层，100% 展示设计图</div>
      </div>
      <label class="st-mini-switch">
        <input type="checkbox" data-pure-toggle ${sec.pureImage ? 'checked' : ''} />
        <span></span>
      </label>
    </div>
    ${
      layoutOptions
        ? `<div class="st-layout-pills">
            ${layoutOptions
              .map(
                (opt) =>
                  `<button type="button" class="st-layout-pill${sec.layout === opt.value ? ' is-active' : ''}" data-layout="${esc(opt.value)}">${esc(opt.label)}</button>`
              )
              .join('')}
          </div>`
        : ''
    }`;

  card.querySelector('[data-pure-toggle]').addEventListener('change', (e) => {
    commitChange((cfg) => {
      const s = cfg.sections.find((x) => x.id === sec.id);
      if (s) s.pureImage = e.target.checked;
    });
  });

  card.querySelectorAll('[data-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.layout = btn.dataset.layout;
      });
    });
  });

  container.appendChild(card);
}

function appendSectionHeaderMore(container, sec, extraCountdown = false) {
  const card = document.createElement('div');
  card.className = 'st-card';
  card.innerHTML = `
    <details class="st-more" style="border-top:none;padding-top:0;margin-top:0;">
      <summary>楼层标题、整栏适用门店${extraCountdown ? '与倒计时' : ''}设置</summary>
      <div class="st-more-body">
        <div data-sec-store-scope></div>
        <div class="st-field-row">
          <div class="st-field"><label class="st-label">楼层主标题</label><input class="st-input" data-f="title" value="${esc(sec.title || '')}" /></div>
          <div class="st-field"><label class="st-label">吸顶导航简称</label><input class="st-input" data-f="navLabel" value="${esc(sec.navLabel || '')}" /></div>
        </div>
        <div class="st-field"><label class="st-label">楼层副标题</label><input class="st-input" data-f="subtitle" value="${esc(sec.subtitle || '')}" /></div>
        <div data-header-art-slot></div>
        ${
          extraCountdown
            ? `<div class="st-switch-row">
                <span style="font-weight:600;font-size:12px;">显示倒计时</span>
                <label class="st-mini-switch"><input type="checkbox" data-cd-toggle ${sec.showCountdown ? 'checked' : ''} /><span></span></label>
              </div>
              <div class="st-field">
                <label class="st-label">截止时间</label>
                <input type="datetime-local" class="st-input" data-cd-end value="${esc(sec.countdownEnd || '')}" />
              </div>`
            : ''
        }
      </div>
    </details>`;

  mountStoreScopePicker(card.querySelector('[data-sec-store-scope]'), {
    label: '整栏适用门店',
    storeIds: sec.storeIds,
    onChange: (ids) => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.storeIds = ids;
      });
    }
  });

  card.querySelectorAll('[data-f]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const k = inp.dataset.f;
      commitTextInput(
        (cfg) => {
          const s = cfg.sections.find((x) => x.id === sec.id);
          if (s) s[k] = e.target.value;
        },
        { syncLayers: k === 'navLabel' }
      );
    });
  });

  mountImageUploader(card.querySelector('[data-header-art-slot]'), {
    label: '楼层艺术字标题图（上传即替代文字）',
    spec: '750×130 PNG',
    value: sec.headerImage,
    placeholder: '默认文字',
    onChange: (val) => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.headerImage = val;
      });
    }
  });

  if (extraCountdown) {
    card.querySelector('[data-cd-toggle]').addEventListener('change', (e) => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.showCountdown = e.target.checked;
      });
    });
    card.querySelector('[data-cd-end]').addEventListener('change', (e) => {
      commitTextInput((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.countdownEnd = e.target.value;
      });
    });
  }

  container.appendChild(card);
}

/** 快捷入口专属大图专区编辑（支持大区级 & 单图级指定适用门店） */
function renderSubpageInspector() {
  const ctx = findSubpageContext(selectedTarget.secId, selectedTarget.itemId);
  if (!ctx) {
    selectSection(config.sections?.[0]?.id || null, { scrollPhone: false });
    return;
  }
  const { sec, item, subpage } = ctx;
  const blocks = subpage.blocks || [];

  rightInspectorEl.innerHTML = `
    <div class="st-inspector-head">
      <h3>🖼️ ${esc(item.label || '专属')} · 大图专区</h3>
      <button type="button" class="st-btn st-btn--soft st-btn--sm" id="btnBackToMain">← 回主会场</button>
    </div>`;

  rightInspectorEl.querySelector('#btnBackToMain').addEventListener('click', () => {
    selectSection(sec.id, { scrollPhone: true });
  });

  const body = document.createElement('div');
  body.className = 'st-inspector-body';
  rightInspectorEl.appendChild(body);

  const addCard = document.createElement('div');
  addCard.className = 'st-card st-card--highlight';
  addCard.innerHTML = `
    <div class="st-card-title" style="color:#1E3A8A;">新增一个大图展示区</div>
    <div class="st-zone-add-row">
      <button type="button" class="st-zone-add-chip" data-add-zone="single">+ 通栏大图</button>
      <button type="button" class="st-zone-add-chip" data-add-zone="double">+ 双图并排</button>
      <button type="button" class="st-zone-add-chip" data-add-zone="collage-3">+ 三图拼贴</button>
    </div>`;

  addCard.querySelectorAll('[data-add-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const layout = btn.dataset.addZone;
      const freshBlk = createZoneBlock(layout, {
        blockTitle: `大图区 ${blocks.length + 1}`,
        blockSubtitle: ''
      });
      // 若当前正按某家分店预览，新建的大区贴心默认归属该门店（也可一键点“全部门店”）
      if (previewStoreId && previewStoreId !== 'all') {
        freshBlk.storeIds = [previewStoreId];
      }
      expandedItems.add(freshBlk.id);
      selectedTarget.blockId = freshBlk.id;
      commitChange((cfg) => {
        const it = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id);
        if (it?.subpage) {
          it.subpage.blocks = it.subpage.blocks || [];
          it.subpage.blocks.push(freshBlk);
        }
      });
      requestAnimationFrame(() => renderer.scrollToZoneBlock(freshBlk.id));
      showToast('✨ 已新增一个大图区，直接拖图上传吧');
    });
  });
  body.appendChild(addCard);

  const listWrap = document.createElement('div');
  listWrap.className = 'st-card';
  listWrap.innerHTML = `
    <div class="st-card-title"><span>大图区块（${blocks.length} 个）</span></div>
    <div id="zoneBlocksStack" style="display:flex;flex-direction:column;gap:8px;"></div>`;

  const stack = listWrap.querySelector('#zoneBlocksStack');
  if (!blocks.length) {
    stack.innerHTML = `<div style="padding:12px;text-align:center;color:#94A3B8;font-size:12px;">点上方按钮即可新增大图区</div>`;
  }

  blocks.forEach((blk, bIdx) => {
    const isOpen = expandedItems.has(blk.id) || (blocks.length === 1 && bIdx === 0);
    const blkCard = document.createElement('div');
    blkCard.className = `st-item-card${isOpen ? '' : ' is-collapsed'}`;
    blkCard.dataset.zoneCardId = blk.id;
    const thumb = blk.items?.[0]?.image || '';

    blkCard.innerHTML = `
      <div class="st-item-head">
        <div class="st-item-head-left">
          ${thumb ? `<img class="st-item-mini-thumb" src="${esc(thumb)}" alt="" />` : `<span>🖼️</span>`}
          <span class="st-item-title">${bIdx + 1}. ${esc(blk.title || `大图区 ${bIdx + 1}`)}</span>
        </div>
        <div class="st-layer-ops">
          <button type="button" class="st-icon-btn" data-zop="up" ${bIdx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="st-icon-btn" data-zop="down" ${bIdx === blocks.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="st-icon-btn st-icon-btn--danger" data-zop="del">✕</button>
        </div>
      </div>
      <div class="st-item-body"></div>`;

    blkCard.querySelector('.st-item-head').addEventListener('click', (e) => {
      if (e.target.closest('.st-icon-btn')) return;
      if (expandedItems.has(blk.id)) expandedItems.delete(blk.id);
      else expandedItems.add(blk.id);
      blkCard.classList.toggle('is-collapsed');
      selectedTarget.blockId = blk.id;
      renderer.setSelectedZoneBlock(blk.id);
      renderer.scrollToZoneBlock(blk.id);
    });

    blkCard.querySelectorAll('[data-zop]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const op = btn.dataset.zop;
        commitChange((cfg) => {
          const arr = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks;
          if (!arr) return;
          if (op === 'up' && bIdx > 0) {
            const [m] = arr.splice(bIdx, 1);
            arr.splice(bIdx - 1, 0, m);
          } else if (op === 'down' && bIdx < arr.length - 1) {
            const [m] = arr.splice(bIdx, 1);
            arr.splice(bIdx + 1, 0, m);
          } else if (op === 'del') {
            arr.splice(bIdx, 1);
          }
        });
      });
    });

    const bBody = blkCard.querySelector('.st-item-body');
    const imgSpec = blk.layout === 'double' ? '342×280' : blk.layout === 'collage-3' ? '拼图自适应' : '702宽不限高';

    bBody.innerHTML = `
      <div data-blk-store-scope></div>
      <div class="st-switch-row">
        <span style="font-weight:700;font-size:12px;">纯图展示（隐藏图片文字）</span>
        <label class="st-mini-switch"><input type="checkbox" data-bpure ${blk.pureImage ? 'checked' : ''} /><span></span></label>
      </div>
      <div class="st-layout-pills">
        <button type="button" class="st-layout-pill${blk.layout === 'single' ? ' is-active' : ''}" data-blayout="single">通栏大图</button>
        <button type="button" class="st-layout-pill${blk.layout === 'double' ? ' is-active' : ''}" data-blayout="double">双图并排</button>
        <button type="button" class="st-layout-pill${blk.layout === 'collage-3' ? ' is-active' : ''}" data-blayout="collage-3">三图拼贴</button>
      </div>

      <div data-zimg-list style="display:flex;flex-direction:column;gap:10px;"></div>
      <button type="button" class="st-btn st-btn--soft st-btn--sm" data-add-zimg style="width:100%;">+ 在本区再加 1 张大图</button>

      <details class="st-more">
        <summary>大区标题与艺术字横幅</summary>
        <div class="st-more-body">
          <div class="st-field"><label class="st-label">大区标题（留空隐藏）</label><input class="st-input" data-bf="title" value="${esc(blk.title || '')}" /></div>
          <div class="st-field"><label class="st-label">大区副标题</label><input class="st-input" data-bf="subtitle" value="${esc(blk.subtitle || '')}" /></div>
          <div data-bhead-art></div>
        </div>
      </details>`;

    mountStoreScopePicker(bBody.querySelector('[data-blk-store-scope]'), {
      label: '本大区适用门店',
      storeIds: blk.storeIds,
      onChange: (ids) => {
        commitChange((cfg) => {
          const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
          if (b) b.storeIds = ids;
        });
      }
    });

    bBody.querySelector('[data-bpure]').addEventListener('change', (e) => {
      commitChange((cfg) => {
        const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
        if (b) b.pureImage = e.target.checked;
      });
    });

    bBody.querySelectorAll('[data-blayout]').forEach((lb) => {
      lb.addEventListener('click', () => {
        const nextLayout = lb.dataset.blayout;
        commitChange((cfg) => {
          const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
          if (!b) return;
          b.layout = nextLayout;
          const minCount = nextLayout === 'collage-3' ? 3 : nextLayout === 'double' ? 2 : 1;
          while ((b.items || []).length < minCount) {
            b.items.push({
              id: uid('zimg'),
              image: './assets/promo-coins.jpg',
              detailImage: '',
              title: `大图 ${b.items.length + 1}`,
              subtitle: '',
              badge: '',
              price: '',
              originalPrice: '',
              redeemCode: '',
              rules: '到店前台出示即可。'
            });
          }
        });
      });
    });

    bBody.querySelectorAll('[data-bf]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const k = inp.dataset.bf;
        commitTextInput((cfg) => {
          const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
          if (b) b[k] = e.target.value;
        });
        if (k === 'title') {
          const h = blkCard.querySelector('.st-item-title');
          if (h) h.textContent = `${bIdx + 1}. ${e.target.value || `大图区 ${bIdx + 1}`}`;
        }
      });
    });

    mountImageUploader(bBody.querySelector('[data-bhead-art]'), {
      label: '艺术字标题图',
      spec: '750×130 PNG',
      value: blk.headerImage,
      placeholder: '默认文字',
      onChange: (val) => {
        commitChange((cfg) => {
          const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
          if (b) b.headerImage = val;
        });
      }
    });

    bBody.querySelector('[data-add-zimg]').addEventListener('click', () => {
      commitChange((cfg) => {
        const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
        if (!b) return;
        b.items = b.items || [];
        b.items.push({
          id: uid('zimg'),
          image: './assets/event-weekend.jpg',
          detailImage: '',
          title: `大图 ${b.items.length + 1}`,
          subtitle: '',
          badge: '',
          price: '',
          originalPrice: '',
          redeemCode: '',
          rules: '到门店前台出示页面即可参与活动。'
        });
      });
      showToast('已新增 1 个大图坑位');
    });

    const zList = bBody.querySelector('[data-zimg-list]');
    (blk.items || []).forEach((zItem, iIdx) => {
      const zBox = document.createElement('div');
      zBox.style.cssText = 'border:1px solid #EDF1F7;border-radius:9px;padding:9px;background:#FAFBFD;display:flex;flex-direction:column;gap:8px;';
      zBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <strong style="font-size:12px;color:#334155;">图片 #${iIdx + 1}</strong>
          ${(blk.items || []).length > 1 ? `<button type="button" class="st-link-toggle" style="color:#DC2626;" data-del-zimg>删除</button>` : ''}
        </div>
        <div data-zimg-up></div>
        ${
          blk.pureImage
            ? ''
            : `<div class="st-field-row">
                <div class="st-field"><label class="st-label">标题</label><input class="st-input" data-zk="title" value="${esc(zItem.title || '')}" /></div>
                <div class="st-field"><label class="st-label">价格/角标</label><input class="st-input" data-zk="price" value="${esc(zItem.price || '')}" placeholder="如：49.9" /></div>
              </div>`
        }
        <details class="st-more">
          <summary>指定单图门店与弹窗详情</summary>
          <div class="st-more-body">
            <div data-zitem-store-scope></div>
            ${
              blk.pureImage
                ? `<div class="st-field"><label class="st-label">弹窗标题</label><input class="st-input" data-zk="title" value="${esc(zItem.title || '')}" /></div>`
                : `<div class="st-field-row">
                    <div class="st-field"><label class="st-label">副标题</label><input class="st-input" data-zk="subtitle" value="${esc(zItem.subtitle || '')}" /></div>
                    <div class="st-field"><label class="st-label">角标</label><input class="st-input" data-zk="badge" value="${esc(zItem.badge || '')}" /></div>
                  </div>`
            }
            <div class="st-field"><label class="st-label">活动说明</label><textarea class="st-textarea" data-zk="rules">${esc(zItem.rules || '')}</textarea></div>
            <div data-zimg-detail></div>
          </div>
        </details>`;

      mountStoreScopePicker(zBox.querySelector('[data-zitem-store-scope]'), {
        label: '此图适用门店',
        storeIds: zItem.storeIds,
        onChange: (ids) => {
          commitChange((cfg) => {
            const z = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx]?.items?.[iIdx];
            if (z) z.storeIds = ids;
          });
        }
      });

      zBox.querySelector('[data-del-zimg]')?.addEventListener('click', () => {
        commitChange((cfg) => {
          const b = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx];
          if (b?.items) b.items.splice(iIdx, 1);
        });
      });

      mountImageUploader(zBox.querySelector('[data-zimg-up]'), {
        label: '展示大图',
        spec: imgSpec,
        value: zItem.image,
        onChange: (val) => {
          commitChange((cfg) => {
            const z = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx]?.items?.[iIdx];
            if (z) z.image = val;
          });
        }
      });

      mountImageUploader(zBox.querySelector('[data-zimg-detail]'), {
        label: '点击弹出的详情海报',
        spec: '750×900',
        value: zItem.detailImage,
        placeholder: '默认主图',
        onChange: (val) => {
          commitChange((cfg) => {
            const z = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx]?.items?.[iIdx];
            if (z) z.detailImage = val;
          });
        }
      });

      zBox.querySelectorAll('[data-zk]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const k = inp.dataset.zk;
          commitTextInput((cfg) => {
            const z = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id)?.subpage?.blocks?.[bIdx]?.items?.[iIdx];
            if (z) z[k] = e.target.value;
          });
        });
      });

      zList.appendChild(zBox);
    });

    stack.appendChild(blkCard);
  });
  body.appendChild(listWrap);

  const heroCard = document.createElement('div');
  heroCard.className = 'st-card';
  heroCard.innerHTML = `
    <details class="st-more" style="border-top:none;padding-top:0;margin-top:0;">
      <summary>专区顶部大头图设置（选填）</summary>
      <div class="st-more-body">
        <div class="st-switch-row">
          <span style="font-weight:600;font-size:12px;">纯图头图（隐藏头图文字）</span>
          <label class="st-mini-switch"><input type="checkbox" id="subHeroPure" ${subpage.heroPureImage ? 'checked' : ''} /><span></span></label>
        </div>
        <div id="subHeroUploader"></div>
        ${
          subpage.heroPureImage
            ? ''
            : `<div class="st-field"><label class="st-label">专场标题</label><input class="st-input" data-sf="title" value="${esc(subpage.title || '')}" /></div>
               <div class="st-field"><label class="st-label">专场副标题</label><input class="st-input" data-sf="subtitle" value="${esc(subpage.subtitle || '')}" /></div>`
        }
      </div>
    </details>`;

  heroCard.querySelector('#subHeroPure').addEventListener('change', (e) => {
    commitChange((cfg) => {
      const target = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id);
      if (target?.subpage) target.subpage.heroPureImage = e.target.checked;
    });
  });

  heroCard.querySelectorAll('[data-sf]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const k = inp.dataset.sf;
      commitTextInput((cfg) => {
        const target = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id);
        if (target?.subpage) target.subpage[k] = e.target.value;
      });
    });
  });

  mountImageUploader(heroCard.querySelector('#subHeroUploader'), {
    label: '顶部横幅图',
    spec: '750×420',
    value: subpage.heroImage,
    placeholder: '选填',
    onChange: (val) => {
      commitChange((cfg) => {
        const target = cfg.sections.find((x) => x.id === sec.id)?.items?.find((x) => x.id === item.id);
        if (target?.subpage) target.subpage.heroImage = val;
      });
    }
  });
  body.appendChild(heroCard);
}

/** 1. 顶部大促头图 */
function buildHeroInspector(body, sec) {
  appendPureAndLayoutCard(body, sec);

  const mainCard = document.createElement('div');
  mainCard.className = 'st-card';
  mainCard.innerHTML = `
    <div data-hero-img></div>
    ${
      sec.pureImage
        ? ''
        : `<div class="st-field"><label class="st-label">大标题</label><input class="st-input" data-f="title" value="${esc(sec.title)}" /></div>
           <div class="st-field"><label class="st-label">副标题</label><input class="st-input" data-f="subtitle" value="${esc(sec.subtitle)}" /></div>`
    }
    <details class="st-more">
      <summary>倒计时、顶部播报条与按钮设置</summary>
      <div class="st-more-body">
        ${
          sec.pureImage
            ? ''
            : `<div class="st-field-row">
                <div class="st-field"><label class="st-label">顶部小标签</label><input class="st-input" data-f="badge" value="${esc(sec.badge)}" /></div>
                <div class="st-field"><label class="st-label">引导按钮字</label><input class="st-input" data-f="ctaText" value="${esc(sec.ctaText)}" /></div>
              </div>
              <div class="st-switch-row">
                <span style="font-weight:600;font-size:12px;">显示倒计时</span>
                <label class="st-mini-switch"><input type="checkbox" data-b="showCountdown" ${sec.showCountdown ? 'checked' : ''} /><span></span></label>
              </div>
              <div class="st-field"><label class="st-label">截止时间</label><input type="datetime-local" class="st-input" data-f="countdownEnd" value="${esc(sec.countdownEnd)}" /></div>`
        }
        <div class="st-switch-row">
          <span style="font-weight:600;font-size:12px;">显示滚动播报条</span>
          <label class="st-mini-switch"><input type="checkbox" data-b="showTicker" ${sec.showTicker ? 'checked' : ''} /><span></span></label>
        </div>
        <div class="st-field">
          <label class="st-label">播报内容（每行一条）</label>
          <textarea class="st-textarea" data-ticker-lines>${esc((sec.tickerItems || []).join('\n'))}</textarea>
        </div>
      </div>
    </details>`;

  mountImageUploader(mainCard.querySelector('[data-hero-img]'), {
    label: '顶部大促主图',
    spec: '750×640',
    value: sec.image,
    onChange: (val) => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.image = val;
      });
    }
  });

  mainCard.querySelectorAll('[data-f]').forEach((inp) => {
    const evt = inp.type === 'datetime-local' ? 'change' : 'input';
    inp.addEventListener(evt, (e) => {
      const k = inp.dataset.f;
      commitTextInput((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s[k] = e.target.value;
      });
    });
  });

  mainCard.querySelectorAll('[data-b]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      const k = chk.dataset.b;
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s[k] = e.target.checked;
      });
    });
  });

  mainCard.querySelector('[data-ticker-lines]').addEventListener('input', (e) => {
    const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean);
    commitTextInput((cfg) => {
      const s = cfg.sections.find((x) => x.id === sec.id);
      if (s) s.tickerItems = lines;
    });
  });

  body.appendChild(mainCard);
}

/** 2. 快捷入口 */
function buildQuickNavInspector(body, sec) {
  const sectionTargets = (config.sections || []).filter((x) => x.id !== sec.id);

  renderItemsContainer(body, sec, {
    title: '快捷入口图标',
    addLabel: '+ 新增入口',
    createNew: () => ({
      id: uid('qn'),
      label: '新专区',
      sub: '点击查看',
      iconType: 'gift',
      color: '#FF5A2C',
      image: '',
      actionType: 'subpage',
      targetSectionId: '',
      subpage: createSubpageTemplate('新专区', 'custom')
    }),
    renderItemBody: (el, item, idx) => {
      const isSub = item.actionType !== 'scroll';
      const blockCount = item.subpage?.blocks?.length || 0;
      const opts = sectionTargets
        .map((x) => `<option value="${esc(x.id)}" ${item.targetSectionId === x.id ? 'selected' : ''}>${esc(x.navLabel || SHORT_NAMES[x.type])}</option>`)
        .join('');

      el.innerHTML = `
        ${
          isSub
            ? `<button type="button" class="st-btn st-btn--primary st-sub-entry-cta" data-enter-subpage>
                <span>🖼️ 编辑「${esc(item.label || '入口')}」大图专区（${blockCount}区）</span>
                <span>→</span>
              </button>`
            : ''
        }
        <div data-qn-img></div>
        <div class="st-field-row">
          <div class="st-field"><label class="st-label">入口名称</label><input class="st-input" data-k="label" value="${esc(item.label)}" /></div>
          <div class="st-field"><label class="st-label">小提示</label><input class="st-input" data-k="sub" value="${esc(item.sub)}" /></div>
        </div>
        <details class="st-more">
          <summary>跳转方式与默认图标颜色</summary>
          <div class="st-more-body">
            <div class="st-layout-pills" style="grid-template-columns:1fr 1fr;">
              <button type="button" class="st-layout-pill${isSub ? ' is-active' : ''}" data-qact="subpage">进专属大图区</button>
              <button type="button" class="st-layout-pill${!isSub ? ' is-active' : ''}" data-qact="scroll">滚到主页楼层</button>
            </div>
            ${
              !isSub
                ? `<div class="st-field"><label class="st-label">目标楼层</label><select class="st-select" data-k="targetSectionId"><option value="">默认</option>${opts}</select></div>`
                : ''
            }
            <div class="st-field-row">
              <div class="st-field">
                <label class="st-label">默认图标</label>
                <select class="st-select" data-k="iconType">
                  <option value="fire" ${item.iconType === 'fire' ? 'selected' : ''}>🔥 火焰</option>
                  <option value="star" ${item.iconType === 'star' ? 'selected' : ''}>⭐ 星星</option>
                  <option value="coin" ${item.iconType === 'coin' ? 'selected' : ''}>🪙 金币</option>
                  <option value="gift" ${item.iconType === 'gift' ? 'selected' : ''}>🎁 礼盒</option>
                  <option value="gamepad" ${item.iconType === 'gamepad' ? 'selected' : ''}>🎮 手柄</option>
                  <option value="ticket" ${item.iconType === 'ticket' ? 'selected' : ''}>🎟️ 票券</option>
                </select>
              </div>
              <div class="st-field">
                <label class="st-label">底色</label>
                <input type="color" class="st-input" style="height:32px;padding:2px;" data-k="color" value="${esc(item.color || '#FF5A2C')}" />
              </div>
            </div>
          </div>
        </details>`;

      el.querySelector('[data-enter-subpage]')?.addEventListener('click', () => openSubpageEditor(sec.id, item.id));
      el.querySelectorAll('[data-qact]').forEach((b) => {
        b.addEventListener('click', () => {
          const act = b.dataset.qact;
          commitChange((cfg) => {
            const target = cfg.sections.find((x) => x.id === sec.id)?.items?.[idx];
            if (!target) return;
            target.actionType = act;
            if (act === 'subpage' && !target.subpage) target.subpage = createSubpageTemplate(target.label || '专属专区');
          });
        });
      });

      mountImageUploader(el.querySelector('[data-qn-img]'), {
        label: '自定义图标（选填）',
        spec: '120×120 PNG',
        value: item.image,
        placeholder: '默认图标',
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].image = val;
          });
        }
      });

      bindItemFields(el, sec.id, idx, { syncLayersOnLabel: true });
    }
  });

  const colCard = document.createElement('div');
  colCard.className = 'st-card';
  colCard.innerHTML = `
    <details class="st-more" style="border-top:none;padding-top:0;margin-top:0;">
      <summary>每行列数设置（当前 ${sec.columns || 4} 列）</summary>
      <div class="st-more-body">
        <div class="st-layout-pills">
          ${[3, 4, 5]
            .map((n) => `<button type="button" class="st-layout-pill${Number(sec.columns) === n ? ' is-active' : ''}" data-cols="${n}">${n} 列</button>`)
            .join('')}
        </div>
      </div>
    </details>`;
  colCard.querySelectorAll('[data-cols]').forEach((b) => {
    b.addEventListener('click', () => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.columns = Number(b.dataset.cols);
      });
    });
  });
  body.appendChild(colCard);
}

/** 3. 限时打折（每件商品直接 1 键勾选适用门店） */
function buildFlashDealsInspector(body, sec) {
  appendPureAndLayoutCard(body, sec, [
    { value: 'grid-2', label: '双列' },
    { value: 'list-1', label: '单列横卡' },
    { value: 'scroll-x', label: '横滑货架' }
  ]);

  const imgSpec = sec.pureImage ? (sec.layout === 'list-1' ? '702×280' : '360×480') : '360×360';

  renderItemsContainer(body, sec, {
    title: '商品列表',
    addLabel: '+ 加商品',
    createNew: () => ({
      id: uid('deal'),
      title: '新特惠套餐',
      subtitle: '适合亲子周末畅玩',
      image: './assets/promo-coins.jpg',
      detailImage: '',
      price: '59.9',
      originalPrice: '120',
      badge: '限时特惠',
      tag: '推荐',
      buttonText: '看详情',
      redeemCode: 'NEW59',
      storeIds: previewStoreId !== 'all' ? [previewStoreId] : [],
      rules: '到门店前台出示页面即可办理。'
    }),
    renderItemBody: (el, item, idx) => {
      el.innerHTML = `
        <div data-item-store-scope></div>
        <div data-img-main></div>
        ${
          sec.pureImage
            ? ''
            : `<div class="st-field"><label class="st-label">商品名称</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>
               <div class="st-field-row">
                 <div class="st-field"><label class="st-label">促销价（元）</label><input class="st-input" data-k="price" value="${esc(item.price)}" /></div>
                 <div class="st-field"><label class="st-label">原价</label><input class="st-input" data-k="originalPrice" value="${esc(item.originalPrice)}" /></div>
               </div>`
        }
        <details class="st-more">
          <summary>角标、按钮字与弹窗详情</summary>
          <div class="st-more-body">
            ${
              sec.pureImage
                ? `<div class="st-field"><label class="st-label">弹窗标题</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>`
                : `<div class="st-field"><label class="st-label">副标题</label><input class="st-input" data-k="subtitle" value="${esc(item.subtitle)}" /></div>
                   <div class="st-field-row">
                     <div class="st-field"><label class="st-label">左上角标</label><input class="st-input" data-k="badge" value="${esc(item.badge)}" /></div>
                     <div class="st-field"><label class="st-label">左下标签</label><input class="st-input" data-k="tag" value="${esc(item.tag)}" /></div>
                   </div>`
            }
            <div class="st-field"><label class="st-label">按钮字</label><input class="st-input" data-k="buttonText" value="${esc(item.buttonText || '看详情')}" /></div>
            <div class="st-field"><label class="st-label">活动规则</label><textarea class="st-textarea" data-k="rules">${esc(item.rules)}</textarea></div>
            <div data-img-detail></div>
          </div>
        </details>`;

      mountStoreScopePicker(el.querySelector('[data-item-store-scope]'), {
        storeIds: item.storeIds,
        onChange: (ids) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].storeIds = ids;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-main]'), {
        label: '商品图',
        spec: imgSpec,
        value: item.image,
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].image = val;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-detail]'), {
        label: '弹窗详情长图（选填）',
        spec: '750×900',
        value: item.detailImage,
        placeholder: '默认主图',
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].detailImage = val;
          });
        }
      });

      bindItemFields(el, sec.id, idx);
    }
  });

  appendSectionHeaderMore(body, sec, true);
}

/** 4. 门店上新（每条新品直接 1 键勾选适用门店） */
function buildNewArrivalsInspector(body, sec) {
  appendPureAndLayoutCard(body, sec, [
    { value: 'carousel-3d', label: '横滑轮播' },
    { value: 'grid-2', label: '双列' },
    { value: 'showcase-wide', label: '大图画报' }
  ]);

  renderItemsContainer(body, sec, {
    title: '上新列表',
    addLabel: '+ 加新品',
    createNew: () => ({
      id: uid('new'),
      title: '全新上线机台/娃娃',
      subtitle: '欢迎周末到店体验',
      image: './assets/new-gacha.jpg',
      detailImage: '',
      badge: 'NEW 上新',
      tag: '必玩',
      price: '3币/次',
      originalPrice: '',
      redeemCode: 'NEWPLAY',
      storeIds: previewStoreId !== 'all' ? [previewStoreId] : [],
      rules: '到店拍照打卡可领体验币。'
    }),
    renderItemBody: (el, item, idx) => {
      el.innerHTML = `
        <div data-item-store-scope></div>
        <div data-img-main></div>
        ${
          sec.pureImage
            ? ''
            : `<div class="st-field-row">
                 <div class="st-field"><label class="st-label">新品名称</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>
                 <div class="st-field"><label class="st-label">币数/价格</label><input class="st-input" data-k="price" value="${esc(item.price)}" /></div>
               </div>`
        }
        <details class="st-more">
          <summary>描述、标签与弹窗详情</summary>
          <div class="st-more-body">
            ${sec.pureImage ? `<div class="st-field"><label class="st-label">弹窗标题</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>` : ''}
            <div class="st-field"><label class="st-label">亮点描述</label><input class="st-input" data-k="subtitle" value="${esc(item.subtitle)}" /></div>
            <div class="st-field-row">
              <div class="st-field"><label class="st-label">徽章</label><input class="st-input" data-k="badge" value="${esc(item.badge)}" /></div>
              <div class="st-field"><label class="st-label">特色标签</label><input class="st-input" data-k="tag" value="${esc(item.tag)}" /></div>
            </div>
            <div class="st-field"><label class="st-label">玩法说明</label><textarea class="st-textarea" data-k="rules">${esc(item.rules)}</textarea></div>
            <div data-img-detail></div>
          </div>
        </details>`;

      mountStoreScopePicker(el.querySelector('[data-item-store-scope]'), {
        storeIds: item.storeIds,
        onChange: (ids) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].storeIds = ids;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-main]'), {
        label: '上新主图',
        spec: '520×390',
        value: item.image,
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].image = val;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-detail]'), {
        label: '弹窗详情长图（选填）',
        spec: '750×900',
        value: item.detailImage,
        placeholder: '默认主图',
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].detailImage = val;
          });
        }
      });

      bindItemFields(el, sec.id, idx);
    }
  });

  appendSectionHeaderMore(body, sec, false);
}

/** 5. 游戏币阶梯套餐 */
function buildCoinTiersInspector(body, sec) {
  renderItemsContainer(body, sec, {
    title: '游戏币档位',
    addLabel: '+ 加档位',
    createNew: () => ({
      id: uid('tier'),
      title: '尊享狂欢包',
      coins: 260,
      price: '139',
      originalPrice: '260',
      tag: '超值',
      recommended: false,
      image: '',
      detailImage: '',
      redeemCode: 'COIN260',
      storeIds: previewStoreId !== 'all' ? [previewStoreId] : [],
      rules: '长期有效不过期。'
    }),
    renderItemBody: (el, item, idx) => {
      el.innerHTML = `
        <div data-item-store-scope></div>
        <div class="st-field-row">
          <div class="st-field"><label class="st-label">档位名称</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>
          <div class="st-field"><label class="st-label">币数（枚）</label><input type="number" class="st-input" data-k="coins" value="${esc(item.coins)}" /></div>
        </div>
        <div class="st-field-row">
          <div class="st-field"><label class="st-label">现价（元）</label><input class="st-input" data-k="price" value="${esc(item.price)}" /></div>
          <div class="st-field"><label class="st-label">原价</label><input class="st-input" data-k="originalPrice" value="${esc(item.originalPrice)}" /></div>
        </div>
        <div class="st-switch-row">
          <span style="font-weight:600;font-size:12px;">👑 设为推荐主推档</span>
          <label class="st-mini-switch"><input type="checkbox" data-rec-chk ${item.recommended ? 'checked' : ''} /><span></span></label>
        </div>
        <details class="st-more">
          <summary>角标、说明与纯图卡替换</summary>
          <div class="st-more-body">
            <div class="st-field"><label class="st-label">顶部角标</label><input class="st-input" data-k="tag" value="${esc(item.tag)}" /></div>
            <div class="st-field"><label class="st-label">套餐说明</label><textarea class="st-textarea" data-k="rules">${esc(item.rules)}</textarea></div>
            <div data-tier-img></div>
          </div>
        </details>`;

      mountStoreScopePicker(el.querySelector('[data-item-store-scope]'), {
        storeIds: item.storeIds,
        onChange: (ids) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].storeIds = ids;
          });
        }
      });

      el.querySelector('[data-rec-chk]').addEventListener('change', (e) => {
        commitChange((cfg) => {
          const s = cfg.sections.find((x) => x.id === sec.id);
          if (s?.items?.[idx]) s.items[idx].recommended = e.target.checked;
        });
      });

      mountImageUploader(el.querySelector('[data-tier-img]'), {
        label: '纯图模式自定义卡片',
        spec: '230×300',
        value: item.image,
        placeholder: '纯图用',
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].image = val;
          });
        }
      });

      bindItemFields(el, sec.id, idx);
    }
  });

  appendPureAndLayoutCard(body, sec);
  appendSectionHeaderMore(body, sec, false);
}

/** 6. 自由大图海报 */
function buildBannerInspector(body, sec) {
  appendPureAndLayoutCard(body, sec, [
    { value: 'single', label: '通栏大图' },
    { value: 'double', label: '双图并排' },
    { value: 'collage-3', label: '三图拼贴' }
  ]);

  const specText = sec.layout === 'double' ? '342×240' : sec.layout === 'collage-3' ? '拼图自适应' : '702宽不限高';

  renderItemsContainer(body, sec, {
    title: '海报大图列表',
    addLabel: '+ 加大图',
    createNew: () => ({
      id: uid('bn'),
      title: '新活动海报',
      subtitle: '点击查看详情',
      badge: '热门',
      image: './assets/event-weekend.jpg',
      detailImage: '',
      redeemCode: 'EVENT',
      storeIds: previewStoreId !== 'all' ? [previewStoreId] : [],
      rules: '欢迎带小朋友到店参加活动！'
    }),
    renderItemBody: (el, item, idx) => {
      el.innerHTML = `
        <div data-item-store-scope></div>
        <div data-img-main></div>
        ${sec.pureImage ? '' : `<div class="st-field"><label class="st-label">海报标题</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>`}
        <details class="st-more">
          <summary>副标题与弹窗长图</summary>
          <div class="st-more-body">
            ${sec.pureImage ? `<div class="st-field"><label class="st-label">弹窗标题</label><input class="st-input" data-k="title" value="${esc(item.title)}" /></div>` : ''}
            <div class="st-field-row">
              <div class="st-field"><label class="st-label">副标题</label><input class="st-input" data-k="subtitle" value="${esc(item.subtitle)}" /></div>
              <div class="st-field"><label class="st-label">角标</label><input class="st-input" data-k="badge" value="${esc(item.badge)}" /></div>
            </div>
            <div class="st-field"><label class="st-label">活动说明</label><textarea class="st-textarea" data-k="rules">${esc(item.rules)}</textarea></div>
            <div data-img-detail></div>
          </div>
        </details>`;

      mountStoreScopePicker(el.querySelector('[data-item-store-scope]'), {
        storeIds: item.storeIds,
        onChange: (ids) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].storeIds = ids;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-main]'), {
        label: '海报大图',
        spec: specText,
        value: item.image,
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].image = val;
          });
        }
      });

      mountImageUploader(el.querySelector('[data-img-detail]'), {
        label: '点击弹出的详情图（选填）',
        spec: '750×1000',
        value: item.detailImage,
        placeholder: '默认主图',
        onChange: (val) => {
          commitChange((cfg) => {
            const s = cfg.sections.find((x) => x.id === sec.id);
            if (s?.items?.[idx]) s.items[idx].detailImage = val;
          });
        }
      });

      bindItemFields(el, sec.id, idx);
    }
  });

  appendSectionHeaderMore(body, sec, false);
}

/** 7. 门店信息 */
function buildStoreInfoInspector(body, sec) {
  const stores = getActiveStores();
  const card = document.createElement('div');
  card.className = 'st-card';

  if (stores.length > 0) {
    card.innerHTML = `
      <div style="font-size:12px;color:#1E3A8A;background:#EFF6FF;padding:9px 10px;border-radius:9px;line-height:1.5;">
        📍 当前已开启<strong>连锁多门店模式</strong>，底栏会自动根据顾客选择的门店展示对应地址和营业时间。
        <div style="margin-top:7px;">
          <button type="button" class="st-btn st-btn--soft st-btn--sm" id="btnJumpStoresTab">去左侧「门店」管理分店地址 →</button>
        </div>
      </div>
      <div data-store-img></div>
      <div class="st-field"><label class="st-label">通用温馨提示</label><textarea class="st-textarea" data-f="notice">${esc(sec.notice)}</textarea></div>`;

    card.querySelector('#btnJumpStoresTab').addEventListener('click', () => {
      document.querySelector('[data-left-tab="stores"]')?.click();
    });
  } else {
    card.innerHTML = `
      <div class="st-field"><label class="st-label">门店名称</label><input class="st-input" data-f="storeName" value="${esc(sec.storeName)}" /></div>
      <div class="st-field"><label class="st-label">门店地址</label><input class="st-input" data-f="address" value="${esc(sec.address)}" /></div>
      <div class="st-field"><label class="st-label">营业时间</label><input class="st-input" data-f="hours" value="${esc(sec.hours)}" /></div>
      <details class="st-more">
        <summary>门店实拍图与底部提示</summary>
        <div class="st-more-body">
          <div data-store-img></div>
          <div class="st-field"><label class="st-label">温馨提示</label><textarea class="st-textarea" data-f="notice">${esc(sec.notice)}</textarea></div>
        </div>
      </details>`;
  }

  card.querySelectorAll('[data-f]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const k = inp.dataset.f;
      commitTextInput((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s[k] = e.target.value;
      });
    });
  });

  mountImageUploader(card.querySelector('[data-store-img]'), {
    label: '顶部通用门头图（选填）',
    spec: '702×320',
    value: sec.image,
    placeholder: '选填',
    onChange: (val) => {
      commitChange((cfg) => {
        const s = cfg.sections.find((x) => x.id === sec.id);
        if (s) s.image = val;
      });
    }
  });
  body.appendChild(card);
}

/** 8. 右下角彩蛋 */
function renderEggInspector() {
  const egg = config.global.floatingEgg;
  rightInspectorEl.innerHTML = `
    <div class="st-inspector-head">
      <h3>🎁 右下角领币彩蛋</h3>
      <label class="st-mini-switch">
        <input type="checkbox" id="eggEnableTop" ${egg.enabled ? 'checked' : ''} />
        <span></span>
      </label>
    </div>
    <div class="st-inspector-body">
      <div class="st-card">
        <div id="eggIconUploader"></div>
        <div class="st-field"><label class="st-label">小气泡字</label><input class="st-input" data-ef="label" value="${esc(egg.label)}" /></div>
        <div class="st-field"><label class="st-label">核心福利文案</label><input class="st-input" data-ef="highlightText" value="${esc(egg.highlightText)}" /></div>
        <details class="st-more">
          <summary>弹窗标题、规则与顶部海报</summary>
          <div class="st-more-body">
            <div class="st-field"><label class="st-label">弹窗标题</label><input class="st-input" data-ef="modalTitle" value="${esc(egg.modalTitle)}" /></div>
            <div class="st-field"><label class="st-label">弹窗副标题</label><input class="st-input" data-ef="modalSubtitle" value="${esc(egg.modalSubtitle)}" /></div>
            <div class="st-field"><label class="st-label">领取规则</label><textarea class="st-textarea" data-ef="rules">${esc(egg.rules)}</textarea></div>
            <div id="eggPosterUploader"></div>
          </div>
        </details>
      </div>
    </div>`;

  rightInspectorEl.querySelector('#eggEnableTop').addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.floatingEgg.enabled = e.target.checked));
  });
  rightInspectorEl.querySelectorAll('[data-ef]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const k = inp.dataset.ef;
      commitTextInput((cfg) => (cfg.global.floatingEgg[k] = e.target.value));
    });
  });

  mountImageUploader(rightInspectorEl.querySelector('#eggIconUploader'), {
    label: '悬浮小图标（可换透明PNG/GIF）',
    spec: '160×160',
    value: egg.image,
    placeholder: '默认礼盒',
    onChange: (val) => commitChange((cfg) => (cfg.global.floatingEgg.image = val))
  });
  mountImageUploader(rightInspectorEl.querySelector('#eggPosterUploader'), {
    label: '弹窗顶部海报',
    spec: '750×540',
    value: egg.posterImage,
    placeholder: '选填',
    onChange: (val) => commitChange((cfg) => (cfg.global.floatingEgg.posterImage = val))
  });
}

// ============================================================================
// 通用条目列表手风琴
// ============================================================================

function renderItemsContainer(parent, sec, { title, addLabel, createNew, renderItemBody }) {
  const wrap = document.createElement('div');
  wrap.className = 'st-card';

  const items = sec.items || [];
  if (items.length && !items.some((it) => expandedItems.has(it.id))) {
    expandedItems.add(items[0].id);
  }

  wrap.innerHTML = `
    <div class="st-card-title">
      <span>${esc(title)}（${items.length}）</span>
      <button type="button" class="st-btn st-btn--soft st-btn--sm" data-add-item>${esc(addLabel)}</button>
    </div>
    <div class="st-items-stack" style="display:flex;flex-direction:column;gap:7px;"></div>`;

  const stack = wrap.querySelector('.st-items-stack');
  const stores = getActiveStores();

  items.forEach((item, idx) => {
    const isOpen = expandedItems.has(item.id);
    const scoped = getValidStoreIds(item, stores);
    const storeMini =
      stores.length && scoped.length > 0 && scoped.length < stores.length
        ? `<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:#EFF6FF;color:#1D4ED8;flex-shrink:0;">${
            scoped.length === 1 ? esc(stores.find((s) => s.id === scoped[0])?.name || '限1店') : `限${scoped.length}店`
          }</span>`
        : '';

    const card = document.createElement('div');
    card.className = `st-item-card${isOpen ? '' : ' is-collapsed'}`;
    card.innerHTML = `
      <div class="st-item-head">
        <div class="st-item-head-left">
          ${item.image ? `<img class="st-item-mini-thumb" src="${esc(item.image)}" alt="" />` : `<span>🖼️</span>`}
          <span class="st-item-title">${idx + 1}. ${esc(item.title || item.label || '未命名')}</span>
          ${storeMini}
        </div>
        <div class="st-layer-ops">
          <button type="button" class="st-icon-btn" data-iop="up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="st-icon-btn" data-iop="down" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="st-icon-btn st-icon-btn--danger" data-iop="del">✕</button>
        </div>
      </div>
      <div class="st-item-body"></div>`;

    card.querySelector('.st-item-head').addEventListener('click', (e) => {
      if (e.target.closest('.st-icon-btn')) return;
      if (expandedItems.has(item.id)) expandedItems.delete(item.id);
      else expandedItems.add(item.id);
      card.classList.toggle('is-collapsed');
    });

    card.querySelectorAll('[data-iop]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const op = btn.dataset.iop;
        commitChange((cfg) => {
          const s = cfg.sections.find((x) => x.id === sec.id);
          if (!s?.items) return;
          if (op === 'up' && idx > 0) {
            const [m] = s.items.splice(idx, 1);
            s.items.splice(idx - 1, 0, m);
          } else if (op === 'down' && idx < s.items.length - 1) {
            const [m] = s.items.splice(idx, 1);
            s.items.splice(idx + 1, 0, m);
          } else if (op === 'del') {
            s.items.splice(idx, 1);
          }
        });
      });
    });

    renderItemBody(card.querySelector('.st-item-body'), item, idx);
    stack.appendChild(card);
  });

  wrap.querySelector('[data-add-item]').addEventListener('click', () => {
    const fresh = createNew();
    expandedItems.add(fresh.id);
    commitChange((cfg) => {
      const s = cfg.sections.find((x) => x.id === sec.id);
      if (s) {
        s.items = s.items || [];
        s.items.push(fresh);
      }
    });
    showToast('已新增一项');
  });

  parent.appendChild(wrap);
}

function bindItemFields(container, secId, idx, { syncLayersOnLabel = false } = {}) {
  container.querySelectorAll('[data-k]').forEach((inp) => {
    const evt = inp.tagName === 'SELECT' ? 'change' : 'input';
    inp.addEventListener(evt, (e) => {
      const key = inp.dataset.k;
      const val = inp.type === 'number' ? Number(e.target.value) : e.target.value;
      commitTextInput(
        (cfg) => {
          const s = cfg.sections.find((x) => x.id === secId);
          if (s?.items?.[idx]) s.items[idx][key] = val;
        },
        { syncLayers: syncLayersOnLabel && key === 'label' }
      );
      if (key === 'title' || key === 'label') {
        const headTitle = container.closest('.st-item-card')?.querySelector('.st-item-title');
        if (headTitle) headTitle.textContent = `${idx + 1}. ${val || '未命名'}`;
      }
    });
  });
}

// ============================================================================
// 顶部工具栏、下拉菜单与弹窗
// ============================================================================

function bindGlobalToolbar() {
  document.querySelectorAll('[data-left-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const name = tab.dataset.leftTab;
      document.querySelectorAll('[data-left-tab]').forEach((t) => t.classList.toggle('is-active', t === tab));
      document.getElementById('paneLayers').classList.toggle('is-active', name === 'layers');
      document.getElementById('paneStores').classList.toggle('is-active', name === 'stores');
      document.getElementById('paneTheme').classList.toggle('is-active', name === 'theme');
    });
  });

  const moreDropdown = document.getElementById('moreDropdown');
  document.getElementById('btnMoreMenu').addEventListener('click', (e) => {
    e.stopPropagation();
    moreDropdown.classList.toggle('is-open');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#moreDropdown')) moreDropdown.classList.remove('is-open');
  });

  document.getElementById('btnToggleAddMenu').addEventListener('click', () => {
    addPopoverEl.classList.toggle('is-open');
  });

  btnSelectEgg.addEventListener('click', (e) => {
    if (e.target.closest('.st-mini-switch')) return;
    selectEgg();
  });
  toggleEggQuick.addEventListener('change', (e) => {
    commitChange((cfg) => (cfg.global.floatingEgg.enabled = e.target.checked));
  });

  document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      previewMode = btn.dataset.previewMode;
      document.querySelectorAll('[data-preview-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateStageHint();
      renderPhone({ preserveScroll: true });
    });
  });

  btnUndo.addEventListener('click', () => {
    if (!undoStack.length) return;
    redoStack.push(cloneConfig(config));
    config = undoStack.pop();
    updateHistoryButtons();
    renderPreviewStoreSelect();
    renderPhone({ preserveScroll: true });
    renderLayerList();
    renderStoresInspector();
    renderThemeInspector();
    renderRightInspector();
    scheduleSave();
    showToast('已撤销');
  });

  btnRedo.addEventListener('click', () => {
    if (!redoStack.length) return;
    undoStack.push(cloneConfig(config));
    config = redoStack.pop();
    updateHistoryButtons();
    renderPreviewStoreSelect();
    renderPhone({ preserveScroll: true });
    renderLayerList();
    renderStoresInspector();
    renderThemeInspector();
    renderRightInspector();
    scheduleSave();
    showToast('已重做');
  });

  document.getElementById('btnExport').addEventListener('click', () => {
    moreDropdown.classList.remove('is-open');
    downloadConfigJson(config, 'config.json');
    showToast('💾 已导出 config.json');
  });

  const importInput = document.getElementById('importFileInput');
  document.getElementById('btnImport').addEventListener('click', () => {
    moreDropdown.classList.remove('is-open');
    importInput.click();
  });
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = migrateConfig(JSON.parse(await file.text()));
      pushUndoSnapshot(config);
      config = parsed;
      selectedTarget = { kind: 'section', id: config.sections[0]?.id || null };
      renderPreviewStoreSelect();
      renderPhone({ preserveScroll: false });
      renderLayerList();
      renderStoresInspector();
      renderThemeInspector();
      renderRightInspector();
      scheduleSave();
      showToast('📂 已导入配置');
    } catch (err) {
      showToast(`导入失败：${err.message}`);
    } finally {
      importInput.value = '';
    }
  });

  document.getElementById('btnReset').addEventListener('click', async () => {
    moreDropdown.classList.remove('is-open');
    if (!confirm('确定恢复到默认演示内容吗？')) return;
    pushUndoSnapshot(config);
    config = await resetConfig();
    previewStoreId = 'all';
    selectedTarget = { kind: 'section', id: config.sections[0]?.id || null };
    updateStageHint();
    renderPreviewStoreSelect();
    renderPhone({ preserveScroll: false });
    renderLayerList();
    renderStoresInspector();
    renderThemeInspector();
    renderRightInspector();
    saveStatus.textContent = '已恢复默认';
    showToast('🔄 已恢复初始演示');
  });

  const specsModal = document.getElementById('specsModal');
  document.getElementById('specsTableWrap').innerHTML = `
    <table class="st-specs-table">
      <thead>
        <tr>
          <th style="width:28%;">图片位置</th>
          <th style="width:24%;">推荐尺寸（750px基准）</th>
          <th style="width:15%;">格式</th>
          <th>说明</th>
        </tr>
      </thead>
      <tbody>
        ${DESIGNER_SPECS.map(
          (row) => `
          <tr>
            <td><strong>${esc(row.slot)}</strong></td>
            <td><span class="st-spec-badge">${esc(row.size)}</span></td>
            <td>${esc(row.format)}</td>
            <td style="color:#475569;">${esc(row.note)}</td>
          </tr>`
        ).join('')}
      </tbody>
    </table>`;

  document.getElementById('btnSpecs').addEventListener('click', () => specsModal.classList.add('is-open'));
  document.getElementById('btnCloseSpecs').addEventListener('click', () => specsModal.classList.remove('is-open'));
  specsModal.addEventListener('click', (e) => {
    if (e.target === specsModal) specsModal.classList.remove('is-open');
  });
  document.getElementById('btnCopySpecs').addEventListener('click', async () => {
    const lines = [
      '【骑士玩国 · H5 设计师切图尺寸表（750px 宽基准）】',
      ...DESIGNER_SPECS.map((r, i) => `${i + 1}. ${r.slot}：${r.size}｜${r.format}`)
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      showToast('📋 尺寸清单已复制，直接发给设计师即可');
    } catch (_) {
      showToast('请查看同目录《设计师切图尺寸规范.md》');
    }
  });
}

async function boot() {
  config = await loadConfig();
  selectedTarget = { kind: 'section', id: config.sections?.[0]?.id || null };
  renderAddSectionButtons();
  bindGlobalToolbar();
  renderPreviewStoreSelect();
  updateStageHint();
  renderLayerList();
  renderStoresInspector();
  renderThemeInspector();
  renderRightInspector();
  renderPhone({ preserveScroll: false });
}

boot();
