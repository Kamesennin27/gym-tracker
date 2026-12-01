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
const LEVEL_NAMES = ['Initié', 'Débutant', 'Novice', 'Intermédiaire', 'Avancé', 'Élite'];
const LEVEL_COLORS = ['#64748b', '#94a3b8', '#60a5fa', '#4ade80', '#facc15', '#f472b6'];
const STANDARDS = {
  'squat': { name: 'Squat', H: [0.75, 1.0, 1.5, 2.0, 2.5], F: [0.5, 0.75, 1.0, 1.5, 1.9] },
  'developpe couche': { name: 'Développé couché', H: [0.5, 0.75, 1.0, 1.5, 2.0], F: [0.25, 0.5, 0.75, 1.0, 1.4] },
  'souleve de terre': { name: 'Soulevé de terre', H: [1.0, 1.25, 1.75, 2.5, 3.0], F: [0.5, 1.0, 1.25, 1.75, 2.4] },
  'developpe militaire': { name: 'Développé militaire', H: [0.35, 0.55, 0.75, 1.0, 1.3], F: [0.2, 0.35, 0.5, 0.75, 1.0] },
  'rowing barre': { name: 'Rowing barre', H: [0.5, 0.75, 1.0, 1.5, 1.75], F: [0.25, 0.4, 0.65, 0.9, 1.2] },
};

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
];
