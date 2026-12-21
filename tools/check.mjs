/* Contrôles de cohérence du projet (sans navigateur). Lancé par `npm run check` et par la CI.
   Échoue (code 1) au premier problème bloquant, avec un message clair. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const errors = [], ok = m => console.log('✓ ' + m), fail = m => errors.push(m);

/* 1. Syntaxe de chaque script */
const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f);
for (const f of [...jsFiles, 'sw.js']) {
  try { new vm.Script(rd(f), { filename: f }); } catch (e) { fail(`${f} : erreur de syntaxe — ${e.message}`); }
}
ok(`syntaxe : ${jsFiles.length + 1} fichiers`);

/* 2. Scripts de la page, dans l'ordre : existent, et aucune déclaration globale en double entre fichiers */
const html = rd('index.html');
const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
scripts.filter(s => !fs.existsSync(path.join(ROOT, s))).forEach(s => fail(`index.html charge ${s}, introuvable`));
jsFiles.filter(f => !scripts.includes(f)).forEach(f => fail(`${f} n'est chargé par aucune page`));
try { new vm.Script(scripts.filter(s => s.startsWith('js/')).map(s => rd(s).replace(/^'use strict';/m, '')).join('\n;\n'), { filename: 'tous-les-scripts.js' }); ok('aucune déclaration globale en double'); }
catch (e) { fail(`déclaration en double entre scripts : ${e.message}`); }

/* 3. Pages d'installation par thème : même contenu qu'index.html (générées par tools/theme-pages.py) */
const THEMES = ['vert', 'rouge', 'glace', 'or', 'violet', 'noel', 'kawaii'];
const strip = h => [...h.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]).join(',') + '|' + (h.match(/<body>[\s\S]*<\/body>/) || [''])[0].replace(/icon-192-[a-z]+\.png/g, 'icon-192.png').replace(/<script>window\.FORCE_THEME[^<]*<\/script>\s*/, '');
for (const t of THEMES) {
  if (!fs.existsSync(path.join(ROOT, t + '.html'))) { fail(`${t}.html manquant`); continue; }
  if (strip(rd(t + '.html')) !== strip(html)) fail(`${t}.html n'est plus à jour : lancer python3 tools/theme-pages.py`);
}
ok(`${THEMES.length} pages de thème`);

/* 4. Service worker : version, précache complet */
const sw = rd('sw.js');
const VERSION = (sw.match(/const VERSION = '([^']+)'/) || [])[1], CACHE = (sw.match(/const CACHE = '([^']+)'/) || [])[1];
const APP = (rd('js/core.js').match(/const APP_VERSION = '([^']+)'/) || [])[1];
if (!VERSION || !CACHE) fail('sw.js : VERSION ou CACHE introuvable');
if (VERSION !== APP) fail(`sw.js VERSION (${VERSION}) ≠ APP_VERSION de js/core.js (${APP})`);
const pkg = JSON.parse(rd('package.json'));
if (pkg.version !== APP) fail(`package.json version (${pkg.version}) ≠ APP_VERSION (${APP})`);
const WN = (rd('js/cardio.js').match(/const WN_LOG = \[\s*\{ v: '([^']+)'/) || [])[1];
if (WN && WN !== APP && !/^\d+\.\d+\.\d+$/.test(WN)) fail('WN_LOG : version illisible');
const ASSETS = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, '') || './');
ASSETS.filter(a => a !== './' && !fs.existsSync(path.join(ROOT, a))).forEach(a => fail(`sw.js précache ${a}, introuvable`));
if (new Set(ASSETS).size !== ASSETS.length) fail('sw.js : fichier en double dans ASSETS');
const needed = ['index.html', 'styles.css', 'manifest.webmanifest', ...scripts.filter(s => s.startsWith('js/')), ...THEMES.map(t => t + '.html')];
needed.filter(n => !ASSETS.includes(n)).forEach(n => fail(`sw.js : ${n} n'est pas précaché (l'app ne marcherait pas hors ligne)`));
ok(`service worker ${CACHE} (${VERSION}) : ${ASSETS.length} fichiers précachés`);

