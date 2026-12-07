'use strict';

/* =========================================================
   Calendrier de l'avent (1er → 24 décembre) : une case par jour,
   un mini-défi sportif + un conseil. Les cases des jours passés
   restent ouvrables jusqu'au 31 (rattrapage).
   state.advent = { y, open: [jours], done: [jours] }
   ========================================================= */

// auto : 'session' (séance faite ce jour-là), 'weigh' (pesée), 'pr' (record), 'measure' (mensurations)
const ADVENT = [
  null,
  { ico: '🎁', t: 'Fais une séance aujourd\'hui, n\'importe laquelle.', tip: 'Le plus dur, c\'est de passer la porte. Une fois à la salle, la séance se fait toute seule.', auto: 'session' },
  { ico: '🧊', t: 'Gainage : 3 × 40 s, 30 s de repos entre chaque.', tip: 'Serre les fessiers et rentre légèrement le nombril : la planche devient deux fois plus efficace.' },
  { ico: '⚖️', t: 'Pèse-toi ce matin, à jeun, après être passé aux toilettes.', tip: 'Le poids varie de 1 à 2 kg d\'un jour à l\'autre : seule la moyenne sur 7 jours compte.', auto: 'weigh' },
  { ico: '💧', t: 'Bois 2 litres d\'eau dans la journée.', tip: 'Même une légère déshydratation fait perdre de la force. Un grand verre au réveil, un pendant la séance.' },
  { ico: '🔥', t: '50 pompes dans la journée, en autant de séries que tu veux.', tip: 'Pas assez de force ? Mains sur un banc : c\'est plus facile et ça compte quand même.' },
  { ico: '🏋️', t: 'Séance du jour : ajoute 1 rep à ta première série de travail.', tip: 'Une rep de plus par semaine, c\'est 50 reps de plus en un an. La progression, c\'est ça.', auto: 'session' },
  { ico: '😴', t: 'Couche-toi 30 minutes plus tôt que d\'habitude.', tip: 'C\'est pendant le sommeil que le muscle se reconstruit. 7 à 9 h, c\'est un vrai complément gratuit.' },
  { ico: '🦵', t: '100 squats au poids du corps dans la journée.', tip: 'Descends au moins jusqu\'à ce que les cuisses soient parallèles au sol, talons bien au sol.' },
  { ico: '🥩', t: 'Une source de protéines à chaque repas aujourd\'hui.', tip: 'Repère simple : 1,6 à 2 g de protéines par kilo de poids de corps et par jour.' },
  { ico: '📏', t: 'Prends tes mensurations (onglet Corps).', tip: 'Le tour de bras et de taille racontent souvent mieux tes progrès que la balance.', auto: 'measure' },
  { ico: '🏆', t: 'Bats un record, même petit : 1 rep ou 1 kg de plus suffit.', tip: 'Choisis un exercice où tu te sens bien en ce moment, pas celui qui stagne.', auto: 'pr' },
  { ico: '🧘', t: '10 minutes d\'étirements ou de mobilité.', tip: 'Hanches et dos du haut en priorité : ce sont eux qui bloquent le squat et le développé.' },
  { ico: '🚶', t: '8 000 pas dans la journée.', tip: 'Marcher aide à récupérer des jambes et brûle des calories sans fatiguer.' },
  { ico: '💪', t: 'Séance du jour, avec ta meilleure technique : tempo lent à la descente.', tip: '3 secondes en descente sur chaque rep : moins lourd, mais beaucoup plus de travail musculaire.', auto: 'session' },
  { ico: '🪜', t: 'Monte les escaliers au lieu de l\'ascenseur toute la journée.', tip: 'Les petits gestes quotidiens comptent autant que la séance pour la forme générale.' },
  { ico: '⏱️', t: 'Chaise contre le mur : tiens le plus longtemps possible.', tip: 'Cuisses parallèles au sol, dos collé au mur. Note ton temps et refais-le le 23 !' },
  { ico: '🍊', t: '5 fruits et légumes aujourd\'hui.', tip: 'L\'hiver fatigue l\'immunité : agrumes, kiwis et légumes verts aident à rester en forme pour s\'entraîner.' },
  { ico: '🤝', t: 'Envoie un message d\'encouragement à un ami de la salle (ou réagis à sa séance).', tip: 'S\'entraîner à plusieurs, c\'est 2 fois plus de chances de tenir sur la durée.' },
  { ico: '🏋️', t: 'Séance du jour : finis ton dernier exercice par une série de plus.', tip: 'Une série en plus sur un exercice d\'isolation ne fatigue presque pas, mais ajoute du volume.', auto: 'session' },
  { ico: '📵', t: 'Repos entre les séries sans téléphone, minuteur de l\'app seulement.', tip: 'Les repos trop longs « juste un message » cassent le rythme. Respecte le minuteur.' },
  { ico: '🔥', t: 'Burpees : 3 × 10, aussi vite que possible avec une bonne forme.', tip: 'Poitrine au sol, saut en haut, mains au-dessus de la tête. Ça réchauffe pour l\'hiver !' },
  { ico: '🧊', t: 'Gainage : 3 × 50 s (10 s de plus que le 2 décembre).', tip: 'Tu vois ? En 3 semaines, le corps s\'adapte. C\'est le même principe pour tout.' },
  { ico: '⏱️', t: 'Chaise contre le mur : bats ton temps du 16 décembre.', tip: 'Peu importe le résultat : tu l\'as refait, c\'est ça la régularité.' },
  { ico: '🎄', t: 'Dernière case : une séance de réveillon, même courte, avant la fête.', tip: 'Profite des fêtes sans culpabiliser : 2 ou 3 jours de pause ne font rien perdre. Joyeux Noël 🎁', auto: 'session' },
];
const ADVENT_ORDER = [7, 18, 3, 12, 22, 1, 15, 9, 20, 5, 13, 24, 2, 17, 10, 6, 21, 14, 4, 19, 11, 16, 8, 23];

