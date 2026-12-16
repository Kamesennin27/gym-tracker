'use strict';

/* =========================================================
   Commentaires sur les séances, avec réponses (un seul niveau, comme Instagram).
   - Même clé que les réactions : fiche de l'auteur + « jour|nom de la séance ».
   - Lus et écrits par les fonctions get_comments / add_comment / delete_comment (Supabase).
   - L'auteur d'une séance peut retirer n'importe quel commentaire chez lui.
   - En mode démo, tout reste sur le téléphone.
   ========================================================= */

let CMS = {}, cmsOff = false;   // { code: { clé: [{ id, b, r, to, at, c, n, em, av, fr, m }] } }
const cmOn = () => !cmsOff && (DEMO || syncOn());
const cmThread = (code, k) => (CMS[code] || {})[k] || [];
const cmTid = (code, k) => `${code}|${k}`;
const cmRpc = (fn, body) => sb('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body) });
const cmMe = () => ({ av: state.profile.avatar, emoji: state.profile.emoji, fr: typeof myFr === 'function' ? myFr() : null, name: state.profile.name || 'Moi', me: true });
/** Une discussion me concerne : c'est ma séance, ou j'y ai écrit. */
const cmMine = (code, L) => code === myCode() || L.some(c => c.m);

function cmAgo(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400 && isoOf(ms) === todayISO()) return `il y a ${Math.floor(s / 3600)} h`;
  return daysAgoN(dayN(isoOf(ms)));
}

/* ---------- Lecture ---------- */
async function pullComments() {
  if (DEMO || !syncOn() || !navigator.onLine) return false;
  const codes = [state.sync.code, ...state.friends.map(f => f.syncCode).filter(Boolean)];
  let rows;
  try { rows = await cmRpc('get_comments', { ids: codes }) || []; cmsOff = false; }
  catch (e) { cmsOff = /404|PGRST20|Could not find/.test(e.message); return false; }
  const m = {};
  rows.forEach(r => {
    const T = (m[r.target_code] = m[r.target_code] || {});
    (T[r.sess_key] = T[r.sess_key] || []).push({ id: +r.id, b: r.body, r: r.reply_to ? +r.reply_to : null, to: r.to_code || null, at: Date.parse(r.created_at),
      c: r.from_code, n: r.from_name, em: r.from_emoji, av: r.from_av || null, fr: r.from_fr || null, m: !!r.mine });
  });
  // les messages en cours d'envoi restent affichés
  Object.entries(CMS).forEach(([code, T]) => Object.entries(T).forEach(([k, L]) => L.filter(c => c.id < 0).forEach(c => {
    ((m[code] = m[code] || {})[k] = m[code][k] || []).push(c);
  })));
  const changed = JSON.stringify(m) !== JSON.stringify(CMS);
  CMS = m;
  cmCheckNew();
  if (changed && cmS) cmPaint();
  if (cmPending) cmTryGo();
  return changed;
}

