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
const tsLantern = (w = 20, i = 0) => `<svg viewBox="0 0 20 28" width="${w}" height="${(w * 1.4).toFixed(1)}"><path d="M3 2Q10 -1 17 2L18.6 20H1.4z" fill="#ffb24a"/><path d="M5 3Q10 1 15 3L16 19H4z" fill="#ffd27a" opacity=".8"/><ellipse cx="10" cy="17" rx="6" ry="3.4" fill="#fff4c8" class="ts-lf" style="animation-delay:-${(i * .3).toFixed(1)}s"/><path d="M1.4 20h17.2l-1 2.4H2.4z" fill="#8a4a1a"/><path d="M8 22.4l2 3.6 2-3.6z" fill="#fff0b0"/><path d="M10 2v17" stroke="#c97a2a" stroke-width=".5" opacity=".6"/></svg>`;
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
  let h = '<div class="ts-glow"></div><div class="ts-halo-m"></div><div class="ts-moon"></div><div class="ts-cloud"></div><div class="ts-cloud c2"></div><div class="ts-cloud c3"></div><div class="ts-mist"></div><div class="ts-mist m2"></div><i class="ts-shoot"></i>';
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
  for (let i = 0; i < n; i += 2) { const x = (i + 1) / n * 100, y = 3 + Math.abs(Math.sin(x / 100 * Math.PI * 4)) * 4.4; h += `<b class="tsg-b" style="left:${x.toFixed(1)}%;top:${(y + 3).toFixed(1)}px;animation-delay:-${tsR(0, 3).toFixed(1)}s"></b>`; }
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

