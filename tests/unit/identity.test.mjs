/* Identité sociale côté app : import, export, restauration, nouveau téléphone, perte de session, échecs.
   Faux Supabase qui suit les mêmes règles que supabase/migrations/20261222000200_identity_transfer.sql
   (testée à part sur PostgreSQL, et de bout en bout dans tests/integration). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startServer, launch, openApp, baseState, sess } from '../helpers.mjs';

let srv, browser;
before(async () => { srv = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await srv?.close(); });

const sha = s => createHash('sha256').update(s).digest('hex');
function fakeSupabase({ claimFns = true } = {}) {
  const F = { uids: {}, n: 0, profiles: {}, claims: {}, transfers: [], backups: {}, calls: [], signups: 0, refreshOk: true };
  F.handler = async (route, req) => {
    const u = new URL(req.url()), p = u.pathname, body = req.postData() ? JSON.parse(req.postData()) : {};
    const fn = p.replace('/rest/v1/rpc/', ''); F.calls.push(fn);
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const me = F.uids[(req.headers().authorization || '').replace('Bearer ', '')];
    if (p === '/auth/v1/signup') { F.signups++; const n = ++F.n; F.uids['a' + n] = 'uid-' + n; return json({ access_token: 'a' + n, refresh_token: 'r' + n, expires_in: 3600 }); }
    if (p === '/auth/v1/token') {
      const n = String(body.refresh_token).slice(1);
      return F.refreshOk && F.uids['a' + n] ? json({ access_token: 'a' + n, refresh_token: 'r' + n, expires_in: 3600 }) : json({ error: 'invalid_grant' }, 400);
    }
    if (!me) return json({ message: 'JWT expired' }, 401);
    if (p === '/rest/v1/profiles' && req.method() === 'POST') {
      const P = F.profiles[body.id];
      if (P && P.owner !== me) return json({ code: '42501', message: 'new row violates row-level security policy for table "profiles"' }, 403);
      F.profiles[body.id] = { owner: me, data: body.data }; return route.fulfill({ status: 201, body: '' });
    }
    if (['claim_set', 'claim_profile', 'claim_status'].includes(fn) && !claimFns) return json({ code: 'PGRST202', message: 'Could not find the function' }, 404);
    if (fn === 'claim_set') {
      const P = F.profiles[body.p_code];
      if (!P || P.owner !== me) return json({ ok: false, reason: 'owner' });
      const t = F.transfers.filter(x => x.code === body.p_code).at(-1);
      if (F.claims[body.p_code] === body.p_hash) return json({ ok: true, same: true });
      if (t && t.kind === 'claim' && t.to === me && !t.old) return json({ ok: false, reason: 'cooldown', until: new Date(Date.now() + 7 * 864e5).toISOString() });
      F.claims[body.p_code] = body.p_hash; return json({ ok: true });
    }
    if (fn === 'claim_profile') {
      const P = F.profiles[body.p_code], h = F.claims[body.p_code];
      if (!P) return json({ ok: false, reason: 'unknown' });
      if (!h) return json({ ok: false, reason: 'nosecret' });
      if (sha('gt-claim:' + body.p_secret) !== h) return json({ ok: false, reason: 'secret' });
      if (P.owner === me) return json({ ok: true, kind: 'already' });
      const t = F.transfers.filter(x => x.code === body.p_code).at(-1);
      let kind = 'claim';
      if (t && !t.old) { if (t.kind === 'claim' && t.from === me) kind = 'revert'; else return json({ ok: false, reason: 'cooldown' }); }
      F.transfers.push({ code: body.p_code, from: P.owner, to: me, kind, at: new Date().toISOString() });
      P.owner = me; return json({ ok: true, kind });
    }
    if (fn === 'claim_status') {
      const t = F.transfers.filter(x => x.code === body.p_code).at(-1);
      if (!t || t.from !== me) return json({ moved: false });
      return json({ moved: true, at: t.at, kind: t.kind, revert_until: t.kind === 'claim' ? new Date(Date.now() + 7 * 864e5).toISOString() : null });
    }
    if (fn === 'backup_save') {
      const b = F.backups[body.key_hash];
      F.backups[body.key_hash] = { data: body.payload, rev: (b ? b.rev : 0) + 1 };
      return json({ status: 'ok', rev: F.backups[body.key_hash].rev, at: new Date().toISOString() });
    }
    if (fn === 'backup_load') { const b = F.backups[body.key_hash]; return json(b ? { slot: 'cur', data: b.data, rev: b.rev, at: new Date().toISOString(), versions: [] } : null); }
    if (fn === 'get_profiles') return json((body.ids || []).filter(c => F.profiles[c]).map(c => ({ id: c, data: F.profiles[c].data })));
    if (p === '/rest/v1/follows') return route.fulfill({ status: 201, body: '' });
    return json([]);
  };
  return F;
}
const KEY = 'ABCDEFGHJKMNPQRS';
const friend = { id: 'pid-ami', name: 'Ami', syncCode: 'AMI0000001', at: 1, s: [] };
const phoneA = (F, extra = {}) => openApp(browser, srv.url, { supabase: F.handler, state: baseState({
  sessions: [sess(3, [{ name: 'Squat', sets: [[100, 5]] }])], friends: [friend],
  extra: { sync: { enabled: true, code: 'AAAAAAAAAA' }, cloud: { key: KEY, at: null }, ...extra } }) });
const fresh = F => openApp(browser, srv.url, { supabase: F.handler, state: baseState() });
const claims = F => F.calls.filter(c => c === 'claim_profile').length;

test("le téléphone enregistre l'empreinte de son secret ; l'export n'emporte ni jeton ni secret", async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); });
  const sy = await A.page.evaluate(() => state.sync);
  assert.match(sy.xfer.s, /^[0-9a-f]{64}$/);
  assert.equal(F.claims.AAAAAAAAAA, sha('gt-claim:' + sy.xfer.s), 'seule l\'empreinte part au serveur');
  assert.ok(!F.calls.includes('claim_profile'));
  const [dl] = await Promise.all([A.page.waitForEvent('download'), A.page.evaluate(() => actions.export())]);
  const file = JSON.parse(await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8'));
  assert.equal(file.data.sync.code, 'AAAAAAAAAA');
  assert.equal(file.data.sync.xfer, undefined, 'pas de secret dans l\'export');
  assert.equal(file.data.sync.auth, undefined);
  // la sauvegarde cloud, elle, garde le secret (protégée par la clé de récupération)
  await A.page.evaluate(() => cloudBackup(true));
  const b = Object.values(F.backups)[0].data.state.sync;
  assert.equal(b.xfer.s, sy.xfer.s); assert.equal(b.auth, undefined); assert.equal(b.claim, undefined);
  await A.context.close();
});

test("import d'un fichier : le compte du téléphone est gardé, aucun transfert d'identité", async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(() => pushProfile());
  const before = await A.page.evaluate(() => ({ auth: state.sync.auth.access, s: state.sync.xfer && state.sync.xfer.s }));
  const signups = F.signups;
  // fichier exporté par un AUTRE téléphone (autre code ami)
  const other = { app: 'gym-tracker', version: 3, data: { ...JSON.parse(JSON.stringify(baseState())), sync: { enabled: true, code: 'BBBBBBBBBB', claim: { code: 'BBBBBBBBBB' } } } };
  F.profiles.BBBBBBBBBB = { owner: 'uid-autre', data: {} }; F.claims.BBBBBBBBBB = sha('gt-claim:x');
  await A.page.evaluate(j => importFile(new File([j], 'x.json')), JSON.stringify(other));
  const after = await A.page.evaluate(() => ({ auth: state.sync.auth && state.sync.auth.access, s: state.sync.xfer && state.sync.xfer.s, claim: state.sync.claim }));
  assert.equal(after.auth, before.auth, 'même compte qu\'avant l\'import');
  assert.equal(after.s, before.s, 'le secret de ce téléphone est gardé');
  await A.page.evaluate(() => pushProfile());
  assert.equal(F.signups, signups, 'aucun compte créé par accident');
  assert.equal(claims(F), 0, 'jamais de récupération automatique après un import');
  assert.equal(F.profiles.BBBBBBBBBB.owner, 'uid-autre', 'la fiche de l\'autre téléphone est intacte');
  await A.context.close();
});

test('restauration sur le même téléphone : le code ami est gardé', async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await cloudBackup(true); });
  await A.page.evaluate(k => cloudRestore(k), KEY);
  assert.equal(await A.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  assert.equal(claims(F), 0); assert.equal(Object.keys(F.profiles).length, 1, 'aucune fiche orpheline créée');
  await A.context.close();
});

test('nouveau téléphone : récupération sur confirmation, puis l\'ancien voit le transfert et peut reprendre', async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); await cloudBackup(true); });
  const secret = await A.page.evaluate(() => state.sync.xfer.s);
  // B : nouveau téléphone, restaure ; la question est posée (confirm accepté par le test)
  const B = await fresh(F);
  const asked = [];
  B.page.on('dialog', d => asked.push(d.message()));
  await B.page.evaluate(k => cloudRestore(k), KEY);
  assert.ok(asked.some(m => /identité sociale/.test(m)), 'la récupération est DEMANDÉE');
  assert.equal(await B.page.evaluate(() => state.sync.code), 'AAAAAAAAAA', 'B garde le code ami');
  const uidB = F.profiles.AAAAAAAAAA.owner;
  assert.notEqual(uidB, 'uid-1');
  assert.equal(F.transfers.length, 1);
  // A publie : refusé → nouveau code, et il apprend que son code est parti
  await A.page.evaluate(() => pushProfile());
  const a = await A.page.evaluate(() => ({ code: state.sync.code, claim: state.sync.claim }));
  assert.notEqual(a.code, 'AAAAAAAAAA');
  assert.ok(a.claim && a.claim.moved, 'transfert signalé sur l\'ancien téléphone');
  await A.page.evaluate(() => { ui.tab = 'amis'; render(); });
  assert.match(await A.page.locator('.sync-card').innerText(), /changé de téléphone/);
  // « ce n'était pas moi » : A reprend, le secret est changé
  await A.page.evaluate(() => actions['claim-go']());
  assert.equal(await A.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  assert.equal(F.profiles.AAAAAAAAAA.owner, 'uid-1');
  const s2 = await A.page.evaluate(() => state.sync.xfer.s);
  assert.notEqual(s2, secret, 'secret renouvelé après la reprise');
  assert.equal(F.claims.AAAAAAAAAA, sha('gt-claim:' + s2));
  // B perd la main : nouveau code, rien d'effacé
  await B.page.evaluate(() => pushProfile());
  assert.notEqual(await B.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  await A.context.close(); await B.context.close();
});

test("après une récupération, le secret est renouvelé une fois les 7 jours passés : l'ancien téléphone ne peut plus reprendre", async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); await cloudBackup(true); });
  const secret = await A.page.evaluate(() => state.sync.xfer.s);
  const B = await fresh(F);
  await B.page.evaluate(k => cloudRestore(k), KEY);
  const uidB = F.profiles.AAAAAAAAAA.owner;
  const ra = await B.page.evaluate(() => state.sync.xfer.renewAt);
  assert.ok(ra > Date.now() + 6.9 * 864e5, 'renouvellement prévu après le délai de reprise');
  // pendant les 7 jours : le serveur refuse (l'ancien propriétaire peut encore reprendre), on réessaie plus tard
  await B.page.evaluate(() => { state.sync.xfer.renewAt = 1; state.sync.pushedAt = 0; return pushProfile(); });
  await B.page.waitForFunction(() => state.sync.xfer.renewAt > Date.now());
  assert.equal(await B.page.evaluate(() => state.sync.xfer.s), secret, 'secret inchangé pendant le délai');
  // après 7 jours : renouvelé, et la sauvegarde cloud porte le nouveau
  F.transfers.forEach(t => { t.old = true; });
  await B.page.evaluate(() => { state.sync.xfer.renewAt = 1; state.sync.pushedAt = 0; return pushProfile(); });
  await B.page.waitForFunction(s => state.sync.xfer.s !== s, secret);
  const s2 = await B.page.evaluate(() => state.sync.xfer.s);
  assert.equal(F.claims.AAAAAAAAAA, sha('gt-claim:' + s2));
  assert.equal(await B.page.evaluate(() => state.sync.xfer.renewAt), undefined);
  // l'ancien téléphone (ou quiconque a l'ancien secret) échoue
  await A.page.evaluate(() => pushProfile());
  await A.page.evaluate(() => { state.sync.claim = { code: 'AAAAAAAAAA', at: Date.now() }; return claimIdentity(); });
  assert.equal(F.profiles.AAAAAAAAAA.owner, uidB, 'le code reste sur le nouveau téléphone');
  assert.equal(F.transfers.length, 1, 'aucun nouveau transfert');
  assert.ok(await A.page.evaluate(() => state.sync.noClaim.includes('AAAAAAAAAA')));
  await A.context.close(); await B.context.close();
});

test('nouveau téléphone, « Plus tard » : nouveau code, la récupération reste proposée, rien d\'automatique', async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); await cloudBackup(true); });
  const B = await fresh(F);
  await B.page.evaluate(() => { const c = window.confirm; window.confirm = m => (/identité sociale/.test(m) ? false : c.call(window, m)); });   // « Plus tard »
  await B.page.evaluate(k => cloudRestore(k), KEY);
  const b = await B.page.evaluate(() => state.sync);
  assert.notEqual(b.code, 'AAAAAAAAAA'); assert.equal(b.claim.code, 'AAAAAAAAAA');
  assert.equal(claims(F), 0); assert.equal(F.profiles.AAAAAAAAAA.owner, 'uid-1', 'A toujours propriétaire');
  await B.page.evaluate(() => { ui.tab = 'amis'; render(); });
  assert.match(await B.page.locator('.sync-card').innerText(), /Récupérer ton code ami/);
  // plus tard, bouton explicite
  await B.page.evaluate(() => { window.confirm = () => true; return actions['claim-go'](); });
  assert.equal(await B.page.evaluate(() => state.sync.code), 'AAAAAAAAAA');
  assert.equal(claims(F), 1);
  await A.context.close(); await B.context.close();
});

test('connexion perdue sur le même téléphone : nouveau compte, récupération proposée et réussie', async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); });
  F.refreshOk = false;
  // (un envoi de fond peut être en cours avec l'ancien jeton : on attend qu'il finisse)
  await A.page.evaluate(async () => { while (pushing) await pushing; state.sync.auth.exp = 0; state.sync.pushedAt = 0; await pushProfile(); });
  let s = await A.page.evaluate(() => state.sync);
  assert.notEqual(s.code, 'AAAAAAAAAA'); assert.equal(s.claim.code, 'AAAAAAAAAA'); assert.ok(!s.claim.moved);
  assert.equal(claims(F), 0, 'rien d\'automatique');
  F.refreshOk = true;
  await A.page.evaluate(() => actions['claim-go']());
  s = await A.page.evaluate(() => state.sync);
  assert.equal(s.code, 'AAAAAAAAAA'); assert.equal(s.claim, null);
  await A.context.close();
});

test('échec de récupération (secret renouvelé ailleurs) : rien ne change, message clair', async () => {
  const F = fakeSupabase(), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await new Promise(r => setTimeout(r, 300)); await cloudBackup(true); });
  F.claims.AAAAAAAAAA = sha('gt-claim:autre');   // renouvelé depuis l'ancien téléphone
  const B = await fresh(F);
  const msgs = []; B.page.on('dialog', d => msgs.push(d.message()));
  await B.page.evaluate(k => cloudRestore(k), KEY);
  assert.equal(F.profiles.AAAAAAAAAA.owner, 'uid-1', 'propriétaire inchangé');
  const b = await B.page.evaluate(() => state.sync);
  assert.notEqual(b.code, 'AAAAAAAAAA'); assert.equal(b.claim, null);
  assert.ok(msgs.some(m => /autre secret/.test(m)));
  assert.equal(await B.page.evaluate(() => state.sessions.length), 1, 'données restaurées malgré tout');
  await A.context.close(); await B.context.close();
});

test('serveur sans la migration : comportement d\'avant (nouveau code), aucune erreur', async () => {
  const F = fakeSupabase({ claimFns: false }), A = await phoneA(F);
  await A.page.evaluate(async () => { await pushProfile(); await cloudBackup(true); });
  const B = await fresh(F);
  await B.page.evaluate(k => cloudRestore(k), KEY);
  const b = await B.page.evaluate(() => state.sync);
  assert.notEqual(b.code, 'AAAAAAAAAA'); assert.ok(!b.claim);
  assert.deepEqual(B.page.errors, []);
  await A.context.close(); await B.context.close();
});
