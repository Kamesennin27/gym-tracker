'use strict';

/* =========================================================
   Notifications push (iPhone : app installée sur l'écran d'accueil, iOS 16.4 ou plus).
   - Les envois partent du serveur (fonction « push » de Supabase), réveillé chaque minute.
   - Anti-spam côté serveur : une seule notif groupée, 3 par jour au plus, 45 min d'écart,
     jamais entre 22 h et 8 h, rien quand l'app est ouverte, et chaque type se coupe ici.
   - Aucune donnée privée dans la notif : prénoms, emoji et nom de séance, comme dans l'app.
   ========================================================= */

const NT_DEF = { r: 1, c: 1, p: 1, a: 1, s: 0, g: 0, h: 18 };
const NT_TYPES = [
  ['r', '🔥', 'Réactions à tes séances', 'regroupées : une seule notif même si toute la team réagit'],
  ['c', '💬', 'Commentaires et réponses', 'sur tes séances et quand on te répond : toujours envoyés, sauf la nuit'],
  ['p', '👊', 'Pacte à deux', 'relances de ton binôme, signature, et le week-end s\'il te manque une séance'],
  ['a', '👋', 'Nouveaux amis', 'quand quelqu\'un t\'ajoute'],
  ['s', '💪', 'Rappel les jours de séance prévue', 'seulement si tu ne t\'es pas encore entraîné'],
  ['g', '🏋️', 'Un ami arrive à la salle', 'une fois par jour au plus'],
];
const ntS = () => state.notif || (state.notif = {});
const ntPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ntIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ntInstalled = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
/** Où en est-on : install (pas sur l'écran d'accueil), old (iOS trop ancien), unsupported, nosync, denied, off, on. */
function ntState() {
  if (DEMO) return ntS().demo ? 'on' : 'off';
  if (ntIOS() && !ntInstalled()) return 'install';
  if (!ntPush()) return ntIOS() ? 'old' : 'unsupported';
  if (!syncOn()) return 'nosync';
  if (Notification.permission === 'denied') return 'denied';
  return ntS().on && Notification.permission === 'granted' ? 'on' : 'off';
}
const ntPref = k => { const p = ntS().prefs || {}; return p[k] != null ? p[k] : NT_DEF[k]; };
/** Pacte en cours : le serveur en a besoin pour le rappel du week-end (sa fiche ne dit pas qui est ton binôme). */
function ntPk() {
  if (typeof pkCurrent !== 'function') return undefined;
  const V = pkCurrent();
  if (!V || !['upcoming', 'active'].includes(V.st) || !V.F || V.from == null) return undefined;
  return { from: V.from, wk: V.p.wk, n: V.nA, who: String(V.F.name || '').slice(0, 24) };
}
const ntPrefs = () => { const p = { ...NT_DEF, ...(ntS().prefs || {}) }, pk = ntPk(); if (pk) p.pk = pk; return p; };
const ntTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (e) { return 'Europe/Paris'; } };
const ntApp = () => (location.protocol === 'https:' ? location.origin + location.pathname : null);
const ntKey = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const ntB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ntRpc = (fn, body = {}) => sb('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body) });

/** Abonne ce téléphone (permission déjà accordée) et l'enregistre sur le serveur. */
async function ntSubscribe() {
  const pub = await ntRpc('push_vapid');
  if (!pub) throw new Error('le serveur prépare ses clés, réessaie dans une minute');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // clé du serveur changée (ou abonnement d'une autre app) : on repart de zéro
  if (sub && sub.options && sub.options.applicationServerKey && ntB64(sub.options.applicationServerKey) !== pub) { await sub.unsubscribe().catch(() => {}); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ntKey(pub) });
  const j = sub.toJSON();
  const ok = await ntRpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_prefs: ntPrefs(), p_tz: ntTz(), p_app: ntApp() });
  if (!ok) throw new Error('enregistrement refusé');
  Object.assign(ntS(), { on: true, ep: j.endpoint, seen: Date.now() });
  save();
}

