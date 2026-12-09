/* ==========================================================================
   Thème Halloween — décor complet (uniquement avec data-theme="halloween")
   Tout est dessiné à la main en SVG (aucun emoji) :
   - ciel : lune de sang, nuages qui passent devant, chauves-souris aux ailes
     articulées, yeux qui s'ouvrent dans le noir, éclairs, apparitions de spectres,
     coupures de courant (la lumière vacille) ;
   - sang qui coule sous la barre du haut, gouttes qui tombent ;
   - carte du jour : toiles d'araignée dans les coins, araignée qui descend,
     lanterne, crâne, citrouille, chauve-souris endormie ;
   - bas des pages : maison hantée (une silhouette passe à la fenêtre), arbre mort
     avec une chouette, cimetière, main de squelette qui sort de terre, spectre,
     yeux dans les buissons, brume ;
   - accueil : « Halloween dans N nuits » qui grésille et dégouline, « Un bonbon
     ou un sort ? » (pluie de bonbons ou malédiction : noir total, yeux rouges,
     éclair et nuée de chauves-souris).
   ========================================================================== */
let hwWitchTimer = 0, hwScareTimer = 0;
const hwIsOn = () => document.documentElement.dataset.theme === 'halloween';
const hwStill = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const hwBusy = () => document.hidden || !!state.active;
const hwR = (a, b) => a + Math.random() * (b - a);
/** Le soir d'Halloween (31 octobre dès 17 h) : lune géante rouge sang. */
const hwNight31 = () => { const d = new Date(); try { if (DEMO && ui.demo31) return true; } catch (e) { /* app pas encore chargée */ } return d.getMonth() === 9 && d.getDate() === 31 && d.getHours() >= 17; };

/* ---------- chauve-souris (ailes articulées qui battent vraiment) ---------- */
const HW_WING = 'M29 11C24 5.6 15.6 3.6 6 5.6 3.2 6.2 1.2 7.8 0 10.2c2.8-.2 4.4.9 5 3.4 1.8-1.5 4.3-1.6 6-.1 1.4-1.8 4-2 5.6.2 1.6-1.6 4.4-1.4 6 .8 2-1.4 4.4-1 6.4 2.2z';
const HW_BONES = 'M28.6 11.4L6.4 6.2M28.6 12.4L11 13.4M28.6 13.4L16.6 13.6M28.6 14.4L22.6 15.2';
function hwBat(w = 48, c = '#1b0d26', eyes = true, flap = true) {
  const wing = `<g class="bw"><path d="${HW_WING}"/><path d="${HW_BONES}" stroke="rgba(255,255,255,.1)" stroke-width=".7" fill="none"/></g>`;
  return `<svg class="hbat${flap ? ' fl' : ''}" viewBox="0 0 64 30" width="${w}" height="${(w * 30 / 64).toFixed(1)}"><g fill="${c}">
    ${wing}<g transform="translate(64 0) scale(-1 1)">${wing}</g>
    <path d="M29.8 6.4L28.6 1 31.6 4.6zM34.2 6.4L35.4 1 32.4 4.6z"/><circle cx="32" cy="8" r="3.4"/><ellipse cx="32" cy="15.6" rx="3.7" ry="7.2"/>
    <path d="M30.6 22.4l-1.2 3.2M33.4 22.4l1.2 3.2" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/></g>
    ${eyes ? '<circle cx="30.7" cy="7.8" r=".8" fill="#ff3030"/><circle cx="33.3" cy="7.8" r=".8" fill="#ff3030"/>' : ''}</svg>`;
}
/** Chauve-souris endormie, suspendue la tête en bas, ailes repliées. */
function hwSleepBat() {
  return `<svg viewBox="0 0 24 40" width="22"><g fill="#1b0d26"><path d="M9 1v5M15 1v5" stroke="#1b0d26" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M12 5c-6 0-8.6 6-8.4 13 .2 6 2.2 11 5 13.4L12 30l3.4 1.4c2.8-2.4 4.8-7.4 5-13.4C20.6 11 18 5 12 5z"/>
    <path d="M4 12c-2 4-2 10 0 14M20 12c2 4 2 10 0 14" stroke="#2c1840" stroke-width="1" fill="none"/>
    <circle cx="12" cy="33.6" r="3.4"/><path d="M9.6 36l-1.2 3.6 2.4-2.2zM14.4 36l1.2 3.6-2.4-2.2z"/></g>
    <g class="hw-peek"><circle cx="10.8" cy="33.4" r=".75" fill="#ff3030"/><circle cx="13.2" cy="33.4" r=".75" fill="#ff3030"/></g></svg>`;
}

/* ---------- citrouille sculptée (visage menaçant) ---------- */
function hwPumpkin(w = 30) {
  return `<svg viewBox="0 0 30 30" width="${w}" height="${w}"><path d="M15 6.4c.2-3 2-4.8 4.8-4.4" stroke="#2f4f1f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="9" cy="18" rx="7.6" ry="10" fill="#b8460f"/><ellipse cx="21" cy="18" rx="7.6" ry="10" fill="#b8460f"/><ellipse cx="15" cy="18" rx="7.2" ry="10.6" fill="#e8641a"/>
    <path d="M11 9q-2 9 0 18M19 9q2 9 0 18" stroke="#8f330a" stroke-width=".9" fill="none" opacity=".8"/>
    <g class="hw-face" fill="#ffcf4a"><path d="M7.4 15.8l4.8-3.4.6 4.8zM22.6 15.8l-4.8-3.4-.6 4.8zM15 17l-1.6 2.4h3.2z"/>
    <path d="M6.4 20.4c2.6 5.4 14.6 5.4 17.2 0l-2.3 1.2-.6 2.2-1.9-1.6-1.4 2.6-1.4-2.4-1.4 2.4-1.4-2.6-1.9 1.6-.6-2.2z"/></g></svg>`;
}
function hwSkull() {
  return `<svg viewBox="0 0 30 34" width="26"><path d="M15 2C7.6 2 3 7.6 3 14.4c0 4 1.6 6.6 4 8.2V27c0 1.2 1 2 2 2h12c1 0 2-.8 2-2v-4.4c2.4-1.6 4-4.2 4-8.2C27 7.6 22.4 2 15 2z" fill="#e7dfcb"/>
    <path d="M6 9c2-3 5-4.6 8-5" stroke="#fff8e8" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/><path d="M19 4.6l-1.6 3.4 1.6 1.6-1.2 2.6" stroke="#9d9380" stroke-width=".8" fill="none"/>
    <ellipse cx="10" cy="15" rx="3.6" ry="4" fill="#120818"/><ellipse cx="20" cy="15" rx="3.6" ry="4" fill="#120818"/>
    <circle class="hw-pupil" cx="10" cy="15.4" r="1.1" fill="#ff2a2a"/><circle class="hw-pupil" cx="20" cy="15.4" r="1.1" fill="#ff2a2a"/>
    <path d="M15 19l-2 3.4h4z" fill="#120818"/><path d="M9 25.4h12M11 23.6v4.6M13.6 23.6v4.6M16.4 23.6v4.6M19 23.6v4.6" stroke="#120818" stroke-width="1"/></svg>`;
}
function hwLantern() {
  return `<svg viewBox="0 0 24 38" width="20"><circle cx="12" cy="3" r="2.4" fill="none" stroke="#2a2030" stroke-width="1.4"/>
    <path d="M6 9h12l-2-4H8z" fill="#2a2030"/><rect x="6" y="9" width="12" height="20" rx="1.6" fill="rgba(255,170,60,.22)" stroke="#2a2030" stroke-width="1.4"/>
    <ellipse class="hw-flame" cx="12" cy="20" rx="2.6" ry="5" fill="#ffb53a"/><ellipse cx="12" cy="21.6" rx="1.2" ry="2.4" fill="#fff2c0"/>
    <path d="M10 9v20M14 9v20" stroke="#2a2030" stroke-width=".8"/><path d="M5 29h14l-2 4H7z" fill="#2a2030"/></svg>`;
}

