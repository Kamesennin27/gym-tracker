'use strict';

/* =========================================================
   Santé : gênes et douleurs signalées par muscle (l'app adapte
   les séances), et détecteur de déséquilibres musculaires.
   ========================================================= */

/* ---------- Gênes et douleurs ---------- */
// state.pains = { 'Épaules': { lvl: 1 (gêne) | 2 (douleur), since: ts } }
const PAIN_LVL = { 1: 'Gêne', 2: 'Douleur' };
const pains = () => state.pains || {};
const painList = () => Object.entries(pains()).map(([m, p]) => ({ m, ...p })).sort((a, b) => b.lvl - a.lvl);

// zones sollicitées au-delà du muscle principal : l'épaule sur les développés, le bas du dos sur les gros mouvements
const PAIN_EXTRA = { 'Épaules': /d[ée]velopp[ée]|dips|pompe|bench|press/i, 'Dos': /squat|soulev[ée]|good ?morning|rowing barre/i };
/** Gêne qui concerne un exercice (muscle principal ou secondaire), la plus forte. */
function painFor(name) {
  const P = pains();
  if (!Object.keys(P).length) return null;
  const main = muscleOf(name), hit = new Set(musclesOfEx(name));
  Object.entries(PAIN_EXTRA).forEach(([m, re]) => { if (re.test(name)) hit.add(m); });
  let best = null;
  hit.forEach(m => {
    if (!P[m]) return;
    const c = { m, lvl: P[m].lvl, primary: m === main };
    if (!best || c.lvl > best.lvl || (c.lvl === best.lvl && c.primary)) best = c;
  });
  return best;
}
/** Exercices de remplacement qui épargnent les zones douloureuses. */
function painAlternatives(name) {
  const P = pains(), main = muscleOf(name), k = keyEx(name);
  if (P[main] && P[main].lvl >= 2) return [];                   // le muscle visé lui-même fait mal : on saute
  return (LIBRARY[main] || []).filter(n => keyEx(n) !== k && ![...musclesOfEx(n)].some(m => P[m]) && !Object.entries(PAIN_EXTRA).some(([m, re]) => P[m] && re.test(n)))
    .sort((a, b) => (isCompound(a) - isCompound(b))).slice(0, 3);
}
/** Ajuste la prescription d'un exercice selon les gênes (appelé par makeActiveEx). */
function applyPain(presc, name, nSets) {
  const pn = painFor(name);
  if (!pn) return nSets;
  const zone = pn.m.toLowerCase(), step = stepFor(name);
  if (pn.lvl === 1) {
    if (presc.w != null) presc.w = Math.max(step, floorTo(presc.w * 0.8, step));
    presc.kind = 'pain';
    presc.why = `Gêne ${zone} : charge −20 %, reste à RPE 7 maximum et arrête si la gêne monte. Amplitude confortable, tempo contrôlé.`;
    return nSets;
  }
  const alts = painAlternatives(name);
  presc.kind = 'painstop';
  presc.alts = alts;
  if (presc.w != null) presc.w = Math.max(step, floorTo(presc.w * 0.6, step));
  presc.why = pn.primary
    ? `Douleur ${zone} : saute cet exercice aujourd'hui. Si tu tiens à le faire, très léger (−40 %) et sans aucune douleur.`
    : `Douleur ${zone} (sollicité en secondaire) : remplace-le par un exercice qui l'épargne${alts.length ? '' : ', ou saute-le'}.`;
  return Math.max(1, Math.min(nSets, 2));
}
const painBanner = p => {
  const L = p ? [...primaryOfProgram(p)].concat([...musclesOfProgram(p)]).filter((m, i, a) => a.indexOf(m) === i && pains()[m]) : [];
  return L.length ? `<div class="pain-hint">${ic('warn')} ${L.map(m => `${PAIN_LVL[pains()[m].lvl]} ${m.toLowerCase()}`).join(', ')} : les charges de cette séance sont adaptées automatiquement.</div>` : '';
};

