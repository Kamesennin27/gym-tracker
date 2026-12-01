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
async function sbAuth() {
  state.sync = state.sync || { enabled: false };
  const a = state.sync.auth;
  if (a && a.exp > Date.now() + 60e3) return a.access;
  const headers = { apikey: SYNC.key, 'Content-Type': 'application/json' };
  let r;
  if (a && a.refresh) {
    r = await fetch(`${SYNC.url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers, body: JSON.stringify({ refresh_token: a.refresh }) });
  }
  if (!r || !r.ok) r = await fetch(`${SYNC.url}/auth/v1/signup`, { method: 'POST', headers, body: JSON.stringify({ data: {} }) });
  if (!r.ok) throw new Error('Connexion au serveur impossible');
  const j = await r.json();
  state.sync.auth = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  save();
  return j.access_token;
}
async function sb(path, opts = {}) {
  const token = await sbAuth();
  const r = await fetch(`${SYNC.url}${path}`, {
    ...opts,
    headers: { apikey: SYNC.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  if (!r.ok) {
    let msg = '';
    try { const j = await r.json(); msg = j.message || j.msg || j.error_description || j.error || ''; } catch (e) { /* pas de JSON */ }
    throw new Error(`Serveur ${r.status}${msg ? ' : ' + String(msg).slice(0, 90) : ''}`);
  }
  const txt = await r.text();
  return txt ? JSON.parse(txt) : null;
}
const getProfiles = codes => sb('/rest/v1/rpc/get_profiles', { method: 'POST', body: JSON.stringify({ ids: codes }) });

/* ---------- Publication / lecture ---------- */
let pushing = null;
async function pushProfile() {
  if (!syncOn() || !navigator.onLine) return;
  if (pushing) return pushing;
  pushing = (async () => {
    try {
      const P = buildProfile();
      await sb('/rest/v1/profiles?on_conflict=id', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ id: state.sync.code, data: P, updated_at: new Date().toISOString() }),
      });
      state.sync.pushedAt = Date.now(); state.sync.error = null; save();
    } catch (e) { state.sync.error = e.message; save(); }
    finally { pushing = null; }
  })();
  return pushing;
}

async function pullFriends(silent = true) {
  if (!syncOn() || !navigator.onLine) return false;
  const added = await pullFollowers();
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
    state.sync.pulledAt = Date.now(); state.sync.error = null; save();
    if (!silent && changed) toast('Amis mis à jour 🔄');
    return changed;
  } catch (e) { state.sync.error = e.message; save(); return false; }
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
  } catch (e) { toast(e.message, 3000); }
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
  try { rows = await sb('/rest/v1/rpc/my_followers', { method: 'POST', body: '{}' }) || []; } catch (e) { return false; }
  const known = new Set(state.friends.map(f => f.syncCode).filter(Boolean));
  const fresh = rows.map(r => r.from_code).filter(c => c && c !== state.sync.code && !known.has(c));
  if (!fresh.length) return false;
  const profs = await getProfiles(fresh) || [];
  profs.forEach(row => {
    if (!row.data) return;
    const i = state.friends.findIndex(f => f.id === row.data.id);
    const F = { ...row.data, syncCode: row.id, syncedAt: Date.now() };
    if (i >= 0) state.friends[i] = F; else state.friends.push(F);
    declareFollow(row.id);
    toast(`🤝 ${row.data.name} t'a ajouté : tu vois maintenant ses progrès`, 3500);
  });
  save(); checkBadges();
  return profs.length > 0;
}

/* ---------- Fil d'activité & défi de la semaine ---------- */
function activityFeed(limit = 12) {
  const t = today(), items = [];
  state.friends.forEach(f => (f.s || []).forEach(x => {
    if (x[0] > t - 14) items.push({ f, day: x[0], vol: x[1], sets: x[2], prs: x[3] || 0, name: x[4] || 'une séance' });
  }));
  return items.sort((a, b) => b.day - a.day).slice(0, limit);
}

