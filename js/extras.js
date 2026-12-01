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

/* Silhouette anatomique : viewBox 200×420, moitié gauche dessinée puis miroir */
const ANAT_SIL = 'M100 72 L88 68 C76 71 60 72 49 79 C38 86 34 99 34 114 C32 134 33 152 35 168 C29 186 25 202 25 220 L28 238 C30 246 38 246 40 238 C44 216 50 198 55 180 C59 168 62 152 64 138 C67 154 68 174 67 198 C62 218 59 244 60 270 C60 292 62 306 64 318 C60 340 61 362 66 382 L62 396 C70 402 82 400 86 394 L86 382 C90 360 92 338 90 318 C94 298 96 278 96 258 L100 236 Z';
const ANAT = {
  front: [
    // [muscle, chemin, miroir]
    ['Épaules', 'M72 78 C58 76 45 84 42 100 C40 112 43 121 48 126 C50 110 57 97 72 90Z', true],
    ['Pectoraux', 'M74 88 C83 81 94 80 99 82 L99 120 C90 126 77 124 69 116 C64 106 66 95 74 88Z', true],
    ['Biceps', 'M45 128 C40 139 40 153 44 163 C50 168 57 164 59 153 C60 141 58 131 53 124 C50 121 47 123 45 128Z', true],
    ['Avant-bras', 'M41 169 C35 183 32 199 33 215 L41 218 C47 201 52 185 55 171 C51 166 45 165 41 169Z', true],
    ['Abdos', 'M86 126 H98 V141 H86Z M86 144 H98 V159 H86Z M86 162 H98 V177 H86Z M87 180 H98 V200 C93 199 89 192 87 180Z', true],
    ['Abdos', 'M70 122 C74 140 77 162 81 186 L85 196 L84 128 C79 126 74 124 70 122Z', true],
    ['Quadriceps', 'M73 214 C64 234 62 264 66 293 C70 305 80 307 86 300 C90 279 92 249 90 222 C85 214 79 211 73 214Z', true],
    ['Quadriceps', 'M91 262 C97 270 99 285 95 299 C91 301 88 297 88 290Z', true],
    ['Quadriceps', 'M93 214 C98 221 99 237 98 253 C94 248 91 237 91 223Z', true],
    ['Mollets', 'M74 320 C70 338 71 361 76 379 L84 379 C88 361 89 339 86 320 C82 315 77 315 74 320Z', true],
  ],
  back: [
    ['Dos', 'M88 62 C93 70 96 74 99.5 74 L99.5 124 C90 111 80 98 66 88 C70 77 78 69 88 62Z', true],
    ['Épaules', 'M72 78 C58 76 45 84 42 100 C40 112 43 121 48 126 C50 110 57 97 72 90Z', true],
    ['Dos', 'M68 106 C78 112 90 119 99.5 124 L99.5 178 C90 174 80 162 74 148 C68 134 66 120 68 106Z', true],
    ['Dos', 'M88 180 C92 188 96 193 99.5 195 L99.5 214 C93 212 88 205 86 195Z', true],
    ['Triceps', 'M45 126 C39 138 39 153 43 163 C49 169 57 165 59 153 C61 141 59 129 53 121 C50 119 47 121 45 126Z', true],
    ['Avant-bras', 'M41 169 C35 183 32 199 33 215 L41 218 C47 201 52 185 55 171 C51 166 45 165 41 169Z', true],
    ['Fessiers', 'M70 207 C63 222 66 242 78 249 C88 253 99.5 247 99.5 235 L99.5 207 C90 200 78 200 70 207Z', true],
    ['Ischios', 'M70 255 C64 273 64 291 68 305 C74 311 84 311 90 305 C94 291 94 271 92 255 C84 251 76 251 70 255Z', true],
    ['Mollets', 'M70 318 C64 332 66 352 72 364 C78 368 86 364 88 354 C90 340 88 324 84 316 C80 312 74 312 70 318Z', true],
  ],
};
let anatSeq = 0;
function anatomy(side, lvl) {
  const id = 'a' + (++anatSeq);
  const mir = d => `<path d="${d}" transform="translate(200 0) scale(-1 1)"`;
  const parts = ANAT[side].map(([m, d, mirror]) => {
    const v = lvl[m], tracked = MUSCLES.includes(m);
    const fill = tracked ? recColor(v) : 'rgba(70,82,75,1)';
    const attrs = tracked ? `class="mz${v != null && v < 0.5 ? ' tired' : ''}" data-action="recov-info" data-m="${m}"` : 'class="mz-n"';
    const one = dd => `<path d="${dd}" fill="${fill}" ${attrs}/><path d="${dd}" fill="url(#${id}g)" class="gloss"/>`;
    return one(d) + (mirror ? `${mir(d)} fill="${fill}" ${attrs}/>${mir(d)} fill="url(#${id}g)" class="gloss"/>` : '');
  }).join('');
  return `<svg viewBox="0 0 200 420" class="anat">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/>
      </linearGradient>
      <filter id="${id}r" x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
    </defs>
    <g class="anat-rim" filter="url(#${id}r)"><ellipse cx="100" cy="34" rx="17" ry="21"/><path d="${ANAT_SIL}"/>${mir(ANAT_SIL)}/></g>
    <g class="anat-base"><ellipse cx="100" cy="34" rx="17" ry="21"/><path d="M90 50 H110 V72 H90Z"/><path d="${ANAT_SIL}"/>${mir(ANAT_SIL)}/></g>
    ${parts}
    <path d="M100 82 V120 M100 126 V200" class="anat-line"/>
  </svg>`;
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
