'use strict';

/* =========================================================
   Progression & motivation : prédictions de records,
   défi hebdo entre amis, bilan animé de l'année.
   ========================================================= */

/* ---------- Prédictions ---------- */
/** Rythme de progression (régression sur 4 mois, les séances récentes pèsent plus). */
function liftTrend(H) {
  const t = today(), pts = H.filter(h => h.day > t - 120 && h.best > 0);
  if (pts.length < 4 || pts[pts.length - 1].day - pts[0].day < 21) return null;
  let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  pts.forEach(p => {
    const w = 1 + (p.day - pts[0].day) / 60, x = p.day - t;
    sw += w; sx += w * x; sy += w * p.best; sxx += w * x * x; sxy += w * x * p.best;
  });
  const den = sw * sxx - sx * sx;
  if (!den) return null;
  const slope = (sw * sxy - sx * sy) / den;            // kg / jour
  return { perDay: slope, perWeek: slope * 7, now: currentE1RM(null, H) };
}
/** Prochain palier « rond » au-dessus du niveau actuel. */
function nextMilestone(v) {
  const step = v < 40 ? 5 : v < 150 ? 10 : 20;
  let m = Math.ceil((v + 0.5) / step) * step;
  if (m - v < step * 0.15) m += step;                    // trop proche : palier suivant
  return m;
}
/** Jour (dayN) où la cible serait atteinte au rythme actuel, ou null. */
function etaDay(tr, target) {
  if (!tr || tr.perWeek < 0.1 || target <= tr.now) return null;
  const d = Math.ceil((target - tr.now) / tr.perDay);
  return d > 0 && d <= 400 ? today() + d : null;
}
const etaText = d => (d == null ? null : d - today() <= 10 ? 'dans les prochains jours' : `vers le ${fmtDay(d, { day: 'numeric', month: 'long' })}`);

function liftForecast(name, H = exHistory(name)) {
  const tr = liftTrend(H);
  if (!tr) return null;
  const k = keyEx(name), goalKg = nextMilestone(tr.now);
  const out = { name, tr, goalKg, goalEta: etaDay(tr, goalKg) };
  const SK = standardFor(name), L = SK && !SK.approx ? strengthLevel(SK.key, tr.now * SK.factor, bodyweightNow(), state.profile.sex || 'H') : null;
  if (L && L.next) { const nx = L.next / SK.factor; out.lvlName = L.nextName; out.lvlKg = round(nx, SK.factor > 1 || SK.st.side ? 1 : 2.5); out.lvlEta = etaDay(tr, nx); }
  return out;
}

function forecastLine(F) {
  if (F.tr.perWeek < 0.1) return `<span class="muted">Rythme à l'arrêt : une semaine plus légère ou un changement de reps peut relancer.</span>`;
  const parts = [`<b>${fmt(F.goalKg)} kg</b> ${etaText(F.goalEta) || 'dans plus d\'un an'}`];
  if (F.lvlName && F.lvlEta) parts.push(`niveau <b>${F.lvlName}</b> (${fmt(F.lvlKg)} kg) ${etaText(F.lvlEta)}`);
  return parts.join(' · ');
}

function predictCard() {
  const t = today(), freq = new Map();
  state.sessions.filter(s => dayN(isoOf(s.start)) > t - 120).forEach(s => s.exercises.forEach(e => {
    if (!e.sets.some(x => x.w)) return;
    const k = keyEx(e.name), o = freq.get(k) || { name: e.name, n: 0 }; o.n++; freq.set(k, o);
  }));
  const rows = [...freq.values()].sort((a, b) => b.n - a.n).slice(0, 8)
    .map(x => liftForecast(x.name)).filter(Boolean).slice(0, 4);
  if (!rows.length) return '';
  return `<span class="label">Prochains caps · au rythme actuel</span><div class="card forecast">${rows.map(F => `
    <button class="fc-row" data-action="open-ex" data-name="${esc(F.name)}">
      <div class="fc-top"><b>${esc(F.name)}</b><span class="fc-rate ${F.tr.perWeek >= 0.1 ? 'up' : ''}">${F.tr.perWeek >= 0 ? '+' : '−'}${fmt(Math.abs(Math.round(F.tr.perWeek * 10) / 10))} kg/sem</span></div>
      <div class="fc-bar"><span style="width:${Math.min(100, 100 * F.tr.now / F.goalKg).toFixed(0)}%"></span><i>${fmt(round(F.tr.now, 0.5))}</i><i>${fmt(F.goalKg)}</i></div>
      <div class="fc-txt">${forecastLine(F)}</div>
    </button>`).join('')}
    <p class="muted" style="font-size:12px;margin:8px 0 0">Projection de ton 1RM estimé sur les 4 derniers mois. Plus tu avances, plus les gains ralentissent : vois-le comme un cap, pas une promesse.</p></div>`;
}

