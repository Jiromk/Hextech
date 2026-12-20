// Thèmes de couleur : recolore à la volée les teintes dorées (accent) et le bleu nuit (fond) des feuilles de style.
// Les images, le cyan et les couleurs victoire / défaite ne changent pas. Partagé par l'app et l'overlay (localStorage).
(() => {
  // h = teinte de l'accent, s = facteur de saturation, bg = teinte du fond (null = inchangé)
  const THEMES = {
    hextech: { label: 'Hextech', swatch: '#c8aa6e' },
    rubis: { label: 'Rubis', swatch: '#e0566b', h: 352, s: 1.15, bg: 345 },
    emeraude: { label: 'Émeraude', swatch: '#4fc98a', h: 148, s: 1, bg: 170 },
    saphir: { label: 'Saphir', swatch: '#5aa2e6', h: 210, s: 1.15, bg: 222 },
    amethyste: { label: 'Améthyste', swatch: '#a77be0', h: 272, s: 1, bg: 258 },
    sakura: { label: 'Sakura', swatch: '#e57bb4', h: 328, s: 1, bg: 300 },
    argent: { label: 'Argent', swatch: '#b9bec4', h: 210, s: 0.12, bg: null },
  };
  const KEY = 'hextechTheme';
  const COLOR_RE = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;
  let entries = null; // [style, propriété, valeur d'origine, priorité]

  function collect() {
    entries = [];
    const walk = rules => {
      for (const r of rules) {
        const st = r.style;
        if (st) {
          for (let i = 0; i < st.length; i++) {
            const p = st[i];
            const v = st.getPropertyValue(p);
            if (v.search(COLOR_RE) >= 0) entries.push([st, p, v, st.getPropertyPriority(p)]);
          }
        }
        if (r.cssRules) walk(r.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try { walk(sheet.cssRules); } catch { /* feuille inaccessible */ }
    }
  }

  function parse(c) {
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length <= 4) h = [...h].map(x => x + x).join('');
      const n = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
      return [...n, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
    const n = c.slice(c.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
  }

  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  }

  function toRgb(h, s, l) {
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return [f(0), f(8), f(4)];
  }

  function recolor(c, t) {
    const [r, g, b, a] = parse(c);
    let [h, s, l] = toHsl(r, g, b);
    if (s >= 0.18 && h >= 20 && h <= 60) { h = t.h; s = Math.min(1, s * t.s); }      // or / bronze
    else if (t.bg != null && l < 0.22 && s > 0.08 && h >= 180 && h <= 240) h = t.bg;  // bleu nuit
    else return c;
    const [R, G, B] = toRgb(h, s, l);
    return a < 1 ? `rgba(${R}, ${G}, ${B}, ${+a.toFixed(3)})` : `rgb(${R}, ${G}, ${B})`;
  }

  function apply(name) {
    if (!THEMES[name]) name = 'hextech';
    const t = THEMES[name];
    if (!entries) {
      if (name === 'hextech') { document.documentElement.dataset.theme = name; return; }
      collect();
    }
    for (const [st, p, v, pr] of entries) {
      st.setProperty(p, t.h == null ? v : v.replace(COLOR_RE, c => recolor(c, t)), pr);
    }
    document.documentElement.dataset.theme = name;
  }

  window.hextechTheme = {
    THEMES,
    get current() { return document.documentElement.dataset.theme || 'hextech'; },
    set(name) { localStorage.setItem(KEY, name); apply(name); },
  };
  apply(localStorage.getItem(KEY) ?? localStorage.getItem('jirolTheme'));
  // L'autre fenêtre (app ou overlay) a changé de thème
  addEventListener('storage', e => { if (e.key === KEY) apply(e.newValue); });
})();
