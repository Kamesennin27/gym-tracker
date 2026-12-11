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

/* ---------- Confettis (propres à chaque thème) ---------- */
// Noël : flocons et cadeaux ; Kawaii : cœurs qui montent ; Or : pièces ; etc. Vert : confettis classiques.
const FX_GLYPHS = {
  noel: ['❄', '❅', '❆', '❄', '🎁', '⭐'], kawaii: ['💖', '💗', '🎀', '✨', '💕', '🌸'],
  or: ['🪙', '✨', '⭐', '🪙'], glace: ['❄', '💎', '✧', '❅'], rouge: ['🔥', '💥', '🔥'], violet: ['✨', '🔮', '⭐', '💫'],
  nouvelan: ['🎆', '🥂', '✨', '🎇', '🍾', '⭐'], halloween: ['🎃', '💀', '👻', '🍬', '🕯️', '🎃'], toussaint: ['🍂', '🍁', '🍂', '✨', '🍁', '🌼'],
};
const FX_EMOJI = { vert: '🏆', rouge: '🔥', glace: '🧊', or: '👑', violet: '🔮', noel: '🎄', nouvelan: '🥂', halloween: '🎃', toussaint: '🍂', kawaii: '💖' };
const curTheme = () => state.settings.theme || 'vert';
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const th = curTheme(), G = FX_GLYPHS[th], up = th === 'kawaii';
  if (th === 'halloween' && typeof hwPrGhost === 'function') { hwPrGhost(); return; }   // record hanté : un spectre qui rit à la place des confettis
  const box = document.createElement('div');
  box.className = `confetti fx-${th}${G ? ' glyphs' : ''}${up ? ' up' : ''}`;
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < (G ? 42 : 70); i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    if (G) {
      s.textContent = G[i % G.length];
      s.style.fontSize = (14 + Math.random() * 16).toFixed(0) + 'px';
      if (th === 'noel' || th === 'glace') s.style.color = i % 3 ? '#e0f2fe' : '#bae6fd';
    } else s.style.background = COLORS[i % COLORS.length];
    s.style.animationDelay = Math.random() * (up ? 0.6 : 0.35) + 's';
    s.style.animationDuration = (th === 'noel' || th === 'glace' ? 2.6 : 1.6) + Math.random() * 1.3 + 's';
    s.style.setProperty('--dx', (Math.random() * 160 - 80).toFixed(0) + 'px');
    s.style.setProperty('--rot', (Math.random() * (G ? 240 : 900) - (G ? 120 : 450)).toFixed(0) + 'deg');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4500);
}

/* ---------- Sons (WebAudio, aucun fichier) ---------- */
const fxSoundOn = () => state.settings.fxSound !== false;
function tone(f, at, dur, o = {}) {
  if (!actx) return;
  const t = actx.currentTime + at, osc = actx.createOscillator(), g = actx.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur * 0.6));
  const v = o.vol || 0.25;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = osc.connect(g);
  if (o.lp) { const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; node = node.connect(lp); }
  node.connect(actx.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}
/** Cloche (Noël) : fondamentale + partiel inharmonique. */
const bell = (f, at, dur = 0.9, vol = 0.22) => { tone(f, at, dur, { vol }); tone(f * 2.76, at, dur * 0.45, { vol: vol * 0.35 }); tone(f * 5.4, at, dur * 0.2, { vol: vol * 0.12 }); };
/** Grelots : bruit filtré très court. */
function jingle(at, vol = 0.12) {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * 0.12), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = actx.createBufferSource(), hp = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 5500; g.gain.value = vol;
  src.connect(hp).connect(g).connect(actx.destination); src.start(actx.currentTime + at);
}
const pop = (f, at, vol = 0.25) => tone(f, at, 0.13, { vol, to: f * 1.9, glide: 0.08 });
const N = { C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, D6: 1174.7, E6: 1318.5, G6: 1568, C7: 2093 };

