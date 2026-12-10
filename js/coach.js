'use strict';

/* =========================================================
   Coach : objectifs, charge conseillée, échauffement,
   autorégulation au RPE, stagnation, muscles, disques.
   ========================================================= */

/* ---------- Objectifs ---------- */
const GOALS = {
  force: {
    label: 'Force', icon: '🏋️', rpe: 8,
    desc: 'Charges lourdes, peu de reps, longs repos. Pour soulever le plus lourd possible.',
    main: { sets: 5, reps: '3-5', rest: 240 },
    compound: { sets: 4, reps: '5-7', rest: 180 },
    isolation: { sets: 3, reps: '8-10', rest: 90 },
    weekly: [6, 10],
    warm: [[0, 10], [0.4, 5], [0.6, 3], [0.75, 2], [0.85, 1]],
  },
  mixte: {
    label: 'Mixte', icon: '⚡', rpe: 8,
    desc: 'Lourd sur les gros mouvements, volume sur le reste : force ET muscle.',
    main: { sets: 4, reps: '4-6', rest: 210 },
    compound: { sets: 3, reps: '6-10', rest: 150 },
    isolation: { sets: 3, reps: '10-12', rest: 90 },
    weekly: [8, 15],
    warm: [[0, 10], [0.45, 6], [0.65, 3], [0.8, 2]],
  },
  hypertrophie: {
    label: 'Hypertrophie', icon: '💪', rpe: 8.5,
    desc: 'Plus de volume, reps modérées, repos plus courts. Pour prendre du muscle.',
    main: { sets: 4, reps: '6-8', rest: 180 },
    compound: { sets: 3, reps: '8-12', rest: 120 },
    isolation: { sets: 3, reps: '12-15', rest: 75 },
    weekly: [10, 20],
    warm: [[0, 10], [0.5, 8], [0.75, 3]],
  },
};
const goalKey = () => (GOALS[state.profile.goal] ? state.profile.goal : 'mixte');
const goal = () => GOALS[goalKey()];
const rirTxt = rir => rir <= 0 ? 'aucune rep' : `${fmt(rir)} rep${rir > 1 ? 's' : ''}`;

/* ---------- Types d'exercices ---------- */
const ISO_RE = /lombaire|hyper ?extension|curl|extension|[ée]l[ée]vation|[ée]cart[ée]|oiseau|face ?pull|mollet|calf|crunch|abdo|kickback|pull[- ]?over|shrug|gainage|adduct|abduct|butterfly|pec ?deck|(?<!uni)lat[ée]ral|relev[ée]/i;
const COMP_RE = /couch[ée]|squat|soulev|militaire|deadlift|rowing|traction|dips|presse|fente|hip ?thrust|d[ée]velopp[ée]|tirage|pompe|overhead|bench|press|row|pull[- ]?up|chin|good ?morning/i;
function isCompound(name) {
  const m = meta(name);
  if (m.compound != null) return m.compound;
  return !ISO_RE.test(name) && COMP_RE.test(name);
}

const MUSCLES = ['Pectoraux', 'Dos', 'Épaules', 'Quadriceps', 'Ischios', 'Fessiers', 'Biceps', 'Triceps', 'Mollets', 'Abdos', 'Autre'];
const MUSCLE_RULES = [
  ['Mollets', /mollet|calf/i],
  ['Abdos', /crunch|abdo|gainage|planche|relev[ée] de jambe|ab wheel/i],
  ['Dos', /lombaire|hyper ?extension|extension (du |de |des )?(dos|lombaires?)|back extension|superman/i],
  ['Fessiers', /hip ?thrust|fessier|glute|abduct|kickback fessier/i],
  ['Ischios', /leg ?curl|roumain|rdl|good ?morning|ischio|nordic/i],
  ['Quadriceps', /squat|presse|leg ?ext|fente|hack|goblet|quadri|pendul/i],
  ['Épaules', /militaire|overhead|[ée]l[ée]vation|oiseau|face ?pull|arnold|[ée]paule|shoulder|(?<!uni)lat[ée]ral/i],
  ['Triceps', /triceps|barre front|skull|kickback|extension|(courte|longue) portion/i],
  ['Biceps', /curl|biceps|marteau|hammer/i],
  ['Pectoraux', /couch[ée]|bench|pec|[ée]cart[ée]|dips|pompe|inclin[ée]|d[ée]clin[ée]|chest|butterfly/i],
  ['Dos', /traction|rowing|tirage|soulev|deadlift|pull[- ]?over|pull[- ]?up|chin|row|dos|shrug/i],
  ['Pectoraux', /convergent/i],
];
function muscleOf(name) {
  const m = meta(name);
  if (m.muscle) return m.muscle;
  const lm = LIB_MUSCLE.get(keyEx(name));
  if (lm) return lm;
  const r = MUSCLE_RULES.find(([, re]) => re.test(name));
  return r ? r[0] : 'Autre';
}

/* ---------- Volume (indépendant de l'objectif) ---------- */
const VOLUMES = {
  faible: { label: 'Faible', icon: '🎯', rpe: 1, clamp: [2, 3],
    desc: '2-3 séries par exercice, poussées très près de l\'échec. Moins de fatigue, plus de récupération.' },
  modere: { label: 'Modéré', icon: '⚖️', rpe: 0, clamp: [2, 5],
    desc: 'Le volume standard de ton objectif.' },
  eleve: { label: 'Élevé', icon: '📈', rpe: -0.5, clamp: [2, 6],
    desc: 'Plus de séries, un peu plus loin de l\'échec. Si tu récupères très bien.' },
};
const volKey = () => (VOLUMES[state.settings.volume] ? state.settings.volume : 'modere');
const vol = () => VOLUMES[volKey()];
/** Zone de séries par muscle et par semaine, selon l'objectif et le volume choisi. */
function weeklyZone() {
  const [lo, hi] = goal().weekly;
  return volKey() === 'faible' ? [6, 12] : volKey() === 'eleve' ? [lo + 4, hi + 5] : [lo, hi];
}

/** Mouvement « principal » (traité en force) : seulement les grands mouvements de force à la barre.
 *  Rowing, tirages, tractions, presse… restent en volume, même placés en premier. */
const BIG_RE = /squat|soulev[ée] de terre|deadlift|d[ée]velopp[ée] (couch|militaire)|bench|militaire|overhead press/i;
const BIG_NOT = /bulgare|goblet|hack|roumain|rdl|jambes? tendues|smith|halt[eè]re|machine|presse/i;
const isBigLift = name => BIG_RE.test(name) && !BIG_NOT.test(name);
const mainIndex = names => names.findIndex(isBigLift);
function presetFor(name, isMain) {
  const g = goal(), p = isMain ? g.main : isCompound(name) ? g.compound : g.isolation;
  const v = volKey();
  if (v === 'faible') return { ...p, sets: isMain ? 3 : 2 };
  if (v === 'eleve') return { ...p, sets: p.sets + 1 };
  return p;
}

/** Fréquence (passages / semaine) et séries prévues par muscle, d'après les programmes et l'objectif de séances. */
/** Cycle : ordre dans lequel on enchaîne ses séances (un programme peut y figurer plusieurs fois), sans jour fixe. */
const perWeekKey = () => JSON.stringify([state.plan, state.sessions.length, todayISO(), state.programs.map(p => p.exercises.map(x => x.name))]);
const REST = '__rest';
/** Cycle complet (séances + repos) tel que l'utilisateur l'a écrit. */
/** Cycle qui respecte « g séances par semaine » : semaines types avec repos bien répartis,
 *  répétées jusqu'à retomber sur la 1re séance (ex. 3 séances à 4/semaine → 3 semaines). */
const WEEK_PATTERNS = { 1: [1, 0, 0, 0, 0, 0, 0], 2: [1, 0, 0, 1, 0, 0, 0], 3: [1, 0, 1, 0, 1, 0, 0], 4: [1, 1, 0, 1, 1, 0, 0], 5: [1, 1, 0, 1, 1, 1, 0], 6: [1, 1, 1, 0, 1, 1, 1], 7: [1, 1, 1, 1, 1, 1, 1] };
function cycleForGoal(ids, g) {
  if (!ids.length) return [];
  g = Math.max(1, Math.min(7, Math.round(g || 4)));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), weeks = ids.length / gcd(ids.length, g), out = [];
  let k = 0;
  for (let w = 0; w < weeks; w++) WEEK_PATTERNS[g].forEach(x => out.push(x ? ids[k++ % ids.length] : REST));
  if (out.length <= 21) return out;   // lisible : on garde les semaines types
  // sinon : un cycle court où les séances sont réparties au mieux
  const L = Math.max(ids.length, Math.round(ids.length * 7 / g)), c = Array(L).fill(REST);
  ids.forEach((id, i) => { c[Math.round(i * L / ids.length)] = id; });
  return c;
}
const fullCycle = () => ((state.plan && state.plan.cycle) || []).filter(id => id === REST || state.programs.some(p => p.id === id));
/** 'ordre' : on suit le cycle à la lettre (repos compris). 'auto' : choix selon la récupération.
 *  'jours' : chaque séance a son jour de la semaine (lundi Push, mercredi Pull…). */