function painPanel() {
  const L = painList();
  let h = `<div class="pain-box">`;
  if (L.length) h += L.map(p => {
    const d = today() - dayN(isoOf(p.since));
    return `<div class="pain-row lvl${p.lvl}"><span class="pain-dot"></span><div style="flex:1"><b>${PAIN_LVL[p.lvl]} · ${p.m}</b>
      <div class="muted" style="font-size:12px">depuis ${d <= 0 ? "aujourd'hui" : plural(d, 'jour')}${d >= 10 ? ' · toujours là ? Si ça dure, consulte un pro de santé' : ''}</div></div>
      <button class="btn small" data-action="pain-ok" data-m="${p.m}">C'est passé</button></div>`;
  }).join('');
  if (ui.painPick) {
    const lvl = ui.painLvl || 1;
    h += `<div class="pain-pick">
      <div class="seg" style="margin:0 0 8px"><button class="${lvl === 1 ? 'on' : ''}" data-action="pain-lvl" data-l="1">Gêne légère</button><button class="${lvl === 2 ? 'on' : ''}" data-action="pain-lvl" data-l="2">Douleur</button></div>
      <div class="muted" style="font-size:13px;margin-bottom:6px">Où ça ? (ou touche le muscle sur le personnage)</div>
      <div class="pain-chips">${MUSCLES.filter(m => m !== 'Autre').map(m => `<button class="chip${pains()[m] ? ' on' : ''}" data-action="pain-set" data-m="${m}">${m}</button>`).join('')}</div>
      <button class="btn small ghost" data-action="pain-pick" style="margin:8px 0 0;width:100%">Fermer</button></div>`;
  } else h += `<button class="btn small ${L.length ? 'ghost' : ''}" data-action="pain-pick" style="margin:${L.length ? '8px' : '0'} 0 0;width:100%">${ic('lifebuoy')} Signaler une gêne ou une douleur</button>`;
  return h + '</div>';
}
const painContext = () => { const L = painList(); return L.length ? `Gênes signalées : ${L.map(p => `${PAIN_LVL[p.lvl].toLowerCase()} ${p.m} depuis ${today() - dayN(isoOf(p.since)) <= 0 ? "aujourd'hui" : plural(today() - dayN(isoOf(p.since)), 'jour')}`).join(', ')}. L'app allège déjà les exercices concernés (−20 % pour une gêne, remplacement pour une douleur) : propose des alternatives qui épargnent ces zones.` : ''; };

