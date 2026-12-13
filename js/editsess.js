'use strict';

/* =========================================================
   Modifier une séance déjà faite : nom, date, heure, durée,
   exercices et séries. On travaille sur une copie, enregistrée
   seulement quand on touche « Enregistrer ».
   ========================================================= */

/** Recalcule les records de toutes les séances, dans l'ordre chronologique. */
function recomputeAllPRs() {
  const best = new Map();
  [...state.sessions].sort((a, b) => a.start - b.start).forEach(s => s.exercises.forEach(e => {
    const k = keyEx(e.name);
    let b = best.get(k) || 0;
    e.sets.forEach(x => {
      const v = e1rm(x);
      if (b > 0 && v > b + 1e-6) { x.pr = true; } else x.pr = false;
      if (v > b) b = v;
    });
    best.set(k, b);
  }));
}

function viewSessEdit() {
  const E = ui.sessEdit, S = E.draft, d = new Date(S.start);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `<button class="back" data-action="se-cancel">‹ Annuler</button>
    <h2 class="detail-title">Modifier la séance</h2>
    <div class="card se-head">
      <label class="se-l">Nom<input class="txt" data-se="name" value="${esc(S.name)}" maxlength="40"></label>
      <div class="se-row">
        <label class="se-l">Date<span class="date-box"><input type="date" data-se="date" value="${isoOf(S.start)}" max="${todayISO()}"></span></label>
        <label class="se-l">Heure<span class="date-box"><input type="time" data-se="time" value="${time}"></span></label>
        <label class="se-l">Durée<span class="fld"><input data-se="dur" inputmode="numeric" value="${Math.max(1, Math.round((S.end - S.start) / 6e4))}"><span>min</span></span></label>
      </div>
    </div>
    ${S.exercises.map((e, ei) => `<div class="card se-ex">
      <div class="ex-head"><input class="txt se-exname" data-se="exname" data-ei="${ei}" value="${esc(e.name)}" list="se-names">
        <button class="icon-sm" data-action="se-del-ex" data-ei="${ei}" aria-label="Retirer l'exercice">✕</button></div>
      ${e.sets.map((x, si) => `<div class="se-set">
        <span class="sn">${x.t === 'drop' ? '↘' : x.t === 'rp' ? 'RP' : si + 1}</span>
        ${x.u === 'min' ? `<label class="fld"><input data-se="r" data-ei="${ei}" data-si="${si}" inputmode="numeric" value="${inVal(x.r)}" placeholder="0"><span>min</span></label>
        <label class="fld"><input data-se="km" data-ei="${ei}" data-si="${si}" inputmode="decimal" value="${inVal(x.km)}" placeholder="–"><span>km</span></label>
        <label class="fld se-it"><select data-se="it" data-ei="${ei}" data-si="${si}" aria-label="Intensité"><option value="">Intensité</option>${[1, 2, 3, 4, 5].map(v => `<option value="${v}"${x.it === v ? ' selected' : ''}>${CARDIO_IT[v][0]}</option>`).join('')}</select></label>`
        : `<label class="fld"><input data-se="w" data-ei="${ei}" data-si="${si}" inputmode="decimal" value="${inVal(x.w)}" placeholder="0"><span>kg</span></label>
        <label class="fld"><input data-se="r" data-ei="${ei}" data-si="${si}" inputmode="numeric" value="${inVal(x.r)}" placeholder="0"><span>${x.u === 's' ? 's' : 'reps'}</span></label>
        <label class="fld se-rpe"><input data-se="rpe" data-ei="${ei}" data-si="${si}" inputmode="decimal" value="${inVal(x.rpe)}" placeholder="–"><span>RPE</span></label>`}
        <button class="icon-sm" data-action="se-del-set" data-ei="${ei}" data-si="${si}" aria-label="Supprimer la série">−</button>
      </div>`).join('')}
      <button class="btn small ghost" data-action="se-add-set" data-ei="${ei}" style="margin:8px 0 0">+ Série</button>
    </div>`).join('')}
    <datalist id="se-names">${allExerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <button class="btn" data-action="se-add-ex">+ Ajouter un exercice</button>
    <button class="btn primary big" data-action="se-save">Enregistrer les modifications</button>
    <p class="muted" style="font-size:13px;text-align:center">Tes records, ta progression et tes défis sont recalculés à l'enregistrement.</p>`;
}