const planMode = () => (state.plan && ['auto', 'jours'].includes(state.plan.mode) ? state.plan.mode : 'ordre');
/** Jours fixes : { 0..6 (0 = dimanche) : id de programme }. */
const weekPlan = () => (state.plan && state.plan.week) || {};
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const validPid = id => id && state.programs.some(p => p.id === id);
/** Séances du cycle seulement (sans les repos). En jours fixes : les séances de la semaine, du lundi au dimanche. */
const planCycle = () => (planMode() === 'jours' ? WEEK_ORDER.map(d => weekPlan()[d]).filter(validPid) : fullCycle().filter(id => id !== REST));
/** Nombre de fois par semaine où revient un programme : cycle > réglage du programme > répartition de l'objectif. */
function perWeekOf(p) {
  const c = planCycle();
  if (c.length) {
    if (!perWeekOf.cache || perWeekOf.cache.key !== perWeekKey()) {
      const pr = projection(28), n = {};
      pr.forEach(v => { if (v !== 'rest') n[v] = (n[v] || 0) + 1; });
      perWeekOf.cache = { key: perWeekKey(), n };
    }
    return (perWeekOf.cache.n[p.id] || 0) / 4;
  }
  if (p.perWeek) return p.perWeek;
  const nP = state.programs.length || 1;
  return (state.settings.weeklyGoal || nP) / nP;
}
/* ---------- Récupération musculaire ---------- */
/** Muscles sollicités par un exercice : muscle principal + muscles secondaires évidents. */
function musclesOfEx(name) {
  const m = muscleOf(name), s = new Set([m]);
  if (isCompound(name)) {
    if (m === 'Pectoraux' || m === 'Épaules') s.add('Triceps');
    if (m === 'Dos' && !/soulev[ée] de terre|deadlift|rack pull|good morning/i.test(name)) s.add('Biceps');   // tirages et rowings, pas le soulevé (bras tendus)
    if (m === 'Quadriceps' || m === 'Ischios') s.add('Fessiers');
    if (/soulev[ée] de terre(?! roumain)|deadlift/i.test(name)) { s.add('Ischios'); s.add('Fessiers'); }
  }
  s.delete('Autre'); s.delete('Abdos');
  return s;
}
function musclesOfProgram(p) {
  const s = new Set();
  p.exercises.forEach(x => musclesOfEx(x.name).forEach(m => s.add(m)));
  return s;
}
/** Muscles principaux d'une séance (ceux qu'elle cible vraiment). */
function primaryOfProgram(p) {
  const s = new Set();
  p.exercises.forEach(x => { const m = muscleOf(x.name); if (m !== 'Autre' && m !== 'Abdos') s.add(m); });
  return s;
}
/* ---------- Modèle de récupération ----------
   Durée de base (h) pour une séance « standard » (~6 séries effectives sur le muscle),
   modulée par le volume (séries) et l'effort (RPE). Muscles secondaires comptés pour moitié. */
const RECOVERY_BASE = { Quadriceps: 60, Ischios: 60, Fessiers: 54, Dos: 52, Pectoraux: 48, Épaules: 38, Biceps: 36, Triceps: 36, Mollets: 30, Abdos: 24 };
const READY_PLAN = 0.75;         // seuil pour programmer une séance (75 % récupéré)
const rpeFactor = r => (!r ? 1 : r >= 10 ? 1.2 : r >= 9 ? 1.1 : r >= 8 ? 1 : r >= 7 ? 0.85 : 0.7);
/** Charge par muscle d'une liste d'exercices [{name, sets:[{rpe}]}] ou d'un programme ({name, sets: n}). */
function muscleLoads(exercises) {
  const L = {};
  exercises.forEach(e => {
    const prim = muscleOf(e.name);
    const n = Array.isArray(e.sets) ? sum(e.sets.map(x => rpeFactor(x.rpe))) : (e.sets || 3);
    musclesOfEx(e.name).forEach(m => { L[m] = (L[m] || 0) + n * (m === prim ? 1 : 0.5); });
  });
  return L;
}
/** Durée de récupération (ms) d'un muscle après une charge donnée. */
function recoveryMs(m, load) {
  const f = Math.max(0.75, Math.min(1.35, 0.6 + 0.06 * load));
  return (RECOVERY_BASE[m] || 48) * f * 3600e3;
}
/** Sollicitations récentes : muscle → [{t: fin de séance, T: durée, by: séance}]. */
function recoveryHits() {
  const H = {}, since = Date.now() - 10 * 864e5;
  state.sessions.forEach(s => {
    const t = s.end || s.start;
    if (t < since) return;
    Object.entries(muscleLoads(s.exercises)).forEach(([m, load]) => (H[m] = H[m] || []).push({ t, T: recoveryMs(m, load), by: s.name, load }));
  });
  return H;
}
/** Récupération d'un muscle (0 → 1) à l'instant `at` : la sollicitation la plus contraignante l'emporte. */
function readinessAt(hits, m, at) {
  const hs = hits[m];
  if (!hs || !hs.length) return null;
  return Math.min(1, ...hs.map(h => Math.max(0, (at - h.t) / h.T)));
}
const readyAtMs = (hits, m) => Math.max(0, ...(hits[m] || []).map(h => h.t + h.T));
const dayAt18 = d => Date.parse(isoFromDayN(d) + 'T18:00:00');
const notReady = (muscles, day, hits) => [...muscles].filter(m => { const r = readinessAt(hits, m, dayAt18(day)); return r != null && r < READY_PLAN; });
function tiredText(muscles, day, hits) {
  return muscles.map(m => {
    const h = hits[m].reduce((a, x) => ((x.t + x.T) > (a.t + a.T) ? x : a));
    const dd = day - dayN(isoOf(h.t));
    return `${m} (${h.by}, ${dd <= 0 ? "aujourd'hui" : dd === 1 ? 'la veille' : fmtDay(dayN(isoOf(h.t)), { weekday: 'long' })})`;
  }).join(', ') + ' en récupération';
}

/** Créneaux du cycle restant à faire dans le tour en cours (indices, dans l'ordre du cycle). */
/** Point de départ choisi par l'utilisateur (« c'est ma prochaine séance ») : {i, at}. */
function cycleAnchor() {
  const a = state.plan && state.plan.anchor, full = fullCycle(), n = planCycle().length;
  if (!a || !n) return null;
  const i = full.slice(0, Math.min(a.i, full.length)).filter(id => id !== REST).length;
  return { i: Math.min(i, n - 1), at: a.at };
}
function remainingSlots() {
  const c = planCycle(), all = () => c.map((_, i) => i), A = cycleAnchor();
  let rem = A ? all().slice(A.i) : all();
  [...state.sessions].sort((a, b) => a.start - b.start).filter(s => !A || s.start > A.at).forEach(s => {
    if (!c.includes(s.programId)) return;
    let k = rem.findIndex(i => c[i] === s.programId);
    if (k < 0) { rem = all(); k = rem.findIndex(i => c[i] === s.programId); }
    rem.splice(k, 1);
    if (!rem.length) rem = all();
  });
  return rem;
}

/**
 * Prévision jour par jour : on suit l'ordre du cycle tant que les muscles sont récupérés ;
 * sinon on intercale une séance qui ne touche pas les muscles bloqués (ex. jambes) ; sinon repos.
 * Repos / séances forcés via le calendrier. Renvoie Map iso → id de programme | 'rest' (+ .why : iso → muscles qui récupèrent).
 */
function projection(days = 60) {
  const m = planMode();
  return m === 'auto' ? projectionAuto(days) : m === 'jours' ? projectionJours(days) : projectionOrdre(days);
}

