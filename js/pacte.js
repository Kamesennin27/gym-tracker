'use strict';

/* =========================================================
   Pacte à deux : deux amis s'engagent ensemble pour 4, 6 ou 8 semaines.
   - chacun fixe son nombre de séances par semaine et signe le contrat ;
   - chaque semaine tenue par LES DEUX fait grandir la flamme commune ;
   - un bouclier sauve une semaine ratée ; la suivante éteint la flamme ;
   - « Pacte tenu » si la flamme ne s'est jamais éteinte : cadre exclusif.
   Le pacte voyage dans la fiche synchronisée (champ « pa ») : rien à changer
   sur le serveur. Les relances passent par la table des réactions
   (clé « pacte|id|jour », emoji 👊).
   ========================================================= */

const PK_LVL = ['Braise', 'Étincelle', 'Flamme', 'Brasier', 'Fournaise', 'Volcan', 'Soleil', 'Supernova'];
const pkLvlName = n => PK_LVL[Math.min(n, PK_LVL.length - 1)];
const pkAll = () => state.pacts || (state.pacts = []);
const pkMeId = () => state.profile.id;
const pkMeP = () => ({ ...buildProfile(), me: true });
const pkFriendOf = p => state.friends.find(f => f.id === p.w) || null;
/** Jours de séance d'une fiche partagée (une entrée par séance : séries ou cardio). */
const pkDays = P => ((P && P.s) || []).filter(x => (x[2] || 0) > 0 || (x[6] || 0) > 0).map(x => x[0]);
const pkCnt = (D, a, b) => D.filter(d => d >= a && d <= b).length;
const pkMonday = () => dayN(mondayOf(todayISO()));
/** Signé jusqu'au mercredi : le pacte commence cette semaine ; sinon lundi prochain. */
const pkStartDay = () => { const m = pkMonday(); return today() - m <= 2 ? m : m + 7; };
/** Séances par semaine sur les 8 dernières semaines complètes. */
const pkAvgWeek = P => { const m = pkMonday(); return pkCnt(pkDays(P), m - 56, m - 1) / 8; };
const pkSuggest = P => Math.max(2, Math.min(5, Math.round(pkAvgWeek(P)) || 3));
const pkDayTxt = d => fmtDay(d, { weekday: 'long', day: 'numeric', month: 'short' });

/** Lecture complète d'un pacte : état, semaines, flamme, bouclier. */
function pkView(p) {
  const F = pkFriendOf(p), T = F && Array.isArray(F.pa) ? F.pa.find(x => x && x.id === p.id) || null : null;
  const mine = p.by === pkMeId(), t = today();
  const V = { p, F, T, mine, nA: p.n, nB: T ? T.n : null, weeks: [], streak: 0, held: 0, shield: 1, out: false };
  if (!F) return { ...V, st: 'lost' };
  if (p.st === 'quit') return { ...V, st: 'quit', who: 'me' };
  if (T && T.st === 'quit') return { ...V, st: 'quit', who: 'them' };
  if (p.st === 'no') return { ...V, st: 'no' };
  if (!T || T.st !== 'ok') {
    if (T && T.st === 'no') return { ...V, st: 'declined' };
    if (!mine) return { ...V, st: 'lost' };   // la proposition a disparu de sa fiche
    return { ...V, st: Date.now() - p.at > 14 * 864e5 ? 'expired' : 'pending' };
  }
  const from = mine ? T.from : p.from;
  if (from == null) return { ...V, st: 'pending' };
  const DA = pkDays(buildProfile()), DB = pkDays(F);
  // dernière mise à jour de sa fiche : sa séance de dimanche soir n'est peut-être pas encore arrivée
  const syncMs = DEMO ? Date.now() : +F.at || 0, dayMs = d => new Date(isoFromDayN(d) + 'T00:00:00').getTime();
  let streak = 0, held = 0, shield = 1, out = false, shieldW = null;
  for (let i = 0; i < p.wk; i++) {
    const a0 = from + 7 * i, a1 = a0 + 6, a = pkCnt(DA, a0, a1), b = pkCnt(DB, a0, a1);
    let s;
    if (t < a0) s = 'future';
    else if (t <= a1) s = 'cur';
    else if (a >= V.nA && b >= V.nB) { s = 'ok'; streak++; held++; out = false; }
    else if (a >= V.nA && t === a1 + 1 && syncMs < dayMs(a1 + 1)) s = 'wait';   // verdict le lendemain au plus tard
    else if (shield) { s = 'shield'; shield = 0; shieldW = i; }
    else { s = 'broken'; streak = 0; out = true; }
    V.weeks.push({ i, a0, a1, a, b, s, okA: a >= V.nA, okB: b >= V.nB });
  }
  const end = from + 7 * p.wk - 1, st = t < from ? 'upcoming' : t > end ? (V.weeks.some(w => w.s === 'wait') ? 'judging' : 'done') : 'active';
  const broken = V.weeks.some(w => w.s === 'broken');
  return { ...V, st, from, end, streak, held, shield, shieldW, out, broken, cur: V.weeks.find(w => w.s === 'cur') || null, ok: st === 'done' && !broken };
}
/** Le pacte à montrer : en attente, à venir, en cours, ou fini depuis moins de 8 jours. */
function pkCurrent() {
  const t = today();
  for (const p of [...pkAll()].reverse()) {
    if (p.arch) continue;
    const V = pkView(p);
    if (['pending', 'upcoming', 'active', 'judging'].includes(V.st)) return V;
    if (V.st === 'done' && t - V.end <= 8) return V;
    if (V.st === 'declined' || V.st === 'expired' || (V.st === 'quit' && V.who === 'them')) return V;
  }
  return null;
}
const pkBusy = () => { const V = pkCurrent(); return !!V && ['pending', 'upcoming', 'active', 'judging'].includes(V.st); };
/** Un pacte scellé est en cours (une proposition en attente n'empêche pas d'accepter celle d'un ami). */
const pkLocked = () => { const V = pkCurrent(); return !!V && ['upcoming', 'active', 'judging'].includes(V.st); };
/** Propositions reçues (signées par l'ami, pas encore acceptées ni refusées). */
function pkInvites() {
  const me = pkMeId(), known = new Set(pkAll().map(p => p.id)), out = [];
  state.friends.forEach(F => (Array.isArray(F.pa) ? F.pa : []).forEach(x => {
    if (x && x.by === F.id && x.w === me && x.st === 'ok' && !known.has(x.id) && Date.now() - (x.at || 0) < 14 * 864e5) out.push({ F, x });
  }));
  return out;
}
/** Ce qui part dans la fiche synchronisée. */
function pkPublish() {
  const L = (state.pacts || []).filter(p => Date.now() - (p.at || 0) < 150 * 864e5).slice(-6);
  return L.length ? L.map(p => ({ id: p.id, by: p.by, w: p.w, wk: p.wk, n: p.n, st: p.st, at: p.at, ...(p.from != null ? { from: p.from } : {}), ...(p.g ? { g: p.g } : {}) })) : undefined;
}
/** Pactes tenus jusqu'au bout sans que la flamme s'éteigne (pour le cadre exclusif). */
const pkHeldCount = () => (state.pacts || []).filter(p => { if (p.res) return p.res.ok; if (p.st !== 'ok' || !p.wk) return false; const V = pkView(p); return V.ok && today() - V.end > 8; }).length;

/* ---------- Relances (table des réactions) ---------- */
const pkNudgeKey = (p, d) => `pacte|${p.id}|${d}`;
/** Dernière relance reçue pour ce pacte : { day, n } ou null. */
function pkNudgeIn(p) {
  if (typeof REACTS === 'undefined') return null;
  const mine = REACTS[typeof myCode === 'function' ? myCode() : 'me'] || {};
  let best = null;
  Object.entries(mine).forEach(([k, a]) => {
    const m = k.match(/^pacte\|([^|]+)\|(\d+)$/); if (!m || m[1] !== p.id) return;
    const r = a.find(x => !x.m); if (r && (!best || +m[2] > best.day)) best = { day: +m[2], n: r.n };
  });
  return best && today() - best.day <= 2 ? best : null;
}
/** Appelée à chaque lecture des réactions : petit message pour une relance toute neuve. */
function pkNudgeCheck(mine) {
  const fresh = [];
  Object.entries(mine || {}).forEach(([k, a]) => { if (/^pacte\|/.test(k)) a.forEach(r => { if (!r.m) fresh.push(`${k}|${r.n}`); }); });
  const seen = state.pkNudgeSeen;
  state.pkNudgeSeen = fresh.slice(-60);
  if (!seen) return;
  const n = fresh.filter(s => !seen.includes(s));
  if (!n.length) return;
  const who = n[0].split('|').pop();
  toast(`👊 ${who} te relance : votre pacte compte sur toi !`, 4000);
  hapticPattern('warn');
}

