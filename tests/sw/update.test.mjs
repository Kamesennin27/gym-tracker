/* Mises à jour par le service worker, dans un vrai Chromium :
   version A installée → version B déployée → activation atomique → serveur en retard refusé →
   version cassée → retour automatique à la précédente. Hors ligne et données vérifiés à chaque étape. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, newContext, baseState, sess, ROOT } from '../helpers.mjs';

const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const CORE = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const ASSETS = SW.match(/const ASSETS = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
const N_ASSETS = ASSETS.length;

/* « Déploiement » simulé : ce que le serveur renvoie pour sw.js / core.js / app.js */
let D = {};
const deploy = (cache, ver, { coreVer = ver, broken = false } = {}) => {
  D = {
    '/sw.js': SW.replace(/const VERSION = '[^']*'/, `const VERSION = '${ver}'`).replace(/const CACHE = '[^']*'/, `const CACHE = '${cache}'`),
    '/js/core.js': CORE.replace(/const APP_VERSION = '[^']*'/, `const APP_VERSION = '${coreVer}'`),
    '/js/app.js': (broken ? "throw new Error('version cassée');\n" : '') + APP,
  };
};
let srv, browser, context, page;
const DATA = baseState({ sessions: [sess(2, [{ name: 'Squat', sets: [[100, 5]] }])] });

before(async () => {
  srv = await startServer(ROOT, { override: p => (D[p] != null ? { body: D[p] } : null) });
  browser = await launch();
  context = await newContext(browser, { sw: true });
  await context.addInitScript(s => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('gymtracker:v1', s); localStorage.setItem('__seeded', '1'); } }, JSON.stringify(DATA));
  page = await context.newPage();
  page.on('dialog', d => d.accept());
});
after(async () => { await browser?.close(); await srv?.close(); });

const booted = p => p.waitForFunction(() => window.__gtBooted === true, null, { timeout: 20000 });
const info = () => page.evaluate(async A => {
  const keys = await caches.keys(), meta = await (await (await caches.open('gym-tracker-meta')).match('./__gt-meta__'))?.json();
  const sizes = {}; for (const k of keys) { const urls = (await (await caches.open(k)).keys()).map(r => r.url); sizes[k] = A.filter(a => urls.includes(new URL(a, location.href).href)).length; }
  const core = await (await fetch('js/core.js')).text();
  return { app: APP_VERSION, served: /APP_VERSION = '([^']+)'/.exec(core)[1], keys: keys.sort(), meta, sizes, data: localStorage.getItem('gymtracker:v1'),
    waiting: !!(SWU.reg && SWU.reg.waiting), controlled: !!navigator.serviceWorker.controller };
}, ASSETS).catch(() => null);   // la page peut être en train de se recharger
/** Déclenche la recherche de mise à jour, puis l'applique dès qu'elle attend (selon le moment, l'app l'applique seule). */
async function update(done, ms = 40000) {
  await page.evaluate(() => SWU.reg.update()).catch(() => {});
  return waitFor(async () => {
    await page.evaluate(() => { if (window.SWU && SWU.reg && SWU.reg.waiting) swApplyUpdate(); }).catch(() => {});
    return page.evaluate(done).catch(() => false);
  }, ms);
}
async function waitFor(fn, ms = 45000) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('délai dépassé'); await new Promise(r => setTimeout(r, 200)); } }

test('1. première installation : toutes les ressources en cache, version confirmée, hors ligne OK', async () => {
  deploy('gym-tracker-v1001', '9.0.0');
  await page.goto(srv.url + '/index.html'); await booted(page);
  await waitFor(async () => (await info())?.controlled);
  await page.reload(); await booted(page);                        // contrôlée : confirme la version
  const I = await waitFor(async () => { const i = await info(); return i && i.meta && i.meta.good === 'gym-tracker-v1001' && i; });
  assert.equal(I.sizes['gym-tracker-v1001'], N_ASSETS, 'précache complet');
  assert.equal(I.app, '9.0.0');
  assert.ok(srv.hits.some(h => h.startsWith('/js/core.js?__v=gym-tracker-v1001')), 'adresses uniques par version (pas de cache réseau)');
  await context.setOffline(true);
  await page.reload(); await booted(page);
  assert.equal(await page.evaluate(() => state.sessions.length), 1, 'hors ligne : app et données présentes');
  await context.setOffline(false);
});