const PR_SOUNDS = {
  vert() { [N.C5, N.E5, N.G5].forEach((f, i) => tone(f, i * 0.09, 0.25, { type: 'triangle', vol: 0.3 })); tone(N.C6, 0.27, 0.7, { type: 'triangle', vol: 0.32 }); },
  rouge() { [110, 165, 220].forEach(f => tone(f, 0, 0.5, { type: 'sawtooth', vol: 0.14, lp: 1400 })); [220, 330, 440].forEach(f => tone(f, 0.22, 0.9, { type: 'sawtooth', vol: 0.13, lp: 2200 })); tone(60, 0, 0.35, { vol: 0.5, to: 40 }); },
  glace() { [N.G6, N.C7, 2637, 3136, N.E6].forEach((f, i) => tone(f, i * 0.11, 1.3, { vol: 0.12 })); },
  or() { tone(N.B5, 0, 0.09, { type: 'square', vol: 0.12 }); tone(N.E6, 0.08, 0.5, { type: 'square', vol: 0.12 }); tone(N.B5, 0.36, 0.09, { type: 'square', vol: 0.1 }); tone(N.E6, 0.44, 0.6, { type: 'square', vol: 0.1 }); },
  violet() { [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6].forEach((f, i) => { tone(f, i * 0.055, 0.6, { vol: 0.13 }); tone(f * 2, i * 0.055 + 0.03, 0.3, { vol: 0.04 }); }); },
  noel() {   // « Vive le vent » (air traditionnel) façon cloches + grelots
    const m = [[N.E5, 0], [N.E5, 0.16], [N.E5, 0.32], [N.E5, 0.64], [N.E5, 0.8], [N.E5, 0.96], [N.E5, 1.28], [N.G5, 1.44], [N.C5, 1.6], [N.D5, 1.76], [N.E5, 1.92]];
    m.forEach(([f, t], i) => bell(f, t, i === m.length - 1 ? 1.4 : 0.5));
    for (let t = 0; t < 2.2; t += 0.16) jingle(t, t % 0.32 < 0.01 ? 0.1 : 0.06);
  },
  kawaii() { [N.C6, N.E6, N.G6].forEach((f, i) => pop(f / 2, i * 0.1)); tone(N.C7, 0.34, 0.5, { vol: 0.1 }); tone(2637, 0.42, 0.6, { vol: 0.08 }); tone(3136, 0.5, 0.7, { vol: 0.06 }); },
};
PR_SOUNDS.nouvelan = PR_SOUNDS.or;
PR_SOUNDS.toussaint = () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.16, 1.4, 0.1)); };
PR_SOUNDS.halloween = () => { [784, 740, 698, 659, 622].forEach((f, i) => tone(f, i * 0.13, 0.4, { type: 'triangle', vol: 0.12 })); tone(98, 0.6, 1.1, { type: 'sawtooth', vol: 0.05 }); };

function prSound() { if (!fxSoundOn() || !actx) return; try { (PR_SOUNDS[curTheme()] || PR_SOUNDS.vert)(); } catch (e) { /* audio indisponible */ } }
/** Fin de repos / objectif du chrono : 3 signaux, au timbre du thème. Renvoie false pour le bip par défaut. */
function themedBeep() {
  if (!actx || !fxSoundOn()) return false;
  const th = curTheme();
  if (th === 'noel') { bell(N.A5, 0, 0.6, 0.3); bell(N.A5, 0.3, 0.6, 0.3); bell(N.E6, 0.6, 1, 0.3); jingle(0); jingle(0.3); jingle(0.6); return true; }
  if (th === 'kawaii') { pop(N.C6, 0, 0.4); pop(N.C6, 0.3, 0.4); pop(N.G6, 0.6, 0.4); return true; }
  return false;
}

