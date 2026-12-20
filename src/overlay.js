const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

const CD = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/';
const CD_STATIC = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/';
const TIERS_FR = {
  IRON: 'Fer', BRONZE: 'Bronze', SILVER: 'Argent', GOLD: 'Or', PLATINUM: 'Platine',
  EMERALD: 'Émeraude', DIAMOND: 'Diamant', MASTER: 'Maître', GRANDMASTER: 'Grand Maître',
  CHALLENGER: 'Challenger', UNRANKED: 'Non classé',
};
const POS_LABEL = { top: 'Top', jungle: 'Jungle', middle: 'Mid', bottom: 'ADC', utility: 'Support', mid: 'Mid', adc: 'ADC', support: 'Support', aram: 'ARAM' };

const ROLE_SVG = {
  auto: '<svg viewBox="0 0 18 18" fill="none"><polygon points="9,1.5 16.5,9 9,16.5 1.5,9" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/></svg>',
  top: '<svg viewBox="0 0 18 18" fill="none"><path d="M2.5 2.5H14.5L11.8 5.2H5.2V11.8L2.5 14.5V2.5Z" fill="currentColor"/><path d="M15.5 15.5H6.5L8.8 13.2H13.2V8.8L15.5 6.5V15.5Z" fill="currentColor" opacity="0.28"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.45"/></svg>',
  jungle: '<svg viewBox="0 0 18 18" fill="none"><path d="M4 15C4 9.8 6.8 5.2 11.5 2.5C9.7 6.8 9.5 10.6 10.6 15H4Z" fill="currentColor"/><path d="M14.2 15C14.2 11 12.7 7.8 9.8 5.6C11.3 8.8 11.8 11.8 11.6 15H14.2Z" fill="currentColor" opacity="0.65"/><path d="M3 15C3 11.6 4.1 8.8 6.4 6.8C5.3 9.4 5 12.1 5.2 15H3Z" fill="currentColor" opacity="0.5"/></svg>',
  middle: '<svg viewBox="0 0 18 18" fill="none"><path d="M2.5 13.2L13.2 2.5H15.5V4.8L4.8 15.5H2.5V13.2Z" fill="currentColor"/><path d="M2.5 2.5H9.5L7.3 4.7H4.7V7.3L2.5 9.5V2.5Z" fill="currentColor" opacity="0.3"/><path d="M15.5 15.5H8.5L10.7 13.3H13.3V10.7L15.5 8.5V15.5Z" fill="currentColor" opacity="0.3"/></svg>',
  bottom: '<svg viewBox="0 0 18 18" fill="none"><path d="M15.5 15.5H3.5L6.2 12.8H12.8V6.2L15.5 3.5V15.5Z" fill="currentColor"/><path d="M2.5 2.5H11.5L9.2 4.8H4.8V9.2L2.5 11.5V2.5Z" fill="currentColor" opacity="0.28"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.45"/></svg>',
  utility: '<svg viewBox="0 0 18 18" fill="none"><path d="M9 3.2L11.2 6.8L9 14.8L6.8 6.8L9 3.2Z" fill="currentColor"/><path d="M2 5.4H6.2L7.4 8.2L4.2 10.2L2 5.4Z" fill="currentColor" opacity="0.72"/><path d="M16 5.4H11.8L10.6 8.2L13.8 10.2L16 5.4Z" fill="currentColor" opacity="0.72"/></svg>',
};
ROLE_SVG.mid = ROLE_SVG.middle;
ROLE_SVG.adc = ROLE_SVG.bottom;
ROLE_SVG.support = ROLE_SVG.utility;

const TAG_ICONS = {
  otp: '<svg viewBox="0 0 16 16" fill="none"><path d="M2 12.5L3.2 5L6.2 8.2L8 3L9.8 8.2L12.8 5L14 12.5H2Z" fill="currentColor"/><path d="M2.5 14H13.5" stroke="currentColor" stroke-width="1.5"/></svg>',
  main: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 1.5L10 5.6L14.5 6.2L11.2 9.3L12 13.8L8 11.6L4 13.8L4.8 9.3L1.5 6.2L6 5.6L8 1.5Z" fill="currentColor"/></svg>',
  hot: '<svg viewBox="0 0 16 16" fill="none"><path d="M8.6 1.5C9.3 4.1 7.2 5.4 7.5 7.3C8.5 6.8 9.4 5.7 9.6 4.5C11.9 6.2 13 8.5 12.5 10.9C12.1 13.1 10.2 14.5 8 14.5C5.5 14.5 3.5 12.6 3.5 10C3.5 7.1 5.8 4.4 8.6 1.5Z" fill="currentColor"/></svg>',
  cold: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 1.5V14.5M2.4 4.8L13.6 11.2M13.6 4.8L2.4 11.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  first: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 1.6L14.4 13.4H1.6L8 1.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 5.8V9.3M8 11.4V11.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  lowgames: '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8.3L10.5 9.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  smurf: '<svg viewBox="0 0 16 16" fill="none"><path d="M9.4 1.3L3.3 9H7.8L6.6 14.7L12.7 7H8.2L9.4 1.3Z" fill="currentColor"/></svg>',
  autofill: '<svg viewBox="0 0 16 16" fill="none"><path d="M2.2 5.2H12.2L9.8 2.8M13.8 10.8H3.8L6.2 13.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  duo1: '<svg viewBox="0 0 16 16" fill="none"><circle cx="5.8" cy="8" r="3.6" stroke="currentColor" stroke-width="1.6"/><circle cx="10.2" cy="8" r="3.6" stroke="currentColor" stroke-width="1.6"/></svg>',
  duo2: '<svg viewBox="0 0 16 16" fill="none"><circle cx="5.8" cy="8" r="3.6" stroke="currentColor" stroke-width="1.6"/><circle cx="10.2" cy="8" r="3.6" stroke="currentColor" stroke-width="1.6"/></svg>',
  bot: '<svg viewBox="0 0 16 16" fill="none"><rect x="2.8" y="4.5" width="10.4" height="8.2" stroke="currentColor" stroke-width="1.4"/><path d="M8 2V4.5M5.8 8.3H6.2M9.8 8.3H10.2M5.8 10.7H10.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
};

function renderTagBadge(t) {
  const svg = t.kind === 'role' ? (ROLE_SVG[t.role] || ROLE_SVG.auto) : (TAG_ICONS[t.kind] || '');
  const tip = t.tip ? `data-tip="${esc(t.tip)}"` : '';
  return `<span class="s-tag ${esc(t.kind)}" ${tip}>${svg ? `<span class="st-medallion">${svg}</span>` : ''}<span class="st-label">${esc(t.label)}</span></span>`;
}

function normTier(raw) {
  const k = String(raw || '').trim().toUpperCase();
  return TIERS_FR[k] ? k : 'UNRANKED';
}
function formatRankFr(tier, div, lp) {
  const k = normTier(tier);
  if (k === 'UNRANKED') return 'Non classé';
  const base = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(k) || !div ? TIERS_FR[k] : `${TIERS_FR[k]} ${div}`;
  return lp != null && lp !== '' ? `${base} · ${lp} LP` : base;
}
function miniCrest(tier) {
  return `${CD_STATIC}ranked-mini-crests/${normTier(tier).toLowerCase()}.svg`;
}
function splashUrl(cid) {
  return cid ? `${CD}v1/champion-splashes/${cid}/${cid}000.jpg` : '';
}
function wrCls(wr) {
  if (wr == null) return '';
  if (wr >= 60) return 'wr-top';
  if (wr >= 53) return 'wr-hi';
  if (wr <= 47) return 'wr-lo';
  return '';
}
function formatHk(hk) {
  return String(hk || 'Alt+X').replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' + ');
}

