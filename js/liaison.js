'use strict';

/* =========================================================
   Synchro en temps réel entre amis (Supabase, sans SDK).
   - Connexion anonyme : chaque téléphone obtient un compte invisible.
   - Ta fiche (résumé de progrès, même format que le code ami) est
     publiée sous un code ami aléatoire ; seuls ceux qui ont le code la lisent.
   - Les fiches des amis sont relues à l'ouverture de l'onglet Amis,
     puis toutes les minutes tant qu'il est affiché.
   ========================================================= */

const syncConfigured = () => !!(SYNC.url && SYNC.key);
const syncOn = () => syncConfigured() && state.sync && state.sync.enabled && state.sync.code;
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newFriendCode() {
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return [...b].map(x => CODE_ALPHA[x % CODE_ALPHA.length]).join('');
}
const fmtCode = c => (c ? `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}` : '');
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ---------- Accès HTTP ---------- */
let authing = null;
// une seule connexion à la fois : deux rafraîchissements simultanés du même jeton peuvent faire perdre le compte
function sbAuth() { return authing || (authing = sbAuth1().finally(() => { authing = null; })); }
async function sbAuth1() {
  state.sync = state.sync || { enabled: false };
  const a = state.sync.auth;
  if (a && a.exp > Date.now() + 60e3) return a.access;
  const headers = { apikey: SYNC.key, 'Content-Type': 'application/json' };
  const call = async (path, body) => { try { return await fetch(`${SYNC.url}${path}`, { method: 'POST', headers, body: JSON.stringify(body) }); } catch (e) { throw netError(e); } };
  let r = null;
  if (a && a.refresh) {
    r = await withRetry(async () => {
      const x = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: a.refresh });
      // panne ou surcharge du serveur : surtout PAS de nouveau compte (on perdrait le code ami) → on réessaie plus tard
      if (x.status >= 500 || x.status === 429) throw new AppError(x.status === 429 ? 'busy' : 'server', `auth ${x.status}`);
      return x;
    });
  }
  // pas de compte, ou jeton refusé pour de bon (révoqué, expiré depuis longtemps) : nouveau compte invisible
  if (!r || !r.ok) {
    r = await call('/auth/v1/signup', { data: {} });
    if (!r.ok) throw new AppError(r.status === 429 ? 'busy' : 'server', `signup ${r.status}`);
  }
  const j = await r.json();
  state.sync.auth = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  save();
  return j.access_token;
}
/** Appel Supabase. Les erreurs sont des AppError (message technique gardé, texte lisible via userMsg).
 *  opts.retry : nouvelle tentative automatique — UNIQUEMENT pour une opération sûre à rejouer (lecture, écriture idempotente). */
async function sb(path, opts = {}) {
  const { retry, ...fo } = opts;
  const once = async () => {
    for (let auth = 0; ; auth++) {
      const token = await sbAuth();
      let r;
      try {
        r = await fetch(`${SYNC.url}${path}`, { ...fo, headers: { apikey: SYNC.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(fo.headers || {}) } });
      } catch (e) { throw netError(e); }
      if (r.ok) { const txt = await r.text(); return txt ? JSON.parse(txt) : null; }
      let j = {};
      try { j = await r.json(); } catch (e) { /* pas de JSON */ }
      const msg = j.message || j.msg || j.error_description || j.error || '';
      // jeton expiré (téléphone resté en veille) : la requête n'a rien fait → nouveau jeton et on la rejoue une fois
      if (r.status === 401 && !auth && state.sync.auth) { state.sync.auth.exp = 0; continue; }
      throw new AppError(errKind(r.status, j.code, msg), `Serveur ${r.status}${msg ? ' : ' + String(msg).slice(0, 120) : ''}`, { status: r.status, code: j.code || null });
    }
  };
  return retry ? withRetry(once) : once();
}
const getProfiles = codes => sb('/rest/v1/rpc/get_profiles', { method: 'POST', body: JSON.stringify({ ids: codes }), retry: true });

/* ---------- Publication / lecture ---------- */
// Un seul envoi à la fois, traitement d'un code perdu compris (sinon un envoi de fond pourrait changer le code
// une deuxième fois pendant qu'on interroge le serveur).
let pushing = null;
function pushProfile(retry = false) {
  if (DEMO || !syncOn() || !navigator.onLine) return Promise.resolve();
  if (pushing) return pushing;
  pushing = pushOnce(retry).finally(() => { pushing = null; });
  return pushing;
}
/** Exécute fn sous le verrou des envois (après celui en cours). */
async function pushLock(fn) {
  while (pushing) await pushing.catch(() => {});
  pushing = Promise.resolve().then(fn).finally(() => { pushing = null; });
  return pushing;
}
async function pushOnce(retry) {
  try {
    const L = liveInfo(), P = L ? { ...buildProfile(), lv: L } : buildProfile();
    await sb('/rest/v1/profiles?on_conflict=id', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, retry: true,   // même fiche réécrite : sans risque
      body: JSON.stringify({ id: state.sync.code, data: P, updated_at: new Date().toISOString() }),
    });
    state.sync.pushedAt = Date.now(); state.sync.error = null; state.sync.pushErr = null; save();
    xferEnsure();
  } catch (e) {
    // la fiche appartient à un ancien compte (restauration, import, nouveau téléphone, connexion perdue) :
    // elle ne peut plus être mise à jour → nouveau code ami, et les amis basculent dessus tout seuls.
    // L'ancien code reste récupérable à la demande de l'utilisateur (transfert d'identité), jamais automatiquement.
    if (!retry && /\b(401|403)\b|row-level|42501|violates/i.test(e.message)) return codeLost();
    state.sync.error = state.sync.pushErr = userMsg(e, 'sync'); save();
  }
}
/* ---------- Identité : secret de transfert ----------
   Un secret aléatoire (256 bits) propre à l'utilisateur, gardé dans ses données et sa sauvegarde cloud (jamais dans
   l'export). Le serveur n'en connaît que l'empreinte. Il permet, sur demande explicite, de récupérer son code ami
   (et ce qui a été publié avec) sur un nouveau téléphone ou après la perte de la connexion. */
