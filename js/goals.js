'use strict';

/* =========================================================
   Objectifs datés : « 100 kg au couché avant juin ».
   Mesurés sur le 1RM estimé (comme les niveaux et les courbes),
   avec le rythme à tenir comparé au rythme réel.
   state.goals = [{ id, ex, kg, date:'AAAA-MM-JJ', created:dayN, start:kg, done:dayN|null }]
   ========================================================= */

const goalsList = () => (state.goals = state.goals || []);
const GOAL_MS = { ahead: ['ahead', 'En avance 🚀'], ok: ['ok', 'Dans les temps'], late: ['late', 'En retard'], wait: ['wait', 'Rythme à mesurer'], done: ['done', 'Atteint 🎉'], over: ['over', 'Échéance passée'] };

/** Tout ce qu'il faut savoir sur un objectif à l'instant T. */
function goalInfo(g) {
  const H = exHistory(g.ex), now = H.length ? currentE1RM(g.ex, H) : 0;
  const end = dayN(g.date), t = today(), daysLeft = end - t, weeksLeft = Math.max(daysLeft / 7, 0.01);
  const span = Math.max(1, g.kg - g.start), pct = Math.max(0, Math.min(100, 100 * (now - g.start) / span));
  const tr = liftTrend(H), need = Math.max(0, (g.kg - now) / weeksLeft);
  const out = { g, now, daysLeft, weeksLeft, pct, need, tr, eta: tr ? etaDay(tr, g.kg) : null };
  if (g.done) out.st = GOAL_MS.done;
  else if (daysLeft < 0) out.st = GOAL_MS.over;
  else if (!tr) out.st = GOAL_MS.wait;
  else if (tr.perWeek >= need * 1.15) out.st = GOAL_MS.ahead;
  else if (tr.perWeek >= need * 0.85) out.st = GOAL_MS.ok;
  else out.st = GOAL_MS.late;
  // charge concrète de la semaine : le 1RM visé dans 7 jours, ramené à la fourchette de reps du programme
  const { rr } = programRepsFor(g.ex), reps = rr ? rr.min : 5;
  out.weekReps = reps;
  out.weekKg = floorTo(loadFor(Math.min(g.kg, now + need), reps), stepFor(g.ex));
  return out;
}
/** Effort demandé, en % du 1RM par semaine : au-delà de ~1,5 %/sem, c'est très ambitieux. */
const goalEffort = (need, now) => (now > 0 ? (100 * need) / now : 0);

