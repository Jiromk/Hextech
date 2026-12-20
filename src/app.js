const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const strip = html => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = x => (x == null ? '–' : `${(x * 100).toFixed(1).replace('.0', '')}%`);
const cleanErr = e => String(e?.message ?? e).replace(/^.*Error: /, '');

// Images CommunityDragon
const CD = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/';
const CD_STATIC = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/';
const asset = p => (p ? CD + p.replace('/lol-game-data/assets/', '').toLowerCase() : '');

const TIERS = {
  IRON: 'Fer', BRONZE: 'Bronze', SILVER: 'Argent', GOLD: 'Or', PLATINUM: 'Platine',
  EMERALD: 'Émeraude', DIAMOND: 'Diamant', MASTER: 'Maître', GRANDMASTER: 'Grand Maître',
  CHALLENGER: 'Challenger', UNRANKED: 'Non classé',
};
const TIER_ORDER = ['CHALLENGER', 'GRANDMASTER', 'MASTER', 'DIAMOND', 'EMERALD', 'PLATINUM', 'GOLD', 'SILVER', 'BRONZE', 'IRON', 'UNRANKED'];
const TIER_RANK_VAL = {
  UNRANKED: 0, IRON: 1, BRONZE: 2, SILVER: 3, GOLD: 4, PLATINUM: 5,
  EMERALD: 6, DIAMOND: 7, MASTER: 8, GRANDMASTER: 9, CHALLENGER: 10,
};
const DIV_VAL = { IV: 1, III: 2, II: 3, I: 4 };
const TIER_BAR = {
  CHALLENGER: ['#9a7726', '#ffe999'],
  GRANDMASTER: ['#8a222b', '#ff6470'],
  MASTER: ['#6d2d9e', '#d68fff'],
  DIAMOND: ['#2c4e9c', '#7ab0ff'],
  EMERALD: ['#186843', '#45e094'],
  PLATINUM: ['#186d6d', '#4ce3d8'],
  GOLD: ['#785a28', '#e6c36e'],
  SILVER: ['#546570', '#b7cad6'],
  BRONZE: ['#66402c', '#c98863'],
  IRON: ['#474340', '#968d86'],
  UNRANKED: ['#2c363d', '#5d6c75'],
};

const STYLE_THEMES = {
  8000: { color: '#c8aa6e', bg: 'rgba(200,170,110,0.09)' },
  8100: { color: '#dc4452', bg: 'rgba(220,68,82,0.09)' },
  8200: { color: '#7977f5', bg: 'rgba(121,119,245,0.09)' },
  8300: { color: '#48c4d4', bg: 'rgba(72,196,212,0.09)' },
  8400: { color: '#53c271', bg: 'rgba(83,194,113,0.09)' },
};
const QUEUES = { 400: 'Normale', 420: 'Solo/Duo', 430: 'Aveugle', 440: 'Flex', 450: 'ARAM', 490: 'Rapide', 1700: 'Arena' };
const POS_LABEL = { top: 'Top', jungle: 'Jungle', middle: 'Mid', bottom: 'ADC', utility: 'Support',
  mid: 'Mid', adc: 'ADC', support: 'Support', aram: 'ARAM' };

const CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none"><path d="M3.4 8.3L6.6 11.4L12.6 4.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS_SVG = '<svg viewBox="0 0 16 16" fill="none"><path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

// Emblèmes vectoriels de rôles
const ROLE_SVG = {
  auto: '<svg viewBox="0 0 18 18" fill="none"><polygon points="9,1.5 16.5,9 9,16.5 1.5,9" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/></svg>',
  top: '<svg viewBox="0 0 18 18" fill="none"><path d="M2.5 2.5H14.5L11.8 5.2H5.2V11.8L2.5 14.5V2.5Z" fill="currentColor"/><path d="M15.5 15.5H6.5L8.8 13.2H13.2V8.8L15.5 6.5V15.5Z" fill="currentColor" opacity="0.28"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.45"/></svg>',
  jungle: '<svg viewBox="0 0 18 18" fill="none"><path d="M4 15C4 9.8 6.8 5.2 11.5 2.5C9.7 6.8 9.5 10.6 10.6 15H4Z" fill="currentColor"/><path d="M14.2 15C14.2 11 12.7 7.8 9.8 5.6C11.3 8.8 11.8 11.8 11.6 15H14.2Z" fill="currentColor" opacity="0.65"/><path d="M3 15C3 11.6 4.1 8.8 6.4 6.8C5.3 9.4 5 12.1 5.2 15H3Z" fill="currentColor" opacity="0.5"/></svg>',
  middle: '<svg viewBox="0 0 18 18" fill="none"><path d="M2.5 13.2L13.2 2.5H15.5V4.8L4.8 15.5H2.5V13.2Z" fill="currentColor"/><path d="M2.5 2.5H9.5L7.3 4.7H4.7V7.3L2.5 9.5V2.5Z" fill="currentColor" opacity="0.3"/><path d="M15.5 15.5H8.5L10.7 13.3H13.3V10.7L15.5 8.5V15.5Z" fill="currentColor" opacity="0.3"/></svg>',
  bottom: '<svg viewBox="0 0 18 18" fill="none"><path d="M15.5 15.5H3.5L6.2 12.8H12.8V6.2L15.5 3.5V15.5Z" fill="currentColor"/><path d="M2.5 2.5H11.5L9.2 4.8H4.8V9.2L2.5 11.5V2.5Z" fill="currentColor" opacity="0.28"/><rect x="7.4" y="7.4" width="3.2" height="3.2" fill="currentColor" opacity="0.45"/></svg>',
  utility: '<svg viewBox="0 0 18 18" fill="none"><path d="M9 3.2L11.2 6.8L9 14.8L6.8 6.8L9 3.2Z" fill="currentColor"/><path d="M2 5.4H6.2L7.4 8.2L4.2 10.2L2 5.4Z" fill="currentColor" opacity="0.72"/><path d="M16 5.4H11.8L10.6 8.2L13.8 10.2L16 5.4Z" fill="currentColor" opacity="0.72"/></svg>',
  aram: '<svg viewBox="0 0 18 18" fill="none"><polygon points="9,1.8 11.4,6.8 16.5,9 11.4,11.2 9,16.2 6.6,11.2 1.5,9 6.6,6.8" stroke="currentColor" stroke-width="1.4" fill="currentColor" fill-opacity="0.2"/><circle cx="9" cy="9" r="2" fill="currentColor"/></svg>',
};
ROLE_SVG.mid = ROLE_SVG.middle;
ROLE_SVG.adc = ROLE_SVG.bottom;
ROLE_SVG.support = ROLE_SVG.utility;
const roleSvg = pos => ROLE_SVG[pos] ?? ROLE_SVG.auto;
document.querySelectorAll('.role-ico[data-role]').forEach(el => { el.innerHTML = roleSvg(el.dataset.role); });

const data = { champs: {}, perks: {}, styles: {}, items: {}, spells: {} };
let games = [];
let seasonChampMap = {};
let hydratedLpAccounts = new Set();
let lastAutoSelectedRiotId = '';
let gameFilter = 'all';
let gameQueueFilter = ''; // '' = toutes les files
let statsAt = 0;
let userPickedBuild = false;
let connectedRiotId = null;

// Noms publics uniquement (l'identifiant de connexion account_id reste strictement confidentiel)
const publicGameName = a => a?.gameName || 'Compte Riot';
const publicRiotId = a => a?.name || 'Compte Riot';

// ---------- Utilitaires de rang & d'emblèmes ----------
function normTierKey(raw) {
  const u = String(raw || '').trim().toUpperCase();
  return TIER_RANK_VAL[u] != null ? u : 'UNRANKED';
}

function formatTierFr(tierRaw, divRaw = '') {
  const k = normTierKey(tierRaw);
  if (k === 'UNRANKED') return 'Non classé';
  if (['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(k)) return TIERS[k];
  return divRaw ? `${TIERS[k]} ${divRaw}` : TIERS[k];
}

function formatPrevSeasonFr(str) {
  const s = String(str || '').trim();
  if (!s || s.toLowerCase() === 'unranked' || s === '...') return 'Non classé';
  const m = s.match(/^([A-Za-z]+)(?:\s+(I{1,3}|IV))?(?:\s+(\d+\s*LP))?$/i);
  if (!m) return s;
  const base = formatTierFr(m[1], m[2]?.toUpperCase() ?? '');
  return m[3] ? `${base} · ${m[3].replace(/\s+/g, ' ')}` : base;
}

function rankEmblemHtml(tierRaw, sizeCls = '') {
  const k = normTierKey(tierRaw);
  if (k === 'UNRANKED') {
    return `<span class="la-emblem la-emblem-unranked ${sizeCls}"><img src="${CD_STATIC}ranked-mini-crests/unranked.svg" alt=""></span>`;
  }
  return `<span class="la-emblem ${sizeCls}"><img src="${CD_STATIC}ranked-emblem/emblem-${k.toLowerCase()}.png" alt=""></span>`;
}

function miniCrestUrl(tierRaw) {
  return `${CD_STATIC}ranked-mini-crests/${normTierKey(tierRaw).toLowerCase()}.svg`;
}

function rankScore(tierRaw, divRaw, lpRaw) {
  const k = normTierKey(tierRaw);
  const t = TIER_RANK_VAL[k] ?? 0;
  if (t === 0) return -1;
  const d = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(k) ? 4 : (DIV_VAL[String(divRaw || '').toUpperCase()] ?? 0);
  const lp = Number.parseInt(lpRaw, 10) || 0;
  return t * 10000 + d * 1000 + lp;
}

function parseSeasonScore(str) {
  const m = String(str || '').match(/^([A-Za-z]+)(?:\s+(I{1,3}|IV))?(?:\s+(\d+)\s*LP)?/i);
  return m ? rankScore(m[1], m[2], m[3]) : -1;
}

function canDuoWith(acc, friendSpec) {
  if (!friendSpec) return true;
  if (acc.region === 'kr' && friendSpec === 'MASTER') return false;
  const k = normTierKey(acc.tier);
  if (['GRANDMASTER', 'CHALLENGER'].includes(k)) return false;
  if (k === 'UNRANKED') return ['IRON', 'BRONZE', 'SILVER', 'GOLD'].includes(friendSpec);

  const stepOf = (tk, dv) => {
    const tv = TIER_RANK_VAL[tk];
    if (tv === 8) return 29;
    return (tv - 1) * 4 + (DIV_VAL[dv || 'IV'] ?? 1);
  };
  const myStep = stepOf(k, String(acc.division || 'IV').toUpperCase());

  if (friendSpec === 'MASTER') return myStep >= 28 && acc.region !== 'kr';
  if (friendSpec.startsWith('DIAMOND_')) {
    const fDiv = friendSpec.split('_')[1];
    const fStep = stepOf('DIAMOND', fDiv);
    return Math.abs(myStep - fStep) <= 2 && myStep <= 29;
  }
  const myTier = TIER_RANK_VAL[k];
  if (friendSpec === 'IRON' || friendSpec === 'BRONZE') return myTier >= 1 && myTier <= 3;
  if (friendSpec === 'SILVER') return myTier >= 1 && myTier <= 4;
  if (friendSpec === 'GOLD') return myTier >= 3 && myTier <= 5;
  if (friendSpec === 'PLATINUM') return (myTier >= 4 && myTier <= 5) || (k === 'EMERALD' && ['IV', 'III'].includes(acc.division));
  if (friendSpec === 'EMERALD') return myTier === 6 || myTier === 5 || (k === 'DIAMOND' && ['IV', 'III'].includes(acc.division));
  return Math.abs(myTier - TIER_RANK_VAL[friendSpec]) <= 1;
}

// ---------- Infobulles flottantes style Client LoL ----------
function tipAttr(info) {
  if (!info || !info.title) return '';
  const attrs = [`data-tip-title="${esc(info.title)}"`];
  if (info.sub) attrs.push(`data-tip-sub="${esc(info.sub)}"`);
  if (info.cost) attrs.push(`data-tip-cost="${esc(info.cost)}"`);
  if (info.desc) attrs.push(`data-tip-desc="${esc(info.desc)}"`);
  if (info.html) attrs.push(`data-tip-html="${esc(info.html)}"`);
  if (info.icon) attrs.push(`data-tip-icon="${esc(info.icon)}"`);
  return attrs.join(' ');
}

const tooltipEl = $('hexTooltip');
let activeTipTarget = null;

function positionTooltip(x, y) {
  const pad = 12;
  const rect = tooltipEl.getBoundingClientRect();
  let left = x + 16;
  let top = y + 16;
  if (left + rect.width + pad > window.innerWidth) left = Math.max(pad, x - rect.width - 14);
  if (top + rect.height + pad > window.innerHeight) top = Math.max(pad, y - rect.height - 14);
  tooltipEl.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
}

document.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-tip-title]');
  if (!t) return;
  activeTipTarget = t;
  const { tipTitle, tipSub, tipCost, tipDesc, tipHtml, tipIcon } = t.dataset;
  tooltipEl.innerHTML = `
    <div class="ht-head">
      ${tipIcon ? `<img class="ht-ico" src="${esc(tipIcon)}" alt="">` : ''}
      <div class="ht-meta">
        <div class="ht-title-row">
          <b class="ht-title">${esc(tipTitle)}</b>
          ${tipCost ? `<span class="ht-cost">${esc(tipCost)}</span>` : ''}
        </div>
        ${tipSub ? `<span class="ht-sub">${esc(tipSub)}</span>` : ''}
      </div>
    </div>
    ${tipHtml ? `<div class="ht-desc ht-rich">${tipHtml}</div>` : tipDesc ? `<p class="ht-desc">${esc(tipDesc)}</p>` : ''}`;
  tooltipEl.classList.add('visible');
  positionTooltip(e.clientX, e.clientY);
});
document.addEventListener('mousemove', e => { if (activeTipTarget) positionTooltip(e.clientX, e.clientY); });
document.addEventListener('mouseout', e => {
  if (!activeTipTarget) return;
  if (e.relatedTarget && activeTipTarget.contains(e.relatedTarget)) return;
  activeTipTarget = null;
  tooltipEl.classList.remove('visible');
});

