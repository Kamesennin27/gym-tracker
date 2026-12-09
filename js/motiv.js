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
  const ring = (pct, cls) => { const r = 22, c = 2 * Math.PI * r; return `<svg class="fc-ring ${cls}" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="${r}" /><circle cx="26" cy="26" r="${r}" class="on" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" /></svg>`; };
  return `<span class="label">Prochains caps <span class="lbl-note">· au rythme actuel</span></span><div class="fc-grid">${rows.map(F => {
    const pct = Math.max(0.03, Math.min(1, F.tr.now / F.goalKg)), stop = F.tr.perWeek < 0.1;
    return `<button class="fc-c${stop ? ' stop' : ''}" data-action="open-ex" data-name="${esc(F.name)}">
      <div class="fc-rw">${ring(pct, stop ? 'stop' : '')}<span class="fc-pc">${Math.round(pct * 100)}%</span></div>
      <span class="fc-n">${esc(F.name)}</span>
      <b class="fc-g">${fmt(round(F.tr.now, 0.5))} → ${fmt(F.goalKg)} kg</b>
      <span class="fc-w">${stop ? '⏸ Rythme à l\'arrêt' : `📅 ${etaText(F.goalEta) || 'dans plus d\'un an'}`}</span>
      <span class="fc-r ${stop ? '' : 'up'}">${F.tr.perWeek >= 0 ? '+' : '−'}${fmt(Math.abs(Math.round(F.tr.perWeek * 10) / 10))} kg/sem</span>
    </button>`;
  }).join('')}</div>
    <p class="muted" style="font-size:12px;margin:-4px 2px 14px">Projection de ton max estimé sur les 4 derniers mois. Plus tu avances, plus les gains ralentissent : un cap, pas une promesse.</p>`;
}