/* ---------- Défi hebdo entre amis ---------- */
const weekSs = (P, w0) => (P.s || []).filter(x => x[0] >= w0 && x[0] < w0 + 7);
/** Meilleur gain de force de la semaine : 1RM estimé de la semaine vs record précédent (180 j), meilleur exercice. */
function forceGain(P, w0) {
  let best = null;
  Object.values(P.ex || {}).forEach(e => {
    const h = e.h || [], cur = h.filter(x => x[0] >= w0 && x[0] < w0 + 7), prev = h.filter(x => x[0] < w0 && x[0] >= w0 - 180);
    if (!cur.length || !prev.length) return;
    const g = Math.max(...cur.map(x => x[1])) / Math.max(...prev.map(x => x[1])) - 1;
    if (best == null || g > best) best = g;
  });
  return best;
}
const hasHistory = (P, w0) => [1, 2, 3, 4].some(i => weekSs(P, w0 - 7 * i).length);
const goalOf = P => (P.me ? state.settings.weeklyGoal : P.wg) || 4;
const CHALLENGES = [
  { k: 'force', icon: 'chartup', name: 'Plus gros gain de force', sub: 'ton meilleur 1RM estimé de la semaine vs ton propre record, sur ton meilleur exercice',
    val: (P, w0) => forceGain(P, w0), fmt: v => fmtPct(v), needsHistory: true },
  { k: 'objectif', icon: 'target', name: 'Objectif de la semaine', sub: 'séances faites ÷ ton propre objectif hebdo : chacun son rythme',
    val: (P, w0) => weekSs(P, w0).length / goalOf(P), fmt: v => `${fmt(Math.round(v * 100))} %` },
  { k: 'records', icon: 'trophy', name: 'Le plus de records', sub: 'records battus cette semaine, tous exercices',
    val: (P, w0) => sum(weekSs(P, w0).map(x => x[3] || 0)), fmt: v => plural(v, 'record') },
  { k: 'progres', icon: 'bars', name: 'Plus grosse hausse de volume', sub: 'tonnage de la semaine vs ta moyenne des 4 précédentes : chacun contre soi-même',
    val: (P, w0) => {
      const cur = sum(weekSs(P, w0).map(x => x[1]));
      const prev = [1, 2, 3, 4].map(i => sum(weekSs(P, w0 - 7 * i).map(x => x[1]))).filter(v => v > 0);
      if (!prev.length) return cur ? null : 0;
      const part = Math.min(7, Math.max(1, today() - w0 + 1)) / 7;   // semaine en cours : comparé au prorata
      return cur / (part * sum(prev) / prev.length) - 1;
    }, fmt: v => fmtPct(v), needsHistory: true },
];
/** Défi de la semaine. Les défis « contre soi-même » demandent un historique : s'il manque à quelqu'un
 *  (nouvel utilisateur), on bascule sur « Objectif de la semaine » pour que tout le monde joue. */
function challengeOf(w0, ps) {
  const C = CHALLENGES[Math.floor(w0 / 7) % CHALLENGES.length];
  if (C.needsHistory && ps && !ps.every(P => hasHistory(P, w0))) return CHALLENGES.find(x => x.k === 'objectif');
  return C;
}
function challengeRank(w0, ps = people()) {
  const C = challengeOf(w0, ps);
  return ps.map(P => ({ P, v: C.val(P, w0) ?? 0 })).sort((a, b) => b.v - a.v);
}
/** Vainqueur d'une semaine terminée (null si égalité en tête ou personne n'a rien fait). */
function weekWinner(w0, ps) {
  const R = challengeRank(w0, ps);
  if (!R.length || R[0].v <= 0 || (R[1] && R[1].v === R[0].v)) return null;
  return R[0].P;
}