function adventState() {
  const y = new Date().getFullYear();
  if (!state.advent || state.advent.y !== y) state.advent = { y, open: [], done: [] };
  return state.advent;
}
const adventSeason = () => new Date().getMonth() === 11;
const adventToday = () => (adventSeason() ? new Date().getDate() : 0);
const adventIso = d => `${new Date().getFullYear()}-12-${String(d).padStart(2, '0')}`;
/** Défi validé automatiquement par les données de ce jour-là ? */
function adventAuto(d) {
  const a = ADVENT[d].auto, iso = adventIso(d);
  if (!a) return false;
  if (a === 'weigh') return state.weights.some(w => w.date === iso);
  if (a === 'measure') return (state.measures || []).some(m => m.date === iso);
  const ss = state.sessions.filter(s => isoOf(s.start) === iso);
  return a === 'pr' ? ss.some(s => s.exercises.some(e => e.sets.some(x => x.pr))) : ss.length > 0;
}
function adventSync() {
  const A = adventState(); let n = 0;
  A.open.forEach(d => { if (!A.done.includes(d) && adventAuto(d)) { A.done.push(d); n++; } });
  if (n) save();
  return A;
}

function adventCard() {
  if (!adventSeason()) return '';
  const A = adventSync(), td = adventToday();
  const todayOpen = td <= 24 && A.open.includes(td);
  const sub = td > 24 ? `${A.done.length}/24 défis relevés${A.done.length === 24 ? ' · complet 🎉' : ''}` : todayOpen ? `Case ${td} ouverte · ${A.done.length}/24 défis relevés` : `La case du ${td} t'attend 🎁`;
  return `<button class="card advent-cta${!todayOpen && td <= 24 ? ' ping' : ''}" data-action="advent-open">
    <span class="adv-cta-ico">🎄</span>
    <span class="adv-cta-t"><b>Calendrier de l'avent</b><span>${sub}</span></span>
    <span class="adv-cta-stars">${'★'.repeat(Math.min(5, Math.round(A.done.length / 5)))}</span>
  </button>`;
}

