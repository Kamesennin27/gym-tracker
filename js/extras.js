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
  const last = {};
  state.sessions.forEach(s => s.exercises.forEach(e => musclesOfEx(e.name).forEach(m => { last[m] = Math.max(last[m] || 0, s.end || s.start); })));
  const H = RECOVERY_DAYS * 24 * 3600e3, now = Date.now(), out = {};
  Object.entries(last).forEach(([m, t]) => { out[m] = Math.max(0, Math.min(1, (now - t) / H)); });
  return { lvl: out, last };
}
const recColor = v => v == null || v >= 1 ? '#4ade80' : v >= 0.5 ? '#fb923c' : '#ef4444';
function recoveryCard() {
  if (!state.sessions.length) return '';
  const { lvl, last } = recoveryLevels();
  const fig = (parts, label) => `<div class="body-fig"><svg viewBox="0 0 120 252">
      ${BODY_COMMON.map(s => shape(s, '#1f232c')).join('')}
      ${parts.map(([m, ...s]) => shape(s, recColor(lvl[m]), m)).join('')}
    </svg><span>${label}</span></div>`;
  const tired = Object.entries(lvl).filter(([, v]) => v < 1).sort((a, b) => a[1] - b[1]);
  const readyIn = m => { const h = Math.max(1, Math.ceil((last[m] + RECOVERY_DAYS * 24 * 3600e3 - Date.now()) / 3600e3)); return h >= 24 ? `${Math.round(h / 24 * 10) / 10} j`.replace('.', ',') : `${h} h`; };
  return `<div class="card recov-card">
    <div class="ex-head"><div><div class="hero-k">Récupération</div><b style="font-size:18px">${tired.length ? `${plural(tired.length, 'muscle')} en récupération` : 'Tout est prêt 💪'}</b></div>
      <button class="icon-sm" data-action="recov-toggle" aria-label="Afficher">${ui.recovOpen ? '▴' : '▾'}</button></div>
    ${ui.recovOpen ? `<div class="body-map recov-map">${fig(BODY_FRONT, 'Face')}${fig(BODY_BACK, 'Dos')}</div>
      <div class="legend" style="justify-content:center"><span><span class="lg-dot" style="background:#ef4444"></span>fatigué</span><span><span class="lg-dot" style="background:#fb923c"></span>presque prêt</span><span><span class="lg-dot" style="background:#4ade80"></span>prêt</span></div>` : ''}
    ${tired.length ? `<div class="recov-chips">${tired.slice(0, 6).map(([m, v]) => `<span style="border-color:${recColor(v)}">${m} <b>${Math.round(v * 100)} %</b> · prêt dans ${readyIn(m)}</span>`).join('')}</div>` : ''}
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
});