const hexOf = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
function newXferSecret() { const b = new Uint8Array(32); crypto.getRandomValues(b); return hexOf(b); }
async function xferHash(s) { return hexOf(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gt-claim:' + s)))); }
let xferOff = false;
/** Le serveur connaît l'empreinte du secret pour le code actuel (une seule fois par code et par secret). */
async function xferEnsure() {
  if (DEMO || xferOff || !syncOn()) return;
  const sy = state.sync;
  if (!sy.xfer || !/^[0-9a-f]{64}$/.test(sy.xfer.s || '')) { sy.xfer = { s: newXferSecret() }; save(); }
  if (sy.xfer.renewAt && Date.now() >= sy.xfer.renewAt) {   // après une récupération : l'ancien téléphone garde le secret,
    try {                                                     // on le révoque dès que le délai de reprise (7 jours) est passé
      const r = await xferRenew();
      if (!r.ok) { if (r.reason === 'cooldown') sy.xfer.renewAt = Date.now() + 36e5; else delete sy.xfer.renewAt; save(); }
    } catch (e) { if (isMissingFn(e)) xferOff = true; }
    return;
  }
  const h = await xferHash(sy.xfer.s), tag = sy.code + ':' + h.slice(0, 16);
  if (sy.xfer.set === tag) return;
  try {
    const r = await sb('/rest/v1/rpc/claim_set', { method: 'POST', retry: true, body: JSON.stringify({ p_code: sy.code, p_hash: h }) });
    if (r && r.ok) { sy.xfer.set = tag; save(); }
  } catch (e) { if (isMissingFn(e)) xferOff = true; }   // serveur pas encore à jour : rien à faire
}
/** Renouvelle le secret (révoque toutes les anciennes copies). L'ancien n'est remplacé que si le serveur accepte. */
async function xferRenew() {
  const s = newXferSecret();
  const r = await sb('/rest/v1/rpc/claim_set', { method: 'POST', body: JSON.stringify({ p_code: state.sync.code, p_hash: await xferHash(s) }) });
  if (!r || !r.ok) return r || { ok: false };
  state.sync.xfer = { s, set: state.sync.code + ':' + (await xferHash(s)).slice(0, 16) }; save();
  if (state.cloud && state.cloud.key) cloudBackup(true);   // la sauvegarde cloud porte désormais le nouveau secret
  return r;
}
let claimHold = false;   // pendant une restauration : on demande d'abord à l'utilisateur, sans changer de code
/** Le code ami n'appartient plus à ce compte : on garde de quoi le récupérer, puis nouveau code (sauf pendant une restauration). */
async function codeLost() {
  const sy = state.sync, old = sy.code;
  if (sy.xfer && sy.xfer.s && !xferOff && !(sy.noClaim || []).includes(old)) {
    sy.claim = { code: old, at: Date.now() };
    try {   // ce compte en était-il le propriétaire ? (un autre téléphone l'a récupéré)
      const st = await sb('/rest/v1/rpc/claim_status', { method: 'POST', body: JSON.stringify({ p_code: old }) });
      if (st && st.moved) sy.claim.moved = { at: Date.parse(st.at) || Date.now(), until: st.revert_until ? Date.parse(st.revert_until) : 0, kind: st.kind };
    } catch (e) { if (isMissingFn(e)) { xferOff = true; sy.claim = null; } }
    save();
  }
  if (claimHold) return 'lost';
  return rekey();
}
const CLAIM_WHY = {
  secret: 'Ce code ami est protégé par un autre secret (il a été renouvelé). Impossible de le récupérer avec ces données.',
  nosecret: 'Ce code ami vient d\'une ancienne version de l\'app : il ne peut pas être récupéré. Tes amis te retrouvent avec ton nouveau code.',
  unknown: 'Ce code ami n\'existe plus sur le serveur.',
  cooldown: 'Ce code ami vient de changer de téléphone. Réessaie après le {d}.',
  locked: 'Récupération bloquée temporairement pour ce code. Réessaie plus tard.',
  busy: 'Trop de tentatives. Réessaie dans une heure.',
};
/** Récupération explicite de l'identité (bouton ou confirmation). Rien n'est effacé, ni ici ni sur le serveur. */
async function claimIdentity() {
  const c = state.sync && state.sync.claim, s = state.sync && state.sync.xfer && state.sync.xfer.s;
  if (!c || !s) return false;
  let r;
  try { r = await sb('/rest/v1/rpc/claim_profile', { method: 'POST', body: JSON.stringify({ p_code: c.code, p_secret: s }) }); }
  catch (e) { toast(isMissingFn(e) ? 'Récupération pas encore disponible sur le serveur.' : userMsg(e, 'sync'), 4000); return false; }
  if (r && r.ok) {
    const was = state.sync.code;
    // récupération normale : l'ancien téléphone peut encore dire « ce n'était pas moi » pendant 7 jours,
    // ensuite le secret est renouvelé ici pour qu'il ne puisse plus jamais reprendre le code
    if (r.kind === 'claim') state.sync.xfer.renewAt = Date.now() + 7 * 864e5 + 6e4;
    await pushLock(async () => {
      state.sync.code = c.code; state.sync.claim = null; state.sync.pushedAt = 0; state.sync.error = state.sync.pushErr = null; save();
      await pushOnce(true);
    });
    if (r.kind === 'revert') {   // « ce n'était pas moi » : le secret a fuité → on le change tout de suite
      try { await xferRenew(); } catch (e) { /* réessayable depuis les options */ }
    }
    if (was !== c.code) state.friends.filter(f => f.syncCode).forEach(f => declareFollow(f.syncCode));
    toast(`✅ Code ami ${fmtCode(c.code)} récupéré : commentaires, réactions et amis sont de retour`, 4500);
    if (ui.tab === 'amis' || ui.tab === 'reglages') render();
    return true;
  }
  const why = (r && r.reason) || 'unknown';
  const until = r && r.until ? fmtDate(new Date(r.until), { day: 'numeric', month: 'long' }) : '';
  if (['secret', 'nosecret', 'unknown'].includes(why)) {   // définitivement impossible : on ne le reproposera plus
    state.sync.noClaim = [...(state.sync.noClaim || []), c.code].slice(-20); state.sync.claim = null; save();
  }
  await askAlert((CLAIM_WHY[why] || CLAIM_WHY.unknown).replace('{d}', until));
  render();
  return false;
}
function claimBox() {
  const c = state.sync && state.sync.claim;
  if (!c || !state.sync.xfer) return '';
  if (c.moved) {
    const canTake = c.moved.until > Date.now();
    return `<div class="cloud-conflict" role="alert"><b>⚠️ Ton ancien code ami a changé de téléphone</b>
      <p class="muted">Le code ${fmtCode(c.code)} a été récupéré sur un autre téléphone le ${vWhen(c.moved.at)}. Ce téléphone a reçu un nouveau code ami ; rien n'a été effacé.</p>
      ${canTake ? `<p class="muted">Ce n'était pas toi ? Tu peux le reprendre jusqu'au ${fmtDate(new Date(c.moved.until), { day: 'numeric', month: 'long' })} ; le secret de transfert sera alors changé.</p>
      <button class="btn small primary" data-action="claim-go" style="width:100%;margin-bottom:8px">Ce n'était pas moi : reprendre mon code</button>` : ''}
      <button class="btn small ghost" data-action="claim-drop" style="width:100%">C'était moi</button></div>`;
  }
  return `<div class="cloud-conflict"><b>🔑 Récupérer ton code ami ?</b>
      <p class="muted">Ton ancien code ${fmtCode(c.code)} peut être rattaché à ce téléphone, avec tes commentaires, réactions et amis. L'autre téléphone ne pourra plus publier sous ce code.</p>
      <button class="btn small primary" data-action="claim-go" style="width:100%;margin-bottom:8px">Récupérer mon code ami</button>
      <button class="btn small ghost" data-action="claim-drop" style="width:100%">Garder mon nouveau code</button></div>`;
}
/** Nouveau code ami. Appelée sous le verrou des envois (codeLost), ou via pushLock. */
async function rekey() {
  const old = state.sync.code;
  state.sync.code = newFriendCode(); state.sync.pushedAt = 0; save();
  await pushOnce(true);
  if (state.sync.pushErr) return;
  state.friends.filter(f => f.syncCode).forEach(f => declareFollow(f.syncCode));   // ils te retrouvent avec le nouveau code
  console.warn('code ami renouvelé', old, '→', state.sync.code);
  toast('🔄 Synchro réparée : ton code ami a changé, tes amis te retrouvent automatiquement', 4000);
  if (ui.tab === 'amis') render();
}

/* ---------- En séance (visible par les amis) ---------- */
/** Séance en cours, publiée dans la fiche : nom, depuis quand, séries faites, exercice en cours. */
function liveInfo() {
  const a = state.active; if (!a || !a.start) return null;
  const done = sum(a.exercises.map(e => e.sets.filter(s => s.done).length)), tot = sum(a.exercises.map(e => e.sets.length));
  const cur = a.exercises.find(e => e.sets.some(s => s.done)) && a.exercises.find(e => e.sets.some(s => !s.done));
  return { t: a.start, n: String(a.name || 'Séance').slice(0, 40), d: done, tot, x: cur ? String(cur.name).slice(0, 40) : null, at: Date.now() };
}
/** Un ami est « en séance » si sa fiche le dit et qu'elle a bougé il y a moins de 25 min (sinon : appli fermée, séance oubliée). */
const isLive = P => !!(P && P.lv && P.lv.at > Date.now() - 25 * 60e3 && P.lv.t > Date.now() - 5 * 3600e3);
const liveFriends = () => state.friends.filter(isLive);
// publication : au début / à la fin d'une séance tout de suite, puis au plus 1 fois par minute, et toutes les 5 min pendant les longs repos
const liveSig = () => { const a = state.active; return a ? `${a.id}:${sum(a.exercises.map(e => e.sets.filter(s => s.done).length))}` : ''; };
let liveSent = liveSig(), liveAt = 0;
setInterval(() => {
  if (DEMO || !syncOn() || document.visibilityState !== 'visible') return;
  const sig = liveSig();
  if (sig === liveSent) { if (sig && Date.now() - liveAt > 5 * 60e3) { liveAt = Date.now(); pushProfile(); } return; }
  const flip = sig.split(':')[0] !== liveSent.split(':')[0];
  if (flip || Date.now() - liveAt > 60e3) { liveSent = sig; liveAt = Date.now(); pushProfile(); }
}, 10000);
// hors de l'onglet Amis : un coup d'œil toutes les minutes pour savoir qui s'entraîne (accueil)
const liveKey = () => liveFriends().map(f => f.id).join(',');
setInterval(() => {
  if (DEMO || !syncOn() || document.visibilityState !== 'visible' || ui.tab === 'amis' || state.active) return;
  const before = liveKey();
  pullFriends().then(() => { if (liveKey() !== before && ui.tab !== 'amis' && !state.active) render(); });
}, 60000);

/* ---------- Amis reliés automatiquement ---------- */
// Ajouté par message, par code, ou nouveau code après une restauration : on retrouve sa fiche synchronisée
// par son identifiant de profil (connu seulement de ceux qui ont reçu sa fiche).
let lastFind = 0, findOff = false;
async function relinkFriends() {
  if (findOff || Date.now() - lastFind < 5 * 60e3) return false;
  lastFind = Date.now();
  const pids = state.friends.map(f => f.id).filter(x => x && String(x).length >= 8).slice(0, 50);
  if (!pids.length) return false;
  let rows;
  try { rows = await sb('/rest/v1/rpc/find_profiles', { method: 'POST', body: JSON.stringify({ pids }), retry: true }) || []; }
  catch (e) { if (/404|PGRST20/.test(e.message)) findOff = true; return false; }
  const seen = new Set(state.sync.seenFollowers || []);
  let ch = false;
  rows.forEach(row => {
    if (!row.data || row.id === state.sync.code) return;
    const i = state.friends.findIndex(f => f.id === row.data.id); if (i < 0) return;
    const f = state.friends[i];
    if (f.syncCode === row.id) return;
    if (f.syncCode && (row.data.at || 0) <= (f.at || 0)) return;   // le code actuel est déjà le plus récent
    state.friends[i] = { ...row.data, syncCode: row.id, syncedAt: Date.now() };
    seen.add(row.id); declareFollow(row.id); ch = true;
    if (!f.syncCode) toast(`🔄 ${row.data.name} relié automatiquement : ses séances se mettent à jour`, 3500);
  });
  if (ch) { state.sync.seenFollowers = [...seen].slice(-200); save(); }
  return ch;
}

async function pullFriends(silent = true) {
  if (DEMO || !syncOn() || !navigator.onLine) return false;
  const added = !!((await pullFollowers()) | (await relinkFriends()));
  const codes = state.friends.filter(f => f.syncCode).map(f => f.syncCode);
  if (!codes.length) return added;
  try {
    const rows = await getProfiles(codes) || [];
    let changed = added;
    rows.forEach(row => {
      const i = state.friends.findIndex(f => f.syncCode === row.id);
      if (i < 0 || !row.data) return;
      const before = state.friends[i].at;
      state.friends[i] = { ...row.data, syncCode: row.id, syncedAt: Date.now() };
      if (row.data.at !== before) changed = true;
    });
    if (await pullReactions()) changed = true;
    if (typeof pullComments === 'function' && await pullComments()) changed = true;
    state.sync.pulledAt = Date.now(); state.sync.error = state.sync.pushErr || null; save();
    if (!silent && changed) toast('Amis mis à jour 🔄');
    return changed;
  } catch (e) { state.sync.error = userMsg(e, 'sync'); save(); return false; }
}

async function addFriendByCode(raw) {
  const code = cleanCode(raw);
  if (code.length !== 10) { toast('Code ami invalide (10 caractères)'); return; }
  if (code === state.sync.code) { toast("C'est ton propre code 😄"); return; }
  try {
    const rows = await getProfiles([code]) || [];
    if (!rows.length || !rows[0].data) { toast('Aucun ami trouvé avec ce code', 3000); return; }
    const P = rows[0].data;
    const i = state.friends.findIndex(f => f.syncCode === code || f.id === P.id);
    const F = { ...P, syncCode: code, syncedAt: Date.now() };
    if (i >= 0) state.friends[i] = F; else state.friends.push(F);
    save(); checkBadges(); ui.friend = P.id; render(); window.scrollTo(0, 0);
    toast(`${P.name} ajouté 🤝 · synchro auto`, 3000);
    declareFollow(code);
  } catch (e) { toast(userMsg(e), 3500); }
}

/** Prévient le serveur qu'on a ajouté cet ami (pour qu'il nous voie aussi). Silencieux si la table n'existe pas. */
async function declareFollow(code) {
  try {
    if (!state.sync.pushedAt) await pushProfile();
    await sb('/rest/v1/follows', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ from_code: state.sync.code, to_code: code }) });
  } catch (e) { /* table absente ou hors ligne : pas grave */ }
}
/** Ajoute automatiquement ceux qui nous ont ajouté. */
async function pullFollowers() {
  let rows;
  try { rows = await sb('/rest/v1/rpc/my_followers', { method: 'POST', body: '{}', retry: true }) || []; } catch (e) { return false; }
  // codes déjà traités une fois (ajoutés, ou retirés exprès) : jamais re-proposés ni re-annoncés
  const seen = new Set(state.sync.seenFollowers || []);
  const known = new Set(state.friends.map(f => f.syncCode).filter(Boolean));
  const fresh = rows.map(r => r.from_code).filter(c => c && c !== state.sync.code && !known.has(c) && !seen.has(c));
  if (!fresh.length) return false;
  const profs = await getProfiles(fresh) || [];
  profs.forEach(row => row.data && seen.add(row.id));
  state.sync.seenFollowers = [...seen].slice(-200);
  let added = 0;
  profs.forEach(row => {
    if (!row.data) return;
    const i = state.friends.findIndex(f => f.id === row.data.id);
    // déjà dans tes amis (même personne, autre code : nouvel appareil, restauration) → pas d'annonce ;
    // on garde le code dont le profil est le plus récent (l'ancien n'est plus mis à jour)
    if (i >= 0) { if (!state.friends[i].syncCode || (row.data.at || 0) > (state.friends[i].at || 0)) state.friends[i] = { ...row.data, syncCode: row.id, syncedAt: Date.now() }; return; }
    state.friends.push({ ...row.data, syncCode: row.id, syncedAt: Date.now() });
    declareFollow(row.id); added++;
    toast(`🤝 ${row.data.name} t'a ajouté : tu vois maintenant ses progrès`, 3500);
  });
  save(); if (added) checkBadges();
  return added > 0;
}

