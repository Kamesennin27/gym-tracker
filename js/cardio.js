'use strict';
/* ==========================================================================
   Cardio & calories
   - kcal estimées quand elles ne sont pas notées : MET de l'activité × intensité × poids × durée
     (course / marche avec la distance : ≈ 1 kcal (course) ou 0,6 kcal (marche) par kg et par km) ;
   - séance de muscu : ≈ 4,5 MET sur le temps hors cardio ;
   - allure (min/km), vitesse (km/h) ou allure natation (/100 m) ;
   - records par activité (durée, distance, allure, kcal), carte « Cardio » dans Progrès,
     fiche détaillée d'une activité cardio.
   Les kcal estimées sont toujours marquées « ≈ ».
   ========================================================================== */
const CARDIO_MET = [
  [/course|courir|running|run\b|footing|jogging|sprint|fractionn/i, 9.8, 'run'],
  [/tapis/i, 8.5, 'run'],
  [/v[ée]lo|bike|biking|cyclisme|spinning|aquabike/i, 7.5, 'bike'],
  [/rameur|row/i, 7, 'row'],
  [/elliptique/i, 5.5, ''],
  [/natation|nage|aquagym/i, 7, 'swim'],
  [/corde/i, 11, ''],
  [/stepper|escalier|stair/i, 8.5, ''],
  [/hiit|tabata|burpee/i, 8, ''],
  [/boxe|kick/i, 7.8, ''],
  [/zumba|danse/i, 6, ''],
  [/marche|rando|trottinette|roller/i, 4.3, 'walk'],
  [/tennis|padel|badminton|squash|foot|basket|hand/i, 7, ''],
];
function cardioType(name) {
  const n = String(name || ''), m = CARDIO_MET.find(([re]) => re.test(n));
  // « tapis de marche » / « marche inclinée sur tapis » : c'est de la marche
  if (m && m[2] === 'run' && /marche/i.test(n)) return { met: 5, t: 'walk' };
  return m ? { met: m[1], t: m[2] } : { met: 6, t: '' };
}
const kgNow = () => (typeof bodyweightNow === 'function' && bodyweightNow()) || (state.profile && state.profile.sex === 'F' ? 62 : 75);
const IT_F = [1, .6, .8, 1, 1.25, 1.5];
/** kcal d'un bloc de cardio (estimées si pas notées). */
function estKcal(name, s, kg = kgNow()) {
  const min = +s.r || 0; if (!min) return 0;
  const T = cardioType(name);
  if (s.km && (T.t === 'run' || T.t === 'walk')) return Math.round(kg * s.km * (T.t === 'run' ? 1 : .6));
  return Math.round(T.met * (IT_F[s.it || 0] || 1) * kg * min / 60);
}
const setKcal = (name, s) => s.kcal || estKcal(name, s);
const isCardioEx = e => exKind(e.name) === 'cardio' || e.sets.some(x => x.u === 'min');
/** Cardio d'une séance : minutes, km, kcal (notées + estimées). */
function cardioOf(s) {
  let min = 0, km = 0, kcal = 0, est = false;
  s.exercises.forEach(e => { if (!isCardioEx(e)) return; e.sets.forEach(x => {
    if (x.u && x.u !== 'min') return;
    min += +x.r || 0; km += +x.km || 0;
    if (x.kcal) kcal += x.kcal; else { kcal += estKcal(e.name, x); est = true; }
  }); });
  return { min, km: Math.round(km * 100) / 100, kcal: Math.round(kcal), est };
}
/** Dépense d'une séance : cardio + muscu (≈ 4,5 MET sur le temps restant). */
const sessionKcal = memo(s => {
  const c = cardioOf(s), lifts = s.exercises.filter(e => !isCardioEx(e));
  let lift = 0;
  if (lifts.length) {
    const dur = s.end > s.start ? Math.min(240, (s.end - s.start) / 6e4) : 0;
    const liftMin = dur ? Math.max(0, dur - c.min) : sum(lifts.map(e => e.sets.length)) * 2.5;
    lift = 4.5 * kgNow() * liftMin / 60;
  }
  return { total: Math.round(c.kcal + lift), cardio: c.kcal, lift: Math.round(lift), c, est: c.est || lift > 0 };
}, s => `${s.id}:${s.end}`);
const fmtKcal = (v, est = true) => `${est ? '≈ ' : ''}${fmt(Math.round(v))} kcal`;

