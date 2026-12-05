'use strict';

/* =========================================================
   Social : profil partageable, amis, comparaisons, classements.
   Pas de serveur : on s'échange un code (texte compressé) par message.
   ========================================================= */

const EMOJIS = ['💪', '🦍', '🐺', '🦁', '🐻', '🔥', '⚡', '🚀', '🏋️', '🥷', '🐉', '👑'];
const SBD = [['squat', 'Squat'], ['developpe couche', 'Développé couché'], ['souleve de terre', 'Soulevé de terre']];

/* ---------- Construction du profil partagé ---------- */
const buildProfile = memo(buildProfileRaw, () => 'p');
function buildProfileRaw() {
  const t = today(), ex = {};
  const recent = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 400);
  recent.forEach(s => {
    const d = dayN(isoOf(s.start));
    s.exercises.forEach(e => {
      if (!e.sets.length) return;
      const k = keyEx(e.name);
      const o = ex[k] || (ex[k] = { n: e.name, h: [] });
      const top = e.sets.reduce((a, x) => ((x.w || 0) > (a.w || 0) || ((x.w || 0) === (a.w || 0) && (x.r || 0) > (a.r || 0)) ? x : a), e.sets[0]);
      o.n = e.name;
      // [jour, 1RM estimé, charge max, reps à charge max, volume, séries]
      o.h.push([d, r1(Math.max(...e.sets.map(e1rm))), top.w || 0, top.r || 0, Math.round(volumeOf(e.sets)), e.sets.length]);
    });
  });
  const W = [...state.weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const wk = new Map();
  W.filter(w => dayN(w.date) > t - 190).forEach(w => { const k = dayN(mondayOf(w.date)); (wk.get(k) || wk.set(k, []).get(k)).push(w.kg); });
  const last7 = W.filter(w => dayN(w.date) > t - 7).map(w => w.kg);
  const bw = last7.length ? r1(sum(last7) / last7.length) : (W.length ? W[W.length - 1].kg : null);
  return {
    v: 1, id: state.profile.id, name: state.profile.name || 'Moi', emoji: state.profile.emoji || '💪', av: state.profile.avatar || null, ver: APP_VERSION, wg: state.settings.weeklyGoal || 4, sx: state.profile.sex === 'F' ? 'F' : 'H', ct: typeof myContestsForProfile === 'function' ? myContestsForProfile() : [], nx: typeof myPlanForProfile === 'function' ? myPlanForProfile() : [], pg: typeof myProgramsForProfile === 'function' ? myProgramsForProfile() : [],
    goal: goalKey(), at: Date.now(), bw, ex,
    s: recent.map(s => [dayN(isoOf(s.start)), Math.round(sessionVolume(s)), sessionSets(s), sessionPRs(s), s.name]),
    w: [...wk.entries()].sort((a, b) => a[0] - b[0]).map(([k, xs]) => [k, r1(sum(xs) / xs.length)]),
  };
}

