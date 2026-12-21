/* Calculs de base : 1RM estimé, volume, records. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, baseState, sess } from '../helpers.mjs';

let srv, browser, page;
before(async () => { srv = await startServer(); browser = await launch(); ({ page } = await openApp(browser, srv.url, { state: baseState({ weights: [{ date: new Date().toISOString().slice(0, 10), kg: 80 }] }) })); });
after(async () => { await browser?.close(); await srv?.close(); });
const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('1RM estimé (Epley, reps en réserve comptées, plafond 15 reps)', async () => {
  const r = await page.evaluate(() => [
    e1rm({ w: 100, r: 1 }), e1rm({ w: 100, r: 5 }), e1rm({ w: 100, r: 5, rpe: 8 }),
    e1rm({ w: 50, r: 20 }), e1rm({ w: 60, r: 30, u: 's' }), e1rm({ w: 0, r: 10 }), e1rm(null),
    loadFor(120, 10),
  ]);
  assert.equal(r[0], 100);                 // 1 rep = la charge
  close(r[1], 116.667);                    // 100 × (1 + 5/30)
  close(r[2], 123.333);                    // RPE 8 → 2 en réserve → 7 reps
  assert.equal(r[3], 75);                  // plafonné à 15 reps : 50 × 1,5
  assert.equal(r[4], 0);                   // série en durée : pas de 1RM
  assert.equal(r[5], 0);
  assert.equal(r[6], 0);
  assert.equal(r[7], 90);                  // inverse : 120 / (1 + 10/30)
});

test('volume : charge × reps, poids de corps pour tractions / dips / pompes, durée exclue', async () => {
  const v = await page.evaluate(() => ({
    classique: exVolume({ name: 'Développé couché', sets: [{ w: 60, r: 10 }, { w: 60, r: 8 }] }),
    tractions: exVolume({ name: 'Tractions', sets: [{ w: 10, r: 5 }, { w: null, r: 8 }] }),
    pompes: exVolume({ name: 'Pompes', sets: [{ w: null, r: 20 }] }),
    gainage: exVolume({ name: 'Planche', sets: [{ w: 10, r: 60, u: 's' }] }),
    seance: sessionVolume({ exercises: [{ name: 'Squat', sets: [{ w: 100, r: 5 }, { w: 100, r: 5 }] }, { name: 'Curl haltères', sets: [{ w: 12, r: 10 }] }] }),
    series: sessionSets({ exercises: [{ sets: [1, 2] }, { sets: [1] }] }),
  }));
  assert.equal(v.classique, 1080);
  assert.equal(v.tractions, 90 * 5 + 80 * 8);   // (80 + 10) × 5 + 80 × 8 (poids de corps 80 kg)
  assert.equal(v.pompes, 0.65 * 80 * 20);
  assert.equal(v.gainage, 0);
  assert.equal(v.seance, 1120);
  assert.equal(v.series, 3);
});

test('historique et records : meilleure série, niveau actuel sur les 3 dernières séances', async () => {
  const S = baseState({ sessions: [
    sess(20, [{ name: 'Squat', sets: [[100, 5], [100, 4]] }]),
    sess(10, [{ name: 'Squats', sets: [[90, 5]] }]),            // même exercice (pluriel toléré)
    sess(5, [{ name: 'squat', sets: [[95, 5]] }]),
    sess(2, [{ name: 'Squat', sets: [[95, 6]] }]),
  ] });
  const r = await page.evaluate(S => { state = hydrate(S); save(); return { n: exHistory('Squat').length, best: bestE1RM('Squat'), cur: currentE1RM('Squat'), top: exHistory('Squat').map(h => h.top) }; }, S);
  assert.equal(r.n, 4);
  close(r.best, 116.667);                  // 100 × 5
  close(r.cur, 114);                       // max des 3 dernières : 95 × (1 + 6/30)
  assert.deepEqual(r.top, [100, 90, 95, 95]);
});
