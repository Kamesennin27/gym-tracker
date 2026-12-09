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
  const best = [...seg].sort((a, b) => b.vol - a.vol)[0];
  return `<span class="label">Défi d'équipe ${helpLink('equipe')}</span>
    <div class="card team${won ? ' won' : ''}">
      <div class="ex-head"><b class="team-t">${won ? '🎉 ' : '🤝 '}${fmtK(W.total)} <span class="muted">/ ${fmtK(goal)}</span></b>
        <span class="muted" style="font-size:13px">${won ? 'réussi !' : daysLeft <= 1 ? 'dernier jour' : `${daysLeft} jours restants`}</span></div>
      <div class="team-bar" role="img" aria-label="Volume de l'équipe : ${fmtK(W.total)} sur ${fmtK(goal)}">${seg.filter(m => m.vol).map(m => `<span style="width:${(100 * m.vol / scale).toFixed(1)}%;background:${m.c}"></span>`).join('')}<i style="left:${(100 * goal / scale).toFixed(1)}%"></i></div>
      <div class="team-who">${[...seg].sort((a, b) => b.vol - a.vol).map(m => `<span class="tw" style="--c:${m.c}">${avatar(m.P, 'xs')}<span>${esc(m.P.me ? 'Toi' : m.P.name)}<b>${fmtK(m.vol)}</b></span></span>`).join('')}</div>
      <p class="muted" style="font-size:13px;margin:8px 0 0">${won ? `Objectif atteint ensemble${best && best.vol ? `, ${best.P.me ? 'tu as' : esc(best.P.name) + ' a'} porté le plus lourd` : ''} 💪`
        : `Encore <b>${fmtK(left)}</b> à soulever à plusieurs avant dimanche soir.`} ${streak ? `· 🔥 ${plural(streak, 'semaine')} réussie${streak > 1 ? 's' : ''} d'affilée` : ''}</p>
      <p class="muted" style="font-size:12px;margin:4px 0 0">Cible : votre moyenne des 4 dernières semaines + 10 %. Volume = charge × reps de toutes les séances.</p>
    </div>`;
}

/* ---------- Réactions ---------- */
const REACT_EMOJIS = ['👊', '🔥', '💪', '👏'];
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
  rows.forEach(r => { const a = ((m[r.target_code] = m[r.target_code] || {})[r.sess_key] = m[r.target_code][r.sess_key] || []); a.push({ e: r.emoji, n: r.from_name, em: r.from_emoji, m: !!r.mine }); });
  const changed = JSON.stringify(m) !== JSON.stringify(REACTS);
  REACTS = m;
  notifyNewReactions();
  return changed;
}
/** Petit message quand quelqu'un réagit à une de tes séances (une seule fois par réaction). */
function notifyNewReactions() {
  const mine = REACTS[DEMO ? 'me' : state.sync.code] || {}, sigs = [];
  Object.entries(mine).forEach(([k, a]) => a.forEach(r => { if (!r.m) sigs.push(`${k}|${r.e}|${r.n}`); }));
  const seen = state.reactSeen;
  state.reactSeen = sigs.slice(0, 300);
  if (!seen) { save(); return; }          // première lecture : on mémorise sans notifier
  const fresh = sigs.filter(s => !seen.includes(s));
  if (fresh.length) {
    if (ui.tab !== 'amis') state.reactUnread = (state.reactUnread || 0) + fresh.length;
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
  list.forEach(r => { const g = by.get(r.e) || { n: [], m: false }; g.n.push(r.m ? 'toi' : r.n); g.m = g.m || r.m; by.set(r.e, g); });
  return REACT_EMOJIS.filter(e => by.has(e)).map(e => [e, by.get(e).n, by.get(e).m]);
}
function reactBar(code, day, name, prs = 0) {
  if (!code || !reactsOn()) return '';
  const k = sessKey(day, name), list = (REACTS[code] || {})[k] || [], G = reactGroups(list), id = `${code}|${k}`;
  const open = ui.reactOpen === id, btn = (e, cls = '') => {
    const g = G.find(x => x[0] === e), mine = !!(g && g[2]);
    return `<button class="react${mine ? ' on' : ''}${cls}" data-action="react" data-c="${esc(code)}" data-k="${esc(k)}" data-e="${e}" aria-pressed="${mine}" aria-label="Réagir ${e}${g ? `, ${g[1].length}` : ''}">${e}${g ? `<b>${g[1].length}</b>` : ''}</button>`;
  };
  const who = G.length ? `<div class="react-who">${G.map(([e, ns]) => `<span>${e} ${ns.slice(0, 3).map(esc).join(', ')}${ns.length > 3 ? ` +${ns.length - 3}` : ''}</span>`).join('')}</div>` : '';
  if (open) return `<div class="react-bar open">${REACT_EMOJIS.map(e => btn(e, ' pick')).join('')}<button class="react close" data-action="react-open" data-id="${esc(id)}" aria-label="Fermer">✕</button></div>${who}`;
  return `<div class="react-bar">${G.map(([e]) => btn(e)).join('')}
    <button class="react add${G.length ? '' : ' empty'}" data-action="react-open" data-id="${esc(id)}" aria-label="Ajouter une réaction">${G.length ? '＋' : `${prs ? '👏 Féliciter' : '＋ Réagir'}`}</button></div>${who}`;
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
    <div class="mr-head"><span class="mr-burst">${[...new Set(rows.flatMap(x => x.a.map(r => r.e)))].slice(0, 4).join('')}</span>
      <span><b>${plural(total, 'réaction')}</b> de ${plural(people, 'ami')}<small>ces 2 dernières semaines</small></span></div>
    ${rows.map(x => `<div class="mr-row"><div class="mr-t"><b>${esc(x.name)}</b><small>${daysAgoN(x.day)}</small></div>
      <div class="mr-ppl">${x.a.map(r => `<span class="mr-p">${reactorAv(r)}${esc(r.n)}<em>${r.e}</em></span>`).join('')}</div></div>`).join('')}
  </div>`;
}
/** Avatar de celui qui a réagi : celui de l'ami s'il est dans ta liste, sinon son emoji. */
function reactorAv(r) {
  const f = state.friends.find(x => x.name === r.n);
  return f ? avatar(f, 'xs') : `<i>${esc(r.em || '💪')}</i>`;
}
/** Réactions reçues sur une de tes séances (affichées dans l'historique). */
function sessReactsHtml(s) {
  if (!reactsOn() || !s) return '';
  const list = ((REACTS[myCode()] || {})[sessKey(dayN(isoOf(s.start)), s.name)] || []).filter(r => !r.m);
  if (!list.length) return '';
  return `<div class="sess-reacts">${reactGroups(list).map(([e, ns]) => `<span>${e} ${ns.map(esc).join(', ')}</span>`).join('')}</div>`;
}
/** Petit emoji qui s'envole du bouton. */
function reactBurst(el, e) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('span');
    s.className = 'react-fly'; s.textContent = e;
    s.style.left = `${r.left + r.width / 2}px`; s.style.top = `${r.top}px`;
    s.style.setProperty('--dx', `${(Math.random() * 70 - 35).toFixed(0)}px`);
    s.style.animationDelay = `${i * 55}ms`;
    document.body.appendChild(s); setTimeout(() => s.remove(), 1200);
  }
}