/* ---------- Fil d'activité ---------- */
function activityFeed(limit = 12) {
  const t = today(), items = [];
  state.friends.forEach(f => (f.s || []).forEach(x => {
    if (x[0] > t - 14) items.push({ f, day: x[0], vol: x[1], sets: x[2], prs: x[3] || 0, name: x[4] || 'une séance', kc: x[5] || 0, cm: x[6] || 0 });
  }));
  return items.sort((a, b) => b.day - a.day).slice(0, limit);
}

/* ---------- Vue (insérée dans l'onglet Amis) ---------- */
function syncCard() {
  if (!syncConfigured()) return `<div class="card sync-card"><b>🔄 Synchro en temps réel</b>
    <p class="muted" style="font-size:14px;margin:6px 0 0">Pas encore configurée sur cette version de l'app. En attendant, partagez-vous vos progrès avec « Envoyer mes progrès ».</p></div>`;
  const s = state.sync || {};
  if (!s.enabled) return `<div class="card sync-card">
      <b>🔄 Synchro en temps réel</b>
      <p class="muted" style="font-size:14px;margin:6px 0 10px">Tes amis voient tes progrès se mettre à jour tout seuls, et toi les leurs. Seul un résumé est partagé (pseudo, records, volume, séances), jamais tes photos ni tes mensurations, et uniquement avec ceux qui ont ton code ami.</p>
      <button class="btn primary" data-action="sync-on" style="margin:0">Activer la synchro</button>
    </div>`;
  const ago = s.pushedAt ? daysAgo(s.pushedAt) : 'jamais';
  return `<div class="card sync-card on art-card">${art('duo-proche', 'faint')}
      ${claimBox()}
      <div class="ex-head"><b>🔄 Synchro activée</b><span class="muted" style="font-size:13px">${s.error ? '⚠️ ' + esc(s.error) : 'envoi : ' + ago}</span></div>
      <div class="code-box"><span class="muted" style="font-size:13px">Ton code ami</span><b>${fmtCode(s.code)}</b></div>
      <div class="row">
        <button class="btn small primary" data-action="sync-share" style="flex:1">📤 Envoyer mon code</button>
        <button class="btn small" data-action="sync-now">🔄</button>
      </div>
      <span class="label">Ajouter un ami par son code</span>
      <div class="row" style="margin-top:0"><input id="sync-code" class="txt" placeholder="XXXX-XXXX-XX" autocapitalize="characters" style="flex:1">
        <button class="btn small primary" data-action="sync-add">Ajouter</button></div>
      <details style="margin-top:10px"><summary class="muted" style="font-size:13px">Options</summary>
        ${s.xfer && s.xfer.set ? `<button class="btn small ghost" data-action="xfer-renew" style="margin-top:8px;width:100%">Renouveler le secret de transfert</button>` : ''}
        <button class="btn small ghost danger" data-action="sync-off" style="margin-top:8px;width:100%">Désactiver et effacer mes données du serveur</button></details>
    </div>`;
}