function challengeCard() {
  if (!state.friends.length) return '';
  const ps = people(), w0 = dayN(mondayOf(todayISO())), C = challengeOf(w0, ps), R = challengeRank(w0, ps);
  const left = w0 + 6 - today();
  const lastW = weekWinner(w0 - 7, ps), lastC = challengeOf(w0 - 7, ps);
  const wins = new Map();
  for (let i = 1; i <= 12; i++) { const W = weekWinner(w0 - 7 * i, ps); if (W) wins.set(W.id, (wins.get(W.id) || 0) + 1); }
  const medals = ['🥇', '🥈', '🥉'];
  return `<span class="label">Défi de la semaine</span>
    <div class="card challenge">
      <div class="ch-head"><span class="ch-ic">${ic(C.icon)}</span><div><b>${C.name}</b>
        <div class="muted" style="font-size:13px">${left <= 0 ? 'Dernier jour !' : `Fin dans ${plural(left + 1, 'jour')}`}${C.sub ? ` · ${C.sub}` : ''}</div></div></div>
      ${R.map((x, i) => {
        const stale = !x.P.me && x.P.at && dayN(isoOf(x.P.at)) < today() - 1;
        return `<div class="rank-row${x.P.me ? ' me' : ''}"><span>${medals[i] || i + 1}</span>${avatar(x.P)}<span class="rank-name">${esc(x.P.name)}${stale ? ` <small class="muted">màj ${daysAgo(x.P.at)}</small>` : ''}</span><b>${C.fmt(x.v)}</b></div>`;
      }).join('')}
      <div class="ch-foot">
        ${lastW ? `<span>Semaine dernière (${lastC.name.toLowerCase()}) : ${avatar(lastW)} <b>${esc(lastW.name)}</b></span>` : '<span class="muted">Semaine dernière : pas de vainqueur</span>'}
        ${wins.size ? `<span class="ch-palm">Palmarès 3 mois : ${ps.filter(P => wins.get(P.id)).sort((a, b) => wins.get(b.id) - wins.get(a.id)).map(P => `${esc(P.name)} <b>${wins.get(P.id)}</b>`).join(' · ')}</span>` : ''}
      </div>
    </div>`;
}

/* ---------- Bilan de l'année ---------- */
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const wrappedYear = () => { const d = new Date(); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); };