function adventHTML(sel) {
  const A = adventSync(), td = adventToday();
  const doors = ADVENT_ORDER.map(d => {
    const open = A.open.includes(d), done = A.done.includes(d), locked = d > td;
    return `<button class="adv-door${open ? ' open' : ''}${done ? ' done' : ''}${locked ? ' locked' : ''}${d === td ? ' today' : ''}${d === sel ? ' sel' : ''}${d === 24 ? ' big' : ''}" data-d="${d}" aria-label="Case ${d}${locked ? ', pas encore' : open ? ', ouverte' : ''}${done ? ', défi relevé' : ''}">
      <span class="adv-in">${ADVENT[d].ico}${done ? '<i>✓</i>' : ''}</span><span class="adv-lid"><b>${d}</b></span></button>`;
  }).join('');
  let detail = `<p class="adv-hint">${td > 24 ? 'Le calendrier est fini : tu peux encore ouvrir les cases oubliées jusqu\'au 31.' : 'Ouvre la case du jour. Les cases passées restent ouvrables : rattrape-les !'}</p>`;
  if (sel && A.open.includes(sel)) {
    const X = ADVENT[sel], done = A.done.includes(sel), auto = X.auto;
    detail = `<div class="adv-detail">
      <div class="adv-d-h"><span>${X.ico}</span><b>${sel} décembre</b></div>
      <p class="adv-d-t">${esc(X.t)}</p>
      <p class="adv-d-tip">💡 ${esc(X.tip)}</p>
      ${done ? '<div class="adv-ok">✓ Défi relevé, bravo !</div>'
        : `<button class="btn primary" data-adv="done" data-d="${sel}" style="margin:0">${auto ? '✓ C\'est fait (validé tout seul quand tu l\'enregistres)' : '✓ J\'ai relevé le défi'}</button>`}
    </div>`;
  }
  return `<div class="adv-sheet" role="dialog" aria-modal="true" aria-label="Calendrier de l'avent">
    <div class="adv-top"><b>🎄 Calendrier de l'avent</b><span>${A.done.length}/24 ★</span><button class="adv-x" data-adv="close" aria-label="Fermer">✕</button></div>
    <div class="adv-grid">${doors}</div>${detail}</div>`;
}

function openAdvent() {
  const bg = document.createElement('div');
  bg.className = 'adv-bg';
  let sel = null;
  const draw = () => { bg.innerHTML = adventHTML(sel); const det = bg.querySelector('.adv-detail'); if (det) requestAnimationFrame(() => det.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); };
  const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); render(); };
  bg.addEventListener('click', e => {
    if (e.target === bg) return close();
    const a = e.target.closest('[data-adv]');
    if (a && a.dataset.adv === 'close') return close();
    if (a && a.dataset.adv === 'done') {
      const d = +a.dataset.d, A = adventState();
      if (!A.done.includes(d)) A.done.push(d);
      save(); hapticPattern('pr'); draw();
      if (A.done.length === 24) {
        state.badges = state.badges || {}; if (!state.badges.avent) { state.badges.avent = Date.now(); save(); }
        prFlash('CALENDRIER COMPLET', '24 défis relevés · badge « Esprit de Noël » 🎄'); confetti();
      } else { toast(`★ ${A.done.length}/24`); prSound(); }
      return;
    }
    const door = e.target.closest('.adv-door');
    if (!door) return;
    const d = +door.dataset.d, A = adventState();
    if (d > adventToday()) { haptic(); toast(`Patience 🤫 Cette case s'ouvre le ${d} décembre`); return; }
    unlockAudio();
    if (!A.open.includes(d)) {
      A.open.push(d); save();
      door.classList.add('open', 'opening'); hapticPattern('set');
      if (typeof bell === 'function' && fxSoundOn() && actx) { bell(1318.5, 0, 0.8, 0.22); bell(1760, 0.12, 1, 0.18); jingle(0); jingle(0.1); }
      sel = d; setTimeout(draw, 650);
    } else { sel = d; haptic(); draw(); }
  });
  bg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  draw();
  document.body.appendChild(bg);
  // case du jour sélectionnée si déjà ouverte
  const td = adventToday();
  if (td && td <= 24 && adventState().open.includes(td)) { sel = td; draw(); }
}

Object.assign(actions, { 'advent-open'() { openAdvent(); } });