/* ---------- Silhouette musculaire ---------- */
function muscleColor(v, lo, hi) {
  if (!v) return '#3a4440';
  if (v < lo) return `rgba(74,222,128,${(0.22 + 0.5 * v / lo).toFixed(2)})`;
  return v <= hi ? '#4ade80' : '#facc15';
}
function bodyMap(counts) {
  const [lo, hi] = weeklyZone();
  const opts = { color: v => muscleColor(v || 0, lo, hi), action: 'muscle-info' };
  return `<div class="recov-bodies vol-bodies"><div>${anatomy('front', counts, opts)}<span>Face</span></div><div>${anatomy('back', counts, opts)}<span>Dos</span></div></div>
    <div class="legend" style="justify-content:center">
      <span><span class="lg-dot" style="background:#3a4440"></span>0</span>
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
    if (m !== lastM) { labels += `<text x="${w * (cell + gap)}" y="11">${fmtDay(start + w * 7, { month: 'short' }).replace('.', '')}</text>`; lastM = m; }
    for (let d = 0; d < 7; d++) {
      const day = start + w * 7 + d;
      if (day > td) continue;
      const v = vol.get(day) || 0, lvl = v ? Math.min(4, 1 + Math.floor(3 * v / max)) : 0;
      rects += `<rect x="${w * (cell + gap)}" y="${14 + d * (cell + gap)}" width="${cell}" height="${cell}" rx="2.5" class="hm${lvl}"/>`;
    }
  }
  const n = state.sessions.filter(s => dayN(isoOf(s.start)) >= start).length;
  return `<svg class="heatmap" viewBox="0 0 ${weeks * (cell + gap)} ${14 + 7 * (cell + gap)}" role="img" aria-label="Calendrier d'activité : ${plural(n, 'séance')} sur 6 mois">${labels}${rects}</svg>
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
      <rect x="${bx}" y="8" width="${w}" height="${h}" rx="6" style="fill:var(--card);stroke:var(--line)"/>
      <text x="${bx + 8}" y="22" style="fill:var(--text);font-weight:700">${esc(lines[0])}</text>
      ${lines.slice(1).map(([col, t], i) => `<circle cx="${bx + 11}" cy="${33 + i * 15}" r="3.5" fill="${col}"/><text x="${bx + 19}" y="${37 + i * 15}" style="fill:var(--text)">${esc(t)}</text>`).join('')}`;
  },
  'muscle-info'(d) {
    const v = weeklyMuscleSets()[d.m] || 0, [lo, hi] = weeklyZone();
    toast(`${d.m} : ${plural(v, 'série')} cette semaine (zone ${lo}–${hi})`, 2600);
  },
});

/* ---------- Flash « nouveau record » ---------- */
function prFlash(title, detail, o = {}) {
  const th = curTheme();
  prSound();
  const el = document.createElement('div');
  el.className = `pr-flash fx-${th}${o.kind ? ' prk-' + o.kind : ''}`;
  const img = th === 'kawaii' && typeof mochiSVG === 'function'
    ? `<div class="pr-img pr-mochi">${mochiSVG(/OBJECTIF|COMPLET/.test(title) ? 'cheer' : 'trophy', 168)}</div>`
    : '<div class="pr-img" style="background-image:url(img/flex.jpg)"></div>';
  // bloc propre au type de record : charge qui s'écrase, jauge de force qui monte, compteur de reps
  const K = !o.kind ? '' : o.kind === 'load' ? `<div class="prk"><div class="prk-big">${o.big}</div><div class="prk-sub">${esc(o.sub || '')}</div></div>`
    : o.kind === 'e1rm' ? `<div class="prk"><div class="prk-big"><span class="prk-n">${fmt(o.from)}</span><i>${o.unit}</i></div><div class="prk-gauge"><i></i></div><div class="prk-sub">${esc(o.sub || '')}</div></div>`
    : `<div class="prk"><div class="prk-big"><span class="prk-n">${fmt(o.from)}</span><i>${o.unit}</i></div><div class="prk-sub">${esc(o.sub || '')}</div></div>`;
  el.innerHTML = `<div class="pr-box">${img}
    <div class="pr-t">${th === 'vert' || !FX_EMOJI[th] ? ic('trophy') : FX_EMOJI[th]} ${esc(title)}</div>${K}<div class="pr-d">${iconHTML(detail)}</div></div>`;
  el.addEventListener('click', () => el.remove());
  document.body.appendChild(el);
  if (o.kind === 'load') setTimeout(() => { document.body.classList.add('prk-shake'); setTimeout(() => document.body.classList.remove('prk-shake'), 450); }, 330);
  if (o.from != null && o.to != null) {
    // compteur : de l'ancien record au nouveau (les reps une par une, avec un petit rebond)
    const n = el.querySelector('.prk-n'), steps = o.kind === 'reps' ? Math.max(1, Math.round(o.to - o.from)) : 18;
    for (let i = 1; i <= steps; i++) setTimeout(() => {
      if (!n.isConnected) return;
      const v = o.from + (o.to - o.from) * i / steps;
      n.textContent = fmt(o.kind === 'reps' ? Math.round(v) : round(v, 0.5));
      if (o.kind === 'reps') { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
    }, 420 + i * (o.kind === 'reps' ? Math.min(260, 900 / steps) : 40));
  }
  const life = o.kind ? 2600 : 1700;
  setTimeout(() => el.classList.add('out'), life);
  setTimeout(() => el.remove(), life + 500);
}