/** Mode « Jours fixes » : la séance du jour de la semaine. Une séance ratée ne se décale pas. */
function projectionJours(days = 60) {
  const W = weekPlan(), out = new Map();
  out.why = new Map(); out.slot = new Map();
  const pl = state.plan || {}, restD = pl.restDates || [], workD = pl.workDates || [], t0 = today();
  const doneToday = state.sessions.some(s => isoOf(s.start) === todayISO());
  for (let k = doneToday ? 1 : 0; k < days; k++) {
    const d = t0 + k, iso = isoFromDayN(d), dow = new Date(iso + 'T12:00:00').getDay(), id = W[dow];
    if (restD.includes(iso)) { out.set(iso, 'rest'); out.why.set(iso, 'repos ajouté par toi'); continue; }
    if (validPid(id)) { out.set(iso, id); out.slot.set(iso, dow); continue; }
    if (workD.includes(iso)) {     // séance ajoutée un jour libre : celle du prochain jour prévu
      for (let j = 1; j <= 7; j++) { const n = W[(dow + j) % 7]; if (validPid(n)) { out.set(iso, n); break; } }
      if (out.has(iso)) continue;
    }
    out.set(iso, 'rest'); out.why.set(iso, `Pas de séance prévue le ${DAY_NAMES[dow].toLowerCase()}`);
  }
  return out;
}

/**
 * Mode « Mon ordre » : chaque jour = l'étape suivante du cycle (séance ou repos).
 * Une séance non faite reste en attente (tout glisse d'un jour) ; un repos prévu passe avec le jour.
 */
function projectionOrdre(days = 60) {
  const full = fullCycle(), n = full.length, out = new Map();
  out.why = new Map(); out.slot = new Map();
  if (!planCycle().length) return out;
  const pl = state.plan || {}, restD = pl.restDates || [], workD = pl.workDates || [];
  const A = pl.anchor && pl.anchor.i < n ? pl.anchor : null;
  const t0 = today();
  const sess = [...state.sessions].filter(s => !A || s.start > A.at).sort((a, b) => a.start - b.start);
  const byDay = new Map();
  sess.forEach(s => { const d = dayN(isoOf(s.start)); (byDay.get(d) || byDay.set(d, []).get(d)).push(s); });
  let p = A ? A.i : 0;
  let S = A ? dayN(isoOf(A.at)) : (sess.length ? dayN(isoOf(sess[0].start)) : t0);
  S = Math.max(S, t0 - 120);
  const doSession = s => {
    for (let k = 0; k < n; k++) { const j = (p + k) % n; if (full[j] === s.programId) { p = (j + 1) % n; return; } }
  };
  // rejoue le passé jusqu'à hier (et aujourd'hui si une séance est déjà faite)
  for (let d = S; d < t0; d++) {
    const ss = byDay.get(d);
    if (ss) ss.forEach(doSession);
    else if (full[p] === REST) p = (p + 1) % n;          // repos prévu : consommé
  }
  const doneToday = byDay.has(t0);
  if (doneToday) byDay.get(t0).forEach(doSession);
  for (let k = doneToday ? 1 : 0; k < days; k++) {
    const d = t0 + k, iso = isoFromDayN(d);
    if (restD.includes(iso)) { out.set(iso, 'rest'); out.why.set(iso, 'repos ajouté par toi'); continue; }
    if (full[p] === REST && workD.includes(iso)) { let g = 0; while (full[p] === REST && g++ < n) p = (p + 1) % n; }
    if (full[p] === REST) { out.set(iso, 'rest'); out.why.set(iso, 'Jour de repos prévu dans ton cycle'); out.slot.set(iso, p); p = (p + 1) % n; continue; }
    out.set(iso, full[p]); out.slot.set(iso, p); p = (p + 1) % n;
  }
  return out;
}

/** Mode automatique : ordre du cycle + récupération musculaire. */
function projectionAuto(days = 60) {
  const c = planCycle(), out = new Map();
  out.why = new Map(); out.slot = new Map();
  if (!c.length) return out;
  const pl = state.plan || {}, restD = pl.restDates || [], workD = pl.workDates || [];
  const prog = id => state.programs.find(p => p.id === id);
  const hits = recoveryHits(), t0 = today();
  const ids = [...new Set(c)], floating = new Set(ids.filter(id => {
    const mine = musclesOfProgram(prog(id));
    return !ids.some(o => o !== id && [...musclesOfProgram(prog(o))].some(m => mine.has(m)));
  }));
  let rem = remainingSlots();
  const goalN = state.settings.weeklyGoal || 0;
  const trainDays = new Set(state.sessions.map(x => dayN(isoOf(x.start))));
  const doneToday = state.sessions.some(s => isoOf(s.start) === todayISO());
  for (let k = doneToday ? 1 : 0; k < days; k++) {
    const d = t0 + k, iso = isoFromDayN(d);
    if (!rem.length) rem = c.map((_, i) => i);
    if (restD.includes(iso)) { out.set(iso, 'rest'); out.why.set(iso, 'repos choisi'); continue; }
    if (goalN && goalN < 7 && !workD.includes(iso)) {
      let n = 0; for (let j = d - 6; j < d; j++) if (trainDays.has(j)) n++;
      if (n >= goalN) { out.set(iso, 'rest'); out.why.set(iso, `Repos planifié : ${goalN} séances sur 7 jours atteintes`); continue; }
      const maxRow = goalN >= 6 ? 5 : goalN >= 5 ? 3 : 2;
      let row = 0; for (let j = d - 1; trainDays.has(j); j--) row++;
      if (row >= maxRow) { out.set(iso, 'rest'); out.why.set(iso, `Repos planifié après ${row} jours d'entraînement d'affilée`); continue; }
    }
    const first = rem[0], fp = prog(c[first]), block = primaryOfProgram(fp);
    const tired = notReady(block, d, hits);
    let pick = tired.length ? null : first;
    // séance intercalée : seulement une séance « flottante » (aucun muscle en commun avec le reste du cycle,
    // ex. jambes) dont les muscles sont prêts ; les autres gardent leur ordre
    if (pick == null) pick = rem.slice(1).find(i => floating.has(c[i]) && !notReady(primaryOfProgram(prog(c[i])), d, hits).length) ?? null;
    if (pick == null && workD.includes(iso)) pick = first;
    if (pick == null) { out.set(iso, 'rest'); out.why.set(iso, tiredText(tired, d, hits)); continue; }
    out.set(iso, c[pick]); out.slot.set(iso, pick);
    trainDays.add(d);
    rem = rem.filter(i => i !== pick);
    const pp = prog(c[pick]), tEnd = dayAt18(d) + 3600e3;
    Object.entries(muscleLoads(pp.exercises)).forEach(([m, load]) => (hits[m] = hits[m] || []).push({ t: tEnd, T: recoveryMs(m, load), by: pp.name, load }));
  }
  return out;
}
const isRestDay = iso => projection(Math.max(1, dayN(iso) - today() + 1)).get(iso) === 'rest';

/** Séance suivante du cycle, déduite de ce qui a réellement été fait (on suit l'utilisateur s'il change l'ordre). */
function cycleNext() {
  const c = planCycle();
  if (!c.length) return null;
  if (planMode() === 'jours') {
    const pr = projection(15), ks = [...pr.keys()].filter(k => pr.get(k) !== 'rest');
    return ks.length ? { i: 0, pid: pr.get(ks[0]), after: ks.slice(1, 3).map(k => pr.get(k)) } : null;
  }
  const A = cycleAnchor();
  let pos = A ? A.i - 1 : -1;
  [...state.sessions].sort((a, b) => a.start - b.start).filter(s => !A || s.start > A.at).forEach(s => {
    if (!c.includes(s.programId)) return;
    for (let k = 1; k <= c.length; k++) { const j = (pos + k) % c.length; if (c[j] === s.programId) { pos = j; break; } }
  });
  const i = (pos + 1) % c.length;
  return { i, pid: c[i], after: [1, 2].map(k => c[(i + k) % c.length]) };
}

function muscleFrequency() {
  const freq = {}, sets = {};
  state.programs.forEach(p => {
    const k = perWeekOf(p);
    if (!k) return;
    const seen = new Set();
    p.exercises.forEach(x => {
      const m = muscleOf(x.name);
      if (m === 'Autre' || !x.name.trim()) return;
      sets[m] = (sets[m] || 0) + (x.sets || 0) * k;
      seen.add(m);
    });
    seen.forEach(m => { freq[m] = (freq[m] || 0) + k; });
  });
  return { freq, sets };
}