/* ---------- spectre (pas mignon) ---------- */
function hwSpecter(w = 80) {
  return `<svg viewBox="0 0 80 124" width="${w}" height="${(w * 124 / 80).toFixed(0)}"><defs><radialGradient id="hwSpG" cx=".5" cy=".28" r=".75"><stop offset="0" stop-color="#f3efff" stop-opacity=".95"/><stop offset=".55" stop-color="#c9bfee" stop-opacity=".55"/><stop offset="1" stop-color="#8e7fd0" stop-opacity="0"/></radialGradient></defs>
    <path d="M40 4C22 4 12 20 12 38c0 14-4 26-10 40 8-2 10 4 8 12 6-6 12-2 12 8 4-8 10-8 12 2 2-10 8-12 12-4 2-10 8-12 12-6-2-8 2-14 8-10-6-14-8-28-8-42C68 20 58 4 40 4z" fill="url(#hwSpG)"/>
    <path d="M14 44C6 50 2 58 0 68c4-4 9-6 12-4zM66 44c8 6 12 14 14 24-4-4-9-6-12-4z" fill="url(#hwSpG)" opacity=".85"/>
    <path d="M26 31c1.6-6 10-6 11 1-1.6 6-9.6 6-11-1zM43 32c1-7 9.4-7 11-1-1.6 7-9.6 7-11 1z" fill="#0b0612"/>
    <circle class="hw-pupil" cx="31.6" cy="32" r="1.3" fill="#ff2a2a"/><circle class="hw-pupil" cx="48.4" cy="32" r="1.3" fill="#ff2a2a"/>
    <path d="M33 45c2-3 12-3 14 0 1.4 9-2 18-7 18s-8.4-9-7-18z" fill="#0b0612"/></svg>`;
}