/* ---------- Non lus ---------- */
const cmRead = () => state.cmRead || (state.cmRead = {});
const cmUnreadIn = (code, k) => { const rd = cmRead()[cmTid(code, k)] || 0; return cmThread(code, k).filter(c => !c.m && c.id > rd).length; };
/** Discussions qui me concernent, la plus récente d'abord (14 derniers jours). */
function cmInbox() {
  const out = [], lim = Date.now() - 14 * 864e5;
  Object.entries(CMS).forEach(([code, T]) => Object.entries(T).forEach(([k, L]) => {
    if (!L.length || !cmMine(code, L)) return;
    const last = L[L.length - 1];
    if (last.at < lim) return;
    out.push({ code, k, L, last, un: cmUnreadIn(code, k) });
  }));
  return out.sort((a, b) => b.last.at - a.last.at);
}
const cmUnread = () => (cmOn() ? cmInbox().reduce((a, x) => a + x.un, 0) : 0);
function cmMarkRead(code, k) {
  const L = cmThread(code, k), mx = Math.max(0, ...L.map(c => c.id)), R = cmRead(), id = cmTid(code, k);
  if (mx > (R[id] || 0)) { R[id] = mx; save(); if (typeof reactBadge === 'function') reactBadge(); }
}
/** Nouveau message pour moi : petit message en haut de l'écran (une seule fois). */
function cmCheckNew() {
  const all = cmInbox(), maxId = Math.max(0, ...Object.values(CMS).flatMap(T => Object.values(T).flat().map(c => c.id)));
  if (!state.cmInit) {   // première lecture : tout ce qui existe déjà est considéré comme lu
    all.forEach(x => { cmRead()[cmTid(x.code, x.k)] = Math.max(0, ...x.L.map(c => c.id)); });
    state.cmInit = 1; state.cmToast = maxId; save(); return;
  }
  const fresh = all.flatMap(x => x.L.filter(c => !c.m && c.id > (state.cmToast || 0)).map(c => ({ ...c, code: x.code, k: x.k })));
  if (maxId > (state.cmToast || 0)) { state.cmToast = maxId; save(); }
  const show = fresh.filter(c => !(cmS && cmS.code === c.code && cmS.k === c.k));
  if (show.length) {
    const c = show[show.length - 1], who = [...new Set(show.map(x => x.n))];
    const t = show.length > 1 ? `💬 ${who.length > 1 ? `${who[0]} et ${who.length - 1 > 1 ? `${who.length - 1} autres` : who[1]}` : who[0]} : ${show.length} nouveaux messages`
      : `💬 ${c.n} : « ${c.b.length > 60 ? c.b.slice(0, 58) + '…' : c.b} »`;
    toast(t, 3500); hapticPattern('set');
  }
  if (typeof reactBadge === 'function') reactBadge();
}

/* ---------- Dans le fil : bouton, aperçu, pastilles ---------- */
const CM_IC = ic('chat', 'cm-ic');
function cmBtn(code, k) {
  if (!code || !cmOn()) return '';
  const n = cmThread(code, k).length, un = cmMine(code, cmThread(code, k)) && cmUnreadIn(code, k);
  return `<button class="react cm-btn${un ? ' un' : ''}${n ? ' has' : ''}" data-action="cm-open" data-c="${esc(code)}" data-k="${esc(k)}" aria-label="${n ? plural(n, 'commentaire') : 'Commenter'}">${CM_IC}${n ? `<b>${n}</b>` : '<small>Commenter</small>'}</button>`;
}
/** Les deux derniers messages sous la séance, et « Voir les N commentaires ». */
function cmPeek(code, k) {
  if (!code || !cmOn()) return '';
  const L = cmThread(code, k);
  if (!L.length) return '';
  const nm = c => (c.m ? 'Toi' : esc(c.n));
  return `<button class="cm-peek" data-action="cm-open" data-c="${esc(code)}" data-k="${esc(k)}">${L.slice(-2).map(c => `<span class="cm-pl keep-emoji${c.r ? ' rep' : ''}"><b>${nm(c)}</b> ${esc(c.b.replace(/\s+/g, ' '))}</span>`).join('')}
    ${L.length > 2 ? `<small>Voir les ${L.length} commentaires</small>` : ''}</button>`;
}
/** Sur mes séances (historique) : nombre de commentaires. */
function sessCommentsHtml(s) {
  if (!s || !cmOn()) return '';
  const code = myCode(), k = sessKey(dayN(isoOf(s.start)), s.name), L = cmThread(code, k);
  if (!L.length) return '';
  const un = cmUnreadIn(code, k);
  return `<span class="cm-chip${un ? ' un' : ''}" role="button" tabindex="0" data-action="cm-open" data-c="${esc(code)}" data-k="${esc(k)}">${CM_IC}${plural(L.length, 'commentaire')}${un ? ` · <b>${un} nouveau${un > 1 ? 'x' : ''}</b>` : ''}</span>`;
}
/** Carte « Discussions » dans Amis : les conversations sur tes séances et celles où tu as écrit. */
function cmInboxHtml() {
  if (!cmOn()) return '';
  const all = cmInbox();
  if (!all.length) return '';
  const shown = ui.cmAll ? all.slice(0, 12) : all.slice(0, 3), un = sum(all.map(x => x.un));
  return `<span class="label">Discussions${un ? ` <span class="cm-lbl-n">${un}</span>` : ''}</span><div class="card cm-inbox">${shown.map(x => {
    const S = cmSess(x.code, x.k), l = x.last;
    return `<button class="cm-th${x.un ? ' un' : ''}" data-action="cm-open" data-c="${esc(x.code)}" data-k="${esc(x.k)}">
      <span class="cm-th-av">${l.m ? avatar(cmMe(), 'xs') : reactorAv(l)}</span>
      <span class="cm-th-t"><span class="cm-th-h"><b>${esc(S.name)}</b><small>${S.me ? 'ta séance' : `séance de ${esc(S.P ? S.P.name : '?')}`}</small></span>
        <span class="cm-th-l keep-emoji"><b>${l.m ? 'Toi' : esc(l.n)}</b> ${esc(l.b.replace(/\s+/g, ' '))}</span></span>
      <span class="cm-th-r"><small>${cmAgo(l.at)}</small>${x.un ? `<i class="cm-dot">${x.un}</i>` : ''}</span></button>`;
  }).join('')}
    ${all.length > 3 ? `<button class="btn small ghost more-btn" data-action="cm-all">${ui.cmAll ? 'Voir moins' : `Voir tout (${all.length})`}</button>` : ''}</div>`;
}

