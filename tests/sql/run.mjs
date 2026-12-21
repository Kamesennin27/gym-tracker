/* Contrôle des migrations SQL sur un vrai PostgreSQL 16 (imitation minimale de Supabase : tests/sql/stub.sql).
   1. base neuve → toutes les migrations dans l'ordre ;
   2. tests/sql/*.test.sql (assertions) ;
   3. retour arrière (supabase/rollbacks/*.down.sql) puis ré-application : les migrations réversibles le sont vraiment.
   Connexion : variables PG* habituelles (PGHOST, PGPORT, PGUSER, PGPASSWORD). */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIG = path.join(ROOT, 'supabase/migrations'), RB = path.join(ROOT, 'supabase/rollbacks'), T = path.join(ROOT, 'tests/sql');
const db = 'gt_test_' + process.pid;
const psql = (args, input) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const run = (file, sql) => {
  try { psql(['-d', db], sql); }
  catch (e) { console.error(`✗ ${file}\n${(e.stderr || e.message).trim()}`); cleanup(); process.exit(1); }
};
// les extensions Supabase (pg_net, pg_cron) sont imitées par stub.sql
const strip = sql => sql.replace(/^create extension .*$/gim, '-- (extension imitée)');
function cleanup() { try { psql(['-d', 'postgres', '-c', `drop database if exists ${db} with (force)`]); } catch (e) { /* rien */ } }

psql(['-d', 'postgres', '-c', `create database ${db}`]);
let n = 0;
try {
  run('stub.sql', fs.readFileSync(path.join(T, 'stub.sql'), 'utf8'));
  const migs = fs.readdirSync(MIG).filter(f => /^\d{14}_[a-z0-9_]+\.sql$/.test(f)).sort();
  const bad = fs.readdirSync(MIG).filter(f => !/^\d{14}_[a-z0-9_]+\.sql$/.test(f));
  if (bad.length) { console.error('✗ noms de migration invalides :', bad.join(', ')); process.exit(1); }
  for (const f of migs) { run(f, strip(fs.readFileSync(path.join(MIG, f), 'utf8'))); n++; }
  console.log(`✓ ${n} migrations appliquées sur une base neuve`);

  const tests = fs.readdirSync(T).filter(f => f.endsWith('.test.sql')).sort();
  for (const f of tests) { run(f, fs.readFileSync(path.join(T, f), 'utf8')); console.log(`✓ ${f}`); }

  // réversibilité : down puis up, puis les tests à nouveau
  const downs = fs.existsSync(RB) ? fs.readdirSync(RB).filter(f => f.endsWith('.down.sql')).sort().reverse() : [];
  for (const f of downs) {
    const up = f.replace(/\.down\.sql$/, '.sql');
    if (!migs.includes(up)) { console.error(`✗ ${f} : migration ${up} introuvable`); process.exit(1); }
    run(f, fs.readFileSync(path.join(RB, f), 'utf8'));
    run(up + ' (ré-application)', strip(fs.readFileSync(path.join(MIG, up), 'utf8')));
    console.log(`✓ ${f} : retour arrière puis ré-application`);
  }
  for (const f of tests) run(f + ' (après ré-application)', fs.readFileSync(path.join(T, f), 'utf8'));
  if (downs.length) console.log('✓ tests SQL repassés après ré-application');
} finally { cleanup(); }
