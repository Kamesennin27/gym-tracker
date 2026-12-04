'use strict';

/* =========================================================
   Séance, compléments : note et douleur par série, chrono de
   maintien (gainage…), cardio, réorganisation par glisser-déposer.
   ========================================================= */

const CARDIO_LIB = ['Tapis de course', 'Vélo', 'Rameur', 'Elliptique', 'Marche inclinée', 'Corde à sauter', 'Escalier (stairmaster)'];
const SET_NOTES = ['Tempo lent', 'Prise large', 'Prise serrée', 'Aidé', 'Partielle', 'Pause en bas', 'Facile', 'Mauvaise forme'];

/* ---------- Note et douleur sur une série ---------- */
function setMenuHTML(ex, ei, si) {
  const s = ex.sets[si];
  return `<div class="set-menu" role="group" aria-label="Note de la série ${si + 1}">
    <div class="chips">${SET_NOTES.map(n => `<button class="chip${s.note === n ? ' on' : ''}" data-action="set-note" data-ei="${ei}" data-si="${si}" data-n="${esc(n)}" aria-pressed="${s.note === n}">${esc(n)}</button>`).join('')}
      <button class="chip" data-action="set-note-custom" data-ei="${ei}" data-si="${si}">✎ Autre…</button></div>
    <div class="row set-menu-pain">
      <button class="btn small pain1" data-action="set-pain" data-ei="${ei}" data-si="${si}" data-l="1">⚠ Gêne</button>
      <button class="btn small pain2" data-action="set-pain" data-ei="${ei}" data-si="${si}" data-l="2">⛔ Douleur</button>
      ${s.note || s.pain ? `<button class="btn small ghost" data-action="set-note-clear" data-ei="${ei}" data-si="${si}">Effacer</button>` : ''}
      <button class="btn small ghost" data-action="set-menu" data-ei="${ei}" data-si="${si}">Fermer</button>
    </div></div>`;
}

/* ---------- Chrono de maintien ---------- */
// ui.chrono = { ei, si, t0 } : t0 = début réel (3 s de décompte avant)
function chronoRow(ex, ei, si) {
  const c = ui.chrono, s = ex.sets[si];
  if (c && c.ei === ei && c.si === si) {
    return `<div class="chrono run" role="timer" aria-live="off">
      <b id="chrono-t">${chronoText()}</b><span class="muted">objectif ${fmtSec(s.r || 0)}</span>
      <button class="btn small primary" data-action="chrono-stop">■ Stop</button>
      <button class="btn small ghost" data-action="chrono-cancel" aria-label="Annuler le chrono">✕</button></div>`;
  }
  return `<div class="chrono">
    <button class="btn small primary" data-action="chrono-go" data-ei="${ei}" data-si="${si}">▶ Chrono</button>
    <div class="st-grp"><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="-1" aria-label="Moins 5 secondes">−</button><span>5 s</span><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="1" aria-label="Plus 5 secondes">+</button></div>
  </div>`;
}
function chronoText() {
  const c = ui.chrono; if (!c) return '';
  const ms = Date.now() - c.t0;
  return ms < 0 ? String(Math.ceil(-ms / 1000)) : fmtClock(Math.floor(ms / 1000));
}
function chronoTick() {
  const c = ui.chrono; if (!c || !state.active) return;
  const el = document.getElementById('chrono-t'); if (el) el.textContent = chronoText();
  const ex = state.active.exercises[c.ei], s = ex && ex.sets[c.si];
  if (!s) { ui.chrono = null; return; }
  const sec = Math.floor((Date.now() - c.t0) / 1000);
  if (sec >= 0 && !c.started) { c.started = true; hapticPattern('set'); }
  if (!c.hit && s.r && sec >= s.r) { c.hit = true; beep(); hapticPattern('rest'); if (el) el.parentElement.classList.add('hit'); }
}

