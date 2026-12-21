/* Service worker : rend l'app utilisable hors connexion, et met à jour sans jamais mélanger deux versions.

   - Chaque version a SON cache (CACHE), rempli en entier avant d'être utilisée : si un seul fichier
     manque, ou si le serveur renvoie encore un ancien js/core.js (cache réseau pas à jour), l'installation
     échoue et l'ancienne version continue de tourner, intacte.
   - Les fichiers sont servis UNIQUEMENT depuis le cache de la version active : aucune mise à jour
     fichier par fichier en arrière-plan (c'était la cause des mélanges entre versions).
   - La nouvelle version attend ; l'app la déclenche à un moment sûr (au lancement, ou app en arrière-plan
     hors séance, ou appui sur « Nouvelle version prête »), puis recharge la page d'un coup.
   - Le cache de la version précédente est gardé : si la nouvelle ne démarre pas (garde-fou dans
     index.html), on revient automatiquement à l'ancienne.
   - Les données (localStorage, IndexedDB) ne sont jamais touchées par ce fichier.

   À chaque mise en ligne : changer CACHE, et VERSION = APP_VERSION de js/core.js (vérifié par tools/check.mjs). */
const VERSION = '1.28.0';
const CACHE = 'gym-tracker-v289';
const META = 'gym-tracker-meta';          // petit cache d'état : version en cours, version de secours
const META_KEY = './__gt-meta__';
const ASSETS = [
  './icons/icon-192-noel.png',   // logo du haut des thèmes Noël et Kawaii
  './icons/icon-192-kawaii.png',
  './',
  './index.html',
  './img/streak/t1.webp',
  './img/streak/t2.webp',
  './img/streak/t3.webp',
  './img/streak/t4.webp',
  './img/streak/t5.webp',
  './img/streak/t6.webp',
  './img/streak/t7.webp',
  './img/streak/t8.webp',
  './img/streak/t9.webp',
  './img/streak/t10.webp',
  './img/streak/t11.webp',
  './img/streak/t12.webp',
  './img/streak/t13.webp',
  './img/streak/t14.webp',
  './img/streak/t15.webp',
  './img/streak/t16.webp',
  './img/streak/t17.webp',
  './img/bn/lune.webp',
  './img/bn/sakura.webp',
  './img/bn/nebuleuse.webp',
  './img/bn/eruption.webp',
  './img/bn/cimes.webp',
  './img/bn/vague.webp',
  './img/bn/temple.webp',
  './img/bn/spectre.webp', './img/bn/fonte.webp', './img/bn/montagne.webp', './img/bn/eclipse.webp', './img/bn/podium.webp', './img/bn/piste.webp', './img/bn/volcan.webp', './img/bn/tonnerre.webp', './img/bn/olympe.webp',
  './img/react/check.webp',
  './img/react/feu.webp',
  './img/react/force.webp',
  './img/react/bravo.webp',
  './img/react/cent.webp',
  './img/react/fusee.webp',
  './img/react/champion.webp',
  './img/react/monstre.webp',
  './img/streak/k1.webp',
  './img/streak/k2.webp',
  './img/streak/k3.webp',
  './img/streak/k4.webp',
  './img/streak/k5.webp',
  './img/kawaii/bg.webp',
  './img/kawaii/bow.webp',
  './img/kawaii/bubble.webp',
  './img/kawaii/checklist.webp',
  './img/kawaii/crown.webp',
  './img/kawaii/dumbbell.webp',
  './img/kawaii/dumbcircle.webp',
  './img/kawaii/heart.webp',
  './img/kawaii/kettlebell.webp',
  './img/kawaii/medal.webp',
  './img/kawaii/paw.webp',
  './img/kawaii/protein.webp',
  './img/kawaii/sakura.webp',
  './img/kawaii/shaker.webp',
  './img/kawaii/star.webp',
  './img/kawaii/tape.webp',
  './img/kawaii/trophy.webp',
  './img/avatars/a1.webp',
  './img/avatars/a2.webp',
  './img/avatars/a3.webp',
  './img/avatars/a4.webp',
  './img/avatars/a5.webp',
  './img/avatars/a6.webp',
  './img/avatars/a7.webp',
  './img/avatars/a8.webp',
  './img/avatars/a9.webp',
  './img/avatars/a10.webp',
  './img/avatars/a11.webp',
  './img/avatars/a12.webp',
  './img/avatars/a13.webp',
  './img/avatars/a14.webp',
  './img/avatars/a15.webp',
  './img/avatars/a16.webp',
  './img/avatars/a17.webp',
  './img/avatars/a18.webp',
  './img/avatars/a19.webp',
  './img/avatars/a20.webp',
  './img/avatars/a21.webp',
  './img/avatars/a22.webp',
  './img/avatars/a23.webp',
  './img/avatars/a24.webp',
  './img/avatars/a25.webp',
  './img/avatars/a26.webp',
  './img/avatars/a27.webp',
  './img/avatars/a28.webp',
  './img/avatars/a29.webp',
  './img/avatars/a30.webp',
  './img/avatars/a31.webp',
  './img/avatars/a32.webp',
  './vert.html',
  './rouge.html',
  './glace.html',
  './or.html',
  './violet.html',
  './noel.html',
  './kawaii.html',
  './styles.css',
  './js/core.js',
  './js/glyphs.js',
  './js/icons.js',
  './js/config.js',
  './js/errors.js',
  './js/ui.js',
  './js/library.js',
  './js/coach.js',
  './js/charts.js',
  './js/fx.js',
  './js/motion.js',
  './js/social.js',
  './js/liaison.js',
  './js/body.js',
  './js/guide.js',
  './js/focus.js',
  './js/extras.js',
  './js/health.js',
  './js/ai.js',
  './js/aiprog.js',
  './js/motiv.js', './js/nouvelan.js', './js/halloween.js', './js/toussaint.js', './js/surprises.js', './js/inventaire.js', './js/fetes.js', './js/fetes-art.js', './js/exploits.js', './js/cardio.js', './img/fr/lierre.webp', './img/fr/amethyste.webp', './img/fr/cyber.webp', './img/fr/aile.webp', './img/fr/lune.webp', './img/fr/cosmos.webp', './img/fr/dragon.webp', './img/fr/glace.webp', './img/fr/crane.webp', './img/fr/couronne.webp', './img/fr/legende.webp', './img/fr/ronces.webp', './img/fr/givre.webp', './img/fr/ombrefeu.webp', './img/fr/archange.webp', './img/fr/orbite.webp', './img/fr/rose.webp', './img/fr/jardin.webp', './img/fr/horloge.webp', './img/fr/quantique.webp', './img/fr/sakura.webp', './img/fr/demon.webp', './js/goals.js', './js/team.js', './js/comments.js', './js/mascot.js',
  './js/contest.js', './js/pacte.js', './js/notifs.js',
  './js/onboard.js',
  './js/envoi.js',
  './js/editsess.js',
  './js/records.js',
  './js/cycle.js',
  './js/seance2.js',
  './js/demo.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './img/double-biceps.jpg',
  './img/duo-bras-croises.jpg',
  './img/duo-dos.jpg',
  './img/flex.jpg',
  './img/haltere.jpg',
  './img/logo-v.jpg',
  './img/repos.jpg',
  './img/shaker.jpg',
  './img/tete-baissee.jpg',
  './img/traction.jpg',
  './img/double-biceps-casque.jpg',
  './img/curl.jpg',
  './img/rack.jpg',
  './img/barre-sol.jpg',
  './img/cercle.jpg',
  './img/tete-cote.jpg',
  './img/logo-v2.jpg',
  './img/tete-casque.jpg',
  './img/duo-banc.jpg',
  './img/duo-proche.jpg',
];

