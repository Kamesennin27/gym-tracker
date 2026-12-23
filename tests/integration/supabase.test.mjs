/* Intégration de bout en bout : la vraie app (Chromium) ↔ VRAI PostgREST ↔ PostgreSQL avec TOUTES les migrations.
   Vérifie ce que les tests simulés ne prouvent pas : règles RLS réelles, droits, signatures des fonctions,
   codes d'erreur réels de PostgREST, concurrence entre deux téléphones, coupure réseau, ancienne version.
   Ignoré (avec un message) si PostgreSQL ou PostgREST ne sont pas disponibles ; obligatoire dans GitHub Actions. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, baseState, sess } from '../helpers.mjs';
import { available, startStack, forward } from './stack.mjs';

const SKIP = !available() && 'PostgreSQL (PGHOST) ou PostgREST absent : voir tests/integration/get-postgrest.sh';
if (SKIP && process.env.CI) throw new Error('Intégration obligatoire en CI : ' + SKIP);
let srv, browser, ST;
before(async () => { if (SKIP) return; srv = await startServer(); browser = await launch(); ST = await startStack(); });
after(async () => { await browser?.close(); await srv?.close(); await ST?.stop(); });

const KEY = 'ABCDEFGHJKMNPQRS';
let hook = null;   // pannes réseau injectées
const phone = (state, extra = {}) => openApp(browser, srv.url, { supabase: forward(ST, (p, b) => hook && hook(p, b)), state: state || baseState(), ...extra });
const withData = (extra = {}) => baseState({ sessions: [sess(3, [{ name: 'Squat', sets: [[100, 5]] }])], extra: { cloud: { key: KEY, at: null }, ...extra } });

test('sauvegarde cloud entre deux téléphones : révisions, conflit réel, aucune donnée écrasée, choix', { skip: SKIP }, async () => {
  const A = await phone(withData());
  await A.page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });
  await A.page.evaluate(() => cloudBackup(true));
  assert.equal(await A.page.evaluate(() => state.cloud.rev), 1);
  assert.equal(await A.page.evaluate(() => state.cloud.error), null);
  // B restaure (vrai backup_load), ajoute une pesée, sauvegarde : rév. 2
  const B = await phone();
  await B.page.evaluate(async k => { await cloudRestore(k); state.weights.push({ date: '2026-12-21', kg: 79 }); save(); await cloudBackup(true); }, KEY);
  assert.equal(await B.page.evaluate(() => state.cloud.rev), 2);
  // A (resté en rév. 1) modifie : le serveur REFUSE d'écraser
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-22', kg: 81 }); save(); return cloudBackup(true); });
  const c = await A.page.evaluate(() => state.cloud);
  assert.ok(c.conflict, 'conflit détecté'); assert.equal(c.rev, 1);
  const row = JSON.parse(ST.sql(`select json_build_object('rev', rev, 'cur', data->'state'->'weights', 'cf', conflict_data->'state'->'weights')::text from public.backups`));
  assert.equal(row.rev, 2);
  assert.ok(row.cur.some(w => w.kg === 79) && !row.cur.some(w => w.kg === 81), 'la version de B est intacte');
  assert.ok(row.cf.some(w => w.kg === 81), 'celle de A est gardée à côté');
  // toutes les versions visibles depuis l'app (vraie réponse backup_load)
  await A.page.evaluate(() => { ui.tab = 'reglages'; render(); return actions['cloud-versions'](); });
  assert.equal(await A.page.locator('.cv-row').count(), 3);
  // A garde la sienne : rév. 3 ; B, au prochain envoi, détecte à son tour
  await A.page.evaluate(() => cloudBackup(true, { keepMine: true }));
  assert.equal(await A.page.evaluate(() => state.cloud.rev), 3);
  await B.page.evaluate(() => { state.weights.push({ date: '2026-12-23', kg: 78 }); save(); return cloudBackup(true); });
  assert.ok(await B.page.evaluate(() => !!state.cloud.conflict));
  // B récupère la version précédente (la sienne) : rien n'a été perdu
  await B.page.evaluate(k => cloudRestore(k, 'prev'), KEY);
  assert.ok(await B.page.evaluate(() => state.weights.some(w => w.kg === 79)));
  assert.deepEqual(A.page.errors.concat(B.page.errors), []);
  await A.context.close(); await B.context.close();
});

test('coupure réseau après écriture : nouvelle tentative sans double révision', { skip: SKIP }, async () => {
  ST.sql(`delete from public.backups`);
  const A = await phone(withData());
  await A.page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });
  await A.page.evaluate(() => cloudBackup(true));
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-24', kg: 80 }); save(); });
  let n = 0;
  hook = p => (p.endsWith('/backup_save') && n++ === 0 ? 'abort-after' : null);   // écrit, mais la réponse se perd
  await A.page.evaluate(() => cloudBackup(true));
  hook = null;
  assert.equal(n, 2, 'une nouvelle tentative a eu lieu');
  assert.equal(ST.sql(`select rev from public.backups`), '2', 'une seule révision de plus');
  const c = await A.page.evaluate(() => state.cloud);
  assert.equal(c.rev, 2); assert.equal(c.error, null); assert.ok(!c.conflict);
  await A.context.close();
});

test("réponse perdue pour de bon (app mise en veille) : la sauvegarde suivante du même téléphone passe, sans faux conflit", { skip: SKIP }, async () => {
  ST.sql(`delete from public.backups`);
  const A = await phone(withData());
  await A.page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });
  await A.page.evaluate(() => cloudBackup(true));
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-24', kg: 80 }); save(); });
  hook = p => (p.endsWith('/backup_save') ? 'abort-after' : null);   // écrit, mais aucune réponse n'arrive
  await A.page.evaluate(() => cloudBackup(true));
  hook = null;
  assert.equal(ST.sql(`select rev from public.backups`), '2');
  assert.equal(await A.page.evaluate(() => state.cloud.rev), 1, 'le téléphone croit être resté en rév. 1');
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-25', kg: 81 }); save(); return cloudBackup(true); });
  const c = await A.page.evaluate(() => state.cloud);
  assert.ok(!c.conflict, 'pas de faux conflit'); assert.equal(c.rev, 3);
  assert.equal(ST.sql(`select prev_rev || '/' || (conflict_data is null) from public.backups`), '2/true', 'rév. 2 gardée en précédente, rien de mis à part');
  await A.context.close();
});

test("ancienne version de l'app (save_backup) : la nouvelle détecte le changement, la version écrasée reste récupérable", { skip: SKIP }, async () => {
  ST.sql(`delete from public.backups`);
  const A = await phone(withData());
  await A.page.waitForFunction(() => state.settings.wnVer, null, { timeout: 15000 });
  await A.page.evaluate(() => cloudBackup(true));
  // un vieux téléphone écrit avec l'ancienne fonction (même requête que l'app v1.26)
  const old = await phone(baseState({ sessions: [], extra: { cloud: { key: KEY } } }));
  await old.page.evaluate(async k => { const kh = await keyHash(k); await sb('/rest/v1/rpc/save_backup', { method: 'POST', body: JSON.stringify({ key_hash: kh, payload: { v: 1, at: Date.now(), app: '1.26.1', state: { sessions: [], programs: [], weights: [] } } }) }); }, KEY);
  assert.equal(ST.sql(`select rev || '/' || device from public.backups`), '2/ancienne-app');
  await A.page.evaluate(() => { state.weights.push({ date: '2026-12-25', kg: 80 }); save(); return cloudBackup(true); });
  assert.ok(await A.page.evaluate(() => !!state.cloud.conflict), 'la nouvelle version ne réécrase pas en silence');
  assert.equal(ST.sql(`select jsonb_array_length(prev_data->'state'->'sessions') from public.backups`), '1', 'la version écrasée par le vieux téléphone est gardée');
  await A.context.close(); await old.context.close();
});

test("identité : nouveau téléphone, récupération sur confirmation, l'ancien est prévenu et peut reprendre (RLS réelles)", { skip: SKIP }, async () => {
  ST.sql(`delete from public.backups`);
  const A = await phone(withData({ sync: { enabled: true, code: 'AAAAAAAAAA' } }));
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 500)); await cloudBackup(true); });
  assert.equal(ST.sql(`select count(*) from public.profile_claims where code = 'AAAAAAAAAA'`), '1', 'empreinte enregistrée');
  const uidA = ST.sql(`select owner from public.profiles where id = 'AAAAAAAAAA'`);
  // A commente la séance d'un ami (vrai add_comment)
  ST.sql(`insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'); insert into public.profiles (id, owner, data) values ('FRIEND0001', '00000000-0000-0000-0000-0000000000f1', '{"name":"Ami"}')`);
  await A.page.evaluate(() => sb('/rest/v1/rpc/add_comment', { method: 'POST', body: JSON.stringify({ p_target: 'FRIEND0001', p_key: '20800|Push', p_from: 'AAAAAAAAAA', p_body: 'Bravo' }) }));
  // B restaure et accepte la récupération
  const B = await phone();
  await B.page.evaluate(k => cloudRestore(k), KEY);
  assert.equal(await B.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  const uidB = ST.sql(`select owner from public.profiles where id = 'AAAAAAAAAA'`);
  assert.notEqual(uidB, uidA);
  assert.equal(ST.sql(`select owner from public.comments where from_code = 'AAAAAAAAAA'`), uidB, 'le commentaire suit');
  assert.equal(ST.sql(`select count(*) from auth.users where id = '${uidA}'`), '1', 'ancien compte intact');
  // A publie : refus RLS réel (403) → nouveau code + encadré « changé de téléphone »
  await A.page.evaluate(() => pushProfile());
  const a = await A.page.evaluate(() => state.sync);
  assert.notEqual(a.code, 'AAAAAAAAAA'); assert.ok(a.claim && a.claim.moved);
  // « ce n'était pas moi »
  await A.page.evaluate(() => actions['claim-go']());
  assert.equal(await A.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  assert.equal(ST.sql(`select owner from public.profiles where id = 'AAAAAAAAAA'`), uidA);
  assert.equal(ST.sql(`select kind from public.identity_transfers order by id desc limit 1`), 'revert');
  assert.deepEqual(A.page.errors.concat(B.page.errors), []);
  await A.context.close(); await B.context.close();
});

test("import d'un fichier sur un téléphone synchronisé : même compte, aucun transfert (RLS réelles)", { skip: SKIP }, async () => {
  const A = await phone(withData({ sync: { enabled: true, code: 'IMPORTAAAA' } }));
  await A.page.evaluate(() => pushProfile());
  const users = ST.sql(`select count(*) from auth.users`), transfers = ST.sql(`select count(*) from public.identity_transfers`);
  const file = { app: 'gym-tracker', version: 3, data: { ...JSON.parse(JSON.stringify(baseState())), sync: { enabled: true, code: 'IMPORTAAAA' } } };
  await A.page.evaluate(j => importFile(new File([j], 'x.json')), JSON.stringify(file));
  await A.page.evaluate(() => { state.sync.pushedAt = 0; return pushProfile(); });
  assert.equal(await A.page.evaluate(() => state.sync.code), 'IMPORTAAAA', 'même code (même compte)');
  assert.equal(ST.sql(`select count(*) from auth.users`), users, 'aucun compte créé');
  assert.equal(ST.sql(`select count(*) from public.identity_transfers`), transfers);
  await A.context.close();
});

test('limites serveur et erreurs réelles : message en français, fonction absente reconnue', { skip: SKIP }, async () => {
  const A = await phone(withData());
  const r = await A.page.evaluate(async () => {
    const out = {};
    // 6 nouvelles clés dans la journée : refus avec le message SQL en français
    for (let i = 0; i < 6; i++) {
      try { await sb('/rest/v1/rpc/backup_save', { method: 'POST', body: JSON.stringify({ key_hash: String(i).repeat(64).slice(0, 64).replace(/[^0-9a-f]/g, 'a'), payload: { v: 1, state: {} }, base_rev: null, device: 'd-test', p_hash: null }) }); }
      catch (e) { out.msg = userMsg(e, 'backup'); out.kind = e.kind; }
    }
    try { await sb('/rest/v1/rpc/fonction_absente', { method: 'POST', body: '{}' }); } catch (e) { out.missing = e.kind; }
    try { await sb('/rest/v1/backups?select=id'); } catch (e) { out.direct = e.kind; }
    try { await sb('/rest/v1/rpc/ai_take_quota2', { method: 'POST', body: JSON.stringify({ p_uid: '00000000-0000-0000-0000-000000000001', p_ip: null, max_user: 999, max_ip: 999, max_all: 999 }) }); } catch (e) { out.quota = e.kind; }
    return out;
  });
  assert.match(r.msg, /trop de nouvelles sauvegardes/i); assert.equal(r.kind, 'refused');
  assert.equal(r.missing, 'missing', 'fonction absente → repli possible');
  assert.ok(['denied', 'server'].includes(r.direct), 'lecture directe des sauvegardes refusée');
  assert.ok(['denied', 'missing'].includes(r.quota), "le compteur IA n'est pas appelable depuis l'app");
  await A.context.close();
});

test('sans compte (clé publiable seule) : aucune fonction ni donnée accessible', { skip: SKIP }, async () => {
  const exec = ST.sql(`select coalesce(string_agg(p.proname, ', '), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname <> 't_ok' and has_function_privilege('anon', p.oid, 'execute')`);
  assert.equal(exec, '', 'fonctions appelables par anon : ' + exec);
  const trunc = ST.sql(`select count(*) from information_schema.role_table_grants where grantee in ('anon', 'authenticated') and table_schema = 'public' and privilege_type = 'TRUNCATE'`);
  assert.equal(trunc, '0');
  // par HTTP, comme le ferait n'importe qui avec la clé publiable
  for (const [path, body] of [['/rest/v1/rpc/get_profiles', { ids: ['AAAAAAAAAA'] }], ['/rest/v1/rpc/load_backup', { key_hash: 'a'.repeat(64) }], ['/rest/v1/rpc/claim_profile', { p_code: 'AAAAAAAAAA', p_secret: '1'.repeat(64) }]]) {
    const r = await fetch(ST.url + path, { method: 'POST', headers: { apikey: 'sb_publishable_test', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.ok(r.status === 401 || r.status === 403, `${path} sans compte : ${r.status}`);
  }
  const r = await fetch(ST.url + '/rest/v1/profiles?select=id', { headers: { apikey: 'sb_publishable_test' } });
  assert.deepEqual(r.ok ? await r.json() : [], [], 'aucune fiche lisible sans compte');
});
