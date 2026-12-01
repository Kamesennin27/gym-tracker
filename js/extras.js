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
