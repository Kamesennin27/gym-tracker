/* =========================================================
   Mouvement : rendus en douceur et transitions d'écran
   - smoothRender() : après une action, chaque bloc glisse de son ancienne
     place à la nouvelle (FLIP), ce qui apparaît se déplie, ce qui
     disparaît se replie, et le défilement suit le même mouvement.
   - navGo() : transition entre deux écrans (View Transitions, iOS 18+).
   Tout est coupé si l'iPhone demande des animations réduites.
   ========================================================= */
const MO_EASE = 'cubic-bezier(.25, .85, .25, 1)', MO_D = 460;
const moStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches || typeof Element.prototype.animate !== 'function';
/** Blocs suivis d'un rendu à l'autre : enfants directs de la page, des cartes d'exercice et des listes de séries. */
const MO_SEL = '#view > *, #view .card.ex > *, #view .sets > *, #view [data-mo]';

/** Clé stable de chaque bloc : son id, sinon sa classe et son rang dans le bloc suivi qui le contient. */
function moIndex() {
  const view = document.getElementById('view'), keys = new Map(), idx = new Map(), seen = new Map();
  if (!view) return idx;
  for (const el of view.querySelectorAll(MO_SEL)) {
    if (el.classList.contains('mo-ghost') || el.classList.contains('mo-frame')) continue;
    let p = el.parentElement, pk = 'view';
    while (p && p !== view) { if (keys.has(p)) { pk = keys.get(p); break; } p = p.parentElement; }
    let k;
    if (el.id) k = '#' + el.id;
    else if (el.dataset.mo) k = pk + '>' + el.dataset.mo;
    else { const base = pk + '>' + (el.classList[0] || el.tagName); const i = seen.get(base) || 0; seen.set(base, i + 1); k = base + ':' + i; }
    keys.set(el, k); idx.set(k, { el, pk });
  }
  return idx;
}

/** Photo des positions avant le rendu (positions à l'écran, animations en cours comprises). */
function moSnap() {
  if (moStill()) return null;
  const view = document.getElementById('view'); if (!view) return null;
  const snap = new Map();
  moIndex().forEach((v, k) => snap.set(k, { el: v.el, pk: v.pk, r: v.el.getBoundingClientRect() }));
  const ring = view.querySelector('.lh-fg'), cnt = view.querySelector('.lh-c b');
  return { snap, ring: ring ? ring.getAttribute('stroke-dashoffset') : null, cnt: cnt ? cnt.textContent : null };
}

/** Cadre provisoire d'une carte qui change de hauteur : le fond et la bordure suivent le contenu au lieu de sauter. */
function moFrame(el, h0, h1) {
  const cs = getComputedStyle(el), f = document.createElement('div');
  f.className = 'mo-frame'; f.setAttribute('aria-hidden', 'true');
  ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat',
    'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
    'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius', 'boxShadow'].forEach(p => { f.style[p] = cs[p]; });
  Object.assign(f.style, { left: -(parseFloat(cs.borderLeftWidth) || 0) + 'px', top: -(parseFloat(cs.borderTopWidth) || 0) + 'px', width: el.offsetWidth + 'px', height: h0 + 'px' });
  el.classList.add('mo-host', 'mo-framed'); el.prepend(f);
  f.animate({ height: [h0 + 'px', h1 + 'px'] }, { duration: MO_D, easing: MO_EASE, fill: 'forwards' });
  setTimeout(() => { f.remove(); el.classList.remove('mo-framed'); }, MO_D + 40);
}

