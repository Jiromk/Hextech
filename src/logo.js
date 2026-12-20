// Logo Hextech : le cristal fait un tour sur lui-même toutes les 6 s.
// Animation ponctuelle (rien ne tourne entre deux tours → aucun coût CPU au repos).
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  setInterval(() => {
    for (const c of document.querySelectorAll('.hx-crystal')) {
      c.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(360deg)' }], { duration: 1800, easing: 'cubic-bezier(.45, 0, .25, 1)' });
    }
  }, 6000);
}
