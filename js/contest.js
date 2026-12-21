'use strict';

/* =========================================================
   Concours entre amis : lancés par les joueurs quand ils veulent,
   partagés via le profil synchronisé (champ « ct »).
   ========================================================= */

/** Force relative juste entre gabarits ET entre hommes et femmes : position sur l'échelle de niveaux
 *  (Débutant → Élite) propre au sexe de chacun. Sans repère pour l'exercice : ratio avec l'écart moyen H/F. */
const sexOf = P => ((P.me ? state.profile.sex : P.sx) === 'F' ? 'F' : 'H');
function relScore(P, name, e1) {
  if (!e1 || !P.bw) return null;
  const sex = sexOf(P), ratio = e1 / P.bw, S = standardFor(name);
  if (S && !S.approx) { const L = strengthLevel(S.key, e1 * S.factor, P.bw, sex); return { score: L.idx + L.pct, ratio, kg: e1, level: L.name, sex }; }
  return { score: ratio * (sex === 'F' ? 1.6 : 1), ratio, kg: e1, sex };
}
const relHtml = R => `${R.level ? `<span class="rel-lvl">${R.level}</span> ` : ''}${fmt(Math.round(R.ratio * 100) / 100)}× <small class="rel-kg">${fmt(round(R.kg, 0.5))} kg${R.sex === 'F' ? ' ♀' : ''}</small>`;
// historique d'un exercice dans un profil partagé : [jour, 1RM estimé, charge max, reps à charge max, tonnage, séries]
const CONTEST_TYPES = {
  lourd: { name: 'Plus lourde charge', short: 'charge max', icon: 'dumbbell',
    val: (P, k, a, b) => best(hIn(P, k, a, b).map(x => x[2]) ), fmt: v => `${fmt(v)} kg` },
  relatif: { name: 'Le plus fort pour son poids', short: 'niveau selon poids de corps et sexe', icon: 'scale', needBw: true,
    val: (P, k, a, b, name) => { const R = relScore(P, name || k, best(hIn(P, k, a, b).map(x => x[1]))); return R ? R.score : null; },
    detail: (P, k, a, b, name) => relHtml(relScore(P, name || k, best(hIn(P, k, a, b).map(x => x[1])))), fmt: v => fmt(v) },
  reps: { name: 'Max de reps en une série', short: 'meilleure série (idéal au poids du corps)', icon: 'flame',
    val: (P, k, a, b) => best(hIn(P, k, a, b).map(x => x[3])), fmt: v => plural(v, 'rep') },
  progres: { name: 'Plus grosse progression', short: 'vs ton niveau d\'avant', icon: 'chartup',
    val: (P, k, a, b) => {
      const cur = best(hIn(P, k, a, b).map(x => x[1])), before = best(hIn(P, k, a - 90, a - 1).map(x => x[1]));
      return cur != null && before ? cur / before - 1 : null;
    }, fmt: v => fmtPct(v) },
  volume: { name: 'Plus gros volume', short: 'tonnage cumulé', icon: 'bars',
    val: (P, k, a, b) => { const h = hIn(P, k, a, b); return h.length ? sum(h.map(x => x[4])) : null; }, fmt: v => fmtK(v) },
};
const best = xs => (xs.length ? Math.max(...xs) : null);
const famOf = n => { const S = standardFor(n); return S && !S.approx ? S.key : null; };
/** Historique d'un exercice, ou de toutes les variantes d'un même mouvement si k = « fam:… ». */
function histOf(P, k) {
  if (!String(k).startsWith('fam:')) return pHist(P, k);
  const f = k.slice(4);
  return Object.values(P.ex || {}).filter(e => famOf(e.n) === f).flatMap(e => e.h || []);
}
const hIn = (P, k, a, b) => histOf(P, k).filter(x => x[0] >= a && x[0] <= b);

/** Classement d'un concours (les absents restent affichés, sans score). */
function contestRank(c, ps = people()) {
  const T = CONTEST_TYPES[c.type];
  if (!T) return [];   // type inconnu (ancienne version) : ignoré plutôt que planter
  return ps.map(P => ({ P, v: T.val(P, c.ex, c.from, c.to, c.name) }))
    .sort((x, y) => (y.v ?? -Infinity) - (x.v ?? -Infinity));
}