const CHALLENGES = [
  ['n', '📅 Le plus de séances', v => plural(v, 'séance')],
  ['vol', '🏋️ Le plus gros volume', v => fmtK(v)],
  ['prs', '🏆 Le plus de records', v => plural(v, 'record')],
];
function weeklyChallenge() {
  const mon = dayN(mondayOf(todayISO()));
  const [key, title, fmtV] = CHALLENGES[Math.floor(mon / 7) % CHALLENGES.length];
  const rows = people().map(P => {
    const ss = (P.s || []).filter(x => x[0] >= mon && x[0] < mon + 7);
    const v = key === 'n' ? ss.length : key === 'vol' ? sum(ss.map(x => x[1])) : sum(ss.map(x => x[3] || 0));
    return { P, v };
  }).sort((a, b) => b.v - a.v);
  return { title, fmtV, rows, ends: mon + 6 };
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
        <button class="btn small ghost danger" data-action="sync-off" style="margin-top:8px;width:100%">Désactiver et effacer mes données du serveur</button></details>
    </div>`;
}

function socialFeedHtml() {
  if (!state.friends.length) return '';
  const ch = weeklyChallenge(), medals = ['🥇', '🥈', '🥉'];
  let h = `<span class="label">Défi de la semaine</span>
    <div class="card challenge"><div class="ex-head"><b>${ch.title}</b><span class="muted" style="font-size:13px">fin ${fmtDay(ch.ends, { weekday: 'long' })}</span></div>
      ${ch.rows.map((r, i) => `<div class="rank-row${r.P.me ? ' me' : ''}"><span>${r.v ? medals[i] || i + 1 : '·'}</span>${avatar(r.P)}<span class="rank-name">${esc(r.P.name)}</span><span></span><b>${ch.fmtV(r.v)}</b></div>`).join('')}
    </div>`;
  const feed = activityFeed();
  if (feed.length) h += `<span class="label">Activité</span><div class="card feed">${feed.map(it => `
      <div class="feed-row">${avatar(it.f)}<div><b>${esc(it.f.name)}</b> a fait <b>${esc(it.name)}</b>
        <div class="muted" style="font-size:13px">${plural(it.sets, 'série')} · ${fmtK(it.vol)}${it.prs ? ` · <span style="color:var(--warn)">${plural(it.prs, 'record')} 🏆</span>` : ''} · ${daysAgoN(it.day)}</div></div></div>`).join('')}</div>`;
  return h;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  async 'sync-on'() {
    state.sync = { ...(state.sync || {}), enabled: true, code: (state.sync && state.sync.code) || newFriendCode() };
    save(); render();
    await pushProfile();
    render();
    toast(state.sync.error ? '⚠️ ' + state.sync.error : 'Synchro activée ✅ Envoie ton code à tes amis', 3000);
  },
  async 'sync-off'() {
    if (!await askConfirm('Désactiver la synchro et effacer ta fiche du serveur ? Tes amis ne verront plus tes mises à jour.')) return;
    try { await sb(`/rest/v1/profiles?id=eq.${state.sync.code}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch (e) { /* hors ligne : tant pis */ }
    state.sync = { enabled: false, code: null, auth: state.sync.auth };
    save(); render(); toast('Synchro désactivée');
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
    }, 60000);
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pushProfile(); syncTick(); } });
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
  if (s.sync) delete s.sync.auth;
  return { v: 1, at: Date.now(), app: APP_VERSION, state: s };
}
let backingUp = null;
async function cloudBackup(force = false) {
  const c = state.cloud;
  if (!c || !c.key || !syncConfigured() || !navigator.onLine) return;
  if (!force && c.at && Date.now() - c.at < 2 * 60e3) return;
  if (backingUp) return backingUp;
  backingUp = (async () => {
    try {
      await sb('/rest/v1/rpc/save_backup', { method: 'POST', body: JSON.stringify({ key_hash: await keyHash(c.key), payload: backupPayload() }) });
      state.cloud.at = Date.now(); state.cloud.error = null; save();
    } catch (e) { state.cloud.error = e.message; save(); }
    finally { backingUp = null; }
  })();
  return backingUp;
}
async function cloudRestore(rawKey) {
  const key = cleanKey(rawKey);
  if (key.length !== 16) { toast('Clé invalide (16 caractères)', 3000); return; }
  let rows;
  try { rows = await sb('/rest/v1/rpc/load_backup', { method: 'POST', body: JSON.stringify({ key_hash: await keyHash(key) }) }) || []; }
  catch (e) { toast(e.message, 3500); return; }
  if (!rows.length || !rows[0].data || !rows[0].data.state) { toast('Aucune sauvegarde avec cette clé', 3500); return; }
  const S = rows[0].data.state;
  if (!await askConfirm(`Sauvegarde du ${fmtDate(rows[0].updated_at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} :\n${plural((S.sessions || []).length, 'séance')}, ${plural((S.programs || []).length, 'programme')}, ${plural((S.weights || []).length, 'pesée')}.\n\nRemplacer les données de ce téléphone ?`)) return;
  const auth = state.sync && state.sync.auth;
  state = hydrate(S);
  state.cloud = { key, at: Date.now() };
  // sur un nouveau téléphone, le compte invisible change : nouveau code ami, on prévient ses amis
  if (state.sync && state.sync.enabled) {
    state.sync = { ...state.sync, auth, code: newFriendCode(), pushedAt: null };
    save();
    await pushProfile();
    state.friends.filter(f => f.syncCode).forEach(f => declareFollow(f.syncCode));
  } else { state.sync = { ...(state.sync || {}), auth }; save(); }
  ui.tab = 'seance'; render(); window.scrollTo(0, 0);
  toast('Données restaurées ✅', 3000);
}