/** Allure (course, marche), vitesse (vélo…) ou allure /100 m (natation). */
function paceStr(km, min, name) {
  if (!km || !min) return '';
  const T = name ? cardioType(name).t : null, sp = km / (min / 60);
  const mmss = x => { let m = Math.floor(x), sec = Math.round((x - m) * 60); if (sec === 60) { m++; sec = 0; } return `${m}'${String(sec).padStart(2, '0')}`; };
  if (T === 'swim') return `${mmss(min / (km * 10))}/100 m`;
  if (T === 'bike' || T === 'row' || (!T && sp >= 16) || (T === '' && sp >= 16)) return `${fmt1(sp)} km/h`;
  return `${mmss(min / km)}/km`;
}
/** Plus c'est petit, mieux c'est (allure) — sauf vitesse, où on compare les km/h. */
const paceVal = (km, min) => (km && min ? min / km : null);

/* ---------- Records par activité ---------- */
function cardioHist(name, before = Infinity) {
  const k = keyEx(name), out = [];
  state.sessions.forEach(s => { if (s.start >= before) return; s.exercises.forEach(e => { if (keyEx(e.name) !== k) return;
    e.sets.forEach(x => { if (x.u === 'min' || !x.u) out.push({ s, x, name: e.name }); }); }); });
  return out;
}
function cardioBest(list) {
  const B = { min: null, km: null, pace: null, kcal: null };
  list.forEach(o => {
    const x = o.x, kc = setKcal(o.name, x);
    if (x.r && (!B.min || x.r > B.min.x.r)) B.min = o;
    if (x.km && (!B.km || x.km > B.km.x.km)) B.km = o;
    const p = x.km >= 1 ? paceVal(x.km, x.r) : null;
    if (p && (!B.pace || p < paceVal(B.pace.x.km, B.pace.x.r))) B.pace = o;
    if (kc && (!B.kcal || kc > B.kcal.kc)) B.kcal = { ...o, kc };
  });
  return B;
}
/** Records de cardio battus pendant une séance (comparés aux séances d'avant). */
function cardioPRs(s) {
  const out = [];
  s.exercises.forEach(e => {
    if (!isCardioEx(e)) return;
    const prev = cardioHist(e.name, s.start); if (prev.length < 1) return;
    const P = cardioBest(prev), N = cardioBest(e.sets.map(x => ({ s, x, name: e.name })));
    if (N.km && P.km && N.km.x.km > P.km.x.km) out.push([e.name, `plus longue distance : ${fmt(N.km.x.km)} km`]);
    else if (N.min && P.min && N.min.x.r > P.min.x.r) out.push([e.name, `plus longue durée : ${N.min.x.r} min`]);
    if (N.pace && P.pace && paceVal(N.pace.x.km, N.pace.x.r) < paceVal(P.pace.x.km, P.pace.x.r)) out.push([e.name, `meilleure allure : ${paceStr(N.pace.x.km, N.pace.x.r, e.name)}`]);
  });
  return out;
}

