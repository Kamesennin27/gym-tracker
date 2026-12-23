/* Sauvegarde cloud versionnée et erreurs réseau, côté app, contre un faux Supabase
   (mêmes règles que supabase/migrations/20261221000000_backups_versioning.sql, testée à part sur PostgreSQL). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, newContext, baseState, sess } from '../helpers.mjs';

let srv, browser;
before(async () => { srv = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await srv?.close(); });

/** Faux serveur : un enregistrement par clé, révisions, versions précédente / conflit. */
function fakeSupabase() {
  const F = { rows: {}, calls: [], signups: 0, fail: [], tokenStatus: 200, noV2: false };
  F.handler = async (route, req) => {
    const u = new URL(req.url()), p = u.pathname, body = req.postData() ? JSON.parse(req.postData()) : {};
    F.calls.push(p.replace('/rest/v1/rpc/', ''));
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const f = F.fail.length && F.fail[0].path === p ? F.fail.shift() : null;
    if (f) return f.abort ? route.abort('failed') : json({ code: f.code || null, message: f.message || 'boom interne' }, f.status);
    if (p === '/auth/v1/signup') { F.signups++; return json({ access_token: 'a' + F.signups, refresh_token: 'r' + F.signups, expires_in: 3600 }); }
    if (p === '/auth/v1/token') return F.tokenStatus === 200 ? json({ access_token: 'a-ref', refresh_token: 'r-ref', expires_in: 3600 }) : json({ error: 'x' }, F.tokenStatus);
    const now = new Date().toISOString(), sum = d => ({ sessions: (d.state.sessions || []).length, programs: (d.state.programs || []).length, weights: (d.state.weights || []).length });
    if (p.endsWith('/backup_save') || p.endsWith('/backup_load')) { if (F.noV2) return json({ code: 'PGRST202', message: 'Could not find the function public.backup_save' }, 404); }
    if (p.endsWith('/backup_save')) {
      const { key_hash: k, payload, base_rev, device, p_hash, force } = body, b = F.rows[k];
      if (!b) { F.rows[k] = { data: payload, rev: 1, at: now, device, hash: p_hash }; return json({ status: 'ok', rev: 1, at: now }); }
      if (p_hash && b.hash === p_hash && b.device === device) return json({ status: 'ok', rev: b.rev, at: b.at, same: true });
      if (force || base_rev === b.rev || (base_rev == null && (!b.device || b.device === device))) {
        F.rows[k] = { ...b, prev: { data: b.data, rev: b.rev, at: b.at, device: b.device }, data: payload, rev: b.rev + 1, at: now, device, hash: p_hash, conflict: force ? null : b.conflict };
        return json({ status: 'ok', rev: b.rev + 1, at: now });
      }
      b.conflict = { data: payload, at: now, device };
      return json({ status: 'conflict', rev: b.rev, at: b.at, device: b.device });
    }
    if (p.endsWith('/backup_load')) {
      const b = F.rows[body.key_hash]; if (!b) return json(null);
      const vs = [{ slot: 'cur', rev: b.rev, at: b.at, device: b.device, n: sum(b.data) }];
      if (b.prev) vs.push({ slot: 'prev', rev: b.prev.rev, at: b.prev.at, device: b.prev.device, n: sum(b.prev.data) });
      if (b.conflict) vs.push({ slot: 'conflict', at: b.conflict.at, device: b.conflict.device, n: sum(b.conflict.data) });
      const d = body.slot === 'prev' ? b.prev.data : body.slot === 'conflict' ? b.conflict.data : b.data;
      return json({ slot: body.slot, data: d, rev: b.rev, at: b.at, device: b.device, versions: vs });
    }
    if (p.endsWith('/save_backup')) { const k = body.key_hash, b = F.rows[k]; F.rows[k] = { ...(b || {}), data: body.payload, rev: (b ? b.rev : 0) + 1, at: now, device: 'ancienne-app' }; return json(now); }
    if (p.endsWith('/load_backup')) { const b = F.rows[body.key_hash]; return json(b ? [{ data: b.data, updated_at: b.at }] : []); }
    return json([]);
  };
  return F;
}
const KEY = 'ABCDEFGHJKMNPQRS';
const phone = async (F, extra = {}) => openApp(browser, srv.url, { supabase: F.handler, state: baseState({ sessions: [sess(3, [{ name: 'Squat', sets: [[100, 5]] }])], extra: { cloud: { key: KEY, at: null }, ...extra } }) });
const saves = F => F.calls.filter(c => c === 'backup_save').length;

