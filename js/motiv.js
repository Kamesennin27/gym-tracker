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
  { at: 3, img: 't1', name: 'Série de pierre', title: 'Lancé' },
  { at: 7, img: 't2', name: 'Série de bronze', title: 'Motivé' },
  { at: 12, img: 't3', name: 'Série d\'argent', title: 'Régulier' },
  { at: 20, img: 't4', name: 'Série en or', title: 'Solide' },
  { at: 30, img: 't5', name: 'Série améthyste', title: 'Acharné' },
  { at: 45, img: 't6', name: 'Série de feu', title: 'En feu' },
  { at: 65, img: 't7', name: 'Série céleste', title: 'Inarrêtable' },
  { at: 100, img: 't8', name: 'Série divine', title: 'Légende' },
  { at: 150, img: 't9', name: 'Série du dragon', title: 'Mythique' },
];
// Thème Kawaii : 5 badges mignons répartis sur les 9 paliers
const STREAK_KAWAII = ['k1', 'k1', 'k2', 'k2', 'k3', 'k3', 'k4', 'k4', 'k5'];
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
const streakImgSrc = t => { const i = t ? STREAK_TIERS.findIndex(x => x.img === t.img) : 0; return state.settings.theme === 'kawaii' ? STREAK_KAWAII[Math.max(0, i)] : (t ? t.img : 't1'); };
const streakImg = (t, cls = '') => `<img class="streak-img ${cls}" src="img/streak/${streakImgSrc(t)}.webp" alt="${t ? t.name : ''}" loading="lazy">`;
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
/* Sons du feu d'artifice, synthétisés (aucun fichier) : sifflet de fusée, détonation, crépitements, grésillement des saules */
function fwAudio(W) {
  if (state.settings.fxSound === false || typeof unlockAudio !== 'function') return null;
  unlockAudio(); if (!actx) return null;
  const A = actx, master = A.createGain(), comp = A.createDynamicsCompressor();
  master.gain.value = .9; master.connect(comp).connect(A.destination);
  const len = A.sampleRate * 2, buf = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  let live = 0;
  const out = x => { if (!A.createStereoPanner) return master; const p = A.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, (x / W) * 1.6 - .8)); p.connect(master); return p; };
  const noise = (t, dur, type, f0, f1, vol, dest, q = 1) => {
    const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    src.buffer = buf; src.loop = true; src.playbackRate.value = .8 + Math.random() * .4;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(dest); src.start(t, Math.random() * 1.5); src.stop(t + dur + .05);
  };
  return {
    launch(x, dur) {
      if (A.state !== 'running' || live > 10) return; const t = A.currentTime, o = out(x);
      noise(t, dur, 'bandpass', 500, 2600, .05, o, 2);   // souffle qui monte
      if (Math.random() < .4) {                          // sifflet
        const osc = A.createOscillator(), g = A.createGain(); osc.type = 'sine';
        osc.frequency.setValueAtTime(900, t); osc.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 800, t + dur);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        osc.connect(g).connect(o); osc.start(t); osc.stop(t + dur + .05);
      }
    },
    boom(x, ty, big) {
      if (A.state !== 'running' || live > 10) return; live++; setTimeout(() => live--, 1500);
      const t = A.currentTime + .03 + Math.random() * .05, o = out(x), v = Math.min(1, big);
      noise(t, 1.6 * v, 'lowpass', 2200, 120, .9 * v, o);          // détonation
      noise(t, .25, 'highpass', 3000, 1500, .25, o);               // claquement
      const osc = A.createOscillator(), g = A.createGain();         // grondement grave
      osc.frequency.setValueAtTime(90, t); osc.frequency.exponentialRampToValueAtTime(32, t + .9);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.7 * v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1);
      osc.connect(g).connect(o); osc.start(t); osc.stop(t + 1.05);
      if (ty === 'crackle' || ty === 'cross') { const n = ty === 'crackle' ? 34 : 14, d0 = ty === 'crackle' ? .5 : .9;   // crépitements
        for (let i = 0; i < n; i++) noise(t + d0 + Math.random() * 1.3, .03 + Math.random() * .03, 'highpass', 2500 + Math.random() * 3000, 1800, .12 + Math.random() * .14, o); }
      if (ty === 'willow' || ty === 'palm') noise(t + .3, 2.6, 'highpass', 6000, 3000, .05, o);   // grésillement de la pluie d'or
    },
    end() { try { master.gain.setTargetAtTime(.0001, A.currentTime, .4); setTimeout(() => master.disconnect(), 3000); } catch (e) { /* rien */ } },
  };
}