/* ---------- Déséquilibres ---------- */
const PULL_DELT = /oiseau|face ?pull|arri[èe]re|reverse fly|rear/i;
function balanceSets(days = 28) {
  const from = Date.now() - days * 864e5, S = {};
  let total = 0;
  state.sessions.filter(s => s.start >= from).forEach(s => s.exercises.forEach(e => {
    let m = muscleOf(e.name);
    if (m === 'Épaules' && PULL_DELT.test(e.name)) m = 'Épaules arrière';
    S[m] = (S[m] || 0) + e.sets.length; total += e.sets.length;
  }));
  return { S, total };
}
function imbalances() {
  const { S, total } = balanceSets();
  const first = state.sessions.length ? state.sessions[0].start : Date.now();
  if (total < 30 || Date.now() - first < 14 * 864e5) return null;
  const g = m => S[m] || 0;
  const push = g('Pectoraux') + g('Épaules'), pull = g('Dos') + g('Épaules arrière');
  const pairs = [
    { a: 'Pousser', b: 'Tirer', va: push, vb: pull, lo: 0.8, hi: 1.2, hint: 'Pecs et épaules avant contre dos et arrière d\'épaules. Trop pousser arrondit les épaules et fragilise l\'articulation.',
      fix: d => d > 0 ? 'Ajoute 3-4 séries de tirage (rowing, face pull, oiseau) par semaine.' : 'Ton dos est bien servi : tu peux remonter un peu les pecs.' },
    { a: 'Quadriceps', b: 'Ischios', va: g('Quadriceps'), vb: g('Ischios'), lo: 0.9, hi: 1.6, hint: 'Des ischios trop faibles face aux quadriceps augmentent le risque de blessure au genou et aux ischios.',
      fix: d => d > 0 ? 'Ajoute du leg curl ou du soulevé de terre roumain.' : 'Remets un peu de squat ou de presse.' },
    { a: 'Pectoraux', b: 'Dos', va: g('Pectoraux'), vb: g('Dos'), lo: 0.7, hi: 1.15, hint: 'En général on travaille le dos au moins autant que les pecs.',
      fix: d => d > 0 ? 'Une série de tirage pour chaque série de pecs.' : 'Les pecs sont un peu en retrait.' },
    { a: 'Biceps', b: 'Triceps', va: g('Biceps'), vb: g('Triceps'), lo: 0.6, hi: 1.5, hint: 'Le triceps fait 2/3 du volume du bras : il mérite au moins autant de travail.',
      fix: d => d > 0 ? 'Ajoute du travail triceps (poulie, barre au front).' : 'Ajoute un peu de curl.' },
  ].filter(p => p.va + p.vb >= 8).map(p => {
    const r = p.vb ? p.va / p.vb : 9, dev = r > p.hi ? 1 : r < p.lo ? -1 : 0;
    const far = r > p.hi * 1.25 || r < p.lo / 1.25;
    const txt = dev > 0 ? `${p.a === 'Pousser' ? 'Tu pousses' : `${p.a} :`} ${fmt(Math.round((r - 1) * 100))} % de plus ${p.a === 'Pousser' ? 'que tu ne tires' : `que ${p.b.toLowerCase()}`}`
      : dev < 0 ? `${p.b === 'Tirer' ? 'Tu tires' : `${p.b} :`} ${fmt(Math.round((1 / r - 1) * 100))} % de plus ${p.b === 'Tirer' ? 'que tu ne pousses' : `que ${p.a.toLowerCase()}`}` : 'Équilibré';
    const short = dev > 0 ? `${p.a} +${fmt(Math.round((r - 1) * 100))} %` : dev < 0 ? `${p.b} +${fmt(Math.round((1 / r - 1) * 100))} %` : 'Équilibré';
    return { ...p, r, dev, level: dev ? (far ? 'alert' : 'warn') : 'ok', txt, short, fixTxt: dev ? p.fix(dev) : '' };
  });
  const core = ['Pectoraux', 'Dos', 'Épaules', 'Quadriceps', 'Ischios', 'Biceps', 'Triceps'];
  const neglected = core.filter(m => !g(m) && !(m === 'Épaules' && g('Épaules arrière')));
  return { pairs, neglected, S, total };
}
function balanceCard() {
  const I = imbalances();
  if (!I) return '';
  const bad = I.pairs.filter(p => p.level !== 'ok').length + I.neglected.length;
  return `<span class="label">Équilibre musculaire · 4 semaines</span><div class="card balance">
    <div class="muted" style="font-size:13px;margin-bottom:6px">${bad ? `${plural(bad, 'point')} à surveiller` : 'Rien à signaler : ton entraînement est équilibré'} · en séries par semaine</div>
    ${I.pairs.map(p => {
      const pos = p.va / (p.va + p.vb), lo = p.lo / (1 + p.lo), hi = p.hi / (1 + p.hi);
      return `<div class="bal-row ${p.level}">
        <div class="bal-top"><span>${p.a} <b>${fmt(Math.round(p.va / 4 * 10) / 10)}</b></span><span class="bal-st">${p.level === 'ok' ? ic('check') : ic('warn')} ${p.short}</span><span><b>${fmt(Math.round(p.vb / 4 * 10) / 10)}</b> ${p.b}</span></div>
        <div class="bal-bar"><i class="bal-zone" style="left:${(lo * 100).toFixed(1)}%;width:${((hi - lo) * 100).toFixed(1)}%"></i><i class="bal-mid"></i><b style="left:${(pos * 100).toFixed(1)}%"></b></div>
        ${p.level !== 'ok' ? `<div class="bal-fix"><b>${esc(p.txt)}.</b> ${esc(p.fixTxt)} <span class="muted">${esc(p.hint)}</span></div>` : ''}
      </div>`;
    }).join('')}
    ${I.neglected.length ? `<div class="bal-neg">${ic('warn')} Rien depuis 4 semaines : <b>${I.neglected.join(', ')}</b></div>` : ''}
  </div>`;
}
/** Alerte discrète sur l'accueil (une fois par semaine, masquable). */
function balanceNudge() {
  const I = imbalances();
  if (!I) return '';
  const p = I.pairs.find(x => x.level === 'alert');
  const wk = mondayOf(todayISO());
  if (!p || state.balDismiss === wk) return '';
  return `<div class="card bal-nudge"><span class="bal-n-ic">${ic('scale')}</span><div style="flex:1;min-width:0"><b>${esc(p.txt)}</b>
    <div class="muted" style="font-size:13px">${esc(p.fixTxt)}</div></div>
    <div class="bal-n-btns"><button class="btn small" data-action="bal-see">Voir</button><button class="btn small ghost" data-action="bal-hide" aria-label="Masquer ce conseil">✕</button></div></div>`;
}
const balanceContext = () => {
  const I = imbalances();
  if (!I) return '';
  const L = I.pairs.filter(p => p.level !== 'ok').map(p => p.txt);
  if (I.neglected.length) L.push(`rien depuis 4 semaines pour ${I.neglected.join(', ')}`);
  return L.length ? `Déséquilibres détectés (4 semaines) : ${L.join(' ; ')}.` : 'Équilibre musculaire correct sur 4 semaines.';
};