// Une seule fois : oublie les calibrages manuels faits quand la taille du HUD n'était pas détectée
if (!localStorage.getItem('ovHudScaleDetectFix')) {
  localStorage.removeItem('ovPos_skillHudV2');
  localStorage.removeItem('ovSkillScaleMult');
  localStorage.setItem('ovHudScaleDetectFix', '1');
}

const state = {
  panelOpen: false,
  previewActive: false,
  previewMode: '',
  hotkey: 'Alt+X',
  champHeads: true,
  skillHighlight: true,
  skillHighlightMode: 'onLevelUp',
  keyLayout: 'azerty',
  lolHudScale: 0.48,
  skillScaleMult: Number.parseFloat(localStorage.getItem('ovSkillScaleMult')) || 1.0,
  tab: 'scouting',
  payload: null,
  buildKey: '',
  buildLoading: false,
  myBuild: null,
  myBuildKey: '',
  myBuildFetching: false,
  enemiesSig: '',
  skillWidgetSig: '',
};

function spellKeyLabel(k) {
  const up = String(k || '').toUpperCase();
  if (state.keyLayout === 'qwerty') return up;
  return { Q: 'A', W: 'Z', E: 'E', R: 'R' }[up] || up;
}

// ---------- Clics 100 % traversants hors zones interactives (piloté via hit-rects dans main.js) ----------
// En vraie partie, la surbrillance de sort (#skillUpWidget) n'est JAMAIS incluse dans les hit-rects :
// elle reste 100 % traversante afin que tous les clics sur le HUD LoL passent directement dans le jeu !
let dragState = null;
let hitRectsRaf = 0;

function reportHitRects() {
  hitRectsRaf = 0;
  const rects = [];
  const pushEl = (el, kind, pad = 4) => {
    if (!el || el.hidden) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rects.push({
        kind,
        left: Math.floor(r.left) - pad,
        top: Math.floor(r.top) - pad,
        right: Math.ceil(r.right) + pad,
        bottom: Math.ceil(r.bottom) + pad,
      });
    }
  };
  pushEl($('overlayPanel'), 'panel', 6);
  pushEl($('champHeadsWidget'), 'heads', 4);
  pushEl($('hudPreviewBanner'), 'banner', 6);
  if (state.previewActive && state.previewMode === 'hud') {
    pushEl($('skillUpWidget'), 'calib', 12);
  }
  window.api.setOverlayHitRects?.(rects);
}

let hitRectsTimer = 0;
function scheduleReportHitRects() {
  reportHitRects();
  if (!hitRectsRaf) {
    hitRectsRaf = requestAnimationFrame(reportHitRects);
  }
  if (hitRectsTimer) clearTimeout(hitRectsTimer);
  hitRectsTimer = setTimeout(reportHitRects, 160);
}

if (typeof ResizeObserver === 'function') {
  const ro = new ResizeObserver(() => scheduleReportHitRects());
  ['overlayPanel', 'champHeadsWidget', 'hudPreviewBanner', 'skillUpWidget'].forEach(id => {
    const el = $(id);
    if (el) ro.observe(el);
  });
}