/* ---------- Dessins ---------- */
// palettes de flamme par niveau : [bas extérieur, haut extérieur, bas milieu, haut milieu, cœur]
const PK_PAL = [null,
  ['#ea580c', '#fb923c', '#fbbf24', '#fde68a', '#fff7ed'],
  ['#ea580c', '#f97316', '#f59e0b', '#fde047', '#fffbeb'],
  ['#dc2626', '#f97316', '#f97316', '#fde047', '#ffffff'],
  ['#b91c1c', '#ef4444', '#f59e0b', '#fef08a', '#ffffff'],
  ['#7f1d1d', '#dc2626', '#f97316', '#fde047', '#ffffff'],
  ['#d97706', '#f59e0b', '#fde047', '#fef9c3', '#ffffff'],
  ['#6d28d9', '#8b5cf6', '#38bdf8', '#a5f3fc', '#ffffff']];
const PK_SCALE = [0, .64, .74, .84, .92, .98, 1.04, 1.1];
function pkFlame(lv, out = false, cls = '') {
  if (out) return `<svg class="pk-fl out ${cls}" viewBox="0 0 100 120" aria-hidden="true">
    <ellipse cx="50" cy="113" rx="20" ry="4.5" fill="#000" opacity=".3"/><path d="M33 112c2-8 9-12 17-12s15 4 17 12z" fill="#52525b"/><path d="M40 110c2-4 6-6 10-6s8 2 10 6z" fill="#71717a"/>
    <path class="pk-smk s1" d="M47 98c-9-10 7-15-1-27s5-18 0-30" fill="none" stroke="#a1a1aa" stroke-width="4" stroke-linecap="round"/>
    <path class="pk-smk s2" d="M55 99c7-9-5-15 2-25s-3-16 2-25" fill="none" stroke="#d4d4d8" stroke-width="3" stroke-linecap="round"/></svg>`;
  if (!lv) return `<svg class="pk-fl ember ${cls}" viewBox="0 0 100 120" aria-hidden="true"><defs><radialGradient id="pkEm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fb923c" stop-opacity=".85"/><stop offset=".5" stop-color="#ea580c" stop-opacity=".35"/><stop offset="1" stop-color="#7c2d12" stop-opacity="0"/></radialGradient>
    <linearGradient id="pkCo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#57534e"/><stop offset="1" stop-color="#1c1917"/></linearGradient></defs>
    <ellipse class="pk-emg" cx="50" cy="104" rx="34" ry="20" fill="url(#pkEm)"/><g transform="translate(50 116) scale(1.3) translate(-50 -116)">
    <path class="pk-emt" d="M50 84c3 5 7 8 7 13 0 4-3 6-7 6s-7-2-7-6c0-5 4-8 7-13z" fill="#fbbf24"/>
    <path d="M27 115c-2-7 2-12 9-12 6 0 10 4 9 12z" fill="url(#pkCo)"/><path d="M55 115c-1-7 4-11 10-11s10 4 9 11z" fill="url(#pkCo)"/><path d="M38 114c-1-9 5-15 12-15s13 6 12 15z" fill="url(#pkCo)"/>
    <path class="pk-emk" d="M44 108l4 3 3-5 5 4M31 110l3-2 3 3M60 110l3-2 4 3" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>
    <circle class="pk-spk" style="--d:-.4s;--x:-6px" cx="47" cy="98" r="1.6" fill="#fde047"/><circle class="pk-spk" style="--d:-1.3s;--x:5px" cx="54" cy="97" r="1.3" fill="#fdba74"/></svg>`;
  const L = Math.min(lv, 7), P = PK_PAL[L], s = PK_SCALE[L], id = 'pkf' + L;
  const sp = Array.from({ length: Math.min(9, L + 2) }, (_, i) => `<circle class="pk-spk" style="--d:-${(i * .37 % 1.9).toFixed(2)}s;--x:${((i * 37 % 23) - 11)}px" cx="${44 + (i * 13 % 14)}" cy="${60 + (i * 17 % 26)}" r="${(1 + (i % 3) * .5).toFixed(1)}" fill="${i % 2 ? P[3] : P[4]}"/>`).join('');
  return `<svg class="pk-fl lv${L} ${cls}" viewBox="0 0 100 120" aria-hidden="true"><defs>
    <linearGradient id="${id}o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[1]}"/></linearGradient>
    <linearGradient id="${id}m" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${P[2]}"/><stop offset="1" stop-color="${P[3]}"/></linearGradient>
    <radialGradient id="${id}g" cx=".5" cy=".7" r=".5"><stop offset="0" stop-color="${P[1]}" stop-opacity=".7"/><stop offset="1" stop-color="${P[1]}" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="pk-glow" cx="50" cy="86" rx="50" ry="${26 + L * 3}" fill="url(#${id}g)"/>
    <g transform="translate(50 116) scale(${s}) translate(-50 -116)">
      <path class="pk-o" d="M50 6C56 24 74 34 78 58c4 26-8 52-28 56C30 110 18 90 22 66c2-14 10-22 14-34 3 9 7 14 12 16-3-14-2-28 2-42z" fill="url(#${id}o)"/>
      <path class="pk-m" d="M50 40c5 12 18 20 18 40 0 18-8 30-18 30S32 98 32 80c0-10 5-17 9-25 2 6 5 9 8 10-1-9-1-17 1-25z" fill="url(#${id}m)"/>
      <path class="pk-c" d="M50 70c4 8 10 13 10 23 0 9-4 15-10 15s-10-6-10-15c0-10 6-15 10-23z" fill="${P[4]}"/>
    </g>${sp}</svg>`;
}
/** Chaîne entre les deux : a = côté gauche (toi), b = côté droit (l'ami), m = maillon du milieu. */
function pkChain(cls = '') {
  // --k : ordre d'allumage, des deux bouts vers le maillon du milieu
  let s = '';
  for (let i = 0; i < 4; i++) { const x = 24 + i * 24; s += `<rect class="pkl e ${i < 2 ? 'a' : 'b'}" style="--k:${i < 2 ? 1 + i * 2 : 1 + (3 - i) * 2}" x="${x - 7}" y="10.3" width="14" height="3.4" rx="1.7"/>`; }
  for (let i = 0; i < 5; i++) { const x = 12 + i * 24; s += `<ellipse class="pkl ${i < 2 ? 'a' : i > 2 ? 'b' : 'm'}" style="--k:${Math.min(i, 4 - i) * 2}" cx="${x}" cy="12" rx="9.4" ry="5.6"/>`; }
  return `<svg class="pk-chain ${cls}" viewBox="0 0 120 24" aria-hidden="true">${s}</svg>`;
}
const PK_SHIELD = '<svg class="pk-shd" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4 4.4 5.3v5.9c0 5 3.3 8.9 7.6 10.4 4.3-1.5 7.6-5.4 7.6-10.4V5.3z"/><path class="pk-shd-x" d="M12 5.5 7.3 7.3v3.9c0 3.3 2 5.8 4.7 6.9 2.7-1.1 4.7-3.6 4.7-6.9V7.3z" fill="none"/></svg>';
const PK_SEAL = `<svg class="pk-seal" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="pkSl" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#f87171"/><stop offset=".55" stop-color="#b91c1c"/><stop offset="1" stop-color="#5f0f0f"/></radialGradient></defs>
  <path d="M50 4c7 0 9 5 15 6s11-2 15 3 1 10 4 15 9 7 9 14-6 8-7 14 4 11 0 16-10 3-15 6-6 10-13 11-10-4-16-4-11 5-17 1-3-11-7-15-11-4-13-10 4-10 3-16-6-9-3-15 9-6 13-10 4-11 10-13 9 1 15-1 9-6 16-6z" fill="url(#pkSl)"/>
  <circle cx="50" cy="50" r="30" fill="none" stroke="#fecaca" stroke-width="1.6" opacity=".6"/><circle cx="50" cy="50" r="25" fill="none" stroke="#7f1d1d" stroke-width="1.2" opacity=".6"/>
  <path d="M50 30c3 7 12 11 12 22 0 8-5 14-12 14s-12-6-12-14c0-6 3-9 5-13 1 4 3 6 5 6-1-5-1-10 2-15z" fill="#fee2e2" opacity=".9"/></svg>`;
