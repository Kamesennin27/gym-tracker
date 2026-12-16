'use strict';

/* =========================================================
   Entre amis : défi d'équipe (volume cumulé de la semaine)
   et réactions 👊 🔥 💪 👏 sur les séances.
   Les réactions passent par la synchro (table « reactions ») ;
   en mode démo elles restent sur le téléphone.
   ========================================================= */

/* ---------- Défi d'équipe ---------- */
/** Volume de la semaine qui commence au lundi w0, pour chaque membre. */
function teamWeek(ps, w0) {
  const members = ps.map(P => ({ P, vol: sum((P.s || []).filter(x => x[0] >= w0 && x[0] < w0 + 7).map(x => x[1] || 0)) }));
  return { members, total: sum(members.map(m => m.vol)) };
}
/** Cible : moyenne des 4 semaines d'avant + 10 %, arrondie (au moins 5 t par membre). */
function teamGoal(ps, w0) {
  const prev = [1, 2, 3, 4].map(i => teamWeek(ps, w0 - 7 * i).total).filter(v => v > 0);
  const base = prev.length ? (sum(prev) / prev.length) * 1.1 : 0;
  const v = Math.max(base, 5000 * ps.length), step = v < 20000 ? 1000 : 5000;
  return Math.ceil(v / step) * step;
}
function teamStreak(ps, w0) {
  let n = 0;
  for (let i = 1; i <= 26; i++) { const w = w0 - 7 * i; if (teamWeek(ps, w).total >= teamGoal(ps, w)) n++; else break; }
  return n;
}
function teamCard() {
  if (!state.friends.length) return '';
  const ps = people(), w0 = dayN(mondayOf(todayISO())), W = teamWeek(ps, w0), goal = teamGoal(ps, w0);
  const left = Math.max(0, goal - W.total), daysLeft = w0 + 7 - today(), won = W.total >= goal, streak = teamStreak(ps, w0);
  const seg = W.members.map((m, i) => ({ ...m, c: COLORS[i % COLORS.length] }));
  const scale = Math.max(goal, W.total);
  if (won && state.teamWin !== w0) {
    state.teamWin = w0; save();
    setTimeout(() => { confetti(); hapticPattern('pr'); toast('🎉 Défi d\'équipe réussi ! Bravo à tous', 3500); }, 400);
  }
  const best = [...seg].sort((a, b) => b.vol - a.vol)[0], zero = seg.filter(m => !m.vol);   // 2 à 0 kg ou plus : une seule ligne
  return `<span class="label">Défi d'équipe ${helpLink('equipe')}</span>
    <div class="card team${won ? ' won' : ''}">
      <div class="ex-head"><b class="team-t">${won ? '🎉 ' : '🤝 '}${fmtK(W.total)} <span class="muted">/ ${fmtK(goal)}</span></b>
        <span class="muted" style="font-size:13px">${won ? 'réussi !' : daysLeft <= 1 ? 'dernier jour' : `${daysLeft} jours restants`}</span></div>
      <div class="team-bar" role="img" aria-label="Volume de l'équipe : ${fmtK(W.total)} sur ${fmtK(goal)}">${seg.filter(m => m.vol).map(m => `<span style="width:${(100 * m.vol / scale).toFixed(1)}%;background:${m.c}"></span>`).join('')}<i style="left:${(100 * goal / scale).toFixed(1)}%"></i></div>
      <div class="team-who">${(zero.length > 1 ? seg.filter(m => m.vol) : [...seg]).sort((a, b) => b.vol - a.vol).map(m => `<span class="tw" style="--c:${m.c}">${avatar(m.P, 'xs')}<span>${esc(m.P.me ? 'Toi' : m.P.name)}<b>${fmtK(m.vol)}</b></span></span>`).join('')}</div>
      ${zero.length > 1 ? `<div class="wait-row">${avPile(zero.map(m => m.P))}<span>${zero.length === seg.length ? '<b>Personne n\'a encore soulevé cette semaine</b>' : `<b>Pas encore de volume</b><small>${whoNames(zero.map(m => m.P))}</small>`}</span></div>` : ''}
      <p class="muted" style="font-size:13px;margin:8px 0 0">${won ? `Objectif atteint ensemble${best && best.vol ? `, ${best.P.me ? 'tu as' : esc(best.P.name) + ' a'} porté le plus lourd` : ''} 💪`
        : `Encore <b>${fmtK(left)}</b> à soulever à plusieurs avant dimanche soir.`} ${streak ? `· 🔥 ${plural(streak, 'semaine')} réussie${streak > 1 ? 's' : ''} d'affilée` : ''}</p>
      <p class="muted" style="font-size:12px;margin:4px 0 0">Cible : votre moyenne des 4 dernières semaines + 10 %. Volume = charge × reps de toutes les séances.</p>
    </div>`;
}

/* ---------- Réactions ---------- */
const REACT_EMOJIS = ['👊', '🔥', '💪', '👏', '💯', '🚀', '🏆', '🐉'];
/** Identité de chaque réaction : nom, couleurs, cri. */
const RX = {
  '👊': { k: 'check', name: 'Check', c1: '#38bdf8', c2: '#6366f1', cry: 'BAM !' },
  '🔥': { k: 'feu', name: 'En feu', c1: '#fbbf24', c2: '#ef4444', cry: 'EN FEU !' },
  '💪': { k: 'force', name: 'Costaud', c1: '#fde047', c2: '#f59e0b', cry: 'COSTAUD !' },
  '👏': { k: 'bravo', name: 'Bravo', c1: '#f472b6', c2: '#a855f7', cry: 'BRAVO !' },
  '💯': { k: 'cent', name: 'Parfait', c1: '#fca5a5', c2: '#dc2626', cry: '100 % !' },
  '🚀': { k: 'fusee', name: 'Fusée', c1: '#93c5fd', c2: '#f97316', cry: 'DÉCOLLAGE !' },
  '🏆': { k: 'champion', name: 'Champion', c1: '#fde68a', c2: '#d97706', cry: 'CHAMPION !' },
  '🐉': { k: 'monstre', name: 'Monstre', c1: '#fb923c', c2: '#b91c1c', cry: 'MONSTRE !' },
};
const rxStyle = e => (RX[e] ? `--r1:${RX[e].c1};--r2:${RX[e].c2}` : '');
/** Dessin de la réaction (l'emoji reste la valeur enregistrée). */
const rxIcon = (e, cls = '') => (RX[e] ? `<img class="rx-img${cls ? ' ' + cls : ''}" src="img/react/${RX[e].k}.webp" alt="${e}" draggable="false">` : esc(e || ''));
const RX_IMG = {};
function rxImg(e) {
  const k = RX[e] && RX[e].k; if (!k) return null;
  if (!RX_IMG[k]) { RX_IMG[k] = new Image(); RX_IMG[k].src = `img/react/${k}.webp`; }
  return RX_IMG[k].complete && RX_IMG[k].naturalWidth ? RX_IMG[k] : null;
}
let REACTS = {}, reactsOff = false;   // { code: { clé: [{ e, n, em, m }] } }
const sessKey = (day, name) => `${day}|${String(name || 'une séance').slice(0, 80)}`;
const reactCode = f => (DEMO ? f.id : f.syncCode);
const reactsOn = () => !reactsOff && (DEMO || syncOn());

async function pullReactions() {
  if (DEMO || !syncOn() || !navigator.onLine) return false;
  const codes = [state.sync.code, ...state.friends.map(f => f.syncCode).filter(Boolean)];
  let rows;
  try { rows = await sb('/rest/v1/rpc/get_reactions', { method: 'POST', body: JSON.stringify({ ids: codes }) }) || []; reactsOff = false; }
  catch (e) { reactsOff = /404|PGRST20/.test(e.message); return false; }
  const m = {};
  rows.forEach(r => { const a = ((m[r.target_code] = m[r.target_code] || {})[r.sess_key] = m[r.target_code][r.sess_key] || []); a.push({ e: r.emoji, n: r.from_name, em: r.from_emoji, m: !!r.mine, ...(r.from_code ? { c: r.from_code, av: r.from_av || null, fr: r.from_fr || null } : {}) }); });
  const changed = JSON.stringify(m) !== JSON.stringify(REACTS);
  REACTS = m;
  notifyNewReactions();
  return changed;
}
/** Petit message quand quelqu'un réagit à une de tes séances (une seule fois par réaction). */
function notifyNewReactions() {
  const mine = REACTS[DEMO ? 'me' : state.sync.code] || {}, sigs = [];
  Object.entries(mine).forEach(([k, a]) => { if (/^pacte\|/.test(k)) return; a.forEach(r => { if (!r.m) sigs.push(`${k}|${r.e}|${r.n}`); }); });
  if (typeof pkNudgeCheck === 'function') pkNudgeCheck(mine);
  const seen = state.reactSeen;
  state.reactSeen = sigs.slice(0, 300);
  if (!seen) { save(); return; }          // première lecture : on mémorise sans notifier
  const fresh = sigs.filter(s => !seen.includes(s));
  if (fresh.length) {
    if (ui.tab !== 'amis') state.reactUnread = (state.reactUnread || 0) + fresh.length;
    else setTimeout(() => reactReveal(fresh.length), 700);   // déjà sur Amis : les effets se jouent tout de suite
    if (state.active && document.visibilityState === 'visible') {   // en pleine séance : l'effet se joue tout de suite au milieu de l'écran
      const R = { left: innerWidth / 2 - 30, top: innerHeight * .4, width: 60, height: 60 };
      fresh.slice(0, 3).forEach((s, i) => setTimeout(() => reactFx(s.split('|').slice(-2)[0], R, null, i > 0), 300 + i * 700));
    }
    const [k, e, n] = fresh[0].split('|').slice(1), who = fresh.length > 1 ? `${n} et ${fresh.length - 1} autre${fresh.length > 2 ? 's' : ''}` : n;
    toast(`${e} ${who} ${fresh.length > 1 ? 'ont' : 'a'} réagi à ta séance ${fresh[0].split('|')[1]}`, 3500);
    hapticPattern('set');
  }
  save();
}

const myCode = () => (DEMO ? 'me' : state.sync && state.sync.code);
/** Réactions groupées par emoji : [[emoji, [noms], moiInclus]] */
function reactGroups(list) {
  const by = new Map();
  list.forEach(r => { const g = by.get(r.e) || { n: [], m: false, r: [] }; g.n.push(r.m ? 'toi' : r.n); g.m = g.m || r.m; g.r.push(r); by.set(r.e, g); });
  return REACT_EMOJIS.filter(e => by.has(e)).map(e => [e, by.get(e).n, by.get(e).m, by.get(e).r]);
}
function reactBar(code, day, name, prs = 0) {
  if (!code || !reactsOn()) return '';
  const k = sessKey(day, name), list = (REACTS[code] || {})[k] || [], G = reactGroups(list), id = `${code}|${k}`;
  const open = ui.reactOpen === id, btn = (e, cls = '') => {
    const g = G.find(x => x[0] === e), mine = !!(g && g[2]), just = ui.reactJust === `${id}|${e}` ? ' just' : '';
    return `<button class="react rx-${RX[e].k}${mine ? ' on' : ''}${g ? ' has' : ''}${cls}${just}" style="${rxStyle(e)}" data-action="react" data-c="${esc(code)}" data-k="${esc(k)}" data-e="${e}" aria-pressed="${mine}" aria-label="${RX[e].name}${g ? `, ${g[1].length}` : ''}"><span class="rx-e">${rxIcon(e)}</span>${cls ? `<small>${RX[e].name}</small>` : g ? `<b>${g[1].length}</b>` : ''}</button>`;
  };
  // qui a réagi : petites têtes empilées, chacune avec son emoji
  const all = G.flatMap(([e, , , rs]) => rs.map(r => ({ ...r, e }))), ppl = new Map();
  all.forEach(r => { const id = r.m ? '\u0000moi' : r.n, P = ppl.get(id) || { ...r, es: [] }; P.es.push(r.e); ppl.set(id, P); });
  const who = all.length ? `<div class="react-who"><span class="rw-stack">${[...ppl.values()].slice(0, 5).map(r => `<${r.m ? 'span' : `button${rxProfAttr(r)}`} class="rw-av">${r.m ? avatar({ av: state.profile.avatar, emoji: state.profile.emoji }, 'xs') : reactorAv(r)}<em>${rxIcon(r.es[r.es.length - 1])}</em></${r.m ? 'span' : 'button'}>`).join('')}</span>
    <span class="rw-txt">${whoText(all)}</span></div>` : '';
  if (open) return `<div class="react-bar open" data-rid="${esc(id)}">${REACT_EMOJIS.map(e => btn(e, ' pick')).join('')}<button class="react close" data-action="react-open" data-id="${esc(id)}" aria-label="Fermer">✕</button></div>${who}${typeof cmPeek === 'function' ? cmPeek(code, k) : ''}`;
  const cm = typeof cmBtn === 'function' ? [cmBtn(code, k), cmPeek(code, k)] : ['', ''];
  return `<div class="react-bar" data-rid="${esc(id)}">${G.map(([e]) => btn(e)).join('')}
    <button class="react add${G.length ? '' : ' empty'}" data-action="react-open" data-id="${esc(id)}" aria-label="Ajouter une réaction">${G.length ? '＋' : `${prs ? '👏 Féliciter' : '＋ Réagir'}`}</button>${cm[0]}</div>${who}${cm[1]}`;
}
/** « Lucas, toi et 2 autres » */
function whoText(all) {
  const ns = [...new Set(all.map(r => (r.m ? 'toi' : r.n)))];
  const s = ns.length <= 2 ? ns.join(' et ') : `${ns.slice(0, 2).join(', ')} et ${ns.length - 2} autre${ns.length > 3 ? 's' : ''}`;
  return esc(s.charAt(0).toUpperCase() + s.slice(1));
}
/** Réactions reçues sur tes séances des 2 dernières semaines. */
function myReactsHtml() {
  if (!reactsOn()) return '';
  const mine = REACTS[myCode()] || {}, t = today();
  const rows = Object.entries(mine).map(([k, a]) => { const [d, ...n] = k.split('|'); return { day: +d, name: n.join('|'), a: a.filter(r => !r.m) }; })
    .filter(x => x.a.length && x.day > t - 14).sort((a, b) => b.day - a.day).slice(0, 4);
  if (!rows.length) return '';
  const total = sum(rows.map(x => x.a.length)), people = new Set(rows.flatMap(x => x.a.map(r => r.n))).size;
  return `<span class="label">Réactions à tes séances</span><div class="card my-reacts">
    <div class="mr-head"><span class="mr-burst">${[...new Set(rows.flatMap(x => x.a.map(r => r.e)))].slice(0, 4).map(e => rxIcon(e)).join('')}</span>
      <span><b>${plural(total, 'réaction')}</b> de ${plural(people, 'ami')}<small>ces 2 dernières semaines</small></span></div>
    ${rows.map(x => `<div class="mr-row"><div class="mr-t"><b>${esc(x.name)}</b><small>${daysAgoN(x.day)}</small></div>
      <div class="mr-ppl">${x.a.map(r => `<button class="mr-p"${rxProfAttr(r)} style="${rxStyle(r.e)}">${reactorAv(r)}${esc(r.n)}<em data-e="${esc(r.e)}">${rxIcon(r.e)}</em></button>`).join('')}</div></div>`).join('')}
  </div>`;
}
/** Celui qui a réagi, s'il est dans ta liste d'amis. */
const reactorFriend = r => (r.c && state.friends.find(x => x.syncCode === r.c)) || (!r.c && state.friends.find(x => x.name === r.n)) || (DEMO && state.friends.find(x => x.name === r.n)) || null;
/** Avatar de celui qui a réagi : celui de l'ami, sinon la photo qu'il a choisie, sinon son emoji. */
function reactorAv(r) {
  const f = reactorFriend(r);
  return f ? avatar(f, 'xs') : r.av ? avatar({ av: r.av, emoji: r.em, fr: r.fr }, 'xs') : `<i>${esc(r.em || '💪')}</i>`;
}
/** Touche une tête → sa fiche (ami ou pas). */
const rxProfAttr = r => (reactorFriend(r) || r.c ? ` data-action="rx-profile" data-c="${esc(r.c || '')}" data-n="${esc(r.n)}" aria-label="Voir le profil de ${esc(r.n)}"` : ' type="button" disabled');
/** Réactions reçues sur une de tes séances (affichées dans l'historique). */
function sessReactsHtml(s) {
  if (!reactsOn() || !s) return '';
  const list = ((REACTS[myCode()] || {})[sessKey(dayN(isoOf(s.start)), s.name)] || []).filter(r => !r.m);
  if (!list.length) return '';
  return `<div class="sess-reacts">${reactGroups(list).map(([e, ns]) => `<span style="${rxStyle(e)}">${rxIcon(e)} ${ns.map(esc).join(', ')}</span>`).join('')}</div>`;
}
/* ---------- Effets de réaction : chaque emoji a son animation et son son ---------- */
let rxCv = null, rxCtx = null, rxParts = [], rxRaf = 0, rxLast = 0;
function rxLayer() {
  const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (!rxCv) { rxCv = document.createElement('canvas'); rxCv.className = 'rx-layer'; document.body.appendChild(rxCv); rxCtx = rxCv.getContext('2d'); }
  if (rxCv.width !== Math.round(W * d) || rxCv.height !== Math.round(H * d)) { rxCv.width = Math.round(W * d); rxCv.height = Math.round(H * d); }
  rxCtx.setTransform(d, 0, 0, d, 0, 0);
  if (!rxRaf) { rxLast = performance.now(); rxRaf = requestAnimationFrame(rxLoop); }
}
const rxLerp = (a, b, t) => a + (b - a) * t;
function rxLoop(now) {
  const dt = Math.min(40, now - rxLast) / 16.67; rxLast = now;
  const c = rxCtx; c.clearRect(0, 0, innerWidth, innerHeight);
  rxParts = rxParts.filter(p => {
    if (p.wait > 0) { p.wait -= dt * 16.67; return true; }
    p.t += dt * 16.67; const u = p.t / p.life;
    if (u >= 1) return false;
    p.vx *= Math.pow(p.drag || 1, dt); p.vy = p.vy * Math.pow(p.drag || 1, dt) + (p.g || 0) * dt;
    p.x += p.vx * dt + (p.wig ? Math.sin(p.t / 90 + p.ph) * p.wig : 0); p.y += p.vy * dt; p.rot = (p.rot || 0) + (p.vr || 0) * dt;
    c.save();
    if (p.kind === 'flame') {
      const col = u < .25 ? '255,236,140' : u < .55 ? '255,150,40' : u < .8 ? '235,60,30' : '90,70,70';
      const r = p.r * (u < .3 ? rxLerp(.5, 1.2, u / .3) : rxLerp(1.2, .4, (u - .3) / .7));
      c.globalCompositeOperation = u < .8 ? 'lighter' : 'source-over';
      const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(${col},${(1 - u) * .9})`); gr.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    } else if (p.kind === 'ring') {
      c.globalAlpha = (1 - u) * .9; c.strokeStyle = p.col; c.lineWidth = p.w * (1 - u) + .5;
      c.beginPath(); c.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - u, 3)), 0, 7); c.stroke();
    } else if (p.kind === 'line') {
      const e = 1 - Math.pow(1 - u, 2), a = p.a, d0 = p.d0 + e * p.len, d1 = d0 + p.len * (1 - u) * .7;
      c.globalAlpha = 1 - u; c.strokeStyle = p.col; c.lineWidth = p.w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.x + Math.cos(a) * d0, p.y + Math.sin(a) * d0); c.lineTo(p.x + Math.cos(a) * d1, p.y + Math.sin(a) * d1); c.stroke();
    } else if (p.kind === 'conf') {
      c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.t / 70 + p.ph));
      c.globalAlpha = u > .75 ? (1 - u) * 4 : 1; c.fillStyle = p.col; c.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9);
    } else if (p.kind === 'star') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u) * (p.tw ? .6 + .4 * Math.sin(p.t / 40 + p.ph) : 1);
      c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; const r = p.r * (1 - u * .5);
      c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .28 : r, a = i * Math.PI / 4; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill();
    } else if (p.kind === 'smoke') {
      const r = p.r * (.5 + u * 1.6);
      c.globalAlpha = (1 - u) * .28; c.fillStyle = p.col || '#9ca3af';
      c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    } else if (p.kind === 'ray') {
      const a = p.a + p.t * .0009, L = p.len * Math.min(1, u * 4);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u) * .5;
      const rg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, L || 1); rg.addColorStop(0, p.col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(a - .07) * L, p.y + Math.sin(a - .07) * L); c.lineTo(p.x + Math.cos(a + .07) * L, p.y + Math.sin(a + .07) * L); c.fill();
    } else if (p.kind === 'dot') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - u; c.fillStyle = p.col;
      c.beginPath(); c.arc(p.x, p.y, p.r * (1 - u * .6), 0, 7); c.fill();
    } else if (p.kind === 'emoji') {
      const sc = p.sc(u), a = u > p.fade ? 1 - (u - p.fade) / (1 - p.fade) : Math.min(1, u * 8);
      c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.rot); c.scale(sc, sc);
      c.font = `${p.r}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (p.flip) c.scale(-1, 1);
      if (p.glow) { c.shadowColor = p.glow; c.shadowBlur = 18; }
      const im = rxImg(p.ch);
      if (im) { const w = p.r * 1.45; c.drawImage(im, -w / 2, -w / 2, w, w); } else c.fillText(p.ch, 0, 0);
    }
    c.restore();
    return true;
  });
  if (rxParts.length) rxRaf = requestAnimationFrame(rxLoop);
  else { rxRaf = 0; if (rxCv) { rxCv.remove(); rxCv = null; } }
}
const rxRnd = (a, b) => a + Math.random() * (b - a);
const rxP = o => ({ t: 0, vx: 0, vy: 0, wait: 0, ph: Math.random() * 7, ...o });
/** Courbes d'échelle pour l'emoji géant. */
const RXSC = {
  punch: u => (u < .12 ? rxLerp(.4, 2.9, u / .12) : u < .22 ? rxLerp(2.9, 2.1, (u - .12) / .1) : 2.1 + (u - .22) * .5),
  flex: u => (u < .1 ? rxLerp(.4, 2.2, u / .1) : u < .2 ? rxLerp(2.2, 1.7, (u - .1) / .1) : u < .3 ? rxLerp(1.7, 2.6, (u - .2) / .1) : u < .4 ? rxLerp(2.6, 2.2, (u - .3) / .1) : 2.2),
  pop: u => (u < .15 ? rxLerp(.3, 1.9, u / .15) : u < .25 ? rxLerp(1.9, 1.5, (u - .15) / .1) : 1.5),
  stamp: u => (u < .1 ? rxLerp(4, 1.5, u / .1) : u < .16 ? rxLerp(1.5, 1.85, (u - .1) / .06) : 1.85),
  grow: u => (u < .2 ? rxLerp(.3, 2.4, u / .2) : u < .3 ? rxLerp(2.4, 2.1, (u - .2) / .1) : 2.1 + Math.sin(u * 30) * .06),
  roar: u => (u < .12 ? rxLerp(.3, 2.3, u / .12) : 2.3 + Math.sin(u * 60) * .08 * (u < .6 ? 1 : 0)),
};
function rxCry(e, x, y) {
  const t = document.createElement('div');
  t.className = `rx-cry rx-${RX[e].k}`; t.textContent = RX[e].cry; t.setAttribute('style', rxStyle(e));
  t.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`; t.style.top = `${Math.max(60, y - 70)}px`;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1300);
}
/** Lance l'effet de la réaction e au centre du rectangle r (et fait vibrer la carte rid). */
function reactFx(e, r, rid, quiet) {
  const k = RX[e] && RX[e].k; if (!k) return;
  if (!quiet) { rxSound(k); hapticPattern(['check', 'cent', 'monstre'].includes(k) ? 'warn' : ['force', 'fusee', 'champion'].includes(k) ? 'pr' : 'set'); }
  if (!r || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, { c1, c2 } = RX[e];
  rxLayer();
  const add = o => rxParts.push(rxP(o));
  if (k === 'check') {
    add({ kind: 'emoji', ch: e, x, y: y - 10, vy: -.5, r: 30, life: 1000, fade: .6, sc: RXSC.punch, rot: -.25, vr: .006, glow: c1 });
    [0, 90, 190].forEach((w, i) => add({ kind: 'ring', x, y: y - 10, r0: 10, r1: 90 + i * 30, w: 7 - i * 2, col: i === 1 ? '#fff' : c1, life: 600, wait: 100 + w }));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + rxRnd(-.1, .1); add({ kind: 'line', x, y: y - 10, a, d0: 26, len: rxRnd(40, 75), w: rxRnd(2, 4), col: i % 3 ? c1 : '#fff', life: 420, wait: 110 }); }
    for (let i = 0; i < 18; i++) { const a = rxRnd(0, 7), v = rxRnd(3, 8); add({ kind: 'dot', x, y: y - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .9, r: rxRnd(1.5, 3.5), col: i % 2 ? c2 : '#e0f2fe', life: rxRnd(400, 700), wait: 110 }); }
  } else if (k === 'feu') {
    add({ kind: 'emoji', ch: e, x, y, vy: -1.6, drag: .985, r: 30, life: 1300, fade: .55, sc: RXSC.pop, rot: 0, glow: '#f97316' });
    for (let i = 0; i < 55; i++) add({ kind: 'flame', x: x + rxRnd(-22, 22), y: y + rxRnd(-4, 10), vx: rxRnd(-.5, .5), vy: rxRnd(-4.2, -2), drag: .985, r: rxRnd(10, 22), wig: rxRnd(.4, 1.2), life: rxRnd(650, 1150), wait: rxRnd(0, 380) });
    for (let i = 0; i < 22; i++) add({ kind: 'dot', x: x + rxRnd(-25, 25), y, vx: rxRnd(-1.2, 1.2), vy: rxRnd(-6, -3), drag: .97, g: .04, wig: .8, r: rxRnd(1, 2.2), col: i % 2 ? '#fde68a' : '#fb923c', life: rxRnd(800, 1400), wait: rxRnd(60, 500) });
  } else if (k === 'force') {
    add({ kind: 'emoji', ch: e, x, y: y - 14, vy: -.25, r: 30, life: 1300, fade: .65, sc: RXSC.flex, rot: 0, glow: '#facc15' });
    add({ kind: 'ring', x, y: y - 14, r0: 14, r1: 80, w: 6, col: c1, life: 550, wait: 40 });
    add({ kind: 'ring', x, y: y - 14, r0: 14, r1: 110, w: 5, col: c2, life: 650, wait: 300 });
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, v = rxRnd(3.5, 7.5); add({ kind: 'star', x, y: y - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .9, g: .03, r: rxRnd(4, 9), vr: rxRnd(-.1, .1), tw: 1, col: i % 3 ? c1 : '#fff', life: rxRnd(700, 1100), wait: i % 2 ? 40 : 300 }); }
  } else if (k === 'bravo') {
    [-1, 1].forEach((s, i) => add({ kind: 'emoji', ch: e, x: x + s * 26, y: y - 8, vy: -1.1, drag: .97, r: 26, life: 1000, fade: .6, sc: RXSC.pop, rot: s * .3, wait: i * 140 }));
    const cols = ['#f472b6', '#a855f7', '#fde047', '#22d3ee', '#fb7185', '#ffffff'];
    for (let i = 0; i < 70; i++) { const a = rxRnd(-Math.PI * .92, -Math.PI * .08), v = rxRnd(5, 11); add({ kind: 'conf', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .94, g: .2, r: rxRnd(3, 5.5), vr: rxRnd(-.25, .25), rot: rxRnd(0, 7), col: cols[i % cols.length], life: rxRnd(1100, 1600), wait: i < 35 ? 0 : 140 }); }
    for (let i = 0; i < 10; i++) add({ kind: 'star', x: x + rxRnd(-50, 50), y: y + rxRnd(-60, 0), r: rxRnd(3, 6), tw: 1, col: '#fff', life: rxRnd(500, 800), wait: rxRnd(100, 500) });
  }
  else if (k === 'cent') {
    add({ kind: 'emoji', ch: e, x, y: y - 16, r: 30, life: 1300, fade: .65, sc: RXSC.stamp, rot: -.18, glow: '#ef4444' });
    add({ kind: 'ring', x, y: y - 16, r0: 20, r1: 95, w: 8, col: c2, life: 500, wait: 120 });
    add({ kind: 'ring', x, y: y - 16, r0: 20, r1: 70, w: 4, col: '#fff', life: 400, wait: 130 });
    for (let i = 0; i < 24; i++) { const a = rxRnd(0, 7), v = rxRnd(3, 8); add({ kind: 'dot', x, y: y - 16, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .9, g: .05, r: rxRnd(1.5, 3.5), col: i % 3 ? '#ef4444' : '#fff', life: rxRnd(450, 800), wait: 120 }); }
  } else if (k === 'fusee') {
    // trajectoire : la fusée accélère vers le haut, on sème flammes et fumée sur son chemin
    let px = x, py = y, vx = .5, vy = -1.5;
    for (let f = 0; f < 70 && py > -60; f++) {
      vy -= .32; px += vx; py += vy;
      if (f % 2 === 0) {
        add({ kind: 'flame', x: px - 6, y: py + 26, vx: rxRnd(-.4, .4), vy: rxRnd(1, 2.5), r: rxRnd(7, 12), life: rxRnd(300, 500), wait: f * 16.67 });
        add({ kind: 'smoke', x: px - 6 + rxRnd(-5, 5), y: py + 34, vx: rxRnd(-.6, .6), vy: rxRnd(.2, .8), drag: .98, r: rxRnd(7, 12), col: '#cbd5e1', life: rxRnd(700, 1100), wait: f * 16.67 + 40 });
      }
    }
    add({ kind: 'emoji', ch: e, x, y, vx: .5, vy: -1.5, g: -.32, r: 34, life: 1300, fade: .9, sc: () => 1.5, rot: -Math.PI / 4 });
    for (let i = 0; i < 18; i++) add({ kind: 'smoke', x: x + rxRnd(-30, 30), y: y + rxRnd(0, 12), vx: rxRnd(-2.5, 2.5), vy: rxRnd(-1, .2), drag: .95, r: rxRnd(8, 14), col: '#e5e7eb', life: rxRnd(700, 1100), wait: rxRnd(0, 150) });
  } else if (k === 'champion') {
    for (let i = 0; i < 12; i++) add({ kind: 'ray', x, y: y - 20, a: i / 12 * Math.PI * 2, len: 120, col: '#fde68a', life: 1300, wait: 60 });
    add({ kind: 'emoji', ch: e, x, y: y - 20, vy: -.35, r: 30, life: 1400, fade: .7, sc: RXSC.grow, rot: 0, glow: '#facc15' });
    const cols = ['#fde68a', '#facc15', '#f59e0b', '#fff7ed'];
    for (let i = 0; i < 40; i++) { const a = rxRnd(-Math.PI * .95, -Math.PI * .05), v = rxRnd(4, 10); add({ kind: i % 3 ? 'conf' : 'star', x, y: y - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .95, g: .18, r: rxRnd(3, 6), vr: rxRnd(-.2, .2), rot: rxRnd(0, 7), tw: 1, col: cols[i % 4], life: rxRnd(1000, 1500), wait: 180 }); }
  } else if (k === 'monstre') {
    const dir = x > innerWidth / 2 ? -1 : 1;
    add({ kind: 'emoji', ch: e, x, y: y - 18, r: 32, life: 1500, fade: .7, sc: RXSC.roar, rot: 0, flip: dir > 0, glow: '#ef4444' });
    // gueule du dragon dans le dessin : 22 % depuis le bord, 53 % de la hauteur ; dessin de 32 × 1,45 × 2,3 px
    const W = 32 * 1.45 * 2.3, mx = x + dir * W * .28, my = y - 18 + W * .03;
    for (let i = 0; i < 60; i++) add({ kind: 'flame', x: mx + dir * rxRnd(0, 4), y: my + rxRnd(-3, 3), vx: dir * rxRnd(4, 8), vy: rxRnd(-.5, 1.2), drag: .975, r: rxRnd(8, 18), wig: .5, life: rxRnd(500, 900), wait: 220 + i * 11 });
    for (let i = 0; i < 16; i++) add({ kind: 'smoke', x: mx + dir * rxRnd(50, 150), y: my + rxRnd(-15, 25), vx: dir * rxRnd(.5, 1.5), vy: rxRnd(-.8, -.2), r: rxRnd(14, 22), col: '#a8a29e', life: rxRnd(800, 1200), wait: 500 + i * 30 });
  }
  rxCry(e, x, y);
  // la carte de la séance réagit aussi
  if (rid) requestAnimationFrame(() => {
    const bar = document.querySelector(`[data-rid="${CSS.escape(rid)}"]`), row = bar && (bar.closest('.tl-row') || bar.parentElement);
    if (!row) return;
    const fx = { cent: 'check', fusee: 'force', champion: 'bravo', monstre: 'feu' }[k] || k;
    row.classList.remove('rxfx-check', 'rxfx-feu', 'rxfx-force', 'rxfx-bravo'); void row.offsetWidth;
    row.style.setProperty('--r1', c1); row.style.setProperty('--r2', c2); row.classList.add(`rxfx-${fx}`);
    setTimeout(() => row.classList.remove(`rxfx-${fx}`), 1100);
  });
}
/** Sons synthétisés (aucun fichier). */
function rxNoise(at, dur, vol, type, f, q = 1, f2, swell) {
  const A = actx, t = A.currentTime + at, n = Math.floor(A.sampleRate * dur), buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (swell ? Math.sin(Math.PI * i / n) : Math.pow(1 - i / n, 2.5));
  const src = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain();
  src.buffer = buf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.value = vol; src.connect(fl).connect(g).connect(A.destination); src.start(t);
}
function rxSound(k) {
  if (typeof fxSoundOn === 'function' && !fxSoundOn()) return;
  try {
    unlockAudio(); if (!actx) return;
    if (k === 'check') { tone(150, 0, .3, { vol: .55, to: 42, glide: .18 }); rxNoise(0, .14, .45, 'lowpass', 1600); rxNoise(.005, .05, .2, 'highpass', 3000); tone(900, .1, .25, { vol: .05, to: 1400, type: 'triangle' }); }
    else if (k === 'feu') { rxNoise(0, .6, .35, 'bandpass', 300, 1.2, 2600, true); tone(90, 0, .5, { vol: .18, to: 160 }); for (let i = 0; i < 7; i++) rxNoise(.15 + Math.random() * .6, .03, .25, 'highpass', 2500); }
    else if (k === 'force') { tone(65, 0, .3, { vol: .45, to: 40 }); [110, 165, 220].forEach(f => tone(f, .02, .35, { type: 'sawtooth', vol: .08, lp: 1300 })); [220, 277, 330, 440].forEach(f => tone(f, .26, .7, { type: 'sawtooth', vol: .07, lp: 2400 })); tone(880, .3, .5, { vol: .05, type: 'triangle' }); }
    else if (k === 'cent') { tone(110, .1, .2, { vol: .5, to: 50 }); rxNoise(.1, .08, .35, 'lowpass', 1200); [1318.5, 1760].forEach((f, i) => { tone(f, .22 + i * .12, .6, { vol: .1 }); tone(f * 2.76, .22 + i * .12, .25, { vol: .03 }); }); }
    else if (k === 'fusee') { rxNoise(0, 1.2, .3, 'bandpass', 200, .8, 3000, true); tone(70, 0, 1, { vol: .25, to: 140, type: 'sawtooth', lp: 400 }); for (let i = 0; i < 5; i++) rxNoise(.1 + i * .15, .05, .15, 'highpass', 3000); }
    else if (k === 'champion') { [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, i * .1, i === 3 ? .8 : .18, { type: 'triangle', vol: .22 })); [1046.5, 1318.5, 1568].forEach(f => tone(f, .42, .9, { type: 'triangle', vol: .08 })); rxNoise(.4, .5, .06, 'highpass', 6000); }
    else if (k === 'monstre') { tone(90, .15, .9, { type: 'sawtooth', vol: .2, to: 55, lp: 700 }); tone(135, .15, .8, { type: 'sawtooth', vol: .12, to: 70, lp: 900 }); rxNoise(.15, 1, .4, 'lowpass', 900, 1, 300, true); rxNoise(.25, .8, .2, 'bandpass', 600, 1.5, 2000, true); }
    else if (k === 'bravo') { [0, .12, .24, .3].forEach((at, i) => rxNoise(at, .07, i === 3 ? .5 : .4, 'bandpass', 1400 + i * 120, .9)); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, .36 + i * .07, .35, { vol: .07, type: 'triangle' })); }
  } catch (e) { /* audio indisponible */ }
}
/** En arrivant sur Amis : les réactions reçues « arrivent » avec leurs effets. */
function reactReveal(n) {
  const card = document.querySelector('.my-reacts');
  if (!card) return;
  const r = card.getBoundingClientRect(), off = r.top < 60 || r.top > innerHeight - 160;
  if (off) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => reactRevealGo(card, n), off ? 600 : 0);
}
function reactRevealGo(card, n) {
  card.classList.add('reveal'); setTimeout(() => card.classList.remove('reveal'), 2500);
  const head = card.querySelector('.mr-burst'), es = [...new Set([...card.querySelectorAll('.mr-p em')].map(x => x.dataset.e))].slice(0, Math.min(3, n));
  if (!head) return;
  es.forEach((e, i) => setTimeout(() => reactFx(e, head.getBoundingClientRect(), null, i > 0), 200 + i * 650));
}

