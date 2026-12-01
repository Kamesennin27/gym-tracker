'use strict';

/* =========================================================
   Gym Tracker — PWA hors ligne (musculation + poids de corps)
   Toutes les données restent sur le téléphone (localStorage).
   ========================================================= */

const APP_VERSION = '0.1.0';
const KEY = 'gymtracker:v1';

/* ---------- Utilitaires ---------- */
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const int = v => { const n = num(v); return n == null ? null : Math.round(n); };
const norm = s => String(s || '').trim().toLowerCase();
const fmt = n => n == null ? '–' : (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const fmt1 = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inVal = n => n == null ? '' : String(n).replace('.', ',');
const isoOf = ts => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const todayISO = () => isoOf(Date.now());
const dayN = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const isoFromDayN = n => new Date(n * 864e5).toISOString().slice(0, 10);
const mondayOf = iso => { const n = dayN(iso); const dow = (new Date(n * 864e5).getUTCDay() + 6) % 7; return isoFromDayN(n - dow); };
const fmtDate = (v, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(typeof v === 'string' ? v + 'T12:00:00' : v).toLocaleDateString('fr-FR', opts);
const fmtDur = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const fmtClock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const daysAgo = ts => { const d = dayN(todayISO()) - dayN(isoOf(ts)); return d <= 0 ? "aujourd'hui" : d === 1 ? 'hier' : `il y a ${d} j`; };
const setStr = s => s.w ? `${fmt(s.w)}×${s.r ?? '?'}` : `${s.r ?? '?'} reps`;
const setsStr = sets => sets.map(setStr).join(' · ');

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Données ---------- */
const defaultState = () => ({
  programs: [],   // {id, name, exercises:[{id, name, sets, reps, rest}]}
  sessions: [],   // {id, programId, name, start, end, exercises:[{name, sets:[{w, r}]}]}
  active: null,   // séance en cours
  weights: [],    // {date:'AAAA-MM-JJ', kg}
  settings: { defaultRest: 120, increment: 2.5, keepAwake: true },
});

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) return { ...defaultState(), ...s, settings: { ...defaultState().settings, ...(s.settings || {}) } };
  } catch (e) { /* données corrompues : on repart de zéro */ }
  return defaultState();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast('⚠️ Erreur de sauvegarde'); }
}

let state = load();
const ui = {
  tab: state.active ? 'seance' : (safeGet(KEY + ':tab') || 'seance'),
  editing: null,
  openSession: null,
};
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

const TEMPLATE = [
  { name: 'Push', ex: [['Développé couché', 4, 8, 150], ['Développé militaire', 3, 8, 120], ['Développé incliné haltères', 3, 10, 90], ['Élévations latérales', 3, 12, 60], ['Extension triceps poulie', 3, 12, 60]] },
  { name: 'Pull', ex: [['Tractions', 4, 8, 150], ['Rowing barre', 3, 8, 120], ['Tirage horizontal', 3, 10, 90], ['Face pull', 3, 15, 60], ['Curl biceps', 3, 12, 60]] },
  { name: 'Jambes', ex: [['Squat', 4, 6, 180], ['Soulevé de terre roumain', 3, 8, 150], ['Presse à cuisses', 3, 10, 120], ['Leg curl', 3, 12, 60], ['Mollets debout', 4, 12, 60]] },
];

/* ---------- Logique musculation ---------- */
function lastPerf(name) {
  const n = norm(name);
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const s = state.sessions[i];
    const ex = s.exercises.find(e => norm(e.name) === n);
    if (ex && ex.sets.length) return { date: s.start, sets: ex.sets };
  }
  return null;
}

function lastSessionOf(programId) {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].programId === programId) return state.sessions[i];
  return null;
}

function makeActiveEx(px) {
  const last = lastPerf(px.name);
  const n = px.sets || (last && last.sets.length) || 3;
  const sets = Array.from({ length: n }, (_, i) => {
    const ls = last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null;
    return { w: ls ? ls.w : null, r: ls ? ls.r : (px.reps || null), done: false };
  });
  return { name: px.name, targetSets: px.sets || null, targetReps: px.reps || null, rest: px.rest || null, last, sets, suggApplied: false };
}

