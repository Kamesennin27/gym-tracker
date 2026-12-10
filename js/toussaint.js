/* ==========================================================================
   Thème Toussaint (1er → 14 novembre, juste après Halloween) — doux, pas effrayant.
   Tout est dessiné en SVG :
   - ciel du soir : dégradé indigo → prune → lueur ambrée à l'horizon, étoiles,
     fin croissant de lune, brume, petites lumières qui montent doucement ;
   - feuilles d'automne qui tombent en virevoltant ;
   - guirlande de feuilles sous la barre du haut (une feuille se détache parfois) ;
   - carte du jour : branche d'automne dans le coin ;
   - bas des pages : colline au crépuscule, chapelle aux fenêtres chaudes, arbre doré,
     tombes fleuries de chrysanthèmes, rangée de lumignons (ceux que tu as allumés brillent) ;
   - accueil : « Allumer une bougie » (une par jour) : la 1re et la 7e débloquent
     un objet de l'inventaire.
   ========================================================================== */
const tsIsOn = () => document.documentElement.dataset.theme === 'toussaint';
const tsStill = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const tsR = (a, b) => a + Math.random() * (b - a);
const TS_LEAF_C = ['#c8501e', '#e08a2e', '#d9a93a', '#a8401c', '#e7b04a', '#b5652a'];
const tsLeaf = (c, w = 20) => `<svg viewBox="0 0 20 22" width="${w}" height="${(w * 1.1).toFixed(1)}"><path d="M10 0c1 3 3 4 5 3-1 2 0 4 3 5-2 1-3 3-2 5-2-1-4 0-5 2l-1 7-1-7c-1-2-3-3-5-2 1-2 0-4-2-5 3-1 4-3 3-5 2 1 4 0 5-3z" fill="${c}"/><path d="M10 4v17M10 10l4-3M10 10l-4-3M10 14l3-2M10 14l-3-2" stroke="rgba(60,20,0,.35)" stroke-width=".7" fill="none" stroke-linecap="round"/></svg>`;
/** Chrysanthème : deux couronnes de pétales et un cœur. */
function tsChrys(cx, cy, r, c, c2) {
  let p = '';
  for (let k = 0; k < 2; k++) {
    const n = k ? 10 : 14, rr = k ? r * .62 : r;
    for (let i = 0; i < n; i++) p += `<ellipse cx="${cx}" cy="${(cy - rr * .52).toFixed(2)}" rx="${(rr * .2).toFixed(2)}" ry="${(rr * .52).toFixed(2)}" transform="rotate(${(i * 360 / n + k * 13).toFixed(0)} ${cx} ${cy})" fill="${k ? c2 : c}"/>`;
  }
  return p + `<circle cx="${cx}" cy="${cy}" r="${(r * .2).toFixed(2)}" fill="${c2}"/>`;
}
const TS_FLOW = [['#b07ad6', '#d9b8f2'], ['#f1ece4', '#fffaf0'], ['#f2c14e', '#ffe08a'], ['#d9733b', '#f2a26b']];
/** Pot de chrysanthèmes (posé en x, y = bas du pot). */
function tsPot(x, y, s, ci) {
  const [a, b] = TS_FLOW[ci % 4], [a2, b2] = TS_FLOW[(ci + 1) % 4];
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 -9h16l-2.4 9h-11.2z" fill="#9a4a24"/><path d="M-8.6 -10.4h17.2v2.4h-17.2z" fill="#b85a2c"/>
    <g fill="#2f5a2a"><ellipse cx="-6" cy="-13" rx="4" ry="2" transform="rotate(-30 -6 -13)"/><ellipse cx="6" cy="-13" rx="4" ry="2" transform="rotate(30 6 -13)"/></g>
    ${tsChrys(-4, -17, 6, a, b)}${tsChrys(5, -18, 6.4, a2, b2)}${tsChrys(0, -23, 6.6, a, b)}</g>`;
}
/** Lumignon (bougie dans un verre) ; allumé ou non. */
function tsCandle(x, y, s, lit, i = 0) {
  return `<g transform="translate(${x} ${y}) scale(${s})" class="ts-cd${lit ? ' lit' : ''}">${lit ? `<ellipse cx="0" cy="-9" rx="10" ry="9" fill="url(#tsGlow)" class="ts-halo" style="animation-delay:-${(i * .37).toFixed(2)}s"/>` : ''}
    <path d="M-4.4 -9.4h8.8l-.6 9.4h-7.6z" fill="${lit ? 'rgba(255,190,110,.55)' : 'rgba(170,150,190,.35)'}" stroke="rgba(255,230,200,.5)" stroke-width=".5"/><rect x="-3" y="-6.4" width="6" height="6" rx=".8" fill="#f3e6d0"/>
    ${lit ? `<g class="ts-fl" style="animation-delay:-${(i * .23).toFixed(2)}s"><path d="M0 -13.6c1.8 2.2 2.2 3.6 1.2 5-.7.9-1.7.9-2.4 0-1-1.4-.6-2.8 1.2-5z" fill="#ffb347"/><path d="M0 -11.6c.8 1.2 1 2 .5 2.8-.3.4-.7.4-1 0-.5-.8-.3-1.6.5-2.8z" fill="#fff4c2"/></g>` : '<path d="M0 -6.4v-1.6" stroke="#3a2a1a" stroke-width=".7"/>'}</g>`;
}
const TS_DEFS = '<defs><radialGradient id="tsGlow"><stop offset="0" stop-color="#ffb35a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient></defs>';

/* ---------- bougies allumées (une par jour pendant la saison) ---------- */
const tsYear = () => new Date().getFullYear();
function tsState() {
  const box = DEMO ? ui : state.settings;
  if (!box.tsCdl || box.tsCdl.y !== tsYear()) box.tsCdl = { y: tsYear(), d: [] };
  return box.tsCdl;
}
const tsLitToday = () => !DEMO && tsState().d.includes(todayISO());

/* ---------- ciel ---------- */
function tsSky(on) {
  let sky = document.querySelector('.tssky');
  if (!on) { if (sky) sky.remove(); return; }
  if (sky || !document.body) return;
  sky = document.createElement('div'); sky.className = 'tssky'; sky.setAttribute('aria-hidden', 'true');
  let h = '<div class="ts-moon"></div><div class="ts-mist"></div><div class="ts-mist m2"></div>';
  for (let i = 0; i < 40; i++) h += `<b style="left:${tsR(0, 100).toFixed(1)}%;top:${tsR(0, 50).toFixed(1)}%;--s:${tsR(1, 2.2).toFixed(1)}px;animation-delay:-${tsR(0, 5).toFixed(1)}s"></b>`;
  for (let i = 0; i < 8; i++) h += `<i class="ts-lt" style="left:${tsR(6, 94).toFixed(0)}%;--dx:${tsR(-40, 40).toFixed(0)}px;animation-duration:${tsR(16, 26).toFixed(0)}s;animation-delay:-${tsR(0, 26).toFixed(1)}s;--s:${tsR(3, 6).toFixed(1)}px"></i>`;
  sky.innerHTML = h; document.body.prepend(sky);
}
/* ---------- feuilles qui tombent ---------- */
function tsLeaves(on) {
  let el = document.querySelector('.ts-leaves');
  if (!on || tsStill()) { if (el) el.remove(); return; }
  if (el || !document.body) return;
  el = document.createElement('div'); el.className = 'ts-leaves'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = Array.from({ length: 14 }, (_, i) => `<span style="left:${tsR(-4, 96).toFixed(1)}%;--dx:${tsR(-70, 70).toFixed(0)}px;animation-duration:${tsR(11, 20).toFixed(1)}s;animation-delay:-${tsR(0, 20).toFixed(1)}s;scale:${tsR(.55, 1.05).toFixed(2)}"><i style="animation-duration:${tsR(2.2, 4).toFixed(1)}s">${tsLeaf(TS_LEAF_C[i % TS_LEAF_C.length])}</i></span>`).join('');
  document.body.appendChild(el);
}
/* ---------- guirlande de feuilles sous la barre du haut ---------- */
function tsGarland() {
  const n = Math.max(10, Math.round(innerWidth / 30));
  let h = '<svg class="tsg-tw" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 3Q12 9 25 4T50 4T75 4T100 3" stroke="#5a3a22" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/></svg>';
  for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 100, y = 3 + Math.abs(Math.sin(x / 100 * Math.PI * 4)) * 4.4;
    h += i % 4 === 2
      ? `<span class="tsg-f" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}px"><svg viewBox="-8 -8 16 16" width="15">${tsChrys(0, 0, 7, ...TS_FLOW[(i >> 2) % 4])}</svg></span>`
      : `<span class="tsg-l" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}px;--r:${(i % 2 ? 1 : -1) * tsR(20, 50).toFixed(0)}deg;animation-delay:-${tsR(0, 4).toFixed(1)}s">${tsLeaf(TS_LEAF_C[i % TS_LEAF_C.length], 14)}</span>`;
  }
  return `<div class="ts-gar" aria-hidden="true">${h}</div>`;
}
let tsDropTimer = 0;
function tsDrop() {   // une feuille de la guirlande se détache et tombe
  clearTimeout(tsDropTimer);
  if (!tsIsOn()) return;
  tsDropTimer = setTimeout(tsDrop, tsR(14000, 26000));
  if (tsStill() || document.hidden || state.active) return;
  const L = [...document.querySelectorAll('.ts-gar .tsg-l')]; if (!L.length) return;
  const src = L[Math.random() * L.length | 0], r = src.getBoundingClientRect();
  const f = document.createElement('span'); f.className = 'ts-fall'; f.setAttribute('aria-hidden', 'true');
  f.style.cssText = `left:${r.left.toFixed(0)}px;top:${r.top.toFixed(0)}px;--dx:${tsR(-90, 90).toFixed(0)}px`;
  f.innerHTML = `<i>${src.innerHTML}</i>`; document.body.appendChild(f);
  src.classList.add('gone'); setTimeout(() => src.classList.remove('gone'), 9000);
  setTimeout(() => f.remove(), 7200);
}

