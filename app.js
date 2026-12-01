'use strict';

/* =========================================================
   Gym Tracker — PWA hors ligne (musculation + poids de corps)
   Toutes les données restent sur le téléphone (localStorage).
   ========================================================= */

const APP_VERSION = '0.2.0';
const KEY = 'gymtracker:v1';

/* ---------- Utilitaires ---------- */
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const int = v => { const n = num(v); return n == null ? null : Math.round(n); };
const norm = s => String(s || '').trim().toLowerCase();
const round = (n, step) => Math.round(n / step) * step;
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
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** 1RM estimé (formule d'Epley). */
const e1rm = s => (!s || !s.w || !s.r) ? 0 : s.r === 1 ? s.w : s.w * (1 + Math.min(s.r, 15) / 30);
const setStr = s => (s.w ? `${fmt(s.w)}×${s.r ?? '?'}` : `${s.r ?? '?'} reps`) + (s.pr ? ' 🏆' : '');
const setsStr = sets => sets.map(setStr).join(' · ');
const volumeOf = sets => sets.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);

/** « 8 », « 8-12 », 10 → {min, max} */
function parseReps(v) {
  if (v == null || v === '') return null;
  const m = String(v).match(/(\d+)\s*(?:[-–à]\s*(\d+))?/);
  if (!m) return null;
  const a = +m[1], b = m[2] ? +m[2] : a;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}
const repsLabel = rr => !rr ? '' : rr.min === rr.max ? `${rr.min}` : `${rr.min}–${rr.max}`;

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Données ---------- */
const defaultSettings = () => ({
  defaultRest: 120, increment: 2.5, keepAwake: true,
  bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], weeklyGoal: 4,
});
const defaultState = () => ({
  programs: [],   // {id, name, exercises:[{id, name, sets, reps:'8-12', rest, superset}]}
  sessions: [],   // {id, programId, name, start, end, exercises:[{name, sets:[{w, r, pr}]}]}
  active: null,   // séance en cours
  weights: [],    // {date:'AAAA-MM-JJ', kg}
  exMeta: {},     // nom normalisé → {note, plates}
  settings: defaultSettings(),
});

function hydrate(s) {
  return { ...defaultState(), ...s, exMeta: s.exMeta || {}, settings: { ...defaultSettings(), ...(s.settings || {}) } };
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return hydrate(s); }
  catch (e) { /* données corrompues : on repart de zéro */ }
  return defaultState();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast('⚠️ Erreur de sauvegarde'); }
}
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

let state = load();
const ui = {
  tab: state.active ? 'seance' : (safeGet(KEY + ':tab') || 'seance'),
  editing: null,
  openSession: null,
  histMode: 'seances',
  exDetail: null,
  calMonth: null,
  summary: null,
};

const TEMPLATE = [
  { name: 'Push', ex: [['Développé couché', 4, '6-8', 180], ['Développé militaire', 3, '8-10', 150], ['Développé incliné haltères', 3, '8-12', 120], ['Élévations latérales', 3, '12-15', 60, true], ['Extension triceps poulie', 3, '10-12', 60]] },
  { name: 'Pull', ex: [['Tractions', 4, '6-10', 150], ['Rowing barre', 3, '8-10', 120], ['Tirage horizontal', 3, '10-12', 90], ['Face pull', 3, '12-15', 60, true], ['Curl biceps', 3, '10-12', 60]] },
  { name: 'Jambes', ex: [['Squat', 4, '5-8', 180], ['Soulevé de terre roumain', 3, '8-10', 150], ['Presse à cuisses', 3, '10-12', 120], ['Leg curl', 3, '10-12', 60, true], ['Mollets debout', 4, '12-15', 60]] },
];

/* ---------- Métadonnées d'exercice (notes, disques) ---------- */
const BARBELL_RE = /barre|couché|squat|soulev|militaire|deadlift|bench|hip thrust|front|overhead/i;
function meta(name) { return state.exMeta[norm(name)] || {}; }
function setMeta(name, patch) { const k = norm(name); state.exMeta[k] = { ...(state.exMeta[k] || {}), ...patch }; save(); }
function usesPlates(name) { const m = meta(name); return m.plates != null ? m.plates : BARBELL_RE.test(name) && !/halt[eè]re/i.test(name); }

/* ---------- Calculs musculation ---------- */
function exHistory(name) {
  const n = norm(name), out = [];
  state.sessions.forEach(s => {
    const e = s.exercises.find(x => norm(x.name) === n);
    if (e && e.sets.length) out.push({
      id: s.id, date: s.start, sets: e.sets,
      best: Math.max(...e.sets.map(e1rm)), top: Math.max(...e.sets.map(x => x.w || 0)),
      maxReps: Math.max(...e.sets.map(x => x.r || 0)), vol: volumeOf(e.sets),
    });
  });
  return out;
}
function lastPerf(name) {
  const h = exHistory(name);
  return h.length ? { date: h[h.length - 1].date, sets: h[h.length - 1].sets } : null;
}
function bestE1RM(name) { return exHistory(name).reduce((m, h) => Math.max(m, h.best), 0); }
function lastSessionOf(programId) {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].programId === programId) return state.sessions[i];
  return null;
}