Object.assign(actions, {
  'pain-pick'() { ui.painPick = !ui.painPick; render(); },
  'pain-lvl'(d) { ui.painLvl = +d.l; render(); },
  'pain-set'(d) {
    state.pains = state.pains || {};
    const lvl = ui.painLvl || 1, cur = state.pains[d.m];
    if (cur && cur.lvl === lvl) delete state.pains[d.m];
    else state.pains[d.m] = { lvl, since: cur ? cur.since : Date.now() };
    save(); haptic(); render();
    if (state.pains[d.m]) toast(`${PAIN_LVL[lvl]} ${d.m.toLowerCase()} notée : les séances s'adaptent`, 2600);
  },
  'pain-ok'(d) { delete (state.pains || {})[d.m]; save(); render(); toast(`${d.m} : bon retour à 100 %`); },
  'bal-see'() { ui.tab = 'progres'; ui.progMode = 'vue'; render(); setTimeout(() => { const el = document.querySelector('.balance'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80); },
  'bal-hide'() { state.balDismiss = mondayOf(todayISO()); save(); render(); },
});

/* ---------- Carte des muscles en direct (séance en cours) ---------- */
/** Séries faites / prévues par muscle dans la séance : muscle principal 1, secondaire 0,5. */
function sessionMuscleSets(a = state.active) {
  const done = {}, plan = {};
  (a ? a.exercises : []).forEach(e => {
    const main = muscleOf(e.name);
    musclesOfEx(e.name).forEach(m => {
      const f = m === main ? 1 : 0.5;
      plan[m] = (plan[m] || 0) + f * e.sets.length;
      done[m] = (done[m] || 0) + f * e.sets.filter(s => s.done).length;
    });
  });
  return { done, plan };
}
function liveMuscleCard() {
  const a = state.active;
  if (!a || !a.exercises.length) return '';
  const { done, plan } = sessionMuscleSets(a);
  const rgb = (getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb') || '74, 222, 128').trim();
  const color = (v, m) => (v > 0 ? `rgba(${rgb},${(0.35 + 0.65 * Math.min(1, v / 6)).toFixed(2)})` : plan[m] ? '#33403a' : '#46524b');
  const opts = { color, action: 'live-muscle' };
  const rows = Object.keys(plan).filter(m => plan[m] >= 1).sort((x, y) => plan[y] - plan[x]);
  if (ui.liveMap !== true) return `<button class="card live-map-mini" data-action="live-map">${ic('person')} Muscles du jour : ${rows.map(m => `${m} <b>${fmt(Math.round(done[m] * 10) / 10)}</b>`).join(' · ')} <span class="muted">▾</span></button>`;
  return `<div class="card live-map">
    <div class="ex-head"><b>Muscles du jour</b><button class="link" data-action="live-map">Réduire ▴</button></div>
    <div class="live-map-row">
      <div class="live-bodies">${anatomy('front', done, opts)}${anatomy('back', done, opts)}</div>
      <div class="live-list">${rows.map(m => {
        const over = done[m] > 11;
        return `<div class="${done[m] >= plan[m] ? 'full' : ''}${over ? ' over' : ''}"><span>${m}</span><b>${fmt(Math.round(done[m] * 10) / 10)}<small>/${fmt(Math.round(plan[m] * 10) / 10)}</small></b></div>`;
      }).join('')}</div>
    </div>
    <div class="muted" style="font-size:12px">Séries faites / prévues · une série compte pour moitié sur les muscles secondaires</div>
  </div>`;
}
Object.assign(actions, {
  'live-map'() { ui.liveMap = ui.liveMap !== true; render(); },
  'live-muscle'(d) {
    const { done, plan } = sessionMuscleSets();
    const v = done[d.m] || 0, p = plan[d.m] || 0;
    toast(p ? `${d.m} : ${fmt(Math.round(v * 10) / 10)} série${v >= 2 ? 's' : ''} sur ${fmt(Math.round(p * 10) / 10)} prévues${v > 11 ? ' · au-delà de ~11 par séance, les gains plafonnent' : ''}` : `${d.m} : pas au programme aujourd'hui`, 3200);
  },
});