function yearStats(y) {
  const ss = state.sessions.filter(s => new Date(s.start).getFullYear() === y);
  if (!ss.length) return null;
  const o = { y, n: ss.length, ms: 0, ton: 0, sets: 0, reps: 0, prs: 0 };
  const months = Array(12).fill(0), wd = Array(7).fill(0), hours = [], days = new Set(), weeks = new Set();
  const exN = new Map(), musc = new Map();
  let heavy = null;
  ss.forEach(s => {
    const d = new Date(s.start);
    o.ms += Math.max(0, Math.min((s.end || s.start) - s.start, 4 * 36e5));
    o.ton += sessionVolume(s); o.sets += sessionSets(s); o.prs += sessionPRs(s);
    months[d.getMonth()]++; wd[d.getDay()]++; hours.push(d.getHours() + d.getMinutes() / 60);
    days.add(isoOf(s.start)); weeks.add(dayN(mondayOf(isoOf(s.start))));
    s.exercises.forEach(e => {
      if (!e.sets.length) return;
      o.reps += sum(e.sets.map(x => x.r || 0));
      const k = keyEx(e.name), x = exN.get(k) || { name: e.name, n: 0, sets: 0 };
      x.n++; x.sets += e.sets.length; exN.set(k, x);
      const m = muscleOf(e.name); if (m) musc.set(m, (musc.get(m) || 0) + e.sets.length);
      e.sets.forEach(st => { if ((st.w || 0) > 0 && (st.r || 0) >= 1 && (!heavy || st.w > heavy.w)) heavy = { w: st.w, r: st.r, name: e.name }; });
    });
  });
  o.days = days.size;
  const bm = months.indexOf(Math.max(...months)); o.bestMonth = { name: MONTHS[bm], n: months[bm] }; o.months = months;
  const bd = wd.indexOf(Math.max(...wd)); o.favDay = WEEKDAYS[bd];
  const hAvg = sum(hours) / hours.length;
  o.chrono = hAvg < 9 ? ['Lève-tôt', 'sunrise', 'Tu soulèves avant que le monde se réveille.']
    : hAvg < 14 ? ['Team midi', 'clock', 'La pause déj, c\'est sacré.']
    : hAvg < 19 ? ['Team aprèm', 'bolt', 'Énergie de fin de journée.']
    : hAvg < 21 ? ['Team du soir', 'moon', 'La salle t\'attend après le taf.']
    : ['Oiseau de nuit', 'moon', 'Salle vide, musique à fond.'];
  // série de semaines consécutives
  const ws = [...weeks].sort((a, b) => a - b); let run = 0, best = 0, prev = null;
  ws.forEach(w => { run = prev != null && w - prev === 7 ? run + 1 : 1; best = Math.max(best, run); prev = w; });
  o.streak = best;
  o.fav = [...exN.values()].sort((a, b) => b.n - a.n || b.sets - a.sets)[0];
  o.muscle = [...musc.entries()].sort((a, b) => b[1] - a[1])[0];
  o.heavy = heavy;
  // plus grosse progression de l'année
  let prog = null;
  exN.forEach((x) => {
    const H = exHistory(x.name).filter(h => new Date(h.date).getFullYear() === y && h.best > 0);
    if (H.length < 4) return;
    const a = Math.max(...H.slice(0, 2).map(h => h.best)), b = Math.max(...H.slice(-3).map(h => h.best));
    const p = b / a - 1;
    if (a && (!prog || p > prog.p)) prog = { name: x.name, a, b, p };
  });
  o.prog = prog && prog.p > 0.01 ? prog : null;
  const W = state.weights.filter(w => w.date.startsWith(String(y))).sort((a, b) => (a.date < b.date ? -1 : 1));
  o.bw = W.length >= 2 ? { a: W[0].kg, b: W[W.length - 1].kg } : null;
  const y0 = dayN(`${y}-01-01`), y1 = dayN(`${y + 1}-01-01`);
  o.friends = state.friends.map(f => {
    const fs = (f.s || []).filter(x => x[0] >= y0 && x[0] < y1);
    return { P: f, n: fs.length, ton: sum(fs.map(x => x[1])) };
  }).filter(x => x.n);
  return o;
}

/** Tonnage parlant : « ≈ 42 éléphants ». */
function tonnageFun(kg) {
  const U = [['tours Eiffel', 10100e3, 'f'], ['baleines bleues', 150e3, 'f'], ['bus', 13e3, 'm'], ['éléphants', 6e3, 'm'], ['voitures', 1.2e3, 'f']];
  const u = U.find(([, w]) => kg / w >= 2) || U[U.length - 1];
  const n = kg / u[1];
  return `${n >= 10 ? fmt(Math.round(n)) : fmt(Math.round(n * 10) / 10)} ${u[0]}`;
}

function wrappedCard() {
  const d = new Date(), m = d.getMonth();
  if (m !== 11 && m !== 0) return '';
  const y = wrappedYear(), st = yearStats(y);
  if (!st || st.n < 3) return '';
  return `<button class="card wrapped-cta" data-action="wrapped-open" data-y="${y}">
    <span class="wr-cta-y">${y}</span>
    <span class="wr-cta-t"><b>Ton année en muscu</b><span>${plural(st.n, 'séance')} · ${fmtK(st.ton)} soulevés · ${plural(st.prs, 'record')}</span></span>
    <span class="wr-cta-go">${ic('rocket')}</span>
  </button>`;
}

