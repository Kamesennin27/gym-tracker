/* Environnement d'intégration : PostgreSQL (base jetable) + VRAI PostgREST (le serveur d'API de Supabase)
   + une petite passerelle locale qui imite seulement l'authentification anonyme de Supabase (jetons JWT signés
   avec un secret de test, vérifiés par PostgREST lui-même). Aucune donnée de production, aucun réseau externe.
   Prérequis : variables PG* (comme tests/sql/run.mjs) et le binaire PostgREST (POSTGREST_BIN, sinon
   ~/.cache/gt-postgrest/postgrest — téléchargé par tests/integration/get-postgrest.sh). */
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../helpers.mjs';

export const PGRST_BIN = process.env.POSTGREST_BIN || path.join(os.homedir(), '.cache/gt-postgrest/postgrest');
export const available = () => !!process.env.PGHOST && fs.existsSync(PGRST_BIN);
const JWT_SECRET = 'gt-integration-secret-' + 'x'.repeat(32);   // test uniquement
const b64u = b => Buffer.from(b).toString('base64url');
export function jwt(claims) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), p = b64u(JSON.stringify(claims));
  return `${h}.${p}.${createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url')}`;
}
const psql = (db, sql) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', db, '-At'], { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });

/** Lance l'environnement. Renvoie { url, sql(q), signups, stop() }. */
export async function startStack() {
  const db = 'gt_int_' + process.pid;
  psql('postgres', `drop database if exists ${db} with (force); create database ${db};`);
  // rôles comme chez Supabase (le rôle de connexion de PostgREST endosse anon / authenticated / service_role)
  psql(db, `do $$ begin create role gt_authenticator login noinherit password 'gt'; exception when duplicate_object then null; end $$;`);
  psql(db, fs.readFileSync(path.join(ROOT, 'tests/sql/stub.sql'), 'utf8') + `
    grant anon, authenticated, service_role to gt_authenticator;
    -- auth.uid() comme chez Supabase : l'identifiant vient du jeton vérifié par PostgREST
    create or replace function auth.uid() returns uuid language sql stable as $f$
      select coalesce(nullif(current_setting('request.uid', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $f$;
    -- droits par défaut de Supabase : les tables et fonctions sont ouvertes aux rôles, la protection vient des RLS / revoke
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`);
  const MIG = path.join(ROOT, 'supabase/migrations');
  for (const f of fs.readdirSync(MIG).filter(f => f.endsWith('.sql')).sort())
    psql(db, fs.readFileSync(path.join(MIG, f), 'utf8').replace(/^create extension .*$/gim, ''));

  // PostgREST
  const free = () => new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const pport = await free();
  const host = process.env.PGHOST || 'localhost';
  const uri = host.startsWith('/')
    ? `postgres://gt_authenticator:gt@/${db}?host=${encodeURIComponent(host)}&port=${process.env.PGPORT || 5432}`
    : `postgres://gt_authenticator:gt@${host}:${process.env.PGPORT || 5432}/${db}`;
  const pg = spawn(PGRST_BIN, [], { env: { ...process.env, PGRST_DB_URI: uri, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon',
    PGRST_JWT_SECRET: JWT_SECRET, PGRST_SERVER_PORT: String(pport), PGRST_SERVER_HOST: '127.0.0.1', PGRST_LOG_LEVEL: 'crit' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let pgLog = ''; pg.stdout.on('data', d => { pgLog += d; }); pg.stderr.on('data', d => { pgLog += d; });
  for (let i = 0; ; i++) {
    try { const r = await fetch(`http://127.0.0.1:${pport}/`); if (r.ok) break; } catch (e) { /* pas encore prêt */ }
    if (i > 100 || pg.exitCode != null) throw new Error('PostgREST ne démarre pas :\n' + pgLog);
    await new Promise(r => setTimeout(r, 100));
  }

  // passerelle « Supabase » : /auth/v1 (anonyme) + /rest/v1 → PostgREST
  const refresh = new Map(), S = { signups: 0, refreshOk: true };
  const token = uid => ({ access_token: jwt({ sub: uid, role: 'authenticated', aud: 'authenticated', is_anonymous: true, exp: Math.floor(Date.now() / 1000) + 3600 }),
    refresh_token: (() => { const r = randomUUID(); refresh.set(r, uid); return r; })(), expires_in: 3600 });
  const gw = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks), u = new URL(req.url, 'http://x');
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (u.pathname === '/auth/v1/signup') {
      const uid = randomUUID(); psql(db, `insert into auth.users (id) values ('${uid}');`); S.signups++;
      return send(200, token(uid));
    }
    if (u.pathname === '/auth/v1/token') {
      const j = JSON.parse(body.toString() || '{}'), uid = refresh.get(j.refresh_token);
      if (!S.refreshOk || !uid) return send(400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
      refresh.delete(j.refresh_token); return send(200, token(uid));
    }
    if (u.pathname.startsWith('/rest/v1/')) {
      const headers = { 'content-type': req.headers['content-type'] || 'application/json' };
      for (const h of ['authorization', 'prefer', 'accept']) if (req.headers[h]) headers[h] = req.headers[h];
      if (headers.authorization && !headers.authorization.startsWith('Bearer ey')) delete headers.authorization;   // clé publiable seule → anon
      const r = await fetch(`http://127.0.0.1:${pport}${u.pathname.slice(8)}${u.search}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/json' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    send(404, { message: 'inconnu' });
  });
  await new Promise(r => gw.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${gw.address().port}`, S,
    sql: q => psql(db, q).trim(),
    async stop() { gw.close(); pg.kill(); await new Promise(r => setTimeout(r, 200)); try { psql('postgres', `drop database if exists ${db} with (force)`); } catch (e) { /* rien */ } },
  };
}

/** Pour newContext / openApp : les requêtes de l'app vers https://sb.test vont à la passerelle locale.
    hook(path, body) peut renvoyer 'abort-after' (la requête est faite, la réponse est perdue) ou 'abort' (rien n'est fait). */
export function forward(stack, hook) {
  return async (route, req) => {
    const u = new URL(req.url()), what = hook ? await hook(u.pathname, req.postData()) : null;
    try {
      if (what === 'abort') return await route.abort('failed');
      const r = await route.fetch({ url: stack.url + u.pathname + u.search });
      if (what === 'abort-after') return await route.abort('failed');
      return await route.fulfill({ response: r });
    } catch (e) {
      // téléphone de test fermé pendant une requête de fond : sans importance
      if (!/closed|disposed/i.test(String(e && e.message))) throw e;
    }
  };
}
