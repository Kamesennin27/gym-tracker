/* ==========================================================================
   Petites surprises de saison
   - Nouvel An : un bouchon de champagne saute (avec la mousse) à la fin d'une séance ;
   - Noël : le 25 au matin, le père Noël dépose un cadeau sous la carte du jour ;
   - Noël : du givre se forme sur les bords de l'écran si l'app reste ouverte
     sans qu'on la touche, et fond dès qu'on la touche.
   ========================================================================== */
const spCalm = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const spR = (a, b) => a + Math.random() * (b - a);
/** Bruit blanc filtré (pschitt, pop) — WebAudio, aucun fichier. */
function spNoise(at, dur, vol, type, freq) {
  if (typeof actx === 'undefined' || !actx || state.settings.fxSound === false) return;
  const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(actx.destination); src.start(actx.currentTime + at);
}

/* ---------- Nouvel An : le bouchon de champagne ---------- */
function nyBottleSVG() {
  const y = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  return `<svg viewBox="0 0 60 170" width="74" height="210"><defs>
    <linearGradient id="nykG" x1="0" x2="1"><stop offset="0" stop-color="#06261a"/><stop offset=".3" stop-color="#1f7a4a"/><stop offset=".5" stop-color="#0f4d2e"/><stop offset="1" stop-color="#041a10"/></linearGradient>
    <linearGradient id="nykF" x1="0" x2="1"><stop offset="0" stop-color="#8a6508"/><stop offset=".4" stop-color="#ffe9a0"/><stop offset=".7" stop-color="#e0b040"/><stop offset="1" stop-color="#6e5006"/></linearGradient></defs>
    <path d="M24 12h12v36c0 10 16 18 16 34v80a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V82c0-16 16-24 16-34z" fill="url(#nykG)"/>
    <path d="M23 10h14v40c-2 5-12 5-14 0z" fill="url(#nykF)"/><path d="M23 44c4 3 10 3 14 0" stroke="#8a6508" stroke-width="1" fill="none"/>
    <rect x="10" y="96" width="40" height="42" rx="3" fill="#f7ecd0"/><rect x="12.5" y="98.5" width="35" height="37" rx="2" fill="none" stroke="#c99a2e" stroke-width=".8"/>
    <text x="30" y="113" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing="1" fill="#8a6508" font-family="Georgia,serif">BRUT</text>
    <text x="30" y="127" text-anchor="middle" font-size="9" font-weight="800" fill="#10183a" font-family="Georgia,serif">${y}</text>
    <path d="M14 86c2-14 8-18 10-30" stroke="#fff" stroke-opacity=".32" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M13 146v12" stroke="#fff" stroke-opacity=".18" stroke-width="3" stroke-linecap="round"/></svg>`;
}
const NY_CORK = '<svg viewBox="0 0 16 20" width="20" height="25"><path d="M3 8h10l-1 12H4z" fill="#d9b27a"/><path d="M1 4c0-5 14-5 14 0v5H1z" fill="#ecc994"/><path d="M1 6h14M4 11l8 1M4 15l8 1" stroke="#a07a3e" stroke-width=".8"/></svg>';
function nyCork() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.ny-cork')) return;
  const el = document.createElement('div'); el.className = 'ny-cork'; el.setAttribute('aria-hidden', 'true');
  const foam = Array.from({ length: 46 }, (_, i) => `<i class="nyk-f" style="--dx:${spR(-70, 70).toFixed(0)}px;--dy:${spR(-330, -110).toFixed(0)}px;--s:${spR(5, 15).toFixed(0)}px;--w:${(i * .025).toFixed(3)}s;--d:${spR(.8, 1.5).toFixed(2)}s"></i>`).join('');
  const bub = Array.from({ length: 14 }, () => `<i class="nyk-bb" style="left:${spR(22, 50).toFixed(0)}px;--w:${spR(1, 2.6).toFixed(2)}s;--s:${spR(2, 4).toFixed(1)}px"></i>`).join('');
  el.innerHTML = `<div class="nyk-in"><span class="nyk-flash"></span><span class="nyk-cap">${NY_CORK}</span>${foam}<div class="nyk-b">${nyBottleSVG()}${bub}</div><span class="nyk-spill"></span></div>
    <div class="nyk-t">Pop ! Séance bouclée</div>`;
  document.body.appendChild(el);
  if (typeof unlockAudio === 'function') unlockAudio();
  if (typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) {
    try { spNoise(.9, .06, .9, 'lowpass', 2200); if (typeof tone === 'function') tone(820, .9, .09, { vol: .25, to: 180, glide: .07 }); spNoise(.97, 1.9, .14, 'highpass', 3500); } catch (e) { /* audio indisponible */ }
  }
  if (typeof hapticPattern === 'function') setTimeout(() => hapticPattern('set'), 900);
  setTimeout(() => el.classList.add('out'), 3700);
  setTimeout(() => el.remove(), 4400);
}