Object.assign(actions, {
  'se-open'(d) {
    const s = state.sessions.find(x => x.id === d.id);
    if (!s) return;
    ui.sessEdit = { id: s.id, draft: JSON.parse(JSON.stringify(s)) };
    ui.tab = 'progres'; render(); window.scrollTo(0, 0);
  },
  async 'se-cancel'() {
    if (ui.sessEdit && ui.sessEdit.dirty && !await askConfirm('Abandonner les modifications ?', { okText: 'Abandonner', danger: true })) return;
    ui.sessEdit = null; render(); window.scrollTo(0, 0);
  },
  'se-add-set'(d) {
    const e = ui.sessEdit.draft.exercises[+d.ei], last = e.sets[e.sets.length - 1];
    const u = last ? last.u : { cardio: 'min', time: 's' }[exKind(e.name)];
    e.sets.push({ w: last ? last.w : null, r: last ? last.r : null, ...(u ? { u } : {}), ...(last && last.it ? { it: last.it } : {}), done: true });
    ui.sessEdit.dirty = true; render();
  },
  'se-del-set'(d) { ui.sessEdit.draft.exercises[+d.ei].sets.splice(+d.si, 1); ui.sessEdit.dirty = true; render(); },
  async 'se-del-ex'(d) {
    const e = ui.sessEdit.draft.exercises[+d.ei];
    if (!await askConfirm(`Retirer « ${e.name} » de cette séance ?`, { okText: 'Retirer', danger: true })) return;
    ui.sessEdit.draft.exercises.splice(+d.ei, 1); ui.sessEdit.dirty = true; render();
  },
  async 'se-add-ex'() {
    const n = await askPrompt('Nom de l\'exercice', '');
    if (!n || !n.trim()) return;
    const u = { cardio: 'min', time: 's' }[exKind(n.trim())];
    ui.sessEdit.draft.exercises.push({ name: n.trim().slice(0, 60), sets: [{ w: null, r: null, ...(u ? { u } : {}), done: true }] });
    ui.sessEdit.dirty = true; render();
    setTimeout(() => { const c = document.querySelectorAll('.se-ex'); if (c.length) c[c.length - 1].scrollIntoView({ block: 'center' }); }, 60);
  },
  'se-save'() {
    const E = ui.sessEdit, S = E.draft;
    S.exercises = S.exercises.map(e => ({ ...e, name: (e.name || '').trim(), sets: e.sets.filter(x => x.r != null && x.r > 0).map(x => ({ ...x, done: true })) }))
      .filter(e => e.name && e.sets.length);
    if (!S.exercises.length) { toast('Il faut au moins un exercice avec une série'); return; }
    const i = state.sessions.findIndex(x => x.id === E.id);
    if (i < 0) { ui.sessEdit = null; render(); return; }
    state.sessions[i] = S;
    state.sessions.sort((a, b) => a.start - b.start);
    recomputeAllPRs();
    ui.sessEdit = null; ui.openSession = S.id; save(); render(); window.scrollTo(0, 0);
    toast('Séance modifiée', 2200);
    if (typeof pushProfile === 'function') pushProfile();
    if (typeof cloudBackup === 'function') cloudBackup(true);
  },
});

// Saisie dans l'éditeur : met à jour la copie sans tout redessiner
document.addEventListener('input', e => {
  const t = e.target, f = t.dataset && t.dataset.se;
  if (!f || !ui.sessEdit) return;
  const S = ui.sessEdit.draft, ex = t.dataset.ei != null ? S.exercises[+t.dataset.ei] : null, set = ex && t.dataset.si != null ? ex.sets[+t.dataset.si] : null;
  ui.sessEdit.dirty = true;
  if (f === 'name') S.name = t.value;
  else if (f === 'exname') ex.name = t.value;
  else if (set && (f === 'w' || f === 'rpe' || f === 'km')) set[f] = num(t.value);
  else if (set && f === 'it') { const v = int(t.value); if (v >= 1 && v <= 5) set.it = v; else delete set.it; }
  else if (set && f === 'r') set.r = int(t.value);
  else if (f === 'date' || f === 'time' || f === 'dur') {
    const dur = S.end - S.start, date = ($('[data-se=date]') || {}).value || isoOf(S.start), tm = ($('[data-se=time]') || {}).value || '12:00';
    const st = new Date(`${date}T${tm}:00`).getTime();
    if (Number.isFinite(st)) { S.start = st; const m = int(($('[data-se=dur]') || {}).value); S.end = st + (m > 0 ? m * 6e4 : dur); }
  }
});
// iOS : un menu déroulant peut ne déclencher que « change »
document.addEventListener('change', e => {
  const t = e.target;
  if (t.tagName !== 'SELECT' || !t.dataset || t.dataset.se !== 'it' || !ui.sessEdit) return;
  const ex = ui.sessEdit.draft.exercises[+t.dataset.ei], set = ex && ex.sets[+t.dataset.si];
  if (!set) return;
  const v = int(t.value); if (v >= 1 && v <= 5) set.it = v; else delete set.it;
  ui.sessEdit.dirty = true;
});