/** Réactions factices en démo, pour voir à quoi ça ressemble. */
function demoReacts() {
  if (!DEMO || Object.keys(REACTS).length) return;
  const last = state.sessions.slice(-3);
  REACTS.me = {};
  last.forEach((s, i) => { REACTS.me[sessKey(dayN(isoOf(s.start)), s.name)] = [{ e: '🔥', n: 'Lucas', em: '🐺' }, ...(i !== 1 ? [{ e: '👊', n: 'Mehdi', em: '🦁' }] : [])]; });
  state.friends.forEach(f => (f.s || []).slice(-2).forEach(x => { (REACTS[f.id] = REACTS[f.id] || {})[sessKey(x[0], x[4])] = [{ e: '💪', n: f.id === 'demo-f1' ? 'Mehdi' : 'Lucas', em: '🦁' }, { e: '🔥', n: 'Ewen', em: '🦊', c: 'DEMOEWEN00', av: AVATARS[6] || null }]; }));
  if ((state.pacts || []).some(p => p.id === 'pkdemo1')) REACTS.me[`pacte|pkdemo1|${today()}`] = [{ e: '👊', n: 'Lucas', em: '🐺' }];
  state.reactSeen = [];
  state.reactUnread = 2;
}
/** Pastille sur l'onglet Amis : réactions reçues pas encore vues. */
function reactBadge() {
  const b = document.querySelector('.tabbar button[data-tab="amis"]');
  if (!b) return;
  if (ui.tab === 'amis' && state.reactUnread) { const n = state.reactUnread; state.reactUnread = 0; save(); setTimeout(() => reactReveal(n), 450); }
  const n = (state.reactUnread || 0) + (typeof cmUnread === 'function' ? cmUnread() : 0);
  let el = b.querySelector('.tab-badge');
  if (!n) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('span'); el.className = 'tab-badge'; b.appendChild(el); }
  el.textContent = n > 9 ? '9+' : n;
  b.setAttribute('aria-label', `Amis, ${n} nouveauté${n > 1 ? 's' : ''}`);
}

