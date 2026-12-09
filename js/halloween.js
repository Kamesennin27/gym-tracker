/* ==========================================================================
   Thème Halloween — décor complet (uniquement avec data-theme="halloween")
   Nuit violette avec pleine lune, brume et chauves-souris, guirlande de
   citrouilles, toiles et araignée sur la carte du jour, sorcière qui passe
   sur son balai, cimetière et maison hantée en bas des pages, carte
   « Halloween dans N jours » avec « Un bonbon ou un sort ? ».
   ========================================================================== */
let hwWitchTimer = 0;
const hwIsOn = () => document.documentElement.dataset.theme === 'halloween';
const hwStill = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- petits dessins ---------- */
function hwPumpkin(w = 30, lit = true) {
  return `<svg viewBox="0 0 30 30" width="${w}" height="${w}"><path d="M15 6c.4-3 2.4-4.6 5-4" stroke="#3f6b2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="9" cy="18" rx="7.6" ry="10" fill="#d9561a"/><ellipse cx="21" cy="18" rx="7.6" ry="10" fill="#d9561a"/><ellipse cx="15" cy="18" rx="7.2" ry="10.6" fill="#ff7a1a"/>
    <path d="M11 9q-2 9 0 18M19 9q2 9 0 18" stroke="#c24a12" stroke-width=".9" fill="none" opacity=".7"/>
    ${lit ? `<g class="hw-face" fill="#ffd45a"><path d="M8.3 16.2L10.8 12l2.5 4.2zM16.7 16.2L19.2 12l2.5 4.2z"/><path d="M8 20.4q7 6.4 14 0l-1.6 3-1.7-1.3-1.7 1.9-1.6-1.7-1.6 1.7-1.7-1.9-1.7 1.3z"/></g>` : ''}</svg>`;
}
function hwGhost(w = 26) {
  return `<svg viewBox="0 0 26 30" width="${w}" height="${(w * 30 / 26).toFixed(1)}"><path d="M2 28V12a11 11 0 0 1 22 0v16l-3.6-3-3.7 3-3.7-3-3.7 3-3.6-3z" fill="#f4f1ff"/><path d="M2 28V12a11 11 0 0 1 4-8.5" stroke="#d6d0f0" stroke-width="1.2" fill="none"/>
    <ellipse cx="9.4" cy="12.5" rx="2" ry="2.8" fill="#1d1030"/><ellipse cx="16.6" cy="12.5" rx="2" ry="2.8" fill="#1d1030"/><ellipse cx="13" cy="19" rx="2" ry="2.6" fill="#1d1030"/>
    <ellipse cx="6.5" cy="16" rx="1.6" ry="1" fill="#ffb3d1" opacity=".6"/><ellipse cx="19.5" cy="16" rx="1.6" ry="1" fill="#ffb3d1" opacity=".6"/></svg>`;
}
const HW_BAT_L = [[18, 4.6], [16.7, 5], [15.7, 2.4], [15, 5.4], [12, 4.2], [7, 4], [1, 6.6], [3.6, 7.8], [5, 10.4], [7.6, 8.8], [10.4, 9.4], [12.4, 10.6], [13.8, 8.8], [15.8, 9.8], [18, 13.4]];
const HW_BAT_D = 'M' + HW_BAT_L.concat(HW_BAT_L.slice(0, -1).reverse().map(([x, y]) => [36 - x, y])).map(p => p.join(' ')).join('L') + 'Z';
function hwBat(w = 36, c = '#1a0d24', eyes = true) {
  return `<svg viewBox="0 0 36 15" width="${w}" height="${(w * 15 / 36).toFixed(1)}"><path d="${HW_BAT_D}" fill="${c}" stroke="${c}" stroke-width=".8" stroke-linejoin="round"/>${eyes ? '<circle cx="17" cy="7" r=".7" fill="#ffd45a"/><circle cx="19" cy="7" r=".7" fill="#ffd45a"/>' : ''}</svg>`;
}
function hwOrnSVG(k) {
  if (k === 'pumpkin') return hwPumpkin(30);
  if (k === 'ghost') return hwGhost(26);
  if (k === 'bat') return `<div class="hw-flap">${hwBat(36, '#241235')}</div>`;
  if (k === 'candy') return `<svg viewBox="0 0 34 16"><path d="M9 8L1 2v12zM25 8l8-6v12z" fill="#b388ff"/><circle cx="17" cy="8" r="7.6" fill="#ff7a1a"/><path d="M11 4q6 4 12 0M10.5 9q6.5 4 13 0" stroke="#fff3e0" stroke-width="1.6" fill="none"/><circle cx="14" cy="5" r="1.6" fill="#fff" opacity=".45"/></svg>`;
  if (k === 'hat') return `<svg viewBox="0 0 32 30"><path d="M14 2q4 1 6 8l4 12H8l5-12q-1-4 1-8z" fill="#2a1540"/><path d="M9.5 18h13.6l1 3H8.5z" fill="#ff7a1a"/><rect x="14.5" y="17.6" width="3.6" height="3.8" rx=".6" fill="none" stroke="#ffd45a" stroke-width="1"/><ellipse cx="16" cy="24" rx="15" ry="3.6" fill="#2a1540"/><path d="M14 2q-3 0-5 3" stroke="#2a1540" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  if (k === 'moon') return `<svg viewBox="0 0 28 28"><path d="M19 2a12 12 0 1 0 7 20A10 10 0 0 1 19 2z" fill="#ffd45a"/><circle cx="10" cy="11" r="1.6" fill="#e0a92e"/><circle cx="13" cy="19" r="2.2" fill="#e0a92e"/></svg>`;
  return '';
}
const HW_ORNS = [['pumpkin', 9, 8, 26], ['ghost', 21, 22, 22], ['candy', 33, 6, 24], ['bat', 60, 18, 32], ['hat', 73, 4, 24], ['moon', 84, 20, 20], ['pumpkin', 93, 10, 20]];
function hwHang() {
  return `<div class="orns hw" aria-hidden="true">${HW_ORNS.map(([k, x, l, z], i) =>
    `<span class="orn hwo-${k}" style="left:${x}%;--l:${l}px;--z:${z}px;--t:-${(i * .7).toFixed(1)}s;--a:${(2.4 + (i % 3) * .6).toFixed(1)}s">${hwOrnSVG(k)}</span>`).join('')}</div>`;
}

/* ---------- guirlande de citrouilles ---------- */
function hwGarland(n, cls = '') {
  const seg = 100 / n; let d = 'M0 2', el = '';
  for (let i = 0; i < n; i++) {
    const x0 = i * seg, xm = x0 + seg / 2, x1 = x0 + seg;
    d += ` Q${xm.toFixed(2)} 16 ${x1.toFixed(2)} 2`;
    [0.3, 0.7].forEach((t, j) => {
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xm + t * t * x1, y = 2 * (1 - t) * t * 14 + 2;
      const k = (i * 2 + j) % 4;
      el += `<i class="hg hg${k}" style="left:${x.toFixed(2)}%;top:${y.toFixed(1)}px;--d:-${((i * 2 + j) * .31).toFixed(2)}s">${k === 1 ? hwGhost(11) : k === 3 ? hwBat(18, '#1a0d24', false) : hwPumpkin(13)}</i>`;
    });
  }
  return `<div class="hwg ${cls}" aria-hidden="true"><svg viewBox="0 0 100 18" preserveAspectRatio="none"><path d="${d}"/></svg>${el}</div>`;
}

/* ---------- toile et araignée de la carte du jour ---------- */
function hwWeb() {
  let w = '';
  const R = [10, 20, 31, 43];
  const A = [0, 18, 36, 54, 72, 90].map(a => a * Math.PI / 180);
  A.forEach(a => { w += `<path d="M0 0L${(Math.cos(a) * 56).toFixed(1)} ${(Math.sin(a) * 56).toFixed(1)}"/>`; });
  R.forEach(r => { let p = ''; A.forEach((a, i) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; p += i ? ` Q${(Math.cos(a - .16) * r * .86).toFixed(1)} ${(Math.sin(a - .16) * r * .86).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`; }); w += `<path d="${p}"/>`; });
  const spider = `<svg viewBox="0 0 24 22" width="20" height="18"><g stroke="#1a0d24" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M9 9L3 5 1 9M9 11L2 11 0 15M9 13L3 16 2 21M15 9l6-4 2 4M15 11l7 0 2 4M15 13l6 3 1 5"/></g><ellipse cx="12" cy="13" rx="4.6" ry="5.4" fill="#1a0d24"/><circle cx="12" cy="7" r="3.2" fill="#1a0d24"/><circle cx="10.8" cy="6.6" r=".8" fill="#ff7a1a"/><circle cx="13.2" cy="6.6" r=".8" fill="#ff7a1a"/></svg>`;
  return `<div class="hw-web" aria-hidden="true"><svg viewBox="0 0 56 56">${w}</svg></div><div class="hw-spider" aria-hidden="true"><i></i>${spider}</div>`;
}

/* ---------- cimetière et maison hantée en bas des pages ---------- */
function hwScene() {
  const stone = (x, y, s, t) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-11 22V0a11 11 0 0 1 22 0v22z" fill="#3b3350"/><path d="M-11 22V0a11 11 0 0 1 11-11" stroke="#544a6e" stroke-width="1.4" fill="none"/>${t ? `<text x="0" y="6" text-anchor="middle" font-size="7" font-weight="800" fill="#20192e" font-family="system-ui">${t}</text>` : '<path d="M0 -4v14M-4 1h8" stroke="#20192e" stroke-width="1.8"/>'}</g>`;
  const cross = (x, y) => `<path d="M${x} ${y}v26M${x - 6} ${y + 7}h12" stroke="#3b3350" stroke-width="3.6" stroke-linecap="round"/>`;
  const fence = Array.from({ length: 14 }, (_, i) => { const x = 150 + i * 9; return `<path d="M${x} 196v-22l2-4 2 4v22" fill="#120a1a"/>`; }).join('') + '<path d="M148 180h128M148 190h128" stroke="#120a1a" stroke-width="2"/>';
  const win = (x, y, w, h, i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="hw-win" style="animation-delay:-${(i * .7).toFixed(1)}s"/>`;
  const house = `<g transform="translate(300 52)">
    <path d="M-34 150V62l34-28 34 28v88z" fill="#1d1130"/><path d="M-40 66L0 30l40 36" stroke="#120a1a" stroke-width="6" fill="none" stroke-linejoin="round"/>
    <path d="M14 66V14h18v52z" fill="#1a0f2b"/><path d="M10 16L23 -8 36 16z" fill="#120a1a"/><path d="M23 -8v-8" stroke="#120a1a" stroke-width="1.6"/>
    ${win(18, 24, 10, 12, 0)}${win(-24, 74, 12, 14, 1)}${win(8, 74, 12, 14, 2)}${win(-24, 104, 12, 14, 3)}${win(8, 104, 12, 14, 4)}
    <path d="M-6 150v-24a6 6 0 0 1 12 0v24z" fill="#ff9a3a" class="hw-door"/><circle cx="-12" cy="81" r="0" />
    <path d="M-30 150l-6 10M30 150l8 10" stroke="#1d1130" stroke-width="5"/></g>`;
  const tree = `<g stroke="#140a1e" stroke-linecap="round" fill="none">
    <path d="M44 205C46 170 40 140 50 110" stroke-width="11"/><path d="M48 130C30 120 22 104 8 100M50 112C60 90 78 84 92 70M48 150C66 140 76 146 88 132M8 100C4 90 6 82 0 74M92 70C98 62 96 52 104 46M30 108C24 96 28 88 22 80M70 88C66 76 72 70 70 60" stroke-width="4.5"/>
    <path d="M88 132C94 124 102 124 106 116M0 74l-6-4M104 46l6-6M22 80l-6-4M70 60l2-8" stroke-width="2.4"/></g>
    <path d="M92 70l0 18" stroke="#c9c2dd" stroke-width=".6"/><g class="hw-swing" style="transform-origin:92px 70px">${'<g transform="translate(84 86)">' + hwGhost(16) + '</g>'}</g>`;
  const jack = (x, y, w, i) => `<g transform="translate(${x} ${y})" class="hw-jack" style="animation-delay:-${i * .4}s">${hwPumpkin(w)}</g>`;
  return `<div class="xscene hws" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">
    <defs><radialGradient id="hwGlow"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient></defs>
    ${[[250, 40], [276, 30], [330, 20]].map(([x, y], i) => `<g class="hw-sbat" style="animation-delay:-${i * 1.3}s" transform="translate(${x} ${y})">${hwBat(18, '#140a1e', false)}</g>`).join('')}
    <path d="M0 176Q80 150 170 168T390 150V230H0z" fill="#1a0f28"/>
    ${house}${tree}
    <path d="M0 196Q100 178 200 192T390 186V230H0z" fill="#120a1a"/>
    ${fence}
    ${stone(120, 176, 1, 'RIP')}${stone(196, 182, .8, '')}${cross(232, 170)}${stone(262, 184, .9, 'RIP')}${cross(98, 178)}
    <g class="hw-rise"><g transform="translate(186 150)">${hwGhost(22)}</g></g>
    <ellipse cx="40" cy="212" rx="34" ry="12" fill="url(#hwGlow)" class="hw-halo"/><ellipse cx="346" cy="214" rx="30" ry="11" fill="url(#hwGlow)" class="hw-halo"/>
    ${jack(24, 196, 30, 0)}${jack(52, 204, 22, 1)}${jack(330, 198, 30, 2)}${jack(146, 206, 18, 3)}
    <g class="hw-fog"><ellipse cx="80" cy="214" rx="120" ry="14" fill="#cbb8ff" opacity=".12"/><ellipse cx="300" cy="220" rx="140" ry="14" fill="#cbb8ff" opacity=".1"/></g>
    <g class="hw-fog f2"><ellipse cx="200" cy="224" rx="160" ry="12" fill="#e6dcff" opacity=".09"/></g>
  </svg></div>`;
}

/* ---------- ciel : pleine lune, brume, chauves-souris ---------- */
function hwSky(on) {
  let sky = document.querySelector('.hwsky');
  if (!on) { if (sky) sky.remove(); return; }
  if (sky || !document.body) return;
  sky = document.createElement('div'); sky.className = 'hwsky'; sky.setAttribute('aria-hidden', 'true');
  let h = '<div class="hw-moon"><i></i></div><div class="hw-mist"></div><div class="hw-mist m2"></div><div class="hw-flash"></div>';
  for (let i = 0; i < 36; i++) h += `<b style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 60).toFixed(1)}%;--s:${(1 + Math.random() * 1.6).toFixed(1)}px;animation-delay:-${(Math.random() * 4).toFixed(1)}s"></b>`;
  for (let i = 0; i < 5; i++) h += `<span class="hw-fly" style="--y:${(12 + i * 9 + Math.random() * 6).toFixed(0)}vh;--dur:${(16 + i * 5).toFixed(0)}s;animation-delay:-${(i * 4.3).toFixed(1)}s;scale:${(.5 + Math.random() * .5).toFixed(2)}"><span class="hw-flap">${hwBat(30, '#1d0f2c', false)}</span></span>`;
  ['#ff7a1a', '#9b5cff', '#3ddc84', '#ff7a1a', '#b388ff'].forEach((c, i) => { h += `<u style="--c:${c};left:${(i * 20 + Math.random() * 10).toFixed(0)}%;top:${(20 + Math.random() * 70).toFixed(0)}%;--z:${(90 + Math.random() * 110).toFixed(0)}px;animation-delay:-${(i * 2.7).toFixed(1)}s"></u>`; });
  sky.innerHTML = h; document.body.prepend(sky);
}

