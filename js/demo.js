'use strict';

/* =========================================================
   Mode démo : un profil séparé, rempli avec un an de fausses
   données réalistes, pour tout voir sans toucher aux vraies.
   Les vraies données restent sous « gymtracker:v1 » ; la démo
   vit sous « gymtracker:demo » et rien n'est envoyé au serveur.
   ========================================================= */

/** Générateur pseudo-aléatoire reproductible (la démo est la même à chaque fois). */
function demoRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// nom, séries, reps, repos, charge de départ → d'arrivée (kg ; 0 = poids du corps sans lest)
const DEMO_PROGRAMS = [
  ['Pec / Triceps', [
    ['Développé couché', 4, '6-8', 150, 72.5, 95], ['Développé incliné haltères', 3, '8-10', 120, 24, 32],
    ['Écarté poulie', 3, '12-15', 75, 12.5, 20], ['Dips', 3, '8-12', 90, 0, 20], ['Extension triceps poulie', 3, '10-12', 75, 22.5, 32.5]]],
  ['Dos / Biceps', [
    ['Tractions', 4, '6-8', 150, 0, 22.5], ['Rowing barre', 3, '8-10', 120, 60, 80],
    ['Tirage horizontal', 3, '10-12', 90, 55, 72.5], ['Curl barre', 3, '8-10', 75, 30, 40], ['Curl marteau', 3, '10-12', 60, 14, 20]]],
  ['Jambes', [
    ['Squat', 4, '5-6', 180, 90, 125], ['Soulevé de terre', 3, '4-6', 180, 120, 160],
    ['Presse à cuisses', 3, '10-12', 120, 160, 230], ['Leg curl', 3, '10-12', 75, 40, 57.5], ['Mollets debout', 4, '12-15', 60, 60, 85]]],
  ['Épaules / Bras', [
    ['Développé militaire', 4, '6-8', 150, 45, 60], ['Élévations latérales', 4, '12-15', 60, 9, 14],
    ['Oiseau', 3, '12-15', 60, 8, 12], ['Curl incliné', 3, '10-12', 60, 12, 16], ['Barre au front', 3, '10-12', 75, 27.5, 37.5]]],
  ['Pec / Dos', [
    ['Développé couché haltères', 3, '8-10', 120, 28, 36], ['Tirage vertical', 3, '8-10', 120, 60, 77.5],
    ['Pec deck', 3, '12-15', 60, 50, 70], ['Rowing haltère', 3, '10-12', 90, 30, 42]]],
];

