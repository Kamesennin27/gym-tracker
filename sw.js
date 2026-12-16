/* Service worker : rend l'app utilisable hors connexion.
   Stratégie « stale-while-revalidate » : on sert le cache tout de suite,
   puis on met à jour en arrière-plan (la nouvelle version s'affiche au lancement suivant).
   Change CACHE si tu ajoutes/renommes des fichiers. */
const CACHE = 'gym-tracker-v283';
const ASSETS = [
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

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const themed = new URL(req.url).pathname.match(/\/(vert|rouge|glace|or|violet|noel|kawaii)\.html$/);
  const key = req.mode === 'navigate' ? (themed ? `./${themed[1]}.html` : './index.html') : req;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(key, { ignoreSearch: true });
      const network = fetch(req.url, { cache: 'no-cache' })
        .then(res => { if (res.ok) cache.put(key, res.clone()); return res; })
        .catch(() => cached || Response.error());
      if (cached) { e.waitUntil(network.catch(() => {})); return cached; }
      return network;
    })
  );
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