/** Avatar entouré d'un anneau de progression (séances de la semaine). */
function pkRing(P, have, need, side) {
  const f = need ? Math.min(1, have / need) : 0, C = 2 * Math.PI * 29, full = need && have >= need;
  return `<div class="pk-ring ${side}${full ? ' full' : ''}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="bg" cx="32" cy="32" r="29"/>${f > 0 ? `<circle class="fg" cx="32" cy="32" r="29" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}"/>` : ''}</svg>${avatar(P, 'xs pk-av')}${full ? `<i class="pk-tick">${ic('tick')}</i>` : ''}</div>`;
}
/** Les 7 jours de la semaine en cours : une pastille par séance, toi en haut, l'ami en bas. */
function pkStrip(V) {
  const w = V.cur; if (!w) return '';
  const t = today(), DA = pkDays(buildProfile()), DB = pkDays(V.F), L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  return `<div class="pk-strip" aria-label="Séances de la semaine">${L.map((l, i) => {
    const d = w.a0 + i, a = pkCnt(DA, d, d), b = pkCnt(DB, d, d);
    return `<span class="pk-d${d === t ? ' now' : d > t ? ' fut' : ''}"><small>${l}</small><i class="da${a ? ' on' : ''}">${a > 1 ? a : ''}</i><i class="db${b ? ' on' : ''}">${b > 1 ? b : ''}</i></span>`;
  }).join('')}</div>`;
}
/** La phrase qui donne envie d'y aller. */
function pkMsg(V) {
  const w = V.cur; if (!w) return { cls: '', txt: '' };
  const t = today(), name = esc(V.F.name), DA = pkDays(buildProfile()), DB = pkDays(V.F);
  const remA = Math.max(0, V.nA - w.a), remB = Math.max(0, V.nB - w.b), left = w.a1 - t + 1;
  const tA = pkCnt(DA, t, t), tB = pkCnt(DB, t, t), stake = V.shield ? 'le bouclier va sauter' : 'la flamme va s\'éteindre';
  if (!remA && !remB) return { cls: 'win', txt: `Semaine tenue pour vous deux ✅ La flamme grandit lundi.` };
  if (remA > left) return { cls: 'danger', txt: `Il reste ${plural(left, 'jour')} et il te manque ${plural(remA, 'séance')} : ${stake}.` };
  if (remB > left) return { cls: 'danger', txt: `Il reste ${plural(left, 'jour')} et il manque ${plural(remB, 'séance')} à ${name} : ${stake}.` };
  if (tB && !tA && remA) return { cls: 'go', txt: `${name} a fait sa séance aujourd'hui. À toi ! 💪` };
  if (!remA) return { cls: 'wait', txt: `Tu as fait ta part ✅ ${name} : encore ${plural(remB, 'séance')} d'ici dimanche.` };
  if (!remB) return { cls: 'go', txt: `${name} a fait sa part ✅ À toi : encore ${plural(remA, 'séance')} d'ici dimanche.` };
  if (remA === left) return { cls: 'tight', txt: `Plus de marge : une séance par jour jusqu'à dimanche pour toi.` };
  if (tA) return { cls: 'ok', txt: `Séance faite aujourd'hui ✅ Encore ${plural(remA, 'séance')} pour toi, ${plural(remB, 'séance')} pour ${name}.` };
  return { cls: '', txt: `Encore ${plural(remA, 'séance')} pour toi et ${plural(remB, 'séance')} pour ${name} d'ici dimanche.` };
}