function socialFeedHtml() {
  if (!state.friends.length) return '';
  let h = (typeof cmInboxHtml === 'function' ? cmInboxHtml() : '') + (typeof myReactsHtml === 'function' ? myReactsHtml() : '');
  const feed = activityFeed(20), shown = ui.feedAll ? feed : feed.slice(0, 5);
  if (!feed.length) return h;
  let lastDay = null;
  h += `<span class="label">Activité</span><div class="card feed tl">${shown.map(it => {
    const head = it.day !== lastDay ? `<div class="tl-day">${daysAgoN(it.day)}</div>` : '';
    lastDay = it.day;
    return `${head}<div class="tl-row${it.prs ? ' pr' : ''}">${avatar(it.f)}<div class="tl-body">
      <div><b>${esc(it.f.name)}</b> <span class="muted">a fait</span> <b>${esc(it.name)}</b></div>
      <div class="tl-chips"><span>${plural(it.sets, 'série')}</span>${it.vol ? `<span>${fmtK(it.vol)}</span>` : ''}${it.cm ? `<span class="tl-cd">${ic('heart')} ${it.cm} min</span>` : ''}${it.kc ? `<span class="tl-kc">${ic('flame')} ≈ ${fmt(it.kc)} kcal</span>` : ''}${it.prs ? `<span class="tl-pr">🏆 ${plural(it.prs, 'record')}</span>` : ''}</div>
      ${reactBar(reactCode(it.f), it.day, it.name, it.prs)}</div></div>`;
  }).join('')}
    ${feed.length > 5 ? `<button class="btn small ghost more-btn" data-action="feed-more">${ui.feedAll ? 'Voir moins' : `Voir plus (${feed.length - 5})`}</button>` : ''}</div>`;
  return h;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  async 'sync-on'() {
    if (DEMO) return toast('Désactivé en mode démo');
    state.sync = { ...(state.sync || {}), enabled: true, code: (state.sync && state.sync.code) || newFriendCode() };
    save(); render();
    await pushProfile();
    // les amis déjà reliés par code apprennent qu'on est là (ils nous ajoutent automatiquement)
    if (!state.sync.error) state.friends.filter(f => f.syncCode).forEach(f => declareFollow(f.syncCode));
    render();
    toast(state.sync.error ? '⚠️ ' + state.sync.error : 'Synchro activée ✅ Envoie ton code à tes amis', 3000);
  },
  async 'sync-off'() {
    if (!await askConfirm('Désactiver la synchro et effacer ta fiche du serveur ? Tes amis ne verront plus tes mises à jour.')) return;
    try { await sb(`/rest/v1/profiles?id=eq.${state.sync.code}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch (e) { /* hors ligne : tant pis */ }
    state.sync = { enabled: false, code: null, auth: state.sync.auth };
    save(); render(); toast('Synchro désactivée');
  },
  async 'claim-go'() {
    const c = state.sync && state.sync.claim; if (!c) return;
    const msg = c.moved ? `Reprendre le code ${fmtCode(c.code)} sur ce téléphone ?\n\nL'autre téléphone ne pourra plus publier sous ce code, et le secret de transfert sera changé.`
      : `Récupérer le code ami ${fmtCode(c.code)} sur ce téléphone ?\n\nTes commentaires, réactions et amis suivent. L'autre téléphone (s'il existe encore) recevra un nouveau code.`;
    if (!await askConfirm(msg, { okText: 'Récupérer' })) return;
    await claimIdentity();
  },
  'claim-drop'() { if (state.sync) { state.sync.claim = null; save(); render(); } },
  async 'xfer-renew'() {
    if (!await askConfirm('Renouveler le secret de transfert ?\n\nLes anciennes sauvegardes ne permettront plus de récupérer ton code ami sur un autre téléphone. La sauvegarde cloud reçoit le nouveau secret.', { okText: 'Renouveler' })) return;
    let r;
    try { r = await xferRenew(); } catch (e) { toast(userMsg(e, 'sync'), 3500); return; }
    if (r.ok) { toast('Secret de transfert renouvelé 🔑', 3000); render(); return; }
    const until = r.until ? fmtDate(new Date(r.until), { day: 'numeric', month: 'long' }) : '';
    toast(r.reason === 'cooldown' ? `Possible à partir du ${until} (code récupéré récemment).` : r.reason === 'locked' ? 'Code verrouillé temporairement, réessaie plus tard.' : 'Ce téléphone n\'est pas propriétaire de ce code.', 4000);
  },
  async 'sync-now'() { await pushProfile(); await pullFriends(false); render(); if (!state.sync.error) toast('À jour ✅'); },
  async 'sync-add'() { await addFriendByCode($('#sync-code').value); },
  async 'sync-share'() {
    const url = location.href.split('#')[0];
    const text = `💪 Ajoute-moi sur Gym Tracker !\nMon code ami : ${fmtCode(state.sync.code)}\n\nL'app : ${url}\n(Amis → Synchro → Ajouter un ami par son code)`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Code copié 📋'); } catch (e) { await askPrompt('Envoie ce code :', fmtCode(state.sync.code)); }
  },
});

/* ---------- Automatismes ---------- */
let pullTimer = null;
function syncTick() {
  if (!syncOn()) return;
  if (ui.tab === 'amis') {
    pullFriends().then(ch => { if (ch && ui.tab === 'amis') render(); });
    if (!pullTimer) pullTimer = setInterval(() => {
      if (ui.tab !== 'amis' || document.visibilityState !== 'visible') return;
      pullFriends().then(ch => { if (ch) render(); });
    }, 20000);
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncTick(); else cloudBackup(); pushProfile(); });   // en quittant l'app : profil + sauvegarde cloud
window.addEventListener('online', () => { pushProfile(); syncTick(); });

/* =========================================================
   Sauvegarde cloud (toutes les données, sauf photos)
   Accès par clé de récupération : le serveur ne stocke que son empreinte SHA-256.
   ========================================================= */
const cleanKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtKey = k => (k ? k.match(/.{1,4}/g).join('-') : '');
function newRecoveryKey() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map(x => CODE_ALPHA[x % CODE_ALPHA.length]).join('');
}
async function keyHash(k) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gymtracker:' + cleanKey(k)));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function backupPayload() {
  const s = JSON.parse(JSON.stringify(state));
  if (s.sync) { delete s.sync.auth; delete s.sync.claim; if (s.sync.xfer) s.sync.xfer = { s: s.sync.xfer.s }; }
  if (s.cloud) { delete s.cloud.conflict; delete s.cloud.error; }
  return { v: 1, at: Date.now(), app: APP_VERSION, state: s };
}
/* ---------- Versions ----------
   Chaque sauvegarde porte une révision (rev). Ce téléphone écrit en disant de quelle révision il part :
   si un autre téléphone a sauvegardé entre-temps, le serveur refuse d'écraser (conflit) et garde les deux versions.
   Identifiant d'appareil : propre à cette installation, jamais copié par une sauvegarde ou un import. */