/** Si toutes les reps cibles ont été faites la dernière fois → proposer +incrément. */
function suggestion(ex) {
  const last = ex.last;
  if (!last || !ex.targetReps) return null;
  if (last.sets.length < (ex.targetSets || 1)) return null;
  if (!last.sets.every(s => (s.r || 0) >= ex.targetReps)) return null;
  const maxW = Math.max(...last.sets.map(s => s.w || 0));
  if (!maxW) return null;
  return Math.round((maxW + state.settings.increment) * 100) / 100;
}

function startSession(programId) {
  const p = state.programs.find(x => x.id === programId);
  state.active = {
    id: uid(), programId: p ? p.id : null, name: p ? p.name : 'Séance libre',
    start: Date.now(), exercises: (p ? p.exercises : []).map(makeActiveEx),
  };
  save();
  requestWakeLock();
  render();
  window.scrollTo(0, 0);
}

/* ---------- Minuteur de repos ---------- */
let timerEnd = 0, timerTotal = 0, timerFired = true;
let actx = null;

function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* pas d'audio */ }
}
function beep() {
  if (!actx) return;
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
function persistTimer() {
  if (state.active) { state.active.timerEnd = timerEnd; state.active.timerTotal = timerTotal; save(); }
}
function startTimer(sec) {
  unlockAudio();
  timerTotal = sec; timerEnd = Date.now() + sec * 1000; timerFired = false;
  persistTimer(); updateTimerUI();
}
function stopTimer() { timerEnd = 0; timerFired = true; persistTimer(); updateTimerUI(); }

function updateTimerUI() {
  const el = $('#timer'), now = Date.now();
  if (!timerEnd || now - timerEnd > 5000) {
    el.classList.add('hidden'); el.classList.remove('over');
    document.body.classList.remove('has-timer');
    return;
  }
  el.classList.remove('hidden');
  document.body.classList.add('has-timer');
  const rem = Math.max(0, Math.ceil((timerEnd - now) / 1000));
  if (rem === 0) {
    el.classList.add('over');
    $('#timer-time').textContent = "C'est reparti !";
    $('#timer-fill').style.width = '0%';
    if (!timerFired) { timerFired = true; beep(); if (navigator.vibrate) navigator.vibrate([250, 100, 250]); }
  } else {
    el.classList.remove('over');
    $('#timer-time').textContent = fmtClock(rem);
    $('#timer-fill').style.width = Math.min(100, 100 * (timerEnd - now) / (timerTotal * 1000)) + '%';
  }
}

/* ---------- Écran allumé pendant la séance ---------- */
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
   Vues
   ========================================================= */
const TITLES = { seance: 'Séance', programmes: 'Programmes', poids: 'Poids', historique: 'Historique', reglages: 'Réglages' };

function render() {
  $('#title').textContent = state.active && ui.tab === 'seance' ? 'Séance en cours' : TITLES[ui.tab];
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === ui.tab));
  $('#view').innerHTML = VIEWS[ui.tab]();
  updateTimerUI();
}

const VIEWS = {
  seance: () => state.active ? viewSeanceActive() : viewSeanceIdle(),
  programmes: viewProgrammes,
  poids: viewPoids,
  historique: viewHistorique,
  reglages: viewReglages,
};

/* ---------- Séance : accueil ---------- */
function viewSeanceIdle() {
  let h = '';
  if (!state.programs.length) {
    h += `<div class="card empty"><p>Aucun programme pour l'instant.</p>
      <button class="btn primary big" data-action="seed">Créer Push / Pull / Jambes</button>
      <button class="btn big" data-action="new-program">Créer mon programme</button></div>`;
  } else {
    // Programme suggéré : celui qui suit le dernier programme fait
    const lastS = state.sessions[state.sessions.length - 1];
    const lastIdx = lastS ? state.programs.findIndex(p => p.id === lastS.programId) : -1;
    const nextIdx = lastIdx >= 0 ? (lastIdx + 1) % state.programs.length : 0;
    h += '<span class="label">Commencer une séance</span>';
    h += state.programs.map((p, i) => {
      const last = lastSessionOf(p.id);
      return `<button class="btn prog${i === nextIdx ? ' primary' : ''}" data-action="start" data-id="${p.id}">
        <span class="prog-name">${esc(p.name)}</span>
        <span class="muted">${p.exercises.length} exercice${p.exercises.length > 1 ? 's' : ''} · ${last ? 'dernière : ' + daysAgo(last.start) : 'jamais faite'}</span>
      </button>`;
    }).join('');
  }
  h += `<button class="btn ghost" data-action="start-free">Séance libre</button>`;
  const s = state.sessions[state.sessions.length - 1];
  if (s) h += `<span class="label">Dernière séance</span>${sessionCard(s, true)}`;
  return h;
}

