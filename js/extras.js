'use strict';

/* =========================================================
   Extras : annulation, récap de la semaine,
   historique express en séance, rappel de sauvegarde.
   ========================================================= */

/* ---------- Annuler (au lieu de « es-tu sûr ? ») ---------- */
let undoFn = null, undoTimer = null;
function toastUndo(msg, restore, ms = 5000) {
  const t = $('#toast');
  t.innerHTML = '';
  const span = document.createElement('span'); span.textContent = msg;
  const btn = document.createElement('button'); btn.className = 'undo-btn'; btn.textContent = 'Annuler';
  t.append(span, btn);
  t.classList.add('show', 'has-undo');
  undoFn = restore;
  clearTimeout(toast._t); clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { t.classList.remove('show', 'has-undo'); undoFn = null; }, ms);
  btn.onclick = () => {
    if (undoFn) { undoFn(); undoFn = null; save(); render(); haptic(); }
    t.classList.remove('show', 'has-undo');
  };
}
/** Supprime un élément d'un tableau d'état et propose de l'annuler. */
function removeWithUndo(getArr, setArr, pred, msg) {
  const arr = getArr(), idx = arr.findIndex(pred);
  if (idx < 0) return;
  const item = arr[idx];
  setArr(arr.filter((_, i) => i !== idx));
  save(); render();
  toastUndo(msg, () => { const a = getArr().slice(); a.splice(Math.min(idx, a.length), 0, item); setArr(a); });
}

/* ---------- Récap de la semaine ---------- */
function weekRecap(offset = 1) {
  const mon = dayN(mondayOf(todayISO())) - 7 * offset;
  const inW = (from) => state.sessions.filter(s => { const d = dayN(isoOf(s.start)); return d >= from && d < from + 7; });
  const cur = inW(mon), prev = inW(mon - 7);
  const vol = ss => sum(ss.map(sessionVolume));
  const prs = sum(cur.map(sessionPRs));
  const muscles = {};
  cur.forEach(s => s.exercises.forEach(e => { const m = muscleOf(e.name); if (m !== 'Autre') muscles[m] = (muscles[m] || 0) + e.sets.length; }));
  const top = Object.entries(muscles).sort((a, b) => b[1] - a[1])[0];
  return { mon, n: cur.length, pn: prev.length, vol: vol(cur), pvol: vol(prev), prs, top, goal: state.settings.weeklyGoal || 0 };
}
function recapCard() {
  const r = weekRecap(1);
  const key = 'recap:' + r.mon;
  if (!r.n || (state.seen || {})[key]) return '';
  const dv = r.pvol ? (r.vol - r.pvol) / r.pvol : null;
  const verdict = r.goal && r.n >= r.goal ? '🎯 Objectif hebdo tenu, bravo !' : r.goal ? `${r.n}/${r.goal} séances : on vise mieux cette semaine 💪` : '';
  return `<div class="card recap art-card">${art('cercle', 'faint')}
    <div class="ex-head"><div><div class="hero-k">Ta semaine</div><b style="font-size:20px">du ${fmtDay(r.mon)} au ${fmtDay(r.mon + 6)}</b></div>
      <button class="icon-sm" data-action="recap-close" data-k="${key}" aria-label="Fermer">✕</button></div>
    <div class="sum-grid">
      <div><div class="big-num">${r.n}</div><div class="muted">séances${r.pn ? ` (${r.n >= r.pn ? '+' : ''}${r.n - r.pn})` : ''}</div></div>
      <div><div class="big-num">${fmtK(r.vol)}</div><div class="muted">${dv != null ? `<span class="${dv >= 0 ? 'down' : 'up'}">${fmtPct(dv)}</span>` : 'volume'}</div></div>
      <div><div class="big-num">${r.prs}</div><div class="muted">records</div></div>
    </div>
    ${r.top ? `<p class="muted" style="margin:4px 0 0;font-size:14px">Muscle le plus travaillé : <b style="color:var(--text)">${r.top[0]}</b> (${plural(r.top[1], 'série')})</p>` : ''}
    ${verdict ? `<p style="margin:6px 0 0;font-size:14px">${verdict}</p>` : ''}
  </div>`;
}