/* ---------- Disques ---------- */
const BARBELL_RE = /barre|couch[ée]|squat|soulev|militaire|deadlift|bench|hip ?thrust|front|overhead|good ?morning/i;
function usesPlates(name) {
  const m = meta(name);
  return m.plates != null ? m.plates : BARBELL_RE.test(name) && !/halt[eè]re|machine|poulie|smith|guid[ée]e/i.test(name);
}
/** Matériel d'un exercice : choix de l'utilisateur, sinon déduit du nom. */
function equipKind(name) {
  const e = meta(name).equip;
  if (e) return e;
  const k = keyEx(name);
  if (/machine|poulie|smith|guide|presse|cable/.test(k) || MACHINE_BRAND_RE.test(name)) return /poulie|cable/.test(k) ? 'poulie' : 'machine';
  if (/barre|ez/.test(k)) return 'barre';
  if (/haltere|kettlebell|goblet|fente|marteau|oiseau|shrug|pull over|^curl bicep$|^curl$|^elevation laterale$|^ecarte$|^rowing un bras$/.test(k)) return 'halteres';
  return null;
}
/** Pas de charge : haltères de 1 en 1 sous 10 kg puis de 2 en 2 ; sinon le réglage (2,5 kg par défaut). */
const stepFor = (name, w) => (name && equipKind(name) === 'halteres' ? (w != null && w < 10 ? 1 : 2) : state.settings.increment || 2.5);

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

/* ---------- Stagnation ---------- */
/** Vrai si les 3 dernières séances n'ont pas battu le meilleur 1RM estimé d'avant. */
function plateauOf(name, H) {
  if (!H) H = sameCtxHistory(exHistory(name));
  if (H.length < 4) return false;
  const before = Math.max(...H.slice(0, -3).map(h => h.best));
  const recent = Math.max(...H.slice(-3).map(h => h.best));
  return before > 0 && recent <= before * 1.005;
}

/* ---------- Charge conseillée ---------- */
/**
 * Retourne {kind, w, reps, why} :
 *  - up      : fourchette haute atteinte partout → on monte la charge
 *  - keep    : même charge, +1 rep (double progression)
 *  - deload  : échec + stagnation → −10 %
 *  - calc    : reps trop éloignées de l'objectif → charge calculée depuis le 1RM estimé
 *  - new / bw: première fois / poids du corps
 */
/** Première fois sur un exercice : 1RM estimé depuis un mouvement proche déjà fait,
 *  sinon depuis le repère « débutant » et le poids de corps. Volontairement prudent. */
const EQ_F = { barre: 1, machine: 1, poulie: 0.9, halteres: 0.42 };
function startEstimate(name) {
  const fam = moveFamily(name), kT = equipKind(name), inc = /incline/.test(keyEx(name));
  if (fam) {
    const src = allExerciseNames().filter(n => keyEx(n) !== keyEx(name) && moveFamily(n) === fam && muscleOf(n) === muscleOf(name))
      .map(n => ({ n, H: exHistory(n) })).filter(x => x.H.length && x.H.some(h => h.top)).sort((a, b) => b.H.length - a.H.length)[0];
    if (src) {
      let e = currentE1RM(src.n, src.H) * (EQ_F[kT] || 1) / (EQ_F[equipKind(src.n)] || 1);
      const incS = /incline/.test(keyEx(src.n));
      if (inc && !incS) e *= 0.85; else if (!inc && incS) e /= 0.85;
      if (UNI_RE.test(name) && !UNI_RE.test(src.n) && kT !== 'halteres') e /= 2;
      return { e1: e, from: src.n };
    }
  }
  const S = standardFor(name), bw = bodyweightNow();
  if (S && !S.approx && !S.st.iso && bw) return { e1: S.st[state.profile.sex === 'F' ? 'F' : 'H'][1] * 0.9 * bw / S.factor, from: null };   // repère « novice », polyarticulaires seulement
  return null;
}
/* ---------- Pré-fatigue ----------
   Le même exercice ne se fait pas avec la même énergie selon ce qui précède :
   triceps après les pectoraux (développés) ≠ triceps après les épaules ou en début de séance.
   Charge déjà subie par le muscle principal : séries du même muscle + moitié des séries où il est secondaire. */
function preFatigueLoad(name, before) {
  const m = muscleOf(name);
  if (m === 'Autre') return 0;
  return sum(before.map(e => {
    const n = Array.isArray(e.sets) ? e.sets.filter(x => x.done !== false && (x.r || x.w)).length : (e.sets || 3);
    return muscleOf(e.name) === m ? n : musclesOfEx(e.name).has(m) ? n * 0.5 : 0;
  }));
}
/** Historique au même niveau de fatigue que la dernière séance (comparaisons justes : stagnation, tendance). */
function sameCtxHistory(H) {
  if (!H.length) return H;
  const lv = H[H.length - 1].pf || 0, S = H.filter(h => (h.pf || 0) === lv);
  return S.length >= 2 ? S : H;
}
/** Niveau dominant quand l'exercice se fait dans plusieurs contextes ; null sinon. */
function ctxLevels(H) {
  const L = [0, 1, 2].map(l => H.filter(h => (h.pf || 0) === l));
  return L.filter(a => a.length >= 2).length >= 2 ? L : null;
}
/** Niveau de pré-fatigue du muscle principal : 0 frais · 1 un peu (≈ 2 à 5 séries) · 2 bien entamé (5 séries ou plus).
 *  Ex. triceps : après 4 séries de développé militaire → 1 ; après développé couché + incliné + dips → 2. */
const preFatigue = (name, before) => { const L = preFatigueLoad(name, before || []); return L >= 5 ? 2 : L >= 2 ? 1 : 0; };
const PF_TXT = ['frais', 'un peu fatigués', 'déjà bien travaillés'];
/** Muscles qui ont pré-fatigué le muscle principal (pour l'explication). */
function preFatigueBy(name, before) {
  const m = muscleOf(name);
  return [...new Set((before || []).filter(e => muscleOf(e.name) !== m && musclesOfEx(e.name).has(m)).map(e => muscleOf(e.name).toLowerCase()))];
}

function prescribe(name, rr, nSets, before) {
  const g = { ...goal(), rpe: targetRPE() }, rir = 10 - g.rpe, step = stepFor(name);
  rr = rr || parseReps(presetFor(name, false).reps);
  const Hall = exHistory(name);
  // même contexte de fatigue si on en a l'historique : la charge et la stagnation se jugent à conditions égales ;
  // sinon le contexte le plus proche, avec ≈ 5 % de charge par niveau d'écart
  let H = Hall, pf = null, diff = 0;
  if (before && Hall.length) {
    pf = preFatigue(name, before);
    const lv = [...new Set(Hall.map(h => h.pf || 0))].sort((a, b) => Math.abs(a - pf) - Math.abs(b - pf) || a - b)[0];
    H = Hall.filter(h => (h.pf || 0) === lv); diff = pf - lv;
  }
  H = cleanHistory(H);
  const r = prescribeH(name, rr, nSets, H, g, rir, step);
  backoffSets(r, H, rr, nSets, name);
  const mixed = pf != null && Hall.some(h => (h.pf || 0) !== pf);
  if (diff && r.w != null) { const f = Math.pow(0.95, diff); r.w = Math.max(step, round(r.w * f, stepFor(name, r.w * f))); }
  if (mixed && r.why) {
    const by = preFatigueBy(name, before), mus = muscleOf(name).toLowerCase();
    r.why += ` · Aujourd'hui tes ${mus} sont ${PF_TXT[pf]}${pf && by.length ? ` (${by.join(', ')} avant)` : ''} : ${diff ? `${diff > 0 ? '−' : '+'}${Math.abs(diff) * 5} % par rapport à tes séances où ils étaient ${PF_TXT[pf - diff]}` : 'comparé à tes séances dans les mêmes conditions'}.`;
  }
  return r;
}
/** Séries allégées : si la dernière fois tu as baissé la charge après tes séries lourdes (ex. 60×9 puis 50×10, 50×10),
 *  le coach garde cette structure au lieu de réclamer la charge lourde partout. */