// ---------- Icônes SVG inline (trait 16px, currentColor) ----------
const ICO = (d, cls = 'ui-ico') => `<svg class="${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  check: '<path d="M3.2 8.4L6.4 11.4L12.8 4.8"/>',
  alert: '<path d="M8 2.2L14.2 13.2H1.8L8 2.2Z"/><path d="M8 6.4V9.2M8 11.2V11.3"/>',
  copy: '<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1"/><path d="M3 10.5V3.8C3 3.4 3.4 3 3.8 3H10.5"/>',
  trophy: '<path d="M5 2.5H11V6.2A3 3 0 0 1 5 6.2V2.5Z"/><path d="M5 3.8H2.8V5A2.2 2.2 0 0 0 5 7.2M11 3.8H13.2V5A2.2 2.2 0 0 1 11 7.2M8 9.2V11.6M5.4 13.5H10.6M6.2 13.5L6.6 11.6H9.4L9.8 13.5"/>',
  swords: '<path d="M2.5 2.5L10.6 10.6M2.5 2.5H5.2M2.5 2.5V5.2M13.5 2.5L5.4 10.6M13.5 2.5H10.8M13.5 2.5V5.2M9.4 12.2L11.8 9.8M6.6 12.2L4.2 9.8"/>',
  wheat: '<circle cx="8" cy="8" r="5.6"/><path d="M8 4.8V8L10.2 9.4"/>',
  star: '<path d="M8 1.8L9.9 5.7L14.2 6.3L11.1 9.3L11.8 13.6L8 11.6L4.2 13.6L4.9 9.3L1.8 6.3L6.1 5.7L8 1.8Z"/>',
  users: '<circle cx="6" cy="5.4" r="2.4"/><path d="M1.8 13.5C2.2 11.1 3.8 9.7 6 9.7S9.8 11.1 10.2 13.5"/><path d="M10.4 3.2A2.3 2.3 0 0 1 10.4 7.6M11.8 9.9C13.1 10.4 13.9 11.6 14.2 13.5"/>',
  flame: '<path d="M8 14.2C5.4 14.2 3.6 12.4 3.6 10C3.6 7.2 6.2 5.8 6.6 2.2C8.8 3.6 9.4 5.6 9.2 7.2C10 6.8 10.5 6 10.6 5.2C11.8 6.4 12.4 8 12.4 9.8C12.4 12.4 10.6 14.2 8 14.2Z"/>',
  coin: '<ellipse cx="8" cy="5" rx="5" ry="2.4"/><path d="M3 5V11C3 12.3 5.2 13.4 8 13.4S13 12.3 13 11V5M3 8C3 9.3 5.2 10.4 8 10.4S13 9.3 13 8"/>',
  shield: '<path d="M8 1.6L13.6 3.8V8C13.6 11 11.3 13.3 8 14.4C4.7 13.3 2.4 11 2.4 8V3.8L8 1.6Z"/>',
  plug: '<path d="M5.5 1.8V5M10.5 1.8V5M3.8 5H12.2V7.6A4.2 4.2 0 0 1 3.8 7.6V5Z"/><path d="M8 11.8V14.2"/>',
  userPlus: '<circle cx="6.4" cy="5.4" r="2.5"/><path d="M1.8 13.5C2.2 11.1 4 9.7 6.4 9.7C7.6 9.7 8.6 10 9.4 10.6M12.2 8.6V13.2M9.9 10.9H14.5"/>',
  search: '<circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4L14 14"/>',
  download: '<path d="M8 2V10M4.8 6.9L8 10L11.2 6.9M2.5 11.5V13.5H13.5V11.5"/>',
  play: '<path d="M5 3.2L12 8L5 12.8V3.2Z"/>',
  dots: '<circle cx="3.5" cy="8" r="0.9" fill="currentColor"/><circle cx="8" cy="8" r="0.9" fill="currentColor"/><circle cx="12.5" cy="8" r="0.9" fill="currentColor"/>',
  book: '<path d="M8 4.2C6.6 3 4.6 2.6 2.2 2.8V12.6C4.6 12.4 6.6 12.8 8 14C9.4 12.8 11.4 12.4 13.8 12.6V2.8C11.4 2.6 9.4 3 8 4.2Z"/><path d="M8 4.2V14"/>',
};

// ---------- Notifications Toast style Client LoL ----------
function showToast(title, detail = '', ok = true) {
  const host = $('toastHost');
  const el = document.createElement('div');
  el.className = `client-toast ${ok ? 'ok' : 'err'}`;
  el.innerHTML = `
    <span class="toast-icon">${ICO(ok ? ICONS.check : ICONS.alert)}</span>
    <div class="toast-body">
      <strong>${esc(title)}</strong>
      ${detail ? `<span>${esc(detail)}</span>` : ''}
    </div>`;
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  }, 3400);
}

// ---------- Mise à jour automatique : notification persistante avec bouton de redémarrage ----------
function showUpdateReady(version) {
  if (!version || $('updateToast')) return;
  const el = document.createElement('div');
  el.id = 'updateToast';
  el.className = 'client-toast ok update-toast';
  el.innerHTML = `
    <span class="toast-icon">${ICO(ICONS.check)}</span>
    <div class="toast-body">
      <strong>Mise à jour ${esc(version)} prête</strong>
      <span>Elle s'installera au prochain lancement.</span>
    </div>
    <button type="button" class="btn btn-primary">Redémarrer</button>`;
  el.querySelector('button').onclick = () => api.restartForUpdate();
  $('toastHost').appendChild(el);
}
api.onUpdateReady(showUpdateReady);
api.getUpdateStatus().then(showUpdateReady).catch(() => {});

// ---------- Modale de confirmation ----------
function askConfirm(title, message, okLabel = 'Confirmer') {
  return new Promise(resolve => {
    $('confirmTitle').textContent = title;
    $('confirmMsg').textContent = message;
    $('confirmOk').textContent = okLabel;
    $('confirmOverlay').hidden = false;
    const done = val => {
      $('confirmOverlay').hidden = true;
      $('confirmOk').onclick = $('confirmCancel').onclick = null;
      resolve(val);
    };
    $('confirmOk').onclick = () => done(true);
    $('confirmCancel').onclick = () => done(false);
  });
}

// ---------- Navigation principale ----------
let currentTabId = 'accounts';
let lastMainTabId = 'accounts';

function switchTab(tabId) {
  const sec = $(tabId);
  if (!sec) return;
  currentTabId = tabId;
  if (tabId !== 'settings') lastMainTabId = tabId;

  const btn = document.querySelector(`nav.top-nav button[data-tab="${tabId}"]`);
  document.querySelectorAll('nav.top-nav button, main > section').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');
  sec.classList.add('active');
  sec.classList.remove('tab-enter');
  void sec.offsetWidth;
  sec.classList.add('tab-enter');
  clearTimeout(sec._enterTimer);
  sec._enterTimer = setTimeout(() => sec.classList.remove('tab-enter'), 900);

  const isSettings = tabId === 'settings';
  if ($('btnSideSettings')) $('btnSideSettings').classList.toggle('active', isSettings);
  if ($('btnCollapsedSettings')) $('btnCollapsedSettings').classList.toggle('active', isSettings);

  $('mainScroll').scrollTo({ top: 0, behavior: 'smooth' });
  syncContextTabs();
}

// Onglets « Champ select » et « En partie » : visibles seulement pendant la draft / la partie
// (ou tant qu'on est dessus, ex. récapitulatif juste après la partie)
function syncContextTabs() {
  for (const [tab, pill] of [['select', 'pillSelect'], ['live', 'pillLive']]) {
    document.querySelector(`nav.top-nav button[data-tab="${tab}"]`).hidden = $(pill).hidden && currentTabId !== tab;
  }
}

function toggleSettingsTab() {
  switchTab(currentTabId === 'settings' ? (lastMainTabId || 'accounts') : 'settings');
}

document.querySelectorAll('nav.top-nav button[data-tab]').forEach(b => (b.onclick = () => switchTab(b.dataset.tab)));
$('btnJumpAccounts').onclick = () => switchTab('accounts');
if ($('btnSideSettings')) $('btnSideSettings').onclick = toggleSettingsTab;
if ($('btnCollapsedSettings')) $('btnCollapsedSettings').onclick = toggleSettingsTab;
if (api.onNavGoto) api.onNavGoto(tab => switchTab(tab));
syncContextTabs();

// Contrôles de fenêtre personnalisés style Client LoL
$('btnWinMin').onclick = () => api.winMinimize();
$('btnWinMax').onclick = () => api.winMaximize();
$('btnWinClose').onclick = () => api.winClose();
api.onWinMaximized(isMax => {
  $('icoWinMax').innerHTML = isMax
    ? '<rect x="1.8" y="3.6" width="6.6" height="6.6" stroke="currentColor" stroke-width="1.2"/><path d="M3.8 3.6V2H10V8.2H8.4" stroke="currentColor" stroke-width="1.2"/>'
    : '<rect x="2.2" y="2.2" width="7.6" height="7.6" stroke="currentColor" stroke-width="1.25"/>';
});

// Repli / réouverture fluide de la barre latérale (poignée sur la bordure ou Ctrl+B)
function setSidebarCollapsed(collapsed) {
  $('appShell').classList.toggle('sidebar-collapsed', collapsed);
  localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0');
}
setSidebarCollapsed(localStorage.getItem('sidebarCollapsed') === '1');
$('btnToggleSidebar').onclick = () => setSidebarCollapsed(!$('appShell').classList.contains('sidebar-collapsed'));
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !e.target.matches('input, textarea')) {
    e.preventDefault();
    setSidebarCollapsed(!$('appShell').classList.contains('sidebar-collapsed'));
  }
});

// ============================================================================
// ONGLET 0 : GESTIONNAIRE DE COMPTES (identifiants 100 % masqués à l'écran)
// ============================================================================
const accState = {
  list: [],
  lpOverview: null,
  selectedLpAccount: '',
  mode: 'lol',
  view: localStorage.getItem('accView') || 'grid',
  sort: localStorage.getItem('accSort') || 'rank_desc',
  region: '',
  duo: '',
  tierFilter: '',
  search: '',
  refreshing: false,
  editingKey: null,
  activeLoginTarget: null,
};

$('accSort').value = accState.sort;
document.querySelectorAll('#accViewToggle button').forEach(b => b.classList.toggle('active', b.dataset.view === accState.view));

function accRankFields(a) {
  if (accState.mode === 'tft') {
    const t = a.tft ?? {};
    const valid = t.tier && t.tier !== 'Error' ? t.tier : 'Unranked';
    return { tier: valid, division: valid === 'Unranked' ? '' : (t.division ?? ''), lp: valid === 'Unranked' ? '' : (t.lp ?? ''), prev: t.last_set || 'Unranked' };
  }
  return { tier: a.tier || 'Unranked', division: a.division ?? '', lp: a.lp ?? '', prev: a.finished_last_season || a.reached_last_season || 'Unranked' };
}

function accKey(a) { return `${a.region}:${a.account_id}`; }

// Répartition des rangs : barre proportionnelle + puces (clic = filtrer par palier)
function renderRankDistribution() {
  const counts = Object.fromEntries(TIER_ORDER.map(t => [t, 0]));
  for (const a of accState.list) {
    const k = normTierKey(accRankFields(a).tier);
    counts[k] = (counts[k] ?? 0) + 1;
  }
  const shown = TIER_ORDER.filter(t => counts[t] > 0 || accState.tierFilter === t);
  if (!shown.length) {
    $('rankDistList').innerHTML = '<span class="dist-empty">Aucun compte</span>';
    return;
  }
  const cls = t => (accState.tierFilter === t ? 'active' : accState.tierFilter ? 'dim' : '');
  const tip = t => tipAttr({ title: TIERS[t], sub: `${counts[t]} compte${counts[t] > 1 ? 's' : ''} · clic pour filtrer` });
  $('rankDistList').innerHTML = `
    <div class="dist-bar">${shown.filter(t => counts[t] > 0).map(t => {
      const [dark, light] = TIER_BAR[t];
      return `<button type="button" class="dist-seg ${cls(t)}" data-tier="${t}" style="flex-grow:${counts[t]};background:linear-gradient(180deg, ${light}, ${dark})" ${tip(t)}></button>`;
    }).join('')}</div>
    <div class="dist-chips">${shown.map(t => `<button type="button" class="dist-chip ${cls(t)}" data-tier="${t}" ${tip(t)}>
      <img src="${miniCrestUrl(t)}" alt=""><b>${counts[t]}</b>
    </button>`).join('')}</div>`;
}

// Chiffres clés du tableau de bord (sur tous les comptes du mode affiché, indépendamment des filtres)
function renderAccountsDashboard() {
  const list = accState.list;
  const ranked = list.map(a => ({ a, rf: accRankFields(a) })).filter(x => normTierKey(x.rf.tier) !== 'UNRANKED');
  const regions = new Set(list.map(a => a.region)).size;

  let best = null;
  for (const x of ranked) {
    if (!best || rankScore(x.rf.tier, x.rf.division, x.rf.lp) > rankScore(best.rf.tier, best.rf.division, best.rf.lp)) best = x;
  }

  // Rang moyen : échelle continue Fer IV = 0 … Diamant I = 27, puis Maître / GM / Challenger
  let avgLabel = '—', avgTier = 'UNRANKED';
  if (ranked.length) {
    const ladder = ({ tier, division }) => {
      const t = TIER_RANK_VAL[normTierKey(tier)];
      return t >= 8 ? 28 + (t - 8) : (t - 1) * 4 + ((DIV_VAL[String(division).toUpperCase()] ?? 1) - 1);
    };
    const v = Math.round(ranked.reduce((s, x) => s + ladder(x.rf), 0) / ranked.length);
    const tVal = v >= 28 ? 8 + (v - 28) : Math.floor(v / 4) + 1;
    avgTier = Object.keys(TIER_RANK_VAL).find(k => TIER_RANK_VAL[k] === tVal);
    avgLabel = formatTierFr(avgTier, v >= 28 ? '' : ['IV', 'III', 'II', 'I'][v % 4]);
  }

  let todayLp = 0, weekLp = 0, wins = 0, losses = 0;
  for (const a of list) {
    const info = accState.lpOverview?.accounts?.[String(a.name || '').toLowerCase()];
    if (!info) continue;
    if (info.todayMoved) { todayLp += info.todayLp || 0; wins += info.todayWins || 0; losses += info.todayLosses || 0; }
    weekLp += info.weekLp || 0;
  }
  const signed = n => `${n > 0 ? '+' : ''}${n}`;
  const lpTile = accState.mode === 'tft'
    ? `<b>—</b><small>Suivi des LP : LoL uniquement</small>`
    : `<b class="${todayLp > 0 ? 'good' : todayLp < 0 ? 'bad' : ''}">${signed(todayLp)} LP</b>
       <small>${wins || losses ? `${wins}V · ${losses}D` : 'Aucune partie'} · 7 j : ${signed(weekLp)} LP</small>`;

  $('accDashTiles').innerHTML = `
    <div class="dash-tile">
      <span class="dash-label">Comptes</span>
      <b>${list.length}</b>
      <small>${ranked.length} classé${ranked.length > 1 ? 's' : ''} · ${regions} région${regions > 1 ? 's' : ''}</small>
    </div>
    <div class="dash-tile">
      <span class="dash-label">Meilleur compte</span>
      ${best ? `<b class="dash-rank"><img src="${miniCrestUrl(best.rf.tier)}" alt="">${esc(formatTierFr(best.rf.tier, best.rf.division))}${best.rf.lp !== '' ? ` <i>${esc(best.rf.lp)} LP</i>` : ''}</b>
      <small>${esc(publicRiotId(best.a))}</small>` : '<b>—</b><small>Aucun compte classé</small>'}
    </div>
    <div class="dash-tile">
      <span class="dash-label">Rang moyen</span>
      <b class="dash-rank">${ranked.length ? `<img src="${miniCrestUrl(avgTier)}" alt="">` : ''}${esc(avgLabel)}</b>
      <small>${ranked.length ? `Sur ${ranked.length} compte${ranked.length > 1 ? 's' : ''} classé${ranked.length > 1 ? 's' : ''}` : 'Aucun compte classé'}</small>
    </div>
    <div class="dash-tile">
      <span class="dash-label">LP aujourd'hui</span>
      ${lpTile}
    </div>`;
}

// Mini-courbe de LP d'un compte (relevés déjà en mémoire, aucun appel réseau)
function accSparkHtml(lpInfo) {
  const pts = (lpInfo?.points || []).slice(-20);
  const W = 124, H = 34;
  if (pts.length < 2) {
    return `<svg class="spark-svg" viewBox="0 0 ${W} ${H}"><line x1="2" y1="${H / 2}" x2="${W - 2}" y2="${H / 2}" class="spark-flat"/></svg>
      <small>${pts.length ? '1 relevé' : 'Aucun relevé'} · Courbe ›</small>`;
  }
  const vals = pts.map(p => p.totalLp);
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min;
  const xy = vals.map((v, i) => [2 + ((W - 4) * i) / (vals.length - 1), span ? 3 + (H - 6) * (1 - (v - min) / span) : H / 2].map(n => n.toFixed(1)));
  const line = xy.map((c, i) => `${i ? 'L' : 'M'}${c[0]},${c[1]}`).join(' ');
  const delta = vals[vals.length - 1] - vals[0];
  const trend = delta > 0 ? 'up' : delta < 0 ? 'down' : '';
  const [lx, ly] = xy[xy.length - 1];
  return `<svg class="spark-svg ${trend}" viewBox="0 0 ${W} ${H}">
      <path class="spark-area" d="${line} L${lx},${H} L${xy[0][0]},${H} Z"/>
      <path class="spark-line" d="${line}"/>
      <circle class="spark-dot" cx="${lx}" cy="${ly}" r="2.6"/>
    </svg>
    <small>${pts.length} relevés · <b class="${trend === 'up' ? 'good' : trend === 'down' ? 'bad' : ''}">${delta > 0 ? '+' : ''}${delta} LP</b></small>`;
}

$('rankDistList').onclick = e => {
  const btn = e.target.closest('[data-tier]');
  if (!btn) return;
  const t = btn.dataset.tier;
  accState.tierFilter = accState.tierFilter === t ? '' : t;
  renderAccounts();
};

function renderQuickSidebarAccounts() {
  if (!accState.list.length) {
    $('sideQuickAccounts').innerHTML = `<p class="muted small-note empty-note">${ICO(ICONS.userPlus)}Aucun compte enregistré.</p>`;
    return;
  }
  const sorted = accState.list
    .map((a, idx) => ({ a, idx }))
    .sort((x, y) => rankScore(y.a.tier, y.a.division, y.a.lp) - rankScore(x.a.tier, x.a.division, x.a.lp));
  $('sideQuickAccounts').innerHTML = sorted.map(({ a, idx }) => {
    const isOnline = connectedRiotId && a.name && a.name.toLowerCase() === connectedRiotId;
    return `<div class="quick-acc ${isOnline ? 'online' : ''}">
      <img class="qa-crest" src="${miniCrestUrl(a.tier)}" alt="">
      <div class="qa-info">
        <b>${esc(publicGameName(a))}</b>
        <span>${formatTierFr(a.tier, a.division)}${a.lp !== '' ? ` · ${a.lp} LP` : ''}</span>
      </div>
      <button type="button" class="qa-play" data-qidx="${idx}" ${tipAttr({ title: `Connecter ${publicRiotId(a)}`, sub: a.region_display })}>${ICO(ICONS.play)}</button>
    </div>`;
  }).join('');
}

$('sideQuickAccounts').onclick = e => {
  const btn = e.target.closest('[data-qidx]');
  if (!btn) return;
  const acc = accState.list[Number(btn.dataset.qidx)];
  if (acc) startAccountLogin(acc);
};

function updateRegionOptions() {
  const cur = accState.region;
  const regs = [...new Set(accState.list.map(a => a.region))].sort();
  $('accRegion').innerHTML = '<option value="">Toutes régions</option>' +
    regs.map(r => `<option value="${esc(r)}">${esc(r.toUpperCase())}</option>`).join('');
  $('accRegion').value = regs.includes(cur) ? cur : '';
}

function renderAccounts() {
  renderRankDistribution();
  renderAccountsDashboard();
  renderQuickSidebarAccounts();

  const total = accState.list.length;
  $('pillAccCount').textContent = total;
  $('pillAccCount').hidden = total === 0;
  $('accModeEyebrow').textContent = accState.mode === 'tft'
    ? 'CLASSEMENT TEAMFIGHT TACTICS'
    : 'CLASSÉ SOLO / DUO · LEAGUE OF LEGENDS';
  document.querySelectorAll('#accModeToggle button').forEach(b => b.classList.toggle('active', b.dataset.mode === accState.mode));

  const q = accState.search.trim().toLowerCase();
  const indexed = accState.list.map((a, idx) => ({ a, idx })).filter(({ a }) => {
    const rf = accRankFields(a);
    if (accState.region && a.region !== accState.region) return false;
    if (accState.tierFilter && normTierKey(rf.tier) !== accState.tierFilter) return false;
    if (accState.duo && accState.mode === 'lol' && !canDuoWith(a, accState.duo)) return false;
    if (q) {
      // Recherche uniquement sur les champs publics (jamais sur l'identifiant confidentiel)
      const hay = `${a.name} ${a.description} ${a.region_display} ${formatTierFr(rf.tier, rf.division)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  indexed.sort((x, y) => {
    const a = x.a, b = y.a;
    const ra = accRankFields(a), rb = accRankFields(b);
    switch (accState.sort) {
      case 'rank_asc': {
        const sa = rankScore(ra.tier, ra.division, ra.lp), sb = rankScore(rb.tier, rb.division, rb.lp);
        if (sa < 0 && sb >= 0) return 1;
        if (sb < 0 && sa >= 0) return -1;
        return sa - sb;
      }
      case 'level_desc':
        return (Number(b.level) || 0) - (Number(a.level) || 0);
      case 'lp_desc':
        return (Number(rb.lp) || -1) - (Number(ra.lp) || -1);
      case 'name_asc':
        return publicGameName(a).localeCompare(publicGameName(b), 'fr');
      case 'prev_desc':
        return parseSeasonScore(rb.prev) - parseSeasonScore(ra.prev);
      case 'rank_desc':
      default:
        return rankScore(rb.tier, rb.division, rb.lp) - rankScore(ra.tier, ra.division, ra.lp);
    }
  });

  const hasFilters = !!(q || accState.region || accState.duo || accState.tierFilter);
  $('btnClearAccFilters').hidden = !hasFilters;
  $('accCountLabel').textContent = hasFilters
    ? `${indexed.length} sur ${total} compte${total > 1 ? 's' : ''}`
    : `${total} compte${total > 1 ? 's' : ''}`;

  const box = $('accountsContainer');
  box.className = `accounts ${accState.view}`;

  if (!indexed.length) {
    box.innerHTML = `<div class="standby-card compact full-span">
      <span class="empty-medal">${ICO(total ? ICONS.search : ICONS.userPlus)}</span>
      <h3>${total ? 'Aucun compte ne correspond aux filtres' : 'Aucun compte enregistré'}</h3>
      <p class="standby-desc">${total ? 'Modifie ta recherche ou réinitialise les filtres actifs.' : 'Ajoute tes comptes Riot pour les trier par rang et te connecter en un clic.'}</p>
    </div>`;
    return;
  }

  box.innerHTML = indexed.map(({ a, idx }) => {
    const rf = accRankFields(a);
    const tk = normTierKey(rf.tier);
    const [barDark, barLight] = TIER_BAR[tk] ?? TIER_BAR.UNRANKED;
    const lpNum = Number.parseInt(rf.lp, 10);
    const hasLp = !Number.isNaN(lpNum) && tk !== 'UNRANKED';
    const lpWidth = hasLp ? Math.max(4, Math.min(100, lpNum)) : 0;
    const isOnline = connectedRiotId && a.name && a.name.toLowerCase() === connectedRiotId;
    const lpInfo = accState.lpOverview?.accounts?.[String(a.name || '').toLowerCase()];
    const showSpark = accState.mode === 'lol' && !!a.name;

    return `<article class="card acc-card ${isOnline ? 'is-online' : ''}" data-aidx="${idx}" style="--tier-dark:${barDark};--tier-light:${barLight}">
      <div class="acc-emblem emblem-wrap">${rankEmblemHtml(rf.tier)}</div>

      <div class="acc-id">
        <div class="acc-riotid">
          <span class="game-name">${esc(publicGameName(a))}</span>
          ${a.tagLine ? `<span class="acc-tag">#${esc(a.tagLine)}</span>` : ''}
          ${a.name ? `<button type="button" class="copy-riot-id" data-cact="copyRiot" ${tipAttr({ title: 'Copier le Riot ID', sub: a.name })}>${ICO(ICONS.copy)}</button>` : ''}
        </div>
        <div class="acc-meta">
          <span class="chip-region">${esc(a.region_display)}</span>
          ${a.level ? `<span class="chip-level">Niv. <b>${esc(a.level)}</b></span>` : ''}
          ${isOnline ? '<span class="chip-online">● Actif</span>' : ''}
          ${!a.hasPassword ? '<span class="chip-warn">Mot de passe manquant</span>' : ''}
        </div>
      </div>

      <div class="acc-rank">
        <div class="acc-rank-line">
          <span class="rank-name">${esc(formatTierFr(rf.tier, rf.division))}</span>
          <span class="rank-lp">${hasLp ? `${lpNum} LP` : (tk === 'UNRANKED' ? 'Placement' : '')}</span>
        </div>
        <div class="lp-bar"><span style="width:${lpWidth}%"></span></div>
      </div>

      ${showSpark ? `<button type="button" class="acc-spark" data-cact="lpCurve" ${tipAttr({ title: 'Évolution des LP', sub: 'Ouvrir la courbe détaillée' })}>${accSparkHtml(lpInfo)}</button>` : '<div class="acc-spark none"></div>'}

      <div class="acc-foot">
        <div class="prev-line">${accState.mode === 'tft' ? 'Set précédent' : 'Saison passée'} <b>${esc(formatPrevSeasonFr(rf.prev))}</b></div>
        ${(() => {
          if (accState.mode === 'tft' || tk === 'UNRANKED') return '';
          if (!lpInfo) {
            return `<button type="button" class="acc-lp-pill neutral" data-cact="lpCurve">Session : 0 LP · Courbe ›</button>`;
          }
          if (lpInfo.todayMoved) {
            const up = lpInfo.todayLp >= 0;
            const rec = (lpInfo.todayWins || lpInfo.todayLosses) ? ` (${lpInfo.todayWins}V·${lpInfo.todayLosses}D)` : '';
            return `<button type="button" class="acc-lp-pill ${up ? 'pos' : 'neg'}" data-cact="lpCurve">${up ? '▲ +' : '▼ '}${lpInfo.todayLp} LP aujourd'hui${esc(rec)} ›</button>`;
          }
          if (lpInfo.weekLp !== 0) {
            const up = lpInfo.weekLp > 0;
            return `<button type="button" class="acc-lp-pill ${up ? 'pos' : 'neg'}" data-cact="lpCurve">Session : 0 LP · 7j ${up ? '+' : ''}${lpInfo.weekLp} LP ›</button>`;
          }
          return `<button type="button" class="acc-lp-pill neutral" data-cact="lpCurve">Session : 0 LP · Courbe ›</button>`;
        })()}
        <div class="acc-desc">${esc(a.description || '')}</div>
        <div class="acc-actions">
          <button type="button" class="btn btn-play acc-login-btn" data-cact="login">
            <span class="play-chevron">›</span>
            <span>${isOnline ? 'CONNECTÉ' : 'CONNEXION'}</span>
          </button>
          <button type="button" class="card-more" data-cact="menu" aria-label="Actions">${ICO(ICONS.dots)}</button>
        </div>
      </div>
    </article>`;
  }).join('');
  renderAccountDetailHead();
}

async function loadAccountsList() {
  try {
    const [list, lpOv] = await Promise.all([
      api.listAccounts(),
      api.getLpOverview ? api.getLpOverview().catch(() => null) : Promise.resolve(null),
    ]);
    accState.list = list;
    if (lpOv) accState.lpOverview = lpOv;
    updateRegionOptions();
    renderAccounts();
    renderLpEvolutionPanel();
  } catch (e) {
    showToast('Erreur comptes', cleanErr(e), false);
  }
}

$('accSearch').oninput = e => { accState.search = e.target.value; renderAccounts(); };
$('accRegion').onchange = e => { accState.region = e.target.value; renderAccounts(); };
$('accDuo').onchange = e => { accState.duo = e.target.value; renderAccounts(); };
$('accSort').onchange = e => {
  accState.sort = e.target.value;
  localStorage.setItem('accSort', accState.sort);
  renderAccounts();
};
$('accViewToggle').onclick = e => {
  const b = e.target.closest('button[data-view]');
  if (!b) return;
  accState.view = b.dataset.view;
  localStorage.setItem('accView', accState.view);
  document.querySelectorAll('#accViewToggle button').forEach(x => x.classList.toggle('active', x === b));
  renderAccounts();
};
$('btnClearAccFilters').onclick = () => {
  accState.search = accState.region = accState.duo = accState.tierFilter = '';
  $('accSearch').value = $('accRegion').value = $('accDuo').value = '';
  renderAccounts();
};
$('accModeToggle').onclick = e => {
  const b = e.target.closest('button[data-mode]');
  if (!b || b.dataset.mode === accState.mode) return;
  accState.mode = b.dataset.mode;
  accState.tierFilter = '';
  renderAccounts();
};
$('btnOpenFolder').onclick = () => api.openAccountsFolder();

async function triggerRefreshAll() {
  if (accState.refreshing) return;
  accState.refreshing = true;
  $('btnRefreshRanks').classList.add('running');
  $('refreshRanksLabel').textContent = 'ACTUALISATION EN COURS…';
  try {
    accState.list = await api.refreshAllRanks();
    if (api.getLpOverview) accState.lpOverview = await api.getLpOverview().catch(() => accState.lpOverview);
    renderAccounts();
    renderLpEvolutionPanel();
    showToast('Rangs actualisés', 'Tous les profils OP.GG ont été mis à jour.');
  } catch (e) {
    showToast('Actualisation partielle', cleanErr(e), false);
  } finally {
    accState.refreshing = false;
    $('btnRefreshRanks').classList.remove('running');
    $('refreshRanksLabel').textContent = 'ACTUALISER LES RANGS OP.GG';
  }
}
$('btnRefreshRanks').onclick = triggerRefreshAll;
api.onRefreshProgress(({ done, total }) => {
  if (accState.refreshing) $('refreshRanksLabel').textContent = `ACTUALISATION (${done}/${total})…`;
});

// Menu contextuel des cartes de compte
const menuEl = $('accMenu');
let menuAccount = null;

function openAccountMenu(acc, x, y) {
  menuAccount = acc;
  menuEl.hidden = false;
  const rect = menuEl.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 10);
  const top = Math.min(y, window.innerHeight - rect.height - 10);
  menuEl.style.left = `${Math.max(8, left)}px`;
  menuEl.style.top = `${Math.max(8, top)}px`;
}

document.addEventListener('click', e => {
  if (!menuEl.hidden && !e.target.closest('#accMenu') && !e.target.closest('[data-cact="menu"]')) {
    menuEl.hidden = true;
  }
});

$('accountsContainer').onclick = async e => {
  const card = e.target.closest('.acc-card');
  if (!card) return;
  const acc = accState.list[Number(card.dataset.aidx)];
  if (!acc) return;
  const actEl = e.target.closest('[data-cact]');
  if (!actEl) return openAccountDetail(acc);
  const act = actEl.dataset.cact;
  if (act === 'login') return startAccountLogin(acc);
  if (act === 'lpCurve') return openAccountLpModal(acc);
  if (act === 'copyRiot' && acc.name) {
    await navigator.clipboard.writeText(acc.name);
    showToast('Riot ID copié', acc.name);
  }
  if (act === 'menu') {
    const r = actEl.getBoundingClientRect();
    openAccountMenu(acc, r.right - 176, r.bottom + 4);
  }
};

$('accountsContainer').oncontextmenu = e => {
  const card = e.target.closest('.acc-card');
  if (!card) return;
  e.preventDefault();
  const acc = accState.list[Number(card.dataset.aidx)];
  if (acc) openAccountMenu(acc, e.clientX, e.clientY);
};

menuEl.onclick = async e => {
  const btn = e.target.closest('[data-mact]');
  if (!btn || !menuAccount) return;
  const acc = menuAccount;
  menuEl.hidden = true;
  const act = btn.dataset.mact;

  if (act === 'lpCurve') {
    openAccountLpModal(acc);
  } else if (act === 'opgg') {
    if (!acc.name.includes('#')) return showToast('Riot ID requis', 'Ajoute un Riot ID (Nom#TAG) sur ce compte.', false);
    const slug = encodeURIComponent(acc.name.replace('#', '-'));
    api.openOpgg(`https://www.op.gg/summoners/${encodeURIComponent(acc.region)}/${slug}`);
  } else if (act === 'refresh') {
    try {
      showToast('Actualisation…', publicRiotId(acc));
      accState.list = await api.refreshAccountRank({ region: acc.region, account_id: acc.account_id });
      if (api.getLpOverview) accState.lpOverview = await api.getLpOverview().catch(() => accState.lpOverview);
      renderAccounts();
      renderLpEvolutionPanel();
      showToast('Rang mis à jour', publicRiotId(acc));
    } catch (err) {
      showToast('Échec OP.GG', cleanErr(err), false);
    }
  } else if (act === 'copyRiot') {
    if (acc.name) { await navigator.clipboard.writeText(acc.name); showToast('Riot ID copié', acc.name); }
  } else if (act === 'copyId') {
    // Copie l'identifiant sans jamais l'afficher à l'écran
    await navigator.clipboard.writeText(acc.account_id);
    showToast('Identifiant copié', 'Copié confidentiellement dans le presse-papiers.');
  } else if (act === 'copyPw') {
    try {
      await api.copyAccountPassword({ region: acc.region, account_id: acc.account_id });
      showToast('Mot de passe copié', 'Le presse-papiers sera effacé dans 30 secondes.');
    } catch (err) {
      showToast('Mot de passe absent', cleanErr(err), false);
    }
  } else if (act === 'edit') {
    openEditAccountModal(acc);
  } else if (act === 'delete') {
    const ok = await askConfirm('SUPPRIMER LE COMPTE', `Supprimer définitivement « ${publicRiotId(acc)} » et son mot de passe enregistré ?`, 'Supprimer');
    if (!ok) return;
    accState.list = await api.deleteAccount({ region: acc.region, account_id: acc.account_id });
    updateRegionOptions();
    renderAccounts();
    showToast('Compte supprimé', publicRiotId(acc));
  }
};

// Modale Ajout / Modification de compte (identifiant en champ masqué password)
let modalMode = 'single';

function setModalTab(mode) {
  modalMode = mode;
  document.querySelectorAll('#accModalTabs button').forEach(b => b.classList.toggle('active', b.dataset.mtab === mode));
  $('accFormSingle').hidden = mode !== 'single';
  $('accFormBulk').hidden = mode !== 'bulk';
  $('accModalErr').textContent = '';
}

document.querySelectorAll('#accModalTabs button').forEach(b => (b.onclick = () => setModalTab(b.dataset.mtab)));

$('btnAddAccount').onclick = () => {
  accState.editingKey = null;
  $('accModalTitle').textContent = 'AJOUTER UN COMPTE';
  $('accModalTabs').hidden = false;
  setModalTab('single');
  $('fAccId').value = '';
  $('fAccRegion').value = 'euw';
  $('fAccName').value = '';
  $('fAccPw').value = '';
  $('fAccPw').placeholder = 'Mot de passe du compte Riot';
  $('fAccDesc').value = '';
  $('fBulkLines').value = '';
  $('accModalErr').textContent = '';
  $('accModalOverlay').hidden = false;
  $('fAccId').focus();
};

function openEditAccountModal(acc) {
  accState.editingKey = accKey(acc);
  $('accModalTitle').textContent = 'MODIFIER LE COMPTE';
  $('accModalTabs').hidden = true;
  setModalTab('single');
  $('fAccId').value = acc.account_id;
  $('fAccRegion').value = acc.region || 'euw';
  $('fAccName').value = acc.name || '';
  $('fAccPw').value = '';
  $('fAccPw').placeholder = acc.hasPassword ? '•••••••• (laisser vide pour conserver)' : 'Saisir le mot de passe';
  $('fAccDesc').value = acc.description || '';
  $('accModalErr').textContent = '';
  $('accModalOverlay').hidden = false;
  $('fAccName').focus();
}

$('accModalCancel').onclick = () => { $('accModalOverlay').hidden = true; };

$('accModalSave').onclick = async () => {
  $('accModalErr').textContent = '';
  $('accModalSave').disabled = true;
  try {
    if (modalMode === 'bulk' && !accState.editingKey) {
      const res = await api.bulkAddAccounts({ lines: $('fBulkLines').value, region: $('fBulkRegion').value });
      accState.list = res.accounts;
      showToast('Ajout groupé terminé', `${res.added} compte(s) importé(s).`);
    } else {
      accState.list = await api.saveAccount({
        originalKey: accState.editingKey,
        account_id: $('fAccId').value,
        region: $('fAccRegion').value,
        name: $('fAccName').value,
        password: $('fAccPw').value,
        description: $('fAccDesc').value,
      });
      showToast(accState.editingKey ? 'Compte mis à jour' : 'Compte ajouté', $('fAccName').value || 'Compte Riot');
    }
    $('accModalOverlay').hidden = true;
    updateRegionOptions();
    renderAccounts();
  } catch (e) {
    $('accModalErr').textContent = cleanErr(e);
  } finally {
    $('accModalSave').disabled = false;
  }
};

// ============================================================================
// ÉCRAN DE CONNEXION EN 4 ÉTAPES AVEC VÉRIFICATION LCU
// ============================================================================
const STEP_INDEX = { openClient: 0, signOut: 1, signIn: 2, launchGame: 3, verified: 4 };
let loginRunning = false;

function setLoginStageStep(stepKey, message = '', isErr = false) {
  const overlay = $('loginOverlay');
  const isDone = stepKey === 'verified' && !isErr;
  overlay.classList.toggle('is-success', isDone);
  overlay.classList.toggle('is-error', isErr);

  const idx = STEP_INDEX[stepKey] ?? 0;
  document.querySelectorAll('#loginSteps li').forEach((li, i) => {
    const node = li.querySelector('.step-node');
    li.classList.remove('active', 'done', 'error');
    if (isErr && i === idx) {
      li.classList.add('error');
      node.innerHTML = CROSS_SVG;
    } else if (i < idx || isDone) {
      li.classList.add('done');
      node.innerHTML = CHECK_SVG;
    } else if (i === idx) {
      li.classList.add('active');
      node.innerHTML = '<span class="step-ring"></span>';
    } else {
      node.innerHTML = '';
    }
  });

  $('loginTitle').textContent = isErr ? 'ÉCHEC DE CONNEXION' : isDone ? 'CONNECTÉ !' : 'CONNEXION EN COURS…';
  $('loginStatusMsg').textContent = isDone ? '' : (message || '');
  $('loginStatusMsg').hidden = isDone || !message;
  $('btnLoginRetype').hidden = !isErr;
  $('btnLoginLog').hidden = !isErr;
  $('btnLoginClose').textContent = (isDone || isErr) ? 'Fermer' : 'Annuler';
}

api.onLoginStep(({ step, message, summoner }) => {
  if (summoner) $('loginAccountName').textContent = summoner;
  setLoginStageStep(step, message, false);
  if (step === 'verified') {
    loginRunning = false;
    statsAt = 0;
    tick();
  }
});

async function startAccountLogin(acc) {
  accState.activeLoginTarget = acc;
  $('loginCrestWrap').innerHTML = rankEmblemHtml(acc.tier, 'xl');
  $('loginAccountName').textContent = publicRiotId(acc);

  try {
    // Pré-vérification instantanée (< 50 ms) : mot de passe présent + session League ouverte éventuelle
    const pre = await api.preflightAccountLogin({ region: acc.region, account_id: acc.account_id });
    if (pre?.alreadySignedIn) {
      $('loginOverlay').hidden = false;
      setLoginStageStep('verified', '', false);
      return;
    }
    let closeRunning = false;
    if (pre?.needsConfirm) {
      const warn = pre.inGame
        ? `Une partie League of Legends est actuellement ouverte ! Fermer quand même la session et connecter « ${publicRiotId(acc)} » ?`
        : `Un client League of Legends est déjà ouvert sur un autre compte. Le fermer pour connecter « ${publicRiotId(acc)} » ?`;
      const ok = await askConfirm('CHANGER DE COMPTE', warn, 'Fermer & Connecter');
      if (!ok) return;
      closeRunning = true;
    }

    // Affiche immédiatement l'écran de progression en 4 étapes dès le clic
    loginRunning = true;
    $('loginOverlay').hidden = false;
    setLoginStageStep('openClient', 'Ouverture du Riot Client…', false);

    const res = await api.loginAccount({ region: acc.region, account_id: acc.account_id, closeRunning });
    loginRunning = false;
    if (res?.cancelled) {
      $('loginOverlay').hidden = true;
      return;
    }
    if (res?.verified || res?.alreadySignedIn) {
      setLoginStageStep('verified', '', false);
    }
  } catch (e) {
    loginRunning = false;
    $('loginOverlay').hidden = false;
    const curActive = [...document.querySelectorAll('#loginSteps li')].findIndex(li => li.classList.contains('active'));
    const errKey = ['openClient', 'signOut', 'signIn', 'launchGame'][Math.max(0, curActive)] || 'signIn';
    setLoginStageStep(errKey, cleanErr(e), true);
  }
}

$('btnLoginRetype').onclick = () => {
  const acc = accState.activeLoginTarget;
  if (!acc || loginRunning) return;
  startAccountLogin(acc);
};

$('btnLoginClose').onclick = () => {
  if (loginRunning) api.cancelAccountLogin().catch(() => {});
  loginRunning = false;
  $('loginOverlay').hidden = true;
};

$('btnLoginLog').onclick = async () => {
  const lines = await api.getLoginLog().catch(() => []);
  $('loginLogText').textContent = lines.length ? lines.join('\n') : 'Journal vide.';
  $('loginLogOverlay').hidden = false;
};
$('btnLoginLogCopy').onclick = async () => {
  await navigator.clipboard.writeText($('loginLogText').textContent);
  showToast('Journal copié');
};
$('btnLoginLogClose').onclick = () => { $('loginLogOverlay').hidden = true; };

// ============================================================================
// BRIQUES D'AFFICHAGE DU JEU (PROFIL, CHAMP SELECT, BUILDS, EN PARTIE)
// ============================================================================
const img = (src, cls, tip) => {
  const info = typeof tip === 'string' ? (tip ? { title: tip, icon: src } : null) : (tip ? { ...tip, icon: tip.icon ?? src } : null);
  return src
    ? `<img class="${cls}" src="${src}" alt="" loading="lazy" ${tipAttr(info)}>`
    : `<span class="${cls} empty"></span>`;
};

// Texte du jeu (objets, runes, sorts) → contenu d'infobulle : stats en liste, passifs/actifs titrés, mots-clés colorés.
// Tout le texte est échappé ; seules les balises produites ici sont insérées.
const TIP_HL = {
  attention: 'val', b: 'val', scalelevel: 'val', magicdamage: 'magic', scaleap: 'magic', physicaldamage: 'phys', scalead: 'phys',
  truedamage: 'true', healing: 'heal', lifesteal: 'heal', omnivamp: 'heal', health: 'heal', scalehealth: 'heal', statgood: 'heal',
  shield: 'shield', speed: 'speed', attackspeed: 'speed', ms: 'speed', scalemana: 'mana', gold: 'gold',
  status: 'key', keyword: 'key', keywordmajor: 'key', keywordstealth: 'key', onhit: 'key', spellname: 'key', recast: 'key',
  passive: 'key', active: 'key', unique: 'key', font: 'key', lol: 'key',
  rules: 'note', flavortext: 'note', i: 'note',
};
const TIP_KIND = { passive: 'Passif', active: 'Actif', unique: 'Unique' };
const TIP_NUM = /(\+?\d+(?:[.,]\d+)?(?:\s-\s\d+(?:[.,]\d+)?)?(?:\s?%)?)/;
function tipInline(s) {
  let out = '';
  const open = [];
  for (const tok of String(s ?? '').split(/(<[^>]+>)/)) {
    const m = tok.match(/^<(\/?)([a-zA-Z]+)[^>]*>$/);
    if (!m) {
      // Les nombres ressortent en clair, sauf dans un passage déjà coloré.
      out += open.some(Boolean) ? esc(tok) : tok.split(TIP_NUM).map((t, i) => (i % 2 ? `<span class="it-val">${esc(t)}</span>` : esc(t))).join('');
      continue;
    }
    const name = m[2].toLowerCase();
    if (name === 'br') out += '\n';
    else if (name === 'hr') out += '\n\n';
    else if (name === 'li') out += m[1] ? '' : '\n• ';
    else if (!m[1]) { const cls = TIP_HL[name] || ''; open.push(cls); if (cls) out += `<span class="it-${cls}">`; }
    else if (open.length && open.pop()) out += '</span>';
  }
  while (open.length) if (open.pop()) out += '</span>';
  return out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim().replace(/\n{2,}/g, '<br><i class="it-gap"></i>').replace(/\n/g, '<br>');
}
const tipStats = rows => (rows.length ? `<ul class="it-stats">${rows.map(l => `<li>${l}</li>`).join('')}</ul>` : '');
const tipText = text => { const body = tipInline(text); return body ? `<div class="it-sec"><p>${body}</p></div>` : ''; };
function itemTipHtml(desc) {
  let s = String(desc ?? '');
  const stats = (s.match(/<stats>([\s\S]*?)<\/stats>/i)?.[1] ?? '').split(/<br\s*\/?>/i).map(tipInline).filter(Boolean);
  s = s.replace(/<stats>[\s\S]*?<\/stats>/i, '');
  // Un titre de section ouvre une ligne ; la même balise au milieu d'une phrase n'est qu'un mot-clé.
  const parts = s.split(/(?<=(?:^|<br\s*\/?>|<mainText>)\s*)<(passive|active|unique)>([\s\S]*?)<\/\1>/i);
  let html = tipStats(stats) + tipText(parts[0]);
  for (let i = 1; i < parts.length; i += 3) {
    const body = tipInline(parts[i + 2]);
    html += `<div class="it-sec"><div class="it-sec-h"><span class="it-kind">${TIP_KIND[parts[i].toLowerCase()]}</span><b>${esc(strip(parts[i + 1]))}</b></div>${body ? `<p>${body}</p>` : ''}</div>`;
  }
  return html;
}
// Valeurs par rang d'une compétence : « 29 / 27 / 25 », ou une seule valeur si elle ne change pas.
const rankValues = (list, ranks) => {
  const v = (list ?? []).slice(0, ranks).map(n => String(+Number(n).toFixed(2)).replace('.', ','));
  return v.every(x => x === v[0]) ? (v[0] ?? '0') : v.join(' / ');
};
function abilityTipHtml(a) {
  const ranks = a.spellKey === 'r' ? 3 : 5;
  const rows = [];
  const ammo = rankValues(a.ammo?.ammoRechargeTime, ranks);
  const cd = ammo !== '0' ? ammo : rankValues(a.cooldownCoefficients, ranks);
  if (cd !== '0') rows.push(`<span class="it-val">${cd} s</span> ${ammo !== '0' ? 'par charge' : 'de récupération'}`);
  const cost = rankValues(a.costCoefficients, ranks);
  if (cost !== '0' && /@Cost@/.test(a.cost ?? '')) rows.push(`<span class="it-val">${cost}</span> de coût`);
  return tipStats(rows) + tipText(a.description || a.dynamicDescription);
}

const champIcon = (id, cls = 'icon') => {
  const c = data.champs[id];
  return img(id > 0 ? `${CD}v1/champion-icons/${id}.png` : '', cls, c && { title: c.name, sub: 'Champion' });
};
const itemIcon = (id, cls = 'item') => {
  const it = data.items[id];
  const src = id && it ? asset(it.iconPath) : '';
  return img(src, cls, it && {
    title: it.name,
    sub: 'Objet · Boutique',
    cost: it.priceTotal ? `${it.priceTotal.toLocaleString('fr-FR')} PO` : '',
    html: itemTipHtml(it.description),
  });
};
// « Rune clé · Sorcellerie », « Rune · Volonté » ou « Fragment », d'après l'arbre qui contient la rune.
const perkKind = id => {
  for (const st of Object.values(data.styles)) {
    const slot = (st.slots ?? []).find(sl => sl.perks?.includes(id));
    if (slot) return slot.type === 'kStatMod' ? 'Fragment' : `${slot.type === 'kKeyStone' ? 'Rune clé' : 'Rune'} · ${st.name}`;
  }
  return 'Rune';
};
const perkIcon = (id, cls = 'perk') => {
  const p = data.perks[id];
  return img(p && asset(p.iconPath), cls, p && { title: p.name, sub: perkKind(id), html: tipText(p.longDesc || p.shortDesc) });
};
const styleIcon = (id, cls = 'style') => {
  const s = data.styles[id];
  return img(s && asset(s.iconPath), cls, s && { title: s.name, sub: 'Branche runique' });
};
const spellIcon = (id, cls = 'spell') => {
  const s = data.spells[id];
  return img(s && asset(s.iconPath), cls, s && {
    title: s.name,
    sub: "Sort d'invocateur",
    html: tipStats(s.cooldown ? [`<span class="it-val">${s.cooldown} s</span> de récupération`] : []) + tipText(s.description),
  });
};
const champName = id => data.champs[id]?.name ?? '?';

const champDetails = {};
const getChampion = id => (champDetails[id] ??= api.lcu(`/lol-game-data/assets/v1/champions/${id}.json`)
  .catch(e => { delete champDetails[id]; throw e; }));

function renderOfflineSidebarMe() {
  if ($('me').dataset.loaded === '1') return;
  $('me').innerHTML = `
    <div class="avatar-placeholder"><span class="hex-dot"></span></div>
    <div class="me-info">
      <b>Client non connecté</b>
      <span>Choisis un compte pour lancer LoL</span>
    </div>`;
}

function renderOfflineStatsStandby() {
  $('statsOffline').innerHTML = `
    <span class="empty-medal">${ICO(ICONS.plug)}</span>
    <p class="collection-eyebrow">SYNCHRONISATION LCU EN ATTENTE</p>
    <h3>Aucun client League of Legends ouvert</h3>
    <p class="standby-desc">Connecte l'un de tes comptes depuis l'onglet <b>Comptes</b> pour charger automatiquement ton profil, ton classement Solo/Duo et l'analyse de tes 100 dernières parties.</p>
    <div class="standby-actions">
      <button type="button" class="btn btn-play" data-goto="accounts">${ICO(ICONS.users)}Ouvrir mes Comptes</button>
      <button type="button" class="btn" data-goto="builds">${ICO(ICONS.book)}Consulter les Builds OP.GG</button>
    </div>`;
  $('statsOffline').querySelectorAll('[data-goto]').forEach(b => (b.onclick = () => switchTab(b.dataset.goto)));
}

renderOfflineSidebarMe();
renderOfflineStatsStandby();

async function loadGameData() {
  const [champs, perks, styles, items, spells] = await Promise.all([
    'champion-summary.json', 'perks.json', 'perkstyles.json', 'items.json', 'summoner-spells.json',
  ].map(f => api.lcu(`/lol-game-data/assets/v1/${f}`)));
  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  data.champs = Object.fromEntries(champs.filter(c => c.id > 0 && c.id < 60000).map(c => [c.id, { name: c.name, alias: c.alias }]));
  Object.assign(data, { perks: byId(perks), styles: byId(styles.styles), items: byId(items), spells: byId(spells) });
  renderChampGrid();
  renderCsSlots(); // noms des champions des emplacements auto-ban / auto-pick
  if (!builds.id) {
    const defId = data.champs[29] ? 29 : Number(Object.keys(data.champs)[0]);
    if (defId) selectBuildChamp(defId, false);
  }
  api.lcu('/lol-champ-select/v1/session').then(s => {
    if (s) {
      api.focusChampSelectWindow();
      switchTab('select');
    }
    renderSelect(s);
  }, () => renderSelect(null));
}

// ---------- ONGLET 1 : PROFIL ET STATS ----------
function statsFor(championId) {
  const list = games.filter(g => g.champ === championId);
  const sc = seasonChampMap[championId];
  if (sc && sc.n >= list.length) {
    return sc;
  }
  if (!list.length) return null;
  const sum = k => list.reduce((a, g) => a + g[k], 0);
  return {
    n: list.length,
    wr: Math.round((100 * sum('win')) / list.length),
    kda: ((sum('k') + sum('a')) / Math.max(1, sum('d'))).toFixed(2),
    csm: (sum('cs') / Math.max(1, sum('dur') / 60)).toFixed(1),
  };
}

function kdaClass(val) {
  const n = Number(val);
  if (n >= 4) return 'kda-gold';
  if (n >= 3) return 'kda-cyan';
  if (n < 1.8) return 'kda-low';
  return '';
}

function renderGameList() {
  // Filtre par file : seulement les files présentes dans l'historique, avec leur nombre de parties
  const queueCounts = {};
  for (const g of games) queueCounts[g.queue] = (queueCounts[g.queue] || 0) + 1;
  if (gameQueueFilter && !queueCounts[gameQueueFilter]) gameQueueFilter = '';
  $('gameQueue').innerHTML = [`<option value="">Toutes les files (${games.length})</option>`,
    ...Object.entries(queueCounts).sort((a, b) => b[1] - a[1])
      .map(([q, n]) => `<option value="${esc(q)}">${esc(q)} (${n})</option>`)].join('');
  $('gameQueue').value = gameQueueFilter;

  const inQueue = games.filter(g => !gameQueueFilter || g.queue === gameQueueFilter);
  const filtered = inQueue.filter(g => (gameFilter === 'win' ? g.win : gameFilter === 'loss' ? !g.win : true));
  const winsCount = inQueue.filter(g => g.win).length;
  const lossCount = inQueue.length - winsCount;
  const labels = { all: `Toutes (${inQueue.length})`, win: `Victoires (${winsCount})`, loss: `Défaites (${lossCount})` };
  document.querySelectorAll('#gameFilter button').forEach(b => {
    b.textContent = labels[b.dataset.filter];
    b.classList.toggle('active', b.dataset.filter === gameFilter);
  });

  if (!filtered.length) {
    $('gameList').innerHTML = '<div class="empty-box">Aucune partie pour ce filtre.</div>';
    return;
  }

  $('gameList').innerHTML = filtered.map(g => {
    const ratio = g.d === 0 ? 'Parfait' : `${((g.k + g.a) / g.d).toFixed(2)} KDA`;
    const rCls = g.d === 0 ? 'kda-gold' : kdaClass(((g.k + g.a) / Math.max(1, g.d)).toFixed(2));
    return `<div class="game ${g.win ? 'win' : 'loss'}" data-game-id="${g.gameId}" title="Voir le récapitulatif de la partie">
      <div class="g-res">
        <b>${g.win ? 'Victoire' : 'Défaite'}</b>
        <span class="g-queue">${esc(g.queue)}</span>
        <span class="g-meta">${g.date.toLocaleDateString('fr-FR')} · ${mmss(g.dur)}</span>
      </div>
      <div class="g-champ">
        <button type="button" class="lvl-wrap champ-jump" data-champ="${g.champ}">
          ${champIcon(g.champ, 'icon big')}
          <span class="lvl">${g.level}</span>
        </button>
        <div class="stack">${spellIcon(g.spells[0])}${spellIcon(g.spells[1])}</div>
        <div class="stack">${perkIcon(g.keystone, 'spell round')}${styleIcon(g.subStyle, 'spell round small')}</div>
        <div class="g-cname"><b>${esc(champName(g.champ))}</b></div>
      </div>
      <div class="g-kda">
        <b>${g.k} <span class="slash">/</span> <em>${g.d}</em> <span class="slash">/</span> ${g.a}</b>
        <span class="kda-pill ${rCls}">${ratio}</span>
      </div>
      <div class="g-cs">
        <b>${g.cs} CS</b>
        <span>${(g.cs / Math.max(1, g.dur / 60)).toFixed(1)} / min</span>
      </div>
      <div class="g-items">
        <div class="item-rack">${g.items.slice(0, 6).map(id => itemIcon(id)).join('')}</div>
        <div class="trinket-slot">${itemIcon(g.items[6], 'item trinket')}</div>
      </div>
    </div>`;
  }).join('');
}

$('gameQueue').onchange = () => {
  gameQueueFilter = $('gameQueue').value;
  renderGameList();
};

$('gameFilter').onclick = e => {
  const b = e.target.closest('button[data-filter]');
  if (!b) return;
  gameFilter = b.dataset.filter;
  renderGameList();
};

$('gameList').onclick = e => {
  const btn = e.target.closest('.champ-jump');
  if (btn) {
    selectBuildChamp(Number(btn.dataset.champ), true);
    switchTab('builds');
    return;
  }
  const row = e.target.closest('.game[data-game-id]');
  if (row) openGameRecap(Number(row.dataset.gameId));
};

// Récapitulatif d'une partie de l'historique (même vue que la fin de partie)
async function openGameRecap(gameId) {
  $('recapEyebrow').textContent = 'RÉCAPITULATIF DE PARTIE';
  $('recapTitle').textContent = 'CHARGEMENT…';
  $('recapContent').innerHTML = '';
  switchTab('gameRecap');
  const [meSum, regInfo] = await Promise.all([
    api.lcu('/lol-summoner/v1/current-summoner').catch(() => null),
    api.lcu('/riotclient/region-locale').catch(() => null),
  ]);
  const recap = meSum?.puuid ? await buildGameRecap(gameId, meSum, regInfo).catch(() => null) : null;
  if (!recap) {
    $('recapTitle').textContent = 'PARTIE INDISPONIBLE';
    $('recapContent').innerHTML = '<div class="empty-box">Impossible de charger cette partie depuis le client LoL.</div>';
    return;
  }
  $('recapEyebrow').textContent = `RÉCAPITULATIF DE PARTIE · ${recap.queueLabel.toUpperCase()}`;
  $('recapTitle').textContent = recap.myWin ? 'VICTOIRE' : 'DÉFAITE';
  $('recapContent').innerHTML = renderPostGameRecapHtml(recap);
}
$('btnRecapBack').onclick = () => switchTab('stats');

$('champTable').onclick = e => {
  const row = e.target.closest('tr[data-champ]');
  if (!row) return;
  selectBuildChamp(Number(row.dataset.champ), true);
  switchTab('builds');
};

async function loadStats() {
  const [me, ranked, regInfo] = await Promise.all([
    api.lcu('/lol-summoner/v1/current-summoner'),
    api.lcu('/lol-ranked/v1/current-ranked-stats'),
    api.lcu('/riotclient/region-locale').catch(() => null),
  ]);
  const liveRegion = String(regInfo?.webRegion || regInfo?.region || liveState.region || 'euw').toLowerCase();
  const solo = ranked.queueMap?.RANKED_SOLO_5x5 ?? {};
  const isRanked = solo.tier && solo.tier !== 'NONE';
  const tk = isRanked ? normTierKey(solo.tier) : 'UNRANKED';
  const [barDark, barLight] = TIER_BAR[tk] ?? TIER_BAR.UNRANKED;
  const total = (solo.wins ?? 0) + (solo.losses ?? 0);
  const rankedWr = total ? Math.round((100 * solo.wins) / total) : 0;
  const profileIcon = `${CD}v1/profile-icons/${me.profileIconId}.jpg`;

  connectedRiotId = `${me.gameName}#${me.tagLine}`.toLowerCase();
  if (collectionRecordedFor !== connectedRiotId) {
    const rid = connectedRiotId;
    api.recordCollection().then(snap => {
      collectionRecordedFor = rid;
      if (snap && accDetailKey() === rid) {
        accDetail.collection = snap;
        if (accDetail.tab === 'collection') renderAccountDetail();
      }
    }).catch(() => {});
  }
  if (lastAutoSelectedRiotId !== connectedRiotId) {
    accState.selectedLpAccount = connectedRiotId;
    lastAutoSelectedRiotId = connectedRiotId;
  }

  const [syncRes, opggSeasonRes, hist] = await Promise.all([
    isRanked && api.recordLiveLp ? api.recordLiveLp({
      riotId: `${me.gameName}#${me.tagLine}`,
      tier: solo.tier,
      division: solo.division || '',
      lp: solo.leaguePoints ?? 0,
      wins: solo.wins ?? null,
      losses: solo.losses ?? null,
      level: me.summonerLevel ?? null,
    }).catch(() => null) : Promise.resolve(null),
    api.getOpggSeasonProfile ? api.getOpggSeasonProfile({
      gameName: me.gameName,
      tagLine: me.tagLine,
      region: liveRegion,
    }).catch(() => null) : Promise.resolve(null),
    api.lcu(`/lol-match-history/v1/products/lol/${me.puuid}/matches?begIndex=0&endIndex=99`).catch(() => ({ games: { games: [] } })),
  ]);

  if (opggSeasonRes?.overview) accState.lpOverview = opggSeasonRes.overview;
  else if (syncRes?.overview) accState.lpOverview = syncRes.overview;
  else if (api.getLpOverview && !accState.lpOverview) {
    accState.lpOverview = await api.getLpOverview().catch(() => null);
  }
  if (syncRes?.accounts) accState.list = syncRes.accounts;
  hydratedLpAccounts.add(connectedRiotId);

  const opggChamps = opggSeasonRes?.season?.championStats ?? [];
  seasonChampMap = {};
  for (const c of opggChamps) {
    seasonChampMap[c.id] = {
      id: c.id,
      n: c.games,
      wr: Math.round(c.winRate ?? 0),
      kda: Number(c.kda ?? 0).toFixed(2),
      csm: c.csm != null ? Number(c.csm).toFixed(1) : '–',
      wins: c.wins ?? 0,
      losses: c.losses ?? 0,
      kills: c.kills ?? 0,
      deaths: c.deaths ?? 0,
      assists: c.assists ?? 0,
      cs: c.cs ?? 0,
      durSec: c.durSec ?? 0,
    };
  }

  renderAccounts();
  renderLpEvolutionPanel();

  $('statsOffline').hidden = true;
  $('statsContent').hidden = false;

  $('me').dataset.loaded = '1';
  $('me').innerHTML = `
    <div class="me-avatar-wrap">
      ${img(profileIcon, 'avatar')}
      <span class="me-lvl">${me.summonerLevel}</span>
    </div>
    <div class="me-info">
      <b>${esc(me.gameName)} <small class="me-tag">#${esc(me.tagLine)}</small></b>
      <span>${formatTierFr(tk, solo.division)}${isRanked ? ` · ${solo.leaguePoints} LP` : ''}</span>
    </div>`;

  // Exclut l'Outil d'entraînement (File 3100) et les remakes / parties avortées de moins de 3 minutes
  games = (hist?.games?.games ?? [])
    .filter(g => (g?.gameDuration ?? 0) >= 180 && g?.queueId !== 3100)
    .map(g => {
      const p = g.participants[0], s = p.stats;
      return {
        champ: p.championId, win: s.win ? 1 : 0, k: s.kills, d: s.deaths, a: s.assists, level: s.champLevel,
        cs: s.totalMinionsKilled + s.neutralMinionsKilled, dur: g.gameDuration,
        items: [0, 1, 2, 3, 4, 5, 6].map(i => s[`item${i}`]), spells: [p.spell1Id, p.spell2Id],
        keystone: s.perk0, subStyle: s.perkSubStyle,
        date: new Date(g.gameCreation), queue: QUEUES[g.queueId] ?? `File ${g.queueId}`, gameId: g.gameId,
      };
    }).sort((a, b) => b.date - a.date);

  const sum = k => games.reduce((a, g) => a + g[k], 0);
  const allChampIds = [...new Set([...Object.keys(seasonChampMap).map(Number), ...games.map(g => g.champ)])];
  const champsPlayed = allChampIds
    .map(id => ({ id, ...statsFor(id) }))
    .filter(c => c.n > 0)
    .sort((a, b) => b.n - a.n);
  const favChamp = champsPlayed[0];
  const favDetails = favChamp ? await getChampion(favChamp.id).catch(() => null) : null;
  const favSplash = asset(favDetails?.skins?.[0]?.uncenteredSplashPath);

  $('profile').innerHTML = `
    ${favSplash ? `<div class="rank-card-splash" style="background-image:url('${favSplash}')"></div>` : ''}
    <div class="rank-card-inner">
      <div class="card-head">
        <div class="avatar-crest">
          ${img(profileIcon, 'avatar big')}
          <span class="lvl-pill">Niv. ${me.summonerLevel}</span>
        </div>
        <div class="summoner-identity">
          <span class="game-name lg">${esc(me.gameName)}</span><span class="acc-tag lg">#${esc(me.tagLine)}</span>
          <div class="identity-badges">
            <span class="chip-region">Solo/Duo</span>
            ${solo.previousSeasonEndTier && solo.previousSeasonEndTier !== 'NONE'
              ? `<span class="chip-region">Saison passée : ${formatTierFr(solo.previousSeasonEndTier, solo.previousSeasonEndDivision)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="card-rank profile-rank" style="--tier-dark:${barDark};--tier-light:${barLight}">
        <div class="emblem-wrap">${rankEmblemHtml(tk, 'lg')}</div>
        <div class="rank-block">
          <span class="rank-name lg">${formatTierFr(tk, solo.division)}</span>
          ${isRanked ? `<span class="rank-lp">${solo.leaguePoints} LP</span>
            <div class="lp-bar"><span style="width:${Math.max(4, Math.min(100, solo.leaguePoints))}%"></span></div>` : '<span class="rank-lp">Non classé</span>'}
          ${total ? `<div class="ranked-record"><span><b>${solo.wins}</b>V · <b>${solo.losses}</b>D</span><strong class="${rankedWr >= 50 ? 'good' : 'bad'}">${rankedWr}% WR</strong></div>` : ''}
        </div>
      </div>
    </div>`;

  // Utilise le bilan complet de la saison classée OP.GG/LCU lorsque le cache local d'historique LCU contient moins de parties
  const seasonTotGames = opggChamps.reduce((acc, c) => acc + (c.games || 0), 0);
  const useSeasonSummary = seasonTotGames > games.length && seasonTotGames > 0;

  let wins, losses, wrPct, wrScopeLabel, avgK, avgD, avgA, avgKda, kSum, dSum, aSum, avgCsm, avgDur;
  if (useSeasonSummary) {
    wins = total > 0 ? solo.wins : opggChamps.reduce((acc, c) => acc + (c.wins || 0), 0);
    losses = total > 0 ? solo.losses : opggChamps.reduce((acc, c) => acc + (c.losses || 0), 0);
    const totWL = Math.max(1, wins + losses);
    wrPct = Math.round((100 * wins) / totWL);
    wrScopeLabel = `Saison Classée (${wins + losses} parties)`;
    kSum = opggChamps.reduce((acc, c) => acc + (c.kills || 0), 0);
    dSum = opggChamps.reduce((acc, c) => acc + (c.deaths || 0), 0);
    aSum = opggChamps.reduce((acc, c) => acc + (c.assists || 0), 0);
    const csSum = opggChamps.reduce((acc, c) => acc + (c.cs || 0), 0);
    const durSum = opggChamps.reduce((acc, c) => acc + (c.durSec || 0), 0);
    avgK = (kSum / seasonTotGames).toFixed(1);
    avgD = (dSum / seasonTotGames).toFixed(1);
    avgA = (aSum / seasonTotGames).toFixed(1);
    avgKda = ((kSum + aSum) / Math.max(1, dSum)).toFixed(2);
    avgCsm = durSum > 60 ? (csSum / (durSum / 60)).toFixed(1) : (games.length ? (sum('cs') / Math.max(1, sum('dur') / 60)).toFixed(1) : '0.0');
    avgDur = durSum > 60 ? mmss(durSum / seasonTotGames) : (games.length ? mmss(sum('dur') / games.length) : '0:00');
  } else {
    const totalGames = Math.max(1, games.length);
    wins = sum('win');
    losses = games.length - wins;
    wrPct = games.length ? Math.round((100 * wins) / totalGames) : 0;
    wrScopeLabel = `${games.length} dernières parties`;
    kSum = sum('k');
    dSum = sum('d');
    aSum = sum('a');
    avgK = (kSum / totalGames).toFixed(1);
    avgD = (dSum / totalGames).toFixed(1);
    avgA = (aSum / totalGames).toFixed(1);
    avgKda = ((kSum + aSum) / Math.max(1, dSum)).toFixed(2);
    avgCsm = games.length ? (sum('cs') / Math.max(1, sum('dur') / 60)).toFixed(1) : '0.0';
    avgDur = games.length ? mmss(sum('dur') / totalGames) : '0:00';
  }
  const kdaTotal = Math.max(1, kSum + dSum + aSum);
  const ringCirc = 2 * Math.PI * 28;
  const ringOffset = ringCirc * (1 - wrPct / 100);

  $('summary').innerHTML = `
    <div class="card stat stat-ring">
      <div class="ring-chart">
        <svg viewBox="0 0 70 70">
          <circle class="ring-bg" cx="35" cy="35" r="28"/>
          <circle class="ring-fg ${wrPct >= 50 ? 'good' : 'bad'}" cx="35" cy="35" r="28"
            stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"/>
        </svg>
        <strong class="ring-val">${wrPct}%</strong>
      </div>
      <div class="ring-copy">
        <span>${ICO(ICONS.trophy)}Taux de victoire</span>
        <b>${wins}V · ${losses}D</b>
        <small>${esc(wrScopeLabel)}</small>
      </div>
    </div>
    <div class="card stat">
      <span>${ICO(ICONS.swords)}KDA Moyen</span>
      <b class="${kdaClass(avgKda)}">${avgKda}</b>
      <small>${avgK} / <em>${avgD}</em> / ${avgA}</small>
      <div class="kda-split">
        <i class="k" style="width:${(100 * kSum / kdaTotal).toFixed(1)}%"></i>
        <i class="d" style="width:${(100 * dSum / kdaTotal).toFixed(1)}%"></i>
        <i class="a" style="width:${(100 * aSum / kdaTotal).toFixed(1)}%"></i>
      </div>
    </div>
    <div class="card stat">
      <span>${ICO(ICONS.wheat)}Farming &amp; Durée</span>
      <b>${avgCsm} <small class="unit">CS/m</small></b>
      <small>Durée moy. ${avgDur}</small>
    </div>
    ${favChamp ? `<button type="button" class="card stat fav" id="favChampCard">
      ${favSplash ? `<span class="fav-splash" style="background-image:url('${favSplash}')"></span>` : ''}
      ${champIcon(favChamp.id, 'icon big')}
      <div class="fav-copy">
        <span>${ICO(ICONS.star)}Plus joué</span>
        <b>${esc(champName(favChamp.id))}</b>
        <small>${favChamp.n} p. · <strong class="${favChamp.wr >= 50 ? 'good' : 'bad'}">${favChamp.wr}%</strong> · ${favChamp.kda} KDA</small>
      </div>
    </button>` : ''}`;

  const favBtn = $('favChampCard');
  if (favBtn && favChamp) favBtn.onclick = () => { selectBuildChamp(favChamp.id, true); switchTab('builds'); };

  $('champTable').innerHTML = `
    <thead>
      <tr><th></th><th>Champion</th><th>Parties</th><th>Victoires</th><th>KDA</th><th>CS/min</th><th></th></tr>
    </thead>
    <tbody>
      ${champsPlayed.map(c => `<tr data-champ="${c.id}">
        <td>${champIcon(c.id)}</td>
        <td><b>${esc(champName(c.id))}</b></td>
        <td>${c.n}</td>
        <td>
          <div class="wr">
            <div class="wr-bar"><div class="${c.wr >= 50 ? 'good' : 'bad'}" style="width:${c.wr}%"></div></div>
            <b class="${c.wr >= 50 ? 'good' : 'bad'}">${c.wr}%</b>
          </div>
        </td>
        <td><span class="kda-pill ${kdaClass(c.kda)}">${c.kda}</span></td>
        <td>${c.csm}</td>
        <td class="td-arrow">Build ›</td>
      </tr>`).join('')}
    </tbody>`;

  renderGameList();
  if (!userPickedBuild && favChamp && builds.id !== favChamp.id) selectBuildChamp(favChamp.id, false);
}

// ---------- Suivi de session & Courbe Hextech d'évolution des LP (100 % individuel par compte) ----------
let activeLpModalKey = '';

async function hydrateLpForAccountKey(accKeyLow, regionHint = 'euw') {
  if (!accKeyLow || hydratedLpAccounts.has(accKeyLow) || !api.getOpggSeasonProfile) return;
  const info = accState.lpOverview?.accounts?.[accKeyLow];
  const riotId = info?.riotId || accKeyLow;
  if (!riotId.includes('#')) return;
  hydratedLpAccounts.add(accKeyLow);
  const [gn, tl] = riotId.split('#');
  const reg = String(info?.region || regionHint || 'euw').toLowerCase();
  const res = await api.getOpggSeasonProfile({ gameName: gn, tagLine: tl, region: reg }).catch(() => null);
  if (res?.overview) {
    accState.lpOverview = res.overview;
    renderAccounts();
    renderLpEvolutionPanel();
    if (activeLpModalKey === accKeyLow && !$('lpModalOverlay').hidden) {
      renderLpModalBody(accKeyLow);
    }
  }
}

function buildIndividualLpBlockHtml(cur, titleText) {
  const pts = cur?.points || [];
  if (!pts.length) {
    return `<div class="empty-box">Aucun relevé classé Solo/Duo disponible pour ce compte.</div>`;
  }
  const hasCurve = pts.length >= 2;
  const plotPts = hasCurve ? pts : [{ ...pts[0], ts: pts[0].ts - 3600e3, isBaseline: true }, pts[0]];

  const vals = plotPts.map(p => p.totalLp);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const pad = Math.max(18, Math.round((rawMax - rawMin) * 0.28));
  const minVal = Math.floor((rawMin - pad) / 10) * 10;
  const maxVal = Math.ceil((rawMax + pad) / 10) * 10;
  const span = Math.max(20, maxVal - minVal);

  const W = 860;
  const H = 132;
  const L = 46;
  const R = W - 46;
  const T = 26;
  const B = H - 25;

  const coords = plotPts.map((p, i) => {
    const x = L + ((R - L) * i) / Math.max(1, plotPts.length - 1);
    const y = B - ((p.totalLp - minVal) / span) * (B - T);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), p };
  });

  const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
  const areaD = `${lineD} L${coords[coords.length - 1].x},${B} L${coords[0].x},${B} Z`;
  const midY = Number(((T + B) / 2).toFixed(1));

  const formatShortDate = ts => new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  const formatPtDate = ts => {
    const d = new Date(ts);
    return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} · ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const labelStep = Math.max(1, Math.ceil(coords.length / 7));
  const todayCls = cur.todayLp > 0 ? 'good' : cur.todayLp < 0 ? 'bad' : '';
  const weekCls = cur.weekLp > 0 ? 'good' : cur.weekLp < 0 ? 'bad' : '';
  const uid = Math.random().toString(36).slice(2, 7);

  return `
    <div class="lp-evo-head">
      <div>
        ${titleText ? `<h3><span>${esc(titleText)}</span></h3>` : ''}
        <p class="lp-ind-sub">Rang actuel : <b>${esc(cur.currentLabel)}</b> · Suivi individuel automatique de ce compte</p>
      </div>

      <div class="lp-evo-kpis">
        <div class="lp-kpi">
          <span>Session du jour</span>
          <b class="${todayCls}">${cur.todayLp > 0 ? '+' : ''}${cur.todayLp} LP</b>
          <small>${cur.todayWins}V · ${cur.todayLosses}D aujourd'hui</small>
        </div>
        <div class="lp-kpi">
          <span>7 derniers jours</span>
          <b class="${weekCls}">${cur.weekLp > 0 ? '+' : ''}${cur.weekLp} LP</b>
          <small>${pts.length} relevé${pts.length > 1 ? 's' : ''} enregistrés</small>
        </div>
        <div class="lp-kpi">
          <span>Pic de ce compte</span>
          <b>${esc(cur.peakLabel || cur.currentLabel)}</b>
          <small>Meilleur rang suivi</small>
        </div>
      </div>
    </div>

    <div class="lp-chart-wrap">
      <svg class="lp-svg" viewBox="0 0 ${W} ${H}">
        <defs>
          <linearGradient id="lpArea_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0ac8b9" stop-opacity="0.26"/>
            <stop offset="100%" stop-color="#0ac8b9" stop-opacity="0.0"/>
          </linearGradient>
          <linearGradient id="lpLine_${uid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#c8aa6e"/>
            <stop offset="100%" stop-color="#5eead4"/>
          </linearGradient>
        </defs>
        <line x1="${L}" y1="${T}" x2="${R}" y2="${T}" class="lp-grid-line"/>
        <line x1="${L}" y1="${midY}" x2="${R}" y2="${midY}" class="lp-grid-line"/>
        <line x1="${L}" y1="${B}" x2="${R}" y2="${B}" class="lp-grid-line base"/>
        <path d="${areaD}" fill="url(#lpArea_${uid})"/>
        <path d="${lineD}" fill="none" stroke="url(#lpLine_${uid})" stroke-width="2.3"/>
        ${coords.map((c, idx) => {
          const isLast = idx === coords.length - 1;
          const isFirst = idx === 0;
          const showLbl = hasCurve ? (isFirst || isLast || idx % labelStep === 0) : isLast;
          const deltaStr = c.p.isBaseline ? 'Point de référence' : (c.p.delta ? `${c.p.delta > 0 ? '+' : ''}${c.p.delta} LP` : 'Relevé initial');
          const tip = tipAttr({
            title: c.p.label,
            sub: formatPtDate(c.p.ts),
            cost: deltaStr,
          });
          const anchor = isFirst && coords.length > 1 ? 'start' : isLast && coords.length > 1 ? 'end' : 'middle';
          const shortRank = c.p.label.replace(' · ', ' ');
          const dInline = !c.p.isBaseline && c.p.delta ? ` (${c.p.delta > 0 ? '+' : ''}${c.p.delta})` : '';
          return `<g class="lp-node ${isLast ? 'is-last' : ''}" ${tip}>
            <circle cx="${c.x}" cy="${c.y}" r="${isLast ? 5 : 3.6}"/>
            ${showLbl ? `<text x="${c.x}" y="${Math.max(13, c.y - 10)}" text-anchor="${anchor}" class="lp-pt-val ${isLast ? 'last' : ''}">${esc(shortRank + dInline)}</text>` : ''}
            ${showLbl && !c.p.isBaseline ? `<text x="${c.x}" y="${H - 6}" text-anchor="${anchor}" class="lp-pt-date">${esc(formatShortDate(c.p.ts))}</text>` : ''}
          </g>`;
        }).join('')}
      </svg>
    </div>`;
}

// Dans l'onglet Profil : affiche UNIQUEMENT le suivi de session du compte actuellement connecté !
function renderLpEvolutionPanel() {
  const host = $('lpEvolutionPanel');
  if (!host) return;
  if (!connectedRiotId) {
    host.hidden = true;
    return;
  }
  const cur = accState.lpOverview?.accounts?.[connectedRiotId];
  if (!cur?.points?.length) {
    host.hidden = true;
    return;
  }
  const gName = String(cur.riotId || connectedRiotId).split('#')[0];
  host.hidden = false;
  host.innerHTML = buildIndividualLpBlockHtml(cur, `Suivi de session & Évolution des LP · ${gName}`);
}

// Dans l'onglet Comptes : modale individuelle lorsqu'on clique sur le badge LP d'un compte
function renderLpModalBody(accKeyLow) {
  const cur = accState.lpOverview?.accounts?.[accKeyLow];
  $('lpModalBody').innerHTML = buildIndividualLpBlockHtml(cur, '');
}

function openAccountLpModal(acc) {
  if (!acc?.name) {
    showToast('Riot ID requis', 'Ajoute un Riot ID (Nom#TAG) sur ce compte pour suivre ses LP.', false);
    return;
  }
  const keyLow = acc.name.toLowerCase();
  activeLpModalKey = keyLow;
  $('lpModalRegion').textContent = `SUIVI DE SESSION INDIVIDUEL · ${acc.region_display || 'EUW'}`;
  $('lpModalTitle').textContent = publicRiotId(acc);
  renderLpModalBody(keyLow);
  $('lpModalOverlay').hidden = false;
  hydrateLpForAccountKey(keyLow, acc.region);
}

if ($('lpModalClose')) $('lpModalClose').onclick = () => { $('lpModalOverlay').hidden = true; };
if ($('lpModalOverlay')) {
  $('lpModalOverlay').onclick = e => {
    if (e.target === $('lpModalOverlay')) $('lpModalOverlay').hidden = true;
  };
}

// ---------- Fiche d'un compte : statistiques OP.GG et collection relevée à sa dernière connexion ----------
const accDetail = { acc: null, tab: 'stats', season: null, seasonLoading: false, collection: null, skinSearch: '' };
let collectionRecordedFor = '';

const accDetailKey = () => String(accDetail.acc?.name || '').toLowerCase();

function renderAccountDetailHead() {
  const a = accDetail.acc;
  if (!a) return;
  $('adEyebrow').textContent = `FICHE DU COMPTE · ${a.region_display || ''}`;
  $('adTitle').textContent = publicRiotId(a);
  $('adLoginLabel').textContent = connectedRiotId && accDetailKey() === connectedRiotId ? 'CONNECTÉ' : 'CONNEXION';
}

function accDetailStatsHtml() {
  const a = accDetail.acc, s = accDetail.season;
  const tk = normTierKey(a.tier);
  const games = (s?.wins ?? 0) + (s?.losses ?? 0);
  const wr = games ? Math.round((100 * s.wins) / games) : 0;
  const champs = s?.championStats ?? [];
  const wait = accDetail.seasonLoading ? 'Chargement…' : '—';
  return `
    <div class="acc-dash-tiles ad-tiles">
      <div class="dash-tile">
        <span class="dash-label">Rang Solo/Duo</span>
        <b class="dash-rank"><img src="${miniCrestUrl(a.tier)}" alt="">${esc(formatTierFr(a.tier, a.division))}${tk !== 'UNRANKED' && a.lp !== '' ? ` <i>${esc(a.lp)} LP</i>` : ''}</b>
        <small>Saison passée : ${esc(formatPrevSeasonFr(a.finished_last_season || a.reached_last_season || 'Unranked'))}</small>
      </div>
      <div class="dash-tile">
        <span class="dash-label">Bilan classé</span>
        <b>${games ? `${s.wins}V · ${s.losses}D` : wait}</b>
        <small>${games ? `<b class="${wr >= 50 ? 'good' : 'bad'}">${wr}%</b> de victoires · ${esc(s.queueLabel || 'Solo/Duo')}` : 'Saison en cours'}</small>
      </div>
      <div class="dash-tile">
        <span class="dash-label">Niveau</span>
        <b>${esc(a.level || s?.level || '—')}</b>
        <small>${esc(a.region_display || '')}</small>
      </div>
      <div class="dash-tile">
        <span class="dash-label">Champions joués</span>
        <b>${s ? champs.length : wait}</b>
        <small>${champs.length ? `Le plus joué : ${esc(champName(champs[0].id))}` : 'Classé, saison en cours'}</small>
      </div>
    </div>
    <div class="card panel lp-evo-panel">${buildIndividualLpBlockHtml(accState.lpOverview?.accounts?.[accDetailKey()], '')}</div>
    <div class="section-bar">
      <h2>Performances par champion</h2>
      <span class="section-hint">Saison classée · source OP.GG · clic = build du champion</span>
    </div>
    ${champs.length ? `<div class="table-frame"><table>
      <thead><tr><th></th><th>Champion</th><th>Parties</th><th>Victoires</th><th>KDA</th><th>CS/min</th><th></th></tr></thead>
      <tbody>${champs.map(c => {
        const cwr = Math.round(c.winRate ?? 0), kda = Number(c.kda ?? 0).toFixed(2);
        return `<tr data-champ="${c.id}">
          <td>${champIcon(c.id)}</td>
          <td><b>${esc(champName(c.id))}</b></td>
          <td>${c.games}</td>
          <td><div class="wr"><div class="wr-bar"><div class="${cwr >= 50 ? 'good' : 'bad'}" style="width:${cwr}%"></div></div><b class="${cwr >= 50 ? 'good' : 'bad'}">${cwr}%</b></div></td>
          <td><span class="kda-pill ${kdaClass(kda)}">${kda}</span></td>
          <td>${c.csm != null ? Number(c.csm).toFixed(1) : '–'}</td>
          <td class="td-arrow">Build ›</td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>` : `<div class="empty-box">${accDetail.seasonLoading ? 'Chargement des statistiques OP.GG…'
      : !String(a.name || '').includes('#') ? 'Ajoute un Riot ID (Nom#TAG) à ce compte pour charger ses statistiques.'
      : 'Aucune partie classée trouvée sur OP.GG pour cette saison.'}</div>`}`;
}

function accDetailSkinsHtml() {
  const q = accDetail.skinSearch.trim().toLowerCase();
  const all = accDetail.collection.skins.map(s => ({ ...s, champ: data.champs[s.championId]?.name ?? '' }));
  const list = all
    .filter(s => !q || `${s.name} ${s.champ}`.toLowerCase().includes(q))
    .sort((x, y) => x.champ.localeCompare(y.champ, 'fr') || String(x.name).localeCompare(String(y.name), 'fr'));
  $('adSkinCount').textContent = q ? `${list.length} sur ${all.length} skins` : `${all.length} skin${all.length > 1 ? 's' : ''}`;
  return list.length ? list.map(s => `<figure class="skin-tile">
      <img src="${asset(s.tilePath)}" alt="" loading="lazy">
      <figcaption><b>${esc(s.name)}</b><small>${esc(s.champ)}</small></figcaption>
    </figure>`).join('') : '<div class="empty-box">Aucun skin ne correspond à la recherche.</div>';
}

function accDetailCollectionHtml() {
  const c = accDetail.collection;
  if (!c) {
    return `<div class="empty-box">Aucun relevé pour ce compte. Les skins ne sont lisibles que lorsque le compte est connecté : connecte-le une fois depuis Hextech et sa collection sera enregistrée ici.</div>`;
  }
  const nf = n => (n == null ? '—' : Number(n).toLocaleString('fr-FR'));
  const when = new Date(c.ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `
    <div class="acc-dash-tiles ad-tiles">
      <div class="dash-tile"><span class="dash-label">Skins</span><b>${c.skins.length}</b><small>Hors chromas</small></div>
      <div class="dash-tile"><span class="dash-label">Champions</span><b>${c.champions}</b><small>sur ${c.championsTotal}</small></div>
      <div class="dash-tile"><span class="dash-label">Riot Points</span><b>${nf(c.rp)}</b><small>RP</small></div>
      <div class="dash-tile"><span class="dash-label">Essence bleue</span><b>${nf(c.be)}</b><small>EB</small></div>
    </div>
    <div class="section-bar">
      <h2>Skins possédés</h2>
      <span class="section-hint">Relevé du ${esc(when)}, à la dernière connexion de ce compte</span>
    </div>
    <div class="ad-skin-bar">
      <div class="search">
        ${ICO(ICONS.search, 'search-ico')}
        <input id="adSkinSearch" type="search" placeholder="Rechercher un skin ou un champion…" value="${esc(accDetail.skinSearch)}">
      </div>
      <span id="adSkinCount" class="summary-count"></span>
    </div>
    <div id="adSkinGrid" class="skin-grid"></div>`;
}

function renderAccountDetail() {
  if (!accDetail.acc) return;
  renderAccountDetailHead();
  document.querySelectorAll('#adTabs button').forEach(b => b.classList.toggle('active', b.dataset.adtab === accDetail.tab));
  $('adContent').innerHTML = accDetail.tab === 'collection' ? accDetailCollectionHtml() : accDetailStatsHtml();
  if ($('adSkinGrid')) $('adSkinGrid').innerHTML = accDetailSkinsHtml();
}

async function openAccountDetail(acc) {
  Object.assign(accDetail, { acc, tab: 'stats', season: null, seasonLoading: true, collection: null, skinSearch: '' });
  renderAccountDetail();
  switchTab('accountDetail');
  api.getCollection({ name: acc.name }).catch(() => null).then(c => {
    if (accDetail.acc !== acc) return;
    accDetail.collection = c;
    if (accDetail.tab === 'collection') renderAccountDetail();
  });
  const [gn, tl] = String(acc.name || '').split('#');
  const res = gn && tl ? await api.getOpggSeasonProfile({ gameName: gn, tagLine: tl, region: acc.region }).catch(() => null) : null;
  if (accDetail.acc !== acc) return;
  accDetail.season = res?.season || null;
  accDetail.seasonLoading = false;
  if (res?.overview) accState.lpOverview = res.overview;
  if (accDetail.tab === 'stats') renderAccountDetail();
}

$('btnAdBack').onclick = () => switchTab('accounts');
$('btnAdLogin').onclick = () => accDetail.acc && startAccountLogin(accDetail.acc);
$('adTabs').onclick = e => {
  const b = e.target.closest('button[data-adtab]');
  if (!b || b.dataset.adtab === accDetail.tab) return;
  accDetail.tab = b.dataset.adtab;
  renderAccountDetail();
};
$('adContent').oninput = e => {
  if (e.target.id !== 'adSkinSearch') return;
  accDetail.skinSearch = e.target.value;
  $('adSkinGrid').innerHTML = accDetailSkinsHtml();
};
$('adContent').onclick = e => {
  const row = e.target.closest('tr[data-champ]');
  if (!row) return;
  selectBuildChamp(Number(row.dataset.champ), true);
  switchTab('builds');
};

// ---------- Recommandations concrètes d'objets Anti-compo & Jauge AD/AP ----------
const ANTI_HEALERS = new Set([16, 36, 266, 233, 19, 8, 517, 350, 154, 50, 9, 267, 902, 420, 48, 2, 141, 887, 11, 75, 37, 147, 114, 58, 223]);
const ANTI_TANKS = new Set([516, 14, 36, 31, 54, 223, 154, 113, 33, 89, 12, 201, 111, 72, 897, 98, 78, 57, 32, 3, 75, 106, 875, 420, 82, 122, 6]);
const ANTI_SUPPRESS = new Set([90, 72, 19, 82]);
const ANTI_HARD_CC = new Set([89, 111, 32, 113, 127, 22, 4, 25, 57, 33, 12, 53, 412, 110, 201]);
const ANTI_ASSASSINS = new Set([238, 107, 121, 28, 91, 105, 84, 55, 7, 246, 56, 35, 950, 555]);

function inferMyItemProfile(champJson, build) {
  const roles = champJson?.roles ?? [];
  const dmg = champJson?.tacticalInfo?.damageType || '';
  if (build?.position === 'support' && roles.includes('support') && !roles.includes('marksman')) return 'support';
  if (roles[0] === 'tank') return 'tank';
  const coreIds = build?.coreList?.[0]?.ids ?? build?.core?.ids ?? [];
  if (dmg === 'kMagic' || coreIds.some(id => [6655, 3157, 3089, 4645, 3115, 6653, 3118, 2503].includes(id))) return 'ap';
  if (roles.includes('marksman') || build?.position === 'adc' || coreIds.some(id => [3031, 3085, 3036, 6672, 6673, 3094].includes(id))) return 'adc';
  return 'ad_fighter';
}

function computeAntiCompRecommendations(champJson, build, enemyIds = []) {
  const foes = enemyIds.map(Number).filter(id => id > 0);
  if (!foes.length) return { tips: [], highlightIds: new Set() };
  const profile = inferMyItemProfile(champJson, build);
  const pickValid = ids => (ids || []).find(id => data.items[id]) || 0;
  const tips = [];

  const healers = foes.filter(id => ANTI_HEALERS.has(id));
  if (healers.length >= 1) {
    const itemId = pickValid({ adc: [3033, 3123], ad_fighter: [6609, 3033], ap: [3165, 3916], support: [3165, 3916], tank: [3075, 3076] }[profile]);
    if (itemId) tips.push({ itemId, tag: 'ANTI-SOIN', reason: 'Coupe leurs soins / régénérations élevés', enemies: healers.slice(0, 3) });
  }

  const tanks = foes.filter(id => ANTI_TANKS.has(id));
  if (tanks.length >= 2 && profile !== 'support' && profile !== 'tank') {
    const itemId = pickValid({ adc: [3036, 3153], ad_fighter: [3071, 6694], ap: [3135, 6653] }[profile]);
    if (itemId) tips.push({ itemId, tag: 'ANTI-TANK', reason: `Perce l'armure / PV de leurs ${tanks.length} tanks`, enemies: tanks.slice(0, 3) });
  }

  const suppress = foes.filter(id => ANTI_SUPPRESS.has(id));
  const ccFoes = foes.filter(id => ANTI_SUPPRESS.has(id) || ANTI_HARD_CC.has(id));
  if (suppress.length >= 1 || ccFoes.length >= 2) {
    const itemId = pickValid({ adc: [3139, 3140], support: [3222, 3111], ap: [3102, 3111], ad_fighter: [3111, 3139], tank: [3111] }[profile]);
    if (itemId) tips.push({ itemId, tag: 'ANTI-CC', reason: suppress.length ? 'Purge leur ultime de suppression / cage' : 'Réduit leur lourde chaîne de contrôles', enemies: (suppress.length ? suppress : ccFoes).slice(0, 3) });
  }

  const assassins = foes.filter(id => ANTI_ASSASSINS.has(id));
  if (tips.length < 3 && assassins.length >= 2) {
    const itemId = pickValid({ adc: [3026, 6673], ap: [3157], ad_fighter: [6333, 3053], support: [3190, 3109], tank: [3190, 3075] }[profile]);
    if (itemId) tips.push({ itemId, tag: 'ANTI-BURST', reason: 'Empêche le one-shot de leurs assassins', enemies: assassins.slice(0, 3) });
  }

  const finalTips = tips.slice(0, 3);
  return { tips: finalTips, highlightIds: new Set(finalTips.map(t => t.itemId)) };
}

// ---------- PANNEAU DE BUILD (OP.GG : 2es bottes, 2e départ, 2e sorts, 3 builds core) ----------
async function renderBuild(el, id, build, enemyIds = null) {
  const c = await getChampion(id).catch(() => null);
  const ability = key => c?.spells?.find(s => s.spellKey === key.toLowerCase());
  const abilityIcon = key => {
    const a = ability(key);
    return img(a && asset(a.abilityIconPath), 'ability', a && {
      title: `${key} — ${a.name}`,
      sub: 'Compétence de champion',
      html: abilityTipHtml(a),
    });
  };
  const s = build.stats;
  const [keystone, p1, p2, p3, s1, s2, ...shards] = build.runes?.perkIds ?? [];
  const pTheme = STYLE_THEMES[build.runes?.primaryStyleId] ?? { color: '#c8aa6e', bg: 'rgba(200,170,110,0.08)' };
  const sTheme = STYLE_THEMES[build.runes?.subStyleId] ?? { color: '#59c8c5', bg: 'rgba(89,200,197,0.08)' };

  const perkRow = (pid, isKey = false) => {
    const p = data.perks[pid];
    return `<div class="perk-node ${isKey ? 'is-keystone' : ''}">
      <div class="perk-medallion">${perkIcon(pid, isKey ? 'perk keystone' : 'perk')}</div>
      <div class="perk-copy">
        <b>${esc(p?.name ?? '')}</b>
        ${isKey && p?.shortDesc ? `<small>${esc(strip(p.shortDesc)).slice(0, 90)}${strip(p.shortDesc).length > 90 ? '…' : ''}</small>` : ''}
      </div>
    </div>`;
  };

  const starterSets = build.starterList?.length ? build.starterList : [build.starter].filter(Boolean);
  const bootSets = build.bootsList?.length ? build.bootsList : [build.boots].filter(Boolean);
  const coreSets = build.coreList?.length ? build.coreList : [build.core].filter(Boolean);
  const spellSets = build.spellsList?.length ? build.spellsList : [build.spells].filter(Boolean);

  const renderSetList = (list, showName = false) => (list.length
    ? list.map(st => `<div class="set-option">
        <div class="items">${st.ids.map(i => itemIcon(i)).join('')}</div>
        ${showName && st.ids[0] ? `<span class="set-item-name">${esc(data.items[st.ids[0]]?.name ?? '')}</span>` : ''}
        <div class="set-rates">
          <strong class="wrc">${pct(st.winRate)}</strong>
          <small>${pct(st.pickRate)} des parties</small>
        </div>
      </div>`).join('')
    : '<span class="muted">–</span>');

  const renderCoreRows = list => (list.length
    ? list.map((st, rowIdx) => `<div class="core-build-row ${rowIdx === 0 ? 'primary' : ''}">
        <div class="core-flow">
          ${st.ids.map((iid, idx) => `<div class="core-step">
            <div class="core-icon-wrap">${itemIcon(iid)}${rowIdx === 0 ? `<span class="core-idx">${idx + 1}</span>` : ''}</div>
            <span class="core-name">${esc(data.items[iid]?.name ?? '')}</span>
          </div>`).join('<span class="core-chevron">›</span>')}
        </div>
        <div class="core-rates">
          <strong class="wrc">${pct(st.winRate)}</strong>
          <small>${pct(st.pickRate)} · ${(st.games ?? 0).toLocaleString('fr-FR')} p.</small>
        </div>
      </div>`).join('')
    : '<span class="muted">–</span>');

  const activeFoes = Array.isArray(enemyIds) && enemyIds.length
    ? enemyIds
    : (liveState.activeEnemyIds?.length ? liveState.activeEnemyIds : []);
  const antiComp = computeAntiCompRecommendations(c, build, activeFoes);

  const options = list => (list.length ? list.map(o => {
    const iid = o.ids[0];
    const pr = Math.min(100, Math.round((o.pickRate ?? 0) * 100));
    const isAnti = antiComp.highlightIds.has(Number(iid));
    return `<div class="opt-card ${isAnti ? 'is-anticomp' : ''}">
      ${itemIcon(iid)}
      <div class="opt-meta">
        <b class="opt-name">${esc(data.items[iid]?.name ?? '')}${isAnti ? ' <span class="ac-inline-badge">★ CONTRE EUX</span>' : ''}</b>
        <div class="opt-stats"><strong class="wrc">${pct(o.winRate)}</strong><small>${pct(o.pickRate)} choix</small></div>
        <div class="opt-bar"><div style="width:${Math.max(8, pr)}%"></div></div>
      </div>
    </div>`;
  }).join('') : '<span class="muted">–</span>');

  const antiCompHtml = antiComp.tips.length ? `
    <div class="anticomp-banner">
      <div class="anticomp-head">
        <span class="ac-eyebrow">ADAPTATION TACTIQUE FACE AUX ADVERSAIRES DÉTECTÉS</span>
      </div>
      <div class="anticomp-cards">
        ${antiComp.tips.map(t => `
          <div class="anticomp-card">
            ${itemIcon(t.itemId, 'item big')}
            <div class="ac-body">
              <div class="ac-title-line">
                <span class="ac-tag">${esc(t.tag)}</span>
                <b>${esc(data.items[t.itemId]?.name ?? '')}</b>
              </div>
              <small>${esc(t.reason)}</small>
            </div>
            <div class="ac-foes">${t.enemies.map(eid => champIcon(eid, 'icon tiny')).join('')}</div>
          </div>`).join('')}
      </div>
    </div>` : '';

  const order = build.skills;
  const levels = Array.from({ length: Math.max(15, order.length || 15) }, (_, idx) => idx + 1);
  const moved = s.rankPrev && s.rank ? s.rankPrev - s.rank : 0;

  // Niveau cible à mettre en surbrillance dans la grille (niveau live si ce champion est joué en direct, sinon niveau 1)
  const isLiveMe = liveState.lastMatchActive && liveState.liveMyChampId === Number(id);
  const targetLvl = isLiveMe ? Math.min(levels.length, Math.max(1, liveState.liveNextSkillLvl || 1)) : 1;
  const targetSpell = isLiveMe && liveState.liveNextSkillKey ? liveState.liveNextSkillKey : (order[targetLvl - 1] || build.skillPriority?.[0] || 'Q');
  const keyLbl = k => spellKeyLabel(k);

  const champList = (list, cls) => (list.length ? list.map(x => `<button type="button" class="mini-champ" data-jump="${x.id}">
    <div class="mini-avatar">${champIcon(x.id, 'icon')}</div>
    <span class="mini-name">${esc(champName(x.id))}</span>
    <b class="${cls}">${pct(x.winRate)}</b>
    <small>${x.games.toLocaleString('fr-FR')} p.</small>
  </button>`).join('') : '<span class="muted">Pas assez de parties</span>');

  el.innerHTML = `<div class="build">
    <div class="build-hero" style="background-image:url('${asset(c?.skins?.[0]?.uncenteredSplashPath)}')">
      <div class="hero-main">
        <div class="hero-portrait">
          ${champIcon(id, 'icon hero-icon')}
          ${s.tier ? `<span class="tier-crest tier-${s.tier}">T${s.tier}</span>` : ''}
        </div>
        <div class="hero-text">
          <div class="hero-topline">
            <span class="pill gold"><span class="pill-role">${roleSvg(build.position)}</span>${POS_LABEL[build.position] ?? ''}</span>
            ${s.tier ? `<span class="pill tier-${s.tier}">Tier ${s.tier}</span>` : ''}
            ${build.patch ? `<span class="pill">Patch ${esc(build.patch)}</span>` : ''}
          </div>
          <h1>${esc(champName(id))}</h1>
          <p class="champ-title">${esc(c?.title ?? '')}</p>
          <div class="hero-kpis">
            ${s.rank ? `<div class="hkpi"><span>Rang</span><b>#${s.rank}${moved ? ` <em class="${moved > 0 ? 'up' : 'down'}">${moved > 0 ? '▲' : '▼'}${Math.abs(moved)}</em>` : ''}</b></div>` : ''}
            <div class="hkpi"><span>Victoires</span><b class="${(s.winRate ?? 0) >= 0.5 ? 'good' : ''}">${pct(s.winRate)}</b></div>
            <div class="hkpi"><span>Choix</span><b>${pct(s.pickRate)}</b></div>
            <div class="hkpi"><span>Bans</span><b>${pct(s.banRate)}</b></div>
            ${s.games ? `<div class="hkpi"><span>Parties</span><b>${s.games.toLocaleString('fr-FR')}</b></div>` : ''}
          </div>
        </div>
      </div>
      <div class="hero-actions">
        <button class="btn btn-play" data-act="both">${ICO(ICONS.download)}Importer Runes &amp; Objets</button>
        <div class="hero-sub-btns">
          <button class="btn" data-act="runes">Importer les runes</button>
          <button class="btn" data-act="items">Importer les objets</button>
        </div>
        <span class="msg"></span>
      </div>
    </div>

    <div class="build-layout">
      <div class="build-main">
        <div class="card panel">
          <h3><span>Runes</span><small>${pct(build.runes?.winRate)} de victoires</small></h3>
          <div class="trees">
            <div class="tree" style="--tree-color:${pTheme.color};--tree-bg:${pTheme.bg}">
              <div class="tree-head">${styleIcon(build.runes?.primaryStyleId)}<span>${esc(data.styles[build.runes?.primaryStyleId]?.name)}</span></div>
              <div class="tree-spine">${perkRow(keystone, true)}${perkRow(p1)}${perkRow(p2)}${perkRow(p3)}</div>
            </div>
            <div class="tree" style="--tree-color:${sTheme.color};--tree-bg:${sTheme.bg}">
              <div class="tree-head">${styleIcon(build.runes?.subStyleId)}<span>${esc(data.styles[build.runes?.subStyleId]?.name)}</span></div>
              <div class="tree-spine">${perkRow(s1)}${perkRow(s2)}</div>
              <div class="shards-box">
                <span class="shards-label">Fragments de stats</span>
                <div class="shards">${shards.map(sh => `<div class="shard-pill">${perkIcon(sh, 'shard')}<span>${esc(data.perks[sh]?.name ?? '')}</span></div>`).join('')}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="card panel two">
          <div>
            <h3><span>Sorts d'invocateur</span></h3>
            <div class="spells-combos">
              ${spellSets.map(sp => `<div class="spell-combo-row">
                <div class="spell-icons">${(sp.ids ?? []).map(i => spellIcon(i, 'spell big')).join('')}</div>
                <div class="spell-names">${(sp.ids ?? []).map(i => esc(data.spells[i]?.name ?? '')).join(' + ')}</div>
                <div class="set-rates"><strong class="wrc">${pct(sp.winRate)}</strong><small>${pct(sp.pickRate)} choix</small></div>
              </div>`).join('')}
            </div>
          </div>
          <div>
            <h3><span>Compétences</span><small>${liveState.overlayCfg?.keyLayout === 'qwerty' ? 'QWERTY' : 'AZERTY'}</small></h3>
            <div class="priority">${build.skillPriority.map((k, idx) => `<div class="prio ${idx === 0 ? 'max-first' : ''} ${liveState.overlayCfg?.skillHighlight !== false && k === targetSpell ? 'next-up' : ''}">${abilityIcon(k)}<span class="prio-key" data-skill-key="${k}">${keyLbl(k)}</span>${idx === 0 ? '<span class="prio-max-badge">MAX 1er</span>' : ''}</div>`).join('<span class="arrow">›</span>')}</div>
          </div>
          <div class="skill-grid wide">
            <div class="skill-row skill-header">
              <span class="key-head">Niv.</span>
              ${levels.map(lv => `<span class="lvl-col ${liveState.overlayCfg?.skillHighlight !== false && lv === targetLvl ? 'next-up' : ''}">${lv}</span>`).join('')}
            </div>
            ${['Q', 'W', 'E', 'R'].map(k => `<div class="skill-row">
              <span class="key">${abilityIcon(k)}<b data-skill-key="${k}">${keyLbl(k)}</b></span>
              ${levels.map((lv, i) => {
                const hit = order[i] === k;
                const isNext = liveState.overlayCfg?.skillHighlight !== false && hit && lv === targetLvl;
                return `<span class="cell ${hit ? `on ${k === 'R' ? 'ult' : ''}` : ''} ${isNext ? 'next-up' : ''}">${hit ? i + 1 : ''}</span>`;
              }).join('')}
            </div>`).join('')}
          </div>
        </div>

        <div class="card panel">
          <h3><span>Objets</span></h3>
          ${antiCompHtml}
          <div class="item-rows">
            <div class="item-pair">
              <div class="item-box">
                <div class="item-box-head"><label>Départ</label></div>
                <div class="set-list">${renderSetList(starterSets, false)}</div>
              </div>
              <div class="item-box">
                <div class="item-box-head"><label>Bottes (1er &amp; 2e choix)</label></div>
                <div class="set-list">${renderSetList(bootSets, true)}</div>
              </div>
            </div>
            <div class="item-box core-showcase">
              <div class="item-box-head"><label>Builds principaux (Core)</label></div>
              <div class="core-builds-list">${renderCoreRows(coreSets)}</div>
            </div>
            <div class="item-cols">
              <div class="item-col"><label>4e objet</label>${options(build.fourth)}</div>
              <div class="item-col"><label>5e objet</label>${options(build.fifth)}</div>
              <div class="item-col"><label>6e objet</label>${options(build.sixth)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="build-side">
        <div class="card panel">
          <h3><span>Faible contre</span></h3>
          <div class="mini-row">${champList(build.counters.weak, 'bad')}</div>
          <h3 class="spaced"><span>Fort contre</span></h3>
          <div class="mini-row">${champList(build.counters.strong, 'good')}</div>
        </div>
        ${build.synergies ? `<div class="card panel">
          <h3><span>Synergies ${POS_LABEL[build.synergies.position]}</span><small class="role-mini">${roleSvg(build.synergies.position)}</small></h3>
          <div class="syn-list">${build.synergies.list.map(x => `<button type="button" class="syn" data-jump="${x.id}">
            <div class="syn-pair">${champIcon(id, 'icon small')}<span class="plus">+</span>${champIcon(x.id, 'icon')}</div>
            <div class="syn-meta"><b>${esc(champName(x.id))}</b><small>${x.games.toLocaleString('fr-FR')} parties</small></div>
            <b class="syn-wr ${x.winRate >= 0.5 ? 'good' : 'bad'}">${pct(x.winRate)}</b>
          </button>`).join('') || '<span class="muted">Pas assez de parties</span>'}</div>
        </div>` : ''}
      </div>
    </div>
    <p class="source">Données OP.GG · toutes divisions${build.patch ? ` · patch ${esc(build.patch)}` : ''}</p>
  </div>`;

  const msg = el.querySelector('.msg');
  el.querySelector('[data-act=both]').onclick = () => importBuild('both', id, build, msg);
  el.querySelector('[data-act=runes]').onclick = () => importBuild('runes', id, build, msg);
  el.querySelector('[data-act=items]').onclick = () => importBuild('items', id, build, msg);
  el.querySelectorAll('[data-jump]').forEach(btn => (btn.onclick = () => {
    builds.pos = '';
    selectBuildChamp(Number(btn.dataset.jump), true);
    switchTab('builds');
  }));
  return msg;
}

async function importBuild(kind, id, build, msg) {
  const name = champName(id);
  msg.className = 'msg pending';
  msg.textContent = 'Import…';
  try {
    let replaced = null;
    if (kind !== 'items') replaced = (await api.importRunes({ name, build })).replaced;
    if (kind !== 'runes') await api.importItems({ championId: Number(id), name, build });
    const label = { runes: '✓ Runes importées', items: '✓ Objets importés (boutique en jeu)', both: '✓ Runes et objets importés' }[kind];
    const extra = replaced ? ` · remplace « ${replaced} »` : '';
    msg.className = 'msg ok';
    msg.textContent = label + extra;
    showToast(`${name} ${POS_LABEL[build.position] ?? ''}`, label.replace('✓ ', '') + extra, true);
  } catch (e) {
    const err = cleanErr(e);
    msg.className = 'msg err';
    msg.textContent = `Échec : ${err}`;
    showToast('Import impossible', err, false);
  }
}

const loading = text => `<div class="loading-panel"><span class="hex-spinner"></span><span>${text}</span></div>`;

// ---------- ONGLET 2 : CHAMP SELECT ----------
let sel = {};

function myStatsLine(id) {
  const s = statsFor(id);
  return s
    ? `<div class="mystats-inner">${champIcon(id, 'icon')}<div><span>Toi sur <b>${esc(champName(id))}</b></span>
       <div class="mystats-pills"><span><b>${s.n}</b> parties</span><span><b class="${s.wr >= 50 ? 'good' : 'bad'}">${s.wr}%</b> victoires</span><span>KDA <b>${s.kda}</b></span><span><b>${s.csm}</b> CS/min</span></div></div></div>`
    : `<div class="mystats-inner">${champIcon(id, 'icon')}<div><span>Pas encore joué <b>${esc(champName(id))}</b> dans tes 100 dernières parties.</span></div></div>`;
}

async function renderTeamDamageBar(myTeam, compKey) {
  const el = $('selectCompBar');
  if (!el) return;
  const picks = (myTeam ?? [])
    .map(p => p.championId || p.championPickIntent)
    .filter(id => id > 0);
  if (!picks.length) {
    el.innerHTML = '';
    return;
  }

  const details = await Promise.all(picks.map(id => getChampion(id).catch(() => null)));
  if (sel.compKey !== compKey) return;

  let adSum = 0;
  let apSum = 0;
  let frontline = 0;
  const chips = [];

  picks.forEach((cid, i) => {
    const info = details[i];
    const roles = info?.roles ?? [];
    const dmg = info?.tacticalInfo?.damageType || 'kPhysical';
    const isMelee = info?.tacticalInfo?.attackType === 'melee';
    const isPureTankOrSupp = (roles[0] === 'tank' || roles[0] === 'support') && !roles.includes('marksman') && roles[0] !== 'mage';
    const weight = isPureTankOrSupp ? 0.35 : 1.0;

    if (roles.includes('tank') || (roles[0] === 'fighter' && isMelee)) frontline++;

    let kind = 'ad';
    let lbl = 'AD';
    if (dmg === 'kMagic') {
      apSum += weight;
      kind = isPureTankOrSupp && roles[0] === 'tank' ? 'tank' : 'ap';
      lbl = kind === 'tank' ? 'TANK' : 'AP';
    } else if (dmg === 'kMixed') {
      adSum += weight * 0.55;
      apSum += weight * 0.45;
      kind = 'hyb';
      lbl = 'HYB';
    } else {
      adSum += weight;
      kind = roles[0] === 'tank' ? 'tank' : 'ad';
      lbl = kind === 'tank' ? 'TANK' : 'AD';
    }
    chips.push(`<span class="comp-champ-chip ${kind}">${champIcon(cid, 'icon tiny')}<b>${lbl}</b></span>`);
  });

  const total = Math.max(0.01, adSum + apSum);
  const adPct = Math.round((adSum / total) * 100);
  const apPct = 100 - adPct;

  let verdictCls = 'balanced';
  let verdictTxt = '✓ Dégâts équilibrés (AD / AP)';
  if (picks.length >= 3 && adPct >= 78) {
    verdictCls = 'warn-ad';
    verdictTxt = "▲ Alerte Full AD — L'ennemi va empiler l'Armure";
  } else if (picks.length >= 3 && apPct >= 78) {
    verdictCls = 'warn-ap';
    verdictTxt = "▲ Alerte Full AP — L'ennemi va empiler la RM";
  }

  const frontPill = frontline > 0
    ? `<span class="comp-front-pill ok">Frontline : ${frontline}</span>`
    : (picks.length >= 4 ? '<span class="comp-front-pill warn">▲ Aucune Frontline</span>' : '');

  el.innerHTML = `
    <div class="card comp-balance-card ${verdictCls}">
      <div class="comp-top-row">
        <div class="comp-title-group">
          <span class="comp-eyebrow">ÉQUILIBRE DES DÉGÂTS DE TON ÉQUIPE</span>
          <div class="comp-chips">${chips.join('')}</div>
        </div>
        <div class="comp-verdicts">
          ${frontPill}
          <span class="comp-verdict-pill ${verdictCls}">${esc(verdictTxt)}</span>
        </div>
      </div>
      <div class="comp-gauge-row">
        <span class="comp-pct ad"><b>${adPct}%</b> AD</span>
        <div class="comp-track">
          <div class="comp-fill-ad" style="width:${adPct}%"></div>
          <div class="comp-fill-ap" style="width:${apPct}%"></div>
        </div>
        <span class="comp-pct ap"><b>${apPct}%</b> AP</span>
      </div>
    </div>`;
}

// Cache mémoire des Winrates & Tiers OP.GG par slot en Champ Select (évite tout clignotement à chaque tick WebSocket)
const champSlotMetaCache = new Map();
const champSlotPending = new Map();

function renderSlotMetaHtml(meta) {
  if (!meta) return '<span class="slot-wr-loading">OP.GG…</span>';
  if (meta.error || meta.winRate == null) return '';
  const wrPct = meta.winRate * 100;
  const wrClsName = wrPct >= 51.5 ? 'hi' : wrPct < 48.5 ? 'lo' : 'mid';
  const roleLbl = meta.position && POS_LABEL[meta.position] ? ` · ${POS_LABEL[meta.position]}` : '';
  const pickLbl = meta.pickRate != null ? ` · Pick ${pct(meta.pickRate)}` : '';
  const banLbl = meta.banRate != null ? ` · Ban ${pct(meta.banRate)}` : '';
  const tip = `Winrate OP.GG${roleLbl}${pickLbl}${banLbl}`;
  const tierHtml = meta.tier != null
    ? `<span class="slot-tier t-${meta.tier === 0 ? 'op' : meta.tier}" title="${esc(`Tier ${meta.tier === 0 ? 'OP' : meta.tier}${roleLbl}`)}">${meta.tier === 0 ? 'OP' : `T${meta.tier}`}</span>`
    : '';
  return `${tierHtml}<span class="slot-wr ${wrClsName}" title="${esc(tip)}"><b>${pct(meta.winRate)}</b><small>WR</small></span>`;
}

function fetchChampSlotMeta(cid, position, mode) {
  const normPos = position || '';
  const key = `${cid}|${normPos}|${mode}`;
  if (champSlotMetaCache.has(key)) return Promise.resolve(champSlotMetaCache.get(key));
  if (champSlotPending.has(key)) return champSlotPending.get(key);
  const alias = data.champs[cid]?.alias;
  if (!alias) return Promise.resolve(null);

  const p = api.getBuild({ id: cid, alias, position: normPos, mode })
    .then(b => {
      const entry = {
        winRate: b?.stats?.winRate ?? null,
        pickRate: b?.stats?.pickRate ?? null,
        banRate: b?.stats?.banRate ?? null,
        tier: b?.stats?.tier ?? null,
        position: b?.position || normPos,
      };
      champSlotMetaCache.set(key, entry);
      champSlotPending.delete(key);
      return entry;
    })
    .catch(() => {
      const errEntry = { error: true };
      champSlotMetaCache.set(key, errEntry);
      champSlotPending.delete(key);
      return errEntry;
    });

  champSlotPending.set(key, p);
  return p;
}

async function hydrateSelectSlotStats(session) {
  const mode = await (sel.modeP || Promise.resolve('ranked'));
  sel.resolvedMode = mode;
  const allSlots = [...(session.myTeam ?? []), ...(session.theirTeam ?? [])];
  const tasks = [];
  for (const p of allSlots) {
    const cid = p.championId || p.championPickIntent;
    if (!(cid > 0) || !data.champs[cid]) continue;
    const pos = p.assignedPosition || '';
    const key = `${cid}|${pos}|${mode}`;
    if (champSlotMetaCache.has(key)) continue;
    tasks.push(fetchChampSlotMeta(cid, pos, mode).then(meta => {
      const container = $('selectTeams');
      if (!container || !meta) return;
      container.querySelectorAll(`[data-slot-meta-key="${CSS.escape(key)}"]`).forEach(el => {
        el.innerHTML = renderSlotMetaHtml(meta);
      });
      if (!pos && meta.position && POS_LABEL[meta.position]) {
        container.querySelectorAll(`[data-slot-deduced-key="${CSS.escape(key)}"]`).forEach(el => {
          el.innerHTML = `<i class="slot-role">${roleSvg(meta.position)}</i>${esc(POS_LABEL[meta.position])}`;
        });
      }
    }));
  }
  if (tasks.length) await Promise.allSettled(tasks);
}

function renderSelect(session) {
  $('pillSelect').hidden = !session;
  if (!session && currentTabId === 'select') switchTab('stats'); // draft terminée ou annulée
  syncContextTabs();
  if (!session) {
    sel = {};
    liveState.activeEnemyIds = [];
    $('selectTeams').innerHTML = `
      <div class="standby-card compact">
        <span class="empty-medal">${ICO(ICONS.swords)}</span>
        <p class="collection-eyebrow">SALON DE DRAFT EN VEILLE</p>
        <h3>Pas de champ select en cours</h3>
        <p class="standby-desc">Dès l'entrée en sélection des champions, les compositions, bans, jauge d'équilibre AD/AP, counters automatiques et le build OP.GG apparaissent ici en direct.</p>
      </div>`;
    $('selectBuild').innerHTML = $('selectCounter').innerHTML = '';
    if ($('selectCompBar')) $('selectCompBar').innerHTML = '';
    return;
  }

  sel.modeP ??= api.lcu('/lol-gameflow/v1/session')
    .then(g => {
      const m = g.gameData?.queue?.gameMode === 'ARAM' ? 'aram' : 'ranked';
      sel.resolvedMode = m;
      return m;
    }, () => {
      sel.resolvedMode = 'ranked';
      return 'ranked';
    });
  const activeMode = sel.resolvedMode || 'ranked';

  const meCell = session.myTeam.find(p => p.cellId === session.localPlayerCellId);
  const myId = meCell?.championId || meCell?.championPickIntent;
  const enemies = session.theirTeam.map(p => p.championId).filter(Boolean);
  liveState.activeEnemyIds = enemies;

  const compKey = session.myTeam.map(p => p.championId || p.championPickIntent || 0).join(',');
  if (compKey !== sel.compKey) {
    sel.compKey = compKey;
    renderTeamDamageBar(session.myTeam, compKey);
  }

  // Extraction complète des bans depuis session.actions (Solo/Duo & Draft moderne) avec repli sur session.bans
  const myCells = new Set((session.myTeam ?? []).map(p => p.cellId));
  const theirCells = new Set((session.theirTeam ?? []).map(p => p.cellId));
  const actAllyBans = [];
  const actEnemyBans = [];
  for (const a of (session.actions ?? []).flat()) {
    if (a.type !== 'ban' || !(a.championId > 0)) continue;
    const isAlly = typeof a.isAllyAction === 'boolean'
      ? a.isAllyAction
      : myCells.has(a.actorCellId) ? true : theirCells.has(a.actorCellId) ? false : null;
    const entry = { id: a.championId, completed: !!a.completed };
    if (isAlly === true) actAllyBans.push(entry);
    else if (isAlly === false) actEnemyBans.push(entry);
  }
  const allyBanList = actAllyBans.length
    ? actAllyBans
    : (session.bans?.myTeamBans ?? []).filter(id => id > 0).map(id => ({ id, completed: true }));
  const enemyBanList = actEnemyBans.length
    ? actEnemyBans
    : (session.bans?.theirTeamBans ?? []).filter(id => id > 0).map(id => ({ id, completed: true }));

  const player = p => {
    const isMe = p.cellId === session.localPlayerCellId;
    const cid = p.championId || p.championPickIntent;
    const isIntent = !p.championId && p.championPickIntent;
    const pos = p.assignedPosition || '';
    const slotKey = cid > 0 ? `${cid}|${pos}|${activeMode}` : '';
    const cachedMeta = slotKey ? champSlotMetaCache.get(slotKey) : null;
    const effectivePos = pos || (cachedMeta && !cachedMeta.error ? cachedMeta.position : '') || '';
    const rolePart = effectivePos && POS_LABEL[effectivePos]
      ? `<i class="slot-role">${roleSvg(effectivePos)}</i>${esc(POS_LABEL[effectivePos])}`
      : '';
    const youPart = isMe ? `${rolePart ? ' · ' : ''}<strong class="you-tag">TOI</strong>` : '';
    const subAttr = (!pos && slotKey && !rolePart) ? ` data-slot-deduced-key="${esc(slotKey)}"` : '';
    const metaBox = cid > 0
      ? `<div class="slot-meta" data-slot-meta-key="${esc(slotKey)}">${renderSlotMetaHtml(cachedMeta)}</div>`
      : '';

    return `<div class="slot ${isMe ? 'me' : ''} ${cid ? 'picked' : 'picking'}">
      ${champIcon(cid, `icon big ${isIntent ? 'intent' : ''}`)}
      <div class="slot-info">
        <b>${p.championId ? esc(champName(p.championId)) : p.championPickIntent ? `${esc(champName(p.championPickIntent))}…` : 'En sélection'}</b>
        <span${subAttr}>${rolePart}${youPart}</span>
      </div>
      ${metaBox}
    </div>`;
  };

  const bans = list => (list.length
    ? list.map(b => `<span class="ban-chip ${b.completed ? '' : 'pending'}">${champIcon(b.id, 'icon small banned')}</span>`).join('')
    : '<span class="no-bans">Aucun ban</span>');

  $('selectTeams').innerHTML = `<div class="draft">
    <div class="card team ally">
      <div class="team-head"><h3>Ton équipe</h3><div class="bans">${bans(allyBanList)}</div></div>
      <div class="team-slots">${session.myTeam.map(player).join('')}</div>
    </div>
    <div class="card team enemy">
      <div class="team-head"><h3>Adversaires</h3><div class="bans">${bans(enemyBanList)}</div></div>
      <div class="team-slots">${session.theirTeam.map(player).join('')}</div>
    </div>
  </div>${myId ? `<div class="mystats">${myStatsLine(myId)}</div>` : ''}`;

  hydrateSelectSlotStats(session);

  const position = meCell?.assignedPosition;
  const flatActions = (session.actions ?? []).flat();
  const hasPickActions = flatActions.some(a => a.type === 'pick');
  const locked = hasPickActions
    ? flatActions.some(a => a.actorCellId === session.localPlayerCellId && a.type === 'pick' && a.completed)
    : !!meCell?.championId;

  // Les suggestions de counters n'apparaissent QUE tant que tu n'as pas verrouillé ton champion
  if (locked) {
    sel.counterKey = '';
    $('selectCounter').innerHTML = '';
  } else {
    const counterKey = `${enemies.join(',')}|${position}`;
    if (counterKey !== sel.counterKey) {
      sel.counterKey = counterKey;
      suggestCounters(enemies, position, counterKey);
    }
  }

  if (!myId) return;
  const key = `${myId}|${position}|${enemies.join(',')}`;
  if (key !== sel.key) {
    sel.key = key;
    const champKey = `${myId}|${position}`;
    if (champKey !== sel.champFetchKey) {
      sel.champFetchKey = champKey;
      $('selectBuild').innerHTML = loading(`Build OP.GG de ${esc(champName(myId))}…`);
      sel.buildP = sel.modeP.then(mode => api.getBuild({ id: myId, alias: data.champs[myId].alias, position, mode }));
    }
    sel.msgP = sel.buildP.then(
      build => (sel.key === key ? renderBuild($('selectBuild'), myId, build, enemies) : null),
      e => { if (sel.key === key) $('selectBuild').innerHTML = `<div class="empty-box">Build indisponible : ${esc(cleanErr(e))}</div>`; return null; });
  }
  const lockKey = `${myId}|${position}`;
  if ($('autoImport').checked && locked && sel.autoDone !== lockKey) {
    sel.autoDone = lockKey;
    Promise.all([sel.buildP, sel.msgP]).then(([build, msg]) => msg && importBuild('both', myId, build, msg)).catch(() => {});
  }
}

async function suggestCounters(enemies, position, key) {
  const el = $('selectCounter');
  const mode = await sel.modeP;
  if (!position || !enemies.length || mode === 'aram') { el.innerHTML = ''; return; }
  const enemyBuilds = await Promise.all(enemies.map(id => (data.champs[id]
    ? api.getBuild({ id, alias: data.champs[id].alias, position, mode }).catch(() => null)
    : Promise.resolve(null))));
  if (sel.counterKey !== key) return;
  let i = enemyBuilds.findIndex(b => b?.positions[0] === position);
  if (i < 0) i = enemyBuilds.findIndex(b => b?.positions.includes(position));
  if (i < 0 || !enemyBuilds[i].counters.weak.length) { el.innerHTML = ''; return; }
  const enemy = enemies[i];
  el.innerHTML = `<div class="card counter-tip">
    <div class="counter-enemy">
      <div class="enemy-target">${champIcon(enemy, 'icon big')}<span class="target-role">${roleSvg(position)}</span></div>
      <div>
        <span class="collection-eyebrow">ADVERSAIRE DE LANE DÉTECTÉ</span>
        <h3>Counters de ${esc(champName(enemy))} · ${POS_LABEL[position]} adverse</h3>
      </div>
    </div>
    <div class="counter-picks">${enemyBuilds[i].counters.weak.map(c => {
      const mine = statsFor(c.id);
      return `<button type="button" class="counter-pick" data-id="${c.id}">
        ${champIcon(c.id, 'icon big')}
        <div class="cp-body">
          <div class="cp-top"><b>${esc(champName(c.id))}</b><span class="cp-cta">Build ›</span></div>
          <span class="good">${pct(1 - c.winRate)} de victoires contre lui</span>
          <small>${c.games.toLocaleString('fr-FR')} parties${mine ? ` · toi : ${mine.n} parties, ${mine.wr}%` : ''}</small>
        </div>
      </button>`;
    }).join('')}</div>
  </div>`;
  el.querySelectorAll('.counter-pick').forEach(b => (b.onclick = () => {
    builds.pos = position;
    selectBuildChamp(Number(b.dataset.id), true);
    switchTab('builds');
  }));
}

function setAutoImportEnabled(val) {
  const on = !!val;
  localStorage.setItem('autoImport', on ? '1' : '0');
  if ($('autoImport')) $('autoImport').checked = on;
  if ($('setAutoImport')) $('setAutoImport').checked = on;
}
setAutoImportEnabled(localStorage.getItem('autoImport') === '1');
$('autoImport').onchange = () => setAutoImportEnabled($('autoImport').checked);
if ($('setAutoImport')) $('setAutoImport').onchange = () => setAutoImportEnabled($('setAutoImport').checked);

// ---------- ONGLET 3 : BUILDS ----------
const builds = { id: null, pos: '' };

function renderChampGrid() {
  const q = $('champSearch').value.trim().toLowerCase();
  $('clearSearch').hidden = !q;
  const entries = Object.entries(data.champs)
    .filter(([, c]) => c.name.toLowerCase().includes(q))
    .sort((a, b) => a[1].name.localeCompare(b[1].name));
  $('champCount').textContent = `${entries.length} champion${entries.length > 1 ? 's' : ''}`;
  $('champGrid').innerHTML = entries
    .map(([id, c]) => `<button type="button" class="champ ${Number(id) === builds.id ? 'active' : ''}" data-id="${id}" ${tipAttr({ title: c.name })} aria-label="${esc(c.name)}">${champIcon(id, 'icon')}</button>`)
    .join('');
}

function setChampDrawerCollapsed(collapsed) {
  $('champDrawer').classList.toggle('collapsed', collapsed);
  $('champDrawerWrap').classList.toggle('collapsed', collapsed);
  $('toggleGrid').classList.toggle('collapsed', collapsed);
  localStorage.setItem('champDrawerCollapsed', collapsed ? '1' : '0');
}
setChampDrawerCollapsed(localStorage.getItem('champDrawerCollapsed') === '1');

$('champSearch').oninput = () => {
  setChampDrawerCollapsed(false);
  renderChampGrid();
};
$('champSearch').onfocus = () => setChampDrawerCollapsed(false);
$('clearSearch').onclick = () => { $('champSearch').value = ''; renderChampGrid(); $('champSearch').focus(); };
$('toggleGrid').onclick = () => setChampDrawerCollapsed(!$('champDrawer').classList.contains('collapsed'));
$('btnChampHandle').onclick = () => setChampDrawerCollapsed(!$('champDrawer').classList.contains('collapsed'));
$('champGrid').onclick = e => {
  const b = e.target.closest('.champ');
  if (!b) return;
  selectBuildChamp(Number(b.dataset.id), true);
  setChampDrawerCollapsed(true); // replie la grille pour laisser la place au build
};
$('posSeg').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  builds.pos = b.dataset.pos;
  showBuildTab();
};

function selectBuildChamp(id, manual = true) {
  if (manual) userPickedBuild = true;
  builds.id = id;
  renderChampGrid();
  showBuildTab();
}

async function showBuildTab() {
  document.querySelectorAll('#posSeg button').forEach(b => b.classList.toggle('active', b.dataset.pos === builds.pos));
  const { id, pos } = builds;
  if (!id || !data.champs[id]) return;
  $('buildView').innerHTML = loading(`Build OP.GG de ${esc(champName(id))}…`);
  try {
    const build = await api.getBuild({ id, alias: data.champs[id].alias, position: pos === 'aram' ? '' : pos, mode: pos === 'aram' ? 'aram' : 'ranked' });
    if (builds.id === id && builds.pos === pos) renderBuild($('buildView'), id, build);
  } catch (e) {
    $('buildView').innerHTML = `<div class="empty-box">Build indisponible : ${esc(cleanErr(e))}</div>`;
  }
}

// ---------- ONGLET 4 : EN PARTIE, SCOUTING 10 JOUEURS & OVERLAY EN JEU ----------
const DRAGON_SVG = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L16 6.5L21 5.5L18.5 11L21 15.5L15.5 16L12 22L8.5 16L3 15.5L5.5 11L3 5.5L8 6.5L12 2Z" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="11.5" r="2.2" fill="currentColor"/></svg>';
const BARON_SVG = '<svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 19,7 17,18 12,22 7,18 5,7" stroke="currentColor" stroke-width="1.5"/><circle cx="9.5" cy="10" r="1.3" fill="currentColor"/><circle cx="14.5" cy="10" r="1.3" fill="currentColor"/><circle cx="12" cy="14" r="1.6" fill="currentColor"/></svg>';

// Icônes vectorielles Hextech dédiées aux badges tactiques forgés double-chambre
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
  const svg = t.kind === 'role' ? roleSvg(t.role || 'auto') : (TAG_ICONS[t.kind] || '');
  const tip = t.tip ? tipAttr({ title: t.label, desc: t.tip }) : '';
  return `<span class="s-tag ${esc(t.kind)}" ${tip}>${svg ? `<span class="st-medallion">${svg}</span>` : ''}<span class="st-label">${esc(t.label)}</span></span>`;
}

const POS_ORDER = { top: 0, jungle: 1, middle: 2, mid: 2, bottom: 3, adc: 3, utility: 4, support: 4 };
const NORM_LIVE_POS = {
  TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', MID: 'middle',
  BOTTOM: 'bottom', BOT: 'bottom', ADC: 'bottom',
  UTILITY: 'utility', SUPPORT: 'utility',
};

const liveState = {
  scoutSig: '',
  scoutPending: false,
  scouting: {},
  region: 'euw',
  overlayCfg: {
    enabled: true,
    hotkey: 'Alt+X',
    champHeads: true,
    skillHighlight: true,
    skillHighlightMode: 'always',
    keyLayout: 'azerty',
    champSelectPop: true,
    previewActive: false,
    previewMode: '',
    matchActive: false,
    panelOpen: false,
  },
  lastMatchActive: false,
  liveMyChampId: 0,
  liveNextSkillLvl: 1,
  liveNextSkillKey: '',
};

function spellKeyLabel(k) {
  const up = String(k || '').toUpperCase();
  if (liveState.overlayCfg?.keyLayout === 'qwerty') return up;
  return { Q: 'A', W: 'Z', E: 'E', R: 'R' }[up] || up;
}

function refreshRenderedSkillLabels() {
  document.querySelectorAll('[data-skill-key]').forEach(el => {
    el.textContent = spellKeyLabel(el.dataset.skillKey);
  });
}

async function getChampAbilitiesMeta(cid) {
  if (!cid) return null;
  const c = await getChampion(cid).catch(() => null);
  if (!c?.spells?.length) return null;
  const meta = {};
  for (const k of ['Q', 'W', 'E', 'R']) {
    const sp = c.spells.find(s => String(s.spellKey || '').toLowerCase() === k.toLowerCase());
    if (sp) {
      meta[k] = { name: sp.name || k, icon: asset(sp.abilityIconPath) };
    }
  }
  return Object.keys(meta).length ? meta : null;
}

function champAvatarUrl(id) {
  return id ? `${CD}v1/champion-icons/${id}.png` : '';
}

function wrBadgeCls(wr) {
  if (wr == null) return '';
  if (wr >= 60) return 'wr-top';
  if (wr >= 53) return 'wr-hi';
  if (wr <= 47) return 'wr-lo';
  return '';
}

function averageRankLabel(players) {
  const scores = players
    .map(p => p.scout)
    .filter(sc => sc && !sc.isBot && normTierKey(sc.tier) !== 'UNRANKED')
    .map(sc => {
      const tk = normTierKey(sc.tier);
      const tv = TIER_RANK_VAL[tk] || 0;
      const dv = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(tk) ? 4 : (DIV_VAL[String(sc.division || 'IV').toUpperCase()] || 2);
      return (tv - 1) * 4 + dv;
    });
  if (!scores.length) return '';
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  if (avg >= 29) return 'Maître+';
  const tierIdx = Math.max(1, Math.min(7, Math.floor((avg - 1) / 4) + 1));
  const divIdx = ((avg - 1) % 4) + 1;
  const tierKey = Object.keys(TIER_RANK_VAL).find(k => TIER_RANK_VAL[k] === tierIdx) || 'GOLD';
  const divKey = { 1: 'IV', 2: 'III', 3: 'II', 4: 'I' }[divIdx] || '';
  return formatTierFr(tierKey, divKey);
}

function averageWr(players) {
  const rankedVals = players.map(p => p.scout).filter(sc => sc && !sc.isBot && sc.winRate != null && sc.wrSource === 'ranked').map(sc => sc.winRate);
  const vals = rankedVals.length ? rankedVals : players.map(p => p.scout?.winRate).filter(v => v != null);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

function buildOverlayStaticMaps() {
  const champMap = {};
  for (const [id, c] of Object.entries(data.champs)) {
    champMap[id] = { name: c.name, alias: c.alias, icon: champAvatarUrl(id) };
  }
  const itemMap = {};
  for (const [id, it] of Object.entries(data.items)) {
    itemMap[id] = { name: it.name, cost: it.priceTotal ? `${it.priceTotal} PO` : '', icon: asset(it.iconPath) };
  }
  const spellMap = {};
  for (const [id, sp] of Object.entries(data.spells)) {
    spellMap[id] = { name: sp.name, icon: asset(sp.iconPath), cooldown: Number(sp.cooldown) || 0 };
  }
  const perkMap = {};
  for (const [id, pk] of Object.entries(data.perks)) {
    perkMap[id] = { name: pk.name, icon: asset(pk.iconPath) };
  }
  return { champMap, itemMap, spellMap, perkMap };
}

function formatHotkeyPretty(hk) {
  return String(hk || 'Alt+X')
    .replace('CommandOrControl', 'Ctrl')
    .replace(/\+/g, ' + ');
}

function eventToElectronAccelerator(e) {
  const code = e.code || '';
  const key = e.key || '';
  if (['Control', 'Shift', 'Alt', 'Meta', 'OS'].includes(key)) return null;

  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');

  let main = '';
  if (/^Key([A-Z])$/.test(code)) main = code.slice(3);
  else if (/^Digit([0-9])$/.test(code)) main = code.slice(5);
  else if (/^Numpad([0-9])$/.test(code)) main = `num${code.slice(6)}`;
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key.toUpperCase())) main = key.toUpperCase();
  else {
    const map = {
      Space: 'Space', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=',
      BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';',
      Quote: "'", Comma: ',', Period: '.', Slash: '/',
      Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End',
      PageUp: 'PageUp', PageDown: 'PageDown',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv',
    };
    main = map[code] || (key.length === 1 && /^[A-Za-z0-9]$/.test(key) ? key.toUpperCase() : '');
  }
  if (!main) return null;
  if (main === 'F9' && mods.length === 0) return null; // F9 verrouille les bords d'écran dans LoL
  return [...mods, main].join('+');
}

// Raccourcis enregistrables : panneau (hotkey) et barre des têtes (headsHotkey)
const HOTKEY_UI = {
  hotkey: { btn: 'btnRecordHotkey', label: 'ovHotkeyLabel', def: 'Alt+X', what: 'Overlay en jeu' },
  headsHotkey: { btn: 'btnRecordHeadsHotkey', label: 'ovHeadsHotkeyLabel', def: 'Alt+V', what: 'Barre des têtes' },
};
let recordingHotkey = null;

function stopRecordingHotkey() {
  if (!recordingHotkey) return;
  const ui = HOTKEY_UI[recordingHotkey];
  $(ui.btn).classList.remove('recording');
  $(ui.label).textContent = formatHotkeyPretty(liveState.overlayCfg[recordingHotkey] || ui.def);
  recordingHotkey = null;
  api.pauseOverlayShortcut(false).catch(() => {});
}

for (const [field, ui] of Object.entries(HOTKEY_UI)) {
  $(ui.btn).onclick = async () => {
    const wasField = recordingHotkey;
    stopRecordingHotkey();
    if (wasField === field) return;
    recordingHotkey = field;
    $(ui.btn).classList.add('recording');
    $(ui.label).textContent = 'Appuie sur une touche…';
    await api.pauseOverlayShortcut(true).catch(() => {});
  };
}

window.addEventListener('keydown', async e => {
  if (!recordingHotkey) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'Escape') {
    stopRecordingHotkey();
    return;
  }
  const accel = eventToElectronAccelerator(e);
  if (!accel) return;
  const field = recordingHotkey;
  const ui = HOTKEY_UI[field];
  recordingHotkey = null;
  $(ui.btn).classList.remove('recording');
  try {
    const st = await api.setOverlayConfig({ [field]: accel });
    syncOverlayControlsUi(st);
    showToast('Raccourci enregistré', `${ui.what} associé à ${formatHotkeyPretty(st[field])}`);
  } catch (err) {
    $(ui.label).textContent = formatHotkeyPretty(liveState.overlayCfg[field] || ui.def);
    api.pauseOverlayShortcut(false).catch(() => {});
    showToast('Raccourci indisponible', cleanErr(err), false);
  }
}, true);

function syncOverlayControlsUi(st) {
  const prevLayout = liveState.overlayCfg.keyLayout;
  liveState.overlayCfg = { ...liveState.overlayCfg, ...st };
  if ($('ovEnabledToggle')) $('ovEnabledToggle').checked = !!liveState.overlayCfg.enabled;
  if ($('ovChampHeadsToggle')) $('ovChampHeadsToggle').checked = liveState.overlayCfg.champHeads !== false;
  if ($('ovSkillHighlightToggle')) $('ovSkillHighlightToggle').checked = liveState.overlayCfg.skillHighlight !== false;
  if ($('setChampSelectPop')) $('setChampSelectPop').checked = liveState.overlayCfg.champSelectPop !== false;
  if ($('setLaunchStartup')) $('setLaunchStartup').checked = liveState.overlayCfg.launchAtStartup !== false;
  if ($('setStartMinimized')) $('setStartMinimized').checked = liveState.overlayCfg.startMinimized !== false;
  if ($('setCloseToTray')) $('setCloseToTray').checked = liveState.overlayCfg.closeToTray !== false;
  $('setDiscordRpc').checked = liveState.overlayCfg.discordRpc !== false;
  document.querySelectorAll('#segDiscordShow button').forEach(b => b.classList.toggle('active', !(liveState.overlayCfg.discordHide ?? []).includes(b.dataset.dshow)));
  if (typeof liveState.overlayCfg.lolHudScale === 'number') {
    $('hudScaleInfo').textContent = `détectée : ${Math.round(liveState.overlayCfg.lolHudScale * 100)} %`;
  }
  $('setAutoAccept').checked = !!liveState.overlayCfg.autoAccept;
  $('setAutoBan').checked = !!liveState.overlayCfg.autoBan;
  $('setAutoPick').checked = !!liveState.overlayCfg.autoPick;
  renderCsSlots();

  document.querySelectorAll('#segKeyLayout button').forEach(b => {
    b.classList.toggle('active', b.dataset.layout === (liveState.overlayCfg.keyLayout || 'azerty'));
  });
  document.querySelectorAll('#segSkillMode button').forEach(b => {
    b.classList.toggle('active', b.dataset.skmode === (liveState.overlayCfg.skillHighlightMode || 'onLevelUp'));
  });

  if (prevLayout !== liveState.overlayCfg.keyLayout) {
    refreshRenderedSkillLabels();
  }

  if (!recordingHotkey && $('ovHotkeyLabel')) {
    $('ovHotkeyLabel').textContent = formatHotkeyPretty(liveState.overlayCfg.hotkey);
    $('ovHeadsHotkeyLabel').textContent = formatHotkeyPretty(liveState.overlayCfg.headsHotkey || 'Alt+V');
  }

  const isPanelPrev = liveState.overlayCfg.previewActive && liveState.overlayCfg.previewMode !== 'hud';
  const isHudPrev = liveState.overlayCfg.previewActive && liveState.overlayCfg.previewMode === 'hud';

  if (liveState.overlayCfg.matchActive) {
    const lbl = liveState.overlayCfg.panelOpen ? "Masquer l'overlay" : "› Afficher l'overlay";
    if ($('btnOverlayPreview')) $('btnOverlayPreview').textContent = lbl;
    if ($('btnSettingsPreviewPanel')) $('btnSettingsPreviewPanel').textContent = lbl;
  } else {
    if ($('btnOverlayPreview')) {
      $('btnOverlayPreview').textContent = isPanelPrev ? "Fermer l'aperçu" : "› Aperçu Overlay";
    }
    if ($('btnSettingsPreviewPanel')) {
      $('btnSettingsPreviewPanel').textContent = isPanelPrev ? "Fermer l'aperçu 5v5" : "› Aperçu Panneau 5v5";
    }
  }
  if ($('btnLiveHudPreview')) {
    $('btnLiveHudPreview').textContent = isHudPrev ? "Fermer Widgets HUD" : "› Widgets HUD";
  }
  if ($('btnSettingsPreviewHud')) {
    $('btnSettingsPreviewHud').textContent = isHudPrev
      ? "Fermer l'aperçu des Widgets HUD"
      : "› Tester & déplacer les Widgets HUD";
  }
}

$('ovEnabledToggle').onchange = () => {
  api.setOverlayConfig({ enabled: $('ovEnabledToggle').checked }).then(syncOverlayControlsUi);
};
if ($('ovChampHeadsToggle')) {
  $('ovChampHeadsToggle').onchange = () => {
    api.setOverlayConfig({ champHeads: $('ovChampHeadsToggle').checked }).then(syncOverlayControlsUi);
  };
}
if ($('ovSkillHighlightToggle')) {
  $('ovSkillHighlightToggle').onchange = () => {
    api.setOverlayConfig({ skillHighlight: $('ovSkillHighlightToggle').checked }).then(syncOverlayControlsUi);
  };
}
if ($('setChampSelectPop')) {
  $('setChampSelectPop').onchange = () => {
    api.setOverlayConfig({ champSelectPop: $('setChampSelectPop').checked }).then(syncOverlayControlsUi);
  };
}
if ($('setLaunchStartup')) {
  $('setLaunchStartup').onchange = () => {
    api.setOverlayConfig({ launchAtStartup: $('setLaunchStartup').checked }).then(st => {
      syncOverlayControlsUi(st);
      showToast(
        st.launchAtStartup ? 'Démarrage Windows activé' : 'Démarrage Windows désactivé',
        st.launchAtStartup ? "Hextech se lancera automatiquement à l'allumage du PC." : "Hextech ne s'ouvrira plus tout seul au démarrage.",
      );
    });
  };
}
if ($('setStartMinimized')) {
  $('setStartMinimized').onchange = () => {
    api.setOverlayConfig({ startMinimized: $('setStartMinimized').checked }).then(syncOverlayControlsUi);
  };
}
if ($('setCloseToTray')) {
  $('setCloseToTray').onchange = () => {
    api.setOverlayConfig({ closeToTray: $('setCloseToTray').checked }).then(syncOverlayControlsUi);
  };
}
$('setDiscordRpc').onchange = () => api.setOverlayConfig({ discordRpc: $('setDiscordRpc').checked }).then(syncOverlayControlsUi);
$('segDiscordShow').onclick = e => {
  const b = e.target.closest('button[data-dshow]');
  if (!b) return;
  b.classList.toggle('active');
  const discordHide = [...document.querySelectorAll('#segDiscordShow button:not(.active)')].map(x => x.dataset.dshow);
  api.setOverlayConfig({ discordHide }).then(syncOverlayControlsUi);
};
if ($('btnFullQuitApp')) {
  $('btnFullQuitApp').onclick = () => api.quitApp?.();
}

// ---------- Auto-accept / Auto-ban / Auto-pick ----------
for (const [id, key] of [['setAutoAccept', 'autoAccept'], ['setAutoBan', 'autoBan'], ['setAutoPick', 'autoPick']]) {
  $(id).onchange = () => api.setOverlayConfig({ [key]: $(id).checked }).then(syncOverlayControlsUi);
}

const CS_RANKS = ['1er choix', '2e choix', '3e choix'];
let csPicking = null; // { kind: 'ban' | 'pick', idx }
const csRole = { ban: '', pick: '' }; // rôle affiché par liste ('' = liste par défaut)

// Liste affichée : liste par défaut ou celle du rôle sélectionné
function csChoices(kind, role = csRole[kind]) {
  const cfg = liveState.overlayCfg;
  return (role ? cfg[`${kind}ChoicesByRole`]?.[role] : cfg[`${kind}Choices`]) || [0, 0, 0];
}

function renderCsSlots() {
  for (const kind of ['ban', 'pick']) {
    document.querySelectorAll(`.cs-roles[data-kind="${kind}"] button`).forEach(b => {
      b.classList.toggle('active', b.dataset.role === csRole[kind]);
      b.classList.toggle('has', csChoices(kind, b.dataset.role).some(Boolean));
    });
    const choices = csChoices(kind);
    $(`${kind}Slots`).innerHTML = choices.map((id, idx) => `
      <button type="button" class="cs-slot ${id ? '' : 'empty'}" data-idx="${idx}">
        ${id ? `<img src="${champAvatarUrl(id)}" alt="">` : '<span class="cs-plus">+</span>'}
        <span class="cs-slot-copy"><small>${CS_RANKS[idx]}</small><b>${id ? esc(data.champs[id]?.name ?? `#${id}`) : 'Aucun'}</b></span>
        ${id ? '<span class="cs-clear" title="Retirer">×</span>' : ''}
      </button>`).join('');
  }
}

function saveCsChoice(kind, idx, id) {
  const choices = [...csChoices(kind)];
  choices[idx] = id;
  const role = csRole[kind];
  const key = `${kind}ChoicesByRole`;
  const patch = role ? { [key]: { ...liveState.overlayCfg[key], [role]: choices } } : { [`${kind}Choices`]: choices };
  api.setOverlayConfig(patch).then(syncOverlayControlsUi);
}

document.querySelectorAll('.cs-roles').forEach(seg => {
  seg.onclick = e => {
    const b = e.target.closest('button[data-role]');
    if (!b) return;
    csRole[seg.dataset.kind] = b.dataset.role;
    closeCsPicker();
    renderCsSlots();
  };
});

// Winrates OP.GG actuels ({ id: { all, top: { wr, rate }, ... } }), chargés à la première ouverture
let csStats = null;
let csStatsLoading = false;
let csPickerRole = ''; // poste filtré dans le sélecteur ('' = tous)
const CS_PICKER_ROLES = [['', 'Tous'], ['top', 'Top'], ['jungle', 'Jungle'], ['middle', 'Mid'], ['bottom', 'ADC'], ['utility', 'Support']];

function loadCsStats() {
  if (csStats || csStatsLoading) return;
  csStatsLoading = true;
  api.getChampStats()
    .then(s => { csStats = s; if (csPicking) renderCsPickerGrid(); })
    .catch(() => {})
    .finally(() => { csStatsLoading = false; });
}

function renderCsPickerGrid() {
  const q = $('csPickerSearch').value.trim().toLowerCase();
  const role = csStats ? csPickerRole : '';
  $('csPickerRoles').innerHTML = CS_PICKER_ROLES.map(([r, label]) => `
    <button type="button" data-role="${r}" class="${r === csPickerRole ? 'active' : ''}" title="${label}">
      ${r ? `<span class="role-ico">${ROLE_SVG[r]}</span>` : label}
    </button>`).join('');
  // Un poste = champions joués au moins 15 % du temps à ce poste, triés par winrate
  const wr = id => (role ? csStats[id]?.[role]?.wr : csStats?.[id]?.all);
  const list = Object.entries(data.champs)
    .filter(([id, c]) => (!q || c.name.toLowerCase().includes(q)) && (!role || (csStats[id]?.[role]?.rate ?? 0) >= 15))
    .sort((a, b) => (role ? (wr(b[0]) ?? 0) - (wr(a[0]) ?? 0) : a[1].name.localeCompare(b[1].name)));
  $('csPickerGrid').innerHTML = list.map(([id, c]) => {
    const w = wr(id);
    const tone = w >= 51 ? 'good' : w < 49 ? 'bad' : '';
    return `
    <button type="button" class="cs-pick" data-id="${id}" title="${esc(c.name)}">
      <img src="${champAvatarUrl(id)}" alt="" loading="lazy"><span>${esc(c.name)}</span>
      ${w != null ? `<em class="cs-wr ${tone}">${w.toFixed(1)} %</em>` : ''}
    </button>`;
  }).join('') || '<div class="muted cs-none">Aucun champion</div>';
}

function closeCsPicker() {
  $('csPicker').hidden = true;
  csPicking = null;
}

for (const kind of ['ban', 'pick']) {
  $(`${kind}Slots`).onclick = e => {
    const slot = e.target.closest('.cs-slot');
    if (!slot) return;
    const idx = Number(slot.dataset.idx);
    if (e.target.closest('.cs-clear')) return saveCsChoice(kind, idx, 0);
    csPicking = { kind, idx };
    const r = slot.getBoundingClientRect();
    const picker = $('csPicker');
    $('csPickerSearch').value = '';
    csPickerRole = csRole[kind];
    loadCsStats();
    renderCsPickerGrid();
    picker.hidden = false;
    picker.style.left = `${Math.min(r.left, innerWidth - picker.offsetWidth - 12)}px`;
    picker.style.top = `${r.bottom + picker.offsetHeight + 6 > innerHeight ? Math.max(8, r.top - picker.offsetHeight - 6) : r.bottom + 6}px`;
    $('csPickerSearch').focus();
  };
}
$('csPickerSearch').oninput = renderCsPickerGrid;
$('csPickerRoles').onclick = e => {
  const b = e.target.closest('button[data-role]');
  if (!b) return;
  csPickerRole = b.dataset.role;
  renderCsPickerGrid();
  $('csPickerSearch').focus();
};
$('csPickerSearch').onkeydown = e => {
  if (e.key === 'Escape') closeCsPicker();
  if (e.key === 'Enter') $('csPickerGrid').querySelector('.cs-pick')?.click();
};
$('csPickerGrid').onclick = e => {
  const b = e.target.closest('.cs-pick');
  if (!b || !csPicking) return;
  saveCsChoice(csPicking.kind, csPicking.idx, Number(b.dataset.id));
  closeCsPicker();
};
document.addEventListener('mousedown', e => {
  if (csPicking && !e.target.closest('#csPicker, .cs-slot')) closeCsPicker();
});
// La page défile sous le sélecteur (position fixe) : on le ferme
document.addEventListener('scroll', e => {
  if (csPicking && !e.target.closest?.('#csPicker')) closeCsPicker();
}, true);
// Thème de couleur (theme.js)
function renderThemePicker() {
  $('themePicker').innerHTML = Object.entries(hextechTheme.THEMES).map(([key, t]) => `
    <button type="button" class="theme-swatch ${key === hextechTheme.current ? 'active' : ''}" data-theme="${key}" title="${t.label}" aria-label="${t.label}">
      <i style="background:${t.swatch}"></i><span>${t.label}</span>
    </button>`).join('');
}
renderThemePicker();
$('themePicker').onclick = e => {
  const b = e.target.closest('button[data-theme]');
  if (!b) return;
  hextechTheme.set(b.dataset.theme);
  renderThemePicker();
};

if ($('segKeyLayout')) {
  $('segKeyLayout').onclick = e => {
    const b = e.target.closest('button[data-layout]');
    if (!b) return;
    api.setOverlayConfig({ keyLayout: b.dataset.layout }).then(st => {
      syncOverlayControlsUi(st);
      showToast('Clavier mis à jour', st.keyLayout === 'qwerty' ? 'Touches de sorts : Q / W / E / R' : 'Touches de sorts : A / Z / E / R');
    });
  };
}
if ($('segSkillMode')) {
  $('segSkillMode').onclick = e => {
    const b = e.target.closest('button[data-skmode]');
    if (!b) return;
    api.setOverlayConfig({ skillHighlightMode: b.dataset.skmode }).then(syncOverlayControlsUi);
  };
}
if ($('btnResetHeadsHotkey')) {
  $('btnResetHeadsHotkey').onclick = async () => {
    stopRecordingHotkey();
    try {
      const st = await api.setOverlayConfig({ headsHotkey: 'Alt+V' });
      syncOverlayControlsUi(st);
      showToast('Raccourci rétabli', 'Barre des têtes associée à Alt + V');
    } catch (err) {
      showToast('Erreur raccourci', cleanErr(err), false);
    }
  };
}
if ($('btnResetHotkey')) {
  $('btnResetHotkey').onclick = async () => {
    stopRecordingHotkey();
    try {
      const st = await api.setOverlayConfig({ hotkey: 'Alt+X' });
      syncOverlayControlsUi(st);
      showToast('Raccourci rétabli', 'Overlay associé à Alt + X');
    } catch (err) {
      showToast('Erreur raccourci', cleanErr(err), false);
    }
  };
}
if ($('btnResetWidgetPos')) {
  $('btnResetWidgetPos').onclick = async () => {
    localStorage.removeItem('ovPos_champHeads');
    localStorage.removeItem('ovPos_skillUp');
    localStorage.removeItem('ovPos_skillHudV2');
    localStorage.removeItem('ovSkillScaleMult');
    await api.resetOverlayPositions().catch(() => {});
    showToast('Positions réinitialisées', 'Les widgets HUD ont repris leur emplacement par défaut.');
  };
}
if ($('btnLiveJumpSettings')) {
  $('btnLiveJumpSettings').onclick = () => switchTab('settings');
}

async function handlePanelPreviewClick() {
  if (liveState.overlayCfg.matchActive) {
    const st = await api.toggleOverlayPanel();
    syncOverlayControlsUi(st);
    return;
  }
  const isPanelPrev = liveState.overlayCfg.previewActive && liveState.overlayCfg.previewMode !== 'hud';
  const next = !isPanelPrev;
  if (next) {
    if (!Object.keys(data.champs).length) await loadGameData().catch(() => {});
    await pushDemoOverlayPayload();
  }
  const st = await api.setOverlayPreview({ active: next, mode: 'panel' });
  syncOverlayControlsUi(st);
}

async function handleHudPreviewClick() {
  const isHudPrev = liveState.overlayCfg.previewActive && liveState.overlayCfg.previewMode === 'hud';
  const next = !isHudPrev;
  if (next) {
    if (!Object.keys(data.champs).length) await loadGameData().catch(() => {});
    await pushDemoOverlayPayload();
  }
  const st = await api.setOverlayPreview({ active: next, mode: 'hud' });
  syncOverlayControlsUi(st);
}

$('btnOverlayPreview').onclick = handlePanelPreviewClick;
if ($('btnSettingsPreviewPanel')) $('btnSettingsPreviewPanel').onclick = handlePanelPreviewClick;
if ($('btnLiveHudPreview')) $('btnLiveHudPreview').onclick = handleHudPreviewClick;
if ($('btnSettingsPreviewHud')) $('btnSettingsPreviewHud').onclick = handleHudPreviewClick;

api.onOverlayState(syncOverlayControlsUi);
api.getOverlayConfig().then(syncOverlayControlsUi).catch(() => {});

// Aperçu réaliste de l'overlay hors-partie en utilisant les Riot IDs publics de tes comptes sauvegardés
async function pushDemoOverlayPayload() {
  const maps = buildOverlayStaticMaps();
  const sampleChamps = [
    // Alliés : Top, Jungle, Mid, ADC (toi), Support
    { cid: 98, pos: 'top', spells: [4, 12], keystone: 8437, items: [3068, 3111, 3075, 0, 0, 0, 3340], k: 2, d: 1, a: 11, cs: 141, lvl: 13, accIdx: 2 },
    { cid: 64, pos: 'jungle', spells: [4, 11], keystone: 8010, items: [6610, 3071, 3047, 3053, 0, 0, 3364], k: 4, d: 3, a: 8, cs: 128, lvl: 12, accIdx: 1 },
    { cid: 103, pos: 'middle', spells: [4, 14], keystone: 8112, items: [6655, 3020, 4645, 0, 0, 0, 3363], k: 5, d: 3, a: 4, cs: 152, lvl: 13, accIdx: 3 },
    { cid: 29, pos: 'bottom', spells: [4, 7], keystone: 8008, items: [3153, 3085, 3031, 3006, 3036, 0, 3363], k: 7, d: 2, a: 5, cs: 164, lvl: 13, accIdx: 0, isMe: true },
    { cid: 267, pos: 'utility', spells: [4, 3], keystone: 8214, items: [3870, 6617, 3158, 3504, 0, 0, 3364], k: 1, d: 2, a: 14, cs: 22, lvl: 11, accIdx: 4 },
    // Adversaires : Top, Jungle, Mid, ADC, Support (face-à-face par rôle !)
    { cid: 122, pos: 'top', spells: [4, 6], keystone: 8010, items: [3078, 3047, 3053, 0, 0, 0, 3340], k: 2, d: 4, a: 1, cs: 134, lvl: 12, accIdx: 7 },
    { cid: 121, pos: 'jungle', spells: [4, 11], keystone: 8128, items: [6692, 3158, 3814, 0, 0, 0, 3364], k: 3, d: 5, a: 3, cs: 119, lvl: 11, accIdx: 8 },
    { cid: 238, pos: 'middle', spells: [4, 14], keystone: 8112, items: [3142, 6692, 3158, 0, 0, 0, 3364], k: 5, d: 4, a: 2, cs: 146, lvl: 13, accIdx: 6 },
    { cid: 222, pos: 'bottom', spells: [4, 21], keystone: 8008, items: [3031, 3085, 3006, 0, 0, 0, 3363], k: 4, d: 4, a: 3, cs: 158, lvl: 12, accIdx: 5 },
    { cid: 412, pos: 'utility', spells: [4, 14], keystone: 8439, items: [3869, 3190, 3117, 0, 0, 0, 3364], k: 0, d: 2, a: 9, cs: 26, lvl: 10, accIdx: 9 },
  ];

  // Utilise uniquement les Riot ID publics (Pseudo#TAG), jamais d'identifiant de connexion
  const savedRiotIds = accState.list.map(a => a.name).filter(n => n && n.includes('#'));
  const scoutReq = [];
  const rawPlayers = sampleChamps.map((sc, i) => {
    const riotId = savedRiotIds[sc.accIdx] || '';
    const isBot = !riotId;
    const key = `demo_${i}`;
    const team = i < 5 ? 'ORDER' : 'CHAOS';
    if (!isBot) scoutReq.push({ key, team, riotId, championId: sc.cid, position: sc.pos, isBot: false });
    return {
      key,
      isMe: !!sc.isMe,
      isBot,
      team: i < 5 ? 'ORDER' : 'CHAOS',
      championId: sc.cid,
      championName: champName(sc.cid),
      champIcon: champAvatarUrl(sc.cid),
      position: sc.pos,
      displayName: riotId || `Bot ${champName(sc.cid)}`,
      riotId,
      level: sc.lvl,
      kills: sc.k,
      deaths: sc.d,
      assists: sc.a,
      cs: sc.cs,
      spell1Id: sc.spells[0] || 0,
      spell2Id: sc.spells[1] || 0,
      spell1Icon: maps.spellMap[sc.spells[0]]?.icon || '',
      spell1Name: maps.spellMap[sc.spells[0]]?.name || '',
      spell2Icon: maps.spellMap[sc.spells[1]]?.icon || '',
      spell2Name: maps.spellMap[sc.spells[1]]?.name || '',
      keystoneIcon: maps.perkMap[sc.keystone]?.icon || '',
      keystoneName: maps.perkMap[sc.keystone]?.name || '',
      items: sc.items.map(id => maps.itemMap[id] || null),
    };
  });

  const demoAbilitiesMeta = await getChampAbilitiesMeta(29);

  const makePayload = scoutMap => {
    const withScout = rawPlayers.map(p => ({ ...p, scout: p.isBot ? { isBot: true } : (scoutMap[p.key] || null) }));
    const allies = withScout.slice(0, 5);
    const enemies = withScout.slice(5, 10);
    return {
      matchActive: false,
      isPreview: true,
      loadingScreen: false,
      gameTime: 1094,
      dragonText: 'Disponible',
      dragonReady: true,
      baronText: '1:46',
      baronReady: false,
      allies,
      enemies,
      allyAvgRank: averageRankLabel(allies),
      enemyAvgRank: averageRankLabel(enemies),
      myLevel: 6,
      myAbilities: { Q: 1, W: 1, E: 3, R: 0 },
      myChampion: {
        id: 29,
        name: champName(29),
        alias: data.champs[29]?.alias || 'Twitch',
        icon: champAvatarUrl(29),
        position: 'adc',
        isAram: false,
        abilitiesMeta: demoAbilitiesMeta,
      },
      ...maps,
    };
  };

  api.pushOverlayData(makePayload({}));
  if (scoutReq.length) {
    api.scoutPlayers(scoutReq).then(res => {
      if (liveState.overlayCfg.previewActive) {
        const pls = res?.players || {};
        // En mode Aperçu uniquement, illustre un badge DuoQ réaliste sur une paire alliée si tes propres comptes n'ont pas joué ensemble
        if (pls.demo_3 && pls.demo_4 && !pls.demo_3.premade) {
          const duoTag = { kind: 'duo1', label: 'Duo · 4p', tip: 'Premade détecté — 4 parties récentes ensemble (75% WR)' };
          pls.demo_3.tags = [duoTag, ...(pls.demo_3.tags || [])].slice(0, 3);
          pls.demo_4.tags = [duoTag, ...(pls.demo_4.tags || [])].slice(0, 3);
        }
        api.pushOverlayData(makePayload(pls));
      }
    }).catch(() => {});
  }
}

function resolveChampId(championName, rawChampionName, byName, byAlias) {
  if (championName && byName[championName]) return byName[championName];
  const alias = String(rawChampionName || '').replace(/^game_character_displayname_/i, '').toLowerCase();
  if (alias && byAlias[alias]) return byAlias[alias];
  return 0;
}

function renderLivePlayerRow(p) {
  const sc = p.scout;
  const isBot = p.isBot || sc?.isBot;

  let rankCol = '';
  let poolCol = '';
  let tagsHtml = '';

  if (isBot) {
    rankCol = `<div class="lp-scout-rank">${renderTagBadge({ kind: 'bot', label: 'Bot IA' })}<small>Partie contre l'IA / Outil d'entraînement</small></div>`;
    poolCol = `<div class="lp-scout-pool"><small class="muted">Pas d'historique classé</small></div>`;
  } else if (!sc) {
    rankCol = `<div class="lp-scout-rank"><span class="muted">Analyse OP.GG &amp; LCU…</span></div>`;
    poolCol = `<div class="lp-scout-pool"><span class="muted">Récupération des champions joués…</span></div>`;
  } else {
    const rankStr = sc.lp != null && normTierKey(sc.tier) !== 'UNRANKED'
      ? `${formatTierFr(sc.tier, sc.division)} · ${sc.lp} LP`
      : formatTierFr(sc.tier, sc.division);
    const wrVal = sc.winRate != null ? Math.round(sc.winRate) : null;
    const recTxt = sc.wins != null && sc.losses != null && (sc.wins + sc.losses) > 0
      ? `${sc.wins}V - ${sc.losses}D${sc.wrSource === 'recent' ? ' (récent)' : ''}`
      : '0 partie classée';

    rankCol = `
      <div class="lp-scout-rank">
        <div class="lp-rk-top">
          <img class="lp-mini-crest" src="${miniCrestUrl(sc.tier)}" alt="">
          <b>${esc(rankStr)}</b>
          ${sc.level ? `<small class="lp-lvl-txt">Niv. ${sc.level}</small>` : ''}
        </div>
        <div class="lp-wr-row">
          ${wrVal != null
            ? `<span class="ov-wr-badge ${wrBadgeCls(sc.winRate)}">${sc.winRate}% WR</span>
               <div class="lp-wr-bar"><div class="${wrVal >= 50 ? 'good' : 'bad'}" style="width:${Math.min(100, Math.max(6, wrVal))}%"></div></div>`
            : ''}
          <small>${esc(recTxt)}</small>
        </div>
      </div>`;

    tagsHtml = (sc.tags ?? []).map(renderTagBadge).join('');

    const cc = sc.currentChamp;
    const curHtml = cc && cc.games > 0
      ? `<div class="lp-cur-champ">Sur <b>${esc(p.championName)}</b> : <b class="${wrBadgeCls(cc.winRate)}">${Math.round(cc.winRate)}% WR</b> · ${cc.games} parties · <b>${cc.kda}</b> KDA</div>`
      : `<div class="lp-cur-champ">Sur <b>${esc(p.championName)}</b> : <span class="muted">0 partie classée</span></div>`;

    const mainsHtml = (sc.topChamps ?? []).map(c => {
      const cname = champName(c.id);
      const tip = tipAttr({
        title: `${cname} — Champion le + joué`,
        sub: `${c.winRate}% WR · ${c.games} parties (${c.wins}V - ${c.losses}D)`,
        cost: `${c.kda} KDA`,
        desc: 'Clique pour consulter le build OP.GG de ce champion.',
        icon: champAvatarUrl(c.id),
      });
      return `<button type="button" class="lp-main-chip ${c.isCurrent ? 'current' : ''}" data-champ="${c.id}" ${tip}>
        ${champIcon(c.id, 'icon tiny')}
        <b class="${wrBadgeCls(c.winRate)}">${Math.round(c.winRate ?? 0)}%</b>
        <small>(${c.games})</small>
      </button>`;
    }).join('');

    poolCol = `
      <div class="lp-scout-pool">
        ${curHtml}
        ${mainsHtml ? `<div class="lp-mains-row"><span class="lp-mains-lbl">+ joués :</span>${mainsHtml}</div>` : ''}
      </div>`;
  }

  const fullRiotId = sc?.riotId || p.riotId || '';
  const canOpenOpgg = !isBot && fullRiotId.includes('#');

  return `<div class="lp-row enriched ${p.isMe ? 'me' : ''}">
    <div class="lp-hero-cluster">
      <button type="button" class="lvl-wrap champ-jump" data-champ="${p.championId || ''}">
        ${p.championId ? champIcon(p.championId, 'icon big') : '<div class="icon big empty"></div>'}
        <span class="lvl">${p.level || 1}</span>
      </button>
      <div class="stack">${spellIcon(p.spell1Id)}${spellIcon(p.spell2Id)}</div>
      ${p.keystoneId ? perkIcon(p.keystoneId, 'spell round') : '<span class="spell round empty"></span>'}
    </div>

    <div class="lp-ident-col">
      <div class="lp-ident-top">
        ${p.position ? `<span class="role-mini">${roleSvg(p.position)}</span>` : ''}
        <b>${esc(p.championName)}</b>
        ${canOpenOpgg
          ? `<button type="button" class="lp-opgg-link" data-opgg="${esc(fullRiotId)}" data-region="${esc(sc?.region || liveState.region)}">${esc(fullRiotId)} ↗</button>`
          : `<span class="lp-sname">${esc(p.displayName)}</span>`}
      </div>
      ${tagsHtml ? `<div class="lp-tags-row">${tagsHtml}</div>` : ''}
    </div>

    ${rankCol}
    ${poolCol}

    <div class="lp-live-right">
      <div class="lp-kda">
        <b>${p.kills} / <em>${p.deaths}</em> / ${p.assists}</b>
        <span>${p.cs} CS</span>
      </div>
      <div class="g-items">
        <div class="item-rack">${p.itemIds.slice(0, 6).map(i => itemIcon(i)).join('')}</div>
        <div class="trinket-slot">${itemIcon(p.itemIds[6], 'item trinket')}</div>
      </div>
    </div>
  </div>`;
}

$('liveContent').onclick = $('recapContent').onclick = e => {
  const opBtn = e.target.closest('[data-opgg]');
  if (opBtn) {
    const riotId = opBtn.dataset.opgg;
    const reg = opBtn.dataset.region || 'euw';
    const slug = encodeURIComponent(riotId.replace('#', '-'));
    api.openOpgg(`https://www.op.gg/summoners/${encodeURIComponent(reg)}/${slug}`);
    return;
  }
  const cBtn = e.target.closest('[data-champ]');
  if (cBtn && Number(cBtn.dataset.champ) > 0) {
    selectBuildChamp(Number(cBtn.dataset.champ), true);
    switchTab('builds');
  }
};

async function readLoadingScreenRoster() {
  const gf = await api.lcu('/lol-gameflow/v1/session').catch(() => null);
  if (!gf || !['GameStart', 'InProgress'].includes(gf.phase)) return null;
  const t1 = gf.gameData?.teamOne ?? [];
  const t2 = gf.gameData?.teamTwo ?? [];
  if (!t1.length && !t2.length) return null;
  const meSum = await api.lcu('/lol-summoner/v1/current-summoner').catch(() => null);
  const myPuuid = meSum?.puuid || null;

  const mapGfPlayer = (gp, teamCode, idx) => {
    const cid = Number(gp.championId) || 0;
    const gn = gp.riotIdGameName || gp.summonerName || '';
    const tl = gp.riotIdTagLine || '';
    const riotId = gp.riotId || (gn && tl ? `${gn}#${tl}` : '');
    const isBot = !!gp.botDifficulty || (!gp.puuid && !riotId.includes('#'));
    const pos = NORM_LIVE_POS[String(gp.selectedPosition || '').toUpperCase()] || '';
    return {
      key: gp.puuid || `${teamCode}_${cid}_${idx}`,
      puuid: gp.puuid || null,
      team: teamCode,
      isMe: !!(myPuuid && gp.puuid === myPuuid),
      isBot,
      championId: cid,
      championName: cid ? champName(cid) : 'Champion',
      position: pos,
      riotId,
      gameName: gn,
      tagLine: tl,
      displayName: riotId || gn || 'Invocateur',
      level: 1,
      spell1Id: gp.spell1Id || 0,
      spell2Id: gp.spell2Id || 0,
      keystoneId: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      cs: 0,
      itemIds: [0, 0, 0, 0, 0, 0, 0],
    };
  };

  const p1 = t1.map((gp, i) => mapGfPlayer(gp, 'ORDER', i));
  const p2 = t2.map((gp, i) => mapGfPlayer(gp, 'CHAOS', i));
  const meInT2 = p2.some(p => p.isMe);
  return {
    loadingScreen: true,
    isAram: gf.gameData?.queue?.gameMode === 'ARAM' || gf.map?.id === 12,
    gameTime: 0,
    dragonText: 'Pas encore apparu',
    dragonReady: false,
    baronText: '20:00',
    baronReady: false,
    allies: meInT2 ? p2 : p1,
    enemies: meInT2 ? p1 : p2,
  };
}

async function pollLive() {
  const byName = Object.fromEntries(Object.entries(data.champs).map(([id, c]) => [c.name, Number(id)]));
  const byAlias = Object.fromEntries(Object.entries(data.champs).map(([id, c]) => [c.alias.toLowerCase(), Number(id)]));
  const spellByName = Object.fromEntries(Object.values(data.spells).map(s => [s.name, s.id]));

  let match = null;
  try {
    const d = await api.live();
    const normRiot = s => String(s ?? '').replace(/[\u2066-\u2069]/g, '').trim().toLowerCase();
    const meRiot = normRiot(d.activePlayer?.riotId);
    const meName = normRiot(d.activePlayer?.riotIdGameName ?? d.activePlayer?.summonerName);
    const allRaw = d.allPlayers ?? [];
    const meRaw = allRaw.find(p => (meRiot && normRiot(p.riotId) === meRiot)
      || (meName && normRiot(p.riotIdGameName ?? p.summonerName) === meName));
    const myTeam = meRaw?.team ?? 'ORDER';
    const t = d.gameData?.gameTime ?? 0;

    const lastEv = name => (d.events?.Events ?? []).filter(e => e.EventName === name).pop();
    const drakeEv = lastEv('DragonKill');
    const baronEv = lastEv('BaronKill');
    const drakeLeft = drakeEv ? drakeEv.EventTime + 300 - t : (t < 300 ? 300 - t : 0);
    const baronLeft = baronEv ? baronEv.EventTime + 360 - t : (t < 1200 ? 1200 - t : 0);

    const mapLivePlayer = (p, idx) => {
      const cid = resolveChampId(p.championName, p.rawChampionName, byName, byAlias);
      const itemIds = Array(7).fill(0);
      for (const it of (p.items ?? [])) {
        if (it.slot >= 0 && it.slot < 7) itemIds[it.slot] = it.itemID;
      }
      const gn = p.riotIdGameName || '';
      const tl = p.riotIdTagLine || '';
      const riotId = p.riotId || (gn && tl ? `${gn}#${tl}` : '');
      const pos = NORM_LIVE_POS[String(p.position || '').toUpperCase()] || '';
      return {
        key: riotId || `${p.team}_${cid}_${p.summonerName || idx}`,
        team: p.team,
        isMe: p === meRaw,
        isBot: !!p.isBot,
        championId: cid,
        championName: p.championName || champName(cid),
        position: pos,
        riotId,
        gameName: gn,
        tagLine: tl,
        displayName: riotId || p.riotIdGameName || p.summonerName || 'Invocateur',
        level: p.level || 1,
        spell1Id: spellByName[p.summonerSpells?.summonerSpellOne?.displayName] || 0,
        spell2Id: spellByName[p.summonerSpells?.summonerSpellTwo?.displayName] || 0,
        keystoneId: p.runes?.keystone?.id || 0,
        kills: p.scores?.kills ?? 0,
        deaths: p.scores?.deaths ?? 0,
        assists: p.scores?.assists ?? 0,
        cs: p.scores?.creepScore ?? 0,
        itemIds,
      };
    };

    const mapped = allRaw.map(mapLivePlayer);
    const sortByPos = list => [...list].sort((a, b) => (POS_ORDER[a.position] ?? 9) - (POS_ORDER[b.position] ?? 9));
    const ap = d.activePlayer || {};
    const ab = ap.abilities || {};
    const myAbilities = ab.Q || ab.W || ab.E || ab.R ? {
      Q: Number(ab.Q?.abilityLevel ?? 0),
      W: Number(ab.W?.abilityLevel ?? 0),
      E: Number(ab.E?.abilityLevel ?? 0),
      R: Number(ab.R?.abilityLevel ?? 0),
    } : null;
    const myLevel = Number(ap.level || meRaw?.level || 1);

    const hasGameStart = (d.events?.Events ?? []).some(e => e.EventName === 'GameStart') || t >= 2;
    match = {
      loadingScreen: !hasGameStart,
      isAram: String(d.gameData?.gameMode || '').toUpperCase() === 'ARAM',
      gameTime: t,
      dragonText: drakeLeft > 0 ? mmss(drakeLeft) : 'Disponible',
      dragonReady: drakeLeft <= 0,
      baronText: baronLeft > 0 ? mmss(baronLeft) : 'Disponible',
      baronReady: baronLeft <= 0,
      myLevel,
      myAbilities,
      allies: sortByPos(mapped.filter(p => p.team === myTeam)),
      enemies: sortByPos(mapped.filter(p => p.team !== myTeam)),
    };
  } catch {
    match = await readLoadingScreenRoster().catch(() => null);
  }

  if (!match) {
    $('pillLive').hidden = true;
    syncContextTabs();
    $('liveClockCard').hidden = true;
    if (liveState.lastMatchActive) {
      liveState.lastMatchActive = false;
      liveState.liveMyChampId = 0;
      liveState.recapCheckedAt = 0;
      api.pushOverlayData({ matchActive: false });
    }

    const recap = await getLatestPostGameRecap().catch(() => null);
    if (recap) {
      $('liveEyebrow').textContent = `RÉCAPITULATIF DE FIN DE PARTIE · ${recap.queueLabel.toUpperCase()}`;
      $('liveTitle').textContent = recap.myWin ? 'DERNIÈRE PARTIE : VICTOIRE' : 'DERNIÈRE PARTIE : DÉFAITE';
      $('liveContent').innerHTML = renderPostGameRecapHtml(recap);
      return;
    }

    $('liveEyebrow').textContent = 'SCOUTING 10 JOUEURS & OVERLAY EN JEU';
    $('liveTitle').textContent = 'EN PARTIE';
    const hkTxt = formatHotkeyPretty(liveState.overlayCfg.hotkey);
    $('liveContent').innerHTML = `
      <div class="card live-standby-hero">
        <div class="lsh-radar" aria-hidden="true">
          <span class="lsh-ring r1"></span>
          <span class="lsh-ring r2"></span>
          <div class="lsh-core">
            <svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 21,7.2 21,16.8 12,22 3,16.8 3,7.2" stroke="currentColor" stroke-width="1.5"/><polygon points="12,6.5 16.8,9.3 16.8,14.7 12,17.5 7.2,14.7 7.2,9.3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>
          </div>
        </div>
        <span class="collection-eyebrow">RADAR DE PARTIE EN VEILLE</span>
        <h3>Aucune partie active</h3>
        <p class="lsh-sub">Synchronisation automatique dès l'écran de chargement de League of Legends.</p>

        <div class="lsh-features">
          <div class="lsh-feat">
            <span class="lsh-feat-ico"><svg viewBox="0 0 18 18" fill="none"><path d="M9 1.8L11.2 6.3L16.2 7L12.6 10.5L13.5 15.5L9 13.1L4.5 15.5L5.4 10.5L1.8 7L6.8 6.3L9 1.8Z" stroke="currentColor" stroke-width="1.4"/></svg></span>
            <div><b>Scouting 10 joueurs</b><small>Rang, WR global &amp; Top 3 champions</small></div>
          </div>
          <div class="lsh-feat">
            <span class="lsh-feat-ico"><svg viewBox="0 0 18 18" fill="none"><path d="M10.4 1.8L4 10H8.8L7.6 16.2L14 8H9.2L10.4 1.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></span>
            <div><b>Badges tactiques</b><small>OTP, séries V/D, 1re fois &amp; hors rôle</small></div>
          </div>
          <div class="lsh-feat">
            <span class="lsh-feat-ico"><svg viewBox="0 0 18 18" fill="none"><rect x="2" y="3.5" width="14" height="11" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 7.5H7M9 7.5H12.5M5.5 11H12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></span>
            <div><b>Overlay &amp; Build en jeu</b><small>Ouverture instantanée via <kbd>${esc(hkTxt)}</kbd></small></div>
          </div>
        </div>
      </div>`;
    return;
  }

  $('pillLive').hidden = false;
  syncContextTabs();
  $('liveClockCard').hidden = false;
  $('liveClockVal').textContent = match.loadingScreen ? 'CHARG.' : mmss(match.gameTime);
  $('liveEyebrow').textContent = match.loadingScreen ? 'ÉCRAN DE CHARGEMENT DÉTECTÉ' : 'PARTIE EN DIRECT · SCOUTING 10 JOUEURS';
  $('liveTitle').textContent = match.isAram ? 'ABÎME HURLANT' : 'FAILLE ACTIVE';
  liveState.lastMatchActive = true;

  // Déclenche le scouting OP.GG + LCU une seule fois par composition de partie
  const allPlayers = [...match.allies, ...match.enemies];
  const sig = allPlayers.map(p => `${p.key}:${p.championId}`).join('|');
  if (sig !== liveState.scoutSig && !liveState.scoutPending) {
    liveState.scoutSig = sig;
    liveState.scoutPending = true;
    liveState.scouting = {};
    api.scoutPlayers(allPlayers.map(p => ({
      key: p.key,
      team: p.team,
      puuid: p.puuid || null,
      riotId: p.riotId,
      gameName: p.gameName,
      tagLine: p.tagLine,
      summonerName: p.displayName,
      championId: p.championId,
      position: p.position,
      isBot: p.isBot,
    }))).then(res => {
      liveState.scoutPending = false;
      if (res?.region) liveState.region = res.region;
      liveState.scouting = res?.players || {};
      pollLive();
    }).catch(() => {
      liveState.scoutPending = false;
    });
  }

  const maps = buildOverlayStaticMaps();
  const attachScout = p => ({
    ...p,
    scout: p.isBot ? { isBot: true } : (liveState.scouting[p.key] || null),
    champIcon: champAvatarUrl(p.championId),
    spell1Icon: maps.spellMap[p.spell1Id]?.icon || '',
    spell1Name: maps.spellMap[p.spell1Id]?.name || '',
    spell2Icon: maps.spellMap[p.spell2Id]?.icon || '',
    spell2Name: maps.spellMap[p.spell2Id]?.name || '',
    keystoneIcon: maps.perkMap[p.keystoneId]?.icon || '',
    keystoneName: maps.perkMap[p.keystoneId]?.name || '',
    items: p.itemIds.map(id => maps.itemMap[id] || null),
  });

  const allies = match.allies.map(attachScout);
  const enemies = match.enemies.map(attachScout);
  const allyWr = averageWr(allies);
  const enemyWr = averageWr(enemies);
  const allyAvgRank = averageRankLabel(allies);
  const enemyAvgRank = averageRankLabel(enemies);
  const allyKills = allies.reduce((s, p) => s + p.kills, 0);
  const enemyKills = enemies.reduce((s, p) => s + p.kills, 0);

  const mePlayer = allPlayers.find(p => p.isMe) || allies[0];
  const myAbilitiesMeta = mePlayer?.championId ? await getChampAbilitiesMeta(mePlayer.championId) : null;
  const myChampObj = mePlayer?.championId ? {
    id: mePlayer.championId,
    name: mePlayer.championName,
    alias: data.champs[mePlayer.championId]?.alias || '',
    icon: champAvatarUrl(mePlayer.championId),
    position: ({ middle: 'mid', bottom: 'adc', utility: 'support' }[mePlayer.position] || mePlayer.position || ''),
    isAram: match.isAram,
    abilitiesMeta: myAbilitiesMeta,
  } : null;

  const curSpent = match.myAbilities
    ? (match.myAbilities.Q + match.myAbilities.W + match.myAbilities.E + match.myAbilities.R)
    : Math.max(0, (match.myLevel || 1) - 1);
  liveState.liveMyChampId = myChampObj?.id || 0;
  liveState.liveNextSkillLvl = Math.min(18, curSpent + 1);

  // Synchronise en temps réel la fenêtre Overlay en jeu !
  api.pushOverlayData({
    matchActive: true,
    isPreview: false,
    loadingScreen: match.loadingScreen,
    gameTime: match.gameTime,
    dragonText: match.dragonText,
    dragonReady: match.dragonReady,
    baronText: match.baronText,
    baronReady: match.baronReady,
    allies,
    enemies,
    allyAvgRank,
    enemyAvgRank,
    myLevel: match.myLevel || mePlayer?.level || 1,
    myAbilities: match.myAbilities || null,
    myChampion: myChampObj,
    ...maps,
  });

  const timerCard = (label, iconSvg, text, ready) => `
    <div class="card obj-card ${ready ? 'ready' : ''}">
      <div class="obj-ico">${iconSvg}</div>
      <div class="obj-body"><span>${label}</span><b>${esc(text)}</b></div>
    </div>`;

  $('liveContent').innerHTML = `
    <div class="obj-grid">
      ${timerCard('Dragon', DRAGON_SVG, match.dragonText, match.dragonReady)}
      ${timerCard('Baron Nashor', BARON_SVG, match.baronText, match.baronReady)}
    </div>

    <div class="section-bar live-team-bar">
      <h2>${ICO(ICONS.shield, 'h-ico')}Ton équipe</h2>
      <div class="team-summary-pills">
        <span class="ts-pill kills ally">${allyKills} Kills</span>
        ${allyWr != null ? `<span class="ts-pill">WR moyen : <b class="${wrBadgeCls(allyWr)}">${allyWr}%</b></span>` : ''}
        ${allyAvgRank ? `<span class="ts-pill">Rang moy. : <b>${esc(allyAvgRank)}</b></span>` : ''}
      </div>
    </div>
    <div class="lp-team ally">${allies.map(renderLivePlayerRow).join('')}</div>

    <div class="section-bar live-team-bar">
      <h2>${ICO(ICONS.swords, 'h-ico')}Adversaires</h2>
      <div class="team-summary-pills">
        <span class="ts-pill kills enemy">${enemyKills} Kills</span>
        ${enemyWr != null ? `<span class="ts-pill">WR moyen : <b class="${wrBadgeCls(enemyWr)}">${enemyWr}%</b></span>` : ''}
        ${enemyAvgRank ? `<span class="ts-pill">Rang moy. : <b>${esc(enemyAvgRank)}</b></span>` : ''}
      </div>
    </div>
    <div class="lp-team enemy">${enemies.map(renderLivePlayerRow).join('')}</div>`;
}

// ---------- Topo Hextech de fin de partie (Victoire / Défaite, MVP/Ace, dégâts, objectifs & 10 joueurs) ----------
const TOWER_SVG = '<svg viewBox="0 0 16 16" fill="none"><path d="M4 2.5H6V4H7V2.5H9V4H10V2.5H12V6L10.8 7.2V13.5H5.2V7.2L4 6V2.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const GOLD_SVG = '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.35"/><circle cx="8" cy="8" r="2.3" fill="currentColor" fill-opacity="0.45"/></svg>';
const VOID_SVG = '<svg viewBox="0 0 16 16" fill="none"><polygon points="8,1.8 13.5,5.5 11.5,13.5 4.5,13.5 2.5,5.5" stroke="currentColor" stroke-width="1.35"/><circle cx="8" cy="8.2" r="1.8" fill="currentColor"/></svg>';

function formatRelativeDate(ts) {
  if (!ts) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function formatK(num) {
  const n = Number(num) || 0;
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : `${n}`;
}

async function getLatestPostGameRecap() {
  const now = Date.now();
  if (liveState.recapData && now - (liveState.recapCheckedAt || 0) < 18000) {
    return liveState.recapData;
  }
  liveState.recapCheckedAt = now;

  const [meSum, mh, regInfo] = await Promise.all([
    api.lcu('/lol-summoner/v1/current-summoner').catch(() => null),
    api.lcu('/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=1').catch(() => null),
    api.lcu('/riotclient/region-locale').catch(() => null),
  ]);
  const summary = mh?.games?.games?.[0];
  if (!meSum?.puuid || !summary?.gameId) {
    liveState.recapData = null;
    return null;
  }
  if (liveState.recapData && liveState.recapData.gameId === summary.gameId && liveState.recapData.myPuuid === meSum.puuid) {
    return liveState.recapData;
  }

  const recap = await buildGameRecap(summary.gameId, meSum, regInfo, summary);
  if (recap) liveState.recapData = recap;
  return recap;
}

async function buildGameRecap(gameId, meSum, regInfo, summary = {}) {
  const full = await api.lcu(`/lol-match-history/v1/games/${gameId}`).catch(() => null);
  if (!full?.participants?.length) return null;

  const region = String(regInfo?.webRegion || regInfo?.region || liveState.region || 'euw').toLowerCase();
  const dur = Math.max(1, Number(full.gameDuration || summary.gameDuration || 1));
  const durMin = dur / 60;
  const idByPid = new Map();
  for (const pi of (full.participantIdentities ?? [])) {
    if (pi?.participantId != null) idByPid.set(pi.participantId, pi.player || {});
  }

  const teamKillsMap = { 100: 0, 200: 0 };
  const teamDmgMap = { 100: 0, 200: 0 };
  const teamGoldMap = { 100: 0, 200: 0 };
  let maxDamage = 1;
  let maxTaken = 1;
  let maxVision = 1;

  for (const p of full.participants) {
    const st = p.stats || {};
    const tid = p.teamId || 100;
    const dmg = Number(st.totalDamageDealtToChampions || 0);
    const taken = Number(st.totalDamageTaken || 0);
    const vis = Number(st.visionScore || 0);
    teamKillsMap[tid] = (teamKillsMap[tid] || 0) + Number(st.kills || 0);
    teamDmgMap[tid] = (teamDmgMap[tid] || 0) + dmg;
    teamGoldMap[tid] = (teamGoldMap[tid] || 0) + Number(st.goldEarned || 0);
    if (dmg > maxDamage) maxDamage = dmg;
    if (taken > maxTaken) maxTaken = taken;
    if (vis > maxVision) maxVision = vis;
  }

  const players = full.participants.map(p => {
    const st = p.stats || {};
    const pl = idByPid.get(p.participantId) || {};
    const gn = pl.gameName || pl.summonerName || 'Invocateur';
    const tl = pl.tagLine || '';
    const riotId = gn && tl ? `${gn}#${tl}` : gn;
    const isMe = pl.puuid === meSum.puuid || (meSum.gameName && gn === meSum.gameName && (!tl || tl === meSum.tagLine));
    const tid = p.teamId || 100;
    const kills = Number(st.kills || 0);
    const deaths = Number(st.deaths || 0);
    const assists = Number(st.assists || 0);
    const kdaNum = (kills + assists) / Math.max(1, deaths);
    const tk = Math.max(1, teamKillsMap[tid] || 1);
    const kp = Math.round(((kills + assists) / tk) * 100);
    const dmg = Number(st.totalDamageDealtToChampions || 0);
    const dmgShare = Math.round((dmg / Math.max(1, teamDmgMap[tid] || 1)) * 100);
    const heal = Number(st.totalHeal || 0);
    const taken = Number(st.totalDamageTaken || 0);
    const gold = Number(st.goldEarned || 0);
    const cs = Number(st.totalMinionsKilled || 0) + Number(st.neutralMinionsKilled || 0);
    const vision = Number(st.visionScore || 0);
    const multi = Number(st.largestMultiKill || 0);

    // Score de performance équilibré (récompense aussi bien les carries dégâts que les supports à forte KP / vision / soins)
    const perfScore =
      (kp * 0.34)
      + (Math.min(10, kdaNum) * 3.1)
      + (dmgShare * 0.48)
      + (Math.min(35, (heal / Math.max(1, teamDmgMap[tid] || 1)) * 100) * 0.35)
      + (Math.min(3.2, vision / durMin) * 6.5)
      + ((gold / Math.max(1, teamGoldMap[tid] || 1)) * 35)
      - (deaths * 0.55);

    return {
      participantId: p.participantId,
      teamId: tid,
      win: !!st.win,
      isMe,
      riotId,
      displayName: riotId,
      region,
      championId: Number(p.championId) || 0,
      level: Number(st.champLevel || 1),
      spell1Id: Number(p.spell1Id || 0),
      spell2Id: Number(p.spell2Id || 0),
      keystoneId: Number(st.perk0 || 0),
      subStyleId: Number(st.perkSubStyle || 0),
      kills,
      deaths,
      assists,
      kdaText: deaths === 0 ? 'Parfait' : kdaNum.toFixed(2),
      kdaNum,
      kp,
      dmg,
      dmgShare,
      dmgPctOfMax: Math.max(4, Math.round((dmg / maxDamage) * 100)),
      taken,
      gold,
      cs,
      csm: (cs / durMin).toFixed(1),
      vision,
      multi,
      items: [st.item0, st.item1, st.item2, st.item3, st.item4, st.item5, st.item6].map(x => Number(x || 0)),
      perfScore,
      honors: [],
      rankLabel: '',
      rankKind: '',
    };
  });

  // Classement global 1..10 + attribution MVP (meilleur gagnant) & ACE (meilleur perdant)
  const sortedPerf = [...players].sort((a, b) => b.perfScore - a.perfScore);
  const mvp = sortedPerf.find(p => p.win);
  const ace = sortedPerf.find(p => !p.win);
  sortedPerf.forEach((p, idx) => {
    if (p === mvp) { p.rankLabel = 'MVP'; p.rankKind = 'mvp'; p.honors.push({ kind: 'otp', label: 'MVP' }); }
    else if (p === ace) { p.rankLabel = 'ACE'; p.rankKind = 'ace'; p.honors.push({ kind: 'smurf', label: 'ACE' }); }
    else { p.rankLabel = `${idx + 1}e`; p.rankKind = ''; }
  });

  for (const p of players) {
    if (p.multi >= 5) p.honors.push({ kind: 'autofill', label: 'Pentakill' });
    else if (p.multi === 4) p.honors.push({ kind: 'first', label: 'Quadrakill' });
    else if (p.multi === 3) p.honors.push({ kind: 'main', label: 'Triplé' });
    if (p.dmg === maxDamage && maxDamage > 5000) p.honors.push({ kind: 'hot', label: 'Top Dégâts' });
    else if (p.vision === maxVision && maxVision >= 35) p.honors.push({ kind: 'cold', label: 'Maître Vision' });
    else if (p.taken === maxTaken && maxTaken > 18000 && p.honors.length < 2) p.honors.push({ kind: 'role', label: "Mur d'acier" });
    if (p.kp >= 70 && p.honors.length < 3) p.honors.push({ kind: 'hot', label: `${p.kp}% KP` });
  }

  const me = players.find(p => p.isMe) || players[0];
  const myTeamId = me.teamId;
  const enemyTeamId = myTeamId === 100 ? 200 : 100;
  const rawMyTeam = (full.teams ?? []).find(t => t.teamId === myTeamId) || {};
  const rawEnemyTeam = (full.teams ?? []).find(t => t.teamId === enemyTeamId) || {};

  const mapTeamMeta = (rawT, tid) => ({
    kills: teamKillsMap[tid] || 0,
    gold: teamGoldMap[tid] || 0,
    towers: Number(rawT.towerKills || 0),
    dragons: Number(rawT.dragonKills || 0),
    barons: Number(rawT.baronKills || 0),
    voidgrubs: Number(rawT.hordeKills || 0),
    heralds: Number(rawT.riftHeraldKills || 0),
    inhibitors: Number(rawT.inhibitorKills || 0),
    bans: (rawT.bans ?? []).map(b => Number(b.championId || 0)).filter(id => id > 0),
  });

  return {
    gameId,
    myPuuid: meSum.puuid,
    queueLabel: QUEUES[full.queueId || summary.queueId] || 'Partie',
    duration: dur,
    createdAt: full.gameCreation || summary.gameCreation || Date.now(),
    myWin: me.win,
    me,
    myTeamMeta: mapTeamMeta(rawMyTeam, myTeamId),
    enemyTeamMeta: mapTeamMeta(rawEnemyTeam, enemyTeamId),
    allies: players.filter(p => p.teamId === myTeamId),
    enemies: players.filter(p => p.teamId === enemyTeamId),
  };
}

function renderPostGameRecapHtml(r) {
  const me = r.me;
  const splash = me.championId ? `${CD}v1/champion-splashes/${me.championId}/${me.championId}000.jpg` : '';
  const totalGold = Math.max(1, r.myTeamMeta.gold + r.enemyTeamMeta.gold);
  const allyGoldShare = Math.round((r.myTeamMeta.gold / totalGold) * 100);

  const renderObjPills = meta => `
    <span class="pg-obj" title="Tourelles détruites">${TOWER_SVG}<b>${meta.towers}</b></span>
    <span class="pg-obj drake" title="Dragons">${DRAGON_SVG}<b>${meta.dragons}</b></span>
    <span class="pg-obj baron" title="Barons Nashor">${BARON_SVG}<b>${meta.barons}</b></span>
    ${meta.voidgrubs ? `<span class="pg-obj void" title="Larves du Néant">${VOID_SVG}<b>${meta.voidgrubs}</b></span>` : ''}
  `;

  const renderBansMini = list => (list.length
    ? `<div class="pg-bans">${list.map(id => `<span class="ban-chip">${champIcon(id, 'icon tiny banned')}</span>`).join('')}</div>`
    : '');

  const renderBoardRow = p => `
    <div class="pg-row ${p.isMe ? 'me' : ''}">
      <div class="pg-rank-cell">
        <span class="pg-rank-pill ${p.rankKind}">${esc(p.rankLabel)}</span>
      </div>

      <div class="pg-player-cell">
        <button type="button" class="lvl-wrap champ-jump" data-champ="${p.championId}">
          ${champIcon(p.championId, 'icon big')}
          <span class="lvl">${p.level}</span>
        </button>
        <div class="stack">${spellIcon(p.spell1Id)}${spellIcon(p.spell2Id)}</div>
        ${p.keystoneId ? perkIcon(p.keystoneId, 'spell round') : '<span class="spell round empty"></span>'}
        <div class="pg-pmeta">
          <div class="pg-pname-row">
            <b>${esc(champName(p.championId))}</b>
            ${p.riotId.includes('#')
              ? `<button type="button" class="lp-opgg-link" data-opgg="${esc(p.riotId)}" data-region="${esc(p.region)}">${esc(p.riotId)} ↗</button>`
              : `<span class="lp-sname">${esc(p.displayName)}</span>`}
          </div>
          ${p.honors.length ? `<div class="pg-honors-inline">${p.honors.slice(0, 2).map(renderTagBadge).join('')}</div>` : ''}
        </div>
      </div>

      <div class="pg-kda-cell">
        <b>${p.kills} / <em>${p.deaths}</em> / ${p.assists}</b>
        <small><span class="${kdaClass(p.kdaNum)}">${esc(p.kdaText)} KDA</span> · ${p.kp}% KP</small>
      </div>

      <div class="pg-dmg-cell" title="${p.dmg.toLocaleString('fr-FR')} dégâts aux champions (${p.dmgShare}% de l'équipe)">
        <div class="pg-dmg-top">
          <b>${p.dmg.toLocaleString('fr-FR')}</b>
          <small>${p.dmgShare}%</small>
        </div>
        <div class="pg-dmg-track"><div class="pg-dmg-fill ${p.win ? 'win' : 'loss'}" style="width:${p.dmgPctOfMax}%"></div></div>
      </div>

      <div class="pg-econ-cell">
        <b>${formatK(p.gold)} PO</b>
        <small>${p.cs} CS (${p.csm}/m) · ${p.vision} Vis.</small>
      </div>

      <div class="g-items pg-items-cell">
        <div class="item-rack">${p.items.slice(0, 6).map(i => itemIcon(i)).join('')}</div>
        <div class="trinket-slot">${itemIcon(p.items[6], 'item trinket')}</div>
      </div>
    </div>`;

  return `
    <div class="card pg-hero ${r.myWin ? 'win' : 'loss'}">
      <div class="pg-hero-splash" style="background-image:url('${esc(splash)}')"></div>

      <div class="pg-hero-left">
        <div class="pg-outcome-badge">
          <span class="pg-crest-ring">
            ${r.myWin
              ? '<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L15.2 8.2L22 9.2L17 14L18.2 21L12 17.7L5.8 21L7 14L2 9.2L8.8 8.2L12 2Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.22"/></svg>'
              : '<svg viewBox="0 0 24 24" fill="none"><polygon points="12,2.5 20.5,7.5 20.5,16.5 12,21.5 3.5,16.5 3.5,7.5" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5" stroke="currentColor" stroke-width="1.6"/></svg>'}
          </span>
          <div>
            <p class="pg-eyebrow">${esc(r.queueLabel)} · ${mmss(r.duration)} · ${esc(formatRelativeDate(r.createdAt))}</p>
            <h2 class="pg-outcome-title">${r.myWin ? 'VICTOIRE' : 'DÉFAITE'}</h2>
          </div>
        </div>
        ${me.honors.length ? `<div class="pg-my-honors">${me.honors.map(renderTagBadge).join('')}</div>` : ''}
      </div>

      <div class="pg-hero-right">
        <div class="pg-me-summary">
          <button type="button" class="lvl-wrap champ-jump" data-champ="${me.championId}">
            ${champIcon(me.championId, 'icon xl')}
            <span class="lvl">${me.level}</span>
          </button>
          <div class="pg-kpis">
            <div class="pg-kpi">
              <span>${ICO(ICONS.swords)}K / D / A</span>
              <b>${me.kills} / <em>${me.deaths}</em> / ${me.assists}</b>
              <small class="${kdaClass(me.kdaNum)}">${esc(me.kdaText)} KDA · ${me.rankLabel}</small>
            </div>
            <div class="pg-kpi">
              <span>${ICO(ICONS.users)}PARTICIPATION</span>
              <b>${me.kp}%</b>
              <small>${me.cs} CS (${me.csm}/min)</small>
            </div>
            <div class="pg-kpi">
              <span>${ICO(ICONS.flame)}DÉGÂTS CHAMPIONS</span>
              <b>${me.dmg.toLocaleString('fr-FR')}</b>
              <small>${me.dmgShare}% des dégâts alliés</small>
            </div>
            <div class="pg-kpi">
              <span>${ICO(ICONS.coin)}OR &amp; VISION</span>
              <b>${formatK(me.gold)} PO</b>
              <small>Score vision : ${me.vision}</small>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card pg-tug-card">
      <div class="pg-tug-row">
        <div class="pg-tug-side ally">
          <strong class="pg-tug-kills">${r.myTeamMeta.kills}</strong>
          <span class="pg-tug-gold">${GOLD_SVG} ${formatK(r.myTeamMeta.gold)} PO</span>
          <div class="pg-objs">${renderObjPills(r.myTeamMeta)}</div>
          ${renderBansMini(r.myTeamMeta.bans)}
        </div>

        <div class="pg-tug-center">
          <span>AVANTAGE EN OR (${allyGoldShare}% / ${100 - allyGoldShare}%)</span>
          <div class="pg-tug-bar">
            <div class="ally-fill" style="width:${allyGoldShare}%"></div>
            <div class="enemy-fill" style="width:${100 - allyGoldShare}%"></div>
          </div>
        </div>

        <div class="pg-tug-side enemy">
          ${renderBansMini(r.enemyTeamMeta.bans)}
          <div class="pg-objs">${renderObjPills(r.enemyTeamMeta)}</div>
          <span class="pg-tug-gold">${GOLD_SVG} ${formatK(r.enemyTeamMeta.gold)} PO</span>
          <strong class="pg-tug-kills">${r.enemyTeamMeta.kills}</strong>
        </div>
      </div>
    </div>

    <div class="section-bar live-team-bar">
      <h2>${ICO(ICONS.shield, 'h-ico')}Ton équipe · ${r.myWin ? 'Victoire' : 'Défaite'}</h2>
      <span class="section-hint">Dégâts aux champions, participation aux kills &amp; score de performance</span>
    </div>
    <div class="pg-board ally">${r.allies.map(renderBoardRow).join('')}</div>

    <div class="section-bar live-team-bar">
      <h2>${ICO(ICONS.swords, 'h-ico')}Adversaires · ${r.myWin ? 'Défaite' : 'Victoire'}</h2>
    </div>
    <div class="pg-board enemy">${r.enemies.map(renderBoardRow).join('')}</div>`;
}

// ---------- Boucle principale ----------
let tickBusy = false;
async function tick() {
  if (tickBusy) return;
  tickBusy = true;
  try {
    if (!Object.keys(data.champs).length) await loadGameData();
    await pollLive();
    if (Date.now() - statsAt > 120e3) { statsAt = Date.now(); await loadStats(); }
  } catch { statsAt = 0; }
  finally { tickBusy = false; }
}

function setStatus(connected) {
  if (!connected) {
    connectedRiotId = null;
    collectionRecordedFor = '';
    renderAccounts();
  } else {
    statsAt = 0;
    tick();
  }
}

api.onClient(setStatus);
api.onChampSelect(session => Object.keys(data.champs).length && renderSelect(session));
api.onChampSelectFocus(() => switchTab('select'));
api.onGameEnded(() => {
  liveState.recapCheckedAt = 0;
  liveState.recapData = null;
  statsAt = 0;
  switchTab('live');
  setTimeout(() => tick(), 1200);
});

loadAccountsList();
api.clientState().then(setStatus);
tick();
setInterval(tick, 2200);