/* 5. Mise en ligne : un fichier précaché a changé → CACHE doit changer (sinon les téléphones ne le reçoivent jamais) */
const base = process.env.BASE_SHA && !/^0+$/.test(process.env.BASE_SHA) ? process.env.BASE_SHA : 'HEAD~1';
try {
  execSync(`git -C "${ROOT}" cat-file -e ${base}^{commit}`, { stdio: 'ignore' });
  const changed = execSync(`git -C "${ROOT}" diff --name-only ${base} -- .`, { encoding: 'utf8' }).split('\n').filter(Boolean);
  const oldSw = execSync(`git -C "${ROOT}" show ${base}:sw.js`, { encoding: 'utf8' });
  const oldCache = (oldSw.match(/const CACHE = '([^']+)'/) || [])[1];
  const touched = changed.filter(f => ASSETS.includes(f));
  if (touched.length && oldCache === CACHE) fail(`fichiers de l'app modifiés (${touched.slice(0, 4).join(', ')}…) mais CACHE inchangé dans sw.js : augmente CACHE`);
  else ok(`mise en ligne : ${touched.length} fichier(s) de l'app modifié(s) depuis ${base.slice(0, 10)}${touched.length ? `, CACHE ${oldCache} → ${CACHE}` : ''}`);
} catch (e) { console.log('· contrôle de mise en ligne ignoré (pas d\'historique git)'); }

/* 6. Migrations SQL : noms, ordre, retours arrière associés */
const MIG = path.join(ROOT, 'supabase/migrations'), RB = path.join(ROOT, 'supabase/rollbacks');
const migs = fs.readdirSync(MIG);
migs.filter(f => !/^\d{14}_[a-z0-9_]+\.sql$/.test(f)).forEach(f => fail(`migration mal nommée : ${f} (AAAAMMJJhhmmss_nom.sql)`));
const stamps = migs.map(f => f.slice(0, 14));
if (new Set(stamps).size !== stamps.length) fail('deux migrations ont le même horodatage');
if (fs.existsSync(RB)) fs.readdirSync(RB).forEach(f => { if (!migs.includes(f.replace(/\.down\.sql$/, '.sql'))) fail(`retour arrière sans migration : ${f}`); });
for (const f of migs) {
  const s = fs.readFileSync(path.join(MIG, f), 'utf8');
  if (/security definer/i.test(s) && !/set search_path/i.test(s)) fail(`${f} : fonction security definer sans search_path fixé`);
  if (/grant[^;]*\bto\s+anon\b/i.test(s)) fail(`${f} : droit donné à anon (visiteur non connecté)`);
}
ok(`${migs.length} migrations`);

/* 7. Aucun secret dans le dépôt */
const tracked = execSync(`git -C "${ROOT}" ls-files`, { encoding: 'utf8' }).split('\n').filter(f => /\.(js|mjs|ts|html|sql|json|md|yml|txt)$/.test(f) && f !== 'package-lock.json');
const SECRET = [[/eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, 'jeton JWT (clé service_role ?)'], [/sb_secret_[A-Za-z0-9_-]{10,}/, 'clé secrète Supabase'], [/gsk_[A-Za-z0-9]{20,}/, 'clé Groq'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'clé privée']];
for (const f of tracked) {
  const s = rd(f);
  for (const [re, what] of SECRET) if (re.test(s)) fail(`${f} : ${what} dans le code !`);
}
if (!/key: 'sb_publishable_/.test(rd('js/config.js'))) fail('js/config.js : seule la clé publique (sb_publishable_…) est autorisée');
ok(`aucun secret dans ${tracked.length} fichiers`);

if (errors.length) { console.error('\n✗ ' + errors.join('\n✗ ')); process.exit(1); }
console.log('\nTout est cohérent.');