function deviceId() {
  let d = safeGet('gymtracker:device');
  if (!d) { d = 'd-' + uid() + uid(); safeSet('gymtracker:device', d); }
  return d;
}
/** Empreinte du contenu (sans les champs qui bougent tout seuls) : pas d'envoi si rien n'a changé. */
async function backupHash(P) {
  const s = { ...P.state }; delete s.cloud;
  // marqueurs « Quoi de neuf » : écrits au démarrage de chaque nouvelle version, sans intérêt pour la sauvegarde
  if (s.settings) { s.settings = { ...s.settings }; delete s.settings.wnVer; delete s.settings.lastVer; delete s.settings.wnSeen; }
  if (s.sync) { if (s.sync.enabled) s.sync = { enabled: true, code: s.sync.code, x: s.sync.xfer && s.sync.xfer.s }; else delete s.sync; }
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(s)));
  return [...new Uint8Array(d)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
}
const isMissingFn = e => e instanceof AppError && e.kind === 'missing';
let backingUp = null;
async function cloudBackup(force = false, { keepMine = false } = {}) {
  const c = state.cloud;
  if (DEMO || !c || !c.key || !syncConfigured() || !navigator.onLine) return;
  // en attente du choix de l'utilisateur (un conflit d'avant la v1.28.2, sans « other », est revérifié une fois)
  if (c.conflict && c.conflict.other && !keepMine) return;
  if (!force && c.at && Date.now() - c.at < 2 * 60e3) return;
  if (backingUp) return backingUp;
  backingUp = (async () => {
    try {
      const P = backupPayload(), h = await backupHash(P), kh = await keyHash(c.key);
      if (!keepMine && c.hash === h && c.rev) { state.cloud.at = Date.now(); state.cloud.error = null; save(); return; }   // rien de neuf
      let r;
      // écriture idempotente (même empreinte = même résultat) : nouvelle tentative sans risque
      const send = force => sb('/rest/v1/rpc/backup_save', { method: 'POST', retry: true,
        body: JSON.stringify({ key_hash: kh, payload: P, base_rev: c.rev || null, device: deviceId(), p_hash: h, force }) });
      try {
        r = await send(!!keepMine);
        // la version « plus récente » du cloud vient de CE téléphone : une sauvegarde dont la réponse s'est perdue
        // (app fermée ou mise en veille pendant l'envoi). Ce téléphone a tout ce qu'elle contient, et plus :
        // on la remplace (elle reste récupérable en « précédente »), sans rien demander.
        if (r && r.status === 'conflict' && r.device && r.device === deviceId()) r = await send(true);
      } catch (e) {
        if (!isMissingFn(e)) throw e;
        // serveur pas encore mis à jour (SQL 20261221) : ancienne méthode, comme avant
        await sb('/rest/v1/rpc/save_backup', { method: 'POST', body: JSON.stringify({ key_hash: kh, payload: P }) });
        r = { status: 'ok', rev: null };
      }
      if (r && r.status === 'conflict') {
        const first = !state.cloud.conflict;
        state.cloud.conflict = { rev: r.rev, at: Date.parse(r.at) || Date.now(), other: true }; state.cloud.error = null; save();
        if (first) { toast('⚠️ Sauvegarde cloud en pause : ' + ERR_TXT.conflict, 6000); if (ui.tab === 'reglages') render(); }
        return;
      }
      state.cloud.rev = r && r.rev ? r.rev : null; state.cloud.hash = r && r.rev ? h : null;
      const was = state.cloud.conflict;
      state.cloud.at = Date.now(); state.cloud.error = null; state.cloud.conflict = null; save();
      if (was && ui.tab === 'reglages') render();
    } catch (e) { state.cloud.error = userMsg(e, 'backup'); save(); }
    finally { backingUp = null; }
  })();
  return backingUp;
}
/** Lit une version du cloud : 'cur' (dernière), 'prev' (celle d'avant), 'conflict' (mise de côté). */
async function cloudLoad(key, slot = 'cur') {
  const kh = await keyHash(key);
  try {
    const r = await sb('/rest/v1/rpc/backup_load', { method: 'POST', retry: true, body: JSON.stringify({ key_hash: kh, slot }) });
    return r && r.data ? r : null;
  } catch (e) {
    if (!isMissingFn(e) || slot !== 'cur') throw e;
    const rows = await sb('/rest/v1/rpc/load_backup', { method: 'POST', retry: true, body: JSON.stringify({ key_hash: kh }) }) || [];
    return rows.length && rows[0].data ? { data: rows[0].data, at: rows[0].updated_at, rev: null, versions: [] } : null;
  }
}
const vSummary = n => n ? `${plural(n.sessions || 0, 'séance')}, ${plural(n.programs || 0, 'programme')}, ${plural(n.weights || 0, 'pesée')}` : '';
const vWhen = at => { const d = new Date(at); return isNaN(d) ? '—' : fmtDate(d, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); };
async function cloudRestore(rawKey, slot = 'cur') {
  const key = cleanKey(rawKey);
  if (key.length !== 16) { toast('Clé invalide (16 caractères)', 3000); return; }
  let R;
  try { R = await cloudLoad(key, slot); }
  catch (e) { toast(userMsg(e, 'backup'), 3500); return; }
  if (!R || !R.data || !R.data.state) { toast('Aucune sauvegarde avec cette clé', 3500); return; }
  const S = R.data.state, V = (R.versions || []).find(v => v.slot === slot);
  const when = vWhen(V ? V.at : R.at);
  if (!await askConfirm(`Sauvegarde du ${when} :\n${plural((S.sessions || []).length, 'séance')}, ${plural((S.programs || []).length, 'programme')}, ${plural((S.weights || []).length, 'pesée')}.\n\nRemplacer les données de ce téléphone ?`)) return;
  const auth = state.sync && state.sync.auth;
  state = hydrate(S); keepInstallTheme();
  // on repart de la dernière révision du cloud : la prochaine sauvegarde s'appuie dessus (aucun conflit)
  state.cloud = { key, at: Date.now(), rev: R.rev || null, hash: slot === 'cur' && R.rev ? await backupHash({ state }) : null };
  // même téléphone : le code ami est gardé. Nouveau téléphone : le code appartient à l'ancien compte →
  // on PROPOSE de le récupérer (action explicite) ; sinon nouveau code ami, et on prévient ses amis.
  if (state.sync && state.sync.enabled) {
    state.sync = { ...state.sync, auth, pushedAt: null, claim: null };
    if (state.sync.xfer) state.sync.xfer = { s: state.sync.xfer.s };   // à renvoyer au serveur pour ce compte
    save();
    // tant que l'utilisateur n'a pas répondu, aucun envoi de fond ne change le code (un seul changement, à la fin)
    claimHold = true;
    let lost, needKey = false;
    try {
      lost = await pushProfile();
      if (lost === 'lost' || (state.sync.claim && state.sync.claim.code === state.sync.code)) {
        const c = state.sync.claim;
        const ok = c && !c.moved && await askConfirm(`Récupérer aussi ton identité sociale ?\n\nTon code ami ${fmtCode(c.code)}, tes commentaires, réactions et amis seront rattachés à ce téléphone. L'ancien téléphone (s'il existe encore) recevra un nouveau code.`, { okText: 'Récupérer', cancelText: 'Plus tard' });
        needKey = !(ok && await claimIdentity());
      }
    } finally { claimHold = false; }
    if (needKey) await pushLock(rekey);
  } else { state.sync = { ...(state.sync || {}), auth }; save(); }
  ui.cloudVers = null;
  ui.tab = 'seance'; render(); window.scrollTo(0, 0);
  toast('Données restaurées ✅', 3000);
  if (slot !== 'cur') cloudBackup(true);   // la version choisie devient la dernière (l'autre reste en « précédente »)
}