/* ---------- Encodage (deflate + base64url) ---------- */
function b64u(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const bin = atob(str), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
async function pipeBytes(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
async function encodeProfile(P) {
  const bytes = new TextEncoder().encode(JSON.stringify(P));
  if ('CompressionStream' in window) {
    try { return 'GT1.' + b64u(await pipeBytes(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* repli */ }
  }
  return 'GT0.' + b64u(bytes);
}
async function decodeProfile(text) {
  const m = String(text || '').match(/GT([01])\.([A-Za-z0-9_-]{10,})/);
  if (!m) throw new Error(/GP[01]\./.test(text) ? 'C\'est un programme : importe-le depuis Programmes → « Importer un programme »' : 'Ce message n\'est pas un code Gym Tracker (il commence par GT1.)');
  const P = await unpackCode(m[1], m[2]);
  if (!P || P.v !== 1 || !P.id || typeof P.ex !== 'object' || !Array.isArray(P.s)) throw new Error('Ce message n\'est pas un code de progrès Gym Tracker');
  return P;
}
/** Décode la partie après « GT1. » / « GP1. ». Un message tronqué donne une erreur lisible. */
async function unpackCode(kind, data) {
  let bytes;
  try { bytes = unb64u(data); } catch (e) { throw new Error('Message abîmé : recopie-le en entier, sans rien modifier'); }
  if (kind === '1') {
    if (!('DecompressionStream' in window)) throw new Error('Ton iPhone est trop ancien pour lire ce code (mets iOS à jour)');
    try { bytes = await pipeBytes(bytes, new DecompressionStream('deflate-raw')); }
    catch (e) { throw new Error('Message incomplet : recopie-le en entier, jusqu\'au dernier caractère'); }
  }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch (e) { throw new Error('Message incomplet : recopie-le en entier, jusqu\'au dernier caractère'); }
}

/* ---------- Statistiques d'un profil (moi ou un ami) ---------- */
const people = () => [{ ...buildProfile(), me: true }, ...state.friends];
const pHist = (P, k) => (P.ex[k] && P.ex[k].h) || [];
const pName = (P, k) => (P.ex[k] && P.ex[k].n) || k;
function pNow(P, k) { const h = pHist(P, k); return h.length ? Math.max(...h.slice(-3).map(x => x[1])) : 0; }
function pBest(P, k) { const h = pHist(P, k); return h.length ? Math.max(...h.map(x => x[1])) : 0; }
function pProg(P, k, days = 90) {
  const h = pHist(P, k), t = today();
  const win = h.filter(x => x[0] > t - days);
  if (!win.length) return null;
  const before = h.filter(x => x[0] <= t - days);
  const base = before.length ? before[before.length - 1][1] : win[0][1];
  if (!base || (win.length < 2 && !before.length)) return null;
  return (pNow(P, k) - base) / base;
}
function pStats(P, days = 30) {
  const t = today(), ss = P.s.filter(x => x[0] > t - days);
  return { n: ss.length, vol: sum(ss.map(x => x[1])), sets: sum(ss.map(x => x[2])), prs: sum(ss.map(x => x[3] || 0)) };
}
function pTotal(P) {
  const v = SBD.map(([k]) => pNow(P, k));
  return v.every(x => x > 0) ? sum(v) : 0;
}
const rel = (P, v) => (P.bw ? v / P.bw : null);
function weeklyVolumeSeries(P, weeks = 12) {
  const t0 = dayN(mondayOf(todayISO())), out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const from = t0 - 7 * i;
    out.push({ x: from, y: sum(P.s.filter(x => x[0] >= from && x[0] < from + 7).map(x => x[1])) / 1000 });
  }
  return out;
}

/* ---------- Vues ---------- */
function crown(a, b) { return a > b ? ' <span class="crown">👑</span>' : ''; }
// rangés par thème : animaux · guerriers et statues · mèmes et personnages · symboles et matériel
const AVATARS = ['a1', 'a2', 'a22', 'a6', 'a11', 'a19', 'a20', 'a18', 'a4', 'a26', 'a21', 'a3', 'a5', 'a17', 'a29', 'a32', 'a7', 'a8', 'a9', 'a10', 'a30', 'a31', 'a12', 'a23', 'a13', 'a14', 'a15', 'a24', 'a16', 'a27', 'a25', 'a28'];
const avatarImg = id => (AVATARS.includes(id) ? `<img src="img/avatars/${id}.webp" alt="" loading="lazy" decoding="async">` : '');
function avatar(P, cls = '') {
  const im = avatarImg(P && P.av);
  return im ? `<span class="avatar img ${cls}">${im}</span>` : `<span class="avatar ${cls}">${esc((P && P.emoji) || '💪')}</span>`;
}

function goalPicker() {
  return `<div class="goal-pick">${Object.entries(GOALS).map(([k, g]) => `
    <button class="${goalKey() === k ? 'on' : ''}" data-action="set-goal" data-g="${k}">
      <span class="gp-icon">${g.icon}</span><b>${g.label}</b><small>${g.desc}</small>
    </button>`).join('')}</div>`;
}

/** Vrai si la version d'app d'un ami est plus ancienne que v (ou inconnue = avant 0.31). */
const verOlder = (a, v) => { if (!a) return true; const p = s => String(s).split('.').map(Number); const x = p(a), y = p(v); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
function viewAmis() {
  if (ui.amisView === 'defis') return viewDefis();
  if (ui.friend) {
    const f = state.friends.find(x => x.id === ui.friend);
    if (f) return viewCompare(f);
    ui.friend = null;
  }
  const me = buildProfile(), st = pStats(me);
  let h = `${banner('duo-bras-croises', 'Entraînez-vous ensemble', 'Records, défis et classements entre potes')}<div class="card profile">
      <div class="prof-row">
        <button class="avatar big${state.profile.avatar ? ' img' : ''}" data-action="pick-emoji" aria-label="Changer d'avatar">${avatarImg(state.profile.avatar) || esc(state.profile.emoji)}</button>
        <div style="flex:1;min-width:0">
          <input class="txt" data-profile="name" value="${esc(state.profile.name)}" placeholder="Ton pseudo" maxlength="24">
          <div class="muted" style="margin-top:4px">${GOALS[goalKey()].icon} ${GOALS[goalKey()].label} · ${plural(st.n, 'séance')} sur 30 j</div>
        </div>
      </div>
      ${ui.emojiPick ? `<div class="av-grid">${AVATARS.map(id => `<button class="${state.profile.avatar === id ? 'on' : ''}" data-action="set-avatar" data-a="${id}">${avatarImg(id)}</button>`).join('')}</div>
        <div class="muted" style="font-size:12px;margin:10px 0 4px">ou un emoji</div>
        <div class="emoji-grid">${EMOJIS.map(e => `<button class="${!state.profile.avatar && state.profile.emoji === e ? 'on' : ''}" data-action="set-emoji" data-e="${e}">${e}</button>`).join('')}</div>` : ''}
      <button class="btn ${syncOn() ? '' : 'primary big'}" data-action="share-profile" style="margin:12px 0 8px">📤 Envoyer mes progrès</button>
      <button class="btn" data-action="invite" style="margin:0">📲 Inviter un ami à installer l'app</button>
    </div>

    ${syncCard()}
    <details class="card manual-add"${syncOn() ? '' : ' open'}><summary>📨 Ajouter un ami avec un message ${helpLink('amis')}</summary>
    <div style="margin-top:10px">
      <p class="muted" style="margin-top:0">Ton ami touche « Envoyer mes progrès » et t'envoie le message. Copie-le en entier et colle-le ici. Refais-le quand tu veux pour mettre ses données à jour.</p>
      <textarea id="friend-code" class="txt" rows="3" placeholder="Colle ici le message de ton ami (GT1.…)"></textarea>
      <div class="row">
        <button class="btn small" data-action="paste-code">📋 Coller</button>
        <button class="btn small primary" data-action="add-friend" style="flex:1">Ajouter</button>
      </div>
    </div></details>`;

  if (state.friends.length) {
    h += `<div class="friends-head"><span class="label">Mes amis</span>${syncOn() ? `<button class="btn small ghost" data-action="sync-now">${ic('sync')} Actualiser</button>` : ''}</div>` + state.friends.map(f => {
      const fs = pStats(f);
      return `<button class="card friend" data-action="open-friend" data-id="${esc(f.id)}">
        ${avatar(f)}
        <div style="flex:1;text-align:left;min-width:0"><b>${esc(f.name)}</b>${streakChip(f)}${f.syncCode ? ' <span class="pill" style="font-size:11px">🔄 auto</span>' : ''}${verOlder(f.ver, '0.31.0') ? ' <span class="pill old-app" style="font-size:11px">app pas à jour</span>' : ''}
          <div class="muted" style="font-size:14px">${(GOALS[f.goal] || GOALS.mixte).icon} ${(GOALS[f.goal] || GOALS.mixte).label} · ${plural(fs.n, 'séance')} / 30 j · màj ${daysAgo(f.at)}</div>${nextLine(f)}</div>
        <span class="muted">›</span>
      </button>`;
    }).join('');
    h += teamCard() + planGridCard() + contestsSection() + socialFeedHtml();
    h += viewRankings();
  } else {
    h += `<div class="card art-card friends-empty">${art('duo-banc')}<p>Ajoute un ami pour comparer vos records, vos courbes et vos classements 🏆</p></div>`;
  }
  return h;
}

function viewRankings() {
  const ps = people();
  const counts = new Map();
  ps.forEach(P => Object.keys(P.ex).forEach(k => counts.set(k, (counts.get(k) || 0) + 1)));
  const keys = [...counts.entries()].filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || pHist(ps[0], b[0]).length - pHist(ps[0], a[0]).length).slice(0, 8).map(([k]) => k);
  const relMode = ui.rankRel;
  const relOf = (P, k) => relScore(P, pName(P, k), pNow(P, k));
  const val = (P, k) => (relMode ? (relOf(P, k) || {}).score : pNow(P, k));
  const fmtV = v => (v == null ? '–' : `${fmt(round(v, 0.5))} kg`);
  const medals = ['🥇', '🥈', '🥉'];

  let h = `<span class="label">Classements</span>
    <div class="seg"><button class="${!relMode ? 'on' : ''}" data-action="rank-mode" data-rel="0">Absolu (kg)</button>
      <button class="${relMode ? 'on' : ''}" data-action="rank-mode" data-rel="1">Relatif au poids</button></div>
    ${relMode ? '<p class="muted" style="margin-top:-4px">Classé selon le niveau de force de chacun (poids de corps et sexe pris en compte), avec la charge réelle à côté. Chacun doit avoir noté son poids.</p>' : ''}`;

  const totals = ps.map(P => {
    if (!relMode) return { P, v: pTotal(P) };
    const R = SBD.map(([k]) => relOf(P, k));
    return R.every(Boolean) ? { P, v: sum(R.map(r => r.score)) / 3, R: { ratio: sum(R.map(r => r.kg)) / P.bw, kg: sum(R.map(r => r.kg)), sex: R[0].sex } } : { P, v: null };
  }).filter(x => x.v);
  if (totals.length >= 2) {
    totals.sort((a, b) => b.v - a.v);
    h += `<div class="card rank"><div class="rank-title">🏆 Total Squat + Couché + Soulevé</div>
      ${totals.map((x, i) => `<div class="rank-row${x.P.me ? ' me' : ''}"><span>${medals[i] || i + 1}</span>${avatar(x.P)}<span class="rank-name">${esc(x.P.name)}</span><b>${relMode ? relHtml(x.R) : fmtV(x.v)}</b></div>`).join('')}</div>`;
  }
  if (!keys.length) return h + `<div class="card muted">Pas encore d'exercice en commun.</div>`;
  keys.forEach(k => {
    const rows = ps.map(P => ({ P, v: val(P, k), p: pProg(P, k) })).filter(x => x.v);
    if (rows.length < 2) return;
    rows.sort((a, b) => b.v - a.v);
    h += `<div class="card rank" data-action="rank-ex" data-k="${esc(k)}">
      <div class="rank-title">${esc(pName(ps.find(P => P.ex[k]), k))} <span class="muted" style="font-weight:400">· 1RM estimé</span></div>
      ${rows.map((x, i) => `<div class="rank-row${x.P.me ? ' me' : ''}"><span>${medals[i] || i + 1}</span>${avatar(x.P)}<span class="rank-name">${esc(x.P.name)}</span>
        ${x.p != null ? `<span class="${x.p >= 0 ? 'down' : 'up'}" style="font-size:12px">${fmtPct(x.p)}</span>` : ''}<b>${relMode ? relHtml(relOf(x.P, k)) : fmtV(x.v)}</b></div>`).join('')}
    </div>`;
  });
  return h;
}

function viewCompare(f) {
  const me = buildProfile();
  const A = pStats(me), B = pStats(f);
  const common = Object.keys(me.ex).filter(k => f.ex[k] && pNow(me, k) > 0 && pNow(f, k) > 0)
    .sort((a, b) => (pHist(me, b).length + pHist(f, b).length) - (pHist(me, a).length + pHist(f, a).length));
  const sel = ui.cmpEx && common.includes(ui.cmpEx) ? ui.cmpEx : common[0];
  const tA = pTotal(me), tB = pTotal(f);
  const row = (label, a, b, fmtV = v => fmt(v), withCrown = true) => {
    const both = withCrown && a != null && b != null;
    return `<div class="vs-row"><span class="vs-a">${a != null ? fmtV(a) : '–'}${both ? crown(a, b) : ''}</span>
      <span class="vs-l">${label}</span>
      <span class="vs-b">${both ? crown(b, a) : ''}${b != null ? fmtV(b) : '–'}</span></div>`;
  };
  const gA = GOALS[me.goal] || GOALS.mixte, gB = GOALS[f.goal] || GOALS.mixte;

  let h = `<button class="back" data-action="close-friend">‹ Amis</button>
    <div class="vs-head vs-art" style="background-image:url(img/duo-dos.jpg)">
      <div>${avatar(me)}<b>${esc(me.name)}</b></div><div class="vs">VS</div><div>${avatar(f)}<b>${esc(f.name)}</b></div>
    </div>
    <p class="muted" style="text-align:center;margin-top:-6px">Données de ${esc(f.name)} mises à jour ${daysAgo(f.at)}</p>
    <div class="card">
      ${row('Séances (30 j)', A.n, B.n)}
      ${row('Volume (30 j)', A.vol, B.vol, fmtK)}
      ${row('Records (30 j)', A.prs, B.prs)}
      ${tA || tB ? row('Total S+C+S', tA || null, tB || null, v => `${fmt(round(v, 0.5))} kg`) : ''}
      ${tA && tB && me.bw && f.bw ? row('Total ÷ poids', tA / me.bw, tB / f.bw, v => `${fmt(Math.round(v * 100) / 100)}×`) : ''}
      ${row('Poids de corps', me.bw, f.bw, v => `${fmt1(v)} kg`, false)}
      <div class="vs-row"><span class="vs-a">${gA.icon} ${gA.label}</span><span class="vs-l">Objectif</span><span class="vs-b">${gB.icon} ${gB.label}</span></div>
    </div>`;

  h += `<span class="label">Volume par semaine (tonnes)</span><div class="card">${chart({
    series: [
      { label: me.name, pts: weeklyVolumeSeries(me), color: COLORS[0] },
      { label: f.name, pts: weeklyVolumeSeries(f), color: COLORS[1] }],
    aria: 'Volume hebdomadaire', yFmt: v => fmt(Math.round(v * 10) / 10), height: 150,
  })}</div>`;

  if (!common.length) return h + `<div class="card muted">Aucun exercice en commun pour l'instant. Utilisez les mêmes noms d'exercices pour pouvoir vous comparer.</div>`;

  h += `<span class="label">Courbe 1RM estimé · ${esc(pName(me, sel))}</span>
    <div class="card">${chart({
      series: [
        { label: me.name, pts: pHist(me, sel).map(x => ({ x: x[0], y: x[1] })), color: COLORS[0] },
        { label: f.name, pts: pHist(f, sel).map(x => ({ x: x[0], y: x[1] })), color: COLORS[1] }],
      aria: 'Comparaison 1RM',
    }) || '<p class="muted">Pas assez de données.</p>'}</div>
    <span class="label">Exercices en commun · touche pour la courbe</span>
    <div class="card cmp-table">
      <div class="cmp-row cmp-h"><span></span><span>${esc(me.name)}</span><span>${esc(f.name)}</span></div>
      ${common.map(k => {
        const a = pNow(me, k), b = pNow(f, k), pa = pProg(me, k), pb = pProg(f, k);
        return `<button class="cmp-row${k === sel ? ' sel' : ''}" data-action="cmp-ex" data-k="${esc(k)}">
          <span class="cmp-name">${esc(pName(me, k))}</span>
          <span><b>${fmt(round(a, 0.5))}</b>${crown(a, b)}${pa != null ? `<small class="${pa >= 0 ? 'down' : 'up'}">${fmtPct(pa)}</small>` : ''}${me.bw ? `<small class="muted">${fmt(Math.round(a / me.bw * 100) / 100)}×</small>` : ''}</span>
          <span><b>${fmt(round(b, 0.5))}</b>${crown(b, a)}${pb != null ? `<small class="${pb >= 0 ? 'down' : 'up'}">${fmtPct(pb)}</small>` : ''}${f.bw ? `<small class="muted">${fmt(Math.round(b / f.bw * 100) / 100)}×</small>` : ''}</span>
        </button>`;
      }).join('')}
      <p class="muted" style="font-size:13px;margin:8px 0 0">1RM estimé actuel · progression sur 90 jours · force relative (× poids de corps)</p>
    </div>
    ${friendProgramsHtml(f)}
    <button class="btn ghost danger" data-action="del-friend" data-id="${esc(f.id)}">Retirer ${esc(f.name)}</button>`;
  return h;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  async 'share-profile'() {
    if (!state.profile.name) { toast('Choisis d\'abord un pseudo'); $('[data-profile=name]')?.focus(); return; }
    const code = await encodeProfile(buildProfile());
    const text = `💪 Mes progrès Gym Tracker (${state.profile.name})\nOuvre l'app → Amis → colle ce message :\n\n${code}`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('Copié ! Colle-le dans un message 📋'); }
    catch (e) { await askPrompt('Copie ce texte et envoie-le à ton ami :', text); }
  },
  async invite() {
    const url = location.href.split('#')[0];
    const text = `Viens t'entraîner avec moi sur Gym Tracker 💪\n${url}\n\nSur iPhone : ouvre le lien dans Safari → Partager → « Sur l'écran d'accueil ».`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Lien copié 📋'); } catch (e) { await askPrompt('Envoie ce lien :', url); }
  },
  async 'paste-code'() {
    try { $('#friend-code').value = await navigator.clipboard.readText(); }
    catch (e) { toast('Appui long dans la case → Coller'); $('#friend-code').focus(); }
  },
  async 'add-friend'() {
    try {
      const P = await decodeProfile($('#friend-code').value);
      if (P.id === state.profile.id) { toast("C'est ton propre code 😄"); return; }
      const i = state.friends.findIndex(f => f.id === P.id);
      if (i >= 0) state.friends[i] = P; else state.friends.push(P);
      save(); ui.friend = P.id; render(); window.scrollTo(0, 0);
      toast(i >= 0 ? `${P.name} mis à jour ✅` : `${P.name} ajouté 🤝`);
    } catch (e) { toast(e.message || 'Code invalide', 3000); }
  },
  'open-friend'(d) { ui.friend = d.id; ui.cmpEx = null; render(); window.scrollTo(0, 0); },
  'close-friend'() { ui.friend = null; render(); window.scrollTo(0, 0); },
  'cmp-ex'(d) { ui.cmpEx = d.k; render(); },
  async 'del-friend'(d) {
    const f = state.friends.find(x => x.id === d.id);
    if (!f || !await askConfirm(`Retirer ${f.name} de tes amis ?`)) return;
    state.friends = state.friends.filter(x => x.id !== d.id); ui.friend = null; save(); render();
  },
  'rank-mode'(d) { ui.rankRel = d.rel === '1'; render(); },
  'rank-ex'(d) { openExercise(pName(people().find(P => P.ex[d.k]), d.k)); },
  'pick-emoji'() { ui.emojiPick = !ui.emojiPick; render(); },
  'set-emoji'(d) { state.profile.emoji = d.e; state.profile.avatar = null; ui.emojiPick = false; save(); render(); if (typeof pushProfile === 'function') pushProfile(); },
  'set-avatar'(d) { state.profile.avatar = d.a; ui.emojiPick = false; save(); haptic(); render(); if (typeof pushProfile === 'function') pushProfile(); },
  async 'set-goal'(d) {
    if (d.g === goalKey()) return;
    const before = { goal: state.profile.goal, volume: state.settings.volume };
    state.profile.goal = d.g; save();
    if (state.programs.length && await askConfirm(`Objectif ${GOALS[d.g].label} ${GOALS[d.g].icon}\n\nAdapter les séries, reps et temps de repos de tes programmes à cet objectif ?`)) {
      snapshotPrograms(`objectif ${GOALS[d.g].label}`, before);
      applyGoalToPrograms(); toastUndo('Programmes adaptés', () => restorePrograms(), 7000);
    }
    render();
  },
});

VIEWS.amis = viewAmis;