function makeActiveEx(px) {
  const rr = parseReps(px.reps);
  const last = lastPerf(px.name);
  const n = px.sets || (last && last.sets.length) || 3;
  const sets = Array.from({ length: n }, (_, i) => {
    const ls = last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null;
    return { w: ls ? ls.w : null, r: ls ? ls.r : (rr ? rr.min : null), done: false };
  });
  return {
    name: px.name, targetSets: px.sets || null, reps: rr, rest: px.rest || null, superset: !!px.superset,
    last, histBest: bestE1RM(px.name), sets, suggApplied: false, warm: false, menu: false,
  };
}
// Compatibilité avec une séance démarrée en v0.1
const exReps = ex => ex.reps || (ex.targetReps ? { min: ex.targetReps, max: ex.targetReps } : null);
const exBest = ex => ex.histBest != null ? ex.histBest : (ex.histBest = bestE1RM(ex.name));

/** Double progression : toutes les séries au haut de la fourchette la dernière fois → +incrément. */
function suggestion(ex) {
  const last = ex.last, rr = exReps(ex);
  if (!last || !rr) return null;
  if (last.sets.length < (ex.targetSets || 1)) return null;
  if (!last.sets.every(s => (s.r || 0) >= rr.max)) return null;
  const maxW = Math.max(...last.sets.map(s => s.w || 0));
  if (!maxW) return null;
  return Math.round((maxW + state.settings.increment) * 100) / 100;
}

/** Recalcule les records de la séance en cours (une série doit battre le meilleur 1RM estimé historique). */
function recomputePR(ex) {
  const hist = exBest(ex);
  let best = hist;
  ex.sets.forEach(s => {
    const e = s.done ? e1rm(s) : 0;
    if (s.done && hist > 0 && e > best + 1e-6) { s.pr = true; best = e; } else s.pr = false;
  });
}

function platesFor(w) {
  const { bar, plates } = state.settings;
  if (w == null || w < bar) return null;
  let side = (w - bar) / 2;
  const list = [];
  [...plates].sort((a, b) => b - a).forEach(p => { while (side >= p - 1e-9) { list.push(p); side -= p; } });
  return { list, approx: side > 0.01 };
}
function platesStr(w) {
  const p = platesFor(w);
  if (!p) return null;
  return (p.list.length ? p.list.map(fmt).join(' + ') : 'barre seule') + (p.approx ? ' (≈)' : '');
}

function warmups(work, withBar) {
  const bar = state.settings.bar;
  if (!work) return [];
  const steps = withBar ? [[0, 10], [0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 10], [0.7, 5], [0.85, 3]];
  const out = [];
  steps.forEach(([p, r]) => {
    let w = p === 0 ? bar : round(work * p, state.settings.increment || 2.5);
    if (withBar && w < bar) w = bar;
    if (w >= work) return;
    if (out.length && w <= out[out.length - 1].w) return;
    out.push({ w, r });
  });
  return out;
}

function startSession(programId) {
  const p = state.programs.find(x => x.id === programId);
  state.active = {
    id: uid(), programId: p ? p.id : null, name: p ? p.name : 'Séance libre',
    start: Date.now(), exercises: (p ? p.exercises : []).map(makeActiveEx),
  };
  ui.summary = null;
  save();
  requestWakeLock();
  render();
  window.scrollTo(0, 0);
}