function buildDemoState() {
  const R = demoRng(27), rnd = (a, b) => a + R() * (b - a), pick = xs => xs[Math.floor(R() * xs.length)];
  const D = 864e5, td = today(), DAYS = 365;
  const RC = demoRng(91);
  const programs = DEMO_PROGRAMS.map(([name, exs], i) => ({
    id: 'demo-p' + (i + 1), name,
    exercises: exs.map(([n, sets, reps, rest], j) => ({ id: `demo-e${i}${j}`, name: n, sets, reps, rest, superset: false })),
  }));
  const P = id => programs.find(p => p.id === id);
  const cycle = ['demo-p1', 'demo-p2', 'demo-p3', REST, 'demo-p4', 'demo-p5', REST];

  // courbe de progression : rapide au début, plateau à l'automne, reprise ensuite
  const curve = x => { const base = 1 - Math.pow(1 - x, 1.7); return x > 0.55 && x < 0.7 ? Math.min(base, 1 - Math.pow(1 - 0.55, 1.7) + (x - 0.55) * 0.15) : base; };
  const best = new Map(), sessions = [];
  let ci = 0, day = td - DAYS;
  while (day < td) {
    const date = isoFromDayN(day), month = +date.slice(5, 7);
    const vacation = month === 8 && +date.slice(8, 10) >= 4 && +date.slice(8, 10) <= 18;
    const step = cycle[ci % cycle.length];
    if (vacation) { day++; continue; }
    if (step === REST) { ci++; day++; continue; }
    if (R() < 0.09) { day++; continue; }                   // séance décalée d'un jour
    const prog = P(step), x = (day - (td - DAYS)) / DAYS, f = curve(x);
    const deload = Math.floor((day - (td - DAYS)) / 7) % 6 === 5;
    const wkend = [0, 6].includes(new Date(day * D).getUTCDay());
    const start = new Date(date + 'T00:00:00');
    start.setHours(wkend ? Math.floor(rnd(9, 12)) : pick([7, 12, 18, 18, 19, 19, 20]), Math.floor(rnd(0, 59)));
    const exercises = DEMO_PROGRAMS.find(p => p[0] === prog.name)[1].map(([n, sets, reps, , w0, w1]) => {
      const rr = parseReps(reps), k = keyEx(n);
      let w = w0 + (w1 - w0) * f + rnd(-0.03, 0.03) * Math.max(w1, 20);
      if (deload) w *= 0.9;
      w = Math.max(0, round(w, n.match(/haltère|Élévations|Oiseau|Curl (incliné|marteau)/i) ? 1 : 2.5));
      const nSets = deload ? Math.max(2, sets - 1) : sets;
      const out = [];
      for (let i = 0; i < nSets; i++) {
        const r = Math.max(rr.min - 1, Math.min(rr.max, Math.round(rnd(rr.min, rr.max + 0.8)) - (i >= nSets - 1 && R() < 0.5 ? 1 : 0)));
        const rpe = deload ? pick([6, 6.5, 7]) : Math.min(10, pick([7, 7.5, 8, 8, 8.5, 9]) + (i === nSets - 1 ? 0.5 : 0));
        const s = { w: w || 0, r, rpe, done: true };
        const e = e1rm(s), prev = best.get(k) || 0;
        s.pr = prev > 0 && e > prev + 1e-6;
        if (e > prev) best.set(k, e);
        out.push(s);
      }
      return { name: n, sets: out };
    });
    // démo : du cardio en fin de séance (tirage à part pour ne pas changer le reste des données)
    if (RC() < 0.42) {
      const t = RC(), it = 2 + Math.floor(RC() * 3);
      if (t < 0.5) { const m = Math.round(15 + RC() * 15); exercises.push({ name: 'Tapis de course', sets: [{ r: m, u: 'min', km: Math.round(m / (6.6 - 1.1 * f + RC() * 0.4) * 10) / 10, it }] }); }
      else if (t < 0.8) { const m = Math.round(20 + RC() * 15); exercises.push({ name: 'Vélo', sets: [{ r: m, u: 'min', km: Math.round(m / 60 * (24 + 4 * f + RC() * 2) * 10) / 10, it }] }); }
      else exercises.push({ name: 'Rameur', sets: [{ r: 8, u: 'min', it: 4 }, { r: 8, u: 'min', it: 5, kcal: Math.round(95 + RC() * 20) }] });
    }
    const mins = Math.round(rnd(52, 88));
    sessions.push({ id: 'demo-s' + day, programId: prog.id, name: prog.name, start: +start, end: +start + mins * 6e4, exercises,
      readiness: R() < 0.7 ? { f: 1, txt: '' } : null });
    ci++; day++;
  }

  // poids : prise de masse propre 73,5 → ~78 kg
  const weights = [];
  for (let d = td - DAYS; d <= td; d += R() < 0.6 ? 2 : 3) {
    const x = (d - (td - DAYS)) / DAYS;
    weights.push({ date: isoFromDayN(d), kg: r1(73.5 + 4.6 * curve(x) + rnd(-0.5, 0.5)) });
  }
  const measures = [];
  for (let m = 0; m <= 12; m++) {
    const x = m / 12, d = td - DAYS + m * 30;
    if (d > td) break;
    measures.push({ date: isoFromDayN(d), v: { bras: r1(35 + 2.6 * x + rnd(-.2, .2)), avantbras: r1(29 + 1.2 * x), epaules: r1(116 + 5 * x), poitrine: r1(98 + 5 * x),
      taille: r1(79 + 1.6 * x + rnd(-.4, .4)), hanches: r1(94 + 1.5 * x), cuisse: r1(55 + 3 * x), mollet: r1(36 + 1 * x), cou: r1(37 + 1 * x) } });
  }

  // amis : profils au format partagé (voir buildProfile)
  const friend = (id, name, emoji, goal, bw, perWeek, lifts, o = {}) => {
    const span = o.days || DAYS;   // durée de l'historique : fixe la longueur de la série
    const s = [], ex = {};
    lifts.forEach(([n]) => { ex[keyEx(n)] = { n, h: [] }; });
    for (let d = td - span; d < td; d++) {
      if (R() > perWeek / 7) continue;
      const x = (d - (td - span)) / span, two = lifts.filter(() => R() < 0.4);
      let vol = 0, sets = 0, prs = 0;
      two.forEach(([n, a, b]) => {
        const e = r1(a + (b - a) * curve(x) + rnd(-2, 2)), top = round(e / 1.25, 2.5), v = Math.round(top * 6 * 4);
        const h = ex[keyEx(n)].h, pr = h.length && e > Math.max(...h.map(y => y[1]));
        h.push([d, e, top, 6, v, 4]); vol += v; sets += 4; prs += pr ? 1 : 0;
      });
      vol += Math.round(rnd(2500, 5000)); sets += 10;
      { const cm = R() < 0.35 ? Math.round(15 + R() * 20) : 0; s.push([d, vol, sets, prs, pick(['Push', 'Pull', 'Legs', 'Haut du corps']), Math.round(bw * 4.5 * (60 - cm) / 60 + bw * 8 * cm / 60), cm]); }
    }
    const w = [];
    for (let d = dayN(mondayOf(isoFromDayN(td - 180))); d <= td; d += 7) w.push([d, r1(bw - 1 + 2 * (d - td + 180) / 180)]);
    return { v: 1, id, name, emoji, av: o.av || (id === 'demo-f1' ? 'a4' : 'a11'), sx: o.sx || 'H', goal, at: Date.now() - 3 * 36e5, bw, ex, s, w, syncCode: null };
  };
  const friends = [
    friend('demo-f1', 'Lucas', '🐺', 'force', 83, 4.2, [['Squat', 125, 160], ['Développé couché', 95, 112.5], ['Soulevé de terre', 160, 195], ['Développé militaire', 55, 67.5], ['Rowing barre', 80, 95]]),
    friend('demo-f2', 'Mehdi', '🦁', 'hypertrophie', 76, 5, [['Squat', 95, 120], ['Développé couché', 80, 97.5], ['Soulevé de terre', 130, 160], ['Tractions', 85, 100], ['Développé militaire', 47.5, 57.5]]),
    // d'autres amis, chacun à un niveau de série différent (de la pierre à la série ultime)
    friend('demo-f3', 'Sarah', '🦊', 'mixte', 61, 3.5, [['Squat', 60, 75], ['Développé couché', 37.5, 45], ['Hip thrust', 90, 120]], { days: 12, av: 'a6', sx: 'F' }),
    friend('demo-f4', 'Yanis', '🐯', 'force', 80, 4, [['Squat', 110, 135], ['Développé couché', 85, 100], ['Soulevé de terre', 150, 175]], { days: 45, av: 'a19' }),
    friend('demo-f5', 'Inès', '🐆', 'hypertrophie', 58, 4.5, [['Squat', 70, 90], ['Développé couché', 40, 50], ['Tractions', 60, 70]], { days: 95, av: 'a20', sx: 'F' }),
    friend('demo-f6', 'Karim', '🐻', 'force', 95, 5, [['Squat', 160, 190], ['Développé couché', 120, 140], ['Soulevé de terre', 200, 235]], { days: 520, av: 'a26' }),
    friend('demo-f7', 'Léa', '🦅', 'mixte', 64, 5.5, [['Squat', 85, 105], ['Développé couché', 50, 62.5], ['Soulevé de terre', 110, 135]], { days: 760, av: 'a29', sx: 'F' }),
    friend('demo-f8', 'Tom', '🐉', 'force', 102, 6, [['Squat', 200, 230], ['Développé couché', 150, 170], ['Soulevé de terre', 250, 290]], { days: 1250, av: 'a30' }),
  ];

  return hydrate({
    profile: { id: 'demo-me', name: 'Démo', emoji: '🔥', avatar: 'a2', goal: 'mixte', sex: 'H', hist: { y: 1, pw: 4, at: Date.now() } },
    programs, sessions, weights, measures, friends, exMeta: {},
    pacts: typeof pkDemoSeed === 'function' ? pkDemoSeed(sessions, friends, td) : [],
    settings: { ...defaultSettings(), weeklyGoal: 5 },
    plan: { cycle, mode: 'ordre', anchor: { i: (ci % cycle.length), at: Date.now() } },
    weightGoal: { target: 80, date: null, start: weights[0].kg, startDate: weights[0].date },
  });
}