/* ---------- Séance : en cours ---------- */
function viewSeanceActive() {
  const a = state.active;
  const rest0 = state.settings.defaultRest;
  let h = `<div class="session-head">
      <div><div class="session-name">${esc(a.name)}</div><div class="muted">⏱ <span id="elapsed">${fmtDur(Date.now() - a.start)}</span></div></div>
      <button class="btn primary" data-action="finish">Terminer</button>
    </div>`;

  a.exercises.forEach((ex, ei) => {
    const sugg = !ex.suggApplied && suggestion(ex);
    h += `<section class="card ex">
      <div class="ex-head"><h2>${esc(ex.name)}</h2>${ex.targetReps ? `<span class="pill">${ex.targetSets || ex.sets.length} × ${ex.targetReps}</span>` : ''}</div>
      <div class="last">${ex.last ? `Dernière fois (${fmtDate(ex.last.date, { day: 'numeric', month: 'short' })}) : <b>${setsStr(ex.last.sets)}</b>` : 'Première fois sur cet exercice'}</div>
      ${sugg ? `<button class="hint" data-action="apply-sugg" data-ei="${ei}" data-w="${sugg}">💡 Toutes les reps faites la dernière fois → passer à <b>${fmt(sugg)} kg</b> ?</button>` : ''}
      <div class="sets">${ex.sets.map((s, si) => `
        <div class="set${s.done ? ' done' : ''}">
          <span class="sn">${si + 1}</span>
          <label class="fld"><input data-field="w" data-ei="${ei}" data-si="${si}" inputmode="decimal" enterkeyhint="next" value="${inVal(s.w)}" placeholder="0"><span>kg</span></label>
          <label class="fld"><input data-field="r" data-ei="${ei}" data-si="${si}" inputmode="numeric" enterkeyhint="done" value="${inVal(s.r)}" placeholder="0"><span>reps</span></label>
          <button class="check" data-action="toggle-set" data-ei="${ei}" data-si="${si}" aria-label="Valider la série">✓</button>
        </div>`).join('')}
      </div>
      <div class="row">
        <button class="btn small" data-action="add-set" data-ei="${ei}">+ Série</button>
        <button class="btn small ghost" data-action="del-set" data-ei="${ei}">− Série</button>
        <button class="btn small ghost" data-action="rest-now" data-ei="${ei}">⏱ Repos ${fmtClock(ex.rest || rest0)}</button>
      </div>
    </section>`;
  });

  h += `<button class="btn big" data-action="add-ex-active">+ Ajouter un exercice</button>
        <button class="btn ghost danger" data-action="cancel">Abandonner la séance</button>`;
  return h;
}

/* ---------- Programmes ---------- */
function viewProgrammes() {
  if (ui.editing) {
    const p = state.programs.find(x => x.id === ui.editing);
    if (p) return viewEditor(p);
    ui.editing = null;
  }
  let h = state.programs.map(p => `
    <div class="card">
      <div class="ex-head"><h2>${esc(p.name)}</h2><button class="btn small" data-action="edit-program" data-id="${p.id}">Modifier</button></div>
      <div class="muted" style="margin-top:6px">${p.exercises.map(e => `${esc(e.name)}${e.sets && e.reps ? ` <span style="opacity:.7">${e.sets}×${e.reps}</span>` : ''}`).join(' · ') || 'Aucun exercice'}</div>
    </div>`).join('');
  if (!state.programs.length) {
    h += `<div class="card empty"><p>Aucun programme.</p><button class="btn primary big" data-action="seed">Créer Push / Pull / Jambes</button></div>`;
  }
  h += `<button class="btn big" data-action="new-program">+ Nouveau programme</button>`;
  return h;
}

