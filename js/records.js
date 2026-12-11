'use strict';
/* =========================================================
   Records par type (charge, force, reps, volume) avec leur animation,
   bilan de fin de séance (muscles de la semaine, prochaine fois)
   et suivi « prévu par le coach / réalisé » sur chaque exercice.
   ========================================================= */

/* ---------- Types de records ---------- */
const REC = {
  load: { t: 'RECORD DE CHARGE', ico: '🏋️', lbl: 'Charge' },
  e1rm: { t: 'RECORD DE FORCE', ico: '💪', lbl: 'Force' },
  reps: { t: 'RECORD DE REPS', ico: '🔁', lbl: 'Reps' },
  vol: { t: 'RECORD DE VOLUME', ico: '📦', lbl: 'Volume' },
};
/** Série de travail (pas un bonus dégressif / rest-pause, pas une série au temps ou cardio). */
const recWork = s => s && !s.t && !s.u && (s.r || 0) > 0;

/** Record battu par la série s, comparée aux séries d'avant (historique + séries déjà faites).
 *  Priorité : charge > force (1RM estimé) > reps à cette charge. null si aucun. */
function setRecord(prior, s, isE1PR) {
  if (!recWork(s) || !prior.length) return null;
  const P = prior.filter(recWork);
  if (!P.length) return null;
  const maxW = Math.max(...P.map(x => x.w || 0));
  if ((s.w || 0) > 0 && maxW > 0 && s.w > maxW) return { k: 'load', v: s.w, prev: maxW };
  if (isE1PR) return { k: 'e1rm' };
  const heavier = P.filter(x => (x.w || 0) >= (s.w || 0));
  if (heavier.length) {
    const mr = Math.max(...heavier.map(x => x.r || 0));
    if (s.r > mr) return { k: 'reps', v: s.r, prev: mr };
  }
  return null;
}

/** Record pendant la séance, pour la série si de l'exercice actif ex. */
function liveRecord(ex, si) {
  const s = ex.sets[si];
  const prior = exHistory(ex.name).flatMap(h => h.sets).concat(ex.sets.filter((x, i) => i !== si && x.done && i < si));
  const R = setRecord(prior, s, s.pr);
  if (!R) return null;
  if (R.k === 'e1rm') { const hb = exBest(ex); R.prev = hb; R.v = e1rm(s); }
  // un seul record de reps annoncé par exercice et par séance (sinon chaque série en annoncerait un)
  if (R.k === 'reps') { if (ex.recReps) return null; ex.recReps = true; }
  return R;
}

/** Animation du record (chaque type a la sienne). */
function recFlash(R, ex, s) {
  const N = esc(ex.name);
  if (R.k === 'load') {
    prFlash(REC.load.t, `${N} · jamais soulevé aussi lourd (avant ${fmt(R.prev)} kg)`, { kind: 'load', big: `${fmt(s.w)}<i>kg</i>`, sub: `+${fmt(Math.round((s.w - R.prev) * 100) / 100)} kg` });
    confetti(); hapticPattern('pr');
  } else if (R.k === 'e1rm') {
    prFlash(REC.e1rm.t, `${N} · ${fmt(s.w)} kg × ${s.r}`, { kind: 'e1rm', from: round(R.prev, 0.5), to: round(R.v, 0.5), unit: 'kg', sub: 'max estimé sur 1 rép.' });
    confetti(); hapticPattern('pr');
  } else {
    prFlash(REC.reps.t, `${N} · jamais autant de reps à ${fmt(s.w)} kg ou plus`, { kind: 'reps', from: R.prev, to: R.v, unit: 'reps', sub: `avant : ${R.prev} reps` });
    hapticPattern('set'); setTimeout(() => hapticPattern('set'), 180);
  }
}