/* ---------- Noël : le cadeau du 25 au matin ---------- */
const XM_GIFTS = ['Un jour de repos sans culpabilité, valable quand tu veux.', 'Une barre de 20 kg… en chocolat. À consommer avec modération.', 'Une paire de chaussettes de squat. Indispensable, évidemment.',
  'Un +2,5 kg magique sur ta prochaine série. Utilise-le bien.', 'Un massage des quadriceps offert par les lutins (imaginaire, mais sincère).', 'Le droit officiel de sauter le cardio aujourd\'hui.', 'Une étoile dorée pour toutes tes séances de l\'année. Bravo.'];
const xmGiftDay = () => { const d = new Date(); return d.getMonth() === 11 && (d.getDate() === 25 ? d.getHours() >= 6 : d.getDate() > 25 && d.getDate() <= 29); };
/** Paquets de la pile : couleur du papier, du couvercle, du ruban, et hauteur en plus (paquets hauts). */
const XM_WRAP = [
  { box: '#c1121f', lid: '#e0242f', rib: '#ffd23f', hi: '#fff3b0', dot: '#ffd23f', t: 0, w: 70 },
  { box: '#1f7a3f', lid: '#2a9a50', rib: '#e63946', hi: '#ff9aa5', dot: '#fff', t: 18, w: 56 },
  { box: '#1d4e89', lid: '#2b67b0', rib: '#dfe8f5', hi: '#fff', dot: '#bfe3ff', t: -6, w: 54 },
  { box: '#5b2a86', lid: '#7440a8', rib: '#f5c451', hi: '#fff1a8', dot: '#f5c451', t: 8, w: 60 },
  { box: '#d4a017', lid: '#f0b90b', rib: '#c1121f', hi: '#ff8a95', dot: '#fff', t: 2, w: 54 },
]
function xmGiftSVG(v = 0) {
  const c = XM_WRAP[v % XM_WRAP.length], t = c.t;
  return `<svg viewBox="0 ${-t - 4} 90 ${96 + t}" width="${c.w}" height="${(c.w * (96 + t) / 90).toFixed(0)}">
    <defs><radialGradient id="xmgR${v}"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>
    <pattern id="xmgDots${v}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.3" fill="#fff" opacity=".28"/><circle cx="8" cy="8" r="1" fill="${c.dot}" opacity=".4"/></pattern></defs>
    <g class="xmg-rays"><circle cx="45" cy="${40 - t}" r="46" fill="url(#xmgR${v})"/><path d="M45 ${40 - t}L30 ${-14 - t}h30zM45 ${40 - t}L-6 ${10 - t}v22zM45 ${40 - t}L96 ${10 - t}v22zM45 ${40 - t}L8 ${-10 - t}l14-6zM45 ${40 - t}L82 ${-10 - t}l-14-6z" fill="#fff3b0" opacity=".55"/></g>
    <ellipse cx="45" cy="88" rx="36" ry="4" fill="#000" opacity=".25"/>
    <g class="xmg-box"><rect x="12" y="${44 - t}" width="66" height="${44 + t}" rx="3" fill="${c.box}"/><rect x="12" y="${44 - t}" width="66" height="${44 + t}" rx="3" fill="url(#xmgDots${v})"/>
    <path d="M12 ${52 - t}h66" stroke="#000" stroke-width="2" opacity=".18"/><rect x="40" y="${44 - t}" width="10" height="${44 + t}" fill="${c.rib}"/><rect x="43" y="${44 - t}" width="2.4" height="${44 + t}" fill="${c.hi}" opacity=".7"/></g>
    <g class="xmg-lid"><g transform="translate(0 ${-t})"><rect x="7" y="32" width="76" height="15" rx="3" fill="${c.lid}"/><rect x="39" y="32" width="12" height="15" fill="${c.rib}"/>
    <path d="M10 34h20" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    <g class="xmg-bow"><path d="M45 32c-6-12-24-16-24-6 0 7 14 7 24 6zM45 32c6-12 24-16 24-6 0 7-14 7-24 6z" fill="${c.rib}" stroke="#000" stroke-opacity=".2" stroke-width="1"/>
    <path d="M45 32l-9 12M45 32l9 12" stroke="${c.rib}" stroke-width="4" stroke-linecap="round"/><circle cx="45" cy="31" r="4.4" fill="${c.hi}"/></g></g></g>
    ${v === 0 ? `<g class="xmg-tag"><path d="M66 52l14-3 3 9-14 3z" fill="#f7ecd0"/><text x="74" y="57" font-size="4.2" font-weight="800" fill="#c1121f" text-anchor="middle" transform="rotate(-12 74 57)" font-family="Georgia,serif">Pour toi</text></g>` : ''}</svg>`;
}
const XM_PILE = 5;
const xmState = () => { const y = new Date().getFullYear(), g = DEMO ? ui.xmGift : state.settings.xmGift; return g && g.y === y && Array.isArray(g.o) ? g : { y, o: [] }; };
function xmGift() {
  if (state.settings.theme !== 'noel' || !(xmGiftDay() || (DEMO && ui.demoGift))) return '';
  const g = xmState(), left = XM_PILE - g.o.filter(Boolean).length;
  // traces de bottes du père Noël : il arrive par la droite jusqu'à la pile de paquets
  const boot = '<svg viewBox="0 0 12 20"><path d="M6 1c3.4 0 5 2.8 5 6.2S9.4 13 6 13 1 10.6 1 7.2 2.6 1 6 1z"/><path d="M2.4 15.6c0-1.6 1.6-2.4 3.6-2.4s3.6.8 3.6 2.4-1.6 3.4-3.6 3.4-3.6-1.8-3.6-3.4z"/></svg>';
  const steps = left ? `<div class="xmg-steps" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="right:${(4 + i * 7.4).toFixed(1)}%;bottom:${i % 2 ? 6 : 15}px;animation-delay:${(i * .32).toFixed(2)}s">${boot}</i>`).join('')}</div>` : '';
  const pile = Array.from({ length: XM_PILE }, (_, i) => {
    const o = g.o[i];
    if (!o) return `<button class="xmg-one" data-action="xm-gift" data-i="${i}" aria-label="Ouvrir le paquet ${i + 1}" style="animation-delay:-${(i * .8).toFixed(1)}s">${xmGiftSVG(i)}</button>`;
    const it = o.item && typeof invItem === 'function' ? invItem(o.item) : null;
    return `<button class="xmg-one opened" data-action="${it ? 'inv-open' : 'xm-note'}" data-i="${i}" aria-label="${it ? it.name : 'Petit mot du père Noël'}">${xmGiftSVG(i)}<span class="xmg-in${it ? ' iv-' + it.id : ' note'}">${it ? INV_SVG[it.id] : '<svg viewBox="0 0 30 24"><path d="M2 3h26v18H2z" fill="#f7ecd0" stroke="#c99a2e"/><path d="M6 8h18M6 12h18M6 16h12" stroke="#b8730b" stroke-width="1.2"/></svg>'}</span><small>${it ? it.name : 'Un petit mot'}</small></button>`;
  }).join('');
  const head = left === XM_PILE ? `<b>Le père Noël est passé cette nuit…</b><span>Ses traces de bottes mènent à ${XM_PILE} paquets sous la carte du jour. Ouvre-les un par un !</span>`
    : left ? `<b>Encore ${left} paquet${left > 1 ? 's' : ''} à ouvrir</b><span>Il en reste sous le sapin. Touche-les !</span>`
      : `<b>Joyeux Noël !</b><span>Tous tes paquets sont ouverts. Touche un objet pour le retrouver dans ton inventaire.</span>`;
  return `<div class="card xm-gift${left ? '' : ' done'}">${steps}<div class="xmg-t">${head}</div><div class="xmg-pile">${pile}</div></div>`;
}
Object.assign(actions, {
  'xm-gift'(d, el) {
    const one = el && el.closest('.xmg-one'), i = +d.i;
    if (!one || one.classList.contains('opening')) return;
    const g = xmState(); if (g.o[i]) return;
    haptic(); one.classList.add('opening');
    // contenu : un objet de Noël pas encore débloqué, sinon un petit mot du père Noël
    const it = typeof invGive === 'function' ? invGive('noel') : null;
    g.o[i] = it ? { item: it.id } : { msg: XM_GIFTS[Math.random() * XM_GIFTS.length | 0] };
    if (DEMO) ui.xmGift = g; else { state.settings.xmGift = g; save(); }
    if (typeof unlockAudio === 'function') unlockAudio();
    const snd = typeof bell === 'function' && typeof actx !== 'undefined' && actx && state.settings.fxSound !== false;
    if (snd) { try { [0, .18, .36].forEach(t => spNoise(t, .12, .12, 'bandpass', 1400)); spNoise(.62, .35, .22, 'highpass', 2500); [[1046.5, .7], [1318.5, .82], [1568, .94], [2093, 1.1]].forEach(([f, t]) => bell(f, t, .9, .16)); } catch (e) { /* audio indisponible */ } }
    setTimeout(() => { if (typeof hapticPattern === 'function') hapticPattern('set'); }, 620);
    const sp = document.createElement('div'); sp.className = 'xmg-spark'; sp.setAttribute('aria-hidden', 'true');
    sp.innerHTML = Array.from({ length: 22 }, (_, k) => `<i style="--a:${(k * 16.4).toFixed(0)}deg;--d:${spR(50, 120).toFixed(0)}px;--s:${spR(4, 10).toFixed(0)}px;--c:${['#ffe27a', '#fff', '#ff6b7a', '#7dd3fc'][k % 4]};animation-delay:${spR(.62, .9).toFixed(2)}s"></i>`).join('');
    one.appendChild(sp);
    if (it) one.insertAdjacentHTML('beforeend', `<span class="xmg-rise iv-${it.id}">${INV_SVG[it.id]}</span>`);
    setTimeout(() => { render(); if (it) invUnlockFx(it); else toast('✉️ ' + g.o[i].msg, 4200); }, 2100);
  },
  'xm-note'(d) { const o = xmState().o[+d.i]; if (o && o.msg) toast('✉️ ' + o.msg, 4200); },
});

/* ---------- Noël : le givre qui se forme quand on ne touche plus l'app ---------- */
let frLast = Date.now(), frEl = null;
const FR_IDLE = 45000;
const frOk = () => document.documentElement.dataset.theme === 'noel' && !spCalm();
function frSVG() {
  const W = innerWidth, H = innerHeight; let p = '', n = 0;
  const branch = (x, y, a, len, depth) => {
    if (n > 420) return;
    n++;
    const segs = Math.max(2, Math.round(len / 13)); let cx = x, cy = y, aa = a, d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let i = 0; i < segs; i++) {
      aa += (Math.random() - .5) * .3; cx += Math.cos(aa) * len / segs; cy += Math.sin(aa) * len / segs; d += `L${cx.toFixed(1)} ${cy.toFixed(1)}`;
      if (depth < 2 && Math.random() < (depth ? .4 : .65)) {
        const s = Math.random() < .5 ? -1 : 1;
        branch(cx, cy, aa + s * spR(.8, 1.15), len * spR(.25, .45) * (1 - i / segs * .6), depth + 1);
        if (!depth && Math.random() < .5) branch(cx, cy, aa - s * spR(.8, 1.15), len * spR(.2, .38), depth + 1);
      }
    }
    p += `<path d="${d}" pathLength="1" class="fr-c" style="animation-delay:${(depth * 5 + spR(0, 9)).toFixed(1)}s;stroke-width:${(1.5 - depth * .45).toFixed(2)}"/>`;
  };
  const corner = (t, L) => 1 - Math.min(t, L - t) / (L / 2);   // 0 au milieu du bord, 1 dans le coin
  for (let x = spR(0, 30); x < W; x += spR(30, 48)) { const c = corner(x, W); branch(x, -2, Math.PI / 2 + spR(-.5, .5), 24 + 80 * c * c + spR(0, 26), 0); branch(x, H + 2, -Math.PI / 2 + spR(-.5, .5), 24 + 80 * c * c + spR(0, 26), 0); }
  for (let y = spR(0, 30); y < H; y += spR(30, 48)) { const c = corner(y, H); branch(-2, y, spR(-.5, .5), 22 + 70 * c * c + spR(0, 22), 0); branch(W + 2, y, Math.PI + spR(-.5, .5), 22 + 70 * c * c + spR(0, 22), 0); }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none"><g fill="none" stroke-linecap="round">${p}</g></svg>`;
}
function frGrow() {
  if (!frEl) { frEl = document.createElement('div'); frEl.className = 'frost'; frEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(frEl); }
  frEl.classList.remove('melt', 'fast'); frEl.innerHTML = frSVG(); void frEl.offsetWidth; frEl.classList.add('on');
}
function frWake() {
  frLast = Date.now();
  if (frEl && frEl.classList.contains('on')) {
    frEl.classList.remove('on'); frEl.classList.add('melt');
    clearTimeout(frWake.t); frWake.t = setTimeout(() => { if (frEl && !frEl.classList.contains('on')) { frEl.classList.remove('melt', 'fast'); frEl.innerHTML = ''; } }, 1600);
  }
}
['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'].forEach(e => addEventListener(e, frWake, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) frWake(); });
setInterval(() => {
  if (!frOk()) { if (frEl) { frEl.remove(); frEl = null; } return; }
  if (state.active || document.hidden) { frLast = Date.now(); return; }
  if (Date.now() - frLast > FR_IDLE && !(frEl && frEl.classList.contains('on'))) frGrow();
}, 3000);