/** Exercice à faire ensuite : on tourne dans le superset, puis on passe à la suite. */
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
function scrollToEx(j) {
  if (j < 0) return;
  requestAnimationFrame(() => {
    const el = document.querySelector(`#ex-${j} .set.next`) || document.getElementById(`ex-${j}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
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

/* ---------- Graphique générique ---------- */
function chart({ dots = [], line = [], legend = [], aria = '' }) {
  const all = [...dots, ...line];
  if (all.length < 2) return '';
  const xs = all.map(p => p.x), ys = all.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(0.4, (y1 - y0) * 0.12); y0 -= pad; y1 += pad;
  const Wd = 340, H = 170, L = 36, R = 8, T = 10, B = 22;
  const X = x => L + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (Wd - L - R);
  const Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const grid = [0, 0.5, 1].map(f => { const v = y0 + f * (y1 - y0); const y = Y(v).toFixed(1);
    return `<line class="grid" x1="${L}" x2="${Wd - R}" y1="${y}" y2="${y}"/><text x="${L - 4}" y="${+y + 3}" text-anchor="end">${fmt1(v)}</text>`; }).join('');
  const d = dots.map(p => `<circle class="dot" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.8"/>`).join('');
  const l = line.length ? `<path class="avg" d="${line.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('')}"/>` +
    (line.length < 25 ? line.map(p => `<circle class="lpt" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3"/>`).join('') : '') : '';
  const dl = n => fmtDate(isoFromDayN(n), { day: 'numeric', month: 'short' });
  return `<div class="card"><svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(aria)}">
      ${grid}${d}${l}
      <text x="${L}" y="${H - 5}">${dl(x0)}</text><text x="${Wd - R}" y="${H - 5}" text-anchor="end">${dl(x1)}</text>
    </svg>
    <div class="legend">${legend.map(([cls, txt]) => `<span><span class="${cls}"></span>${txt}</span>`).join('')}</div></div>`;
}

/* ---------- Séance : accueil ---------- */
function weekStats() {
  const goal = state.settings.weeklyGoal || 0;
  const counts = new Map();
  state.sessions.forEach(s => { const k = mondayOf(isoOf(s.start)); counts.set(k, (counts.get(k) || 0) + 1); });
  const thisW = mondayOf(todayISO());
  const now = counts.get(thisW) || 0;
  let streak = 0;
  if (goal) {
    let w = dayN(thisW) - 7;
    while ((counts.get(isoFromDayN(w)) || 0) >= goal) { streak++; w -= 7; }
    if (now >= goal) streak++;
  }
  return { goal, now, streak };
}

function viewSummary(s) {
  const nSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);
  const vol = s.exercises.reduce((a, e) => a + volumeOf(e.sets), 0);
  const prev = [...state.sessions].reverse().find(x => x.id !== s.id && x.programId && x.programId === s.programId && x.start < s.start);
  const pvol = prev ? prev.exercises.reduce((a, e) => a + volumeOf(e.sets), 0) : 0;
  const prs = [];
  s.exercises.forEach(e => e.sets.filter(x => x.pr).forEach(x => prs.push({ name: e.name, s: x })));
  // une seule ligne par exercice : la meilleure série record
  const byEx = new Map();
  prs.forEach(p => { if (!byEx.has(p.name) || e1rm(p.s) > e1rm(byEx.get(p.name))) byEx.set(p.name, p.s); });
  return `<div class="card summary">
      <div class="summary-title">Séance terminée 💪</div>
      <div class="muted">${esc(s.name)} · ${fmtDate(s.start)}</div>
      <div class="sum-grid">
        <div><div class="big-num">${fmtDur(s.end - s.start)}</div><div class="muted">durée</div></div>
        <div><div class="big-num">${nSets}</div><div class="muted">séries</div></div>
        <div><div class="big-num">${fmt(Math.round(vol))}</div><div class="muted">kg soulevés</div></div>
      </div>
      ${pvol ? `<div class="${vol >= pvol ? 'down' : 'up'}" style="text-align:center">Volume ${vol >= pvol ? '+' : '−'}${Math.abs(Math.round(100 * (vol - pvol) / pvol))} % vs la dernière ${esc(s.name)}</div>` : ''}
      ${byEx.size ? `<div class="pr-list">${[...byEx].map(([n, x]) => `<div>🏆 <b>${esc(n)}</b> : ${fmt(x.w)} × ${x.r} <span class="muted">(1RM ≈ ${fmt(round(e1rm(x), 0.5))} kg)</span></div>`).join('')}</div>` : ''}
      <button class="btn" data-action="close-summary" style="margin:12px 0 0">OK</button>
    </div>`;
}

function viewSeanceIdle() {
  let h = '';
  const sum = ui.summary && state.sessions.find(s => s.id === ui.summary);
  if (sum) h += viewSummary(sum);

  const ws = weekStats();
  if (ws.goal) {
    h += `<div class="card goal">
      <div><div class="muted">Cette semaine</div><div class="goal-num">${ws.now}<span class="muted"> / ${ws.goal}</span></div></div>
      <div class="goal-dots">${Array.from({ length: Math.max(ws.goal, ws.now) }, (_, i) => `<span class="${i < ws.now ? 'on' : ''}"></span>`).join('')}</div>
      ${ws.streak ? `<div class="streak">🔥 ${plural(ws.streak, 'semaine')}</div>` : ''}
    </div>`;
  }

  if (!state.programs.length) {
    h += `<div class="card empty"><p>Aucun programme pour l'instant.</p>
      <button class="btn primary big" data-action="seed">Créer Push / Pull / Jambes</button>
      <button class="btn big" data-action="new-program">Créer mon programme</button></div>`;
  } else {
    const lastS = state.sessions[state.sessions.length - 1];
    const lastIdx = lastS ? state.programs.findIndex(p => p.id === lastS.programId) : -1;
    const nextIdx = lastIdx >= 0 ? (lastIdx + 1) % state.programs.length : 0;
    h += '<span class="label">Commencer une séance</span>';
    h += state.programs.map((p, i) => {
      const last = lastSessionOf(p.id);
      return `<button class="btn prog${i === nextIdx ? ' primary' : ''}" data-action="start" data-id="${p.id}">
        <span class="prog-name">${esc(p.name)}</span>
        <span class="muted">${plural(p.exercises.length, 'exercice')} · ${last ? 'dernière : ' + daysAgo(last.start) : 'jamais faite'}</span>
      </button>`;
    }).join('');
  }
  h += `<button class="btn ghost" data-action="start-free">Séance libre</button>`;
  const s = state.sessions[state.sessions.length - 1];
  if (s && !sum) h += `<span class="label">Dernière séance</span>${sessionCard(s, true)}`;
  return h;
}

/* ---------- Séance : en cours ---------- */
function viewSeanceActive() {
  const a = state.active;
  const rest0 = state.settings.defaultRest;
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  const done = a.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  let h = `<div class="session-head">
      <div><div class="session-name">${esc(a.name)}</div><div class="muted">⏱ <span id="elapsed">${fmtDur(Date.now() - a.start)}</span> · ${done}/${total} séries</div></div>
      <button class="btn primary" data-action="finish">Terminer</button>
    </div>
    <div class="progress"><div style="width:${total ? 100 * done / total : 0}%"></div></div>`;

  a.exercises.forEach((ex, ei) => {
    const rr = exReps(ex);
    const sugg = !ex.suggApplied && suggestion(ex);
    const prev = a.exercises[ei - 1], next = a.exercises[ei + 1];
    const inSS = ex.superset && next || (prev && prev.superset);
    const nextIdx = ex.sets.findIndex(s => !s.done);
    const nextSet = ex.sets[nextIdx];
    const plates = usesPlates(ex.name);
    const best = exBest(ex);
    const note = meta(ex.name).note;
    const allDone = ex.sets.length && nextIdx === -1;

    h += `<section class="card ex${inSS ? ' ss' : ''}${allDone ? ' ex-done' : ''}" id="ex-${ei}">
      <div class="ex-head">
        <h2>${allDone ? '✅ ' : ''}${esc(ex.name)}</h2>
        <div class="ex-tools">${rr ? `<span class="pill">${ex.targetSets || ex.sets.length} × ${repsLabel(rr)}</span>` : ''}
          <button class="icon-sm" data-action="ex-menu" data-ei="${ei}" aria-label="Options">⋯</button></div>
      </div>
      ${ex.menu ? `<div class="ex-menu">
          <button class="btn small ghost" data-action="ex-move" data-ei="${ei}" data-dir="-1" ${ei === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn small ghost" data-action="ex-move" data-ei="${ei}" data-dir="1" ${!next ? 'disabled' : ''}>↓</button>
          <button class="btn small ghost" data-action="ex-rename" data-ei="${ei}">Remplacer</button>
          <button class="btn small ghost" data-action="ex-note" data-ei="${ei}">📝 Note</button>
          <button class="btn small ghost" data-action="ex-plates" data-ei="${ei}">🔘 Disques ${plates ? 'on' : 'off'}</button>
          ${next ? `<button class="btn small ghost" data-action="ex-ss" data-ei="${ei}">⇄ Superset ${ex.superset ? 'on' : 'off'}</button>` : ''}
          <button class="btn small ghost" data-action="ex-progress" data-ei="${ei}">📈 Progression</button>
          <button class="btn small ghost danger" data-action="ex-remove" data-ei="${ei}">Retirer</button>
        </div>` : ''}
      ${ex.superset && next ? `<div class="ss-label">⇄ Superset → enchaîne avec <b>${esc(next.name)}</b></div>` : ''}
      ${note ? `<div class="note" data-action="ex-note" data-ei="${ei}">📝 ${esc(note)}</div>` : ''}
      <div class="last">${ex.last ? `Dernière fois (${fmtDate(ex.last.date, { day: 'numeric', month: 'short' })}) : <b>${setsStr(ex.last.sets)}</b>` : 'Première fois sur cet exercice'}
        ${best ? `<br>Record : 1RM estimé <b>${fmt(round(best, 0.5))} kg</b>` : ''}</div>
      ${sugg ? `<button class="hint" data-action="apply-sugg" data-ei="${ei}" data-w="${sugg}">💡 ${rr && rr.min !== rr.max ? `${rr.max} reps atteintes partout` : 'Toutes les reps faites'} la dernière fois → passe à <b>${fmt(sugg)} kg</b>${rr && rr.min !== rr.max ? ` × ${rr.min}` : ''} ?</button>` : ''}
      ${ex.warm ? warmupBlock(ex, plates) : ''}
      <div class="sets">${ex.sets.map((s, si) => `
        <div class="set${s.done ? ' done' : ''}${si === nextIdx ? ' next' : ''}">
          <span class="sn">${s.pr ? '🏆' : si + 1}</span>
          <label class="fld"><input data-field="w" data-ei="${ei}" data-si="${si}" inputmode="decimal" enterkeyhint="next" value="${inVal(s.w)}" placeholder="0"><span>kg</span></label>
          <label class="fld"><input data-field="r" data-ei="${ei}" data-si="${si}" inputmode="numeric" enterkeyhint="done" value="${inVal(s.r)}" placeholder="0"><span>reps</span></label>
          <button class="check" data-action="toggle-set" data-ei="${ei}" data-si="${si}" aria-label="Valider la série">✓</button>
        </div>`).join('')}
      </div>
      ${plates && nextSet && nextSet.w ? `<div class="plates" id="plates-${ei}">🔘 Par côté : <b>${platesStr(nextSet.w) || '–'}</b></div>` : ''}
      <div class="row">
        <button class="btn small" data-action="add-set" data-ei="${ei}">+ Série</button>
        <button class="btn small ghost" data-action="del-set" data-ei="${ei}">− Série</button>
        <button class="btn small ghost" data-action="ex-warm" data-ei="${ei}">🔥 Échauff.</button>
        <button class="btn small ghost" data-action="rest-now" data-ei="${ei}">⏱ ${fmtClock(ex.rest || rest0)}</button>
      </div>
    </section>`;
  });

  h += `<button class="btn big" data-action="add-ex-active">+ Ajouter un exercice</button>
        <button class="btn ghost danger" data-action="cancel">Abandonner la séance</button>`;
  return h;
}

function warmupBlock(ex, plates) {
  const work = Math.max(...ex.sets.map(s => s.w || 0));
  const list = warmups(work, plates);
  if (!list.length) return `<div class="warm muted">Indique la charge de travail pour calculer l'échauffement.</div>`;
  return `<div class="warm"><div class="muted" style="margin-bottom:4px">Échauffement vers ${fmt(work)} kg :</div>
    ${list.map(w => `<div class="warm-row"><b>${fmt(w.w)} kg × ${w.r}</b>${plates ? `<span class="muted">${platesStr(w.w)}</span>` : ''}</div>`).join('')}</div>`;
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
      <div class="muted" style="margin-top:6px">${p.exercises.map(e => `${esc(e.name)}${e.sets && e.reps ? ` <span style="opacity:.7">${e.sets}×${repsLabel(parseReps(e.reps))}</span>` : ''}${e.superset ? ' ⇄' : ''}`).join(' · ') || 'Aucun exercice'}</div>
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
      <div class="card${x.superset ? ' ss' : ''}">
        <input class="txt" data-xfield="name" data-xi="${xi}" value="${esc(x.name)}" placeholder="Nom de l'exercice" list="ex-names">
        <div class="grid3">
          <label>Séries<input data-xfield="sets" data-xi="${xi}" inputmode="numeric" value="${x.sets ?? ''}"></label>
          <label>Reps<input data-xfield="reps" data-xi="${xi}" value="${esc(x.reps ?? '')}" placeholder="8-12"></label>
          <label>Repos (s)<input data-xfield="rest" data-xi="${xi}" inputmode="numeric" value="${x.rest ?? ''}" placeholder="${state.settings.defaultRest}"></label>
        </div>
        ${xi < p.exercises.length - 1 ? `<label class="check-line"><input type="checkbox" data-xbool="superset" data-xi="${xi}" ${x.superset ? 'checked' : ''}> ⇄ Superset avec l'exercice suivant</label>` : ''}
        <div class="row">
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="-1" ${xi === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn small ghost" data-action="move-ex" data-xi="${xi}" data-dir="1" ${xi === p.exercises.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn small ghost danger" data-action="del-ex" data-xi="${xi}">Supprimer</button>
        </div>
      </div>`).join('')}
    <datalist id="ex-names">${allExerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="muted">Reps : un nombre (8) ou une fourchette (8-12). Avec une fourchette, l'app propose d'augmenter la charge quand toutes les séries atteignent le haut.</p>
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

  const pts = W.filter(w => dayN(w.date) > t - 90);
  h += chart({
    dots: pts.map(p => ({ x: dayN(p.date), y: p.kg })),
    line: pts.map(p => ({ x: dayN(p.date), y: avgBetween(W, dayN(p.date) - 6, dayN(p.date)) })),
    legend: [['lg-dot', 'pesées'], ['lg-line', 'moyenne 7 jours']], aria: 'Évolution du poids',
  }) || `<div class="card muted" style="text-align:center">Le graphique apparaîtra après 2 pesées.</div>`;

  const weeks = new Map();
  W.forEach(w => { const k = mondayOf(w.date); (weeks.get(k) || weeks.set(k, []).get(k)).push(w.kg); });
  const wk = [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 9)
    .map(([k, xs]) => ({ k, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length }));
  if (wk.length) {
    h += `<span class="label">Moyennes hebdomadaires</span><div class="card">` +
      wk.slice(0, 8).map((w, i) => {
        const prev = wk[i + 1];
        return `<div class="list-row"><div>Sem. du ${fmtDate(w.k, { day: 'numeric', month: 'short' })}<div class="muted" style="font-size:13px">${plural(w.n, 'pesée')}</div></div>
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

/* ---------- Historique ---------- */
function sessionCard(s, compact) {
  const nSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);
  const vol = s.exercises.reduce((a, e) => a + volumeOf(e.sets), 0);
  const nPR = s.exercises.reduce((a, e) => a + e.sets.filter(x => x.pr).length, 0);
  const open = compact || ui.openSession === s.id;
  return `<div class="card" id="s-${s.id}">
    <button class="hist-head" ${compact ? '' : `data-action="toggle-hist" data-id="${s.id}"`}>
      <div><b>${esc(s.name)}</b>${nPR ? ` <span class="pill">🏆 ${nPR}</span>` : ''}<div class="muted">${fmtDate(s.start)} · ${fmtDur(s.end - s.start)} · ${nSets} séries${vol ? ` · ${fmt(Math.round(vol))} kg` : ''}</div></div>
      ${compact ? '' : `<span class="muted">${open ? '▴' : '▾'}</span>`}
    </button>
    ${open ? `<div class="hist-body">${s.exercises.map(e => `<div class="hist-ex" data-action="open-ex" data-name="${esc(e.name)}"><div>${esc(e.name)} <span class="muted">›</span></div><div class="muted">${setsStr(e.sets)}</div></div>`).join('')}
      ${compact ? '' : `<button class="btn small ghost danger" data-action="del-session" data-id="${s.id}">Supprimer cette séance</button>`}</div>` : ''}
  </div>`;
}

function calendar() {
  const m = ui.calMonth || todayISO().slice(0, 7);
  const [Y, M] = m.split('-').map(Number);
  const first = Date.UTC(Y, M - 1, 1);
  const nDays = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const byDay = new Map();
  state.sessions.forEach(s => { const k = isoOf(s.start); (byDay.get(k) || byDay.set(k, []).get(k)).push(s); });
  const today = todayISO();
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= nDays; d++) {
    const iso = `${m}-${String(d).padStart(2, '0')}`;
    const ss = byDay.get(iso);
    cells += ss
      ? `<button class="day has${iso === today ? ' today' : ''}" data-action="cal-open" data-id="${ss[ss.length - 1].id}"><b>${d}</b><small>${esc(ss.map(s => s.name.slice(0, 4)).join('+'))}</small></button>`
      : `<span class="day${iso === today ? ' today' : ''}"><b>${d}</b></span>`;
  }
  const label = new Date(first).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const count = state.sessions.filter(s => isoOf(s.start).startsWith(m)).length;
  return `<div class="card cal">
    <div class="cal-head"><button class="icon-sm" data-action="cal-shift" data-d="-1">‹</button>
      <div><b style="text-transform:capitalize">${label}</b><div class="muted" style="font-size:13px;text-align:center">${plural(count, 'séance')}</div></div>
      <button class="icon-sm" data-action="cal-shift" data-d="1">›</button></div>
    <div class="cal-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span class="dow">${x}</span>`).join('')}${cells}</div>
  </div>`;
}

function viewHistorique() {
  const seg = `<div class="seg">
      <button class="${ui.histMode === 'seances' ? 'on' : ''}" data-action="hist-mode" data-m="seances">Séances</button>
      <button class="${ui.histMode === 'exos' ? 'on' : ''}" data-action="hist-mode" data-m="exos">Exercices</button>
    </div>`;
  if (ui.histMode === 'exos') return seg + (ui.exDetail ? viewExDetail(ui.exDetail) : viewExList());
  if (!state.sessions.length) return seg + `<div class="card empty"><p>Aucune séance enregistrée pour l'instant.</p></div>`;
  const t = dayN(todayISO());
  const n7 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 7).length;
  const n30 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 30).length;
  return seg + `<div class="stats">
      <div class="stat"><div class="muted">7 derniers jours</div><div class="big-num">${n7}</div><div class="muted" style="font-size:14px">${n7 > 1 ? 'séances' : 'séance'}</div></div>
      <div class="stat"><div class="muted">30 derniers jours</div><div class="big-num">${n30}</div><div class="muted" style="font-size:14px">${n30 > 1 ? 'séances' : 'séance'}</div></div>
    </div>` + calendar() + [...state.sessions].reverse().map(s => sessionCard(s, false)).join('');
}