/* ---------- carte du jour : branche d'automne dans le coin ---------- */
function tsHero() {
  const lv = [[70, 8, 30, 0], [84, 22, -20, 1], [58, 20, 60, 2], [92, 40, 10, 3], [76, 34, -40, 4], [46, 6, 80, 5]];
  return `<div class="ts-br" aria-hidden="true"><svg viewBox="0 0 110 70"><path d="M110 0C92 6 76 12 62 22 52 30 44 34 32 36" stroke="#4a2e1a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M80 10C82 22 88 30 98 36M62 22c-2 8 0 14 4 20" stroke="#4a2e1a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    ${lv.map(([x, y, r, i]) => `<g class="tsb-l" style="animation-delay:-${(i * .7).toFixed(1)}s"><g transform="translate(${x} ${y}) rotate(${r})">${tsLeaf(TS_LEAF_C[i], 16).replace('<svg ', '<svg x="-8" y="-2" ')}</g></g>`).join('')}
    <svg x="20" y="26" width="18" height="18" viewBox="-8 -8 16 16">${tsChrys(0, 0, 7, ...TS_FLOW[0])}</svg></svg></div>`;
}

/* ---------- bas des pages : colline au crépuscule, chapelle, tombes fleuries, lumignons ---------- */
function tsScene() {
  const lit = tsState().d.length;
  const stone = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-10 20V0a10 10 0 0 1 20 0v20z" fill="#3a3046"/><path d="M-10 20V0a10 10 0 0 1 10-10" stroke="#564a66" stroke-width="1.3" fill="none"/><path d="M-5 4h10M-4 8h8" stroke="#2a2236" stroke-width="1.2"/></g>`;
  const chapel = `<g transform="translate(292 88)"><path d="M-30 72V20h44v52z" fill="#1f1630"/><path d="M-36 22l28-26 28 26z" fill="#150f22"/>
    <path d="M14 72V-4h18v76z" fill="#1a1229"/><path d="M10 -2l13-22 13 22z" fill="#120c1d"/><path d="M23 -24v-8M19.6 -29h6.8" stroke="#120c1d" stroke-width="1.6"/>
    <path d="M18 14v-6a5 5 0 0 1 10 0v6z" class="ts-win"/><path d="M-22 48v-12a6 6 0 0 1 12 0v12z" class="ts-win" style="animation-delay:-1.3s"/><path d="M-4 48v-12a6 6 0 0 1 12 0v12z" class="ts-win" style="animation-delay:-2.1s"/>
    <circle cx="-8" cy="12" r="4" class="ts-win" style="animation-delay:-.6s"/><path d="M-12 72v-12a4 4 0 0 1 8 0v12z" fill="#0d0816"/></g>`;
  const tree = `<g><path d="M52 205C54 172 48 146 58 116" stroke="#21152c" stroke-width="10" stroke-linecap="round" fill="none"/>
    <path d="M56 136C40 126 32 112 18 108M58 118C68 98 84 92 96 80M56 156C72 146 80 150 92 138" stroke="#21152c" stroke-width="4.4" stroke-linecap="round" fill="none"/>
    ${[[18, 104, 13], [34, 112, 11], [96, 76, 14], [80, 90, 11], [92, 134, 12], [60, 100, 15], [44, 96, 10], [74, 72, 11]].map(([x, y, r], i) => {   // grappes de petites feuilles
      let g = `<circle cx="${x}" cy="${y}" r="${(r * .7).toFixed(1)}" fill="${['#7a3a1c', '#8a5a1a', '#7a2e14', '#8a4a1a'][i % 4]}" opacity=".85"/>`;
      for (let k = 0; k < 11; k++) { const a = k * 2.4 + i, d = r * (.25 + (k % 4) * .22); g += `<g transform="translate(${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}) rotate(${(a * 57) % 360 | 0})">${tsLeaf(TS_LEAF_C[(k + i) % TS_LEAF_C.length], 8).replace('<svg ', '<svg x="-4" y="-4.4" ')}</g>`; }
      return g; }).join('')}
    ${[0, 1, 2, 3, 4].map(i => `<g class="ts-sf" style="animation-delay:-${(i * 2.3).toFixed(1)}s;--x:${[10, -14, 18, -6, 12][i]}px"><g transform="translate(${[30, 86, 62, 46, 94][i]} ${[110, 86, 104, 98, 132][i]})">${tsLeaf(TS_LEAF_C[i], 7).replace('<svg ', '<svg x="-3.5" y="-3.5" ')}</g></g>`).join('')}</g>`;
  const slots = [[112, 204], [136, 208], [160, 205], [186, 209], [212, 206], [238, 210], [262, 206], [100, 214], [148, 216], [198, 217], [226, 218], [252, 216], [124, 220], [176, 221]];
  const candles = slots.map(([x, y], i) => tsCandle(x, y, .9, i < 3 + lit, i)).join('');
  return `<div class="xscene tss" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">${TS_DEFS}
    <path d="M0 170Q90 146 190 162T390 146V230H0z" fill="#1d1430"/>
    ${chapel}${tree}
    <path d="M0 194Q100 176 200 190T390 184V230H0z" fill="#120c1e"/>
    <path d="M300 196h90v8h-90zM306 188h22v8h-22zM334 188h26v8h-26zM366 188h24v8h-24z" fill="#2a2236"/>
    ${stone(130, 180, 1, -3)}${stone(196, 184, .85, 4)}${stone(250, 182, .95, -2)}
    ${tsPot(116, 202, 1, 0)}${tsPot(146, 203, .85, 2)}${tsPot(184, 204, .9, 1)}${tsPot(236, 205, 1, 3)}${tsPot(266, 203, .8, 0)}${tsPot(26, 210, 1.1, 2)}${tsPot(348, 212, 1.1, 0)}
    ${candles}
    <g class="ts-fog"><ellipse class="tfl" cx="90" cy="214" rx="140" ry="14" fill="#e6d8ff" opacity=".1"/><ellipse class="tfr" cx="300" cy="220" rx="150" ry="14" fill="#ffe6cc" opacity=".08"/></g>
  </svg></div>`;
}

