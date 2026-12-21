'use strict';

/* =========================================================
   Gym Tracker — écrans, actions et démarrage
   ========================================================= */

const ui = {
  tab: state.active ? 'seance' : ({ historique: 'progres' }[safeGet(KEY + ':tab')] || safeGet(KEY + ':tab') || 'seance'),
  editing: null, openSession: null, summary: null,
  progMode: 'vue', exDetail: null, calMonth: null, goalPick: false,
  friend: null, cmpEx: null, rankRel: false, emojiPick: false, guideOpen: null, prevTab: null,
  checkin: null, focus: safeGet(KEY + ':focus') === '1', focusEi: null, addEx: false, addMuscle: 'Pectoraux',
  period: '3m', bodyMode: 'poids', measure: null, phSel: [], summaryBadges: [],
};

/* ---------- Séance : logique ---------- */
/** Exercice en durée (gainage…) ou cardio : objectif simple tiré de la dernière fois. */
function makeTimedEx(px, kind) {
  const last = lastPerf(px.name), u = kind === 'cardio' ? 'min' : 's';
  const rr = parseReps(px.reps) || (kind === 'cardio' ? { min: 20, max: 20 } : { min: 30, max: 45 });
  const n = px.sets || (last && last.sets.length) || (kind === 'cardio' ? 1 : 3);
  const lastR = last ? Math.max(...last.sets.map(x => x.r || 0)) : 0;
  const hit = last && last.sets.every(x => (x.r || 0) >= rr.max);
  const target = kind === 'cardio' ? (lastR || rr.max) : !last ? rr.min : hit ? lastR + 5 : Math.max(rr.min, lastR);
  const lw = last ? Math.max(0, ...last.sets.map(x => x.w || 0)) || null : null;
  const why = kind === 'cardio'
    ? (last ? `Dernière fois : ${setStr(last.sets[0])}. Garde une allure où tu peux parler.` : 'Note les minutes, et la distance ou les calories si la machine les affiche.')
    : !last ? `Tiens ${rr.min} s en gardant le corps gainé. Lance le chrono ▶ ou saisis le temps.`
    : hit ? `Tu as tenu ${fmtSec(lastR)} partout : +5 s aujourd'hui.` : `Vise ${fmtSec(target)} sur chaque série, sans perdre la position.`;
  return {
    name: px.name, kind, targetSets: px.sets || null, reps: rr, rest: px.rest || null, superset: !!px.superset,
    last, histBest: 0, presc: { kind: last ? (hit && kind === 'time' ? 'up' : 'keep') : 'new', w: lw, reps: target, unit: u, why },
    sets: Array.from({ length: n }, () => ({ w: kind === 'cardio' ? null : lw, r: target, u, done: false })),
    warm: false, wd: [], menu: false, lastDone: null,
  };
}
function makeActiveEx(px, ready, before) {
  const kind = exKind(px.name);
  if (kind !== 'reps') return makeTimedEx(px, kind);
  const rr = parseReps(px.reps) || parseReps(presetFor(px.name, false).reps);
  const last = lastPerf(px.name);
  let n = px.sets || (last && last.sets.length) || 3;
  const presc = prescribe(px.name, rr, n, before), step = stepFor(px.name), cyc = cycleInfo();
  if (cyc && cyc.deload) {
    n = Math.max(1, Math.ceil(n * 0.6));
    if (presc.w != null) presc.w = Math.max(step, floorTo(presc.w * 0.9, step));
    presc.kind = 'deload';
    presc.why = `Semaine de récupération du cycle : −10 % et ${plural(n, 'série')}. Reste loin de l'échec (RPE 6-7) pour bien recharger.`;
  } else if (ready && ready.f !== 1 && presc.w != null) {
    presc.w = Math.max(step, round(presc.w * ready.f, step));
    presc.why += ` · ${ready.txt}`;
  } else if (ready && ready.up) presc.why += ` · ${ready.txt}`;
  // Reprise après une pause : on redescend un peu pour ne pas se blesser
  const lastH = exHistory(px.name).slice(-1)[0], gap = lastH ? today() - lastH.day : 0;
  if (gap >= 10 && presc.w != null && !['deload', 'pain', 'painstop', 'new'].includes(presc.kind) && !(cyc && cyc.deload)) {
    const f = gap >= 28 ? 0.8 : gap >= 18 ? 0.85 : 0.9;
    presc.w = Math.max(step, Math.min(presc.w - step, round(presc.w * f, stepFor(px.name, presc.w * f))));
    presc.kind = 'deload';
    presc.why = `Reprise après ${gap} jours sans cet exercice : charge −${Math.round((1 - f) * 100)} % pour réhabituer muscles et articulations. Tu remonteras vite.`;
  }
  n = applyPain(presc, px.name, n);
  const sets = Array.from({ length: n }, (_, i) => {
    const ls = last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null;
    const r = presc.repsPer && presc.repsPer[i] != null && presc.kind !== 'deload' ? presc.repsPer[i] : presc.reps != null ? presc.reps : (ls ? ls.r : rr.max);
    return { w: presc.wPer && presc.wPer[i] != null && presc.kind !== 'deload' ? presc.wPer[i] : presc.w != null ? presc.w : (ls ? ls.w : null), r, p: r, done: false };
  });
  return {
    name: px.name, targetSets: px.sets || null, reps: rr, rest: px.rest || null, superset: !!px.superset,
    last, histBest: bestE1RM(px.name), presc, sets, warm: null, wd: [], menu: false, lastDone: null,
    // objectif de 1re série donné par le coach (gardé avec la séance : suivi « prévu / réalisé »)
    ...(presc.w != null && sets[0] && sets[0].w ? { z: [sets[0].w, sets[0].r] } : {}),
  };
}
// Compatibilité avec une séance démarrée dans une version précédente
const exReps = ex => ex.reps || (ex.targetReps ? { min: ex.targetReps, max: ex.targetReps } : null);
const exBest = ex => ex.histBest != null ? ex.histBest : (ex.histBest = bestE1RM(ex.name));
/** Compteur du flash record : de l'ancien record (historique + séries faites avant celle-ci) au nouveau. */
function prCount(ex, si) {
  const s = ex.sets[si]; if (!s) return null;
  if (exKind(ex.name) === 'time') {
    let b = exHistory(ex.name).reduce((m, h) => Math.max(m, ...h.sets.map(x => x.r || 0)), 0);
    ex.sets.forEach((x, i) => { if (i < si && x.done) b = Math.max(b, x.r || 0); });
    return b > 0 ? { from: b, to: s.r || 0, f: v => fmtSec(Math.round(v)), label: 'Maintien record' } : null;
  }
  let b = exBest(ex); ex.sets.forEach((x, i) => { if (i < si && x.done) b = Math.max(b, e1rm(x)); });
  return b > 0 ? { from: round(b, 0.5), to: round(e1rm(s), 0.5), unit: 'kg', label: '1RM estimé' } : null;
}

/** Une série est un record si elle bat le meilleur 1RM estimé historique (et les records précédents de la séance). */
function recomputePR(ex) {
  if (exKind(ex.name) === 'cardio') { ex.sets.forEach(s => { s.pr = false; }); return; }
  if (exKind(ex.name) === 'time') {   // record = plus long maintien (avec au moins la même charge)
    const H = exHistory(ex.name);
    let best = H.reduce((m, h) => Math.max(m, ...h.sets.map(x => x.r || 0)), 0);
    const had = best > 0;
    ex.sets.forEach(s => { if (s.done && had && (s.r || 0) > best) { s.pr = true; best = s.r; } else s.pr = false; });
    return;
  }
  const hist = exBest(ex);
  let best = hist;
  ex.sets.forEach(s => {
    const e = s.done ? e1rm(s) : 0;
    if (s.done && hist > 0 && e > best + 1e-6) { s.pr = true; best = e; } else s.pr = false;
  });
}

function startSession(programId, readiness) {
  const p = state.programs.find(x => x.id === programId);
  const ready = readinessFactor(readiness);
  state.active = {
    id: uid(), programId: p ? p.id : null, name: p ? p.name : 'Séance libre', readiness: readiness || null,
    start: Date.now(), exercises: (p ? p.exercises : []).map((px, i, all) => makeActiveEx(px, ready, all.slice(0, i))),
  };
  ui.summary = null; ui.checkin = null; ui.focusEi = null; ui.addEx = false;
  save(); requestWakeLock(); render(); window.scrollTo(0, 0);
}

/** Exercice suivant : on tourne dans le superset, puis on continue. */
function nextTarget(ei) {
  const exs = state.active.exercises;
  const todo = j => exs[j] && exs[j].sets.some(s => !s.done);
  let gs = ei; while (gs > 0 && exs[gs - 1].superset) gs--;
  let ge = ei; while (ge < exs.length - 1 && exs[ge].superset) ge++;
  const n = ge - gs + 1;
  for (let k = 1; k <= n; k++) { const j = gs + ((ei - gs + k) % n); if (todo(j)) return j; }
  for (let j = ge + 1; j < exs.length; j++) if (todo(j)) return j;
  for (let j = 0; j < gs; j++) if (todo(j)) return j;
  return -1;
}
function scrollToSel(sel) {
  requestAnimationFrame(() => { const el = document.querySelector(sel); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
const scrollToEx = j => { if (j >= 0) scrollToSel(`#ex-${j} .set.next, #ex-${j}`); };
/** Cible de défilement d'un exercice (module de mouvement s'il est là). */
const exTarget = j => typeof moExTarget === 'function' ? moExTarget(j) : (j >= 0 && document.getElementById('ex-' + j)) || null;
/** Après une série : la série suivante du même exercice, sinon l'exercice suivant. */
const afterSetTarget = (ei, j) => j === ei ? document.querySelector(`#ex-${ei} .set.next`) || exTarget(j) : exTarget(j);
/** Rendu animé : les blocs glissent à leur nouvelle place et la page suit (rendu simple si le module manque). */
function softRender(target) {
  if (typeof smoothRender === 'function') return smoothRender(target);
  render();
  const t = typeof target === 'function' ? target() : null, el = t && (t.nodeType ? t : t.el);
  if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
}

/* ---------- Minuteur de repos ---------- */
let timerEnd = 0, timerTotal = 0, timerFired = true, actx = null;
const RING_C = 2 * Math.PI * 34;

function unlockAudio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); }
  catch (e) { /* pas d'audio */ }
}
function beep() {
  if (!actx) return;
  if (typeof themedBeep === 'function' && themedBeep()) return;
  const t = actx.currentTime;
  [0, 0.3, 0.6].forEach((d, i) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22);
    o.connect(g).connect(actx.destination);
    o.start(t + d); o.stop(t + d + 0.25);
  });
}
function persistTimer() { if (state.active) { state.active.timerEnd = timerEnd; state.active.timerTotal = timerTotal; save(); } }
function startTimer(sec) { unlockAudio(); timerTotal = sec; timerEnd = Date.now() + sec * 1000; timerFired = false; persistTimer(); updateTimerUI(); }
function stopTimer() { timerEnd = 0; timerFired = true; persistTimer(); updateTimerUI(); }

/** Pastille « Séance en cours » sur les autres onglets : un appui ramène à la séance. */
function updateLivePill() {
  const el = document.getElementById('live-pill'); if (!el) return;
  const show = !!state.active && ui.tab !== 'seance';
  el.classList.toggle('hidden', !show); document.body.classList.toggle('has-pill', show);
  if (!show) return;
  const rem = timerEnd ? Math.ceil((timerEnd - Date.now()) / 1000) : 0;
  const txt = `<span class="lp-dot"></span>Séance en cours · ${rem > 0 ? 'repos ' + fmtClock(rem) : fmtDur(Date.now() - state.active.start)} <b>›</b>`;
  if (el.innerHTML !== txt) el.innerHTML = txt;
}
function updateTimerUI() {
  updateLivePill();
  const el = $('#timer'), now = Date.now();
  if (!timerEnd || now - timerEnd > 5000) {
    el.classList.add('hidden'); el.classList.remove('over', 'soon', 'ending'); document.body.classList.remove('has-timer');
    return;
  }
  el.classList.remove('hidden'); document.body.classList.add('has-timer');
  const rem = Math.max(0, Math.ceil((timerEnd - now) / 1000));
  if (rem === 0) {
    el.classList.add('over');
    $('#timer-time').textContent = 'GO';
    if (!timerFired) countdownTick(0);
    $('#ring-fg').style.strokeDashoffset = RING_C;
    el.classList.remove('ending', 'soon', 'long');
    if (!timerFired) { timerFired = true; beep(); hapticPattern('rest'); }
  } else {
    el.classList.remove('over');
    $('#timer-time').textContent = fmtClock(rem);
    $('#ring-fg').style.strokeDashoffset = RING_C * (1 - Math.min(1, (timerEnd - now) / (timerTotal * 1000)));
    el.classList.toggle('ending', rem <= 5);
    el.classList.toggle('soon', rem <= 10 && rem > 5);
    el.classList.toggle('long', rem >= 600);
    countdownTick(rem);
  }
}

/* ---------- Écran allumé ---------- */
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && state.active && state.settings.keepAwake && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) { wakeLock = null; }
}
function releaseWakeLock() { try { if (wakeLock) wakeLock.release(); } catch (e) { /* rien */ } wakeLock = null; }

/* =========================================================
   Rendu
   ========================================================= */
const TITLES = { seance: 'Séance', programmes: 'Programmes', progres: 'Progrès', amis: 'Amis', poids: 'Corps', reglages: 'Réglages', guide: 'Mode d\'emploi', coachia: 'Coach IA', inventaire: 'Inventaire' };

// Rotation : iOS peut garder un décalage ou une mise en page « paysage » au retour en portrait.
let _rotT = null;
window.addEventListener('orientationchange', () => { clearTimeout(_rotT); _rotT = setTimeout(() => { window.scrollTo(0, window.scrollY); document.documentElement.scrollLeft = 0; render(); }, 350); });
window.addEventListener('resize', () => { clearTimeout(_rotT); _rotT = setTimeout(() => { if (document.documentElement.scrollLeft) document.documentElement.scrollLeft = 0; }, 250); });
function render() {
  document.documentElement.classList.toggle('deco-ok', ui.tab === 'seance' && !state.active && !ui.summary && !ui.checkin && !ui.editing);
  if (typeof mochiApply === 'function') mochiApply();
  document.documentElement.classList.toggle('onboarding', ui.tab === 'seance' && !state.programs.length && !state.sessions.length && !state.active);
  $('#title').textContent = state.active && ui.tab === 'seance' ? 'En séance' : TITLES[ui.tab];
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === ui.tab));
  if (typeof reactBadge === 'function') reactBadge();
  if (typeof histGate === 'function') setTimeout(histGate, 0);
  for (const k in CHART_REG) delete CHART_REG[k];
  const view = $('#view');
  const key = [ui.tab, ui.progMode, ui.bodyMode, ui.exDetail, ui.friend, ui.peek && ui.peek.code, ui.editing, !!state.active, ui.focus, !!ui.checkin, ui.summary].join('|');
  if (key !== render.key) {
    const order = ['seance', 'programmes', 'progres', 'amis', 'poids', 'reglages', 'guide'];
    const dir = render.tab && render.tab !== ui.tab ? (order.indexOf(ui.tab) > order.indexOf(render.tab) ? 'from-r' : 'from-l') : '';
    view.classList.remove('enter', 'from-r', 'from-l'); void view.offsetWidth;
    view.style.setProperty('--ent', '0s'); render.enterAt = performance.now();
    // pendant une transition d'écran, la page arrive d'un bloc (pas de cascade en plus du glissement)
    const vt = !!document.documentElement.dataset.nav;
    view.classList.add('enter'); view.classList.toggle('vt', vt); if (dir && !vt) view.classList.add(dir);
    // on retire la classe une fois l'apparition finie, sinon chaque nouveau rendu rejoue le fondu de toute la page
    clearTimeout(render.enterT); render.enterT = setTimeout(() => view.classList.remove('enter', 'from-r', 'from-l', 'vt'), 900);
    render.key = key; render.tab = ui.tab;
  } else if (view.classList.contains('enter')) view.style.setProperty('--ent', `-${((performance.now() - render.enterAt) / 1000).toFixed(3)}s`);
  try {
  $('#view').innerHTML = (ui.tab === 'guide' || ui.tab === 'coachia' || ui.tab === 'inventaire' ? `<button class="back" data-action="tab" data-tab="${ui.tab === 'inventaire' ? 'reglages' : ui.prevTab || 'seance'}">‹ Retour</button>` : '') + VIEWS[ui.tab]() + (!state.active && typeof xmasScene === 'function' ? (state.settings.theme === 'noel' ? xmasScene() : state.settings.theme === 'kawaii' ? kawaiiScene() : state.settings.theme === 'nouvelan' && typeof nyScene === 'function' ? nyScene() : state.settings.theme === 'halloween' && typeof hwScene === 'function' ? hwScene() : state.settings.theme === 'toussaint' && typeof tsScene === 'function' ? tsScene() : typeof ftScene === 'function' ? ftScene() : '') : '');
  } catch (err) { console.error(err); crashScreen(err); }
  updateTimerUI();
  { const tn = $('#timer-next'), h = nextInfo(); if (tn.dataset.h !== h) { tn.innerHTML = h; tn.dataset.h = h; iconify(tn); } }
  iconify($('#view'));
  if (typeof xmasDress === 'function') xmasDress($('#view'));
  a11yPass($('#view'));
  if (ui.justDone) {
    const el = document.getElementById('set-' + ui.justDone), [jei, jsi] = ui.justDone.split('-');
    if (el) el.classList.add('pop');
    const dot = document.querySelector(`#ex-${jei} .ex-dots i:nth-child(${+jsi + 1})`); if (dot) dot.classList.add('pop');
    ui.justDone = null;
  }
  { const fr = document.querySelector('#view .feed-rail'); if (fr && ui.feedX) { fr.scrollLeft = ui.feedX; feedDots(fr); } }
  if (ui.tab === 'progres' && ui.progMode === 'vue') buildToc();
  if (ui.countUp) { countUp(); ui.countUp = false; }
  if (typeof maybeTour === 'function') maybeTour();
  if (ui.tab === 'poids' && ui.bodyMode === 'photos') fillPhotos();
  if (ui.tab === 'progres' && ui.progMode === 'exos' && !ui.exDetail && ui.exQ) exFilter();
  if (typeof pkAfterRender === 'function') pkAfterRender();
}

/** Contrôles avant de valider une série : valeurs absurdes, charge oubliée. */
async function checkSetValues(ex, s, ei, si) {
  if ((s.w != null && s.w < 0) || s.r < 0) { toast('Valeur négative impossible'); return false; }
  const kind = exKind(ex.name);
  if (kind === 'cardio') return s.r <= 600 || await askConfirm(`${s.r} minutes de cardio ? Vérifie qu'il n'y a pas de faute de frappe.`, { okText: 'Oui, c\'est bien ça', cancelText: 'Corriger' });
  if (kind === 'time') return s.r <= 900 || await askConfirm(`${fmtSec(s.r)} de maintien ? La durée se saisit en secondes.`, { okText: 'Oui, c\'est bien ça', cancelText: 'Corriger' });
  const focusW = () => setTimeout(() => { const el = document.querySelector(`input[data-field="w"][data-ei="${ei}"][data-si="${si}"]`); if (el) { el.focus(); el.select(); } }, 250);
  const H = exHistory(ex.name), topW = H.reduce((m, h) => Math.max(m, h.top), 0);
  if (s.w && !ex.bigOk && ((topW >= 10 && s.w > topW * 1.5) || s.w > 400)) {
    if (!await askConfirm(`${fmt(s.w)} kg sur « ${ex.name} » ? ${topW ? `Ton record est à ${fmt(topW)} kg.` : 'Ça fait beaucoup.'} Vérifie qu'il n'y a pas de faute de frappe.`, { okText: 'Oui, c\'est bien ça', cancelText: 'Corriger' })) { focusW(); return false; }
    ex.bigOk = true;
  }
  if (s.r > 100 && !ex.repsOk) {
    if (!await askConfirm(`${s.r} répétitions ? Vérifie qu'il n'y a pas de faute de frappe.`, { okText: 'Oui, c\'est bien ça', cancelText: 'Corriger' })) return false;
    ex.repsOk = true;
  }
  if (!s.w && !ex.bwOk && !BW_RE.test(ex.name) && !meta(ex.name).bw && !H.some(h => h.top > 0)) {
    if (!await askConfirm(`Pas de charge sur « ${ex.name} ». C'est au poids du corps ?`, { okText: 'Oui, poids du corps', cancelText: 'Je mets la charge' })) { focusW(); return false; }
    ex.bwOk = true; setMeta(ex.name, { bw: true });
  }
  return true;
}

/** Minuteur de repos : l'exercice qui vient, puis la série à faire en gros (« Série 2/4 · 95 kg × 8 »). */
function nextInfo() {
  const a = state.active;
  if (!a) return '<span class="tn-k">Repos</span>';
  const exs = a.exercises;
  let ei = ui.nextEi != null && exs[ui.nextEi] && exs[ui.nextEi].sets.some(s => !s.done) ? ui.nextEi : exs.findIndex(e => e.sets.some(s => !s.done));
  if (ei < 0) return '<span class="tn-k">Toutes les séries sont faites</span><b class="tn-v">Séance terminée 💪</b>';
  const ex = exs[ei], si = ex.sets.findIndex(x => !x.done), s = ex.sets[si], kind = exKind(ex.name);
  const what = kind === 'cardio' ? `${s.r ?? '?'} min` : kind === 'time' ? `${s.w ? `+${fmt(s.w)} kg · ` : ''}${fmtSec(s.r ?? 0)}` : s.w ? `${fmt(s.w)} kg × ${s.r ?? '?'}` : `${s.r ?? '?'} reps`;
  const lbl = s.t === 'drop' ? 'Dégressive' : s.t === 'rp' ? 'Rest-pause' : `${kind === 'cardio' ? 'Bloc' : 'Série'} ${si + 1}/${ex.sets.length}`;
  return `<span class="tn-k">Prochaine · ${esc(ex.name)}</span><b class="tn-v">${lbl} · ${what}</b>`;
}
/** Anime les nombres .count (data-to) de 0 à leur valeur : data-d = départ (ms), data-t = durée (ms).
 *  data-ring : l'anneau du bilan (.sr, data-ref = un tour complet) avance avec le chiffre. */
const srArc = (c, v) => { if (c) { c.setAttribute('stroke-dashoffset', (SR_C * (1 - v)).toFixed(2)); c.style.visibility = v > .004 ? '' : 'hidden'; } };
function countUp() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.count').forEach(el => {
    const to = +el.dataset.to, f = el.dataset.f, D = +el.dataset.t || 900, t0 = performance.now() + (+el.dataset.d || 0);
    const ring = el.dataset.ring != null ? el.closest('.sr') : null, ref = ring ? +ring.dataset.ref || to : 0;
    const fg = ring && ring.querySelector('.sr-fg'), ov = ring && ring.querySelector('.sr-ov');
    const show = v => {
      el.textContent = f === 'k' ? fmtK(v) : f === 'kn' ? fmtKn(v, to) : f === 'dur' ? fmtDur(v) : fmt(Math.round(v));
      if (ring) { const fr = ref ? v / ref : 1; srArc(fg, Math.min(1, fr)); srArc(ov, Math.min(1, Math.max(0, fr - 1))); }
    };
    const end = () => { show(to); el.classList.add('counted'); if (ring) ring.classList.add('done'); };
    if (still) return end();
    show(0);
    const step = t => { const p = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - Math.pow(1 - p, 3); if (p < 1) { show(to * e); requestAnimationFrame(step); } else end(); };
    requestAnimationFrame(step);
  });
}
function ringSVG(frac, size, label, sub) {
  const r = 42, C = 2 * Math.PI * r;
  return `<svg class="goal-ring" viewBox="0 0 100 100" style="width:${size}px;height:${size}px">
    <circle cx="50" cy="50" r="${r}" class="gr-bg"/><circle cx="50" cy="50" r="${r}" class="gr-fg" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - Math.min(1, frac))).toFixed(1)}"/>
    <text x="50" y="52" class="gr-t">${label}</text><text x="50" y="68" class="gr-s">${sub}</text></svg>`;
}
function estMinutes(p) {
  const rest0 = state.settings.defaultRest;
  return Math.max(10, Math.round(sum(p.exercises.map(x => (x.sets || 3) * ((x.rest || rest0) + 45))) / 60 / 5) * 5);
}

/* ---------- Séance : accueil ---------- */
function weekStats() {
  const goalN = state.settings.weeklyGoal || 0, counts = new Map();
  state.sessions.forEach(s => { const k = mondayOf(isoOf(s.start)); counts.set(k, (counts.get(k) || 0) + 1); });
  const thisW = mondayOf(todayISO()), now = counts.get(thisW) || 0;
  let streak = 0;
  if (goalN) {
    let w = dayN(thisW) - 7;
    while ((counts.get(isoFromDayN(w)) || 0) >= goalN) { streak++; w -= 7; }
    if (now >= goalN) streak++;
  }
  // minutes de cardio de la semaine (exercices cardio des séances)
  const from = dayN(thisW);
  const cardio = sum(state.sessions.filter(s => dayN(isoOf(s.start)) >= from).map(s => sum(s.exercises.filter(e => e.sets.some(x => x.u === 'min')).map(e => sum(e.sets.map(x => x.r || 0))))));
  const kcal = typeof sessionKcal === 'function' ? sum(state.sessions.filter(s => dayN(isoOf(s.start)) >= from).map(s => sessionKcal(s).total)) : 0;
  return { goal: goalN, now, streak, cardio, kcal };
}

function viewOnboarding() { return viewOnboardingSteps(); }

/* ---------- Bilan de séance ---------- */
const SR_R = 42, SR_C = 2 * Math.PI * SR_R;
/** Anneau du bilan : un tour complet = la dernière fois ; au-delà, un arc doré repart du haut. */
function sumRing(frac, inner, go, ref) {
  const f = Math.max(0, frac || 0), main = Math.min(1, f), over = Math.min(1, Math.max(0, f - 1));
  const arc = (v, cls) => `<circle cx="50" cy="50" r="${SR_R}" class="${cls}" stroke-dasharray="${SR_C.toFixed(2)}" stroke-dashoffset="${(SR_C * (1 - v)).toFixed(2)}"/>`;
  return `<div class="sr${f >= 1 ? ' beat' : ''}${go ? ' go' : ''}"${ref ? ` data-ref="${Math.round(ref)}"` : ''}><svg viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="srG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="sr-s1"/><stop offset="1" class="sr-s2"/></linearGradient></defs>
      <circle cx="50" cy="50" r="${SR_R}" class="sr-bg"/><g transform="rotate(-90 50 50)">${arc(main, 'sr-fg')}${over > 0.004 ? arc(over, 'sr-ov') : ''}</g></svg>
    <div class="sr-in">${inner}</div></div>`;
}
/** Volume sans l'unité (l'unité est choisie d'après la valeur finale, pour le compteur animé). */
const fmtKn = (n, ref = n) => (ref >= 10000 ? (Math.round(n / 100) / 10).toLocaleString('fr-FR') : fmt(Math.round(n)));
/** Mini-courbe d'un exercice, le dernier point (cette séance) marqué. */
function sumSpark(v) {
  if (v.length < 2) return '<span class="sx-sp"></span>';
  const W = 56, H = 22, mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const P = v.map((y, i) => [i * W / (v.length - 1), mx === mn ? H / 2 : H - 2 - (y - mn) / r * (H - 4)]);
  const [lx, ly] = P[P.length - 1];
  return `<svg class="sx-sp" viewBox="-3 -3 ${W + 6} ${H + 6}" aria-hidden="true"><polyline points="${P.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.8"/></svg>`;
}

