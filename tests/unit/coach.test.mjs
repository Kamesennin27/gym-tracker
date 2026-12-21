/* Coach automatique : on fige le comportement actuel sur des cas calculés à la main.
   Chaque attente est justifiée en commentaire (règles de js/coach.js et js/app.js). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, baseState, sess, program } from '../helpers.mjs';

let srv, browser, page;
before(async () => { srv = await startServer(); browser = await launch(); ({ page } = await openApp(browser, srv.url, { state: baseState() })); });
after(async () => { await browser?.close(); await srv?.close(); });

/** Remplace les données de l'app (comme un chargement) puis exécute fn dans la page. */
async function withState(S, fn, arg) {
  return page.evaluate(([S, src, arg]) => {
    state = hydrate(S); save();               // save() invalide aussi le cache des calculs
    return (0, eval)('(' + src + ')')(arg);
  }, [S, fn.toString(), arg]);
}
const DC = 'Développé couché';
const RR = { min: 8, max: 12 };   // fourchette 8-12, objectif « mixte » → RPE cible 8 (2 reps en réserve)

test('double progression : sous le haut de la fourchette → même charge, +1 rep', async () => {
  // 60 × 10,10,10 : 10 < 12 (seuil de montée) → on garde 60 kg et on vise 11
  const r = await withState(baseState({ sessions: [sess(3, [{ name: DC, sets: [[60, 10], [60, 10], [60, 10]] }])] }),
    ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  assert.equal(r.kind, 'keep');
  assert.equal(r.w, 60);
  assert.equal(r.reps, 11);
  assert.deepEqual(r.repsPer, [11, 11, 11]);
});

test('double progression : haut de la fourchette atteint → +2,5 kg et reps recalculées', async () => {
  // 60 × 12 partout → +1 cran (2,5 kg) ; reps : floor(42 × 60 / 62,5 − 30) = 10
  const r = await withState(baseState({ sessions: [sess(3, [{ name: DC, sets: [[60, 12], [60, 12], [60, 12]] }])] }),
    ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  assert.equal(r.kind, 'up');
  assert.equal(r.w, 62.5);
  assert.equal(r.reps, 10);
});

test("l'incrément réglé par l'utilisateur est respecté (5 kg)", async () => {
  const r = await withState(baseState({ settings: { increment: 5 }, sessions: [sess(3, [{ name: DC, sets: [[60, 12], [60, 12], [60, 12]] }])] }),
    ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  assert.equal(r.kind, 'up');
  assert.equal(r.w, 65);
});

test('RPE très bas → rattrapage calculé sur le 1RM estimé (bien plus que +1 cran)', async () => {
  // 60 × 12 @ RPE 6 : 4 reps en réserve → 1RM ≈ 60 × (1 + 15/30) = 90 ; charge pour 10 reps = 67,5 kg (plafond +15 % = 69)
  const r = await withState(baseState({ sessions: [sess(3, [{ name: DC, sets: [[60, 12, 6], [60, 12, 6], [60, 12, 6]] }])] }),
    ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  assert.equal(r.kind, 'catch');
  assert.equal(r.w, 67.5);
  assert.equal(r.reps, 8);
});

test('RPE noté sur la 1re série : les reps en réserve comptent pour monter', async () => {
  // 60 × 10, 9, 8. Sans RPE : reps qui chutent = style « échec » → niveau 10 < 12 → on garde.
  // Avec RPE 7 sur la 1re (3 en réserve, compté 2 par prudence) : niveau 12 → on monte.
  const S = rpe => baseState({ sessions: [sess(3, [{ name: DC, sets: [[60, 10, rpe[0]], [60, 9, rpe[1]], [60, 8, rpe[2]]] }])] });
  const sans = await withState(S([0, 0, 0]), ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  const avec = await withState(S([7, 8.5, 9]), ({ n, rr }) => prescribe(n, rr, 3), { n: DC, rr: RR });
  assert.equal(sans.kind, 'keep'); assert.equal(sans.w, 60);
  assert.equal(avec.kind, 'up'); assert.equal(avec.w, 62.5);
});

test('autorégulation en séance : RPE trop haut ou trop bas ajuste les séries restantes', async () => {
  const S = baseState();
  const run = rpe => withState(S, rpe => {
    const ex = { name: 'Développé couché', sets: [{ w: 60, r: 10, done: true, rpe }, { w: 60, r: 10 }, { w: 60, r: 10 }] };
    const nw = autoregulate(ex, ex.sets[0]);
    return { nw, rest: ex.sets.slice(1).map(s => s.w) };
  }, rpe);
  // RPE 10 (2 au-dessus de 8) : −6 % → 56,4 arrondi au cran de 2,5 → 57,5
  assert.deepEqual(await run(10), { nw: 57.5, rest: [57.5, 57.5] });
  // RPE 5 : très facile → +20 % → 72 → 72,5
  assert.deepEqual(await run(5), { nw: 72.5, rest: [72.5, 72.5] });
  // RPE 7,5 : moins d'1 point d'écart → rien ne change
  assert.deepEqual(await run(7.5), { nw: null, rest: [60, 60] });
});

test('reprise après une pause : −10 % (10-17 j), −15 % (18-27 j), −20 % (28 j et plus)', async () => {
  // base : 60 × 10 → le coach garderait 60 kg. On démarre une vraie séance via startSession.
  const load = async days => withState(baseState({
    programs: [program('p1', 'Push', [{ name: DC, reps: '8-12', sets: 3 }])],
    sessions: [sess(days, [{ name: DC, sets: [[60, 10], [60, 10], [60, 10]] }])],
  }), () => { startSession('p1'); const e = state.active.exercises[0]; const r = { kind: e.presc.kind, w: e.presc.w, sets: e.sets.map(s => s.w) }; state.active = null; save(); return r; });
  const d9 = await load(9), d10 = await load(10), d12 = await load(12), d17 = await load(17), d18 = await load(18), d20 = await load(20), d27 = await load(27), d28 = await load(28), d30 = await load(30);
  // seuils exacts : 10, 18 et 28 jours
  assert.deepEqual([d10.w, d17.w, d18.w, d27.w, d28.w], [55, 55, 50, 50, 47.5]);
  assert.equal(d9.w, 60); assert.notEqual(d9.kind, 'deload');
  assert.equal(d12.kind, 'deload'); assert.equal(d12.w, 55);      // 60 × 0,9 = 54 → 55 (cran 2,5)
  assert.equal(d20.w, 50);                                          // 60 × 0,85 = 51 → 50
  assert.equal(d30.w, 47.5);                                        // 60 × 0,8 = 48 → 47,5
  assert.deepEqual(d12.sets, [55, 55, 55]);                        // pré-rempli dans les séries
});

test('charge de départ : estimée depuis un mouvement proche, sinon depuis le poids de corps', async () => {
  // Développé couché barre 80 × 8 → 1RM ≈ 101,3 ; haltères ≈ 42 % → 42,6 par haltère ;
  // charge pour 12 + 2 reps × 0,95 = 27,6 → cran haltères (2 kg) : 26
  const S = baseState({ sessions: [sess(5, [{ name: DC, sets: [[80, 8], [80, 8]] }])] });
  const h = await withState(S, ({ rr }) => prescribe('Développé couché haltères', rr, 3), { rr: RR });
  assert.equal(h.kind, 'new');
  assert.equal(h.w, 26);
  assert.match(h.why, /Développé couché/);
  // Aucun historique mais un poids de corps : estimation prudente, multiple du cran
  const bw = await withState(baseState({ weights: [{ date: new Date().toISOString().slice(0, 10), kg: 80 }] }),
    ({ rr }) => prescribe('Squat', rr, 3), { rr: RR });
  assert.equal(bw.kind, 'new');
  assert.ok(bw.w > 20 && bw.w < 120, `charge plausible (${bw.w})`);
  assert.equal(bw.w % 2.5, 0);
  assert.match(bw.why, /poids de corps/);
  // Rien pour estimer : pas de charge imposée
  const none = await withState(baseState(), ({ rr }) => prescribe('Curl pupitre', rr, 3), { rr: RR });
  assert.equal(none.kind, 'new'); assert.equal(none.w, null); assert.equal(none.reps, 12);
});

test("ordre des exercices : un muscle déjà entamé reçoit une charge plus prudente", async () => {
  const T = 'Extension triceps poulie';
  const pf = await withState(baseState(), ({ T }) => ({
    frais: preFatigue(T, []),
    unPeu: preFatigue(T, [{ name: 'Développé militaire', sets: 4 }]),
    entame: preFatigue(T, [{ name: 'Développé couché', sets: 4 }, { name: 'Développé incliné haltères', sets: 4 }, { name: 'Dips', sets: 3 }]),
  }), { T });
  assert.deepEqual(pf, { frais: 0, unPeu: 1, entame: 2 });
  // historique uniquement « frais » ; aujourd'hui après les développés → −5 % par niveau d'écart
  const S = baseState({ sessions: [sess(6, [{ name: T, sets: [[30, 10], [30, 10], [30, 10]] }]), sess(3, [{ name: T, sets: [[30, 10], [30, 10], [30, 10]] }])] });
  const r = await withState(S, ({ T }) => {
    const before = [{ name: 'Développé couché', sets: 4 }, { name: 'Développé incliné haltères', sets: 4 }, { name: 'Dips', sets: 3 }];
    return { frais: prescribe(T, { min: 10, max: 12 }, 3, []), fatigue: prescribe(T, { min: 10, max: 12 }, 3, before) };
  }, { T });
  assert.equal(r.frais.w, 30);
  assert.equal(r.fatigue.w, 27.5);           // 30 × 0,95² = 27,1 → cran 2,5
  assert.match(r.fatigue.why, /déjà bien travaillés/);
});

test('stagnation : détectée après 3 séances sans record, puis deload −10 %', async () => {
  const S = baseState({ sessions: [
    sess(12, [{ name: DC, sets: [[60, 10], [60, 10], [60, 10]] }]),
    sess(9, [{ name: DC, sets: [[60, 7], [60, 7], [60, 7]] }]),
    sess(6, [{ name: DC, sets: [[60, 7], [60, 7], [60, 7]] }]),
    sess(3, [{ name: DC, sets: [[60, 7], [60, 7], [60, 7]] }]),
  ] });
  const r = await withState(S, ({ n, rr }) => ({ plateau: plateauOf(n), p: prescribe(n, rr, 3) }), { n: DC, rr: RR });
  assert.equal(r.plateau, true);
  assert.equal(r.p.kind, 'deload');
  assert.equal(r.p.w, 52.5);                 // floor(60 × 0,9) au cran 2,5
  assert.equal(r.p.reps, 12);
  // en progression : pas de stagnation
  const ok = await withState(baseState({ sessions: [8, 9, 10, 11].map((r, i) => sess(12 - i * 3, [{ name: DC, sets: [[60, r]] }])) }),
    ({ n }) => plateauOf(n), { n: DC });
  assert.equal(ok, false);
});

test('échauffement : paliers selon le matériel et le muscle déjà chaud', async () => {
  const r = await withState(baseState(), () => {
    const sq = { name: 'Squat', sets: [{ w: 100, r: 5 }] };
    const curl = { name: 'Curl haltères', sets: [{ w: 16, r: 10 }] };
    const dc = { name: 'Développé couché', sets: [{ w: 80, r: 8, done: true }] }, inc = { name: 'Développé incliné barre', sets: [{ w: 60, r: 8 }] };
    return { squat: warmupPlan(sq, 0, [sq]), curl: warmupPlan(curl, 0, [curl]), chaud: warmupPlan(inc, 1, [dc, inc]), vide: warmupPlan({ name: 'Squat', sets: [{ w: null, r: 5 }] }, 0, []) };
  });
  // mixte : barre à vide ×10, 45 % ×6, 65 % ×3, 80 % ×2
  assert.deepEqual(r.squat, [{ w: 20, r: 10 }, { w: 45, r: 6 }, { w: 65, r: 3 }, { w: 80, r: 2 }]);
  // haltères : 50 % ×10, 75 % ×5 (crans de 1 kg sous 10 kg, puis 2 kg)
  assert.deepEqual(r.curl, [{ w: 8, r: 10 }, { w: 12, r: 5 }]);
  // pectoraux déjà échauffés : un seul palier à 60 %
  assert.deepEqual(r.chaud, [{ w: 35, r: 6 }]);
  assert.deepEqual(r.vide, []);
});