test('2. nouvelle version : installée en attente, AUCUN fichier nouveau servi avant activation', async () => {
  const before = (await waitFor(info)).data;
  deploy('gym-tracker-v1002', '9.0.1');
  await page.evaluate(() => SWU.reg.update());
  // la page est ouverte depuis plus de 15 s ? on force le cas « en cours d'utilisation » : pas d'activation auto
  const I = await waitFor(async () => { const i = await info(); return i && (i.waiting || i.app === '9.0.1') && i; });
  if (I.app === '9.0.0') {
    assert.equal(I.served, '9.0.0', "tant qu'elle attend, la nouvelle version ne sert rien");
    assert.equal(I.sizes['gym-tracker-v1002'], N_ASSETS, 'nouvelle version déjà complète en cache');
    assert.ok(I.keys.includes('gym-tracker-v1001'));
    await page.evaluate(() => swApplyUpdate());                   // = appui sur « Nouvelle version prête »
  }
  await page.waitForFunction(() => APP_VERSION === '9.0.1', null, { timeout: 20000 }); await booted(page);
  const J = await waitFor(async () => { const i = await info(); return i && i.meta && i.meta.good === 'gym-tracker-v1002' && i; });
  assert.equal(J.served, '9.0.1');
  assert.deepEqual(J.keys, ['gym-tracker-meta', 'gym-tracker-v1001', 'gym-tracker-v1002'], 'ancienne version gardée en secours');
  assert.equal(J.meta.prev, 'gym-tracker-v1001');
  assert.equal(J.data, before, 'données locales intactes');
  // tous les scripts chargés viennent de la même version
  assert.equal(await page.evaluate(() => typeof swApplyUpdate === 'function' && typeof bootOk === 'function'), true);
});

test("3. serveur pas encore à jour (vieux core.js) : l'installation est refusée, rien ne change", async () => {
  deploy('gym-tracker-v1003', '9.0.2', { coreVer: '9.0.1' });
  await page.evaluate(() => SWU.reg.update().catch(() => {}));
  // on attend la fin de la tentative d'installation (elle échoue et nettoie son cache)
  await waitFor(async () => { const i = await info(); return i && !i.keys.includes('gym-tracker-v1003') && (await page.evaluate(() => !SWU.reg.installing)); }, 30000);
  const I = await waitFor(info);
  assert.equal(I.app, '9.0.1'); assert.equal(I.served, '9.0.1');
  assert.equal(I.waiting, false);
  assert.ok(!I.keys.includes('gym-tracker-v1003'), 'aucun cache incomplet ne reste');
});

test('4. version cassée : retour automatique à la version précédente, données intactes', async () => {
  const before = (await waitFor(info)).data;
  deploy('gym-tracker-v1004', '9.0.3', { broken: true });
  // la page recharge sur la version cassée (app.js plante) → garde-fou (8 s) → retour à 9.0.1 → rechargement
  await update(async () => (await (await caches.open('gym-tracker-meta')).match('./__gt-meta__').then(r => r && r.json()))?.rolled === true);
  await page.waitForFunction(() => window.__gtBooted === true && APP_VERSION === '9.0.1', null, { timeout: 30000 });
  const I = await waitFor(async () => { const i = await info(); return i && i.meta && i.meta.rolled && i; }, 30000);
  assert.equal(I.served, '9.0.1');
  assert.equal(I.meta.cur, 'gym-tracker-v1004');
  assert.equal(I.meta.prev, 'gym-tracker-v1002');
  // données de l'utilisateur intactes (seuls les repères « Quoi de neuf » ont pu être écrits par la version cassée)
  const pick = d => { const o = JSON.parse(d); return JSON.stringify([o.profile, o.programs, o.sessions, o.weights, o.measures, o.active]); };
  assert.equal(pick(I.data), pick(before));
  // et ça tient hors ligne
  await context.setOffline(true);
  await page.reload(); await booted(page);
  assert.equal(await page.evaluate(() => APP_VERSION), '9.0.1');
  await context.setOffline(false);
});

test('5. correctif déployé après un retour arrière : il remplace la version cassée', async () => {
  deploy('gym-tracker-v1005', '9.0.4');
  await update(() => window.__gtBooted === true && APP_VERSION === '9.0.4');
  const I = await waitFor(async () => { const i = await info(); return i && i.meta && i.meta.good === 'gym-tracker-v1005' && i; });
  assert.equal(I.meta.prev, 'gym-tracker-v1002', 'le secours reste la dernière version qui a fonctionné');
  assert.ok(!I.keys.includes('gym-tracker-v1004'), 'la version cassée est supprimée');
  assert.equal(JSON.parse(I.data).sessions.length, 1);
});
