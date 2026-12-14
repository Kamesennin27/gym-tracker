'use strict';

/* =========================================================
   Mode focus : une seule série à l'écran, chiffres géants,
   réglage au pouce. Idéal téléphone posé sur le banc.
   ========================================================= */

function focusIndex() {
  const exs = state.active.exercises;
  if (ui.focusEi != null && exs[ui.focusEi]) return ui.focusEi;
  const i = exs.findIndex(e => e.sets.some(s => !s.done));
  return i < 0 ? Math.max(0, exs.length - 1) : i;
}

function bigCtl(ei, si, f, value, unit, stepLabel) {
  return `<div class="big-ctl">
    <button class="big-btn" data-action="step" data-ei="${ei}" data-si="${si}" data-f="${f}" data-d="-1" aria-label="Moins">−</button>
    <label class="big-val"><input data-field="${f}" data-ei="${ei}" data-si="${si}" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" value="${inVal(value)}" placeholder="0"><small>${unit}</small><em>± ${stepLabel}</em></label>
    <button class="big-btn" data-action="step" data-ei="${ei}" data-si="${si}" data-f="${f}" data-d="1" aria-label="Plus">+</button>
  </div>`;
}

function viewFocus() {
  const a = state.active;
  if (!a.exercises.length) { ui.focus = false; return viewSeanceActive(); }
  const ei = focusIndex(), ex = a.exercises[ei];
  const si = ex.sets.findIndex(s => !s.done), s = ex.sets[si];
  const total = sum(a.exercises.map(e => e.sets.length)), done = sum(a.exercises.map(e => e.sets.filter(x => x.done).length));
  const lastDone = ex.lastDone != null ? ex.sets[ex.lastDone] : null;
  const isCardio = exKind(ex.name) === 'cardio';
  const pendingRpe = !isCardio && state.settings.askRPE && lastDone && lastDone.done && lastDone.rpe == null && exKind(ex.name) === 'reps';
  const pendingIt = isCardio && lastDone && lastDone.done && lastDone.it == null;
  const next = a.exercises[ei + 1];

  let h = `<div class="focus"><div class="focus-bg" style="background-image:url(img/tete-casque.jpg)"></div>
    <div class="progress"><div style="width:${total ? 100 * done / total : 0}%"></div></div>
    <div class="focus-top">
      <button class="icon-sm" data-action="focus-nav" data-d="-1" ${ei === 0 ? 'disabled' : ''} aria-label="Exercice précédent">‹</button>
      <div class="focus-title"><b>${esc(ex.name)}</b>
        <span class="muted">Exercice ${ei + 1}/${a.exercises.length}${s ? ` · ${isCardio ? 'bloc' : 'série'} ${si + 1}/${ex.sets.length}` : ''}${ex.superset && next ? ' · ⇄ superset' : ''}</span></div>
      <button class="icon-sm" data-action="focus-nav" data-d="1" ${ei === a.exercises.length - 1 ? 'disabled' : ''} aria-label="Exercice suivant">›</button>
    </div>`;

  if (pendingIt) {
    h += `<div class="focus-rpe">${itRow(ei, ex.lastDone)}</div>
      <p class="muted" style="text-align:center">Bloc ${ex.lastDone + 1} : ${setStr(lastDone)}</p>`;
  } else if (pendingRpe) {
    h += `<div class="focus-rpe">${rpeRow(ei, ex.lastDone)}</div>
      <p class="muted" style="text-align:center">Série ${ex.lastDone + 1} : ${setStr(lastDone)}</p>`;
  } else if (s) {
    const P = ex.presc;
    if (P && si === 0) h += `<div class="focus-coach">${coachBox(P)}</div>`;
    if (s.t) h += `<div class="focus-type">${s.t === 'drop' ? '↘ Série dégressive : enchaîne sans repos' : '⏸ Rest-pause : 15-20 s de pause, puis max de reps'}</div>`;
    const kind = exKind(ex.name);
    if (kind === 'cardio') h += bigCtl(ei, si, 'r', s.r, 'min', '1');
    else if (kind === 'time') { h += bigCtl(ei, si, 'r', s.r, 'secondes', '5 s'); h += chronoRow(ex, ei, si); }
    else {
      h += bigCtl(ei, si, 'w', s.w, 'kg', `${fmt(stepFor(ex.name, s.w))} kg`);
      h += bigCtl(ei, si, 'r', s.r, 'reps', '1');
    }
    const L = lastSetFor(ex, si);
    if (L) { const D = setDelta(s, L, kind, lightEx(ex)); h += `<div class="focus-last">Dernière fois sur cette série : <b>${lastTxt(L, kind)}</b>${L.rpe ? ` @${fmt(L.rpe)}` : ''}${D ? ` <i class="sl-d goal">${D.txt === '= pareil' ? 'à égaler' : 'objectif ' + D.txt}</i>` : ''}</div>`; }
    h += `<button class="btn primary focus-go" data-action="toggle-set" data-ei="${ei}" data-si="${si}">✓ ${isCardio ? 'Bloc' : 'Série'} ${si + 1} fait${isCardio ? '' : 'e'}</button>`;
  } else {
    const nt = nextTarget(ei);
    h += `<div class="card empty"><p style="font-size:20px">✅ ${esc(ex.name)} terminé</p>
      ${exKind(ex.name) === 'reps' ? `<div class="row" style="margin:0 0 12px"><button class="btn" data-action="ex-drop" data-ei="${ei}" style="flex:1">↘ Dégressive</button><button class="btn" data-action="ex-rp" data-ei="${ei}" style="flex:1">⏸ Rest-pause</button></div>` : ''}
      ${nt >= 0 ? `<button class="btn primary big" data-action="focus-goto" data-ei="${nt}">Suivant : ${esc(a.exercises[nt].name)} ›</button>`
        : `<button class="btn primary big" data-action="finish">Terminer la séance 🎉</button>`}</div>`;
  }

  h += `<div class="fchips">${ex.sets.map((x, i) => `<span class="fchip${x.done ? ' done' : ''}${i === si ? ' cur' : ''}">${x.pr ? '🏆 ' : ''}${x.u ? setStr({ ...x, pr: false }) : (x.w ? fmt(x.w) + '×' : '') + (x.r ?? '?')}${x.rpe ? `<small>@${fmt(x.rpe)}</small>` : ''}</span>`).join('')}</div>
    <div class="row">
      <button class="btn small ghost" data-action="add-set" data-ei="${ei}">+ ${isCardio ? 'Bloc' : 'Série'}</button>
      ${exKind(ex.name) === 'reps' ? `<button class="btn small ghost" data-action="ex-drop" data-ei="${ei}">↘ Dégr.</button>` : ''}
      ${isCardio ? '' : `<button class="btn small ghost" data-action="rest-now" data-ei="${ei}">⏱ Repos</button>`}
      <button class="btn small ghost" data-action="focus-off" style="flex:1">Vue liste</button>
    </div>
  </div>`;
  return h;
}

Object.assign(actions, {
  'focus-on'() { ui.focus = true; ui.focusEi = null; safeSet(KEY + ':focus', '1'); render(); window.scrollTo(0, 0); },
  'focus-off'() { ui.focus = false; safeSet(KEY + ':focus', ''); render(); window.scrollTo(0, 0); },
  'focus-nav'(d) {
    const n = state.active.exercises.length;
    ui.focusEi = Math.max(0, Math.min(n - 1, focusIndex() + +d.d)); render();
  },
  'focus-goto'(d) { ui.focusEi = +d.ei; render(); },
});