/* ---------- Vues ---------- */
/** Bloc calories du résumé de séance. */
function summaryKcalHtml(s) {
  const K = sessionKcal(s); if (!K.total) return '';
  const c = K.c, prs = cardioPRs(s);
  const parts = [K.lift ? `${fmt(K.lift)} muscu` : '', K.cardio ? `${fmt(K.cardio)} cardio` : ''].filter(Boolean).join(' + ');
  const cl = c.min ? `${c.min} min${c.km ? ` · ${fmt(c.km)} km` : ''}${c.km && c.min ? ` · ${paceStr(c.km, c.min, s.exercises.find(isCardioEx).name)}` : ''}` : '';
  return `<div class="sum-kcal"><span class="sk-ic">${ic('flame')}</span><div><b>${fmtKcal(K.total, K.est)}</b><small>dépensées${parts && K.lift && K.cardio ? ` · ${parts}` : ''}</small></div>${cl ? `<span class="sk-c">${ic('heart')} ${cl}</span>` : ''}</div>
    ${prs.length ? `<div class="pr-list cardio-pr">${prs.map(([n, t]) => `<div>🏅 <b>${esc(n)}</b> : ${t}</div>`).join('')}</div>` : ''}`;
}
/** Carte « Cardio & calories » (Progrès → Vue). */
function cardioCard() {
  const t0 = dayN(mondayOf(todayISO())), weeks = [];
  for (let i = 7; i >= 0; i--) {
    const from = t0 - 7 * i, ss = state.sessions.filter(s => { const d = dayN(isoOf(s.start)); return d >= from && d < from + 7; });
    const C = ss.map(cardioOf);
    weeks.push({ label: fmtDay(from, { day: 'numeric', month: 'numeric' }), min: sum(C.map(c => c.min)), km: sum(C.map(c => c.km)), kc: sum(C.map(c => c.kcal)), tot: sum(ss.map(s => sessionKcal(s).total)) });
  }
  const any = state.sessions.some(s => s.exercises.some(isCardioEx));
  const t = today();
  // tuiles : 7 derniers jours glissants, comparés aux 7 d'avant (une semaine calendaire serait vide le lundi)
  const win = from => { const ss = state.sessions.filter(s => { const d = dayN(isoOf(s.start)); return d >= from && d < from + 7; }), C = ss.map(cardioOf);
    return { min: sum(C.map(c => c.min)), km: sum(C.map(c => c.km)), kc: sum(C.map(c => c.kcal)), tot: sum(ss.map(s => sessionKcal(s).total)) }; };
  const W = win(t - 6), P = win(t - 13);
  const mode = ui.cdChart || 'min';
  const recent = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 30);
  // intensité (30 j) en minutes
  const itMin = [0, 0, 0, 0, 0, 0];
  recent.forEach(s => s.exercises.forEach(e => { if (isCardioEx(e)) e.sets.forEach(x => { if (x.u === 'min') itMin[x.it || 0] += +x.r || 0; }); }));
  const itTot = sum(itMin.slice(1));
  // activités des 90 derniers jours
  const acts = new Map();
  state.sessions.filter(s => dayN(isoOf(s.start)) > t - 90).forEach(s => s.exercises.forEach(e => { if (!isCardioEx(e)) return;
    const k = keyEx(e.name), o = acts.get(k) || { name: e.name, n: 0, min: 0, km: 0 }; o.n++; o.min += sum(e.sets.map(x => +x.r || 0)); o.km += sum(e.sets.map(x => +x.km || 0)); acts.set(k, o); }));
  const top = [...acts.values()].sort((a, b) => b.min - a.min).slice(0, 4);
  const diff = (a, b) => (b ? `<span class="${a >= b ? 'pos' : 'neg'}">${a >= b ? '+' : '−'}${fmt(Math.abs(a - b))}</span>` : '');
  return `<span class="label">Cardio & calories</span><div class="card cd-card">
    <div class="cd-tiles">
      <div class="cd-t kc"><small>7 derniers jours</small><b>${fmt(W.tot)}<i>kcal</i></b><span>≈ muscu + cardio${P.tot ? ` · ${diff(W.tot, P.tot)}` : ''}</span></div>
      <div class="cd-t"><small>Cardio · 7 jours</small><b>${W.min}<i>min</i></b><span>${W.km ? `${fmt(Math.round(W.km * 10) / 10)} km · ` : ''}${fmt(W.kc)} kcal</span></div>
    </div>
    <div class="seg mini-seg"><button class="${mode === 'min' ? 'on' : ''}" data-action="cd-chart" data-c="min">Minutes cardio</button><button class="${mode === 'kc' ? 'on' : ''}" data-action="cd-chart" data-c="kc">Calories (total)</button></div>
    ${mode === 'kc' ? bars(weeks.map(w => ({ label: w.label, v: w.tot })), { color: '#f97316', vFmt: v => (v >= 1000 ? fmt1(v / 1000) + 'k' : fmt(v)) }) : bars(weeks.map(w => ({ label: w.label, v: w.min })), { color: '#ef4444' })}
    ${itTot ? `<div class="cd-it"><small>Intensité · 30 derniers jours</small><div class="cd-itbar">${itMin.slice(1).map((m, i) => m ? `<i class="it-${i + 1}" style="flex:${m}" title="${itName(i + 1)} : ${m} min"></i>` : '').join('')}</div>
      <div class="cd-itlg">${itMin.slice(1).map((m, i) => m ? `<span><i class="it-${i + 1}"></i>${itName(i + 1)} ${Math.round(m / itTot * 100)} %</span>` : '').join('')}</div></div>` : ''}
    ${top.length ? `<div class="cd-acts">${top.map(a => { const B = cardioBest(cardioHist(a.name));
      const rec = B.pace ? `allure ${paceStr(B.pace.x.km, B.pace.x.r, a.name)}` : B.km ? `${fmt(B.km.x.km)} km` : B.min ? `${B.min.x.r} min` : '';
      return `<button class="cd-a" data-action="open-ex" data-name="${esc(a.name)}"><b>${esc(a.name)}</b><small>${plural(a.n, 'séance')} · ${fmt(a.min)} min${a.km ? ` · ${fmt(Math.round(a.km * 10) / 10)} km` : ''} <em>· 90 j</em></small>${rec ? `<span>🏅 ${rec}</span>` : ''}<i>›</i></button>`; }).join('')}</div>`
    : any ? '' : `<p class="muted cd-empty">Ajoute une activité cardio à une séance (+ Ajouter un exercice → Cardio) : durée, distance, intensité. Les calories sont estimées si tu ne les notes pas.</p>`}
  </div>`;
}
/** Fiche d'une activité cardio (Progrès → Exercices). */
function cardioDetail(name) {
  const L = cardioHist(name), back = `<button class="back" data-action="ex-back">‹ Exercices</button>`;
  if (!L.length) return back + `<div class="card empty"><p>Pas encore d'historique pour « ${esc(name)} ».</p></div>`;
  const B = cardioBest(L), bySess = new Map();
  L.forEach(o => { const g = bySess.get(o.s.id) || bySess.set(o.s.id, { s: o.s, min: 0, km: 0, kc: 0, sets: [] }).get(o.s.id); g.min += +o.x.r || 0; g.km += +o.x.km || 0; g.kc += setKcal(o.name, o.x); g.sets.push(o.x); });
  const S = [...bySess.values()], totMin = sum(S.map(g => g.min)), totKm = sum(S.map(g => g.km)), totKc = sum(S.map(g => g.kc));
  const d = o => fmtDate(o.s.start, { day: 'numeric', month: 'short' });
  const rec = (lbl, v, o) => `<div><small>${lbl}</small><b>${v}</b><span>${o ? d(o) : ''}</span></div>`;
  const last = S.slice(-10);
  const paceP = S.filter(g => g.km >= 1 && g.min).map(g => ({ x: dayN(isoOf(g.s.start)), y: g.min / g.km }));
  const T = cardioType(name).t, speed = T === 'bike' || T === 'row';
  const mmss = v => { let m = Math.floor(v), s = Math.round((v - m) * 60); if (s === 60) { m++; s = 0; } return `${m}'${String(s).padStart(2, '0')}`; };
  return back + `<div class="exh">
      <div class="exh-top"><h2>${esc(name)}</h2><div class="exh-tags"><span>Cardio</span><span>${plural(S.length, 'séance')}</span></div></div>
      <div class="exh-stats">
        <div><small>Temps total</small><b>${totMin >= 120 ? `${fmt1(totMin / 60)} h` : `${totMin} min`}</b><span>${fmt(Math.round(totMin / S.length))} min / séance</span></div>
        <div><small>Distance</small><b>${totKm ? `${fmt(Math.round(totKm * 10) / 10)} km` : '–'}</b><span>${totKm ? 'au total' : 'note les km'}</span></div>
        <div><small>Calories</small><b>${fmt(totKc)}</b><span>kcal au total</span></div>
      </div></div>
    <span class="label">Records</span><div class="card"><div class="exh-stats cd-recs">
      ${rec('Plus longue', B.min ? `${B.min.x.r} min` : '–', B.min)}
      ${rec('Plus loin', B.km ? `${fmt(B.km.x.km)} km` : '–', B.km)}
      ${rec(speed ? 'Plus rapide' : 'Meilleure allure', B.pace ? paceStr(B.pace.x.km, B.pace.x.r, name) : '–', B.pace)}
    </div>${B.kcal ? `<p class="muted cd-kmax">Plus grosse dépense : <b>${fmtKcal(B.kcal.kc, !B.kcal.x.kcal)}</b> le ${d(B.kcal)}</p>` : ''}</div>
    <span class="label">Minutes par séance</span><div class="card">${bars(last.map(g => ({ label: fmtDate(g.s.start, { day: 'numeric', month: 'numeric' }), v: g.min })), { color: '#ef4444' })}</div>
    ${paceP.length >= 2 ? `<span class="label">${speed ? 'Vitesse' : 'Allure'} <span class="lbl-note">· ${speed ? 'plus haut = plus rapide' : 'plus bas = plus rapide'}</span></span><div class="card">${chart({ series: [{ label: speed ? 'km/h' : 'min/km', pts: paceP.map(p => ({ x: p.x, y: speed ? Math.round(60 / p.y * 10) / 10 : Math.round(p.y * 100) / 100 })), color: '#ef4444' }], yFmt: speed ? fmt1 : mmss, height: 150 })}</div>` : ''}
    <span class="label">Historique</span><div class="card">${S.slice(-12).reverse().map(g => `<div class="hist-ex"><div>${fmtDate(g.s.start, { weekday: 'short', day: 'numeric', month: 'short' })}<span class="muted"> · ${fmtKcal(g.kc, g.sets.some(x => !x.kcal))}</span></div><div class="muted">${g.sets.map(x => setStr(x, name)).join(' + ')}</div></div>`).join('')}</div>`;
}