function viewExList() {
  const map = new Map();
  state.sessions.forEach(s => s.exercises.forEach(e => {
    if (!e.sets.length) return;
    const k = norm(e.name);
    const cur = map.get(k) || { name: e.name, last: 0, best: 0, n: 0 };
    cur.name = e.name; cur.last = Math.max(cur.last, s.start); cur.n++;
    cur.best = Math.max(cur.best, ...e.sets.map(e1rm));
    map.set(k, cur);
  }));
  const list = [...map.values()].sort((a, b) => b.last - a.last);
  if (!list.length) return `<div class="card empty"><p>Les exercices apparaîtront ici après ta première séance.</p></div>`;
  return `<div class="card">${list.map(x => `
    <button class="list-row ex-row" data-action="open-ex" data-name="${esc(x.name)}">
      <div style="text-align:left"><b>${esc(x.name)}</b><div class="muted" style="font-size:13px">${plural(x.n, 'séance')} · ${daysAgo(x.last)}</div></div>
      <div style="text-align:right">${x.best ? `<b>${fmt(round(x.best, 0.5))}</b><div class="muted" style="font-size:12px">1RM est.</div>` : ''}</div>
    </button>`).join('')}</div>`;
}

function viewExDetail(name) {
  const H = exHistory(name);
  const back = `<button class="back" data-action="ex-back">‹ Exercices</button>`;
  if (!H.length) return back + `<div class="card empty"><p>Pas encore d'historique pour « ${esc(name)} ».</p></div>`;
  const best = H.reduce((a, h) => (h.best > a.best ? h : a), H[0]);
  let topSet = null;
  H.forEach(h => h.sets.forEach(s => { if (!topSet || (s.w || 0) > (topSet.w || 0) || ((s.w || 0) === (topSet.w || 0) && (s.r || 0) > (topSet.r || 0))) topSet = s; }));
  const bestSet = best.sets.reduce((a, s) => (e1rm(s) > e1rm(a) ? s : a), best.sets[0]);
  const note = meta(name).note;
  const hasW = H.some(h => h.top > 0);
  return back + `<h2 class="detail-title">${esc(name)}</h2>
    ${note ? `<div class="note">📝 ${esc(note)}</div>` : ''}
    <div class="stats">
      ${hasW ? `<div class="stat"><div class="muted">Record 1RM estimé</div><div class="big-num">${fmt(round(best.best, 0.5))}</div><div class="muted" style="font-size:14px">${fmt(bestSet.w)} × ${bestSet.r} · ${fmtDate(best.date, { day: 'numeric', month: 'short' })}</div></div>
      <div class="stat"><div class="muted">Charge max</div><div class="big-num">${fmt(topSet.w)}</div><div class="muted" style="font-size:14px">× ${topSet.r} reps</div></div>`
      : `<div class="stat"><div class="muted">Reps max</div><div class="big-num">${Math.max(...H.map(h => h.maxReps))}</div></div>
         <div class="stat"><div class="muted">Séances</div><div class="big-num">${H.length}</div></div>`}
    </div>
    ${hasW ? chart({
      line: H.map(h => ({ x: dayN(isoOf(h.date)), y: h.best })),
      dots: H.map(h => ({ x: dayN(isoOf(h.date)), y: h.top })),
      legend: [['lg-line', '1RM estimé'], ['lg-dot', 'charge max']], aria: 'Progression',
    }) : chart({ line: H.map(h => ({ x: dayN(isoOf(h.date)), y: h.maxReps })), legend: [['lg-line', 'reps max']], aria: 'Progression' })}
    <span class="label">Historique</span>
    <div class="card">${[...H].reverse().map(h => `<div class="list-row"><div>${fmtDate(h.date)}<div class="muted" style="font-size:14px">${setsStr(h.sets)}</div></div>
      <div style="text-align:right;white-space:nowrap">${h.best ? `<b>${fmt(round(h.best, 0.5))}</b><div class="muted" style="font-size:12px">1RM est.</div>` : ''}</div></div>`).join('')}</div>`;
}