test('versions : écriture, rien de neuf = rien envoyé, puis révision suivante', async () => {
  const F = fakeSupabase(), { context, page } = await phone(F);
  await page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });   // le démarrage finit d'écrire ses réglages
  await page.evaluate(() => cloudBackup(true));
  let c = await page.evaluate(() => state.cloud);
  assert.equal(c.rev, 1); assert.equal(c.error, null); assert.ok(c.hash);
  await page.evaluate(() => cloudBackup(true));
  await page.evaluate(() => cloudBackup(true));
  assert.equal(saves(F), 1, 'contenu identique : aucun envoi');
  await page.evaluate(() => { state.weights.push({ date: '2026-12-20', kg: 80 }); save(); return cloudBackup(true); });
  c = await page.evaluate(() => state.cloud);
  assert.equal(c.rev, 2); assert.equal(saves(F), 2);
  const dev = await page.evaluate(() => deviceId());
  assert.equal(Object.values(F.rows)[0].device, dev);
  assert.equal(Object.values(F.rows)[0].data.state.cloud.key, KEY);
  assert.equal((Object.values(F.rows)[0].data.state.sync || {}).auth, undefined, 'pas de jeton dans la sauvegarde');
  await context.close();
});

test("conflit entre deux téléphones : rien n'est écrasé, alerte, choix, les deux versions restent", async () => {
  const F = fakeSupabase();
  const A = await phone(F);
  await A.page.evaluate(() => cloudBackup(true));                                   // A : rév. 1
  // B restaure, ajoute une séance et sauvegarde : rév. 2
  const B = await openApp(browser, srv.url, { supabase: F.handler, state: baseState() });
  await B.page.evaluate(async k => { await cloudRestore(k); state.weights.push({ date: '2026-12-21', kg: 79 }); save(); await cloudBackup(true); }, KEY);
  assert.equal(await B.page.evaluate(() => state.cloud.rev), 2);
  // A (encore en rév. 1) modifie et sauvegarde → conflit
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-21', kg: 82 }); save(); return cloudBackup(true); });
  let c = await A.page.evaluate(() => state.cloud);
  assert.ok(c.conflict, 'conflit enregistré'); assert.equal(c.rev, 1);
  const row = Object.values(F.rows)[0];
  assert.equal(row.rev, 2); assert.deepEqual(row.data.state.weights.map(w => w.kg), [79], 'la version de B est intacte');
  assert.deepEqual(row.conflict.data.state.weights.map(w => w.kg), [82], 'la version de A est gardée à part');
  assert.match(await A.page.evaluate(() => document.getElementById('toast').textContent), /plus récente/);
  // sauvegarde auto en pause
  const n = saves(F);
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-22', kg: 83 }); save(); return cloudBackup(true); });
  assert.equal(saves(F), n, 'pas de nouvel envoi tant que le conflit est en attente');
  // l'écran Réglages propose le choix
  await A.page.evaluate(() => { ui.tab = 'reglages'; render(); });
  const txt = await A.page.locator('.cloud-conflict').innerText();
  assert.match(txt, /plus récente/); assert.match(txt, /Garder celle de ce téléphone/); assert.match(txt, /Prendre celle du cloud/);
  // liste des versions
  await A.page.locator('.cloud-conflict [data-action="cloud-versions"]').evaluate(b => b.click());   // la carte peut être en cours d'animation
  await A.page.waitForSelector('.cv-row');
  assert.equal(await A.page.locator('.cv-row').count(), 3);
  assert.ok(!/Invalid Date/.test(await A.page.locator('.cloud-vers').innerText()), 'dates des versions lisibles');
  // A garde sa version : rév. 3, B reste récupérable en « précédente »
  await A.page.locator('.cloud-conflict [data-action="cloud-keep"]').evaluate(b => b.click());
  await A.page.waitForFunction(() => !state.cloud.conflict && state.cloud.rev === 3);
  const r2 = Object.values(F.rows)[0];
  assert.deepEqual(r2.data.state.weights.map(w => w.kg), [82, 83]);
  assert.deepEqual(r2.prev.data.state.weights.map(w => w.kg), [79]);
  // B, maintenant en retard, détecte à son tour le conflit au lieu d'écraser
  await B.page.evaluate(() => { state.weights.push({ date: '2026-12-23', kg: 78 }); save(); return cloudBackup(true); });
  assert.ok(await B.page.evaluate(() => state.cloud.conflict));
  // B choisit la version du cloud : ses données deviennent celles de A, plus de conflit
  await B.page.evaluate(k => cloudRestore(k, 'cur'), KEY);
  c = await B.page.evaluate(() => ({ cloud: state.cloud, w: state.weights.map(w => w.kg) }));
  assert.deepEqual(c.w, [82, 83]); assert.equal(c.cloud.conflict, undefined); assert.equal(c.cloud.rev, 3);
  await A.context.close(); await B.context.close();
});