function cloudCard() {
  if (!syncConfigured()) return '';
  const c = state.cloud;
  if (!c || !c.key) return `<span class="label">☁️ Sauvegarde cloud</span><div class="card art-card">${art('rack', 'faint')}
      <p class="muted" style="margin-top:0;font-size:14px">Sauvegarde automatique de toutes tes données (séances, programmes, pesées, mensurations, badges, amis) après chaque séance. Nouveau téléphone ? Tu restaures tout avec ta clé. Les photos restent sur le téléphone.</p>
      <button class="btn primary" data-action="cloud-on" style="margin:0 0 8px">☁️ Activer la sauvegarde cloud</button>
      <button class="btn ghost" data-action="cloud-restore" style="margin:0">Restaurer depuis le cloud</button></div>`;
  return `<span class="label">☁️ Sauvegarde cloud</span><div class="card cloud-on">
      <div class="ex-head"><b>✅ Sauvegarde automatique</b><span class="muted" style="font-size:13px">${c.error ? '⚠️ ' + esc(c.error) : c.at ? daysAgo(c.at) + ' ' + new Date(c.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'jamais'}</span></div>
      <div class="code-box"><span class="muted" style="font-size:13px">Ta clé de récupération</span>
        <b class="key">${ui.showKey ? fmtKey(c.key) : '••••-••••-••••-' + c.key.slice(12)}</b>
        <span class="muted" style="font-size:12px">À garder précieusement (capture d'écran, Notes…)</span></div>
      <div class="row">
        <button class="btn small" data-action="cloud-show" style="flex:1">${ui.showKey ? 'Masquer' : 'Afficher'} la clé</button>
        <button class="btn small" data-action="cloud-copy">📋 Copier</button>
        <button class="btn small primary" data-action="cloud-now">Sauvegarder</button>
      </div>
      <details style="margin-top:10px"><summary class="muted" style="font-size:13px">Options</summary>
        <button class="btn small ghost" data-action="cloud-restore" style="margin-top:8px;width:100%">Restaurer une autre sauvegarde</button>
        <button class="btn small ghost danger" data-action="cloud-off" style="margin-top:8px;width:100%">Désactiver la sauvegarde cloud</button></details>
    </div>`;
}

Object.assign(actions, {
  async 'cloud-on'() {
    state.cloud = { key: newRecoveryKey(), at: null };
    ui.showKey = true; save(); render();
    await cloudBackup(true); render();
    await askAlert(`☁️ Sauvegarde cloud activée.\n\nTa clé de récupération :\n${fmtKey(state.cloud.key)}\n\nFais une capture d'écran ou note-la : c'est le seul moyen de retrouver tes données sur un autre téléphone.`);
  },
  'cloud-show'() { ui.showKey = !ui.showKey; render(); },
  async 'cloud-copy'() { try { await navigator.clipboard.writeText(fmtKey(state.cloud.key)); toast('Clé copiée 📋'); } catch (e) { await askPrompt('Ta clé :', fmtKey(state.cloud.key)); } },
  async 'cloud-now'() { await cloudBackup(true); render(); toast(state.cloud.error ? '⚠️ ' + state.cloud.error : 'Sauvegardé ☁️'); },
  async 'cloud-off'() {
    if (!await askConfirm('Désactiver la sauvegarde automatique ? (La dernière copie reste récupérable avec ta clé.)')) return;
    state.cloud = null; save(); render();
  },
  async 'cloud-restore'() {
    const k = await askPrompt('Entre ta clé de récupération (XXXX-XXXX-XXXX-XXXX) :');
    if (k) await cloudRestore(k);
  },
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudBackup(); });