function backoffSets(r, H, rr, nSets, name) {
  if (!H.length || r.w == null || !['keep', 'up'].includes(r.kind)) return;
  const last = H[H.length - 1], L = last.sets.filter(s => s.w && s.r && !s.t);
  const n = Math.max(1, nSets || L.length);
  if (!L.some((s, i) => i && s.w < last.top - 0.01)) return;
  const shift = r.w - last.top, wPer = [], rPer = [], txt = [];
  for (let i = 0; i < n; i++) {
    const ls = L[i] || L[L.length - 1];
    if (i && ls.w < last.top - 0.01) {
      const hard = ls.rpe && ls.rpe >= 9.5, sb = stepFor(name, ls.w), e = ls.w * (1 + ls.r / 30);
      let w = ls.w + shift, reps = Math.min(rr.max, ls.r + (hard || shift > 0 ? 0 : 1));
      if (CO.boProg && ls.r >= rr.max + (hard ? 0 : 0)) {          // au-dessus de la fourchette : on charge
        w = Math.max(ls.w + sb, floorTo(e / (1 + (rr.max - 1) / 30), sb)); reps = Math.max(rr.min, Math.min(rr.max, Math.floor(30 * (e / w - 1))));
      } else if (CO.boProg && ls.r <= rr.min - 2) {                // trop lourde : on allège
        w = Math.min(ls.w - sb, floorTo(e / (1 + (rr.min + 1) / 30), sb)); reps = Math.max(rr.min, Math.min(rr.max, Math.floor(30 * (e / w - 1))));
      } else if (!shift && ls.r >= rr.max && !hard) { w = round(ls.w + sb, sb); reps = Math.max(rr.min, Math.min(rr.max, Math.floor((ls.r + 30) * ls.w / w - 30))); }
      wPer.push(round(w, stepFor(name, w))); rPer.push(reps);
      txt.push(`${fmt(wPer[i])}×${reps}`);
    } else { wPer.push(r.w); rPer.push((r.repsPer && r.repsPer[i]) || r.reps); }
  }
  r.wPer = wPer; r.repsPer = rPer;
  r.why = r.why.replace(/ \(puis [^)]*\)/, '');
  r.why += ` · Ensuite, comme la dernière fois, séries allégées : ${txt.join(', ')}.`;
}
/** Réglages du coach, optimisés par simulation (v1.8) : 11 profils de pratiquants × 1 an × 24 tirages,
 *  validés sur de nouveaux tirages et 5 hypothèses physiologiques (forme plus ou moins variable, progression ×2 / ÷2). */
const CO = { jumpFloor: 2, calcPatience: 2, win: 5, bias: 0.5, upSlack: 0, maxExtra: 4, failBump: 0, hardMargin: 0.5, easyMult: 2, catchOver: 3, failAutoreg: false, jump: false, boProg: true };
/** Séries aberrantes ignorées pour les calculs : 0 rep, ou charge incohérente avec tes autres séances
 *  (faute de frappe « 220 » au lieu de « 22 » : 1RM estimé > 1,6 × ton niveau habituel). */
