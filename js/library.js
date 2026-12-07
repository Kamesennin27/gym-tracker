'use strict';

/* =========================================================
   Bibliothèque : exercices par muscle, niveaux de force, badges.
   ========================================================= */

const LIBRARY = {
  'Pectoraux': ['Développé couché', 'Développé incliné barre', 'Développé incliné haltères', 'Développé couché haltères', 'Dips', 'Écarté poulie', 'Pec deck', 'Chest press machine', 'Pompes'],
  'Dos': ['Tractions', 'Tirage vertical', 'Tirage horizontal', 'Rowing barre', 'Rowing haltère', 'Rowing T-bar', 'Pull-over poulie', 'Soulevé de terre', 'Shrugs'],
  'Épaules': ['Développé militaire', 'Développé épaules haltères', 'Élévations latérales', 'Élévations latérales poulie', 'Oiseau', 'Face pull', 'Arnold press'],
  'Quadriceps': ['Squat', 'Front squat', 'Presse à cuisses', 'Hack squat', 'Fentes', 'Fentes bulgares', 'Leg extension', 'Goblet squat'],
  'Ischios': ['Soulevé de terre roumain', 'Leg curl', 'Leg curl assis', 'Good morning', 'Nordic curl'],
  'Fessiers': ['Hip thrust', 'Fentes arrière', 'Abducteurs machine', 'Kickback poulie', 'Glute bridge'],
  'Biceps': ['Curl biceps', 'Curl haltères', 'Curl marteau', 'Curl incliné', 'Curl pupitre', 'Curl poulie'],
  'Triceps': ['Extension triceps poulie', 'Barre front', 'Dips banc', 'Extension triceps nuque', 'Développé couché prise serrée', 'Kickback triceps'],
  'Mollets': ['Mollets debout', 'Mollets assis', 'Mollets à la presse'],
  'Abdos': ['Crunch', 'Relevé de jambes', 'Gainage', 'Crunch poulie', 'Ab wheel'],
};
const LIB_MUSCLE = new Map();
Object.entries(LIBRARY).forEach(([m, names]) => names.forEach(n => LIB_MUSCLE.set(keyEx(n), m)));

/* ---------- Niveaux de force (1RM ÷ poids de corps) ----------
   Seuils indicatifs inspirés des standards de force usuels.
   Index : Débutant, Novice, Intermédiaire, Avancé, Élite. */
const LEVEL_NAMES = ['Initié', 'Débutant', 'Novice', 'Intermédiaire', 'Avancé', 'Élite', 'Légende', 'Mythique'];
const LEVEL_COLORS = ['#64748b', '#94a3b8', '#60a5fa', '#4ade80', '#facc15', '#f472b6', '#a78bfa', 'linear-gradient(135deg, #f97316, #ef4444 55%, #a855f7)'];
/* Niveaux de force : 1RM estimé ÷ poids de corps (seuils Débutant → Élite).
   Grands mouvements : repères classiques. Isolation, machines, poulies : repères approximatifs
   inspirés des bases de données de pratiquants. side: true = charge par haltère / par côté. */
/* Au-delà d'Élite : Légende et Mythique (niveau compétition / records). Les machines et poulies
   permettent des charges plus lourdes (leviers, guidage) : leurs paliers du haut sont plus espacés. */