let ntBusy = false;
/** Toucher « Activer » : la demande d'autorisation doit partir tout de suite (iPhone : geste obligatoire). */
async function ntEnable() {
  if (DEMO) { Object.assign(ntS(), { demo: 1 }); save(); render(); return toast('🔔 Activé (démo : rien n\'est envoyé). Choisis lesquelles dans Réglages → Notifications', 3500); }
  const st = ntState();
  if (st === 'install') return toast('Installe d\'abord l\'app : Partager → « Sur l\'écran d\'accueil »', 4000);
  if (st === 'old') return toast('Mets à jour ton iPhone (iOS 16.4 ou plus) pour les notifications', 4000);
  if (st === 'unsupported') return toast('Ce navigateur ne gère pas les notifications', 3000);
  if (st === 'nosync') return toast('Active d\'abord la synchro (Amis → Mon profil)', 3500);
  if (ntBusy) return;
  ntBusy = true;
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { render(); return toast(perm === 'denied' ? 'Notifications refusées : Réglages de l\'iPhone → Notifications → Gym Tracker' : 'Pas de souci, tu pourras les activer plus tard', 4000); }
    await ntSubscribe();
    render();
    hapticPattern('set');
    // notif d'essai : elle arrive dans la minute et prouve que tout marche
    const t = await ntRpc('push_test').catch(() => false);
    toast(t ? '🔔 Activé ! Une notif d\'essai arrive dans la minute' : '🔔 Notifications activées', 3500);
  } catch (e) {
    const m = String(e.message || e);
    // fonctions absentes de la base : le SQL des notifications n'est pas encore installé côté Supabase
    toast(/404|Could not find the function|schema cache/i.test(m) ? '⚠️ Le serveur des notifications n\'est pas encore installé. Réessaie plus tard.' : '⚠️ Activation impossible : ' + userMsg(e), 4500);
  } finally { ntBusy = false; render(); }
}
async function ntDisable() {
  const S = ntS();
  if (DEMO) { delete S.demo; save(); render(); return; }
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    const ep = (sub && sub.endpoint) || S.ep;
    if (sub) await sub.unsubscribe().catch(() => {});
    if (ep) await ntRpc('push_unsubscribe', { p_endpoint: ep }).catch(() => {});
  } catch (e) { /* hors ligne : le serveur oubliera l'abonnement au premier envoi refusé */ }
  S.on = false; delete S.ep; save(); render();
  toast('🔕 Notifications désactivées');
}

/** App ouverte : le serveur se tait (pas de notif pour ce qu'on voit déjà), réglages et pacte à jour.
    Si l'abonnement a disparu (iPhone restauré, clé changée…), on le refait sans rien demander. */
let ntLast = 0, ntSending = false;
async function ntSeen(force = false) {
  if (DEMO || ntState() !== 'on' || !navigator.onLine || ntSending) return;
  if (!force && Date.now() - ntLast < 100e3) return;
  ntSending = true; ntLast = Date.now();
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    const ok = sub && sub.endpoint === ntS().ep ? await ntRpc('push_seen', { p_endpoint: sub.endpoint, p_prefs: ntPrefs() }) : null;
    if (!ok) await ntSubscribe();
  } catch (e) { /* réessai à la prochaine ouverture */ } finally { ntSending = false; }
}
function ntClearBadge() { try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch (e) { /* rien */ } }

/** Ouvrir l'écran visé par la notif (?go=… au lancement, ou message du service worker). */
function ntGo(go) {
  if (!go || state.active && go !== 'seance') { if (state.active) ui.tab = 'seance'; return; }
  ui.friend = null; ui.peek = null; ui.amisView = null;
  if (/^c\d+$/.test(go)) { ui.tab = 'amis'; if (typeof cmGoTo === 'function') cmGoTo(+go.slice(1)); return; }
  if (go === 'pacte' || go === 'amis') {
    ui.tab = 'amis';
    const V = go === 'pacte' && typeof pkCurrent === 'function' ? pkCurrent() : null;
    if (V && V.p) { ui.amisView = 'pacte'; ui.pkId = V.p.id; }
  } else if (go === 'seance') ui.tab = 'seance';
}
(function ntBoot() {
  try {
    const q = new URLSearchParams(location.search), go = q.get('go');
    // « ui » n'existe qu'une fois app.js chargé : on attend la fin du chargement des scripts
    if (go) { q.delete('go'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); addEventListener('DOMContentLoaded', () => { ntGo(go); render(); }); }
  } catch (e) { /* rien */ }
  ntClearBadge();
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.gt === 'go') { ntGo(d.go); ntClearBadge(); render(); window.scrollTo(0, 0); if (ui.tab === 'amis' && typeof syncTick === 'function') syncTick(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ntClearBadge(); ntSeen(true); } });
  setInterval(() => { if (document.visibilityState === 'visible') ntSeen(); }, 30e3);
  setTimeout(() => ntSeen(true), 2500);
})();