/* ---------- Réglages ---------- */
function viewReglages() {
  const st = state.settings;
  return `<div class="card">
      <div class="setting"><span>Repos par défaut (s)</span><input data-sfield="defaultRest" inputmode="numeric" value="${st.defaultRest}"></div>
      <div class="setting"><span>Incrément de charge (kg)</span><input data-sfield="increment" inputmode="decimal" value="${inVal(st.increment)}"></div>
      <div class="setting"><span>Objectif séances / semaine</span><input data-sfield="weeklyGoal" inputmode="numeric" value="${st.weeklyGoal}"></div>
      <div class="setting"><span>Garder l'écran allumé en séance</span><input type="checkbox" data-sbool="keepAwake" ${st.keepAwake ? 'checked' : ''}></div>
    </div>
    <span class="label">Disques</span>
    <div class="card">
      <div class="setting"><span>Poids de la barre (kg)</span><input data-sfield="bar" inputmode="decimal" value="${inVal(st.bar)}"></div>
      <div class="setting col"><span>Disques disponibles (kg, séparés par des espaces)</span>
        <input class="txt" data-sfield="plates" value="${esc(st.plates.map(inVal).join(' '))}"></div>
    </div>
    <span class="label">Sauvegarde</span>
    <div class="card">
      <p class="muted" style="margin-top:0">Les données sont stockées uniquement sur ce téléphone. Exporte-les de temps en temps (Fichiers, iCloud Drive…).</p>
      <button class="btn primary" data-action="export">Exporter mes données</button>
      <label class="btn file-btn">Importer une sauvegarde<input type="file" id="import-file" accept="application/json,.json"></label>
    </div>
    <span class="label">Zone dangereuse</span>
    <button class="btn ghost danger" data-action="reset">Tout effacer</button>
    <p class="muted" style="text-align:center">Gym Tracker v${APP_VERSION} · ${plural(state.sessions.length, 'séance')} · ${plural(state.weights.length, 'pesée')}</p>`;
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
      exercises: t.ex.map(([name, sets, reps, rest, superset]) => ({ id: uid(), name, sets, reps, rest, superset: !!superset })),
    }));
    save(); render(); toast('Programmes créés — modifie-les à ta guise');
  },
  'new-program'() {
    const p = { id: uid(), name: '', exercises: [{ id: uid(), name: '', sets: 3, reps: '8-12', rest: null }] };
    state.programs.push(p); save();
    ui.tab = 'programmes'; ui.editing = p.id; render();
    setTimeout(() => $('[data-pfield="name"]')?.focus(), 50);
  },
  'edit-program'(d) { ui.editing = d.id; render(); window.scrollTo(0, 0); },
  'add-ex'() {
    const p = editedProgram(); if (!p) return;
    p.exercises.push({ id: uid(), name: '', sets: 3, reps: '8-12', rest: null }); save(); render();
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
      if (p.exercises.length) p.exercises[p.exercises.length - 1].superset = false;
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
    const ei = +d.ei, ex = activeEx(d), s = ex.sets[+d.si];
    if (!s.done && s.r == null) { toast('Indique le nombre de répétitions'); return; }
    s.done = !s.done;
    recomputePR(ex);
    save();
    if (!s.done) { render(); return; }
    const next = state.active.exercises[ei + 1];
    const chained = ex.superset && next && next.sets.some(x => !x.done);
    if (chained) { stopTimer(); toast(`⇄ Enchaîne : ${next.name}`); }
    else startTimer(ex.rest || state.settings.defaultRest);
    if (s.pr) toast(`🏆 Nouveau record ! 1RM estimé ${fmt(round(e1rm(s), 0.5))} kg`, 3500);
    render();
    const target = nextTarget(ei);
    if (target === -1) toast('Toutes les séries sont faites 💪 Touche « Terminer »', 3000);
    scrollToEx(target);
  },
  'add-set'(d) {
    const ex = activeEx(d), prev = ex.sets[ex.sets.length - 1], rr = exReps(ex);
    ex.sets.push({ w: prev ? prev.w : null, r: prev ? prev.r : (rr ? rr.min : null), done: false }); save(); render();
  },
  'del-set'(d) {
    const ex = activeEx(d); if (!ex.sets.length) return;
    if (ex.sets[ex.sets.length - 1].done && !confirm('Supprimer cette série validée ?')) return;
    ex.sets.pop(); recomputePR(ex); save(); render();
  },
  'rest-now'(d) { startTimer(activeEx(d).rest || state.settings.defaultRest); },
  'apply-sugg'(d) {
    const ex = activeEx(d), w = num(d.w), rr = exReps(ex);
    ex.sets.forEach(s => { if (!s.done) { s.w = w; if (rr) s.r = rr.min; } });
    ex.suggApplied = true; save(); render(); toast(`Charge passée à ${fmt(w)} kg`);
  },
  'ex-menu'(d) { const ex = activeEx(d); ex.menu = !ex.menu; render(); },
  'ex-warm'(d) { const ex = activeEx(d); ex.warm = !ex.warm; save(); render(); },
  'ex-move'(d) {
    const exs = state.active.exercises, i = +d.ei, j = i + +d.dir;
    if (j < 0 || j >= exs.length) return;
    [exs[i], exs[j]] = [exs[j], exs[i]]; save(); render(); scrollToEx(j);
  },
  'ex-rename'(d) {
    const ex = activeEx(d);
    const name = (prompt('Remplacer par quel exercice ?', ex.name) || '').trim();
    if (!name || name === ex.name) return;
    if (ex.sets.some(s => s.done)) { ex.name = name; ex.last = lastPerf(name); ex.histBest = bestE1RM(name); recomputePR(ex); }
    else {
      const fresh = makeActiveEx({ name, sets: ex.targetSets || ex.sets.length, reps: repsLabel(exReps(ex)), rest: ex.rest, superset: ex.superset });
      state.active.exercises[+d.ei] = fresh;
    }
    save(); render();
  },
  'ex-note'(d) {
    const ex = activeEx(d);
    const v = prompt(`Note pour « ${ex.name} » (réglage machine, prise, sensations…)`, meta(ex.name).note || '');
    if (v == null) return;
    setMeta(ex.name, { note: v.trim() }); render();
  },
  'ex-plates'(d) { const ex = activeEx(d); setMeta(ex.name, { plates: !usesPlates(ex.name) }); render(); },
  'ex-ss'(d) { const ex = activeEx(d); ex.superset = !ex.superset; save(); render(); },
  'ex-progress'(d) { const ex = activeEx(d); ex.menu = false; openExercise(ex.name); },
  'ex-remove'(d) {
    const ex = activeEx(d);
    if (ex.sets.some(s => s.done) && !confirm(`Retirer « ${ex.name} » et ses séries validées ?`)) return;
    state.active.exercises.splice(+d.ei, 1); save(); render();
  },
  'add-ex-active'() {
    const name = (prompt("Nom de l'exercice") || '').trim();
    if (!name) return;
    state.active.exercises.push(makeActiveEx({ name, sets: null, reps: null, rest: null }));
    save(); render();
    scrollToEx(state.active.exercises.length - 1);
  },
  finish() {
    const a = state.active;
    const exs = a.exercises
      .map(e => ({ name: e.name, sets: e.sets.filter(s => s.done).map(({ w, r, pr }) => (pr ? { w, r, pr: true } : { w, r })) }))
      .filter(e => e.sets.length);
    if (!exs.length) {
      if (confirm('Aucune série validée. Abandonner la séance ?')) { state.active = null; stopTimer(); releaseWakeLock(); save(); render(); }
      return;
    }
    const pending = a.exercises.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
    if (!confirm(pending ? `Terminer la séance ? (${plural(pending, 'série')} non validée${pending > 1 ? 's' : ''} ignorée${pending > 1 ? 's' : ''})` : 'Terminer la séance ?')) return;
    state.sessions.push({ id: a.id, programId: a.programId, name: a.name, start: a.start, end: Date.now(), exercises: exs });
    state.active = null; stopTimer(); releaseWakeLock(); save();
    ui.tab = 'seance'; ui.summary = a.id; render(); window.scrollTo(0, 0);
  },
  'close-summary'() { ui.summary = null; render(); },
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
  'hist-mode'(d) { ui.histMode = d.m; ui.exDetail = null; render(); },
  'toggle-hist'(d) { ui.openSession = ui.openSession === d.id ? null : d.id; render(); },
  'del-session'(d) {
    if (!confirm('Supprimer définitivement cette séance ?')) return;
    state.sessions = state.sessions.filter(s => s.id !== d.id); save(); render();
  },
  'cal-shift'(d) {
    const [Y, M] = (ui.calMonth || todayISO().slice(0, 7)).split('-').map(Number);
    const dt = new Date(Date.UTC(Y, M - 1 + +d.d, 1));
    ui.calMonth = dt.toISOString().slice(0, 7); render();
  },
  'cal-open'(d) {
    ui.openSession = d.id; render();
    requestAnimationFrame(() => document.getElementById('s-' + d.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  },
  'open-ex'(d) { openExercise(d.name); },
  'ex-back'() { ui.exDetail = null; render(); },

  /* Réglages */
  async export() {
    const json = JSON.stringify({ app: 'gym-tracker', version: 2, exportedAt: new Date().toISOString(), data: state });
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

function openExercise(name) {
  ui.tab = 'historique'; ui.histMode = 'exos'; ui.exDetail = name;
  render(); window.scrollTo(0, 0);
}

async function importFile(file) {
  try {
    const obj = JSON.parse(await file.text());
    const data = obj && obj.data ? obj.data : obj;
    if (!data || !Array.isArray(data.programs) || !Array.isArray(data.sessions)) throw new Error('format');
    if (!confirm(`Importer ${data.programs.length} programmes, ${data.sessions.length} séances et ${(data.weights || []).length} pesées ? Les données actuelles seront remplacées.`)) return;
    state = hydrate(data);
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
  // referme le menu ⋯ après un choix
  if (state.active && b.dataset.ei != null && /^ex-(move|rename|note|plates|ss)$/.test(act)) {
    const ex = state.active.exercises[+b.dataset.ei]; if (ex) ex.menu = false;
  }
  // une notification ne survit pas à un changement d'écran
  if (act === 'tab' || act === 'hist-mode' || act === 'close-summary') { clearTimeout(toast._t); $('#toast').classList.remove('show'); }
  const fn = actions[act];
  if (fn) fn(b.dataset, b);
});

document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.field && state.active) {
    const ei = +d.ei, ex = state.active.exercises[ei], s = ex.sets[+d.si];
    s[d.field] = d.field === 'r' ? int(t.value) : num(t.value);
    if (s.done) recomputePR(ex);
    save();
    // met à jour le calcul des disques sans tout redessiner (le clavier reste ouvert)
    const pl = document.getElementById('plates-' + ei);
    const nextSet = ex.sets.find(x => !x.done);
    if (pl && nextSet) pl.innerHTML = `🔘 Par côté : <b>${platesStr(nextSet.w) || '–'}</b>`;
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
    if (v != null && v >= 0) {
      state.settings[d.sfield] = ['defaultRest', 'weeklyGoal'].includes(d.sfield) ? Math.round(v) : v;
      save();
    }
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.sbool) {
    state.settings[t.dataset.sbool] = t.checked; save();
    if (t.dataset.sbool === 'keepAwake') t.checked ? requestWakeLock() : releaseWakeLock();
  }
  if (t.dataset.xbool) {
    const p = editedProgram();
    if (p) { p.exercises[+t.dataset.xi][t.dataset.xbool] = t.checked; save(); render(); }
  }
  if (t.id === 'import-file' && t.files[0]) { importFile(t.files[0]); t.value = ''; }
});

// Sélectionne le contenu d'un champ de série au toucher : on tape directement la nouvelle valeur
document.addEventListener('focusin', e => {
  if (e.target.matches('.set input')) setTimeout(() => { try { e.target.select(); } catch (_) { /* rien */ } }, 0);
});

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