/* ---------- Cartes ---------- */
function pkWeekBits(V, home) {
  const { p, F } = V, w = V.cur, m = pkMsg(V), nin = pkNudgeIn(p);
  const need = w && w.b < V.nB && !pkCnt(pkDays(F), today(), today());
  return `${pkStrip(V)}
    <p class="pk-msg ${m.cls}">${m.txt}</p>
    ${nin ? `<p class="pk-nin">${ic('fist')} ${esc(nin.n)} t'a relancé ${daysAgoN(nin.day)}</p>` : ''}
    ${need && !home ? (p.nud === today() ? `<p class="pk-nsent">${ic('fist')} Relance envoyée à ${esc(F.name)} aujourd'hui</p>` : `<button class="btn small pk-nudge" data-action="pk-nudge" data-id="${esc(p.id)}">${ic('fist')} Relancer ${esc(F.name)}</button>`) : ''}`;
}
function pkLive(V, home) {
  const { p, F } = V, me = pkMeP(), w = V.cur;
  const lateA = w && V.nA - w.a > w.a1 - today() + 1, lateB = w && V.nB - w.b > w.a1 - today() + 1;
  const chain = V.out ? 'out' : `${V.streak ? 'lit' : 'dim'}${lateA ? ' wa' : ''}${lateB ? ' wb' : ''}`;
  const m = pkMsg(V);
  return `<div class="card pk-card pk-live lv${Math.min(V.streak, 7)}${V.out ? ' out' : ''}${m.cls === 'danger' ? ' danger' : ''}" data-action="pk-open" data-id="${esc(p.id)}">
    <div class="pk-head"><span class="pk-k">${ic('chain')} Pacte · semaine ${w.i + 1}/${p.wk}</span>
      <span class="pk-shw${V.shield ? '' : ' used'}" title="${V.shield ? 'Bouclier intact : il sauvera une semaine ratée' : 'Bouclier utilisé'}">${PK_SHIELD}</span></div>
    <div class="pk-duo">
      <div class="pk-side">${pkRing(me, w.a, V.nA, 'a')}<b>Toi</b><small>${w.a}/${V.nA}</small></div>
      <div class="pk-mid">${pkChain(chain)}<div class="pk-flw">${pkFlame(V.streak, V.out)}${V.streak ? `<b class="pk-num">${V.streak}</b>` : ''}</div></div>
      <div class="pk-side">${pkRing(F, w.b, V.nB, 'b')}<b>${esc(F.name)}</b><small>${w.b}/${V.nB}</small></div>
    </div>
    <div class="pk-lvl">${V.out ? 'Flamme éteinte · rallumez-la cette semaine' : V.streak ? `${pkLvlName(V.streak)} · ${plural(V.streak, 'semaine')} d'affilée` : 'Braise · tenez cette semaine pour l\'allumer'}</div>
    ${pkWeekBits(V, home)}
  </div>`;
}
function pkCard(V, home) {
  const { p, F } = V, me = pkMeP(), id = esc(p.id), name = esc(F ? F.name : '');
  if (V.st === 'active') return pkLive(V, home);
  if (V.st === 'pending') return `<div class="card pk-card pk-small" data-action="pk-open" data-id="${id}">
    <div class="pk-mini">${avatar(me, 'xs pk-av')}${pkChain('dim')}${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><b>Pacte proposé à ${name}</b><small>${typeof verOlder === 'function' && verOlder(F.ver, '1.20.0') ? `${name} doit d'abord mettre l'app à jour (version 1.20) pour le voir.` : 'En attente de sa signature ✍️'}</small></div><i class="pk-chev">›</i></div>`;
  if (V.st === 'judging') return `<div class="card pk-card pk-small up" data-action="pk-open" data-id="${id}">
    <div class="pk-mini">${avatar(me, 'xs pk-av')}<span class="pk-mini-fl">${pkFlame(V.streak, V.out)}</span>${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><b>Dernière semaine terminée ⏳</b><small>Verdict dès que ${name} synchronise ses séances, au plus tard demain.</small></div><i class="pk-chev">›</i></div>`;
  if (V.st === 'upcoming') return `<div class="card pk-card pk-small up" data-action="pk-open" data-id="${id}">
    <div class="pk-mini">${avatar(me, 'xs pk-av')}<span class="pk-mini-fl">${pkFlame(0)}</span>${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><b>Pacte scellé avec ${name} ✍️</b><small>Il commence ${pkDayTxt(V.from)} · ${p.n} séances par semaine pour toi, ${V.nB} pour ${name}</small></div><i class="pk-chev">›</i></div>`;
  if (V.st === 'done') return `<div class="card pk-card pk-done${V.ok ? ' won' : ''}" data-action="pk-open" data-id="${id}">
    <div class="pk-done-top"><div class="pk-mini big">${avatar(me, 'xs pk-av')}<span class="pk-mini-fl">${pkFlame(V.ok ? Math.max(1, V.streak) : 0, !V.ok && V.out)}</span>${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><b>${V.ok ? `Pacte tenu avec ${name} 🏅` : `Pacte terminé avec ${name}`}</b><small>${V.held}/${p.wk} semaines tenues${V.ok ? ' · la flamme ne s\'est jamais éteinte' : ''}</small></div></div>
    <div class="pk-done-b"><button class="btn small${V.ok ? ' primary' : ''}" data-action="pk-new" data-w="${esc(F.id)}">${ic('chain')} Remettre ça</button><button class="btn small ghost" data-action="pk-arch" data-id="${id}">Ranger</button></div></div>`;
  const txt = V.st === 'declined' ? `${name} a refusé le pacte.` : V.st === 'expired' ? `${name} n'a pas signé à temps : la proposition a expiré.` : `${name} a quitté le pacte : la flamme s'éteint.`;
  return `<div class="card pk-card pk-small gone"><div class="pk-mini">${avatar(me, 'xs pk-av')}${pkChain('out')}${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><b>${txt}</b><small>Tu peux proposer un pacte à quelqu'un d'autre.</small></div><button class="btn small ghost" data-action="pk-arch" data-id="${id}">OK</button></div>`;
}
function pkInviteCard({ F, x }) {
  return `<div class="card pk-card pk-inv" data-action="pk-accept" data-id="${esc(x.id)}" data-w="${esc(F.id)}">
    <div class="pk-inv-seal">${PK_SEAL}${avatar(F, 'xs pk-av')}</div>
    <div class="pk-sm-t"><small class="pk-inv-k">Proposition de pacte</small><b>${esc(F.name)} te propose un pacte de ${x.wk} semaines</b><small>${plural(x.n, 'séance')} par semaine pour lui · à toi de fixer les tiennes</small></div>
    <span class="btn small primary">Lire</span></div>`;
}
function pkPromo() {
  return `<div class="card pk-card pk-promo">
    <div class="pk-promo-art">${avatar(pkMeP(), 'xs pk-av')}<div class="pk-mid">${pkChain('lit')}<div class="pk-flw">${pkFlame(3)}</div></div><span class="avatar xs pk-av pk-q">?</span></div>
    <b class="pk-promo-t">Scelle un pacte avec un pote</b>
    <p>4 à 8 semaines, chacun son nombre de séances. Chaque semaine tenue par vous deux fait grandir votre flamme. Si l'un de vous lâche, elle s'éteint.</p>
    <button class="btn primary" data-action="pk-new">${ic('chain')} Sceller un pacte</button></div>`;
}
/** Accueil : l'invitation et le pacte en cours, sinon rien. */
function pkHome() {
  if (!state.friends.length) return '';
  const inv = pkInvites(), V = pkCurrent();
  return (inv.length && !pkLocked() ? pkInviteCard(inv[0]) : '') + (V ? pkCard(V, true) : '');
}
/** Onglet Amis : la section du pacte. */
function pkSection() {
  const inv = pkInvites(), V = pkCurrent(), busy = pkLocked();
  let h = `<span class="label" id="pk-sec">Pacte à deux ${helpLink('pacte')}</span>`;
  inv.forEach(i => { h += busy ? `<div class="card pk-card pk-small gone"><div class="pk-sm-t"><b>${esc(i.F.name)} te propose aussi un pacte</b><small>Finis d'abord ton pacte en cours.</small></div><button class="btn small ghost" data-action="pk-decline" data-id="${esc(i.x.id)}" data-w="${esc(i.F.id)}">Refuser</button></div>` : pkInviteCard(i); });
  h += V ? pkCard(V, false) : inv.length ? '' : pkPromo();
  return h;
}
/** Fiche d'un ami : proposer un pacte, ou voir celui en cours avec lui. */
function pkFriendRow(f) {
  const V = pkCurrent();
  if (V && V.F && V.F.id === f.id && ['pending', 'upcoming', 'active', 'judging'].includes(V.st)) return `<button class="card pk-frow" data-action="pk-open" data-id="${esc(V.p.id)}">${ic('chain')}<span><b>Pacte en cours avec ${esc(f.name)}</b><small>${V.st === 'active' ? `Semaine ${V.cur.i + 1}/${V.p.wk} · ${V.streak ? `${pkLvlName(V.streak)} 🔥` : 'flamme à allumer'}` : V.st === 'upcoming' ? `Commence ${pkDayTxt(V.from)}` : V.st === 'judging' ? 'Verdict de la dernière semaine en attente' : 'En attente de sa signature'}</small></span><i>›</i></button>`;
  if (pkBusy() || (!DEMO && !f.syncCode)) return '';
  return `<button class="btn pk-fbtn" data-action="pk-new" data-w="${esc(f.id)}">${ic('chain')} Proposer un pacte à ${esc(f.name)}</button>`;
}

/* ---------- Objectif bonus (facultatif) ---------- */
/** Mouvements proposés pour l'objectif « record » : les plus pratiqués. */
function pkLifts() {
  const ex = buildProfile().ex || {};
  return Object.entries(ex).filter(([, e]) => (e.h || []).length >= 2 && (e.h || []).some(x => x[2] > 0))
    .sort((a, b) => b[1].h.length - a[1].h.length).slice(0, 10).map(([k, e]) => ({ k, n: e.n, e1: Math.max(...e.h.filter(x => x[0] > today() - 90).map(x => x[1]), 0) }));
}
function pkGoalDefault(t) {
  if (t === 'ex') { const L = pkLifts()[0]; return L ? { t: 'ex', k: L.k, n: L.n, kg: round((L.e1 || 20) * 1.05, 2.5) } : null; }
  if (t === 'bw') { const bw = buildProfile().bw; if (!bw) return null; const wg = state.weightGoal && state.weightGoal.target; return { t: 'bw', kg: wg || Math.round(bw - 2), s: bw }; }
  return null;
}
const pkGoalTxt = g => !g ? '' : g.t === 'ex' ? `${esc(g.n)} à ${fmt(g.kg)} kg (1RM estimé)` : `${fmt1(g.kg)} kg sur la balance`;
/** Avancement d'un objectif bonus pour une fiche, entre le début du pacte et aujourd'hui. */
function pkGoalProg(P, g, from) {
  if (!g || !P) return null;
  const t = today();
  if (g.t === 'ex') {
    const h = (P.ex && P.ex[g.k] && P.ex[g.k].h) || [];
    const before = h.filter(x => x[0] < from && x[0] >= from - 90).map(x => x[1]), during = h.filter(x => x[0] >= from && x[0] <= t).map(x => x[1]);
    const s = before.length ? Math.max(...before) : during.length ? Math.min(...during) : null;
    if (s == null) return { f: 0, now: '–', done: false };
    const c = during.length ? Math.max(s, ...during) : s;
    return { f: g.kg > s ? Math.max(0, Math.min(1, (c - s) / (g.kg - s))) : 1, now: `${fmt(round(c, 0.5))} kg`, done: c >= g.kg };
  }
  const W = P.w || [], s = g.s || (W.filter(x => x[0] <= from).slice(-1)[0] || W[0] || [0, P.bw])[1], c = P.bw;
  if (!c || !s) return { f: 0, now: '–', done: false };
  const dir = Math.sign(g.kg - s) || 1, f = g.kg === s ? 1 : Math.max(0, Math.min(1, (c - s) / (g.kg - s)));
  return { f, now: `${fmt1(c)} kg`, done: dir > 0 ? c >= g.kg - 0.05 : c <= g.kg + 0.05 };
}

/* ---------- Page du pacte ---------- */
function viewPacte() {
  const p = pkAll().find(x => x.id === ui.pkId), V = p && pkView(p);
  if (!V || !V.F) { ui.amisView = null; return viewAmis(); }
  const { F } = V, me = pkMeP(), t = today(), name = esc(F.name);
  const back = '<button class="back" data-action="pk-close">‹ Amis</button>';
  const lv = V.st === 'active' || V.st === 'done' ? V.streak : 0, w = V.st === 'active' ? V.cur : null;
  const sub = V.st === 'active' ? `Semaine ${V.cur.i + 1} sur ${p.wk} · jusqu'au ${fmtDay(V.end, { weekday: 'short', day: 'numeric', month: 'short' })}`
    : V.st === 'upcoming' ? `Commence ${pkDayTxt(V.from)} · dans ${plural(V.from - t, 'jour')}`
    : V.st === 'pending' ? `En attente de la signature de ${name}` : V.st === 'done' ? `Terminé le ${fmtDay(V.end, { day: 'numeric', month: 'long' })}`
    : V.st === 'judging' ? `Verdict dès que ${name} synchronise, au plus tard demain` : '';
  let h = back + `<div class="pk-hero lv${Math.min(lv, 7)}${V.out ? ' out' : ''}${V.ok ? ' won' : ''}">
    <div class="pk-hero-k">${ic('chain')} Pacte à deux</div>
    <div class="pk-hero-duo">
      <div class="pk-hside">${w ? pkRing(me, w.a, V.nA, 'a big') : avatar(me, 'xs pk-av big')}<b>Toi</b><small>${w ? `${w.a}/${V.nA} cette sem.` : `${plural(p.n, 'séance')} / sem.`}</small></div>
      <div class="pk-hmid">${pkChain(V.out ? 'out' : lv ? 'lit' : 'dim')}<div class="pk-flw">${pkFlame(lv, V.out)}${lv ? `<b class="pk-num">${lv}</b>` : ''}</div></div>
      <div class="pk-hside">${w ? pkRing(F, w.b, V.nB, 'b big') : avatar(F, 'xs pk-av big')}<b>${name}</b><small>${w ? `${w.b}/${V.nB} cette sem.` : V.nB != null ? `${plural(V.nB, 'séance')} / sem.` : 'pas encore signé'}</small></div>
    </div>
    <div class="pk-hero-lvl">${V.st === 'judging' ? 'Verdict en attente ⏳' : V.st === 'done' ? (V.ok ? 'Pacte tenu 🏅' : 'Pacte terminé') : V.out ? 'Flamme éteinte' : lv ? `${pkLvlName(lv)} · ${plural(lv, 'semaine')} d'affilée` : V.st === 'active' ? 'Braise : tenez la semaine pour l\'allumer' : V.st === 'pending' ? 'Signé de ton côté ✍️' : 'Pacte scellé, flamme à allumer'}</div>
    <div class="pk-hero-sub">${sub}</div></div>`;
  if (V.st === 'pending') {
    h += `<div class="card pk-terms"><p class="muted" style="margin:0">${typeof verOlder === 'function' && verOlder(F.ver, '1.20.0') ? `${name} utilise une ancienne version de l'app : il verra ta proposition après la mise à jour (1.20).` : `${name} voit ta proposition dans son onglet Amis et sur son accueil. Dès qu'il signe, le pacte démarre.`}</p></div>
      <button class="btn ghost danger pk-quit" data-action="pk-quit" data-id="${esc(p.id)}">Annuler la proposition</button>`;
    return h;
  }
  if (w) h += `<span class="label">Cette semaine · S${w.i + 1}</span><div class="card pk-week${pkMsg(V).cls === 'danger' ? ' danger' : ''}">${pkWeekBits(V, false)}</div>`;
  if (V.weeks.length) {
    h += `<span class="label">Les maillons</span><div class="card pk-links">${V.weeks.map(w => {
      const lab = w.s === 'ok' ? 'tenue' : w.s === 'shield' ? 'sauvée' : w.s === 'broken' ? 'cassée' : w.s === 'cur' ? 'en cours' : w.s === 'wait' ? 'à confirmer' : '';
      return `<div class="pk-lk ${w.s}"><span class="pk-lk-i">${w.s === 'ok' ? ic('tick') : w.s === 'shield' ? PK_SHIELD : w.s === 'broken' ? '✕' : w.s === 'wait' ? '…' : w.i + 1}</span><small>S${w.i + 1}</small>${w.s !== 'future' ? `<em>${w.a}·${w.b}</em>` : ''}${lab ? `<i>${lab}</i>` : ''}</div>`;
    }).join('<span class="pk-lk-j"></span>')}</div>
    <p class="muted pk-links-k">Chiffres : tes séances · celles de ${name}. ${V.shield ? 'Bouclier intact : il sauvera une semaine ratée.' : `Bouclier utilisé en semaine ${V.shieldW + 1}.`}</p>`;
  }
  // objectifs bonus
  const gA = p.g, gB = V.T && V.T.g;
  if (gA || gB) {
    const row = (P, g, who) => { const G = pkGoalProg(P, g, V.from); return G ? `<div class="pk-goal${G.done ? ' done' : ''}"><div class="pk-goal-t"><b>${who}</b><span>${pkGoalTxt(g)}</span></div><div class="pk-bar"><i style="width:${(G.f * 100).toFixed(0)}%"></i></div><small>${G.done ? 'Objectif atteint ⭐' : `Aujourd'hui : ${G.now}`}</small></div>` : ''; };
    h += `<span class="label">Objectifs bonus</span><div class="card">${gA ? row(buildProfile(), gA, 'Toi') : ''}${gB ? row(F, gB, name) : ''}</div>`;
  }
  // depuis le début
  if (V.st === 'active' || V.st === 'done') {
    const to = Math.min(t, V.end), sA = (buildProfile().s || []).filter(x => x[0] >= V.from && x[0] <= to), sB = (F.s || []).filter(x => x[0] >= V.from && x[0] <= to);
    const row = (l, a, b, f = v => fmt(v)) => `<div class="vs-row"><span class="vs-a">${f(a)}${a > b ? crown(a, b) : ''}</span><span class="vs-l">${l}</span><span class="vs-b">${b > a ? crown(b, a) : ''}${f(b)}</span></div>`;
    h += `<span class="label">Depuis le début du pacte</span><div class="card pk-stats"><div class="vs-row pk-vs-h"><span class="vs-a">Toi</span><span class="vs-l"></span><span class="vs-b">${name}</span></div>
      ${row('Séances', sA.length, sB.length)}${row('Volume', sum(sA.map(x => x[1] || 0)), sum(sB.map(x => x[1] || 0)), fmtK)}${row('Records', sum(sA.map(x => x[3] || 0)), sum(sB.map(x => x[3] || 0)))}</div>`;
  }
  h += `<span class="label">Le contrat</span><div class="card pk-terms">
    <div class="pk-tr"><span>Toi</span><b>${plural(p.n, 'séance')} par semaine</b></div>
    <div class="pk-tr"><span>${name}</span><b>${V.nB != null ? `${plural(V.nB, 'séance')} par semaine` : '–'}</b></div>
    <div class="pk-tr"><span>Durée</span><b>${p.wk} semaines${V.from != null ? ` · ${fmtDay(V.from, { day: 'numeric', month: 'short' })} → ${fmtDay(V.end, { day: 'numeric', month: 'short' })}` : ''}</b></div>
    <div class="pk-tr"><span>Règles</span><b>Une semaine compte si vous tenez tous les deux. 1 bouclier sauve une semaine ratée, la suivante éteint la flamme.</b></div></div>`;
  if (V.st === 'done') h += `<div class="pk-end-btns"><button class="btn primary" data-action="pk-new" data-w="${esc(F.id)}">${ic('chain')} Nouveau pacte avec ${name}</button><button class="btn ghost" data-action="pk-share" data-id="${esc(p.id)}">${ic('share')} Partager</button><button class="btn ghost" data-action="pk-arch" data-id="${esc(p.id)}">Ranger ce pacte</button></div>`;
  else if (V.st !== 'judging') h += `<button class="btn ghost danger pk-quit" data-action="pk-quit" data-id="${esc(p.id)}">Abandonner le pacte</button>`;
  return h;
}

/* ---------- Le contrat (proposer ou accepter) ---------- */
function viewPacteNew() {
  const N = ui.pkNew; if (!N) { ui.amisView = null; return viewAmis(); }
  const me = pkMeP(), F = N.w ? state.friends.find(f => f.id === N.w) : null, acc = N.mode === 'accept', name = F ? esc(F.name) : 'ton binôme';
  const pickable = state.friends.filter(f => DEMO || f.syncCode);
  const avg = pkAvgWeek(buildProfile());
  let h = `<button class="back" data-action="pk-cancel">‹ ${acc ? 'Amis' : 'Annuler'}</button>
  <div class="pk-contract${acc ? ' acc' : ''}">
    <div class="pkc-glow"></div>
    <div class="pkc-k">${acc ? `${name} te propose` : 'Contrat'}</div>
    <h2 class="pkc-t">Pacte à deux</h2>
    <div class="pkc-duo"><div class="pkc-p">${avatar(me, 'xs pk-av big')}<b>Toi</b></div><div class="pk-mid">${pkChain(F ? 'lit' : 'dim')}<div class="pk-flw">${pkFlame(F ? 2 : 0)}</div></div><div class="pkc-p">${F ? avatar(F, 'xs pk-av big') : '<span class="avatar xs pk-av big pk-q">?</span>'}<b>${F ? name : 'Avec qui ?'}</b></div></div>`;
  if (!acc && !F) {
    h += pickable.length ? `<div class="pkc-pick">${pickable.map(f => `<button data-action="pk-pick" data-w="${esc(f.id)}">${avatar(f, 'xs pk-av')}<span>${esc(f.name)}</span></button>`).join('')}</div>`
      : '<p class="muted" style="text-align:center">Le pacte se fait avec un ami relié par la synchro (Amis → Mon profil → code ami).</p>';
    return h + '</div>';
  }
  h += `<div class="pkc-sec"><span class="pkc-l">Durée</span>${acc ? `<b class="pkc-fixed">${N.wk} semaines <small>choisi par ${name}</small></b>`
    : `<div class="seg pkc-seg">${[4, 6, 8].map(v => `<button class="${N.wk === v ? 'on' : ''}" data-action="pk-wk" data-v="${v}" aria-pressed="${N.wk === v}">${v} sem.</button>`).join('')}</div>`}</div>
    ${acc ? `<div class="pkc-sec"><span class="pkc-l">Son engagement</span><b class="pkc-fixed">${plural(N.nB, 'séance')} par semaine</b></div>` : ''}
    <div class="pkc-sec"><span class="pkc-l">Ton engagement</span>
      <div class="pkc-step"><button data-action="pk-n" data-v="-1" aria-label="Moins"${N.n <= 1 ? ' disabled' : ''}>−</button><b>${N.n}</b><button data-action="pk-n" data-v="1" aria-label="Plus"${N.n >= 7 ? ' disabled' : ''}>+</button><span>séance${N.n > 1 ? 's' : ''}<br>par semaine</span></div>
      <small class="pkc-hint">${avg ? `Ta moyenne : ${fmt(Math.round(avg * 10) / 10)} par semaine sur 2 mois.${N.n > avg + 1.4 ? ' Ambitieux !' : ''}` : 'Choisis un rythme que tu tiens même les semaines chargées.'}</small></div>
    <div class="pkc-sec"><span class="pkc-l">Objectif bonus <small>facultatif</small></span>
      <div class="seg pkc-seg">${[['', 'Aucun'], ['ex', 'Un record'], ['bw', 'Un poids']].map(([k, l]) => `<button class="${(N.g ? N.g.t : '') === k ? 'on' : ''}" data-action="pk-goal" data-t="${k}">${l}</button>`).join('')}</div>
      ${N.g && N.g.t === 'ex' ? `<div class="pkc-goal"><select data-pkg="k">${pkLifts().map(L => `<option value="${esc(L.k)}"${L.k === N.g.k ? ' selected' : ''}>${esc(L.n)}</option>`).join('')}</select><input class="txt" data-pkg="kg" inputmode="decimal" value="${fmt(N.g.kg)}"><span>kg</span></div><small class="pkc-hint">Max estimé sur 1 rép. à atteindre avant la fin du pacte.</small>` : ''}
      ${N.g && N.g.t === 'bw' ? `<div class="pkc-goal"><span>Poids visé</span><input class="txt" data-pkg="kg" inputmode="decimal" value="${fmt1(N.g.kg)}"><span>kg</span></div><small class="pkc-hint">Moyenne sur 7 jours, à la fin du pacte.</small>` : ''}</div>
    <div class="pkc-text">«&nbsp;Moi, <b>${esc(state.profile.name || 'moi')}</b>, je m'engage à faire <b>${plural(N.n, 'séance')} par semaine</b> pendant <b>${N.wk} semaines</b>, aux côtés de <b>${name}</b>. Chaque semaine tenue par nous deux fait grandir notre flamme. Un bouclier sauve une semaine ratée ; la suivante l'éteint.&nbsp;»</div>
    <div class="pkc-rules"><span>${ic('flame')} La flamme grandit chaque semaine tenue</span><span>${PK_SHIELD} 1 bouclier</span><span>${ic('medal')} Cadre exclusif si elle ne s'éteint jamais</span></div>
    <button class="pk-sign" type="button"><i class="pk-sign-fill"></i><span class="pk-sign-t">${ic('pencil')} Maintiens pour signer</span></button>
    <div class="pk-stamp" aria-hidden="true"><span>Scellé</span></div>
  </div>`;
  if (acc) h += `<button class="btn ghost danger pk-quit" data-action="pk-decline" data-id="${esc(N.id)}" data-w="${esc(N.w)}">Refuser le pacte</button>`;
  return h;
}
/** Maintenir pour signer : 1,3 s, avec un petit retour haptique pendant l'appui. */
function pkBindSign() {
  const b = document.querySelector('.pk-sign'); if (!b || b.dataset.bound) return;
  b.dataset.bound = '1';
  let tm = null, tk = null;
  const stop = () => { clearTimeout(tm); clearInterval(tk); b.classList.remove('holding'); };
  b.addEventListener('pointerdown', e => {
    if (b.classList.contains('done')) return;
    e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
    if (typeof unlockAudio === 'function') unlockAudio();
    b.classList.add('holding'); haptic();
    tk = setInterval(() => haptic(), 300);
    tm = setTimeout(() => { stop(); b.classList.add('done'); pkSign(); }, 1300);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => { if (!b.classList.contains('done')) stop(); }));
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !b.classList.contains('done')) { e.preventDefault(); b.classList.add('done'); pkSign(); } });
  document.querySelectorAll('[data-pkg]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
    const N = ui.pkNew; if (!N || !N.g) return;
    if (el.dataset.pkg === 'k') { const L = pkLifts().find(x => x.k === el.value); if (L) { N.g = { t: 'ex', k: L.k, n: L.n, kg: round((L.e1 || 20) * 1.05, 2.5) }; render(); } return; }
    const v = parseFloat(String(el.value).replace(',', '.')); if (v > 0 && v < 1000) N.g.kg = v;
  }));
}
function pkSign() {
  const N = ui.pkNew; if (!N) return;
  const F = state.friends.find(f => f.id === N.w); if (!F) { toast('Choisis ton binôme'); return; }
  let id;
  if (N.mode === 'accept') {
    pkAll().forEach(p => { if (p.by === pkMeId() && pkView(p).st === 'pending') { p.st = 'quit'; p.arch = true; } });   // ta propre proposition en attente tombe
    id = N.id;
    pkAll().push({ id, by: F.id, w: F.id, wk: N.wk, n: N.n, g: N.g || null, st: 'ok', at: Date.now(), from: pkStartDay(), sOk: 1 });
  } else {
    id = 'pk' + uid();
    pkAll().push({ id, by: pkMeId(), w: F.id, wk: N.wk, n: N.n, g: N.g || null, st: 'ok', at: Date.now() });
  }
  state.pacts = pkAll().slice(-12);
  save(); pushProfile();
  pkStampFx();
  setTimeout(() => { ui.pkNew = null; ui.amisView = 'pacte'; ui.pkId = id; render(); window.scrollTo(0, 0); }, 1900);
  if (DEMO && N.mode !== 'accept') setTimeout(() => pkDemoAccept(id), 5200);
}
/** Le tampon « Scellé » qui tombe sur le contrat. */
function pkStampFx() {
  const c = document.querySelector('.pk-contract'); if (!c) return;
  c.classList.add('sealed');
  const t = c.querySelector('.pk-sign-t'); if (t) t.innerHTML = `${ic('tick')} Signé`;
  hapticPattern('pr');
  if (typeof tone === 'function' && typeof fxSoundOn === 'function' && fxSoundOn() && typeof actx !== 'undefined' && actx) {
    try {
      tone(150, 0.18, 0.4, { type: 'triangle', vol: 0.5, to: 55, glide: 0.3 });
      tone(70, 0.18, 0.5, { type: 'sine', vol: 0.6 });
      [[523.3, 0.55], [659.3, 0.67], [784, 0.79], [1046.5, 0.95]].forEach(([f, at]) => tone(f, at, 0.7, { type: 'triangle', vol: 0.18 }));
    } catch (e) { /* pas de son */ }
  }
  setTimeout(() => { if (typeof confetti === 'function') confetti(); }, 350);
}
/** Démo : l'ami signe tout seul quelques secondes plus tard. */
function pkDemoAccept(id) {
  const p = pkAll().find(x => x.id === id); if (!p || p.st !== 'ok') return;
  const F = pkFriendOf(p); if (!F) return;
  F.pa = [...(F.pa || []).filter(x => x.id !== id), { id, by: pkMeId(), w: pkMeId(), wk: p.wk, n: pkSuggest(F), st: 'ok', at: Date.now(), from: pkStartDay() }];
  save();
  if (ui.tab === 'amis' || (ui.tab === 'seance' && !state.active)) render();
}
/** Démo : un pacte déjà bien lancé avec Lucas (semaine 4 sur 6), et Lucas qui s'est entraîné aujourd'hui. */
function pkDemoSeed(sessions, friends, td) {
  const L = friends.find(f => f.id === 'demo-f1'); if (!L) return [];
  const from = dayN(mondayOf(isoFromDayN(td))) - 21, mine = sessions.map(s => dayN(isoOf(s.start)));
  L.s.push([td, 8120, 22, 1, 'Push', 610, 0]);
  const wk = D => [0, 1, 2].map(i => pkCnt(D, from + 7 * i, from + 7 * i + 6));
  const nA = Math.max(2, Math.min(5, ...wk(mine))), nB = Math.max(2, Math.min(5, ...wk(pkDays(L))));
  const id = 'pkdemo1', at = Date.now() - 23 * 864e5;
  L.pa = [{ id, by: 'demo-me', w: 'demo-me', wk: 6, n: nB, st: 'ok', at: at + 5 * 36e5, from }];
  return [{ id, by: 'demo-me', w: 'demo-f1', wk: 6, n: nA, g: null, st: 'ok', at, sOk: 1, seenW: 2 }];
}

/* ---------- Grands moments : signature de l'ami, verdict de la semaine, fin ---------- */
function pkFx(kind, V, w) {
  document.querySelector('.pk-fx')?.remove();
  const { p, F } = V, me = pkMeP(), name = esc(F.name);
  let cls = kind, k = '', t = '', d = '', lv = V.streak, out = V.out, btn = 'Continuer';
  if (kind === 'signed') { k = 'Pacte scellé'; t = `${name} a signé ✍️`; d = V.st === 'upcoming' ? `Le pacte commence ${pkDayTxt(V.from)}. ${plural(p.n, 'séance')} par semaine pour toi, ${V.nB} pour ${name}.` : `C'est parti dès cette semaine : ${plural(p.n, 'séance')} pour toi, ${V.nB} pour ${name}.`; btn = 'C\'est parti 🔥'; lv = 1; out = false; }
  if (kind === 'week') {
    const miss = !w.okA && !w.okB ? 'Il vous a manqué des séances à tous les deux' : !w.okA ? 'Il t\'a manqué des séances' : `Il a manqué des séances à ${name}`;
    cls += ' ' + w.s;
    if (w.s === 'ok') { k = `Semaine ${w.i + 1} tenue`; t = `${pkLvlName(V.streak)} 🔥`; d = `Toi ${w.a}/${V.nA} · ${name} ${w.b}/${V.nB}. La flamme grandit : ${plural(V.streak, 'semaine')} d'affilée.`; }
    if (w.s === 'shield') { k = `Semaine ${w.i + 1} ratée`; t = 'Le bouclier a sauté'; d = `${miss}, mais le bouclier a sauvé la flamme. Plus de joker : la prochaine semaine ratée l'éteint.`; }
    if (w.s === 'broken') { k = `Semaine ${w.i + 1} ratée`; t = 'La flamme s\'est éteinte'; d = `${miss} et le bouclier était déjà utilisé. Le pacte continue : rallumez-la dès cette semaine !`; out = true; lv = 0; }
  }
  if (kind === 'end') { cls += V.ok ? ' won' : ''; k = 'Fin du pacte'; t = V.ok ? 'Pacte tenu 🏅' : 'Pacte terminé'; d = V.ok ? `${V.held}/${p.wk} semaines, et la flamme ne s'est jamais éteinte. Cadre exclusif « Chaîne de fer » débloqué !` : `${V.held}/${p.wk} semaines tenues avec ${name}. Remettez ça : la prochaine fois, la flamme tiendra.`; lv = V.ok ? Math.max(V.streak, 1) : V.streak; btn = V.ok ? 'Fier de nous !' : 'OK'; }
  // la chaîne s'allume maillon par maillon, puis la flamme passe de son ancien niveau au nouveau
  const grow = kind === 'signed' || (kind === 'week' && w.s === 'ok'), from = kind === 'signed' ? 0 : Math.max(0, lv - 1);
  const flame = grow ? `<div class="pk-fl-old" aria-hidden="true">${pkFlame(from)}</div><div class="pk-fl-new">${pkFlame(lv)}</div>${kind !== 'signed' ? `<b class="pk-num flip">${from ? `<span class="o" aria-hidden="true">${from}</span>` : ''}<span class="n">${lv}</span></b>` : ''}`
    : `${pkFlame(lv, out)}${lv && kind !== 'signed' ? `<b class="pk-num">${lv}</b>` : ''}`;
  const el = document.createElement('div');
  el.className = `pk-fx ${cls}${grow ? ' grow' : ''}${out ? '' : ' chain-on'}`;
  el.innerHTML = `<div class="pk-fx-c" role="dialog" aria-modal="true" aria-label="${esc(k)}">
    <div class="pk-fx-rays"></div>
    <div class="pk-fx-k">${k}</div>
    <div class="pk-fx-duo">${avatar(me, 'xs pk-av big')}<div class="pk-mid">${pkChain(out ? 'out' : 'lit')}<div class="pk-flw">${flame}</div></div>${avatar(F, 'xs pk-av big')}</div>
    ${kind === 'week' && w.s === 'shield' ? `<div class="pk-fx-shd">${PK_SHIELD}<svg class="pk-crack" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 3.4 10.6 8.2l2.6 2.5-2.5 3.9 1.7 2.5-1.2 3.4"/></svg></div>` : ''}
    <b class="pk-fx-t">${t}</b><p>${d}</p>
    <div class="pk-fx-b">${kind === 'end' ? `<button class="btn ghost" data-action="pk-share" data-id="${esc(p.id)}">${ic('share')} Partager</button>` : ''}<button class="btn primary" data-action="pk-fx-close" data-unlock="${kind === 'end' && V.ok ? 1 : ''}">${btn}</button></div></div>`;
  iconify(el);
  document.body.appendChild(el);
  hapticPattern(kind === 'week' && w.s !== 'ok' ? 'warn' : 'pr');
  if (typeof tone === 'function' && typeof fxSoundOn === 'function' && fxSoundOn() && typeof actx !== 'undefined' && actx) {
    try {
      if (out || (w && w.s === 'shield')) [[392, 0], [330, 0.18], [262, 0.36]].forEach(([f, at]) => tone(f, at, 0.5, { type: 'triangle', vol: 0.16 }));
      else [[523.3, 0], [659.3, 0.12], [784, 0.24], [1046.5, 0.4], [1318.5, 0.55]].forEach(([f, at]) => tone(f, at + (grow ? 0.9 : 0), 0.6, { type: 'triangle', vol: 0.17 }));
    } catch (e) { /* pas de son */ }
  }
  if (!out && !(w && w.s === 'shield') && typeof confetti === 'function') setTimeout(confetti, grow ? 1100 : 450);
}
/** Après chaque rendu : contrat à signer, et les grands moments à annoncer (une seule fois chacun). */
function pkAfterRender() {
  if (ui.tab === 'amis' && ui.amisView === 'pacte-new') pkBindSign();
  if (state.active || !(ui.tab === 'seance' || ui.tab === 'amis') || ui.summary || ui.checkin || ui.editing) return;
  if (document.querySelector('.pk-fx, .inv-un, .wn, .sheet-bg, .tour-tip')) return;
  const V = pkCurrent(); if (!V || !V.F) return;
  const p = V.p, live = ['upcoming', 'active', 'done'].includes(V.st);
  let go = null;
  if (V.mine && live && !p.sOk) { p.sOk = 1; go = ['signed']; }
  else if (V.st === 'done' && !p.seenEnd) { p.seenEnd = 1; p.seenW = p.wk - 1; p.res = { held: V.held, ok: V.ok, at: Date.now() }; go = ['end']; }
  else if (V.st === 'active') {
    const last = [...V.weeks].reverse().find(w => ['ok', 'shield', 'broken'].includes(w.s));
    if (last && (p.seenW == null ? -1 : p.seenW) < last.i) { p.seenW = last.i; go = ['week', last]; }
  }
  if (!go) return;
  save();
  clearTimeout(pkAfterRender.t);
  pkAfterRender.t = setTimeout(() => pkFx(go[0], pkView(p), go[1]), 650);
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'pk-new'(d) {
    if (!DEMO && !syncOn()) { askAlert('Active d\'abord la synchro\n\nLe pacte se met à jour chez toi et chez ton ami grâce à la synchro : Amis → Mon profil.'); return; }
    if (pkBusy()) { toast('Tu as déjà un pacte en cours : un seul à la fois'); return; }
    ui.pkNew = { mode: 'new', w: d.w || null, wk: 6, n: pkSuggest(buildProfile()), g: null };
    ui.tab = 'amis'; ui.friend = null; ui.peek = null; ui.amisView = 'pacte-new'; render(); window.scrollTo(0, 0);
  },
  'pk-pick'(d) { if (ui.pkNew) { ui.pkNew.w = d.w; haptic(); render(); } },
  'pk-wk'(d) { if (ui.pkNew) { ui.pkNew.wk = +d.v; render(); } },
  'pk-n'(d) { if (ui.pkNew) { ui.pkNew.n = Math.max(1, Math.min(7, ui.pkNew.n + (+d.v))); haptic(); render(); } },
  'pk-goal'(d) { if (ui.pkNew) { ui.pkNew.g = d.t ? pkGoalDefault(d.t) : null; if (d.t && !ui.pkNew.g) toast(d.t === 'bw' ? 'Ajoute d\'abord une pesée (onglet Corps)' : 'Pas encore assez de séances pour un objectif de record'); render(); } },
  'pk-accept'(d) {
    const F = state.friends.find(f => f.id === d.w), x = F && (F.pa || []).find(y => y.id === d.id); if (!x) return;
    if (pkLocked()) { toast('Finis d\'abord ton pacte en cours'); return; }
    ui.pkNew = { mode: 'accept', id: x.id, w: F.id, wk: x.wk, nB: x.n, n: pkSuggest(buildProfile()), g: null };
    ui.tab = 'amis'; ui.friend = null; ui.peek = null; ui.amisView = 'pacte-new'; render(); window.scrollTo(0, 0);
  },
  async 'pk-decline'(d) {
    const F = state.friends.find(f => f.id === d.w), x = F && (F.pa || []).find(y => y.id === d.id);
    if (!x || !await askConfirm(`Refuser le pacte de ${F.name} ?\n\n${F.name} verra que tu as refusé.`, { okText: 'Refuser', danger: true })) return;
    pkAll().push({ id: x.id, by: F.id, w: F.id, wk: x.wk, n: 0, st: 'no', at: Date.now(), arch: true });
    save(); pushProfile(); ui.pkNew = null; ui.amisView = null; render();
  },
  'pk-open'(d) { ui.tab = 'amis'; ui.friend = null; ui.peek = null; ui.amisView = 'pacte'; ui.pkId = d.id; render(); window.scrollTo(0, 0); },
  'pk-close'() { ui.amisView = null; render(); requestAnimationFrame(() => { const s = document.getElementById('pk-sec'); if (s) s.scrollIntoView({ block: 'start' }); }); },
  'pk-cancel'() { ui.pkNew = null; ui.amisView = null; render(); window.scrollTo(0, 0); },
  'pk-arch'(d) { const p = pkAll().find(x => x.id === d.id); if (p) { p.arch = true; save(); } if (ui.amisView === 'pacte') ui.amisView = null; render(); },
  async 'pk-quit'(d) {
    const p = pkAll().find(x => x.id === d.id); if (!p) return;
    const F = pkFriendOf(p), V = pkView(p), pend = V.st === 'pending';
    if (!await askConfirm(pend ? 'Annuler la proposition ?' : `Abandonner le pacte ?\n\nLa flamme s'éteint pour vous deux et ${F ? F.name : 'ton ami'} le verra.`, { okText: pend ? 'Annuler la proposition' : 'Abandonner', cancelText: 'Garder', danger: true })) return;
    p.st = 'quit'; p.arch = true; p.qAt = Date.now();
    save(); pushProfile(); ui.amisView = null; render(); window.scrollTo(0, 0);
  },
  async 'pk-nudge'(d) {
    const p = pkAll().find(x => x.id === d.id), F = p && pkFriendOf(p); if (!F) return;
    if (p.nud === today()) { toast('Déjà relancé aujourd\'hui'); return; }
    p.nud = today(); save(); render();
    hapticPattern('set');
    if (DEMO) { toast(`👊 Relance envoyée à ${F.name}`); return; }
    try {
      if (!state.sync.pushedAt) await pushProfile();
      await sb('/rest/v1/reactions', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ target_code: F.syncCode, sess_key: pkNudgeKey(p, today()), from_code: state.sync.code, emoji: '👊' }) });
      toast(`👊 Relance envoyée à ${F.name}`);
    } catch (e) { p.nud = null; save(); render(); toast(navigator.onLine ? e.message : 'Hors ligne : réessaie plus tard', 3000); }
  },
  async 'pk-share'(d) {
    const p = pkAll().find(x => x.id === d.id), V = p && pkView(p); if (!V || !V.F) return;
    const text = V.ok ? `🔥 Pacte tenu avec ${V.F.name} : ${V.held}/${p.wk} semaines sans jamais éteindre la flamme. On lâche rien 💪` : `🔗 Pacte terminé avec ${V.F.name} : ${V.held}/${p.wk} semaines tenues. On remet ça 💪`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Texte copié 📋'); } catch (e) { toast(text, 4000); }
  },
  'pk-fx-close'(d) {
    const el = document.querySelector('.pk-fx'); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
    if (d.unlock && typeof expCheck === 'function') setTimeout(() => expCheck(), 500);
    render();
  },
});