/** Séance visée : qui, quoi, quand (pour l'en-tête de la discussion). */
function cmSess(code, k) {
  const [d, ...rest] = k.split('|'), day = +d, name = rest.join('|') || 'Séance';
  if (code === myCode()) {
    const s = state.sessions.find(x => dayN(isoOf(x.start)) === day && String(x.name || 'une séance').slice(0, 80) === name);
    return { me: true, P: cmMe(), day, name, sets: s ? sessionSets(s) : 0, vol: s ? sessionVolume(s) : 0, prs: s ? sessionPRs(s) : 0 };
  }
  const f = state.friends.find(x => reactCode(x) === code) || null;
  const x = f && (f.s || []).find(y => y[0] === day && String(y[4] || 'une séance').slice(0, 80) === name);
  return { me: false, P: f, day, name, sets: x ? x[2] : 0, vol: x ? x[1] : 0, prs: x ? x[3] || 0 : 0 };
}

/* ---------- La discussion (feuille du bas) ---------- */
let cmS = null, cmEl = null, cmTimer = null, cmPending = null, cmBusy = false;
const CM_QUICK = { other: ['🔥 Énorme séance', '💪 Costaud', '👏 Respect', '😤 Machine'], mine: ['Merci 🙏', '💪 On lâche rien', 'La prochaine à deux ?'] };
function cmOpen(code, k) {
  cmClose(true);
  cmS = { code, k, reply: null };
  const bg = document.createElement('div');
  bg.className = 'cm-bg';
  bg.innerHTML = `<div class="cm-sheet" role="dialog" aria-modal="true" aria-label="Commentaires">
    <div class="cm-grip"></div><div class="cm-head"></div><div class="cm-list"></div>
    <div class="cm-foot"><div class="cm-quick"></div><div class="cm-rto" hidden></div>
      <form class="cm-form"><span class="cm-me">${avatar(cmMe(), 'xs')}</span><textarea class="cm-in" rows="1" maxlength="280" enterkeyhint="send" placeholder="Ajoute un commentaire…" aria-label="Ton commentaire"></textarea>
        <button class="cm-send" type="submit" aria-label="Envoyer" disabled>${ic('send')}</button></form></div></div>`;
  cmEl = bg;
  const ta = bg.querySelector('.cm-in'), send = bg.querySelector('.cm-send');
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; send.disabled = !ta.value.trim(); bg.querySelector('.cm-quick').hidden = !!ta.value.trim() || !!cmS.reply; };
  ta.addEventListener('input', fit);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); cmSend(); } if (e.key === 'Escape') cmClose(); });
  bg.querySelector('.cm-form').addEventListener('submit', e => { e.preventDefault(); cmSend(); });
  bg.addEventListener('click', e => { if (e.target === bg) cmClose(); });
  // glisser la poignée vers le bas pour fermer
  let y0 = null; const sh = bg.querySelector('.cm-sheet');
  bg.querySelector('.cm-head').addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  bg.querySelector('.cm-grip').addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  bg.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  bg.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy > 90) cmClose(); else sh.style.transform = ''; });
  cmEl.fit = fit;
  document.body.appendChild(bg);
  document.documentElement.classList.add('cm-lock');
  cmKb();
  cmPaint(true);
  fit();
  if (!DEMO) { pullComments(); cmTimer = setInterval(() => { if (document.visibilityState === 'visible') pullComments().then(ch => { if (ch) render(); }); }, 12000); }
}
function cmClose(now = false) {
  if (cmTimer) { clearInterval(cmTimer); cmTimer = null; }
  const el = cmEl; cmEl = null; cmS = null;
  document.documentElement.classList.remove('cm-lock');
  if (!el) return;
  if (now) { el.remove(); return; }
  el.classList.add('out'); setTimeout(() => el.remove(), 220);
  render();
}
/** Clavier de l'iPhone : la feuille remonte au-dessus. */
function cmKb() {
  const vv = window.visualViewport;
  if (!cmEl || !vv) return;
  const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
  cmEl.style.setProperty('--kb', kb + 'px'); cmEl.classList.toggle('kb', kb > 40);
}
if (window.visualViewport) { visualViewport.addEventListener('resize', cmKb); visualViewport.addEventListener('scroll', cmKb); }