function viewSummary(s) {
  const go = !!ui.countUp, vol = sessionVolume(s), dur = s.end - s.start;
  const same = state.sessions.filter(x => x.id !== s.id && x.programId && x.programId === s.programId && x.start < s.start).sort((a, b) => a.start - b.start);
  const prev = same[same.length - 1], pvol = prev ? sessionVolume(prev) : 0, dv = pvol && vol ? (vol - pvol) / pvol : null;
  const volRec = same.length >= 2 && vol > 0 && vol > Math.max(...same.map(sessionVolume));
  const G = ghostSession(s), gv = G && G.old ? sessionVolume(G.s) : 0;
  const K = typeof sessionKcal === 'function' ? sessionKcal(s) : { total: 0 };
  const nPR = sum(s.exercises.map(e => e.sets.filter(x => x.pr).length));
  const reps = sum(s.exercises.map(e => sum(e.sets.filter(x => !x.u).map(x => x.r || 0))));
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const short = t => fmtDate(t, { day: 'numeric', month: 'short' });
  const prog = state.programs.find(p => p.id === s.programId);

  // anneau : le volume contre la dernière fois (ou la durée pour une séance sans charges)
  const inner = vol ? `<b class="sr-v count" data-to="${Math.round(vol)}" data-f="kn" data-d="380" data-t="1500" data-ring>${fmtKn(vol)}</b><span class="sr-u">${vol >= 10000 ? 'tonnes' : 'kg'} soulevés</span>
      ${dv != null ? `<span class="sr-d ${dv >= 0 ? 'p' : 'm'}">${dv >= 0 ? '▲' : '▼'} ${fmtPct(dv).replace(/^[+−-]/, '')}</span>` : '<span class="sr-d">1re fois</span>'}`
    : `<b class="sr-v count" data-to="${dur}" data-f="dur" data-d="380" data-t="1500" data-ring>${fmtDur(dur)}</b><span class="sr-u">d'effort</span>`;
  const side = [
    dv != null ? `<div class="sh-l ${dv >= 0 ? 'p' : 'm'}">${ic(dv >= 0 ? 'up' : 'down')}<span><b>${fmtPct(dv)} de volume</b><small>vs la dernière ${esc(s.name)}, le ${short(prev.start)}</small></span></div>` : '',
    volRec ? `<div class="sh-l gold">${ic('crown')}<span><b>Record de volume</b><small>ta plus grosse ${esc(s.name)} sur ${same.length + 1} séances</small></span></div>` : '',
    gv ? `<div class="sh-l ghost${vol >= gv ? ' p' : ''}">${ic('ghost')}<span><b>${vol >= gv ? 'Fantôme battu' : 'Le fantôme gagne'}</b><small>${fmtK(gv)} le ${short(G.s.start)} · <span class="nw">${fmtPct((vol - gv) / gv)}</span></small></span></div>` : '',
  ].filter(Boolean);
  if (!side.length) side.push(`<div class="sh-l">${ic('sparkles')}<span><b>${prev || !s.programId ? 'Séance enregistrée' : 'Première fois'}</b><small>${prev || !s.programId ? 'elle compte pour tes courbes et ton coach' : `c'est ta référence pour la prochaine ${esc(s.name)}`}</small></span></div>`);
  // tuiles : chacune arrive à son tour (--d) et son chiffre monte juste après
  const tile = (cls, icon, v, l, i) => `<div class="sht ${cls}" style="--d:${(0.62 + i * 0.09).toFixed(2)}s"><span class="sht-ic">${ic(icon)}</span><b>${v}</b><small>${l}</small></div>`;
  const cnt = (to, i, f) => `<span class="count" data-to="${to}"${f ? ` data-f="${f}"` : ''} data-d="${700 + i * 90}" data-t="800">${f === 'dur' ? fmtDur(to) : fmt(to)}</span>`;
  const tiles = tile('c-time', 'timer', cnt(dur, 0, 'dur'), 'durée', 0)
    + tile('c-sets', 'check', cnt(sessionSets(s), 1), plural(sessionSets(s), 'série').replace(/^\d+\s/, ''), 1)
    + (K.total ? tile('c-kcal', 'flame', cnt(Math.round(K.total), 2), 'kcal', 2) : tile('c-kcal', 'bolt', cnt(reps, 2), 'reps', 2))
    + tile('c-pr' + (nPR ? ' on' : ''), 'trophy', nPR, nPR > 1 ? 'records' : 'record', 3);

  let h = `<div class="card summary shero${go ? ' go' : ''}"><div class="sh-bg" style="background-image:url(img/${programArt(prog)}.jpg)"></div>${typeof mochiStk === 'function' ? mochiStk('cheer', 'sum') : ''}
      <div class="sh-k">${ic('check')} ${ui.summaryOld ? 'Résumé de séance' : 'Séance terminée'}</div>
      <div class="sh-name">${esc(s.name)}</div>
      <div class="sh-date">${fmtDate(s.start)} · ${hm(s.start)} → ${hm(s.end)}</div>
      <div class="sh-main">${sumRing(vol ? (pvol ? vol / pvol : 1) : 1, inner, go, vol ? pvol || vol : dur)}<div class="sh-side">${side.join('')}</div></div>
      <div class="sh-tiles">${tiles}</div>
    </div>`;

  // records de la séance, en cartes dorées
  const prs = [];
  s.exercises.forEach(e => {
    const time = exKind(e.name) === 'time', val = x => (time ? x.r || 0 : e1rm(x));
    const top = e.sets.filter(x => x.pr).reduce((b, x) => (!b || val(x) > val(b) ? x : b), null);
    if (!top) return;
    const H = exHistory(e.name).filter(h => h.date < s.start);
    const old = time ? Math.max(0, ...H.flatMap(h => h.sets.map(x => x.r || 0))) : Math.max(0, ...H.map(h => h.best));
    prs.push({ e, x: top, time, d: old ? val(top) - old : 0 });
  });
  if (prs.length) h += `<span class="label sum-lbl">${prs.length > 1 ? `${prs.length} nouveaux records` : 'Nouveau record'} 🏆</span>
    <div class="spr-grid${prs.length === 1 ? ' one' : ''}">${prs.map((p, i) => `<button class="spr" data-action="open-ex" data-name="${esc(p.e.name)}" style="--i:${i}">
      <span class="spr-ic">${ic('trophy')}</span><span class="spr-n">${esc(p.e.name)}</span>
      <b class="spr-v">${p.time ? `${p.x.r}<i>s</i>` : `${fmt(p.x.w)}<i>kg</i> × ${p.x.r}`}</b>
      <span class="spr-e">${p.time ? 'tenu' : `≈ ${fmt(round(e1rm(p.x), 0.5))} kg sur 1 rép.`}</span>
      ${p.d > 0 ? `<span class="spr-d">+${p.time ? `${p.d} s` : `${fmt(round(p.d, 0.5) || 0.5)} kg`} vs ton ancien record</span>` : ''}</button>`).join('')}</div>`;

  if (s.exercises.some(e => exKind(e.name) === 'cardio') && typeof summaryKcalHtml === 'function') h += summaryKcalHtml(s);
  h += `<span class="label sum-lbl">Exercice par exercice</span><div class="card sum-ex">${summaryCompare(s)}</div>`;
  h += sumMusclesHtml(s);
  const nt = !ui.summaryOld && typeof nextTimeHtml === 'function' ? nextTimeHtml(s) : '';
  if (nt) h += `<div class="card sum-nt">${nt}</div>`;
  if ((ui.summaryBadges || []).length) h += `<div class="sum-bdg">${ui.summaryBadges.map(id => { const b = badgeById(id); return b ? `<div class="sbd"><span class="sbd-ic">${b[1]}</span><span><small>Badge débloqué</small><b>${b[2]}</b><em>${b[3]}</em></span></div>` : ''; }).join('')}</div>`;
  h += `<div class="sum-btns">${state.friends.length && !ui.summaryOld ? `<button class="btn primary" data-action="share-profile">📤 Envoyer à mes amis</button>` : ''}
      <button class="btn" data-action="close-summary">${ui.summaryOld ? (ui.summaryBack ? '‹ Retour aux séances' : 'Fermer') : 'OK'}</button></div>`;
  return h;
}

/** Muscles travaillés pendant la séance : silhouette colorée selon les séries, puis la semaine. */
function sumMusclesHtml(s) {
  const P = {}, X = {}, W = {};
  s.exercises.forEach(e => {
    if (exKind(e.name) !== 'reps') return;
    const n = e.sets.length, m = muscleOf(e.name);
    if (m !== 'Autre') P[m] = (P[m] || 0) + n;
    musclesOfEx(e.name).forEach(k => { if (k !== m) X[k] = (X[k] || 0) + n; });
  });
  MUSCLES.forEach(m => { const v = (P[m] || 0) + (X[m] || 0) / 2; if (v) W[m] = v; });
  const ms = Object.keys(P).sort((a, b) => P[b] - P[a]);
  if (!ms.length) return '';
  const max = Math.max(...Object.values(W)), rgb = (getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb') || '').trim() || '74, 222, 128';
  const a = v => (0.28 + 0.72 * Math.min(1, v / max)).toFixed(2);
  const opts = { color: v => (v ? `rgba(${rgb},${a(v)})` : '#2a322e'), action: 'sum-muscle' };
  ui.sumMus = { P, X };
  return `<span class="label sum-lbl">Muscles travaillés</span><div class="card sum-mus">
    <div class="smu-bodies">${anatomy('front', W, opts)}${anatomy('back', W, opts)}</div>
    <div class="smu-chips">${ms.map(m => `<button class="smu-c" data-action="sum-muscle" data-m="${esc(m)}" style="--a:${a(W[m])}"><i></i>${esc(m)} <b>${P[m]}</b></button>`).join('')}</div>
    <p class="smu-note">séries par muscle · plus c'est vif, plus il a travaillé (les muscles qui aident comptent pour moitié)</p>
    ${typeof weekMusclesHtml === 'function' ? weekMusclesHtml(s) : ''}</div>`;
}

/** Fin de séance : chaque exercice comparé à sa dernière fois, avec sa courbe, puis un mot du coach. */
function summaryCompare(s) {
  const best = e => Math.max(0, ...e.sets.map(e1rm)), top = sets => sets.reduce((a, x) => (e1rm(x) > e1rm(a) || (!e1rm(a) && (x.r || 0) > (a.r || 0)) ? x : a), sets[0]);
  const setTxt = x => x ? (x.w ? `${fmt(x.w)}×${x.r}` : `${x.r} reps`) + (x.rpe ? `<small>@${x.rpe}</small>` : '') : '–';
  const rows = s.exercises.map(e => {
    const kind = exKind(e.name), pr = e.sets.some(x => x.pr);
    const H = exHistory(e.name), me = H.find(h => h.id === s.id), before = H.filter(h => h.date < s.start);
    // dernière fois dans les mêmes conditions (muscle frais ou déjà travaillé avant), sinon la dernière fois tout court
    const same = me ? before.filter(h => (h.pf || 0) === (me.pf || 0)) : [], prev = (same.length ? same : before).slice(-1)[0];
    const upto = H.filter(h => h.date <= s.start).slice(-8);
    if (kind === 'cardio') {
      const min = sum(e.sets.filter(x => x.u === 'min').map(x => x.r || 0)), km = sum(e.sets.map(x => x.km || 0));
      return { e, d: null, cardio: true, pr, sub: [min ? `${fmt(min)} min` : '', km ? `${fmt(km)} km` : ''].filter(Boolean).join(' · ') || plural(e.sets.length, 'série'), spark: sumSpark(upto.map(h => sum(h.sets.map(x => x.r || 0)))) };
    }
    if (kind === 'time') {
      const b = Math.max(0, ...e.sets.map(x => x.r || 0)), pb = prev ? Math.max(0, ...prev.sets.map(x => x.r || 0)) : 0;
      return { e, d: pb ? (b - pb) / pb : null, pr, sub: `${prev ? `${pb} s → ` : ''}<b>${b} s</b> · ${plural(e.sets.length, 'série')}`, spark: sumSpark(upto.map(h => h.maxReps)) };
    }
    const b = best(e), weighted = b > 0;
    const pb = prev ? (weighted ? prev.best : prev.maxReps) : 0, cur = weighted ? b : Math.max(0, ...e.sets.map(x => x.r || 0));
    const t = top(e.sets), pt = prev && top(prev.sets);
    return { e, d: pb && cur ? (cur - pb) / pb : null, pr, t, pt,
      sub: prev ? `${setTxt(pt)} → <b>${setTxt(t)}</b>` : `<b>${setTxt(t)}</b> · ${plural(e.sets.length, 'série')}`,
      spark: sumSpark(upto.map(h => (weighted ? h.best : h.maxReps)).filter(v => v > 0)) };
  });
  const cmp = rows.filter(r => r.d != null);
  const pill = r => r.cardio ? `<span class="sx-d c">${ic('heart')}</span>` : r.d == null ? '<span class="sx-d n">nouveau</span>'
    : `<span class="sx-d ${r.d > 0.005 ? 'p' : r.d < -0.005 ? 'm' : ''}">${r.d > 0.005 ? '↑' : r.d < -0.005 ? '↓' : '='} ${fmtPct(r.d).replace(/^[+−±-]?0 ?%$/, '0 %')}</span>`;
  const list = `<div class="sx-list">${rows.map((r, i) => `<div class="sx${r.pr ? ' pr' : ''}" style="--i:${i}"><div class="sx-t"><span class="sx-n">${r.pr ? ic('trophy', 'sx-tr') : ''}${esc(r.e.name)}</span><span class="sx-s">${r.sub}</span></div>${r.spark}${pill(r)}</div>`).join('')}</div>`;
  if (!cmp.length) {
    const nw = rows.filter(r => !r.cardio).length, cm = sum(s.exercises.map(e => sum(e.sets.filter(x => x.u === 'min').map(x => x.r || 0)))), ck = sum(s.exercises.map(e => sum(e.sets.map(x => x.km || 0))));
    return list + `<div class="coach-word">${ic('sparkles')} ${nw ? `Première fois pour ${nw > 1 ? 'ces exercices' : 'cet exercice'} : la prochaine séance, je te dirai exactement quoi mettre.` : `Cardio bouclé : ${fmt(cm)} min${ck ? ` et ${fmt(ck)} km` : ''}. Le cœur aussi, ça s'entraîne.`}</div>`;
  }
  const up = cmp.filter(r => r.d > 0.005).length, down = cmp.filter(r => r.d < -0.03).length;
  const nx = typeof cycleNext === 'function' ? cycleNext() : null, nxp = nx && state.programs.find(p => p.id === nx.pid);
  const word = up >= Math.max(1, cmp.length / 2) ? `Grosse séance : ${plural(up, 'exercice')} en progression. Mange bien et dors, c'est là que le muscle se construit.`
    : down > up ? `Séance plus dure que la dernière fois, ça arrive (sommeil, stress, fatigue). Si ça se répète, le coach allègera automatiquement.`
    : `Séance solide : tu tiens tes charges. Les reps vont monter, et la charge suivra.`;
  return list + `<p class="muted sc-note">% = force estimée de ta meilleure série vs la dernière fois (RPE compris : mêmes charge et reps mais plus dur = ↓). Courbe : tes 8 dernières fois.</p>
    <div class="coach-word">${ic('sparkles')} ${word}${nxp ? ` Prochaine : <b>${esc(nxp.name)}</b>.` : ''}</div>`;
}

/** Illustration d'une séance selon ses muscles principaux. */
function programArt(p) {
  if (!p) return 'double-biceps';
  const m = primaryOfProgram(p);
  if (m.has('Dos')) return 'traction';
  if (m.has('Quadriceps') || m.has('Ischios') || m.has('Fessiers')) return 'rack';
  if (m.has('Épaules')) return 'double-biceps-casque';
  if (m.has('Pectoraux')) return 'double-biceps';
  if (m.has('Biceps') || m.has('Triceps')) return 'curl';
  return 'double-biceps';
}

function viewCheckin() {
  const c = ui.checkin, p = state.programs.find(x => x.id === c.pid), rf = readinessFactor(ckValues());
  return `<div class="card checkin art-card">${art('tete-casque', 'top')}
    <div class="summary-title">Comment tu te sens ?</div>
    <div class="muted">${p ? esc(p.name) : 'Séance libre'} · le coach ajuste les charges du jour ${helpLink('forme')}</div>
    ${READINESS.map(([k, l, opts]) => `<span class="label">${l}</span>
      <div class="ck-opts">${opts.map(([e, t], i) => `<button class="${c.sel[k] === i ? 'on' : ''}" data-action="ck" data-k="${k}" data-i="${i}"><span>${e}</span>${t}</button>`).join('')}</div>`).join('')}
    <div class="coach-why" style="margin-top:12px;min-height:20px">${rf.txt || 'Forme normale : programme du coach sans ajustement.'}</div>
    <button class="btn primary big" data-action="ck-go" style="margin:12px 0 8px">C'est parti 💪</button>
    <button class="btn ghost" data-action="ck-cancel" style="margin:0">Annuler</button>
  </div>`;
}
function ckValues() {
  const c = ui.checkin, r = {};
  READINESS.forEach(([k, , opts]) => { r[k] = opts[c.sel[k]][2]; });
  return r;
}

function viewSeanceIdle() {
  if (!state.programs.length && !state.sessions.length) return viewOnboarding();
  if (ui.checkin) return viewCheckin();
  let h = '';
  const sum_ = ui.summary && state.sessions.find(s => s.id === ui.summary);
  if (sum_) h += viewSummary(sum_);

  const g = goal(), ws = weekStats(), cyc = cycleInfo();
  const weekChips = `<div class="hh-chips"><button class="hh-week" data-action="tab" data-tab="progres">${ringSVG(ws.goal ? ws.now / ws.goal : 0, 34, '', '')}<span><b>${ws.now}/${ws.goal || '–'}</b> cette semaine</span></button>
    ${ws.streak ? `<span class="hh-chip fire">🔥 ${ws.streak} sem.</span>` : ''}
    ${typeof noelChip === 'function' ? noelChip() + nyChip() : ''}${feteChip()}${typeof liveFriends === 'function' && liveFriends().length ? `<button class="hh-chip hh-live" data-action="tab" data-tab="amis"><i></i>${esc(liveFriends().map(f => f.name).slice(0, 2).join(', '))}${liveFriends().length > 2 ? ` +${liveFriends().length - 2}` : ''} en séance</button>` : ''}<span class="hh-chip">${g.icon} ${g.label}</span>${cyc ? `<span class="hh-chip">🔄 S${cyc.idx + 1}/${cyc.weeks}</span>` : ''}${ws.cardio ? `<span class="hh-chip">❤️ ${ws.cardio} min</span>` : ''}${ws.kcal ? `<button class="hh-chip hh-kc" data-action="tab" data-tab="progres">${ic('flame')} ≈ ${fmt(ws.kcal)} kcal</button>` : ''}</div>`;

  if (!state.programs.length) {
    h += weekChips + `<div class="card empty"><p>Aucun programme.</p>${Object.entries(TEMPLATES).map(([k, t]) => `<button class="btn" data-action="seed" data-t="${k}">${t.label}</button>`).join('')}</div>`;
    h += (typeof nyCard === 'function' ? nyCard() + hwCard() : '') + (typeof tsCard === 'function' ? tsCard() : '') + (typeof ftCard === 'function' ? ftCard() : '') + streakCard() + (typeof mcCard === 'function' ? mcCard() : '') + wrappedCard();
  } else {
    const lastS = state.sessions[state.sessions.length - 1];
    const lastIdx = lastS ? state.programs.findIndex(p => p.id === lastS.programId) : -1;
    let nextIdx = lastIdx >= 0 ? (lastIdx + 1) % state.programs.length : 0;
    const pr = planCycle().length ? projection(14) : null, td0 = todayISO();
    const nextIso = pr ? [...pr.keys()].find(k => pr.get(k) !== 'rest') : null;
    const cy = nextIso ? { pid: pr.get(nextIso), after: [...pr.keys()].filter(k => k > nextIso && pr.get(k) !== 'rest').slice(0, 2).map(k => pr.get(k)) } : null;
    const np = cy ? state.programs.find(p => p.id === cy.pid) : state.programs[nextIdx], nl = lastSessionOf(np.id);
    if (cy) nextIdx = state.programs.indexOf(np);
    const doneToday = state.sessions.some(s => isoOf(s.start) === td0);
    const restToday = pr && pr.get(td0) === 'rest';
    const resting = restToday && !doneToday;
    // la séance du jour d'abord ; blason, bilan, conseils… regroupés juste dessous, dans une rangée à faire défiler
    const feed = [typeof nyCard === 'function' ? nyCard() : '', typeof hwCard === 'function' ? hwCard() : '', typeof tsCard === 'function' ? tsCard() : '', typeof ftCard === 'function' ? ftCard() : '',
      streakCard(), typeof mcCard === 'function' ? mcCard() : '', wrappedCard(), balanceNudge(), recapCard(), backupNudge(), measureNudge()].filter(x => x && x.trim());
    h += `<div class="home-hero hero art-card${resting ? ' rest' : ''}${doneToday ? ' done' : ''}" style="--sc:${sessColor(np.name)}">
        ${art(resting ? 'repos' : programArt(np))}
        ${state.settings.theme === 'noel' ? xmasLights(7, 'xl-card') + xmasHang(HERO_ORNS) : state.settings.theme === 'kawaii' ? xmasLights(7, 'xl-card', KW_COLORS) + kwHang(KW_HERO_ORNS) : state.settings.theme === 'nouvelan' && typeof nyHang === 'function' ? nyBunting(6, 'nyb-card') + nyHang() : state.settings.theme === 'halloween' && typeof hwHang === 'function' ? hwHero() : ''}
        <div class="hh-in">
          ${weekChips}
          <div class="hh-k">${doneToday ? '✅ Séance du jour faite · prochaine ' + nextDayLabel() : resting ? (planMode() === 'auto' ? 'Repos conseillé aujourd\'hui 😴' : 'Repos aujourd\'hui 😴') + ' · prochaine ' + nextDayLabel() : "Aujourd'hui"}</div>
          <div class="hh-name">${esc(np.name)}</div>
          ${resting ? `<div class="hero-why">${esc(pr.why.get(td0) || '')}. Tu peux quand même lancer la séance si tu te sens prêt.</div>` : ''}
          <div class="hh-meta"><span>${ic('dumbbell')} ${plural(np.exercises.length, 'exercice')}</span><span>⏱ ~${estMinutes(np)} min</span><span>${nl ? 'dernière ' + daysAgo(nl.start) : 'jamais faite'}</span></div>
          <div class="hero-ex">${np.exercises.map(e => `<span>${esc(e.name)}</span>`).join('')}</div>
          ${painBanner(np)}
          <button class="btn ${resting || doneToday ? '' : 'primary glow'} big hh-go" data-action="start" data-id="${np.id}">${resting || doneToday ? 'Lancer quand même' : 'Commencer 💪'}</button>
          ${cy ? `<div class="hero-after">Ensuite : ${cy.after.map(id => esc(state.programs.find(p => p.id === id).name)).join(' → ')}</div>` : ''}
        </div>
        ${weekStrip()}
      </div>`;
    if (typeof pkHome === 'function') h += pkHome();
    h += feedRail(feed);
    h += (typeof xmGift === 'function' ? xmGift() : '') + recoveryCard();
    h += `<button class="card ai-cta" data-action="ai-open"><span class="ai-cta-ic">${ic('ai')}</span><div style="flex:1;text-align:left"><b>Coach IA</b><div class="muted" style="font-size:13px">Pose une question sur ton entraînement : il connaît tes données</div></div><span class="muted">›</span></button>`;
    const others = state.programs.filter((p, i) => i !== nextIdx && p.exercises.length);
    if (others.length) h += '<span class="label">Autres séances</span><div class="other-rail">' + others.map(p => {
      const last = lastSessionOf(p.id);
      return `<button class="or-c" data-action="start" data-id="${p.id}" style="--sc:${sessColor(p.name)}">
        <b>${esc(p.name)}</b><small>${plural(p.exercises.length, 'exercice')} · ~${estMinutes(p)} min</small><small>${last ? daysAgo(last.start) : 'jamais faite'}</small><span class="or-go">▶</span></button>`;
    }).join('') + `<button class="or-c or-free" data-action="start-free"><b>Séance libre</b><small>sans programme</small><span class="or-go">＋</span></button></div>`;
  }
  if (!state.programs.length) h += `<button class="btn ghost" data-action="start-free">Séance libre</button>`;
  if (state.sessions.length < 5) h += `<button class="btn ghost" data-action="help">📖 Mode d'emploi : bien utiliser l'app</button>`;
  const s = state.sessions[state.sessions.length - 1];
  if (s && !sum_) h += `<span class="label">Dernière séance</span>${sessionCard(s, true)}`;
  return h;
}

/** Cartes d'info de l'accueil en rangée qui défile (une seule : affichée telle quelle). */
function feedRail(F) {
  if (!F.length) return '';
  if (F.length === 1) return F[0];
  return `<span class="label">À la une <small class="muted">· ${F.length}</small></span><div class="feed"><div class="feed-rail">${F.map(c => `<div class="fr-slot">${c}</div>`).join('')}</div>
    <div class="feed-dots" aria-hidden="true">${F.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div></div>`;
}
function feedDots(r) {
  const sl = r.querySelector('.fr-slot'); if (!sl) return;
  const i = Math.round(r.scrollLeft / (sl.offsetWidth + 10));
  r.parentElement.querySelectorAll('.feed-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
}
document.addEventListener('scroll', e => { const t = e.target; if (t && t.classList && t.classList.contains('feed-rail')) { ui.feedX = t.scrollLeft; feedDots(t); } }, true);

/* ---------- Progrès → Vue : sommaire collant (un bouton par section, celle à l'écran en surbrillance) ---------- */
const TOC_NAMES = [[/mouvements cl/i, 'Mouvements'], [/^records/i, 'Records'], [/caps/i, 'Caps'], [/équilibre/i, 'Équilibre'], [/niveaux/i, 'Niveaux'],
  [/semaine par semaine/i, 'Volume'], [/cardio/i, 'Cardio'], [/séries par muscle/i, 'Muscles'], [/stagnation/i, 'Stagnations'], [/objectif et/i, 'Objectif']];
const tocName = t => { t = t.replace(/\s+/g, ' ').replace(/\?/g, '').trim(); const m = TOC_NAMES.find(([re]) => re.test(t)); return m ? m[1] : t.split(' · ')[0].split(' ').slice(0, 2).join(' '); };
function buildToc() {
  const toc = document.getElementById('pv-toc'); if (!toc) return;
  const L = [...document.querySelectorAll('#view > .label')];
  if (L.length < 3) { toc.remove(); return; }
  const tb = document.querySelector('.topbar');
  document.documentElement.style.setProperty('--tb-h', (tb ? tb.offsetHeight : 60) + 'px');
  toc.innerHTML = L.map((l, i) => { l.id = 'pv-s' + i; return `<button class="pv-c" data-action="toc-go" data-i="${i}">${esc(tocName(l.textContent))}</button>`; }).join('');
  tocSpy();
}
function tocSpy() {
  const toc = document.getElementById('pv-toc'); if (!toc || !toc.children.length) return;
  const lim = toc.getBoundingClientRect().bottom + 24;
  let cur = 0; document.querySelectorAll('#view > .label[id^="pv-s"]').forEach((l, i) => { if (l.getBoundingClientRect().top <= lim) cur = i; });
  if (toc.dataset.cur === String(cur)) return;
  toc.dataset.cur = cur;
  [...toc.children].forEach((c, i) => c.classList.toggle('on', i === cur));
  const c = toc.children[cur]; if (c) toc.scrollTo({ left: Math.max(0, c.offsetLeft - 16), behavior: 'smooth' });
}
window.addEventListener('scroll', () => { if (ui.tab === 'progres' && ui.progMode === 'vue') tocSpy(); }, { passive: true });

/** Nom de séance abrégé pour les petites cases : « Haut A », « Pec/Tri », « Jamb. ». */
function shortName(n) {
  const w = String(n || '').trim().split(/\s*[\/+&]\s*|\s+-\s+|\s+/).filter(Boolean);
  const suf = w.length > 1 && w[w.length - 1].length <= 2 ? w.pop() : '';
  for (let i = w.length - 1; i > 0 && w.length > 1; i--) if (/^(du|de|des|d|le|la|les|et|à|au|aux|en)$/i.test(w[i])) w.splice(i, 1);
  if (w.length >= 2) return w.slice(0, 2).map(x => x.slice(0, 3)).join('/') + (suf ? ' ' + suf : '');
  const head = w[0] || '';
  return (head.length > 5 ? head.slice(0, 4) + '.' : head) + (suf ? ' ' + suf : '');
}

/* ---------- Séance : en cours ---------- */
function stepperRow(ei, si) {
  return `<div class="stepper">
    <div class="st-grp"><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="w" data-d="-1" aria-label="Moins de charge">−</button><span>${fmt(stepFor(state.active.exercises[ei].name, state.active.exercises[ei].sets[si].w))} kg</span><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="w" data-d="1" aria-label="Plus de charge">+</button></div>
    <div class="st-grp"><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="-1" aria-label="Une répétition de moins">−</button><span>1 rep</span><button data-action="step" data-ei="${ei}" data-si="${si}" data-f="r" data-d="1" aria-label="Une répétition de plus">+</button></div>
  </div>`;
}
function replacePanel(ex, ei) {
  const alts = alternatives(ex.name, state.active.exercises.filter(e => e !== ex).map(e => e.name)).slice(0, 8);
  return `<div class="alt-panel">
    <div class="alt-head">Remplacer par… <span class="muted">(${muscleOf(ex.name)})</span></div>
    ${alts.map(a => `<button class="alt" data-action="ex-replace-with" data-ei="${ei}" data-name="${esc(a.name)}"><b>${esc(a.name)}</b><span class="muted">${a.last ? 'dernier : ' + setsStr(a.last.sets.slice(0, 3)) : 'jamais fait'}</span></button>`).join('')}
    <div class="row"><button class="btn small ghost" data-action="ex-replace-custom" data-ei="${ei}">Autre…</button><button class="btn small ghost" data-action="ex-replace-cancel" data-ei="${ei}">Annuler</button></div>
  </div>`;
}
function addExPanel() {
  const m = ui.addMuscle || 'Pectoraux';
  const map = new Map();
  if (m === 'Cardio') [...CARDIO_LIB, ...allExerciseNames().filter(n => exKind(n) === 'cardio')].forEach(n => map.set(keyEx(n), n));
  else [...(LIBRARY[m] || []), ...allExerciseNames().filter(n => muscleOf(n) === m && exKind(n) !== 'cardio')].forEach(n => map.set(keyEx(n), n));
  return `<div class="card alt-panel">
    <div class="alt-head">Ajouter un exercice</div>
    <div class="chips" style="margin-bottom:8px">${[...MUSCLES.filter(x => x !== 'Autre'), 'Cardio'].map(x => `<button class="chip${x === m ? ' on' : ''}" data-action="addex-muscle" data-m="${x}" aria-pressed="${x === m}">${x}</button>`).join('')}</div>
    ${[...map.values()].map(n => { const lp = lastPerf(n); return `<button class="alt" data-action="addex-pick" data-name="${esc(n)}"><b>${esc(n)}</b>${lp ? `<span class="muted">dernier : ${setsStr(lp.sets.slice(0, 3))}</span>` : ''}</button>`; }).join('')}
    <div class="row"><button class="btn small ghost" data-action="addex-custom">${m === 'Cardio' ? 'Autre activité cardio…' : 'Autre (nom libre)…'}</button><button class="btn small ghost" data-action="addex-cancel">Annuler</button></div>
  </div>`;
}
function replaceEx(ei, name) {
  const ex = state.active.exercises[ei];
  if (ex.sets.some(s => s.done)) { ex.name = name; ex.last = lastPerf(name); ex.histBest = bestE1RM(name); ex.replace = false; recomputePR(ex); }
  else state.active.exercises[ei] = makeActiveEx({ name, sets: ex.targetSets || ex.sets.length, reps: repsLabel(exReps(ex)), rest: ex.rest, superset: ex.superset }, null, state.active.exercises.slice(0, ei));
  save(); render(); scrollToEx(ei);
}

/** Phrase courte du coach : la 1re phrase, sans les précisions entre parenthèses ni les ajouts « · … ». */
function coachShort(why) {
  const full = String(why || '').trim();
  let t = full.split(' · ')[0].replace(/\s*\((?:puis |[^)]{26,})[^)]*\)/g, '').trim();
  const m = t.match(/^(.+?[.!?])(?=\s+[A-ZÀ-Ý0-9])/);
  if (m) t = m[1];
  if (!/[.!?…]$/.test(t)) t += '.';
  return t;
}
function coachBox(P, ei) {
  if (!P) return '';
  const alts = P.alts && ei != null ? `<div class="pain-alts">${P.alts.map(n => `<button class="chip" data-action="ex-replace-with" data-ei="${ei}" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
  const [cls, lbl] = KIND_TAG[P.kind] || KIND_TAG.keep;
  const full = String(P.why || '').trim(), short = coachShort(full), more = short.replace(/\.$/, '') !== full.replace(/\.$/, '');
  return `<div class="coach">
    <div class="coach-top"><span class="tag ${cls}">${lbl}</span><span>🎯 <b>${P.unit === 'min' ? `${P.reps} min` : P.unit === 's' ? `${P.w ? `+${fmt(P.w)} kg · ` : ''}${fmtSec(P.reps)}` : P.w != null ? `${fmt(P.w)} kg × ${P.reps}` : `${P.reps} reps`}</b> ${more ? '<button class="help" data-action="coach-more" aria-label="Le détail du coach">?</button>' : helpLink('coach')}</span></div>
    <div class="coach-why${more ? ' has-more' : ''}"${more ? ' data-action="coach-more" role="button" tabindex="0"' : ''}>${esc(short)}${more ? ' <span class="cw-more">détail ›</span>' : ''}</div>
    ${more ? `<div class="coach-full" data-action="coach-more">${esc(full)} <button class="link" data-action="help" data-s="coach">Comment marche le coach ›</button></div>` : ''}${alts}</div>`;
}

function rpeRow(ei, si) {
  return `<div class="rpe-row" id="rpe-${ei}">
    <div class="rpe-q">Difficulté de la série ? <span class="muted">(RPE)</span> ${helpLink('rpe')}</div>
    <div class="rpe-chips">${[5, 6, 7, 8, 9, 10].map(v => `<button data-action="set-rpe" data-ei="${ei}" data-si="${si}" data-v="${v}" class="${v === Math.round(targetRPE()) ? 'target' : ''}" aria-label="RPE ${v === 5 ? '5 ou moins, très facile' : v}">${v === 5 ? '≤5' : v}</button>`).join('')}</div>
    <div class="rpe-help">≤5 très facile · 6 facile · 7 = 3 reps en réserve · 8 = 2 · 9 = 1 · 10 échec</div>
  </div>`;
}

/** Intensité d'un bloc de cardio, juste après l'avoir validé (comme le RPE en muscu). */
function itRow(ei, si) {
  return `<div class="rpe-row it-row" id="it-${ei}">
    <div class="rpe-q">Intensité ? <span class="muted">(test de la parole)</span></div>
    <div class="it-chips">${[1, 2, 3, 4, 5].map(v => `<button data-action="set-it" data-ei="${ei}" data-si="${si}" data-v="${v}" class="it-${v}" aria-label="${CARDIO_IT[v][0]} : ${CARDIO_IT[v][1]}"><b>${CARDIO_IT[v][0]}</b><small>${CARDIO_IT[v][1]}</small></button>`).join('')}</div>
  </div>`;
}

function viewSeanceActive() {
  const a = state.active, rest0 = state.settings.defaultRest, cyc = cycleInfo();
  const total = sum(a.exercises.map(e => e.sets.length));
  const done = sum(a.exercises.map(e => e.sets.filter(s => s.done).length));
  let h = `<div class="session-head">
      <div class="sh-info"><div class="session-name">${esc(a.name)}</div><div class="sh-meta">${plural(a.exercises.length, 'exercice')}${cyc ? ` · cycle S${cyc.idx + 1}/${cyc.weeks}` : ''}</div></div>
      <div class="sh-btns"><button class="sh-quit" data-action="cancel" aria-label="Abandonner la séance">✕</button>${a.exercises.length ? '<button class="sh-quit sh-focus" data-action="focus-on" aria-label="Mode focus : une série à la fois, gros boutons">🎯</button>' : ''}<button class="btn primary${total && done === total ? ' glow' : ''}" data-action="finish">Terminer</button></div>
    </div>
    ${liveStats()}
    ${state.settings.ghostLive ? ghostCard() : ''}`;

  const nowEi = ui.nextEi != null && a.exercises[ui.nextEi] && a.exercises[ui.nextEi].sets.some(s => !s.done) ? ui.nextEi : a.exercises.findIndex(e => e.sets.some(s => !s.done));
  a.exercises.forEach((ex, ei) => {
    const rr = exReps(ex), kind = exKind(ex.name);
    const prev = a.exercises[ei - 1], next = a.exercises[ei + 1];
    const inSS = (ex.superset && next) || (prev && prev.superset);
    const nextIdx = ex.sets.findIndex(s => !s.done);
    const nextSet = ex.sets[nextIdx];
    const best = kind === 'reps' ? exBest(ex) : 0;
    const note = meta(ex.name).note;
    const allDone = ex.sets.length && nextIdx === -1;
    const firstOfMuscle = !a.exercises.slice(0, ei).some(e => muscleOf(e.name) === muscleOf(ex.name));
    const autoWarm = kind === 'reps' && firstOfMuscle && !ex.sets.some(s => s.done) && (isCompound(ex.name) || ['machine', 'halteres', 'poulie'].includes(equipKind(ex.name)));
    const showWarm = kind === 'reps' && (ex.warm != null ? ex.warm : autoWarm);
    const warm = showWarm ? warmupPlan(ex, ei, a.exercises) : [];
    const rpePending = state.settings.askRPE && ex.lastDone != null && ex.sets[ex.lastDone] && ex.sets[ex.lastDone].done && ex.sets[ex.lastDone].rpe == null;
    if (allDone && !ex.open && !rpePending && !ex.menu) {
      h += `<section class="card ex ex-compact" id="ex-${ei}" data-action="ex-open" data-ei="${ei}" role="button" tabindex="0" aria-label="${esc(ex.name)} terminé, ouvrir">
        <div class="ex-head"><h2>✅ ${esc(ex.name)}</h2><span class="muted">${ex.sets.some(s => s.pr) ? '🏆 ' : ''}${plural(ex.sets.length, 'série')} ›</span></div>
        <div class="last">${setsStr(ex.sets, ex.name)}${(D => D ? ` <i class="sl-d ${D.cls}">${D.txt}</i>` : '')(exDelta(ex, kind))}</div>
        ${ui.lastFin === ei && kind === 'reps' ? `<div class="ex-quick-acts"><span class="muted">Finir en beauté ?</span>
          <button class="btn small" data-action="ex-drop" data-ei="${ei}">↘ Dégressive</button>
          <button class="btn small" data-action="ex-rp" data-ei="${ei}">⏸ Rest-pause</button>
          <button class="btn small ghost" data-action="add-set" data-ei="${ei}">+ Série</button></div>` : ''}</section>`;
      return;
    }
    const sub = kind === 'cardio' ? 'Cardio' : `${muscleOf(ex.name)} · ${kind === 'time' ? 'en durée' : isCompound(ex.name) ? 'polyarticulaire' : 'isolation'}`;
    const head = kind === 'cardio' ? '<span>min</span><span>km</span><span>kcal</span>' : kind === 'time' ? '<span>lest</span><span>durée</span>' : '';

    h += `<section class="card ex${inSS ? ' ss' : ''}${allDone ? ' ex-done' : ''}${ei === nowEi ? ' ex-now' : ''}" id="ex-${ei}">
      <div class="ex-head">
        <div><h2 class="ex-name" data-action="ex-quick" data-name="${esc(ex.name)}" role="button" tabindex="0" aria-label="${esc(ex.name)} : fiche et historique">${allDone ? '✅ ' : ''}${esc(ex.name)}&nbsp;<span class="ex-chev" aria-hidden="true">›</span></h2><div class="ex-sub">${sub}${ex.sets.length > 1 ? `<span class="ex-dots" aria-hidden="true">${ex.sets.map(x => `<i class="${x.done ? 'on' : ''}${x.pr ? ' pr' : ''}"></i>`).join('')}</span>` : ''}</div></div>
        <div class="ex-tools">${rr ? `<span class="pill">${ex.targetSets || ex.sets.length} × ${kind === 'reps' ? repsLabel(rr) : rr.max + ' ' + unitOf(ex.name)}</span>` : ''}
          <button class="ex-opt${ex.menu ? ' on' : ''}" data-action="ex-menu" data-ei="${ei}" aria-label="Options de ${esc(ex.name)}" aria-expanded="${!!ex.menu}">⋯</button></div>
      </div>
      ${ex.menu ? `<div class="ex-menu">
          ${a.exercises.length > 1 ? `<button class="btn small ghost" data-action="ex-reorder">↕ Réorganiser</button>` : ''}
          <button class="btn small ghost" data-action="ex-rename" data-ei="${ei}">Remplacer</button>
          <div class="ex-kind" role="group" aria-label="Mesure">${[['reps', 'Reps + kg'], ['time', 'Durée'], ['cardio', 'Cardio']].map(([k, l]) => `<button class="chip${kind === k ? ' on' : ''}" data-action="ex-kind" data-ei="${ei}" data-k="${k}" aria-pressed="${kind === k}">${l}</button>`).join('')}</div>
          <button class="btn small ghost" data-action="ex-note" data-ei="${ei}">📝 Note</button>
          ${next ? `<button class="btn small ghost" data-action="ex-ss" data-ei="${ei}">⇄ Superset ${ex.superset ? 'on' : 'off'}</button>` : ''}
          <button class="btn small ghost" data-action="ex-progress" data-ei="${ei}">📈 Progression</button>
          <button class="btn small ghost danger" data-action="ex-remove" data-ei="${ei}">Retirer</button>
        </div>` : ''}
      ${ex.replace ? replacePanel(ex, ei) : ''}
      ${ex.superset && next ? `<div class="ss-label">⇄ Superset → enchaîne avec <b>${esc(next.name)}</b></div>` : ''}
      ${note ? `<div class="note" data-action="ex-note" data-ei="${ei}" role="button" tabindex="0">📝 ${esc(note)}</div>` : ''}
      ${!allDone ? coachBox(ex.presc, ei) : ''}
      <div class="last">${lastLineHTML(ex, kind, best)}</div>
      ${showWarm ? `<div class="warm">
          <div class="warm-head"><span>🔥 Échauffement${equipKind(ex.name) === 'halteres' ? ' <small class="muted">par haltère</small>' : ''}</span><button class="link" data-action="ex-warm" data-ei="${ei}">masquer</button></div>
          ${warm.length ? `<div class="warm-chips">${warm.map((w, wi) => `<button class="warm-row${ex.wd && ex.wd.includes(wi) ? ' done' : ''}" data-action="warm-done" data-ei="${ei}" data-wi="${wi}" aria-pressed="${!!(ex.wd && ex.wd.includes(wi))}">
              <span class="wchk" aria-hidden="true">${ex.wd && ex.wd.includes(wi) ? '✓' : ''}</span><span class="wr-t"><b>${fmt(w.w)} kg × ${w.r}</b></span></button>`).join('')}</div>`
            : '<div class="muted">Indique la charge de travail pour calculer l\'échauffement.</div>'}
        </div>` : ''}
      ${head ? `<div class="set-cols ${kind}"><span></span>${head}<span></span></div>` : ''}
      <div class="sets">${ex.sets.map((s, si) => setRowHTML(ex, ei, s, si, kind, si === nextIdx)).join('')}
      </div>
      ${kind === 'reps' ? `<div class="row ex-acts">
        <button class="btn small" data-action="add-set" data-ei="${ei}">+ Série</button>
        <button class="btn small" data-action="ex-drop" data-ei="${ei}">↘ Dégressive</button>
        <button class="btn small" data-action="ex-rp" data-ei="${ei}">⏸ Rest-pause</button>
      </div>` : ''}
      <div class="row ex-acts2">
        ${kind !== 'reps' ? `<button class="btn small ghost" data-action="add-set" data-ei="${ei}">+ ${kind === 'cardio' ? 'Bloc' : 'Série'}</button>` : ''}
        <button class="btn small ghost" data-action="del-set" data-ei="${ei}">− ${kind === 'cardio' ? 'Bloc' : 'Série'}</button>
        ${kind === 'reps' && !showWarm ? `<button class="btn small ghost" data-action="ex-warm" data-ei="${ei}">🔥 Échauff.</button>` : ''}
        ${kind !== 'cardio' ? `<button class="btn small ghost" data-action="rest-now" data-ei="${ei}" aria-label="Lancer le repos">⏱ ${fmtClock(ex.rest || rest0)}</button>` : ''}
      </div>
    </section>`;
  });

  h += ui.addEx ? addExPanel() : `<button class="btn big" data-action="add-ex-active">+ Ajouter un exercice</button>`;
  h += liveMuscleCard();
  h += `
        <button class="btn ghost danger" data-action="cancel">Abandonner la séance</button>`;
  return h;
}

/** Une ligne de série selon le type d'exercice. */
/* ---------- La dernière fois, série par série ---------- */
/** Série de la dernière séance au même rang (séries normales : dégressives et rest-pause à part). */
function lastSetFor(ex, si) {
  const s = ex.sets[si];
  if (!ex.last || !s || s.t || exKind(ex.name) === 'cardio') return null;
  const k = ex.sets.slice(0, si).filter(x => !x.t).length;
  return ex.last.sets.filter(x => !x.t)[k] || null;
}
const lastTxt = (L, kind) => kind === 'time' ? `${L.w ? `+${fmt(L.w)} kg · ` : ''}${fmtSec(L.r ?? 0)}` : L.w ? `${fmt(L.w)} × ${L.r ?? '?'}` : `${L.r ?? '?'} reps`;
/** Séance allégée exprès (deload, reprise, douleur) : on montre l'écart sans le juger. */
const lightEx = ex => !!(ex.presc && /deload|pain/.test(ex.presc.kind || ''));
/** Écart d'une série avec la même série la dernière fois, RPE compris (mêmes reps plus facilement = progrès).
 *  cls : up (mieux), eq (pareil), dn (en dessous). */
function setDelta(s, L, kind, light) {
  if (!L || s.r == null) return null;
  const dw = Math.round(((s.w || 0) - (L.w || 0)) * 100) / 100, dr = (s.r || 0) - (L.r || 0), sg = v => v > 0 ? '+' : '−';
  const both = kind !== 'time' && s.rpe != null && L.rpe != null, de = both ? Math.round((s.rpe - L.rpe) * 10) / 10 : 0;
  const parts = [];
  if (Math.abs(dw) >= 0.25) parts.push(`${sg(dw)}${fmt(Math.abs(dw))} kg`);
  if (dr) parts.push(kind === 'time' ? `${sg(dr)}${Math.abs(dr)} s` : `${sg(dr)}${plural(Math.abs(dr), 'rep')}`);
  if (!parts.length && !de) return { txt: '= pareil', cls: 'eq' };
  if (!parts.length) return { txt: `${de < 0 ? 'plus facile' : 'plus dur'} · RPE ${sg(de)}${fmt(Math.abs(de))}`, cls: light ? 'eq' : de < 0 ? 'up' : 'dn' };
  if (de) parts.push(`RPE ${sg(de)}${fmt(Math.abs(de))}`);
  let cls;
  if (light) cls = 'eq';
  else if (kind === 'time') cls = (dw > 0 && dr >= 0) || (dr > 0 && dw >= 0) ? 'up' : (dw < 0 && dr <= 0) || (dr < 0 && dw <= 0) ? 'dn' : 'eq';
  else if (dw > 0 && (s.p == null || s.r >= s.p) && de <= 1) cls = 'up';   // charge montée et objectif du coach tenu
  else {
    // force estimée, avec les reps gardées en réserve si le RPE est noté des deux côtés ; au poids du corps : reps + réserve
    const sc = x => x.w ? e1rm({ w: x.w, r: x.r, rpe: both ? x.rpe : undefined }) : (x.r || 0) + (both ? 10 - x.rpe : 0);
    const A = sc(s), B = sc(L);
    cls = A > B * 1.004 ? 'up' : A < B * 0.996 ? 'dn' : 'eq';
  }
  return { txt: parts.join(' · '), cls };
}
/** Petite ligne sous une série : son chiffre de la dernière fois, et l'écart (objectif avant, résultat après). */
function setCapHTML(ex, si, kind, isNext) {
  const s = ex.sets[si], L = lastSetFor(ex, si);
  if (!L) return '';
  const D = s.done || isNext ? setDelta(s, L, kind, lightEx(ex)) : null;
  const pill = !D ? '' : s.done ? `<i class="sl-d ${D.cls}">${D.txt}</i>` : `<i class="sl-d goal">${D.cls === 'eq' && D.txt === '= pareil' ? 'à égaler' : 'objectif ' + D.txt}</i>`;
  return `<div class="set-last"><span>dernière fois <b>${lastTxt(L, kind)}</b>${L.rpe ? `<small>@${fmt(L.rpe)}</small>` : ''}</span>${pill}</div>`;
}
/** Exercice terminé face à la dernière fois : reps gagnées (mêmes charges) ou force estimée. */
function exDelta(ex, kind) {
  if (!ex.last || kind === 'cardio') return null;
  const C = ex.sets.filter(s => s.done && !s.t), L = ex.last.sets.filter(s => !s.t), n = Math.min(C.length, L.length);
  if (!n) return null;
  const light = lightEx(ex);
  let dr = 0, same = true;
  for (let i = 0; i < n; i++) { if ((C[i].w || 0) !== (L[i].w || 0)) same = false; dr += (C[i].r || 0) - (L[i].r || 0); }
  const rp = A => A.slice(0, n).every(x => x.rpe != null) ? sum(A.slice(0, n).map(x => x.rpe)) / n : null, eC = rp(C), eL = rp(L);
  if (same && !dr && eC != null && eL != null && Math.abs(eC - eL) >= 0.5)
    return { txt: `mêmes reps, ${eC < eL ? 'plus facile' : 'plus dur'} (RPE ${eC < eL ? '−' : '+'}${fmt(Math.round(Math.abs(eC - eL) * 10) / 10)})`, cls: light ? 'eq' : eC < eL ? 'up' : 'dn' };
  if (same) return !dr ? { txt: '= la dernière fois', cls: 'eq' }
    : { txt: `${dr > 0 ? '+' : '−'}${kind === 'time' ? Math.abs(dr) + ' s' : plural(Math.abs(dr), 'rep')} vs la dernière fois`, cls: light ? 'eq' : dr > 0 ? 'up' : 'dn' };
  if (kind === 'time') return null;
  const best = A => Math.max(...A.map(x => e1rm({ w: x.w, r: x.r })));
  const bC = best(C), bL = best(L);
  if (!bC || !bL) return null;
  const pct = Math.round((bC / bL - 1) * 100);
  return pct ? { txt: `${pct > 0 ? '+' : '−'}${Math.abs(pct)} % de force vs la dernière fois`, cls: light ? 'eq' : pct > 0 ? 'up' : 'dn' } : { txt: '= force de la dernière fois', cls: 'eq' };
}
/** Ligne « Dernière fois » de l'exercice : la date, et ce qui n'apparaît pas déjà série par série. */
function lastLineHTML(ex, kind, best) {
  if (!ex.last) return `Première fois sur cet exercice${best ? ` · record 1RM ≈ <b>${fmt(round(best, 0.5))}</b>` : ''}`;
  const when = fmtDate(ex.last.date, { weekday: 'short', day: 'numeric', month: 'short' });
  if (kind === 'cardio') return `Dernière fois (${when}) : <b>${setsStr(ex.last.sets, ex.name)}</b>`;
  const shown = ex.sets.filter(s => !s.t).length, LW = ex.last.sets.filter(s => !s.t);
  const rest = [...LW.slice(shown), ...ex.last.sets.filter(s => s.t)];
  return `Dernière fois le <b>${when}</b>${rest.length ? ` · en plus : <b>${setsStr(rest, ex.name)}</b>` : ''}${best ? ` · record 1RM ≈ <b>${fmt(round(best, 0.5))}</b>` : ''}`;
}

function setRowHTML(ex, ei, s, si, kind, isNext) {
  const id = `${ei}-${si}`;
  const inp = (f, mode, ph, unit, lbl) => `<label class="fld"><input data-field="${f}" data-ei="${ei}" data-si="${si}" inputmode="${mode}" enterkeyhint="next" value="${inVal(s[f])}" placeholder="${ph}" aria-label="${lbl}, série ${si + 1}"><span>${unit}</span></label>`;
  const fields = kind === 'cardio' ? inp('r', 'numeric', '0', 'min', 'Minutes') + inp('km', 'decimal', '–', 'km', 'Distance') + inp('kcal', 'numeric', typeof estKcal === 'function' && s.r ? String(estKcal(ex.name, s)) : '–', 'kcal', 'Calories')
    : kind === 'time' ? inp('w', 'decimal', '–', 'kg', 'Lest') + inp('r', 'numeric', '0', 's', 'Durée en secondes')
    : inp('w', 'decimal', '0', 'kg', 'Charge') + inp('r', 'numeric', '0', 'reps', 'Répétitions');
  const lbl = s.pr ? '🏆' : s.t === 'drop' ? '↘' : s.t === 'rp' ? 'RP' : si + 1;
  const cap = setCapHTML(ex, si, kind, isNext);
  return `
    <div class="set ${kind}${s.done ? ' done' : ''}${isNext ? ' next' : ''}${cap ? ' has-last' : ''}" id="set-${id}">
      <span class="sn" aria-label="Série ${si + 1}">${lbl}${s.rpe ? `<small>@${fmt(s.rpe)}</small>` : ''}</span>
      ${fields}
      <button class="check" data-action="toggle-set" data-ei="${ei}" data-si="${si}" aria-label="${s.done ? 'Annuler la' : 'Valider la'} série ${si + 1}" aria-pressed="${!!s.done}"><svg class="ic ic-tick ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>${cap}
    </div>
    ${isNext && kind === 'time' ? chronoRow(ex, ei, si) : isNext && kind === 'reps' ? stepperRow(ei, si) : ''}
    ${state.settings.askRPE && kind === 'reps' && s.done && s.rpe == null && ex.lastDone === si ? rpeRow(ei, si) : ''}
    ${kind === 'cardio' && s.done && s.it == null && ex.lastDone === si ? itRow(ei, si) : ''}`;
}

/* ---------- Programmes ---------- */
function undoProgBanner() {
  const U = state.progUndo;
  if (!U) return '';
  return `<div class="card undo-prog"><span class="undo-prog-ic">${ic('sync')}</span><div style="flex:1;min-width:0"><b>Programmes recalculés</b>
    <div class="muted" style="font-size:13px">${esc(U.label)} · ${daysAgo(U.at)}. Le résultat ne te va pas ?</div></div>
    <div class="undo-prog-btns"><button class="btn small primary" data-action="prog-undo">Revenir en arrière</button><button class="btn small ghost" data-action="prog-undo-keep">Garder</button></div></div>`;
}
function viewProgrammes() {
  if (ui.editing) {
    const p = state.programs.find(x => x.id === ui.editing);
    if (p) return viewEditor(p);
    ui.editing = null;
  }
  let h = state.programs.map(p => programCard(p)).join('');
  if (state.programs.length) {
    h = progsHero() + undoProgBanner() + aiProgPanel() + (ui.cycOpen ? cycleCard() : cycleSummary()) + `<span class="label">Tes séances · ${state.programs.length}</span>` + h;
    h += volumeCard();
    h += `<span class="label">Outils</span><div class="pg-tools">
      <button class="pgt" data-action="new-program"><span>＋</span><b>Nouveau programme</b><small>de zéro</small></button>
      <button class="pgt" data-action="prog-import"><span>📥</span><b>Importer</b><small>un programme reçu</small></button>
      <button class="pgt" data-action="apply-goal"><span>${goal().icon}</span><b>Adapter</b><small>${goal().label} · volume ${vol().label.toLowerCase()}</small></button>
      <button class="pgt" data-action="tpl-open"><span>📚</span><b>Modèles</b><small>PPL, full body…</small></button>
    </div>
    ${ui.tplOpen ? `<div class="card tpl-list">${Object.entries(TEMPLATES).map(([k, t]) => `<button class="btn prog" data-action="seed" data-t="${k}"><span class="prog-name">${t.label}</span><span class="muted">${t.desc}</span></button>`).join('')}</div>` : ''}`;
  } else {
    h += aiProgPanel() + `<span class="label">Partir d'un modèle</span>` + Object.entries(TEMPLATES).map(([k, t]) => `<button class="btn prog" data-action="seed" data-t="${k}"><span class="prog-name">${t.label}</span><span class="muted">${t.desc}</span></button>`).join('');
    h += `<button class="btn big" data-action="new-program">+ Nouveau programme</button><button class="btn ghost" data-action="prog-import">Importer un programme reçu</button>`;
  }
  return h;
}

/** Durée estimée d'un programme (séries × (≈40 s d'effort + repos)). */
function progMinutes(p) {
  const sec = sum(p.exercises.map(e => (+e.sets || 3) * (40 + (+e.rest || state.settings.defaultRest || 120))));
  return Math.round(sec / 300) * 5;
}
function programCard(p) {
  const prim = [...primaryOfProgram(p)], sec = [...musclesOfProgram(p)].filter(m => !primaryOfProgram(p).has(m));
  const nSets = sum(p.exercises.map(e => +e.sets || 0)), last = [...state.sessions].reverse().find(x => x.programId === p.id || x.name === p.name);
  const nx = projection(14), nextIso = [...nx.entries()].find(([, v]) => v === p.id);
  const when = nextIso ? (nextIso[0] === todayISO() ? "aujourd'hui" : dayN(nextIso[0]) - today() === 1 ? 'demain' : fmtDate(nextIso[0], { weekday: 'long' })) : null;
  return `<div class="card pcard" style="--sc:${sessColor(p.name)}">
    <div class="pc-head">
      <div class="pc-t"><h2>${esc(p.name)}</h2>
        <div class="pc-meta"><span>${fmt(Math.round(perWeekOf(p) * 10) / 10)}×/sem</span><span>${plural(p.exercises.length, 'exo')}</span><span>${nSets} séries</span><span>≈ ${progMinutes(p)} min</span></div></div>
      <button class="pc-ic" data-action="prog-send" data-id="${p.id}" aria-label="Envoyer ${esc(p.name)}">${ic('share')}</button>
    </div>
    <div class="prog-muscles">${prim.map(m => `<span>${m}</span>`).join('')}${sec.map(m => `<span class="sec">${m}</span>`).join('')}</div>
    <ol class="pc-ex">${p.exercises.map(e => `<li${e.superset ? ' class="ss"' : ''}><span>${esc(e.name) || '<i>sans nom</i>'}${e.superset ? ' <b class="pc-ss">⇄</b>' : ''}</span><b>${e.sets && e.reps ? `${e.sets}×${repsLabel(parseReps(e.reps))}` : ''}</b></li>`).join('') || '<li class="muted">Aucun exercice</li>'}</ol>
    <div class="pc-foot"><span class="muted">${when ? `📅 Prochaine : <b>${when}</b>` : ''}${when && last ? ' · ' : ''}${last ? `faite ${daysAgo(last.start)}` : ''}</span>
      <div class="pc-btns">${!state.active ? `<button class="btn small ghost" data-action="start" data-id="${p.id}" aria-label="Commencer ${esc(p.name)}">▶</button>` : ''}<button class="btn small" data-action="edit-program" data-id="${p.id}">Modifier</button></div></div>
  </div>`;
}
/** En-tête : la séance du jour et les 7 prochains jours. */
function progsHero() {
  const pr = projection(8), td = todayISO(), entries = [...pr.entries()].slice(0, 7);
  const name = id => (state.programs.find(p => p.id === id) || {}).name || '';
  const doneToday = state.sessions.some(x => isoOf(x.start) === td);
  const first = entries[0], isToday = first && first[0] === td;
  const nextS = entries.find(([, v]) => v !== 'rest');
  const big = isToday ? (first[1] === 'rest' ? 'Repos 😴' : esc(name(first[1]))) : nextS ? esc(name(nextS[1])) : '–';
  const k = doneToday && !isToday ? 'Séance du jour faite ✅ · Prochaine' : isToday ? "Aujourd'hui" : 'Prochaine séance';
  const pid = isToday && first[1] !== 'rest' ? first[1] : null;
  const days = entries.map(([iso, v]) => {
    const d = new Date(iso + 'T12:00'), rest = v === 'rest';
    return `<div class="phd${iso === td ? ' td' : ''}${rest ? ' rest' : ''}" style="${rest ? '' : `--sc:${sessColor(name(v))}`}"><small>${iso === td ? 'Auj.' : ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()]}</small><b>${rest ? '😴' : esc(shortName(name(v)))}</b></div>`;
  }).join('');
  return `<div class="bhero pghero"><div class="bhero-bg" style="background-image:url(img/barre-sol.jpg);background-position:center 62%"></div><div class="bhero-in">
    <small class="bh-k">${k}${!isToday && nextS ? ` · ${dayN(nextS[0]) - today() === 1 ? 'demain' : fmtDate(nextS[0], { weekday: 'long' })}` : ''}</small>
    <div class="pg-big">${big}</div>
    ${pid && !state.active && !doneToday ? `<button class="btn primary bh-cta" data-action="start" data-id="${pid}">▶ Commencer</button>` : ''}
    <div class="phd-row">${days}</div>
  </div></div>`;
}
/** Cycle replié : résumé + bouton pour l'ouvrir. */
function cycleSummary() {
  const m = planMode(), full = fullCycle(), nSess = full.filter(id => id !== REST).length;
  const lbl = m === 'auto' ? '🧠 Auto' : m === 'jours' ? '📅 Jours fixes' : '📋 Mon ordre';
  return `<button class="card cyc-sum" data-action="cyc-open">
    <span class="cyc-sum-ic">${ic('sync')}</span>
    <span class="cyc-sum-t"><b>Mon cycle · ${lbl}</b><small>${m === 'jours' ? `${plural(WEEK_ORDER.filter(d => validPid(weekPlan()[d])).length, 'séance')} par semaine` : `${plural(full.length, 'étape')} · ~${fmt(Math.round(sum(state.programs.map(perWeekOf)) * 10) / 10)} séances / semaine`} · touche pour modifier</small></span>
    <i class="as-chev">›</i></button>`;
}

/** Jour de la prochaine séance projetée (« demain », « jeudi »…). */
function nextDayLabel() {
  const td = todayISO();
  for (const [iso, v] of projection(14)) {
    if (v === 'rest' || iso === td) continue;
    const d = dayN(iso) - today();
    return d === 1 ? 'demain' : fmtDate(iso, { weekday: 'long' });
  }
  return 'quand tu veux';
}

function weekDaysCard() {
  const W = weekPlan(), td = new Date().getDay();
  const opts = id => `<option value="${REST}" ${!validPid(id) ? 'selected' : ''}>— Repos —</option>` + state.programs.map(p => `<option value="${p.id}" ${p.id === id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const n = WEEK_ORDER.filter(d => validPid(W[d])).length;
  return `<p class="muted" style="font-size:13px;margin:0 0 8px">Chaque séance a <b style="color:var(--text)">son jour de la semaine</b>, toujours le même. Séance ratée ? Elle ne se décale pas : tu reprends au prochain jour prévu (ou ajoute-la un jour libre dans le calendrier).</p>
    ${WEEK_ORDER.map(d => `<div class="cyc-row wk-row${d === td ? ' next' : ''}${validPid(W[d]) ? '' : ' rest'}">
      <span class="wk-d">${DAY_NAMES[d].slice(0, 3)}.</span>
      <select data-wday="${d}" aria-label="${DAY_NAMES[d]}">${opts(W[d])}</select></div>`).join('')}
    <p class="muted" style="font-size:13px;margin:10px 0 0">${plural(n, 'séance')} par semaine${state.settings.weeklyGoal && n !== state.settings.weeklyGoal ? ` (ton objectif : ${state.settings.weeklyGoal})` : ''}.</p>
    ${n ? `<button class="btn small ghost" data-action="cal-export" style="margin:10px 0 0;width:100%">${ic('calendar')} Rappels : ajouter mes séances au Calendrier</button>` : ''}`;
}

function cycleCard() {
  const full = fullCycle(), auto = planMode() === 'auto', jours = planMode() === 'jours';
  const pr = projection(3), firstIso = [...pr.keys()][0];
  // étape surlignée : celle du jour (séance ou repos) dans le cycle complet
  let cur = firstIso != null ? pr.slot.get(firstIso) : null;
  if (auto && cur != null) { let k = -1; cur = full.findIndex(id => id !== REST && ++k === cur); }
  const opts = id => `<option value="${REST}" ${id === REST ? 'selected' : ''}>— Repos —</option>` + state.programs.map(p => `<option value="${p.id}" ${p.id === id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const nSess = full.filter(id => id !== REST).length, nRest = full.length - nSess;
  return `<div class="label-row"><span class="label">🔁 Mon cycle ${helpLink('planning')}</span><button class="btn small ghost" data-action="cyc-open">Replier ▴</button></div>
    <div class="card plan">
      <div class="seg seg3" style="margin-bottom:10px">
        <button class="${!auto && !jours ? 'on' : ''}" data-action="plan-mode" data-m="ordre">📋 Mon ordre</button>
        <button class="${jours ? 'on' : ''}" data-action="plan-mode" data-m="jours">📅 Jours fixes</button>
        <button class="${auto ? 'on' : ''}" data-action="plan-mode" data-m="auto">🧠 Auto</button>
      </div>
      ${jours ? weekDaysCard() + '</div>' : ''}${jours ? '' : `<p class="muted" style="font-size:13px;margin:0 0 8px">${auto
        ? `L'app choisit chaque jour la séance selon ton ordre <b style="color:var(--text)">et la récupération de tes muscles</b> ; elle place les repos elle-même. Les repos du cycle sont ignorés dans ce mode.`
        : `L'app suit ton cycle <b style="color:var(--text)">à la lettre</b>, un jour = une étape. Place tes jours de repos 😴 où tu veux. Séance ratée ? Elle glisse au lendemain et tout se décale.`}</p>
      ${full.map((id, i) => `<div class="cyc-row${cur === i ? ' next' : ''}${id === REST ? ' rest' : ''}">
        <span class="cyc-n">${i + 1}</span>
        <select data-cycle-i="${i}" aria-label="Jour ${i + 1} du cycle">${opts(id)}</select>
        <button class="icon-sm cyc-here${cur === i ? ' on' : ''}" data-action="cyc-here" data-i="${i}" aria-label="J'en suis là">▶</button>
        <button class="icon-sm" data-action="cyc-move" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑</button>
        <button class="icon-sm" data-action="cyc-del" data-i="${i}" aria-label="Retirer">✕</button>
      </div>`).join('')}
      <div class="row" style="margin-top:6px">
        <button class="btn small" data-action="cyc-add" style="flex:1">+ Séance</button>
        <button class="btn small" data-action="cyc-add-rest" style="flex:1">+ 😴 Repos</button>
      </div>
      ${full.length ? `<p class="muted" style="font-size:13px;margin:10px 0 0">${auto ? '' : `Cycle de ${plural(full.length, 'jour')} : ${plural(nSess, 'séance')}${nRest ? ` + ${plural(nRest, 'repos').replace('reposs', 'repos')}` : ''}. `}Rythme : <b style="color:var(--text)">~${fmt(Math.round(sum(state.programs.map(perWeekOf)) * 10) / 10)} séances / semaine</b>.
        ${firstIso ? `Aujourd'hui : <b style="color:var(--accent)">${pr.get(firstIso) === 'rest' ? 'repos 😴' : esc((state.programs.find(p => p.id === pr.get(firstIso)) || {}).name || '')}</b>${firstIso !== todayISO() ? ' (déjà fait, suite demain)' : ''}.` : ''}
        Pas la bonne étape ? Touche <b style="color:var(--text)">▶</b> là où tu en es.</p>` : ''}
      ${full.length ? `<button class="btn small ghost" data-action="cal-export" style="margin:10px 0 0;width:100%">${ic('calendar')} Rappels : ajouter mes séances au Calendrier</button>
        <p class="muted" style="font-size:12px;margin:4px 0 0">Les 4 prochaines semaines, avec une alerte 30 min avant. À refaire si tu changes ton cycle.</p>` : ''}
      ${!auto && nSess && state.settings.weeklyGoal && Math.abs(nSess * 7 / full.length - state.settings.weeklyGoal) >= 0.75
        ? `<div class="cyc-fix"><span>Ton objectif est de <b>${plural(state.settings.weeklyGoal, 'séance')} par semaine</b>, ce cycle en fait ~${fmt(Math.round(nSess * 70 / full.length) / 10)}.</span>
          <button class="btn small primary" data-action="cyc-fit">Placer les repos pour ${state.settings.weeklyGoal} / semaine</button></div>` : ''}
    </div>`}`;
}

function volumePicker() {
  return `<div class="seg seg3">${Object.entries(VOLUMES).map(([k, v]) => `<button class="${volKey() === k ? 'on' : ''}" data-action="set-volume" data-v="${k}">${v.icon} ${v.label}</button>`).join('')}</div>`;
}
/** Volume réel : séries validées par muscle principal et par semaine (4 dernières semaines, ou depuis la 1ʳᵉ séance). */
function realWeeklyVolume() {
  const now = Date.now(), from = now - 28 * 864e5;
  const ss = state.sessions.filter(s => s.start >= from);
  if (!ss.length) return null;
  const older = state.sessions.some(s => s.start < from);
  const first = Math.min(...ss.map(s => s.start));
  const weeks = older ? 4 : Math.max(1, Math.min(4, Math.ceil((now - first) / (7 * 864e5))));
  const sets = {}, days = {};
  ss.forEach(s => {
    const d = isoOf(s.start);
    s.exercises.forEach(e => {
      const m = muscleOf(e.name);
      if (m === 'Autre') return;
      sets[m] = (sets[m] || 0) + e.sets.length;
      (days[m] = days[m] || new Set()).add(d);
    });
  });
  const freq = {};
  Object.keys(sets).forEach(m => { sets[m] /= weeks; freq[m] = days[m].size / weeks; });
  return { sets, freq, weeks };
}

function volumeCard() {
  const real = realWeeklyVolume();
  const mode = ui.volMode || (real ? 'reel' : 'prevu');
  const plan = muscleFrequency(), [lo, hi] = weeklyZone();
  const { freq, sets } = mode === 'reel' && real ? real : plan;
  const ms = MUSCLES.filter(m => m !== 'Autre' && sets[m]);
  if (!ms.length && !real) return '';
  const max = Math.max(hi * 1.3, ...ms.map(m => sets[m]));
  const wk = real ? Math.round(real.weeks * 10) / 10 : 0;
  // explication : combien de fois chaque séance revient dans le cycle
  const c = planCycle(), counts = {};
  c.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  const cycleTxt = c.length ? state.programs.filter(p => counts[p.id]).map(p => `${esc(p.name)} ×${counts[p.id]}`).join(', ') : '';
  return `<span class="label">Volume par semaine ${helpLink('volume')}</span>
    <div class="card">
      ${volumePicker()}
      <div class="seg" style="margin-bottom:10px">
        <button class="${mode === 'reel' ? 'on' : ''}" data-action="vol-mode" data-m="reel" ${real ? '' : 'disabled'}>Réel</button>
        <button class="${mode === 'prevu' ? 'on' : ''}" data-action="vol-mode" data-m="prevu">Prévu (cycle)</button>
      </div>
      <p class="muted" style="font-size:14px;margin:0 0 8px">${mode === 'reel'
        ? `Séries <b style="color:var(--text)">réellement faites</b> par semaine, moyenne sur ${wk >= 4 ? 'les 4 dernières semaines' : `${String(wk).replace('.', ',')} semaine${wk > 1 ? 's' : ''}`}. Zone visée : <b style="color:var(--text)">${lo}–${hi} séries</b>.`
        : `Prévision d'après ton cycle${cycleTxt ? ` (${cycleTxt} sur ${plural(c.length, 'séance')})` : ''} et ${plural(state.settings.weeklyGoal || state.programs.length, 'séance')} par semaine. Zone visée : <b style="color:var(--text)">${lo}–${hi} séries</b>. Si tu fais un muscle plus souvent, ajoute sa séance plusieurs fois dans ton cycle.`}</p>
      ${ms.map(m => {
        const v = Math.round(sets[m]), st = v < lo ? 'low' : v > hi ? 'high' : 'ok', f = Math.round(freq[m] * 10) / 10;
        const other = mode === 'reel' ? plan.sets[m] : real && real.sets[m];
        return `<div class="mbar"><span class="mname">${m}<small>${fmt(f)}×/sem</small></span>
          <div class="mtrack"><div class="mzone" style="left:${100 * lo / max}%;width:${100 * (hi - lo) / max}%"></div><div class="mfill ${st}" style="width:${100 * v / max}%"></div></div>
          <span class="mval">${v}${st === 'ok' ? ' ✓' : st === 'high' ? ' ⚠' : ''}${other != null ? `<small class="mval-o">${mode === 'reel' ? 'prévu' : 'réel'} ${Math.round(other)}</small>` : ''}</span></div>`;
      }).join('')}
      <p class="muted" style="font-size:12px;margin:8px 0 0">Seul le muscle principal de chaque exercice est compté (le développé couché compte pour les pecs, pas pour les triceps).</p>
    </div>`;
}

function viewEditor(p) {
  return `
    <button class="back" data-action="done-edit">‹ Programmes</button>
    <span class="label">Nom du programme</span>
    <input class="txt big" data-pfield="name" value="${esc(p.name)}" placeholder="ex. Push" aria-label="Nom du programme">
    ${planCycle().length ? `<p class="muted" style="font-size:14px">Fréquence : ${fmt(Math.round(perWeekOf(p) * 10) / 10)} fois par semaine (d'après ton cycle).</p>`
      : `<label class="check-line" style="color:var(--muted)">Je fais cette séance <select data-pfreq style="width:auto;margin:0 6px"><option value="">auto</option>${[1, 2, 3, 4].map(n => `<option value="${n}" ${p.perWeek === n ? 'selected' : ''}>${n}×</option>`).join('')}</select> par semaine</label>`}
    <div class="label-row"><span class="label">Exercices · ${p.exercises.length} · ≈ ${progMinutes(p)} min</span>${p.exercises.length > 1 ? '<button class="btn small ghost" data-action="prog-reorder">↕ Réorganiser</button>' : ''}</div>
    ${p.exercises.map((x, xi) => { const kd = x.name.trim() ? exKind(x.name) : 'reps';
      if (x.name.trim() && ui.peOpen !== xi) return `<button class="card pe-row${x.superset ? ' ss' : ''}" data-action="pe-open" data-xi="${xi}" style="--sc:${MUSCLE_COLORS[muscleOf(x.name)] || '#94a3b8'}">
        <span class="pe-n">${xi + 1}</span><span class="pe-t"><b>${esc(x.name)}</b><small>${muscleOf(x.name)} · ${x.sets || '?'} × ${esc(x.reps || '?')}${kd === 'cardio' ? ' min' : kd === 'time' ? ' s' : ''} · repos ${fmtSec(+x.rest || state.settings.defaultRest)}${x.superset ? ' · ⇄ superset' : ''}</small></span><i class="as-chev">›</i></button>`;
      return `
      <div class="card pe-open${x.superset ? ' ss' : ''}">
        ${x.name.trim() ? `<button class="pe-close" data-action="pe-open" data-xi="-1">Replier ▴</button>` : ''}
        <input class="txt" data-xfield="name" data-xi="${xi}" value="${esc(x.name)}" placeholder="Nom de l'exercice" list="ex-names" aria-label="Nom de l'exercice ${xi + 1}">
        <div class="grid3">
          <label>Séries<input data-xfield="sets" data-xi="${xi}" inputmode="numeric" value="${x.sets ?? ''}"></label>
          <label>${kd === 'cardio' ? 'Minutes' : kd === 'time' ? 'Durée (s)' : 'Reps'}<input data-xfield="reps" data-xi="${xi}" value="${esc(x.reps ?? '')}" placeholder="${kd === 'cardio' ? '20' : kd === 'time' ? '30-45' : '8-12'}"></label>
          <label>Repos (s)<input data-xfield="rest" data-xi="${xi}" inputmode="numeric" value="${x.rest ?? ''}" placeholder="${state.settings.defaultRest}"></label>
        </div>
        ${x.name.trim() ? `<div class="grid2">
          <label>Muscle<select data-xmeta="muscle" data-xi="${xi}">${MUSCLES.map(m => `<option ${m === muscleOf(x.name) ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
          <label>Type<select data-xmeta="compound" data-xi="${xi}"><option value="1" ${isCompound(x.name) ? 'selected' : ''}>Polyarticulaire</option><option value="0" ${!isCompound(x.name) ? 'selected' : ''}>Isolation</option></select></label>
          <label>Mesure<select data-xmeta="kind" data-xi="${xi}"><option value="reps" ${kd === 'reps' ? 'selected' : ''}>Répétitions</option><option value="time" ${kd === 'time' ? 'selected' : ''}>Durée (chrono)</option><option value="cardio" ${kd === 'cardio' ? 'selected' : ''}>Cardio (min, km)</option></select></label>
        </div>` : ''}
        ${xi < p.exercises.length - 1 ? `<label class="check-line"><input type="checkbox" data-xbool="superset" data-xi="${xi}" ${x.superset ? 'checked' : ''}> ⇄ Superset avec l'exercice suivant</label>` : ''}
        <div class="row">
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="-1" ${xi === 0 ? 'disabled' : ''} aria-label="Monter ${esc(x.name || 'cet exercice')}">↑</button>
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="1" ${xi === p.exercises.length - 1 ? 'disabled' : ''} aria-label="Descendre ${esc(x.name || 'cet exercice')}">↓</button>
          <button class="btn small ghost danger" data-action="del-ex" data-xi="${xi}">Supprimer</button>
        </div>
      </div>`; }).join('')}
    <datalist id="ex-names">${allExerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="muted" style="font-size:13px">Touche un exercice pour le modifier. Reps : un nombre (8) ou une fourchette (8-12). Le coach fait monter les reps de ta 1re série jusqu'au haut de la fourchette, puis augmente la charge.</p>
    <button class="btn big" data-action="add-ex">+ Ajouter un exercice</button>
    <button class="btn primary big" data-action="done-edit">Terminé</button>
    <button class="btn ghost danger" data-action="del-program">Supprimer le programme</button>`;
}

/* ---------- Progrès ---------- */
function viewProgres() {
  if (ui.sessEdit) return viewSessEdit();
  const seg = `<div class="seg seg4">
      <button class="${ui.progMode === 'vue' ? 'on' : ''}" data-action="prog-mode" data-m="vue">Vue</button>
      <button class="${ui.progMode === 'seances' ? 'on' : ''}" data-action="prog-mode" data-m="seances">Séances</button>
      <button class="${ui.progMode === 'exos' ? 'on' : ''}" data-action="prog-mode" data-m="exos">Exercices</button>
      <button class="${ui.progMode === 'badges' ? 'on' : ''}" data-action="prog-mode" data-m="badges">Badges</button>
    </div>`;
  if (ui.progMode === 'vue') return progHero() + seg + '<nav class="pv-toc" id="pv-toc" aria-label="Sommaire de la page"></nav>' + viewOverview();
  if (ui.progMode === 'badges') return seg + viewBadges();
  if (ui.progMode === 'exos') return seg + (ui.exDetail ? viewExDetail(ui.exDetail) : viewExList());
  if (ui.progMode === 'seances') return seg + viewSeances();
  return seg + viewOverview();
}

function goalCard() {
  const g = goal();
  return `<div class="card">
    <div class="ex-head"><h2>${g.icon} Objectif ${g.label} ${helpLink('goal')}</h2><button class="btn small ghost" data-action="toggle-goalpick">${ui.goalPick ? 'Fermer' : 'Changer'}</button></div>
    <div class="muted" style="margin-top:4px">${g.desc}</div>
    <div class="goal-specs">
      <div><small>Mouvement principal</small><b>${g.main.sets} × ${g.main.reps}</b></div>
      <div><small>Polyarticulaires</small><b>${g.compound.sets} × ${g.compound.reps}</b></div>
      <div><small>Isolation</small><b>${g.isolation.sets} × ${g.isolation.reps}</b></div>
      <div><small>Effort cible</small><b>RPE ${fmt(targetRPE())}</b></div>
      <div><small>Volume</small><b>${vol().icon} ${vol().label}</b></div>
      <div><small>Zone hebdo / muscle</small><b>${weeklyZone().join('–')} séries</b></div>
    </div>
    ${ui.goalPick ? goalPicker() : ''}
    ${cycleBlock()}
  </div>`;
}

function cycleBlock() {
  const c = cycleInfo();
  if (!c) return `<div class="cycle"><b>🔄 Cycles de progression</b> ${helpLink('forme')}
    <div class="muted" style="font-size:14px;margin:4px 0 8px">L'effort monte chaque semaine, puis une semaine de récupération est planifiée automatiquement. Choisis la durée :</div>
    <div class="row" style="margin:0">${[4, 5, 6].map(w => `<button class="btn small" data-action="cycle-start" data-w="${w}" style="flex:1">${w} sem.</button>`).join('')}</div></div>`;
  return `<div class="cycle">
    <div class="cycle-top"><b>🔄 Cycle ${c.n} · semaine ${c.idx + 1}/${c.weeks}</b><span class="tag ${c.deload ? 'deload' : 'up'}">${c.deload ? 'Récupération' : 'RPE cible ' + fmt(targetRPE())}</span></div>
    <div class="cycle-dots">${Array.from({ length: c.weeks }, (_, i) => `<span class="${i < c.idx ? 'done' : i === c.idx ? 'cur' : ''}${i === c.weeks - 1 ? ' dl' : ''}"></span>`).join('')}</div>
    <div class="muted" style="font-size:13px">${c.deload ? 'Cette semaine : charges −10 % et moins de séries. On recharge pour mieux repartir.' : `${c.weeks - 1} semaines de montée en intensité puis 1 semaine de récupération, en boucle.`}
      <button class="link" data-action="cycle-stop">Arrêter</button></div>
  </div>`;
}

function levelsCard() {
  const bw = bodyweightNow(), sex = state.profile.sex || 'H', t = today();
  // exercices avec charge faits ces 4 derniers mois
  const seen = new Map();
  state.sessions.filter(s => dayN(isoOf(s.start)) > t - 120).forEach(s => s.exercises.forEach(e => { if (e.sets.some(x => (x.w || 0) > 0)) seen.set(keyEx(e.name), e.name); }));
  const order = ['Pectoraux', 'Dos', 'Épaules', 'Quadriceps', 'Ischios', 'Fessiers', 'Biceps', 'Triceps', 'Mollets'];
  const lifts = [...seen.values()].map(name => { const S = standardFor(name); const e1 = currentE1RM(name); return S && e1 ? { name, S, e1, m: S.st.m } : null; })
    .filter(Boolean).sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m) || (a.S.st.iso - b.S.st.iso) || b.e1 - a.e1);
  if (!lifts.length) return '';
  const head = `<span class="label">Niveaux de force ${helpLink('levels')}</span>`;
  if (!bw) return head + `<div class="card"><p class="muted" style="margin-top:0">Note ton poids de corps pour voir ton niveau sur chaque exercice (débutant → élite).</p><button class="btn small" data-action="tab" data-tab="poids">⚖️ Noter mon poids</button></div>`;
  const row = ({ name, S, e1 }) => {
    const L = strengthLevel(S.key, e1 * S.factor, bw, sex), f = S.factor;
    const note = S.approx ? `≈ repère : ${S.st.name}` : S.uni ? 'unilatéral : charge ×2 comparée au repère' : S.st.side ? (/poulie|c[âa]ble/i.test(name + S.st.name) ? 'charge par côté' : 'charge par haltère') : '';
    return `<button class="lvl" data-action="open-ex" data-name="${esc(name)}">
      <div class="lvl-top"><b>${esc(name)}</b><span class="lvl-badge${L.idx >= 7 ? ' myth' : ''}" style="background:${LEVEL_COLORS[L.idx]}">${L.idx >= 6 ? '👑 ' : ''}${L.name}</span></div>
      <div class="lvl-bar">${L.th.map((_, i) => `<span class="${i < L.idx ? 'full' : ''}${i >= 5 ? ' top' : ''}">${i === L.idx ? `<i style="width:${(L.pct * 100).toFixed(0)}%"></i>` : ''}</span>`).join('')}</div>
      <div class="muted" style="font-size:13px">${fmt(round(e1, 0.5))} kg · ${fmt(Math.round(L.ratio * 100) / 100)}× ton poids${L.next ? ` · <b style="color:var(--text)">${L.nextName}</b> à ${fmt(round(L.next / f, S.st.side || f > 1 ? 1 : 2.5))} kg (encore ${fmt(Math.max(0, round(L.toNext / f, 0.5)))} kg)` : ' · niveau max : Mythique 🔥'}</div>
      ${note ? `<div class="lvl-note">${esc(note)}</div>` : ''}
    </button>`;
  };
  const lv = x => strengthLevel(x.S.key, x.e1 * x.S.factor, bw, sex).idx;
  const main = lifts.filter(x => !x.S.st.iso).sort((a, b) => lv(b) - lv(a)).slice(0, 3), rest = lifts.filter(x => !main.includes(x));
  return head + `<div class="card">
    <div class="seg" style="margin-bottom:10px"><button class="${sex === 'H' ? 'on' : ''}" data-action="set-sex" data-s="H">Standards hommes</button><button class="${sex === 'F' ? 'on' : ''}" data-action="set-sex" data-s="F">Standards femmes</button></div>
    ${main.map(row).join('')}
    ${rest.length ? (ui.lvlAll ? rest.map(row).join('') + `<button class="link" data-action="lvl-all" style="margin-top:8px">Masquer ▴</button>`
      : `<button class="btn small ghost" data-action="lvl-all" style="margin:8px 0 0;width:100%">Voir les ${plural(rest.length, 'autre')} exercices ▾</button>`) : ''}
    <p class="muted" style="font-size:12px;margin:8px 0 0">Tes 3 meilleurs niveaux en premier. Max estimé ÷ poids de corps. Squat, couché, soulevé, militaire, rowing : repères classiques. Isolation, poulies et machines : repères approximatifs (les machines varient d'une salle à l'autre).</p>
  </div>`;
}

function viewBadges() {
  checkBadges(true);
  const B = state.badges || {}, n = BADGES.filter(b => B[b[0]]).length, now = Date.now();
  const last = BADGES.filter(b => B[b[0]]).sort((a, b) => B[b[0]] - B[a[0]])[0];
  const next = BADGES.find(b => !B[b[0]]);
  const pct = n / BADGES.length, r = 44, c = 2 * Math.PI * r;
  return `<div class="bdg-hero">
      <svg class="bdg-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" /><circle cx="50" cy="50" r="${r}" class="on" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" /></svg>
      <div class="bdg-c"><b>${n}</b><small>/ ${BADGES.length}</small></div>
      <div class="bdg-txt"><small>Badges débloqués</small>
        ${last ? `<span class="bdg-last">Dernier : <b>${last[1]} ${last[2]}</b> · ${fmtDate(B[last[0]], { day: 'numeric', month: 'short' })}</span>` : ''}
        ${next ? `<span class="bdg-next">🎯 Prochain : <b>${next[2]}</b><br><small>${next[3]}</small></span>` : '<span class="bdg-next">🏆 Collection complète !</span>'}</div>
    </div>
    <div class="badges">${BADGES.map(([id, ic, name, desc]) => `<div class="badge${B[id] ? ' on' : ''}${B[id] && now - B[id] < 7 * 864e5 ? ' new' : ''}${next && next[0] === id ? ' next' : ''}">
      <span class="b-ic">${B[id] ? ic : '🔒'}</span><b>${name}</b><small>${desc}</small>
      ${B[id] ? `<small class="b-date">${fmtDate(B[id], { day: 'numeric', month: 'short', year: '2-digit' })}</small>` : next && next[0] === id ? '<small class="b-date nx">à viser</small>' : ''}</div>`).join('')}</div>`;
}

const PERIODS = [['1m', '1M', 31], ['3m', '3M', 92], ['6m', '6M', 183], ['1a', '1A', 366], ['all', 'Tout', 1e6]];
const periodDays = () => (PERIODS.find(p => p[0] === ui.period) || PERIODS[1])[2];
function periodSeg() {
  return `<div class="period">${PERIODS.map(([k, l]) => `<button class="${ui.period === k ? 'on' : ''}" data-action="set-period" data-p="${k}">${l}</button>`).join('')}</div>`;
}

function progressSince(H, days) {
  if (!H.length) return null;
  const t = today(), now = currentE1RM(null, H);
  const before = H.filter(h => h.day <= t - days);
  const base = before.length ? before[before.length - 1].best : H[0].best;
  if (!base || (!before.length && H.length < 2)) return null;
  return (now - base) / base;
}

/** En-tête de Progrès : le mois en un coup d'œil. */
function progHero() {
  const t = today(), ss = state.sessions.filter(x => dayN(isoOf(x.start)) > t - 30);
  const vol = sum(ss.map(sessionVolume)), prs = sum(ss.map(sessionPRs)), st = myStreak();
  const prev = state.sessions.filter(x => { const d = dayN(isoOf(x.start)); return d > t - 60 && d <= t - 30; });
  const dv = prev.length ? sum(ss.map(sessionVolume)) / Math.max(1, sum(prev.map(sessionVolume))) - 1 : null;
  // meilleure progression du mois parmi les exercices travaillés
  let best = null;
  const seen = new Set();
  ss.forEach(x => x.exercises.forEach(e => {
    const k = keyEx(e.name); if (seen.has(k) || !e.sets.some(z => z.w)) return; seen.add(k);
    const p = progressSince(exHistory(e.name), 30); if (p != null && p > 0 && (!best || p > best.p)) best = { n: e.name, p };
  }));
  const tile = (v, l, cls = '') => `<div class="ph-t${cls}"><b>${v}</b><small>${l}</small></div>`;
  return `<div class="bhero phero"><div class="bhero-bg" style="background-image:url(img/double-biceps-casque.jpg);background-position:right 22%"></div><div class="bhero-in">
    <small class="bh-k">Tes 30 derniers jours</small>
    <div class="ph-tiles">${tile(ss.length, plural(ss.length, 'séance').replace(/^\d+\s/, ''))}${tile(vol >= 100000 ? fmt(Math.round(vol / 1000)) : vol >= 1000 ? fmt1(vol / 1000) : fmt(Math.round(vol)), vol >= 1000 ? 'tonnes' : 'kg')}${tile(prs, prs > 1 ? 'records' : 'record', prs ? ' gold' : '')}${tile(st.n ? `${st.n}🔥` : 0, 'de suite', st.n ? ' fire' : '')}</div>
    <div class="bh-row">${dv != null ? `<span class="bh-chip${dv >= 0 ? ' good' : ''}">${dv >= 0 ? '▲' : '▼'} ${fmtPct(dv)} de volume vs le mois d'avant</span>` : ''}
      ${best ? `<span class="bh-chip good">🚀 ${esc(best.n)} ${fmtPct(best.p)}</span>` : ''}</div>
  </div></div>`;
}
/** Mur des records : les derniers records en cartes qui défilent. */
function prWall(t) {
  const prs = [];
  [...state.sessions].reverse().filter(s => dayN(isoOf(s.start)) > t - 30).forEach(s => s.exercises.forEach(e => e.sets.filter(x => x.pr).forEach(x => prs.push({ s, e, x }))));
  if (!prs.length) return '';
  // un seul record par exercice (le plus récent)
  const one = []; const k = new Set();
  prs.forEach(p => { const id = keyEx(p.e.name); if (!k.has(id)) { k.add(id); one.push(p); } });
  return `<span class="label">Records des 30 derniers jours · ${prs.length} 🏆</span>
    <div class="pr-rail">${one.slice(0, 12).map((p, i) => `<button class="pr-c${i === 0 ? ' new' : ''}" data-action="open-ex" data-name="${esc(p.e.name)}">
      <span class="pr-ic">🏆</span><span class="pr-n">${esc(p.e.name)}</span>
      <b class="pr-v">${fmt(p.x.w)}<i>kg</i> × ${p.x.r}</b>
      <span class="pr-e">≈ ${fmt(round(e1rm(p.x), 0.5))} kg sur 1 rép.</span>
      <span class="pr-d">${daysAgoN(dayN(isoOf(p.s.start)))}</span></button>`).join('')}</div>`;
}
function viewOverview() {
  let h = '';
  if (!state.sessions.length) return `<div class="card empty"><p>Fais ta première séance pour voir tes courbes ici 📈</p></div>` + goalCard();
  const t = today(), g = goal();

  // Mouvements clés
  const freq = new Map();
  state.sessions.filter(s => dayN(isoOf(s.start)) > t - 120).forEach(s => s.exercises.forEach(e => {
    if (!e.sets.some(x => x.w)) return;
    const k = keyEx(e.name); const o = freq.get(k) || { name: e.name, n: 0 }; o.n++; freq.set(k, o);
  }));
  const keyLifts = [...freq.values()].sort((a, b) => b.n - a.n || (isCompound(b.name) - isCompound(a.name))).slice(0, 6);
  if (keyLifts.length) {
    h += `<span class="label">Tes mouvements clés <span class="lbl-note">· max estimé sur 1 rép.</span></span><div class="kl-grid">${keyLifts.map(x => {
      const H = exHistory(x.name), now = currentE1RM(x.name, H), p = progressSince(sameCtxHistory(H), 30), pl = plateauOf(x.name);
      return `<button class="kl" data-action="open-ex" data-name="${esc(x.name)}">
        <span class="kl-n">${esc(x.name)}</span>
        <b class="kl-v">${fmt(round(now, 0.5))}<i>kg</i></b>
        <span class="kl-tags">${p != null ? `<span class="kl-p ${p >= 0 ? 'pos' : 'neg'}">${p >= 0 ? '▲' : '▼'} ${fmtPct(p).replace(/^[+−-]/, '')}<small> 30 j</small></span>` : ''}${pl ? '<span class="kl-pl">plateau</span>' : ''}</span>
        ${miniSpark(H.slice(-12).map(h => h.best))}
      </button>`;
    }).join('')}</div>`;
  }
  h += prWall(t);

  h += goalsCard() + predictCard() + balanceCard();
  const wgi = weightGoalInfo();
  if (wgi && wgi.cur != null) h += `<button class="card wg-mini" data-action="tab" data-tab="poids">
      <span>🎯 ${MODE_LABEL[wgi.mode]} · <b>${fmt1(wgi.cur)} → ${fmt1(wgi.G.target)} kg</b></span>
      <span class="wg-bar small"><span style="width:${(wgi.pct * 100).toFixed(0)}%"></span></span>
      <span class="muted" style="font-size:13px">${wgi.reached ? 'Objectif atteint 🎉' : `${fmt1(Math.abs(wgi.remaining))} kg restants${wgi.tr ? ` · ${fmtW(wgi.tr.perWeek)}` : ''}`}</span></button>`;
  h += levelsCard();
  const wy = new Date().getFullYear();
  if (state.sessions.some(s => new Date(s.start).getFullYear() === wy)) h += `<button class="btn wr-open-btn" data-action="wrapped-open" data-y="${wy}">${ic('sparkles')} Mon bilan ${wy}</button>`;

  // Volume & fréquence par semaine
  const t0 = dayN(mondayOf(todayISO())), weeks = [];
  for (let i = 7; i >= 0; i--) {
    const from = t0 - 7 * i;
    const ss = state.sessions.filter(s => { const d = dayN(isoOf(s.start)); return d >= from && d < from + 7; });
    weeks.push({ label: fmtDay(from, { day: 'numeric', month: 'numeric' }), vol: sum(ss.map(sessionVolume)) / 1000, n: ss.length });
  }
  const wc = ui.wkChart === 'n' ? 'n' : 'vol';
  h += `<span class="label">Semaine par semaine</span><div class="card wk-card">
    <div class="seg mini-seg"><button class="${wc === 'vol' ? 'on' : ''}" data-action="wk-chart" data-c="vol">Volume (t)</button><button class="${wc === 'n' ? 'on' : ''}" data-action="wk-chart" data-c="n">Séances</button></div>
    ${wc === 'vol' ? bars(weeks.map(w => ({ label: w.label, v: Math.round(w.vol * 10) / 10 }))) : bars(weeks.map(w => ({ label: w.label, v: w.n })), { color: COLORS[1] })}</div>`;

  if (typeof cardioCard === 'function') h += cardioCard();

  // Séries par muscle : 7 derniers jours glissants (une semaine calendaire serait vide le lundi)
  const counts = weeklyMuscleSets(isoFromDayN(today() - 6));
  const used = new Set(Object.keys(counts));
  state.programs.forEach(p => p.exercises.forEach(e => used.add(muscleOf(e.name))));
  const [lo, hi] = weeklyZone();
  const muscles = MUSCLES.filter(m => m !== 'Autre' && used.has(m));
  if (muscles.length) {
    const max = Math.max(hi * 1.3, ...muscles.map(m => counts[m] || 0));
    h += `<span class="label">Séries par muscle · 7 derniers jours ${helpLink('progres')}</span><div class="card">
      ${bodyMap(counts)}
      <p class="muted" style="font-size:14px">Zone verte = ${lo} à ${hi} séries par semaine (objectif ${g.label}, volume ${vol().label.toLowerCase()}). Touche un muscle pour le détail.</p>
      ${muscles.map(m => {
        const v = counts[m] || 0, st = v < lo ? 'low' : v > hi ? 'high' : 'ok';
        return `<div class="mbar"><span class="mname">${m}</span>
          <div class="mtrack"><div class="mzone" style="left:${100 * lo / max}%;width:${100 * (hi - lo) / max}%"></div><div class="mfill ${st}" style="width:${100 * v / max}%"></div></div>
          <span class="mval">${v}${st === 'ok' ? ' ✓' : st === 'high' ? ' ⚠' : ''}</span></div>`;
      }).join('')}</div>`;
  }

  // Stagnations
  const stuck = [...freq.values()].filter(x => plateauOf(x.name));
  if (stuck.length) {
    h += `<span class="label">Stagnations détectées</span><div class="card art-card">${art('tete-baissee', 'faint')}
      <p class="muted" style="margin-top:0;font-size:14px">Pas de record depuis 3 séances. Le coach proposera un deload à −10 % si tu rates le bas de la fourchette. Vérifie aussi sommeil, protéines et calories.${stuck.length >= 4 ? ' <b style="color:var(--warn)">Beaucoup d\'exercices bloqués en même temps : une semaine de deload complète (−40 % de volume) est probablement le meilleur choix.</b>' : ''}</p>
      <div class="chips">${stuck.slice(0, ui.stuckAll ? 99 : 6).map(x => `<button class="chip" data-action="open-ex" data-name="${esc(x.name)}">${esc(x.name)} ›</button>`).join('')}${stuck.length > 6 ? `<button class="chip chip-more" data-action="stuck-all">${ui.stuckAll ? 'Moins' : `+${stuck.length - 6} autres`}</button>` : ''}</div></div>`;
  }

  return h + `<span class="label">Ton objectif et tes cycles</span>` + goalCard();
}

function sessionCard(s, compact) {
  const vol = sessionVolume(s), nPR = sessionPRs(s);
  const open = compact || ui.openSession === s.id;
  return `<div class="card sess-c${compact ? '' : ' tinted'}" id="s-${s.id}" style="--sc:${sessColor(s.name)}">
    <button class="hist-head" ${compact ? '' : `data-action="toggle-hist" data-id="${s.id}"`}>
      <div><b>${esc(s.name)}</b>${nPR ? ` <span class="pill hs-pr">🏆 ${nPR}</span>` : ''}<div class="muted hs-date">${fmtDate(s.start)} · ${new Date(s.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}</div>
        <div class="hs-stats"><span>${ic('timer')}${fmtDur(s.end - s.start)}</span><span>${ic('check')}${plural(sessionSets(s), 'série')}</span>${vol ? `<span>${ic('dumbbell')}${fmtK(vol)}</span>` : ''}${typeof sessionKcal === 'function' && sessionKcal(s).total ? `<span>${ic('flame')}${fmt(Math.round(sessionKcal(s).total))} kcal</span>` : ''}</div>${typeof sessReactsHtml === 'function' ? sessReactsHtml(s) : ''}${typeof sessCommentsHtml === 'function' ? sessCommentsHtml(s) : ''}</div>
      ${compact ? '' : `<span class="muted">${open ? '▴' : '▾'}</span>`}
    </button>
    ${open ? `<div class="hist-body">${s.exercises.map(e => `<div class="hist-ex" data-action="open-ex" data-name="${esc(e.name)}"><div>${esc(e.name)} <span class="muted">›</span></div><div class="muted">${setsStr(e.sets, e.name)}</div></div>`).join('')}
      ${compact ? '' : `<div class="row" style="margin:8px 0 0"><button class="btn small primary" data-action="see-summary" data-id="${s.id}" style="flex:1">Résumé</button><button class="btn small" data-action="se-open" data-id="${s.id}" style="flex:1">Modifier</button><button class="btn small ghost danger" data-action="del-session" data-id="${s.id}" style="flex:1">Supprimer</button></div>`}</div>` : ''}
  </div>`;
}

function sessionsByDay() {
  const m = new Map();
  state.sessions.forEach(s => { const k = isoOf(s.start); (m.get(k) || m.set(k, []).get(k)).push(s); });
  return m;
}

/* ---------- Jours de fête (France) : dessin sur le calendrier + pastille le jour J ---------- */
function easterOf(y) {   // algorithme de Meeus / Jones / Butcher
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}
const FETES_CACHE = {};
function fetesOf(y) {
  if (FETES_CACHE[y]) return FETES_CACHE[y];
  const md = dt => `${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  const add = (dt, n) => new Date(dt.getTime() + n * 864e5), E = easterOf(y);
  const pent = add(E, 49);
  let mere = new Date(Date.UTC(y, 5, 0)); mere = add(mere, -mere.getUTCDay());           // dernier dimanche de mai
  if (md(mere) === md(pent)) mere = add(mere, 7);                                        // sauf si Pentecôte → 1er dimanche de juin
  let pere = new Date(Date.UTC(y, 5, 1)); pere = add(pere, (7 - pere.getUTCDay()) % 7 + 14); // 3e dimanche de juin
  const F = {
    '01-01': 'ny', '01-06': 'epi', '02-02': 'chand', '02-14': 'valen', '04-01': 'poisson', '05-01': 'muguet', '05-08': 'armist', '06-21': 'musique',
    '07-14': 'juillet', '08-15': 'aout', '10-31': 'hallo', '11-01': 'toussaint', '11-11': 'armist', '12-25': 'xmas', '12-31': 'nye',
  };
  F[md(add(E, -47))] = 'gras'; F[md(E)] = 'paques'; F[md(add(E, 1))] = 'lpaques'; F[md(add(E, 39))] = 'ascen'; F[md(pent)] = 'pente'; F[md(add(pent, 1))] = 'lpente';
  F[md(mere)] = F[md(mere)] || 'meres'; F[md(pere)] = F[md(pere)] || 'peres';
  return (FETES_CACHE[y] = F);
}
/* clé → [libellé court du calendrier, nom complet, pastille du jour, couleurs (fond 1, fond 2, liseré)] */
const FETES = {
  ny: ['', '1er janvier, Nouvel An', '', ['rgba(139,79,216,.45)', 'rgba(20,24,60,.6)', '#c9a7ff']],
  epi: ['Galette', 'Épiphanie', '👑 Épiphanie : place à la galette des rois', ['rgba(232,180,80,.4)', 'rgba(120,70,20,.3)', '#e8b450']],
  chand: ['Crêpes', 'Chandeleur', '🥞 Chandeleur : jour des crêpes !', ['rgba(255,200,120,.4)', 'rgba(180,110,40,.25)', '#f0b060']],
  valen: ['Valentin', 'Saint-Valentin', '💘 Joyeuse Saint-Valentin', ['rgba(255,90,140,.45)', 'rgba(140,20,60,.35)', '#ff5c8a']],
  gras: ['Mardi gras', 'Mardi gras', '🎭 Mardi gras : à toi les beignets', ['rgba(150,90,220,.4)', 'rgba(255,190,60,.3)', '#c08cff']],
  poisson: ['1er avril', 'Poisson d\'avril', '🐟 Poisson d\'avril ! (ta séance, elle, est bien réelle)', ['rgba(80,180,255,.4)', 'rgba(20,80,140,.3)', '#5cc8ff']],
  paques: ['Pâques', 'Pâques', '🐣 Joyeuses Pâques', ['rgba(255,214,120,.4)', 'rgba(140,220,170,.35)', '#ffd46a']],
  lpaques: ['Pâques', 'Lundi de Pâques (férié)', '🐣 Lundi de Pâques, jour férié', ['rgba(255,214,120,.35)', 'rgba(140,220,170,.3)', '#ffd46a']],
  muguet: ['1er mai', 'Fête du travail (férié)', '🌿 1er mai : un brin de muguet pour toi', ['rgba(120,210,140,.4)', 'rgba(255,255,255,.15)', '#8be0a0']],
  armist: ['Férié', '', '', ['rgba(60,110,220,.4)', 'rgba(220,40,60,.3)', '#7aa2ff']],
  ascen: ['Ascens.', 'Ascension (férié)', '☁️ Ascension, jour férié', ['rgba(140,190,255,.4)', 'rgba(255,255,255,.12)', '#9cc8ff']],
  pente: ['Pentec.', 'Pentecôte', '🕊️ Pentecôte', ['rgba(140,190,255,.35)', 'rgba(255,255,255,.12)', '#9cc8ff']],
  lpente: ['Pentec.', 'Lundi de Pentecôte', '🕊️ Lundi de Pentecôte', ['rgba(140,190,255,.35)', 'rgba(255,255,255,.12)', '#9cc8ff']],
  meres: ['Mamans', 'Fête des mères', '💐 Bonne fête à toutes les mamans', ['rgba(255,140,190,.4)', 'rgba(200,120,255,.3)', '#ff8fc8']],
  peres: ['Papas', 'Fête des pères', '👔 Bonne fête à tous les papas', ['rgba(80,140,230,.4)', 'rgba(30,50,110,.35)', '#7aa2ff']],
  musique: ['Musique', 'Fête de la musique', '🎶 Fête de la musique : mets le son pour ta séance', ['rgba(255,120,200,.35)', 'rgba(90,200,255,.35)', '#ff8fd0']],
  juillet: ['14 juillet', 'Fête nationale', '🎆 Bon 14 juillet !', ['rgba(40,90,220,.45)', 'rgba(220,40,60,.4)', '#ffffff']],
  aout: ['15 août', 'Assomption (férié)', '☀️ 15 août, jour férié : profite du soleil', ['rgba(255,200,60,.4)', 'rgba(60,180,230,.3)', '#ffc83c']],
  hallo: ['Halloween', 'Halloween', '🎃 Joyeux Halloween !', ['rgba(255,130,30,.45)', 'rgba(60,20,80,.5)', '#ff8c1e']],
  toussaint: ['Toussaint', 'Toussaint (férié)', '🍂 Toussaint, jour férié', ['rgba(220,140,60,.35)', 'rgba(120,60,30,.3)', '#e0a050']],
  xmas: ['Noël', '25 décembre, Noël', '', ['', '', '']],
  nye: ['Réveillon', '31 décembre, réveillon du Nouvel An', '', ['', '', '']],
};
const FETE_ARMIST = { '05-08': ['8 mai', 'Victoire 1945 (férié)', '🇫🇷 8 mai, jour férié'], '11-11': ['11 nov.', 'Armistice 1918 (férié)', '🇫🇷 11 novembre, jour férié'] };
function feteInfo(y, m, d) {
  const key = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, k = fetesOf(y)[key];
  if (!k) return null;
  const f = FETES[k], a = k === 'armist' ? FETE_ARMIST[key] : null;
  return { k, short: k === 'ny' ? String(y) : a ? a[0] : f[0], name: a ? a[1] : f[1], chip: a ? a[2] : f[2], col: f[3] };
}
function feteChip() {
  const d = new Date(), f = feteInfo(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return f && f.chip ? `<span class="hh-chip fete">${f.chip}</span>` : '';
}
const FA = (body) => `<svg class="xd-art" viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;
const FETE_ART = {
  epi: FA('<ellipse cx="20" cy="27" rx="15" ry="7" fill="#d9952f"/><ellipse cx="20" cy="25" rx="15" ry="7" fill="#f0bb57"/><path d="M9 25q11-6 22 0M11 22q9 5 18 0M14 28q6-4 12 0" stroke="#c07a20" stroke-width="1" fill="none"/><path d="M12 15l3-6 5 4 5-4 3 6z" fill="#ffd23f" stroke="#c99a10" stroke-width=".8"/><circle cx="15" cy="9" r="1.2" fill="#e63946"/><circle cx="25" cy="9" r="1.2" fill="#3ba7ff"/><circle cx="20" cy="12.6" r="1.2" fill="#2ee66b"/>'),
  chand: FA('<ellipse cx="20" cy="31" rx="15" ry="4" fill="#c98a3a"/><ellipse cx="20" cy="28" rx="15" ry="4" fill="#f2c27a"/><ellipse cx="20" cy="25" rx="15" ry="4" fill="#f6cf8c"/><ellipse cx="20" cy="22" rx="15" ry="4" fill="#f8d9a0"/><circle cx="14" cy="22" r="1" fill="#d99a4a"/><circle cx="24" cy="21" r="1.2" fill="#d99a4a"/><path d="M18 21c3-8 9-6 6-2-2 3-6 2-6 2z" fill="#7a3f22"/><circle cx="27" cy="12" r="3" fill="#e63946"/><path d="M27 9q1-3 3-3" stroke="#2ee66b" stroke-width="1"/>'),
  valen: FA('<path d="M20 34C9 26 5 20 5 14a7 7 0 0 1 15-3a7 7 0 0 1 15 3c0 6-4 12-15 20z" fill="#ff3b6b"/><ellipse cx="12" cy="13" rx="2.4" ry="3.6" fill="#fff" opacity=".5" transform="rotate(-25 12 13)"/><path d="M3 30L36 8" stroke="#ffd23f" stroke-width="1.8"/><path d="M36 8l-5 .5 2 3z" fill="#ffd23f"/><path d="M3 30l2-4M3 30l4-1" stroke="#fff" stroke-width="1.4"/>'),
  gras: FA('<path d="M4 15c5-4 11-4 16 0c5-4 11-4 16 0c0 9-6 14-11 12c-2-1-3-3-5-3s-3 2-5 3C9 29 4 24 4 15z" fill="#9b5de5"/><ellipse cx="12" cy="17" rx="3.4" ry="2.4" fill="#1d1033"/><ellipse cx="28" cy="17" rx="3.4" ry="2.4" fill="#1d1033"/><path d="M4 15c-1-6 3-9 6-7M36 15c1-6-3-9-6-7" stroke="#ffd23f" stroke-width="1.6" fill="none"/><circle cx="20" cy="12" r="1.6" fill="#ffd23f"/><path d="M20 27v9" stroke="#ffd23f" stroke-width="1.6"/>'),
  poisson: FA('<path d="M6 20c6-9 18-9 24 0c-6 9-18 9-24 0z" fill="#5cc8ff"/><path d="M30 20l7-6v12z" fill="#3b8fe0"/><circle cx="12" cy="18.5" r="1.6" fill="#0b2a4a"/><path d="M16 16q3 4 0 8M21 15q3 5 0 10" stroke="#fff" stroke-width="1" fill="none" opacity=".6"/><path d="M14 9c2-3 6-2 4 1M22 7c2-2 5 0 3 2" stroke="#9cc8ff" stroke-width="1.2" fill="none"/>'),
  paques: FA('<ellipse cx="20" cy="22" rx="11" ry="14" fill="#ffd46a"/><path d="M9.5 18q5 4 10.5 0t10.5 0M9.2 25q5.4 4 10.8 0t10.8 0" stroke="#ff7aa8" stroke-width="2" fill="none"/><circle cx="15" cy="13" r="1.4" fill="#5cc8ff"/><circle cx="25" cy="13" r="1.4" fill="#5cc8ff"/><circle cx="20" cy="31" r="1.4" fill="#8be0a0"/><ellipse cx="16" cy="12" rx="2" ry="3.5" fill="#fff" opacity=".45" transform="rotate(-20 16 12)"/>'),
  muguet: FA('<path d="M18 38C17 26 18 16 22 6" stroke="#3d9a50" stroke-width="1.6" fill="none"/><path d="M19 38C10 30 9 18 13 10C16 20 18 28 19 38z" fill="#5cc87a"/><path d="M21 38C30 30 31 20 28 12C24 22 22 28 21 38z" fill="#4db86b"/>' + [[22, 9], [24, 14], [25, 19], [25, 24]].map(([x, y]) => `<path d="M21.5 ${y - 2}Q${x} ${y - 3} ${x} ${y}" stroke="#3d9a50" stroke-width=".8" fill="none"/><path d="M${x - 2.6} ${y}a2.6 2.6 0 0 1 5.2 0l-.6 1.6h-4z" fill="#fff"/>`).join('')),
  armist: FA('<rect x="6" y="10" width="9.4" height="18" fill="#2350c8"/><rect x="15.4" y="10" width="9.2" height="18" fill="#fff"/><rect x="24.6" y="10" width="9.4" height="18" fill="#e63946"/><path d="M6 10h28v18H6z" fill="none" stroke="rgba(0,0,0,.25)"/>' + Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `<ellipse cx="${(31 + Math.cos(a) * 3).toFixed(1)}" cy="${(31 + Math.sin(a) * 3).toFixed(1)}" rx="2.6" ry="1.3" fill="#3b6fe0" transform="rotate(${(a * 57.3).toFixed(0)} ${(31 + Math.cos(a) * 3).toFixed(1)} ${(31 + Math.sin(a) * 3).toFixed(1)})"/>`; }).join('') + '<circle cx="31" cy="31" r="1.6" fill="#1d2a6b"/>'),
  ascen: FA('<path d="M20 2v8M9 6l4 6M31 6l-4 6M4 14l6 3M36 14l-6 3" stroke="#ffd46a" stroke-width="1.6" stroke-linecap="round"/><path d="M8 30a6 6 0 0 1 2-11.5a8 8 0 0 1 15-2a6.5 6.5 0 0 1 6 13.5z" fill="#fff"/>'),
  pente: FA('<path d="M6 22c6 1 10-1 13-5c2-3 5-5 9-4l5-3-1 5c1 6-4 12-12 13c-5 1-10-1-14-6z" fill="#fff"/><path d="M14 18c2-7 8-10 12-8c-4 1-7 4-8 9z" fill="#e9eef8"/><circle cx="29" cy="14" r=".9" fill="#334"/><path d="M33 10l4-.5-3 2.5" fill="#ffb020"/><path d="M5 30l6-2M8 33l5-3" stroke="#8be0a0" stroke-width="1.4" stroke-linecap="round"/>'),
  meres: FA('<path d="M14 24l6 14 6-14z" fill="#c9a7ff"/><path d="M14 24l12 0" stroke="#ff5c8a" stroke-width="2"/>' + [[13, 14, '#ff5c8a'], [20, 9, '#ff8fc8'], [27, 14, '#ff5c8a'], [17, 19, '#ffb3d9'], [24, 19, '#ffb3d9']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${c}"/><circle cx="${x}" cy="${y}" r="1.6" fill="#ffd23f"/>`).join('') + '<path d="M10 22l-3-3M30 22l3-3" stroke="#5cc87a" stroke-width="2" stroke-linecap="round"/>'),
  peres: FA('<path d="M12 6h16l-4 5h-8z" fill="#fff"/><path d="M16 11h8l-2 4h-4z" fill="#2350c8"/><path d="M18 15h4l3 17-5 5-5-5z" fill="#2350c8"/><path d="M18.5 19l4 3M17.6 24l5 3.5M17 29l4.5 3" stroke="#7aa2ff" stroke-width="1.2"/>'),
  musique: FA('<path d="M14 8l14-3v20" stroke="#ff8fd0" stroke-width="2" fill="none"/><path d="M14 8v22" stroke="#ff8fd0" stroke-width="2"/><ellipse cx="11" cy="30" rx="4" ry="3" fill="#ff8fd0" transform="rotate(-20 11 30)"/><ellipse cx="25" cy="25" rx="4" ry="3" fill="#5cc8ff" transform="rotate(-20 25 25)"/><path d="M14 12l14-3" stroke="#ff8fd0" stroke-width="2"/><path d="M33 8v8" stroke="#ffd23f" stroke-width="1.6"/><ellipse cx="31.5" cy="16.5" rx="2.2" ry="1.6" fill="#ffd23f"/>'),
  juillet: FA([[12, 12, '#2350c8'], [28, 11, '#e63946'], [20, 23, '#ffffff']].map(([x, y, c]) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2;
    return `<path d="M${(x + Math.cos(a) * 2.5).toFixed(1)} ${(y + Math.sin(a) * 2.5).toFixed(1)}L${(x + Math.cos(a) * 7.5).toFixed(1)} ${(y + Math.sin(a) * 7.5).toFixed(1)}" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`; }).join('')).join('')),
  aout: FA('<circle cx="20" cy="16" r="7" fill="#ffc83c"/>' + Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `<path d="M${(20 + Math.cos(a) * 9.5).toFixed(1)} ${(16 + Math.sin(a) * 9.5).toFixed(1)}L${(20 + Math.cos(a) * 13).toFixed(1)} ${(16 + Math.sin(a) * 13).toFixed(1)}" stroke="#ffc83c" stroke-width="1.8" stroke-linecap="round"/>`; }).join('') + '<path d="M0 34q5-3 10 0t10 0 10 0 10 0V40H0z" fill="#3cb4e6"/>'),
  hallo: FA('<ellipse cx="20" cy="24" rx="15" ry="12" fill="#ff8c1e"/><path d="M14 13q-2 11 0 22M26 13q2 11 0 22M20 12v24" stroke="#d96a0a" stroke-width="1.2" fill="none"/><path d="M19 13q0-6 4-7" stroke="#4d8a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M11 20l4 3h-5zM29 20l-4 3h5z" fill="#3a1500"/><path d="M11 28q9 7 18 0l-3 1-2-2-2 2-2-2-2 2-2-2-2 2z" fill="#3a1500"/>'),
  toussaint: FA('<path d="M20 38V20" stroke="#4d8a2e" stroke-width="1.6"/><path d="M20 30c-5 0-8-3-8-6c4 0 7 2 8 6zM20 33c5 0 8-3 8-6c-4 0-7 2-8 6z" fill="#5cb85c"/>' + Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<ellipse cx="${(20 + Math.cos(a) * 6).toFixed(1)}" cy="${(14 + Math.sin(a) * 6).toFixed(1)}" rx="4.6" ry="1.8" fill="${i % 2 ? '#f0a040' : '#e88a2a'}" transform="rotate(${(a * 57.3).toFixed(0)} ${(20 + Math.cos(a) * 6).toFixed(1)} ${(14 + Math.sin(a) * 6).toFixed(1)})"/>`; }).join('') + '<circle cx="20" cy="14" r="3.4" fill="#ffc83c"/>'),
};
FETE_ART.lpaques = FETE_ART.paques; FETE_ART.lpente = FETE_ART.pente;
/* réveillon : deux coupes qui trinquent ; jour de l'an : feu d'artifice */
const NYE_DAY_ART = `<svg class="xd-art" viewBox="0 0 40 40" aria-hidden="true">
  <g transform="rotate(-14 14 22)"><path d="M8 8h12l-1.5 9a4.5 4.5 0 0 1-9 0z" fill="#ffe08a" stroke="#e8c45a" stroke-width=".8"/><path d="M8.6 11h10.8l-1 6a4 4 0 0 1-8.8 0z" fill="#f6c343"/><path d="M14 21.5V31M10 32h8" stroke="#e8c45a" stroke-width="1.4" stroke-linecap="round"/></g>
  <g transform="rotate(14 26 22)"><path d="M20 8h12l-1.5 9a4.5 4.5 0 0 1-9 0z" fill="#ffe08a" stroke="#e8c45a" stroke-width=".8"/><path d="M20.6 11h10.8l-1 6a4 4 0 0 1-8.8 0z" fill="#f6c343"/><path d="M26 21.5V31M22 32h8" stroke="#e8c45a" stroke-width="1.4" stroke-linecap="round"/></g>
  <circle cx="13" cy="15" r=".9" fill="#fff"/><circle cx="16" cy="12.5" r=".7" fill="#fff"/><circle cx="25" cy="14" r=".8" fill="#fff"/><circle cx="27" cy="16.5" r=".6" fill="#fff"/>
  <path d="M20 2l.9 2.2 2.2.9-2.2.9L20 8.2l-.9-2.2-2.2-.9 2.2-.9z" fill="#fff"/><path d="M6 4l.6 1.4 1.4.6-1.4.6L6 8l-.6-1.4L4 6l1.4-.6z" fill="#ffd23f"/><path d="M34 3l.6 1.4 1.4.6-1.4.6L34 7l-.6-1.4L32 5l1.4-.6z" fill="#ffd23f"/></svg>`;
const NY_DAY_ART = Y => `<svg class="xd-art" viewBox="0 0 40 40" aria-hidden="true">
  ${[[12, 12, '#ff5c8a'], [28, 10, '#ffd23f'], [21, 22, '#5cc8ff']].map(([x, y, c]) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2;
    return `<path d="M${(x + Math.cos(a) * 2.5).toFixed(1)} ${(y + Math.sin(a) * 2.5).toFixed(1)}L${(x + Math.cos(a) * 7.5).toFixed(1)} ${(y + Math.sin(a) * 7.5).toFixed(1)}" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/><circle cx="${(x + Math.cos(a) * 8.6).toFixed(1)}" cy="${(y + Math.sin(a) * 8.6).toFixed(1)}" r=".8" fill="${c}"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join('')}
</svg>`;
/* petit dessin de Noël pour le 25 décembre du calendrier */
const XMAS_DAY_ART = `<svg class="xd-art" viewBox="0 0 40 40" aria-hidden="true">
  <path d="M20 6l11 16h-5l7 10H7l7-10H9z" fill="#1f8f4a"/><path d="M12 22q8 4 16-1M10 31q10 4 20-1" stroke="#ffd23f" stroke-width="1.3" fill="none" stroke-dasharray="1 2"/>
  <circle cx="16" cy="18" r="1.6" fill="#e63946"/><circle cx="24" cy="25" r="1.6" fill="#3ba7ff"/><circle cx="15" cy="28" r="1.6" fill="#ffd23f"/><circle cx="26" cy="31" r="1.4" fill="#e63946"/><circle cx="21" cy="14" r="1.3" fill="#fff"/>
  <path d="M20 1.5l1.3 2.7 3 .4-2.2 2 .6 3L20 8.2l-2.7 1.4.6-3-2.2-2 3-.4z" fill="#ffd23f"/><rect x="18" y="32" width="4" height="4" fill="#7a3f22"/>
  <rect x="27" y="31" width="9" height="7" rx="1" fill="#e63946"/><path d="M31.5 31v7M27 34h9" stroke="#ffd23f" stroke-width="1.2"/><rect x="4" y="32" width="7" height="6" rx="1" fill="#3ba7ff"/><path d="M7.5 32v6" stroke="#fff" stroke-width="1.1"/></svg>`;
function calendar() {
  const m = ui.calMonth || todayISO().slice(0, 7);
  const [Y, M] = m.split('-').map(Number);
  const first = Date.UTC(Y, M - 1, 1);
  const nDays = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const byDay = sessionsByDay(), td = todayISO(), proj = projection(120);
  const pname = id => { const p = state.programs.find(x => x.id === id); return p ? p.name : ''; };
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= nDays; d++) {
    const iso = `${m}-${String(d).padStart(2, '0')}`, ss = byDay.get(iso), pj = proj.get(iso);
    const k = ss ? 'done' : pj === 'rest' ? 'rest' : pj ? 'plan' : '';
    const lbl = ss ? ss.map(s => s.name.slice(0, 4)).join('+') : pj === 'rest' ? '😴' : pj ? pname(pj).slice(0, 4) : '';
    const fete = feteInfo(Y, M, d), spd = fete ? fete.k : '', xmas = !!spd;
    cells += `<button class="day ${k}${iso === td ? ' today' : ''}${ui.calDay === iso ? ' sel' : ''}${xmas ? ' xmasd sp-' + spd : ''}" data-action="cal-day" data-iso="${iso}"${xmas ? ` aria-label="${d} : ${esc(fete.name)}"${fete.col[0] ? ` style="--sp1:${fete.col[0]};--sp2:${fete.col[1]};--spb:${fete.col[2]}"` : ''}` : ''}>
      ${spd === 'xmas' ? XMAS_DAY_ART : spd === 'nye' ? NYE_DAY_ART : spd === 'ny' ? NY_DAY_ART(Y) : FETE_ART[spd] || ''}${ss ? `<span class="day-ok">${ic('tick')}</span>` : ''}<b>${d}</b>${lbl ? `<small${xmas ? ' class="xd-lbl"' : ''}>${esc(lbl)}</small>` : xmas ? `<small class="xd-lbl">${esc(fete.short)}</small>` : ''}</button>`;
  }
  const label = new Date(first).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const count = state.sessions.filter(s => isoOf(s.start).startsWith(m)).length;
  return `<div class="card cal">
    <div class="cal-head"><button class="icon-sm" data-action="cal-shift" data-d="-1" aria-label="Mois précédent">‹</button>
      <div><b style="text-transform:capitalize">${label}</b><div class="muted" style="font-size:13px;text-align:center">${plural(count, 'séance')}</div></div>
      <button class="icon-sm" data-action="cal-shift" data-d="1" aria-label="Mois suivant">›</button></div>
    <div class="cal-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span class="dow">${x}</span>`).join('')}${cells}</div>
    ${planCycle().length ? `<div class="cal-legend"><span><i class="lg done"></i>faite</span><span><i class="lg plan"></i>prévue</span><span>😴 repos</span><span class="muted">Touche un jour pour le passer en repos</span></div>`
      : `<p class="muted" style="font-size:13px;margin:10px 0 0">Crée ton cycle (Programmes → Mon cycle) pour voir tes prochaines séances ici.</p>`}
  </div>
  ${ui.calDay ? dayPanel(ui.calDay, byDay, proj) : ''}`;
}

function dayPanel(iso, byDay, proj = projection(120)) {
  const ss = byDay.get(iso) || [], td = todayISO(), pj = proj.get(iso);
  const p = pj && pj !== 'rest' ? state.programs.find(x => x.id === pj) : null;
  const title = fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
  let h = `<div class="card day-panel" id="day-panel">
    <div class="ex-head"><h2>${title}${iso === td ? ' · aujourd\'hui' : ''}</h2><button class="icon-sm" data-action="cal-day" data-iso="${iso}" aria-label="Fermer">✕</button></div>`;
  h += ss.map(s => `<button class="prog-row" data-action="cal-open" data-id="${s.id}" style="margin-top:8px">
      <div><b>✅ ${esc(s.name)}</b><div class="muted" style="font-size:13px">${fmtDur(s.end - s.start)} · ${plural(sessionSets(s), 'série')} · ${fmtK(sessionVolume(s))}</div></div><span class="muted">›</span></button>`).join('');
  if (iso >= td && planCycle().length && !ss.length) {
    h += pj === 'rest'
      ? `<p style="margin:8px 0 0">😴 <b>Repos</b> <span class="muted">· ${esc(proj.why.get(iso) || '')}</span></p>
         <button class="btn small" data-action="day-toggle" data-iso="${iso}" style="width:100%;margin-top:10px">💪 Faire une séance ce jour-là quand même</button>`
      : `<p style="margin:8px 0 0">Prévu : <b style="color:var(--accent)">${p ? esc(p.name) : '–'}</b></p>
         <p class="muted" style="font-size:13px;margin:4px 0 0">${planMode() === 'auto' ? 'Choisie selon ton cycle et la récupération de tes muscles. Si tu ne la fais pas ce jour-là, elle glisse au lendemain.' : planMode() === 'jours' ? 'Ta séance prévue ce jour de la semaine.' : 'Étape suivante de ton cycle. Si tu ne la fais pas ce jour-là, elle glisse au lendemain.'}</p>
         ${iso === td && p && !state.active ? `<button class="btn primary glow" data-action="start" data-id="${p.id}" style="margin:10px 0 0">Commencer ${esc(p.name)} 💪</button>` : ''}
         <button class="btn small ghost" data-action="day-toggle" data-iso="${iso}" style="width:100%;margin-top:10px">😴 Mettre ce jour en repos</button>`;
  } else if (!ss.length) h += `<p class="muted" style="margin:8px 0 0">Pas de séance ce jour-là.</p>`;
  return h + '</div>';
}

/** Bande des 7 jours de la semaine en cours (accueil). */
function weekStrip() {
  const byDay = sessionsByDay(), mon = dayN(mondayOf(todayISO())), td = todayISO(), proj = projection(8);
  if (!state.sessions.length && !proj.size) return '';
  return `<div class="week-strip">${Array.from({ length: 7 }, (_, i) => {
    const iso = isoFromDayN(mon + i), ss = byDay.get(iso), pj = proj.get(iso);
    const p = pj && pj !== 'rest' ? state.programs.find(x => x.id === pj) : null;
    const k = ss ? 'done' : pj === 'rest' ? 'rest' : p ? 'plan' : '';
    const txt = ss ? shortName(ss[0].name) : pj === 'rest' ? '😴' : p ? shortName(p.name) : iso < td ? '·' : '';
    return `<button class="ws ${k}${iso === td ? ' today' : ''}" data-action="week-day" data-iso="${iso}">
      ${ss ? `<span class="ws-ok" aria-label="séance faite">${ic('tick')}</span>` : ''}<span class="ws-d">${['L', 'M', 'M', 'J', 'V', 'S', 'D'][i]}</span><span class="ws-n">${+iso.slice(8)}</span><span class="ws-t">${esc(txt)}</span></button>`;
  }).join('')}</div>`;
}

/** Couleur stable pour un nom de séance (Push, Jambes…). */
// palette profonde : émeraude, saphir, ambre, rubis, améthyste, pétrole, cuivre, indigo, prune, olive
const SESS_COLORS = ['#0f9f6e', '#2f6fdb', '#d4930f', '#c8284a', '#8b4fd8', '#138a9e', '#b8653a', '#4f46e5', '#a3367a', '#6b7f2a'];
/** Couleur d'une séance : chaque programme a la sienne (dans l'ordre de la liste) ; sinon une couleur stable tirée du nom. */
const sessColor = n => {
  const i = state.programs.findIndex(p => p.name === n);
  if (i >= 0) return SESS_COLORS[i % SESS_COLORS.length];
  let x = 0; for (const c of String(n || '')) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return SESS_COLORS[x % SESS_COLORS.length];
};
/** Couleur fixe par muscle (pour l'éditeur). */
const MUSCLE_COLORS = { Pectoraux: '#2f6fdb', Dos: '#0f9f6e', Épaules: '#d4930f', Biceps: '#c8284a', Triceps: '#8b4fd8', Quadriceps: '#138a9e', Ischios: '#b8653a', Fessiers: '#a3367a', Mollets: '#4f46e5', Abdos: '#6b7f2a' };
function viewSeances() {
  if (!state.sessions.length) return calendar() + `<div class="card empty"><p>Aucune séance enregistrée pour l'instant.</p></div>`;
  const t = today(), in30 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 30);
  const n7 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 7).length;
  const durs = in30.filter(s => s.end > s.start).map(s => s.end - s.start);
  const avgD = durs.length ? sum(durs) / durs.length : 0, wg = state.settings.weeklyGoal || 0;
  const tile = (v, l, sub = '') => `<div class="ss-t"><b>${v}</b><small>${l}</small>${sub ? `<span>${sub}</span>` : ''}</div>`;
  let h = `<div class="ss-tiles">
      ${tile(n7, '7 derniers jours', wg ? `objectif ${wg}/sem ${n7 >= wg ? '✅' : ''}` : '')}
      ${tile(in30.length, '30 derniers jours', `${fmt1(in30.length / 30 * 7)} / semaine`)}
      ${tile(avgD ? fmtDur(avgD) : '–', 'durée moyenne', '30 j')}
      ${tile(sum(in30.map(sessionPRs)), 'records', '30 j')}
    </div>
    <span class="label">Régularité</span><div class="card">${heatmap()}</div>` + calendar();
  // séances groupées par mois
  let month = '';
  [...state.sessions].reverse().slice(0, ui.sessShown || 20).forEach(s => {
    const m = fmtDate(s.start, { month: 'long', year: 'numeric' });
    if (m !== month) { month = m; h += `<span class="label ss-month">${m}</span>`; }
    h += sessionCard(s, false);
  });
  return h + (state.sessions.length > (ui.sessShown || 20) ? `<button class="btn ghost" data-action="sess-more">Voir les séances plus anciennes (${state.sessions.length - (ui.sessShown || 20)} de plus)</button>` : '');
}