/* ---------- Réglages ---------- */
const NT_WHY = {
  install: ['📲', 'Installe d\'abord l\'app', 'Sur iPhone, les notifications ne marchent que dans l\'app installée : dans Safari, Partager → « Sur l\'écran d\'accueil », puis ouvre-la depuis son icône.'],
  old: ['📱', 'iPhone à mettre à jour', 'Les notifications des apps installées arrivent avec iOS 16.4. Mets ton iPhone à jour (Réglages → Général → Mise à jour logicielle).'],
  unsupported: ['🔕', 'Pas disponible ici', 'Ce navigateur ne gère pas les notifications.'],
  nosync: ['🔗', 'Active la synchro', 'Les notifications passent par la synchro entre amis. Active-la dans Amis → Mon profil.'],
  denied: ['🔕', 'Notifications refusées', 'Pour les autoriser : Réglages de l\'iPhone → Notifications → Gym Tracker → Autoriser les notifications. Reviens ensuite ici.'],
};
const ntRules = () => `<div class="nt-rules"><span>${ic('shield')} 3 max par jour</span><span>${ic('moon')} jamais 22 h – 8 h</span><span>${ic('clock')} 45 min d'écart</span><span>${ic('bell')} groupées</span></div>`;
function ntCard() {
  const st = ntState();
  let h = '<span class="label">Notifications</span>';
  if (NT_WHY[st]) {
    const [e, t, p] = NT_WHY[st];
    return h + `<div class="card nt-why"><span class="nt-why-e">${e}</span><div><b>${t}</b><p class="muted">${p}</p>${st === 'nosync' ? '<button class="btn small" data-action="tab" data-tab="amis">Aller dans Amis</button>' : ''}</div></div>`;
  }
  if (st === 'off') {
    return h + `<div class="card nt-off"><p style="margin:0 0 8px">Réactions de ta team, relances de ton binôme, nouveaux amis… <b>Sans spam</b> : l'app t'écrit rarement, et seulement si ça compte.</p>${ntRules()}
      <button class="btn primary" data-action="nt-on" style="margin-top:10px">${ic('bell')} Activer les notifications</button></div>`;
  }
  const h0 = ntPref('h');
  return h + `<div class="card nt-on">${NT_TYPES.map(([k, e, t, s]) => `<div class="setting nt-row"><span class="nt-e">${e}</span><span class="nt-l">${t}<small class="muted">${s}</small></span><input type="checkbox" data-action="nt-pref" data-k="${k}" ${ntPref(k) ? 'checked' : ''}></div>
      ${k === 's' && ntPref('s') ? `<div class="setting nt-sub"><span>À partir de</span><select data-ntf="h">${[8, 10, 12, 14, 16, 17, 18, 19, 20, 21].map(x => `<option value="${x}"${x === h0 ? ' selected' : ''}>${x} h</option>`).join('')}</select></div>` : ''}`).join('')}
    ${ntRules()}
    <p class="muted" style="font-size:13px;margin:8px 0 0">Rien n'arrive quand l'app est ouverte. La nuit, les nouvelles attendent 8 h ; « à la salle » et les rappels, trop tardifs, sont abandonnés.</p>
    <div class="nt-btns"><button class="btn small" data-action="nt-test">${ic('send')} Notif d'essai</button><button class="btn small ghost" data-action="nt-off">Désactiver</button></div></div>`;
}

/* ---------- Carte d'invitation dans Amis (une seule fois, discrète) ---------- */
function ntAmisCard() {
  const S = ntS();
  if (ntState() !== 'off' || !state.friends.length || S.never) return '';
  if (S.later && Date.now() - S.later < 21 * 864e5) return '';
  const V = typeof pkCurrent === 'function' ? pkCurrent() : null, pk = V && V.F && ['upcoming', 'active', 'pending'].includes(V.st);
  const f = (pk && V.F) || state.friends[0], name = esc(String(f.name || 'Ton pote').split(' ')[0]);
  const [t, b] = pk ? [`👊 ${name} te relance`, 'Votre pacte compte sur toi : une séance et la flamme continue.'] : [`🔥💪 ${name} et la team ont réagi`, 'Pec / Triceps : ça fait plaisir 💪'];
  return `<div class="card nt-invite">
    <div class="nt-mock" aria-hidden="true"><img src="icons/icon-192.png" alt=""><div><div class="nt-mock-h"><b>GYM TRACKER</b><span>maintenant</span></div><b>${t}</b><p>${b}</p></div></div>
    <div class="nt-invite-t"><span class="nt-bell">${ic('bell')}</span><div><b>Ne rate plus un 👊 de ta team</b><p class="muted">Réactions, relances, nouveaux amis. 3 max par jour, jamais la nuit, et tu choisis lesquelles.</p></div></div>
    <div class="nt-btns"><button class="btn small primary" data-action="nt-on">Activer</button><button class="btn small ghost" data-action="nt-later">Plus tard</button></div></div>`;
}

Object.assign(actions, {
  'nt-on'() { ntEnable(); },
  'nt-off'() { ntDisable(); },
  'nt-later'() { const S = ntS(); if (S.later) S.never = 1; S.later = Date.now(); save(); render(); toast('D\'accord. Tu les trouveras dans Réglages → Notifications', 3000); },
  'nt-pref'(d) {
    const S = ntS(); S.prefs = { ...(S.prefs || {}), [d.k]: ntPref(d.k) ? 0 : 1 }; save(); render(); ntSeen(true);
  },
  async 'nt-test'() {
    if (DEMO) return toast('En démo, rien n\'est envoyé');
    try { toast(await ntRpc('push_test') ? '🔔 Notif d\'essai envoyée : elle arrive dans la minute (verrouille l\'iPhone pour la voir)' : 'Déjà 3 essais aujourd\'hui : réessaie demain', 4000); }
    catch (e) { toast('⚠️ ' + userMsg(e), 3500); }
  },
});
document.addEventListener('change', e => {
  if (e.target.dataset && e.target.dataset.ntf === 'h') { const S = ntS(); S.prefs = { ...(S.prefs || {}), h: +e.target.value }; save(); ntSeen(true); }
});