function cleanHistory(H) {
  if (H.length < 2) return H.map(h => ({ ...h, sets: h.sets.filter(s => (s.r || 0) > 0 || s.u) })).filter(h => h.sets.length);
  const out = [];
  H.forEach((h, i) => {
    const ref = H.slice(Math.max(0, i - 5), i).concat(H.slice(i + 1, i + 4)).map(x => x.best).filter(Boolean).sort((a, b) => a - b);
    const med = ref.length ? ref[Math.floor(ref.length / 2)] : 0;
    const sets = h.sets.filter(s => (s.r || 0) > 0 && !(med && s.w && e1rm(s) > med * 1.6));
    if (!sets.length) return;
    if (sets.length === h.sets.length) { out.push(h); return; }
    out.push({ ...h, sets, top: Math.max(...sets.map(x => x.w || 0)), best: Math.max(...sets.map(e1rm)) });
  });
  return out;
}
function prescribeH(name, rr, nSets, H, g, rir, step) {
  if (!H.length) {
    const est = startEstimate(name);
    if (est && est.e1 > 0) {
      const st = stepFor(name), w = Math.max(st, floorTo(loadFor(est.e1, rr.max + rir) * 0.95, st));
      if (w > 0) return { kind: 'new', w, reps: rr.max,
        why: `Première fois : ${fmt(w)} kg × ${rr.max} ${est.from ? `estimé d'après ton ${est.from}` : 'estimé d\'après ton poids de corps'}. Ajuste après la 1re série si c'est trop facile ou trop dur : le coach calibrera la suite.` };
    }
    return { kind: 'new', w: null, reps: rr.max,
      why: `Première fois : prends une charge pour ${rr.max} reps en gardant ${rirTxt(rir)} en réserve (RPE ${fmt(g.rpe)}). Note le RPE, le coach calibrera la suite.` };
  }
  // séries dégressives et rest-pause (champ t) : des bonus, pas des séries de travail → ignorées pour les calculs
  const last = H[H.length - 1], sets = last.sets.filter(s => !s.t).length ? last.sets.filter(s => !s.t) : last.sets;
  if (!last.top) {
    const minR = Math.min(...sets.map(s => s.r || 0));
    const all = sets.every(s => (s.r || 0) >= rr.max);
    const tgt = all ? rr.max + 1 : Math.min(rr.max, minR + 1);
    return { kind: 'bw', w: null, reps: tgt,
      why: all ? `${rr.max} reps partout : ajoute du lest (ceinture, haltère) ou vise ${tgt} reps.` : `Poids du corps : vise ${tgt} reps sur chaque série.` };
  }
  const work = sets.filter(s => s.w === last.top);
  const avgR = sum(work.map(s => s.r || 0)) / work.length;
  const tm = currentE1RM(name, H);
  const prevTop = Math.max(0, ...H.slice(-6, -1).map(h => h.top || 0));

  // Rattrapage : séries très faciles (RPE ≤ 7) ou bien plus de reps que prévu → charge recalculée sur le 1RM estimé
  const allDone = work.every(s => (s.r || 0) >= rr.min);
  const rpes = work.filter(s => s.rpe).map(s => s.rpe);
  const veryEasy = rpes.length && rpes.length >= work.length / 2 && Math.max(...rpes) <= Math.min(7, g.rpe - 1);
  const repsOver = avgR >= rr.max + CO.catchOver;
  if (allDone && (veryEasy || repsOver)) {
    // plafond de montée : +15-20 %… ou la charge d'avant (retour de pause / séance allégée : on y revient direct)
    const cap = Math.max(last.top * (isCompound(name) ? 1.15 : 1.2), prevTop), st = stepFor(name, last.top);
    const target = loadFor(tm, rr.min + rir);
    let w = floorTo(Math.min(target, cap), stepFor(name, Math.min(target, cap)));
    if (repsOver) w = Math.max(w, last.top + st);   // l'arrondi au cran inférieur ne doit pas bloquer la montée
    if (w >= last.top + 2 * st || (repsOver && w > last.top)) {
      const pct = Math.round((w / last.top - 1) * 100);
      return { kind: 'catch', w, reps: rr.min,
        why: `${veryEasy ? `Tes séries étaient trop faciles (RPE ${fmt(Math.max(...rpes))})` : `Tu as fait ${Math.round(avgR)} reps au lieu de ${rr.max}`} : on remonte vers ton vrai niveau, +${pct} % (1RM estimé ≈ ${fmt(round(tm, 0.5))} kg).${w < target - st ? ' Encore un cran la prochaine fois si ça reste facile.' : ''}` };
    }
  }
  if (avgR > rr.max + 2 || avgR < rr.min - 2) {
    // plafonné à ±25 % par séance (ex. après une reprise : on remonte en 2 fois plutôt que d'un coup)
    let w = Math.max(step, floorTo(Math.min(Math.max(last.top * 1.25, prevTop), Math.max(last.top * 0.75, loadFor(tm, rr.min + rir))), step));
    if (avgR > rr.max + 2) w = Math.max(w, last.top + stepFor(name, last.top));
    if (avgR < rr.min - 2) w = Math.min(w, last.top - stepFor(name, last.top));
    return { kind: 'calc', w, reps: rr.min,
      why: `Nouvelle fourchette (${repsLabel(rr)}) : charge calculée sur ton 1RM estimé de ${fmt(round(tm, 0.5))} kg pour ${rr.min} reps @ RPE ${fmt(g.rpe)}.` };
  }
  // Séries de travail de la dernière séance, dans l'ordre. À l'échec (ou près), les reps baissent naturellement
  // d'une série à l'autre (≈ 10-20 % avec 2-3 min de repos) : chaque série a donc son propre objectif,
  // calé sur la baisse que TU fais d'habitude, et la montée de charge se juge sur la 1re série.
  const wr = work.map(s => s.r || 0), r1 = wr[0] || 0, q = dropProfile(H), n = Math.max(1, nSets || wr.length);
  const per = t1 => Array.from({ length: n }, (_, i) => Math.max(Math.ceil(t1 * 0.6), Math.min(t1, Math.round(t1 * (q[i] ?? q[q.length - 1])))));
  const perTxt = a => a.length > 1 && a.some(x => x !== a[0]) ? ` (puis ${a.slice(1).join(', ')} : tes reps baissent normalement d'une série à l'autre)` : '';
  // Style « échec » : RPE ≥ 9,5 noté, ou reps qui chutent d'une série à l'autre sans RPE noté.
  // Reps pile égales aux objectifs (champ p) : tu as suivi le coach — ce n'est pas un signe d'échec, on propose +1.
  const metAll = work.every(s => s.p != null && s.r === s.p);
  const atFail = work.some(s => s.rpe >= 9.5) || (!metAll && !work.some(s => s.rpe) && q.length > 1 && q[q.length - 1] <= 0.92);
  // Tendance : reps possibles à cette charge sur la 1re série, d'après la médiane des 3 dernières séances
  // (une très bonne ou très mauvaise journée ne fausse pas l'objectif).
  const med3 = (() => { const b = H.slice(-CO.win).map(h => firstE1(h)).filter(Boolean).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; })();
  const trend = med3 ? Math.floor(30 * (med3 / last.top - 1) + CO.bias) : r1;
  // RPE noté nettement sous l'objectif sur la 1re série : les reps gardées en réserve comptent (−1 par prudence,
  // on sous-estime en moyenne d'≈ 1 rep ce qu'il reste). Sinon 14×12 @ RPE 6 resterait bloqué à 14 kg.
  const rir1 = !atFail && work[0].rpe && work[0].rpe <= g.rpe - 1 ? Math.max(0, Math.floor(10 - work[0].rpe) - 1) : 0;
  const lvl = atFail ? trend : r1 + rir1;   // niveau de référence sur la 1re série
  // Seuil de montée : le haut de la fourchette… ou plus si le saut de charge est gros (petits haltères :
  // +2 kg sur 16 kg = +12 %). On attend alors assez de reps pour retomber DANS la fourchette après le saut.
  const st = stepFor(name, last.top), e1lvl = last.top * (1 + lvl / 30);
  const needFor = inc => Math.min(rr.max + CO.maxExtra, Math.max(rr.max - CO.upSlack, Math.ceil((rr.min - CO.jumpFloor + 30) * (last.top + inc) / last.top - 30)));
  // si on a dû redescendre de la charge supérieure il y a peu, il faut 1 rep de plus avant d'y retourner (évite le yoyo)
  const bounced = H.slice(-8, -1).some(h => h.top > last.top && h.top <= last.top + st + 0.01);
  const need = needFor(st) + (bounced && st / last.top > 0.06 ? 1 : 0);
  if (lvl >= need && r1 + rir1 >= need - 1 && wr.every(r => r >= rr.min - 1)) {
    const easy = work.every(s => s.rpe && s.rpe <= g.rpe - 1.5);
    let inc = easy ? st * CO.easyMult : st;
    if (CO.jump && lvl > need) { const wj = floorTo(e1lvl / (1 + Math.round((rr.min + rr.max) / 2) / 30), st); inc = Math.max(inc, wj - last.top); }
    // jamais au-delà de la charge où ton niveau actuel ne donnerait plus que (min − 1) reps
    const wCap = floorTo(e1lvl / (1 + (rr.min - 1) / 30), st);
    const w = round(Math.max(last.top + st, Math.min(last.top + inc, wCap)), st);
    const t1 = Math.max(rr.min - CO.jumpFloor, Math.min(rr.max, Math.floor((Math.min(lvl, r1 + rir1) + 30) * last.top / w - 30)));
    const a = per(t1), pct = Math.round((w / last.top - 1) * 100);
    return { kind: 'up', w, reps: t1, repsPer: a,
      why: `${atFail ? `Tu tiens ${lvl} reps à la 1re série` : `${r1} reps à ta 1re série`}${easy ? ' et RPE bas' : ''} → +${fmt(w - last.top)} kg${need > rr.max ? ` (+${pct} % : saut important, d'où ${need} reps avant de monter)` : ''}. Vise ${t1}${perTxt(a)}.` };
  }
  // Nettement sous la fourchette (≥ 2 reps en dessous, en tendance) : la charge est trop lourde → recalculée
  // séances d'affilée à cette charge : juste après une montée, on laisse le temps de s'adapter
  let atTop = 0; for (let i = H.length - 1; i >= 0 && H[i].top === last.top; i--) atTop++;
  if (lvl <= rr.min - 2 && r1 <= rr.min - 1 && (atTop >= CO.calcPatience || lvl <= rr.min - 3) && !(atTop <= 3 && lvl >= rr.min - CO.jumpFloor && H.length > atTop && H[H.length - atTop - 1].top < last.top)) {
    const e = med3 || e1lvl, w = Math.min(last.top - st, floorTo(e / (1 + (rr.min + 1) / 30), st));
    if (w > 0) {
      const t1 = Math.max(rr.min, Math.min(rr.max, Math.floor(30 * (e / w - 1)))), a = per(t1);
      return { kind: 'calc', w, reps: t1, repsPer: a,
        why: `${fmt(last.top)} kg te donne ${lvl} reps, sous ta fourchette (${repsLabel(rr)}) : ${fmt(w)} kg pour retomber dedans. Vise ${t1}${perTxt(a)}.` };
    }
  }
  const failed = r1 < rr.min && lvl < rr.min;
  if (failed && atTop >= 3 && plateauOf(name, H)) {
    const w = floorTo(last.top * 0.9, step);
    return { kind: 'deload', w, reps: rr.max, repsPer: per(rr.max),
      why: `Stagnation depuis 3 séances : deload à −10 % (${fmt(w)} kg × ${rr.max}) pour récupérer et repartir plus fort.` };
  }
  if (failed) {
    return { kind: 'keep', w: last.top, reps: rr.min, repsPer: per(rr.min),
      why: `Il te manque 1 rep pour ${rr.min} à la 1re série : garde ${fmt(last.top)} kg, objectif ${rr.min}.` };
  }
  if (atFail) {
    // À l'échec, chaque séance est déjà au max : l'objectif est ton niveau du moment, pas +1 à chaque fois.
    // jamais plus d'1 rep au-dessus de ta dernière 1re série (la tendance peut être tirée par de vieilles bonnes séances)
    const t1 = Math.max(rr.min, Math.min(rr.max, lvl + CO.failBump, r1 + 1)), a = per(t1);
    return { kind: 'keep', w: last.top, reps: t1, repsPer: a,
      why: `Tu vas à l'échec : objectif ${t1} à la 1re série, ton niveau actuel${perTxt(a)}. Chaque rep en plus est un bonus ; à ${rr.max} en tendance, on monte.` };
  }
  // Séries gardées en réserve : +1 rep sur la 1re série, au moins autant que la dernière fois sur les suivantes
  // (si la 1re série était déjà dure — RPE noté au-dessus de l'objectif — on la refait d'abord sans +1)
  const hard = work[0].rpe && work[0].rpe > g.rpe + CO.hardMargin;
  // gros saut de charge (need > max) : on laisse monter l'objectif jusqu'au seuil, sinon on resterait à max pour toujours
  const t1 = Math.min(Math.max(rr.max, need), r1 + (hard ? 0 : 1));
  const a = per(t1).map((x, i) => i && wr[i] != null ? Math.min(t1, Math.max(Math.min(x, wr[i] + (hard ? 0 : 1)), wr[i])) : x);
  return { kind: 'keep', w: last.top, reps: t1, repsPer: a,
    why: hard ? `Ta 1re série était dure (RPE ${fmt(work[0].rpe)}) : même charge et mêmes reps, pour les faire plus facilement${perTxt(a)}.`
      : `Même charge : vise ${t1} à la 1re série (+1)${perTxt(a)}. À ${Math.max(rr.max, need)} sur la 1re, on monte.` };
}
/** 1RM estimé sur la 1re série de travail d'une séance (la moins faussée par la fatigue des séries). */
function firstE1(h) { const s = h.sets.find(x => x.w === h.top && x.r > 0 && !x.t); return s ? e1rm(s) : 0; }
/** Baisse habituelle des reps d'une série de travail à l'autre (ratio par rapport à la 1re), d'après les 4 dernières séances. */
function dropProfile(H) {
  const R = [];
  H.slice(-4).forEach(h => {
    const top = h.top, w = h.sets.filter(s => s.w === top && s.r > 0 && !s.t);
    if (w.length < 2 || w.every(s => s.p != null && s.r === s.p)) return;   // objectifs suivis à la lettre : pas une vraie baisse
    w.forEach((s, i) => { if (i) (R[i] = R[i] || []).push(Math.min(1, s.r / w[0].r)); });
  });
  const med = a => { const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
  const q = [1];
  for (let i = 1; i < R.length; i++) q.push(R[i] ? Math.min(q[i - 1], med(R[i])) : q[i - 1]);
  return q;
}
const KIND_TAG = {
  up: ['up', '↑ Progression'], catch: ['up', '⏫ Rattrapage'], keep: ['keep', '= Consolider'], deload: ['deload', '↓ Deload'],
  calc: ['calc', '⚙︎ Calculé'], pain: ['deload', '⚠ Gêne'], painstop: ['pain', '⛔ Douleur'], new: ['new', '★ Nouveau'], bw: ['keep', 'Poids du corps'],
};

/* ---------- Échauffement ---------- */
function warmupPlan(ex, ei, exercises) {
  const work = Math.max(0, ...ex.sets.map(s => s.w || 0));
  if (!work) return [];
  const bar = state.settings.bar, withBar = usesPlates(ex.name), step = stepFor(ex.name, work);
  const m = muscleOf(ex.name), eq = equipKind(ex.name);
  const warmed = exercises.slice(0, ei).some(e => muscleOf(e.name) === m && e.sets.some(s => s.done));
  // haltères, machines et poulies : deux paliers légers suffisent (pas de barre à vide)
  const light = eq === 'halteres' || eq === 'machine' || eq === 'poulie';
  const steps = warmed ? [[0.6, 6]] : light ? [[0.5, 10], [0.75, 5]] : !isCompound(ex.name) ? [[0.6, 6]] : goal().warm;
  const out = [];
  steps.forEach(([p, r]) => {
    if (p === 0 && !withBar) return;
    let w = p === 0 ? bar : round(work * p, stepFor(ex.name, work * p));
    if (withBar && w < bar) w = bar;
    if (w <= 0 || w >= work) return;
    if (out.length && w <= out[out.length - 1].w) return;
    out.push({ w, r });
  });
  return out;
}

/* ---------- Autorégulation ---------- */
/** Après un RPE trop haut/bas, ajuste les séries restantes (≈ 3 % par point d'écart). */
/** Vrai si l'exercice est fait à l'échec d'habitude (RPE ≥ 9,5 sur la plupart des séries récentes). */
function failStyle(name) {
  const S = exHistory(name).slice(-3).flatMap(h => h.sets.filter(x => x.rpe));
  return S.length >= 3 && S.filter(x => x.rpe >= 9.5).length >= S.length / 2;
}
function autoregulate(ex, s) {
  const c = cycleInfo();
  if (c && c.deload) return null;
  // à l'échec voulu, un RPE 10 est normal : pas de baisse automatique des séries suivantes
  if (!CO.failAutoreg && s.rpe >= 9.5 && failStyle(ex.name)) return null;
  const diff = s.rpe - targetRPE();
  if (Math.abs(diff) < 1 || !s.w) return null;
  // trop facile : grands sauts pour trouver vite la bonne charge (+20 % à RPE ≤ 5, +10 % à RPE 6)
  const f = s.rpe <= 5 ? 1.2 : s.rpe <= 6 && diff <= -1.5 ? 1.1 : 1 - 0.03 * diff;
  let nw = round(s.w * f, stepFor(ex.name, s.w * f));
  if (f > 1.05 && nw <= s.w) nw = s.w + stepFor(ex.name, s.w);
  if (nw === s.w || nw <= 0) return null;
  let changed = false;
  ex.sets.forEach(x => { if (!x.done && x.w === s.w) { x.w = nw; changed = true; } });
  return changed ? nw : null;
}

/* ---------- Séries par muscle ---------- */
function weeklyMuscleSets(mondayIso = mondayOf(todayISO())) {
  const from = dayN(mondayIso), counts = {};
  state.sessions.forEach(s => {
    const d = dayN(isoOf(s.start));
    if (d < from || d >= from + 7) return;
    s.exercises.forEach(e => { const m = muscleOf(e.name); counts[m] = (counts[m] || 0) + e.sets.length; });
  });
  return counts;
}

/* ---------- Modèles de programmes ---------- */
const TEMPLATES = {
  ppl: { label: 'Push / Pull / Jambes', desc: '3 à 6 séances par semaine', progs: [
    ['Push', ['Développé couché', 'Développé militaire', 'Développé incliné haltères', 'Élévations latérales', 'Extension triceps poulie']],
    ['Pull', ['Tractions', 'Rowing barre', 'Tirage horizontal', 'Face pull', 'Curl biceps']],
    ['Jambes', ['Squat', 'Soulevé de terre roumain', 'Presse à cuisses', 'Leg curl', 'Mollets debout']]] },
  ul: { label: 'Haut / Bas', desc: '4 séances par semaine', progs: [
    ['Haut A', ['Développé couché', 'Rowing barre', 'Développé militaire', 'Tractions', 'Curl biceps', 'Extension triceps poulie']],
    ['Bas A', ['Squat', 'Soulevé de terre roumain', 'Fentes', 'Leg curl', 'Mollets debout']],
    ['Haut B', ['Développé incliné haltères', 'Tirage vertical', 'Élévations latérales', 'Rowing haltère', 'Dips']],
    ['Bas B', ['Soulevé de terre', 'Presse à cuisses', 'Hip thrust', 'Leg extension', 'Crunch']]] },
  fb: { label: 'Full body', desc: '3 séances par semaine', progs: [
    ['Full A', ['Squat', 'Développé couché', 'Rowing barre', 'Élévations latérales', 'Curl biceps']],
    ['Full B', ['Soulevé de terre', 'Développé militaire', 'Tractions', 'Fentes', 'Extension triceps poulie']],
    ['Full C', ['Presse à cuisses', 'Développé incliné haltères', 'Tirage horizontal', 'Leg curl', 'Face pull']]] },
};

function buildProgram(name, exNames) {
  const firstComp = mainIndex(exNames);
  return {
    id: uid(), name,
    exercises: exNames.map((n, i) => { const p = presetFor(n, i === firstComp); return { id: uid(), name: n, sets: p.sets, reps: p.reps, rest: p.rest, superset: false }; }),
  };
}
/** Adapte séries / reps / repos de tous les programmes à l'objectif actuel. */
/**
 * Adapte reps / repos à l'objectif, et les séries à la FRÉQUENCE de chaque muscle :
 * séries par séance = (milieu de la zone hebdo ÷ passages par semaine) ÷ nb d'exercices du muscle dans la séance.
 */
/** Garde une copie des programmes (et réglages liés) avant un recalcul automatique, pour revenir en arrière. */
function snapshotPrograms(label, prevSettings) {
  state.progUndo = { at: Date.now(), label, programs: JSON.parse(JSON.stringify(state.programs)), settings: prevSettings || { goal: state.profile.goal, volume: state.settings.volume } };
}
function restorePrograms() {
  const U = state.progUndo;
  if (!U) return;
  state.programs = U.programs;
  if (U.settings) { if (U.settings.goal) state.profile.goal = U.settings.goal; state.settings.volume = U.settings.volume; }
  state.progUndo = null;
  if (typeof perWeekOf === 'function') perWeekOf.cache = null;
  save();
}
function applyGoalToPrograms() {
  const { freq } = muscleFrequency();
  const [lo, hi] = weeklyZone(), target = (lo + hi) / 2, [cmin, cmax] = vol().clamp;
  state.programs.forEach(p => {
    const firstComp = mainIndex(p.exercises.map(x => x.name));
    const byM = {};
    p.exercises.forEach(x => { const m = muscleOf(x.name); byM[m] = (byM[m] || 0) + 1; });
    p.exercises.forEach((x, i) => {
      const pr = presetFor(x.name, i === firstComp), m = muscleOf(x.name);
      x.reps = pr.reps; x.rest = pr.rest;
      if (m === 'Autre') { x.sets = pr.sets; return; }
      const per = target / (freq[m] || 1) / byM[m];
      x.sets = Math.max(cmin, Math.min(cmax, i === firstComp ? Math.ceil(per) : Math.round(per)));
    });
  });
  save();
}

/* ---------- Cycles (mésocycles) ---------- */
/** {idx, weeks, deload, off, n} : semaine en cours du cycle, décalage de RPE, n° du cycle. */
function cycleInfo() {
  const c = state.settings.cycle;
  if (!c) return null;
  const weeks = c.weeks || 5, w = Math.floor((today() - c.start) / 7);
  const idx = ((w % weeks) + weeks) % weeks, build = weeks - 1, deload = idx === weeks - 1;
  const off = deload ? -1.5 : build <= 1 ? 0 : round(-1 + 1.5 * idx / (build - 1), 0.5);
  return { idx, weeks, deload, off, n: Math.floor(w / weeks) + 1 };
}
/** RPE visé aujourd'hui : celui de l'objectif, modulé par la semaine du cycle. */
function targetRPE() {
  const c = cycleInfo();
  return Math.min(9.5, goal().rpe + vol().rpe + (c ? c.off : 0));
}

/* ---------- Bilan de forme ---------- */
const READINESS = [
  ['sleep', 'Sommeil', [['😴', 'Mauvais', -1], ['😐', 'Moyen', 0], ['😃', 'Bon', 1]]],
  ['energy', 'Énergie', [['🪫', 'Basse', -1], ['🙂', 'Normale', 0], ['⚡', 'Haute', 1]]],
  ['sore', 'Courbatures', [['🥵', 'Fortes', -1], ['🤏', 'Légères', 0], ['✅', 'Aucune', 0]]],
];
function readinessFactor(r) {
  if (!r) return { f: 1, s: 0 };
  const s = (r.sleep || 0) + (r.energy || 0) + (r.sore || 0);
  if (s <= -3) return { f: 0.9, s, txt: 'Forme très basse : charges −10 % aujourd\'hui. Technique et régularité avant tout.' };
  if (s === -2) return { f: 0.95, s, txt: 'Forme basse : charges −5 % aujourd\'hui.' };
  if (s >= 2) return { f: 1, s, up: true, txt: 'Grosse forme : tente une rep de plus que prévu si la technique suit !' };
  return { f: 1, s };
}

/* ---------- Niveaux de force ---------- */
function bodyweightNow() {
  const W = [...state.weights].sort((a, b) => (a.date < b.date ? -1 : 1)), t = today();
  const last7 = W.filter(w => dayN(w.date) > t - 7).map(w => w.kg);
  return last7.length ? sum(last7) / last7.length : (W.length ? W[W.length - 1].kg : null);
}
function strengthLevel(key, e1, bw, sex) {
  const st = STANDARDS[key];
  if (!st || !bw || !e1) return null;
  const th = st[sex === 'F' ? 'F' : 'H'], ratio = e1 / bw;
  const idx = th.filter(t => ratio >= t).length;
  const next = idx < th.length ? th[idx] * bw : null, prev = idx > 0 ? th[idx - 1] * bw : 0;
  return { idx, th, name: LEVEL_NAMES[idx], ratio, next, nextName: LEVEL_NAMES[idx + 1], toNext: next ? next - e1 : 0, pct: next ? Math.max(0, Math.min(1, (e1 - prev) / (next - prev))) : 1 };
}

/* ---------- Badges ---------- */
function badgeStats() {
  const ss = state.sessions, top = {};
  let prs = 0, vol = 0, early = 0, night = 0;
  ss.forEach(s => {
    const h = new Date(s.start).getHours();
    if (h < 8) early++;
    if (h >= 21) night++;
    vol += sessionVolume(s); prs += sessionPRs(s);
    s.exercises.forEach(e => { const k = keyEx(e.name); top[k] = Math.max(top[k] || 0, ...e.sets.map(x => ((x.r || 0) >= 1 ? x.w || 0 : 0))); });
  });
  let best = 0;
  const goalN = state.settings.weeklyGoal || 0;
  if (goalN && ss.length) {
    const counts = new Map();
    ss.forEach(s => { const k = dayN(mondayOf(isoOf(s.start))); counts.set(k, (counts.get(k) || 0) + 1); });
    const first = Math.min(...counts.keys()), cur = dayN(mondayOf(todayISO()));
    let streak = 0;
    for (let w = first; w <= cur; w += 7) {
      if ((counts.get(w) || 0) >= goalN) { streak++; best = Math.max(best, streak); }
      else if (w !== cur) streak = 0;
    }
  }
  return { n: ss.length, streak: best, prs, vol, top, bw: bodyweightNow(), early, night,
    friends: state.friends.length, weighs: state.weights.length, measures: (state.measures || []).length,
    wgoal: typeof weightGoalInfo === 'function' && !!(weightGoalInfo() || {}).reached };
}
/** Débloque les nouveaux badges ; renvoie leurs ids (vide si silent). */
function checkBadges(silent) {
  state.badges = state.badges || {};
  const st = badgeStats(), fresh = [];
  BADGES.forEach(([id, , , , test]) => { if (!state.badges[id] && test(st)) { state.badges[id] = Date.now(); fresh.push(id); } });
  if (fresh.length) save();
  return silent ? [] : fresh;
}
const badgeById = id => BADGES.find(b => b[0] === id);

/* ---------- Remplacements ---------- */
/** Famille de mouvement (pour proposer des remplaçants vraiment équivalents). */
const MOVE_FAMILIES = [
  ['leg-curl', /leg curl|curl (jambe|ischio|allonge|assis)|nordic/], ['leg-ext', /leg extension|extension (jambe|quadri)/],
  ['tirage-h', /rowing|tirage horizontal|t ?bar|seal row|tirage assis/], ['tirage-v', /traction|tirage vertical|pull ?down|chin|tirage poitrine|tirage nuque/],
  ['charniere', /souleve|deadlift|rdl|good morning|hip thrust|pont fessier|extension lombaire|hyperextension/],
  ['pousse-v', /militaire|developpe epaule|shoulder press|arnold|press epaule/],
  ['pousse-h', /developpe couche|developpe incline|developpe decline|incline|chest press|pompe|dips|developpe machine|presse pectoraux/],
  ['squat', /squat|presse|fente|hack|pendul|leg press|split|step up/],
  ['ecarte', /ecarte|pec deck|butterfly|cross ?over/], ['lateral', /elevation laterale|laterale/], ['arriere', /oiseau|arriere epaule|face pull|reverse fly/],
  ['curl', /curl/], ['triceps', /triceps|barre au front|kickback|skull/], ['mollet', /mollet|calf/], ['abdos', /crunch|gainage|releve|abdo|planche|roue/],
];
const moveFamily = name => { const k = keyEx(name); const f = MOVE_FAMILIES.find(([, re]) => re.test(k)); return f ? f[0] : null; };
function alternatives(name, exclude = []) {
  const m = muscleOf(name), k = keyEx(name), set = new Map(), fam = moveFamily(name);
  (LIBRARY[m] || []).forEach(n => set.set(keyEx(n), n));
  allExerciseNames().forEach(n => { if (muscleOf(n) === m) set.set(keyEx(n), n); });
  set.delete(k); exclude.forEach(n => set.delete(keyEx(n)));
  const comp = isCompound(name);
  const score = x => (fam && x.fam === fam ? 4 : 0) + (isCompound(x.name) === comp ? 2 : 0) + (x.last ? 1 : 0);
  return [...set.values()].map(n => ({ name: n, fam: moveFamily(n), last: lastPerf(n) }))
    .filter(x => !fam || !x.fam || x.fam === fam || !comp)   // un rowing ne propose pas un soulevé de terre
    .sort((a, b) => score(b) - score(a));
}

/* v1.6.4 : un exercice qui n'est pas un grand mouvement de force (rowing, tirage…) mais qui avait
   reçu les réglages « principal » repasse en volume. Séries conservées ; reps et repos réglés à la main : on ne touche pas. */
(function fixMainLifts() {
  if (state.settings.mainFix) return;
  try {
    const g = goal(), mains = Object.values(GOALS).map(x => x.main);
    state.programs.forEach(p => p.exercises.forEach(x => {
      if (isBigLift(x.name) || !isCompound(x.name)) return;
      if (!mains.some(m => m.reps === x.reps && m.rest === x.rest)) return;
      x.reps = g.compound.reps; x.rest = g.compound.rest;
    }));
  } catch (e) { /* rien */ }
  state.settings.mainFix = 1; save();
})();
