'use strict';

/* =========================================================
   Mochi, la mascotte du thème Kawaii : un chat tigré lilas,
   tout rond, avec un bandeau de sport rose. Dessin original
   en SVG (aucune image), plusieurs poses.
   ========================================================= */

const MOCHI_C = { ink: '#3a0620', fur: '#d8c2ff', fur2: '#b597f2', belly: '#fff1e6', pink: '#ff4f9a', pink2: '#ffb3d4', blush: '#ff6f9f' };

function mochiSVG(pose = 'lift', size = 120) {
  const C = MOCHI_C, S = `stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
  const happy = pose === 'trophy' || pose === 'cheer', sleep = pose === 'sleep', wink = pose === 'shaker';
  const eye = (x, closed) => closed
    ? `<path d="M${x - 5} ${sleep ? 57 : 56} Q${x} ${sleep ? 61 : 51} ${x + 5} ${sleep ? 57 : 56}" fill="none" ${S}/>`
    : `<ellipse cx="${x}" cy="56" rx="5.4" ry="6.6" fill="${C.ink}"/><circle cx="${x + 1.9}" cy="53.4" r="2.1" fill="#fff"/><circle cx="${x - 1.6}" cy="58.8" r="1.1" fill="#fff"/>`;
  const mouth = happy ? `<path d="M54.5 66 Q60 74 65.5 66 Z" fill="${C.blush}" ${S}/>`
    : sleep ? `<path d="M57.5 67 Q60 68.6 62.5 67" fill="none" ${S}/>`
    : `<path d="M54 66 Q57 69.5 60 66 Q63 69.5 66 66" fill="none" ${S}/>`;
  const armDown = (x, r) => `<ellipse cx="${x}" cy="90" rx="7" ry="10.5" transform="rotate(${r} ${x} 90)" fill="${C.fur}" ${S}/>`;
  const paw = (x, y) => `<circle cx="${x}" cy="${y}" r="6.2" fill="${C.fur}" ${S}/><circle cx="${x}" cy="${y + 1.2}" r="1.8" fill="${C.pink2}"/>`;
  let back = '', front = '', arms = armDown(36, 18) + armDown(84, -18), extra = '';

  if (pose === 'lift') {            // haltère tenu devant soi
    arms = '';
    front = `<rect x="30" y="82" width="60" height="5" rx="2.5" fill="#6b7280" ${S}/>
      <rect x="22" y="73" width="10" height="23" rx="3" fill="${C.ink}"/><rect x="88" y="73" width="10" height="23" rx="3" fill="${C.ink}"/>
      <rect x="16" y="77" width="7" height="15" rx="2.5" fill="${C.pink}" ${S}/><rect x="97" y="77" width="7" height="15" rx="2.5" fill="${C.pink}" ${S}/>
      ${paw(44, 84)}${paw(76, 84)}`;
  } else if (pose === 'trophy') {   // coupe tenue à deux pattes
    arms = '';
    front = `<path d="M47 70 H73 V78 Q73 92 60 93 Q47 92 47 78 Z" fill="#facc15" ${S}/>
      <path d="M47 74 Q39 74 40 81 Q41 87 48 86" fill="none" ${S}/><path d="M73 74 Q81 74 80 81 Q79 87 72 86" fill="none" ${S}/>
      <rect x="56" y="92" width="8" height="6" fill="#eab308" ${S}/><rect x="49" y="97" width="22" height="6" rx="2" fill="#eab308" ${S}/>
      <path d="M60 75 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6-1.9 -3.6 1.9 .7-4 -2.9-2.8 4-.6z" fill="#fff7cc"/>
      ${paw(46, 86)}${paw(74, 86)}`;
  } else if (pose === 'shaker') {   // shaker à la main, clin d'œil
    arms = armDown(36, 18);
    front = `<rect x="82" y="66" width="16" height="30" rx="4" fill="${C.pink}" ${S}/><rect x="83" y="60" width="14" height="8" rx="2" fill="${C.ink}"/>
      <path d="M90 76 c-2-3-6-1-4 2 l4 4 4-4 c2-3-2-5-4-2z" fill="#fff"/>${paw(84, 84)}`;
  } else if (pose === 'cheer') {    // bras en l'air
    arms = `<ellipse cx="27" cy="74" rx="7" ry="11" transform="rotate(-35 27 74)" fill="${C.fur}" ${S}/><ellipse cx="93" cy="74" rx="7" ry="11" transform="rotate(35 93 74)" fill="${C.fur}" ${S}/>`;
    extra = `<path d="M14 52 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z" fill="#ffe27a"/><path d="M104 44 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6-4 -4-1.6 4-1.6z" fill="#ffe27a"/>
      <path d="M100 26 c-2-3-7-1-5 3 l5 5 5-5 c2-4-3-6-5-3z" fill="${C.pink}"/>`;
  } else if (pose === 'sleep') {    // sieste sur un coussin
    back = `<ellipse cx="60" cy="108" rx="50" ry="10" fill="${C.pink2}" ${S}/>`;
    extra = `<text x="92" y="30" font-family="ui-rounded, system-ui, sans-serif" font-weight="900" font-size="15" fill="#a78bfa">z</text><text x="102" y="18" font-family="ui-rounded, system-ui, sans-serif" font-weight="900" font-size="11" fill="#a78bfa">z</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" class="mochi" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Mochi, la mascotte">
    ${back}
    <path d="M82 98 Q108 96 104 74 Q102 64 109 60" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <path d="M82 98 Q108 96 104 74 Q102 64 109 60" fill="none" stroke="${C.fur}" stroke-width="5.4" stroke-linecap="round"/>
    <path d="M104.5 80 l4-1 M102 89 l4 1" stroke="${C.fur2}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="60" cy="90" rx="27" ry="21" fill="${C.fur}" ${S}/>
    <ellipse cx="60" cy="94" rx="16" ry="13" fill="${C.belly}"/>
    <ellipse cx="47" cy="108" rx="9" ry="5.5" fill="${C.fur}" ${S}/><ellipse cx="73" cy="108" rx="9" ry="5.5" fill="${C.fur}" ${S}/>
    ${arms}
    <path d="M31 40 L27 13 Q28.5 9.5 32 11.5 L51 27 Z" fill="${C.fur}" ${S}/><path d="M33 34 L31 18 L44 28 Z" fill="${C.pink2}"/>
    <path d="M89 40 L93 13 Q91.5 9.5 88 11.5 L69 27 Z" fill="${C.fur}" ${S}/><path d="M87 34 L89 18 L76 28 Z" fill="${C.pink2}"/>
    <ellipse cx="60" cy="53" rx="36" ry="28" fill="${C.fur}" ${S}/>
    <path d="M25.5 50 l7 1.6 M25 57 l6.5 .4 M94.5 50 l-7 1.6 M95 57 l-6.5 .4" stroke="${C.fur2}" stroke-width="3" stroke-linecap="round"/>
    <path d="M27.5 40 Q60 22 92.5 40 L94.5 47.5 Q60 30 25.5 47.5 Z" fill="${C.pink}" ${S}/>
    <path d="M60 39.5 c-1.6-2.6-5.4-1-3.8 1.6 l3.8 3.6 3.8-3.6 c1.6-2.6-2.2-4.2-3.8-1.6z" fill="#fff"/>
    ${eye(45, sleep)}${eye(75, sleep || wink)}
    <path d="M57.4 61.6 H62.6 L60 64.6 Z" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.4" stroke-linejoin="round"/>
    ${mouth}
    <ellipse cx="36" cy="65" rx="5.4" ry="3.2" fill="${C.blush}" opacity=".55"/><ellipse cx="84" cy="65" rx="5.4" ry="3.2" fill="${C.blush}" opacity=".55"/>
    ${front}${extra}
  </svg>`;
}

/* ---------- Intégration au thème Kawaii ---------- */
const MOCHI_URL = {};
const mochiURL = pose => MOCHI_URL[pose] || (MOCHI_URL[pose] = `url("data:image/svg+xml,${encodeURIComponent(mochiSVG(pose, 120).replace(/\s*\n\s*/g, ' '))}")`);
/** Humeur de Mochi sur l'accueil : selon ta dernière séance. */
function mochiMood() {
  const last = state.sessions[state.sessions.length - 1];
  if (!last) return 'lift';
  const ago = today() - dayN(isoOf(last.start));
  if (ago === 0) return last.exercises.some(e => e.sets.some(x => x.pr)) ? 'cheer' : 'shaker';
  return ago <= 2 ? 'lift' : 'sleep';
}
const MOCHI_TIPS = { lift: 'Mochi est prête : on y va ?', shaker: 'Séance faite : Mochi récupère avec son shaker 🥤', cheer: 'Record aujourd\'hui : Mochi fait la fête 🎉', sleep: 'Mochi s\'est endormie… une petite séance pour la réveiller ?' };
function mochiApply() {
  const root = document.documentElement;
  if (state.settings.theme !== 'kawaii') { root.style.removeProperty('--mochi'); return; }
  if (!root.style.getPropertyValue('--mochi-lift')) ['lift', 'trophy', 'shaker', 'cheer', 'sleep'].forEach(k => root.style.setProperty(`--mochi-${k}`, mochiURL(k)));
  const m = mochiMood();
  if (root.dataset.mochi !== m) { root.dataset.mochi = m; root.style.setProperty('--mochi', mochiURL(m)); }
}
/** Petit autocollant Mochi à glisser dans une carte (thème Kawaii seulement). */
const mochiStk = (pose, cls = '') => (state.settings.theme === 'kawaii' ? `<span class="mochi-stk ${cls}" style="background-image:var(--mochi-${pose})" aria-hidden="true"></span>` : '');