const MACH_STD_RE = /machine|smith|guid|pendul|chest press|pec deck|presse|hack|leg ext|leg curl|poulie|tirage|pull-?over|face pull|shrug/i;
const topTiers = (T, mach) => { const e = T[T.length - 1], k = mach ? [1.3, 1.6] : [1.2, 1.4]; return [...T, ...k.map(f => Math.round(e * f * 100) / 100)]; };
const STD = (name, m, iso, H, re, opts = {}) => {
  const F = opts.F || H.map(x => Math.round(x * (['Quadriceps', 'Ischios', 'Fessiers', 'Mollets'].includes(m) ? 0.72 : 0.6) * 100) / 100), mach = MACH_STD_RE.test(name);
  return { name, m, iso, re, ...opts, H: topTiers(H, mach), F: topTiers(F, mach) };
};
const STANDARDS = {
  'squat': STD('Squat', 'Quadriceps', false, [0.75, 1.0, 1.5, 2.0, 2.5], /^squat|back squat|squat barre/i, { F: [0.5, 0.75, 1.0, 1.5, 1.9] }),
  'developpe couche': STD('Développé couché', 'Pectoraux', false, [0.5, 0.75, 1.0, 1.5, 2.0], /^d[ée]velopp[ée] couch[ée](?!.*halt)|bench press/i, { F: [0.25, 0.5, 0.75, 1.0, 1.4] }),
  'souleve de terre': STD('Soulevé de terre', 'Dos', false, [1.0, 1.25, 1.75, 2.5, 3.0], /^soulev[ée] de terre(?! roumain)|deadlift(?! roumain)/i, { F: [0.5, 1.0, 1.25, 1.75, 2.4] }),
  'developpe militaire': STD('Développé militaire', 'Épaules', false, [0.35, 0.55, 0.75, 1.0, 1.3], /militaire|overhead press|d[ée]velopp[ée] [ée]paules? barre/i, { F: [0.2, 0.35, 0.5, 0.75, 1.0] }),
  'rowing barre': STD('Rowing barre', 'Dos', false, [0.5, 0.75, 1.0, 1.5, 1.75], /rowing (barre|t-?bar|pendlay)|barbell row/i, { F: [0.25, 0.4, 0.65, 0.9, 1.2] }),
  // Pectoraux
  'developpe incline barre': STD('Développé incliné barre', 'Pectoraux', false, [0.4, 0.6, 0.85, 1.2, 1.55], /inclin[ée].*barre|barre.*inclin/i),
  'developpe couche haltere': STD('Développé couché haltères', 'Pectoraux', false, [0.2, 0.32, 0.47, 0.68, 0.9], /couch[ée].*halt|halt.*couch/i, { side: true }),
  'developpe incline haltere': STD('Développé incliné haltères', 'Pectoraux', false, [0.16, 0.28, 0.42, 0.6, 0.8], /inclin[ée].*halt|halt.*inclin/i, { side: true }),
  'developpe militaire machine': STD('Développé épaules machine', 'Épaules', false, [0.35, 0.6, 0.9, 1.3, 1.75], /(militaire|[ée]paules?|shoulder press).*(machine|smith|guid|convergent|hammer)|(machine|smith|guid[ée]e?|convergent).*(militaire|[ée]paule)/i),
  'developpe couche machine': STD('Développé couché Smith / guidé', 'Pectoraux', false, [0.5, 0.8, 1.1, 1.5, 1.9], /couch[ée].*(smith|guid|convergent|hammer)|(smith|guid[ée]e?).*couch/i),
  'developpe incline machine': STD('Développé incliné machine', 'Pectoraux', false, [0.35, 0.6, 0.9, 1.25, 1.65], /inclin[ée].*(machine|smith|guid|convergent|hammer)|(machine|smith|guid[ée]e?).*inclin/i),
  'squat machine': STD('Squat Smith / belt squat', 'Quadriceps', false, [0.75, 1.15, 1.6, 2.15, 2.75], /squat.*(smith|guid|machine|belt)|(smith|guid[ée]e?).*squat|belt squat|v-?squat/i),
  // Pendulum : seuls les disques comptent, et le levier rend le haut du mouvement très dur → charges bien plus faibles qu'au squat
  'pendulum': STD('Pendulum squat', 'Quadriceps', false, [0.35, 0.55, 0.8, 1.1, 1.45], /pendul/i),
  'rowing machine': STD('Rowing machine', 'Dos', false, [0.5, 0.8, 1.15, 1.55, 2.0], /rowing.*(machine|guid|convergent|hammer)|(machine|convergent).*row|\brow machine/i),
  // d'après ~15 000 résultats de pratiquants (Strength Level) : moyenne homme ≈ 58 kg, niveau intermédiaire ≈ 0,75× le poids de corps
  'elevation laterale machine': STD('Élévations latérales machine', 'Épaules', true, [0.3, 0.5, 0.75, 1.1, 1.45], /[ée]l[ée]vations?.*(machine|guid)|lateral raise machine|(machine|guid[ée]e?).*(?<!uni)lat[ée]ral/i),
  'curl machine': STD('Curl machine', 'Biceps', true, [0.2, 0.35, 0.55, 0.8, 1.05], /curl.*(machine|guid)|(machine|guid[ée]e?).*curl|biceps.*machine/i),
  'extension triceps machine': STD('Extension triceps machine', 'Triceps', true, [0.25, 0.45, 0.7, 1.0, 1.35], /(triceps|extension).*(machine|guid)|(machine|guid[ée]e?).*triceps/i),
  'dips machine': STD('Dips machine', 'Triceps', false, [0.5, 0.8, 1.15, 1.6, 2.1], /dips?.*(machine|assis)|(machine|assis).*dips?/i),
  'chest press': STD('Chest press machine', 'Pectoraux', false, [0.4, 0.65, 0.95, 1.3, 1.7], /chest press|presse? (à |a )?pec|d[ée]velopp[ée].*machine|^convergente?$/i),
  'ecarte poulie': STD('Écarté poulie', 'Pectoraux', true, [0.1, 0.2, 0.35, 0.55, 0.8], /[ée]cart[ée].*poulie|cable fly|vis-?[àa]-?vis/i),
  'pec deck': STD('Pec deck', 'Pectoraux', true, [0.3, 0.5, 0.8, 1.1, 1.5], /pec ?deck|butterfly|[ée]cart[ée].*machine/i),
  'ecarte haltere': STD('Écarté haltères', 'Pectoraux', true, [0.06, 0.12, 0.2, 0.3, 0.42], /[ée]cart[ée]/i, { side: true }),
  // Dos
  'tirage vertical': STD('Tirage vertical', 'Dos', false, [0.5, 0.75, 1.0, 1.3, 1.6], /tirage (vertical|poitrine|nuque)|lat ?pull/i),
  'tirage horizontal': STD('Tirage horizontal', 'Dos', false, [0.5, 0.75, 1.0, 1.35, 1.7], /tirage horizontal|rowing (assis|poulie|machine)|seated row/i),
  'rowing haltere': STD('Rowing haltère', 'Dos', false, [0.25, 0.42, 0.65, 0.95, 1.25], /rowing.*halt|halt.*rowing|row.*dumbbell/i, { side: true }),
  'pull over': STD('Pull-over poulie', 'Dos', true, [0.2, 0.35, 0.55, 0.8, 1.05], /pull-?over/i),
  'shrug': STD('Shrugs', 'Dos', true, [0.6, 1.0, 1.4, 1.9, 2.4], /shrug|haussement/i),
  // Épaules
  'developpe epaule haltere': STD('Développé épaules haltères', 'Épaules', false, [0.14, 0.24, 0.37, 0.52, 0.7], /(d[ée]velopp[ée]|press).*(halt|arnold)|arnold/i, { side: true }),
  'elevation laterale': STD('Élévations latérales', 'Épaules', true, [0.05, 0.1, 0.17, 0.26, 0.38], /[ée]l[ée]vations? (?<!uni)lat[ée]ral(?:es?)?(?!.*poulie)|lateral raise/i, { side: true }),
  'elevation laterale poulie': STD('Élévations latérales poulie', 'Épaules', true, [0.03, 0.06, 0.11, 0.17, 0.25], /[ée]l[ée]vations?.*poulie|(?<!uni)lat[ée]ral(?:es?)?.*poulie|poulie.*(?<!uni)lat[ée]ral/i, { side: true }),
  'oiseau': STD('Oiseau (haltères)', 'Épaules', true, [0.05, 0.09, 0.16, 0.25, 0.36], /oiseau|rear delt fly|reverse fly(?!.*machine)/i, { side: true }),
  'arriere epaule poulie': STD('Arrière d\'épaule poulie', 'Épaules', true, [0.03, 0.06, 0.11, 0.17, 0.25], /arri[èe]re.*(poulie|c[âa]ble)|(poulie|c[âa]ble).*arri[èe]re/i, { side: true }),
  'arriere epaule machine': STD('Arrière d\'épaule machine', 'Épaules', true, [0.2, 0.35, 0.55, 0.8, 1.1], /reverse ?pec|pec deck invers|arri[èe]re.*machine|machine.*arri[èe]re/i),
  'face pull': STD('Face pull', 'Épaules', true, [0.2, 0.33, 0.5, 0.72, 0.95], /face ?pull/i),
  // Bras
  'curl barre': STD('Curl barre', 'Biceps', true, [0.2, 0.37, 0.55, 0.8, 1.05], /curl (barre|ez|biceps barre)|barbell curl/i),
  'curl haltere': STD('Curl haltères', 'Biceps', true, [0.1, 0.18, 0.3, 0.45, 0.62], /curl(?!.*(barre|poulie|pupitre|marteau|hammer|inclin|ischio|jambe|leg)).*(halt)?|^curl biceps$/i, { side: true }),
  'curl marteau': STD('Curl marteau', 'Biceps', true, [0.1, 0.2, 0.32, 0.48, 0.65], /marteau|hammer/i, { side: true }),
  'curl incline': STD('Curl incliné', 'Biceps', true, [0.07, 0.13, 0.22, 0.33, 0.46], /curl.*inclin/i, { side: true }),
  'curl pupitre': STD('Curl pupitre', 'Biceps', true, [0.15, 0.28, 0.45, 0.65, 0.88], /pupitre|preacher|larry scott/i),
  'curl poulie': STD('Curl poulie', 'Biceps', true, [0.15, 0.28, 0.45, 0.68, 0.92], /curl.*poulie|cable curl/i),
  'extension triceps poulie': STD('Extension triceps poulie', 'Triceps', true, [0.2, 0.35, 0.55, 0.8, 1.1], /triceps.*poulie|poulie.*triceps|push-?down|corde|courte portion/i),
  'barre au front': STD('Barre au front', 'Triceps', true, [0.15, 0.28, 0.45, 0.68, 0.95], /barre (au |front)|skull|barre front/i),
  'extension triceps nuque': STD('Extension triceps nuque', 'Triceps', true, [0.1, 0.2, 0.33, 0.5, 0.7], /nuque|overhead.*(triceps|extension)|triceps.*(nuque|au-dessus)|longue portion/i),
  'kickback triceps': STD('Kickback triceps', 'Triceps', true, [0.04, 0.08, 0.14, 0.22, 0.32], /kickback(?!.*fess)/i, { side: true }),
  'developpe couche prise serree': STD('Développé couché prise serrée', 'Triceps', false, [0.45, 0.65, 0.9, 1.3, 1.7], /prise serr[ée]e|close grip/i),
  // Jambes
  'front squat': STD('Front squat', 'Quadriceps', false, [0.6, 0.85, 1.2, 1.6, 2.0], /front squat/i),
  'presse a cuisse': STD('Presse à cuisses', 'Quadriceps', false, [1.25, 2.0, 3.0, 4.0, 5.0], /presse(?! .*mollet)|leg press/i),
  'hack squat': STD('Hack squat', 'Quadriceps', false, [0.75, 1.25, 1.8, 2.5, 3.2], /hack/i),
  'leg extension': STD('Leg extension', 'Quadriceps', true, [0.5, 0.8, 1.15, 1.6, 2.1], /leg ?ext|extension (des )?(jambes|quadri)/i),
  'fente': STD('Fentes / bulgares', 'Quadriceps', false, [0.3, 0.5, 0.75, 1.05, 1.4], /fente|bulgar|split squat|lunge/i),
  'souleve de terre roumain': STD('Soulevé de terre roumain', 'Ischios', false, [0.75, 1.1, 1.5, 2.0, 2.5], /roumain|rdl|jambes tendues|stiff/i),
  'leg curl': STD('Leg curl', 'Ischios', true, [0.35, 0.55, 0.8, 1.1, 1.45], /leg ?curl|curl (ischio|jambes?)/i),
  'hip thrust': STD('Hip thrust', 'Fessiers', false, [0.75, 1.25, 1.85, 2.6, 3.4], /hip ?thrust|glute bridge|pont fessier/i),
  'mollet debout': STD('Mollets', 'Mollets', true, [0.75, 1.25, 1.9, 2.6, 3.4], /mollet|calf/i),
};
/** Ordre de recherche : les noms précis avant les familles générales. */
const STD_FIRST = ['pendulum', 'elevation laterale machine', 'curl machine', 'extension triceps machine', 'dips machine', 'developpe militaire machine', 'developpe couche machine', 'developpe incline machine', 'squat machine', 'rowing machine', 'arriere epaule machine', 'arriere epaule poulie', 'developpe couche prise serree', 'curl incline', 'elevation laterale poulie', 'extension triceps nuque', 'souleve de terre roumain', 'front squat'];
const STD_LAST = ['curl haltere', 'ecarte haltere'];
const STD_ORDER = [...STD_FIRST, ...Object.keys(STANDARDS).filter(k => !STD_FIRST.includes(k) && !STD_LAST.includes(k)), ...STD_LAST];
/** Exercices au poids du corps (charge notée = lest seulement) : pas de repère de force fiable. */
const BW_RE = /^d[ée]fi\b|\bdips?\b(?!.*(machine|assis))|traction|pull-?up|chin-?up|\bpompes?\b|push-?up|gainage|crunch|relev[ée] de jambe/i;
/** Variantes d'un même mouvement selon le matériel choisi (Fiche exercice → « Fait à »). */
const EQUIP = {
  machine: { 'developpe militaire': 'developpe militaire machine', 'developpe epaule haltere': 'developpe militaire machine', 'developpe couche': 'developpe couche machine', 'developpe couche haltere': 'chest press',
    'developpe incline barre': 'developpe incline machine', 'developpe incline haltere': 'developpe incline machine', 'squat': 'squat machine', 'front squat': 'squat machine', 'rowing barre': 'rowing machine', 'rowing haltere': 'rowing machine',
    'elevation laterale': 'elevation laterale machine', 'elevation laterale poulie': 'elevation laterale machine', 'curl haltere': 'curl machine', 'curl barre': 'curl machine', 'curl pupitre': 'curl machine', 'curl poulie': 'curl machine',
    'extension triceps poulie': 'extension triceps machine', 'barre au front': 'extension triceps machine', 'extension triceps nuque': 'extension triceps machine',
    'ecarte poulie': 'pec deck', 'ecarte haltere': 'pec deck', 'oiseau': 'arriere epaule machine', 'arriere epaule poulie': 'arriere epaule machine' },
  halteres: { 'developpe militaire': 'developpe epaule haltere', 'developpe militaire machine': 'developpe epaule haltere', 'developpe couche': 'developpe couche haltere', 'developpe couche machine': 'developpe couche haltere', 'chest press': 'developpe couche haltere',
    'developpe incline barre': 'developpe incline haltere', 'developpe incline machine': 'developpe incline haltere', 'rowing barre': 'rowing haltere', 'rowing machine': 'rowing haltere',
    'elevation laterale machine': 'elevation laterale', 'elevation laterale poulie': 'elevation laterale', 'curl machine': 'curl haltere', 'curl barre': 'curl haltere', 'curl poulie': 'curl haltere',
    'pec deck': 'ecarte haltere', 'ecarte poulie': 'ecarte haltere', 'arriere epaule machine': 'oiseau', 'arriere epaule poulie': 'oiseau' },
  barre: { 'developpe militaire machine': 'developpe militaire', 'developpe epaule haltere': 'developpe militaire', 'developpe couche machine': 'developpe couche', 'developpe couche haltere': 'developpe couche', 'chest press': 'developpe couche',
    'developpe incline machine': 'developpe incline barre', 'developpe incline haltere': 'developpe incline barre', 'squat machine': 'squat', 'rowing machine': 'rowing barre', 'rowing haltere': 'rowing barre',
    'curl machine': 'curl barre', 'curl haltere': 'curl barre', 'curl poulie': 'curl barre', 'extension triceps machine': 'barre au front', 'extension triceps poulie': 'barre au front' },
  poulie: { 'elevation laterale': 'elevation laterale poulie', 'elevation laterale machine': 'elevation laterale poulie', 'curl haltere': 'curl poulie', 'curl barre': 'curl poulie', 'curl machine': 'curl poulie',
    'ecarte haltere': 'ecarte poulie', 'pec deck': 'ecarte poulie', 'oiseau': 'arriere epaule poulie', 'arriere epaule machine': 'arriere epaule poulie', 'barre au front': 'extension triceps poulie', 'extension triceps machine': 'extension triceps poulie',
    'rowing barre': 'tirage horizontal', 'rowing machine': 'tirage horizontal' },
};
const EQUIP_LABELS = [['barre', 'Barre'], ['halteres', 'Haltères'], ['poulie', 'Poulie'], ['machine', 'Machine / Smith']];
/** Choix de matériel proposés pour un exercice (selon son repère de base). */
function equipOptions(name) {
  const S = standardFor(name, true);
  if (!S) return [];
  return EQUIP_LABELS.filter(([k]) => EQUIP[k][S.key] || Object.values(EQUIP[k]).includes(S.key) || meta(name).equip === k);   // variantes possibles + matériel d'origine
}
const UNI_RE = /unilat|1 bras|un bras|une main|1 main|une jambe|1 jambe|single|one arm/i;
/** Marques de machines : « Élévation latérale Technogym » = la machine, pas les haltères. */
const MACHINE_BRAND_RE = /technogym|hammer ?strength|cybex|life ?fitness|matrix|panatta|nautilus|gym ?80|prime|atlantis|precor|star ?trac|pure ?strength|selection|eleiko machine|hoist|bodytone|newtech/i;
/** Repère de force d'un exercice : correspondance exacte, puis par nom, puis le plus proche du même muscle. */
function standardFor(name, raw) {
  if (BW_RE.test(name)) return null;
  const k = keyEx(name);
  let key = STANDARDS[k] ? k : STD_ORDER.find(x => STANDARDS[x].re.test(name)), approx = false;
  if (!key) {
    const m = muscleOf(name), iso = !isCompound(name);
    key = Object.keys(STANDARDS).find(x => STANDARDS[x].m === m && STANDARDS[x].iso === iso) || Object.keys(STANDARDS).find(x => STANDARDS[x].m === m);
    approx = true;
    // nom inconnu sans « barre » ni « haltères » (ex. « Convergente », « Incliné LOW ») : très souvent une machine
    if (key && !/barre|halt|ez\b|kettle/i.test(name)) {
      if (m === 'Pectoraux' && !iso && /inclin/i.test(name)) key = 'developpe incline machine';
      else if (EQUIP.machine[key]) key = EQUIP.machine[key];
    }
  }
  if (!key) return null;
  if (MACHINE_BRAND_RE.test(name) && EQUIP.machine[key]) key = EQUIP.machine[key];
  const eq = !raw && typeof meta === 'function' && meta(name).equip;
  if (eq && EQUIP[eq] && EQUIP[eq][key]) key = EQUIP[eq][key];
  const st = STANDARDS[key];
  const factor = UNI_RE.test(name) && !st.side ? 2 : 1;   // un bras / une jambe : on compare le double au repère à deux bras
  return { key, st, factor, approx, uni: factor === 2 };
}

