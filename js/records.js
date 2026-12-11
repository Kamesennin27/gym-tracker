'use strict';
/* =========================================================
   Bilan de fin de séance (muscles de la semaine, prochaine fois)
   et suivi « prévu par le coach / réalisé » sur chaque exercice.
   ========================================================= */

/** Série de travail (pas un bonus dégressif / rest-pause, pas une série au temps ou cardio). */
const recWork = s => s && !s.t && !s.u && (s.r || 0) > 0;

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