function allExerciseNames() {
  const set = new Map();
  state.programs.forEach(p => p.exercises.forEach(e => e.name.trim() && set.set(norm(e.name), e.name.trim())));
  state.sessions.forEach(s => s.exercises.forEach(e => set.set(norm(e.name), e.name.trim())));
  return [...set.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}

function viewEditor(p) {
  return `
    <span class="label">Nom du programme</span>
    <input class="txt big" data-pfield="name" value="${esc(p.name)}" placeholder="ex. Push">
    <span class="label">Exercices</span>
    ${p.exercises.map((x, xi) => `
      <div class="card">
        <input class="txt" data-xfield="name" data-xi="${xi}" value="${esc(x.name)}" placeholder="Nom de l'exercice" list="ex-names">
        <div class="grid3">
          <label>Séries<input data-xfield="sets" data-xi="${xi}" inputmode="numeric" value="${x.sets ?? ''}"></label>
          <label>Reps cible<input data-xfield="reps" data-xi="${xi}" inputmode="numeric" value="${x.reps ?? ''}"></label>
          <label>Repos (s)<input data-xfield="rest" data-xi="${xi}" inputmode="numeric" value="${x.rest ?? ''}" placeholder="${state.settings.defaultRest}"></label>
        </div>
        <div class="row">
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="-1" ${xi === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="1" ${xi === p.exercises.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn small ghost danger" data-action="del-ex" data-xi="${xi}">Supprimer</button>
        </div>
      </div>`).join('')}
    <datalist id="ex-names">${allExerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <button class="btn big" data-action="add-ex">+ Ajouter un exercice</button>
    <button class="btn primary big" data-action="done-edit">Terminé</button>
    <button class="btn ghost danger" data-action="del-program">Supprimer le programme</button>`;
}

/* ---------- Poids de corps ---------- */
function sortedWeights() { return [...state.weights].sort((a, b) => (a.date < b.date ? -1 : 1)); }

function avgBetween(W, from, to) {
  const xs = W.filter(w => { const n = dayN(w.date); return n >= from && n <= to; }).map(w => w.kg);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

function deltaHtml(d, suffix) {
  if (d == null) return `<div class="muted" style="font-size:14px">${suffix} : –</div>`;
  const cls = d > 0.05 ? 'up' : d < -0.05 ? 'down' : 'muted';
  return `<div class="${cls}" style="font-size:14px">${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt1(Math.abs(d))} kg ${suffix}</div>`;
}

function viewPoids() {
  const W = sortedWeights();
  const t = dayN(todayISO());
  const a7 = avgBetween(W, t - 6, t), p7 = avgBetween(W, t - 13, t - 7);
  const last = W[W.length - 1];

  let h = `<div class="card">
      <div class="weigh">
        <input type="date" id="w-date" value="${todayISO()}" max="${todayISO()}" aria-label="Date">
        <label class="fld"><input id="w-kg" inputmode="decimal" enterkeyhint="done" placeholder="${last ? inVal(last.kg) : '75,0'}" aria-label="Poids"><span>kg</span></label>
      </div>
      <button class="btn primary big" data-action="add-weight" style="margin:0">Enregistrer la pesée</button>
    </div>
    <div class="stats">
      <div class="stat"><div class="muted">Moyenne 7 jours</div><div class="big-num">${a7 != null ? fmt1(a7) : '–'}</div>${deltaHtml(a7 != null && p7 != null ? a7 - p7 : null, 'vs 7 j préc.')}</div>
      <div class="stat"><div class="muted">Dernière pesée</div><div class="big-num">${last ? fmt1(last.kg) : '–'}</div><div class="muted" style="font-size:14px">${last ? fmtDate(last.date) : 'aucune'}</div></div>
    </div>`;

  h += weightChart(W);

  // Moyennes hebdomadaires (lundi → dimanche)
  const weeks = new Map();
  W.forEach(w => { const k = mondayOf(w.date); (weeks.get(k) || weeks.set(k, []).get(k)).push(w.kg); });
  const wk = [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 9)
    .map(([k, xs]) => ({ k, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length }));
  if (wk.length) {
    h += `<span class="label">Moyennes hebdomadaires</span><div class="card">` +
      wk.slice(0, 8).map((w, i) => {
        const prev = wk[i + 1];
        return `<div class="list-row"><div>Sem. du ${fmtDate(w.k, { day: 'numeric', month: 'short' })}<div class="muted" style="font-size:13px">${w.n} pesée${w.n > 1 ? 's' : ''}</div></div>
          <div style="text-align:right"><b>${fmt1(w.avg)} kg</b>${prev ? deltaHtml(w.avg - prev.avg, '') : ''}</div></div>`;
      }).join('') + `</div>`;
  }

  if (W.length) {
    h += `<span class="label">Pesées</span><div class="card">` +
      W.slice(-30).reverse().map(w => `<div class="list-row"><span>${fmtDate(w.date)}</span><span><b>${fmt1(w.kg)} kg</b>
        <button class="x-btn" data-action="del-weight" data-date="${w.date}" aria-label="Supprimer">×</button></span></div>`).join('') + `</div>`;
  }
  return h;
}

function weightChart(W) {
  const t = dayN(todayISO());
  const pts = W.filter(w => dayN(w.date) > t - 90);
  if (pts.length < 2) return `<div class="card muted" style="text-align:center">Le graphique apparaîtra après 2 pesées.</div>`;
  const xs = pts.map(p => dayN(p.date)), ys = pts.map(p => p.kg);
  const avgs = pts.map(p => avgBetween(W, dayN(p.date) - 6, dayN(p.date)));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys, ...avgs), y1 = Math.max(...ys, ...avgs);
  const pad = Math.max(0.4, (y1 - y0) * 0.12); y0 -= pad; y1 += pad;
  const Wd = 340, H = 170, L = 34, R = 8, T = 10, B = 22;
  const X = x => L + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (Wd - L - R);
  const Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const grid = [0, 0.5, 1].map(f => { const v = y0 + f * (y1 - y0); const y = Y(v).toFixed(1);
    return `<line class="grid" x1="${L}" x2="${Wd - R}" y1="${y}" y2="${y}"/><text x="${L - 4}" y="${+y + 3}" text-anchor="end">${fmt1(v)}</text>`; }).join('');
  const dots = pts.map((p, i) => `<circle class="dot" cx="${X(xs[i]).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="2.6"/>`).join('');
  const line = avgs.map((v, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const dl = d => fmtDate(isoFromDayN(d), { day: 'numeric', month: 'short' });
  return `<div class="card"><svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Évolution du poids">
      ${grid}${dots}<path class="avg" d="${line}"/>
      <text x="${L}" y="${H - 5}">${dl(x0)}</text><text x="${Wd - R}" y="${H - 5}" text-anchor="end">${dl(x1)}</text>
    </svg>
    <div class="legend"><span><span class="lg-dot"></span>pesées</span><span><span class="lg-line"></span>moyenne 7 jours</span></div></div>`;
}

/* ---------- Historique ---------- */
function sessionCard(s, compact) {
  const nSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);
  const vol = s.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + (x.w || 0) * (x.r || 0), 0), 0);
  const open = compact || ui.openSession === s.id;
  return `<div class="card">
    <button class="hist-head" ${compact ? '' : `data-action="toggle-hist" data-id="${s.id}"`}>
      <div><b>${esc(s.name)}</b><div class="muted">${fmtDate(s.start)} · ${fmtDur(s.end - s.start)} · ${nSets} séries${vol ? ` · ${fmt(Math.round(vol))} kg` : ''}</div></div>
      ${compact ? '' : `<span class="muted">${open ? '▴' : '▾'}</span>`}
    </button>
    ${open ? `<div class="hist-body">${s.exercises.map(e => `<div class="hist-ex"><div>${esc(e.name)}</div><div class="muted">${setsStr(e.sets)}</div></div>`).join('')}
      ${compact ? '' : `<button class="btn small ghost danger" data-action="del-session" data-id="${s.id}">Supprimer cette séance</button>`}</div>` : ''}
  </div>`;
}

function viewHistorique() {
  if (!state.sessions.length) return `<div class="card empty"><p>Aucune séance enregistrée pour l'instant.</p></div>`;
  const t = dayN(todayISO());
  const n7 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 7).length;
  const n30 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 30).length;
  return `<div class="stats">
      <div class="stat"><div class="muted">7 derniers jours</div><div class="big-num">${n7}</div><div class="muted" style="font-size:14px">séance${n7 > 1 ? 's' : ''}</div></div>
      <div class="stat"><div class="muted">30 derniers jours</div><div class="big-num">${n30}</div><div class="muted" style="font-size:14px">séance${n30 > 1 ? 's' : ''}</div></div>
    </div>` + [...state.sessions].reverse().map(s => sessionCard(s, false)).join('');
}