function goalRow(I) {
  const g = I.g, [cls, lbl] = I.st, pace = n => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(Math.round(n * 10) / 10))} kg/sem`;
  let txt = '';
  if (cls === 'done') txt = `Atteint le ${fmtDay(g.done, { day: 'numeric', month: 'long' })}, bravo !`;
  else if (cls === 'over') txt = `Échéance du ${fmtDay(dayN(g.date), { day: 'numeric', month: 'long' })} passée, à ${fmt(round(I.now, 0.5))} kg. Repousse-la ou fixe une nouvelle cible.`;
  else {
    txt = `À tenir : <b>${pace(I.need)}</b>`;
    if (I.tr) txt += ` · ton rythme : <b class="${cls === 'late' ? 'warn-t' : 'ok-t'}">${pace(I.tr.perWeek)}</b>`;
    else txt += ` · encore quelques séances pour mesurer ton rythme`;
    if (cls === 'late') txt += I.eta ? `<br>À ce rythme : ${fmt(g.kg)} kg ${etaText(I.eta)}.` : `<br>À ce rythme, l'objectif n'est pas en vue : vise plus loin ou relance avec un nouveau cycle.`;
    else if (cls === 'ahead' && I.eta) txt += `<br>À ce rythme : atteint ${etaText(I.eta)}.`;
    if (I.need > 0) txt += `<br>Cette semaine, vise ≈ <b>${fmt(I.weekKg)} kg × ${I.weekReps}</b>.`;
  }
  return `<div class="goal-row ${cls}">
    <div class="ex-head"><button class="link-btn" data-action="open-ex" data-name="${esc(g.ex)}"><b>${esc(g.ex)}</b> · ${fmt(g.kg)} kg</button>
      <span class="goal-st ${cls}">${lbl}</span></div>
    <div class="fc-bar goal-bar"><span style="width:${(cls === 'done' ? 100 : I.pct).toFixed(0)}%"></span><i>${fmt(round(g.start, 0.5))}</i><i>${fmt(g.kg)}</i></div>
    <div class="muted goal-meta">${cls === 'done' ? '' : `1RM actuel <b>${fmt(round(I.now, 0.5))} kg</b> · `}${I.daysLeft >= 0 && cls !== 'done' ? `${I.daysLeft >= 14 ? plural(Math.round(I.weeksLeft), 'semaine') + ' restantes' : plural(I.daysLeft, 'jour') + (I.daysLeft > 1 ? ' restants' : ' restant')} (${fmtDay(dayN(g.date), { day: 'numeric', month: 'short' })})` : ''}</div>
    <div class="goal-txt">${txt}</div>
    <div class="goal-act"><button class="btn small ghost" data-action="goal-edit" data-id="${g.id}">Modifier</button><button class="btn small ghost" data-action="goal-del" data-id="${g.id}">${cls === 'done' ? 'Archiver' : 'Supprimer'}</button></div>
  </div>`;
}

function goalsCard(only) {
  const list = goalsList().filter(g => !only || keyEx(g.ex) === keyEx(only));
  if (!list.length) {
    if (only) return '';
    return `<div class="card goal-cta"><b>🎯 Fixe-toi un objectif daté</b><p class="muted" style="font-size:14px;margin:4px 0 10px">Par exemple « 100 kg au couché avant juin ». L'app te dit le rythme à tenir, la charge à viser chaque semaine et si tu es dans les temps.</p>
      <button class="btn small primary" data-action="goal-new" style="margin:0">+ Nouvel objectif</button></div>`;
  }
  const rows = list.map(goalInfo).sort((a, b) => (a.g.done ? 1 : 0) - (b.g.done ? 1 : 0) || a.daysLeft - b.daysLeft);
  return `<span class="label">${only ? 'Mon objectif' : 'Mes objectifs'}</span><div class="card goals">${rows.map(goalRow).join('')}
    ${only ? '' : `<button class="btn small" data-action="goal-new" style="margin:10px 0 0;width:100%">+ Nouvel objectif</button>`}</div>`;
}

/** Feuille de création / modification, avec aperçu du rythme en direct. */
function openGoalSheet(g0) {
  return new Promise(resolve => {
    const names = allExerciseNames().filter(n => exKind(n) === 'reps');
    const ex0 = g0.ex || names[0] || '';
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    const def = isoOf(Date.now() + 84 * 864e5), min = isoOf(Date.now() + 7 * 864e5);
    bg.innerHTML = `<div class="sheet goal-sheet" role="dialog" aria-modal="true" aria-label="Objectif daté">
      <div class="sheet-grab"></div><h3 class="sheet-title">🎯 ${g0.id ? 'Modifier l\'objectif' : 'Nouvel objectif'}</h3>
      <label class="gs-l">Exercice<select id="gs-ex">${names.map(n => `<option${keyEx(n) === keyEx(ex0) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <div class="gs-2"><label class="gs-l">Cible (1RM, kg)<input id="gs-kg" class="txt" type="number" inputmode="decimal" step="0.5" min="1" value="${g0.kg || ''}"></label>
        <label class="gs-l">Avant le<input id="gs-date" class="txt" type="date" min="${min}" value="${g0.date || def}"></label></div>
      <div id="gs-prev" class="gs-prev muted"></div>
      <div class="sheet-btns"><button class="btn ghost" data-r="cancel">Annuler</button><button class="btn primary" data-r="ok">Enregistrer</button></div></div>`;
    const $q = s => bg.querySelector(s);
    const read = () => ({ ex: $q('#gs-ex').value, kg: parseFloat(String($q('#gs-kg').value).replace(',', '.')), date: $q('#gs-date').value });
    const preview = (fill) => {
      const v = read(), H = exHistory(v.ex), now = H.length ? currentE1RM(v.ex, H) : 0;
      if (fill && !g0.kg && now) { $q('#gs-kg').value = nextMilestone(now); v.kg = nextMilestone(now); }
      const box = $q('#gs-prev');
      if (!now) { box.innerHTML = 'Pas encore d\'historique avec charge sur cet exercice : fais une séance d\'abord.'; return; }
      if (!(v.kg > 0) || !v.date) { box.innerHTML = `1RM actuel : <b>${fmt(round(now, 0.5))} kg</b>`; return; }
      const wk = Math.max((dayN(v.date) - today()) / 7, 0.01), need = (v.kg - now) / wk, eff = goalEffort(need, now), tr = liftTrend(H);
      if (v.kg <= now) { box.innerHTML = `Tu es déjà à <b>${fmt(round(now, 0.5))} kg</b> estimés : vise plus haut 😉`; return; }
      box.innerHTML = `1RM actuel <b>${fmt(round(now, 0.5))} kg</b> → ${fmt(v.kg)} kg en ${plural(Math.round(wk), 'semaine')}<br>
        Rythme à tenir : <b>+${fmt(Math.round(need * 10) / 10)} kg/sem</b>${tr ? ` (ton rythme actuel : ${tr.perWeek >= 0 ? '+' : '−'}${fmt(Math.abs(Math.round(tr.perWeek * 10) / 10))})` : ''}<br>
        ${eff > 2 ? '<span class="warn-t">⚠️ Très ambitieux : au-delà de ~1,5 % par semaine, les débutants seulement y arrivent. Laisse-toi plus de temps.</span>' : eff > 1.2 ? '<span class="warn-t">Ambitieux mais jouable si tu es régulier.</span>' : '<span class="ok-t">Réaliste 👍</span>'}`;
    };
    const done = ok => {
      const v = read();
      if (ok) {
        if (!v.ex || !(v.kg > 0) || !v.date) { toast('Choisis un exercice, une charge et une date'); return; }
        const H = exHistory(v.ex), now = H.length ? currentE1RM(v.ex, H) : 0;
        if (!now) { toast('Fais d\'abord une séance avec cet exercice'); return; }
        if (v.kg <= now) { toast('Déjà atteint : vise plus haut'); return; }
      }
      bg.classList.add('out'); setTimeout(() => bg.remove(), 220);
      resolve(ok ? v : null);
    };
    bg.addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) { haptic(); done(r.dataset.r === 'ok'); } else if (e.target === bg) done(false); });
    bg.addEventListener('input', () => preview(false));
    bg.addEventListener('change', e => preview(e.target.id === 'gs-ex' && !g0.kg));
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') done(false); });
    document.body.appendChild(bg);
    preview(true);
  });
}