test("réponse perdue sur le même téléphone : pas de faux conflit, rien n'est perdu", async () => {
  const F = fakeSupabase(), A = await phone(F);
  await A.page.evaluate(() => cloudBackup(true));                                   // rév. 1
  // l'envoi suivant arrive au serveur, mais la réponse se perd (app mise en veille) : le téléphone reste en rév. 1
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-21', kg: 80 }); save(); });
  const P = await A.page.evaluate(async () => { const P = backupPayload(); return { P, h: await backupHash(P), kh: await keyHash(state.cloud.key), d: deviceId() }; });
  const k = Object.keys(F.rows)[0];
  F.rows[k] = { ...F.rows[k], prev: { ...F.rows[k] }, data: P.P, rev: 2, at: new Date().toISOString(), device: P.d, hash: P.h };
  // plus tard, nouvelle séance et sauvegarde : le serveur voit une base en retard… mais c'est le même téléphone
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-22', kg: 81 }); save(); return cloudBackup(true); });
  const c = await A.page.evaluate(() => state.cloud);
  assert.equal(c.conflict, null, 'aucun conflit affiché'); assert.equal(c.rev, 3);
  assert.deepEqual(F.rows[k].data.state.weights.map(w => w.kg), [80, 81]);
  assert.equal(F.rows[k].prev.rev, 2, 'la version remplacée reste en « précédente »');
  await A.context.close();
});

test("conflit déjà affiché par une ancienne version alors qu'il venait de ce téléphone : réglé tout seul", async () => {
  const F = fakeSupabase(), A = await phone(F);
  await A.page.evaluate(() => cloudBackup(true));
  const d = await A.page.evaluate(() => deviceId()), k = Object.keys(F.rows)[0];
  F.rows[k] = { ...F.rows[k], prev: { ...F.rows[k] }, rev: 2, device: d, hash: 'x' };
  await A.page.evaluate(() => { state.cloud.conflict = { rev: 2, at: Date.now() }; state.weights.push({ date: '2026-12-22', kg: 81 }); save(); return cloudBackup(true); });
  assert.equal(await A.page.evaluate(() => state.cloud.conflict), null);
  assert.equal(F.rows[k].rev, 3);
  await A.context.close();
});

test('restaurer la version précédente : elle redevient la dernière, sans conflit', async () => {
  const F = fakeSupabase(), { context, page } = await phone(F);
  await page.evaluate(() => cloudBackup(true));
  await page.evaluate(() => { state.sessions = []; save(); return cloudBackup(true); });   // « oups » : tout effacé puis sauvegardé
  await page.evaluate(k => cloudRestore(k, 'prev'), KEY);
  await page.waitForFunction(() => state.cloud.rev === 3);
  assert.equal(await page.evaluate(() => state.sessions.length), 1);
  assert.equal(Object.values(F.rows)[0].data.state.sessions.length, 1);
  await context.close();
});

test('serveur pas encore mis à jour (fonction absente) : ancienne méthode, comme avant', async () => {
  const F = fakeSupabase(); F.noV2 = true;
  const { context, page } = await phone(F);
  await page.evaluate(() => cloudBackup(true));
  assert.ok(F.calls.includes('save_backup'));
  assert.equal(await page.evaluate(() => state.cloud.error), null);
  const B = await openApp(browser, srv.url, { supabase: F.handler, state: baseState() });
  await B.page.evaluate(k => cloudRestore(k), KEY);
  assert.equal(await B.page.evaluate(() => state.sessions.length), 1);
  await context.close(); await B.context.close();
});