/* ---------- Réglages ---------- */
function viewReglages() {
  const st = state.settings;
  return `<div class="card">
      <div class="setting"><span>Repos par défaut (s)</span><input data-sfield="defaultRest" inputmode="numeric" value="${st.defaultRest}"></div>
      <div class="setting"><span>Incrément de charge (kg)</span><input data-sfield="increment" inputmode="decimal" value="${inVal(st.increment)}"></div>
      <div class="setting"><span>Garder l'écran allumé en séance</span><input type="checkbox" data-sbool="keepAwake" ${st.keepAwake ? 'checked' : ''}></div>
    </div>
    <span class="label">Sauvegarde</span>
    <div class="card">
      <p class="muted" style="margin-top:0">Les données sont stockées uniquement sur ce téléphone. Exporte-les de temps en temps (Fichiers, iCloud Drive…).</p>
      <button class="btn primary" data-action="export">Exporter mes données</button>
      <label class="btn file-btn">Importer une sauvegarde<input type="file" id="import-file" accept="application/json,.json"></label>
    </div>
    <span class="label">Zone dangereuse</span>
    <button class="btn ghost danger" data-action="reset">Tout effacer</button>
    <p class="muted" style="text-align:center">Gym Tracker v${APP_VERSION} · ${state.sessions.length} séances · ${state.weights.length} pesées</p>`;
}