function viewExList() {
  const map = new Map();
  state.sessions.forEach(s => s.exercises.forEach(e => {
    if (!e.sets.length) return;
    const k = keyEx(e.name), cur = map.get(k) || { name: e.name, last: 0, n: 0 };
    cur.name = e.name; cur.last = Math.max(cur.last, s.start); cur.n++;
    map.set(k, cur);
  }));
  const list = [...map.values()].sort((a, b) => b.last - a.last);
  if (!list.length) return `<div class="card empty"><p>Les exercices apparaîtront ici après ta première séance.</p></div>`;
  const ms = [...new Set(list.map(x => muscleOf(x.name)))].sort((a, b) => MUSCLES.indexOf(a) - MUSCLES.indexOf(b));
  const fm = ms.includes(ui.exMuscle) ? ui.exMuscle : null;
  const rows = list.filter(x => !fm || muscleOf(x.name) === fm).map(x => {
    const H = exHistory(x.name), now = currentE1RM(x.name, H), p = now ? progressSince(H, 30) : null;
    return `<button class="list-row ex-row ex-row2" data-action="open-ex" data-name="${esc(x.name)}" data-q="${esc(x.name.toLowerCase())}">
      <div class="exr-l"><b>${esc(x.name)}</b><div class="muted">${muscleOf(x.name)} · ${plural(x.n, 'séance')} · ${daysAgo(x.last)}</div></div>
      ${now ? spark(H.slice(-12).map(h => ({ x: h.day, y: h.best }))) : ''}
      <div class="exr-r">${now ? `<b>${fmt(round(now, 0.5))}<i> kg</i></b>${p != null ? `<span class="${p >= 0 ? 'down' : 'up'}">${fmtPct(p)}</span>` : '<span class="muted">1 rép.</span>'}` : ''}</div>
    </button>`;
  }).join('');
  return `<div class="exl-tools"><input id="ex-q" class="txt" type="search" placeholder="Chercher un exercice (${list.length})" value="${esc(ui.exQ || '')}" autocomplete="off">
    <div class="ex-chips"><button class="chip${!fm ? ' on' : ''}" data-action="ex-muscle" data-m="">Tous</button>${ms.map(m => `<button class="chip${fm === m ? ' on' : ''}" data-action="ex-muscle" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div></div>
    <div class="card ex-list">${rows}<p class="muted ex-none" hidden>Aucun exercice trouvé.</p></div>
    <p class="muted" style="font-size:12px;text-align:center">Chiffre à droite : max estimé sur 1 rép. · % = progression sur 30 jours</p>`;
}
function exFilter() {
  const q = (ui.exQ || '').toLowerCase().trim(); let n = 0;
  document.querySelectorAll('.ex-list .ex-row2').forEach(r => { const ok = !q || r.dataset.q.includes(q); r.hidden = !ok; if (ok) n++; });
  const no = document.querySelector('.ex-none'); if (no) no.hidden = n > 0;
}
document.addEventListener('input', e => { if (e.target.id === 'ex-q') { ui.exQ = e.target.value; exFilter(); } });

function programRepsFor(name) {
  const k = keyEx(name);
  for (const p of state.programs) {
    const x = p.exercises.find(e => keyEx(e.name) === k);
    if (x) return { rr: parseReps(x.reps), sets: x.sets };
  }
  return { rr: parseReps(presetFor(name, false).reps), sets: 3 };
}

function viewExDetail(name) {
  if (exKind(name) === 'cardio' && typeof cardioDetail === 'function') return cardioDetail(name);
  const H = exHistory(name);
  const back = `<button class="back" data-action="ex-back">‹ Exercices</button>`;
  if (!H.length) return back + `<div class="card empty"><p>Pas encore d'historique pour « ${esc(name)} ».</p></div>`;
  const g = { ...goal(), rpe: targetRPE() }, rir = 10 - g.rpe, step = stepFor(name);
  const best = H.reduce((a, h) => (h.best > a.best ? h : a), H[0]);
  const bestSet = best.sets.reduce((a, s) => (e1rm(s) > e1rm(a) ? s : a), best.sets[0]);
  let topSet = null;
  H.forEach(h => h.sets.forEach(s => { if (!topSet || (s.w || 0) > (topSet.w || 0) || ((s.w || 0) === (topSet.w || 0) && (s.r || 0) > (topSet.r || 0))) topSet = s; }));
  const note = meta(name).note, hasW = H.some(h => h.top > 0);
  // l'exercice se fait frais certains jours et après d'autres exercices d'autres jours : tendances calculées au même niveau de fatigue
  const CL = ctxLevels(H), Hd = CL ? CL.reduce((a, b) => (b.length > a.length ? b : a)) : H;
  const tm = currentE1RM(name, H), p30 = progressSince(Hd, 30), p90 = progressSince(Hd, 90);
  const { rr, sets } = programRepsFor(name);
  const next = prescribe(name, rr, sets);
  const k = keyEx(name);

  const pl = plateauOf(name), pc = v => (v != null ? `<span class="exh-p ${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '▲' : '▼'} ${fmtPct(v).replace(/^[+−-]/, '')}</span>` : '<span class="muted">–</span>');
  const SK = hasW ? standardFor(name) : null, lvlK = SK ? strengthLevel(SK.key, tm * SK.factor, bodyweightNow(), state.profile.sex || 'H') : null;
  let h = back + `<div class="exh">
      <div class="exh-top"><h2>${esc(name)}</h2>
        <div class="exh-tags"><span>${muscleOf(name)}</span><span>${isCompound(name) ? 'polyarticulaire' : 'isolation'}</span>${pl ? '<span class="pl">plateau</span>' : ''}${lvlK ? `<span class="lv" style="background:${LEVEL_COLORS[lvlK.idx]}">${lvlK.name}</span>` : ''}</div></div>
      ${hasW ? `<div class="exh-main"><div><small>Max estimé sur 1 rép.</small><b class="exh-big">${fmt(round(tm, 0.5))}<i>kg</i></b></div>${pc(p30)}</div>
      <div class="exh-stats">
        <div><small>Record</small><b>${fmt(round(best.best, 0.5))} kg</b><span>${fmt(bestSet.w)}×${bestSet.r} · ${fmtDate(best.date, { day: 'numeric', month: 'numeric' })}</span></div>
        <div><small>Charge max</small><b>${fmt(topSet.w)} kg</b><span>× ${topSet.r} reps</span></div>
        <div><small>90 jours</small><b>${p90 != null ? fmtPct(p90) : '–'}</b><span>${plural(H.length, 'séance')}</span></div>
      </div>` : `<div class="exh-main"><div><small>Reps max</small><b class="exh-big">${Math.max(...H.map(x => x.maxReps))}<i>reps</i></b></div><span class="muted">${plural(H.length, 'séance')}</span></div>`}
    </div>
    ${note ? `<div class="note">📝 ${esc(note)}</div>` : ''}
    ${nextBig(next)}`;

  if (hasW) {
    const F = liftForecast(name, Hd);
    const from = today() - periodDays(), HP = H.filter(x => x.day > from);
    const CTX = [['Frais', COLORS[0]], ['Un peu fatigué', '#f59e0b'], ['Bien travaillé', '#a78bfa']];
    const series = CL
      ? CTX.map(([t, c], l) => ({ label: t, pts: HP.filter(x => (x.pf || 0) === l).map(x => ({ x: x.day, y: x.best })), color: c })).filter(S => S.pts.length)
      : [{ label: 'Moi · max estimé', pts: HP.map(x => ({ x: x.day, y: x.best })), color: COLORS[0] }];
    series.push({ label: 'charge max', kind: 'dots', pts: HP.map(x => ({ x: x.day, y: x.top })), color: '#9aa3b2' });
    // les amis : sur demande seulement (7 courbes d'un coup rendaient la tienne illisible)
    const fr = state.friends.map((f, i) => ({ f, i, fh: pHist(f, k).filter(x => x[0] > from) })).filter(x => x.fh.length);
    if (ui.exCmp) fr.forEach(({ f, i, fh }) => series.push({ label: f.name, pts: fh.map(x => ({ x: x[0], y: x[1] })), color: COLORS[(i + 1) % COLORS.length] }));
    const cmpBtn = fr.length ? `<button class="btn small ghost ex-cmp" data-action="ex-cmp" aria-pressed="${!!ui.exCmp}">${ic('users')} ${ui.exCmp ? 'Masquer mes amis' : `Comparer avec mes amis (${fr.length})`}</button>` : '';
    h += `<span class="label">Courbe</span><div class="card">${periodSeg()}${chart({ series, aria: 'Progression' }) || '<p class="muted">Pas assez de données sur cette période.</p>'}${cmpBtn}
      ${F ? `<div class="exh-fc"><span class="muted">Au rythme actuel (${F.tr.perWeek >= 0 ? '+' : '−'}${fmt(Math.abs(Math.round(F.tr.perWeek * 10) / 10))} kg/sem)</span><div>${forecastLine(F)}</div></div>` : ''}
      <p class="muted" style="font-size:12px;margin:6px 0 0">${CL ? `Une courbe par contexte : ${muscleOf(name).toLowerCase()} frais ou déjà travaillés par les exercices d'avant. Les tendances comparent des séances faites dans les mêmes conditions. ` : ''}Touche la courbe pour lire les valeurs.</p></div>`;
    if (typeof coachTrackHtml === 'function') h += coachTrackHtml(name);
    h += goalsCard(name) || `<button class="btn small goal-add" data-action="goal-new" data-name="${esc(name)}">🎯 Me fixer un objectif daté sur cet exercice</button>`;
    if (lvlK) h += `<div class="card lvl-inline"><span class="lvl-badge${lvlK.idx >= 7 ? ' myth' : ''}" style="background:${LEVEL_COLORS[lvlK.idx]}">${lvlK.name}</span> <span class="muted">${fmt(Math.round(lvlK.ratio * 100) / 100)}× ton poids${lvlK.next ? ` · ${lvlK.nextName} à ${fmt(round(lvlK.next / SK.factor, SK.factor > 1 || SK.st.side ? 1 : 2.5))} kg` : ''}${SK.approx ? ` · ≈ repère ${esc(SK.st.name)}` : ''}</span>
      ${equipOptions(name).length ? `<div class="equip"><span class="muted">Fait à :</span>${equipOptions(name).map(([k, l]) => `<button class="chip${(meta(name).equip || '') === k ? ' on' : ''}" data-action="ex-equip" data-name="${esc(name)}" data-e="${k}">${l}</button>`).join('')}</div>
      <div class="muted" style="font-size:12px;margin-top:4px">Repère utilisé : ${esc(SK.st.name)}</div>` : ''}</div>`;

    // Tableau des charges (replié)
    const repsList = [1, 3, 5, 6, 8, 10, 12, 15];
    const bestAt = n => { let b = 0; H.forEach(x => x.sets.forEach(s => { if ((s.r || 0) >= n) b = Math.max(b, s.w || 0); })); return b; };
    h += `<details class="card rm-table fold"${ui.rmOpen ? ' open' : ''}><summary data-action="rm-toggle"><b>📋 Tes charges pour chaque nombre de reps</b></summary>
        <div class="rm-row rm-h"><span>Reps</span><span>Record réel</span><span>Max théorique</span><span>@ RPE ${fmt(g.rpe)}</span></div>
        ${repsList.map(n => {
          const inRange = rr && n >= rr.min && n <= rr.max;
          return `<div class="rm-row${inRange ? ' hl' : ''}"><span><b>${n}</b></span><span>${bestAt(n) ? fmt(bestAt(n)) : '–'}</span>
            <span>${fmt(floorTo(loadFor(tm, n), step))}</span><span><b>${fmt(floorTo(loadFor(tm, n + rir), step))}</b></span></div>`;
        }).join('')}
        <p class="muted" style="font-size:13px;margin:8px 0 0">Calculé sur ton max actuel (${fmt(round(tm, 0.5))} kg). En surbrillance : ta fourchette de travail. Colonne de droite : la charge à prendre pour finir à RPE ${fmt(g.rpe)}.</p>
      </details>`;
  } else {
    h += `<span class="label">Courbe</span><div class="card">${chart({ series: [{ label: 'reps max', pts: H.map(x => ({ x: x.day, y: x.maxReps })) }], aria: 'Progression', yFmt: v => fmt(Math.round(v)) })}</div>`;
  }

  const HR = [...H].reverse(), shown = HR.slice(0, ui.exHistAll ? HR.length : 5), topBest = Math.max(...H.map(x => x.best || 0));
  h += `<span class="label">Historique · ${plural(H.length, 'séance')}</span>
    <div class="card exh-hist">${shown.map(x => `<div class="eh-row${x.best && x.best >= topBest ? ' rec' : ''}"><div class="eh-d"><b>${fmtDate(x.date, { day: 'numeric', month: 'short' })}</b><small>${fmtDate(x.date, { weekday: 'short' })}</small></div>
      <div class="eh-sets">${x.sets.map(z => `<span>${z.w ? `${fmt(z.w)}×` : ''}${z.r != null ? z.r : ''}${z.rpe ? `<i>@${fmt(z.rpe)}</i>` : ''}</span>`).join('')}</div>
      ${x.best ? `<b class="eh-b">${fmt(round(x.best, 0.5))}${x.best >= topBest ? ' 🏆' : ''}</b>` : ''}</div>`).join('')}
      ${H.length > 5 ? `<button class="btn small ghost more-btn" data-action="exhist-all">${ui.exHistAll ? 'Voir moins' : `Voir les ${H.length} séances`}</button>` : ''}</div>`;
  return h;
}
/** « Prochaine séance » en grand. */
function nextBig(P) {
  if (!P) return '';
  const [cls, lbl] = KIND_TAG[P.kind] || KIND_TAG.keep;
  const main = P.unit === 'min' ? `${P.reps}<i>min</i>` : P.unit === 's' ? `${P.w ? `+${fmt(P.w)} kg · ` : ''}${fmtSec(P.reps)}` : P.w != null ? `${fmt(P.w)}<i>kg</i> × ${P.reps}` : `${P.reps}<i>reps</i>`;
  return `<div class="nxt"><div class="nxt-h"><small>Prochaine séance</small><span class="tag ${cls}">${lbl}</span>${helpLink('coach')}</div>
    <b class="nxt-v">🎯 ${main}</b><div class="nxt-why" data-action="coach-more">${esc(P.why)}</div></div>`;
}