/* ---------- toiles d'araignée (coins) et araignée ---------- */
function hwWebSVG() {
  let w = '';
  const A = [0, 15, 30, 45, 60, 75, 90].map(a => a * Math.PI / 180);
  A.forEach(a => { w += `<path d="M0 0L${(Math.cos(a) * 80).toFixed(1)} ${(Math.sin(a) * 80).toFixed(1)}"/>`; });
  [9, 17, 26, 36, 47, 59, 72].forEach((r, k) => {
    let p = '';
    A.forEach((a, i) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) p = `M${x.toFixed(1)} ${y.toFixed(1)}`; else { const m = (A[i - 1] + a) / 2, s = r * (.82 + (k % 2) * .04); p += ` Q${(Math.cos(m) * s).toFixed(1)} ${(Math.sin(m) * s).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; } });
    w += `<path d="${p}"/>`;
  });
  return `<svg viewBox="0 0 80 80">${w}<path d="M52 18l9 4M30 54l3 8" class="tear"/></svg>`;
}
function hwWebs() { return `<div class="hw-web l" aria-hidden="true">${hwWebSVG()}</div><div class="hw-web r" aria-hidden="true">${hwWebSVG()}</div>`; }
function hwSpiderSVG(w = 26) {
  const leg = d => `<path d="${d}"/>`;
  const L = ['M17 18Q10 9 4 13', 'M16.6 20Q8 15 1.6 21', 'M16.6 23Q8 23.6 2.6 31', 'M17 25Q11 30 7 38'];
  return `<svg viewBox="0 0 40 42" width="${w}" height="${(w * 42 / 40).toFixed(1)}"><g stroke="#140a1c" stroke-width="1.5" fill="none" stroke-linecap="round">
    <g class="sl">${L.map(leg).join('')}</g><g class="sr" transform="translate(40 0) scale(-1 1)"><g class="sl2">${L.map(leg).join('')}</g></g></g>
    <ellipse cx="20" cy="27" rx="6.6" ry="7.8" fill="#140a1c"/><circle cx="20" cy="17.4" r="4.2" fill="#140a1c"/>
    <path d="M18.4 23.6h3.2l-1.1 3 1.1 3h-3.2l1.1-3z" fill="#c1121f"/><ellipse cx="17.6" cy="24" rx="1.4" ry="2.4" fill="#fff" opacity=".1"/>
    <circle cx="18.7" cy="15.6" r=".8" fill="#ff3030"/><circle cx="21.3" cy="15.6" r=".8" fill="#ff3030"/><circle cx="19.4" cy="14.2" r=".45" fill="#ff3030"/><circle cx="20.6" cy="14.2" r=".45" fill="#ff3030"/></svg>`;
}
function hwSpider() { return `<div class="hw-spider" aria-hidden="true"><i></i>${hwSpiderSVG(32)}</div>`; }

/* ---------- suspensions de la carte du jour ---------- */
const HW_ORNS = [['pumpkin', 10, 26, 28], ['skull', 24, 8, 24], ['lantern', 38, 34, 20], ['sleep', 86, 14, 22]];
function hwHang() {
  const svg = k => k === 'pumpkin' ? hwPumpkin(28) : k === 'skull' ? hwSkull() : k === 'lantern' ? hwLantern() : hwSleepBat();
  return `<div class="orns hw" aria-hidden="true">${HW_ORNS.map(([k, x, l, z], i) =>
    `<span class="orn hwo-${k}" style="left:${x}%;--l:${l}px;--z:${z}px;--t:-${(i * .9).toFixed(1)}s;--a:${(2.8 + (i % 3) * .7).toFixed(1)}s">${svg(k)}</span>`).join('')}</div>`;
}
/** Décor de la carte du jour (appelé par l'accueil). */
function hwHero() { return hwWebs() + hwSpider() + hwHang(); }

/* ---------- sang qui coule sous la barre du haut ---------- */
function hwDrips() {
  const n = Math.max(9, Math.round(innerWidth / 34));
  // bord supérieur irrégulier : petits renflements de sang le long de la barre
  let edge = 'M0 0H100V3', x = 100;
  while (x > 0) { const w = hwR(2.5, 7), y = hwR(3.4, 6.4); edge += `Q${(x - w / 2).toFixed(1)} ${y.toFixed(1)} ${Math.max(0, x - w).toFixed(1)} ${hwR(2.6, 3.6).toFixed(1)}`; x -= w; }
  edge += 'Z';
  let h = `<svg class="hwb" viewBox="0 0 100 8" preserveAspectRatio="none"><defs><linearGradient id="hwBl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e0005"/><stop offset=".55" stop-color="#7a0610"/><stop offset="1" stop-color="#a50d1a"/></linearGradient></defs><path d="${edge}" fill="url(#hwBl)"/><path d="M0 1.6H100" stroke="rgba(255,150,150,.18)" stroke-width=".5" vector-effect="non-scaling-stroke"/></svg>`;
  for (let i = 0; i < n; i++) {
    // chaque coulure s'allonge, sa goutte grossit, se détache et tombe, puis la coulure se reforme
    const x = (i + .3 + Math.random() * .4) / n * 100, w = 2.6 + Math.random() * 3.2, len = 10 + Math.random() * (i % 3 ? 14 : 26);
    h += `<i style="left:${x.toFixed(1)}%;--w:${w.toFixed(1)}px;--h:${len.toFixed(0)}px;--s:${hwR(4.5, 10).toFixed(1)}s;--d:-${hwR(0, 10).toFixed(1)}s"><b><svg viewBox="0 0 10 16"><path d="M5 0C5.8 4.6 10 7.6 10 11a5 5 0 0 1-10 0C0 7.6 4.2 4.6 5 0z" fill="#9b0a16"/><path d="M5 2.4C5.4 6 9 8.4 9 11.2a4 4 0 0 1-4 4" fill="none" stroke="#5a0009" stroke-width="1.2"/><ellipse cx="3.4" cy="10.4" rx="1.1" ry="1.8" fill="#ffd0d0" opacity=".55"/></svg></b></i>`;
  }
  return `<div class="hw-drips" aria-hidden="true">${h}</div>`;
}

/* ---------- bas des pages : maison hantée et cimetière ---------- */
function hwScene() {
  const stone = (x, y, s, t, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-11 22V0a11 11 0 0 1 22 0v22z" fill="#3a3348"/><path d="M-11 22V0a11 11 0 0 1 11-11" stroke="#544a66" stroke-width="1.4" fill="none"/>
    <path d="M3-9l-2 6 3 4-2 5" stroke="#1d1828" stroke-width="1" fill="none"/>${t ? `<text x="0" y="8" text-anchor="middle" font-size="7" font-weight="800" fill="#1d1828" font-family="Georgia,serif">${t}</text>` : '<path d="M0 -3v14M-4 2h8" stroke="#1d1828" stroke-width="1.8"/>'}</g>`;
  const cross = (x, y, r) => `<g transform="rotate(${r} ${x} ${y + 26})"><path d="M${x} ${y}v26M${x - 6} ${y + 7}h12" stroke="#3a3348" stroke-width="3.6" stroke-linecap="round"/></g>`;
  const fence = Array.from({ length: 13 }, (_, i) => { const x = 222 + i * 8.6, t = i === 6 ? 4 : 0; return `<path d="M${x} 197v-${20 - t}l2-4 2 4v${20 - t}" fill="#0e0716" transform="rotate(${[0, -3, 2, 0, 5, -2, 9, 0, -4, 1, 0, -2, 3][i]} ${x + 2} 197)"/>`; }).join('') + '<path d="M220 181h112M220 191h112" stroke="#0e0716" stroke-width="2"/>';
  const win = (x, y, w, h, i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="hw-win" style="animation-delay:-${(i * .9).toFixed(1)}s"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#1a0d26" stroke-width="1.3"/>`;
  const house = `<g transform="translate(300 40)">
    <path d="M18 150V30h26v120z" fill="#170c26"/><path d="M12 33L31 -16 50 33z" fill="#0d0616"/><path d="M31 -16v-10M27.4 -22h7.2" stroke="#0d0616" stroke-width="1.6"/>
    <path d="M25 60v-9a6 6 0 0 1 12 0v9z" class="hw-win" style="animation-delay:-2s"/>
    <path d="M-48 150V74l66 0v76z" fill="#1d1030"/><path d="M-56 77L-15 30 26 77z" fill="#0d0616"/><path d="M-56 77l9 3 7-3 9 3 6-2 11 3 8-3 10 2 8-2 8 2 5-3" stroke="#0d0616" stroke-width="3" fill="none"/>
    ${win(-40, 88, 15, 19, 0)}${win(-6, 88, 15, 19, 1)}${win(-40, 118, 15, 19, 2)}
    <g class="hw-sil"><circle cx="1.5" cy="96" r="2.8" fill="#12081a"/><path d="M-3.4 107c0-5.4 2.2-8.4 4.9-8.4s4.9 3 4.9 8.4z" fill="#12081a"/></g>
    <path d="M-44 87l-4 1.4v19l4 1.4zM-21 87l4 2v18l-4 1z" fill="#2c1a40"/><path d="M-10 88l-5 6v14l5 1z" fill="#2c1a40" transform="rotate(-14 -10 88)"/>
    <path d="M-2 150v-22a7.5 7.5 0 0 1 15 0v22z" fill="#ff8a2a" class="hw-door"/><path d="M-6 150h23l3 4h-29z" fill="#140a1e"/></g>`;
  const tree = `<g stroke="#0d0616" stroke-linecap="round" fill="none">
    <path d="M44 205C46 170 40 140 50 110" stroke-width="11"/><path d="M48 130C30 120 22 104 8 100M50 112C60 90 78 84 92 70M48 150C66 140 76 146 88 132M8 100C4 90 6 82 0 74M92 70C98 62 96 52 104 46M30 108C24 96 28 88 22 80M70 88C66 76 72 70 70 60" stroke-width="4.5"/>
    <path d="M88 132C94 124 102 124 106 116M0 74l-6-4M104 46l6-6M22 80l-6-4M70 60l2-8M106 116l6 2M8 100l-6 4" stroke-width="2.4"/></g>
    <ellipse cx="47" cy="140" rx="4.4" ry="6" fill="#06030a"/>
    <g class="hw-owlb"><path d="M17.6 108c-1.4-5-1-11 5.4-13.4 6.4 2.4 6.8 8.4 5.4 13.4z" fill="#140b20"/><path d="M20 106.6c0-4 1.2-7.4 3-8.6 1.8 1.2 3 4.6 3 8.6z" fill="#2a1c3c"/>
    <path d="M21 101.4l1 1 1-1 1 1 1-1M20.8 104l1 1 1.2-1 1 1 1.2-1" stroke="#4a3866" stroke-width=".5" fill="none"/><path d="M20.4 108.4l.8 1.6M22.4 108.6l.2 1.6M24.4 108.6l-.2 1.6M26 108.2l-.6 1.6" stroke="#8a6a2a" stroke-width=".7" stroke-linecap="round"/>
    <g class="hw-oh"><path d="M17.8 92.4c0-4 2.4-6.4 5.2-6.4s5.2 2.4 5.2 6.4c0 2.6-2.2 4.4-5.2 4.4s-5.2-1.8-5.2-4.4z" fill="#140b20"/><path d="M18.4 87.8l-1.6-4.2 3.6 2.6zM27.6 87.8l1.6-4.2-3.6 2.6z" fill="#140b20"/>
    <g class="hw-owl"><circle cx="20.9" cy="91.2" r="2.1" fill="#ffd23f"/><circle cx="25.1" cy="91.2" r="2.1" fill="#ffd23f"/><g class="hw-opu"><circle cx="20.9" cy="91.2" r="1" fill="#120818"/><circle cx="25.1" cy="91.2" r="1" fill="#120818"/></g></g>
    <path d="M22.4 93.2l.6 1.6.6-1.6z" fill="#c98a2a"/></g></g>
    <path d="M92 70v22" stroke="#6b5f80" stroke-width=".6"/><g transform="translate(86 90)">${hwSpiderSVG(13).replace('<svg ', '<svg class="hw-mini" ')}</g>`;
  const hand = `<g class="hw-hand"><g transform="translate(166 190)" stroke="#e7dfcb" stroke-linecap="round" fill="none">
    <path d="M-1.6 14V-2M1.6 14V-2" stroke-width="2.2"/><path d="M-4 -4q4-3 8 0" stroke-width="3.4"/>
    <g class="hw-fing"><path d="M-4.4 -5l-3-6-1-6M-2 -6l-1-8 0-6M.6 -6l.6-8.4 0-6M3 -5.4l2-7.4 1.4-5M4.6 -3.6l4-3.4 3-3" stroke-width="1.7"/></g></g></g>`;
  const jack = (x, y, w, i) => `<g transform="translate(${x} ${y})" class="hw-jack" style="animation-delay:-${i * .4}s">${hwPumpkin(w)}</g>`;
  const bush = (x, s, i) => `<g transform="translate(${x} 200) scale(${s})"><path d="M-22 4c-2-9 6-15 14-11 3-8 14-9 18-1 8-3 15 3 12 12z" fill="#0b0613"/><g class="hw-beye" style="animation-delay:-${(i * 3.7).toFixed(1)}s"><ellipse cx="-4" cy="-3" rx="1.7" ry="1.1" fill="#ff3b3b"/><ellipse cx="2.6" cy="-3" rx="1.7" ry="1.1" fill="#ff3b3b"/></g></g>`;
  const bats = [[322, 26, 0], [290, 40, 1.6], [350, 46, 3.1]].map(([x, y, d]) => `<g class="hw-circ" style="animation-delay:-${d}s"><g transform="translate(${x} ${y})">${hwBat(20, '#0d0616', false)}</g></g>`).join('');
  return `<div class="xscene hws" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">
    <defs><radialGradient id="hwGlow"><stop offset="0" stop-color="#ff8a2a" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs>
    ${bats}
    <path d="M0 176Q80 150 170 168T390 150V230H0z" fill="#170d24"/>
    ${house}${tree}${hand}
    <g class="hw-rise"><g transform="translate(196 132)">${hwSpecter(26)}</g></g>
    <path d="M0 196Q100 178 200 192T390 186V230H0z" fill="#0e0716"/>
    ${fence}
    ${stone(128, 178, 1, 'RIP', -4)}${stone(200, 184, .8, '', 6)}${cross(176, 172, -8)}${stone(262, 186, .9, 'RIP', 3)}${cross(104, 180, 10)}
    ${bush(150, .9, 0)}${bush(372, 1, 1)}${bush(232, .7, 2)}
    <ellipse cx="40" cy="212" rx="34" ry="12" fill="url(#hwGlow)" class="hw-halo"/><ellipse cx="318" cy="214" rx="30" ry="11" fill="url(#hwGlow)" class="hw-halo"/>
    ${jack(24, 194, 30, 0)}${jack(54, 204, 20, 1)}${jack(304, 198, 28, 2)}
    <g class="hw-fog"><ellipse class="hfl" cx="80" cy="214" rx="130" ry="16" fill="#cbb8ff" opacity=".16"/><ellipse class="hfr" cx="300" cy="220" rx="150" ry="16" fill="#cbb8ff" opacity=".13"/></g>
    <g class="hw-fog f2"><ellipse class="hfl" cx="110" cy="226" rx="120" ry="14" fill="#e6dcff" opacity=".12"/><ellipse class="hfr" cx="290" cy="226" rx="120" ry="14" fill="#e6dcff" opacity=".12"/></g>
    <g class="hw-fog f3"><ellipse class="hfl" cx="96" cy="206" rx="110" ry="11" fill="#d8ccff" opacity=".1"/><ellipse class="hfc" cx="196" cy="216" rx="70" ry="10" fill="#e6dcff" opacity=".14"/><ellipse class="hfr" cx="300" cy="208" rx="110" ry="11" fill="#d8ccff" opacity=".1"/></g>
  </svg></div>`;
}

/* ---------- ciel ---------- */
const HW_CLOUD = '<svg viewBox="0 0 200 60"><path d="M10 50c-8 0-10-12 0-14 0-12 16-16 24-8 6-14 30-16 38-2 8-8 26-6 28 6 10-6 26-2 26 10 10-2 18 4 16 10z" fill="currentColor"/></svg>';
function hwSky(on) {
  let sky = document.querySelector('.hwsky');
  if (!on) { if (sky) sky.remove(); return; }
  if (sky || !document.body) return;
  sky = document.createElement('div'); sky.className = 'hwsky'; sky.setAttribute('aria-hidden', 'true');
  const n31 = hwNight31(); sky.classList.toggle('n31', n31); hwSky.n31 = n31;
  let h = '<div class="hw-moon"><i></i></div>';
  h += `<span class="hw-cloud c1">${HW_CLOUD}</span><span class="hw-cloud c2">${HW_CLOUD}</span><span class="hw-cloud c3">${HW_CLOUD}</span>`;
  for (let i = 0; i < 34; i++) h += `<b style="left:${hwR(0, 100).toFixed(1)}%;top:${hwR(0, 55).toFixed(1)}%;--s:${hwR(1, 2.4).toFixed(1)}px;animation-delay:-${hwR(0, 4).toFixed(1)}s"></b>`;
  for (let i = 0; i < 5; i++) h += `<span class="hw-fly" style="--y:${i ? (10 + i * 9 + hwR(0, 6)).toFixed(0) + 'vh' : 'calc(var(--safe-t, 0px) + 104px)'};--dur:${(15 + i * 5).toFixed(0)}s;animation-delay:-${(i * 4.3).toFixed(1)}s;scale:${hwR(.45, 1).toFixed(2)}">${hwBat(40, '#160a22', true)}</span>`;
  for (let i = 0; i < 6; i++) h += `<span class="hw-eyes" style="left:${hwR(5, 90).toFixed(0)}%;top:${hwR(45, 88).toFixed(0)}%;--dur:${hwR(11, 19).toFixed(1)}s;animation-delay:-${hwR(0, 18).toFixed(1)}s;scale:${hwR(.7, 1.4).toFixed(2)}"><i></i><i></i></span>`;
  // soir du 31 : une nuée de chauves-souris passe devant la lune de sang
  if (n31) for (let i = 0; i < 12; i++) h += `<span class="hw-fly n31b" style="--y:calc(var(--safe-t, 0px) + ${(50 + hwR(0, 150)).toFixed(0)}px);--dur:${hwR(7, 13).toFixed(1)}s;animation-delay:-${hwR(0, 12).toFixed(1)}s;scale:${hwR(.35, .8).toFixed(2)}">${hwBat(40, '#0d0616', true)}</span>`;
  h += '<div class="hw-mist"></div><div class="hw-mist m2"></div><div class="hw-flash"></div>';
  sky.innerHTML = h; document.body.prepend(sky);
  if (n31) hwMoonRise();
}

/* ---------- soir du 31 : la lune se lève devant l'écran, du bas jusqu'en haut, et vire au rouge sang ---------- */
function hwMoonRise() {
  const sky = document.querySelector('.hwsky');
  if (!sky || hwMoonRise.done || hwStill()) return;
  hwMoonRise.done = true;
  sky.classList.add('rising');
  const el = document.createElement('div'); el.className = 'hw-mrise'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="hw-moon"><i></i><b class="m-red"><i></i></b></div>';
  document.body.appendChild(el);
  setTimeout(() => sky.classList.remove('rising'), 8200);
  setTimeout(() => el.remove(), 9400);
}

/* ---------- frissons aléatoires : éclair, spectre, coupure de courant ---------- */
function hwLightning() {
  const sky = document.querySelector('.hwsky'); if (!sky) return;
  const W = innerWidth, x0 = hwR(.15, .85) * W; let x = x0, y = 0, d = `M${x.toFixed(0)} 0`, br = '';
  while (y < innerHeight * .42) {
    x += hwR(-28, 28); y += hwR(18, 40); d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
    if (Math.random() < .3) { let bx = x, by = y, bd = `M${bx.toFixed(0)} ${by.toFixed(0)}`; for (let k = 0; k < 3; k++) { bx += hwR(-30, 30); by += hwR(14, 26); bd += `L${bx.toFixed(0)} ${by.toFixed(0)}`; } br += `<path d="${bd}" stroke-width="1.2"/>`; }
  }
  const el = document.createElement('div'); el.className = 'hw-bolt';
  el.innerHTML = `<svg width="${W}" height="${innerHeight}" viewBox="0 0 ${W} ${innerHeight}"><g fill="none" stroke="#efe6ff" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke-width="3.4"/>${br}</g></svg>`;
  sky.appendChild(el); setTimeout(() => el.remove(), 900);
  const fl = sky.querySelector('.hw-flash'); if (fl) { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); }
  document.querySelectorAll('.xscene.hws').forEach(sc => { sc.classList.remove('lit'); void sc.offsetWidth; sc.classList.add('lit'); });
}
function hwApparition() {
  const sky = document.querySelector('.hwsky'); if (!sky) return;
  const el = document.createElement('div'); el.className = 'hw-app';
  const left = Math.random() < .5;
  el.style.cssText = `top:${hwR(18, 55).toFixed(0)}vh;left:${left ? hwR(-5, 25) : hwR(50, 80)}vw;--dx:${left ? 60 : -60}px`;
  el.innerHTML = hwSpecter(hwR(70, 110));
  sky.appendChild(el); setTimeout(() => el.remove(), 7600);
}
function hwBlackout() {
  let el = document.querySelector('.hw-black');
  if (!el) { el = document.createElement('div'); el.className = 'hw-black'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function hwScare() {
  clearTimeout(hwScareTimer);
  if (!hwIsOn() || hwStill()) return;
  if (hwSky.n31 !== hwNight31()) { hwSky(false); hwSky(true); }
  if (!hwBusy()) {
    // la coupure de courant : une seule fois par lancement de l'app, puis éclairs et spectres
    if (!hwScare.black) { hwScare.black = true; hwBlackout(); setTimeout(hwLightning, 1300); }
    else { const r = Math.random(); if (r < .45) hwLightning(); else if (r < .72) hwApparition(); else hwHandprint(); }
  }
  hwScareTimer = setTimeout(hwScare, hwR(14000, 26000));
}

/* ---------- sorcière sur son balai ---------- */
const HW_WITCH = `<svg viewBox="0 -30 172 124" width="172" height="124">
  <defs><pattern id="hwStr" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-70)"><rect width="6" height="3" fill="#ff7a1a"/><rect y="3" width="6" height="3" fill="#120818"/></pattern>
  <linearGradient id="hwSkin" x1="0" x2="1"><stop offset="0" stop-color="#5f9a52"/><stop offset="1" stop-color="#8fc47a"/></linearGradient></defs>
  <g class="hw-bristle"><path d="M33 63C21 59 9 56 0 51c5 8 4 17-1 28 9-3 21-3 34-4z" fill="#8f6424"/>
  <path d="M32 65L2 56M32 68L1 64M32 71L1 72M32 74L3 78M32 66L8 53M32 73L6 82" stroke="#5a3a12" stroke-width=".9"/></g>
  <path d="M29 62l6-1 1 14-6 1z" fill="#ff7a1a"/><path d="M29.6 66.4l6-.8M30 70.4l6-.8" stroke="#8a3306" stroke-width=".8"/>
  <path d="M34 68C72 65 118 59 168 50" stroke="#3a2412" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M70 65.4l1.4-2M126 57.6l1.6 2.2" stroke="#3a2412" stroke-width="1.6" stroke-linecap="round"/>
  <g class="hw-cape"><path d="M98 28C82 30 62 40 42 58l7-1-3 8 9-6-1 8 9-8 2 7 8-9 3 5 6-8C90 46 96 42 100 40z" fill="#0d0616"/></g>
  <g class="hw-hair" stroke="#4b3a66" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M103 14C95 15 87 21 78 22"/><path d="M102 18C94 22 87 28 79 31"/><path d="M102 22C96 28 90 33 83 38"/><path d="M103 25C99 31 95 36 90 42"/></g>
  <path d="M84 64C83 50 90 36 101 29l11 5c-2 10-6 20-4 30z" fill="#2a1240"/>
  <path d="M80 64c4 9 17 13 30 6l-4-8z" fill="#2a1240"/>
  <path d="M104 66l14-6 7 20-7 2-5-13z" fill="url(#hwStr)"/>
  <path d="M117 79l9-1c4 0 8 2 12-2 2 4-1 10-11 10h-11z" fill="#0d0616"/><path d="M136 77c3-2 4-5 2-8" stroke="#0d0616" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M105 36c11 7 21 15 33 19" stroke="#2a1240" stroke-width="5.4" stroke-linecap="round" fill="none"/>
  <path d="M137 53.6c2-1.4 4.6-1 5.4 1l-.4 3.2c-1.8 1.4-4.4 1.2-5.4-.6z" fill="url(#hwSkin)"/><path d="M140 53l1.6 4.4M142 53.4l1 3.6" stroke="#3d6b33" stroke-width=".7"/>
  <path d="M103 26c-2-8 2-14 8-14 4 0 6 3 7 6l8 5-8 .6c1 3 0 6-3 8l2 4c-4-1-8-2-11-4z" fill="url(#hwSkin)"/>
  <path d="M117.6 18.4l8.4 5.2-8 .6" fill="#6fae62"/><circle cx="122.4" cy="22.2" r=".9" fill="#3d6b33"/>
  <ellipse cx="112.6" cy="18.2" rx="1.8" ry="1.3" fill="#fff6b0"/><circle class="hw-weye" cx="113.2" cy="18.3" r=".8" fill="#120818"/>
  <path d="M113 27.6c1.4 1.2 3 1 4-.6" stroke="#2c4a26" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M114.4 28.2l.3 1.2M115.8 28.2l-.2 1.1" stroke="#fff" stroke-width=".6"/>
  <path d="M90 14c8-6 30-9 39-4-9 4-26 6-39 4z" fill="#0d0616"/>
  <path d="M98 11l20-2c-2-11-8-21-18-27-6-4-12-4-16-.4 8 2 14 8 16 16 1 5 0 9-2 13z" fill="#0d0616"/>
  <path d="M98.4 6l18.8-1.8.8 4.8-20 2z" fill="#ff7a1a"/><rect x="104.4" y="4.6" width="4.4" height="4.6" rx=".6" fill="none" stroke="#ffd45a" stroke-width="1.1" transform="rotate(-5 106.6 6.9)"/>
  <path d="M84 -18l-3 1.4 2.4 1.6" fill="#0d0616"/>
  <g class="hw-wcat"><path d="M146 52c-2-8 2-14 8-14 4 0 6 4 6 9v6z" fill="#0d0616"/><circle cx="155.4" cy="35" r="4.8" fill="#0d0616"/>
  <path d="M151.8 32.4l-.4-5 3 3zM157.6 31.4l2-4.4.6 4.6z" fill="#0d0616"/><path d="M147 50c-8-1-10-9-5-12" stroke="#0d0616" stroke-width="2" fill="none" stroke-linecap="round" class="hw-tail"/>
  <ellipse cx="154.4" cy="34.6" rx="1" ry=".7" fill="#7dff9a"/><ellipse cx="158" cy="34.4" rx="1" ry=".7" fill="#7dff9a"/></g>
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
  el.style.setProperty('--y', hwR(70, 190).toFixed(0) + 'px');
  hwWitch.n = (hwWitch.n || 0) + 1;
  el.classList.toggle('far', hwWitch.n > 1);
  el.classList.remove('fly'); void el.offsetWidth; el.classList.add('fly');
  hwWitchTimer = setTimeout(hwWitch, hwR(45000, 75000));
}

/* ---------- branchement sur le thème ---------- */
function hwDeco() {
  const on = hwIsOn();
  const bar = document.querySelector('.topbar');
  let top = bar && bar.querySelector('.hw-drips');
  if (!on) {
    if (top) top.remove(); hwSky(false); clearTimeout(hwWitchTimer); clearTimeout(hwScareTimer);
    document.querySelectorAll('.hwwitch, .hw-swarm, .hw-black, .hw-curse, .hw-sp, .hw-candy, .hw-hpw, .hw-prg, .hw-pop').forEach(e => e.remove()); return;
  }
  if (bar && !top) bar.insertAdjacentHTML('beforeend', hwDrips());
  hwSky(true);
  clearTimeout(hwWitchTimer); hwWitchTimer = setTimeout(hwWitch, hwWitch.n ? 30000 : 6000);
  clearTimeout(hwScareTimer); hwScareTimer = setTimeout(hwScare, 4000);
}

/* ---------- carte de l'accueil ---------- */
const HW_LINES = ['Quelque chose rôde entre les racks…', 'Ne regarde pas derrière le banc de squat.', 'Les fantômes s\'entraînent aussi. Ne les laisse pas soulever plus lourd que toi.', 'Cette nuit, les haltères bougent toutes seules.', 'On a entendu des chaînes… ou c\'était la barre ?'];
function hwCard() {
  if (!hwIsOn()) return '';
  const d = new Date(), y = d.getMonth() > 9 ? d.getFullYear() + 1 : d.getFullYear();
  const days = DEMO && ui.demo31 ? 0 : Math.round((new Date(y, 9, 31) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const head = days === 0 ? `<div class="hwc-k">C'est ce soir</div><div class="hwc-big">Joyeux Halloween</div>`
    : `<div class="hwc-k">Halloween dans</div><div class="hwc-n"><b>${days}</b><span>${days > 1 ? 'nuits' : 'nuit'}</span></div>`;
  return `<div class="card hw-card">${hwWebs()}<span class="hwc-bat">${hwBat(34, '#120818', true)}</span>${head}
    <p>${days === 0 ? 'Les citrouilles sont allumées. Ta séance de ce soir sera terrifiante.' : HW_LINES[d.getDate() % HW_LINES.length]}</p>
    <button class="btn small" data-action="hw-treat">Un bonbon ou un sort ?</button></div>`;
}

/* ---------- un bonbon ou un sort ? ---------- */
const HW_TREATS = ['Bonbon ! Ta prochaine série sera la plus légère de ta vie… dans ta tête.', 'Bonbon ! Repos bien mérité ce soir, tu as été sage.', 'Bonbon ! Une barre chocolatée… de 20 kg. Bon appétit.', 'Bonbon ! Ta récup est boostée par la magie des citrouilles.'];
const HW_SPELLS = {
  curse: ['Sort ! 10 squats de sorcière avant ta prochaine séance.', 'Sort ! Ta prochaine série d\'échauffement sera hantée.', 'Sort ! Les chauves-souris ont caché tes disques de 20.', 'Sort ! Tu entendras « encore une rep » toute la nuit.'],
  webs: ['Sort ! Une araignée a tissé sa toile sur ta barre. Bon courage pour la décrocher.', 'Sort ! Tes gants sont remplis de toiles d\'araignée.', 'Sort ! L\'araignée te surveillera pendant tes tractions.'],
  slime: ['Sort ! Ta gourde est remplie de bave de crapaud. Hydrate-toi bien.', 'Sort ! Potion de courbatures : tu la sentiras demain.', 'Sort ! Ta barre est toute gluante. Pense à la magnésie.'],
  ghosts: ['Sort ! Des fantômes compteront tes reps… et ils comptent très mal.', 'Sort ! Un fantôme te suivra jusqu\'à ta prochaine séance.', 'Sort ! Les fantômes ont réservé le banc toute la soirée.'],
  pumpkin: ['Sort ! La citrouille maudite exige 20 fentes sautées.', 'Sort ! La citrouille a mangé tes protéines.', 'Sort ! Ta prochaine séance sera… citrouillement dure.'],
};
const HW_CANDY = c => `<svg viewBox="0 0 34 16" width="30"><path d="M9 8L1 2v12zM25 8l8-6v12z" fill="${c[1]}"/><circle cx="17" cy="8" r="7.6" fill="${c[0]}"/><path d="M11 4q6 4 12 0M10.5 9q6.5 4 13 0" stroke="#fff3e0" stroke-width="1.6" fill="none"/><circle cx="14" cy="5" r="1.6" fill="#fff" opacity=".45"/></svg>`;
function hwTreat(fromWitch) {
  // le soir du 31 : le chat de la sorcière rejoint l'inventaire
  const gift = hwNight31() && typeof invGive === 'function' ? invGive('halloween') : null;
  if (gift) setTimeout(() => invUnlockFx(gift), 2400);
  const treat = Math.random() < .5, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (treat) {
    toast((fromWitch ? 'Abracadabra… ' : '') + HW_TREATS[Math.random() * HW_TREATS.length | 0], 3600);
    if (calm) return;
    const box = document.createElement('div'); box.className = 'hw-candy'; box.setAttribute('aria-hidden', 'true');
    const C = [['#ff7a1a', '#b388ff'], ['#9b5cff', '#ffb35a'], ['#3ddc84', '#ff7a1a'], ['#ff4d6d', '#ffd23f']];
    box.innerHTML = Array.from({ length: 22 }, (_, i) => `<span style="left:${hwR(0, 96).toFixed(0)}%;animation-delay:${(i * .07).toFixed(2)}s;animation-duration:${hwR(1.6, 2.6).toFixed(1)}s;--r:${hwR(-540, 540).toFixed(0)}deg">${HW_CANDY(C[i % 4])}</span>`).join('');
    document.body.appendChild(box); setTimeout(() => box.remove(), 3400);
    return;
  }
  hwSpell(fromWitch, calm);
}
/* ---------- les sorts : 5 animations tirées au hasard (jamais deux fois de suite la même) ---------- */
const hwSnd = f => { if (state.settings.fxSound === false || typeof tone !== 'function') return; try { if (typeof unlockAudio === 'function') unlockAudio(); if (actx) f(); } catch (e) { /* audio indisponible */ } };
const hwQuake = () => { const v = document.getElementById('view'); if (!v) return; v.classList.remove('hw-quake'); void v.offsetWidth; v.classList.add('hw-quake'); setTimeout(() => v.classList.remove('hw-quake'), 700); };
const hwLayer = (cls, html, life) => { const el = document.createElement('div'); el.className = 'hw-sp ' + cls; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html; document.body.appendChild(el); setTimeout(() => el.remove(), life); return el; };
function hwSpell(fromWitch, calm, force) {
  const kinds = Object.keys(HW_SPELLS), pool = kinds.filter(k => k !== hwSpell.last);
  const k = kinds.includes(force) ? force : pool[Math.random() * pool.length | 0]; hwSpell.last = k;
  const L = HW_SPELLS[k], txt = (fromWitch ? 'Hé hé hé… ' : '') + L[Math.random() * L.length | 0];
  if (calm) { toast(txt, 3600); return; }
  const at = HW_SPELL_FX[k]();
  setTimeout(() => toast(txt, 3800), at);
}
const HW_SPELL_FX = {
  /* malédiction : les ténèbres se referment, des yeux s'ouvrent, « SORT » tremble… puis tout claque, éclair et nuée de chauves-souris qui foncent sur toi */
  curse() {
    const eyes = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.28 + hwR(-.3, .3), r = hwR(26, 44); return `<span class="hw-eyes on" style="left:${(50 + Math.cos(a) * r * .9).toFixed(0)}%;top:${(45 + Math.sin(a) * r).toFixed(0)}%;animation-delay:${(.5 + i * .12).toFixed(2)}s;scale:${hwR(.9, 1.9).toFixed(2)}"><i></i><i></i></span>`; }).join('');
    const word = [...'SORT'].map((c, i) => `<b style="animation-delay:${(1.05 + i * .1).toFixed(2)}s,${(1.5 + i * .07).toFixed(2)}s">${c}</b>`).join('');
    const el = hwLayer('hw-cv', `<i class="hole"></i>${eyes}<div class="word">${word}</div><i class="slam"></i>`, 4300);
    hwSnd(() => { tone(55, 0, 2.2, { vol: .12, to: 38, glide: 2 }); [.6, .95, 1.5, 1.8].forEach(t => tone(70, t, .18, { vol: .22, to: 40, glide: .15 })); });
    if (typeof hapticPattern === 'function') setTimeout(() => hapticPattern('set'), 600);
    setTimeout(() => {
      el.classList.add('out'); hwLightning(); hwQuake(); if (typeof hapticPattern === 'function') hapticPattern('pr');
      hwSnd(() => { if (typeof PR_SOUNDS !== 'undefined') PR_SOUNDS.halloween(); });
      hwLayer('hw-burst', Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.28 + hwR(-.2, .2); return `<span style="--x:${(Math.cos(a) * 75).toFixed(0)}vmax;--y:${(Math.sin(a) * 75).toFixed(0)}vmax;animation-delay:${hwR(0, .25).toFixed(2)}s">${hwBat(64, '#2c1240', true)}</span>`; }).join(''), 2200);
    }, 2300);
    return 2600;
  },
  /* toiles : quatre toiles jaillissent des coins, une énorme araignée descend te fixer, puis remonte et tout se déchire */
  webs() {
    const w = ['tl', 'tr', 'bl', 'br'].map((c, i) => `<div class="wb ${c}" style="animation-delay:${(i * .16).toFixed(2)}s,3.1s">${hwWebSVG()}</div>`).join('');
    const el = hwLayer('hw-wbs', `${w}<div class="sp"><i></i>${hwSpiderSVG(96)}</div>`, 4200);
    hwSnd(() => [0, .16, .32, .48].forEach(t => tone(2400, t, .09, { type: 'triangle', vol: .05, to: 600, glide: .08 })));
    setTimeout(() => hwSnd(() => tone(140, 0, .5, { type: 'sawtooth', vol: .06, lp: 500, to: 90 })), 1500);
    if (typeof hapticPattern === 'function') setTimeout(() => hapticPattern('set'), 1500);
    return 1700;
  },
  /* potion : de la bave verte coule du haut de l'écran, ça bouillonne, puis tout glisse vers le bas */
  slime() {
    const W = innerWidth, n = Math.max(9, Math.round(W / 34));
    const drips = Array.from({ length: n }, (_, i) => `<i class="dp" style="left:${(i / n * 100 + hwR(-2, 2)).toFixed(1)}%;width:${hwR(14, 30).toFixed(0)}px;--h:${hwR(12, 62).toFixed(0)}vh;animation-delay:${hwR(.1, .7).toFixed(2)}s,${hwR(3.2, 3.5).toFixed(2)}s"></i>`).join('');
    const bub = Array.from({ length: 16 }, () => `<i class="bb" style="left:${hwR(4, 94).toFixed(0)}%;width:${hwR(8, 22).toFixed(0)}px;animation-delay:${hwR(.6, 2.6).toFixed(2)}s;--d:${hwR(1.4, 2.4).toFixed(1)}s"></i>`).join('');
    hwLayer('hw-sl', `<i class="tint"></i><i class="band"></i>${drips}${bub}`, 4800);
    hwSnd(() => { for (let i = 0; i < 14; i++) { const f = hwR(180, 520); tone(f, .5 + i * .2 + hwR(0, .1), .09, { vol: .06, to: f * 1.9, glide: .07 }); } });
    return 1900;
  },
  /* fantômes : une procession traverse l'écran… et le dernier fonce droit sur toi */
  ghosts() {
    const g = Array.from({ length: 6 }, (_, i) => { const ltr = i % 2 === 0; return `<span class="gh ${ltr ? 'l' : 'r'}" style="top:${hwR(8, 62).toFixed(0)}vh;animation-delay:${(i * .28).toFixed(2)}s;--s:${hwR(.6, 1.15).toFixed(2)}">${hwSpecter(80)}</span>`; }).join('');
    hwLayer('hw-ghs', `<i class="dim"></i>${g}<span class="rush">${hwSpecter(110)}</span><b class="bouh">BOUH !</b>`, 4200);
    hwSnd(() => { for (let k = 0; k < 3; k++) tone(330 - k * 40, k * .6, 1.1, { vol: .05, to: 220 - k * 30, glide: 1, attack: .3 }); tone(90, 2.05, .6, { type: 'sawtooth', vol: .12, lp: 700, to: 45 }); });
    setTimeout(() => { hwQuake(); if (typeof hapticPattern === 'function') hapticPattern('pr'); }, 2150);
    return 2600;
  },
  /* citrouille maudite : une citrouille géante surgit du bas, ses yeux flambent, elle ricane… puis replonge */
  pumpkin() {
    const em = Array.from({ length: 18 }, () => `<i class="em" style="left:${hwR(10, 90).toFixed(0)}%;animation-delay:${hwR(.6, 2.8).toFixed(2)}s;--dx:${hwR(-40, 40).toFixed(0)}px"></i>`).join('');
    const ha = ['HA', 'HA', 'HA'].map((t, i) => `<b style="animation-delay:${(1.3 + i * .32).toFixed(2)}s;--x:${(i - 1) * 92}px">${t}</b>`).join('');
    hwLayer('hw-pk', `<i class="dim"></i>${em}<div class="pk">${hwPumpkin(300)}</div><div class="ha">${ha}</div>`, 4500);
    setTimeout(hwLaugh, 1200);
    hwSnd(() => tone(70, .2, 1, { type: 'sawtooth', vol: .08, lp: 400, to: 140, glide: .9 }));
    if (typeof hapticPattern === 'function') setTimeout(() => hapticPattern('pr'), 900);
    return 2200;
  },
};
/* ---------- main ensanglantée plaquée derrière une carte, comme contre une vitre ---------- */
function hwHandSVG() {
  const seed = Math.random() * 99 | 0;
  return `<svg viewBox="0 0 70 104" width="100%" height="100%"><defs><filter id="hwHP${seed}" x="-20%" y="-20%" width="140%" height="140%">
    <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="${seed + 7}" result="n2"/><feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.45" result="m"/>
    <feComposite in="d" in2="m" operator="in"/></filter></defs>
    <g filter="url(#hwHP${seed})"><g fill="#9e0b10" stroke="#9e0b10" stroke-linecap="round">
    <path d="M15 52c-3 14 0 30 12 37 11 5 24 3 30-6 6-10 6-22 3-34z" stroke="none"/>
    <path d="M22 52L19 17M33 49V7M44 50l2-36M54 53l5-26" stroke-width="10.5" fill="none"/><path d="M16 64L4 45" stroke-width="11" fill="none"/></g>
    <g class="dr" stroke="#7d070b" stroke-linecap="round" fill="none"><path d="M25 87v14" stroke-width="2.4"/><path d="M41 88v11" stroke-width="2"/><path d="M52 80v16" stroke-width="2.6"/><path d="M19 15v10" stroke-width="1.6"/></g></g></svg>`;
}
function hwHandprint() {
  const cards = [...document.querySelectorAll('#view .card')].filter(c => { const r = c.getBoundingClientRect(); return r.height > 110 && r.top > 50 && r.bottom < innerHeight - 70; });
  if (!cards.length) return;
  const card = cards[Math.random() * cards.length | 0];
  if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
  card.style.isolation = 'isolate';
  const w = document.createElement('div'); w.className = 'hw-hpw'; w.setAttribute('aria-hidden', 'true');
  const R = card.getBoundingClientRect(), sz = Math.min(hwR(70, 92), R.height / 1.6), hh = sz * 1.48;
  w.innerHTML = `<div class="hw-hp" style="left:${hwR(8, R.width - sz - 8).toFixed(0)}px;top:${hwR(Math.min(0, R.height - hh), Math.max(0, R.height - hh - 6) + 1).toFixed(0)}px;width:${sz.toFixed(0)}px;height:${(sz * 1.48).toFixed(0)}px;--r:${hwR(-28, 28).toFixed(0)}deg">${hwHandSVG()}</div>`;
  card.prepend(w);
  setTimeout(() => { w.remove(); if (!card.querySelector('.hw-hpw')) card.style.isolation = ''; }, 9200);
}

