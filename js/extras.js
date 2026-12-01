'use strict';

/* =========================================================
   Extras : annulation, story de séance, récap de la semaine,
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

/* ---------- Story de séance (image 1080×1920 à partager) ---------- */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

async function sessionStory(s) {
  const W = 1080, H = 1920, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#050607'; x.fillRect(0, 0, W, H);
  const prog = state.programs.find(p => p.id === s.programId);
  const hasPR = sessionPRs(s) > 0;
  try {
    const img = await loadImg(`img/${hasPR ? 'flex' : programArt(prog)}.jpg`);
    x.drawImage(img, -60, 0, W + 120, W + 120);
  } catch (e) { /* pas d'image */ }
  const g = x.createLinearGradient(0, 620, 0, 1240);
  g.addColorStop(0, 'rgba(5,6,7,0)'); g.addColorStop(1, 'rgba(5,6,7,1)');
  x.fillStyle = g; x.fillRect(0, 600, W, 660);
  const F = (w, size) => `${w} ${size}px ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif`;
  const gt = x.createLinearGradient(0, 0, 0, 260);
  gt.addColorStop(0, 'rgba(5,6,7,.9)'); gt.addColorStop(1, 'rgba(5,6,7,0)');
  x.fillStyle = gt; x.fillRect(0, 0, W, 260);
  // en-tête
  x.fillStyle = '#4ade80'; x.font = F(800, 40); x.fillText('GYM TRACKER', 72, 110);
  x.fillStyle = 'rgba(255,255,255,.7)'; x.font = F(600, 36);
  x.fillText(fmtDate(s.start, { weekday: 'long', day: 'numeric', month: 'long' }), 72, 165);
  // titre
  x.fillStyle = '#fff'; x.font = F(900, 128);
  x.fillText(s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name, 72, 1130);
  // statistiques
  const stats = [[fmtDur(s.end - s.start), 'durée'], [String(sessionSets(s)), 'séries'], [fmtK(sessionVolume(s)), 'soulevés']];
  stats.forEach(([v, l], i) => {
    const cx = 72 + i * 320;
    roundRect(x, cx, 1200, 290, 190, 32); x.fillStyle = 'rgba(255,255,255,.07)'; x.fill();
    x.fillStyle = '#fff'; x.font = F(800, 62); x.fillText(v, cx + 28, 1300);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.font = F(600, 32); x.fillText(l, cx + 28, 1350);
  });
  // records ou meilleurs exercices
  const prs = [];
  s.exercises.forEach(e => e.sets.filter(t => t.pr).forEach(t => prs.push([e.name, t])));
  const lines = prs.length ? prs.slice(0, 4).map(([n, t]) => ['🏆 ' + n, `${fmt(t.w)} kg × ${t.r}`])
    : s.exercises.slice(0, 4).map(e => { const b = e.sets.reduce((a, t) => ((t.w || 0) > (a.w || 0) ? t : a), e.sets[0]); return [e.name, b.w ? `${fmt(b.w)} kg × ${b.r}` : `${b.r} reps`]; });
  x.fillStyle = hasPR ? '#facc15' : '#4ade80'; x.font = F(800, 38);
  x.fillText(hasPR ? `${plural(prs.length, 'NOUVEAU RECORD').toUpperCase()}` : 'AU PROGRAMME', 72, 1480);
  lines.forEach(([n, v], i) => {
    const y = 1560 + i * 82;
    x.fillStyle = '#fff'; x.font = F(700, 44); x.fillText(n.length > 24 ? n.slice(0, 23) + '…' : n, 72, y);
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = F(700, 44); x.textAlign = 'right'; x.fillText(v, W - 72, y); x.textAlign = 'left';
  });
  // pied
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = F(600, 30);
  x.fillText(`${state.profile.emoji || '💪'} ${state.profile.name || ''}`, 72, H - 70);
  return new Promise(res => c.toBlob(res, 'image/png'));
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
  async 'share-story'(d) {
    const s = state.sessions.find(x => x.id === d.id);
    if (!s) return;
    toast('Création de l\'image…');
    const blob = await sessionStory(s);
    const file = new File([blob], `seance-${isoOf(s.start)}.png`, { type: 'image/png' });
    hideToast();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
  },
  'recap-close'(d) { state.seen = { ...(state.seen || {}), [d.k]: Date.now() }; save(); render(); },
  'nudge-later'() { state.seen = { ...(state.seen || {}), backupNudge: Date.now() }; save(); render(); },
  'ex-quick'(d) { exQuick(d.name); },
});