/* ---------- sorcière sur son balai ---------- */
const HW_WITCH = `<svg viewBox="0 0 124 70" width="124" height="70">
  <path d="M10 50L106 38" stroke="#4a2d16" stroke-width="3" stroke-linecap="round"/>
  <path d="M2 41L21 46l2 6L4 60z" fill="#b8842e"/><path d="M3 44l18 3M3 51l19 0M5 57l17-5" stroke="#6b4618" stroke-width="1"/><path d="M20 45l3 8" stroke="#ff7a1a" stroke-width="2"/>
  <g fill="#140a1e"><path d="M30 50Q38 42 50 44L44 52z" class="hw-cape"/><path d="M44 47Q48 26 62 22L72 28Q68 38 74 45z"/>
  <circle cx="68" cy="20" r="5.4"/><path d="M57 16L85 13.6 80 17z"/><path d="M63 15L68 0Q72 7 78 14z"/>
  <path d="M63 19Q57 24 59 31M64 21Q60 27 61 33" stroke="#140a1e" stroke-width="1.6" fill="none"/>
  <path d="M72 29L88 37" stroke="#140a1e" stroke-width="3.6" stroke-linecap="round"/><path d="M62 45L66 55H74" stroke="#140a1e" stroke-width="3" fill="none" stroke-linejoin="round"/>
  <path d="M73 21l3 1.6-3 .6z"/></g>
  <path d="M64.4 13.4l10.6-.9.6 2-11 .9z" fill="#ff7a1a"/>
  <g class="hw-cat" fill="#140a1e"><ellipse cx="96" cy="35" rx="5" ry="3.4"/><circle cx="101" cy="31" r="2.8"/><path d="M99.4 29.4l.4-3 1.6 2zM101.6 29l1.4-2.6.6 3z"/><path d="M91 35q-4-1-5-6" stroke="#140a1e" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="102" cy="31" r=".6" fill="#3ddc84"/></g>
</svg>`;
function hwWitch() {
  clearTimeout(hwWitchTimer);
  if (!hwIsOn() || hwStill()) { const e = document.querySelector('.hwwitch'); if (e) e.remove(); return; }
  if (document.hidden) { hwWitchTimer = setTimeout(hwWitch, 8000); return; }
  let el = document.querySelector('.hwwitch');
  if (!el) {
    el = document.createElement('button'); el.className = 'hwwitch'; el.setAttribute('aria-label', 'Sorcière sur son balai');
    el.innerHTML = `<div class="hww-in">${HW_WITCH}</div>`;
    el.onclick = () => { haptic(); hwTreat(true); };
    el.addEventListener('animationend', e => { if (e.target === el) el.classList.remove('fly'); });
    document.body.appendChild(el);
  }
  el.style.setProperty('--y', (70 + Math.random() * 120).toFixed(0) + 'px');
  hwWitch.n = (hwWitch.n || 0) + 1;
  el.classList.toggle('far', hwWitch.n > 1);
  el.classList.remove('fly'); void el.offsetWidth; el.classList.add('fly');
  hwWitchTimer = setTimeout(hwWitch, 45000 + Math.random() * 30000);
}