/* ---------- Duel de la semaine (automatique) ---------- */
/** Vainqueur d'un concours terminé (null si personne ou égalité en tête). */
function contestWinner(c, ps) {
  const R = contestRank(c, ps);
  return R[0] && R[0].v != null && (!R[1] || R[1].v == null || R[1].v < R[0].v) ? R[0].P : null;
}
/** Palmarès sur 3 mois : concours terminés. */
function palmares(ps) {
  const wins = new Map(), add = P => P && wins.set(P.id, (wins.get(P.id) || 0) + 1);
  const seen = new Set();
  [...(state.contests || []), ...state.friends.flatMap(f => f.ct || [])].forEach(c => {
    if (seen.has(c.id) || c.to >= today() || c.to < today() - 90 || !CONTEST_TYPES[c.type]) return;
    seen.add(c.id); add(contestWinner(c, ps));
  });
  return wins;
}

/* ---------- Concours lancés par les joueurs ---------- */
/** Tous les concours visibles : les miens + ceux de mes amis (dédoublonnés). */
function allContests() {
  const map = new Map();
  (state.contests || []).forEach(c => map.set(c.id, c));
  state.friends.forEach(f => (f.ct || []).forEach(c => { if (!map.has(c.id) && !(state.contestHidden || []).includes(c.id)) map.set(c.id, c); }));
  const t = today();
  return [...map.values()].filter(c => c.to >= t - 5 && CONTEST_TYPES[c.type]).sort((a, b) => (a.to < t) - (b.to < t) || a.to - b.to);
}
/** Concours partagés dans mon profil (ceux que j'ai lancés, encore récents). */
const myContestsForProfile = () => (state.contests || []).filter(c => c.to >= today() - 10).slice(-8);