function wrappedSlides(o) {
  const cnt = (v, f = '') => `<span class="wr-count" data-to="${v}" data-f="${f}">0</span>`;
  const me = esc(state.profile.name || 'toi');
  const S = [];
  S.push({ cls: 'g1', img: 'double-biceps', html: `<div class="wr-k wr-in">Bilan ${o.y}</div><h1 class="wr-in">${me},<br>voici ton année<br>sous la barre.</h1><div class="wr-hint wr-in">Touche pour avancer</div>` });
  S.push({ cls: 'g2', html: `<div class="wr-k wr-in">Tu t'es pointé</div><div class="wr-big wr-in">${cnt(o.n)}</div><div class="wr-l wr-in">séances</div>
    <div class="wr-row wr-in"><span><b>${cnt(Math.round(o.ms / 36e5))} h</b>sous la barre</span><span><b>${cnt(o.days)}</b>jours actifs</span></div>` });
  S.push({ cls: 'g3', img: 'barre-sol', html: `<div class="wr-k wr-in">Au total, tu as soulevé</div><div class="wr-big wr-in">${cnt(o.ton, 'k')}</div>
    <div class="wr-l wr-in">soit environ <b>${tonnageFun(o.ton)}</b></div>
    <div class="wr-row wr-in"><span><b>${cnt(o.sets)}</b>séries</span><span><b>${cnt(o.reps)}</b>répétitions</span></div>` });
  S.push({ cls: 'g4', html: `<div class="wr-k wr-in">Ton profil</div><div class="wr-ic wr-in">${ic(o.chrono[1])}</div><h1 class="wr-in">${o.chrono[0]}</h1><div class="wr-l wr-in">${o.chrono[2]}</div>
    <div class="wr-row wr-in"><span><b>${o.favDay}</b>ton jour préféré</span><span><b>${o.bestMonth.name}</b>ton plus gros mois · ${plural(o.bestMonth.n, 'séance')}</span></div>
    <div class="wr-months wr-in">${o.months.map((v, i) => `<i style="height:${(8 + 92 * v / Math.max(1, ...o.months)).toFixed(0)}%" class="${v === o.bestMonth.n ? 'top' : ''}" title="${MONTHS[i]}"></i>`).join('')}</div>
    ${o.streak >= 2 ? `<div class="wr-l wr-in">Plus longue série : <b>${o.streak} semaines</b> d'affilée sans en rater une</div>` : ''}` });
  if (o.fav) S.push({ cls: 'g5', img: 'curl', html: `<div class="wr-k wr-in">Ton exercice de l'année</div><h1 class="wr-in">${esc(o.fav.name)}</h1>
    <div class="wr-row wr-in"><span><b>${cnt(o.fav.n)}</b>séances</span><span><b>${cnt(o.fav.sets)}</b>séries</span></div>
    ${o.muscle ? `<div class="wr-l wr-in">Muscle le plus travaillé : <b>${o.muscle[0]}</b> (${fmt(o.muscle[1])} séries)</div>` : ''}` });
  S.push({ cls: 'g6', img: 'flex', html: `<div class="wr-k wr-in">Records battus</div><div class="wr-big wr-in">${cnt(o.prs)}</div><div class="wr-ic wr-in">${ic('trophy')}</div>
    ${o.heavy ? `<div class="wr-l wr-in">Ta plus lourde charge : <b>${fmt(o.heavy.w)} kg × ${o.heavy.r}</b> au ${esc(o.heavy.name.toLowerCase())}</div>` : ''}
    ${o.prog ? `<div class="wr-l wr-in">Plus gros progrès : <b>${esc(o.prog.name)}</b><br>${fmt(round(o.prog.a, 0.5))} → ${fmt(round(o.prog.b, 0.5))} kg · <b class="wr-acc">${fmtPct(o.prog.p)}</b></div>` : ''}` });
  if (o.bw) {
    const d = o.bw.b - o.bw.a;
    S.push({ cls: 'g2', html: `<div class="wr-k wr-in">Sur la balance</div><div class="wr-big wr-in">${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt1(Math.abs(d))}<small> kg</small></div>
      <div class="wr-l wr-in">${fmt1(o.bw.a)} → ${fmt1(o.bw.b)} kg entre ta première et ta dernière pesée</div>` });
  }
  if (o.friends.length) {
    const rows = [{ P: { name: state.profile.name || 'Moi', emoji: state.profile.emoji, av: state.profile.avatar, me: true }, n: o.n, ton: o.ton }, ...o.friends].sort((a, b) => b.n - a.n || b.ton - a.ton);
    S.push({ cls: 'g3', img: 'duo-bras-croises', html: `<div class="wr-k wr-in">Le duel de l'année</div><h1 class="wr-in">${rows[0].P.me ? 'Tu remportes l\'année !' : `${esc(rows[0].P.name)} t'a battu… cette fois.`}</h1>
      <div class="wr-duel wr-in">${rows.map((r, i) => `<div class="${r.P.me ? 'me' : ''}">${avatar(r.P)}<b>${esc(r.P.name)}</b>${i === 0 ? ic('crown') : ''}<span>${plural(r.n, 'séance')}<br>${fmtK(r.ton)}</span></div>`).join('')}</div>` });
  }
  S.push({ cls: 'g1', html: `<div class="wr-k wr-in">${o.y} en un coup d'œil</div>
    <div class="wr-grid wr-in">
      <div><b>${fmt(o.n)}</b>séances</div><div><b>${fmtK(o.ton)}</b>soulevés</div>
      <div><b>${fmt(o.prs)}</b>records</div><div><b>${fmt(Math.round(o.ms / 36e5))} h</b>d'entraînement</div>
      <div><b>${o.streak}</b>semaines d'affilée</div><div><b>${esc(o.chrono[0])}</b>ton profil</div>
    </div>
    <h1 class="wr-in" style="margin-top:18px">Rendez-vous en ${o.y + 1}.</h1>
    <div class="wr-btns wr-in"><button class="btn" data-wr="again">Revoir</button><button class="btn primary" data-wr="close">Fermer</button></div>` });
  return S;
}

function openWrapped(y) {
  const o = yearStats(y);
  if (!o) { toast(`Pas encore de séance en ${y}`); return; }
  const S = wrappedSlides(o);
  const el = document.createElement('div');
  el.className = 'wr';
  el.innerHTML = `<div class="wr-bars">${S.map(() => '<span><i></i></span>').join('')}</div>
    <button class="wr-x" data-wr="close" aria-label="Fermer">✕</button>
    ${S.map((s, i) => `<section class="wr-s ${s.cls}" data-i="${i}">${s.img ? `<div class="wr-img" style="background-image:url(img/${s.img}.jpg)"></div>` : ''}<div class="wr-c">${s.html}</div></section>`).join('')}`;
  document.body.appendChild(el);
  document.body.classList.add('wr-open');
  const D = 6500;
  let i = -1, t0 = 0, paused = false, pauseAt = 0, raf = 0;
  const bars = [...el.querySelectorAll('.wr-bars i')], secs = [...el.querySelectorAll('.wr-s')];
  const animate = sec => sec.querySelectorAll('.wr-count').forEach(c => {
    const to = +c.dataset.to, f = c.dataset.f, a = performance.now();
    const show = v => { c.textContent = f === 'k' ? fmtK(v) : fmt(Math.round(v)); };
    const st = tm => { const p = Math.min(1, (tm - a) / 1300), e = 1 - Math.pow(1 - p, 3); show(to * e); if (p < 1) requestAnimationFrame(st); };
    show(0); setTimeout(() => requestAnimationFrame(st), 350);
  });
  const go = n => {
    if (n < 0) n = 0;
    if (n >= S.length) return;                           // dernière : on reste
    i = n; t0 = performance.now();
    secs.forEach((s, k) => s.classList.toggle('on', k === i));
    bars.forEach((b, k) => { b.style.width = k < i ? '100%' : '0%'; });
    animate(secs[i]); haptic();
  };
  const tick = tm => {
    if (!el.isConnected) return;
    if (!paused) {
      const p = Math.min(1, (tm - t0) / D);
      bars[i].style.width = (p * 100).toFixed(1) + '%';
      if (p >= 1 && i < S.length - 1) go(i + 1);
    }
    raf = requestAnimationFrame(tick);
  };
  const close = () => { cancelAnimationFrame(raf); el.classList.add('out'); document.body.classList.remove('wr-open'); setTimeout(() => el.remove(), 250); };
  el.addEventListener('pointerdown', () => { paused = true; pauseAt = performance.now(); });
  el.addEventListener('pointerup', () => { if (paused) { t0 += performance.now() - pauseAt; paused = false; } });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-wr]');
    if (b) { if (b.dataset.wr === 'close') close(); else go(0); return; }
    if (performance.now() - pauseAt > 450) return;       // appui long = pause, pas navigation
    const x = e.clientX / window.innerWidth;
    go(x < 0.3 ? i - 1 : i + 1);
  });
  document.addEventListener('keydown', function k(e) {
    if (!el.isConnected) { document.removeEventListener('keydown', k); return; }
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1);
  });
  go(0); raf = requestAnimationFrame(tick);
}

Object.assign(actions, {
  'wrapped-open'(d) { openWrapped(+d.y || wrappedYear()); },
});

/* ---------- Course contre ton fantôme ---------- */
/** La séance fantôme : même programme, idéalement ~4 semaines avant ; sinon la dernière fois. */
function ghostSession(a = state.active) {
  if (!a) return null;
  const same = state.sessions.filter(s => s.id !== a.id && s.start < a.start &&
    ((a.programId && s.programId === a.programId) || norm(s.name) === norm(a.name)) && sessionVolume(s) > 0);
  if (!same.length) return null;
  const old = same.filter(s => a.start - s.start >= 18 * 864e5);
  const pick = old.length ? old.reduce((b, s) => (Math.abs(a.start - s.start - 28 * 864e5) < Math.abs(a.start - b.start - 28 * 864e5) ? s : b)) : same[same.length - 1];
  return { s: pick, old: !!old.length };
}
const setLoad = x => (x.w || 0) * (x.r || 0);   // tonnage (poids du corps : non compté)
/** Avance (+) ou retard (−) au même stade de la séance, exercice par exercice. */
function ghostRace(a = state.active) {
  const G = ghostSession(a);
  if (!G) return null;
  let me = 0, ghost = 0, meReps = 0, ghReps = 0;
  const gx = new Map(G.s.exercises.map(e => [keyEx(e.name), e]));
  a.exercises.forEach(e => {
    const g = gx.get(keyEx(e.name));
    if (!g) return;
    const doneSets = e.sets.filter(x => x.done), k = doneSets.length;
    me += sum(doneSets.map(setLoad)); meReps += sum(doneSets.map(x => x.r || 0));
    ghost += sum(g.sets.slice(0, k).map(setLoad)); ghReps += sum(g.sets.slice(0, k).map(x => x.r || 0));
  });
  const total = sessionVolume(G.s);
  const useReps = !total;                                     // séance au poids du corps : on compare les reps
  return { G, me: useReps ? meReps : me, ghost: useReps ? ghReps : ghost, total: useReps ? sum(G.s.exercises.map(e => sum(e.sets.map(x => x.r || 0)))) : total, useReps };
}
function ghostCard() {
  const R = ghostRace();
  if (!R) return '';
  const a = state.active, diff = R.me - R.ghost, when = fmtDate(R.G.s.start, { day: 'numeric', month: 'short' });
  const u = v => (R.useReps ? plural(Math.round(Math.abs(v)), 'rep') : fmtK(Math.abs(v)));
  // dépassement : petite fête une fois par séance
  const sign = R.me === 0 ? 0 : Math.sign(diff);
  if (sign > 0 && a.ghostSign != null && a.ghostSign <= 0 && !a.ghostPassed) {
    a.ghostPassed = true; save();
    setTimeout(() => { haptic(); toast(`👻 Tu viens de doubler ton fantôme du ${when} !`, 2600); }, 250);
  }
  if (a.ghostSign !== sign) { a.ghostSign = sign; save(); }
  const max = Math.max(R.total, R.me, 1);
  return `<div class="card ghost-card">
    <div class="ghost-top"><span class="ghost-ic">${ic('ghost')}</span>
      <div style="flex:1;min-width:0"><b>${R.me === 0 ? 'Ton fantôme t\'attend' : diff >= 0 ? `${u(diff)} d'avance` : `${u(diff)} de retard`}</b>
        <div class="muted" style="font-size:12px">contre toi ${R.G.old ? `il y a ${Math.round((a.start - R.G.s.start) / (7 * 864e5))} semaines` : 'la dernière fois'} (${when}), au même stade de la séance</div></div></div>
    <div class="ghost-track me"><span style="width:${(100 * R.me / max).toFixed(1)}%"></span><i>Toi</i></div>
    <div class="ghost-track gh"><span style="width:${(100 * R.ghost / max).toFixed(1)}%"></span><i>Fantôme</i></div>
    <div class="ghost-foot muted">Séance complète du fantôme : ${u(R.total)}</div>
  </div>`;
}

/* ---------- Série de séances (streak) ---------- */
// La série compte les jours de séance d'affilée ; elle tombe si plus de STREAK_GAP jours séparent deux séances.
const STREAK_GAP = 14;
const STREAK_TIERS = [
  { at: 3, img: 's1', name: 'Série verte', title: 'Lancé' },
  { at: 10, img: 's2', name: 'Série bleue', title: 'Régulier' },
  { at: 25, img: 's3', name: 'Série violette', title: 'Acharné' },
  { at: 50, img: 's4', name: 'Série rouge', title: 'Inarrêtable' },
  { at: 100, img: 's5', name: 'Série en or', title: 'Légende' },
];
function streakOfDays(days) {
  const ds = [...new Set(days)].sort((a, b) => a - b);
  if (!ds.length) return { n: 0, best: 0 };
  let best = 1, run = 1;
  for (let i = 1; i < ds.length; i++) { run = ds[i] - ds[i - 1] <= STREAK_GAP ? run + 1 : 1; best = Math.max(best, run); }
  const last = ds[ds.length - 1], since = today() - last;
  if (since > STREAK_GAP) return { n: 0, best, lost: true, last };
  return { n: run, best, last, left: STREAK_GAP - since };
}
const myStreak = () => streakOfDays(state.sessions.map(s => dayN(isoOf(s.start))));
const peerStreak = P => (P.me ? myStreak() : streakOfDays((P.s || []).map(x => x[0])));
const streakTier = n => { let t = null; STREAK_TIERS.forEach((x, i) => { if (n >= x.at) t = { ...x, i }; }); return t; };
const streakImg = (t, cls = '') => `<img class="streak-img ${cls}" src="img/streak/${t ? t.img : 's1'}.webp" alt="${t ? t.name : ''}" loading="lazy">`;
/** Petit logo de série à côté d'un nom (rien sous le 1er palier). */
function streakChip(P) {
  const S = peerStreak(P), t = streakTier(S.n);
  return t ? `<span class="streak-chip" title="${t.name} : ${S.n} séances">${streakImg(t)}<b>${S.n}</b></span>` : '';
}
function streakCard() {
  const S = myStreak();
  if (!state.sessions.length) return '';
  const t = streakTier(S.n), next = STREAK_TIERS.find(x => x.at > S.n);
  const prevAt = t ? t.at : 0, pct = next ? (S.n - prevAt) / (next.at - prevAt) : 1;
  const warn = S.n && S.left <= 4;
  return `<div class="card streak-card${t ? ' t' + (t.i + 1) : ''}${S.n ? '' : ' off'}">
    <div class="streak-badge">${streakImg(t || STREAK_TIERS[0], t ? '' : 'locked')}</div>
    <div style="flex:1;min-width:0">
      ${S.n ? `<div class="hero-k">${t ? esc(t.name) + ' · ' + esc(t.title) : 'Série en cours'}</div>
        <b class="streak-n">${plural(S.n, 'séance')} d'affilée</b>`
      : `<div class="hero-k">Série perdue</div><b class="streak-n">Relance-la aujourd'hui</b>`}
      ${next ? `<div class="streak-bar"><span style="width:${(Math.max(0, Math.min(1, pct)) * 100).toFixed(0)}%"></span></div>
        <div class="muted" style="font-size:12px">${S.n ? `Encore ${plural(next.at - S.n, 'séance')} pour la ${next.name.toLowerCase()}` : `${plural(next.at, 'séance')} pour débloquer la ${next.name.toLowerCase()}`}${S.best > S.n ? ` · record ${S.best}` : ''}</div>`
      : `<div class="muted" style="font-size:12px">Palier maximum atteint 👑 · record ${S.best}</div>`}
      ${warn ? `<div class="streak-warn">${ic('warn')} Plus que ${plural(S.left, 'jour')} pour garder ta série</div>` : ''}
    </div></div>`;
}
/** À la fin d'une séance : animation si un nouveau palier est atteint. */
function checkStreakTier() {
  const S = myStreak(), t = streakTier(S.n), seen = state.streakSeen ?? -1, cur = t ? t.i : -1;
  if (cur > seen) {
    state.streakSeen = cur; save();
    const el = document.createElement('div');
    el.className = 'pr-flash st-flash';
    el.innerHTML = `<div class="st-box">${streakImg(t, 'big')}<div class="st-k">Nouveau palier</div><div class="st-t">${esc(t.name)}</div><div class="st-d">${esc(t.title)} · ${plural(S.n, 'séance')} d'affilée</div></div>`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el); haptic(); confetti();
    setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3100);
  } else if (cur < seen) { state.streakSeen = cur; save(); }   // série perdue : on pourra refêter les paliers
}