Object.assign(actions, {
  /** Fiche de celui qui a réagi : ton ami → sa fiche ; sinon un aperçu avec « Ajouter en ami ». */
  async 'rx-profile'(d) {
    const f = reactorFriend({ c: d.c || null, n: d.n });
    if (f) { actions['open-friend']({ id: f.id }); return; }
    if (!d.c || (!DEMO && d.c === state.sync.code)) return;
    if (DEMO) {
      const base = state.friends[state.friends.length - 1];
      ui.peek = { code: d.c, P: { ...JSON.parse(JSON.stringify(base)), id: 'demo-ewen', name: d.n, emoji: '🦊', av: AVATARS[6] || null, syncCode: undefined } };
      ui.friend = null; render(); window.scrollTo(0, 0); return;
    }
    if (!navigator.onLine) { toast('Hors ligne : réessaie plus tard'); return; }
    try {
      const rows = await getProfiles([d.c]) || [];
      if (!rows.length || !rows[0].data) { toast('Profil introuvable', 2500); return; }
      ui.peek = { code: d.c, P: { ...rows[0].data, syncCode: undefined } };
      ui.friend = null; render(); window.scrollTo(0, 0);
    } catch (e) { toast(e.message, 3000); }
  },
  'close-peek'() { ui.peek = null; render(); window.scrollTo(0, 0); },
  async 'peek-add'() {
    const pk = ui.peek; if (!pk) return;
    ui.peek = null;
    if (DEMO) { state.friends.push({ ...pk.P }); save(); ui.friend = pk.P.id; render(); window.scrollTo(0, 0); toast(`${pk.P.name} ajouté 🤝`, 2500); return; }
    await addFriendByCode(pk.code);
  },
  'react-open'(d) { ui.reactOpen = ui.reactOpen === d.id ? null : d.id; haptic(); render(); },
  async react(d, el) {
    const code = d.c, k = d.k, e = d.e;
    const tgt = (REACTS[code] = REACTS[code] || {}), list = (tgt[k] = tgt[k] || []);
    const i = list.findIndex(r => r.e === e && r.m), adding = i < 0;
    if (adding) list.push({ e, n: state.profile.name || 'Moi', em: state.profile.emoji, m: true }); else list.splice(i, 1);
    const rect = el && el.getBoundingClientRect(), rid = `${code}|${k}`;
    if (adding) ui.reactJust = `${rid}|${e}`;
    ui.reactOpen = null; render();
    if (adding) { reactFx(e, rect, rid); setTimeout(() => { if (ui.reactJust === `${rid}|${e}`) ui.reactJust = null; }, 700); } else haptic();
    if (DEMO) return;
    try {
      if (adding) {
        if (!state.sync.pushedAt) await pushProfile();
        await sb('/rest/v1/reactions', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify({ target_code: code, sess_key: k, from_code: state.sync.code, emoji: e }) });
      } else {
        const q = `target_code=eq.${code}&sess_key=eq.${encodeURIComponent(k)}&from_code=eq.${state.sync.code}&emoji=eq.${encodeURIComponent(e)}`;
        await sb(`/rest/v1/reactions?${q}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      }
    } catch (err) {
      // on annule l'affichage
      if (adding) { const j = list.findIndex(r => r.e === e && r.m); if (j >= 0) list.splice(j, 1); } else list.push({ e, n: state.profile.name, m: true });
      if (/23514|check constraint/i.test(err.message)) toast(`${RX[e] ? RX[e].name : e} : réaction pas encore activée sur le serveur (mise à jour SQL à faire)`, 4000);
      else if (/404|PGRST20/.test(err.message)) { reactsOff = true; toast('Réactions pas encore activées sur le serveur', 3000); } else toast(navigator.onLine ? err.message : 'Hors ligne : réessaie plus tard', 3000);
      render();
    }
  },
});

// pendant ta séance, tes amis peuvent t'encourager en direct : on regarde les nouvelles réactions toutes les 20 s
setInterval(() => {
  if (DEMO || !state.active || !syncOn() || reactsOff || document.visibilityState !== 'visible' || ui.tab === 'amis') return;
  pullReactions().then(ch => { if (ch && ui.tab === 'amis') render(); });
}, 20000);

if (DEMO) demoReacts();
if (DEMO && state.friends[0]) state.friends[0].lv = { t: Date.now() - 38 * 6e4, n: 'Pec / Triceps', d: 11, tot: 19, x: 'Développé incliné haltères', at: Date.now() - 90e3 };
