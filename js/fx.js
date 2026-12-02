'use strict';

/* =========================================================
   Visuels : disques dessinés, confettis, silhouette musculaire,
   calendrier d'activité, info-bulles des graphiques.
   ========================================================= */

/* ---------- Disques ---------- */
// couleur, hauteur, épaisseur (codes couleur des disques olympiques)
const PLATE_STYLE = {
  25: ['#dc2626', 64, 11], 20: ['#2563eb', 60, 10], 15: ['#eab308', 54, 9], 10: ['#16a34a', 46, 8],
  5: ['#e5e7eb', 36, 6], 2.5: ['#334155', 28, 5], 1.25: ['#9ca3af', 22, 4], 0.5: ['#9ca3af', 18, 3],
};
function plateSVG(w, big) {
  const p = platesFor(w);
  if (!p || !p.list.length) return '';
  const H = big ? 84 : 54, k = H / 68;
  let x = 30;
  const plates = p.list.map(pl => {
    const [c, h, wd] = PLATE_STYLE[pl] || ['#9ca3af', 18 + pl * 1.6, 4];
    const hh = h * k, ww = wd * k * 1.5;
    const r = `<rect x="${x.toFixed(1)}" y="${((H - hh) / 2).toFixed(1)}" width="${ww.toFixed(1)}" height="${hh.toFixed(1)}" rx="2" fill="${c}" stroke="rgba(0,0,0,.45)"/>`;
    x += ww + 1.5;
    return r;
  }).join('');
  const W = Math.max(x + 26, 110);
  return `<svg class="plates-svg" viewBox="0 0 ${W.toFixed(0)} ${H}" style="height:${H}px;width:${(W / H * H).toFixed(0)}px" aria-hidden="true">
    <rect x="0" y="${H / 2 - 3}" width="${W - 2}" height="6" rx="3" fill="#6b7280"/>
    <rect x="22" y="${H / 2 - 8}" width="6" height="16" rx="2" fill="#a1a1aa"/>${plates}</svg>`;
}

/* ---------- Confettis ---------- */
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.background = COLORS[i % COLORS.length];
    s.style.animationDelay = Math.random() * 0.35 + 's';
    s.style.animationDuration = 1.6 + Math.random() * 1.3 + 's';
    s.style.setProperty('--dx', (Math.random() * 160 - 80).toFixed(0) + 'px');
    s.style.setProperty('--rot', (Math.random() * 900 - 450).toFixed(0) + 'deg');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3500);
}

/* ---------- Silhouette musculaire ---------- */
const BODY_COMMON = [
  ['c', 60, 24, 14], ['r', 54, 37, 12, 10, 3], ['r', 17, 110, 11, 34, 5], ['r', 92, 110, 11, 34, 5],
  ['r', 42, 130, 36, 10, 4], ['r', 43, 204, 13, 44, 6], ['r', 64, 204, 13, 44, 6],
];
const BODY_FRONT = [
  ['Épaules', 'c', 31, 63, 11], ['Épaules', 'c', 89, 63, 11],
  ['Pectoraux', 'r', 41, 56, 18, 25, 6], ['Pectoraux', 'r', 61, 56, 18, 25, 6],
  ['Abdos', 'r', 47, 84, 26, 44, 6],
  ['Biceps', 'r', 19, 76, 12, 32, 6], ['Biceps', 'r', 89, 76, 12, 32, 6],
  ['Quadriceps', 'r', 40, 142, 18, 58, 8], ['Quadriceps', 'r', 62, 142, 18, 58, 8],
];
const BODY_BACK = [
  ['Épaules', 'c', 31, 63, 11], ['Épaules', 'c', 89, 63, 11],
  ['Dos', 'p', 'M40 54 L80 54 L77 126 L43 126 Z'],
  ['Triceps', 'r', 19, 76, 12, 32, 6], ['Triceps', 'r', 89, 76, 12, 32, 6],
  ['Fessiers', 'r', 41, 128, 18, 22, 8], ['Fessiers', 'r', 61, 128, 18, 22, 8],
  ['Ischios', 'r', 40, 152, 18, 48, 8], ['Ischios', 'r', 62, 152, 18, 48, 8],
  ['Mollets', 'r', 43, 204, 13, 40, 6], ['Mollets', 'r', 64, 204, 13, 40, 6],
];
function muscleColor(v, lo, hi) {
  if (!v) return '#2e3340';
  if (v < lo) return `rgba(74,222,128,${(0.22 + 0.5 * v / lo).toFixed(2)})`;
  return v <= hi ? '#4ade80' : '#facc15';
}
function shape(s, fill, m) {
  const a = m ? ` data-action="muscle-info" data-m="${m}" class="mz"` : '';
  if (s[0] === 'c') return `<circle cx="${s[1]}" cy="${s[2]}" r="${s[3]}" fill="${fill}"${a}/>`;
  if (s[0] === 'p') return `<path d="${s[1]}" fill="${fill}"${a}/>`;
  return `<rect x="${s[1]}" y="${s[2]}" width="${s[3]}" height="${s[4]}" rx="${s[5]}" fill="${fill}"${a}/>`;
}
function bodyMap(counts) {
  const [lo, hi] = weeklyZone();
  const fig = (parts, label) => `<div class="body-fig"><svg viewBox="0 0 120 252">
      ${BODY_COMMON.map(s => shape(s, '#1f232c')).join('')}
      ${parts.map(([m, ...s]) => shape(s, muscleColor(counts[m] || 0, lo, hi), m)).join('')}
    </svg><span>${label}</span></div>`;
  return `<div class="body-map">${fig(BODY_FRONT, 'Face')}${fig(BODY_BACK, 'Dos')}</div>
    <div class="legend" style="justify-content:center">
      <span><span class="lg-dot" style="background:#2e3340"></span>0</span>
      <span><span class="lg-dot" style="background:rgba(74,222,128,.45)"></span>&lt; ${lo}</span>
      <span><span class="lg-dot" style="background:#4ade80"></span>${lo}–${hi}</span>
      <span><span class="lg-dot" style="background:#facc15"></span>&gt; ${hi}</span>
    </div>`;
}

