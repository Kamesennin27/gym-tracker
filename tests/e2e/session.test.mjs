/* Parcours réel d'une séance, au doigt, sur un écran d'iPhone :
   démarrer → valider → modifier une charge → quitter en plein repos → rouvrir → reprendre → terminer → bilan. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, baseState, sess, program } from '../helpers.mjs';

let srv, browser;
before(async () => { srv = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await srv?.close(); });

const DC = 'Développé couché', TRI = 'Extension triceps poulie';
const S0 = () => baseState({
  programs: [program('p1', 'Push', [{ name: DC, reps: '8-12', sets: 3, rest: 90 }, { name: TRI, reps: '10-12', sets: 2, rest: 60 }])],
  sessions: [sess(3, [{ name: DC, sets: [[60, 10], [60, 10], [60, 10]] }, { name: TRI, sets: [[25, 12], [25, 12]] }], { programId: 'p1', name: 'Push' })],
});
const sets = page => page.evaluate(() => state.active && state.active.exercises.map(e => e.sets.map(s => ({ w: s.w, r: s.r, done: !!s.done, rpe: s.rpe || null }))));
const tap = (page, sel) => page.locator(sel).first().click();
const check = (ei, si) => `#view [data-action="toggle-set"][data-ei="${ei}"][data-si="${si}"]`;

test('séance complète, avec sortie de l’app en plein repos', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: S0() });

  // 1. Démarrer : bouton de l'accueil, bilan de forme, puis la séance
  await tap(page, '#view [data-action="start"][data-id="p1"]');
  await tap(page, '#view [data-action="ck-go"]');
  await page.waitForFunction(() => state.active && state.active.exercises.length === 2);
  let S = await sets(page);
  // le coach a pré-rempli : 60 kg × 11 (double progression), triceps 25 kg en haut de fourchette → +2,5 kg
  assert.deepEqual(S[0].map(s => [s.w, s.r]), [[60, 11], [60, 11], [60, 11]]);
  assert.equal(S[1][0].w, 27.5);
  const triR = S[1][0].r;
  // gros saut (+10 %) : floor((12 + 30) × 25 / 27,5 − 30) = 8 reps, toléré jusqu'à 2 sous la fourchette
  assert.equal(triR, 8);

  // 2. Valider la 1re série, noter le RPE (8 = objectif → pas d'ajustement)
  await tap(page, check(0, 0));
  await tap(page, '#view [data-action="set-rpe"][data-ei="0"][data-si="0"][data-v="8"]');
  S = await sets(page);
  assert.deepEqual(S[0][0], { w: 60, r: 11, done: true, rpe: 8 });
  assert.equal(await page.locator('#timer').isVisible(), true, 'le minuteur de repos est lancé');

  // 3. Modifier une charge au clavier : 62,5 kg sur la 2e série → recopiée sur la 3e (identique et pas faite)
  const inp = page.locator('#view input[data-field="w"][data-ei="0"][data-si="1"]');
  await inp.fill('62,5');
  S = await sets(page);
  assert.equal(S[0][1].w, 62.5);
  assert.equal(S[0][2].w, 62.5);
  assert.equal(S[0][0].w, 60, 'une série déjà faite ne bouge pas');
  // et au bouton + (un cran)
  await tap(page, check(0, 1));
  await tap(page, '#view [data-action="set-rpe"][data-ei="0"][data-si="1"][data-v="9"]');   // RPE 9 : −3 % sur la suite
  S = await sets(page);
  assert.equal(S[0][1].done, true);
  assert.equal(S[0][2].w, 60, 'autorégulation : 62,5 × 0,97 = 60,6 → 60');

  // 4. « Pause » : on quitte l'app pendant le repos (onglet fermé, comme un swipe sur iPhone)
  const timerEnd = await page.evaluate(() => state.active.timerEnd);
  assert.ok(timerEnd > Date.now(), 'fin du repos enregistrée');
  const saved = await page.evaluate(() => localStorage.getItem('gymtracker:v1'));
  await page.close();

  // 5. On rouvre : la séance reprend exactement où elle en était, minuteur compris
  const page2 = await context.newPage();
  page2.on('dialog', d => d.accept());
  await page2.goto(srv.url + '/index.html');
  await page2.waitForFunction(() => typeof render === 'function' && state.active);
  assert.equal(await page2.evaluate(() => localStorage.getItem('gymtracker:v1')), saved);
  S = await sets(page2);
  assert.deepEqual(S[0].map(s => s.done), [true, true, false]);
  assert.equal(await page2.evaluate(() => document.getElementById('title').textContent), 'En séance');
  assert.equal(await page2.evaluate(() => timerEnd), timerEnd, 'minuteur restauré');
  assert.equal(await page2.locator('#timer').isVisible(), true);

  // 6. Finir : dernière série du développé + 1 série de triceps ; la 2e série de triceps reste non validée
  await tap(page2, check(0, 2));
  await tap(page2, '#view [data-action="set-rpe"][data-ei="0"][data-si="2"][data-v="8"]');
  await tap(page2, check(1, 0));
  await tap(page2, '#view [data-action="finish"]');
  await page2.waitForFunction(() => !state.active && ui.summary);

  // 7. Séance enregistrée telle quelle (séries non validées ignorées) et bilan affiché
  const last = await page2.evaluate(() => state.sessions[state.sessions.length - 1]);
  assert.equal(last.name, 'Push');
  assert.deepEqual(last.exercises.map(e => e.sets.map(s => [s.w, s.r])), [[[60, 11], [62.5, 11], [60, 11]], [[27.5, triR]]]);
  assert.deepEqual(last.exercises[0].sets.map(s => s.rpe), [8, 9, 8]);
  assert.ok(last.end >= last.start);
  const stored = await page2.evaluate(() => JSON.parse(localStorage.getItem('gymtracker:v1')));
  assert.equal(stored.active, null);
  assert.equal(stored.sessions.length, 2);
  const sum = await page2.locator('#view').innerText();
  assert.match(sum, /Push/);
  assert.match(sum, /Développé couché/);
  // volume du bilan : 60×11 + 62,5×11 + 60×11 + 27,5×reps
  assert.equal(await page2.evaluate(() => sessionVolume(state.sessions[state.sessions.length - 1])), 60 * 11 + 62.5 * 11 + 60 * 11 + 27.5 * triR);
  assert.deepEqual(page2.errors || [], []);

  // 8. Fermer le bilan : retour à l'accueil, prochaine séance prête
  await tap(page2, '#view [data-action="close-summary"]');
  await page2.waitForFunction(() => !ui.summary);
  assert.equal(await page2.locator('#view [data-action="start"]').count() > 0, true);
  await context.close();
});

test('abandonner une séance ne crée rien, et une séance sans série validée est refusée', async () => {
  const { context, page } = await openApp(browser, srv.url, { state: { ...S0(), settings: { ...S0().settings, checkin: false } } });
  await tap(page, '#view [data-action="start"][data-id="p1"]');
  await page.waitForFunction(() => !!state.active);
  await tap(page, '#view [data-action="finish"]');           // aucune série : « Abandonner ? » → oui
  await page.waitForFunction(() => !state.active);
  assert.equal(await page.evaluate(() => state.sessions.length), 1);
  await context.close();
});