function cmItem(c, L, canDel) {
  const name = c.m ? 'Toi' : esc(c.n), par = c.r && L.find(x => x.id === c.r);
  // réponse à une réponse : on dit à qui
  const toC = c.to && par && c.to !== par.c ? L.find(x => x.c === c.to) : null;
  const to = toC ? `<span class="cm-to">↩ ${toC.m ? 'toi' : esc(toC.n)}</span>` : '';
  return `<div class="cm-i${c.r ? ' rep' : ''}${c.m ? ' me' : ''}${c.id < 0 ? ' sending' : ''}${c.id === cmS.flash ? ' flash' : ''}" data-cid="${c.id}">
    <span class="cm-av">${c.m ? avatar(cmMe(), 'xs') : reactorAv(c)}</span>
    <div class="cm-c"><div class="cm-bub"><b>${name}</b>${to}<span class="cm-t keep-emoji">${esc(c.b)}</span></div>
      <div class="cm-meta"><span>${c.id < 0 ? 'envoi…' : cmAgo(c.at)}</span>${c.id > 0 ? `<button data-action="cm-reply" data-id="${c.id}">Répondre</button>` : ''}${c.id > 0 && (c.m || canDel) ? `<button class="cm-x" data-action="cm-del" data-id="${c.id}">Supprimer</button>` : ''}</div></div></div>`;
}
function cmPaint(toBottom = false) {
  if (!cmEl || !cmS) return;
  const { code, k } = cmS, L = cmThread(code, k), S = cmSess(code, k), list = cmEl.querySelector('.cm-list');
  const atBottom = toBottom || list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  cmEl.querySelector('.cm-head').innerHTML = `${S.P ? avatar(S.P) : ''}<div class="cm-head-t"><b>${esc(S.name)}</b><small>${S.me ? 'Ta séance' : `Séance de ${esc(S.P ? S.P.name : '?')}`} · ${daysAgoN(S.day)}${S.sets ? ` · ${plural(S.sets, 'série')}` : ''}${S.vol ? ` · ${fmtK(S.vol)}` : ''}${S.prs ? ` · 🏆 ${S.prs}` : ''}</small></div>
    <button class="cm-close" data-action="cm-close" aria-label="Fermer">✕</button>`;
  const tops = L.filter(c => !c.r || !L.some(x => x.id === c.r)), canDel = S.me;
  list.innerHTML = L.length ? tops.map(c => cmItem(c, L, canDel) + L.filter(x => x.r === c.id).map(x => cmItem(x, L, canDel)).join('')).join('')
    : `<div class="cm-empty"><span>${CM_IC}</span><b>${S.me ? 'Pas encore de commentaire' : 'Sois le premier à commenter'}</b><small>${S.me ? 'Tes amis peuvent t\'écrire ici, et tu pourras leur répondre.' : `Un mot pour ${esc(S.P ? S.P.name : 'ton pote')}, ça motive plus qu'on croit.`}</small></div>`;
  cmEl.querySelector('.cm-quick').innerHTML = CM_QUICK[S.me ? 'mine' : 'other'].map(q => `<button type="button" data-action="cm-quick" data-q="${esc(q)}">${esc(q)}</button>`).join('');
  const rto = cmEl.querySelector('.cm-rto');
  rto.hidden = !cmS.reply;
  rto.innerHTML = cmS.reply ? `Réponse à <b>${esc(cmS.reply.n)}</b><button type="button" data-action="cm-reply-x" aria-label="Annuler la réponse">✕</button>` : '';
  if (atBottom) list.scrollTop = list.scrollHeight;
  if (cmEl.fit) cmEl.fit();
  cmMarkRead(code, k);
}