function cloudCard() {
  if (!syncConfigured()) return '';
  const c = state.cloud;
  if (!c || !c.key) return `<span class="label">☁️ Sauvegarde cloud</span><div class="card art-card">${art('rack', 'faint')}
      <p class="muted" style="margin-top:0;font-size:14px">Sauvegarde automatique de toutes tes données (séances, programmes, pesées, mensurations, badges, amis) après chaque séance. Nouveau téléphone ? Tu restaures tout avec ta clé. Les photos restent sur le téléphone.</p>
      <button class="btn primary" data-action="cloud-on" style="margin:0 0 8px">☁️ Activer la sauvegarde cloud</button>
      <button class="btn ghost" data-action="cloud-restore" style="margin:0">Restaurer depuis le cloud</button></div>`;
  const vers = ui.cloudVers;
  const versHtml = vers ? `<div class="cloud-vers">${vers.length ? vers.map(v => `<div class="cv-row">
        <div><b>${v.slot === 'cur' ? 'Dernière sauvegarde' : v.slot === 'prev' ? 'Version précédente' : 'Version mise de côté'}</b>${v.device === deviceId() ? ' <span class="muted">(ce téléphone)</span>' : v.device && v.device !== 'ancienne-app' ? ' <span class="muted">(autre téléphone)</span>' : ''}
          <span class="muted">${vWhen(v.at)} · ${vSummary(v.n)}</span></div>
        <button class="btn small" data-action="cloud-pick" data-slot="${v.slot}">Restaurer</button></div>`).join('') : '<p class="muted">Aucune autre version.</p>'}</div>` : '';
  const conflict = c.conflict ? `<div class="cloud-conflict" role="alert">
      <b>⚠️ Une sauvegarde plus récente existe</b>
      <p class="muted">Un autre téléphone a sauvegardé le ${vWhen(c.conflict.at)}. Pour ne rien perdre, la sauvegarde automatique est en pause et les deux versions sont gardées. Laquelle veux-tu garder ?</p>
      <button class="btn small primary" data-action="cloud-pick" data-slot="cur" style="width:100%;margin-bottom:8px">Prendre celle du cloud (remplace ce téléphone)</button>
      <button class="btn small" data-action="cloud-keep" style="width:100%;margin-bottom:8px">Garder celle de ce téléphone</button>
      <button class="btn small ghost" data-action="cloud-versions" style="width:100%">Voir toutes les versions</button>
    </div>` : '';
  return `<span class="label">☁️ Sauvegarde cloud</span><div class="card cloud-on">
      ${conflict}
      <div class="ex-head"><b>${c.conflict ? '⏸ Sauvegarde en pause' : '✅ Sauvegarde automatique'}</b><span class="muted" style="font-size:13px">${c.error ? '⚠️ ' + esc(c.error) : c.at ? daysAgo(c.at) + ' ' + new Date(c.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'jamais'}</span></div>
      <div class="code-box"><span class="muted" style="font-size:13px">Ta clé de récupération</span>
        <b class="key">${ui.showKey ? fmtKey(c.key) : '••••-••••-••••-' + c.key.slice(12)}</b>
        <span class="muted" style="font-size:12px">À garder précieusement (capture d'écran, Notes…)</span></div>
      <div class="row">
        <button class="btn small" data-action="cloud-show" style="flex:1">${ui.showKey ? 'Masquer' : 'Afficher'} la clé</button>
        <button class="btn small" data-action="cloud-copy">📋 Copier</button>
        ${c.conflict ? '' : '<button class="btn small primary" data-action="cloud-now">Sauvegarder</button>'}
      </div>
      <details style="margin-top:10px"${vers ? ' open' : ''}><summary class="muted" style="font-size:13px">Options</summary>
        <button class="btn small ghost" data-action="cloud-versions" style="margin-top:8px;width:100%">Versions sauvegardées</button>
        ${versHtml}
        <button class="btn small ghost" data-action="cloud-restore" style="margin-top:8px;width:100%">Restaurer une autre sauvegarde (autre clé)</button>
        <button class="btn small ghost danger" data-action="cloud-off" style="margin-top:8px;width:100%">Désactiver la sauvegarde cloud</button></details>
    </div>`;
}