/* ---------- les citrouilles s'embrasent quand on valide une série ---------- */
function hwSetGlow(ei, si) {
  if (!hwIsOn() || hwStill()) return;
  const root = document.documentElement;
  root.classList.remove('hw-boo'); void root.offsetWidth; root.classList.add('hw-boo');
  clearTimeout(hwSetGlow.t); hwSetGlow.t = setTimeout(() => root.classList.remove('hw-boo'), 1600);
  const b = document.querySelector(`[data-action="toggle-set"][data-ei="${ei}"][data-si="${si}"]`);
  const r = b && b.getBoundingClientRect(); if (!r || !r.width) return;
  const el = document.createElement('div'); el.className = 'hw-pop'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `left:${(r.left + r.width / 2).toFixed(0)}px;top:${(r.top + r.height / 2).toFixed(0)}px`;
  el.innerHTML = hwPumpkin(34); document.body.appendChild(el); setTimeout(() => el.remove(), 1400);
}

/* ---------- record hanté : un spectre traverse l'écran en riant ---------- */
function hwLaugh() {
  if (typeof actx === 'undefined' || !actx || state.settings.fxSound === false || typeof tone !== 'function') return;
  try {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) {
      const at = k * 1.25 + i * .17, f = (k ? 300 : 430) - i * 24, v = k ? .035 : .075;
      tone(f, at, .14, { type: 'sawtooth', vol: v, lp: 1400, to: f * .72, glide: .12 }); tone(f * 1.52, at, .1, { type: 'triangle', vol: v * .5, to: f });
    }
    tone(196, 0, 2.2, { vol: .05, to: 82, glide: 2 });
  } catch (e) { /* audio indisponible */ }
}
function hwPrGhost() {
  const el = document.createElement('div'); el.className = 'hw-prg'; el.setAttribute('aria-hidden', 'true');
  const ltr = Math.random() < .5;
  el.innerHTML = `<div class="hw-prg-in${ltr ? '' : ' rtl'}"><div class="hw-prg-s">${hwSpecter(150)}</div>${['HA', 'HA', 'HA'].map((t, i) => `<span class="hw-ha" style="--i:${i}">${t}</span>`).join('')}</div>`;
  document.body.appendChild(el); hwLaugh();
  setTimeout(() => el.remove(), 4300);
}

/* ---------- défilement : la brume se déchire, la chouette suit des yeux ---------- */
let hwScrollT = 0, hwLastY = 0;
addEventListener('scroll', () => {
  const y = scrollY, dy = y - hwLastY; hwLastY = y;
  if (!hwIsOn() || hwStill() || !dy) return;
  const sc = document.querySelector('.xscene.hws'); if (!sc) return;
  const dir = dy > 0 ? 1 : -1;
  sc.classList.add('part'); sc.style.setProperty('--oh', (dir * 16) + 'deg'); sc.style.setProperty('--oy', (dir * .9) + 'px');
  clearTimeout(hwScrollT);
  hwScrollT = setTimeout(() => { sc.classList.remove('part'); sc.style.setProperty('--oh', '0deg'); sc.style.setProperty('--oy', '0px'); }, 650);
}, { passive: true });
Object.assign(actions, { 'hw-treat'() { haptic(); hwTreat(false); } });
hwDeco();