/* ---------- Badges ---------- */
const BADGES = [
  ['first', '🎉', 'Première séance', 'Terminer une séance', s => s.n >= 1],
  ['s10', '🔟', 'Habitué', '10 séances', s => s.n >= 10],
  ['s25', '🎯', 'Régulier', '25 séances', s => s.n >= 25],
  ['s50', '🥉', 'Acharné', '50 séances', s => s.n >= 50],
  ['s100', '💯', 'Centurion', '100 séances', s => s.n >= 100],
  ['s250', '🏛️', 'Légende de la salle', '250 séances', s => s.n >= 250],
  ['st2', '🔥', 'Lancé', 'Objectif hebdo tenu 2 semaines de suite', s => s.streak >= 2],
  ['st4', '🔥', 'Un mois carré', '4 semaines de suite', s => s.streak >= 4],
  ['st8', '🚀', 'Discipline', '8 semaines de suite', s => s.streak >= 8],
  ['st12', '👑', 'Machine', '12 semaines de suite', s => s.streak >= 12],
  ['pr1', '🏆', 'Premier record', 'Battre un record', s => s.prs >= 1],
  ['pr10', '🏅', 'Collectionneur', '10 records', s => s.prs >= 10],
  ['pr50', '💎', 'Inarrêtable', '50 records', s => s.prs >= 50],
  ['v10', '🧱', '10 tonnes', '10 t soulevées au total', s => s.vol >= 10000],
  ['v100', '🏗️', '100 tonnes', '100 t soulevées au total', s => s.vol >= 100000],
  ['v1000', '🌋', '1 000 tonnes', '1 000 t soulevées au total', s => s.vol >= 1000000],
  ['bench100', '💪', 'Club des 100', '100 kg au développé couché', s => (s.top['developpe couche'] || 0) >= 100],
  ['benchbw', '⚖️', 'Son poids au couché', 'Développé couché ≥ poids de corps', s => s.bw && (s.top['developpe couche'] || 0) >= s.bw],
  ['squat140', '🦵', 'Club 140', '140 kg au squat', s => (s.top['squat'] || 0) >= 140],
  ['dl180', '🐂', 'Club 180', '180 kg au soulevé de terre', s => (s.top['souleve de terre'] || 0) >= 180],
  ['early', '🌅', 'Lève-tôt', '5 séances commencées avant 8 h', s => s.early >= 5],
  ['night', '🦉', 'Oiseau de nuit', '5 séances commencées après 21 h', s => s.night >= 5],
  ['friend', '🤝', 'Pas seul', 'Ajouter un ami', s => s.friends >= 1],
  ['weigh30', '📉', 'Rigoureux', '30 pesées', s => s.weighs >= 30],
  ['measure', '📏', 'Mètre ruban', 'Noter ses mensurations', s => s.measures >= 1],
  ['wgoal', '🎯', 'Cap atteint', 'Atteindre son objectif de poids', s => s.wgoal],
  ['avent', '🎄', 'Esprit de Noël', 'Relever les 24 défis du calendrier de l\'avent', () => false],
];