// ---------- Positionnement & déplacement libre des widgets HUD ----------
function applySavedPosition(el, storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return;
    const pos = JSON.parse(raw);
    if (typeof pos?.left === 'number' && typeof pos?.top === 'number') {
      const maxX = Math.max(20, window.innerWidth - 80);
      const maxY = Math.max(20, window.innerHeight - 50);
      el.style.left = `${Math.max(4, Math.min(maxX, pos.left))}px`;
      el.style.top = `${Math.max(4, Math.min(maxY, pos.top))}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'none';
    }
  } catch {}
}

// ---------- Positionnement automatique du cadre de sorts sur le vrai HUD League of Legends ----------
function applyLolHudSpellGeometry() {
  const el = $('skillUpWidget');
  if (!el) return;
  const W = window.innerWidth || 1920;
  const H = window.innerHeight || 1080;
  const gs = typeof state.lolHudScale === 'number' ? state.lolHudScale : 0.48;
  // Mesuré sur le HUD réel (1080p, taille d'interface 13 %) : cases de 42 px espacées de 5 px, bloc centré 71,5 px
  // à gauche du milieu de l'écran, bas des cases à 52 px du bord. Le HUD va de 2/3 (taille 0) à 1 (taille 100).
  const baseScale = (H / 1080) * (2 + gs) / 3;
  const uiScale = baseScale * (state.skillScaleMult || 1.0);
  const slotSize = Math.max(24, Math.round(59.2 * uiScale));
  const slotGap = Math.max(3, Math.round(7 * uiScale));
  el.style.setProperty('--hud-slot-size', `${slotSize}px`);
  el.style.setProperty('--hud-slot-gap', `${slotGap}px`);

  // Si l'utilisateur a calibré manuellement la position du gabarit, on la respecte ; sinon calcul exact via GlobalScale
  const saved = localStorage.getItem('ovPos_skillHudV2');
  if (saved) {
    try {
      const pos = JSON.parse(saved);
      if (typeof pos?.left === 'number' && typeof pos?.top === 'number') {
        el.style.left = `${Math.max(4, Math.min(W - 80, pos.left))}px`;
        el.style.top = `${Math.max(4, Math.min(H - 30, pos.top))}px`;
        el.style.bottom = 'auto';
        el.style.transform = 'none';
        return;
      }
    } catch {}
  }

  const totalW = slotSize * 4 + slotGap * 3;
  const bottomFromEdge = Math.round(73.2 * baseScale);
  el.style.left = `${Math.round(W / 2 - 100.9 * baseScale - totalW / 2)}px`;
  el.style.top = `${Math.round(H - bottomFromEdge - slotSize)}px`;
  el.style.bottom = 'auto';
  el.style.transform = 'none';
}

function resetAllWidgetPositions() {
  localStorage.removeItem('ovPos_champHeads');
  localStorage.removeItem('ovPos_skillUp');
  localStorage.removeItem('ovPos_skillHudV2');
  localStorage.removeItem('ovSkillScaleMult');
  state.skillScaleMult = 1.0;
  const headsEl = $('champHeadsWidget');
  if (headsEl) {
    headsEl.style.left = '';
    headsEl.style.top = '';
    headsEl.style.right = '';
    headsEl.style.bottom = '';
    headsEl.style.transform = '';
  }
  applyLolHudSpellGeometry();
  scheduleReportHitRects();
}

function initDraggableWidget(widgetEl, handleEl, storageKey) {
  if (!widgetEl || !handleEl) return;
  applySavedPosition(widgetEl, storageKey);

  handleEl.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    const rect = widgetEl.getBoundingClientRect();
    widgetEl.style.left = `${rect.left}px`;
    widgetEl.style.top = `${rect.top}px`;
    widgetEl.style.right = 'auto';
    widgetEl.style.bottom = 'auto';
    widgetEl.style.transform = 'none';
    dragState = {
      el: widgetEl,
      storageKey,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
      width: rect.width,
      height: rect.height,
    };
    window.api.setOverlayDragging?.(true);
  });
}

window.addEventListener('mousemove', e => {
  if (!dragState) return;
  const nx = Math.max(4, Math.min(window.innerWidth - dragState.width - 4, dragState.origLeft + (e.clientX - dragState.startX)));
  const ny = Math.max(4, Math.min(window.innerHeight - dragState.height - 4, dragState.origTop + (e.clientY - dragState.startY)));
  dragState.el.style.left = `${Math.round(nx)}px`;
  dragState.el.style.top = `${Math.round(ny)}px`;
});

window.addEventListener('mouseup', () => {
  if (!dragState) return;
  const r = dragState.el.getBoundingClientRect();
  try {
    localStorage.setItem(dragState.storageKey, JSON.stringify({ left: Math.round(r.left), top: Math.round(r.top) }));
  } catch {}
  dragState = null;
  window.api.setOverlayDragging?.(false);
  scheduleReportHitRects();
});

initDraggableWidget($('champHeadsWidget'), $('champHeadsDragHandle'), 'ovPos_champHeads');
$('champHeadsWidget').classList.toggle('collapsed', localStorage.getItem('ovHeadsCollapsed') === '1');
function toggleHeadsCollapsed() {
  const collapsed = $('champHeadsWidget').classList.toggle('collapsed');
  localStorage.setItem('ovHeadsCollapsed', collapsed ? '1' : '0');
  hoverHeadAt(-1, -1);
  scheduleReportHitRects();
}
$('btnToggleHeads').onclick = toggleHeadsCollapsed;
window.api.onOverlayToggleHeads?.(toggleHeadsCollapsed);
// Le gabarit des 4 sorts n'est déplaçable à la souris QUE pendant le mode Aperçu/Calibrage HUD
$('skillUpWidget').addEventListener('mousedown', e => {
  if (!(state.previewActive && state.previewMode === 'hud') || e.button !== 0) return;
  e.preventDefault();
  const widgetEl = $('skillUpWidget');
  const rect = widgetEl.getBoundingClientRect();
  dragState = {
    el: widgetEl,
    storageKey: 'ovPos_skillHudV2',
    startX: e.clientX,
    startY: e.clientY,
    origLeft: rect.left,
    origTop: rect.top,
    width: rect.width,
    height: rect.height,
  };
  window.api.setOverlayDragging?.(true);
});
window.addEventListener('resize', () => {
  applyLolHudSpellGeometry();
  scheduleReportHitRects();
});
window.api.onOverlayResetPositions(resetAllWidgetPositions);

// ---------- Infobulle Hextech ----------
const tipEl = $('ovTooltip');
let tipTarget = null;
document.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-tip]');
  if (!t) return;
  tipTarget = t;
  tipEl.innerHTML = `<b>${esc(t.dataset.tip)}</b>${t.dataset.sub ? `<span>${esc(t.dataset.sub)}</span>` : ''}`;
  tipEl.classList.add('visible');
});
document.addEventListener('mousemove', e => {
  if (!tipTarget) return;
  const x = Math.min(window.innerWidth - 275, e.clientX + 14);
  const y = Math.min(window.innerHeight - 70, e.clientY + 14);
  tipEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
});
document.addEventListener('mouseout', e => {
  if (tipTarget && (!e.relatedTarget || !tipTarget.contains(e.relatedTarget))) {
    tipTarget = null;
    tipEl.classList.remove('visible');
  }
});

// ---------- Secours matériel anti-perte de clic en jeu (dédupliqué avec les événements DOM natifs) ----------
let lastNativeMouseAt = 0;
['mousedown', 'mouseup', 'click', 'contextmenu'].forEach(evName => {
  window.addEventListener(evName, () => {
    lastNativeMouseAt = Date.now();
  }, true);
});

window.api.onOverlayHwMouse?.(({ button, x, y }) => {
  setTimeout(() => {
    if (Date.now() - lastNativeMouseAt < 240) return;
    const el = document.elementFromPoint(x, y);
    if (!el) return;
    if (button === 'right') {
      el.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        button: 2,
      }));
    } else if (button === 'left') {
      const target = el.closest('button, [data-otab]') || el;
      if (typeof target.click === 'function') target.click();
    }
  }, 70);
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.panelOpen) {
    window.api.toggleOverlayPanel(false);
  }
});

// ---------- Navigation & fermeture ----------
$('btnOvClose').onclick = () => window.api.toggleOverlayPanel(false);
if ($('btnOvCalibrateHud')) {
  $('btnOvCalibrateHud').onclick = () => window.api.setOverlayPreview({ active: true, mode: 'hud' });
}
if ($('btnHudClosePreview')) $('btnHudClosePreview').onclick = () => window.api.setOverlayPreview(false);
if ($('btnHudResetPos')) $('btnHudResetPos').onclick = () => resetAllWidgetPositions();
if ($('btnSkillScaleDown')) {
  $('btnSkillScaleDown').onclick = () => {
    state.skillScaleMult = Math.max(0.65, Math.round((state.skillScaleMult - 0.04) * 100) / 100);
    localStorage.setItem('ovSkillScaleMult', String(state.skillScaleMult));
    applyLolHudSpellGeometry();
  };
}
if ($('btnSkillScaleUp')) {
  $('btnSkillScaleUp').onclick = () => {
    state.skillScaleMult = Math.min(1.5, Math.round((state.skillScaleMult + 0.04) * 100) / 100);
    localStorage.setItem('ovSkillScaleMult', String(state.skillScaleMult));
    applyLolHudSpellGeometry();
  };
}

$('ovTabs').onclick = e => {
  const btn = e.target.closest('button[data-otab]');
  if (!btn) return;
  state.tab = btn.dataset.otab;
  document.querySelectorAll('#ovTabs button').forEach(b => b.classList.toggle('active', b.dataset.otab === state.tab));
  $('ovTabScouting').hidden = state.tab !== 'scouting';
  $('ovTabBuild').hidden = state.tab !== 'build';
  if (state.tab === 'build') ensureInGameBuild();
};

function applyControlState(ctrl) {
  const prevLayout = state.keyLayout;
  state.panelOpen = !!ctrl.panelOpen;
  state.previewActive = !!ctrl.previewActive;
  state.previewMode = ctrl.previewMode || '';
  state.hotkey = ctrl.hotkey || 'Alt+X';
  if (typeof ctrl.champHeads === 'boolean') state.champHeads = ctrl.champHeads;
  if (typeof ctrl.skillHighlight === 'boolean') state.skillHighlight = ctrl.skillHighlight;
  if (ctrl.skillHighlightMode) state.skillHighlightMode = ctrl.skillHighlightMode;
  if (ctrl.keyLayout) state.keyLayout = ctrl.keyLayout;
  if (typeof ctrl.lolHudScale === 'number') state.lolHudScale = ctrl.lolHudScale;

  $('ovKeyCap').textContent = formatHk(state.hotkey);
  if (ctrl.headsHotkey) $('btnToggleHeads').title = `Replier / déplier (${formatHk(ctrl.headsHotkey)})`;
  $('overlayPanel').hidden = !state.panelOpen;
  const isCalib = state.previewActive && state.previewMode === 'hud';
  $('hudPreviewBanner').hidden = !isCalib;
  $('skillUpWidget').classList.toggle('is-calibrating', isCalib);
  applyLolHudSpellGeometry();

  if (prevLayout !== state.keyLayout) {
    state.buildKey = '';
    state.skillWidgetSig = '';
  }

  syncHudWidgets();
  scheduleReportHitRects();
  if (state.panelOpen && state.tab === 'build') ensureInGameBuild();
}

window.api.onOverlayControl(applyControlState);

// ============================================================================
// WIDGET PERMANENT 1 : TÊTES DES CHAMPIONS ALLIÉS & ADVERSES (infos complètes au survol)
// ============================================================================
function renderChampHeads() {
  const allies = state.payload?.allies ?? [];
  const enemies = state.payload?.enemies ?? [];
  const sig = [...allies, ...enemies].map(p => `${p.key}:${p.championId}:${p.scout ? 1 : 0}`).join('|');
  if (sig === state.enemiesSig) return;
  state.enemiesSig = sig;
  hoveredHead = '';
  $('champHeadCard').classList.remove('visible');
  $('champHeadsAllies').innerHTML = allies.map((p, idx) => renderHead(p, 'allies', idx)).join('');
  $('champHeadsList').innerHTML = enemies.map((p, idx) => renderHead(p, 'enemies', idx)).join('');
  scheduleReportHitRects();
}

function renderHead(p, team, idx) {
  const sc = p.scout;
  const ring = sc && !sc.isBot ? wrCls(sc.currentChamp?.games ? sc.currentChamp.winRate : sc.winRate) : '';
  return `<div class="ch-head ${ring} ${p.isMe ? 'me' : ''}" data-team="${team}" data-idx="${idx}">
    ${p.champIcon ? `<img class="ch-portrait" src="${esc(p.champIcon)}" alt="">` : '<div class="ch-portrait"></div>'}
    ${p.position && ROLE_SVG[p.position] ? `<span class="ch-role">${ROLE_SVG[p.position]}</span>` : ''}
    ${sc && !sc.isBot ? `<img class="ch-crest" src="${esc(miniCrest(sc.tier))}" alt="">` : ''}
  </div>`;
}

function renderHeadCard(p) {
  const sc = p.scout;
  const champMap = state.payload?.champMap;
  let body;
  if (p.isBot || sc?.isBot) {
    body = '<div class="chc-muted">Bot IA</div>';
  } else if (!sc) {
    body = '<div class="chc-muted">Analyse OP.GG en cours…</div>';
  } else {
    const cc = sc.currentChamp;
    const stat = (label, val, cls = '') => `<div class="chc-stat"><small>${label}</small><b class="${cls}">${val}</b></div>`;
    const mains = (sc.topChamps ?? []).slice(0, 3).map(c => {
      const ci = champMap?.[c.id];
      return `<div class="chc-main ${c.isCurrent ? 'current' : ''}">
        ${ci?.icon ? `<img src="${esc(ci.icon)}" alt="">` : ''}
        <b class="${wrCls(c.winRate)}">${Math.round(c.winRate ?? 0)}%</b>
        <small>${c.games}p · ${c.kda}</small>
      </div>`;
    }).join('');
    body = `
      <div class="chc-rank">
        <img src="${esc(miniCrest(sc.tier))}" alt="">
        <span>${esc(formatRankFr(sc.tier, sc.division, sc.lp))}</span>
      </div>
      <div class="chc-stats">
        ${stat('WR saison', sc.winRate != null ? `${Math.round(sc.winRate)}%` : '—', wrCls(sc.winRate))}
        ${stat('Parties', sc.games ?? '—')}
        ${stat(`WR ${esc(p.championName)}`, cc?.games ? `${Math.round(cc.winRate)}%` : '—', cc?.games ? wrCls(cc.winRate) : '')}
        ${stat('Parties · KDA', cc?.games ? `${cc.games} · ${cc.kda}` : '1re partie')}
      </div>
      ${(sc.tags ?? []).length ? `<div class="chc-tags">${sc.tags.map(renderTagBadge).join('')}</div>` : ''}
      ${mains ? `<div class="chc-sec">Champions les plus joués</div><div class="chc-mains">${mains}</div>` : ''}`;
  }
  return `
    <div class="chc-head">
      ${p.championId ? `<div class="chc-splash" style="background-image:url('${esc(splashUrl(p.championId))}')"></div>` : ''}
      ${p.champIcon ? `<img class="chc-icon" src="${esc(p.champIcon)}" alt="">` : ''}
      <div class="chc-id">
        <b>${esc(p.championName)}</b>
        <span>${esc(sc?.riotId || p.displayName || '')}</span>
      </div>
      ${p.position && ROLE_SVG[p.position] ? `<span class="chc-role">${ROLE_SVG[p.position]}</span>` : ''}
    </div>
    <div class="chc-body">
      ${body}
      <div class="chc-live">
        <span>${p.kills} / <em>${p.deaths}</em> / ${p.assists}</span>
        <span>${p.cs} CS · Niv. ${p.level || 1}</span>
      </div>
    </div>`;
}

// Survol : piloté par le DOM et, en secours (clics/survols absorbés en jeu), par la position du curseur envoyée par main.js
let hoveredHead = '';
function hoverHeadAt(x, y) {
  const head = x < 0 || $('champHeadsWidget').hidden ? null : document.elementFromPoint(x, y)?.closest('.ch-head');
  const id = head ? `${head.dataset.team}:${head.dataset.idx}` : '';
  if (id === hoveredHead) return;
  hoveredHead = id;
  document.querySelectorAll('.ch-head.hover').forEach(h => h.classList.remove('hover'));
  const card = $('champHeadCard');
  const p = head && state.payload?.[head.dataset.team]?.[Number(head.dataset.idx)];
  if (!head || !p) {
    card.classList.remove('visible');
    return;
  }
  head.classList.add('hover');
  card.innerHTML = renderHeadCard(p);
  const r = head.getBoundingClientRect();
  const cw = card.offsetWidth;
  const left = r.left - cw - 12 >= 4 ? r.left - cw - 12 : r.right + 12;
  card.style.left = `${Math.round(left)}px`;
  card.style.top = `${Math.round(Math.max(4, Math.min(window.innerHeight - card.offsetHeight - 4, r.top - 10)))}px`;
  card.classList.add('visible');
}
document.addEventListener('mousemove', e => hoverHeadAt(e.clientX, e.clientY));
document.addEventListener('mouseleave', () => hoverHeadAt(-1, -1));
window.api.onOverlayCursor?.(({ x, y }) => hoverHeadAt(x, y));

// ============================================================================
// WIDGET PERMANENT 2 : SURBRILLANCE D'AUGMENTATION DES SORTS (HUD + BUILD)
// ============================================================================
const UP_CROWN_SVG = '<svg viewBox="0 0 18 12" fill="none"><path d="M2 10L9 2L16 10H12.2L9 6.2L5.8 10H2Z" fill="currentColor"/></svg>';

function extendSkillsTo18(skills, priority) {
  const counts = { Q: 0, W: 0, E: 0, R: 0 };
  const out = [];
  for (const raw of (skills ?? [])) {
    const k = String(raw || '').toUpperCase();
    if (!counts.hasOwnProperty(k)) continue;
    const cap = k === 'R' ? 3 : 5;
    if (counts[k] < cap && out.length < 18) {
      out.push(k);
      counts[k]++;
    }
  }
  const prioOrder = [...new Set([...(priority ?? []).map(s => String(s).toUpperCase()), 'Q', 'W', 'E'])];
  while (out.length < 18) {
    const nextLvl = out.length + 1;
    if ((nextLvl === 6 || nextLvl === 11 || nextLvl >= 16) && counts.R < 3) {
      out.push('R');
      counts.R++;
      continue;
    }
    const pick = prioOrder.find(k => k !== 'R' && counts[k] < 5);
    if (!pick) break;
    out.push(pick);
    counts[pick]++;
  }
  return out;
}

function maxLegalSpellRank(k, champLevel) {
  if (k === 'R') return champLevel >= 16 ? 3 : champLevel >= 11 ? 2 : champLevel >= 6 ? 1 : 0;
  return Math.min(5, Math.ceil(Math.max(1, champLevel) / 2));
}

function computeNextSkillUpgrade(d, build) {
  if (!build?.skills?.length) return null;
  const fullOrder = extendSkillsTo18(build.skills, build.skillPriority);
  const myLevel = Math.max(1, Math.min(18, Number(d?.myLevel) || 1));
  const ab = d?.myAbilities;
  const ranks = ab
    ? { Q: Number(ab.Q || 0), W: Number(ab.W || 0), E: Number(ab.E || 0), R: Number(ab.R || 0) }
    : { Q: 0, W: 0, E: 0, R: 0 };
  const spent = ab ? (ranks.Q + ranks.W + ranks.E + ranks.R) : 0;
  const unspent = ab ? Math.max(0, myLevel - spent) : 1;
  const maxReached = spent >= 18;
  const targetLvl = unspent > 0 ? Math.min(18, spent + 1) : Math.min(18, myLevel + 1);
  const checkLvl = unspent > 0 ? myLevel : Math.min(18, myLevel + 1);

  const exp = { Q: 0, W: 0, E: 0, R: 0 };
  for (const s of fullOrder.slice(0, targetLvl)) exp[s] = (exp[s] || 0) + 1;

  const candidates = [...new Set([
    'R',
    fullOrder[targetLvl - 1],
    ...(build.skillPriority ?? []).map(x => String(x).toUpperCase()),
    'Q', 'W', 'E',
  ].filter(Boolean))];

  let targetKey = candidates.find(k => exp[k] > ranks[k] && ranks[k] < maxLegalSpellRank(k, checkLvl));
  if (!targetKey) targetKey = candidates.find(k => ranks[k] < maxLegalSpellRank(k, checkLvl));
  if (!targetKey) targetKey = fullOrder[targetLvl - 1] || 'Q';

  return { targetKey, targetLvl, unspent, spent, myLevel, ranks, maxReached, fullOrder };
}

async function ensureMyChampBuild() {
  const mc = state.payload?.myChampion;
  if (!mc?.id || !mc?.alias) return null;
  const pos = mc.isAram ? '' : (mc.position || '');
  const mode = mc.isAram ? 'aram' : 'ranked';
  const key = `${mc.id}|${pos}|${mode}`;
  if (state.myBuildKey === key && state.myBuild) return state.myBuild;
  if (state.myBuildFetching) return state.myBuild;

  state.myBuildFetching = true;
  try {
    const b = await window.api.getBuild({ id: mc.id, alias: mc.alias, position: pos, mode });
    state.myBuildKey = key;
    state.myBuild = b;
    state.skillWidgetSig = '';
    syncHudWidgets();
    return b;
  } catch {
    return null;
  } finally {
    state.myBuildFetching = false;
  }
}

function renderSkillUpWidget() {
  const d = state.payload;
  const b = state.myBuild;
  if (!d?.myChampion?.id || !b) return;

  const info = computeNextSkillUpgrade(d, b);
  if (!info) return;

  const isCalib = state.previewActive && state.previewMode === 'hud';
  const sig = `${d.myChampion.id}|${state.keyLayout}|${isCalib ? 1 : 0}|${info.targetKey}|${info.targetLvl}|${info.unspent}`;
  if (sig === state.skillWidgetSig) return;
  state.skillWidgetSig = sig;

  applyLolHudSpellGeometry();

  $('skillUpSlots').innerHTML = ['Q', 'W', 'E', 'R'].map(k => {
    const dispKey = spellKeyLabel(k);
    const isTarget = !info.maxReached && info.targetKey === k;
    const cls = isTarget ? (info.unspent > 0 ? 'is-upgrade-now' : 'is-upgrade-next') : '';
    return `<div class="sh-slot ${cls}">
      <span class="sh-ghost-key">${esc(dispKey)}</span>
      <span class="sh-chevron">${UP_CROWN_SVG}</span>
      <span class="sh-glow-frame"></span>
    </div>`;
  }).join('');
}

function syncHudWidgets() {
  const d = state.payload;
  const hideForPanel = state.panelOpen;
  // ZÉRO widget pendant l'écran de chargement des champions : attend que la partie ait réellement commencé (gameTime >= 3s)
  const inRiftReady = state.previewActive || !!(d && !d.loadingScreen && (Number(d.gameTime) || 0) >= 3);

  // 1) Têtes des champions adverses
  const showHeads = !hideForPanel && inRiftReady && state.champHeads && !!(d?.enemies?.length || d?.allies?.length);
  $('champHeadsWidget').hidden = !showHeads;
  if (showHeads) renderChampHeads();
  else hoverHeadAt(-1, -1);

  // 2) Surbrillance directe sur l'emplacement du sort à monter dans le HUD LoL
  let showSkill = false;
  if (!hideForPanel && inRiftReady && state.skillHighlight && d?.myChampion?.id) {
    if (!state.myBuild || !state.myBuildKey.startsWith(`${d.myChampion.id}|`)) {
      ensureMyChampBuild();
    }
    if (state.myBuild) {
      const info = computeNextSkillUpgrade(d, state.myBuild);
      if (info && !info.maxReached) {
        showSkill = state.previewActive || state.skillHighlightMode === 'always' || info.unspent > 0;
      }
    }
  }
  $('skillUpWidget').hidden = !showSkill;
  if (showSkill) renderSkillUpWidget();
  scheduleReportHitRects();
}

// ---------- Rendu 5v5 zéro chevauchement (hauteur fixe 88px + 3 compartiments isolés) ----------
function renderPlayerCard(p) {
  const sc = p.scout;
  const isBot = p.isBot || sc?.isBot;
  const roleIcon = p.position && ROLE_SVG[p.position]
    ? `<span class="ov-role-inline">${ROLE_SVG[p.position]}</span>` : '';

  let rankRight = '';
  let line2 = '';
  let line3 = '';

  if (isBot) {
    rankRight = renderTagBadge({ kind: 'bot', label: 'Bot IA' });
    line2 = '<div class="ov-mid-badges"><span class="ov-cur-stat">Partie contre l\'IA / Entraînement</span></div>';
  } else if (!sc) {
    rankRight = '<span class="ov-rank-txt" style="color:var(--muted)">Synchronisation…</span>';
    line2 = '<div class="ov-mid-badges"><span class="ov-cur-stat">Analyse OP.GG &amp; LCU en cours…</span></div>';
  } else {
    const rankStr = formatRankFr(sc.tier, sc.division, sc.lp);
    const wrStr = sc.winRate != null ? `${Math.round(sc.winRate)}% · ${sc.games}p` : '';
    rankRight = `
      <img class="ov-crest" src="${esc(miniCrest(sc.tier))}" alt="">
      <span class="ov-rank-txt">${esc(rankStr)}</span>
      ${wrStr ? `<span class="ov-wr-badge ${wrCls(sc.winRate)}">${esc(wrStr)}</span>` : ''}`;

    const badges = (sc.tags ?? []).slice(0, 3).map(renderTagBadge).join('');
    const cc = sc.currentChamp;
    const curStat = cc && cc.games > 0
      ? `<span class="ov-cur-stat"><b class="${wrCls(cc.winRate)}">${Math.round(cc.winRate)}% WR</b> · ${cc.games}p · <b>${cc.kda}</b> KDA</span>`
      : (normTier(sc.tier) === 'UNRANKED'
        ? '<span class="ov-cur-stat">Pas de classée sur ce champion</span>'
        : '<span class="ov-cur-stat">Aucune classée cette saison</span>');

    line2 = `<div class="ov-mid-badges">${badges}${curStat}</div>`;

    const mains = (sc.topChamps ?? []).slice(0, 3).map(c => {
      const cInfo = p.champMap?.[c.id];
      const tip = `${cInfo?.name || 'Champion'} — ${Math.round(c.winRate ?? 0)}% WR (${c.games} parties · ${c.kda} KDA)`;
      return `<span class="ov-main-chip ${c.isCurrent ? 'current' : ''}" data-tip="${esc(tip)}">
        ${cInfo?.icon ? `<img src="${esc(cInfo.icon)}" alt="">` : ''}
        <b class="${wrCls(c.winRate)}">${Math.round(c.winRate ?? 0)}%</b>
        <small>${c.games}p</small>
      </span>`;
    }).join('');

    if (mains) {
      line3 = `<div class="ov-mid-pool"><span class="ov-pool-lbl">Mains</span>${mains}</div>`;
    }
  }

  const splash = p.championId ? `style="background-image:url('${esc(splashUrl(p.championId))}')"` : '';

  return `<div class="ov-pcard ${p.isMe ? 'me' : ''}">
    <div class="ov-splash" ${splash}></div>

    <div class="ov-c-hero">
      <div class="ov-avatar-wrap">
        ${p.champIcon ? `<img class="ov-avatar" src="${esc(p.champIcon)}" alt="">` : '<div class="ov-avatar"></div>'}
        <span class="ov-lvl">${p.level || 1}</span>
      </div>
      <div class="ov-spells">
        ${p.spell1Icon ? `<img class="ov-sp" src="${esc(p.spell1Icon)}" data-tip="${esc(p.spell1Name || '')}" alt="">` : '<span class="ov-sp"></span>'}
        ${p.spell2Icon ? `<img class="ov-sp" src="${esc(p.spell2Icon)}" data-tip="${esc(p.spell2Name || '')}" alt="">` : '<span class="ov-sp"></span>'}
      </div>
      ${p.keystoneIcon ? `<img class="ov-perk" src="${esc(p.keystoneIcon)}" data-tip="${esc(p.keystoneName || '')}" alt="">` : ''}
    </div>

    <div class="ov-c-mid">
      <div class="ov-mid-top">
        <div class="ov-id-left">
          ${roleIcon}
          <span class="ov-cname">${esc(p.championName)}</span>
          <span class="ov-sname">${esc(sc?.riotId || p.displayName)}</span>
        </div>
        <div class="ov-rk-right">${rankRight}</div>
      </div>
      ${line2}
      ${line3}
    </div>

    <div class="ov-c-live">
      <div class="ov-kda-line">
        <b>${p.kills} / <em>${p.deaths}</em> / ${p.assists}</b>
        <span class="ov-cs">${p.cs} CS</span>
      </div>
      <div class="ov-items">
        ${(p.items ?? []).slice(0, 6).map(it => (it?.icon
          ? `<img class="ov-it filled" src="${esc(it.icon)}" data-tip="${esc(it.name || '')}" data-sub="${esc(it.cost || '')}" alt="">`
          : '<span class="ov-it"></span>')).join('')}
        ${(p.items ?? [])[6]?.icon
          ? `<img class="ov-it trinket filled" src="${esc(p.items[6].icon)}" data-tip="${esc(p.items[6].name || '')}" alt="">`
          : '<span class="ov-it trinket"></span>'}
      </div>
    </div>
  </div>`;
}

function avgWrOf(list) {
  // Moyenne uniquement sur les comptes classés ou ayant au moins 15 parties pour éviter qu'un smurf/non-classé à 10 parties ne fausse le WR d'équipe
  const rankedVals = list.map(p => p.scout).filter(sc => sc && !sc.isBot && sc.winRate != null && sc.wrSource === 'ranked').map(sc => sc.winRate);
  const vals = rankedVals.length ? rankedVals : list.map(p => p.scout?.winRate).filter(v => v != null);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

function renderOverlayPayload(d) {
  state.payload = d;
  if (!d) return;

  $('ovClock').textContent = d.loadingScreen ? 'CHARG.' : mmss(d.gameTime || 0);
  $('ovDragonVal').textContent = d.dragonReady ? 'Prêt' : (d.dragonText || 'Prêt');
  $('ovDragon').classList.toggle('ready', !!d.dragonReady);
  $('ovBaronVal').textContent = d.baronReady ? 'Prêt' : (d.baronText || '20:00');
  $('ovBaron').classList.toggle('ready', !!d.baronReady);

  const allyKills = d.allies.reduce((s, p) => s + (p.kills || 0), 0);
  const foeKills = d.enemies.reduce((s, p) => s + (p.kills || 0), 0);
  const allyWr = avgWrOf(d.allies);
  const foeWr = avgWrOf(d.enemies);

  $('ovAllyKills').textContent = `${allyKills}`;
  $('ovEnemyKills').textContent = `${foeKills}`;

  $('ovAllyPills').innerHTML = [
    allyWr != null ? `<span class="ov-tpill">WR moy. <b class="${wrCls(allyWr)}">${allyWr}%</b></span>` : '',
    d.allyAvgRank ? `<span class="ov-tpill">Moy. <b>${esc(d.allyAvgRank)}</b></span>` : '',
  ].join('');

  $('ovEnemyPills').innerHTML = [
    foeWr != null ? `<span class="ov-tpill">WR moy. <b class="${wrCls(foeWr)}">${foeWr}%</b></span>` : '',
    d.enemyAvgRank ? `<span class="ov-tpill">Moy. <b>${esc(d.enemyAvgRank)}</b></span>` : '',
  ].join('');

  const enrich = p => ({ ...p, champMap: d.champMap });
  $('ovAllies').innerHTML = d.allies.map(p => renderPlayerCard(enrich(p))).join('');
  $('ovEnemies').innerHTML = d.enemies.map(p => renderPlayerCard(enrich(p))).join('');

  syncHudWidgets();
  if (state.panelOpen && state.tab === 'build') ensureInGameBuild();
}

window.api.onOverlayData(renderOverlayPayload);

// ---------- Recommandations concrètes d'objets face aux 5 champions adverses ----------
const ENEMY_HEALERS = new Set([16, 36, 266, 233, 19, 8, 517, 350, 154, 50, 9, 267, 902, 420, 48, 2, 141, 887, 11, 75, 37, 147, 114, 58, 223]);
const ENEMY_TANKS = new Set([516, 14, 36, 31, 54, 223, 154, 113, 33, 89, 12, 201, 111, 72, 897, 98, 78, 57, 32, 3, 75, 106, 875, 420, 82, 122, 6]);
const ENEMY_SUPPRESS = new Set([90, 72, 19, 82]);
const ENEMY_HARD_CC = new Set([89, 111, 32, 113, 127, 22, 4, 25, 57, 33, 12, 53, 412, 110, 201]);
const ENEMY_ASSASSINS = new Set([238, 107, 121, 28, 91, 105, 84, 55, 7, 246, 56, 35, 950, 555]);

function inferOverlayBuildProfile(b, pos) {
  if (pos === 'support' || b.position === 'support') return 'support';
  const coreIds = (b.coreList?.[0]?.ids ?? b.core?.ids ?? []);
  if (coreIds.some(id => [3068, 6665, 3075, 3084, 2502, 4401].includes(id))) return 'tank';
  if (coreIds.some(id => [6655, 3157, 3089, 4645, 3115, 6653, 3118, 2503].includes(id))) return 'ap';
  if (pos === 'adc' || b.position === 'adc' || coreIds.some(id => [3031, 3085, 3036, 6672, 6673, 3094, 3508].includes(id))) return 'adc';
  return 'ad_fighter';
}

function computeOverlayAntiComp(b, d) {
  const enemyIds = (d?.enemies ?? []).map(e => Number(e.championId)).filter(id => id > 0);
  if (!enemyIds.length || !d?.itemMap) return { tips: [], highlightIds: new Set() };
  const profile = inferOverlayBuildProfile(b, d?.myChampion?.position);
  const pickFirstItem = ids => ids.find(id => d.itemMap[id]?.icon) || 0;
  const tips = [];

  const healers = enemyIds.filter(id => ENEMY_HEALERS.has(id));
  if (healers.length >= 1) {
    const cand = { adc: [3033, 3123], ad_fighter: [6609, 3033], ap: [3165, 3916], support: [3165, 3916], tank: [3075, 3076] }[profile];
    const itemId = pickFirstItem(cand);
    if (itemId) tips.push({ itemId, tag: 'ANTI-SOIN', reason: 'Réduit leurs gros soins / régénérations', enemies: healers.slice(0, 3) });
  }

  const tanks = enemyIds.filter(id => ENEMY_TANKS.has(id));
  if (tanks.length >= 2 && profile !== 'support' && profile !== 'tank') {
    const cand = { adc: [3036, 3153], ad_fighter: [3071, 6694], ap: [3135, 6653] }[profile] || [];
    const itemId = pickFirstItem(cand);
    if (itemId) tips.push({ itemId, tag: 'ANTI-TANK', reason: `Perce leurs ${tanks.length} tanks / sacs à PV`, enemies: tanks.slice(0, 3) });
  }

  const suppress = enemyIds.filter(id => ENEMY_SUPPRESS.has(id));
  const ccList = enemyIds.filter(id => ENEMY_SUPPRESS.has(id) || ENEMY_HARD_CC.has(id));
  if (suppress.length >= 1 || ccList.length >= 2) {
    const cand = { adc: [3139, 3140], support: [3222, 3111], ap: [3102, 3111], ad_fighter: [3111, 3139], tank: [3111] }[profile];
    const itemId = pickFirstItem(cand);
    if (itemId) tips.push({ itemId, tag: 'ANTI-CC', reason: suppress.length ? 'Purge leur suppression / contrôle ultime' : 'Contre leur chaîne de contrôles', enemies: (suppress.length ? suppress : ccList).slice(0, 3) });
  }

  const assassins = enemyIds.filter(id => ENEMY_ASSASSINS.has(id));
  if (tips.length < 3 && assassins.length >= 2) {
    const cand = { adc: [3026, 6673], ap: [3157], ad_fighter: [6333, 3053], support: [3190, 3109], tank: [3190, 3075] }[profile];
    const itemId = pickFirstItem(cand);
    if (itemId) tips.push({ itemId, tag: 'ANTI-BURST', reason: 'Survie indispensable contre leurs assassins', enemies: assassins.slice(0, 3) });
  }

  const finalTips = tips.slice(0, 3);
  return {
    tips: finalTips,
    highlightIds: new Set(finalTips.map(t => t.itemId)),
  };
}
async function ensureInGameBuild() {
  const d = state.payload;
  const host = $('ovBuildContent');
  if (!d?.myChampion?.id || !d?.myChampion?.alias) {
    host.innerHTML = '<div class="ov-bcard"><h4>Build OP.GG</h4><p>Aucun champion actif détecté.</p></div>';
    return;
  }
    const pos = d.myChampion.isAram ? '' : (d.myChampion.position || '');
  const mode = d.myChampion.isAram ? 'aram' : 'ranked';
  const upCheck = state.myBuild ? computeNextSkillUpgrade(d, state.myBuild) : null;
  const key = `${d.myChampion.id}|${pos}|${mode}|${state.keyLayout}|${upCheck?.targetLvl || d.myLevel || 1}|${upCheck?.targetKey || ''}`;
  if (state.buildKey === key || state.buildLoading) return;

  state.buildLoading = true;
  host.innerHTML = `<div class="ov-bcard"><h4>Chargement du build OP.GG de ${esc(d.myChampion.name)}…</h4></div>`;
  try {
    const b = await window.api.getBuild({
      id: d.myChampion.id,
      alias: d.myChampion.alias,
      position: pos,
      mode,
    });
    state.myBuild = b;
    state.myBuildKey = `${d.myChampion.id}|${pos}|${mode}`;
    const upInfo = computeNextSkillUpgrade(d, b);
    state.buildKey = `${d.myChampion.id}|${pos}|${mode}|${state.keyLayout}|${upInfo?.targetLvl || d.myLevel || 1}|${upInfo?.targetKey || ''}`;

    const itemImg = id => {
      const it = d.itemMap?.[id];
      return it?.icon ? `<img src="${esc(it.icon)}" data-tip="${esc(it.name || '')}" data-sub="${esc(it.cost || '')}" alt="">` : '';
    };
    const spellImg = id => {
      const sp = d.spellMap?.[id];
      return sp?.icon ? `<img src="${esc(sp.icon)}" data-tip="${esc(sp.name || '')}" alt="">` : '';
    };
    const pct = v => (v == null ? '' : `${(v * 100).toFixed(1).replace('.0', '')}%`);
    const splash = `style="background-image:url('${esc(splashUrl(d.myChampion.id))}')"`;

    const perks = b.runes?.perkIds ?? [];
    const primaryPerks = perks.slice(0, 4);
    const subPerks = perks.slice(4, 6);
    const shards = perks.slice(6, 9);

    const renderRuneRow = (id, isKeystone = false) => {
      const pk = d.perkMap?.[id];
      if (!pk) return '';
      return `<div class="ov-rune-row ${isKeystone ? 'keystone' : ''}">
        <img src="${esc(pk.icon)}" alt="">
        <span>${esc(pk.name)}</span>
      </div>`;
    };

    const skills15 = (b.skills ?? []).slice(0, 15);
    const curTargetLvl = state.skillHighlight && upInfo ? Math.min(15, upInfo.targetLvl) : 0;
    const curTargetKey = state.skillHighlight && upInfo ? upInfo.targetKey : '';
    const lvlHeadRow = `
      <div class="ov-sk-row">
        <span class="ov-sk-key" style="font-size:9px;color:var(--muted)">NIV</span>
        ${Array.from({ length: 15 }, (_, idx) => {
          const lv = idx + 1;
          return `<span class="ov-sk-lvl-head ${lv === curTargetLvl ? 'is-cur' : ''}">${lv}</span>`;
        }).join('')}
      </div>`;
    const skillMatrix = lvlHeadRow + ['Q', 'W', 'E', 'R'].map(letter => {
      const disp = spellKeyLabel(letter);
      return `
      <div class="ov-sk-row">
        <span class="ov-sk-key ${letter === curTargetKey ? 'is-target' : ''}">${esc(disp)}</span>
        ${Array.from({ length: 15 }, (_, idx) => {
          const lv = idx + 1;
          const on = skills15[idx]?.toUpperCase() === letter;
          const isNext = lv === curTargetLvl && (on || letter === curTargetKey);
          return `<span class="ov-sk-cell ${lv === curTargetLvl ? 'is-col' : ''} ${on ? `on ${letter.toLowerCase()}` : ''} ${on && isNext ? 'is-next' : ''}">${on ? lv : '·'}</span>`;
        }).join('')}
      </div>`;
    }).join('');

    const uniqueIds = ids => [...new Set(ids ?? [])];
    const renderOptGroup = (list, dedupe = false) => (list ?? []).slice(0, 2).map(opt => `
      <span class="ov-opt-group">
        ${(dedupe ? uniqueIds(opt.ids) : (opt.ids ?? [])).map(itemImg).join('')}
        ${opt.winRate != null ? `<span class="ov-opt-wr">${pct(opt.winRate)}</span>` : ''}
      </span>`).join('<span class="ov-or">ou</span>');

    const antiComp = computeOverlayAntiComp(b, d);

    const renderSitCol = (title, list) => `
      <div class="ov-sit-col">
        <span class="ov-sub-lbl">${title}</span>
        <div class="ov-sit-items">
          ${(list ?? []).slice(0, 4).map(it => {
            const id = it.ids?.[0];
            const meta = d.itemMap?.[id];
            if (!meta?.icon) return '';
            const isRec = antiComp.highlightIds.has(Number(id));
            return `<div class="ov-sit-row ${isRec ? 'is-anticomp' : ''}" data-tip="${esc(meta.name)}" data-sub="${esc(isRec ? `★ Recommandé contre leur compo · ${meta.cost || ''}` : (meta.cost || ''))}">
              <img src="${esc(meta.icon)}" alt="">
              <span class="ov-sit-name">${esc(meta.name)}</span>
              ${isRec ? '<span class="ov-ac-star">★</span>' : ''}
              <span class="ov-sit-wr">${pct(it.winRate)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;

    const antiCompBanner = antiComp.tips.length ? `
      <div class="ov-anticomp-box">
        <span class="ov-sub-lbl">Recommandé contre leur compo actuelle</span>
        <div class="ov-ac-grid">
          ${antiComp.tips.map(t => {
            const im = d.itemMap[t.itemId];
            const foes = t.enemies.map(eid => d.champMap?.[eid]?.icon
              ? `<img class="ov-ac-foe" src="${esc(d.champMap[eid].icon)}" data-tip="${esc(d.champMap[eid].name)}" alt="">` : '').join('');
            return `<div class="ov-ac-card" data-tip="${esc(im.name)}" data-sub="${esc(`${t.reason} · ${im.cost || ''}`)}">
              <img class="ov-ac-item" src="${esc(im.icon)}" alt="">
              <div class="ov-ac-copy">
                <div class="ov-ac-top"><span class="ov-ac-tag">${esc(t.tag)}</span><b>${esc(im.name)}</b></div>
                <small>${esc(t.reason)}</small>
              </div>
              <div class="ov-ac-foes">${foes}</div>
            </div>`;
          }).join('')}
        </div>
      </div>` : '';

    const renderCounterChips = (list, invert = false) => (list ?? []).slice(0, 4).map(c => {
      const ci = d.champMap?.[c.id];
      if (!ci) return '';
      const wr = invert ? 1 - c.winRate : c.winRate;
      return `<span class="ov-cnt-chip" data-tip="${esc(ci.name)} — ${c.games} parties">
        <img src="${esc(ci.icon)}" alt="">
        <b class="${wr >= 0.5 ? 'wr-hi' : 'wr-lo'}">${pct(wr)}</b>
      </span>`;
    }).join('');

    host.innerHTML = `
      <div class="ov-build-head">
        <div class="ov-bh-splash" ${splash}></div>
        <div class="ov-bh-left">
          ${d.myChampion.icon ? `<img src="${esc(d.myChampion.icon)}" alt="">` : ''}
          <div>
            <h3>${esc(d.myChampion.name)} · ${esc(POS_LABEL[b.position] || 'Build')}</h3>
            <div class="ov-bh-pills">
              ${b.stats?.tier != null ? `<span class="ov-pill gold">Tier ${b.stats.tier}</span>` : ''}
              ${b.stats?.winRate != null ? `<span class="ov-pill">Victoires : <b>${pct(b.stats.winRate)}</b></span>` : ''}
              ${b.stats?.pickRate != null ? `<span class="ov-pill">Pick : <b>${pct(b.stats.pickRate)}</b></span>` : ''}
              ${b.patch ? `<span class="ov-pill">Patch ${esc(b.patch)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="ov-bh-right">
          ${(b.spellsList ?? []).slice(0, 2).map(sp => `
            <div class="ov-spell-opt">
              ${(sp.ids ?? []).map(spellImg).join('')}
              ${sp.winRate != null ? `<small>${pct(sp.winRate)}</small>` : ''}
            </div>`).join('')}
        </div>
      </div>

      <div class="ov-build-grid">
        <div class="ov-bcard">
          <h4>Arbres de Runes &amp; Ordre des sorts (1–15)</h4>
          <div class="ov-trees">
            <div class="ov-tree-box">
              <span class="ov-tree-title">Arbre principal</span>
              ${primaryPerks.map((id, i) => renderRuneRow(id, i === 0)).join('')}
            </div>
            <div class="ov-tree-box">
              <span class="ov-tree-title">Secondaire &amp; Fragments</span>
              ${subPerks.map(id => renderRuneRow(id, false)).join('')}
              <div class="ov-shards">
                ${shards.map(id => {
                  const pk = d.perkMap?.[id];
                  return pk ? `<img class="ov-shard" src="${esc(pk.icon)}" data-tip="${esc(pk.name)}" alt="">` : '';
                }).join('')}
              </div>
            </div>
          </div>

          <div class="ov-prio-bar">
            <span>Ordre par niveau (${state.keyLayout === 'qwerty' ? 'QWERTY' : 'AZERTY'})</span>
            <div class="ov-prio-pills">
              ${(b.skillPriority ?? []).map(sk => `<span class="ov-prio-tag ${sk.toLowerCase()}">${esc(spellKeyLabel(sk))}</span>`).join('<span class="ov-arrow">›</span>')}
            </div>
          </div>
          <div class="ov-skill-table">${skillMatrix}</div>
        </div>

        <div class="ov-bcard">
          <h4>Progression d'objets &amp; Situationnels</h4>
          <div class="ov-top-items">
            <div class="ov-subbox">
              <span class="ov-sub-lbl">Objets de départ</span>
              <div class="ov-opt-list">${renderOptGroup(b.starterList, true)}</div>
            </div>
            <div class="ov-subbox">
              <span class="ov-sub-lbl">Choix de bottes (1er &amp; 2e)</span>
              <div class="ov-opt-list">${renderOptGroup(b.bootsList, true)}</div>
            </div>
          </div>

          <div class="ov-core-list">
            ${(b.coreList ?? []).slice(0, 2).map((c, idx) => `
              <div class="ov-core-card">
                <div class="ov-core-head"><span>Build principal #${idx + 1}</span><b>${pct(c.winRate)} WR</b></div>
                <div class="ov-core-chain">${c.ids.map(itemImg).join('<span class="ov-arrow">›</span>')}</div>
              </div>`).join('')}
          </div>

          ${antiCompBanner}

          <div class="ov-sit-grid">
            ${renderSitCol('4e objet', b.fourth)}
            ${renderSitCol('5e objet', b.fifth)}
            ${renderSitCol('6e objet', b.sixth)}
          </div>

          ${(b.counters?.weak?.length || b.counters?.strong?.length) ? `
            <div class="ov-counters-strip">
              <div class="ov-subbox">
                <span class="ov-sub-lbl">Redoutable contre toi (attention)</span>
                <div class="ov-cnt-list">${renderCounterChips(b.counters?.weak, false)}</div>
              </div>
              <div class="ov-subbox">
                <span class="ov-sub-lbl">Avantage pour toi</span>
                <div class="ov-cnt-list">${renderCounterChips(b.counters?.strong, false)}</div>
              </div>
            </div>` : ''}
        </div>
      </div>`;
  } catch (err) {
    host.innerHTML = `<div class="ov-bcard"><h4>Build indisponible</h4><p>${esc(err?.message || err)}</p></div>`;
  } finally {
    state.buildLoading = false;
  }
}

window.api.getOverlayConfig().then(applyControlState).catch(() => {});