/** Réactions factices en démo, pour voir à quoi ça ressemble. */
function demoReacts() {
  if (!DEMO || Object.keys(REACTS).length) return;
  const last = state.sessions.slice(-3);
  REACTS.me = {};
  last.forEach((s, i) => { REACTS.me[sessKey(dayN(isoOf(s.start)), s.name)] = [{ e: '🔥', n: 'Lucas', em: '🐺' }, ...(i !== 1 ? [{ e: '👊', n: 'Mehdi', em: '🦁' }] : [])]; });
  state.friends.forEach(f => (f.s || []).slice(-2).forEach(x => { (REACTS[f.id] = REACTS[f.id] || {})[sessKey(x[0], x[4])] = [{ e: '💪', n: f.id === 'demo-f1' ? 'Mehdi' : 'Lucas', em: '🦁' }]; }));
  state.reactSeen = [];
  state.reactUnread = 2;
}
/** Pastille sur l'onglet Amis : réactions reçues pas encore vues. */
function reactBadge() {
  const b = document.querySelector('.tabbar button[data-tab="amis"]');
  if (!b) return;
  if (ui.tab === 'amis' && state.reactUnread) { state.reactUnread = 0; save(); }
  const n = state.reactUnread || 0;
  let el = b.querySelector('.tab-badge');
  if (!n) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('span'); el.className = 'tab-badge'; b.appendChild(el); }
  el.textContent = n > 9 ? '9+' : n;
  b.setAttribute('aria-label', `Amis, ${n} nouvelle${n > 1 ? 's' : ''} réaction${n > 1 ? 's' : ''}`);
}

Object.assign(actions, {
  'react-open'(d) { ui.reactOpen = ui.reactOpen === d.id ? null : d.id; haptic(); render(); },
  async react(d, el) {
    const code = d.c, k = d.k, e = d.e;
    const tgt = (REACTS[code] = REACTS[code] || {}), list = (tgt[k] = tgt[k] || []);
    const i = list.findIndex(r => r.e === e && r.m), adding = i < 0;
    if (adding) list.push({ e, n: state.profile.name || 'Moi', em: state.profile.emoji, m: true }); else list.splice(i, 1);
    if (adding) { reactBurst(el, e); hapticPattern('set'); } else haptic();
    ui.reactOpen = null; render();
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
      if (/404|PGRST20/.test(err.message)) { reactsOff = true; toast('Réactions pas encore activées sur le serveur', 3000); } else toast(navigator.onLine ? err.message : 'Hors ligne : réessaie plus tard', 3000);
      render();
    }
  },
});

if (DEMO) demoReacts();