/* ---------- Entrée / sortie ---------- */
Object.assign(actions, {
  async 'demo-on'() {
    if (!await askConfirm('Ouvrir le mode démo ?\n\nUn profil séparé avec un an de fausses séances, records, pesées et une bande d\'amis. Tes vraies données ne sont pas touchées : tu les retrouves en quittant la démo.', { okText: 'Ouvrir la démo' })) return;
    try {
      localStorage.setItem('gymtracker:demo', JSON.stringify(buildDemoState()));
      localStorage.setItem('gymtracker:mode', 'demo');
    } catch (e) { toast('⚠️ Impossible de créer la démo : stockage du téléphone plein ou indisponible.', 4000); return; }
    location.reload();
  },
  async 'demo-off'() {
    if (!await askConfirm('Quitter le mode démo ?\n\nTu retrouves tes vraies données. Ce que tu as fait dans la démo est effacé.', { okText: 'Quitter la démo' })) return;
    try { localStorage.removeItem('gymtracker:mode'); localStorage.removeItem('gymtracker:demo'); } catch (e) { /* rien */ }
    try { indexedDB.deleteDatabase('gymtracker-photos-demo'); } catch (e) { /* rien */ }
    location.reload();
  },
  'demo-fw'(d) {   // démo uniquement : lancer le feu d'artifice à la demande
    if (!DEMO || typeof fireworks !== 'function') return;
    document.querySelector('.fw')?.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { toast('Animations réduites activées sur ton iPhone : pas de feu d\'artifice.'); return; }
    window.scrollTo(0, 0);
    d.fw === 'juillet' ? fireworks(28000, ['#2f6bff', '#ffffff', '#ff3045'], 'juillet') : fireworks(27000, null, 'ny');
  },
  'demo-ev'(d) {   // démo uniquement : déclencher les surprises qui n'arrivent qu'un jour précis
    if (!DEMO) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { toast('Animations réduites activées sur ton iPhone : effets coupés.'); return; }
    const k = d.ev;
    if (k === 'pet') {   // fait venir le compagnon tout de suite, avec le comportement suivant à chaque appui
      const st = invS(); let id = st.deco.compagnon;
      if (!id) { id = st.inv.chat ? 'chat' : st.inv.lapin ? 'lapin' : 'renne'; st.inv[id] = st.inv[id] || Date.now(); st.deco.compagnon = id; save(); invDeco(); }
      const L = PET_ACTS[id]; ui.petAct = ((ui.petAct ?? -1) + 1) % L.length;
      ui.tab = 'seance'; render(); window.scrollTo(0, 0);
      const names = { sit: 's\'assoit', nap: 'fait la sieste (touche-le pour le réveiller)', stretch: 's\'étire', groom: 'fait sa toilette', bfly: 'joue avec un papillon', graze: 'broute', jump: 'saute de joie', sniff: 'renifle', shake: 's\'ébroue', lie: 's\'allonge', nibble: 'grignote une carotte', wash: 'se lave les oreilles', binky: 'fait des bonds de joie', snif: 'renifle partout', loaf: 'fait la sieste en boule (touche-le pour le réveiller)', clap: 'claque des pinces', dig: 's\'enfouit dans le sable', bubble: 'fait des bulles', dance: 'danse', peek: 'regarde partout', ball: 'se roule en boule', pomme: 'trouve une pomme', fouine: 'fouine dans les feuilles', dodo: 'fait dodo en boule (touche-le pour le réveiller)', pique: 'hérisse ses piquants', peck: 'picore', flap: 'bat des ailes', cheep: 'pépie', shell: 'retourne dans sa coquille', nod: 'pique du nez', swim: 'fait des longueurs', bulles: 'fait des bulles', saut: 'saute hors du bocal', bisou: 'fait un bisou à la vitre', cache: 'joue à cache-cache' };
      setTimeout(() => { invWalk(L[ui.petAct]); toast(`${invItem(id).name} arrive… et ${names[L[ui.petAct]]}`, 3200); }, 300);
      return;
    }
    if (k === 'fete') {   // fait défiler les 14 fêtes du calendrier, objet à redécouvrir
      ui.feteI = ((ui.feteI ?? -1) + 1) % FETE_KEYS.length;
      const t = FETE_KEYS[ui.feteI], st = invS(), it = FT[t].item.id;
      delete st.inv[it]; if (st.deco.profil === it) delete st.deco.profil;
      ftX(FT[t]).forEach(i2 => { delete st.inv[i2.id]; if (st.deco[i2.slot] === i2.id) delete st.deco[i2.slot]; }); if (ui.ftDay) delete ui.ftDay[t];
      if (state.settings.snow === false) state.settings.snow = true;
      save(); invDeco(); actions['set-theme']({ t }); ui.tab = 'seance'; render(); window.scrollTo(0, 0);
      setTimeout(() => toast(`${THEMES.find(x => x[0] === t)[1]} (${ui.feteI + 1}/${FETE_KEYS.length}) · touche encore pour la fête suivante`, 3000), 400);
      return;
    }
    if (k === 'tout') {   // débloque toute la collection (ou la remet à zéro si tout est déjà là)
      const st = invS(), all = INV.every(x => st.inv[x.id]);
      st.invSeen = st.invSeen || {};
      if (all) { INV.forEach(x => { delete st.inv[x.id]; delete st.invSeen[x.id]; }); st.deco = {}; }
      else { const t = Date.now(); INV.forEach(x => { if (!st.inv[x.id]) st.inv[x.id] = t; st.invSeen[x.id] = 1; if (!st.deco[x.slot]) st.deco[x.slot] = x.id; }); }
      save(); invDeco(); render();
      toast(all ? 'Collection remise à zéro : tout est à redécouvrir' : `🔓 Les ${INV.length} objets sont débloqués : choisis-les dans Ma collection`, 3200);
      return;
    }
    if (k === 'jan1') { const it = invGive('nouvelan'); if (it) invUnlockFx(it); else toast('Tu as déjà tous les objets du Nouvel An', 2600); return; }
    const th = { bougie: 'toussaint', lune: 'halloween', main: 'halloween', sort: 'halloween', spectre: 'halloween', cadeau: 'noel', givre: 'noel', bouchon: 'nouvelan' }[k];
    if (state.settings.snow === false && k !== 'spectre' && k !== 'bouchon' && k !== 'sort' && k !== 'bougie') { state.settings.snow = true; save(); }
    if (state.settings.theme !== th) actions['set-theme']({ t: th });
    if (k === 'lune') { ui.demo31 = !ui.demo31; hwMoonRise.done = false; document.querySelector('.hw-mrise')?.remove(); }
    if (k === 'bougie') { ui.tsCdl = null; const st = invS(); INV.filter(x => x.src === 'toussaint').forEach(x => { delete st.inv[x.id]; if (st.deco[x.slot] === x.id) delete st.deco[x.slot]; }); save(); invDeco(); }   // bougies et objets à redécouvrir
    if (k === 'cadeau') { ui.demoGift = true; ui.xmGift = null; const st = invS(); INV.filter(x => x.src === 'noel').forEach(x => { delete st.inv[x.id]; if (st.deco[x.slot] === x.id) delete st.deco[x.slot]; }); save(); invDeco(); }   // pile neuve, objets de Noël à redécouvrir
    ui.tab = 'seance'; render(); window.scrollTo(0, 0);
    setTimeout(() => {
      if (k === 'lune') { hwSky(false); hwSky(true); toast(ui.demo31 ? 'Nuit du 31 octobre : la lune de sang se lève… « Un bonbon ou un sort ? » cache un objet ce soir.' : 'Retour à une nuit normale', 3600); }
      else if (k === 'main') hwHandprint();
      else if (k === 'bougie') { const c = document.querySelector('.ts-card'); if (c) window.scrollTo({ top: c.getBoundingClientRect().top + scrollY - 120, behavior: 'smooth' }); toast('En démo, tu peux allumer plusieurs bougies d\'affilée. La 1re et la 7e débloquent un objet.', 3800); }
      else if (k === 'sort') { const K = Object.keys(HW_SPELLS); ui.spellK = ((ui.spellK ?? -1) + 1) % K.length; hwSpell(false, false, K[ui.spellK]); }
      else if (k === 'spectre') hwPrGhost();
      else if (k === 'bouchon') nyCork();
      else if (k === 'givre') { frGrow(); frEl.classList.add('fast'); }
      else if (k === 'cadeau') { const g = document.querySelector('.xm-gift'); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - 200, behavior: 'smooth' }); }
    }, 700);
  },
});