test('panne réseau / serveur : nouvelles tentatives, puis message clair (jamais le texte brut)', async () => {
  const F = fakeSupabase(), { context, page } = await phone(F);
  F.fail = [{ path: '/rest/v1/rpc/backup_save', abort: true }, { path: '/rest/v1/rpc/backup_save', status: 503 }];
  await page.evaluate(() => cloudBackup(true));
  assert.equal(saves(F), 3, '2 échecs puis succès'); assert.equal(await page.evaluate(() => state.cloud.rev), 1);
  F.fail = [1, 2, 3].map(() => ({ path: '/rest/v1/rpc/backup_save', status: 500, message: 'relation "x" does not exist' }));
  await page.evaluate(() => { state.weights.push({ date: '2026-12-20', kg: 80 }); save(); return cloudBackup(true); });
  const err = await page.evaluate(() => state.cloud.error);
  assert.match(err, /Sauvegarde cloud impossible/); assert.doesNotMatch(err, /relation|500|Serveur/);
  await page.evaluate(() => { ui.tab = 'reglages'; render(); });
  assert.doesNotMatch(await page.locator('#view').innerText(), /relation "x"/);
  await context.close();
});

test("session expirée : nouveau jeton et requête rejouée ; panne de l'authentification : PAS de nouveau compte", async () => {
  const F = fakeSupabase();
  const { context, page } = await phone(F, { sync: { enabled: false, auth: { access: 'old', refresh: 'r-old', exp: Date.now() + 3600e3 } } });
  F.fail = [{ path: '/rest/v1/rpc/backup_save', status: 401, message: 'JWT expired' }];
  await page.evaluate(() => cloudBackup(true));
  assert.equal(await page.evaluate(() => state.cloud.rev), 1, 'rejouée après rafraîchissement');
  assert.equal(await page.evaluate(() => state.sync.auth.access), 'a-ref');
  assert.equal(F.signups, 0, 'même compte');
  // le serveur d'authentification tombe : on n'en crée surtout pas un nouveau (le code ami serait perdu)
  F.tokenStatus = 503;
  await page.evaluate(() => { state.sync.auth.exp = 0; state.weights.push({ date: '2026-12-20', kg: 80 }); save(); return cloudBackup(true); });
  assert.equal(F.signups, 0, 'aucun nouveau compte pendant une panne');
  assert.match(await page.evaluate(() => state.cloud.error), /Sauvegarde cloud impossible/);
  assert.equal(await page.evaluate(() => state.sync.auth.refresh), 'r-ref', 'jeton de reconnexion conservé');
  // jeton vraiment refusé (révoqué) : là seulement, nouveau compte
  F.tokenStatus = 400;
  await page.evaluate(() => cloudBackup(true));
  assert.equal(F.signups, 1);
  await context.close();
});

test('messages : chaque catégorie a un texte français clair', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: baseState() });
  const r = await page.evaluate(() => ({
    offline: (() => { const e = new AppError('offline', 'TypeError: Load failed'); return userMsg(e); })(),
    session: userMsg(new AppError(errKind(401, null, 'JWT expired'), 'Serveur 401 : JWT expired')),
    missing: userMsg(new AppError(errKind(404, 'PGRST202', 'Could not find the function'), 'x')),
    busy: userMsg(new AppError(errKind(429, null, ''), 'x')),
    server: userMsg(new AppError(errKind(503, null, 'upstream'), 'Serveur 503 : upstream')),
    sync: userMsg(new AppError(errKind(500, 'XX000', 'internal'), 'x'), 'sync'),
    backup: userMsg(new AppError('network', 'x'), 'backup'),
    conflict: userMsg(new AppError('conflict', 'x')),
    refused: userMsg(new AppError(errKind(400, 'P0001', 'trop de commentaires, réessaie plus tard'), 'trop de commentaires, réessaie plus tard')),
    bug: userMsg(new TypeError("Cannot read properties of undefined (reading 'w')")),
    appMsg: userMsg(new Error('Code ami invalide (10 caractères)')),
  }));
  assert.match(r.offline, /Pas de connexion/);
  assert.match(r.session, /session a expiré/);
  assert.match(r.missing, /pas encore installée/);
  assert.match(r.busy, /Trop de demandes/);
  assert.match(r.server, /souci temporaire/);
  assert.match(r.sync, /synchro/);
  assert.match(r.backup, /Sauvegarde cloud impossible/);
  assert.match(r.conflict, /plus récente/);
  assert.equal(r.refused, 'Trop de commentaires, réessaie plus tard.');
  assert.match(r.bug, /inattendue/); assert.doesNotMatch(r.bug, /undefined/);
  assert.equal(r.appMsg, 'Code ami invalide (10 caractères)');
  await context.close();
});