/* ---------- État (version servie, version de secours) ---------- */
async function readMeta() {
  try { const r = await (await caches.open(META)).match(META_KEY); return r ? await r.json() : {}; } catch (e) { return {}; }
}
async function writeMeta(m) { await (await caches.open(META)).put(META_KEY, new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/json' } })); servingP = null; }
let servingP = null;
/** Cache à servir : celui de cette version, ou la version de secours après un retour arrière. */
function serving() {
  return servingP || (servingP = readMeta().then(m => (m.cur === CACHE && m.rolled && m.prev ? m.prev : CACHE)));
}
const verNum = k => { const m = /^gym-tracker-v(\d+)$/.exec(k); return m ? +m[1] : -1; };

/* ---------- Installation : tout ou rien ---------- */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await caches.delete(CACHE);                                   // reste d'une installation ratée : on repart de zéro
    const c = await caches.open(CACHE);
    try {
      await Promise.all(ASSETS.map(async u => {
        // adresse unique par version : aucun cache réseau (CDN, navigateur) ne peut renvoyer un vieux fichier
        const res = await fetch(new Request(u + (u.includes('?') ? '&' : '?') + '__v=' + CACHE, { cache: 'reload' }));
        if (!res.ok) throw new Error(`précache ${u} : ${res.status}`);
        await c.put(u, res);
      }));
      const core = await c.match('./js/core.js');
      if (!core || !(await core.text()).includes(`APP_VERSION = '${VERSION}'`)) throw new Error('js/core.js ne correspond pas à la version ' + VERSION);
    } catch (err) {
      await caches.delete(CACHE);                                 // rien d'incomplet ne reste ; l'ancienne version continue
      throw err;
    }
    // toute première installation : rien à protéger, on s'active tout de suite
    if (!self.registration.active) await self.skipWaiting();
  })());
});

