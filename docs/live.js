// Page du direct d'un joueur, désigné par le paramètre `d` du lien : demande au Worker de Hextech l'état de ce direct,
// puis reçoit la vidéo par WebRTC.
(() => {
  const API = 'https://hextech-discord.hextech-statut-7342.workers.dev/live';
  const DIRECT = '?d=' + encodeURIComponent(new URLSearchParams(location.search).get('d') || '');
  const $ = id => document.getElementById(id);
  const video = $('liveVideo');
  let pc = null;
  let viewer = '';

  const post = (action, body) => fetch(`${API}/${action}${DIRECT}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })
    .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'erreur'); return j; });

  function show(title, text) {
    $('liveCard').hidden = !title;
    $('liveTitle').textContent = title;
    $('liveText').textContent = text || '';
  }

  function leave() {
    pc?.close();
    pc = null;
    viewer = '';
    video.srcObject = null;
    $('liveSound').hidden = true;
    $('liveInfo').hidden = true;
    $('liveViewers').textContent = '';
  }

  function render(state) {
    if (!state.live) {
      leave();
      return show('Hors ligne', 'Aucune partie n\'est diffusée pour le moment. La page se met à jour toute seule.');
    }
    $('liveViewers').textContent = state.viewers > 1 ? `${state.viewers} spectateurs` : '1 spectateur';
    // Bandeau du joueur : rang, puis bilan du jour
    const info = state.info;
    $('liveInfo').hidden = !info;
    if (info) {
      $('liveRank').textContent = info.rank;
      $('liveDay').textContent = `Aujourd'hui : ${info.wins}V · ${info.losses}D${info.lp ? ` · ${info.lp > 0 ? '+' : ''}${info.lp} LP` : ''}`;
    }
    if (state.paused) show('En pause', 'Le joueur n\'est pas sur sa partie. L\'image revient dès qu\'il y retourne.');
    else show('');
  }

  async function join() {
    pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' });
    const media = new MediaStream();
    pc.ontrack = e => {
      media.addTrack(e.track);
      video.srcObject = media;
      video.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => { if (pc?.connectionState === 'failed') leave(); };
    const offer = await post('watch');
    viewer = offer.viewer;
    await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
    await pc.setLocalDescription();
    await new Promise(done => {
      const check = () => pc.iceGatheringState === 'complete' && done();
      pc.addEventListener('icegatheringstatechange', check);
      setTimeout(done, 3000);
      check();
    });
    await post('answer', { viewer, sdp: pc.localDescription.sdp });
    $('liveSound').hidden = false;
  }

  // Toutes les 10 s : hors ligne, on guette le début du direct ; connecté, on signale sa présence.
  async function tick() {
    try {
      if (viewer) return render(await post('ping', { viewer }));
      const state = await fetch(API + DIRECT).then(r => r.json());
      if (!state.live) return render(state);
      await join();
      render({ ...state, viewers: state.viewers + 1 });
    } catch (e) {
      leave();
      show('Direct indisponible', e.message === 'trop de spectateurs' ? 'Le direct est complet pour le moment.' : e.message === 'quota du mois atteint' ? 'Le quota de diffusion du mois est atteint.' : 'Nouvel essai dans quelques secondes.');
    }
  }

  $('liveSound').onclick = () => {
    video.muted = false;
    $('liveSound').hidden = true;
  };
  if (DIRECT === '?d=') return show('Lien incomplet', 'Demande son lien au joueur : il le copie depuis Hextech, onglet En partie.');
  tick();
  setInterval(tick, 10000);
})();