function fireworks(ms = 9000, pal = null) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.fw')) return;
  const cv = document.createElement('canvas'); cv.className = 'fw'; cv.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; document.body.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.lineCap = 'round';
  const COL = pal || ['#ff5c8a', '#ffd23f', '#5cc8ff', '#7dff9a', '#c9a7ff', '#ff9f1c', '#ffffff'];
  const R = (a, b) => a + Math.random() * (b - a), pick = arr => arr[Math.random() * arr.length | 0];
  const GOLD = ['#ffd27a', '#ffc04d', '#fff1c2'];
  // types de bombes : pivoine, chrysanthème (traînées), saule doré (pluie qui tombe), anneau, double anneau,
  // cœur, palmier, crossette (qui se redivise), crépitante (paillettes qui clignotent), étoile
  const TYPES = ['peony', 'chrys', 'willow', 'ring', 'ring2', 'heart', 'palm', 'cross', 'crackle', 'star', 'peony', 'chrys'];
  const rockets = [], sparks = [], flashes = []; const MAX = 1400;
  let t0 = performance.now(), last = 0, raf, finale = false;
  const snd = fwAudio(W);
  const launch = (x, type) => {
    const ty = type || pick(TYPES), hy = H * R(.14, .42);
    const vy = Math.sqrt(2 * .09 * (H - hy)), rx = x ?? W * R(.12, .88);
    rockets.push({ x: rx, y: H + 4, px: 0, py: 0, vx: R(-.6, .6), vy: -vy, ty, c: pick(COL), c2: pick(COL) });
    if (snd) snd.launch(rx, Math.max(.4, vy / .09 / 60));
  };
  const spark = o => { if (sparks.length < MAX) sparks.push(Object.assign({ px: o.x, py: o.y, life: 1, fade: .012, drag: .985, grav: .045, size: 1.8, trail: false, strobe: false }, o)); };
  const burst = r => {
    const { x, y, ty, c, c2 } = r, big = R(.9, 1.25);
    if (snd) snd.boom(x, ty, big);
    flashes.push({ x, y, c, a: .55 });
    const ring = (n, sp, col, extra = {}) => { const rot = R(0, 6.3); for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; spark(Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: col }, extra)); } };
    if (ty === 'peony') { for (let i = 0; i < 90; i++) { const a = R(0, 6.3), sp = R(.4, 1) * 4.2 * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: i % 4 ? c : c2, fade: R(.01, .016) }); } }
    else if (ty === 'chrys') { for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283, sp = R(3.4, 4.4) * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, trail: true, fade: .011, size: 1.5 }); } }
    else if (ty === 'willow') { for (let i = 0; i < 80; i++) { const a = R(0, 6.3), sp = R(.5, 1) * 3.4 * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: pick(GOLD), trail: true, drag: .965, grav: .03, fade: .0065, size: 1.3 }); } }
    else if (ty === 'ring') { ring(60, 3.6 * big, c, { fade: .014 }); ring(14, 1, c2, { fade: .02 }); }
    else if (ty === 'ring2') { ring(56, 4 * big, c, { fade: .013 }); ring(40, 2.4 * big, c2, { fade: .015 }); }
    else if (ty === 'heart') { const col = pal ? c : '#ff5c8a'; for (let i = 0; i < 70; i++) { const t = i / 70 * 6.283, hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      spark({ x, y, vx: hx * .22 * big, vy: hy * .22 * big, c: col, drag: .975, grav: .02, fade: .012, size: 2 }); } }
    else if (ty === 'palm') { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.1, .1); for (let k = 0; k < 7; k++) { const sp = (3 + k * .35) * big;
      spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .6, c: k < 2 ? '#fff6d8' : pick(GOLD), trail: true, drag: .975, grav: .05, fade: .0085, size: 2.2 - k * .15 }); } } }
    else if (ty === 'cross') { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, sp = 3.3 * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, fade: .022, split: c2, size: 2.2 }); } }
    else if (ty === 'crackle') { for (let i = 0; i < 70; i++) { const a = R(0, 6.3), sp = R(.3, 1) * 3.8 * big; spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: i % 2 ? '#ffffff' : c, strobe: true, fade: R(.009, .014), size: 1.7 }); } }
    else if (ty === 'star') { const pts = 5; for (let i = 0; i < 75; i++) { const t = i / 75, seg = t * pts * 2, k = seg | 0, f = seg - k, r1 = k % 2 ? 1.5 : 4, r2 = k % 2 ? 4 : 1.5,
      rr = (r1 + (r2 - r1) * f) * big, a = t * 6.283 - Math.PI / 2; spark({ x, y, vx: Math.cos(a) * rr, vy: Math.sin(a) * rr, c, drag: .97, grav: .02, fade: .013, size: 2 }); } }
    // petites braises scintillantes autour de chaque bombe
    for (let i = 0; i < 14; i++) { const a = R(0, 6.3), sp = R(.3, 1.4); spark({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: '#fff', strobe: true, fade: .02, size: 1.1 }); }
  };
  const end = () => { cancelAnimationFrame(raf); if (snd) snd.end(); cv.classList.add('out'); setTimeout(() => cv.remove(), 600); };
  cv.addEventListener('click', end);
  (function frame(now) {
    const el = now - t0;
    // final : une salve serrée dans les 2 dernières secondes de tirs
    if (!finale && el > ms - 3600) { finale = true; for (let i = 0; i < 7; i++) setTimeout(() => launch(W * (.1 + i * .133), i % 2 ? 'chrys' : 'peony'), i * 140); setTimeout(() => { launch(W * .5, 'willow'); launch(W * .25, 'palm'); launch(W * .75, 'palm'); }, 1100); }
    if (el < ms - 3600 && now - last > R(300, 650)) { launch(); if (Math.random() < .3) launch(); last = now; }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    // éclair dans le ciel à chaque explosion
    for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i], rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 160);
      rg.addColorStop(0, f.c); rg.addColorStop(.25, f.c + '55'); rg.addColorStop(1, f.c + '00'); g.globalAlpha = f.a * .22; g.fillStyle = rg; g.fillRect(f.x - 160, f.y - 160, 320, 320); g.globalAlpha = 1;
      f.a -= .08; if (f.a <= 0) flashes.splice(i, 1); }
    // fusées avec leur traînée d'étincelles
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.px = r.x; r.py = r.y; r.x += r.vx; r.y += r.vy; r.vy += .09;
      g.strokeStyle = 'rgba(255,230,180,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(r.px, r.py); g.lineTo(r.x, r.y); g.stroke(); g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(r.x, r.y, 1.8, 0, 7); g.fill();
      if (Math.random() < .7) spark({ x: r.x, y: r.y + 3, vx: R(-.4, .4), vy: R(.3, 1.2), c: '#ffcf80', fade: .05, size: 1.1, grav: .02 });
      if (r.vy >= -.6) { burst(r); rockets.splice(i, 1); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.vx *= p.drag; p.vy *= p.drag; p.life -= p.fade;
      if (p.split && p.life < .55) { for (let k = 0; k < 4; k++) { const a = k * 1.571 + R(0, .4); spark({ x: p.x, y: p.y, vx: p.vx * .3 + Math.cos(a) * 1.6, vy: p.vy * .3 + Math.sin(a) * 1.6, c: p.split, fade: .025, size: 1.4 }); } sparks.splice(i, 1); continue; }
      if (p.life <= 0 || p.y > H + 20) { sparks.splice(i, 1); continue; }
      let al = Math.max(0, p.life); if (p.strobe) al *= Math.random() < .45 ? 1 : .08;
      g.globalAlpha = al;
      if (p.trail) { g.strokeStyle = p.c; g.lineWidth = p.size; g.beginPath(); g.moveTo(p.px - p.vx * 2, p.py - p.vy * 2); g.lineTo(p.x, p.y); g.stroke(); }
      else { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.size * (p.life > .85 ? 1.3 : 1), 0, 7); g.fill(); }
      g.globalAlpha = 1; }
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
  setTimeout(() => { fireworks(9000, k === 'juillet' ? ['#2350c8', '#ffffff', '#e63946'] : null); toast(k === 'juillet' ? '🎆 Bon 14 juillet ! Le feu d\'artifice est pour toi.' : k === 'ny' ? `🎆 Bonne année ${new Date().getFullYear()} ! Nouvelle année, nouveaux records.` : '🥂 Bon réveillon ! Finis l\'année en beauté.', 4200); }, 1500);
}
setTimeout(nyShow, 0);