function contestCardHtml(c, ps) {
  const T = CONTEST_TYPES[c.type], R = contestRank(c, ps), t = today();
  const ended = c.to < t, left = c.to - t, top = R[0] && R[0].v != null && (!R[1] || R[1].v == null || R[1].v < R[0].v) ? R[0] : null;
  const medals = ['🥇', '🥈', '🥉'], wait = R.filter(x => x.v == null);   // 2 « pas encore » ou plus : une seule ligne
  return `<div class="card contest${ended ? ' ended' : ''}">
    <div class="ct-head"><span class="ct-ic">${ic(T.icon)}</span>
      <div style="flex:1;min-width:0"><div class="ct-k">Concours${c.byName ? ' lancé par ' + esc(c.byName) : ''}</div>
        <b class="ct-t">${esc(c.name)}</b><div class="muted" style="font-size:13px">${T.name} · ${T.short}</div></div>
      ${c.by === state.profile.id && !ended ? `<button class="icon-sm" data-action="contest-del" data-id="${esc(c.id)}" aria-label="Annuler">✕</button>` : ''}
      ${c.by !== state.profile.id ? `<button class="icon-sm" data-action="contest-hide" data-id="${esc(c.id)}" aria-label="Masquer">✕</button>` : ''}</div>
    ${(wait.length > 1 ? R.filter(x => x.v != null) : R).map((x, i) => `<div class="rank-row${x.P.me ? ' me' : ''}"><span>${x.v != null ? medals[i] || i + 1 : '·'}</span>${avatar(x.P)}<span class="rank-name">${esc(x.P.name)}${ended && top && top.P === x.P ? ` ${ic('crown')}` : ''}</span><b>${x.v != null ? (T.detail ? T.detail(x.P, c.ex, c.from, c.to, c.name) : T.fmt(x.v)) : '<span class="muted" style="font-weight:500">pas encore</span>'}</b></div>`).join('')}
    ${wait.length > 1 ? `<div class="wait-row">${avPile(wait.map(x => x.P))}<span>${wait.length === R.length
      ? (ended ? '<b>Personne n\'a participé</b>' : `<b>Personne n'a encore de score</b><small>${wait.length} participants · ouvre le bal !</small>`)
      : `<b>${ended ? 'Sans score' : 'Pas encore'}</b><small>${whoNames(wait.map(x => x.P))}</small>`}</span></div>` : ''}
    <div class="ct-foot muted">${ended ? (top ? `Terminé · victoire de <b style="color:var(--text)">${esc(top.P.name)}</b>` : 'Terminé · égalité') : left <= 0 ? 'Dernier jour !' : `Encore ${plural(left + 1, 'jour')} · jusqu'au ${fmtDay(c.to, { weekday: 'short', day: 'numeric', month: 'short' })}`}</div>
  </div>`;
}

function contestForm() {
  const F = ui.contestNew;
  const names = [...new Set([...allExerciseNames(), ...state.friends.flatMap(f => Object.values(f.ex || {}).map(e => e.n))])].sort((a, b) => a.localeCompare(b, 'fr'));
  return `<div class="card contest-form">
    <div class="ex-head"><b>Nouveau concours</b><button class="icon-sm" data-action="contest-new" aria-label="Fermer">✕</button></div>
    <label class="muted" style="font-size:13px">Exercice</label>
    <input id="ct-ex" class="txt" list="ct-ex-names" value="${esc(F.ex || '')}" placeholder="Ex. : Tractions, Développé couché…" autocomplete="off">
    <datalist id="ct-ex-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <label class="muted" style="font-size:13px;display:block;margin-top:10px">Type</label>
    <div class="ct-types">${Object.entries(CONTEST_TYPES).map(([k, T]) => `<button class="chip${F.type === k ? ' on' : ''}" data-action="contest-type" data-t="${k}">${ic(T.icon)} ${T.name}</button>`).join('')}</div>
    <label class="muted" style="font-size:13px;display:block;margin-top:10px">Durée</label>
    <div class="seg seg3">${[[7, '1 semaine'], [14, '2 semaines'], [30, '1 mois']].map(([d, l]) => `<button class="${F.days === d ? 'on' : ''}" data-action="contest-days" data-d="${d}">${l}</button>`).join('')}</div>
    <button class="btn primary" data-action="contest-go" style="margin-top:12px">Lancer le concours</button>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Tes amis le voient automatiquement. Seules les séances faites à partir d'aujourd'hui comptent.</p>
  </div>`;
}

/** Section « Concours » de l'onglet Amis. */
function contestsSection() {
  if (!state.friends.length) return '';
  const ps = people(), list = allContests();
  let h = `<div class="friends-head"><span class="label">Concours</span>${ui.contestNew ? '' : `<button class="btn small" data-action="contest-new">${ic('trophy')} Lancer un concours</button>`}</div>`;
  if (ui.contestNew) h += contestForm();
  h += list.map(c => contestCardHtml(c, ps)).join('');
  if (!list.length && !ui.contestNew) h += `<div class="card contest empty-ct"><b>Aucun concours en cours</b>
    <p class="muted" style="margin:4px 0 10px;font-size:14px">Lance un concours quand tu veux, sur l'exercice de ton choix : tes amis le voient automatiquement.</p>
    <button class="btn small primary" data-action="contest-new" style="margin:0">${ic('trophy')} Lancer un concours</button></div>`;
  const W = palmares(ps);
  h += `<div class="ct-palm">${W.size ? `${ic('crown')} Palmarès 3 mois : ${ps.filter(P => W.get(P.id)).sort((a, b) => W.get(b.id) - W.get(a.id)).map(P => `${esc(P.name)} <b>${W.get(P.id)}</b>`).join(' · ')} · ` : ''}<button class="link" data-action="defis-open">Historique des concours ›</button></div>`;
  return h;
}

Object.assign(actions, {
  'contest-new'() { ui.contestNew = ui.contestNew ? null : { type: 'lourd', days: 7, ex: '' }; render(); },
  'contest-type'(d) { ui.contestNew.ex = ($('#ct-ex') || {}).value || ui.contestNew.ex; ui.contestNew.type = d.t; render(); },
  'contest-days'(d) { ui.contestNew.ex = ($('#ct-ex') || {}).value || ui.contestNew.ex; ui.contestNew.days = +d.d; render(); },
  'contest-go'() {
    const F = ui.contestNew, name = (($('#ct-ex') || {}).value || '').trim();
    if (!name) { toast('Choisis un exercice'); return; }
    const t = today(), c = { id: uid(), ex: keyEx(name), name, type: F.type, from: t, to: t + F.days - 1, by: state.profile.id, byName: state.profile.name || 'Moi', at: Date.now() };
    state.contests = [...(state.contests || []), c];
    ui.contestNew = null; save(); render(); haptic();
    toast(`Concours lancé : ${name} · ${CONTEST_TYPES[c.type].name.toLowerCase()}`, 3000);
    if (typeof pushProfile === 'function') pushProfile();
  },
  async 'contest-del'(d) {
    if (!await askConfirm('Annuler ce concours ?\n\nIl disparaîtra aussi chez tes amis à leur prochaine synchro.', { okText: 'Annuler le concours', danger: true })) return;
    state.contests = (state.contests || []).filter(c => c.id !== d.id); save(); render();
    if (typeof pushProfile === 'function') pushProfile();
  },
  'contest-hide'(d) { state.contestHidden = [...(state.contestHidden || []), d.id]; save(); render(); },
});

/* ---------- Planning partagé : les prochaines séances de chacun ---------- */
/** Mes 8 prochains jours pour le profil partagé : [jour, nom de la séance] ou [jour, 0] pour un repos. */
function myPlanForProfile() {
  try {
    const pr = projection(8);
    return [...pr.entries()].map(([iso, v]) => [dayN(iso), v === 'rest' ? 0 : ((state.programs.find(p => p.id === v) || {}).name || '')]).filter(x => x[1] !== '');
  } catch (e) { return []; }
}
/** Planning d'une personne sur les jours demandés : { jour: {done, plan, rest} }. */
function planOf(P) {
  const t = today(), out = new Map();
  const nx = P.me ? myPlanForProfile() : (P.nx || []);
  nx.forEach(([d, n]) => { if (d >= t) out.set(d, n ? { plan: n } : { rest: true }); });
  (P.s || []).forEach(x => { if (x[0] >= t - 6) out.set(x[0], { done: x[4] || 'Séance' }); });
  return out;
}
const dayWord = d => { const x = d - today(); return x === 0 ? "aujourd'hui" : x === 1 ? 'demain' : fmtDay(d, { weekday: 'long' }); };
/** « Prochaine : Dos / Biceps · demain » sous le nom d'un ami. */
function nextLine(P) {
  if (!P.nx) return '';
  const t = today(), n = P.nx.find(([d, name]) => d >= t && name && !(P.s || []).some(x => x[0] === d));
  return n ? `<div class="next-line">${ic('calendar')} Prochaine : <b>${esc(n[1])}</b> · ${dayWord(n[0])}</div>` : '';
}
const abbr = n => shortName(n);   // même abréviation que ton propre planning
function planGridCard() {
  if (!state.friends.length) return '';
  const ps = people(), t = today(), days = Array.from({ length: 7 }, (_, i) => t + i);
  const plans = ps.map(planOf), shared = ps.map(P => P.me || !!P.nx);
  const st = (i, d) => { const c = plans[i].get(d); return c ? c : shared[i] ? { none: true } : { na: true }; };
  const trains = (i, d) => { const c = st(i, d); return !!(c.done || c.plan); };
  const sel = Math.min(6, Math.max(0, ui.pgDay | 0)), D = days[sel];
  const WD = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const strip = days.map((d, j) => {
    const who = ps.filter((P, i) => trains(i, d)), all = who.length === ps.length && ps.length > 1;
    const dt = new Date(d * 864e5);
    return `<button class="pw-day${j === sel ? ' on' : ''}${all ? ' all' : ''}${j === 0 ? ' today' : ''}" data-action="pg-day" data-j="${j}" aria-pressed="${j === sel}">
      <small>${j === 0 ? 'Auj.' : WD[dt.getUTCDay()]}</small><b>${dt.getUTCDate()}</b>
      <span class="pw-avs">${who.slice(0, who.length > 3 ? 2 : 3).map(P => avatar(P, 'xs')).join('')}${who.length > 3 ? `<i>+${who.length - 2}</i>` : who.length ? '' : '<em>·</em>'}</span>
    </button>`;
  }).join('');
  // séances du jour choisi : qui fait quoi, et qui fait la même chose
  const names = ps.map((P, i) => { const c = st(i, D); return c.done || c.plan || null; });
  const norm = n => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ORD = { done: 0, plan: 1, rest: 2, none: 3, na: 4 };
  const items = ps.map((P, i) => {
    const c = st(i, D), n = names[i];
    const twins = n ? ps.filter((Q, k) => k !== i && names[k] && norm(names[k]) === norm(n)) : [];
    const [cls, icon, txt] = c.done ? ['done', ic('tick'), `<b>${esc(c.done)}</b><small>faite ✅</small>`]
      : c.plan ? ['plan', ic('calendar'), `<b>${esc(c.plan)}</b><small>${sel === 0 ? 'prévue aujourd\'hui' : 'prévue'}</small>`]
      : c.rest ? ['rest', ic('moon'), '<b>Repos</b><small>récupération</small>']
      : c.na ? ['na', '?', `<b>Pas partagé</b><small>planning inconnu</small>`]
      : ['none', '·', '<b>Rien de prévu</b><small>jour libre</small>'];
    return { P, i, cls, html: `<div class="pw-row ${cls}${P.me ? ' me' : ''}">${avatar(P)}<span class="pw-who">${esc(P.me ? 'Toi' : P.name)}</span>
      <span class="pw-st">${txt}</span>${twins.length ? `<span class="pw-twin" title="Même séance que ${esc(twins.map(Q => Q.me ? 'toi' : Q.name).join(', '))}">🤝</span>` : ''}<span class="pw-ic">${icon}</span></div>` };
  });
  // toi d'abord, puis faite > prévue > repos > rien ; les plannings inconnus (2 ou plus) tiennent en une ligne
  const unk = items.filter(x => x.cls === 'na' && !x.P.me), grp = unk.length > 1;
  const rows = items.filter(x => !grp || !unk.includes(x)).sort((a, b) => !!b.P.me - !!a.P.me || ORD[a.cls] - ORD[b.cls] || a.i - b.i).map(x => x.html).join('')
    + (grp ? `<div class="pw-row na pw-unk">${avPile(unk.map(x => x.P))}<span class="pw-st"><b>${unk.length} plannings inconnus</b><small>${whoNames(unk.map(x => x.P))}</small></span><span class="pw-ic">?</span></div>` : '');
  const together = ps.filter((P, i) => trains(i, D)).length;
  const sameGroups = {}; names.forEach((n, i) => { if (n) (sameGroups[norm(n)] = sameGroups[norm(n)] || []).push(i); });
  const same = Object.values(sameGroups).find(g => g.length > 1);
  const tip = same ? `🤝 ${same.map(i => ps[i].me ? 'Toi' : esc(ps[i].name)).join(' et ')} : même séance <b>${esc(names[same[0]])}</b>, entraînez-vous ensemble !`
    : together > 1 ? `💪 ${together} d'entre vous s'entraînent ce jour-là : l'occasion d'y aller ensemble.`
    : together === 1 ? 'Une seule personne s\'entraîne ce jour-là.' : unk.length ? 'Rien de prévu dans les plannings partagés.' : 'Journée calme pour toute la team.';
  return `<span class="label">Planning de la semaine</span>
  <div class="card plan-week">
    <div class="pw-strip">${strip}</div>
    <div class="pw-tip">${tip}</div>
    <div class="pw-list">${rows}</div>
    ${shared.some(s => !s) ? '<div class="muted" style="font-size:12px;margin-top:8px">Pour partager son planning, un ami doit avoir la dernière version de l\'app et un cycle en cours.</div>' : ''}
  </div>`;
}

/* ---------- Historique des concours ---------- */
function viewDefis() {
  const ps = people();
  const ended = [...(state.contests || []), ...state.friends.flatMap(f => f.ct || [])]
    .filter((c, i, a) => a.findIndex(x => x.id === c.id) === i && c.to < today() && CONTEST_TYPES[c.type]).sort((a, b) => b.to - a.to).slice(0, 10);
  const W = palmares(ps);
  return `<button class="back" data-action="defis-close">‹ Amis</button>
    <h2 class="detail-title">Historique des concours</h2>
    ${W.size ? `<div class="card df-palm">${ic('trophy')} <span>Victoires sur 3 mois : ${ps.filter(P => W.get(P.id)).sort((a, b) => W.get(b.id) - W.get(a.id)).map(P => `${esc(P.me ? 'Moi' : P.name)} <b>${W.get(P.id)}</b>`).join(' · ')}</span></div>` : ''}
    <span class="label">Concours terminés</span>
    ${ended.length ? ended.map(c => contestCardHtml(c, ps)).join('') : '<div class="card"><p class="muted" style="margin:0">Aucun concours terminé pour l\'instant.</p></div>'}`;
}
Object.assign(actions, {
  'defis-open'() { ui.amisView = 'defis'; render(); window.scrollTo(0, 0); },
  'defis-close'() { ui.amisView = null; render(); window.scrollTo(0, 0); },
});