/* ---------- Calendrier d'activité (26 semaines) ---------- */
function heatmap(weeks = 26) {
  const cur = dayN(mondayOf(todayISO())), start = cur - 7 * (weeks - 1), td = today();
  const vol = new Map();
  state.sessions.forEach(s => { const d = dayN(isoOf(s.start)); if (d >= start) vol.set(d, (vol.get(d) || 0) + sessionVolume(s) + 1); });
  const max = Math.max(1, ...vol.values()), cell = 12, gap = 2;
  let rects = '', labels = '', lastM = '';
  for (let w = 0; w < weeks; w++) {
    const m = isoFromDayN(start + w * 7).slice(5, 7);
    if (m !== lastM) { labels += `<text x="${w * (cell + gap)}" y="9">${fmtDay(start + w * 7, { month: 'short' }).replace('.', '')}</text>`; lastM = m; }
    for (let d = 0; d < 7; d++) {
      const day = start + w * 7 + d;
      if (day > td) continue;
      const v = vol.get(day) || 0, lvl = v ? Math.min(4, 1 + Math.floor(3 * v / max)) : 0;
      rects += `<rect x="${w * (cell + gap)}" y="${14 + d * (cell + gap)}" width="${cell}" height="${cell}" rx="2.5" class="hm${lvl}"/>`;
    }
  }
  const n = state.sessions.filter(s => dayN(isoOf(s.start)) >= start).length;
  return `<svg class="heatmap" viewBox="0 0 ${weeks * (cell + gap)} ${14 + 7 * (cell + gap)}">${labels}${rects}</svg>
    <div class="muted" style="font-size:13px;margin-top:6px">${plural(n, 'séance')} sur 6 mois · plus c'est vert, plus le volume est gros</div>`;
}

/* ---------- Info-bulles des graphiques ---------- */
Object.assign(actions, {
  'chart-tap'(d, el, e) {
    const c = CHART_REG[d.c];
    if (!c || !e) return;
    const rect = el.getBoundingClientRect();
    const vx = (e.clientX - rect.left) / rect.width * c.Wd;
    let best = null;
    c.series.forEach(s => s.pts.forEach(p => { if (!best || Math.abs(p.X - vx) < Math.abs(best.X - vx)) best = p; }));
    if (!best) return;
    const lines = [fmtDay(best.x, { weekday: 'short', day: 'numeric', month: 'short' })];
    c.series.forEach(s => {
      let q = null;
      s.pts.forEach(p => { if (Math.abs(p.x - best.x) <= 3 && (!q || Math.abs(p.x - best.x) < Math.abs(q.x - best.x))) q = p; });
      if (q) lines.push([s.color, `${s.label ? s.label + ' : ' : ''}${c.yFmt(q.y)}`]);
    });
    const w = 150, h = 16 + 15 * (lines.length - 1) + 6;
    const bx = best.X > c.Wd / 2 ? best.X - w - 8 : best.X + 8;
    const g = el.querySelector('.tipg');
    g.innerHTML = `<line x1="${best.X}" x2="${best.X}" y1="6" y2="${c.H - 20}" stroke="#9aa3b2" stroke-dasharray="3 3"/>
      <rect x="${bx}" y="8" width="${w}" height="${h}" rx="6" fill="#0f1115" stroke="#2e3340"/>
      <text x="${bx + 8}" y="22" style="fill:#f2f4f8;font-weight:700">${esc(lines[0])}</text>
      ${lines.slice(1).map(([col, t], i) => `<circle cx="${bx + 11}" cy="${33 + i * 15}" r="3.5" fill="${col}"/><text x="${bx + 19}" y="${37 + i * 15}" style="fill:#f2f4f8">${esc(t)}</text>`).join('')}`;
  },
  'muscle-info'(d) {
    const v = weeklyMuscleSets()[d.m] || 0, [lo, hi] = weeklyZone();
    toast(`${d.m} : ${plural(v, 'série')} cette semaine (zone ${lo}–${hi})`, 2600);
  },
});

/* ---------- Flash « nouveau record » ---------- */
function prFlash(title, detail) {
  const el = document.createElement('div');
  el.className = 'pr-flash';
  el.innerHTML = `<div class="pr-box"><div class="pr-img" style="background-image:url(img/flex.jpg)"></div>
    <div class="pr-t">${ic('trophy')} ${esc(title)}</div><div class="pr-d">${iconHTML(detail)}</div></div>`;
  el.addEventListener('click', () => el.remove());
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 1700);
  setTimeout(() => el.remove(), 2200);
}