/* ---------- Poids de corps ---------- */
/* ---------- Objectif de poids ---------- */
/** Tendance sur les 28 derniers jours (régression linéaire) : {perWeek} en kg/semaine. */
function weightTrend(W = sortedWeights()) {
  const t = today(), pts = W.filter(w => dayN(w.date) > t - 28).map(w => [dayN(w.date), w.kg]);
  if (pts.length < 4 || pts[pts.length - 1][0] - pts[0][0] < 7) return null;
  const n = pts.length, mx = sum(pts.map(p => p[0])) / n, my = sum(pts.map(p => p[1])) / n;
  const slope = sum(pts.map(([x, y]) => (x - mx) * (y - my))) / sum(pts.map(([x]) => (x - mx) ** 2));
  return { perWeek: slope * 7 };
}
function weightGoalInfo(W = sortedWeights()) {
  const G = state.weightGoal;
  if (!G) return null;
  const t = today(), cur = avgBetween(W, t - 6, t) ?? (W.length ? W[W.length - 1].kg : null);
  if (cur == null) return { G, cur: null };
  const dir = Math.sign(G.target - G.start) || 0;               // +1 prise, −1 perte, 0 maintien
  const mode = Math.abs(G.target - G.start) < 0.5 ? 'maintien' : dir > 0 ? 'prise' : 'perte';
  const total = Math.abs(G.target - G.start), done = (cur - G.start) * (dir || 1);
  const pct = total ? Math.max(0, Math.min(1, done / total)) : 1;
  const remaining = G.target - cur;
  const reached = mode === 'maintien' ? Math.abs(remaining) <= 1 : dir * remaining <= 0.1;
  const tr = weightTrend(W);
  // rythmes conseillés (% du poids par semaine)
  const [lo, hi] = mode === 'prise' ? [0.0025 * cur, 0.005 * cur] : mode === 'perte' ? [0.005 * cur, 0.01 * cur] : [0, 0.002 * cur];
  let pace = null;
  if (tr) {
    const v = tr.perWeek * (dir || 1);
    pace = mode === 'maintien' ? (Math.abs(tr.perWeek) <= hi ? 'ok' : 'drift')
      : v < 0 ? 'wrong' : v < lo * 0.7 ? 'slow' : v > hi * 1.3 ? 'fast' : 'ok';
  }
  let eta = tr && !reached && tr.perWeek * remaining > 0 ? Math.round(t + remaining / (tr.perWeek / 7)) : null;
  if (eta != null && eta - t > 730) eta = null;   // rythme quasi nul : une date dans 10 ans ne veut rien dire
  const need = G.date && !reached ? remaining / Math.max(1, (dayN(G.date) - t) / 7) : null;
  return { G, cur, mode, dir, pct, remaining, reached, tr, lo, hi, pace, eta, need };
}
const MODE_LABEL = { prise: '📈 Prise de masse', perte: '📉 Sèche', maintien: '⚖️ Maintien' };
/** Rythme de poids lisible : « +0,25 kg/sem », « ≈ 0 kg/sem » quand c'est quasi plat. */
const fmtW = v => Math.abs(v) < 0.01 ? '≈ 0 kg/sem' : `${v > 0 ? '+' : '−'}${fmt(Math.abs(Math.round(v * 100) / 100))} kg/sem`;
function weightGoalCard(W) {
  const I = weightGoalInfo(W);
  if (!I || ui.goalEdit) {
    const G = state.weightGoal, last = W[W.length - 1];
    return `<span class="label">🎯 Objectif de poids</span><div class="card">
      ${!G ? '<p class="muted" style="margin-top:0">Fixe un poids cible : l\'app suit ta progression, ton rythme et estime la date d\'arrivée.</p>' : ''}
      <div class="grid2" style="margin:0">
        <label>Poids cible (kg)<input id="wg-target" class="txt" inputmode="decimal" value="${G ? inVal(G.target) : ''}" placeholder="${last ? inVal(Math.round(last.kg + 3)) : '80'}"></label>
        <label>Pour le (optionnel)<input id="wg-date" type="date" class="txt" value="${G && G.date ? G.date : ''}" min="${todayISO()}" style="padding:10px"></label>
      </div>
      <button class="btn primary" data-action="wg-save" style="margin:10px 0 0">Enregistrer l'objectif</button>
      ${G ? `<div class="row"><button class="btn small ghost" data-action="wg-cancel" style="flex:1">Annuler</button><button class="btn small ghost danger" data-action="wg-del">Supprimer l'objectif</button></div>` : ''}
    </div>`;
  }
  if (I.cur == null) return `<span class="label">🎯 Objectif de poids</span><div class="card muted">Note une pesée pour suivre ton objectif de ${fmt1(I.G.target)} kg.</div>`;
  const paceTxt = {
    ok: ['down', '✅ Bon rythme'], slow: ['up', '🐢 Un peu lent'], fast: ['up', '⚡ Trop rapide'],
    wrong: ['up', '↩︎ Dans le mauvais sens'], drift: ['up', '⚠️ Ça bouge un peu'],
  };
  const advice = {
    prise: { slow: 'ajoute ~150-200 kcal par jour', fast: 'enlève ~150-200 kcal par jour pour limiter le gras', wrong: 'mange davantage : vise un léger surplus calorique' },
    perte: { slow: 'enlève ~200 kcal par jour ou bouge un peu plus', fast: 'remonte un peu les calories pour garder ta force et ton muscle', wrong: 'vise un léger déficit calorique' },
    maintien: { drift: 'ajuste légèrement tes apports pour revenir vers ta cible' },
  }[I.mode];
  return `<span class="label">🎯 Objectif de poids</span>
    <div class="card wgoal art-card${I.reached ? ' reached' : ''}">${art('shaker', 'faint')}
      <div class="ex-head"><div><div class="muted" style="font-size:13px">${MODE_LABEL[I.mode]}</div><b style="font-size:20px">${fmt1(I.G.start)} → ${fmt1(I.G.target)} kg</b></div>
        <button class="btn small ghost" data-action="wg-edit">Modifier</button></div>
      <div class="wg-bar"><div style="width:${(I.pct * 100).toFixed(0)}%"></div><span style="left:${(I.pct * 100).toFixed(0)}%"></span></div>
      <div class="wg-legend"><span>${fmt1(I.G.start)}</span><span><b>${fmt1(I.cur)} kg</b> (moy. 7 j)</span><span>${fmt1(I.G.target)}</span></div>
      ${I.reached ? `<p style="margin:10px 0 0"><b>🎯 Objectif atteint !</b> <span class="muted">Fixe-toi le suivant ou passe en maintien.</span></p>`
        : `<div class="wg-grid">
          <div><small>Reste</small><b>${fmt1(Math.abs(I.remaining))} kg</b></div>
          <div><small>Ton rythme · 4 sem.</small><b>${I.tr ? fmtW(I.tr.perWeek) : '–'}</b></div>
          <div><small>Conseillé</small><b>${I.mode === 'maintien' ? 'stable' : `${fmt(Math.round(I.lo * 10) / 10)}–${fmt(Math.round(I.hi * 10) / 10)}`}</b></div>
          <div><small>${I.G.date ? 'Rythme nécessaire' : 'Arrivée estimée'}</small><b>${I.G.date ? (I.need != null ? fmtW(I.need) : '–') : I.eta ? fmtDay(I.eta, { day: 'numeric', month: 'short', year: '2-digit' }) : I.tr ? '<span class="wg-na">pas à ce rythme</span>' : '–'}</b></div>
        </div>
        ${I.pace ? `<p class="${paceTxt[I.pace][0]}" style="margin:10px 0 0;font-size:14px">${paceTxt[I.pace][1]}${advice && advice[I.pace] ? ` : ${advice[I.pace]}.` : '.'}</p>`
          : '<p class="muted" style="font-size:13px;margin:10px 0 0">Le rythme s\'affichera après ~1 semaine de pesées régulières.</p>'}
        ${I.G.date && I.eta ? `<p class="muted" style="font-size:13px;margin:4px 0 0">À ce rythme, arrivée vers le ${fmtDay(I.eta, { day: 'numeric', month: 'long' })} (objectif : ${fmtDate(I.G.date, { day: 'numeric', month: 'long' })}).</p>` : ''}`}
    </div>`;
}

/**
 * Lit les pesées copiées depuis Santé (raccourci iOS). Formats acceptés par ligne ou séparés par « ; » :
 * « 2026-12-01=78,4 », « 01/12/2026 78.4 kg »… Plusieurs pesées le même jour → moyenne.
 */
function parseHealthWeights(text) {
  const byDay = new Map(), t = String(text || '');
  const add = (iso, v) => { const kg = num(v); if (kg && kg > 25 && kg < 350 && iso <= todayISO()) (byDay.get(iso) || byDay.set(iso, []).get(iso)).push(kg); };
  for (const m of t.matchAll(/(\d{4})-(\d{2})-(\d{2})(?:[ T]\d{1,2}[:h]\d{2}(?::\d{2})?)?[^\d;\n]{0,12}?(\d{2,3}(?:[.,]\d+)?)/g)) add(`${m[1]}-${m[2]}-${m[3]}`, m[4]);
  for (const m of t.matchAll(/(\d{2})\/(\d{2})\/(\d{4})(?:[ ,àa]+\d{1,2}[:h]\d{2}(?::\d{2})?)?[^\d;\n]{0,12}?(\d{2,3}(?:[.,]\d+)?)/g)) add(`${m[3]}-${m[2]}-${m[1]}`, m[4]);
  return [...byDay].map(([date, xs]) => ({ date, kg: Math.round(sum(xs) / xs.length * 10) / 10 }));
}

function sortedWeights() { return [...state.weights].sort((a, b) => (a.date < b.date ? -1 : 1)); }
function avgBetween(W, from, to) {
  const xs = W.filter(w => { const n = dayN(w.date); return n >= from && n <= to; }).map(w => w.kg);
  return xs.length ? sum(xs) / xs.length : null;
}
function deltaHtml(d, suffix) {
  if (d == null) return `<div class="muted" style="font-size:14px">${suffix} : –</div>`;
  const cls = d > 0.05 ? 'up' : d < -0.05 ? 'down' : 'muted';
  return `<div class="${cls}" style="font-size:14px">${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt1(Math.abs(d))} kg ${suffix}</div>`;
}

function viewPoids() {
  const W = sortedWeights(), t = today();
  const last = W[W.length - 1], tw = W.find(w => w.date === todayISO());
  const startV = tw ? tw.kg : last ? last.kg : null;
  let h = `<div class="card weigh2">
      <div class="ex-head"><b>${tw ? '✅ Pesé aujourd\'hui' : 'Nouvelle pesée'}</b><label class="date-box w-datebox"><input type="date" id="w-date" value="${todayISO()}" max="${todayISO()}" aria-label="Date"></label></div>
      <div class="w-step">
        <button class="w-pm" data-action="w-step" data-d="-0.1" aria-label="Moins 100 g">−</button>
        <label class="w-val"><input id="w-kg" inputmode="decimal" enterkeyhint="done" value="${startV != null ? inVal(startV) : ''}" placeholder="75,0" aria-label="Poids"><span>kg</span></label>
        <button class="w-pm" data-action="w-step" data-d="0.1" aria-label="Plus 100 g">+</button>
      </div>
      <button class="btn primary big" data-action="add-weight" style="margin:12px 0 0">${tw ? 'Mettre à jour' : 'Enregistrer la pesée'}</button>
      <div class="w-links"><button class="btn small ghost" data-action="health-import">🍎 Importer depuis Santé</button><button class="btn small ghost" data-action="help" data-s="sante">Comment ?</button></div>
    </div>`;
  h += weightGoalCard(W) + compCard(true);
  const pts = W.filter(w => dayN(w.date) > t - periodDays());
  const G = state.weightGoal, tr = weightTrend(W), a7 = avgBetween(W, t - 6, t);
  const series = [
    { label: 'pesées', kind: 'dots', pts: pts.map(p => ({ x: dayN(p.date), y: p.kg })), color: '#9aa3b2' },
    { label: 'moyenne 7 jours', pts: pts.map(p => ({ x: dayN(p.date), y: avgBetween(W, dayN(p.date) - 6, dayN(p.date)) })) }];
  if (G && pts.length) {
    const x0 = dayN(pts[0].date), x1 = Math.max(t + 21, G.date ? Math.min(dayN(G.date), t + 120) : 0);
    series.push({ label: `objectif ${fmt1(G.target)} kg`, pts: [{ x: x0, y: G.target }, { x: x1, y: G.target }], color: '#facc15', dash: true });
    if (tr && a7 != null) {
      const days = tr.perWeek ? Math.min(120, Math.max(14, Math.abs((G.target - a7) / tr.perWeek * 7))) : 21;
      series.push({ label: 'tendance', pts: [{ x: t, y: a7 }, { x: t + Math.round(days), y: a7 + tr.perWeek / 7 * days }], color: '#60a5fa', dash: true });
    }
  }
  const c = chart({ series, aria: 'Évolution du poids' });
  h += `<span class="label">Courbe</span>` + (c ? `<div class="card">${periodSeg()}${c}</div>` : `<div class="card muted" style="text-align:center">Le graphique apparaîtra après 2 pesées.</div>`);

  const weeks = new Map();
  W.forEach(w => { const k = mondayOf(w.date); (weeks.get(k) || weeks.set(k, []).get(k)).push(w.kg); });
  const wk = [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 13).map(([k, xs]) => ({ k, avg: sum(xs) / xs.length, n: xs.length }));
  if (wk.length) {
    const shown = wk.slice(0, ui.wkAll ? 12 : 5);
    h += `<span class="label">Moyenne par semaine</span><div class="card wk-bars">` + shown.map((w, i) => {
      const prev = wk[i + 1], d = prev ? w.avg - prev.avg : null;
      return `<div class="wkb"><span class="wkb-l">${i === 0 ? 'Cette sem.' : fmtDate(w.k, { day: 'numeric', month: 'short' })}<small>${plural(w.n, 'pesée')}</small></span>
        <b class="wkb-avg">${fmt1(w.avg)} kg</b>
        ${d != null ? `<span class="wkb-d ${Math.abs(d) < 0.05 ? 'eq' : d > 0 ? 'plus' : 'minus'}">${sgn1(d, ' kg')}</span>` : '<span></span>'}</div>`;
    }).join('') + (wk.length > 5 ? `<button class="btn small ghost more-btn" data-action="wk-all">${ui.wkAll ? 'Voir moins' : 'Voir 12 semaines'}</button>` : '') + `</div>`;
  }
  if (W.length) {
    const L = W.slice().reverse(), shown = L.slice(0, ui.wAll ? 60 : 6);
    h += `<span class="label">Pesées · ${W.length}</span><div class="card w-list">` + shown.map((w, i) => {
      const nx = L[i + 1], d = nx ? w.kg - nx.kg : null;
      return `<div class="list-row"><span>${fmtDate(w.date)}</span><span class="w-r"><b>${fmt1(w.kg)} kg</b>${d != null ? `<small class="muted">${sgn1(d)}</small>` : ''}
      <button class="x-btn" data-action="del-weight" data-date="${w.date}" aria-label="Supprimer">×</button></span></div>`;
    }).join('') + (W.length > 6 ? `<button class="btn small ghost more-btn" data-action="w-all">${ui.wAll ? 'Voir moins' : `Voir tout (${Math.min(60, W.length)})`}</button>` : '') + `</div>`;
  }
  return h;
}

/* ---------- Réglages ---------- */
const themeLink = () => `${location.origin}${location.pathname.replace(/[a-z]+\.html$/, '')}${['nouvelan', 'halloween', 'toussaint'].includes(state.settings.theme) ? 'or' : (THEMES.find(x => x[0] === state.settings.theme) || [])[4] || state.settings.theme || 'vert'}.html`;
function viewReglages() {
  const st = state.settings;
  return `${banner('logo-v2', 'Réglages', `Gym Tracker v${APP_VERSION}`, 'sm', '50%')}<button class="btn" data-action="help">📖 Mode d'emploi</button><button class="btn ghost" data-action="tour-replay">Revoir la visite guidée</button>
    <span class="label">Apparence</span>
    <div class="seg seg3 mode-seg">${[['sombre', ic('moon') + ' Sombre'], ['clair', ic('sun') + ' Clair'], ['auto', ic('halfmoon') + ' Auto']].map(([k, l]) => `<button class="${(st.mode || 'sombre') === k ? 'on' : ''}" data-action="set-mode" data-m="${k}">${l}</button>`).join('')}</div>
    <p class="muted" style="font-size:13px;margin:6px 0 0">Le thème clair se lit mieux dans les salles très éclairées. « Auto » suit le réglage de l'iPhone.</p>
    <span class="label">Couleur de l'app</span>
    <div class="themes">${THEMES.filter(x => themeInSeason(x[0]) || x[0] === (st.theme || 'vert')).map(([k, l, c, bg]) => `<button class="theme-sw${(st.theme || 'vert') === k ? ' on' : ''}" data-action="set-theme" data-t="${k}" style="--c:${c}${bg ? `;--bg-sw:${bg}` : ''}"><i></i>${l}</button>`).join('')}</div>
    ${st.theme === 'noel' || st.theme === 'kawaii' || st.theme === 'nouvelan' || st.theme === 'halloween' || st.theme === 'toussaint' || (typeof FT !== 'undefined' && FT[st.theme]) ? `<div class="card" style="margin:8px 0 0"><div class="setting"><span>${st.theme === 'noel' ? 'Neige, guirlandes animées et traîneau' : st.theme === 'nouvelan' ? 'Paillettes, feux d\'artifice et ballons' : st.theme === 'halloween' ? 'Chauves-souris, sorcière, brume et feuilles mortes' : st.theme === 'toussaint' ? 'Feuilles qui tombent, brume et petites lumières' : typeof FT !== 'undefined' && FT[st.theme] ? FT[st.theme].amb : 'Cœurs, guirlandes animées et montgolfière'}</span><input type="checkbox" data-action="toggle-snow" ${st.snow !== false ? 'checked' : ''}></div></div>` : ''}
    <div class="card" style="margin:8px 0 0"><div class="setting"><span>Sons de record du thème <small class="muted" style="display:block">${{ noel: 'cloches et grelots', kawaii: 'petits « pop » et étincelles', rouge: 'accord puissant', glace: 'carillon de cristal', or: 'pièces d\'or', nouvelan: 'pièces d\'or', halloween: 'carillon hanté', toussaint: 'cloches douces', violet: 'arpège magique' }[st.theme] || (typeof FT !== 'undefined' && FT[st.theme] ? FT[st.theme].snd[0] : 'fanfare courte')}, avec ${{ noel: 'des flocons', kawaii: 'des cœurs', or: 'des pièces', nouvelan: 'des paillettes et feux d\'artifice', halloween: 'des citrouilles et chauves-souris', toussaint: 'des feuilles d\'automne', glace: 'des cristaux', rouge: 'des flammes', violet: 'des étoiles' }[st.theme] || (typeof FT !== 'undefined' && FT[st.theme] ? FT[st.theme].snd[1] : 'des confettis')}</small></span><input type="checkbox" data-action="toggle-fxsound" ${st.fxSound !== false ? 'checked' : ''}></div>
      <button class="btn small" data-action="fx-preview" style="margin:6px 0 0;width:100%">▶ Essayer l'effet record</button></div>
    <p class="muted" style="font-size:13px;margin:6px 0 0">L'icône d'écran d'accueil ne change que si tu réinstalles l'app. <b style="color:var(--warn)">Attention : sur iPhone, supprimer l'app de l'écran d'accueil efface ses données.</b> Sauvegarde d'abord (cloud et fichier ci-dessous), puis restaure après. Les photos de progression ne sont pas incluses dans les sauvegardes.</p>
    ${true ? `<div class="card theme-link"><b>Lien pour l'icône ${esc((THEMES.find(x => x[0] === st.theme) || THEMES[0])[1].toLowerCase())}</b>
      <p class="muted" style="font-size:13px;margin:4px 0 8px">Après avoir supprimé l'app : ouvre ce lien dans Safari, puis Partager → « Sur l'écran d'accueil ». L'icône sera de la bonne couleur.</p>
      <code>${esc(themeLink())}</code><button class="btn small" data-action="theme-link-copy" style="margin:8px 0 0;width:100%">${ic('clipboard')} Copier le lien</button></div>` : ''}
    ${typeof invCard === 'function' ? invCard() : ''}
    <span class="label">Profil</span>
    <div class="card"><div class="setting"><span>Je suis <small class="muted" style="display:block">pour les niveaux de force et les classements relatifs</small></span>
      <div class="sex-pick" style="margin:0"><button class="${(state.profile.sex || 'H') === 'H' ? 'on' : ''}" data-action="set-sex" data-s="H">Homme</button><button class="${state.profile.sex === 'F' ? 'on' : ''}" data-action="set-sex" data-s="F">Femme</button></div></div>
      <div class="setting"><span>Taille <small class="muted" style="display:block">pour tes mensurations</small></span>${heightForm(true)}</div>
      ${state.profile.sex === 'F' ? `<div class="setting"><span>Suivi du cycle menstruel <small class="muted" style="display:block">phase du jour et conseils sur l'accueil, données gardées sur ton téléphone</small></span><input type="checkbox" data-action="mc-toggle" data-k="on" ${(state.mcycle || {}).on ? 'checked' : ''}></div>
      ${(state.mcycle || {}).on ? `<div class="setting"><span>Contraception hormonale <small class="muted" style="display:block">suit seulement les règles, sans phases</small></span><input type="checkbox" data-action="mc-toggle" data-k="hormonal" ${(state.mcycle || {}).hormonal ? 'checked' : ''}></div>
      <div class="setting"><span>Partager la phase avec le Coach IA <small class="muted" style="display:block">désactivé par défaut</small></span><input type="checkbox" data-action="mc-toggle" data-k="ai" ${(state.mcycle || {}).ai ? 'checked' : ''}></div>` : ''}` : ''}</div>
    <span class="label">Historique avant l'app ${helpLink('serie')}</span>
    <div class="card"><div class="setting"><span>${!histDone() ? 'Pas encore renseigné' : state.profile.hist.y ? `${histYL(state.profile.hist.y)} à ${fmt(state.profile.hist.pw)} séance${state.profile.hist.pw > 1 ? 's' : ''} / semaine` : 'Débutant à l\'installation'}
      <small class="muted" style="display:block">${histDone() ? `déclaré${state.profile.hist.at ? ' le ' + fmtDate(new Date(state.profile.hist.at).toISOString().slice(0, 10)) : ''} · définitif` : 'à renseigner une seule fois'}</small></span>
      <b>${histDone() && histBonus() ? `+${histBonus()}` : ''}</b></div></div>
    <span class="label">Objectif</span>${goalPicker()}
    <span class="label">Volume ${helpLink('volume')}</span>${volumePicker()}<p class="muted" style="font-size:14px;margin-top:-4px">${vol().desc}</p>
    ${typeof ntCard === 'function' ? ntCard() : ''}
    <span class="label">Séance</span>
    <div class="card">
      <div class="setting"><span>Repos par défaut (s)</span><input data-sfield="defaultRest" inputmode="numeric" value="${st.defaultRest}"></div>
      <div class="setting"><span>Incrément de charge (kg)</span><input data-sfield="increment" inputmode="decimal" value="${inVal(st.increment)}"></div>
      <div class="setting"><span>Objectif séances / semaine</span><input data-sfield="weeklyGoal" inputmode="numeric" value="${st.weeklyGoal}"></div>
      <div class="setting"><span>Bilan de forme avant la séance</span><input type="checkbox" data-sbool="checkin" ${st.checkin !== false ? 'checked' : ''}></div>
      <div class="setting"><span>Demander le RPE après chaque série</span><input type="checkbox" data-sbool="askRPE" ${st.askRPE ? 'checked' : ''}></div>
      <div class="setting"><span>Course contre le fantôme pendant la séance <small class="muted" style="display:block">sinon : seulement le verdict à la fin</small></span><input type="checkbox" data-sbool="ghostLive" ${st.ghostLive ? 'checked' : ''}></div>
      <div class="setting"><span>Partager mes programmes avec mes amis <small class="muted" style="display:block">ils peuvent les voir et les copier</small></span><input type="checkbox" data-sbool="sharePrograms" ${st.sharePrograms !== false ? 'checked' : ''}></div>
      <div class="setting"><span>Garder l'écran allumé en séance</span><input type="checkbox" data-sbool="keepAwake" ${st.keepAwake ? 'checked' : ''}></div>
    </div>
    <span class="label">Barre</span>
    <div class="card">
      <div class="setting"><span>Poids de la barre (kg)</span><input data-sfield="bar" inputmode="decimal" value="${inVal(st.bar)}"></div>
    </div>
    ${cloudCard()}
    <span class="label">Sauvegarde fichier</span>
    <div class="card">
      <p class="muted" style="margin-top:0">Les données sont stockées uniquement sur ce téléphone. Exporte-les de temps en temps (Fichiers, iCloud Drive…).</p>
      <button class="btn primary" data-action="export">Exporter mes données</button>
      <label class="btn file-btn">Importer une sauvegarde<input type="file" id="import-file" accept="application/json,.json"></label>
    </div>
    ${storageCard()}
    ${demoCard()}
    <span class="label">Zone dangereuse</span>
    <button class="btn ghost danger" data-action="reset">Tout effacer</button>
    <p class="muted" style="text-align:center;user-select:none;-webkit-user-select:none" data-action="inv-secret">Gym Tracker v${APP_VERSION} · ${plural(state.sessions.length, 'séance')} · ${plural(state.weights.length, 'pesée')}</p>`;
}

Object.assign(VIEWS, {
  seance: () => state.active ? (ui.focus ? viewFocus() : viewSeanceActive()) : viewSeanceIdle(),
  programmes: viewProgrammes,
  progres: viewProgres,
  poids: viewCorps,
  reglages: viewReglages,
});

/* =========================================================
   Actions
   ========================================================= */
const activeEx = d => state.active.exercises[+d.ei];
const editedProgram = () => state.programs.find(x => x.id === ui.editing);
function beginSession(pid) {
  ui.tab = 'seance'; ui.calDay = null;
  if (state.settings.checkin === false) { startSession(pid); return; }
  ui.checkin = { pid, sel: { sleep: 1, energy: 1, sore: 1 } };
  render(); window.scrollTo(0, 0);
}
function addActiveExercise(name, kind) {
  if (kind && exKind(name) !== kind) setMeta(name, { kind });
  const pr = presetFor(name, false);
  // cardio / durée : objectif tiré de la dernière fois (pas les 3 × 8-12 de la muscu)
  state.active.exercises.push(makeActiveEx(exKind(name) === 'reps' ? { name, sets: pr.sets, reps: pr.reps, rest: pr.rest } : { name, rest: pr.rest }, null, state.active.exercises));
  ui.addEx = false; save();
  if (ui.focus) ui.focusEi = state.active.exercises.length - 1;
  render(); if (!ui.focus) scrollToEx(state.active.exercises.length - 1);
}
function openExercise(name) {
  ui.tab = 'progres'; ui.progMode = 'exos'; ui.exDetail = name; ui.friend = null; ui.exHistAll = false;
  render(); window.scrollTo(0, 0);
}

Object.assign(actions, {
  tab(d) {
    ui.tab = d.tab; ui.peek = null;
    if (d.tab !== 'programmes') ui.editing = null;
    if (d.tab !== 'reglages') safeSet(KEY + ':tab', d.tab);
    render(); window.scrollTo(0, 0);
    if (d.tab === 'amis') syncTick();
  },

  /* Programmes */
  seed(d) {
    const t = TEMPLATES[d.t] || TEMPLATES.ppl;
    t.progs.forEach(([n, exs]) => state.programs.push(buildProgram(n, exs)));
    save(); render(); window.scrollTo(0, 0);
    toast(`${t.label} créé, adapté à l'objectif ${goal().label} 💪`, 3000);
  },
  'vol-mode'(d) { ui.volMode = d.m; render(); },
  async 'set-volume'(d) {
    if (d.v === volKey()) return;
    const before = { goal: state.profile.goal, volume: state.settings.volume };
    state.settings.volume = d.v; save();
    if (state.programs.length && await askConfirm(`Volume ${VOLUMES[d.v].label} ${VOLUMES[d.v].icon}\n\nRecalculer le nombre de séries de tes programmes selon la fréquence de chaque muscle ?\n\nTu pourras revenir en arrière depuis l'onglet Programmes.`)) {
      snapshotPrograms(`volume ${VOLUMES[d.v].label.toLowerCase()}`, before);
      applyGoalToPrograms(); toastUndo('Programmes recalculés', () => restorePrograms(), 7000);
    }
    render();
  },
  async 'apply-goal'() {
    if (!await askConfirm(`Adapter tes programmes à l'objectif ${goal().label} (volume ${vol().label.toLowerCase()}) ?\n\nReps et repos selon l'objectif, nombre de séries selon le nombre de fois où tu travailles chaque muscle dans la semaine.`)) return;
    snapshotPrograms(`objectif ${goal().label}`);
    applyGoalToPrograms(); render(); toastUndo('Programmes adaptés', () => restorePrograms(), 7000);
  },
  async 'prog-undo'() {
    if (!await askConfirm('Revenir à tes programmes d\'avant ?\n\nSéries, reps et repos reprennent leurs anciennes valeurs, ainsi que le réglage de volume / objectif.', { okText: 'Revenir en arrière' })) return;
    restorePrograms(); render(); toast('Programmes restaurés');
  },
  'prog-undo-keep'() { state.progUndo = null; save(); render(); },
  'new-program'() {
    const p = { id: uid(), name: '', exercises: [{ id: uid(), name: '', sets: 3, reps: goal().compound.reps, rest: null }] };
    state.programs.push(p); save();
    ui.tab = 'programmes'; ui.editing = p.id; render();
    setTimeout(() => $('[data-pfield="name"]')?.focus(), 50);
  },
  'edit-program'(d) { ui.editing = d.id; ui.peOpen = null; render(); window.scrollTo(0, 0); },
  'pe-open'(d) { const i = +d.xi; ui.peOpen = i >= 0 && ui.peOpen !== i ? i : null; haptic(); render(); },
  'cyc-open'() { ui.cycOpen = !ui.cycOpen; haptic(); render(); },
  'tpl-open'() { ui.tplOpen = !ui.tplOpen; render(); },
  'add-ex'() {
    const p = editedProgram(); if (!p) return;
    p.exercises.push({ id: uid(), name: '', sets: 3, reps: goal().isolation.reps, rest: null }); ui.peOpen = p.exercises.length - 1; save(); render();
    const inputs = document.querySelectorAll('[data-xfield="name"]');
    inputs[inputs.length - 1]?.focus();
  },
  async 'del-ex'(d) {
    const p = editedProgram(); if (!p) return;
    const x = p.exercises[+d.xi];
    if (x.name && !await askConfirm(`Retirer « ${x.name} » du programme ?`)) return;
    p.exercises.splice(+d.xi, 1); save(); render();
  },
  'move-ex'(d) {
    const p = editedProgram(); if (!p) return;
    const i = +d.xi, j = i + +d.dir;
    if (j < 0 || j >= p.exercises.length) return;
    [p.exercises[i], p.exercises[j]] = [p.exercises[j], p.exercises[i]]; save(); render();
  },
  async 'done-edit'() {
    const p = editedProgram();
    if (p) {
      const exs = p.exercises.filter(x => x.name.trim());
      if (!exs.length) {
        if (!await askConfirm('Programme vide. Supprimer ce programme ?\n\nAjoute au moins un exercice pour le garder.', { okText: 'Supprimer', cancelText: 'Ajouter un exercice' })) return;
        state.programs = state.programs.filter(x => x.id !== p.id); save();
        ui.editing = null; render(); window.scrollTo(0, 0); return;
      }
      p.name = p.name.trim() || 'Séance ' + String.fromCharCode(65 + Math.max(0, state.programs.indexOf(p)) % 26);
      p.exercises = exs.map(x => ({ ...x, name: x.name.trim() }));
      if (p.exercises.length) p.exercises[p.exercises.length - 1].superset = false;
      save();
    }
    ui.editing = null; render(); window.scrollTo(0, 0);
  },
  async 'del-program'() {
    const p = editedProgram(); if (!p) return;
    if (!await askConfirm(`Supprimer le programme « ${p.name || 'Sans nom'} » ? L'historique des séances est conservé.`)) return;
    state.programs = state.programs.filter(x => x.id !== p.id); ui.editing = null; save(); render();
  },

  /* Séance */
  start(d) { beginSession(d.id); },
  'start-free'() { beginSession(null); },
  ck(d) { ui.checkin.sel[d.k] = +d.i; render(); },
  'ck-go'() { startSession(ui.checkin.pid, ckValues()); },
  'ck-cancel'() { ui.checkin = null; render(); },
  step(d) {
    const ex = activeEx(d), si = +d.si, s = ex.sets[si], dir = +d.d;
    if (d.f === 'w') {
      const old = s.w || 0, st = stepFor(ex.name, dir < 0 ? old - 0.01 : old), nw = Math.max(0, Math.round((old + dir * st) * 100) / 100);
      ex.sets.forEach((x, i) => { if (i >= si && !x.done && (x.w || 0) === old) x.w = nw; });
    } else {
      const old = s.r || 0, nr = Math.max(0, old + dir * (exKind(ex.name) === 'time' ? 5 : 1));
      ex.sets.forEach((x, i) => { if (i >= si && !x.done && (x.r || 0) === old) x.r = nr; });
    }
    save(); render();
  },
  'ex-drop'(d) {
    const ex = activeEx(d), ref = [...ex.sets].reverse().find(s => s.w) || ex.sets[ex.sets.length - 1];
    if (!ref) return;
    ex.sets.push({ w: Math.max(0, round((ref.w || 0) * 0.8, stepFor(ex.name, (ref.w || 0) * 0.8))), r: ref.r, done: false, t: 'drop' });
    ex.open = true; if (ui.lastFin === +d.ei) ui.lastFin = null;
    if (ref.done) stopTimer();   // on enchaîne tout de suite
    save(); softRender(() => exTarget(+d.ei)); toast('↘ Dégressive : −20 %, enlève des disques et enchaîne sans repos', 2800);
  },
  'ex-rp'(d) {
    const ex = activeEx(d), ref = [...ex.sets].reverse().find(s => s.w || s.r) || ex.sets[ex.sets.length - 1];
    if (!ref) return;
    ex.sets.push({ w: ref.w, r: Math.max(2, Math.round((ref.r || 6) / 3)), done: false, t: 'rp' });
    ex.open = true; if (ui.lastFin === +d.ei) ui.lastFin = null;
    if (ref.done) startTimer(20);
    save(); softRender(() => exTarget(+d.ei)); toast('⏸ Rest-pause : 20 s de pause puis max de reps', 2800);
  },
  'ex-replace-with'(d) { replaceEx(+d.ei, d.name); },
  async 'ex-replace-custom'(d) {
    const name = (await askPrompt('Nom de l\'exercice') || '').trim();
    if (name) replaceEx(+d.ei, name);
  },
  'ex-replace-cancel'(d) { activeEx(d).replace = false; render(); },
  'addex-muscle'(d) { ui.addMuscle = d.m; render(); },
  'addex-pick'(d) { addActiveExercise(d.name); },
  async 'addex-custom'() {
    const cardio = ui.addMuscle === 'Cardio';
    const name = (await askPrompt(cardio ? 'Nom de l\'activité cardio (ex. Course, Stepper, Boxe…)' : "Nom de l'exercice") || '').trim();
    if (name) addActiveExercise(name, cardio ? 'cardio' : null);
  },
  /** Change la mesure d'un exercice en cours (reps / durée / cardio) et le reconstruit. */
  async 'ex-kind'(d) {
    const ei = +d.ei, ex = activeEx(d), k = d.k;
    if (exKind(ex.name) === k) return;
    if (ex.sets.some(s => s.done) && !await askConfirm('Les séries déjà validées de cet exercice seront effacées. Continuer ?', { okText: 'Changer', danger: true })) return;
    setMeta(ex.name, { kind: k });
    const pr = presetFor(ex.name, false);
    state.active.exercises[ei] = makeActiveEx(k === 'reps' ? { name: ex.name, sets: pr.sets, reps: pr.reps, rest: ex.rest || pr.rest, superset: ex.superset } : { name: ex.name, rest: ex.rest, superset: ex.superset }, null, state.active.exercises.slice(0, ei));
    save(); render(); scrollToEx(ei);
    toast(k === 'cardio' ? `${ex.name} se note maintenant en minutes` : k === 'time' ? `${ex.name} se note maintenant en durée` : `${ex.name} se note maintenant en reps et kilos`, 2500);
  },
  'addex-cancel'() { ui.addEx = false; render(); },
  async 'toggle-set'(d) {
    const ei = +d.ei, si = +d.si, ex = activeEx(d), s = ex.sets[si];
    unlockAudio();
    const kind = exKind(ex.name);
    if (!s.done && s.r == null) { toast(kind === 'cardio' ? 'Indique la durée en minutes' : kind === 'time' ? 'Indique la durée (ou lance le chrono ▶)' : 'Indique le nombre de répétitions'); return; }
    if (!s.done) {
      if (!(await checkSetValues(ex, s, ei, si))) return;
      if (!state.active || s !== ex.sets[si] || s.done) return;   // double appui pendant la question
    }
    s.done = !s.done;
    if (s.done && state.active) state.active.lastAt = Date.now();
    if (!s.done) { delete s.rpe; delete s.it; ex.lastDone = null; }
    recomputePR(ex);
    if (s.done) { ex.lastDone = si; ui.justDone = `${ei}-${si}`; if (ex.sets.every(x => x.done)) { ui.lastFin = ei; ex.open = false; } }
    save();
    if (!s.done) { softRender(); return; }
    const next = state.active.exercises[ei + 1], nxtSet = ex.sets[si + 1];
    const chained = ex.superset && next && next.sets.some(x => !x.done);
    if (nxtSet && !nxtSet.done && nxtSet.t === 'drop') { stopTimer(); toast('↘ Enlève des disques et enchaîne !'); }
    else if (nxtSet && !nxtSet.done && nxtSet.t === 'rp') startTimer(20);
    else if (chained) { stopTimer(); toast(`⇄ Enchaîne : ${next.name}`); }
    else if (kind !== 'cardio') startTimer(ex.rest || state.settings.defaultRest);
    if (s.pr) { prFlash('NOUVEAU RECORD', kind === 'time' ? `${ex.name} · ${setStr({ ...s, pr: false })}` : `${ex.name} · ${fmt(s.w)} kg × ${s.r}`, prCount(ex, si)); confetti(); hapticPattern('pr'); }
    else hapticPattern('set');
    if (typeof hwSetGlow === 'function') hwSetGlow(ei, si);
    const target = nextTarget(ei);
    ui.nextEi = target >= 0 ? target : null;
    if (ui.focus && !state.settings.askRPE && target >= 0) ui.focusEi = target;
    // la page va au choix du RPE (ou à la suite) dans le même mouvement que les blocs, seulement si c'est caché
    softRender(() => ui.focus ? null : state.settings.askRPE && kind === 'reps' && document.getElementById(`rpe-${ei}`) || afterSetTarget(ei, target));
    if (target === -1 && !s.pr) toast('Toutes les séries sont faites 💪 Touche « Terminer »', 3000);
    else if (ui.focus && !s.pr) { const D = setDelta(s, lastSetFor(ex, si), kind, lightEx(ex)); if (D && D.cls === 'up') toast(`${D.txt} vs la dernière fois 💪`, 2200); }
    if (ui.focus) window.scrollTo(0, 0);
  },
  'ex-cmp'() { ui.exCmp = !ui.exCmp; render(); },
  'toc-go'(d) {
    const el = document.getElementById('pv-s' + d.i), toc = document.getElementById('pv-toc'); if (!el) return;
    // décalage une fois le sommaire collé sous la barre du haut (pas sa position actuelle, encore dans le flux en haut de page)
    const off = (document.querySelector('.topbar')?.offsetHeight || 60) + (toc ? toc.offsetHeight : 48) + 6;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: 'smooth' });
  },
  'set-it'(d) {
    const ei = +d.ei, ex = activeEx(d), s = ex.sets[+d.si];
    s.it = +d.v; haptic();
    const target = nextTarget(ei);
    if (ui.focus && target >= 0) ui.focusEi = target;
    save(); softRender(() => ui.focus ? null : afterSetTarget(ei, target));
  },
  'set-rpe'(d) {
    const ei = +d.ei, ex = activeEx(d), s = ex.sets[+d.si];
    const wasPR = s.pr;
    s.rpe = +d.v;
    recomputePR(ex);
    const nw = autoregulate(ex, s);
    const target = nextTarget(ei);
    if (ui.focus && target >= 0) ui.focusEi = target;
    save(); softRender(() => ui.focus ? null : afterSetTarget(ei, target));
    if (nw) toast(+d.v <= 6 && nw > s.w ? `Trop facile → séries suivantes à ${fmt(nw)} kg (+${Math.round((nw / s.w - 1) * 100)} %) ⏫` : `RPE ${d.v} → séries suivantes à ${fmt(nw)} kg ${nw > s.w ? '⬆️' : '⬇️'}`, 3200);
    else if (s.pr && !wasPR) { prFlash('NOUVEAU RECORD', `${ex.name} · ${fmt(s.w)} kg × ${s.r} @${fmt(s.rpe)}`, prCount(ex, +d.si)); confetti(); }
    if (ui.focus) window.scrollTo(0, 0);
  },
  'add-set'(d) {
    const ex = activeEx(d), prev = ex.sets[ex.sets.length - 1], rr = exReps(ex);
    const u = unitOf(ex.name);
    ex.sets.push({ w: prev ? prev.w : null, r: prev ? prev.r : (rr ? rr.min : null), ...(u ? { u } : {}), done: false }); save(); softRender();
  },
  async 'del-set'(d) {
    const ex = activeEx(d); if (!ex.sets.length) return;
    if (ex.sets[ex.sets.length - 1].done && !await askConfirm('Supprimer cette série validée ?')) return;
    ex.sets.pop(); recomputePR(ex); save(); softRender();
  },
  'rest-now'(d) { startTimer(activeEx(d).rest || state.settings.defaultRest); },
  'ex-menu'(d) { const ex = activeEx(d); ex.menu = !ex.menu; softRender(); },
  'ex-open'(d) { const ex = activeEx(d), ei = +d.ei; ex.open = !ex.open; softRender(() => ex.open ? { el: document.getElementById('ex-' + ei), alignTop: true } : null); },
  'ex-warm'(d) {
    const ex = activeEx(d), ei = +d.ei, a = state.active;
    const firstOfMuscle = !a.exercises.slice(0, ei).some(e => muscleOf(e.name) === muscleOf(ex.name));
    const shown = ex.warm != null ? ex.warm : (isCompound(ex.name) && firstOfMuscle && !ex.sets.some(s => s.done));
    ex.warm = !shown; save(); softRender();
  },
  'warm-done'(d) {
    const ex = activeEx(d), wi = +d.wi;
    ex.wd = ex.wd || [];
    ex.wd = ex.wd.includes(wi) ? ex.wd.filter(x => x !== wi) : [...ex.wd, wi];
    save(); softRender();
  },
  'ex-move'(d) {
    const exs = state.active.exercises, i = +d.ei, j = i + +d.dir;
    if (j < 0 || j >= exs.length) return;
    [exs[i], exs[j]] = [exs[j], exs[i]]; save(); render(); scrollToEx(j);
  },
  'ex-rename'(d) { const ex = activeEx(d); ex.replace = !ex.replace; render(); },
  async 'ex-note'(d) {
    const ex = activeEx(d);
    const v = await askPrompt(`Note pour « ${ex.name} » (réglage machine, prise, sensations…)`, meta(ex.name).note || '');
    if (v == null) return;
    setMeta(ex.name, { note: v.trim() }); render();
  },
  'ex-ss'(d) { const ex = activeEx(d); ex.superset = !ex.superset; save(); render(); },
  'ex-progress'(d) { const ex = activeEx(d); ex.menu = false; openExercise(ex.name); },
  'ex-remove'(d) {
    const i = +d.ei, ex = state.active.exercises[i];
    state.active.exercises.splice(i, 1); save(); render();
    toastUndo(`« ${ex.name} » retiré`, () => { if (state.active) state.active.exercises.splice(i, 0, ex); });
  },
  'add-ex-active'() { ui.addEx = true; render(); scrollToSel('.alt-panel'); },
  async finish() {
    const a = state.active;
    const exs = a.exercises
      .map(e => ({ name: e.name, ...(e.z ? { z: e.z } : {}), sets: e.sets.filter(s => s.done).map(({ w, r, p, rpe, pr, t, u, km, kcal, it }) => ({ w, r, ...(p != null && !u ? { p } : {}), ...(rpe ? { rpe } : {}), ...(pr ? { pr: true } : {}), ...(t ? { t } : {}), ...(u ? { u } : {}), ...(km ? { km } : {}), ...(kcal ? { kcal } : {}), ...(it ? { it } : {}) })) }))
      .filter(e => e.sets.length);
    if (!exs.length) {
      if (await askConfirm('Aucune série validée. Abandonner la séance ?')) { state.active = null; stopTimer(); releaseWakeLock(); save(); render(); }
      return;
    }
    const pending = sum(a.exercises.map(e => e.sets.filter(s => !s.done).length));
    if (!await askConfirm(pending ? `Terminer la séance ? (${plural(pending, 'série')} non validée${pending > 1 ? 's' : ''} ignorée${pending > 1 ? 's' : ''})` : 'Terminer la séance ?')) return;
    let end = Date.now();
    if (a.lastAt && end - a.start > 3 * 3600e3 && end - a.lastAt > 45 * 60e3) {
      const hm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
      if (await askConfirm(`Séance oubliée ? Ta dernière série date de ${hm(a.lastAt)}.\n\nEnregistrer la fin à ${hm(a.lastAt + 3 * 60e3)} plutôt que maintenant (${fmtDur(end - a.start)}) ?`, { okText: 'Oui, finir à ' + hm(a.lastAt + 3 * 60e3), cancelText: 'Garder maintenant' })) end = a.lastAt + 3 * 60e3;
    }
    state.sessions.push({ id: a.id, programId: a.programId, name: a.name, start: a.start, end, exercises: exs, ...(a.readiness ? { ready: a.readiness } : {}) });
    state.active = null; stopTimer(); hideToast(); releaseWakeLock(); save();
    ui.summaryBadges = checkBadges();
    checkGoals();
    setTimeout(checkStreakTier, 2600);
    pushProfile(); cloudBackup(true);
    ui.tab = 'seance'; ui.summary = a.id; ui.summaryOld = false; ui.focusEi = null; ui.nextEi = null; ui.countUp = true;
    if (typeof navGo === 'function') navGo('up', () => { render(); window.scrollTo(0, 0); }); else { render(); window.scrollTo(0, 0); }
    if (typeof nyCork === 'function' && curTheme() === 'nouvelan') nyCork();
    if (ui.summaryBadges.length || exs.some(e => e.sets.some(x => x.pr))) setTimeout(confetti, 1500);
  },
  'close-summary'() {
    const back = ui.summaryOld && ui.summaryBack;
    ui.summary = null; ui.summaryOld = false; ui.summaryBack = null;
    if (back) { ui.tab = back.tab; ui.progMode = back.mode; ui.openSession = back.id; render(); requestAnimationFrame(() => document.getElementById('s-' + back.id)?.scrollIntoView({ block: 'center' })); }
    else render();
  },
  'sum-muscle'(d) {
    const M = ui.sumMus || { P: {}, X: {} }, p = M.P[d.m] || 0, x = M.X[d.m] || 0;
    toast(p ? `${d.m} : ${plural(p, 'série')}${x ? ` + ${x} en soutien` : ''} dans cette séance` : x ? `${d.m} : ${plural(x, 'série')} en soutien (il aide un autre muscle)` : `${d.m} : pas travaillé dans cette séance`, 2600);
  },
  /** Revoir le résumé d'une ancienne séance (depuis l'historique). */
  'see-summary'(d) {
    ui.summaryBack = { tab: ui.tab, mode: ui.progMode, id: d.id };
    ui.summaryBadges = []; ui.summary = d.id; ui.summaryOld = true; ui.countUp = false; ui.tab = 'seance';
    render(); window.scrollTo(0, 0);
  },
  async cancel() {
    if (!await askConfirm('Abandonner la séance en cours ? Rien ne sera enregistré.')) return;
    state.active = null; stopTimer(); releaseWakeLock(); save(); render();
  },

  /* Minuteur */
  'timer-add'(d) {
    if (!timerEnd) return;
    const now = Date.now();
    timerEnd = Math.max(now, timerEnd) + (+d.s) * 1000;
    if (timerEnd <= now) { stopTimer(); return; }
    timerFired = false;
    timerTotal = Math.max(timerTotal, Math.ceil((timerEnd - now) / 1000));
    persistTimer(); updateTimerUI();
  },
  'timer-skip'() { stopTimer(); },

  /* Poids */
  'wg-edit'() { ui.goalEdit = true; render(); },
  'wg-cancel'() { ui.goalEdit = false; render(); },
  'wg-save'() {
    const target = num($('#wg-target').value);
    if (target == null || target < 30 || target > 300) { toast('Poids cible invalide'); return; }
    const W = sortedWeights(), t = today();
    const cur = avgBetween(W, t - 6, t) ?? (W.length ? W[W.length - 1].kg : target);
    const old = state.weightGoal;
    const keepStart = old && Math.sign(old.target - old.start) === Math.sign(target - old.start);
    state.weightGoal = { target, date: $('#wg-date').value || null, start: keepStart ? old.start : Math.round(cur * 10) / 10, startDate: keepStart ? old.startDate : todayISO() };
    ui.goalEdit = false; save(); render(); toast('Objectif enregistré 🎯');
  },
  async 'wg-del'() { if (!await askConfirm('Supprimer ton objectif de poids ?')) return; state.weightGoal = null; ui.goalEdit = false; save(); render(); },
  async 'health-import'() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch (e) { /* refusé ou indisponible */ }
    if (!parseHealthWeights(text).length) text = await askPrompt('Colle ici les pesées copiées par le raccourci Santé :') || '';
    const list = parseHealthWeights(text);
    if (!list.length) { toast('Aucune pesée trouvée. Lance d\'abord le raccourci « Poids → Gym ».', 3500); return; }
    let added = 0, updated = 0;
    list.forEach(({ date, kg }) => {
      const ex = state.weights.find(w => w.date === date);
      if (ex) { if (ex.kg !== kg) { ex.kg = kg; updated++; } } else { state.weights.push({ date, kg }); added++; }
    });
    state.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
    save(); checkBadges(); render();
    toast(`🍎 ${plural(added, 'pesée')} importée${added > 1 ? 's' : ''}${updated ? ` · ${updated} mise${updated > 1 ? 's' : ''} à jour` : ''}`, 3000);
  },
  'add-weight'() {
    const kg = num($('#w-kg').value);
    if (kg == null || kg < 20 || kg > 400) { toast('Poids invalide'); return; }
    const date = $('#w-date').value || todayISO();
    state.weights = state.weights.filter(w => w.date !== date);
    state.weights.push({ date, kg: Math.round(kg * 100) / 100 });
    state.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
    save();
    const nb = checkBadges();
    render(); toast(nb.includes('wgoal') ? '🎯 Objectif de poids atteint !' : 'Pesée enregistrée');
    if (nb.length) confetti();
  },
  'w-step'(d) {
    const i = $('#w-kg'); if (!i) return;
    const v = num(i.value) || (state.weights.length ? sortedWeights().slice(-1)[0].kg : 75);
    i.value = inVal(Math.round((v + Number(d.d)) * 10) / 10); haptic();
  },
  'wk-all'() { ui.wkAll = !ui.wkAll; render(); },
  'w-all'() { ui.wAll = !ui.wAll; render(); },
  'del-weight'(d) {
    removeWithUndo(() => state.weights, v => { state.weights = v; }, w => w.date === d.date, `Pesée du ${fmtDate(d.date)} supprimée`);
  },

  /* Progrès */
  async 'theme-link-copy'() { try { await navigator.clipboard.writeText(themeLink()); toast('Lien copié : colle-le dans tes Notes'); } catch (e) { await askPrompt('Ton lien :', themeLink()); } },
  'toggle-snow'() { state.settings.snow = state.settings.snow === false; save(); applyTheme(); render(); },
  'toggle-fxsound'() { state.settings.fxSound = state.settings.fxSound === false; save(); render(); },
  'fx-preview'() { unlockAudio(); prFlash('NOUVEAU RECORD', 'Développé couché · 100 kg × 3', { from: 105, to: 110, unit: 'kg', label: '1RM estimé' }); confetti(); hapticPattern('pr'); },
  'set-mode'(d) { state.settings.mode = d.m; save(); applyTheme(); haptic(); render(); },
  'set-theme'(d) {
    const s = state.settings;
    if (SEASON_THEMES.includes(d.t) && !SEASON_THEMES.includes(s.theme || 'vert')) s.themePrev = s.theme || 'vert';
    state.settings.theme = d.t; save(); applyTheme(); haptic(); render(); },
  'sess-more'() { ui.sessShown = (ui.sessShown || 20) + 30; render(); },
  'ex-equip'(d) { setMeta(d.name, { equip: (meta(d.name).equip === d.e ? '' : d.e) }); render(); },
  'lvl-all'() { ui.lvlAll = !ui.lvlAll; render(); },
  'prog-mode'(d) { ui.progMode = d.m; ui.exDetail = null; render(); },
  'ex-muscle'(d) { ui.exMuscle = d.m || null; haptic(); render(); exFilter(); },
  'exhist-all'() { ui.exHistAll = !ui.exHistAll; render(); },
  'rm-toggle'(d, el, e) { e.preventDefault(); ui.rmOpen = !ui.rmOpen; render(); },
  'wk-chart'(d) { ui.wkChart = d.c; haptic(); render(); },
  'stuck-all'() { ui.stuckAll = !ui.stuckAll; render(); },
  'set-period'(d) { ui.period = d.p; render(); },
  'set-sex'(d) { state.profile.sex = d.s; save(); render(); if (typeof pushProfile === 'function') pushProfile(); },
  'cycle-start'(d) {
    state.settings.cycle = { start: dayN(mondayOf(todayISO())), weeks: +d.w }; save(); render();
    toast(`Cycle de ${d.w} semaines lancé 🔄`);
  },
  async 'cycle-stop'() { if (!await askConfirm('Arrêter le cycle de progression ?')) return; state.settings.cycle = null; save(); render(); },
  'toggle-goalpick'() { ui.goalPick = !ui.goalPick; render(); },
  'toggle-hist'(d) { ui.openSession = ui.openSession === d.id ? null : d.id; render(); },
  'del-session'(d) {
    removeWithUndo(() => state.sessions, v => { state.sessions = v; }, s => s.id === d.id, 'Séance supprimée');
  },
  'cal-shift'(d) {
    const [Y, M] = (ui.calMonth || todayISO().slice(0, 7)).split('-').map(Number);
    ui.calMonth = new Date(Date.UTC(Y, M - 1 + +d.d, 1)).toISOString().slice(0, 7); render();
  },
  'day-toggle'(d) {
    state.plan = state.plan || {};
    const iso = d.iso, td = todayISO();
    const rd = new Set(state.plan.restDates || []), wd = new Set(state.plan.workDates || []);
    const wasRest = projection(dayN(iso) - today() + 1).get(iso) === 'rest';
    if (wasRest) { rd.delete(iso); wd.add(iso); } else { wd.delete(iso); rd.add(iso); }
    state.plan.restDates = [...rd].filter(x => x >= td);
    state.plan.workDates = [...wd].filter(x => x >= td);
    save(); render();
    toast(wasRest ? 'Séance ajoutée ce jour-là 💪 · la suite est recalculée' : 'Repos ajouté 😴 · la suite est recalculée');
  },
  'cyc-here'(d) {
    state.plan = state.plan || {};
    state.plan.anchor = { i: +d.i, at: Date.now() };
    state.plan.restDates = []; state.plan.workDates = [];
    perWeekOf.cache = null;
    save(); render();
    const id = fullCycle()[+d.i], p = state.programs.find(x => x.id === id);
    toast(id === REST ? 'Cycle recalé : aujourd\'hui repos 😴' : `Cycle recalé : aujourd'hui ${p ? p.name : ''} ✅`, 3000);
  },
  'plan-mode'(d) {
    state.plan = state.plan || {}; state.plan.mode = d.m; perWeekOf.cache = null;
    // 1er passage en jours fixes : on répartit les séances du cycle sur la semaine (repos bien espacés)
    if (d.m === 'jours' && !Object.values(state.plan.week || {}).some(validPid)) {
      const ids = []; (fullCycle().length ? fullCycle() : state.programs.map(p => p.id)).forEach(id => { if (id !== REST && !ids.includes(id)) ids.push(id); });
      const g = Math.max(1, Math.min(7, state.settings.weeklyGoal || ids.length || 3)), pat = WEEK_PATTERNS[g], w = {};
      let k = 0; pat.forEach((x, i) => { if (x && ids.length) w[WEEK_ORDER[i]] = ids[k++ % ids.length]; });
      state.plan.week = w;
      toast('Séances réparties sur la semaine : ajuste les jours comme tu veux', 3000);
    }
    state.plan.restDates = []; state.plan.workDates = [];
    save(); render();
  },
  'cyc-add'() {
    state.plan = state.plan || {};
    const c = state.plan.cycle = fullCycle(), sc = c.filter(id => id !== REST);
    const next = state.programs.find(p => !sc.includes(p.id)) || state.programs[sc.length % state.programs.length];
    c.push(next.id); save(); render();
  },
  'cyc-fit'() {
    const ids = []; fullCycle().forEach(id => { if (id !== REST && !ids.includes(id)) ids.push(id); });
    state.plan.cycle = cycleForGoal(ids, state.settings.weeklyGoal || 4); state.plan.anchor = { i: 0, at: Date.now() };
    save(); render(); toast('Cycle ajusté : la prochaine séance repart du début');
  },
  'cyc-add-rest'() { state.plan = state.plan || {}; const c = state.plan.cycle = fullCycle(); c.push(REST); save(); render(); },
  'cyc-del'(d) { const c = state.plan.cycle = fullCycle(); c.splice(+d.i, 1); save(); render(); },
  'cyc-move'(d) {
    const c = state.plan.cycle = fullCycle(), i = +d.i, j = i + +d.d;
    if (j < 0 || j >= c.length) return;
    [c[i], c[j]] = [c[j], c[i]]; save(); render();
  },
  'cal-day'(d) {
    ui.calDay = ui.calDay === d.iso ? null : d.iso; render();
    if (ui.calDay) requestAnimationFrame(() => document.getElementById('day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  },
  'week-day'(d) {
    ui.tab = 'progres'; ui.progMode = 'seances'; ui.calMonth = d.iso.slice(0, 7); ui.calDay = d.iso;
    render(); requestAnimationFrame(() => document.getElementById('day-panel')?.scrollIntoView({ block: 'center' }));
  },
  'cal-open'(d) {
    ui.openSession = d.id; render();
    requestAnimationFrame(() => document.getElementById('s-' + d.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  },
  'open-ex'(d) { openExercise(d.name); },
  'ex-back'() { ui.exDetail = null; render(); },

  /* Réglages */
  async export() {
    state.lastExport = Date.now(); save();
    const data = JSON.parse(JSON.stringify(state));
    // jeton de connexion et secret de transfert d'identité : jamais dans un fichier qu'on peut partager
    if (data.sync) { delete data.sync.auth; delete data.sync.xfer; delete data.sync.claim; }
    const json = JSON.stringify({ app: 'gym-tracker', version: 3, exportedAt: new Date().toISOString(), data });
    const name = `gym-tracker-${todayISO()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  async reset() {
    if (!await askConfirm('Effacer TOUTES les données (programmes, séances, pesées, amis) ?')) return;
    if (!await askConfirm('Vraiment ? Cette action est irréversible.')) return;
    state = defaultState(); stopTimer(); releaseWakeLock(); save(); ui.tab = 'seance'; render();
  },
});

/** Réglages → espace occupé sur le téléphone ; les copies de secours ne sont effacées qu'à la demande. */
function storageCard() {
  const U = storageUsage(), LIMIT = 5 * 1048576, pct = Math.min(100, Math.round(U.total / LIMIT * 100));
  return `<span class="label" id="storage-sec">Espace de stockage</span>
    <div class="card storage-card">
      <div class="setting"><span>Tes données</span><b>${fmtMo(U.main)}</b></div>
      ${U.demo ? `<div class="setting"><span>Mode démo</span><b>${fmtMo(U.demo)}</b></div>` : ''}
      <div class="st-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <p class="muted" style="margin:6px 0 0;font-size:13px">${fmtMo(U.total)} utilisés sur environ 5 Mo permis par le navigateur (photos à part).${pct >= 80 ? ' <b>Presque plein : exporte tes données et efface les copies de secours inutiles.</b>' : ''}</p>
      ${U.copies.length ? `<p class="muted" style="font-size:13px;margin:10px 0 4px">Copies de secours de données illisibles (gardées au cas où) :</p>
        ${U.copies.map(c => `<div class="setting"><span>${c.at ? vWhen(c.at) : 'copie'} · ${fmtMo(c.n)}</span><button class="btn small ghost danger" data-action="storage-del" data-k="${esc(c.k)}">Effacer</button></div>`).join('')}` : ''}
    </div>`;
}
Object.assign(actions, {
  'storage-retry'() { if (save()) toast('Enregistré ✅'); else toast('Toujours impossible : exporte tes données', 3500); },
  'storage-open'() { ui.tab = 'reglages'; render(); requestAnimationFrame(() => document.getElementById('storage-sec')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); },
  async 'storage-del'(d) {
    if (!d.k || !d.k.startsWith('gymtracker:v1:corrompu:')) return;
    if (!await askConfirm('Effacer cette copie de secours ?\n\nElle contient des données qui étaient illisibles au démarrage de l\'app ; tes données actuelles ne sont pas touchées.', { okText: 'Effacer', danger: true })) return;
    try { localStorage.removeItem(d.k); } catch (e) { /* rien */ }
    if (saveFail) save();   // de la place a pu se libérer
    render();
  },
});

async function importFile(file) {
  try {
    const obj = JSON.parse(await file.text());
    const data = obj && obj.data ? obj.data : obj;
    if (!data || !Array.isArray(data.programs) || !Array.isArray(data.sessions)) throw new Error('format');
    if (!await askConfirm(`Importer ${data.programs.length} programmes, ${data.sessions.length} séances et ${(data.weights || []).length} pesées ? Les données actuelles seront remplacées.`)) return;
    // le compte de synchro reste celui de CE téléphone (sinon un nouveau compte serait créé par accident) ;
    // un import ne transfère jamais d'identité : ni secret, ni demande de récupération
    const keep = state.sync && state.sync.auth, xfer = state.sync && state.sync.xfer;
    state = hydrate(data); keepInstallTheme();
    if (state.sync) { delete state.sync.claim; delete state.sync.xfer; delete state.sync.noClaim; }
    if (keep || xfer) state.sync = { ...(state.sync || { enabled: false }), ...(keep ? { auth: keep } : {}), ...(xfer ? { xfer } : {}) };
    state.sessions.sort((a, b) => a.start - b.start);
    save(); render(); toast('Données importées');
  } catch (e) { toast('Fichier invalide'); }
}

/* =========================================================
   Événements
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const act = b.dataset.action;
  if (state.active && b.dataset.ei != null && /^ex-(move|rename|note|plates|ss|drop|rp)$/.test(act)) {
    const ex = state.active.exercises[+b.dataset.ei]; if (ex) ex.menu = false;
  }
  if (/^(tab|help|ai-open|prog-mode|close-summary|open-friend|close-friend)$/.test(act)) hideToast();
  if (/^(set-rpe|step|timer-|start|ck-go|focus-|warm-done|add-set|rest-now|tab$|finish)/.test(act)) haptic();
  const fn = actions[act];
  if (!fn) return;
  // changement d'écran : transition (l'ancienne page part pendant que la nouvelle arrive)
  const nk = typeof navKind === 'function' ? navKind(act, b.dataset) : null;
  if (nk) navGo(nk, () => fn(b.dataset, b, e)); else fn(b.dataset, b, e);
});

document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.field && state.active) {
    const ei = +d.ei, si = +d.si, ex = state.active.exercises[ei], s = ex.sets[si], f = d.field, old = s[f];
    if (/-/.test(t.value)) { t.value = t.value.replace(/-/g, ''); toast('Valeur négative impossible'); }
    s[f] = f === 'r' || f === 'kcal' ? int(t.value) : num(t.value);
    // recopie sur les séries suivantes pas encore faites, si elles étaient vides ou identiques
    if (!s.done && s[f] != null) ex.sets.forEach((x, i) => {
      if (i <= si || x.done || x.t || !(x[f] == null || x[f] === 0 || x[f] === old)) return;
      x[f] = s[f];
      const inp = document.querySelector(`input[data-field="${f}"][data-ei="${ei}"][data-si="${i}"]`);
      if (inp && inp !== t) inp.value = inVal(s[f]);
    });
    if (s.done) recomputePR(ex);
    save();
    const kd = exKind(ex.name);
    ex.sets.forEach((x, i) => { const row = document.getElementById(`set-${ei}-${i}`), c = row && row.querySelector('.set-last'); if (c) c.outerHTML = setCapHTML(ex, i, kd, row.classList.contains('next')); });
  } else if (d.profile) {
    state.profile[d.profile] = t.value.trim(); save();
  } else if (d.pfield || d.xfield) {
    const p = editedProgram(); if (!p) return;
    if (d.pfield) p.name = t.value;
    else p.exercises[+d.xi][d.xfield] = d.xfield === 'name' || d.xfield === 'reps' ? t.value : int(t.value);
    save();
  } else if (d.sfield === 'plates') {
    const list = t.value.split(/[\s;/]+/).map(num).filter(v => v != null && v > 0);
    if (list.length) { state.settings.plates = list; save(); }
  } else if (d.sfield) {
    const v = num(t.value);
    if (v != null && v >= 0) { state.settings[d.sfield] = ['defaultRest', 'weeklyGoal'].includes(d.sfield) ? Math.round(v) : v; save(); }
  }
});

document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.hist) { histDraft()[d.hist] = parseFloat(t.value) || 0; if (ui.obStep) render(); else histGate(); }
  if (d.sbool) {
    state.settings[d.sbool] = t.checked; save();
    if (d.sbool === 'keepAwake') t.checked ? requestWakeLock() : releaseWakeLock();
  }
  if (d.xbool) {
    const p = editedProgram();
    if (p) { p.exercises[+d.xi][d.xbool] = t.checked; save(); render(); }
  }
  if (d.xmeta) {
    const p = editedProgram(); if (!p) return;
    const x = p.exercises[+d.xi];
    setMeta(x.name, d.xmeta === 'compound' ? { compound: t.value === '1' } : d.xmeta === 'kind' ? { kind: t.value } : { muscle: t.value });
    if (d.xmeta === 'kind') render();
  }
  if (d.pfield || d.xfield === 'name') { if (d.xfield === 'name') render(); }
  if (t.id === 'import-file' && t.files[0]) { importFile(t.files[0]); t.value = ''; }
  if (d.wday != null) {
    state.plan.week = { ...(state.plan.week || {}) };
    if (t.value === REST) delete state.plan.week[d.wday]; else state.plan.week[d.wday] = t.value;
    perWeekOf.cache = null; save(); render();
  }
  if (d.cycleI != null) {
    state.plan.cycle[+d.cycleI] = t.value; save(); render();
  }
  if (d.pfreq != null) { const p = editedProgram(); if (p) { p.perWeek = t.value ? +t.value : null; save(); } }
});

document.addEventListener('focusin', e => {
  if (e.target.matches('.set input')) setTimeout(() => { try { e.target.select(); } catch (_) { /* rien */ } }, 0);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'w-kg') actions['add-weight']();
  if (e.key === 'Enter' && e.target.matches('.set input')) e.target.blur();
});
document.addEventListener('touchend', unlockAudio, { once: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { requestWakeLock(); updateTimerUI(); }
});

setInterval(() => {
  updateTimerUI();
  if (ui.chrono) chronoTick();
  const el = document.getElementById('elapsed');
  if (el && state.active) el.textContent = fmtElapsed(Date.now() - state.active.start);
}, 250);

/* ---------- Démarrage ---------- */
if (state.active && state.active.timerEnd) {
  timerEnd = state.active.timerEnd;
  timerTotal = state.active.timerTotal || state.settings.defaultRest;
  timerFired = timerEnd <= Date.now();
}
if (!VIEWS[ui.tab]) ui.tab = 'seance';
if (state.plan && (state.plan.days || state.plan.overrides)) {
  const d = state.plan.days || {};
  if (!state.plan.cycle) state.plan.cycle = [1, 2, 3, 4, 5, 6, 0].map(k => d[k]).filter(Boolean);
  delete state.plan.days; delete state.plan.overrides; delete state.plan.time;
  save();
}
if (state.plan && state.plan.restDays) { delete state.plan.restDays; save(); }
if (!state.badges) checkBadges(true);
setTimeout(() => { pushProfile(); syncTick(); if (syncOn() && ui.tab !== 'amis') pullFriends().then(ch => { if (ch) render(); }); }, 1500);
render();
if (state.active) requestWakeLock();

bootOk();
if (document.readyState === 'complete') swRegister(); else window.addEventListener('load', swRegister);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* rien */ });
