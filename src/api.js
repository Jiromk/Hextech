// Pont Tauri : recrée l'objet `window.api` de l'ancienne version Electron (preload.js),
// pour que app.js et overlay.js fonctionnent sans modification.
(() => {
  if (window.api || !window.__TAURI__) return;
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  // Les erreurs Rust arrivent en texte : on les remet sous forme d'Error, comme avec Electron
  const call = (cmd, data = null) => invoke(cmd, { data }).catch(e => { throw new Error(String(e?.message ?? e)); });
  const fire = (cmd, data = null) => { call(cmd, data).catch(() => {}); };
  const pending = [];
  const on = event => cb => { pending.push(listen(event, e => cb(e.payload))); };

  window.api = {
    lcu: endpoint => call('lcu', endpoint),
    clientState: () => call('client_state'),
    onClient: on('client'),
    onChampSelect: on('champselect'),
    onChampSelectFocus: on('champselect:focus'),
    onGameEnded: on('game:ended'),
    focusChampSelectWindow: () => fire('win_focus_champ_select'),
    getBuild: query => call('build_get', query),
    getChampStats: () => call('champ_stats'),
    importRunes: data => call('runes_import', data),
    importItems: data => call('items_import', data),
    live: () => call('live'),
    scoutPlayers: players => call('scout_players', players),
    getOverlayConfig: () => call('overlay_get_config'),
    setOverlayConfig: patch => call('overlay_set_config', patch),
    pauseOverlayShortcut: paused => call('overlay_pause_shortcut', paused),
    toggleOverlayPanel: force => call('overlay_toggle_panel', force ?? null),
    setOverlayPreview: arg => call('overlay_set_preview', arg),
    resetOverlayPositions: () => call('overlay_reset_positions'),
    pushOverlayData: payload => fire('overlay_push_data', payload),
    setOverlayInteractive: interactive => fire('overlay_set_interactive', interactive),
    setOverlayHitRects: rects => fire('overlay_set_hit_rects', rects),
    setOverlayDragging: dragging => fire('overlay_set_dragging', dragging),
    onOverlayData: on('overlay:data'),
    onOverlayControl: on('overlay:control'),
    onOverlayState: on('overlay:state'),
    onOverlayResetPositions: on('overlay:resetPositions'),
    onOverlayHwMouse: on('overlay:hwMouse'),
    onOverlayCursor: on('overlay:cursor'),
    onOverlayToggleHeads: on('overlay:toggleHeads'),
    listAccounts: () => call('accounts_list'),
    saveAccount: data => call('accounts_save', data),
    bulkAddAccounts: data => call('accounts_bulk_add', data),
    deleteAccount: data => call('accounts_delete', data),
    copyAccountPassword: data => call('accounts_copy_password', data),
    refreshAccountRank: data => call('accounts_refresh_rank', data),
    refreshAllRanks: () => call('accounts_refresh_all'),
    onRefreshProgress: on('accounts:refreshProgress'),
    preflightAccountLogin: data => call('accounts_preflight', data),
    loginAccount: data => call('accounts_login', data),
    getLoginLog: () => call('accounts_login_log'),
    cancelAccountLogin: () => call('accounts_cancel_login'),
    retypeAccount: data => call('accounts_retype', data),
    onLoginStep: on('accounts:loginStep'),
    openAccountsFolder: () => call('accounts_open_folder'),
    openOpgg: url => call('open_opgg', url),
    getLpOverview: () => call('lp_overview'),
    recordLiveLp: data => call('lp_record_live', data),
    getOpggSeasonProfile: data => call('profile_opgg_season', data),
    recordCollection: () => call('accounts_collection_record'),
    getCollection: data => call('accounts_collection', data),
    onNavGoto: on('nav:goto'),
    quitApp: () => fire('app_quit'),
    getUpdateStatus: () => call('update_status'),
    onUpdateReady: on('update:ready'),
    restartForUpdate: () => fire('update_restart'),
    winMinimize: () => fire('win_minimize'),
    winMaximize: () => fire('win_maximize'),
    winClose: () => fire('win_close'),
    onWinMaximized: on('win:maximized'),
  };

  // L'overlay demande son état une fois tous ses écouteurs branchés (ex-« did-finish-load »)
  if (location.pathname.endsWith('overlay.html')) {
    window.addEventListener('load', () => Promise.all(pending).then(() => fire('overlay_ready')));
  }

  // Barre de titre : les zones « -webkit-app-region: drag » du CSS déplacent la fenêtre, double-clic = agrandir
  document.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) {
      const region = getComputedStyle(el).getPropertyValue('-webkit-app-region') || getComputedStyle(el).getPropertyValue('app-region');
      if (region === 'no-drag') return;
      if (region === 'drag') {
        if (e.detail === 2) fire('win_maximize');
        else fire('win_start_drag');
        return;
      }
    }
  });
})();