async function cmSend() {
  if (!cmEl || !cmS || cmBusy) return;
  const ta = cmEl.querySelector('.cm-in'), text = ta.value.replace(/\n{3,}/g, '\n\n').trim().slice(0, 280);
  if (!text) return;
  const { code, k } = cmS, reply = cmS.reply;
  const tmp = { id: -Date.now(), b: text, r: reply ? reply.r || reply.id : null, to: reply ? reply.c : null, at: Date.now(), c: myCode(), n: state.profile.name || 'Moi', em: state.profile.emoji, av: state.profile.avatar || null, m: true };
  ((CMS[code] = CMS[code] || {})[k] = CMS[code][k] || []).push(tmp);
  ta.value = ''; cmS.reply = null;
  cmPaint(true); hapticPattern('set');
  if (DEMO) {
    tmp.id = cmDemoId++; cmS.flash = tmp.id; cmPaint(true); render();
    cmDemoAnswer(code, k, tmp);
    return;
  }
  cmBusy = true;
  try {
    if (!state.sync.pushedAt) await pushProfile();
    const j = await cmRpc('add_comment', { p_target: code, p_key: k, p_from: state.sync.code, p_body: text, p_reply: reply ? reply.id : null });
    Object.assign(tmp, { id: +j.id, b: j.b || text, r: j.r ? +j.r : null, to: j.to || null, at: Date.parse(j.at) || Date.now() });
    state.cmToast = Math.max(state.cmToast || 0, tmp.id); save();
  } catch (e) {
    const L = cmThread(code, k), i = L.indexOf(tmp); if (i >= 0) L.splice(i, 1);
    if (cmEl && cmS && cmS.code === code && cmS.k === k && !ta.value) { ta.value = text; cmS.reply = reply; }
    const m = String(e.message || e);
    toast(/404|Could not find|schema cache/i.test(m) ? '⚠️ Commentaires pas encore installés sur le serveur' : /trop de commentaires/.test(m) ? 'Doucement 😅 Réessaie dans quelques minutes' : navigator.onLine ? '⚠️ ' + m.replace(/^Serveur \d+ : /, '') : 'Hors ligne : réessaie plus tard', 3500);
  } finally { cmBusy = false; }
  cmPaint(true); render();
}

/* ---------- Démo : quelques messages, et un ami qui répond ---------- */
let cmDemoId = 900;
function demoComments() {
  if (!DEMO || Object.keys(CMS).length) return;
  const last = state.sessions[state.sessions.length - 1], f = state.friends[0], g = state.friends[1] || f, H = 3600e3, now = Date.now();
  if (last) {
    const k = sessKey(dayN(isoOf(last.start)), last.name);
    CMS.me = { [k]: [
      { id: 801, b: 'Grosse séance 🔥 t\'as mis combien au développé ?', r: null, at: now - 5 * H, n: f ? f.name : 'Lucas', em: '🐺', m: false },
      { id: 802, b: 'Nouveau record, je te raconte ça demain 💪', r: 801, at: now - 4.6 * H, c: 'me', n: state.profile.name || 'Moi', m: true },
      { id: 803, b: 'Machine 😤 on se fait la prochaine ensemble ?', r: null, at: now - 40 * 60e3, n: g ? g.name : 'Mehdi', em: '🦁', m: false },
    ] };
  }
  if (f && (f.s || []).length) {
    const x = [...f.s].sort((a, b) => b[0] - a[0])[0], k = sessKey(x[0], x[4]);
    CMS[f.id] = { [k]: [{ id: 804, b: 'Propre 👏 la régularité paie', r: null, at: now - 20 * H, n: g && g !== f ? g.name : 'Ewen', em: '🦊', m: false }] };
  }
  state.cmInit = 1; state.cmToast = 803; state.cmRead = { [`me|${last ? sessKey(dayN(isoOf(last.start)), last.name) : ''}`]: 802 };
}
function cmDemoAnswer(code, k, mine) {
  const L = cmThread(code, k), other = [...L].reverse().find(c => !c.m);
  const n = code === 'me' ? (other ? other.n : 'Lucas') : (state.friends.find(f => f.id === code) || {}).name || 'Lucas';
  setTimeout(() => {
    const c = { id: cmDemoId++, b: ['Haha carrément 💪', 'Ça marche, on se motive !', 'Merci frérot 🙏', 'Respect 🔥'][mine.id % 4], r: mine.r || mine.id, to: 'me', at: Date.now(), n, em: '🐺', m: false };
    L.push(c);
    if (cmS && cmS.code === code && cmS.k === k) { cmS.flash = c.id; cmPaint(); hapticPattern('set'); } else cmCheckNew();
    render();
  }, 2600);
}