/* ---------- Bilan de l'année ---------- */
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const wrappedYear = () => { const d = new Date(); return d.getMonth() <= 1 ? d.getFullYear() - 1 : d.getFullYear(); };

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
  if (!(m === 11 || m === 0 || (m === 1 && d.getDate() === 1))) return '';   // visible jusqu'au 1er février inclus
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
    const rows = [{ P: { name: state.profile.name || 'Moi', emoji: state.profile.emoji, av: state.profile.avatar, fr: typeof myFr === 'function' ? myFr() : null, me: true }, n: o.n, ton: o.ton }, ...o.friends].sort((a, b) => b.n - a.n || b.ton - a.ton);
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
  { at: 3, img: 't1', name: 'Blason de pierre', title: 'Lancé' },
  { at: 7, img: 't2', name: 'Blason de bronze', title: 'Motivé' },
  { at: 12, img: 't3', name: 'Blason d\'argent', title: 'Régulier' },
  { at: 20, img: 't4', name: 'Blason en or', title: 'Solide' },
  { at: 30, img: 't5', name: 'Blason améthyste', title: 'Acharné' },
  { at: 45, img: 't6', name: 'Blason de feu', title: 'En feu' },
  { at: 65, img: 't7', name: 'Blason céleste', title: 'Inarrêtable' },
  { at: 100, img: 't8', name: 'Blason divin', title: 'Légende' },
  { at: 150, img: 't9', name: 'Blason du dragon', title: 'Mythique' },
  { at: 200, img: 't10', name: 'Blason de cristal', title: 'Cristallin' },
  { at: 250, img: 't11', name: 'Blason venimeux', title: 'Toxique' },
  { at: 300, img: 't12', name: 'Blason du dragon de glace', title: 'Glacial' },
  { at: 365, img: 't13', name: 'Blason infernal', title: 'Infernal' },
  { at: 450, img: 't14', name: 'Blason cosmique', title: 'Cosmique' },
  { at: 550, img: 't15', name: 'Blason du roi lion', title: 'Roi' },
  { at: 700, img: 't16', name: 'Blason du phénix', title: 'Phénix' },
  { at: 1000, img: 't17', name: 'Blason ultime', title: 'Immortel' },
];
// Thème Kawaii : 5 badges mignons répartis sur les 17 paliers
const STREAK_KAWAII = ['k1', 'k1', 'k2', 'k2', 'k3', 'k3', 'k4', 'k4', 'k5', 'k5', 'k5', 'k5', 'k5', 'k5', 'k5', 'k5', 'k5'];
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
/** Historique d'avant l'app : années × séances par semaine, compté à moitié (non enregistré). */
const HIST_RATE = 0.5;
function histRaw(h = state.profile.hist) { return h && h.y > 0 && h.pw > 0 ? Math.round(h.y * 52.18 * h.pw) : 0; }
const histBonus = h => Math.round(histRaw(h) * HIST_RATE);
/** Blasons : total de jours de séance (ne se perd jamais) + historique déclaré. */
const myTotal = () => new Set(state.sessions.map(s => dayN(isoOf(s.start)))).size + histBonus();
/** Historique déclaré une seule fois (accueil ou première ouverture), ensuite définitif. */
const histDone = () => !!(state.profile.hist && typeof state.profile.hist === 'object');
const HIST_YEARS = [0, .5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20], HIST_PW = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7];
const histYL = y => (y === 0 ? 'Je débute (moins de 6 mois)' : y === .5 ? '6 mois' : `${fmt(y)} an${y >= 2 ? 's' : ''}`);
function histDraft() { return (ui.histDraft = ui.histDraft || { y: 0, pw: Math.min(7, state.settings.weeklyGoal || 4) }); }
/** Champs de saisie (accueil et fenêtre de première ouverture). */
function histFields() {
  const d = histDraft(), b = histBonus(d), t = streakTier(b);
  return `<label class="ob-l">Tu t'entraînes depuis</label>
    <select class="txt" data-hist="y">${HIST_YEARS.map(y => `<option value="${y}" ${d.y === y ? 'selected' : ''}>${histYL(y)}</option>`).join('')}</select>
    ${d.y ? `<label class="ob-l">Séances par semaine, en moyenne</label>
    <select class="txt" data-hist="pw">${HIST_PW.map(v => `<option value="${v}" ${d.pw === v ? 'selected' : ''}>${fmt(v)}</option>`).join('')}</select>
    <p class="hist-calc">≈ ${histRaw(d)} séances avant l'app, comptées pour moitié : <b>+${b}</b> pour tes blasons${t ? ` (${esc(t.name.toLowerCase())})` : ''}.</p>` : ''}
    <p class="hist-honest">🤝 Sois honnête : ton blason est visible par tes amis, et <b>ce choix est définitif</b>.</p>`;
}
function histSave() { const d = histDraft(); state.profile.hist = { y: d.y, pw: d.y ? d.pw : 0, at: Date.now() }; ui.histDraft = null; save(); }
/** Utilisateur déjà installé qui n'a jamais répondu : fenêtre obligatoire, une seule fois. */
function histGate() {
  let el = document.querySelector('.hist-gate');
  const need = !DEMO && !histDone() && (state.programs.length || state.sessions.length) && !state.active && ui.tab !== 'guide';
  if (!need) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'hist-gate'; document.body.appendChild(el); }
  el.innerHTML = `<div class="hist-box" role="dialog" aria-modal="true" aria-labelledby="hg-t">
    <div class="hist-art">${streakImg(STREAK_TIERS[12])}${streakImg(STREAK_TIERS[8])}${streakImg(STREAK_TIERS[14])}</div>
    <h3 id="hg-t">Ton passé à la salle compte</h3>
    <p class="muted">Les blasons comptent tes jours de séance. Si tu t'entraînais avant l'app, une partie de ces séances est ajoutée à ton total.</p>
    ${histFields()}
    <button class="btn primary big" data-action="hist-ok">Valider</button></div>`;
}
const peerTotal = P => (P.me ? myTotal() : P.td != null ? P.td : new Set((P.s || []).map(x => x[0])).size);
const peerStreak = P => (P.me ? myStreak() : streakOfDays((P.s || []).map(x => x[0])));
const streakTier = n => { let t = null; STREAK_TIERS.forEach((x, i) => { if (n >= x.at) t = { ...x, i }; }); return t; };
const streakImgSrc = t => { const i = t ? STREAK_TIERS.findIndex(x => x.img === t.img) : 0; return state.settings.theme === 'kawaii' ? STREAK_KAWAII[Math.max(0, i)] : (t ? t.img : 't1'); };
const streakImg = (t, cls = '') => `<img class="streak-img ${cls}" src="img/streak/${streakImgSrc(t)}.webp" alt="${t ? t.name : ''}" loading="lazy">`;
/** Petit logo de série à côté d'un nom (rien sous le 1er palier). */
function streakChip(P) {
  const n = peerTotal(P), t = streakTier(n);
  return t ? `<span class="streak-chip t${t.i + 1}" title="${t.name} : ${n} jours de séance">${streakImg(t)}<b>${n}</b></span>` : '';
}
function streakCard() {
  const S = myStreak(), N = myTotal();
  if (!state.sessions.length && !N) return '';
  const t = streakTier(N), next = STREAK_TIERS.find(x => x.at > N);
  const prevAt = t ? t.at : 0, pct = next ? (N - prevAt) / (next.at - prevAt) : 1;
  const warn = S.n && S.left <= 4;
  return `<div class="card streak-card${t ? ' t' + (t.i + 1) : ''}${N ? '' : ' off'}">
    <div class="streak-badge">${streakImg(t || STREAK_TIERS[0], t ? '' : 'locked')}</div>
    <div style="flex:1;min-width:0">
      <div class="hero-k">${t ? esc(t.name) + ' · ' + esc(t.title) : 'Premier blason à 3 séances'}</div>
      <b class="streak-n">${plural(N, 'jour')} de séance</b>
      ${next ? `<div class="streak-bar"><span style="width:${(Math.max(0, Math.min(1, pct)) * 100).toFixed(0)}%"></span></div>
        <div class="muted" style="font-size:12px">Encore ${plural(next.at - N, 'séance')} pour le ${esc(next.name.toLowerCase())}</div>`
      : `<div class="muted" style="font-size:12px">Dernier blason atteint 👑</div>`}
      <div class="muted" style="font-size:12px">${S.n ? `🔥 Série : ${S.n} d'affilée` : 'Série à relancer'}${S.best > S.n ? ` · record ${S.best}` : ''}</div>
      <button class="stk-link" data-action="help" data-s="serie">Voir tous les blasons ›</button>
      ${warn ? `<div class="streak-warn">${ic('warn')} Plus que ${plural(S.left, 'jour')} pour garder ta série</div>` : ''}
    </div></div>`;
}
/** À la fin d'une séance : animation si un nouveau palier est atteint. */
function checkStreakTier() {
  const N = myTotal(), t = streakTier(N), seen = state.streakSeen ?? -1, cur = t ? t.i : -1;
  if (cur > seen) {
    state.streakSeen = cur; save();
    const el = document.createElement('div');
    el.className = 'pr-flash st-flash';
    el.innerHTML = `<div class="st-box">${streakImg(t, 'big')}<div class="st-k">Nouveau blason</div><div class="st-t">${esc(t.name)}</div><div class="st-d">${esc(t.title)} · ${plural(N, 'jour')} de séance</div></div>`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el); haptic(); confetti();
    setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3100);
  } else if (cur < seen) { state.streakSeen = cur; save(); }   // historique réduit : on pourra refêter les blasons
}

/* ---------- Thème Noël : compte à rebours ---------- */
function noelDay() {
  const d = new Date();
  return document.documentElement.dataset.theme === 'noel' && d.getMonth() === 11 ? d.getDate() : 0;
}
function noelChip() {
  const n = noelDay();
  if (!n) return '';
  return n < 25 ? `<span class="hh-chip noel">🎄 Noël dans ${plural(25 - n, 'jour')}</span>` : n === 25 ? `<span class="hh-chip noel">🎄 Joyeux Noël !</span>` : '';
}

/* ---------- Nouvel An : pastille + feu d'artifice (31 déc. au soir et 1er janv.) ---------- */
function nyMoment() {
  const d = new Date(), m = d.getMonth(), day = d.getDate();
  if (m === 11 && day === 31) return d.getHours() >= 18 ? 'eve' : 'day31';
  if (m === 0 && day === 1) return 'ny';
  return '';
}
function nyChip() {
  const k = nyMoment(), y = new Date().getFullYear();
  if (!k) return '';
  if (k === 'ny') return `<span class="hh-chip ny">🎆 Bonne année ${y} !</span>`;
  if (k === 'eve') { const h = 23 - new Date().getHours(); return `<span class="hh-chip ny">🥂 ${h ? `Plus que ${plural(h + 1, 'heure')} avant ${y + 1}` : `Dernière heure de ${y} !`}</span>`; }
  return `<span class="hh-chip ny">🥂 Réveillon ce soir</span>`;
}
/* Sons du feu d'artifice, synthétisés (aucun fichier) : sifflets, détonations, crépitements, grésillements, avions, compte à rebours */
function fwAudio(W) {
  if (state.settings.fxSound === false || typeof unlockAudio !== 'function') return null;
  unlockAudio(); if (!actx) return null;
  const A = actx, master = A.createGain(), comp = A.createDynamicsCompressor();
  master.gain.value = .9; master.connect(comp).connect(A.destination);
  const len = A.sampleRate * 2, buf = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  let live = 0;
  const ok = () => A.state === 'running';
  const out = x => { if (!A.createStereoPanner) return master; const p = A.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, (x / W) * 1.6 - .8)); p.connect(master); return p; };
  const noise = (t, dur, type, f0, f1, vol, dest, q = 1) => {
    const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    src.buffer = buf; src.loop = true; src.playbackRate.value = .8 + Math.random() * .4;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(dest); src.start(t, Math.random() * 1.5); src.stop(t + dur + .05);
  };
  const tone = (t, f0, f1, dur, vol, dest, type = 'sine') => {
    const o = A.createOscillator(), g = A.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .05);
  };
  const crackles = (t, n, spread, o, vol = .13) => { for (let i = 0; i < n; i++) noise(t + Math.random() * spread, .03 + Math.random() * .03, 'highpass', 2500 + Math.random() * 3000, 1800, vol * (.8 + Math.random() * .8), o); };
  return {
    launch(x, dur, whistle = Math.random() < .4) {
      if (!ok() || live > 12) return; const t = A.currentTime, o = out(x);
      noise(t, dur, 'bandpass', 500, 2600, .05, o, 2);
      if (whistle) tone(t, 900, 2400 + Math.random() * 800, dur, .035, o);
    },
    boom(x, ty, big) {
      if (!ok() || live > 12) return; live++; setTimeout(() => live--, 1500);
      const t = A.currentTime + .03 + Math.random() * .05, o = out(x), v = Math.min(1.3, big);
      noise(t, 1.6 * v, 'lowpass', 2200, 120, Math.min(1, .9 * v), o);
      noise(t, .25, 'highpass', 3000, 1500, .25, o);
      tone(t, 90, 32, 1, Math.min(.9, .7 * v), o);
      if (ty === 'crackle' || ty === 'cross') crackles(t + (ty === 'crackle' ? .5 : .9), ty === 'crackle' ? 34 : 14, 1.3, o);
      if (ty === 'dragon') crackles(t + .8, 40, 1, o, .16);
      if (ty === 'strobe') crackles(t + .4, 18, 2, o, .06);
      if (/^(willow|palm|kamuro|brocade|horsetail)$/.test(ty)) noise(t + .3, ty === 'kamuro' ? 3.4 : 2.6, 'highpass', 6000, 3000, .055, o);
      if (ty === 'salute') { noise(t, .5, 'highpass', 1500, 400, .5, o); tone(t, 60, 25, 1.4, .9, o); }
    },
    mine(x) { if (!ok()) return; const t = A.currentTime, o = out(x); noise(t, .35, 'bandpass', 800, 3000, .3, o, 1.5); noise(t, 1.2, 'highpass', 5000, 2500, .06, o); },
    pop(x) { if (!ok()) return; const t = A.currentTime, o = out(x); noise(t, .06, 'highpass', 1800, 900, .7, o); tone(t, 520, 140, .09, .5, o); noise(t + .05, 1.4, 'highpass', 4000, 2500, .08, o); },
    tchin() { if (!ok()) return; const t = A.currentTime + .25; [[2637, 0], [3951, 0], [2700, .06], [4050, .06]].forEach(([f, d]) => tone(t + d, f, f * .998, 1.6, .07, master)); },
    bell() { if (!ok()) return; const t = A.currentTime; [[523, .3], [1046, .16], [1569, .1], [2093, .06]].forEach(([f, v]) => tone(t, f, f, 2.8, v, master, 'sine')); },
    tick(hi) { if (!ok()) return; tone(A.currentTime, hi ? 1320 : 880, hi ? 1320 : 880, hi ? .5 : .18, .18, master, 'triangle'); },
    jet(dur) {   // passage des avions : grondement qui balaie de gauche à droite
      if (!ok()) return; const t = A.currentTime, p = A.createStereoPanner ? A.createStereoPanner() : null;
      if (p) { p.pan.setValueAtTime(-.9, t); p.pan.linearRampToValueAtTime(.9, t + dur); p.connect(master); }
      const dest = p || master;
      [['lowpass', 220, 520, .7], ['bandpass', 900, 1400, .18]].forEach(([ty, f0, f1, vol]) => {
        const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
        src.buffer = buf; src.loop = true; f.type = ty; f.Q.value = ty === 'bandpass' ? 3 : .7;
        f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + dur * .45); f.frequency.linearRampToValueAtTime(f0 * .7, t + dur);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .45); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .6);
        src.connect(f).connect(g).connect(dest); src.start(t); src.stop(t + dur + .7);
      });
    },
    end() { try { master.gain.setTargetAtTime(.0001, A.currentTime, .4); setTimeout(() => master.disconnect(), 3000); } catch (e) { /* rien */ } },
  };
}

/* Feu d'artifice. mode 'ny' : compte à rebours, année écrite en étincelles et grand bouquet ;
   mode 'juillet' : Patrouille de France et fumées tricolores, tour Eiffel qui scintille, cocardes, cascade. */
function fireworks(ms = 9000, pal = null, mode = '') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.fw')) return;
  const box = document.createElement('div'); box.className = 'fw'; box.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  const mk = () => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; box.appendChild(c); const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineCap = 'round'; return x; };
  const bg = mk(), g = mk(); document.body.appendChild(box);
  const COL = pal || (mode === 'ny' ? ['#ffd27a', '#ffc04d', '#fff1c2', '#ffffff', '#e6e9f5', '#c9a7ff', '#ffb3d9', '#9fd8ff', '#ffd27a'] : ['#ff5c8a', '#ffd23f', '#5cc8ff', '#7dff9a', '#c9a7ff', '#ff9f1c', '#ffffff']);
  const R = (a, b) => a + Math.random() * (b - a), pick = arr => arr[Math.random() * arr.length | 0];
  const GOLD = ['#ffd27a', '#ffc04d', '#fff1c2'], TRI = ['#2f6bff', '#ffffff', '#ff3045'];
  const BASIC = ['peony', 'chrys', 'willow', 'ring', 'ring2', 'heart', 'palm', 'cross', 'crackle', 'star'];
  const EXTRA = ['kamuro', 'horsetail', 'strobe', 'saturn', 'bouquet', 'spider', 'fish', 'dahlia', 'pistil', 'brocade', 'dragon', 'chg', 'comet', 'spinner', 'timerain', 'diadem'];
  const POOL = mode === 'ny' ? BASIC.concat(EXTRA, ['peony', 'chrys', 'kamuro', 'saturn', 'bouquet'])
    : mode === 'juillet' ? ['peony', 'chrys', 'ring2', 'cocarde', 'cocarde', 'palm', 'crackle', 'willow', 'star', 'saturn', 'strobe', 'bouquet', 'kamuro', 'dahlia', 'pistil', 'horsetail', 'comet', 'tricolor', 'tricolor', 'spinner', 'timerain', 'diadem']
    : BASIC.concat(['peony', 'chrys']);
  const rockets = [], sparks = [], flashes = [], smoke = []; const MAX = 3400;
  const t0 = performance.now(); let prev = t0, acc = 0, last = 0, raf, frameN = 0; const did = {};
  const at = (k, t, el) => !did[k] && el >= t && (did[k] = true);
  const snd = fwAudio(W);
  const year = (() => { const n = new Date(); return n.getMonth() === 11 ? n.getFullYear() + 1 : n.getFullYear(); })();
  const MID = 5000;   // minuit
  const T = mode === 'ny' ? { show: MID + 2600, finale: ms - 8500 } : mode === 'juillet' ? { show: 3600, finale: ms - 8500 } : { show: 0, finale: ms - 4500 };

  const spark = o => { if (sparks.length < MAX) sparks.push(Object.assign({ px: o.x, py: o.y, life: 1, fade: .012, drag: .985, grav: .045, size: 1.8, age: 0, ph: Math.random() * 8 | 0 }, o)); };
  const launch = (x, type) => {
    const ty = type || pick(POOL), hy = H * R(.12, .4);
    const vy = Math.sqrt(2 * .09 * (H - hy)), rx = x ?? W * R(.12, .88);
    rockets.push({ x: rx, y: H + 4, px: rx, py: H + 4, vx: R(-.6, .6), vy: -vy, ty, c: pick(COL), c2: pick(COL) });
    if (snd) snd.launch(rx, Math.max(.4, vy / (.09 * .85) / 60), ty === 'comet' ? false : undefined);
  };
  const radial = (x, y, n, spd, o, rnd = true) => { for (let i = 0; i < n; i++) { const a = rnd ? R(0, 6.283) : i / n * 6.283, sp = typeof spd === 'function' ? spd() : spd; const ex = typeof o === 'function' ? o(i) : o; spark(Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }, ex)); } };
  const ring = (x, y, n, sp, col, extra = {}, tilt = 0, flat = 1) => { const rot = R(0, 6.3); for (let i = 0; i < n; i++) { const a = rot + i / n * 6.283; let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * flat;
    if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); [vx, vy] = [vx * c - vy * s, vx * s + vy * c]; } spark(Object.assign({ x, y, vx, vy, c: col }, extra)); } };
  const flash = (x, y, c, a = .55, r = 160) => flashes.push({ x, y, c: c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c, a, r });

  // ---- texte écrit en étincelles (année, « 14 JUILLET ») ----
  const textPts = (str, size) => {
    const oc = document.createElement('canvas'), h = Math.ceil(size * 1.3); oc.width = W; oc.height = h; const c = oc.getContext('2d');
    c.font = `900 ${size}px -apple-system, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, W / 2, h / 2);
    const dd = c.getImageData(0, 0, W, h).data, pts = [], st = size > 80 ? 5 : 4;
    for (let y = 0; y < h; y += st) for (let x = 0; x < W; x += st) if (dd[(y * W + x) * 4 + 3] > 130) pts.push([x - W / 2, y - h / 2]);
    return pts;
  };
  const textBurst = (str, cx, cy, colOf) => {
    const size = Math.min(130, (W * .88) / (str.length * .62)), pts = textPts(str, size);
    flash(cx, cy, '#ffffff', .8, 260); if (snd) snd.boom(cx, 'salute', 1.2);
    pts.forEach(([px, py]) => spark({ x: cx + R(-6, 6), y: cy + R(-6, 6), tx: cx + px, ty: cy + py, form: 1, hold: 95, c: colOf(px / (W * .44)), size: size > 80 ? 2.1 : 1.7, fade: .011, grav: .03 }));
    radial(cx, cy, 60, () => R(2, 6), { c: '#fff6d8', fade: .02, size: 1.4, trail: true });
  };

  // ---- bombes ----
  const burst = (r, sc = 1) => {
    const { x, y, ty } = r, c = r.c, c2 = r.c2, big = R(.9, 1.25) * sc;
    if (snd && sc > .6) snd.boom(x, ty, big);
    flash(x, y, c, sc < 1 ? .3 : .55);
    if (sc > .6) smoke.push({ x, y, r: 30 * big, a: .07, c: '#aab0c4', vx: R(-.1, .1), vy: -.02, g: .35, max: 120 * big, d: .0006 });   // nuage de fumée laissé par la bombe
    switch (ty) {
      case 'peony': radial(x, y, 90, () => R(.4, 1) * 4.2 * big, i => ({ c: i % 4 ? c : c2, fade: R(.01, .016) })); break;
      case 'chrys': radial(x, y, 70, 3.9 * big, { c, trail: true, fade: .011, size: 1.5 }, false); break;
      case 'willow': radial(x, y, 80, () => R(.5, 1) * 3.4 * big, () => ({ c: pick(GOLD), trail: true, drag: .965, grav: .03, fade: .0065, size: 1.3 })); break;
      case 'ring': ring(x, y, 60, 3.6 * big, c, { fade: .014 }); ring(x, y, 14, 1, c2, { fade: .02 }); break;
      case 'ring2': ring(x, y, 56, 4 * big, c, { fade: .013 }); ring(x, y, 40, 2.4 * big, c2, { fade: .015 }); break;
      case 'heart': { const col = pal ? c : '#ff5c8a'; for (let i = 0; i < 70; i++) { const t = i / 70 * 6.283, hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        spark({ x, y, vx: hx * .22 * big, vy: hy * .22 * big, c: col, drag: .975, grav: .02, fade: .012, size: 2 }); } break; }
      case 'palm': for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R(-.1, .1); for (let k = 0; k < 7; k++) { const sp = (3 + k * .35) * big;
        spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .6, c: k < 2 ? '#fff6d8' : pick(GOLD), trail: true, drag: .975, grav: .05, fade: .0085, size: 2.2 - k * .15 }); } } break;
      case 'cross': radial(x, y, 18, 3.3 * big, { c, fade: .022, split: c2, size: 2.2 }, false); break;
      case 'crackle': radial(x, y, 70, () => R(.3, 1) * 3.8 * big, i => ({ c: i % 2 ? '#ffffff' : c, strobe: true, fade: R(.009, .014), size: 1.7 })); break;
      case 'star': for (let i = 0; i < 75; i++) { const t = i / 75, seg = t * 10, k = seg | 0, f = seg - k, r1 = k % 2 ? 1.5 : 4, r2 = k % 2 ? 4 : 1.5,
        rr = (r1 + (r2 - r1) * f) * big, a = t * 6.283 - Math.PI / 2; spark({ x, y, vx: Math.cos(a) * rr, vy: Math.sin(a) * rr, c, drag: .97, grav: .02, fade: .013, size: 2 }); } break;
      // ---- nouvelles bombes ----
      case 'kamuro': radial(x, y, 120, () => R(.4, 1) * 3.7 * big, () => ({ c: pick(GOLD), trail: true, drag: .955, grav: .022, fade: .0048, size: 1.25, glit: true, late: true })); break;
      case 'horsetail': for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + R(-1.2, 1.2), sp = R(1.5, 3.6) * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: i % 3 ? pick(GOLD) : c, trail: true, grav: .075, drag: .985, fade: .008, size: 1.4 }); } break;
      case 'strobe': radial(x, y, 90, () => R(.3, 1) * 3.2 * big, i => ({ c: i % 3 ? '#ffffff' : c, blink: true, drag: .95, grav: .012, fade: .0065, size: 1.9 })); break;
      case 'saturn': { radial(x, y, 60, () => R(.2, 1) * 2.4 * big, { c, fade: .013 }); ring(x, y, 80, 4.6 * big, c2, { fade: .011, size: 1.6 }, R(-.6, .6), .3); break; }
      case 'bouquet': radial(x, y, 24, 1.6, { c: '#fff6d8', fade: .03, size: 1.3 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + R(-.3, .3), sp = R(2.6, 3.6);
        spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: '#fff1c2', size: 1.4, fade: .028, sub: pick(['peony', 'ring', 'crackle', 'strobe', 'chrys', 'pistil']), trail: true }); } break;
      case 'spider': radial(x, y, 90, () => R(.8, 1) * 7.5 * big, () => ({ c: pick(GOLD), trail: true, drag: .925, grav: .03, fade: .016, size: 1 })); break;
      case 'fish': radial(x, y, 34, () => R(1.6, 3.4) * big, i => ({ c: i % 2 ? c : '#ffffff', wig: R(.9, 1.5), trail: true, drag: .975, grav: .015, fade: .011, size: 1.5 })); break;
      case 'dahlia': radial(x, y, 26, 3 * big, i => ({ c: i % 2 ? c : c2, trail: true, size: 2.8, fade: .011, drag: .975 }), false); break;
      case 'pistil': radial(x, y, 70, () => R(.6, 1) * 4 * big, { c, fade: .013 }); radial(x, y, 34, () => R(.2, 1) * 1.5 * big, { c: c2 === c ? '#ffffff' : c2, fade: .02, size: 2.2 }); break;
      case 'brocade': radial(x, y, 80, () => R(.5, 1) * 3.5 * big, () => ({ c: pick(GOLD), trail: true, drag: .97, grav: .035, fade: .008, size: 1.4, glit: true })); break;
      case 'dragon': radial(x, y, 30, () => R(.6, 1) * 3 * big, { c: pick(GOLD), fade: .02 }); radial(x, y, 34, () => R(.3, 1) * 3.4 * big, () => ({ c: '#ffcf80', egg: 40 + R(0, 40) | 0, fade: .004, size: .9, drag: .96, grav: .02 })); break;
      case 'chg': radial(x, y, 90, () => R(.5, 1) * 4 * big, { c, chg: c2 === c ? '#ffffff' : c2, fade: .01 }); break;
      case 'comet': for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + R(0, 1); spark({ x, y, vx: Math.cos(a) * 3.3, vy: Math.sin(a) * 3.3 - 1, c: pick(GOLD), tail: true, size: 2.6, fade: .012, drag: .98, grav: .04 }); } break;
      case 'smiley': { const col = '#ffd23f'; ring(x, y, 50, 3.6 * big, col, { fade: .012, drag: .975, grav: .015 }); [-1, 1].forEach(s => ring(x, y, 1, 0, col, { vx: s * 1.15 * big, vy: -1.2 * big, fade: .012, drag: .975, grav: .015, size: 3.2 }));
        for (let i = 0; i <= 12; i++) { const a = .5 + i / 12 * 2.14; spark({ x, y, vx: Math.cos(a) * 2.1 * big, vy: Math.sin(a) * 2.1 * big, c: col, fade: .012, drag: .975, grav: .015 }); } break; }
      case 'cocarde': radial(x, y, 40, () => R(.2, 1) * 1.6 * big, { c: '#2f6bff', fade: .014, size: 2 }); ring(x, y, 54, 2.9 * big, '#ffffff', { fade: .013 }); ring(x, y, 70, 4.2 * big, '#ff3045', { fade: .012 }); break;
      case 'tricolor': radial(x, y, 110, () => R(.55, 1) * 4.2 * big, () => ({ c: '#ffffff', fade: R(.009, .013) })); sparks.slice(-110).forEach(p => { p.c = p.vx < -1.1 ? '#2f6bff' : p.vx > 1.1 ? '#ff3045' : '#ffffff'; }); break;
      case 'spinner': for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; spark({ x, y, vx: Math.cos(a) * 3.2 * big, vy: Math.sin(a) * 3.2 * big, c: i % 2 ? c : '#fff1c2', spin: .09 * (i % 2 ? 1 : -1), trail: true, tail: true, drag: .985, grav: .02, fade: .009, size: 1.8 }); } break;
      case 'timerain': radial(x, y, 90, () => R(.4, 1) * 3.6 * big, () => ({ c: pick(GOLD), trail: true, drag: .965, grav: .03, fade: .006, size: 1.3, pop: true })); break;
      case 'diadem': radial(x, y, 80, () => R(.6, 1) * 4.2 * big, { c, fade: .011 }); ring(x, y, 60, 4.8 * big, '#fff1c2', { fade: .01, size: 1.4 }); radial(x, y, 30, () => R(.2, 1) * 1.4 * big, { c: c2, fade: .016, size: 2.2, glow: true }); break;
      case 'salute': flash(x, y, '#ffffff', 1, 320); radial(x, y, 40, () => R(4, 8), { c: '#ffffff', fade: .05, size: 1.6, trail: true }); break;
    }
    if (ty !== 'salute') radial(x, y, 14, () => R(.3, 1.4), { c: '#fff', strobe: true, fade: .02, size: 1.1 });
  };
  const mine = (x, col) => {   // gerbe tirée depuis le sol
    if (snd) snd.mine(x);
    for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + R(-.42, .42), sp = R(7, 11.5) * Math.sqrt(H / 844); spark({ x: x + R(-4, 4), y: H, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: i % 4 ? col : '#ffffff', trail: true, grav: .12, drag: .99, fade: .011, size: 1.6, strobe: i % 5 === 0 }); }
  };

  // ---- 14 juillet : Patrouille de France (7 Alpha Jet, fumées bleu / blanc / rouge) et tour Eiffel ----
  const JETS = [[0, 0, 1], [-30, -16, 0], [-60, -32, 0], [-30, 16, 2], [-60, 32, 2], [-46, 0, 1], [-84, 0, 1]];
  const jetDur = 4600, TW = Math.min(H * .34, 290), towerX = W * .5;
  let towerPath = null, towerTw = [];
  if (mode === 'juillet') {
    const h = TW, X = u => towerX + u * h, Y = v => H - v * h, p = new Path2D();
    p.moveTo(X(-.27), Y(0)); p.quadraticCurveTo(X(-.18), Y(.09), X(-.14), Y(.2)); p.lineTo(X(-.08), Y(.46)); p.lineTo(X(-.024), Y(.86)); p.lineTo(X(-.007), Y(.92)); p.lineTo(X(-.003), Y(1.02));
    p.lineTo(X(.003), Y(1.02)); p.lineTo(X(.007), Y(.92)); p.lineTo(X(.024), Y(.86)); p.lineTo(X(.08), Y(.46)); p.lineTo(X(.14), Y(.2)); p.quadraticCurveTo(X(.18), Y(.09), X(.27), Y(0));
    p.lineTo(X(.15), Y(0)); p.quadraticCurveTo(X(0), Y(.25), X(-.15), Y(0)); p.closePath();
    p.rect(X(-.165), Y(.215), .33 * h, .028 * h); p.rect(X(-.095), Y(.47), .19 * h, .022 * h); p.rect(X(-.03), Y(.875), .06 * h, .02 * h);
    towerPath = p;
    for (let i = 0; i < 900 && towerTw.length < 260; i++) { const tx = X(R(-.27, .27)), ty = Y(R(0, 1)); if (bg.isPointInPath(p, tx * dpr, ty * dpr)) towerTw.push([tx, ty]); }
    if (snd) snd.jet(jetDur / 1000);
  }
  // ---- Nouvel An : horloge, arc de Triomphe, bouteilles de champagne, confettis, bulles ----
  const conf = [], bubbles = [], CK = { x: W / 2, y: H * .3, r: Math.min(W * .3, 120) };
  const AW = Math.min(W * .56, 280), AH = AW * 1.02, arcX = W / 2;
  let arcPath = null, oldYear = [];
  const BOT = [{ x: W * .1, a: .5 }, { x: W * .9, a: -.5 }], BH = Math.min(110, H * .14);
  if (mode === 'ny') {
    const X = u => arcX + u * AW, Y = v => H - v * AH, p = new Path2D();
    p.rect(X(-.5), Y(.86), AW, AH * .86); p.rect(X(-.53), Y(.9), AW * 1.06, AH * .04); p.rect(X(-.5), Y(1), AW, AH * .1);
    const hole = (cx, w, h) => { p.moveTo(X(cx - w / 2), Y(0)); p.lineTo(X(cx - w / 2), Y(h - w / 2 * AW / AH)); p.arc(X(cx), Y(h - w / 2 * AW / AH), w / 2 * AW, Math.PI, 0); p.lineTo(X(cx + w / 2), Y(0)); p.closePath(); };
    hole(0, .3, .6);
    arcPath = p;
    // l'année qui s'achève, écrite en petites étincelles pendant le compte à rebours
    const sz = Math.min(64, W * .17), pts = textPts(String(year - 1), sz);
    pts.forEach(([px, py]) => { const o = { x: W / 2 + R(-40, 40), y: -20, tx: W / 2 + px, ty: H * .085 + py, form: 1, hold: 1e9, c: '#e6e9f5', size: 1.3, fade: .011, grav: .03 }; spark(o); oldYear.push(sparks[sparks.length - 1]); });
  }
  const drawBottle = (b, el, popped) => {
    bg.save(); bg.translate(b.x, H + 8); bg.rotate(b.a); const h = BH;
    const gr = bg.createLinearGradient(-h * .16, 0, h * .16, 0); gr.addColorStop(0, '#0d3b22'); gr.addColorStop(.45, '#2f8a55'); gr.addColorStop(1, '#0b2a18');
    bg.fillStyle = gr; bg.beginPath(); bg.moveTo(-h * .16, 0); bg.lineTo(-h * .16, -h * .55); bg.quadraticCurveTo(-h * .16, -h * .7, -h * .06, -h * .78); bg.lineTo(-h * .05, -h); bg.lineTo(h * .05, -h); bg.lineTo(h * .06, -h * .78); bg.quadraticCurveTo(h * .16, -h * .7, h * .16, -h * .55); bg.lineTo(h * .16, 0); bg.fill();
    bg.fillStyle = '#f2c14e'; bg.fillRect(-h * .065, -h * 1.0, h * .13, h * .2);   // collerette dorée
    bg.fillStyle = '#fff6e0'; bg.fillRect(-h * .13, -h * .45, h * .26, h * .2); bg.fillStyle = '#c99a2e'; bg.fillRect(-h * .13, -h * .38, h * .26, h * .04);   // étiquette
    if (!popped) { bg.fillStyle = '#d8b27a'; bg.fillRect(-h * .045, -h * 1.08, h * .09, h * .08); }
    bg.fillStyle = 'rgba(255,255,255,.25)'; bg.fillRect(-h * .11, -h * .6, h * .03, h * .5);
    bg.restore();
  };
  const neck = b => [b.x + Math.sin(b.a) * BH, H + 8 - Math.cos(b.a) * BH];
  const morphYear = () => {   // minuit : l'ancienne année s'envole et devient la nouvelle
    const sz = Math.min(130, (W * .88) / (String(year).length * .62)), pts = textPts(String(year), sz);
    pts.forEach(([px, py], i) => { let p = oldYear[i]; if (!p || !sparks.includes(p)) { const src = oldYear[i % Math.max(1, oldYear.length)]; spark({ x: src ? src.x : W / 2, y: src ? src.y : H * .1, form: 1, fade: .011, grav: .03 }); p = sparks[sparks.length - 1]; }
      Object.assign(p, { tx: W / 2 + px, ty: CK.y + py, form: 1, hold: 150, c: pick([GOLD[0], GOLD[1], '#ffffff', GOLD[2]]), size: 2.1 }); });
    oldYear.slice(pts.length).forEach(p => { p.form = 0; p.vx = R(-2, 2); p.vy = R(-2, 1); });
  };
  const drawJet = (x, y, ang) => {
    bg.save(); bg.translate(x, y); bg.rotate(ang); bg.fillStyle = '#c9d3e3'; bg.strokeStyle = '#5a6578'; bg.lineWidth = .8;
    bg.beginPath(); bg.moveTo(15, 0); bg.quadraticCurveTo(9, -3, 0, -2.6); bg.lineTo(-12, -2); bg.lineTo(-15, -8); bg.lineTo(-11.5, -8); bg.lineTo(-7, -2); bg.lineTo(-12, 2.4); bg.lineTo(0, 2.8); bg.quadraticCurveTo(9, 3, 15, 0); bg.fill(); bg.stroke();
    bg.fillStyle = '#9aa6ba'; bg.beginPath(); bg.moveTo(3, 0.5); bg.lineTo(-6, 6.5); bg.lineTo(-8.5, 6.5); bg.lineTo(-4, 0.5); bg.fill();
    bg.fillStyle = '#7fd0ff'; bg.beginPath(); bg.ellipse(6, -2.4, 3.6, 1.6, 0, 3.14, 6.28); bg.fill();
    bg.fillStyle = '#ffb347'; bg.beginPath(); bg.arc(-12.5, 0, 1.2, 0, 7); bg.fill(); bg.restore();
  };

  const end = () => { cancelAnimationFrame(raf); if (snd) snd.end(); box.classList.add('out'); setTimeout(() => box.remove(), 600); };
  box.addEventListener('click', end);

  // ---- physique (pas fixe : même vitesse à 60 et 120 images/s) ----
  // ---- ralenti : vitesse réaliste (les vraies bombes s'ouvrent et retombent en 3-4 s) ----
  const S = .6, RS = .85;
  // halo lumineux pré-rendu par couleur (bien plus beau qu'un simple point)
  const SPR = {};
  const sprite = c => { if (SPR[c]) return SPR[c]; const key = c; if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const o = document.createElement('canvas'); o.width = o.height = 48; const x = o.getContext('2d'), rg = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(.18, c); rg.addColorStop(.42, c + '66'); rg.addColorStop(1, c + '00'); x.fillStyle = rg; x.fillRect(0, 0, 48, 48); return (SPR[key] = o); };
  const candle = (x, cols, n, tilt = 0) => { for (let i = 0; i < n; i++) setTimeout(() => { if (snd) snd.mine(x); spark({ x, y: H, vx: tilt + R(-.25, .25), vy: -R(9.5, 12) * Math.sqrt(H / 844), c: cols[i % cols.length], size: 3, trail: true, grav: .12, drag: .996, fade: .008, glow: true }); }, i * 330); };
  const heartPt = (t, sc, cx, cy) => [cx + 16 * Math.sin(t) ** 3 * sc, cy - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * sc];
  const HEART = { t0: 5000, dur: 3600 }, ARROW = { t0: 8300, dur: 1500 }, hs = W * .021, hcx = W / 2, hcy = H * .3;
  const fallTo = (o) => ({ x: o.x, y: o.y });
  const flagBurst = (cx, cy) => {   // drapeau tricolore en étincelles, qui ondule
    const fw = W * .62, fh = fw * .62; flash(cx, cy, '#ffffff', .8, 240); if (snd) snd.boom(cx, 'salute', 1.1);
    for (let y = -fh / 2; y <= fh / 2; y += 7) for (let x = -fw / 2; x <= fw / 2; x += 7) { const f = (x + fw / 2) / fw;
      spark({ x: cx + R(-5, 5), y: cy + R(-5, 5), tx: cx + x, ty: cy + y, form: 1, hold: 150, wave: true, c: f < 1 / 3 ? '#2f6bff' : f < 2 / 3 ? '#e8ecff' : '#ff3045', size: 1.5, fade: .01, grav: .03 }); }
    for (let y = -fh / 2 - 6; y <= fh / 2 + 40; y += 5) spark({ x: cx - fw / 2 - 7, y: cy + y, tx: cx - fw / 2 - 7, ty: cy + y, form: 1, hold: 150, c: '#ffe3a0', size: 1.6, fade: .012, grav: .03 });   // hampe
  };

  const step = el => {
    frameN++;
    if (mode === 'ny') {
      [0, 1000, 2000, 3000, 4000].forEach((tt, i) => { if (at('cd' + i, tt, el) && snd) snd.tick(false); });
      if (at('mid', MID, el)) {
        morphYear(); flash(W / 2, CK.y, '#ffffff', 1, 340); if (snd) { snd.bell(); snd.boom(W / 2, 'salute', 1.2); }
        [.15, .85].forEach(fx => burst({ x: W * fx, y: H * .2, ty: 'kamuro', c: '#ffd27a', c2: '#ffffff' }, .8));
        BOT.forEach((b, k) => setTimeout(() => { const [nx, ny] = neck(b); b.popped = true; if (snd) snd.pop(nx);
          spark({ x: nx, y: ny, vx: Math.sin(b.a) * 9, vy: -11, c: '#d8b27a', size: 3, grav: .2, drag: .995, fade: .004 });   // le bouchon
          for (let i = 0; i < 140; i++) { const a = b.a - Math.PI / 2 + R(-.28, .28), sp = R(3, 10); spark({ x: nx, y: ny, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: pick(['#fff6d8', '#ffe7a8', '#ffffff', '#ffd27a']), size: R(.8, 1.8), grav: .16, drag: .985, fade: R(.008, .014) }); }
        }, 250 + k * 180));
        setTimeout(() => snd && snd.tchin(), 900);
        for (let i = 0; i < 170; i++) conf.push({ x: R(0, W), y: R(-H * .5, -10), vx: R(-.6, .6), vy: R(1, 2.2), r: R(0, 6.3), vr: R(-.15, .15), w: R(4, 8), h: R(6, 11), c: pick(['#ffd27a', '#ffc04d', '#ffffff', '#e6e9f5', '#c9a7ff', '#ffb3d9', '#9fd8ff']) });
      }
      if (at('smile', 13500, el)) launch(W * .5, 'smiley');
      if (at('cand', 9000, el)) { candle(arcX - AW * .38, GOLD, 6, -.5); candle(arcX + AW * .38, GOLD, 6, .5); }
      if (frameN % 3 === 0) { const b = pick(BOT), [nx] = neck(b); bubbles.push({ x: b.popped ? nx + R(-6, 6) : R(0, W), y: b.popped ? H - BH * .9 : H + 4, r: R(1, 3), vy: R(.4, 1.1), ph: R(0, 6) }); }
      for (let i = conf.length - 1; i >= 0; i--) { const c = conf[i]; c.x += c.vx + Math.sin(frameN * .05 + c.r) * .4; c.y += c.vy * .8; c.r += c.vr; if (c.y > H + 20) conf.splice(i, 1); }
      for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.vy; b.x += Math.sin(b.y * .05 + b.ph) * .3; if (b.y < H * .45) bubbles.splice(i, 1); }
    }
    if (mode === 'juillet') {
      if (at('txt', 11000, el)) textBurst('14 JUILLET', W / 2, H * .24, f => f < -.33 ? '#2f6bff' : f < .33 ? '#ffffff' : '#ff3045');
      if (at('flag', 14500, el)) flagBurst(W / 2, H * .3);
      if (at('cand', 9500, el)) { candle(towerX - TW * .22, TRI, 6, -.6); candle(towerX + TW * .22, TRI, 6, .6); }
    }
    // tirs courants
    if (el >= T.show && el < T.finale && el - last > R(380, 820) && !(mode === 'juillet' && ((el > 10800 && el < 13600) || (el > 14300 && el < 18300))) && !(mode === 'ny' && el < MID + 2600)) { launch(); if (Math.random() < .3) launch(); last = el; }
    // final
    if (at('fin1', T.finale, el)) {
      if (mode === 'ny') { for (let i = 0; i < 6; i++) setTimeout(() => mine(W * (.1 + i * .16), pick(COL)), i * 140);
        for (let i = 0; i < 5; i++) setTimeout(() => launch(W * (.1 + i * .2), 'strobe'), 900 + i * 110);
        for (let i = 0; i < 4; i++) setTimeout(() => launch(W * (.15 + i * .23), i % 2 ? 'spinner' : 'timerain'), 1900 + i * 140);
        for (let i = 0; i < 5; i++) setTimeout(() => launch(W * (.12 + i * .19), 'kamuro'), 3000 + i * 120);
        setTimeout(() => { launch(W * .5, 'bouquet'); launch(W * .2, 'diadem'); launch(W * .8, 'diadem'); }, 4000);
        for (let i = 0; i < 3; i++) setTimeout(() => burst({ x: W * (.25 + i * .25), y: H * R(.18, .3), ty: 'salute', c: '#ffffff', c2: '#ffffff' }), 5200 + i * 260);
      } else if (mode === 'juillet') { for (let i = 0; i < 3; i++) setTimeout(() => launch(W * (.2 + i * .3), 'cocarde'), i * 180);
        for (let i = 0; i < 5; i++) setTimeout(() => mine(W * (.08 + i * .21), TRI[i % 3]), 1100 + i * 120);
        for (let i = 0; i < 3; i++) setTimeout(() => launch(W * (.2 + i * .3), 'tricolor'), 2000 + i * 160);
        for (let i = 0; i < 7; i++) setTimeout(() => launch(W * (.1 + i * .133), i % 2 ? 'chrys' : 'peony'), 3000 + i * 120);
        setTimeout(() => { launch(W * .5, 'kamuro'); launch(W * .2, 'palm'); launch(W * .8, 'palm'); }, 4000);
        for (let i = 0; i < 3; i++) setTimeout(() => burst({ x: W * (.25 + i * .25), y: H * R(.15, .25), ty: 'salute', c: '#ffffff', c2: '#ffffff' }), 5200 + i * 260);
      } else { for (let i = 0; i < 7; i++) setTimeout(() => launch(W * (.1 + i * .133), i % 2 ? 'chrys' : 'peony'), i * 140); setTimeout(() => { launch(W * .5, 'willow'); launch(W * .25, 'palm'); launch(W * .75, 'palm'); }, 1100); }
    }
    // chutes du Niagara : rideau d'étincelles qui tombe du haut de l'écran pendant le final
    if (mode && el > T.finale + 2600 && el < T.finale + 6200) for (let i = 0; i < 4; i++) spark({ x: R(0, W), y: H * .08 + R(-3, 3), vx: R(-.1, .1), vy: R(0, .5), c: mode === 'juillet' ? pick(TRI) : pick(GOLD), grav: .05, drag: .99, fade: .0065, size: 1.2, trail: true });
    // cascade de la tour Eiffel
    if (towerPath && el > T.finale - 800 && el < T.finale + 5200) for (let i = 0; i < 3; i++) spark({ x: towerX + R(-.165, .165) * TW, y: H - .19 * TW, vx: R(-.15, .15), vy: R(0, .5), c: Math.random() < .5 ? '#ffffff' : '#ffe3a0', grav: .06, drag: .99, fade: .009, size: 1.1 });
    // fusées
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.px = r.x; r.py = r.y; r.x += r.vx * RS; r.y += r.vy * RS; r.vy += .09 * RS;
      if (Math.random() < (r.ty === 'comet' ? 1 : .6)) spark({ x: r.x, y: r.y + 3, vx: R(-.4, .4), vy: R(.3, 1.2), c: r.ty === 'comet' ? pick(GOLD) : '#ffcf80', fade: r.ty === 'comet' ? .025 : .04, size: r.ty === 'comet' ? 1.6 : 1.1, grav: .02 });
      if (r.vy >= -.6) { burst(r); rockets.splice(i, 1); } }
    // étincelles
    const fk = 1 - Math.pow(.86, S);
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.age += S; p.px = p.x; p.py = p.y;
      if (p.form) { const wy = p.wave ? Math.sin((p.tx - W / 2) * .035 - frameN * .09) * 7 : 0; p.x += (p.tx - p.x) * fk; p.y += (p.ty + wy - p.y) * fk; p.form += S; if (p.form > 26 + p.hold) { p.form = 0; p.vx = R(-.3, .3); p.vy = R(-.3, .5); } continue; }
      const dg = p.drag === 1 ? 1 : Math.pow(p.drag, S);
      if (p.spin) { const c = Math.cos(p.spin * S), s = Math.sin(p.spin * S); [p.vx, p.vy] = [p.vx * c - p.vy * s, p.vx * s + p.vy * c]; }
      p.x += p.vx * S; p.y += p.vy * S; p.vy += p.grav * S; p.vx *= dg; p.vy *= dg; p.life -= p.fade * S;
      if (p.wig) { const s = Math.sin(p.age * .35) * p.wig * S, n = Math.hypot(p.vx, p.vy) || 1; p.x += -p.vy / n * s; p.y += p.vx / n * s; }
      if (p.chg && p.life < .55) { p.c = p.chg; p.chg = null; }
      if (p.tail && Math.random() < .55 * S) spark({ x: p.x, y: p.y, vx: R(-.3, .3), vy: R(-.1, .4), c: pick(GOLD), fade: .035, size: 1.1, grav: .03 });
      if (p.glit && Math.random() < .08 * S && sparks.length < MAX * .85) spark({ x: p.x, y: p.y, vx: 0, vy: .2, c: '#ffffff', fade: .06, size: 1, grav: 0 });
      if (p.pop && p.life < .45 && Math.random() < .03 * S) { spark({ x: p.x, y: p.y, vx: 0, vy: 0, c: '#ffffff', fade: .09, size: 2.6, grav: 0, glow: true }); p.life -= .2; }
      if (p.egg && p.age >= p.egg) { radial(p.x, p.y, 6, () => R(.6, 1.4), { c: '#ffffff', fade: .05, size: 1.2, grav: .01 }); sparks.splice(i, 1); continue; }
      if (p.sub && p.life < .72) { burst({ x: p.x, y: p.y, ty: p.sub, c: pick(COL), c2: pick(COL) }, .45); sparks.splice(i, 1); continue; }
      if (p.split && p.life < .55) { for (let k = 0; k < 4; k++) { const a = k * 1.571 + R(0, .4); spark({ x: p.x, y: p.y, vx: p.vx * .3 + Math.cos(a) * 1.6, vy: p.vy * .3 + Math.sin(a) * 1.6, c: p.split, fade: .02, size: 1.4 }); } sparks.splice(i, 1); continue; }
      if (p.life <= 0 || p.y > H + 20) sparks.splice(i, 1); }
    for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].a -= .07; if (flashes[i].a <= 0) flashes.splice(i, 1); }
    // fumée et avions
    if (mode === 'juillet' && frameN % 2 === 0) jets(el).forEach(j => smoke.push({ x: j.x - Math.cos(j.a) * 14, y: j.y - Math.sin(j.a) * 14, r: 2.5, a: .5, c: j.c, vx: R(-.12, .05), vy: R(-.03, .08), g: .15, max: 17 }));
    for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.x += s.vx; s.y += s.vy; s.r = Math.min(s.max, s.r + s.g); s.a -= s.d || .0021; if (s.a <= 0) smoke.splice(i, 1); }
  };
  // positions des avions à l'instant el : passage tricolore, puis le cœur, puis la flèche
  const jets = el => {
    const out = [];
    if (el < jetDur) { const k = el / jetDur, lx = -100 + k * (W + 260), ly = H * (.3 - .1 * k), ang = -Math.atan2(H * .1, W + 260);
      JETS.forEach(([dx, dy, c]) => out.push({ x: lx + dx * Math.cos(ang) - dy * Math.sin(ang), y: ly + dx * Math.sin(ang) + dy * Math.cos(ang), a: ang, c: TRI[c] })); }
    if (el > HEART.t0 && el < HEART.t0 + HEART.dur) { const k = (el - HEART.t0) / HEART.dur;
      [1, -1].forEach(sg => { const t = Math.PI + sg * -1 * Math.PI * k, [x, y] = heartPt(t, hs, hcx, hcy), [x2, y2] = heartPt(t - sg * .02, hs, hcx, hcy);
        out.push({ x, y, a: Math.atan2(y2 - y, x2 - x), c: '#ff3045' }); }); }
    if (el > ARROW.t0 && el < ARROW.t0 + ARROW.dur) { const k = (el - ARROW.t0) / ARROW.dur, x0 = hcx - hs * 30, y0 = hcy + hs * 20, x1 = hcx + hs * 30, y1 = hcy - hs * 14;
      out.push({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, a: Math.atan2(y1 - y0, x1 - x0), c: '#ffffff' }); }
    return out;
  };

  const draw = el => {
    // décor (effacé à chaque image) : fumées, avions, tour, compte à rebours
    bg.clearRect(0, 0, W, H);
    for (const s of smoke) { bg.globalAlpha = s.a; bg.fillStyle = s.c; bg.beginPath(); bg.arc(s.x, s.y, s.r, 0, 7); bg.fill(); }
    bg.globalAlpha = 1;
    if (mode === 'juillet') jets(el).forEach(j => drawJet(j.x, j.y, j.a));
    if (towerPath) {
      const a = Math.min(1, el / 900); bg.globalAlpha = a;
      const tri = el > T.finale - 800 ? Math.min(1, (el - T.finale + 800) / 1200) : 0;   // la tour s'illumine en bleu-blanc-rouge pour le final
      const gr = bg.createLinearGradient(0, H - TW, 0, H); gr.addColorStop(0, '#ffdc8a'); gr.addColorStop(1, '#c46a14');
      bg.shadowColor = 'rgba(255,190,80,.6)'; bg.shadowBlur = 18; bg.fillStyle = gr; bg.fill(towerPath); bg.shadowBlur = 0;
      if (tri) { const tg = bg.createLinearGradient(0, H - TW, 0, H); tg.addColorStop(0, '#ff3045'); tg.addColorStop(.33, '#ff3045'); tg.addColorStop(.36, '#ffffff'); tg.addColorStop(.62, '#ffffff'); tg.addColorStop(.65, '#2f6bff'); tg.addColorStop(1, '#2f6bff');
        bg.globalAlpha = a * tri; bg.shadowColor = 'rgba(255,255,255,.5)'; bg.shadowBlur = 20; bg.fillStyle = tg; bg.fill(towerPath); bg.shadowBlur = 0; bg.globalAlpha = a; }
      bg.save(); bg.clip(towerPath); bg.strokeStyle = 'rgba(80,40,10,.4)'; bg.lineWidth = .8; bg.beginPath();
      for (let x = -TW; x < TW; x += 7) { bg.moveTo(towerX + x, H); bg.lineTo(towerX + x + TW, H - TW); bg.moveTo(towerX + x, H); bg.lineTo(towerX + x - TW, H - TW); } bg.stroke(); bg.restore();
      // scintillement : des centaines d'ampoules qui flashent
      if (el > 2400) { bg.fillStyle = '#ffffff'; for (let i = 0; i < 34; i++) { const [tx, ty] = pick(towerTw); const s = R(.8, 2); bg.globalAlpha = a * R(.6, 1); bg.beginPath(); bg.arc(tx, ty, s, 0, 7); bg.fill(); } }
      // phare au sommet
      const ang = el / 900; bg.globalAlpha = .08 * a; bg.fillStyle = '#fff6d0'; bg.beginPath(); bg.moveTo(towerX, H - TW * 1.02); bg.arc(towerX, H - TW * 1.02, W * 1.2, ang, ang + .06); bg.fill();
      bg.beginPath(); bg.moveTo(towerX, H - TW * 1.02); bg.arc(towerX, H - TW * 1.02, W * 1.2, ang + Math.PI, ang + Math.PI + .06); bg.fill(); bg.globalAlpha = 1;
    }
    if (mode === 'ny') {
      // bulles de champagne
      bg.strokeStyle = 'rgba(255,240,200,.45)'; bg.lineWidth = .8; for (const b of bubbles) { bg.beginPath(); bg.arc(b.x, b.y, b.r, 0, 7); bg.stroke(); }
      // arc de Triomphe illuminé, avec projection colorée après minuit
      bg.globalAlpha = Math.min(1, el / 900);
      const gr = bg.createLinearGradient(0, H - AH, 0, H); gr.addColorStop(0, '#f3c778'); gr.addColorStop(.6, '#c98a35'); gr.addColorStop(1, '#7a4510');
      bg.shadowColor = 'rgba(255,200,110,.55)'; bg.shadowBlur = 18; bg.fillStyle = gr; bg.fill(arcPath, 'evenodd'); bg.shadowBlur = 0;
      bg.save(); bg.clip(arcPath, 'evenodd');
      if (el > MID) { const k = Math.min(1, (el - MID) / 800), off = (el - MID) * .12 % (AW * 2), pg = bg.createLinearGradient(arcX - AW + off - AW, 0, arcX + off, 0);
        ['#ffb020', '#8a4dff', '#2f8bff', '#ff4fa0', '#ffb020'].forEach((c, i) => pg.addColorStop(i / 4, c)); bg.globalCompositeOperation = 'multiply'; bg.globalAlpha = .85 * k; bg.fillStyle = pg; bg.fillRect(arcX - AW, H - AH, AW * 2, AH); bg.globalAlpha = 1; bg.globalCompositeOperation = 'source-over'; }
      bg.strokeStyle = 'rgba(90,50,10,.45)'; bg.lineWidth = 1; bg.beginPath();
      [.12, .66, .74, .82, .95].forEach(v => { bg.moveTo(arcX - AW / 2, H - v * AH); bg.lineTo(arcX + AW / 2, H - v * AH); });
      [-.42, -.3, .3, .42].forEach(u => { bg.moveTo(arcX + u * AW, H - .14 * AH); bg.lineTo(arcX + u * AW, H - .68 * AH); }); bg.stroke();
      bg.fillStyle = 'rgba(110,60,15,.35)'; [-.36, .36].forEach(u => { bg.fillRect(arcX + (u - .045) * AW, H - .6 * AH, .09 * AW, .3 * AH); });   // bas-reliefs
      bg.restore(); bg.globalAlpha = 1;
      BOT.forEach(b => drawBottle(b, el, b.popped));
      // confettis
      for (const c of conf) { bg.save(); bg.translate(c.x, c.y); bg.rotate(c.r); bg.scale(1, Math.cos(c.r * 2.3)); bg.fillStyle = c.c; bg.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); bg.restore(); }
    }
    if (mode === 'ny' && el < MID + 700) {   // horloge de minuit et compte à rebours
      const out = el > MID ? (el - MID) / 700 : 0, s = 1 + out * .5;
      bg.save(); bg.globalAlpha = 1 - out; bg.translate(CK.x, CK.y); bg.scale(s, s);
      bg.fillStyle = 'rgba(12,14,34,.72)'; bg.beginPath(); bg.arc(0, 0, CK.r, 0, 7); bg.fill();
      bg.shadowColor = '#ffd27a'; bg.shadowBlur = 18; bg.strokeStyle = '#ffd27a'; bg.lineWidth = 4; bg.stroke(); bg.shadowBlur = 0;
      bg.strokeStyle = '#ffe7a8'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, l = i % 5 ? .05 : .12; bg.lineWidth = i % 5 ? 1 : 2.6; bg.beginPath(); bg.moveTo(Math.sin(a) * CK.r * .9, -Math.cos(a) * CK.r * .9); bg.lineTo(Math.sin(a) * CK.r * (.9 - l), -Math.cos(a) * CK.r * (.9 - l)); bg.stroke(); }
      const k = Math.min(1, el / MID), hand = (a, l, w, c) => { bg.strokeStyle = c; bg.lineWidth = w; bg.beginPath(); bg.moveTo(0, 0); bg.lineTo(Math.sin(a) * CK.r * l, -Math.cos(a) * CK.r * l); bg.stroke(); };
      hand(-(1 - k) * .0436, .5, 5, '#ffd27a'); hand(-(1 - k) * .52, .74, 3.2, '#ffd27a'); hand(-(1 - k) * 31.4, .82, 1.4, '#ff6b6b');
      bg.fillStyle = '#ffd27a'; bg.beginPath(); bg.arc(0, 0, 5, 0, 7); bg.fill();
      if (el < MID) { const n = 5 - Math.floor(el / 1000), f = (el % 1000) / 1000;
        bg.globalAlpha = (1 - out) * (f < .75 ? 1 : (1 - f) * 4); bg.font = `900 ${CK.r * .9}px -apple-system, system-ui, sans-serif`; bg.textAlign = 'center'; bg.textBaseline = 'middle';
        bg.shadowColor = '#ffd27a'; bg.shadowBlur = 24; bg.fillStyle = '#fff6d8'; bg.save(); bg.scale(1.25 - f * .25, 1.25 - f * .25); bg.fillText(n, 0, CK.r * .04); bg.restore(); }
      bg.restore();
    }
    if (mode === 'ny' && el > MID + 900 && el < MID + 8000) {
      const a = Math.min(1, (el - MID - 900) / 600, (MID + 8000 - el) / 700);
      bg.save(); bg.globalAlpha = a; bg.font = `italic 800 ${Math.min(34, W * .085)}px Georgia, 'Times New Roman', serif`; bg.textAlign = 'center';
      bg.shadowColor = '#ffb347'; bg.shadowBlur = 16; bg.fillStyle = '#ffe7a8'; bg.fillText('Bonne année !', W / 2, H * .3 + Math.min(130, W * .29) * .75); bg.restore();
    }
    // feu d'artifice (traînées qui s'estompent)
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (const f of flashes) { const rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      rg.addColorStop(0, f.c); rg.addColorStop(.25, f.c + '55'); rg.addColorStop(1, f.c + '00'); g.globalAlpha = Math.max(0, f.a) * .22; g.fillStyle = rg; g.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    g.globalAlpha = 1;
    for (const r of rockets) { g.strokeStyle = 'rgba(255,230,180,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(r.px, r.py); g.lineTo(r.x, r.y); g.stroke(); const s = r.ty === 'comet' ? 10 : 6; g.drawImage(sprite('#ffcf80'), r.x - s, r.y - s, s * 2, s * 2); }
    for (const p of sparks) {
      let al = Math.max(0, p.life);
      if (p.strobe || (p.late && p.life < .35)) al *= Math.random() < .45 ? 1 : .08;
      if (p.blink) al *= ((p.age + p.ph) >> 2) % 3 === 0 ? 1 : 0.04;
      if (p.form) al = Math.random() < .88 ? 1 : .45;
      if (p.egg) al = .35;
      if (!p.form && p.life < .22 && Math.random() < .3) al *= .3;   // les braises vacillent en mourant
      if (al < .02) continue;
      g.globalAlpha = al;
      if (p.trail && !p.form) { g.strokeStyle = p.c; g.lineWidth = p.size * .9; g.beginPath(); g.moveTo(p.px - p.vx * 3 * S, p.py - p.vy * 3 * S); g.lineTo(p.x, p.y); g.stroke(); }
      const s = p.size * (p.form || p.tx ? 2 : p.glow ? 4.5 : 3) * (p.life > .85 && !p.form ? 1.25 : 1);
      g.drawImage(sprite(p.c), p.x - s, p.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
  };

  (function frame(now) {
    acc += Math.min(100, now - prev); prev = now; const el = now - t0; let n = 0;
    while (acc >= 16.67 && n < 4) { step(el); acc -= 16.67; n++; }
    if (n) draw(el);
    if (el < ms || sparks.length || rockets.length) raf = requestAnimationFrame(frame); else end();
  })(t0);
}
function nyShow() {   // une fois par jour : le soir du 31 et le 1er janvier
  let k = nyMoment();
  const now = new Date();
  if (now.getMonth() === 6 && now.getDate() === 14 && now.getHours() >= 21) k = 'juillet';   // feu d'artifice du 14 juillet
  if (k !== 'eve' && k !== 'ny' && k !== 'juillet') return;
  const key = 'gt-ny-' + todayISO();
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (e) { /* stockage indisponible */ }
  setTimeout(() => { k === 'juillet' ? fireworks(28000, ['#2f6bff', '#ffffff', '#ff3045'], 'juillet') : fireworks(27000, null, 'ny'); toast(k === 'juillet' ? '🎆 Bon 14 juillet ! Le feu d\'artifice est pour toi.' : k === 'ny' ? `🎆 Bonne année ${new Date().getFullYear()} ! Nouvelle année, nouveaux records.` : '🥂 Bon réveillon ! Finis l\'année en beauté.', 4200); }, 1500);
}
setTimeout(nyShow, 0);

Object.assign(actions, {
  async 'hist-ok'() {
    const d = histDraft();
    const txt = d.y ? `${histYL(d.y)} à ${fmt(d.pw)} séance${d.pw > 1 ? 's' : ''} par semaine : +${histBonus(d)} jours de séance.` : 'Tu débutes : ton total partira de tes séances notées dans l\'app.';
    if (!await askConfirm(`Confirmer ?\n\n${txt} Tu ne pourras plus le modifier.`, { okText: 'Confirmer' })) return;
    histSave(); render(); haptic();
    if (typeof checkStreakTier === 'function') checkStreakTier();
    if (typeof syncOn === 'function' && syncOn() && typeof pushProfile === 'function') pushProfile().catch(() => {});
  },
});