/* ---------- Réorganiser par glisser-déposer ---------- */
/** Feuille avec la liste et des poignées ; renvoie le nouvel ordre (indices) ou null. */
function openReorder(title, names) {
  return new Promise(resolve => {
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet reorder" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div><h3 class="sheet-title">${esc(title)}</h3>
      <p class="sheet-text">Fais glisser avec la poignée ≡, ou utilise les flèches.</p>
      <ul class="ro-list">${names.map((n, i) => `<li class="ro-item" data-i="${i}"><span class="ro-h" aria-hidden="true">≡</span><span class="ro-n">${esc(n)}</span>
        <button class="ro-btn" data-mv="-1" aria-label="Monter ${esc(n)}">↑</button><button class="ro-btn" data-mv="1" aria-label="Descendre ${esc(n)}">↓</button></li>`).join('')}</ul>
      <div class="sheet-btns"><button class="btn ghost" data-r="cancel">Annuler</button><button class="btn primary" data-r="ok">Valider</button></div></div>`;
    const list = bg.querySelector('.ro-list');
    const done = ok => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); resolve(ok ? [...list.children].map(li => +li.dataset.i) : null); };
    bg.addEventListener('click', e => {
      const r = e.target.closest('[data-r]'); if (r) { haptic(); done(r.dataset.r === 'ok'); return; }
      const mv = e.target.closest('[data-mv]');
      if (mv) {
        const li = mv.closest('li'), d = +mv.dataset.mv;
        if (d < 0 && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
        else if (d > 0 && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
        haptic(); mv.focus();
        return;
      }
      if (e.target === bg) done(false);
    });
    // glisser : la poignée suit le doigt, les autres s'écartent
    let drag = null;
    list.addEventListener('pointerdown', e => {
      const h = e.target.closest('.ro-h'); if (!h) return;
      const li = h.closest('li');
      e.preventDefault(); li.setPointerCapture(e.pointerId);
      drag = { li, y0: e.clientY, id: e.pointerId };
      li.classList.add('dragging'); haptic();
    });
    list.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const { li } = drag;
      li.style.transform = `translateY(${e.clientY - drag.y0}px)`;
      const prev = li.previousElementSibling, next = li.nextElementSibling, r = li.getBoundingClientRect(), mid = r.top + r.height / 2;
      if (prev && mid < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
        list.insertBefore(li, prev); drag.y0 -= prev.offsetHeight + 6; li.style.transform = `translateY(${e.clientY - drag.y0}px)`; haptic();
      } else if (next && mid > next.getBoundingClientRect().top + next.offsetHeight / 2) {
        list.insertBefore(next, li); drag.y0 += next.offsetHeight + 6; li.style.transform = `translateY(${e.clientY - drag.y0}px)`; haptic();
      }
    });
    const end = e => { if (!drag || e.pointerId !== drag.id) return; drag.li.classList.remove('dragging'); drag.li.style.transform = ''; drag = null; };
    list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') done(false); });
    document.body.appendChild(bg);
    setTimeout(() => bg.querySelector('[data-r=ok]').focus(), 60);
  });
}

Object.assign(actions, {
  'coach-more'(d, el) { el.classList.toggle('open'); },
  'set-menu'(d) { const id = `${d.ei}-${d.si}`; ui.setMenu = ui.setMenu === id ? null : id; render(); },
  'set-note'(d) {
    const s = activeEx(d).sets[+d.si];
    s.note = s.note === d.n ? undefined : d.n; if (!s.note) delete s.note;
    ui.setMenu = null; save(); render();
  },
  async 'set-note-custom'(d) {
    const s = activeEx(d).sets[+d.si];
    const v = await askPrompt(`Note de la série ${+d.si + 1}`, s.note || '', { placeholder: 'ex. coude qui tire, bonne connexion…' });
    if (v == null) return;
    if (v.trim()) s.note = v.trim().slice(0, 60); else delete s.note;
    ui.setMenu = null; save(); render();
  },
  'set-note-clear'(d) { const s = activeEx(d).sets[+d.si]; delete s.note; delete s.pain; ui.setMenu = null; save(); render(); },
  async 'set-pain'(d) {
    const ex = activeEx(d), si = +d.si, s = ex.sets[si], lvl = +d.l, m = muscleOf(ex.name);
    const zone = exKind(ex.name) === 'cardio' ? null : m;
    s.pain = lvl; ui.setMenu = null; hapticPattern('warn');
    const before = JSON.stringify(ex.sets), prevPain = zone && state.pains ? state.pains[zone] : undefined;
    const rest = ex.sets.filter(x => !x.done && x !== s);
    if (lvl === 1) {
      const st = stepFor(ex.name);
      rest.forEach(x => { if (x.w) x.w = Math.max(0, floorTo(x.w * 0.8, stepFor(ex.name, x.w * 0.8) || st)); });
      ex.presc = { ...(ex.presc || {}), kind: 'pain', w: rest[0] ? rest[0].w : ex.presc && ex.presc.w, why: 'Gêne signalée : séries restantes −20 %. Amplitude confortable, tempo contrôlé, et arrête si ça monte.' };
    } else {
      ex.sets = ex.sets.filter(x => x.done);   // on arrête : les séries non faites sont retirées
      ex.open = false;
    }
    if (zone) { state.pains = state.pains || {}; const cur = state.pains[zone]; state.pains[zone] = { lvl: Math.max(lvl, cur ? cur.lvl : 0), since: cur ? cur.since : Date.now() }; }
    recomputePR(ex); save(); render();
    toastUndo(lvl === 1 ? `⚠ Gêne notée : séries restantes allégées${zone ? `, prochaines séances adaptées (${zone.toLowerCase()})` : ''}`
      : `⛔ Exercice arrêté${zone ? `. Les prochaines séances épargneront : ${zone.toLowerCase()}` : ''}. Si ça persiste, consulte un pro de santé.`, () => {
      ex.sets = JSON.parse(before); delete ex.sets[si].pain; if (lvl === 2) ex.open = true;
      if (zone) { if (prevPain) state.pains[zone] = prevPain; else delete state.pains[zone]; }
      recomputePR(ex);
    });
  },
  'chrono-go'(d) { unlockAudio(); stopTimer(); ui.chrono = { ei: +d.ei, si: +d.si, t0: Date.now() + 3000 }; render(); },
  'chrono-cancel'() { ui.chrono = null; render(); },
  'chrono-stop'() {
    const c = ui.chrono; if (!c) return;
    const sec = Math.floor((Date.now() - c.t0) / 1000);
    ui.chrono = null;
    if (sec < 1) { render(); return; }
    const ex = state.active.exercises[c.ei], s = ex.sets[c.si];
    s.r = sec;
    actions['toggle-set']({ ei: String(c.ei), si: String(c.si) });
  },
  async 'ex-reorder'() {
    const exs = state.active.exercises;
    exs.forEach(e => { e.menu = false; });
    const order = await openReorder('Ordre des exercices', exs.map(e => e.name));
    if (!order || !state.active) { render(); return; }
    state.active.exercises = order.map(i => exs[i]);
    state.active.exercises.forEach((e, i, a) => { if (!a[i + 1]) e.superset = false; });
    save(); render();
  },
  async 'prog-reorder'() {
    const p = editedProgram(); if (!p || p.exercises.length < 2) return;
    const order = await openReorder('Ordre des exercices', p.exercises.map(e => e.name || 'Sans nom'));
    if (!order) return;
    p.exercises = order.map(i => p.exercises[i]);
    if (p.exercises.length) p.exercises[p.exercises.length - 1].superset = false;
    save(); render();
  },
});