/** Rejoue le passage de l'ancienne mise en page à la nouvelle. */
function moPlay(S) {
  if (!S) return;
  const view = document.getElementById('view'), idx = moIndex(), vh = innerHeight, D = new Map(), hosts = new Set();
  const vis = r => r.height > 0 && r.bottom > -60 && r.top < vh + 60;
  idx.forEach((v, k) => { const o = S.snap.get(k); v.r = v.el.getBoundingClientRect(); if (o) D.set(v.el, { dx: o.r.left - v.r.left, dy: o.r.top - v.r.top, o: o.r, r: v.r }); });
  idx.forEach(v => {
    const el = v.el, d = D.get(el), par = v.pk !== 'view' ? idx.get(v.pk) : null;
    if (!d) {
      // nouveau bloc : il se déplie à sa place (s'il arrive avec tout son parent, c'est le parent qui apparaît)
      if ((par && !D.has(par.el)) || !vis(v.r)) return;
      el.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)', translate: '0 -6px' }, { opacity: 1, clipPath: 'inset(0 0 0 0)', translate: '0 0' }],
        { duration: 340, delay: 70, easing: MO_EASE, fill: 'backwards' });
      return;
    }
    if (!vis(d.o) && !vis(d.r)) return;
    // déplacement propre au bloc : celui de son parent le transporte déjà
    const pd = par && D.get(par.el), dx = d.dx - (pd ? pd.dx : 0), dy = d.dy - (pd ? pd.dy : 0);
    if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) el.animate({ translate: [`${dx}px ${dy}px`, '0 0'] }, { duration: MO_D, easing: MO_EASE });
    if (el.matches('#view > .card') && Math.abs(d.r.height - d.o.height) >= 3) { moFrame(el, d.o.height, d.r.height); hosts.add(el); }
  });
  // ce qui a disparu se replie sur place (seulement à l'intérieur d'une carte ou d'une liste toujours là)
  S.snap.forEach((o, k) => {
    if (idx.has(k)) return;
    const par = idx.get(o.pk), po = S.snap.get(o.pk);
    if (!par || !po || !vis(o.r) || o.r.height < 4 || !par.el.matches('.card.ex, .sets')) return;
    const host = par.el, hs = getComputedStyle(host), g = o.el;
    g.getAnimations({ subtree: true }).forEach(a => a.cancel());
    [g, ...g.querySelectorAll('[id]')].forEach(x => x.removeAttribute('id'));
    g.classList.add('mo-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    Object.assign(g.style, { left: (o.r.left - po.r.left - (parseFloat(hs.borderLeftWidth) || 0)) + 'px', top: (o.r.top - po.r.top - (parseFloat(hs.borderTopWidth) || 0)) + 'px', width: o.r.width + 'px', height: o.r.height + 'px' });
    host.classList.add('mo-host'); hosts.add(host); host.appendChild(g);
    // le repli suit le même rythme que les blocs qui remontent par-dessus
    g.animate({ clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, { duration: MO_D, easing: MO_EASE, fill: 'forwards' });
    g.animate({ opacity: [1, 0] }, { duration: MO_D * .55, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => g.remove(), MO_D + 20);
  });
  setTimeout(() => hosts.forEach(h => h.classList.remove('mo-host')), MO_D + 60);
  // anneau des séries : il se remplit au lieu de sauter, et le compteur rebondit
  const ring = view.querySelector('.lh-fg'), to = ring && ring.getAttribute('stroke-dashoffset');
  if (ring && S.ring != null && S.ring !== to) ring.animate({ strokeDashoffset: [S.ring + 'px', to + 'px'] }, { duration: 700, easing: MO_EASE });
  const cnt = view.querySelector('.lh-c b');
  if (cnt && S.cnt != null && cnt.textContent !== S.cnt) cnt.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2, 1.5, .4, 1)' });
}

/** Position d'un élément dans la page, sans les déplacements d'animation en cours. */
function moDocTop(el) { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; }
/** Zone visible entre la barre du haut et ce qui couvre le bas (onglets, minuteur). */
function moViewport() {
  const top = document.querySelector('.topbar')?.offsetHeight || 0, tm = document.getElementById('timer');
  const bot = (document.querySelector('.tabbar')?.offsetHeight || 0) + (tm && !tm.classList.contains('hidden') ? tm.offsetHeight : 0);
  return { top, bot, h: innerHeight - top - bot };
}
/** Amène un élément dans la zone visible (centré s'il tient, sinon son haut sous la barre), seulement s'il le faut. */
function moScrollTo(el, smooth, opt = {}) {
  if (!el) return;
  const V = moViewport(), y = moDocTop(el), h = el.offsetHeight, cur = window.scrollY;
  const yIn = y - cur, m = 10;
  if (opt.ifNeeded && yIn >= V.top + m && yIn + h <= V.top + V.h - m) return;
  const to = Math.max(0, opt.alignTop || h > V.h - 2 * m ? y - V.top - m : y - V.top - (V.h - h) / 2);
  if (Math.abs(to - cur) < 2) return;
  window.scrollTo({ top: to, behavior: smooth && !moStill() ? 'smooth' : 'auto' });
}
/** Cible de défilement d'un exercice : la carte entière si elle tient jusqu'à la série à faire, sinon la série à faire. */
function moExTarget(j) {
  const card = j >= 0 && document.getElementById('ex-' + j); if (!card) return null;
  const row = card.querySelector('.set.next'); if (!row) return { el: card, alignTop: true };
  const V = moViewport();
  return moDocTop(row) + row.offsetHeight - moDocTop(card) <= V.h - 20 ? { el: card, alignTop: true, end: row } : { el: row };
}

/** Rendu en douceur. scroll() renvoie { el, alignTop?, ifNeeded? } (ou un élément) : la page y va dans le même mouvement. */
function smoothRender(scroll) {
  const S = ui.focus ? null : moSnap(), k0 = render.key;
  render();
  const anim = S && render.key === k0;
  let t = typeof scroll === 'function' ? scroll() : null;
  if (t && t.nodeType) t = { el: t };
  if (t && t.el) {
    // déjà entièrement visible (jusqu'à la série à faire) : on ne bouge pas la page
    const V = moViewport(), y0 = moDocTop(t.el) - window.scrollY, y1 = t.end ? moDocTop(t.end) + t.end.offsetHeight - window.scrollY : y0 + t.el.offsetHeight;
    const inView = y0 >= V.top + 6 && y1 <= V.top + V.h - 6;
    if (!(t.ifNeeded !== false && inView)) moScrollTo(t.el, !anim, { alignTop: t.alignTop });
  }
  if (anim) moPlay(S);
}

/* ---------- Transitions d'écran (View Transitions : iPhone sous iOS 18.2 et plus) ----------
   L'ancienne page s'en va pendant que la nouvelle arrive : glissement selon l'ordre des onglets,
   ouverture d'une page de détail par la droite (et retour par la gauche), fondu entre sous-onglets.
   La barre du haut, les onglets et le minuteur restent en place ; la pastille de l'onglet actif glisse. */
const NAV_TABS = ['seance', 'programmes', 'progres', 'amis', 'poids', 'reglages'];
const NAV_KIND = {
  tab: d => ['guide', 'coachia', 'inventaire'].includes(ui.tab) ? 'pop' : d.tab === ui.tab ? null
    : NAV_TABS.indexOf(d.tab) >= NAV_TABS.indexOf(ui.tab) ? 'tab-r' : 'tab-l',
  'open-friend': 'push', 'close-friend': 'pop', 'pk-open': 'push', 'pk-close': 'pop', 'open-ex': 'push', 'ex-back': 'pop',
  'edit-program': 'push', 'see-summary': 'push', 'close-summary': 'pop', 'defis-open': 'push', 'defis-close': 'pop', 'close-peek': 'pop',
  help: 'push', 'ai-open': 'push', 'inv-open': 'push', 'prog-mode': 'fade', 'body-mode': 'fade',
};
const navOk = () => typeof document.startViewTransition === 'function' && !!window.CSS && CSS.supports('view-transition-class', 'a') && !moStill();
/** Type de transition pour une action (null : rendu direct). */
function navKind(act, d) { const k = NAV_KIND[act]; return typeof k === 'function' ? k(d || {}) : k || null; }
/** Change d'écran avec une transition : fn() fait le changement (état + rendu + défilement), en une fois. */
function navGo(kind, fn) {
  if (!kind || !navOk() || document.visibilityState !== 'visible' || document.querySelector('.pr-flash, .pk-fx, .sheet-bg, .tour, .wn')) return fn();
  const root = document.documentElement;
  try {
    root.dataset.nav = kind;
    const vt = document.startViewTransition(() => { try { fn(); } catch (e) { console.error(e); } });
    const done = () => { if (root.dataset.nav === kind) delete root.dataset.nav; };
    vt.finished.then(done, done);
  } catch (e) { delete root.dataset.nav; fn(); }
}
