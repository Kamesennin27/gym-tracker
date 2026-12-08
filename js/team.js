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
    const [k, e, n] = fresh[0].split('|').slice(1), who = fresh.length > 1 ? `${n} et ${fresh.length - 1} autre${fresh.length > 2 ? 's' : ''}` : n;
    toast(`${e} ${who} ${fresh.length > 1 ? 'ont' : 'a'} réagi à ta séance ${fresh[0].split('|')[1]}`, 3500);
    hapticPattern('set');
  }
  save();
}

function reactBar(code, day, name) {
  if (!code || !reactsOn()) return '';
  const k = sessKey(day, name), list = (REACTS[code] || {})[k] || [];
  return `<div class="react-bar">${REACT_EMOJIS.map(e => {
    const xs = list.filter(r => r.e === e), mine = xs.some(r => r.m);
    return `<button class="react${mine ? ' on' : ''}" data-action="react" data-c="${esc(code)}" data-k="${esc(k)}" data-e="${e}" aria-pressed="${mine}" aria-label="Réagir ${e}${xs.length ? `, ${xs.length}` : ''}">${e}${xs.length ? `<b>${xs.length}</b>` : ''}</button>`;
  }).join('')}</div>`;
}
/** Réactions reçues sur tes séances des 2 dernières semaines. */
function myReactsHtml() {
  if (!reactsOn()) return '';
  const mine = REACTS[DEMO ? 'me' : state.sync.code] || {}, t = today();
  const rows = Object.entries(mine).map(([k, a]) => { const [d, ...n] = k.split('|'); return { day: +d, name: n.join('|'), a: a.filter(r => !r.m) }; })
    .filter(x => x.a.length && x.day > t - 14).sort((a, b) => b.day - a.day).slice(0, 4);
  if (!rows.length) return '';
  return `<span class="label">Réactions à tes séances</span><div class="card feed my-reacts">${rows.map(x => {
    const by = new Map(); x.a.forEach(r => by.set(r.e, [...(by.get(r.e) || []), r.n]));
    return `<div class="feed-row"><div class="react-big">${[...by.keys()].join('')}</div><div><b>${esc(x.name)}</b> <span class="muted" style="font-size:13px">· ${daysAgoN(x.day)}</span>
      <div class="muted" style="font-size:13px">${[...by.entries()].map(([e, ns]) => `${e} ${ns.map(esc).join(', ')}`).join(' · ')}</div></div></div>`;
  }).join('')}</div>`;
}

/** Réactions factices en démo, pour voir à quoi ça ressemble. */
function demoReacts() {
  if (!DEMO || Object.keys(REACTS).length) return;
  const last = state.sessions.slice(-3);
  REACTS.me = {};
  last.forEach((s, i) => { REACTS.me[sessKey(dayN(isoOf(s.start)), s.name)] = [{ e: '🔥', n: 'Lucas', em: '🐺' }, ...(i !== 1 ? [{ e: '👊', n: 'Mehdi', em: '🦁' }] : [])]; });
  state.friends.forEach(f => (f.s || []).slice(-2).forEach(x => { (REACTS[f.id] = REACTS[f.id] || {})[sessKey(x[0], x[4])] = [{ e: '💪', n: f.id === 'demo-f1' ? 'Mehdi' : 'Lucas', em: '🦁' }]; }));
  state.reactSeen = [];
}

Object.assign(actions, {
  async react(d, el) {
    const code = d.c, k = d.k, e = d.e;
    const tgt = (REACTS[code] = REACTS[code] || {}), list = (tgt[k] = tgt[k] || []);
    const i = list.findIndex(r => r.e === e && r.m), adding = i < 0;
    if (adding) list.push({ e, n: state.profile.name || 'Moi', em: state.profile.emoji, m: true }); else list.splice(i, 1);
    haptic(); render();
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