/* ---------- carte de l'accueil : allumer une bougie ---------- */
const TS_LINES = ['Une bougie pour ceux qui t\'ont appris à ne rien lâcher.', 'Ceux qu\'on aime nous accompagnent à chaque séance.', 'Prends soin de ton corps : il porte aussi tes souvenirs.', 'Une pensée pour ceux qui t\'ont fait aimer le sport.', 'Les feuilles tombent, toi tu restes debout.'];
function tsCard() {
  if (!tsIsOn()) return '';
  const st = tsState(), n = st.d.length, today = DEMO ? false : st.d.includes(todayISO()), d = new Date();
  const nov1 = d.getMonth() === 10 && d.getDate() === 1;
  const row = Array.from({ length: 14 }, (_, i) => `<span class="tsc-c${i < n ? ' lit' : ''}${i === n ? ' next' : ''}">${'<svg viewBox="-6 -15 12 16">' + tsCandle(0, 0, 1, i < n, i) + '</svg>'}</span>`).join('');
  const hint = n === 0 ? 'Ta 1re bougie débloque un objet. La 7e, un autre.' : n < 7 ? `Encore ${7 - n} bougie${7 - n > 1 ? 's' : ''} pour un nouvel objet.` : n < 14 ? 'Tes deux objets sont débloqués. Merci de revenir chaque jour.' : 'Quatorze bougies veillent. Merci d\'être revenu chaque jour.';
  return `<div class="card ts-card"><svg class="tsc-svg" width="0" height="0" style="position:absolute" aria-hidden="true">${TS_DEFS}</svg>
    <div class="tsc-k">${nov1 ? 'Aujourd\'hui' : 'Saison des chrysanthèmes'}</div><div class="tsc-big">${nov1 ? 'C\'est la Toussaint' : 'Toussaint'}</div>
    <p>${TS_LINES[d.getDate() % TS_LINES.length]}</p>
    <div class="tsc-row">${row}</div>
    <small class="muted tsc-h">${hint}</small>
    ${today ? '<div class="tsc-done">✨ Ta bougie brille aujourd\'hui. Reviens demain en allumer une autre.</div>' : n >= 14 ? '' : '<button class="btn small" data-action="ts-light">🕯️ Allumer une bougie</button>'}</div>`;
}
Object.assign(actions, {
  'ts-light'(d, btn) {
    const st = tsState(); if (tsLitToday() || st.d.length >= 14) return;
    if (typeof haptic === 'function') haptic();
    const slot = document.querySelector('.tsc-c.next'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    st.d.push(DEMO ? 'demo-' + st.d.length : todayISO()); if (!DEMO) save();
    const n = st.d.length, it = (n === 1 || n === 7) && typeof invGive === 'function' ? invGive('toussaint') : null;
    if (btn) btn.disabled = true;
    if (slot && !calm) {
      slot.innerHTML = '<svg viewBox="-6 -15 12 16">' + tsCandle(0, 0, 1, true, 0) + '</svg><i class="tsc-match"></i>';
      slot.classList.add('lighting');
      const r = slot.getBoundingClientRect(), orb = document.createElement('i'); orb.className = 'ts-orb'; orb.setAttribute('aria-hidden', 'true');
      orb.style.cssText = `left:${(r.left + r.width / 2).toFixed(0)}px;top:${(r.top + 2).toFixed(0)}px`;
      setTimeout(() => { document.body.appendChild(orb); setTimeout(() => orb.remove(), 3200); }, 700);
    }
    if (typeof bell === 'function' && typeof actx !== 'undefined' && state.settings.fxSound !== false) { try { if (typeof unlockAudio === 'function') unlockAudio(); if (actx) { bell(784, .55, 1.6, .12); bell(1175, .85, 1.4, .07); } } catch (e) { /* audio */ } }
    setTimeout(() => { render(); if (it && typeof invUnlockFx === 'function') setTimeout(() => invUnlockFx(it), 500); else toast(n >= 14 ? 'Quatorze bougies. Elles veillent toutes.' : 'Ta bougie est allumée 🕯️', 2600); }, calm ? 0 : 1700);
  },
});

/* ---------- mise en place ---------- */
function tsDeco() {
  const on = tsIsOn(), bar = document.querySelector('.topbar');
  let g = bar && bar.querySelector('.ts-gar');
  if (!on) { if (g) g.remove(); tsSky(false); tsLeaves(false); clearTimeout(tsDropTimer); document.querySelectorAll('.ts-fall, .ts-orb').forEach(e => e.remove()); return; }
  if (bar && !g) bar.insertAdjacentHTML('beforeend', tsGarland());
  tsSky(true); tsLeaves(state.settings.snow !== false);
  clearTimeout(tsDropTimer); tsDropTimer = setTimeout(tsDrop, 9000);
}

tsDeco();