/* ---------- bas des pages : vallée au crépuscule, village, chapelle, cimetière fleuri, lumignons ---------- */
function tsScene() {
  const lit = tsState().d.length;
  const stone = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-10 20V0a10 10 0 0 1 20 0v20z" fill="#3a3046"/><path d="M-10 20V0a10 10 0 0 1 10-10" stroke="#5e5070" stroke-width="1.3" fill="none"/><path d="M-5 4h10M-4 8h8" stroke="#2a2236" stroke-width="1.2"/><path d="M-10 6c3 1 4 4 3 8M10 10c-2 1-3 3-2 6" stroke="#3f5a34" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
  const cross = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2.4 24V2h-6v-5h6v-7h4.8v7h6v5h-6v22z" fill="#352b42"/><circle cx="0" cy="-.5" r="5" fill="none" stroke="#352b42" stroke-width="1.8"/><path d="M-2.4 24V2h-6v-5h6" stroke="#55486a" stroke-width=".9" fill="none"/></g>`;
  const cypress = (x, y, h, c) => `<path d="M${x} ${y}c-${h * .14} -${h * .3} -${h * .12} -${h * .75} 0 -${h}c${h * .12} ${h * .25} ${h * .14} ${h * .7} 0 ${h}z" fill="${c}"/>`;
  // vitrail de la rosace
  const rose = Array.from({ length: 8 }, (_, i) => `<path d="M0 0L${(Math.cos(i * Math.PI / 4) * 6).toFixed(2)} ${(Math.sin(i * Math.PI / 4) * 6).toFixed(2)}A6 6 0 0 1 ${(Math.cos((i + 1) * Math.PI / 4) * 6).toFixed(2)} ${(Math.sin((i + 1) * Math.PI / 4) * 6).toFixed(2)}z" fill="${['#ffb45a', '#c86ad6', '#ffd27a', '#e0703a'][i % 4]}"/>`).join('');
  const chapel = `<g transform="translate(292 88)">
    <path d="M-60 120L-24 72h16L18 120z" fill="url(#tsBeam)" class="ts-beam"/>
    <path d="M-30 72V20h44v52z" fill="#21172f"/><path d="M-30 72V20h3v52z" fill="#2c2040"/><path d="M-36 22l28-26 28 26z" fill="#160f23"/><path d="M-36 22l28-26 3 3-25 23z" fill="#2a1f3a"/>
    <path d="M14 72V-4h18v76z" fill="#1b132a"/><path d="M10 -2l13-22 13 22z" fill="#120c1d"/><path d="M23 -24v-9M19.4 -30h7.2" stroke="#3a2c4a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M17 10V3a6 6 0 0 1 12 0v7z" class="ts-win"/><path d="M20.4 6.4a2.6 2.6 0 0 1 5.2 0v2.6h-5.2z" fill="#3a2410" class="ts-bell"/>
    <path d="M-22 48v-12a6 6 0 0 1 12 0v12z" class="ts-win" style="animation-delay:-1.3s"/><path d="M-4 48v-12a6 6 0 0 1 12 0v12z" class="ts-win" style="animation-delay:-2.1s"/><path d="M-16 36v12M2 36v12M-22 41h12M-4 41h12" stroke="#5a3214" stroke-width=".8"/>
    <g transform="translate(-8 11)" class="ts-rose">${rose}<circle r="6" fill="none" stroke="#3a2410" stroke-width="1"/><circle r="1.6" fill="#fff0c8"/></g>
    <path d="M-13 72v-12a5 5 0 0 1 10 0v12z" fill="#ffc06a" class="ts-win" style="animation-delay:-.6s"/><path d="M-13 72v-12a5 5 0 0 1 5-5v17z" fill="#2a1a10"/>
    <path d="M-17 74h18v3h-18z" fill="#2c2238"/>
    ${[[-30, 66], [-28, 58], [-31, 50], [-27, 44], [14, 60], [17, 66], [13, 52]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="1.8" transform="rotate(${i * 40} ${x} ${y})" fill="${i % 2 ? '#2d4a2a' : '#3a5a30'}"/>`).join('')}</g>`;
  const tree = `<g><path d="M52 205C54 172 48 146 58 116" stroke="#21152c" stroke-width="10" stroke-linecap="round" fill="none"/>
    <path d="M56 136C40 126 32 112 18 108M58 118C68 98 84 92 96 80M56 156C72 146 80 150 92 138" stroke="#21152c" stroke-width="4.4" stroke-linecap="round" fill="none"/>
    ${[[18, 104, 13], [34, 112, 11], [96, 76, 14], [80, 90, 11], [92, 134, 12], [60, 100, 15], [44, 96, 10], [74, 72, 11], [64, 84, 9], [106, 92, 9]].map(([x, y, r], i) => {   // grappes de petites feuilles
      let g = `<circle cx="${x}" cy="${y}" r="${(r * .7).toFixed(1)}" fill="${['#7a3a1c', '#8a5a1a', '#7a2e14', '#8a4a1a'][i % 4]}" opacity=".85"/>`;
      for (let k = 0; k < 12; k++) { const a = k * 2.4 + i, d = r * (.25 + (k % 4) * .22); g += `<g transform="translate(${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}) rotate(${(a * 57) % 360 | 0})">${tsLeaf(TS_LEAF_C[(k + i) % TS_LEAF_C.length], 8).replace('<svg ', '<svg x="-4" y="-4.4" ')}</g>`; }
      return g; }).join('')}
    ${[0, 1, 2, 3, 4, 5].map(i => `<g class="ts-sf" style="animation-delay:-${(i * 1.9).toFixed(1)}s;--x:${[10, -14, 18, -6, 12, -18][i]}px"><g transform="translate(${[30, 86, 62, 46, 94, 72][i]} ${[110, 86, 104, 98, 132, 80][i]})">${tsLeaf(TS_LEAF_C[i], 7).replace('<svg ', '<svg x="-3.5" y="-3.5" ')}</g></g>`).join('')}</g>`;
  // village au loin, fenêtres qui s'allument
  const village = [[150, 132, 10, 9], [163, 129, 8, 12], [174, 133, 11, 8], [206, 128, 9, 11], [218, 131, 12, 8]].map(([x, y, w, h], i) => `<path d="M${x} ${y + h}v-${h}l${w / 2} -4l${w / 2} 4v${h}z" fill="#1f1734"/><rect x="${x + w / 2 - 1.2}" y="${y + 2}" width="2.4" height="2.6" class="ts-vw" style="animation-delay:-${(i * 1.7).toFixed(1)}s"/>`).join('');
  const fence = (() => {   // grille en fer forgé + lanterne
    let f = '<path d="M302 190h88M302 203h88" stroke="#1a1326" stroke-width="1.6"/>';
    for (let x = 306; x < 390; x += 6) f += `<path d="M${x} 210v-24l-1.8 3h3.6l-1.8-3" stroke="#1a1326" stroke-width="1.3" fill="#1a1326"/>`;
    return f + `<rect x="296" y="168" width="7" height="44" fill="#231a32"/><path d="M294 168h11l-5.5-6z" fill="#231a32"/>
      <path d="M303 172h9v4" stroke="#231a32" stroke-width="1.4" fill="none"/>
      <ellipse cx="312" cy="184" rx="18" ry="16" fill="url(#tsGlow)" class="ts-lan"/>
      <g transform="translate(312 176)"><path d="M-4 3h8l-1 10h-6z" fill="rgba(255,200,120,.75)" stroke="#231a32" stroke-width="1.2"/><path d="M-5 3h10l-5-4z" fill="#231a32"/><path d="M-4 13h8v1.6h-8z" fill="#231a32"/><g class="ts-fl"><path d="M0 6c1.2 1.5 1.5 2.6.8 3.5-.4.6-1.2.6-1.6 0-.7-.9-.4-2 .8-3.5z" fill="#fff2c0"/></g></g>`;
  })();
  const slots = [[112, 204], [136, 208], [160, 205], [186, 209], [212, 206], [238, 210], [262, 206], [100, 214], [148, 216], [198, 217], [226, 218], [252, 216], [124, 220], [176, 221]];
  const on = Math.min(14, 3 + lit), candles = slots.map(([x, y], i) => tsCandle(x, y, .9, i < on, i)).join('');
  const pools = slots.slice(0, on).map(([x, y]) => `<ellipse cx="${x}" cy="${y + 1}" rx="13" ry="4" fill="url(#tsPool)"/>`).join('');
  const ground = Array.from({ length: 22 }, (_, i) => `<g transform="translate(${(i * 17.7 + (i % 3) * 5) % 390 | 0} ${218 + (i * 7) % 11}) rotate(${i * 67 % 360})">${tsLeaf(TS_LEAF_C[i % TS_LEAF_C.length], 6).replace('<svg ', `<svg x="-3" y="-3" opacity="${(.55 + (i % 4) * .1).toFixed(2)}" `)}</g>`).join('');
  const ff = Array.from({ length: 9 }, (_, i) => `<circle cx="${[40, 90, 128, 170, 205, 250, 280, 330, 365][i]}" cy="${[160, 176, 150, 170, 150, 168, 150, 162, 176][i]}" r="1.3" class="ts-ff" style="animation-delay:-${(i * 1.3).toFixed(1)}s;animation-duration:${(5 + i % 4).toFixed(0)}s"/>`).join('');
  return `<div class="xscene tss" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice"><defs><radialGradient id="tsGlow"><stop offset="0" stop-color="#ffb35a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
      <radialGradient id="tsPool"><stop offset="0" stop-color="#ffb35a" stop-opacity=".45"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
      <linearGradient id="tsBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc06a" stop-opacity=".28"/><stop offset="1" stop-color="#ffc06a" stop-opacity="0"/></linearGradient>
      <linearGradient id="tsFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2650"/><stop offset="1" stop-color="#22183a"/></linearGradient>
      <linearGradient id="tsMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d40"/><stop offset="1" stop-color="#170f26"/></linearGradient></defs>
    <path d="M0 146Q50 128 110 138T230 130T390 124V230H0z" fill="url(#tsFar)" opacity=".9"/>
    ${cypress(118, 142, 30, '#1c1430')}${cypress(128, 141, 22, '#1c1430')}${cypress(246, 132, 26, '#1c1430')}${cypress(352, 130, 34, '#1c1430')}${cypress(364, 128, 24, '#1c1430')}
    ${village}
    <path d="M0 170Q90 146 190 162T390 146V230H0z" fill="url(#tsMid)"/>
    <path d="M0 170Q90 146 190 162T390 146" stroke="rgba(255,170,100,.18)" stroke-width="1.2" fill="none"/>
    ${chapel}${tree}${ff}
    <path d="M0 194Q100 176 200 190T390 184V230H0z" fill="#120c1e"/>
    <path d="M206 230C214 214 238 200 280 196" stroke="#1c1530" stroke-width="10" fill="none" stroke-linecap="round"/>
    ${fence}
    ${stone(130, 180, 1, -3)}${cross(166, 180, .8)}${stone(200, 184, .85, 4)}${stone(250, 182, .95, -2)}${cross(84, 186, .7)}
    ${pools}
    ${tsPot(116, 202, 1, 0)}${tsPot(146, 203, .85, 2)}${tsPot(184, 204, .9, 1)}${tsPot(236, 205, 1, 3)}${tsPot(266, 203, .8, 0)}${tsPot(26, 210, 1.1, 2)}${tsPot(348, 214, 1.1, 0)}${tsPot(372, 220, .9, 3)}${tsPot(64, 214, .85, 1)}
    ${candles}${ground}
    ${lit >= 14 ? [[70, 150, 0], [200, 120, 3], [330, 140, 6], [140, 90, 9]].map(([x, y, d], i) => `<g class="ts-sl" style="animation-delay:-${d}s"><g transform="translate(${x} ${y})">${tsLantern(14, i).replace('<svg ', '<svg x="-7" y="-10" ')}</g></g>`).join('') : ''}
    <g class="ts-fog"><ellipse class="tfl" cx="90" cy="214" rx="140" ry="14" fill="#e6d8ff" opacity=".1"/><ellipse class="tfr" cx="300" cy="220" rx="150" ry="14" fill="#ffe6cc" opacity=".08"/></g>
  </svg></div>`;
}

/* ---------- carte de l'accueil : allumer une bougie ---------- */
const TS_TH = [17, 21, 15, 19, 23, 16, 20, 18, 15, 22, 17, 19, 16, 21];
/** Grande bougie de la carte (hauteur variable, coulures de cire). */
function tsTaper(i, lit) {
  const h = TS_TH[i];
  return `<svg viewBox="-9 -38 18 40">${lit ? `<circle cx="0" cy="${-h - 6}" r="12" fill="url(#tsGlow)" class="ts-halo" style="animation-delay:-${(i * .37).toFixed(2)}s"/>` : ''}
    <rect x="-4.2" y="${-h}" width="8.4" height="${h}" rx="1.4" fill="url(#${lit ? 'tsWaxL' : 'tsWax'})"/>
    <path d="M-4.2 ${-h + 1}c0 ${2 + i % 3} 1.6 ${2 + i % 3} 1.6 0c.3 ${3 + i % 4} 1.8 ${3 + i % 4} 2 0c.4 ${1.5 + i % 2} 1.4 ${1.5 + i % 2} 1.6 0" fill="#fff6e6" opacity=".9"/>
    <ellipse cx="0" cy="${-h}" rx="4.2" ry="1.3" fill="${lit ? '#ffe6b0' : '#efe2cc'}"/><path d="M0 ${-h}v-2.4" stroke="#3a2a1a" stroke-width=".9" stroke-linecap="round"/>
    ${lit ? `<g transform="translate(0 ${(-h + 9.4).toFixed(1)}) scale(1.3)"><g class="ts-fl" style="animation-delay:-${(i * .23).toFixed(2)}s"><path d="M0 -13.6c1.8 2.2 2.2 3.6 1.2 5-.7.9-1.7.9-2.4 0-1-1.4-.6-2.8 1.2-5z" fill="#ffb347"/><path d="M0 -11.6c.8 1.2 1 2 .5 2.8-.3.4-.7.4-1 0-.5-.8-.3-1.6.5-2.8z" fill="#fff4c2"/></g></g>` : ''}</svg>`;
}
const TS_CDEFS = '<defs><radialGradient id="tsGlow"><stop offset="0" stop-color="#ffb35a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient><linearGradient id="tsWax" x1="0" x2="1"><stop offset="0" stop-color="#bfae96"/><stop offset=".45" stop-color="#f4ead8"/><stop offset="1" stop-color="#cdbba0"/></linearGradient><linearGradient id="tsWaxL" x1="0" x2="1"><stop offset="0" stop-color="#e0a76a"/><stop offset=".45" stop-color="#fff2dc"/><stop offset="1" stop-color="#eab57a"/></linearGradient></defs>';
/** Bouquet de chrysanthèmes pour les coins de la carte. */
function tsBouquet(k) {
  const f = k ? [[22, 40, 9, 1], [42, 30, 10, 0], [60, 44, 8, 3], [36, 52, 8, 2]] : [[22, 44, 8, 3], [40, 30, 10, 2], [58, 40, 9, 0], [44, 52, 8, 1]];
  return `<svg class="tsc-bq${k ? ' r' : ''}" viewBox="0 0 80 64" aria-hidden="true">
    ${[[10, 58, -40], [30, 60, -10], [52, 62, 20], [70, 56, 50], [18, 48, -70], [66, 46, 70]].map(([x, y, r], i) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="4" transform="rotate(${r} ${x} ${y})" fill="${i % 2 ? '#2f5a2a' : '#3d6e34'}"/>`).join('')}
    ${f.map(([x, y, r, c]) => tsChrys(x, y, r, ...TS_FLOW[c])).join('')}
    ${[[8, 36, 30], [72, 30, -20]].map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})">${tsLeaf(TS_LEAF_C[i + 1], 12).replace('<svg ', '<svg x="-6" y="-6" ')}</g>`).join('')}</svg>`;
}
const TS_LINES = ['Une bougie pour ceux qui t\'ont appris à ne rien lâcher.', 'Ceux qu\'on aime nous accompagnent à chaque séance.', 'Prends soin de ton corps : il porte aussi tes souvenirs.', 'Une pensée pour ceux qui t\'ont fait aimer le sport.', 'Les feuilles tombent, toi tu restes debout.'];
function tsCard() {
  if (!tsIsOn() && !(document.documentElement.dataset.theme === 'memoire' && mdNow() >= 1101 && mdNow() <= 1114)) return '';
  const st = tsState(), n = st.d.length, today = DEMO ? false : st.d.includes(todayISO()), d = new Date();
  const nov1 = d.getMonth() === 10 && d.getDate() === 1;
  const row = Array.from({ length: 14 }, (_, i) => `<span class="tsc-c${i < n ? ' lit' : ''}${i === n ? ' next' : ''}">${tsTaper(i, i < n)}${i === 0 || i === 6 ? `<b class="tsc-ms${i < n ? ' ok' : ''}">${i < n ? '✓' : '🎁'}</b>` : ''}</span>`).join('');
  const hint = n === 0 ? 'Ta 1re bougie débloque un objet. La 7e, un autre. Et si tu allumes les 14… surprise.' : n < 7 ? `Encore ${7 - n} bougie${7 - n > 1 ? 's' : ''} pour un nouvel objet.` : n < 14 ? `Tes deux objets sont débloqués. Encore ${14 - n} bougie${14 - n > 1 ? 's' : ''} : il se passera quelque chose à la 14e…` : 'Quatorze bougies veillent. Merci d\'être revenu chaque jour.';
  return `<div class="card ts-card${n >= 14 ? ' full' : ''}"><svg class="tsc-svg" width="0" height="0" style="position:absolute" aria-hidden="true">${TS_CDEFS}</svg>
    <svg class="tsc-arch" viewBox="0 0 120 150" aria-hidden="true"><path d="M8 150V60C8 26 34 6 60 2c26 4 52 24 52 58v90" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M20 150V62C20 36 40 20 60 16c20 4 40 20 40 46v88" fill="none" stroke="currentColor" stroke-width="1" opacity=".6"/><circle cx="60" cy="52" r="16" fill="none" stroke="currentColor" stroke-width="1.4"/>${Array.from({ length: 8 }, (_, i) => `<path d="M60 52l${(Math.cos(i * Math.PI / 4) * 16).toFixed(1)} ${(Math.sin(i * Math.PI / 4) * 16).toFixed(1)}" stroke="currentColor" stroke-width=".8"/>`).join('')}</svg>
    ${tsBouquet(0)}${tsBouquet(1)}${Array.from({ length: 6 }, (_, i) => `<i class="tsc-mote" style="left:${12 + i * 15}%;animation-delay:-${(i * 1.4).toFixed(1)}s;animation-duration:${(7 + i % 3 * 2)}s"></i>`).join('')}
    <div class="tsc-k">${nov1 ? 'Aujourd\'hui' : 'Saison des chrysanthèmes'}</div><div class="tsc-big">${nov1 ? 'C\'est la Toussaint' : 'Toussaint'}</div>
    <p>${TS_LINES[d.getDate() % TS_LINES.length]}</p>
    <div class="tsc-row">${row}</div>
    <small class="muted tsc-h">${hint}</small>
    ${n >= 14 ? '<button class="btn small tsc-vl" data-action="ts-veillee">🏮 Revoir la grande veillée</button>' : today ? '<div class="tsc-done">✨ Ta bougie brille aujourd\'hui. Reviens demain en allumer une autre.</div>' : '<button class="btn small" data-action="ts-light">🕯️ Allumer une bougie</button>'}</div>`;
}
Object.assign(actions, {
  'ts-light'(d, btn) {
    const st = tsState(); if (tsLitToday() || st.d.length >= 14) return;
    if (typeof haptic === 'function') haptic();
    const slot = document.querySelector('.tsc-c.next'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    st.d.push(DEMO ? 'demo-' + st.d.length : todayISO()); if (!DEMO) save();
    const n = st.d.length, it = (n === 1 || n === 7) && typeof invGive === 'function' ? invGive('toussaint') : n === 14 && typeof invGive === 'function' ? invGive('veillee') : null;
    if (btn) btn.disabled = true;
    if (slot && !calm) {
      slot.innerHTML = tsTaper(n - 1, true) + '<i class="tsc-match"></i>';
      slot.classList.add('lighting');
      const r = slot.getBoundingClientRect(), orb = document.createElement('i'); orb.className = 'ts-orb'; orb.setAttribute('aria-hidden', 'true');
      orb.style.cssText = `left:${(r.left + r.width / 2).toFixed(0)}px;top:${(r.top + 2).toFixed(0)}px`;
      setTimeout(() => { document.body.appendChild(orb); setTimeout(() => orb.remove(), 3200); }, 700);
    }
    if (typeof bell === 'function' && typeof actx !== 'undefined' && state.settings.fxSound !== false) { try { if (typeof unlockAudio === 'function') unlockAudio(); if (actx) { bell(784, .55, 1.6, .12); bell(1175, .85, 1.4, .07); } } catch (e) { /* audio */ } }
    if (n === 14) { setTimeout(() => { render(); tsVeillee(it); }, calm ? 0 : 1700); return; }
    setTimeout(() => { render(); if (it && typeof invUnlockFx === 'function') setTimeout(() => invUnlockFx(it), 500); else toast(n >= 14 ? 'Quatorze bougies. Elles veillent toutes.' : 'Ta bougie est allumée 🕯️', 2600); }, calm ? 0 : 1700);
  },
});

/* ---------- la grande veillée : quand les 14 bougies sont allumées ---------- */
function tsVeillee(it) {
  document.querySelector('.ts-vl')?.remove();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div'); el.className = 'ts-vl'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'La grande veillée');
  let h = '<div class="ts-vl-sky"></div>';
  if (!calm) for (let i = 0; i < 34; i++) h += `<span class="ts-vl-l" style="left:${tsR(2, 92).toFixed(1)}%;--dx:${tsR(-60, 60).toFixed(0)}px;--s:${tsR(.6, 1.4).toFixed(2)};animation-duration:${tsR(9, 15).toFixed(1)}s;animation-delay:${(i < 6 ? i * .25 : tsR(0, 7)).toFixed(2)}s">${tsLantern(26, i)}</span>`;
  h += `<div class="ts-vl-txt"><div class="ts-vl-row">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:${(.6 + i * .12).toFixed(2)}s">${tsCandle(0, 0, 1, true, i).replace(/^/, '<svg viewBox="-6 -15 12 16">') + '</svg>'}</i>`).join('')}</div>
    <small>Quatorze bougies</small><b>La grande veillée</b><p>Toutes tes bougies brillent. Les lanternes montent pour celles et ceux qu'on aime.</p><button class="btn" data-action="ts-vl-close">${it ? 'Voir mon cadeau' : 'Fermer'}</button></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">${TS_DEFS}</svg>`;
  el.innerHTML = h; el._it = it; document.body.appendChild(el);
  if (typeof hapticPattern === 'function') hapticPattern('pr');
  if (typeof bell === 'function' && typeof actx !== 'undefined' && state.settings.fxSound !== false) { try { if (typeof unlockAudio === 'function') unlockAudio(); if (actx) [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => bell(f, .3 + i * .42, 2.2, .09)); } catch (e) { /* audio */ } }
}
Object.assign(actions, {
  'ts-veillee'() { tsVeillee(null); },
  'ts-vl-close'() { const el = document.querySelector('.ts-vl'); if (!el) return; const it = el._it; el.classList.add('out'); setTimeout(() => el.remove(), 600); if (it && typeof invUnlockFx === 'function') setTimeout(() => invUnlockFx(it), 500); },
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