/* ---------- Ouvrir une discussion depuis une notification (?go=c123) ---------- */
function cmTryGo() {
  if (!cmPending) return false;
  for (const [code, T] of Object.entries(CMS)) for (const [k, L] of Object.entries(T)) {
    if (L.some(c => c.id === cmPending)) { cmPending = null; ui.tab = 'amis'; render(); cmOpen(code, k); return true; }
  }
  return false;
}
function cmGoTo(id) {
  cmPending = id;
  if (!cmTryGo() && !DEMO) pullComments();
}

Object.assign(actions, {
  'cm-open'(d) { ui.reactOpen = null; cmOpen(d.c, d.k); haptic(); },
  'cm-close'() { cmClose(); },
  'cm-all'() { ui.cmAll = !ui.cmAll; render(); },
  'cm-quick'(d) {
    if (!cmEl) return;
    const ta = cmEl.querySelector('.cm-in'); ta.value = d.q; cmEl.fit(); ta.focus();
    try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { /* rien */ }
  },
  'cm-reply'(d) {
    if (!cmEl || !cmS) return;
    const c = cmThread(cmS.code, cmS.k).find(x => x.id === +d.id); if (!c) return;
    cmS.reply = { id: c.id, r: c.r, c: c.m ? myCode() : c.c || null, n: c.m ? 'toi' : c.n };
    cmPaint(); const ta = cmEl.querySelector('.cm-in'); ta.focus(); haptic();
  },
  'cm-reply-x'() { if (cmS) { cmS.reply = null; cmPaint(); } },
  async 'cm-del'(d) {
    if (!cmS) return;
    const { code, k } = cmS, L = cmThread(code, k), id = +d.id, c = L.find(x => x.id === id);
    if (!c) return;
    const reps = L.filter(x => x.r === id).length;
    if (!await askConfirm(`Supprimer ce commentaire ?${reps ? `\n\n${plural(reps, 'réponse')} ${reps > 1 ? 'partiront' : 'partira'} avec.` : ''}`)) return;
    const gone = L.filter(x => x.id === id || x.r === id);
    gone.forEach(x => L.splice(L.indexOf(x), 1));
    cmPaint(); render();
    if (DEMO) return;
    try { await cmRpc('delete_comment', { p_id: id }); }
    catch (e) { L.push(...gone); L.sort((a, b) => a.id - b.id); cmPaint(); render(); toast(navigator.onLine ? '⚠️ Suppression impossible' : 'Hors ligne : réessaie plus tard', 3000); }
  },
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && cmEl && !document.querySelector('.sheet-bg')) cmClose(); });

// la discussion arrive aussi quand tu n'es pas sur l'onglet Amis (sur Amis, la synchro s'en charge déjà)
setInterval(() => {
  if (DEMO || !syncOn() || cmsOff || cmS || document.visibilityState !== 'visible' || ui.tab === 'amis') return;
  pullComments().then(ch => { if (ch && ui.tab === 'progres') render(); });
}, 45000);

if (DEMO) demoComments();