Object.assign(actions, {
  'cd-chart'(d) { ui.cdChart = d.c; render(); },
});

/* ---------- « Quoi de neuf » : tout ce que l'utilisateur n'a pas encore vu depuis sa dernière visite ---------- */
// Chaque entrée : version où c'est arrivé, raccourci (to), icône, titre, description. Les plus récentes en haut.
const WN_LOG = [
  { v: '1.28.2', to: 'cloud', ic: () => `<span class="wn-fl wn-sp">${ic('shield')}</span>`, t: 'Sauvegarde cloud : fini les fausses alertes', d: 'Si l\'app était fermée pendant une sauvegarde, elle croyait parfois qu\'un autre téléphone avait sauvegardé. Elle reconnaît maintenant ses propres sauvegardes et reprend toute seule, sans rien perdre.' },
  { v: '1.28.1', to: 'amis', ic: () => `<span class="wn-fl wn-sp">${ic('trophy')}</span>`, t: 'Concours quand tu veux', d: 'Le défi automatique de la semaine disparaît : tu lances tes concours quand tu veux, sur l\'exercice de ton choix. Ton palmarès compte les concours gagnés.' },
  { v: '1.28.0', to: 'cloud', ic: () => `<span class="wn-fl wn-sp">${ic('shield')}</span>`, t: 'Garde ton code ami en changeant de téléphone', d: 'Après une restauration, l\'app te propose de récupérer ton code ami avec tes commentaires et réactions. Alerte claire si le téléphone est plein, deux fenêtres de l\'app ne s\'écrasent plus, coach IA mieux protégé.' },
  { v: '1.27.0', to: 'cloud', ic: () => `<span class="wn-fl wn-sp">${ic('shield')}</span>`, t: 'Sauvegarde et mises à jour blindées', d: 'Deux téléphones avec la même sauvegarde cloud ne s\'écrasent plus : l\'app te demande laquelle garder, et la version d\'avant reste récupérable. Les mises à jour s\'installent d\'un bloc, avec retour automatique si besoin. Messages d\'erreur plus clairs.' },
  { v: '1.26.0', to: 'amis', ic: () => `<span class="wn-fl wn-sp">${ic('chat')}</span>`, t: 'Commentaires et réponses', d: 'Sous chaque séance, touche « Commenter » : félicite ton pote, chambre-le, et il peut te répondre. Les discussions sur tes séances sont en haut d\'Amis' },
  { v: '1.25.0', to: 'notifs', ic: () => `<span class="wn-fl wn-sp">${ic('bell')}</span>`, t: 'Notifications, sans spam', d: 'Réactions de ta team, relances de ton binôme, nouveaux amis : tu choisis lesquelles. 3 max par jour, jamais la nuit, rien quand l\'app est ouverte' },
  { v: '1.24.0', to: 'banner', ic: () => bnHtml('olympe'), t: 'Bannières à gagner illustrées', d: 'Olympe, Cité néon, Aurore polaire, Château écarlate… les 8 bannières à gagner sont maintenant de vraies illustrations' },
  { v: '1.23.0', to: 'cadres', ic: () => avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: 'xf-sakura' }), t: '11 nouveaux cadres à gagner', d: 'Sakura, Archange, Orbite céleste, Dragon écarlate, Maître du temps, Démon de la fonte… avec pétales, flocons et braises animés' },
  { v: '1.22.0', to: 'banner', ic: () => bnHtml('lune'), t: '8 bannières illustrées', d: 'Lune de sang, Nuit de sakura, Nébuleuse, Éruption, Cimes glacées, Grande vague, Temple perdu, Feu spectral : à mettre en haut de ta fiche' },
  { v: '1.21.0', to: 'bilan', ic: () => `<span class="wn-fl wn-sp">${ic('sparkles')}</span>`, t: 'Plus fluide, plus vivant', d: 'La coche qui se remplit quand tu valides une série, ton record qui grimpe en direct, un bilan qui se construit sous tes yeux, la flamme du pacte qui grandit, et des glissements d\'un écran à l\'autre' },
  { v: '1.20.0', to: 'pacte', ic: () => `<span class="wn-fl wn-pk">${ic('chain')}</span>`, t: 'Pacte à deux', d: 'Choisis un pote, signez un contrat de 4 à 8 semaines. Chaque semaine tenue par vous deux fait grandir votre flamme ; si l\'un lâche, elle s\'éteint. À la clé : le cadre « Chaîne de fer »' },
  { v: '1.19.0', to: 'amis', ic: () => `<span class="wn-fl">${ic('users')}</span>`, t: 'Amis plus lisibles', d: 'Ce qui bouge en premier : les « pas encore » et plannings inconnus tiennent en une ligne. Côté Corps, l\'arrivée estimée ne promet plus une date dans 10 ans' },
  { v: '1.18.0', to: 'seance', ic: () => `<span class="wn-fl">${ic('chartup')}</span>`, t: 'Accueil et Progrès plus clairs', d: 'La séance du jour en premier, un sommaire dans Progrès, et le RPE de la dernière fois sous chaque série (« plus facile » compte comme un progrès)' },
  { v: '1.17.0', to: 'seance', ic: () => `<span class="wn-fl">${ic('dumbbell')}</span>`, t: 'La dernière fois, série par série', d: 'Ton chiffre de la dernière fois sous chaque série et l\'écart après validation (+1 rep, +2,5 kg…), coach plus lisible, minuteur plus clair' },
  { v: '1.16.0', to: 'bilan', ic: () => `<span class="wn-fl wn-tr">${ic('trophy')}</span>`, t: 'Bilan de séance tout neuf', d: 'Anneau de volume, records dorés, courbes par exercice, muscles travaillés, et un tableau de bord pendant la séance' },
  { v: '1.15.0', to: 'cadres', ic: () => avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: 'xf-flammes' }), t: 'Nouveaux cadres illustrés', d: 'Dragon, glace, cosmos, couronne… avec braises, flocons et étoiles animés' },
  { v: '1.14.0', to: 'banner', ic: () => bnHtml('volcan'), t: '8 bannières à gagner', d: 'Salle de fonte, podium, éclipse, volcan, Olympe… à débloquer en t\'entraînant' },
  { v: '1.13.3', to: 'cadres', ic: () => avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: 'xf-diamant' }), t: 'Cadres d\'exploits retravaillés', d: 'Plus détaillés et animés : médaille, néon, éclairs, diamants…' },
  { v: '1.13.0', to: 'cardio', ic: () => `<span class="wn-fl">${ic('flame')}</span>`, t: 'Cardio & calories', d: 'Calories estimées, allure, records, carte Cardio' },
  { v: '1.12.0', to: 'banner', ic: () => bnHtml('neon'), t: 'Ta bannière', d: 'Choisis un décor pour ta fiche, vu par tes amis' },
  { v: '1.12.0', to: 'cadres', ic: () => avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: 'xf-flammes' }), t: 'Cadres d\'exploits', d: '11 cadres à gagner en t\'entraînant' },
  { v: '1.11.3', to: 'amis', ic: () => '<span class="wn-em">💬</span>', t: 'Réactions en direct', d: 'Les réactions de tes amis s\'affichent pendant ta séance' },
  { v: '1.11.1', to: 'amis', ic: () => '<span class="wn-em">🟢</span>', t: 'En séance maintenant', d: 'Vois en direct qui s\'entraîne, avec sa progression' },
  { v: '1.11.0', to: 'amis', ic: () => '<span class="wn-em">🔗</span>', t: 'Amis reliés tout seuls', d: 'Par message ou code : la synchro se fait automatiquement' },
];
function wnShow(since) {
  const list = WN_LOG.filter(e => verOlder(since, e.v));
  if (!list.length) return;
  document.querySelector('.wn')?.remove();
  const it = e => `<button class="wn-i" data-action="wn-go" data-to="${e.to}"><span class="wn-ic">${e.ic()}</span><span><b>${e.t}</b><small>${e.d}</small></span><i>›</i></button>`;
  const el = document.createElement('div'); el.className = 'wn';
  el.innerHTML = `<div class="wn-c" role="dialog" aria-label="Quoi de neuf"><div class="wn-k">${since ? `Depuis ta dernière visite · v${APP_VERSION}` : `Mise à jour v${APP_VERSION}`}</div><b class="wn-t">Quoi de neuf ?</b>
    <div class="wn-l">${list.map(it).join('')}</div>
    <button class="btn primary" data-action="wn-close" style="margin:12px 0 0">Super !</button></div>`;
  el.addEventListener('click', e => { if (e.target === el) actions['wn-close'](); });
  document.body.appendChild(el);
}
Object.assign(actions, {
  'wn-close'() { document.querySelector('.wn')?.remove(); },
  'wn-go'(d) {
    document.querySelector('.wn')?.remove(); ui.summary = null;
    if (d.to === 'cadres') { actions['inv-open']({ f: 'tout' }); return; }
    if (d.to === 'banner') { ui.tab = 'amis'; ui.friend = null; ui.peek = null; ui.amisSetup = true; ui.bnPick = true; ui.emojiPick = false; render();
      setTimeout(() => document.querySelector('.prof-style')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); return; }
    if (d.to === 'cloud') { ui.tab = 'reglages'; render();
      setTimeout(() => [...document.querySelectorAll('.label')].find(x => /Sauvegarde cloud/.test(x.textContent))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); return; }
    if (d.to === 'notifs') { ui.tab = 'reglages'; render();
      setTimeout(() => [...document.querySelectorAll('.label')].find(x => x.textContent.trim() === 'Notifications')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); return; }
    if (d.to === 'amis') { ui.tab = 'amis'; ui.friend = null; ui.peek = null; render(); return; }
    if (d.to === 'pacte') { ui.tab = 'amis'; ui.friend = null; ui.peek = null; ui.amisView = null; ui.amisSetup = false; render();
      setTimeout(() => document.getElementById('pk-sec')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); return; }
    if (d.to === 'seance') { ui.tab = 'seance'; ui.summary = null; render(); window.scrollTo(0, 0); return; }
    if (d.to === 'bilan') { const last = state.sessions[state.sessions.length - 1]; if (last && !state.active) { ui.tab = 'seance'; actions['see-summary']({ id: last.id }); ui.summaryBack = null; ui.countUp = true; render(); } else { ui.tab = 'seance'; render(); } return; }
    ui.tab = 'progres'; ui.progMode = 'vue'; ui.exDetail = null; render();
    setTimeout(() => document.querySelector('.cd-card')?.previousElementSibling?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  },
});
setTimeout(() => {
  const st = state.settings;
  // dernière version vue : wnVer, sinon migration de l'ancien wnSeen ('1.13' = popup v1.13.1 déjà vue), sinon lastVer
  let since = st.wnVer || (st.wnSeen === '1.13' ? '1.13.1' : st.lastVer || null);
  if (!since && state.sessions.length) since = '1.10.3';      // utilisateur existant sans trace : tout depuis la 1.11
  if (since && !verOlder(since, APP_VERSION)) return;
  st.wnVer = APP_VERSION; st.lastVer = APP_VERSION; save();
  if (DEMO || !state.sessions.length || !since) return;      // nouvel utilisateur : pas d'annonce
  if (state.active) { st.wnVer = since; save(); return; }     // en pleine séance : on garde pour plus tard
  wnShow(since);
}, 2200);