const DEMO_EVENTS = [['lune', '🌕 Pleine lune du 31'], ['cadeau', '🎁 Cadeau du 25'], ['jan1', '🥂 1er janvier'], ['givre', '❄️ Givre'], ['bouchon', '🍾 Bouchon'], ['spectre', '👻 Spectre du record'], ['main', '🩸 Main sanglante'], ['sort', '🪄 Un sort'], ['bougie', '🕯️ Toussaint'], ['fete', '🎉 Fêtes du calendrier'], ['pet', '🐾 Compagnon'], ['tout', '🔓 Tout débloquer']];
function demoCard() {
  return DEMO
    ? `<span class="label">Mode démo</span><div class="card"><p class="muted" style="margin-top:0">Tu es dans la démo : un an de fausses données. Rien n'est envoyé au serveur.</p><span class="muted" style="display:block;font-size:13px;margin:0 0 6px">Essayer le feu d'artifice (touche-le pour l'arrêter) :</span><div class="demo-fw"><button class="btn" data-action="demo-fw" data-fw="ny">🎆 Nouvel An</button><button class="btn" data-action="demo-fw" data-fw="juillet">🇫🇷 14 juillet</button></div><span class="muted" style="display:block;font-size:13px;margin:0 0 6px">Essayer les surprises qui n'arrivent qu'un jour (le thème change tout seul) :</span><div class="demo-ev">${DEMO_EVENTS.map(([k, l]) => `<button class="btn small" data-action="demo-ev" data-ev="${k}">${l}</button>`).join('')}</div><button class="btn primary" data-action="demo-off" style="margin:0">Quitter la démo et retrouver mes données</button></div>`
    : `<span class="label">Mode démo</span><div class="card"><p class="muted" style="margin-top:0">Explore toute l'app avec un an de fausses séances, records, pesées et une bande d'amis. Tes vraies données restent intactes.</p><button class="btn" data-action="demo-on" style="margin:0">${ic('sparkles')} Ouvrir la démo</button></div>`;
}

// Pastille permanente en mode démo
if (DEMO) {   // quelques amis de la démo portent un cadre de profil, pour voir ce que tes amis verront
  const FR = { 'demo-f1': 'houx', 'demo-f3': 'toile', 'demo-f8': 'dore' };
  (state.friends || []).forEach(f => { if (FR[f.id] && !f.fr) f.fr = FR[f.id]; if (!f.ver) f.ver = APP_VERSION; });   // amis de la démo à jour : pas d'étiquette « app pas à jour »
}
if (DEMO) {
  document.body.classList.add('is-demo');
  const pill = document.createElement('button');
  pill.className = 'demo-pill'; pill.dataset.action = 'demo-off';
  pill.innerHTML = 'DÉMO <span>· Quitter</span>';
  (document.querySelector('.topbar') || document.body).appendChild(pill);
}
