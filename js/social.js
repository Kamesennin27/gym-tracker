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
    v: 1, id: state.profile.id, name: state.profile.name || 'Moi', emoji: state.profile.emoji || '💪', av: state.profile.avatar || null, fr: myFr(), bn: typeof myBanner === 'function' ? myBanner() : null, ver: APP_VERSION, wg: state.settings.weeklyGoal || 4, sx: state.profile.sex === 'F' ? 'F' : 'H', ct: typeof myContestsForProfile === 'function' ? myContestsForProfile() : [], nx: typeof myPlanForProfile === 'function' ? myPlanForProfile() : [], pg: typeof myProgramsForProfile === 'function' ? myProgramsForProfile() : [],
    goal: goalKey(), at: Date.now(), bw, ex, td: typeof myTotal === 'function' ? myTotal() : undefined,
    s: recent.map(s => { const K = typeof sessionKcal === 'function' ? sessionKcal(s) : null; return [dayN(isoOf(s.start)), Math.round(sessionVolume(s)), sessionSets(s), sessionPRs(s), s.name, K ? K.total : 0, K ? K.c.min : 0]; }),
    w: [...wk.entries()].sort((a, b) => a[0] - b[0]).map(([k, xs]) => [k, r1(sum(xs) / xs.length)]),
    pa: typeof pkPublish === 'function' ? pkPublish() : undefined,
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
  return { n: ss.length, vol: sum(ss.map(x => x[1])), sets: sum(ss.map(x => x[2])), prs: sum(ss.map(x => x[3] || 0)), kcal: sum(ss.map(x => x[5] || 0)), cmin: sum(ss.map(x => x[6] || 0)), hasK: ss.some(x => x[5] != null) };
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
  const a = im ? `<span class="avatar img ${cls}">${im}</span>` : `<span class="avatar ${cls}">${esc((P && P.emoji) || '💪')}</span>`;
  // cadre de profil débloqué dans l'inventaire (visible par les amis)
  const fr = P && P.fr && typeof INV_FRAMES !== 'undefined' && INV_FRAMES[P.fr];
  const ps = fr && typeof XF_PS !== 'undefined' && XF_PS[P.fr];
  return fr && !/\bxs\b/.test(cls) ? `<span class="av-fr fr-${P.fr}${ps ? ' fr-img' : ''} ${cls}"${ps ? ` style="${ps}"` : ''}>${a}<i class="av-frame" aria-hidden="true">${fr}</i></span>` : a;
}
const myFr = () => (state.settings.deco && state.settings.deco.profil) || null;
/** Petite pile d'avatars (« +N » au-delà de max) : sert à regrouper les « pas encore » en une ligne. */
function avPile(Ps, max = 4) {
  const shown = Ps.slice(0, Ps.length > max ? max - 1 : max), more = Ps.length - shown.length;
  return `<span class="av-pile" aria-hidden="true">${shown.map((P, i) => `<span class="ap" style="z-index:${9 - i}">${avatar(P, 'xs')}</span>`).join('')}${more > 0 ? `<i>+${more}</i>` : ''}</span>`;
}
/** « Toi, Lucas et Mehdi » / « Lucas, Mehdi, Sarah et 5 autres » (prénoms échappés, en début de ligne). */
function whoNames(Ps, max = 3) {
  const n = Ps.map((P, i) => (P.me ? (i ? 'toi' : 'Toi') : esc(P.name)));
  if (n.length > max) return `${n.slice(0, max).join(', ')} et ${plural(n.length - max, 'autre')}`;
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} et ${n[n.length - 1]}` : n.join('');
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
  if (ui.amisView === 'pacte' && typeof viewPacte === 'function') return viewPacte();
  if (ui.amisView === 'pacte-new' && typeof viewPacteNew === 'function') return viewPacteNew();
  if (ui.peek) return viewCompare(ui.peek.P, ui.peek.code);
  if (ui.friend) {
    const f = state.friends.find(x => x.id === ui.friend);
    if (f) return viewCompare(f);
    ui.friend = null;
  }
  const has = state.friends.length > 0;
  let h = squadHero() + amisSetup(!has || ui.amisSetup || ui.emojiPick);
  if (has) {
    h += liveCard() + friendsRail();
    if (typeof ntAmisCard === 'function') h += ntAmisCard();
    if (typeof pkSection === 'function') h += pkSection();
    h += teamCard() + planGridCard() + contestsSection() + socialFeedHtml();
    h += viewRankings();
  } else {
    h += `<div class="card art-card friends-empty">${art('duo-banc')}<p>Ajoute un ami pour comparer vos records, vos courbes et vos classements 🏆</p></div>`;
  }
  return h;
}

/** Vrai si la personne s'est entraînée ces 2 derniers jours. */
const pActive = P => (P.s || []).some(x => x[0] >= today() - 1);
/** En-tête : la team en un coup d'œil (avatars, semaine en cours). */
function squadHero() {
  const ps = people(), has = ps.length > 1, w0 = dayN(mondayOf(todayISO()));
  const wk = ps.map(P => (P.s || []).filter(x => x[0] >= w0));
  const n = sum(wk.map(a => a.length)), vol = sum(wk.map(a => sum(a.map(x => x[1] || 0))));
  const prs = sum(wk.map(a => sum(a.map(x => x[3] || 0))));
  const today0 = ps.filter(P => (P.s || []).some(x => x[0] === today())).length;
  const shown = ps.slice(0, 5), more = ps.length - shown.length;
  return `<div class="squad">
    <div class="squad-bg" style="background-image:url(img/duo-bras-croises.jpg)"></div>
    <div class="squad-in">
      <div class="squad-avs">${shown.map((P, i) => `<span class="sq-av${pActive(P) ? ' live' : ''}" style="z-index:${9 - i}">${avatar(P)}</span>`).join('')}${more > 0 ? `<span class="sq-av sq-more">+${more}</span>` : ''}</div>
      <div class="squad-t">${has ? `Ta team <span>· ${ps.length}</span>` : 'Entraînez-vous ensemble'}</div>
      <div class="squad-sub">${has ? (n ? `Cette semaine : <b>${plural(n, 'séance')}</b> · <b>${fmtK(vol)}</b>${prs ? ` · <b>${plural(prs, 'record')}</b> 🏆` : ''}` : 'Personne ne s\'est encore entraîné cette semaine. Lance le mouvement 💪')
        : 'Records, défis et classements entre potes'}</div>
      ${liveFriends().length ? `<div class="squad-live insess"><i></i>${liveFriends().map(f => esc(f.name)).join(', ')} ${liveFriends().length > 1 ? 's\'entraînent' : 's\'entraîne'} en ce moment</div>` : ''}
      ${today0 ? `<div class="squad-live"><i></i>${today0 === 1 ? '1 personne s\'est entraînée' : `${today0} personnes se sont entraînées`} aujourd'hui</div>` : ''}
      <div class="squad-btns">
        <button class="btn small primary" data-action="amis-setup" data-open="1">＋ Ajouter un ami</button>
        <button class="btn small" data-action="amis-setup">${avatar(ps[0], 'xs')} Mon profil</button>
        ${has && syncOn() ? `<button class="btn small" data-action="sync-now" aria-label="Actualiser">${ic('sync')}</button>` : ''}
      </div>
    </div>
  </div>`;
}
/** Profil, synchro et ajout d'amis, regroupés et repliables. */
function amisSetup(open) {
  const st = pStats(buildProfile());
  return `<div class="card amis-setup${open ? ' open' : ''}" id="amis-setup">
    <button class="as-head${typeof myBanner === 'function' && myBanner() ? ' has-bn' : ''}" data-action="amis-setup" aria-expanded="${open}">${typeof myBanner === 'function' ? bnHtml(myBanner()) : ''}
      ${avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: myFr() })}
      <span><b>${esc(state.profile.name || 'Mon profil')}</b><small>Photo, pseudo, code ami et ajout d'amis</small></span>
      <i class="as-chev">›</i></button>
    ${open ? `<div class="as-body">
      <div class="prof-row">
        <button class="av-edit${ui.emojiPick ? ' on' : ''}" data-action="pick-emoji" aria-label="Changer ma photo de profil"><span class="avatar big${state.profile.avatar ? ' img' : ''}">${avatarImg(state.profile.avatar) || esc(state.profile.emoji)}</span><i class="av-pen">${ic(ui.emojiPick ? 'tick' : 'pencil')}</i><small>${ui.emojiPick ? 'Fermer' : 'Changer'}</small></button>
        <div style="flex:1;min-width:0">
          <input class="txt" data-profile="name" value="${esc(state.profile.name)}" placeholder="Ton pseudo" maxlength="24">
          <div class="muted" style="margin-top:4px">${GOALS[goalKey()].icon} ${GOALS[goalKey()].label} · ${plural(st.n, 'séance')} sur 30 j</div>
        </div>
      </div>
      ${ui.emojiPick ? `<div class="av-pick-t">Choisis ta photo de profil</div><div class="av-grid">${AVATARS.map(id => `<button class="${state.profile.avatar === id ? 'on' : ''}" data-action="set-avatar" data-a="${id}">${avatarImg(id)}</button>`).join('')}</div>
        <div class="muted" style="font-size:12px;margin:10px 0 4px">ou un emoji</div>
        <div class="emoji-grid">${EMOJIS.map(e => `<button class="${!state.profile.avatar && state.profile.emoji === e ? 'on' : ''}" data-action="set-emoji" data-e="${e}">${e}</button>`).join('')}</div>` : ''}
      ${typeof bannerPicker === 'function' ? `<div class="prof-style">
        <button class="ps-btn${ui.bnPick ? ' on' : ''}" data-action="pick-banner"><span class="ps-bn">${bnHtml(myBanner()) || '<i>Aucune</i>'}</span><span><b>Bannière</b><small>${ui.bnPick ? 'Fermer' : 'Changer'}</small></span></button>
        <button class="ps-btn" data-action="inv-open" data-f="profil"><span class="ps-fr">${avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: myFr() })}</span><span><b>Cadre</b><small>${myFr() && typeof invItem === 'function' && invItem(myFr()) ? esc(invItem(myFr()).name) : 'Choisir'}</small></span></button>
      </div>${ui.bnPick ? bannerPicker() : ''}` : ''}
      ${syncCard()}
      <details class="manual-add"${syncOn() ? '' : ' open'}><summary>📨 Ajouter un ami avec un message ${helpLink('amis')}</summary>
      <div style="margin-top:10px">
        <p class="muted" style="margin-top:0">Ton ami touche « Envoyer mes progrès » et t'envoie le message. Copie-le en entier et colle-le ici. Refais-le quand tu veux pour mettre ses données à jour.</p>
        <textarea id="friend-code" class="txt" rows="3" placeholder="Colle ici le message de ton ami (GT1.…)"></textarea>
        <div class="row">
          <button class="btn small" data-action="paste-code">📋 Coller</button>
          <button class="btn small primary" data-action="add-friend" style="flex:1">Ajouter</button>
        </div>
      </div></details>
      <div class="row">
        <button class="btn small" data-action="share-profile" style="flex:1">📤 Envoyer mes progrès</button>
        <button class="btn small" data-action="invite" style="flex:1">📲 Inviter</button>
      </div>
    </div>` : ''}
  </div>`;
}
/** Petite courbe du volume par semaine. */
function sparkline(P, weeks = 8) {
  const v = weeklyVolumeSeries(P, weeks).map(x => x.y), mx = Math.max(...v, 0.001), W = 100, H = 26;
  const pts = v.map((y, i) => [(i * W / (v.length - 1)).toFixed(1), (H - 2 - (y / mx) * (H - 4)).toFixed(1)]);
  const line = pts.map(p => p.join(',')).join(' ');
  return `<svg class="mspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="0,${H} ${line} ${W},${H}" /><polyline points="${line}" /></svg>`;
}
/** « En séance maintenant » : bulles façon stories, l'anneau se remplit avec les séries faites. */
const lvMin = L => Math.max(1, Math.round((Date.now() - L.t) / 6e4));
const lvDur = L => { const m = lvMin(L); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const lvShort = n => { const w = String(n || 'Séance').split(/[\s\/·,-]+/).filter(Boolean)[0] || 'Séance'; return w.length > 9 ? w.slice(0, 8) + '.' : w; };
function lvRing(f, size = 66) {
  const L = f.lv, r = size / 2 - 3, c = 2 * Math.PI * r, frac = L.tot ? Math.min(1, L.d / L.tot) : 0;
  return `<span class="lv-ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="lv-bg" cx="${size / 2}" cy="${size / 2}" r="${r}"/>
      <circle class="lv-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${(c * frac).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <span class="lv-in">${avatar(f)}</span><i class="lv-pulse"></i></span>`;
}
/** Détail d'un ami en séance (sous les bulles, ou en haut de sa fiche). */
function liveRow(f, solo) {
  const L = f.lv, rx = typeof reactBar === 'function' ? reactBar(reactCode(f), today(), L.n) : '';
  return `<div class="${solo ? 'card ' : ''}lv-det">
    <div class="lv-t">${solo ? lvRing(f, 46) : ''}<div><b>${solo ? 'En séance' : esc(f.name)} <span class="lv-dot"><i></i>en direct</span></b>
      <small>${esc(L.n)} · depuis ${lvDur(L)}${L.tot ? ` · ${L.d}/${L.tot} séries` : ''}</small></div></div>
    ${L.x ? `<div class="lv-x">${ic('dumbbell')} En ce moment : <b>${esc(L.x)}</b></div>` : ''}
    <div class="lv-acts">${rx ? `<div class="lv-rx">${rx}</div>` : ''}${solo ? '' : `<button class="btn small ghost" data-action="open-friend" data-id="${esc(f.id)}">Sa fiche ›</button>`}</div>
  </div>`;
}
function liveCard() {
  const L = liveFriends();
  if (!L.length) return '';
  const open = L.find(f => f.id === ui.lvOpen);
  return `<span class="label">En séance maintenant</span>
    <div class="lv-bubbles">${L.map(f => `<button class="lv-b${open && open.id === f.id ? ' on' : ''}" data-action="lv-open" data-id="${esc(f.id)}" aria-expanded="${!!(open && open.id === f.id)}" aria-label="${esc(f.name)} en séance : ${esc(f.lv.n)}, ${f.lv.d} séries sur ${f.lv.tot}">
      ${lvRing(f)}<b>${esc(f.name)}</b><small>${esc(lvShort(f.lv.n))} · ${lvDur(f.lv)}</small></button>`).join('')}</div>
    ${open ? `<div class="card lv-card">${liveRow(open)}</div>` : ''}`;
}
/** Carrousel des amis : une carte joueur chacun. */
function friendsRail() {
  const cards = state.friends.map(f => {
    const fs = pStats(f), g = GOALS[f.goal] || GOALS.mixte, last = (f.s || []).reduce((m, x) => Math.max(m, x[0]), 0);
    const nx = nextLine(f).replace(/<[^>]+>/g, '').replace(/^\s*Prochaine : /, '').trim();
    const L = isLive(f);
    return `<button class="fr-card${pActive(f) ? ' live' : ''}${L ? ' insess' : ''}${typeof bnId === 'function' && bnId(f.bn) ? ' has-bn' : ''}" data-action="open-friend" data-id="${esc(f.id)}">
      ${L ? `<span class="fr-insess"><i></i>en séance</span>` : ''}${typeof bnHtml === 'function' ? bnHtml(f.bn, 'fr-bn') : ''}
      <div class="fr-top">${avatar(f, 'big')}${streakChip(f)}</div>
      <b class="fr-name">${esc(f.name)}</b>
      <span class="fr-goal">${g.icon} ${g.label}</span>
      <div class="fr-stats"><span><b>${fs.n}</b>séances</span><span><b>${fs.prs}</b>records</span><span><b>${fmtK(fs.vol).replace(/\s?t$/, '')}</b>${/t$/.test(fmtK(fs.vol)) ? 'tonnes' : 'kg'}</span></div>
      ${sparkline(f)}
      <span class="fr-foot">${pActive(f) ? '<span class="fr-live" title="Entraîné ces 2 derniers jours"><i></i>Actif</span>' : ''}${last ? `Dernière séance ${daysAgoN(last)}` : 'Pas encore de séance'}${nx ? `<br>📅 ${esc(nx)}` : ''}</span>
      ${f.syncCode ? '<span class="fr-sync" title="Synchro auto">🔄</span>' : !DEMO && syncOn() ? '<span class="fr-old">non relié</span>' : ''}${verOlder(f.ver, '0.31.0') ? '<span class="fr-old">app pas à jour</span>' : ''}
    </button>`;
  }).join('');
  return `<div class="friends-head"><span class="label">Mes amis · ${state.friends.length}</span><span class="muted" style="font-size:12px">30 derniers jours</span></div>
    <div class="fr-rail">${cards}<button class="fr-card fr-add" data-action="amis-setup" data-open="1"><span>＋</span><b>Ajouter</b><small>un ami</small></button></div>`;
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
  const badge = i => `<span class="rk rk${i + 1}">${i + 1}</span>`;

  let h = `<span class="label">Classements ${helpLink('amis')}</span>
    <p class="muted rank-intro">Pour chaque exercice que vous faites à plusieurs : qui soulève le plus lourd. On compare le <b>max estimé sur 1 répétition</b>, calculé à partir de vos meilleures séries récentes (ex. 60 kg × 10 ≈ 80 kg sur 1 rép). Le % vert, c'est la progression sur 3 mois.</p>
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
    const top = totals.slice(0, 3), order = top.length === 2 ? [1, 0] : [1, 0, 2];
    h += `<div class="card podium-card"><div class="rank-title">🏆 Total Squat + Couché + Soulevé</div>
      <div class="podium">${order.map(i => { const x = top[i]; return `<div class="pod p${i + 1}${x.P.me ? ' me' : ''}">
        ${i === 0 ? '<span class="pod-crown">👑</span>' : ''}${avatar(x.P, 'big')}<b class="pod-name">${esc(x.P.me ? 'Toi' : x.P.name)}</b>
        <span class="pod-val">${relMode ? relHtml(x.R) : fmtV(x.v)}</span><div class="pod-step">${i + 1}</div></div>`; }).join('')}</div>
      ${totals.slice(3).map((x, i) => `<div class="rank-row${x.P.me ? ' me' : ''}">${badge(i + 3)}${avatar(x.P)}<span class="rank-name">${esc(x.P.name)}</span><span></span><b>${relMode ? relHtml(x.R) : fmtV(x.v)}</b></div>`).join('')}</div>`;
  }
  else h += `<p class="muted rank-intro">🏆 Le podium Squat + Couché + Soulevé apparaîtra quand au moins deux d'entre vous auront fait ces trois exercices.</p>`;
  if (!keys.length) return h + `<div class="card muted">Pas encore d'exercice en commun.</div>`;
  const cards = [];
  keys.forEach(k => {
    const rows = ps.map(P => ({ P, v: val(P, k), p: pProg(P, k) })).filter(x => x.v);
    if (rows.length < 2) return;
    rows.sort((a, b) => b.v - a.v);
    const mx = rows[0].v;
    cards.push(`<div class="card rank" data-action="rank-ex" data-k="${esc(k)}">
      <div class="rank-title">${esc(pName(ps.find(P => P.ex[k]), k))} <span class="muted" style="font-weight:400;font-size:13px">· max sur 1 rép. ›</span></div>
      ${rows.map((x, i) => `<div class="rank-row${x.P.me ? ' me' : ''}">${badge(i)}${avatar(x.P)}<span class="rank-name">${esc(x.P.me ? 'Toi' : x.P.name)}<i class="rank-bar" style="width:${(100 * x.v / mx).toFixed(0)}%"></i></span>
        ${x.p != null ? `<span class="${x.p >= 0 ? 'down' : 'up'}" style="font-size:12px">${fmtPct(x.p)}</span>` : '<span></span>'}<b>${relMode ? relHtml(relOf(x.P, k)) : fmtV(x.v)}</b></div>`).join('')}
      ${rows.length < ps.length ? `<div class="rank-miss">Pas encore fait : ${ps.filter(P => !rows.some(x => x.P === P)).map(P => esc(P.me ? 'toi' : P.name)).join(', ')}</div>` : ''}
    </div>`);
  });
  h += cards.slice(0, ui.rankAll ? cards.length : 3).join('');
  if (cards.length > 3) h += `<button class="btn small ghost more-btn" data-action="rank-all">${ui.rankAll ? 'Voir moins' : `Voir les ${cards.length} exercices`}</button>`;
  return h;
}

/** Dernières séances d'un ami, avec les réactions. */
function friendSessions(f) {
  const ss = [...(f.s || [])].sort((a, b) => b[0] - a[0]).slice(0, 4);
  if (!ss.length) return '';
  return `<span class="label">Ses dernières séances</span><div class="card feed tl">${ss.map(x => `<div class="tl-row${x[3] ? ' pr' : ''}">${avatar(f)}<div class="tl-body">
      <div><b>${esc(x[4] || 'Séance')}</b> <span class="muted" style="font-size:13px">· ${daysAgoN(x[0])}</span></div>
      <div class="tl-chips"><span>${plural(x[2], 'série')}</span><span>${fmtK(x[1])}</span>${x[3] ? `<span class="tl-pr">🏆 ${plural(x[3], 'record')}</span>` : ''}</div>
      ${typeof reactBar === 'function' ? reactBar(reactCode(f), x[0], x[4] || 'une séance', x[3]) : ''}</div></div>`).join('')}</div>`;
}
function viewCompare(f, peekCode) {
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

  const addBtn = `<button class="btn" data-action="peek-add">${ic('users')} Ajouter ${esc(f.name)} en ami</button>`;
  let h = `<button class="back" data-action="${peekCode ? 'close-peek' : 'close-friend'}">‹ Amis</button>
    <div class="vs-head vs-art${typeof bnHtml === 'function' && (bnHtml(me.bn) || bnHtml(f.bn)) ? ' has-bn' : ''}" style="background-image:url(img/duo-dos.jpg)">${typeof bnHtml === 'function' ? bnHtml(me.bn, 'vs-a') + bnHtml(f.bn, 'vs-b') : ''}
      <div>${avatar(me)}<b>${esc(me.name)}</b></div><div class="vs">VS</div><div>${avatar(f)}<b>${esc(f.name)}</b></div>
    </div>
    <p class="muted" style="text-align:center;margin-top:-6px">Données de ${esc(f.name)} mises à jour ${daysAgo(f.at)}</p>
    ${isLive(f) ? liveRow(f, true) : ''}
    ${!peekCode && typeof pkFriendRow === 'function' ? pkFriendRow(f) : ''}
    ${!peekCode && !DEMO && !f.syncCode ? `<div class="card peek-card link-card"><p><b>${esc(f.name)} n'est pas relié par la synchro</b> : tu l'as ajouté avec un message, donc tu vois ses données de ce jour-là seulement. Demande-lui son <b>code ami</b> (Amis → Mon profil) pour voir ses séances se mettre à jour toutes seules.</p><button class="btn" data-action="friend-link" data-id="${esc(f.id)}">${ic('sync')} Entrer son code ami</button></div>` : ''}
    ${peekCode ? `<div class="card peek-card"><p>${esc(f.name)} a réagi aux séances de tes amis, mais n'est pas encore dans ta liste.</p>${addBtn}</div>` : ''}
    <div class="card">
      ${row('Séances (30 j)', A.n, B.n)}
      ${row('Volume (30 j)', A.vol, B.vol, fmtK)}
      ${row('Records (30 j)', A.prs, B.prs)}
      ${B.hasK ? row('Calories (30 j)', A.kcal, B.kcal, v => `≈ ${fmt(v)}`) : ''}
      ${B.hasK && (A.cmin || B.cmin) ? row('Cardio (30 j)', A.cmin, B.cmin, v => `${fmt(v)} min`) : ''}
      ${tA || tB ? row('Total S+C+S', tA || null, tB || null, v => `${fmt(round(v, 0.5))} kg`) : ''}
      ${tA && tB && me.bw && f.bw ? row('Total ÷ poids', tA / me.bw, tB / f.bw, v => `${fmt(Math.round(v * 100) / 100)}×`) : ''}
      ${row('Poids de corps', me.bw, f.bw, v => `${fmt1(v)} kg`, false)}
      <div class="vs-row"><span class="vs-a">${gA.icon} ${gA.label}</span><span class="vs-l">Objectif</span><span class="vs-b">${gB.icon} ${gB.label}</span></div>
    </div>`;

  h += friendSessions(f);
  h += `<span class="label">Volume par semaine (tonnes)</span><div class="card">${chart({
    series: [
      { label: me.name, pts: weeklyVolumeSeries(me), color: COLORS[0] },
      { label: f.name, pts: weeklyVolumeSeries(f), color: COLORS[1] }],
    aria: 'Volume hebdomadaire', yFmt: v => fmt(Math.round(v * 10) / 10), height: 150,
  })}</div>`;

  if (!common.length) return h + `<div class="card muted">Aucun exercice en commun pour l'instant. Utilisez les mêmes noms d'exercices pour pouvoir vous comparer.</div>` + (peekCode ? addBtn : '');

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
    ${peekCode ? addBtn : `<button class="btn ghost danger" data-action="del-friend" data-id="${esc(f.id)}">Retirer ${esc(f.name)}</button>`}`;
  return h;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  async 'share-profile'() {
    if (!state.profile.name) { toast('Choisis d\'abord un pseudo'); $('[data-profile=name]')?.focus(); return; }
    // avec la synchro : le code ami voyage dans le message, l'ami est relié automatiquement
    const code = await encodeProfile({ ...buildProfile(), ...(typeof syncOn === 'function' && syncOn() && state.sync.code ? { sc: state.sync.code } : {}) });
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
      // garde la synchro déjà en place (recoller un message ne doit pas couper les mises à jour auto)
      const sc = (typeof cleanCode === 'function' && P.sc && cleanCode(P.sc).length === 10 ? cleanCode(P.sc) : null) || (i >= 0 && state.friends[i].syncCode) || null;
      delete P.sc;
      const F = sc ? { ...P, syncCode: sc } : P;
      if (i >= 0) state.friends[i] = F; else state.friends.push(F);
      save(); ui.friend = P.id; render(); window.scrollTo(0, 0);
      toast(i >= 0 ? `${P.name} mis à jour ✅` : `${P.name} ajouté 🤝`);
      if (sc && !DEMO && typeof syncOn === 'function' && syncOn()) { declareFollow(sc); pullFriends(true).then(ch => ch && render()); }
    } catch (e) { toast(e instanceof AppError ? userMsg(e) : e.message || 'Code invalide', 3000); }
  },
  async 'friend-link'(d) {
    const f = state.friends.find(x => x.id === d.id); if (!f) return;
    if (!syncOn()) { toast('Active d\'abord la synchro (Amis → Mon profil)', 3000); return; }
    const c = await askPrompt(`Code ami de ${f.name} (10 caractères)`, '');
    if (!c) return;
    const code = cleanCode(c);
    if (code.length !== 10) { toast('Code ami invalide (10 caractères)'); return; }
    try {
      const rows = await getProfiles([code]) || [];
      if (!rows.length || !rows[0].data) { toast('Aucune fiche avec ce code', 3000); return; }
      if (rows[0].data.id !== f.id && !await askConfirm(`Ce code est celui de « ${rows[0].data.name} ». Remplacer ${f.name} par cette fiche ?`, { okText: 'Remplacer' })) return;
      const i = state.friends.findIndex(x => x.id === f.id);
      state.friends[i] = { ...rows[0].data, syncCode: code, syncedAt: Date.now() };
      save(); ui.friend = rows[0].data.id; render();
      declareFollow(code);
      toast(`${rows[0].data.name} relié 🔄 ses séances se mettront à jour toutes seules`, 3500);
    } catch (e) { toast(userMsg(e, 'sync'), 3500); }
  },
  'lv-open'(d) { ui.lvOpen = ui.lvOpen === d.id ? null : d.id; haptic(); render(); },
  'open-friend'(d) { ui.friend = d.id; ui.cmpEx = null; render(); window.scrollTo(0, 0); },
  'close-friend'() { ui.friend = null; render(); window.scrollTo(0, 0); },
  'cmp-ex'(d) { ui.cmpEx = d.k; render(); },
  async 'del-friend'(d) {
    const f = state.friends.find(x => x.id === d.id);
    if (!f || !await askConfirm(`Retirer ${f.name} de tes amis ?`)) return;
    // retiré exprès : la synchro ne doit pas le rajouter tout seul à la prochaine ouverture
    if (f.syncCode && state.sync) state.sync.seenFollowers = [...new Set([...(state.sync.seenFollowers || []), f.syncCode])].slice(-200);
    state.friends = state.friends.filter(x => x.id !== d.id); ui.friend = null; save(); render();
  },
  'rank-mode'(d) { ui.rankRel = d.rel === '1'; render(); },
  'rank-ex'(d) { openExercise(pName(people().find(P => P.ex[d.k]), d.k)); },
  'pick-emoji'() { ui.emojiPick = !ui.emojiPick; ui.bnPick = false; render(); },
  'amis-setup'(d) {
    ui.amisSetup = d.open ? true : !ui.amisSetup; if (!ui.amisSetup) ui.emojiPick = false;
    render();
    if (ui.amisSetup) { const el = document.getElementById('amis-setup'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); const i = d.open && document.getElementById('sync-code'); if (i) setTimeout(() => i.focus(), 350); }
  },
  'pg-day'(d) { ui.pgDay = +d.j; haptic(); render(); },
  'rank-all'() { ui.rankAll = !ui.rankAll; render(); },
  'feed-more'() { ui.feedAll = !ui.feedAll; render(); },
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