/* ---------- Activation : on garde la version précédente comme secours ---------- */
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const m = await readMeta(), keys = await caches.keys();
    let prev;
    if (m.cur && m.cur !== CACHE) prev = m.rolled ? m.prev : (m.good === m.cur ? m.cur : m.prev);
    else if (m.cur === CACHE) prev = m.prev;                     // réactivation de la même version
    else prev = keys.filter(k => k !== CACHE && verNum(k) >= 0).sort((a, b) => verNum(b) - verNum(a))[0];   // ancienne app sans état
    if (!keys.includes(prev)) prev = null;
    await writeMeta({ cur: CACHE, ver: VERSION, prev: prev || null, good: m.cur === CACHE ? m.good || null : null, rolled: m.cur === CACHE ? !!m.rolled : false, at: Date.now() });
    await Promise.all(keys.filter(k => k !== CACHE && k !== prev && k !== META).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* ---------- Messages de l'app ---------- */
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.gt === 'skip') { self.skipWaiting(); return; }
  if (d.gt === 'ok') {                                           // l'app a démarré correctement avec cette version
    e.waitUntil(readMeta().then(m => (m.cur === CACHE && !m.rolled && m.good !== CACHE ? writeMeta({ ...m, good: CACHE }) : null)));
    return;
  }
  if (d.gt === 'boot-fail') {                                    // l'app n'a pas démarré : retour à la version précédente
    e.waitUntil(readMeta().then(async m => {
      // pas de secours, déjà revenu en arrière, ou version qui a déjà fonctionné ici (le souci vient d'ailleurs) : on ne fait rien
      if (m.cur !== CACHE || m.rolled || !m.prev || m.good === CACHE || !(await caches.has(m.prev))) return;
      await writeMeta({ ...m, rolled: true, rolledAt: Date.now() });
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach(c => c.postMessage({ gt: 'rolled' }));
    }));
  }
});

/* ---------- Réponses : uniquement depuis le cache de la version servie ---------- */
const PRE = new Set(ASSETS.map(u => new URL(u, self.location).href));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.endsWith('/sw.js')) return;
  const themed = url.pathname.match(/\/(vert|rouge|glace|or|violet|noel|kawaii)\.html$/);
  const key = req.mode === 'navigate' ? (themed ? `./${themed[1]}.html` : './index.html') : req;
  e.respondWith((async () => {
    const c = await caches.open(await serving());
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      // fichier hors liste (rare) : gardé pour le hors-ligne, dans le cache de cette version seulement
      if (res.ok && res.type === 'basic' && !PRE.has(url.origin + url.pathname)) c.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      return (req.mode === 'navigate' && await c.match('./index.html')) || Response.error();
    }
  })());
});

/* ---------- Notifications push ----------
   Le serveur envoie une notif « déclarative » : sur iOS 18.4+, l'iPhone l'affiche tout seul.
   Avant (iOS 16.4 à 18.3), c'est ce service worker qui l'affiche à partir du même contenu. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { notification: { title: 'Gym Tracker', body: e.data ? e.data.text() : '' } }; }
  const n = d.notification || d;
  if (!n || !n.title) return;
  const badge = Number(n.app_badge || d.app_badge || 0);
  e.waitUntil(Promise.all([
    self.registration.showNotification(n.title, { body: n.body || '', tag: n.tag || 'gt', lang: n.lang || 'fr', dir: n.dir || 'ltr', silent: !!n.silent,
      icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: n.navigate || './' } }),
    badge && self.navigator.setAppBadge ? self.navigator.setAppBadge(badge).catch(() => {}) : null,
  ]));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope);
  const go = url.searchParams.get('go');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ gt: 'go', go }); return c.focus(); }
    return self.clients.openWindow(url.href);
  }));
});