/* =========================================================
   Actions
   ========================================================= */
const activeEx = d => state.active.exercises[+d.ei];
const editedProgram = () => state.programs.find(x => x.id === ui.editing);

const actions = {
  tab(d) {
    ui.tab = d.tab;
    if (d.tab !== 'programmes') ui.editing = null;
    try { if (d.tab !== 'reglages') localStorage.setItem(KEY + ':tab', d.tab); } catch (e) { /* rien */ }
    render(); window.scrollTo(0, 0);
  },

  /* Programmes */
  seed() {
    TEMPLATE.forEach(t => state.programs.push({
      id: uid(), name: t.name,
      exercises: t.ex.map(([name, sets, reps, rest]) => ({ id: uid(), name, sets, reps, rest })),
    }));
    save(); render(); toast('Programmes créés — modifie-les à ta guise');
  },
  'new-program'() {
    const p = { id: uid(), name: '', exercises: [{ id: uid(), name: '', sets: 3, reps: 10, rest: null }] };
    state.programs.push(p); save();
    ui.tab = 'programmes'; ui.editing = p.id; render();
    setTimeout(() => $('[data-pfield="name"]')?.focus(), 50);
  },
  'edit-program'(d) { ui.editing = d.id; render(); window.scrollTo(0, 0); },
  'add-ex'() {
    const p = editedProgram(); if (!p) return;
    p.exercises.push({ id: uid(), name: '', sets: 3, reps: 10, rest: null }); save(); render();
    const inputs = document.querySelectorAll('[data-xfield="name"]');
    inputs[inputs.length - 1]?.focus();
  },
  'del-ex'(d) {
    const p = editedProgram(); if (!p) return;
    const x = p.exercises[+d.xi];
    if (x.name && !confirm(`Retirer « ${x.name} » du programme ?`)) return;
    p.exercises.splice(+d.xi, 1); save(); render();
  },
  'move-ex'(d) {
    const p = editedProgram(); if (!p) return;
    const i = +d.xi, j = i + +d.dir;
    if (j < 0 || j >= p.exercises.length) return;
    [p.exercises[i], p.exercises[j]] = [p.exercises[j], p.exercises[i]]; save(); render();
  },
  'done-edit'() {
    const p = editedProgram();
    if (p) {
      p.name = p.name.trim() || 'Sans nom';
      p.exercises = p.exercises.filter(x => x.name.trim()).map(x => ({ ...x, name: x.name.trim() }));
      save();
    }
    ui.editing = null; render(); window.scrollTo(0, 0);
  },
  'del-program'() {
    const p = editedProgram(); if (!p) return;
    if (!confirm(`Supprimer le programme « ${p.name || 'Sans nom'} » ? L'historique des séances est conservé.`)) return;
    state.programs = state.programs.filter(x => x.id !== p.id); ui.editing = null; save(); render();
  },

  /* Séance */
  start(d) { startSession(d.id); },
  'start-free'() { startSession(null); },
  'toggle-set'(d) {
    const ex = activeEx(d), s = ex.sets[+d.si];
    if (!s.done && s.r == null) { toast('Indique le nombre de répétitions'); return; }
    s.done = !s.done; save();
    if (s.done) startTimer(ex.rest || state.settings.defaultRest);
    render();
  },
  'add-set'(d) {
    const ex = activeEx(d), prev = ex.sets[ex.sets.length - 1];
    ex.sets.push({ w: prev ? prev.w : null, r: prev ? prev.r : ex.targetReps, done: false }); save(); render();
  },
  'del-set'(d) {
    const ex = activeEx(d); if (!ex.sets.length) return;
    if (ex.sets[ex.sets.length - 1].done && !confirm('Supprimer cette série validée ?')) return;
    ex.sets.pop(); save(); render();
  },
  'rest-now'(d) { startTimer(activeEx(d).rest || state.settings.defaultRest); },
  'apply-sugg'(d) {
    const ex = activeEx(d), w = num(d.w);
    ex.sets.forEach(s => { if (!s.done) s.w = w; });
    ex.suggApplied = true; save(); render(); toast(`Charge passée à ${fmt(w)} kg`);
  },
  'add-ex-active'() {
    const name = (prompt("Nom de l'exercice") || '').trim();
    if (!name) return;
    state.active.exercises.push(makeActiveEx({ name, sets: null, reps: null, rest: null }));
    save(); render();
    window.scrollTo(0, document.body.scrollHeight);
  },
  finish() {
    const a = state.active;
    const exs = a.exercises
      .map(e => ({ name: e.name, sets: e.sets.filter(s => s.done).map(({ w, r }) => ({ w, r })) }))
      .filter(e => e.sets.length);
    if (!exs.length) {
      if (confirm('Aucune série validée. Abandonner la séance ?')) { state.active = null; stopTimer(); releaseWakeLock(); save(); render(); }
      return;
    }
    const pending = a.exercises.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
    if (!confirm(pending ? `Terminer la séance ? (${pending} série${pending > 1 ? 's' : ''} non validée${pending > 1 ? 's' : ''} ne ser${pending > 1 ? 'ont' : 'a'} pas enregistrée${pending > 1 ? 's' : ''})` : 'Terminer la séance ?')) return;
    state.sessions.push({ id: a.id, programId: a.programId, name: a.name, start: a.start, end: Date.now(), exercises: exs });
    state.active = null; stopTimer(); releaseWakeLock(); save();
    ui.tab = 'historique'; ui.openSession = a.id; render(); window.scrollTo(0, 0);
    toast('Séance enregistrée 💪');
  },
  cancel() {
    if (!confirm('Abandonner la séance en cours ? Rien ne sera enregistré.')) return;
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
  'add-weight'() {
    const kg = num($('#w-kg').value);
    if (kg == null || kg < 20 || kg > 400) { toast('Poids invalide'); return; }
    const date = $('#w-date').value || todayISO();
    state.weights = state.weights.filter(w => w.date !== date);
    state.weights.push({ date, kg: Math.round(kg * 100) / 100 });
    state.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
    save(); render(); toast('Pesée enregistrée');
  },
  'del-weight'(d) {
    if (!confirm(`Supprimer la pesée du ${fmtDate(d.date)} ?`)) return;
    state.weights = state.weights.filter(w => w.date !== d.date); save(); render();
  },

  /* Historique */
  'toggle-hist'(d) { ui.openSession = ui.openSession === d.id ? null : d.id; render(); },
  'del-session'(d) {
    if (!confirm('Supprimer définitivement cette séance ?')) return;
    state.sessions = state.sessions.filter(s => s.id !== d.id); save(); render();
  },

  /* Réglages */
  async export() {
    const json = JSON.stringify({ app: 'gym-tracker', version: 1, exportedAt: new Date().toISOString(), data: state });
    const name = `gym-tracker-${todayISO()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  reset() {
    if (!confirm('Effacer TOUTES les données (programmes, séances, pesées) ?')) return;
    if (!confirm('Vraiment ? Cette action est irréversible.')) return;
    state = defaultState(); stopTimer(); releaseWakeLock(); save(); ui.tab = 'seance'; render();
  },
};

async function importFile(file) {
  try {
    const obj = JSON.parse(await file.text());
    const data = obj && obj.data ? obj.data : obj;
    if (!data || !Array.isArray(data.programs) || !Array.isArray(data.sessions)) throw new Error('format');
    if (!confirm(`Importer ${data.programs.length} programmes, ${data.sessions.length} séances et ${(data.weights || []).length} pesées ? Les données actuelles seront remplacées.`)) return;
    state = { ...defaultState(), ...data, settings: { ...defaultState().settings, ...(data.settings || {}) } };
    state.sessions.sort((a, b) => a.start - b.start);
    save(); render(); toast('Données importées');
  } catch (e) { toast("Fichier invalide"); }
}

/* =========================================================
   Événements
   ========================================================= */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.action];
  if (fn) fn(b.dataset, b);
});

document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.field && state.active) {
    const s = state.active.exercises[+d.ei].sets[+d.si];
    s[d.field] = d.field === 'r' ? int(t.value) : num(t.value);
    save();
  } else if (d.pfield || d.xfield) {
    const p = editedProgram(); if (!p) return;
    if (d.pfield) p.name = t.value;
    else p.exercises[+d.xi][d.xfield] = d.xfield === 'name' ? t.value : int(t.value);
    save();
  } else if (d.sfield) {
    const v = num(t.value);
    if (v != null && v > 0) { state.settings[d.sfield] = d.sfield === 'defaultRest' ? Math.round(v) : v; save(); }
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.sbool) {
    state.settings[t.dataset.sbool] = t.checked; save();
    if (t.dataset.sbool === 'keepAwake') t.checked ? requestWakeLock() : releaseWakeLock();
  }
  if (t.id === 'import-file' && t.files[0]) { importFile(t.files[0]); t.value = ''; }
});

// Sélectionne le contenu d'un champ de série au toucher : on tape directement la nouvelle valeur
document.addEventListener('focusin', e => {
  if (e.target.matches('.set input')) setTimeout(() => { try { e.target.select(); } catch (_) { /* rien */ } }, 0);
});

// Valider le poids avec la touche « OK » du clavier
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'w-kg') actions['add-weight']();
  if (e.key === 'Enter' && e.target.matches('.set input')) e.target.blur();
});

// Débloque l'audio au premier toucher (exigence iOS)
document.addEventListener('touchend', unlockAudio, { once: true });

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { requestWakeLock(); updateTimerUI(); }
});

setInterval(() => {
  updateTimerUI();
  const el = document.getElementById('elapsed');
  if (el && state.active) el.textContent = fmtDur(Date.now() - state.active.start);
}, 250);

/* ---------- Démarrage ---------- */
if (state.active && state.active.timerEnd) {
  timerEnd = state.active.timerEnd;
  timerTotal = state.active.timerTotal || state.settings.defaultRest;
  timerFired = timerEnd <= Date.now();
}
if (!VIEWS[ui.tab]) ui.tab = 'seance';
render();
if (state.active) requestWakeLock();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* hors HTTPS */ }));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* rien */ });