/** Records d'une séance terminée : [{ ex, k, v, prev, s }], au plus un par type et par exercice. */
function sessionRecords(s) {
  const out = [];
  s.exercises.forEach(e => {
    if (exKind(e.name) !== 'reps') return;
    const prior = exHistory(e.name).filter(h => h.date < s.start);
    if (!prior.length) return;   // première fois : pas un record
    const P = prior.flatMap(h => h.sets), work = e.sets.filter(recWork);
    if (!work.length) return;
    const mw = Math.max(...work.map(x => x.w || 0)), pw = Math.max(0, ...P.filter(recWork).map(x => x.w || 0));
    const got = new Set();
    if (mw > 0 && pw > 0 && mw > pw) { out.push({ ex: e.name, k: 'load', v: mw, prev: pw }); got.add('load'); }
    const be = Math.max(...e.sets.map(e1rm)), pb = Math.max(0, ...prior.map(h => h.best || 0));
    if (pb > 0 && be > pb + 1e-6) { out.push({ ex: e.name, k: 'e1rm', v: be, prev: pb }); got.add('e1rm'); }
    if (!got.size) {
      // reps : le plus gros gain de reps à charge égale ou plus lourde
      let best = null;
      work.forEach(x => {
        const hv = P.filter(y => recWork(y) && (y.w || 0) >= (x.w || 0));
        if (!hv.length) return;
        const mr = Math.max(...hv.map(y => y.r)), d = x.r - mr;
        if (d > 0 && (!best || d > best.d)) best = { d, v: x.r, prev: mr, w: x.w };
      });
      if (best) out.push({ ex: e.name, k: 'reps', v: best.v, prev: best.prev, w: best.w });
    }
    const vo = volumeOf(work), pv = Math.max(0, ...prior.map(h => volumeOf(h.sets.filter(recWork))));
    // volume : seulement s'il n'y a pas déjà un record plus parlant sur cet exercice (sinon la liste s'allonge)
    if (!got.size && !out.some(r => r.ex === e.name) && prior.length >= 2 && pv > 0 && vo > pv * 1.005) out.push({ ex: e.name, k: 'vol', v: vo, prev: pv });
  });
  return out;
}

function recordsHtml(s) {
  const R = sessionRecords(s);
  if (!R.length) return '';
  const line = (r, i) => {
    const T = REC[r.k], d = r.prev ? (r.v - r.prev) / r.prev : 0;
    const val = r.k === 'load' ? `${fmt(r.v)} kg <span class="muted">(avant ${fmt(r.prev)})</span>`
      : r.k === 'e1rm' ? `1RM ≈ ${fmt(round(r.v, 0.5))} kg <span class="muted">(avant ${fmt(round(r.prev, 0.5))})</span>`
      : r.k === 'reps' ? `${r.v} reps à ${fmt(r.w)} kg <span class="muted">(avant ${r.prev})</span>`
      : `${fmtK(r.v)} <span class="muted">(avant ${fmtK(r.prev)})</span>`;
    return `<div class="rec-l rec-${r.k}" style="animation-delay:${0.25 + i * 0.12}s"><span class="rec-i">${T.ico}</span>
      <div><small>${T.lbl} · ${esc(r.ex)}</small><b>${val}</b>${r.k === 'vol' ? `<span class="rec-bar"><i style="--to:${Math.min(100, 100 / (1 + d)).toFixed(1)}%"></i></span>` : ''}</div>
      <span class="rec-d">+${fmtPct(d).replace(/^\+/, '')}</span></div>`;
  };
  return `<div class="rec-box"><div class="rec-h">🏆 ${plural(R.length, 'record')}</div>${R.map(line).join('')}</div>`;
}

/* ---------- Bilan : muscles de la semaine ---------- */
function weekMusclesHtml(s) {
  const counts = weeklyMuscleSets(mondayOf(isoOf(s.start))), [lo, hi] = weeklyZone();
  const ms = [...new Set(s.exercises.filter(e => exKind(e.name) === 'reps').map(e => muscleOf(e.name)))].filter(m => m !== 'Autre');
  if (!ms.length) return '';
  const max = Math.max(hi * 1.25, ...ms.map(m => counts[m] || 0));
  const row = m => {
    const v = counts[m] || 0, st = v < lo ? 'lo' : v <= hi ? 'ok' : 'hi';
    const txt = st === 'lo' ? `encore ${lo - v} pour la zone` : st === 'ok' ? 'dans la zone ✓' : 'au-dessus de la zone';
    return `<div class="wm-r"><span class="wm-n">${esc(m)}</span>
      <span class="wm-b"><span class="wm-z" style="left:${(lo / max * 100).toFixed(1)}%;width:${((hi - lo) / max * 100).toFixed(1)}%"></span><i class="wm-${st}" style="--to:${(v / max * 100).toFixed(1)}%"></i></span>
      <span class="wm-v"><b>${v}</b> <small>${txt}</small></span></div>`;
  };
  return `<div class="wm"><div class="wm-h">Cette semaine · séries par muscle <span class="muted">(zone ${lo}–${hi})</span></div>${ms.map(row).join('')}</div>`;
}

/* ---------- Bilan : la prochaine fois ---------- */
function nextTimeHtml(s) {
  const L = s.exercises.filter(e => exKind(e.name) === 'reps').map(e => {
    const { rr, sets } = programRepsFor(e.name), P = prescribe(e.name, rr, sets);
    if (!P || P.w == null || !P.reps) return '';
    const [cls, lbl] = KIND_TAG[P.kind] || KIND_TAG.keep;
    return `<div class="nt-r"><span class="nt-n">${esc(e.name)}</span><b>${fmt(P.w)} kg × ${P.repsPer ? P.repsPer[0] : P.reps}</b><span class="tag ${cls}">${lbl}</span></div>`;
  }).filter(Boolean);
  return L.length ? `<div class="nt"><div class="wm-h">La prochaine fois</div>${L.join('')}</div>` : '';
}