/** Après une séance : objectifs atteints ? (flash + confettis). Renvoie les objectifs atteints. */
function checkGoals(silent) {
  const hit = [];
  goalsList().forEach(g => {
    if (g.done) return;
    const H = exHistory(g.ex).filter(h => h.day >= g.created);
    if (H.some(h => h.best >= g.kg - 0.01)) { g.done = today(); hit.push(g); }
  });
  if (hit.length) {
    save();
    if (!silent) setTimeout(() => { prFlash('OBJECTIF ATTEINT', `${hit[0].ex} · ${fmt(hit[0].kg)} kg 🎯`); confetti(); hapticPattern('pr'); }, 900);
  }
  return hit;
}

Object.assign(actions, {
  async 'goal-new'(d) {
    if (!allExerciseNames().length) return toast('Fais une première séance pour créer un objectif');
    const v = await openGoalSheet({ ex: d.name || '' });
    if (!v) return;
    const H = exHistory(v.ex);
    goalsList().push({ id: uid(), ex: v.ex, kg: v.kg, date: v.date, created: today(), start: round(currentE1RM(v.ex, H), 0.5), done: null });
    save(); render(); toast('Objectif enregistré 🎯 · suivi dans Progrès');
  },
  async 'goal-edit'(d) {
    const g = goalsList().find(x => x.id === d.id); if (!g) return;
    const v = await openGoalSheet(g);
    if (!v) return;
    if (keyEx(v.ex) !== keyEx(g.ex)) { g.start = round(currentE1RM(v.ex), 0.5); g.created = today(); }
    Object.assign(g, { ex: v.ex, kg: v.kg, date: v.date, done: null });
    save(); render();
  },
  async 'goal-del'(d) {
    const g = goalsList().find(x => x.id === d.id); if (!g) return;
    if (!g.done && !await askConfirm(`Supprimer l'objectif ${g.ex} · ${fmt(g.kg)} kg ?`, { okText: 'Supprimer', danger: true })) return;
    state.goals = goalsList().filter(x => x !== g); save(); render();
  },
});
