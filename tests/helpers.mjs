/* Outils communs des tests : petit serveur de fichiers, navigateur, données de départ.
   Les tests chargent la vraie application dans Chromium (Playwright) et appellent ses fonctions :
   on vérifie le comportement réel, sans copie du code. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

process.env.TZ = 'Europe/Paris';   // même fuseau que le navigateur de test : les « jours » coïncident

export const ROOT = process.env.GT_ROOT ? path.resolve(process.env.GT_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

/** Serveur statique. `override(urlPath)` peut renvoyer {status, body, type} pour simuler un serveur différent. */
export function startServer(root = ROOT, { override } = {}) {
  const hits = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    let p = decodeURIComponent(u.pathname);
    hits.push(p + u.search);
    const o = override && override(p, u);
    if (o) { res.writeHead(o.status || 200, { 'Content-Type': o.type || TYPES[path.extname(p)] || 'text/plain', 'Cache-Control': 'no-cache' }); return res.end(o.body); }
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${srv.address().port}`, hits,
    close: () => new Promise(r => { srv.closeAllConnections?.(); srv.close(r); }),
  })));
}

export const launch = () => chromium.launch();

/** Ouvre l'app avec un état de départ (injecté une seule fois, avant le premier chargement).
 *  Les dialogues natifs (confirm sous webdriver) sont acceptés automatiquement. */
export const SB = 'https://sb.test';   // faux serveur Supabase : la production n'est JAMAIS contactée par les tests
export async function newContext(browser, { sw = false, supabase } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: sw ? 'allow' : 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true });
  await context.addInitScript(sb => { window.SYNC_OVERRIDE = { url: sb, key: 'sb_publishable_test' }; }, SB);
  // tout ce qui sort de la machine est coupé ; le faux Supabase répond via `supabase(route, req)` s'il est fourni
  await context.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(url.href), (route, req) =>
    supabase && req.url().startsWith(SB) ? supabase(route, req) : route.abort('blockedbyclient'));
  return context;
}
export async function openApp(browser, base, { state, sw = false, page: pg = 'index.html', dialogs = 'accept', supabase, context: ctx } = {}) {
  const context = ctx || await newContext(browser, { sw, supabase });
  if (state) await context.addInitScript(s => {
    try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('gymtracker:v1', s); localStorage.setItem('__seeded', '1'); } } catch (e) { /* rien */ }
  }, JSON.stringify(state));
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('dialog', d => (dialogs === 'accept' ? d.accept() : d.dismiss()).catch(() => {}));
  await page.goto(`${base}/${pg}`);
  await page.waitForFunction(() => typeof render === 'function' && document.querySelector('#view').children.length > 0);
  return { context, page };
}

/* ---------- Données de départ ---------- */
const DAY = 864e5;
let n = 0;
/** Séance terminée il y a `daysAgo` jours. exercises : [{name, sets:[[w, r, rpe?], …]}] */
export function sess(daysAgo, exercises, extra = {}) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - daysAgo);   // midi local, il y a N jours
  const start = d.getTime() - (extra.order || 0) * 60e3;
  return {
    id: 's' + (++n), programId: extra.programId || null, name: extra.name || 'Séance', start, end: start + 3600e3,
    exercises: exercises.map(e => ({ name: e.name, sets: e.sets.map(([w, r, rpe]) => ({ w, r, ...(rpe ? { rpe } : {}) })) })),
  };
}
/** État complet minimal : profil prêt (pas d'accueil ni de visite guidée). */
const APP_VER = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
export function baseState(over = {}) {
  return {
    profile: { id: 'test-profile', name: 'Testeur', emoji: '💪', goal: 'mixte', sex: 'H', hist: { y: 0, pw: 3 }, ...(over.profile || {}) },
    programs: over.programs || [], sessions: over.sessions || [], active: over.active || null,
    weights: over.weights || [], measures: [], exMeta: {}, friends: [],
    // « Quoi de neuf » déjà vu pour cette version : sinon sa fenêtre peut s'ouvrir pendant un clic (machines lentes)
    settings: { defaultRest: 120, increment: 2.5, keepAwake: true, askRPE: true, bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], weeklyGoal: 4, wnVer: APP_VER, lastVer: APP_VER, ...(over.settings || {}) },
    tourDone: true, ...(over.extra || {}),
  };
}
export const program = (id, name, exs) => ({ id, name, exercises: exs.map((e, i) => ({ id: id + '-' + i, sets: 3, reps: '8-12', rest: 90, ...e })) });