/* ---------- branchement sur le thème ---------- */
function hwDeco() {
  const on = hwIsOn();
  const bar = document.querySelector('.topbar');
  let top = bar && bar.querySelector('.hwg-top');
  if (!on) { if (top) top.remove(); hwSky(false); clearTimeout(hwWitchTimer); document.querySelectorAll('.hwwitch, .hw-swarm').forEach(e => e.remove()); return; }
  if (bar && !top) bar.insertAdjacentHTML('beforeend', hwGarland(Math.max(5, Math.round(innerWidth / 72)), 'hwg-top'));
  hwSky(true);
  clearTimeout(hwWitchTimer); hwWitchTimer = setTimeout(hwWitch, hwWitch.n ? 30000 : 3500);
}

/* ---------- carte de l'accueil : Halloween dans N jours / Joyeux Halloween ---------- */
function hwCard() {
  if (!hwIsOn()) return '';
  const d = new Date(), y = d.getMonth() > 9 || (d.getMonth() === 9 && d.getDate() > 31) ? d.getFullYear() + 1 : d.getFullYear();
  const days = Math.round((new Date(y, 9, 31) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const head = days === 0 ? `<div class="hwc-k">🎃 C'est ce soir</div><div class="hwc-big">Joyeux Halloween !</div>`
    : `<div class="hwc-k">🕯️ Halloween dans</div><div class="hwc-n"><b>${days}</b><span>${days > 1 ? 'nuits' : 'nuit'}</span></div>`;
  return `<div class="card hw-card">${hwGarland(5, 'hwg-card')}${head}
    <p>${days === 0 ? 'Les citrouilles sont allumées. Une séance terrifiante t\'attend 💀' : 'Les fantômes s\'entraînent aussi. Ne les laisse pas soulever plus lourd que toi 👻'}</p>
    <button class="btn small" data-action="hw-treat">🍬 Un bonbon ou un sort ?</button></div>`;
}
const HW_TREATS = ['Bonbon ! Ta prochaine série sera la plus légère de ta vie… dans ta tête 🍬', 'Bonbon ! Repos bien mérité ce soir, tu as été sage 🍭', 'Bonbon ! Une barre de chocolat… de 20 kg. Bon appétit 🍫', 'Bonbon ! Ta récup est boostée par la magie des citrouilles 🎃'];
const HW_SPELLS = ['Sort ! 10 squats de sorcière avant ta prochaine séance 🧙', 'Sort ! Ta prochaine série d\'échauffement sera hantée 👻', 'Sort ! Les chauves-souris ont caché tes disques de 20 🦇', 'Sort ! Tu entendras « encore une rep » toute la nuit 💀'];
function hwTreat(fromWitch) {
  const treat = Math.random() < .5;
  if (treat) { if (typeof confetti === 'function') confetti(); toast((fromWitch ? '🧙 Abracadabra… ' : '') + HW_TREATS[Math.random() * HW_TREATS.length | 0], 3600); return; }
  toast((fromWitch ? '🧙 Hé hé hé… ' : '') + HW_SPELLS[Math.random() * HW_SPELLS.length | 0], 3600);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fl = document.querySelector('.hw-flash'); if (fl) { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); }
  const sw = document.createElement('div'); sw.className = 'hw-swarm'; sw.setAttribute('aria-hidden', 'true');
  sw.innerHTML = Array.from({ length: 14 }, (_, i) => `<span class="hw-sw" style="--y:${(10 + Math.random() * 70).toFixed(0)}vh;--dy:${(-30 + Math.random() * 60).toFixed(0)}vh;animation-delay:${(i * .08).toFixed(2)}s;scale:${(.6 + Math.random() * .9).toFixed(2)}"><span class="hw-flap">${hwBat(40, '#2a1540', true)}</span></span>`).join('');
  document.body.appendChild(sw); setTimeout(() => sw.remove(), 3200);
  if (typeof PR_SOUNDS !== 'undefined' && typeof unlockAudio === 'function' && state.settings.fxSound !== false) { try { unlockAudio(); PR_SOUNDS.halloween(); } catch (e) { /* audio indisponible */ } }
}
Object.assign(actions, { 'hw-treat'() { haptic(); hwTreat(false); } });
hwDeco();