Object.assign(actions, {
  async 'cloud-on'() {
    if (DEMO) return toast('Désactivé en mode démo');
    state.cloud = { key: newRecoveryKey(), at: null };
    ui.showKey = true; save(); render();
    await cloudBackup(true); render();
    await askAlert(`☁️ Sauvegarde cloud activée.\n\nTa clé de récupération :\n${fmtKey(state.cloud.key)}\n\nFais une capture d'écran ou note-la : c'est le seul moyen de retrouver tes données sur un autre téléphone.`);
  },
  'cloud-show'() { ui.showKey = !ui.showKey; render(); },
  async 'cloud-copy'() { try { await navigator.clipboard.writeText(fmtKey(state.cloud.key)); toast('Clé copiée 📋'); } catch (e) { await askPrompt('Ta clé :', fmtKey(state.cloud.key)); } },
  async 'cloud-now'() { await cloudBackup(true); render(); toast(state.cloud.conflict ? '⚠️ ' + ERR_TXT.conflict : state.cloud.error ? '⚠️ ' + state.cloud.error : 'Sauvegardé ☁️', 3500); },
  async 'cloud-versions'() {
    if (!state.cloud || !state.cloud.key) return;
    if (ui.cloudVers) { ui.cloudVers = null; render(); return; }
    try { const R = await cloudLoad(state.cloud.key, 'cur'); ui.cloudVers = R ? (R.versions || []) : []; }
    catch (e) { toast(userMsg(e, 'backup'), 3500); return; }
    render();
  },
  async 'cloud-pick'(d) { if (state.cloud && state.cloud.key) await cloudRestore(state.cloud.key, d.slot || 'cur'); },
  async 'cloud-keep'() {
    if (!await askConfirm('Garder les données de ce téléphone ?\n\nElles deviennent la dernière sauvegarde. La version de l\'autre téléphone reste récupérable dans « Versions sauvegardées ».', { okText: 'Garder ce téléphone' })) return;
    await cloudBackup(true, { keepMine: true }); ui.cloudVers = null; render();
    toast(state.cloud.conflict || state.cloud.error ? '⚠️ ' + (state.cloud.error || ERR_TXT.conflict) : 'Ce téléphone est la référence ✅', 3500);
  },
  async 'cloud-off'() {
    if (!await askConfirm('Désactiver la sauvegarde automatique ? (La dernière copie reste récupérable avec ta clé.)')) return;
    state.cloud = null; save(); render();
  },
  async 'cloud-restore'() {
    if (DEMO) return toast('Désactivé en mode démo');
    const k = await askPrompt('Entre ta clé de récupération (XXXX-XXXX-XXXX-XXXX) :');
    if (k) await cloudRestore(k);
  },
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudBackup(); });
