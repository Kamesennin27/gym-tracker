/* Données locales : sauvegarde, rechargement, données abîmées, export et import de fichier. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, launch, openApp, newContext, baseState, sess, program } from '../helpers.mjs';

let srv, browser;
before(async () => { srv = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await srv?.close(); });

const full = () => baseState({
  programs: [program('p1', 'Push', [{ name: 'Développé couché' }, { name: 'Dips' }])],
  sessions: [sess(4, [{ name: 'Développé couché', sets: [[60, 10, 8], [60, 9]] }]), sess(1, [{ name: 'Dips', sets: [[0, 12]] }])],
  weights: [{ date: '2026-12-01', kg: 80.5 }],
  extra: { sync: { enabled: true, code: 'ABCDEFGHJK', auth: { access: 'secret-a', refresh: 'secret-r', exp: 1 } } },
});

test('les données survivent à un rechargement, sans perte ni modification', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: full() });
  await page.evaluate(() => { state.weights.push({ date: '2026-12-02', kg: 81 }); state.exMeta.squat = { note: 'pieds larges' }; save(); });
  const before = await page.evaluate(() => JSON.stringify(state));
  await page.reload(); await page.waitForFunction(() => typeof render === 'function');
  const afterR = await page.evaluate(() => JSON.stringify(state));
  assert.equal(afterR, before);
  const s = JSON.parse(afterR);
  assert.equal(s.sessions.length, 2);
  assert.deepEqual(s.weights.map(w => w.kg), [80.5, 81]);
  assert.equal(s.exMeta.squat.note, 'pieds larges');
  await context.close();
});

test("données d'une ancienne version : complétées par les valeurs par défaut, rien n'est perdu", async () => {
  const old = { profile: { name: 'Ancien' }, programs: [], sessions: [sess(2, [{ name: 'Squat', sets: [[100, 5]] }])], weights: [], settings: { increment: 5 }, champInconnu: 42 };
  const { context, page } = await openApp(browser, srv.url, { state: old });
  const s = await page.evaluate(() => state);
  assert.equal(s.profile.name, 'Ancien');
  assert.equal(s.profile.goal, 'mixte');          // valeur par défaut ajoutée
  assert.equal(s.settings.increment, 5);          // réglage gardé
  assert.equal(s.settings.bar, 20);               // réglage manquant complété
  assert.deepEqual(s.measures, []);
  assert.equal(s.champInconnu, 42);               // champ inconnu conservé
  assert.equal(s.sessions.length, 1);
  await context.close();
});

test('données illisibles : mises de côté (copie brute gardée), app utilisable, message affiché', async () => {
  const context = await newContext(browser);
  await context.addInitScript(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('gymtracker:v1', '{"sessions": [abîmé'); localStorage.setItem('__seeded', '1'); } });
  const page = await context.newPage();
  await page.goto(srv.url + '/index.html');
  await page.waitForFunction(() => typeof render === 'function');
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => ({
    sessions: state.sessions.length,
    copie: Object.keys(localStorage).filter(k => k.startsWith('gymtracker:v1:corrompu:')).map(k => localStorage.getItem(k)),
    toast: document.getElementById('toast').textContent,
  }));
  assert.equal(r.sessions, 0);
  assert.deepEqual(r.copie, ['{"sessions": [abîmé']);
  assert.match(r.toast, /illisibles/);
  await context.close();
});

test("stockage plein : l'utilisateur est prévenu et les données en mémoire restent intactes", async () => {
  const { context, page } = await openApp(browser, srv.url, { state: full() });
  const r = await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('plein', 'QuotaExceededError'); };
    state.weights.push({ date: '2026-12-03', kg: 82 }); save();
    Storage.prototype.setItem = orig;
    return { toast: document.getElementById('toast').textContent, n: state.weights.length };
  });
  assert.match(r.toast, /sauvegarde/i);
  assert.equal(r.n, 2);
  await context.close();
});

test("export puis import : fichier complet, sans jeton de connexion, restauré à l'identique", async () => {
  const a = await openApp(browser, srv.url, { state: full() });
  const [dl] = await Promise.all([a.page.waitForEvent('download'), a.page.evaluate(() => actions.export())]);
  const json = fs.readFileSync(await dl.path(), 'utf8');
  const file = JSON.parse(json);
  assert.equal(file.app, 'gym-tracker');
  assert.equal(file.version, 3);
  assert.equal(file.data.sessions.length, 2);
  assert.equal(file.data.sync.code, 'ABCDEFGHJK');
  assert.equal(file.data.sync.auth, undefined, 'le jeton ne doit jamais être exporté');
  assert.ok(!json.includes('secret-r'));
  const src = await a.page.evaluate(() => ({ programs: state.programs, sessions: state.sessions, weights: state.weights }));
  await a.context.close();

  // import sur un « nouveau téléphone » vide
  const b = await openApp(browser, srv.url, { state: baseState() });
  const r = await b.page.evaluate(async json => {
    await importFile(new File([json], 'gym.json', { type: 'application/json' }));
    return { programs: state.programs, sessions: state.sessions, weights: state.weights, stored: JSON.parse(localStorage.getItem('gymtracker:v1')).sessions.length };
  }, json);
  assert.deepEqual(r.programs, src.programs);
  assert.deepEqual(r.sessions, src.sessions);
  assert.deepEqual(r.weights, src.weights);
  assert.equal(r.stored, 2, 'importé ET enregistré');

  // fichier invalide : refusé, données inchangées
  const bad = await b.page.evaluate(async () => {
    await importFile(new File(['{"pas":"une sauvegarde"}'], 'x.json'));
    return { toast: document.getElementById('toast').textContent, n: state.sessions.length };
  });
  assert.match(bad.toast, /invalide/);
  assert.equal(bad.n, 2);
  await b.context.close();
});

test('stockage plein : alerte qui reste, rien perdu en mémoire, enregistrement repris dès que possible', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: full() });
  await page.evaluate(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('plein', 'QuotaExceededError'); }; });
  await page.evaluate(() => { state.weights.push({ date: '2026-12-03', kg: 82 }); save(); });
  await page.evaluate(() => { state.weights.push({ date: '2026-12-04', kg: 82.4 }); save(); render(); });
  const al = page.locator('#storage-alert');
  assert.match(await al.innerText(), /Stockage du téléphone plein/);
  assert.equal(await al.locator('[data-action="export"]').count(), 1, 'export proposé tout de suite');
  // toujours là après un changement d'écran
  await page.evaluate(() => { ui.tab = 'progres'; render(); });
  assert.equal(await al.count(), 1);
  // de la place se libère : la modification suivante (ou « Réessayer ») enregistre TOUT
  await page.evaluate(() => { Storage.prototype.setItem = window.__orig; actions['storage-retry'](); });
  assert.equal(await page.locator('#storage-alert').count(), 0, 'alerte retirée');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(KEY)).weights.map(w => w.kg));
  assert.deepEqual(saved, [80.5, 82, 82.4], 'les deux pesées faites pendant la panne sont enregistrées');
  await context.close();
});

test('écriture impossible (navigation privée) : message adapté, aucune donnée effacée', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: full() });
  const n = await page.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException('refus', 'SecurityError'); };
    state.weights.push({ date: '2026-12-05', kg: 83 }); save();
    return Object.keys(localStorage).length;
  });
  assert.match(await page.locator('#storage-alert').innerText(), /Enregistrement impossible/);
  assert.ok(n >= 1);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(KEY)).sessions.length), 2, 'anciennes données intactes');
  await context.close();
});

test('aucune réécriture quand rien ne change', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: full() });
  await page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });
  const n = await page.evaluate(() => {
    save();   // état de départ enregistré (le fichier de test n'a pas exactement la forme « hydratée »)
    let w = 0; const o = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === KEY) w++; return o.call(this, k, v); };
    save(); save(); render(); save();
    state.weights.push({ date: '2026-12-06', kg: 81 }); save(); save();
    Storage.prototype.setItem = o; return w;
  });
  assert.equal(n, 1, 'une seule écriture : celle de la vraie modification');
  await context.close();
});

test("deux fenêtres de l'app ouvertes : la plus ancienne n'efface pas ce que l'autre a enregistré", async () => {
  const { context, page: A } = await openApp(browser, srv.url, { state: full() });
  const B = await context.newPage();
  await B.goto(srv.url + '/index.html'); await B.waitForFunction(() => typeof render === 'function');
  // A termine une séance ; B (resté ouvert, données anciennes) ajoute ensuite une pesée
  await A.evaluate(() => { state.sessions.push({ id: 'nouvelle', name: 'Pull', start: Date.now() - 3600e3, end: Date.now(), exercises: [{ name: 'Tractions', sets: [{ w: 0, r: 8, done: true }] }] }); save(); });
  await B.waitForFunction(() => state.sessions.some(s => s.id === 'nouvelle'), null, { timeout: 5000 });
  await B.evaluate(() => { state.weights.push({ date: '2026-12-07', kg: 80 }); save(); });
  const s = await A.evaluate(() => JSON.parse(localStorage.getItem(KEY)));
  assert.ok(s.sessions.some(x => x.id === 'nouvelle'), 'la séance de A est toujours là');
  assert.ok(s.weights.some(w => w.date === '2026-12-07'), 'la pesée de B aussi');
  await context.close();
});

test("espace de stockage : affiché, copies de secours jamais effacées sans demande", async () => {
  const { context, page } = await newContext(browser).then(async context => {
    const page = await context.newPage();
    await page.addInitScript(([st]) => {
      if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.setItem('gymtracker:v1', st); localStorage.setItem('gymtracker:v1:corrompu:1797840000000', '{"abîmé'); }
    }, [JSON.stringify(full())]);
    await page.goto(srv.url + '/index.html'); await page.waitForFunction(() => typeof render === 'function');
    return { context, page };
  });
  await page.reload(); await page.waitForFunction(() => typeof render === 'function');
  assert.equal(await page.evaluate(() => localStorage.getItem('gymtracker:v1:corrompu:1797840000000')), '{"abîmé', 'copie gardée au démarrage');
  await page.evaluate(() => { ui.tab = 'reglages'; render(); });
  const t = await page.locator('.storage-card').innerText();
  assert.match(t, /Tes données/); assert.match(t, /[0-9] (Ko|Mo)/); assert.match(t, /Copies de secours/);
  page.on('dialog', d => d.accept());
  await page.locator('[data-action="storage-del"]').evaluate(b => b.click());
  await page.waitForFunction(() => !localStorage.getItem('gymtracker:v1:corrompu:1797840000000'));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(KEY)).sessions.length), 2, 'données principales intactes');
  await context.close();
});