/* ---------- Prévu par le coach / réalisé ---------- */
/** Objectif de 1re série que le coach aurait donné avant la séance s (reconstitué si la séance ne l'a pas gardé). */
function coachTargetBefore(name, s, i) {
  const saved = state.sessions, rev = DATA_REV;
  try {
    state.sessions = saved.filter(x => x.start < s.start);
    DATA_REV = -(++coachTargetBefore.n);   // caches à part : jamais confondus avec les vrais
    const { rr, sets } = programRepsFor(name), P = prescribe(name, rr, sets, s.exercises.slice(0, i));
    return P && P.w != null && P.reps ? [P.w, P.repsPer ? P.repsPer[0] : P.reps] : null;
  } catch (e) { return null; } finally { state.sessions = saved; DATA_REV = rev; }
}
coachTargetBefore.n = 0;

/** [{ day, tw, tr, w, r, hit, rebuilt }] sur les 12 dernières séances de l'exercice. */
function coachTrack(name) {
  const c = coachTrack.c;
  if (c && c.name === name && c.rev === DATA_REV && c.n === state.sessions.length) return c.v;
  const k = keyEx(name), out = [], Hf = exHistory(name), A = Hf.slice(-12);
  A.forEach((h, j) => {
    if (j === 0 && Hf.length === A.length) return;   // 1re séance de l'exercice : pas d'objectif
    const s = state.sessions.find(x => x.id === h.id);
    if (!s) return;
    const i = s.exercises.findIndex(x => keyEx(x.name) === k), e = s.exercises[i];
    const f = e.sets.find(recWork);
    if (!f || !f.w) return;
    const z = e.z || coachTargetBefore(name, s, i);
    if (!z || !z[0]) return;
    const te = z[0] * (1 + z[1] / 30), re = f.w * (1 + f.r / 30);
    out.push({ day: h.day, tw: z[0], tr: z[1], w: f.w, r: f.r, te, re, hit: re >= te * 0.985, rebuilt: !e.z });
  });
  coachTrack.c = { name, rev: DATA_REV, n: state.sessions.length, v: out };
  return out;
}

function coachTrackHtml(name) {
  const T = coachTrack(name);
  if (T.length < 2) return '';
  const hits = T.filter(x => x.hit).length, rate = hits / T.length;
  const g0 = T.slice(0, 3).map(x => x.re), g1 = T.slice(-3).map(x => x.re);
  const prog = (sum(g1) / g1.length) / (sum(g0) / g0.length) - 1;
  const word = rate >= 0.75 && prog > 0.005 ? `Le coach est bien calé : tu tiens ses objectifs et ton max monte (${fmtPct(prog)}).`
    : rate >= 0.75 ? 'Tu tiens les objectifs. Si c\'est trop facile, note le RPE : le coach montera plus vite.'
    : rate < 0.5 ? 'Objectifs souvent manqués : le coach s\'ajuste sur tes séances. Si ça dure, note le RPE ou baisse le volume.'
    : `Objectifs tenus une fois sur ${Math.max(1, Math.round(1 / rate))} environ : normal, le coach vise juste au-dessus de ton niveau.`;
  const pts = k => T.map(x => ({ x: x.day, y: x[k] }));
  const rows = T.slice(-6).reverse().map(x => `<div class="ct-r"><span class="muted">${fmtDay(x.day)}</span>
      <span>${x.rebuilt ? '≈ ' : ''}${fmt(x.tw)}×${x.tr}</span><span><b>${fmt(x.w)}×${x.r}</b></span><span class="ct-h ${x.hit ? 'y' : 'n'}">${x.hit ? '✓' : '✗'}</span></div>`).join('');
  return `<span class="label">Prévu par le coach / réalisé</span><div class="card ct">
    <div class="ct-top"><div><b class="ct-big">${hits}/${T.length}</b><small>objectifs tenus</small></div><p>${word}</p></div>
    ${chart({ series: [{ label: 'Objectif du coach', pts: pts('te'), color: '#9aa3b2', dash: true }, { label: 'Réalisé (1re série)', pts: pts('re'), color: COLORS[0] }], aria: 'Objectif du coach et réalisé' })}
    <div class="ct-r ct-hd"><span>Date</span><span>Prévu</span><span>Fait</span><span></span></div>${rows}
    <p class="muted" style="font-size:12px;margin:8px 0 0">Comparé sur la 1re série, en max estimé (charge × reps). Au-dessus de la ligne pointillée : objectif battu.${T.some(x => x.rebuilt) ? ' ≈ : objectif reconstitué (séance faite avant cette fonction).' : ''}</p>
  </div>`;
}