/* ---------- Historique express (panneau en séance) ---------- */
function exQuick(name) {
  const H = exHistory(name), last = H.slice(-5).reverse();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet exq">
    <div class="sheet-grab"></div>
    <h3 class="sheet-title">${esc(name)}</h3>
    ${H.length ? `<p class="sheet-text">1RM actuel ≈ <b style="color:var(--accent)">${fmt(round(currentE1RM(name, H), 0.5))} kg</b> · record ${fmt(round(Math.max(...H.map(h => h.best)), 0.5))} kg</p>
      ${H.some(h => h.best) ? `<div class="card" style="margin-bottom:10px">${chart({ series: [{ label: '1RM estimé', pts: H.slice(-20).map(h => ({ x: h.day, y: h.best })) }], aria: 'Progression', height: 150 })}</div>` : ''}
      ${last.map(h => `<div class="list-row"><span>${fmtDate(h.date)}</span><span class="muted" style="text-align:right">${setsStr(h.sets)}</span></div>`).join('')}`
      : '<p class="sheet-text">Pas encore d\'historique sur cet exercice.</p>'}
    <div class="sheet-btns" style="margin-top:12px"><button class="btn" data-r="close">Fermer</button></div></div>`;
  const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-r]')) close(); });
  document.body.appendChild(bg);
}

/* ---------- Rappel de sauvegarde ---------- */
function backupNudge() {
  if (state.cloud && state.cloud.key) return '';
  if (state.sessions.length < 3) return '';
  const last = Math.max(state.lastExport || 0, (state.seen || {}).backupNudge || 0);
  if (Date.now() - last < 14 * 864e5) return '';
  return `<div class="card nudge"><span style="font-size:26px">🛟</span>
    <div style="flex:1"><b>Protège tes ${state.sessions.length} séances</b><div class="muted" style="font-size:13px">Active la sauvegarde cloud : si tu changes de téléphone, tout est récupérable.</div></div>
    <div style="display:flex;flex-direction:column;gap:6px"><button class="btn small primary" data-action="tab" data-tab="reglages">Activer</button><button class="btn small ghost" data-action="nudge-later">Plus tard</button></div></div>`;
}

Object.assign(actions, {
  'recap-close'(d) { state.seen = { ...(state.seen || {}), [d.k]: Date.now() }; save(); render(); },
  'nudge-later'() { state.seen = { ...(state.seen || {}), backupNudge: Date.now() }; save(); render(); },
  'ex-quick'(d) { exQuick(d.name); },
});

/* =========================================================
   Carte de récupération musculaire (accueil)
   ========================================================= */
/** % de récupération par muscle (0 → 1) d'après la fin réelle des séances. */
function recoveryLevels() {
  const last = {}, by = {};
  state.sessions.forEach(s => s.exercises.forEach(e => musclesOfEx(e.name).forEach(m => {
    const t = s.end || s.start;
    if (!last[m] || t > last[m]) { last[m] = t; by[m] = s.name; }
  })));
  const H = RECOVERY_DAYS * 24 * 3600e3, now = Date.now(), out = {};
  Object.entries(last).forEach(([m, t]) => { out[m] = Math.max(0, Math.min(1, (now - t) / H)); });
  return { lvl: out, last, by };
}
/** Rouge (0) → orange (0,5) → vert (1), en continu ; gris si jamais travaillé. */
function recColor(v, a = 1) {
  if (v == null) return `rgba(60,70,64,${a})`;
  const h = v >= 1 ? 142 : v < 0.5 ? v * 2 * 32 : 32 + Math.pow((v - 0.5) * 2, 1.8) * 70;
  return `hsla(${h.toFixed(0)}, 82%, ${v >= 1 ? 52 : 56}%, ${a})`;
}
const readyIn = (last, m) => {
  const h = Math.ceil((last[m] + RECOVERY_DAYS * 24 * 3600e3 - Date.now()) / 3600e3);
  if (h <= 0) return 'prêt';
  return h >= 24 ? `prêt dans ${String(Math.round(h / 24 * 10) / 10).replace('.', ',')} j` : `prêt dans ${h} h`;
};

/* Silhouette anatomique (moitié gauche, miroir pour la droite) */
const ANAT_BASE = `
  <circle cx="60" cy="20" r="12.5"/>
  <path d="M54 30 h12 v12 h-12z"/>
  <path d="M36 46 C46 41 74 41 84 46 C91 58 89 92 83 122 L77 130 H43 L37 122 C31 92 29 58 36 46Z"/>
  <path id="armL" d="M35 50 C27 50 22 58 22 70 L20 102 C17 116 16 128 17 140 L25 142 C29 128 33 114 35 102 L38 66Z"/>
  <use href="#armL" transform="translate(120 0) scale(-1 1)"/>
  <circle cx="20" cy="148" r="6"/><circle cx="100" cy="148" r="6"/>
  <path id="legL" d="M43 126 H60 L59 140 C58 168 57 186 56 198 C55 214 54 228 53 242 H42 C41 226 40 212 40 198 C37 172 38 146 43 126Z"/>
  <use href="#legL" transform="translate(120 0) scale(-1 1)"/>
  <ellipse cx="47" cy="247" rx="8" ry="4"/><ellipse cx="73" cy="247" rx="8" ry="4"/>`;
const ANAT = {
  front: [
    ['Épaules', 'M41 48 C33 47 25 53 24 63 C23 70 25 76 28 79 C30 70 34 62 42 57Z', true],
    ['Pectoraux', 'M43 55 C49 50 56 50 59.5 52 L59.5 72 C53 76 45 75 40 70 C38 64 39 59 43 55Z', true],
    ['Biceps', 'M27 82 C24 90 24 98 27 104 C31 106 35 104 36 97 C37 90 36 84 33 80 C31 78 29 79 27 82Z', true],
    ['Abdos', 'M50 76 H70 C71 90 71 104 69 116 C63 120 57 120 51 116 C49 104 49 90 50 76Z', false],
    ['Quadriceps', 'M43 130 C39 144 39 164 42 182 C45 189 52 190 56 186 C58.5 170 59.5 150 58.5 132 C53 128 47 128 43 130Z', true],
    ['Mollets', 'M44 202 C42 213 43 226 45 236 H51 C53.5 225 54 212 52 202 C49 199 46 199 44 202Z', true],
  ],
  back: [
    ['Dos', 'M49 38 C53 43 56 45 59.5 45 L59.5 62 C53 58 46 54 40 50 C42 45 45 41 49 38Z', true],
    ['Épaules', 'M41 48 C33 47 25 53 24 63 C23 70 25 76 28 79 C30 70 34 62 42 57Z', true],
    ['Dos', 'M41 62 C47 59 54 61 59.5 64 L59.5 104 C52 102 46 96 42 86 C39 78 39 70 41 62Z', true],
    ['Dos', 'M52 106 H68 V122 H52Z', false],
    ['Triceps', 'M27 80 C24 88 24 98 27 104 C31 106 35 104 36 97 C37 89 36 83 34 79 C31 77 29 78 27 80Z', true],
    ['Fessiers', 'M43 124 C40 133 42 143 50 147 C56 148 59.5 144 59.5 137 L59.5 124 C54 121 48 121 43 124Z', true],
    ['Ischios', 'M43 151 C40 162 40 176 43 188 C47 192 53 191 56 187 C58 175 58 162 57 151 C52 148 47 148 43 151Z', true],
    ['Mollets', 'M43 199 C40 209 41 223 44 234 H52 C56 223 56 209 53 199 C50 196 46 196 43 199Z', true],
  ],
};
function anatomy(side, lvl) {
  const parts = ANAT[side].map(([m, d, mirror]) => {
    const v = lvl[m], cls = `mz${v != null && v < 0.5 ? ' tired' : ''}`;
    const attrs = `fill="${recColor(v)}" class="${cls}" data-action="recov-info" data-m="${m}"`;
    return `<path d="${d}" ${attrs}/>${mirror ? `<path d="${d}" transform="translate(120 0) scale(-1 1)" ${attrs}/>` : ''}`;
  }).join('');
  const lines = side === 'front' ? '<path d="M60 78 V116 M51 89 H69 M51 102 H69" class="anat-line"/>' : '<path d="M60 46 V104" class="anat-line"/>';
  return `<svg viewBox="0 0 120 256" class="anat"><g class="anat-base">${ANAT_BASE}</g>${parts}${lines}</svg>`;
}

function recoveryCard() {
  if (!state.sessions.length) return '';
  const { lvl, last } = recoveryLevels();
  const trained = Object.keys(lvl);
  // prochaine séance prévue et état de ses muscles principaux
  const pr = planCycle().length ? projection(7) : null;
  const nextIso = pr ? [...pr.keys()].find(k => pr.get(k) !== 'rest') : null;
  const np = nextIso ? state.programs.find(p => p.id === pr.get(nextIso)) : null;
  const ms = np ? [...primaryOfProgram(np)] : trained;
  const ready = ms.length ? Math.min(...ms.map(m => lvl[m] ?? 1)) : 1;
  const r = 40, C = 2 * Math.PI * r;
  const tiredN = trained.filter(m => lvl[m] < 1).length;
  const rows = trained.sort((a, b) => lvl[a] - lvl[b]);
  return `<div class="card recov-card">
    <div class="recov-top">
      <svg class="recov-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="gr-bg"/>
        <circle cx="50" cy="50" r="${r}" class="gr-fg" style="stroke:${recColor(ready)};stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - ready)).toFixed(1)}"/>
        <text x="50" y="55" class="gr-t">${Math.round(ready * 100)}%</text></svg>
      <div style="flex:1;min-width:0">
        <div class="hero-k">Récupération</div>
        <b style="font-size:18px">${np ? `Prêt pour ${esc(np.name)}` : tiredN ? `${plural(tiredN, 'muscle')} en récupération` : 'Tout est prêt'}</b>
        <div class="muted" style="font-size:13px">${ready >= 1 ? 'Muscles reposés : fonce 💪' : ready >= 0.5 ? 'Presque prêt : échauffe-toi bien' : 'Encore fatigué : séance légère ou autre groupe'}</div>
      </div>
    </div>
    <div class="recov-bodies">${anatomy('front', lvl)}${anatomy('back', lvl)}</div>
    <div class="recov-scale"><span>Fatigué</span><i></i><span>Prêt</span></div>
    <button class="recov-more" data-action="recov-toggle">${ui.recovOpen ? 'Masquer le détail ▴' : `Détail par muscle ▾`}</button>
    ${ui.recovOpen ? `<div class="recov-list">${rows.map(m => `
      <div class="recov-row" data-action="recov-info" data-m="${m}"><span>${m}</span>
        <div class="recov-bar"><div style="width:${Math.max(4, lvl[m] * 100).toFixed(0)}%;background:${recColor(lvl[m])}"></div></div>
        <b style="color:${recColor(lvl[m])}">${Math.round(lvl[m] * 100)}%</b><small>${readyIn(last, m)}</small></div>`).join('')}</div>` : ''}
  </div>`;
}

/* =========================================================
   Gestes sur les séries : → valider, ← supprimer
   ========================================================= */
let sw = null;
document.addEventListener('touchstart', e => {
  const row = e.target.closest('.set');
  if (!row || e.target.closest('input') || !row.id) { sw = null; return; }
  const t = e.touches[0];
  sw = { row, x: t.clientX, y: t.clientY, dx: 0, lock: null };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (sw.lock == null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) sw.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (sw.lock !== 'x') return;
  sw.dx = dx;
  sw.row.style.transform = `translateX(${dx}px)`;
  sw.row.classList.toggle('sw-ok', dx > 70);
  sw.row.classList.toggle('sw-del', dx < -70);
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!sw) return;
  const { row, dx, lock } = sw; sw = null;
  row.style.transform = ''; row.classList.remove('sw-ok', 'sw-del');
  if (lock !== 'x' || !state.active) return;
  const [, ei, si] = row.id.split('-').map(Number);
  if (dx > 70) { haptic(); actions['toggle-set']({ ei: String(ei), si: String(si) }); }
  else if (dx < -70) {
    haptic();
    const ex = state.active.exercises[ei], set = ex.sets[si];
    ex.sets.splice(si, 1); recomputePR(ex); save(); render();
    toastUndo(`Série ${si + 1} supprimée`, () => { if (state.active && state.active.exercises[ei] === ex) { ex.sets.splice(si, 0, set); recomputePR(ex); } });
  }
});

/* =========================================================
   Stats de séance en direct
   ========================================================= */
function liveStats() {
  const a = state.active;
  const vol = sum(a.exercises.map(e => volumeOf(e.sets.filter(s => s.done))));
  const left = sum(a.exercises.map(e => e.sets.filter(s => !s.done).length * ((e.rest || state.settings.defaultRest) + 45)));
  const end = new Date(Date.now() + left * 1000);
  return `<div class="live-stats">
    <div><b>${fmtK(vol)}</b><span>soulevés</span></div>
    <div><b>${left ? end.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '✓'}</b><span>${left ? 'fin estimée' : 'terminé'}</span></div>
    <div><b>${sum(a.exercises.map(e => e.sets.filter(s => s.pr).length))}</b><span>records</span></div>
  </div>`;
}

/* =========================================================
   Compte à rebours 3-2-1 en fin de repos
   ========================================================= */
let lastCount = null;
function countdownTick(rem) {
  if (rem === lastCount) return;
  lastCount = rem;
  if (rem > 3 || rem < 0 || document.visibilityState !== 'visible' || document.querySelector('.sheet-bg,.pr-flash')) return;
  const el = document.createElement('div');
  el.className = 'countdown' + (rem === 0 ? ' go' : '');
  el.textContent = rem === 0 ? 'GO' : rem;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
  if (rem > 0) haptic();
}

Object.assign(actions, {
  'recov-toggle'() { ui.recovOpen = !ui.recovOpen; render(); },
  'recov-info'(d) {
    const { lvl, last, by } = recoveryLevels(), v = lvl[d.m];
    if (v == null) { toast(`${d.m} : pas encore travaillé`); return; }
    const when = new Date(last[d.m]), dd = today() - dayN(isoOf(last[d.m]));
    toast(`${d.m} · ${Math.round(v * 100)} % · ${by[d.m]} ${dd === 0 ? "aujourd'hui" : dd === 1 ? 'hier' : fmtDate(when, { weekday: 'long' })} · ${readyIn(last, d.m)}`, 3500);
  },
});
