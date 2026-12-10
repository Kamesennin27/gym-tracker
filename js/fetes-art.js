/* ==========================================================================
   Fêtes du calendrier — les 14 thèmes (dessins, couleurs, textes).
   Moteur : fetes.js. Dates : core.js (seasonWins).
   ========================================================================== */
const FTH = (a, b, c) => `<path d="M0 148Q70 128 150 140T300 132T390 126V230H0z" fill="${a}"/><path d="M0 172Q90 150 190 164T390 150V230H0z" fill="${b}"/><path d="M0 196Q100 180 200 192T390 186V230H0z" fill="${c}"/>`;
const ftGrad = (id, stops, v = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const ftRad = (id, c, a = .5) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const ftSparks = (pts, c = '#fff6d0') => pts.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r || 1.2}" fill="${c}" class="ft-tw" style="animation-delay:-${(i * .37).toFixed(2)}s"/>`).join('');
const ftArt = (body, defs = '') => `<svg viewBox="0 0 150 110" aria-hidden="true">${defs ? '<defs>' + defs + '</defs>' : ''}${body}</svg>`;
const ftItem = body => `<svg viewBox="0 0 40 40">${body}</svg>`;

/* ================= 1. Galette des rois (Épiphanie) ================= */
const gaFeve = `<g><ellipse cx="20" cy="33" rx="11" ry="3" fill="#000" opacity=".25"/><path d="M8 31l1.6-15 6 5.4L20 12l4.4 9.4 6-5.4L32 31z" fill="#fffaf0" stroke="#d9b45a" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M8.6 27h22.8l.4 4H8.2z" fill="#e8c35a"/><circle cx="20" cy="24" r="2.2" fill="#3b6bff"/><circle cx="13.4" cy="25" r="1.4" fill="#e63946"/><circle cx="26.6" cy="25" r="1.4" fill="#e63946"/>
  <circle cx="9.6" cy="15.6" r="1.6" fill="#e8c35a"/><circle cx="20" cy="11.4" r="1.8" fill="#e8c35a"/><circle cx="30.4" cy="15.6" r="1.6" fill="#e8c35a"/><path d="M12 19.6l1.6 5" stroke="#fff" stroke-width="1.4" opacity=".8" stroke-linecap="round"/></g>`;
function gaCamel(x, robe, d) {
  const c = '#0c0a24';
  return `<g transform="translate(${x} 0)"><g class="ga-step" style="animation-delay:${d}s"><path d="M-9 0v-11M-5 0v-11" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><path d="M6 0v-11M10 0v-11" stroke="${c}" stroke-width="2.2" stroke-linecap="round" class="ga-leg2"/></g>
    <ellipse cx="0" cy="-15" rx="13" ry="6" fill="${c}"/><ellipse cx="-2" cy="-20" rx="7" ry="5" fill="${c}"/><path d="M10 -17C14 -20 15 -26 17 -29" stroke="${c}" stroke-width="3.6" stroke-linecap="round" fill="none"/><ellipse cx="19.6" cy="-29.6" rx="4.2" ry="2.4" fill="${c}"/><path d="M-13 -15q-3 3-2 8" stroke="${c}" stroke-width="1.4" fill="none"/>
    <path d="M-6 -22l3 -14 3 14z" fill="${robe}"/><circle cx="-3" cy="-37.6" r="2.4" fill="${c}"/><path d="M-5.6 -40l.6 -3 1.3 1.6 1.4 -2.2 1.2 2.2 1.3 -1.6.6 3z" fill="#f2c14e"/></g>`;
}
const gaPalm = (x, y, s, c = '#0e0c28', t = c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C3 -12 2 -24 7 -36" stroke="${t}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  ${[-150, -110, -60, -20, 20].map(r => `<path d="M7 -36c6 -3 14 -2 20 4 -7 -2 -13 -1 -20 -4z" fill="${c}" transform="rotate(${r + 90} 7 -36)"/>`).join('')}</g>`;
ftDef('galette', {
  pal: { a: '#f2c14e', a2: '#7f8cff', a3: '#b8862a', a4: '#1d2a6b', bg: '#070a1f', ink: '#2a1a00', card: 'rgba(14,18,48,.86)', card2: 'rgba(26,32,74,.92)', la: '#b8860b', la2: '#3a4aa8', ld: '#7a5500', lbg: '#f6f3ea', lcard: 'rgba(255,252,244,.94)' },
  top: ['rgba(20,26,80,.95)', 'rgba(8,10,30,.95)', 'rgba(90,64,14,.92)'], ttl: ['#fff3c4', '#f2c14e', '#c98a1a'], btn: ['#ffe08a', '#f2c14e', '#b8862a'], lab: '#f5cf6a',
  cardBg: ['rgba(26,32,86,.92)', 'rgba(10,12,36,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(242,193,78,.35), transparent 70%), linear-gradient(#05081c, #101a4a 40%, #26307a 75%, #6a5a7a 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(242,193,78,.3), transparent 70%), linear-gradient(#e6e9fb, #f6efdc)', stars: 46,
  skyx: () => '<svg class="ga-star" viewBox="-40 -40 80 80"><circle r="22" fill="url(#gaSg)"/><defs>' + ftRad('gaSg', '#fff1b8', .55) + '</defs><path d="M0-34L4-4 34 0 4 4 0 34-4 4-34 0-4-4z" fill="#fff6d0"/><path d="M0-16L2-2 16 0 2 2 0 16-2 2-16 0-2-2z" fill="#fff" transform="rotate(45)"/><circle r="4" fill="#fff"/></svg><i class="ga-tail"></i>',
  parts: { n: 16, t: [12, 22], items: [ftCrown('#f2c14e', 16), ftStarS('#ffe08a', 12), ftStarS('#fff3c4', 9), ftDot('#f2c14e', 6)] },
  gar: { line: '#c9a24a', items: [ftCrown('#f2c14e', 15), ftPennant('#26307a', '#f2c14e'), ftStarS('#ffe08a', 13), ftPennant('#f2c14e', '#26307a')], bulbs: ['#ffe08a'] },
  icon: ftCrown('#f2c14e', 20), corner: ftCrown('#f2c14e', 22),
  scene: () => `    <path d="M0 150Q80 126 170 142T390 130V230H0z" fill="#2a2766"/>
    ${[[160, 138], [176, 134], [192, 137], [214, 132]].map(([x, y], i) => `<path d="M${x} ${y}v-10h12v10z" fill="#1c1a4a"/><path d="M${x} ${y - 10}a6 6 0 0 1 12 0z" fill="#1c1a4a"/><rect x="${x + 4.6}" y="${y - 6}" width="2.8" height="3" fill="#ffcf6a" class="ft-win" style="animation-delay:-${i * 1.7}s"/>`).join('')}
    <path d="M196 120v-14M190 110h12" stroke="#1c1a4a" stroke-width="1.6"/>
    <path d="M0 176Q100 150 210 170T390 160V230H0z" fill="#1f1c52"/>
    ${gaPalm(40, 182, 1.1)}${gaPalm(62, 186, .8)}${gaPalm(350, 172, 1.2)}
    <g class="ga-car">${gaCamel(0, '#b8323a', 0)}${gaCamel(36, '#2f5bb8', .4)}${gaCamel(72, '#2e8a4e', .8)}</g>
    <path d="M0 200Q110 186 210 198T390 192V230H0z" fill="#151238"/>
    <path d="M0 200Q110 186 210 198T390 192" stroke="rgba(242,193,78,.25)" stroke-width="1" fill="none"/>
    ${ftSparks([[30, 214], [90, 220], [150, 210], [230, 218], [300, 212], [360, 222], [200, 226]], '#ffe08a')}`,
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Épiphanie', t: d => d ? 'C\'est l\'Épiphanie' : 'Galette des rois',
    lines: ['Qui aura la fève aujourd\'hui ?', 'Une part de galette… et une série de plus.', 'Le roi de la salle, c\'est toi.', 'Frangipane le soir, squats le matin.'],
    btn: '🔪 Couper une part', done: '👑 Tu as eu la fève aujourd\'hui ! Reviens demain pour une autre part.', toast: 'La fève est pour toi 👑',
    art: () => ftArt(`<ellipse cx="75" cy="92" rx="66" ry="13" fill="#000" opacity=".25"/><ellipse cx="75" cy="86" rx="64" ry="15" fill="#e9eef8"/><ellipse cx="75" cy="84" rx="58" ry="12" fill="#cfd8ec"/>
      <path d="M17 66v8a58 22 0 0 0 116 0v-8z" fill="#c98a2a"/><ellipse cx="75" cy="66" rx="58" ry="22" fill="url(#gaTop)"/>
      <g fill="none" stroke="#b87a1e" stroke-width="1.4" opacity=".8"><path d="M30 60q45-22 90 0M26 68q49-20 98 0M36 76q39-16 78 0"/><path d="M50 50q-10 14 4 32M75 45v42M100 50q10 14-4 32"/></g>
      <path d="M75 66L132 60A58 22 0 0 1 126 78z" fill="#f4d58a"/><g class="fa-feve" transform="translate(100 56) scale(.42)">${gaFeve}</g>
      <g class="fa-slice"><path d="M75 66L132 60A58 22 0 0 1 126 78z" fill="url(#gaTop)"/><path d="M132 60A58 22 0 0 1 126 78v7a58 22 0 0 0 7-18z" fill="#c98a2a"/><path d="M90 63q18-4 36-1" stroke="#b87a1e" stroke-width="1.2" fill="none"/></g>
      <g class="fa-crown"><g transform="translate(52 6)">${ftCrown('#f2c14e', 46).replace('<svg ', '<svg x="0" y="0" ')}</g></g>
      ${ftSparks([[18, 24], [130, 20], [140, 44], [10, 50]], '#ffe08a')}`,
      ftGrad('gaTop', [[0, '#ffe2a0'], [.6, '#f0b94e'], [1, '#d99a32']])),
  },
  item: { id: 'feve', name: 'Fève couronne', src: 'La galette des rois (du 4 au 15 janvier)', d: 'Une petite fève en porcelaine en forme de couronne.', svg: ftItem(gaFeve) },
  fx: ['👑', '⭐', '✨', '🥧', '👑', '🌟'], notes: [784, 988, 1175, 1568], amb: 'Étoiles, couronnes et rois mages qui passent', snd: ['fanfare royale', 'des couronnes'],
  css: `.ga-star{position:absolute;top:calc(var(--safe-t,0px) + 96px);left:12%;width:70px;filter:drop-shadow(0 0 10px #fff1b8);animation:gaStar 3s ease-in-out infinite alternate}
.ga-tail{position:absolute;top:calc(var(--safe-t,0px) + 128px);left:calc(12% - 70px);width:110px;height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,rgba(255,241,184,.7));transform:rotate(-24deg);transform-origin:100% 50%}
@keyframes gaStar{from{transform:scale(.92) rotate(-4deg)}to{transform:scale(1.06) rotate(4deg)}}
:root[data-mode="light"] :is(.ga-star,.ga-tail){opacity:.5}
.fts .ga-car{animation:gaCar 90s linear infinite}
@keyframes gaCar{from{transform:translate(-120px,188px)}to{transform:translate(480px,188px)}}
.fts .ga-step{animation:gaStep .9s ease-in-out infinite alternate}.fts .ga-leg2{animation:gaStep .9s ease-in-out infinite alternate-reverse}
@keyframes gaStep{from{transform:translateX(-1px)}to{transform:translateX(1px)}}
.ftc-galette .fa-crown{transform-box:fill-box;transform-origin:center;animation:ftBobY 2.4s ease-in-out infinite alternate}
.ftc-galette .fa-feve{opacity:0;transform-box:fill-box;transform-origin:center}
.ftc-galette.go .fa-slice{animation:gaSlice .9s .1s cubic-bezier(.3,1.3,.5,1) forwards}
@keyframes gaSlice{to{transform:translate(18px,8px) rotate(5deg)}}
.ftc-galette.go .fa-feve{animation:gaFeveIn .7s .8s cubic-bezier(.3,1.7,.5,1) forwards}
@keyframes gaFeveIn{from{opacity:0;transform:translateY(6px) scale(0)}to{opacity:1;transform:translateY(-10px) scale(1.6)}}
.ftc-galette.go .fa-crown{animation:gaCrown 1.2s .6s ease-out}
@keyframes gaCrown{40%{transform:translateY(-14px) rotate(-8deg)}}`,
});

/* ================= 2. Chandeleur ================= */
const chCrepe = (w = 20) => `<svg viewBox="0 0 22 12" width="${w}" height="${ftF(w * .55)}"><ellipse cx="11" cy="6" rx="10" ry="5" fill="#f3c27a"/><ellipse cx="11" cy="5.4" rx="8.6" ry="3.8" fill="#f8d79a"/><circle cx="7" cy="5" r="1" fill="#d99a4a"/><circle cx="13" cy="4" r="1.3" fill="#d99a4a"/><circle cx="15" cy="6.6" r=".8" fill="#c9843a"/><circle cx="9.6" cy="7" r=".7" fill="#c9843a"/></svg>`;
const chPan = (crepe = true) => `<g><path d="M30 22l9 3.4" stroke="#2a2a30" stroke-width="3.4" stroke-linecap="round"/><path d="M33.6 23.4l5 1.9" stroke="#7a4a22" stroke-width="3.8" stroke-linecap="round"/>
  <ellipse cx="17" cy="24" rx="15" ry="6" fill="#26262c"/><ellipse cx="17" cy="22.6" rx="13.4" ry="4.8" fill="#3a3a44"/>${crepe ? `<g class="fa-crepe"><ellipse cx="17" cy="22" rx="11" ry="3.8" fill="#f0bb6a"/><ellipse cx="17" cy="21.6" rx="9.4" ry="3" fill="#f8d79a"/><circle cx="13" cy="21" r=".9" fill="#d99a4a"/><circle cx="19" cy="22.4" r="1.1" fill="#d99a4a"/><circle cx="21" cy="20.8" r=".7" fill="#c9843a"/></g>` : ''}</g>`;
ftDef('chandeleur', {
  pal: { a: '#f0a24a', a2: '#ffd9a0', a3: '#a8561a', a4: '#3a1a0e', bg: '#0e0806', ink: '#2a1404', card: 'rgba(34,20,14,.86)', card2: 'rgba(50,30,20,.92)', la: '#b8661c', ld: '#7a3e0e', lbg: '#fbf3e8', lcard: 'rgba(255,250,243,.94)' },
  top: ['rgba(70,34,16,.95)', 'rgba(16,10,8,.95)', 'rgba(110,60,20,.92)'], ttl: ['#fff2d6', '#f6c27a', '#d9822e'], btn: ['#ffd59a', '#f0a24a', '#b8661c'], lab: '#f6c27a',
  cardBg: ['rgba(56,30,20,.92)', 'rgba(20,12,10,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,170,90,.4), transparent 70%), linear-gradient(#0a0d24, #1e1c44 35%, #5a3450 70%, #c0703e 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,190,120,.3), transparent 70%), linear-gradient(#eaf0fb, #fbe6cc)', stars: 30,
  skyx: () => '<div class="ch-moon"></div>',
  parts: { n: 20, t: [10, 18], items: [ftFlake('#ffffff', 9), ftDot('#fff7e6', 5), chCrepe(18), ftFlake('#fff4dc', 7)] },
  gar: { line: '#7a4a22', items: [chCrepe(17), ftPennant('#ffffff', '#1a1a1a'), ftPennant('#f0a24a', '#7a3e0e'), ftPennant('#1a1a1a', '#ffffff')], bulbs: ['#ffd59a'] },
  icon: '<svg viewBox="0 0 22 22"><ellipse cx="11" cy="13" rx="10" ry="6" fill="#f0bb6a"/><ellipse cx="11" cy="12" rx="8.4" ry="4.6" fill="#f8d79a"/><circle cx="7.6" cy="11.4" r="1.1" fill="#d99a4a"/><circle cx="13" cy="10.6" r="1.3" fill="#d99a4a"/><circle cx="14.6" cy="13.6" r=".9" fill="#c9843a"/><path d="M8 5q1-3 3 0t3 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/></svg>',
  corner: chCrepe(26),
  scene: () => `<defs>${ftGrad('chSea', [[0, '#3a3a6a'], [1, '#141630']])}${ftGrad('chBeam', [[0, '#fff1c0', .35], [1, '#fff1c0', 0]], false)}${ftRad('chGl', '#ffc06a', .5)}</defs>
    <path d="M0 168H390V230H0z" fill="url(#chSea)"/>
    ${[176, 184, 194, 206].map((y, i) => `<path d="M${10 + i * 30} ${y}h${60 - i * 8}M${150 + i * 20} ${y + 3}h40" stroke="#ffb46a" stroke-opacity="${.35 - i * .06}" stroke-width="1.2" class="ft-tw" style="animation-delay:-${i * .6}s"/>`).join('')}
    <g class="ft-bob"><path d="M60 172h30l-5 6H66z" fill="#141228"/><path d="M76 171v-26l-14 24z" fill="#e8dcc8" opacity=".85"/><path d="M78 171v-22l10 20z" fill="#c0703e" opacity=".85"/></g>
    <path d="M150 230V196Q190 176 240 180T330 160Q360 150 390 152V230z" fill="#20182a"/>
    <path d="M318 158L390 150V230H300z" fill="#2a1f30"/>
    <g transform="translate(350 150)"><path d="M-7 0l2 -46h10l2 46z" fill="#f2ede4"/><path d="M-6.2 -12h12.4l.4 6h-13.2zM-5.4 -30h10.8l.3 6H-5.7z" fill="#c8323a"/><path d="M-8 -46h16v-4H-8z" fill="#2a2030"/><rect x="-5" y="-58" width="10" height="8" fill="#ffe8a0" class="ch-lamp"/><path d="M-6 -58l6 -6 6 6z" fill="#2a2030"/>
      <path d="M0 -54L-160 -84V-30z" fill="url(#chBeam)" class="ch-beam"/></g>
    ${ftHouse(196, 190, 30, 18, '#2c3444', '#4a4450', '#ffcf7a', 2)}${ftHouse(232, 186, 36, 22, '#2c3444', '#565060', '#ffcf7a', 3)}${ftHouse(274, 176, 26, 18, '#2c3444', '#4a4450', '#ffcf7a', 1)}
    <rect x="246" y="152" width="5" height="10" fill="#3a3440"/>${[0, 1, 2].map(i => `<circle cx="248.5" cy="148" r="${3 + i}" fill="#d8d0dc" opacity=".25" class="ch-smoke" style="animation-delay:-${i * 1.3}s"/>`).join('')}
    <ellipse cx="250" cy="176" rx="40" ry="14" fill="url(#chGl)"/>
    <path d="M232 186h36v-5h-36z" fill="#2c3444"/><text x="250" y="185" font-size="4.6" font-weight="700" text-anchor="middle" fill="#ffcf7a" font-family="Georgia,serif">CRÊPERIE</text>
    ${[[170, 212], [186, 216], [300, 206], [330, 214], [360, 210]].map(([x, y]) => `<g class="ft-sw">${ftFlower(x, y, 3, '#f2c94e', '#e0a020', 6)}<path d="M${x} ${y + 2}v8" stroke="#3a5a2a" stroke-width="1.2"/></g>`).join('')}
    <path d="M150 230Q200 210 260 214T390 206V230z" fill="#170f1e"/>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : '2 février', t: d => d ? 'C\'est la Chandeleur' : 'Chandeleur',
    lines: ['Fais sauter la crêpe une pièce dans la main : ça porterait chance pour l\'année.', 'Protéines au petit-déj, crêpes au goûter.', 'La Chandeleur, c\'est aussi la fête des chandelles.', 'Une crêpe, c\'est rond. Comme un disque de 20 kg.'],
    btn: '🥞 Faire sauter la crêpe', done: '🥞 Crêpe réussie ! Reviens demain en faire sauter une autre.', toast: 'Crêpe réussie 🥞',
    art: () => ftArt(`<ellipse cx="68" cy="98" rx="52" ry="7" fill="#000" opacity=".22"/><g transform="translate(20 34) scale(2.6)">${chPan()}</g>
      <g class="fa-coin" transform="translate(126 70)"><circle r="9" fill="#f2c14e" stroke="#b8862a" stroke-width="1.4"/><circle r="5.4" fill="none" stroke="#b8862a" stroke-width=".9"/><path d="M-3 -5.4l2 3" stroke="#fff" stroke-width="1.2" opacity=".7"/></g>
      ${[0, 1, 2].map(i => `<path d="M${50 + i * 14} 50q-5-8 0-16t0-14" stroke="#fff" stroke-width="2" fill="none" opacity=".25" class="ch-steam" style="animation-delay:-${i * .7}s"/>`).join('')}`),
    burstAt: 700,
  },
  item: { id: 'poele', name: 'Poêle à crêpes', src: 'La Chandeleur (du 29 janvier au 3 février)', d: 'Une poêle et sa crêpe dorée.', svg: ftItem(`<g transform="translate(0 4)">${chPan()}</g>`) },
  fx: ['🥞', '✨', '🕯️', '🍋', '🥞', '⭐'], notes: [659, 784, 988, 1319], amb: 'Sucre glace, crêpes qui volent et phare breton', snd: ['clochettes de crêperie', 'des crêpes et du sucre'],
  css: `.ch-moon{position:absolute;top:calc(var(--safe-t,0px) + 90px);right:30px;width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff8e6,#f3e2c0 60%,#d9c49a);box-shadow:0 0 24px 6px rgba(255,236,200,.35)}
.ch-moon::after{content:'';position:absolute;left:10px;top:14px;width:8px;height:8px;border-radius:50%;background:rgba(190,160,110,.45);box-shadow:16px 8px 0 -1px rgba(190,160,110,.4),8px 20px 0 -2px rgba(190,160,110,.35)}
:root[data-mode="light"] .ch-moon{opacity:.5}
.fts .ch-beam{transform-box:view-box;transform-origin:350px 96px;animation:chBeam 6s ease-in-out infinite alternate}
@keyframes chBeam{from{transform:rotate(-14deg);opacity:.5}to{transform:rotate(10deg);opacity:1}}
.fts .ch-lamp{animation:tsHalo 1.4s ease-in-out infinite alternate}
.fts .ch-smoke{animation:chSmoke 4s linear infinite}
@keyframes chSmoke{from{transform:translate(0,0);opacity:.35}to{transform:translate(8px,-26px) scale(1.8);opacity:0}}
.ftc-chandeleur .ch-steam{animation:chSteam 2.4s ease-in-out infinite}
@keyframes chSteam{0%{opacity:0;transform:translateY(6px)}50%{opacity:.3}100%{opacity:0;transform:translateY(-8px)}}
.ftc-chandeleur .fa-crepe{transform-box:fill-box;transform-origin:center}
.ftc-chandeleur.go .fa-crepe{animation:chFlip 1.1s .1s cubic-bezier(.3,.1,.4,1)}
@keyframes chFlip{0%{transform:none}45%{transform:translateY(-15px) rotate(180deg) scaleY(.6)}100%{transform:translateY(0) rotate(360deg)}}
.ftc-chandeleur.go .fa-coin{animation:chCoin 1s .1s ease-in-out}
@keyframes chCoin{50%{transform:translate(126px,52px) rotate(20deg)}}`,
});

/* ================= 3. Saint-Valentin ================= */
const vaEnv = (w = 16) => `<svg viewBox="0 0 20 14" width="${w}" height="${ftF(w * .7)}"><rect x="1" y="1" width="18" height="12" rx="1.6" fill="#fff4f6"/><path d="M1 2l9 6.4L19 2" stroke="#e8a0b4" stroke-width="1.2" fill="none"/><path d="M10 9.4c-2.4-1.6-3-2.6-3-3.4a1.5 1.5 0 0 1 3-.6 1.5 1.5 0 0 1 3 .6c0 .8-.6 1.8-3 3.4z" fill="#ff2d55"/></svg>`;
const vaDumb = `<g><ellipse cx="20" cy="34" rx="16" ry="3" fill="#000" opacity=".25"/><rect x="11" y="18.6" width="18" height="3.6" rx="1.6" fill="#cfd3dc"/><rect x="11" y="18.6" width="18" height="1.4" rx=".7" fill="#fff" opacity=".6"/>
  ${[[7, -1], [33, 1]].map(([x, f]) => `<g transform="translate(${x} 20.4) scale(${f} 1)"><path d="M0 9C-6.6 4.6-8.6 1.6-8.6-1.4A4.4 4.4 0 0 1 0-3.4 4.4 4.4 0 0 1 8.6-1.4C8.6 1.6 6.6 4.6 0 9z" fill="#ff3b6b" transform="rotate(-90) scale(1.1)"/></g>`).join('')}
  <circle cx="4.6" cy="17" r="1.3" fill="#fff" opacity=".6"/><circle cx="35.4" cy="17" r="1.3" fill="#fff" opacity=".6"/></g>`;
ftDef('valentin', {
  pal: { a: '#ff4f7b', a2: '#ff9ab5', a3: '#b0183e', a4: '#5a0f2a', bg: '#10040a', ink: '#3a0414', card: 'rgba(36,8,20,.86)', card2: 'rgba(54,14,30,.92)', la: '#d6245a', ld: '#9a0f3a', lbg: '#fff1f4', lcard: 'rgba(255,248,250,.94)' },
  top: ['rgba(90,14,42,.95)', 'rgba(22,6,14,.95)', 'rgba(120,20,50,.92)'], ttl: ['#ffe0e8', '#ff7a9a', '#d61f52'], btn: ['#ffb0c4', '#ff4f7b', '#b0183e'], lab: '#ff8fab',
  cardBg: ['rgba(70,14,40,.92)', 'rgba(24,6,16,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,110,150,.4), transparent 70%), linear-gradient(#0d0414, #2a0a2e 35%, #6a1a4a 70%, #c8406a 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,150,180,.3), transparent 70%), linear-gradient(#fde7ee, #ffe4dc)', stars: 34,
  skyx: () => '<div class="va-moon"></div>',
  parts: { n: 18, t: [12, 20], items: [ftHeart('#ff4f7b', 16), ftHeart('#ff9ab5', 12), ftHeart('#ff2d55', 14), ftHeart('#ffd1dc', 10)] },
  gar: { line: '#b0183e', items: [ftHeart('#ff4f7b', 15), vaEnv(15), ftHeart('#ff9ab5', 13), ftHeart('#ff2d55', 15)], bulbs: ['#ffc0d0'] },
  icon: ftHeart('#ff4f7b', 20), corner: ftHeart('#ff4f7b', 22),
  scene: () => `<defs>${ftRad('vaGl', '#ffb0c4', .55)}</defs>
    <g transform="translate(300 60)" opacity=".7"><path d="M0 100L10 30h4L24 100zM5 66h14M8 48h8" stroke="#3a1030" stroke-width="2.4" fill="none"/><path d="M12 30v-24" stroke="#3a1030" stroke-width="1.6"/><path d="M-4 100Q12 70 28 100" stroke="#3a1030" stroke-width="3" fill="none"/>${ftSparks([[12, 20], [6, 50], [18, 56], [10, 80], [4, 92], [20, 88]], '#ffe0ea')}</g>
    ${[[40, 120], [90, 150], [150, 110], [200, 140], [260, 130]].map(([x, y], i) => `<g class="va-bal" style="animation-delay:-${i * 3.1}s;animation-duration:${16 + i * 2}s"><path d="M${x} ${y + 12}q3 8 -2 16" stroke="#ffd1dc" stroke-width=".6" fill="none"/><g transform="translate(${x - 8} ${y - 6})">${ftHeart(['#ff4f7b', '#ff9ab5', '#ff2d55'][i % 3], 16).replace('<svg ', '<svg x="0" y="0" ')}</g></g>`).join('')}
    <path d="M0 230V170h30v-12h40v18h30v-24h46v20h34v-14h44v26h40v-18h50v10h36v-16h40V230z" fill="#26102a"/>
    ${[[8, 176], [40, 166], [110, 160], [118, 172], [154, 178], [196, 170], [250, 180], [262, 192], [300, 178], [350, 168], [362, 182]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="6" height="7" rx="1" fill="#ffc78a" class="ft-win" style="animation-delay:-${i * .9}s"/>`).join('')}
    ${[[44, 158], [130, 152], [214, 156], [318, 160]].map(([x, y]) => `<rect x="${x}" y="${y - 8}" width="6" height="10" fill="#26102a"/>`).join('')}
    <path d="M0 200H390V230H0z" fill="#170818"/>
    <g transform="translate(110 200)"><path d="M0 0v-40" stroke="#3a1a3a" stroke-width="2.4"/><path d="M-4 -40h8l-1 -6h-6z" fill="#3a1a3a"/><ellipse cx="0" cy="-38" rx="20" ry="16" fill="url(#vaGl)" class="ft-glow"/><g transform="translate(-5 -46)">${ftHeart('#ffd1dc', 10).replace('<svg ', '<svg x="0" y="0" ')}</g></g>
    <g transform="translate(180 202)"><path d="M0 0h70M4 0v-8M66 0v-8M0 -8h70v-3H0zM2 -14h66v-3H2z" stroke="#4a2440" stroke-width="2.4" fill="none"/>
      <g transform="translate(18 -30) scale(.7)">${vaDumb.replace(/#ff3b6b/g, '#ff7a9a')}</g><g transform="translate(40 -30) scale(.7)">${vaDumb}</g>
      <g transform="translate(29 -42)" class="ft-pulse">${ftHeart('#ff4f7b', 12).replace('<svg ', '<svg x="0" y="0" ')}</g></g>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : '14 février', t: d => d ? 'Joyeuse Saint-Valentin' : 'Saint-Valentin',
    lines: ['Ton plus beau rendez-vous de la semaine : jambes, jeudi 18 h.', 'Aime-toi assez pour ne pas sauter ta séance.', 'Les haltères, eux, ne te laisseront jamais tomber.', 'Un cœur fort, c\'est aussi du cardio.'],
    btn: '💘 Décocher une flèche', done: '💘 En plein cœur ! Reviens demain.', toast: 'En plein cœur 💘',
    art: () => ftArt(`<g class="fa-heart"><path d="M75 100C38 76 26 58 26 42A24 24 0 0 1 75 31 24 24 0 0 1 124 42C124 58 112 76 75 100z" fill="url(#vaH)"/><ellipse cx="50" cy="40" rx="7" ry="11" transform="rotate(-35 50 40)" fill="#fff" opacity=".4"/></g>
      <g class="fa-arrow"><path d="M-10 86L140 22" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/><path d="M140 22l-11 1 5 8z" fill="#ffd23f"/><path d="M-10 86l5 -9M-10 86l9 -2M-4 83l5 -9M-4 83l9 -2" stroke="#fff" stroke-width="2"/></g>
      ${[[18, 20, '#ff9ab5'], [128, 82, '#ffd1dc'], [134, 10, '#ff4f7b']].map(([x, y, c], i) => `<g transform="translate(${x} ${y})" class="ft-tw" style="animation-delay:-${i * .5}s">${ftHeart(c, 12).replace('<svg ', '<svg x="0" y="0" ')}</g>`).join('')}`,
      ftGrad('vaH', [[0, '#ff7a9a'], [1, '#d61f52']])),
  },
  item: { id: 'haltcoeur', name: 'Haltère cœur', src: 'La Saint-Valentin (du 8 au 15 février)', d: 'Un haltère aux disques en forme de cœur.', svg: ftItem(vaDumb) },
  fx: ['💘', '💖', '💕', '❤️', '💗', '🌹'], notes: [784, 988, 1175, 1319], amb: 'Cœurs qui tombent, ballons et toits de Paris', snd: ['carillon tendre', 'des cœurs'],
  css: `.va-moon{position:absolute;top:calc(var(--safe-t,0px) + 86px);right:26px;width:46px;height:46px;border-radius:50%;box-shadow:inset -10px 4px 0 0 #ffe6ee;filter:drop-shadow(0 0 12px rgba(255,190,210,.6));transform:rotate(-18deg)}
:root[data-mode="light"] .va-moon{opacity:.45}
.fts .va-bal{animation:vaBal linear infinite}
@keyframes vaBal{0%{transform:translateY(90px);opacity:0}10%{opacity:1}85%{opacity:1}100%{transform:translateY(-120px);opacity:0}}
.ftc-valentin .fa-heart{transform-box:fill-box;transform-origin:center;animation:vaBeat 1.6s ease-in-out infinite}
@keyframes vaBeat{0%,100%{transform:scale(1)}15%{transform:scale(1.07)}30%{transform:scale(.98)}45%{transform:scale(1.05)}}
.ftc-valentin .fa-arrow{opacity:0}
.ftc-valentin.go .fa-arrow{animation:vaArrow .55s .1s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes vaArrow{from{opacity:1;transform:translate(-120px,50px)}to{opacity:1;transform:none}}
.ftc-valentin.go .fa-heart{animation:vaHit .9s .6s ease-out}
@keyframes vaHit{30%{transform:scale(1.25)}60%{transform:scale(.95)}}`,
});

/* ================= 4. Mardi gras (carnaval) ================= */
const caSerp = c => `<svg viewBox="0 0 16 22" width="12" height="17"><path d="M8 1c6 2 6 6 0 7s-6 5 0 7 6 5 0 6" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const caMask = `<g><path d="M3 16c0-5 4-8 9-8 3 0 5 2 8 2s5-2 8-2c5 0 9 3 9 8 0 7-5 11-10 11-4 0-5-3-7-3s-3 3-7 3C8 27 3 23 3 16z" fill="url(#caM)" stroke="#f2c14e" stroke-width="1.4"/>
  <path d="M8 16c1-3 4-4 7-3l-1 4c-2 1-4 1-6-1zM32 16c-1-3-4-4-7-3l1 4c2 1 4 1 6-1z" fill="#1a0b33"/><path d="M20 12v5" stroke="#f2c14e" stroke-width="1"/><circle cx="20" cy="20" r="1.6" fill="#f2c14e"/>
  <path d="M31 9c2-6 6-8 8-8-1 3-3 6-7 9zM33 11c4-3 7-3 7-3-1 2-3 4-6 4z" fill="#2ec27e"/><path d="M30 9c0-6 2-9 4-9 0 3-1 6-3 9z" fill="#ffcc33"/><path d="M6 22l-4 10" stroke="#f2c14e" stroke-width="1.6" stroke-linecap="round"/></g>`;
const caMDef = ftGrad('caM', [[0, '#d48aff'], [.5, '#8a2be2'], [1, '#4a1290']]);
ftDef('carnaval', {
  pal: { a: '#c06bff', a2: '#ffcc33', a3: '#2ec27e', a4: '#3b1366', bg: '#0b0418', ink: '#1e0638', card: 'rgba(24,10,44,.86)', card2: 'rgba(38,16,64,.92)', la: '#8a2be2', ld: '#5a1a9a', lbg: '#f7f0ff', lcard: 'rgba(252,248,255,.94)' },
  top: ['rgba(60,20,110,.95)', 'rgba(14,6,28,.95)', 'rgba(110,80,10,.92)'], ttl: ['#fff2b0', '#ffcc33', '#c06bff'], btn: ['#e0b0ff', '#c06bff', '#7a2bc0'], lab: '#d9a0ff',
  cardBg: ['rgba(50,20,90,.92)', 'rgba(16,6,32,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,204,51,.3), transparent 70%), linear-gradient(#08031a, #1e0a40 40%, #4a1670 75%, #8a2a7a 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,204,51,.25), transparent 70%), linear-gradient(#f1e6ff, #fff3d6)', stars: 30,
  parts: { n: 28, t: [8, 15], items: [ftConf('#c06bff'), ftConf('#ffcc33'), ftConf('#2ec27e'), ftConf('#ff4f7b'), ftConf('#38c6ff'), caSerp('#ffcc33'), caSerp('#ff4f7b')] },
  gar: { line: '#ffcc33', items: [ftPennant('#8a2be2', '#ffcc33'), ftPennant('#2ec27e', '#ffcc33'), ftPennant('#ffcc33', '#8a2be2'), ftPennant('#ff4f7b', '#ffcc33')], bulbs: ['#ffcc33', '#2ec27e', '#ff4f7b', '#38c6ff'] },
  icon: `<svg viewBox="0 0 40 34"><defs>${caMDef}</defs>${caMask}</svg>`, corner: caSerp('#ffcc33').replace('width="12" height="17"', 'width="20" height="28"'),
  scene: () => {
    const cols = ['#e07a3a', '#d14a8a', '#e8b43a', '#3a9a8a', '#c0503a', '#8a4ad0', '#e09a5a'];
    let fac = '', x = 0, i = 0;
    while (x < 390) { const w = 40 + (i * 13) % 22, h = 60 + (i * 29) % 34; fac += `<path d="M${x} 200v-${h}h${w}v${h}z" fill="${cols[i % 7]}" opacity=".55"/><path d="M${x} ${200 - h}h${w}v4h-${w}z" fill="#1a0b33" opacity=".5"/>`;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) fac += `<rect x="${x + 8 + c * (w - 22)}" y="${200 - h + 12 + r * 22}" width="7" height="10" rx="3.4" fill="#ffd98a" class="ft-win" style="animation-delay:-${(i + r + c) * .7}s"/>`;
      x += w; i++; }
    const lights = [0, 1].map(j => { const y0 = 120 + j * 16; let s = `<path d="M0 ${y0}Q97 ${y0 + 22} 195 ${y0}T390 ${y0}" stroke="#1a0b33" stroke-width="1" fill="none"/>`;
      for (let k = 0; k < 16; k++) { const t = k / 15, xx = t * 390, yy = y0 + Math.sin(t * Math.PI * 2) * 11 * (k % 2 ? 1 : 1); s += `<circle cx="${xx.toFixed(0)}" cy="${(y0 + 11 * Math.abs(Math.sin(t * Math.PI * 2))).toFixed(0)}" r="2.2" fill="${['#ffcc33', '#2ec27e', '#ff4f7b', '#38c6ff', '#c06bff'][(k + j) % 5]}" class="ft-tw" style="animation-delay:-${(k * .3).toFixed(1)}s"/>`; } return s; }).join('');
    return `${fac}${lights}
    <path d="M0 200H390V230H0z" fill="#1a0b2a"/>${Array.from({ length: 30 }, (_, k) => `<rect x="${(k * 37) % 390}" y="${206 + (k * 7) % 20}" width="4" height="2.4" rx=".6" fill="${['#ffcc33', '#2ec27e', '#ff4f7b', '#38c6ff', '#c06bff'][k % 5]}" transform="rotate(${k * 47 % 180} ${(k * 37) % 390} ${206 + (k * 7) % 20})"/>`).join('')}
    <g class="ca-float"><path d="M-40 0h80l-6 -16h-68z" fill="#7a2bc0"/><path d="M-40 0h80" stroke="#ffcc33" stroke-width="2"/>${[-28, 28].map(x => `<circle cx="${x}" cy="2" r="6" fill="#1a0b33"/><circle cx="${x}" cy="2" r="2.4" fill="#ffcc33"/>`).join('')}
      <g class="ca-head"><circle cx="0" cy="-40" r="24" fill="#ffd2a8"/><circle cx="-9" cy="-44" r="4" fill="#fff"/><circle cx="9" cy="-44" r="4" fill="#fff"/><circle cx="-8" cy="-43" r="2" fill="#1a0b33"/><circle cx="10" cy="-43" r="2" fill="#1a0b33"/>
      <path d="M-12 -32q12 12 24 0" stroke="#b0183e" stroke-width="3" fill="#fff" stroke-linecap="round"/><circle cx="-16" cy="-34" r="4" fill="#ff8fab" opacity=".6"/><circle cx="16" cy="-34" r="4" fill="#ff8fab" opacity=".6"/><circle cx="0" cy="-38" r="3" fill="#ff7a5a"/>
      <path d="M-20 -58l4 -16 8 10 8 -14 8 14 8 -10 4 16z" fill="#ffcc33" stroke="#c99a10" stroke-width="1"/></g>
      ${[[-34, -50, '#2ec27e'], [36, -56, '#ff4f7b'], [-44, -30, '#38c6ff']].map(([x, y, c]) => `<path d="M${x} ${y + 9}q2 10 -1 20" stroke="#fff" stroke-width=".6" fill="none"/><ellipse cx="${x}" cy="${y}" rx="6" ry="8" fill="${c}"/>`).join('')}</g>`;
  },
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Carnaval', t: d => d ? 'C\'est Mardi gras' : 'Mardi gras',
    lines: ['Beignets autorisés… après la dernière série.', 'Déguise-toi en quelqu\'un qui ne saute jamais sa séance.', 'Mardi gras, mais mercredi : squats.', 'Le carnaval, c\'est la fête. La salle aussi.'],
    btn: '🎉 Lancer des confettis', done: '🎭 Confettis lancés ! Reviens demain.', toast: 'Confettis ! 🎉', burstAt: 200,
    art: () => ftArt(`<g class="fa-mask"><g transform="translate(27 18) scale(2.4)">${caMask}</g></g>${ftSparks([[14, 18], [140, 30], [130, 90], [20, 86]], '#ffcc33')}`, caMDef),
  },
  item: { id: 'masque', name: 'Masque de carnaval', src: 'Mardi gras (la semaine du carnaval)', d: 'Un masque vénitien violet et or à plumes.', svg: `<svg viewBox="0 0 40 40"><defs>${caMDef}</defs><g transform="translate(0 4)">${caMask}</g></svg>` },
  fx: ['🎭', '🎉', '🎊', '🍩', '🎭', '✨'], notes: [523, 659, 784, 1047, 784], amb: 'Confettis, serpentins et char du carnaval', snd: ['fanfare de carnaval', 'des confettis'],
  css: `.fts .ca-float{animation:caFloat 70s linear infinite}
@keyframes caFloat{from{transform:translate(-80px,206px)}to{transform:translate(480px,206px)}}
.fts .ca-head{animation:caHead 1.4s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
@keyframes caHead{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
.ftc-carnaval .fa-mask{transform-box:fill-box;transform-origin:center;animation:ftBobY 2.6s ease-in-out infinite alternate}
.ftc-carnaval.go .fa-mask{animation:caMaskGo 1s ease-out}
@keyframes caMaskGo{40%{transform:translateY(-12px) rotate(-8deg) scale(1.08)}}`,
});

/* ================= 5. Poisson d'avril ================= */
const poPaper = `<g><g transform="rotate(-8 20 20)"><path d="M3 20C9 9 24 8 31 20 24 32 9 31 3 20z" fill="#ffcf5a" stroke="#e09a2a" stroke-width="1"/><path d="M30 20l9 -8v16z" fill="#ff8a5c"/><circle cx="10" cy="18" r="2" fill="#0b2a4a"/><circle cx="9.4" cy="17.4" r=".6" fill="#fff"/>
  <path d="M16 13q3 7 0 14M21 12.6q3 7.4 0 14.8M26 14q2.4 6 0 12" stroke="#ff8a5c" stroke-width="1.2" fill="none"/><path d="M6 23q3 2 6 1" stroke="#0b2a4a" stroke-width="1" fill="none"/></g>
  <rect x="15" y="4" width="11" height="5" rx="1" fill="rgba(255,255,255,.6)" transform="rotate(12 20 6)"/></g>`;
ftDef('poisson', {
  pal: { a: '#38c6ff', a2: '#ff8a5c', a3: '#0a7ac0', a4: '#0b3a6b', bg: '#02101e', ink: '#03223a', card: 'rgba(6,28,48,.86)', card2: 'rgba(10,44,72,.92)', la: '#0a86c8', ld: '#065a8a', lbg: '#eef8ff', lcard: 'rgba(248,252,255,.94)' },
  top: ['rgba(10,60,110,.95)', 'rgba(3,14,26,.95)', 'rgba(150,70,40,.9)'], ttl: ['#e6faff', '#38c6ff', '#ff8a5c'], btn: ['#9fe4ff', '#38c6ff', '#0a7ac0'], lab: '#7fd8ff',
  cardBg: ['rgba(10,60,100,.92)', 'rgba(4,18,34,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,160,110,.35), transparent 70%), linear-gradient(#03122a, #0a3366 40%, #1a6aa0 75%, #f0a080 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,170,120,.3), transparent 70%), linear-gradient(#e2f5ff, #fff0e4)', stars: 18,
  parts: { n: 12, t: [14, 22], spin: false, items: [ftFish('#ffcf5a', '#ff8a5c'), ftFish('#38c6ff', '#0a7ac0'), ftFish('#ff8fc8', '#c06bff'), ftFish('#7fe0a0', '#2ec27e')] },
  gar: { line: '#0a7ac0', items: [ftFish('#ffcf5a', '#ff8a5c', 18), ftFish('#38c6ff', '#0a7ac0', 18), ftFish('#ff8fc8', '#c06bff', 18), ftFish('#7fe0a0', '#2ec27e', 18)] },
  icon: ftFish('#ffcf5a', '#ff8a5c', 22), corner: ftFish('#38c6ff', '#0a7ac0', 26),
  scene: () => `<defs>${ftGrad('poSea', [[0, '#1a6aa0'], [1, '#062a50']])}${ftRad('poSun', '#ffb38a', .7)}</defs>
    <ellipse cx="290" cy="160" rx="70" ry="40" fill="url(#poSun)"/><circle cx="290" cy="164" r="18" fill="#ffc8a0"/>
    <path d="M0 164H390V230H0z" fill="url(#poSea)"/>
    ${[170, 178, 188].map((y, i) => `<path d="M270 ${y}h40" stroke="#ffd0b0" stroke-opacity=".5" stroke-width="1.4" class="ft-tw" style="animation-delay:-${i * .5}s"/>`).join('')}
    <g class="ft-bob"><path d="M100 168h40l-6 8h-28z" fill="#f2ede4"/><path d="M118 167v-32l-16 30z" fill="#fff" opacity=".9"/><path d="M121 167v-28l14 26z" fill="#ff8a5c"/></g>
    ${[0, 1, 2].map(i => `<path d="M${-20 - i * 10} ${190 + i * 12}q20 -6 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0" stroke="#7fd8ff" stroke-opacity="${.5 - i * .1}" stroke-width="1.6" fill="none" class="po-wave" style="animation-delay:-${i * 1.3}s"/>`).join('')}
    ${[[60, 190, 0], [200, 196, 1.6], [330, 186, 3.1]].map(([x, y, d], i) => `<g class="po-jump" style="animation-delay:-${d}s"><g transform="translate(${x} ${y})">${ftFish(['#ffcf5a', '#ff8fc8', '#7fe0a0'][i], ['#ff8a5c', '#c06bff', '#2ec27e'][i], 18).replace('<svg ', '<svg x="-9" y="-5" ')}</g></g>`).join('')}
    ${[[70, 120], [96, 112]].map(([x, y], i) => `<path d="M${x} ${y}q5 -5 10 0q5 -5 10 0" stroke="#e8f4ff" stroke-width="1.6" fill="none" class="ft-dr" style="animation-duration:${50 + i * 14}s;animation-delay:-${i * 20}s"/>`).join('')}
    <path d="M0 216Q90 206 190 214T390 210V230H0z" fill="#e8c890" opacity=".9"/><path d="M0 222Q100 214 200 220T390 218V230H0z" fill="#d8b070"/>
    <path d="M300 214c4-14 26-16 40-6 6 4 4 8 0 8z" fill="#4a4a5a"/><g transform="translate(316 196) scale(.6) rotate(-10)">${poPaper}</g>
    <g transform="translate(60 220)"><path d="M0-7l2 5 5 .5-4 3.4 1.4 5-4.4-2.8-4.4 2.8 1.4-5-4-3.4 5-.5z" fill="#ff8a5c"/></g>
    <path d="M140 222q4-6 8 0z" fill="#fff4e6"/><path d="M142 222l2-4M146 222l-2-4" stroke="#e0b8a0" stroke-width=".6"/>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : '1er avril', t: d => d ? 'Poisson d\'avril !' : 'Poisson d\'avril',
    lines: ['Poisson d\'avril : ta séance, elle, est bien réelle.', 'Non, les abdos ne font pas fondre le ventre. Ce n\'est pas une blague.', 'Nager comme un poisson : excellent cardio.', 'Le seul piège du jour : sauter l\'échauffement.'],
    btn: '🐟 Accrocher un poisson', done: '🐟 Poisson accroché ! Regarde en haut de l\'écran 😜', toast: 'Poisson d\'avril ! 🐟 (regarde en haut)',
    art: () => ftArt(`<g class="fa-fish"><g transform="translate(23 6) scale(2.6)">${poPaper}</g></g>`),
    fx: () => setTimeout(() => {
      document.querySelector('.ft-prank')?.remove();
      const f = document.createElement('button'); f.className = 'ft-prank'; f.setAttribute('aria-label', 'Retirer le poisson d\'avril'); f.style.cssText += ';background:none;border:0;padding:0;width:48px';
      f.innerHTML = ftItem(poPaper); f.onclick = () => { f.remove(); toast('Poisson décroché 😄', 1600); }; document.body.appendChild(f);
    }, 700),
  },
  item2: { id: 'poissonrouge', slot: 'compagnon', at: 2, name: 'Poisson rouge', d: 'Il arrive dans son bocal en sautillant, fait des longueurs, des bulles, saute hors de l\'eau, fait des bisous à la vitre et joue à cache-cache derrière son algue. Touche-le !' },
  item: { id: 'poisson', name: 'Poisson en papier', src: 'Le poisson d\'avril (du 30 mars au 1er avril : 1er jour = le cadre, 2e = le poisson rouge)', d: 'Un poisson en papier. Farceur !', svg: ftItem(poPaper) },
  fx: ['🐟', '🐠', '🎣', '🐡', '😜', '🐟'], notes: [659, 880, 659, 988, 1319], amb: 'Poissons en papier, vagues et goélands', snd: ['petit air farceur', 'des poissons'],
  css: `.fts .po-wave{animation:poWave 5s linear infinite}
@keyframes poWave{to{transform:translateX(40px)}}
.fts .po-jump{animation:poJump 5s ease-in-out infinite}
@keyframes poJump{0%,55%{transform:translate(0,30px) rotate(0);opacity:0}60%{opacity:1}70%{transform:translate(14px,-22px) rotate(-30deg)}80%{transform:translate(28px,0) rotate(40deg);opacity:1}86%,100%{transform:translate(32px,30px) rotate(60deg);opacity:0}}
.ftc-poisson .fa-fish{animation:poWig 1.2s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
@keyframes poWig{from{rotate:-4deg}to{rotate:4deg}}
.ftc-poisson.go .fa-fish{animation:poAway 1s ease-in forwards}
@keyframes poAway{to{transform:translate(60px,-90px) rotate(30deg);opacity:0}}`,
});

/* ================= 6. Pâques ================= */
const pqEgg = (a, b, c, w = 14) => `<svg viewBox="0 0 14 18" width="${w}" height="${ftF(w * 1.28)}"><path d="M7 1C11 1 13 7 13 11A6 6 0 0 1 1 11C1 7 3 1 7 1z" fill="${a}"/><path d="M1.6 8.6q2.7 2 5.4 0t5.4 0M1.2 12.6q2.9 2 5.8 0t5.8 0" stroke="${b}" stroke-width="1.4" fill="none"/><circle cx="7" cy="5" r="1" fill="${c}"/><circle cx="4.6" cy="15.4" r=".8" fill="${c}"/><circle cx="9.4" cy="15.4" r=".8" fill="${c}"/><ellipse cx="4.6" cy="5.6" rx="1.2" ry="2" fill="#fff" opacity=".4" transform="rotate(20 4.6 5.6)"/></svg>`;
const pqEggG = `<g><ellipse cx="20" cy="35" rx="11" ry="2.6" fill="#000" opacity=".25"/><path d="M20 3C28 3 32 15 32 22A12 12 0 0 1 8 22C8 15 12 3 20 3z" fill="#ffcf5a"/>
  <path d="M8.6 16q5.7 4 11.4 0t11.4 0" stroke="#ff7aa8" stroke-width="2.4" fill="none"/><path d="M8.2 24q5.9 4 11.8 0t11.8 0" stroke="#5cc8ff" stroke-width="2.4" fill="none"/>
  ${[[14, 11], [20, 9], [26, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#8fe0b0"/>`).join('')}${[[13, 30], [20, 32], [27, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#c06bff"/>`).join('')}
  <ellipse cx="14" cy="11" rx="2.2" ry="4" fill="#fff" opacity=".35" transform="rotate(20 14 11)"/><path d="M14 3.6l-4 -3h5zM26 3.6l4 -3h-5z" fill="#ff7aa8"/><path d="M14 4h12l-6 3z" fill="#ff7aa8"/></g>`;
const pqBellSvg = '<svg viewBox="0 0 60 40" width="60" height="40"><path d="M2 14c8-8 16-6 20 2-8-2-14 0-20-2zM58 14c-8-8-16-6-20 2 8-2 14 0 20-2z" fill="#fff" opacity=".9"/><path d="M30 6c-7 0-10 6-10 12v8l-3 4h26l-3-4v-8c0-6-3-12-10-12z" fill="#f2c14e"/><path d="M20 22h20" stroke="#c99a10" stroke-width="1"/><circle cx="30" cy="33" r="2.4" fill="#c99a10"/><path d="M22 12c5-3 11-3 16 0" stroke="#ff7aa8" stroke-width="2.4" fill="none"/><path d="M30 12l-4 6M30 12l4 6" stroke="#ff7aa8" stroke-width="2"/></svg>';
ftDef('paques', {
  pal: { a: '#ffcf5a', a2: '#8fe0b0', a3: '#ff9ac0', a4: '#3a2a5a', bg: '#0d0c18', ink: '#3a2600', card: 'rgba(24,22,40,.86)', card2: 'rgba(36,34,58,.92)', la: '#c99200', ld: '#8a6200', lbg: '#fbfaf0', lcard: 'rgba(255,255,250,.94)' },
  top: ['rgba(50,70,60,.95)', 'rgba(14,14,24,.95)', 'rgba(110,80,30,.92)'], ttl: ['#fff6d0', '#ffcf5a', '#ff9ac0'], btn: ['#ffe6a0', '#ffcf5a', '#c99200'], lab: '#ffd97a',
  cardBg: ['rgba(40,44,70,.92)', 'rgba(14,14,26,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,200,150,.4), transparent 70%), linear-gradient(#141a36, #2e3466 40%, #8a6a9a 75%, #ffc8a0 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,210,160,.3), transparent 70%), linear-gradient(#eaf6ff, #fff4e0)', stars: 16,
  skyx: () => `<div class="pq-bell">${pqBellSvg}</div><div class="pq-bell b2">${pqBellSvg}</div>`,
  parts: { n: 16, t: [12, 20], items: [ftPetal('#ffc8dc', 12), ftPetal('#ffffff', 10), ftPetal('#ffe08a', 11), ftPetal('#c8f0d8', 10)] },
  gar: { line: '#8fe0b0', items: [pqEgg('#ffcf5a', '#ff7aa8', '#5cc8ff'), pqEgg('#8fe0b0', '#fff', '#ff7aa8'), pqEgg('#ff9ac0', '#ffcf5a', '#fff'), pqEgg('#9fd8ff', '#c06bff', '#ffcf5a')] },
  icon: pqEgg('#ffcf5a', '#ff7aa8', '#5cc8ff', 16), corner: pqEgg('#ff9ac0', '#ffcf5a', '#fff', 20),
  scene: () => {
    const blos = [[70, 104, 16], [92, 96, 14], [52, 118, 12], [104, 116, 13], [80, 82, 12], [118, 100, 10], [40, 104, 9]];
    return `${FTH('#3a5a5a', '#2e5040', '#1e3a2a')}
    <path d="M330 128v-20l8-12 8 12v20z" fill="#3a3a5a"/><path d="M338 96v-8" stroke="#3a3a5a" stroke-width="1.4"/><path d="M334 112a4 4 0 0 1 8 0v4h-8z" fill="#ffd98a" class="ft-win"/>
    <path d="M76 200C78 170 74 148 80 124" stroke="#3a2a2a" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M78 150C64 140 58 128 50 120M80 136C92 124 100 118 112 112" stroke="#3a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${blos.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? '#ffb3cf' : '#ffc8dc'}" opacity=".95"/>` + ftFlower(x + 4, y - 3, 3, '#fff', '#ff7aa8')).join('')}
    ${[[150, 188, '#ff4f7b'], [162, 192, '#ffcf5a'], [174, 188, '#c06bff'], [240, 192, '#ff7a5a'], [252, 188, '#ffcf5a'], [264, 192, '#ff4f7b'], [20, 196, '#ffcf5a'], [32, 200, '#ff7aa8']].map(([x, y, c], i) => `<g class="ft-sw" style="animation-delay:-${i * .4}s"><path d="M${x} ${y + 14}v-12" stroke="#3d7a3a" stroke-width="1.4"/><path d="M${x - 4} ${y}c0-5 2-7 4-7s4 2 4 7c-2 1-6 1-8 0z" fill="${c}"/><path d="M${x} ${y - 7}v6" stroke="rgba(0,0,0,.15)" stroke-width="1"/></g>`).join('')}
    ${[[120, 214, '#ffcf5a', '#ff7aa8', '#5cc8ff'], [196, 210, '#9fd8ff', '#c06bff', '#ffcf5a'], [290, 214, '#ff9ac0', '#ffcf5a', '#fff'], [350, 208, '#8fe0b0', '#fff', '#ff7aa8']].map(([x, y, a, b, c]) => `<g transform="translate(${x - 7} ${y - 12})">${pqEgg(a, b, c).replace('<svg ', '<svg x="0" y="0" ')}</g>`).join('')}
    <g transform="translate(220 206)"><ellipse cx="0" cy="0" rx="12" ry="9" fill="#f4efe8"/><circle cx="9" cy="-8" r="6.4" fill="#f4efe8"/><path d="M6 -13c-2-8 0-14 2-14s2 6 1 14zM11 -13c1-8 4-13 6-12s0 6-4 13z" fill="#f4efe8"/><path d="M7.4 -15c-.6-5 0-9 .8-9" stroke="#ffb3cf" stroke-width="1.2"/><circle cx="11" cy="-9" r="1" fill="#2a2030"/><circle cx="14.4" cy="-6.6" r=".9" fill="#ff7aa8"/><circle cx="-12" cy="-2" r="3" fill="#fff"/></g>
    <g transform="translate(320 214)" class="ft-bob"><circle r="6" fill="#ffd23f"/><circle cx="4" cy="-6" r="4.4" fill="#ffd23f"/><circle cx="5.4" cy="-7" r=".8" fill="#2a2030"/><path d="M8 -6l3 1-3 1z" fill="#ff8a3a"/><path d="M-4 0q-3-3 0-5" stroke="#e0b020" stroke-width="1.2" fill="none"/></g>
    <g transform="translate(170 214)"><path d="M-14 -6h28l-3 10h-22z" fill="#b87a3a"/><path d="M-14 -6q14 -18 28 0" stroke="#8a5a2a" stroke-width="2" fill="none"/>${[[-7, -8, '#ff9ac0'], [0, -10, '#ffcf5a'], [7, -8, '#9fd8ff']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="4.4" fill="${c}"/>`).join('')}<path d="M-14 -2h28" stroke="#8a5a2a" stroke-width=".8"/></g>`;
  },
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Chasse aux œufs', t: d => d ? 'Joyeuses Pâques' : 'Pâques',
    lines: ['Les cloches sont revenues de Rome… avec des œufs.', 'Chocolat noir : du magnésium. Voilà, c\'est dit.', 'Protéines du jour : des œufs (en chocolat, ça compte ?).', 'Un lapin, ça fait de la pliométrie toute la journée.'],
    btn: '🥚 Chercher un œuf', done: '🐣 Œuf trouvé ! Reviens demain en chercher un autre.', toast: 'Œuf trouvé 🐣', burstAt: 1000,
    art: () => ftArt(`<ellipse cx="75" cy="96" rx="44" ry="10" fill="#8a5a2a"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${34 + i * 6} ${92 + (i % 3)}q6 -6 12 0" stroke="${i % 2 ? '#b8843a' : '#a0702a'}" stroke-width="2" fill="none"/>`).join('')}
      <g class="fa-chick" transform="translate(75 62)"><circle r="14" fill="#ffd23f"/><circle cx="-5" cy="-3" r="2" fill="#2a2030"/><circle cx="5" cy="-3" r="2" fill="#2a2030"/><path d="M-3 2l3 4 3-4z" fill="#ff8a3a"/><circle cx="-9" cy="3" r="2.4" fill="#ff9ac0" opacity=".6"/><circle cx="9" cy="3" r="2.4" fill="#ff9ac0" opacity=".6"/><path d="M-2 -14q2 -6 4 0" stroke="#e0b020" stroke-width="1.6" fill="none"/></g>
      <g class="fa-egg"><g class="fa-top" transform="translate(41 30) scale(1.7)"><path d="M20 3C28 3 32 15 32 22l-4 -3-4 3-4-3-4 3-4-3-4 3C8 15 12 3 20 3z" fill="#ffcf5a"/><path d="M8.6 16q5.7 4 11.4 0t11.4 0" stroke="#ff7aa8" stroke-width="2.4" fill="none"/>${[[14, 11], [20, 9], [26, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#8fe0b0"/>`).join('')}<ellipse cx="14" cy="11" rx="2.2" ry="4" fill="#fff" opacity=".35" transform="rotate(20 14 11)"/></g>
      <g transform="translate(41 30) scale(1.7)"><path d="M8 22l4 -3 4 3 4-3 4 3 4-3 4 3A12 12 0 0 1 8 22z" fill="#ffcf5a"/><path d="M8.2 24q5.9 4 11.8 0t11.8 0" stroke="#5cc8ff" stroke-width="2.4" fill="none"/>${[[13, 30], [20, 32], [27, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#c06bff"/>`).join('')}</g></g>
      <path d="M29 88q46 22 92 0l-3 9q-43 14 -86 0z" fill="#9a6a2a"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${33 + i * 8.6} ${93 + Math.abs(i - 4.5) * -.6}q5 4 10 0" stroke="${i % 2 ? '#c8944a' : '#b07a34'}" stroke-width="1.8" fill="none"/>`).join('')}`),
  },
  item2: [{ id: 'poussin', slot: 'compagnon', at: 2, name: 'Poussin', d: 'Il trottine sur la barre du bas, picore des graines, bat de ses petites ailes, pépie, retourne dans sa coquille et pique du nez. Touche-le !' }, { id: 'lapin', slot: 'compagnon', at: 3, name: 'Lapin de Pâques', d: 'Il vient sautiller sur la barre du bas, grignote une carotte, se lave les oreilles, fait des bonds de joie et la sieste en boule. Touche-le !' }],
  item: { id: 'oeuf', name: 'Œuf de Pâques décoré', src: 'Pâques (la semaine de Pâques : 1er œuf trouvé = le cadre, 2e = le poussin, 3e = le lapin)', d: 'Un bel œuf peint avec son nœud rose.', svg: ftItem(pqEggG) },
  fx: ['🥚', '🐣', '🌷', '🍫', '🐰', '🌸'], notes: [784, 988, 1175, 1568], amb: 'Pétales, cloches volantes et œufs cachés', snd: ['cloches de Pâques', 'des œufs et des fleurs'],
  css: `.pq-bell{position:absolute;top:calc(var(--safe-t,0px) + 120px);left:-80px;line-height:0;animation:pqFly 38s linear infinite;filter:drop-shadow(0 0 8px rgba(255,230,160,.5))}
.pq-bell.b2{top:calc(var(--safe-t,0px) + 220px);animation-duration:52s;animation-delay:-26s;scale:.7}
@keyframes pqFly{0%{transform:translate(0,0) rotate(-6deg)}25%{transform:translate(30vw,-20px) rotate(6deg)}50%{transform:translate(60vw,10px) rotate(-6deg)}75%{transform:translate(90vw,-14px) rotate(6deg)}100%{transform:translate(calc(100vw + 160px),0) rotate(-6deg)}}
.ftc-paques .fa-chick{opacity:0;transform-box:fill-box;transform-origin:50% 100%}
.ftc-paques .fa-egg{transform-box:fill-box;transform-origin:50% 100%;animation:pqWob 3s ease-in-out infinite}
@keyframes pqWob{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-5deg)}90%{transform:rotate(5deg)}95%{transform:rotate(-3deg)}}
.ftc-paques.go .fa-egg{animation:pqWob2 .6s ease-in-out 2}
@keyframes pqWob2{25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}
.ftc-paques.go .fa-top{animation:pqTop .8s 1s ease-out forwards}
@keyframes pqTop{to{transform:translate(70px,-30px) scale(1.7) rotate(40deg);opacity:0}}
.ftc-paques.go .fa-chick{animation:pqChick .6s 1.2s cubic-bezier(.3,1.6,.5,1) forwards}
@keyframes pqChick{from{opacity:0;transform:translate(75px,86px) scale(.4)}to{opacity:1;transform:translate(75px,60px) scale(1)}}`,
});

/* ================= 7. 1er mai (muguet) ================= */
const muSprig = (s = 1) => `<g transform="scale(${s})"><path d="M10 34C9 22 10 12 14 4" stroke="#3d9a50" stroke-width="1.4" fill="none"/>${[[14, 6], [15.6, 11], [16.4, 16.4], [16.4, 22]].map(([x, y], i) => `<path d="M${x - 1} ${y - 1}q3 0 3 3" stroke="#3d9a50" stroke-width=".8" fill="none"/><path d="M${x + .2} ${y + 2}q2.6 -4 5.2 0v1.6l.8 1h-6.8l.8 -1z" fill="#fff" class="mu-b" style="animation-delay:-${i * .3}s"/>`).join('')}</g>`;
const muLeaf = (x, y, r, s, c = '#3d9a50') => `<path d="M${x} ${y}C${x - 10 * s} ${y - 14 * s} ${x - 4 * s} ${y - 30 * s} ${x + 2 * s} ${y - 36 * s}C${x + 6 * s} ${y - 24 * s} ${x + 6 * s} ${y - 10 * s} ${x} ${y}z" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`;
const muPot = `<g><path d="M10 26h20l-2.4 12H12.4z" fill="#c9723a"/><path d="M9 24h22v3H9z" fill="#e08a4a"/>${muLeaf(18, 25, -14, .7, '#4db86b')}${muLeaf(22, 25, 12, .7, '#3d9a50')}<g transform="translate(9 -6) scale(.85)">${muSprig()}</g>
  <path d="M10 30q10 4 20 0" stroke="#e63946" stroke-width="2" fill="none"/><path d="M20 31l-4 5M20 31l4 5" stroke="#e63946" stroke-width="1.6"/><circle cx="20" cy="31" r="1.6" fill="#c81d2c"/></g>`;
ftDef('muguet', {
  pal: { a: '#7fe0a0', a2: '#f4fff6', a3: '#3d9a50', a4: '#173a26', bg: '#04100a', ink: '#06301a', card: 'rgba(10,30,20,.86)', card2: 'rgba(16,44,30,.92)', la: '#2e8a4a', ld: '#1e6a34', lbg: '#f2fbf4', lcard: 'rgba(250,255,251,.94)' },
  top: ['rgba(20,60,36,.95)', 'rgba(4,14,10,.95)', 'rgba(40,80,50,.92)'], ttl: ['#ffffff', '#c8f5d6', '#7fe0a0'], btn: ['#c8f5d6', '#7fe0a0', '#3d9a50'], lab: '#a6ecbd',
  cardBg: ['rgba(22,60,40,.92)', 'rgba(6,18,12,.94)'],
  sky: 'radial-gradient(100% 50% at 70% 0%, rgba(255,250,210,.16), transparent 70%), linear-gradient(#06140e, #0f2a1e 40%, #24503a 75%, #8fbf8a 100%)',
  skyL: 'radial-gradient(100% 50% at 70% 0%, rgba(255,250,200,.5), transparent 70%), linear-gradient(#f0fbf2, #fffbe6)', stars: 12,
  skyx: () => '<div class="mu-rays"></div>',
  parts: { n: 14, t: [12, 20], items: ['<svg viewBox="0 0 12 10" width="11" height="9"><path d="M1 7q5-9 10 0v1.6l1 1.2H0l1-1.2z" fill="#fff"/></svg>', ftPetal('#7fe0a0', 10), '<svg viewBox="0 0 12 10" width="9" height="7.5"><path d="M1 7q5-9 10 0v1.6l1 1.2H0l1-1.2z" fill="#f4fff6"/></svg>'] },
  gar: { line: '#3d9a50', items: [`<svg viewBox="0 0 24 36" width="14" height="21">${muSprig()}</svg>`, `<svg viewBox="0 0 24 36" width="14" height="21">${muSprig()}</svg>`, '<svg viewBox="0 0 20 14" width="16" height="11"><path d="M10 6L2 1v10zM10 6l8-5v10z" fill="#e63946"/><circle cx="10" cy="6" r="2.4" fill="#c81d2c"/><path d="M10 7l-3 7M10 7l3 7" stroke="#e63946" stroke-width="1.6"/></svg>'] },
  icon: `<svg viewBox="0 0 24 36">${muSprig()}</svg>`, corner: `<svg viewBox="0 0 40 40" width="34" height="34">${muLeaf(14, 40, -18, 1, '#3d9a50')}<g transform="translate(10 4)">${muSprig()}</g></svg>`,
  scene: () => `<defs>${ftGrad('muRay', [[0, '#fffbe0', .25], [1, '#fffbe0', 0]])}</defs>
    ${[[250, 0, 170, 230, 240, 230], [300, 0, 260, 230, 310, 230], [200, 0, 90, 230, 140, 230]].map(([a, b, c, d, e, f], i) => `<path d="M${a} ${b}L${c} ${d}H${e}z" fill="url(#muRay)" class="ft-glow" style="animation-delay:-${i}s"/>`).join('')}
    ${[[24, 12], [120, 9], [330, 14], [372, 8]].map(([x, w], i) => `<path d="M${x} 230V70" stroke="#0e2218" stroke-width="${w}"/><path d="M${x} 120l${i % 2 ? 16 : -16} -18M${x} 96l${i % 2 ? -12 : 12} -14" stroke="#0e2218" stroke-width="${w / 3}" stroke-linecap="round"/>
      <g fill="${i % 2 ? '#0f2a1c' : '#123322'}">${[[-26, 70, 24], [22, 66, 26], [0, 46, 30], [-34, 44, 18], [34, 40, 20], [-8, 20, 22], [18, 18, 16]].map(([dx, y, r]) => `<circle cx="${x + dx}" cy="${y}" r="${r}"/>`).join('')}</g>
      <g fill="#2e6a44" opacity=".35">${[[-18, 52, 10], [12, 34, 9], [24, 60, 7]].map(([dx, y, r]) => `<circle cx="${x + dx}" cy="${y}" r="${r}"/>`).join('')}</g>`).join('')}
    <path d="M0 180Q100 166 200 176T390 170V230H0z" fill="#16382a"/>
    ${Array.from({ length: 12 }, (_, i) => muLeaf(18 + i * 32, 214, (i % 2 ? 14 : -14), .9, i % 2 ? '#2e7a44' : '#3d9a50')).join('')}
    ${Array.from({ length: 14 }, (_, i) => `<g class="ft-sw" style="animation-delay:-${(i * .37).toFixed(1)}s"><g transform="translate(${10 + i * 28} ${172 + (i % 3) * 6}) scale(.95)">${muSprig()}</g></g>`).join('')}
    <path d="M0 210Q100 200 200 208T390 204V230H0z" fill="#0d2418"/>
    ${[[60, 120], [180, 100], [280, 130]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fffbe0" class="ft-tw" style="animation-delay:-${i}s"/>`).join('')}
    <g transform="translate(140 98)"><ellipse cx="0" cy="0" rx="6" ry="4.6" fill="#6a4a3a"/><circle cx="5" cy="-4" r="3.4" fill="#6a4a3a"/><path d="M8 -4l3 .6-3 .8z" fill="#e8a040"/><circle cx="5.6" cy="-4.6" r=".7" fill="#fff"/><path d="M-6 0l-5 2" stroke="#6a4a3a" stroke-width="2"/><ellipse cx="1" cy="1.6" rx="3.4" ry="2.4" fill="#e8c8a0"/></g>
    <g transform="translate(200 206)"><path d="M-18 -8h36l-4 12h-28z" fill="#b8843a"/><path d="M-18 -8q18 -22 36 0" stroke="#8a5a2a" stroke-width="2" fill="none"/><path d="M-18 -4h36M-17 0h34" stroke="#8a5a2a" stroke-width=".8"/>${[-10, -2, 6, 12].map((x, i) => `<g transform="translate(${x - 8} -40) scale(.8)">${muSprig()}</g>`).join('')}<path d="M-6 -6l-4 8M6 -6l4 8" stroke="#e63946" stroke-width="2"/><circle cx="0" cy="-6" r="2.6" fill="#e63946"/></g>`,
  card: {
    k: '1er mai', t: d => d ? 'Fête du Travail' : 'Muguet du 1er mai',
    lines: ['Un brin de muguet, et toute l\'année porte bonheur.', 'Fête du Travail : ta régularité, c\'est ton plus beau travail.', 'Jour férié : vérifie les horaires de ta salle.', 'On dit que treize clochettes portent chance. Compte plutôt tes séries.'],
    btn: '🌿 Cueillir un brin', done: '🤍 Brin cueilli : il porte bonheur ! Reviens demain.', toast: 'Un brin porte-bonheur 🤍',
    art: () => ftArt(`<ellipse cx="75" cy="102" rx="34" ry="5" fill="#000" opacity=".25"/><g class="fa-pot"><g transform="translate(31 10) scale(2.2)">${muPot}</g></g>${ftSparks([[20, 30], [128, 20], [134, 70], [16, 76]], '#fffbe0')}`),
  },
  item2: { id: 'herisson', slot: 'compagnon', at: 3, name: 'Hérisson', d: 'Il trottine sur la barre du bas, se roule en boule et roule, trouve une pomme qui reste plantée sur ses piquants, fouine dans les feuilles, hérisse ses piquants et fait dodo. Touche-le !' },
  item: { id: 'muguet', name: 'Brin de muguet', src: 'Le 1er mai (du 28 avril au 1er mai : 1er jour = le cadre, 3e = le hérisson)', d: 'Un petit pot de muguet porte-bonheur avec son ruban rouge.', svg: ftItem(muPot) },
  fx: ['🌿', '🤍', '🍀', '✨', '🌿', '🌼'], notes: [1047, 1319, 1568, 2093], amb: 'Clochettes de muguet, rayons de soleil et sous-bois', snd: ['clochettes', 'du muguet'],
  css: `.mu-rays{position:absolute;top:-40%;right:-40%;width:140%;height:140%;background:repeating-conic-gradient(from 200deg at 80% 20%,rgba(255,250,210,.07) 0 6deg,transparent 6deg 16deg);animation:muRays 60s linear infinite alternate}
@keyframes muRays{to{transform:rotate(6deg)}}
.mu-b{transform-box:fill-box;transform-origin:50% 0}
.fts .mu-b,.ftc-muguet .mu-b{animation:muBell 2.4s ease-in-out infinite alternate}
@keyframes muBell{from{transform:rotate(-10deg)}to{transform:rotate(10deg)}}
.ftc-muguet.go .mu-b{animation:muBell .25s ease-in-out 6 alternate}
.ftc-muguet .fa-pot{transform-box:fill-box;transform-origin:50% 100%}.ftc-muguet.go .fa-pot{animation:muPot 1s ease-out}
@keyframes muPot{30%{transform:translateY(-8px) rotate(-4deg)}}`,
});

/* ================= 8. 8 mai / 11 novembre (souvenir) ================= */
const meBleuet = (s = 1, c = '#4a6cff') => `<g transform="scale(${s})">${Array.from({ length: 9 }, (_, i) => `<path d="M0 0l-2.6 -9 1.2 1 1.4 -2.4 1.4 2.4 1.2 -1z" fill="${i % 2 ? c : '#6f8cff'}" transform="rotate(${i * 40})"/>`).join('')}<circle r="2.4" fill="#2a3aa0"/><circle r="1" fill="#c9d4ff"/></g>`;
const meItem = `<g><path d="M20 22C19 28 18 33 17 38" stroke="#4a7a3a" stroke-width="1.6"/><path d="M18.6 30c-4-1-6-4-6-6 3 0 5 2 6 6z" fill="#5a8a4a"/><g transform="translate(20 14)">${meBleuet(1.25)}</g>
  <path d="M14 30l-4 9h4zM20 30v9M26 30l4 9h-4z" fill="none"/><path d="M12 31h5l-2 8h-4z" fill="#2f5bff"/><path d="M17.6 31h4.8l.6 8h-6z" fill="#fff"/><path d="M23 31h5l2 8h-4.6z" fill="#e63946"/></g>`;
ftDef('memoire', {
  pal: { a: '#7d97ff', a2: '#e9edf7', a3: '#d94a5a', a4: '#1a2340', bg: '#05070f', ink: '#0a1230', card: 'rgba(14,18,34,.88)', card2: 'rgba(22,28,50,.92)', la: '#3a56c8', ld: '#22388a', lbg: '#f3f5fb', lcard: 'rgba(252,253,255,.94)' },
  top: ['rgba(26,40,90,.95)', 'rgba(8,10,20,.95)', 'rgba(90,24,34,.9)'], ttl: ['#ffffff', '#c9d4ff', '#7d97ff'], btn: ['#c9d4ff', '#7d97ff', '#3a56c8'], lab: '#a8b8ff',
  cardBg: ['rgba(26,34,64,.92)', 'rgba(8,10,20,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(240,200,170,.25), transparent 70%), linear-gradient(#060914, #111a36 40%, #2a3a66 75%, #8a8aa6 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(240,200,170,.25), transparent 70%), linear-gradient(#eef2fb, #f8f3ee)', stars: 26,
  parts: { n: 7, t: [20, 28], items: [ftPetal('#5b7bff', 10), ftPetal('#8aa4ff', 9)] },
  gar: { line: '#3a4a7a', items: [`<svg viewBox="-12 -12 24 24" width="15" height="15">${meBleuet(1)}</svg>`, ftPennant('#2f5bff', '#1a2a7a', 10), ftPennant('#ffffff', '#c9d4ff', 10), ftPennant('#e63946', '#8a1a24', 10)] },
  icon: `<svg viewBox="-12 -12 24 24">${meBleuet(1)}</svg>`, corner: `<svg viewBox="0 0 40 40" width="30" height="30">${meItem}</svg>`,
  scene: () => `${FTH('#26305a', '#1c2446', '#121830')}
    <path d="M330 132v-18l6-8 6 8v18z" fill="#1c2446"/><path d="M336 106v-8M333 101h6" stroke="#1c2446" stroke-width="1.4"/>
    ${[[30, 168], [48, 164], [360, 158], [376, 162]].map(([x, y]) => `<path d="M${x} ${y}c-4-10-4-30 0-44c4 14 4 34 0 44z" fill="#151c38"/>`).join('')}
    <g transform="translate(195 196)"><path d="M-40 0h80v-6h-80zM-32 -6h64v-6h-64z" fill="#4a5070"/><path d="M-12 -12l3 -62h18l3 62z" fill="#6a7090"/><path d="M-9 -74l9 -12 9 12z" fill="#6a7090"/><path d="M-12 -12l3 -62h4l-2 62z" fill="#8a90b0"/>
      <circle cx="0" cy="-40" r="9" fill="none" stroke="#5a8a4a" stroke-width="3.4"/><path d="M-6 -34l-4 10M6 -34l4 10" stroke="#2f5bff" stroke-width="2"/><path d="M-3 -33l-1 10M3 -33l1 10" stroke="#e63946" stroke-width="2"/>
      ${[-1, 1].map(f => `<g transform="translate(${f * 30} -12)"><path d="M0 0v-56" stroke="#2a2a3a" stroke-width="1.6"/><g class="ft-fl" transform="translate(0 -56) scale(${f} 1)"><rect width="7" height="14" fill="#2f5bff"/><rect x="7" width="7" height="14" fill="#f4f4f8"/><rect x="14" width="7" height="14" fill="#e63946"/></g></g>`).join('')}</g>
    ${Array.from({ length: 26 }, (_, i) => { const x = (i * 15.3) % 390, y = 204 + (i * 7) % 20; return `<g class="ft-sw" style="animation-delay:-${(i * .3).toFixed(1)}s"><path d="M${x} ${y + 8}v-8" stroke="#3a5a3a" stroke-width="1"/><g transform="translate(${x} ${y})">${i % 5 === 2 ? ftFlower(0, 0, 3.4, '#d94a5a', '#2a1a1a', 4) : meBleuet(.42)}</g></g>`; }).join('')}`,
  card: {
    k: () => new Date().getMonth() === 4 ? '8 mai 1945' : '11 novembre 1918', t: () => new Date().getMonth() === 4 ? 'Victoire' : 'Armistice',
    lines: ['Le bleuet de France est la fleur du souvenir.', 'Une pensée pour celles et ceux qui ont donné leur vie.', 'Se souvenir, c\'est aussi transmettre.'],
    btn: '💙 Déposer un bleuet', done: '💙 Merci pour cette pensée.', toast: 'Merci pour cette pensée 💙', hintGot: 'Bleuet déposé. Merci de faire vivre le souvenir.',
    art: () => ftArt(`${[1, -1].map(m => `<g transform="translate(75 0) scale(${m} 1)"><path d="${Array.from({ length: 9 }, (_, i) => { const t = .3 + i * .24; return `${i ? 'L' : 'M'}${(-Math.cos(t) * 50).toFixed(1)} ${(42 + Math.sin(t) * 40).toFixed(1)}`; }).join('')}" stroke="#a8843a" stroke-width="1.4" fill="none"/>${Array.from({ length: 7 }, (_, i) => { const t = .35 + i * .3, x = Math.cos(t) * 52, y = 60 + Math.sin(t) * 40; return `<ellipse cx="${(-x).toFixed(1)}" cy="${(y - 18).toFixed(1)}" rx="3" ry="7.4" fill="${i % 2 ? '#c9a24a' : '#e0bc6a'}" transform="rotate(${(-t * 57 + 30).toFixed(0)} ${(-x).toFixed(1)} ${(y - 18).toFixed(1)})" opacity=".9"/>`; }).join('')}</g>`).join('')}
      <g class="fa-bl"><g transform="translate(29 0) scale(2.3)">${meItem}</g></g>`),
  },
  item: { id: 'bleuet', name: 'Bleuet de France', src: 'Le 8 mai et le 11 novembre', d: 'Le bleuet du souvenir et son ruban tricolore.', svg: ftItem(meItem) },
  fx: ['💙', '🕊️', '✨', '💙', '🕊️', '✨'], notes: [523, 659, 784], amb: 'Bleuets, drapeaux et lumière de l\'aube', snd: ['clairon doux', 'des bleuets'],
  css: `.ftc-memoire .fa-bl{animation:ftBobY 4s ease-in-out infinite alternate}
.ftc-memoire.go .fa-bl{filter:drop-shadow(0 0 10px rgba(125,151,255,.9));transition:filter 1s}`,
});

/* ================= 9. Ascension et Pentecôte (ciel) ================= */
const ciDove = (w = 26) => `<svg viewBox="0 0 30 18" width="${w}" height="${ftF(w * .6)}"><path d="M4 11c5 1 9-1 11-4 2-2 4-3 7-2l4-2-1 4c0 5-4 8-10 9-4 1-8-1-11-5z" fill="#fff"/><path class="ci-wing" d="M12 8c1-6 6-8 10-7-4 1-6 4-7 8z" fill="#e6eef8"/><circle cx="23.4" cy="5.6" r=".7" fill="#334"/><path d="M26 4l3-.4-2.4 2" fill="#ffb020"/></svg>`;
const ciKite = (a, b, s = 1) => `<g transform="scale(${s})"><path d="M0 -16L11 0 0 18 -11 0z" fill="${a}"/><path d="M0 -16L11 0H-11z" fill="${b}"/><path d="M0 -16V18M-11 0H11" stroke="rgba(0,0,0,.25)" stroke-width=".8"/><path d="M0 18q-4 8 2 14t-2 14" stroke="#fff" stroke-width=".8" fill="none"/>${[24, 32, 40].map((y, i) => `<path d="M${i % 2 ? 2 : -2} ${y}l-3 -2v4zM${i % 2 ? 2 : -2} ${y}l3 -2v4z" fill="${i % 2 ? a : b}"/>`).join('')}</g>`;
const ciItem = `<g transform="translate(20 15)">${ciKite('#ff4f7b', '#ffcf5a', .95)}</g>`;
ftDef('ciel', {
  pal: { a: '#7cc4ff', a2: '#ffffff', a3: '#2a7ac0', a4: '#16365e', bg: '#040c18', ink: '#06223e', card: 'rgba(10,26,46,.86)', card2: 'rgba(16,40,66,.92)', la: '#2a86d0', ld: '#1a5a96', lbg: '#f0f8ff', lcard: 'rgba(250,253,255,.94)' },
  top: ['rgba(22,70,130,.95)', 'rgba(6,14,28,.95)', 'rgba(60,110,170,.9)'], ttl: ['#ffffff', '#bfe4ff', '#7cc4ff'], btn: ['#d6eeff', '#7cc4ff', '#2a7ac0'], lab: '#a6d8ff',
  cardBg: ['rgba(22,60,110,.92)', 'rgba(6,16,32,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,220,170,.35), transparent 70%), linear-gradient(#071a38, #14427e 40%, #3a82c8 75%, #ffd9b0 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,230,180,.3), transparent 70%), linear-gradient(#cfe8ff, #fffaf0)', stars: 10,
  skyx: () => `<div class="ci-cl"></div><div class="ci-cl c2"></div><div class="ci-cl c3"></div><div class="ci-dove">${ciDove(34)}</div><div class="ci-dove d2">${ciDove(24)}</div>`,
  parts: { n: 9, t: [16, 26], items: ['<svg viewBox="0 0 10 24" width="8" height="19"><path d="M5 0C9 6 9 16 5 24 1 16 1 6 5 0z" fill="#fff" opacity=".9"/><path d="M5 2v22" stroke="#cfe0f0" stroke-width=".7"/></svg>', ftPetal('#ffffff', 10), ftPetal('#ffd1dc', 9)] },
  gar: { line: '#e6f2ff', items: [`<svg viewBox="-12 -17 24 40" width="12" height="20">${ciKite('#ff4f7b', '#ffcf5a')}</svg>`, ftPennant('#7cc4ff', '#ffffff'), `<svg viewBox="-12 -17 24 40" width="12" height="20">${ciKite('#2ec27e', '#ffffff')}</svg>`, ftPennant('#ffffff', '#7cc4ff')] },
  icon: `<svg viewBox="-12 -17 24 50">${ciKite('#ff4f7b', '#ffcf5a')}</svg>`, corner: ciDove(30),
  scene: () => `${ftCloud(70, 70, 1.4, '#fff', .35, 'ft-dr')}${ftCloud(260, 50, 1.1, '#fff', .3, 'ft-dr')}
    ${[[90, 80, '#ff4f7b', '#ffcf5a', 1], [300, 64, '#2ec27e', '#ffffff', .85], [200, 96, '#c06bff', '#7cc4ff', .7]].map(([x, y, a, b, s], i) => `<path d="M${x} ${y + 18 * s}Q${x + 20} ${y + 80} ${x + 30 + i * 10} 204" stroke="#fff" stroke-width=".5" opacity=".6" fill="none"/><g class="ci-kite" style="animation-delay:-${i * 1.2}s"><g transform="translate(${x} ${y})">${ciKite(a, b, s)}</g></g>`).join('')}
    ${FTH('#3a6a5a', '#2e5a3e', '#1e3e2a')}
    <g transform="translate(320 158)"><path d="M-8 0l3 -36h10l3 36z" fill="#e8e0d0"/><path d="M-6 -36l6 -8 6 8z" fill="#8a4a3a"/><rect x="-2" y="-12" width="4" height="8" fill="#6a4a3a"/><g class="ft-spin" style="transform-origin:0 -32px;transform-box:view-box"><g transform="translate(0 -32)">${[0, 90, 180, 270].map(r => `<g transform="rotate(${r})"><path d="M0 -1.6h26v3.2H0z" fill="#6a4a3a"/><path d="M6 1.6h20v6H6z" fill="#f4efe6" stroke="#6a4a3a" stroke-width=".6"/></g>`).join('')}<circle r="2.4" fill="#4a3a2a"/></g></g></g>
    ${ftTree(40, 186, 1.2, '#2e6a3a')}${ftTree(70, 192, .9, '#3a7a44')}${ftTree(370, 196, 1, '#2e6a3a')}
    <g transform="translate(180 212)"><path d="M-30 0l8 -10h48l8 10z" fill="#e63946"/><path d="M-26 -5h52M-18 -10l-6 10M-6 -10l-2 10M6 -10l2 10M18 -10l6 10" stroke="#fff" stroke-width="1.6" opacity=".8"/><path d="M14 -16h12l-1.6 6h-8.8z" fill="#b8843a"/><circle cx="-10" cy="-14" r="3.4" fill="#ff4f7b"/></g>
    ${Array.from({ length: 14 }, (_, i) => `<g class="ft-sw" style="animation-delay:-${(i * .4).toFixed(1)}s"><path d="M${16 + i * 27} ${208 + (i % 3) * 5}v8" stroke="#3a6a3a" stroke-width="1"/><g transform="translate(${16 + i * 27} ${208 + (i % 3) * 5})">${ftFlower(0, 0, 3, i % 3 ? '#e63946' : '#ffffff', '#2a1a1a', 4)}</g></g>`).join('')}`,
  card: {
    k: (d, tag) => tag === 'pente' ? 'Week-end de Pentecôte' : 'Jeudi de l\'Ascension', t: (d, tag) => tag === 'pente' ? 'Pentecôte' : 'Ascension',
    lines: ['Jour férié : grand air, grand cardio.', 'Le pont parfait : séance le matin, balade l\'après-midi.', 'Respire. Le printemps fait le reste.', 'Plus haut, plus fort.'],
    btn: '🪁 Faire voler le cerf-volant', done: '🪁 Il vole haut ! Reviens demain.', toast: 'Il vole haut 🪁',
    art: () => ftArt(`${ftCloud(30, 80, 1, '#fff', .5)}${ftCloud(120, 96, .8, '#fff', .4)}<path d="M80 60Q70 90 40 110" stroke="#fff" stroke-width=".8" fill="none" opacity=".7"/><g class="fa-kite"><g transform="translate(80 40)">${ciKite('#ff4f7b', '#ffcf5a', 1.6)}</g></g>`),
  },
  item: { id: 'cerfvolant', name: 'Cerf-volant', src: 'L\'Ascension et la Pentecôte', d: 'Un cerf-volant rose et jaune et sa queue à nœuds.', svg: ftItem(ciItem) },
  fx: ['🪁', '🕊️', '☁️', '🌤️', '🪁', '✨'], notes: [880, 1109, 1319, 1760], amb: 'Nuages, colombes et cerfs-volants', snd: ['carillon du vent', 'des nuages et des colombes'],
  css: `.ci-cl{position:absolute;top:calc(var(--safe-t,0px) + 110px);left:-40%;width:40%;height:34px;border-radius:40px;background:rgba(255,255,255,.16);filter:blur(3px);animation:tsCloud 80s linear infinite}
.ci-cl::after{content:'';position:absolute;left:22%;top:-16px;width:46%;height:34px;border-radius:50%;background:inherit}
.ci-cl.c2{top:calc(var(--safe-t,0px) + 240px);width:56%;animation-duration:110s;animation-delay:-50s}.ci-cl.c3{top:calc(var(--safe-t,0px) + 360px);width:34%;animation-duration:95s;animation-delay:-70s;opacity:.7}
:root[data-mode="light"] .ci-cl{background:rgba(255,255,255,.8)}
.ci-dove{position:absolute;top:calc(var(--safe-t,0px) + 150px);left:-60px;line-height:0;animation:pqFly 30s linear infinite}.ci-dove.d2{top:calc(var(--safe-t,0px) + 190px);animation-duration:34s;animation-delay:-8s}
.ci-wing{transform-box:fill-box;transform-origin:20% 100%;animation:ciFlap .35s ease-in-out infinite alternate}
@keyframes ciFlap{to{transform:scaleY(-.6)}}
.fts .ci-kite{animation:ciKite 4s ease-in-out infinite alternate}
@keyframes ciKite{from{transform:translate(-4px,3px) rotate(-6deg)}to{transform:translate(5px,-4px) rotate(7deg)}}
.ftc-ciel .fa-kite{animation:ciKite 3s ease-in-out infinite alternate}
.ftc-ciel.go .fa-kite{animation:ciUp 1.4s ease-in-out}
@keyframes ciUp{50%{transform:translate(14px,-30px) rotate(12deg)}}`,
});

/* ================= 10. Fête des mères ================= */
const maBouquet = `<g><path d="M12 22L20 39 28 22z" fill="#e8c8a0"/><path d="M12 22l8 17V22z" fill="#d9b48a"/>${muLeaf(14, 24, -30, .45, '#3d9a50')}${muLeaf(26, 24, 30, .45, '#4db86b')}
  <g class="ma-fl">${ftFlower(14, 17, 5, '#ff8fc8', '#ffd23f')}${ftFlower(26, 17, 5, '#c9a7ff', '#ffd23f')}${ftFlower(20, 11, 5.6, '#ff4f7b', '#ffe08a', 6)}${ftFlower(20, 21, 4, '#ffffff', '#ffd23f')}</g>
  <path d="M15 30q5 3 10 0" stroke="#ff4f7b" stroke-width="2" fill="none"/><path d="M20 31l-3 5M20 31l3 5" stroke="#ff4f7b" stroke-width="1.6"/></g>`;
ftDef('mamans', {
  pal: { a: '#ff8fc8', a2: '#c9a7ff', a3: '#d14a8a', a4: '#4a2466', bg: '#0e0612', ink: '#3a0a28', card: 'rgba(32,14,36,.86)', card2: 'rgba(48,22,54,.92)', la: '#d1408a', ld: '#8a2a6a', lbg: '#fff2f8', lcard: 'rgba(255,250,253,.94)' },
  top: ['rgba(90,30,80,.95)', 'rgba(18,8,22,.95)', 'rgba(70,40,110,.92)'], ttl: ['#fff0f8', '#ffb3d9', '#c9a7ff'], btn: ['#ffc8e2', '#ff8fc8', '#d14a8a'], lab: '#ffaad6',
  cardBg: ['rgba(70,30,80,.92)', 'rgba(20,8,24,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,170,200,.38), transparent 70%), linear-gradient(#120a22, #2e1650 40%, #7a3a7a 75%, #ffb0a8 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,180,210,.3), transparent 70%), linear-gradient(#fbeefe, #ffeef0)', stars: 24,
  parts: { n: 16, t: [12, 20], items: [ftPetal('#ff8fc8', 12), ftPetal('#c9a7ff', 11), ftHeart('#ffb3d9', 10), ftPetal('#fff0f8', 9)] },
  gar: { line: '#d14a8a', items: [`<svg viewBox="-8 -8 16 16" width="15" height="15">${ftFlower(0, 0, 6, '#ff8fc8', '#ffd23f')}</svg>`, ftHeart('#ff4f7b', 12), `<svg viewBox="-8 -8 16 16" width="15" height="15">${ftFlower(0, 0, 6, '#c9a7ff', '#ffd23f', 6)}</svg>`, `<svg viewBox="-8 -8 16 16" width="14" height="14">${ftFlower(0, 0, 6, '#ffffff', '#ffd23f')}</svg>`] },
  icon: `<svg viewBox="8 4 24 36">${maBouquet}</svg>`, corner: `<svg viewBox="-10 -10 20 20" width="26" height="26">${ftFlower(0, 0, 8, '#ff8fc8', '#ffd23f', 6)}</svg>`,
  scene: () => `${FTH('#4a2a5a', '#3a2048', '#261434')}
    <g transform="translate(300 176)"><path d="M-30 0v-30h60V0z" fill="#e8d8e0"/><path d="M-36 -30l36 -24 36 24z" fill="#8a3a5a"/><rect x="-6" y="-18" width="12" height="18" fill="#6a3a4a"/><rect x="-22" y="-22" width="10" height="9" fill="#ffd98a" class="ft-win"/><rect x="12" y="-22" width="10" height="9" fill="#ffd98a" class="ft-win" style="animation-delay:-2s"/>
      <path d="M-24 -12h14v4h-14zM10 -12h14v4H10z" fill="#8a5a3a"/>${[-22, -17, -12, 12, 17, 22].map((x, i) => ftFlower(x, -14, 2.2, i % 2 ? '#ff8fc8' : '#ff4f7b', '#ffd23f')).join('')}
      ${[-34, 34].map(x => `<circle cx="${x}" cy="-8" r="9" fill="#3d7a44"/>${ftFlower(x - 3, -11, 2.6, '#ff4f7b', '#ffd23f')}${ftFlower(x + 4, -6, 2.4, '#ff8fc8', '#ffd23f')}`).join('')}</g>
    ${Array.from({ length: 22 }, (_, i) => { const x = 8 + i * 12, y = 196 + (i % 3) * 6, c = ['#ff4f7b', '#ff8fc8', '#c9a7ff', '#fff0f8', '#ffcf5a'][i % 5]; return `<g class="ft-sw" style="animation-delay:-${(i * .3).toFixed(1)}s"><path d="M${x} ${y + 18}v-14" stroke="#3d7a44" stroke-width="1.4"/>${i % 2 ? `<path d="M${x - 4} ${y + 2}c0-5 2-7 4-7s4 2 4 7c-2 1-6 1-8 0z" fill="${c}"/>` : ftFlower(x, y, 4, c, '#ffd23f', 6)}</g>`; }).join('')}
    ${[[120, 140], [230, 120]].map(([x, y], i) => `<g class="ma-bf" style="animation-delay:-${i * 2}s"><g transform="translate(${x} ${y})"><path d="M0 0c-6-6-10-2-8 2 2 3 6 2 8-2zM0 0c6-6 10-2 8 2-2 3-6 2-8-2z" fill="${i ? '#c9a7ff' : '#ff8fc8'}" class="ma-w"/><path d="M0 -3v6" stroke="#3a2030" stroke-width="1.2"/></g></g>`).join('')}
    <g transform="translate(200 214)"><path d="M-8 0h12l-2 -10h-8z" fill="#7a9ab0"/><path d="M4 -8l8 -4" stroke="#7a9ab0" stroke-width="2"/><path d="M-8 -6q-6 0-6 5" stroke="#7a9ab0" stroke-width="1.6" fill="none"/></g>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Fête des mères', t: d => d ? 'Bonne fête maman' : 'Fête des mères',
    lines: ['Pense à l\'appeler entre deux séries.', 'Ta première coach, c\'était elle.', 'Un bouquet, un câlin, une séance : la journée parfaite.', 'Merci pour tout, maman.'],
    btn: '💐 Offrir un bouquet', done: '💐 Bouquet offert ! Pense à l\'appeler 💖', toast: 'Bouquet offert 💐',
    art: () => ftArt(`<g transform="translate(35 -6) scale(2.8)">${maBouquet}</g><g transform="translate(102 62) rotate(10)"><rect width="30" height="20" rx="2" fill="#fff6fa"/><text x="15" y="13" font-size="7" text-anchor="middle" fill="#d1408a" font-family="Georgia,serif" font-style="italic">Maman</text></g>`),
  },
  item: { id: 'bouquet', name: 'Bouquet pour maman', src: 'La fête des mères (la semaine avant)', d: 'Un bouquet de fleurs roses et mauves noué d\'un ruban.', svg: ftItem(maBouquet) },
  fx: ['💐', '🌷', '💖', '🌸', '🌹', '✨'], notes: [659, 880, 1047, 1319], amb: 'Pétales, papillons et jardin fleuri', snd: ['carillon fleuri', 'des fleurs'],
  css: `.fts .ma-bf{animation:maBf 9s ease-in-out infinite alternate}
@keyframes maBf{0%{transform:translate(0,0)}33%{transform:translate(30px,-16px)}66%{transform:translate(60px,8px)}100%{transform:translate(90px,-10px)}}
.ma-w{transform-box:fill-box;transform-origin:center;animation:ciFlap .3s ease-in-out infinite alternate}
.ftc-mamans .ma-fl{transform-box:fill-box;transform-origin:50% 100%}
.ftc-mamans.go .ma-fl{animation:maBloom 1s ease-out}
@keyframes maBloom{0%{transform:scale(.4);opacity:.3}60%{transform:scale(1.15)}100%{transform:scale(1)}}`,
});

/* ================= 11. Fête des pères ================= */
const paTie = (c, c2, w = 10) => `<svg viewBox="0 0 10 22" width="${w}" height="${ftF(w * 2.2)}"><path d="M2 0h6l-1 4H3z" fill="${c2}"/><path d="M3 4h4l2 13-4 5-4-5z" fill="${c}"/><path d="M3.4 8l4 2.4M2.6 13l5 3" stroke="${c2}" stroke-width="1.2"/></svg>`;
const paTrophy = `<g><ellipse cx="20" cy="37" rx="12" ry="2.4" fill="#000" opacity=".25"/><path d="M12 31h16v5H12z" fill="#5a3a22"/><path d="M14 31h12v-3H14z" fill="#d9a63a"/><path d="M18 28h4v-6h-4z" fill="#e8b84a"/>
  <path d="M10 5h20c0 10-3 17-10 17S10 15 10 5z" fill="url(#paG)"/><path d="M10 7H5c0 6 3 9 7 9M30 7h5c0 6-3 9-7 9" stroke="#e8b84a" stroke-width="2" fill="none"/>
  <path d="M13 7c0 6 2 10 5 12" stroke="#fff" stroke-width="1.6" opacity=".55" fill="none" stroke-linecap="round"/><path d="M20 9l1.4 3 3.2.3-2.4 2.1.8 3.1-3-1.7-3 1.7.8-3.1-2.4-2.1 3.2-.3z" fill="#fff6c8"/></g>`;
const paDef = ftGrad('paG', [[0, '#ffe8a0'], [.5, '#f2c14e'], [1, '#b8862a']], false);
ftDef('papas', {
  pal: { a: '#5b9dff', a2: '#ffb347', a3: '#2a5ac0', a4: '#1c2c55', bg: '#040812', ink: '#061a3a', card: 'rgba(12,20,40,.86)', card2: 'rgba(20,32,60,.92)', la: '#2a6ad0', ld: '#1a4a9a', lbg: '#f0f5ff', lcard: 'rgba(250,252,255,.94)' },
  top: ['rgba(24,44,100,.95)', 'rgba(6,10,20,.95)', 'rgba(120,70,20,.9)'], ttl: ['#ffffff', '#a8ccff', '#5b9dff'], btn: ['#bcd6ff', '#5b9dff', '#2a5ac0'], lab: '#9cc4ff',
  cardBg: ['rgba(26,46,96,.92)', 'rgba(6,10,22,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,170,90,.4), transparent 70%), linear-gradient(#060c22, #142a5a 40%, #4a5a8a 72%, #f0a060 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,180,110,.3), transparent 70%), linear-gradient(#e6f0ff, #fff0e0)', stars: 26,
  parts: { n: 12, t: [14, 22], spin: false, items: [ftDot('#ffe08a', 5), ftDot('#fff3c4', 4), ftDot('#ffd060', 6)] }, partsDir: 'up',
  gar: { line: '#3a4a6a', items: [paTie('#5b9dff', '#2a5ac0'), paTie('#e63946', '#8a1a24'), paTie('#ffb347', '#b8661c'), paTie('#2ec27e', '#1e7a4a')], bulbs: ['#ffe08a'] },
  icon: `<svg viewBox="0 0 40 40"><defs>${paDef}</defs>${paTrophy}</svg>`, corner: paTie('#5b9dff', '#2a5ac0', 14),
  scene: () => `<defs>${ftRad('paSun', '#ffb36a', .7)}${ftGrad('paLake', [[0, '#3a5a8a'], [1, '#10203e']])}${ftRad('paFire', '#ff9a4a', .6)}</defs>
    <ellipse cx="200" cy="166" rx="90" ry="40" fill="url(#paSun)"/><circle cx="200" cy="168" r="20" fill="#ffc890"/>
    ${[[0, 168], [60, 160], [120, 170]].map(([x]) => '').join('')}<path d="M0 168L40 140 70 156 110 130 150 160H0z" fill="#1a2440"/><path d="M240 160L280 132 320 150 350 128 390 150V168H240z" fill="#1a2440"/>
    <path d="M0 166H390V230H0z" fill="url(#paLake)"/>
    ${[172, 180, 190, 202].map((y, i) => `<path d="M${186 - i * 6} ${y}h${28 + i * 12}" stroke="#ffc890" stroke-opacity="${.6 - i * .12}" stroke-width="1.6" class="ft-tw" style="animation-delay:-${i * .4}s"/>`).join('')}
    ${[0, 1, 2, 3, 4].map(i => ftPine(20 + i * 16, 170 + (i % 2) * 4, .9 + (i % 3) * .15, '#0e1628')).join('')}${[0, 1, 2].map(i => ftPine(320 + i * 22, 172, 1 + (i % 2) * .2, '#0e1628')).join('')}
    <g class="ft-bob"><path d="M120 186h34l-5 7h-24z" fill="#6a4a2a"/><circle cx="138" cy="178" r="3" fill="#0e1628"/><path d="M135 186l3 -6 3 6z" fill="#2a5ac0"/><path d="M140 180L168 160" stroke="#d8d0c0" stroke-width=".8"/><path d="M168 160v24" stroke="#d8d0c0" stroke-width=".4"/><circle cx="168" cy="186" r="1.4" fill="#e63946"/></g>
    <path d="M240 196h80v4h-80z" fill="#6a4a2a"/>${[246, 266, 286, 306].map(x => `<path d="M${x} 200v18" stroke="#4a3a22" stroke-width="3"/>`).join('')}
    <path d="M300 230V206Q340 198 390 200V230z" fill="#1c2a1e"/>
    <g transform="translate(350 206)"><path d="M-10 0h20l-3 -8h-14z" fill="#2a2a30"/><path d="M-8 -8h16" stroke="#555" stroke-width="1"/><path d="M-6 0l-3 10M6 0l3 10" stroke="#2a2a30" stroke-width="1.6"/><ellipse cx="0" cy="-10" rx="16" ry="10" fill="url(#paFire)" class="ft-glow"/>${[0, 1, 2].map(i => `<circle cx="${-3 + i * 3}" cy="-14" r="${2 + i}" fill="#c8c0d0" opacity=".25" class="ch-smoke" style="animation-delay:-${i * 1.2}s"/>`).join('')}<path d="M-5 -9h3M0 -9h3M5 -9h2" stroke="#e8703a" stroke-width="1.6"/></g>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Fête des pères', t: d => d ? 'Bonne fête papa' : 'Fête des pères',
    lines: ['Pense à l\'appeler entre deux séries.', 'Le premier à t\'avoir appris à porter lourd (tes cartables).', 'Un barbecue, d\'accord. Mais après la séance.', 'Merci pour tout, papa.'],
    btn: '🏆 Remettre le trophée', done: '🏆 Trophée remis ! Pense à l\'appeler.', toast: 'Trophée remis 🏆',
    art: () => ftArt(`<g class="fa-tr"><g transform="translate(41 4) scale(2.5)">${paTrophy}</g></g><path d="M38 70l-10 30 8 -4 5 8 6 -28zM112 70l10 30-8 -4-5 8-6 -28z" fill="#2a5ac0"/>${ftSparks([[22, 20], [130, 16], [138, 50], [12, 50]], '#fff6c8')}`, paDef),
  },
  item: { id: 'trophee', name: 'Trophée du meilleur papa', src: 'La fête des pères (la semaine avant)', d: 'Une coupe dorée et son étoile.', svg: `<svg viewBox="0 0 40 40"><defs>${paDef}</defs>${paTrophy}</svg>` },
  fx: ['🏆', '👔', '⭐', '🎣', '🏆', '✨'], notes: [523, 659, 784, 1047], amb: 'Lucioles, lac au coucher du soleil et barbecue', snd: ['fanfare de champion', 'des trophées'],
  css: `.ftc-papas .fa-tr{transform-box:fill-box;transform-origin:50% 100%;animation:ftBobY 2.6s ease-in-out infinite alternate}
.ftc-papas.go .fa-tr{animation:paUp 1.2s ease-out}
@keyframes paUp{40%{transform:translateY(-14px) rotate(-6deg);filter:drop-shadow(0 0 12px #ffe08a)}}`,
});
FT.papas.parts.dir = 'up';

/* ================= 12. Fête de la musique ================= */
const muGuitar = `<g transform="rotate(-35 20 22)"><path d="M18 2h4v20h-4z" fill="#6a4a2a"/><path d="M17 0h6v5h-6z" fill="#2a2030"/>${[1, 2.4, 3.8].map(y => `<circle cx="16" cy="${y}" r=".8" fill="#ddd"/><circle cx="24" cy="${y}" r=".8" fill="#ddd"/>`).join('')}
  <path d="M20 20c-6 0-9 3-9 7 0 2 1 3 1 4-1 2-2 3-2 5 0 4 5 5 10 5s10-1 10-5c0-2-1-3-2-5 0-1 1-2 1-4 0-4-3-7-9-7z" fill="#ff4f7b"/><path d="M14 30h12v2H14zM15 34h10v1.4H15z" fill="#2a2030"/><circle cx="20" cy="27" r="1.4" fill="#2a2030"/><path d="M19.4 4v32M20.6 4v32" stroke="#eee" stroke-width=".3"/></g>`;
ftDef('musique', {
  pal: { a: '#ff4fd8', a2: '#32e0ff', a3: '#a020c0', a4: '#1a0b3a', bg: '#05020e', ink: '#2a0630', card: 'rgba(20,8,36,.86)', card2: 'rgba(30,12,52,.92)', la: '#c020a8', ld: '#7a1a8a', lbg: '#fbf0ff', lcard: 'rgba(253,249,255,.94)' },
  top: ['rgba(70,10,90,.95)', 'rgba(8,4,18,.95)', 'rgba(10,70,100,.92)'], ttl: ['#ffe0fa', '#ff4fd8', '#32e0ff'], btn: ['#ffa8ec', '#ff4fd8', '#a020c0'], lab: '#ff8fe6',
  cardBg: ['rgba(50,14,80,.92)', 'rgba(8,4,20,.94)'],
  sky: 'radial-gradient(120% 40% at 50% 100%, rgba(255,79,216,.35), transparent 70%), linear-gradient(#05020e, #140830 45%, #2e0f50 80%, #5a1a6a 100%)',
  skyL: 'radial-gradient(120% 40% at 50% 100%, rgba(255,120,220,.25), transparent 70%), linear-gradient(#f6eaff, #e6fbff)', stars: 30,
  skyx: () => '<i class="mz-beam"></i><i class="mz-beam b2"></i><i class="mz-beam b3"></i>',
  parts: { n: 14, t: [10, 18], spin: false, dir: 'up', items: [ftNote('#ff4fd8'), ftNote('#32e0ff', 14), ftNote('#ffe14f', 15), ftNote('#7fe0a0', 13)] },
  gar: { line: '#3a2a5a', items: [ftNote('#ff4fd8', 13), ftNote('#32e0ff', 12), ftNote('#ffe14f', 13)], bulbs: ['#ff4fd8', '#32e0ff', '#ffe14f', '#7fe0a0'] },
  icon: ftNote('#ff4fd8', 18), corner: ftNote('#32e0ff', 20),
  scene: () => {
    let sky = '', x = 0, i = 0;
    while (x < 390) { const w = 20 + (i * 17) % 18, h = 40 + (i * 31) % 50; sky += `<path d="M${x} 170v-${h}h${w}v${h}z" fill="#1a0b36"/>`; for (let k = 0; k < 3; k++) sky += `<rect x="${x + 4 + (k % 2) * (w - 12)}" y="${170 - h + 8 + k * 12}" width="4" height="4" fill="${['#ff4fd8', '#32e0ff', '#ffe14f'][(i + k) % 3]}" opacity=".7" class="ft-win" style="animation-delay:-${i + k}s"/>`; x += w + 2; i++; }
    const crowd = Array.from({ length: 30 }, (_, k) => { const cx = 6 + k * 13, cy = 214 + (k % 3) * 3; return `<g class="mz-cr" style="animation-delay:-${(k * .17).toFixed(2)}s"><circle cx="${cx}" cy="${cy - 10}" r="4.4" fill="#0a0418"/><path d="M${cx - 6} 230v-12a6 6 0 0 1 12 0v12z" fill="#0a0418"/>${k % 3 === 0 ? `<path d="M${cx + 4} ${cy - 6}l5 -14" stroke="#0a0418" stroke-width="2.6" stroke-linecap="round"/>` : ''}</g>`; }).join('');
    return `${sky}<path d="M0 170H390V230H0z" fill="#10061e"/>
    <path d="M90 190V120h210v70z" fill="#160a28"/><path d="M86 120h218v-6H86z" fill="#3a2a5a"/><path d="M90 120v70M300 120v70" stroke="#3a2a5a" stroke-width="4"/>
    ${[0, 1, 2, 3].map(j => `<path d="M${120 + j * 50} 116L${100 + j * 50} 190H${150 + j * 50}z" fill="${['#ff4fd8', '#32e0ff', '#ffe14f', '#7fe0a0'][j]}" opacity=".16" class="mz-spot" style="animation-delay:-${j * .9}s;transform-origin:${120 + j * 50}px 116px"/>`).join('')}
    ${Array.from({ length: 16 }, (_, j) => `<rect x="${150 + j * 6}" y="128" width="4" height="22" fill="${j % 2 ? '#ff4fd8' : '#32e0ff'}" class="mz-eq" style="animation-delay:-${(j * .13).toFixed(2)}s"/>`).join('')}
    <path d="M100 190h190v-8H100z" fill="#2a1a40"/>
    <g fill="#05020c"><rect x="98" y="150" width="20" height="32" rx="2"/><rect x="272" y="150" width="20" height="32" rx="2"/></g>${[108, 282].map(cx => `<circle cx="${cx}" cy="160" r="5" fill="#2a1a40" class="mz-sp"/><circle cx="${cx}" cy="174" r="6" fill="#2a1a40" class="mz-sp"/>`).join('')}
    <g fill="#05020c"><circle cx="150" cy="160" r="4.4"/><path d="M145 182v-16h10v16z"/><path d="M150 168l12 6" stroke="#05020c" stroke-width="3"/><path d="M156 172l14 -4" stroke="#05020c" stroke-width="4"/>
      <circle cx="240" cy="160" r="4.4"/><path d="M234 182v-16h12v16z"/><ellipse cx="226" cy="178" rx="8" ry="4"/><ellipse cx="252" cy="176" rx="6" ry="3"/><path d="M196 182v-22M190 160h12" stroke="#05020c" stroke-width="1.6"/><circle cx="196" cy="156" r="4.4"/><path d="M191 182v-18h10v18z"/></g>
    ${crowd}`;
  },
  card: {
    k: d => d ? 'Ce soir' : '21 juin', t: 'Fête de la musique',
    lines: ['Ta playlist de séance mérite un concert.', 'Un bon tempo, ça marche aussi pour tes séries.', 'Ce soir, la ville chante. Toi, tu soulèves.', 'Monte le son, baisse la barre… non, monte la barre.'],
    btn: '🎶 Monter le son', done: '🎸 Le son est à fond ! Reviens demain.', toast: 'Le son est à fond 🎶', burstAt: 200,
    art: () => ftArt(`<rect x="22" y="26" width="106" height="66" rx="10" fill="#2a1a40" stroke="#ff4fd8" stroke-width="2"/><rect x="62" y="34" width="26" height="14" rx="2" fill="#10061e"/>
      ${Array.from({ length: 6 }, (_, j) => `<rect x="${64 + j * 4}" y="37" width="2.4" height="9" fill="${j % 2 ? '#32e0ff' : '#ff4fd8'}" class="mz-eq" style="animation-delay:-${j * .15}s"/>`).join('')}
      ${[44, 106].map(cx => `<circle cx="${cx}" cy="62" r="18" fill="#10061e"/><circle cx="${cx}" cy="62" r="12" fill="#3a2a5a" class="mz-sp"/><circle cx="${cx}" cy="62" r="4" fill="#ff4fd8"/>`).join('')}
      <path d="M50 26V14h50v12" stroke="#3a2a5a" stroke-width="3" fill="none"/><rect x="64" y="70" width="22" height="16" rx="3" fill="#10061e"/>${[0, 1, 2].map(j => `<circle cx="${69 + j * 6}" cy="78" r="2" fill="${['#ffe14f', '#32e0ff', '#ff4fd8'][j]}"/>`).join('')}`),
  },
  item: { id: 'guitare', name: 'Guitare électrique', src: 'La fête de la musique (du 19 au 22 juin)', d: 'Une guitare électrique rose prête pour le concert.', svg: ftItem(muGuitar) },
  fx: ['🎶', '🎸', '🎤', '🥁', '🎵', '✨'], notes: [523, 659, 784, 659, 880, 1047], amb: 'Notes qui montent, projecteurs et concert', snd: ['petite mélodie', 'des notes de musique'],
  css: `.mz-beam{position:absolute;bottom:-10%;left:20%;width:60px;height:120%;background:linear-gradient(0deg,rgba(255,79,216,.25),transparent 80%);transform-origin:50% 100%;animation:mzBeam 7s ease-in-out infinite alternate;filter:blur(4px)}
.mz-beam.b2{left:55%;background:linear-gradient(0deg,rgba(50,224,255,.22),transparent 80%);animation-duration:9s;animation-delay:-3s}.mz-beam.b3{left:80%;background:linear-gradient(0deg,rgba(255,225,79,.18),transparent 80%);animation-duration:8s;animation-delay:-5s}
@keyframes mzBeam{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}
:root[data-mode="light"] .mz-beam{opacity:.4}
.mz-eq{transform-box:fill-box;transform-origin:50% 100%;animation:mzEq .5s ease-in-out infinite alternate}
@keyframes mzEq{from{transform:scaleY(.25)}to{transform:scaleY(1)}}
.mz-sp{transform-box:fill-box;transform-origin:center;animation:ftPulse .45s ease-in-out infinite}
.fts .mz-spot{animation:mzSpot 4s ease-in-out infinite alternate}
@keyframes mzSpot{from{transform:rotate(-12deg);opacity:.1}to{transform:rotate(12deg);opacity:.25}}
.fts .mz-cr{animation:mzCr .5s ease-in-out infinite alternate}
@keyframes mzCr{to{transform:translateY(-3px)}}
.ftc-musique.go .mz-eq{animation-duration:.18s}.ftc-musique.go .mz-sp{animation-duration:.2s}`,
});

/* ================= 13. 14 juillet ================= */
const jlCoc = `<g><path d="M14 24l-5 15 5 -3 3 4 2 -14zM26 24l5 15-5 -3-3 4-2 -14z" fill="#e63946"/><path d="M16 24l-3 13 4 -2 2 3 1-12zM24 24l3 13-4 -2-2 3-1-12z" fill="#2f5bff" opacity=".9"/>
  <circle cx="20" cy="17" r="14" fill="#e63946"/><circle cx="20" cy="17" r="9.6" fill="#ffffff"/><circle cx="20" cy="17" r="5.4" fill="#2f5bff"/>
  ${Array.from({ length: 24 }, (_, i) => `<path d="M20 3.6v2" stroke="rgba(0,0,0,.18)" stroke-width=".6" transform="rotate(${i * 15} 20 17)"/>`).join('')}<path d="M11 10q3-4 7-5" stroke="#fff" stroke-width="1.4" opacity=".5" fill="none"/></g>`;
const jlBurst = (x, y, r, c, d) => `<g transform="translate(${x} ${y})"><g class="jl-b" style="animation-delay:-${d}s">${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${-r * .3}V${-r}" stroke="${c}" stroke-width="1.6" stroke-linecap="round" transform="rotate(${i * 30})"/>`).join('')}<circle r="1.6" fill="#fff"/></g></g>`;
ftDef('juillet', {
  pal: { a: '#4d7dff', a2: '#ff3b4e', a3: '#ffffff', a4: '#0d1a4a', bg: '#02040e', ink: '#ffffff', card: 'rgba(8,14,40,.88)', card2: 'rgba(14,22,60,.92)', la: '#1f4fd8', la2: '#c81d2c', ld: '#a01020', lbg: '#f4f6ff', lcard: 'rgba(252,252,255,.94)' },
  top: ['rgba(30,60,170,.95)', 'rgba(6,8,20,.95)', 'rgba(170,20,40,.92)'], ttl: ['#ffffff', '#9ab4ff', '#ff5a6a'], btn: ['#8aa8ff', '#4d7dff', '#1f4fd8'], lab: '#9ab4ff',
  cardBg: ['rgba(20,34,100,.92)', 'rgba(4,6,22,.94)'],
  sky: 'radial-gradient(60% 30% at 30% 20%, rgba(80,120,255,.18), transparent 70%), radial-gradient(60% 30% at 75% 30%, rgba(255,60,80,.15), transparent 70%), linear-gradient(#02040e, #0a1440 45%, #14246a 80%, #2a2a6a 100%)',
  skyL: 'linear-gradient(#e8eeff, #ffeef0)', stars: 40,
  skyx: () => [[18, 18, '#4d7dff', 0], [70, 12, '#ff3b4e', 1.4], [46, 30, '#ffffff', 2.6], [84, 34, '#4d7dff', 3.4]].map(([l, t, c, d]) => `<i class="jl-fw" style="left:${l}%;top:${t}%;--c:${c};animation-delay:-${d}s"></i>`).join(''),
  parts: { n: 14, t: [10, 18], items: [ftConf('#2f5bff'), ftConf('#ffffff'), ftConf('#e63946'), ftStarS('#ffffff', 9)] },
  gar: { line: '#c9d4ff', items: [ftPennant('#2f5bff', '#1a3aa0'), ftPennant('#ffffff', '#c9d4ff'), ftPennant('#e63946', '#8a1a24')] },
  icon: `<svg viewBox="0 0 40 40">${jlCoc}</svg>`, corner: `<svg viewBox="0 0 40 40" width="28" height="28">${jlCoc}</svg>`,
  scene: () => `<defs>${ftGrad('jlTw', [[0, '#ffd27a'], [.6, '#c9822a'], [1, '#8a4a1a']])}${ftRad('jlTg', '#ffc86a', .3)}</defs>${jlBurst(70, 60, 26, '#4d7dff', 0)}${jlBurst(180, 40, 30, '#ffffff', 1.2)}${jlBurst(110, 90, 18, '#ff3b4e', 2)}${jlBurst(320, 70, 24, '#ff3b4e', .6)}${jlBurst(250, 100, 16, '#4d7dff', 2.6)}
    <g transform="translate(290 196)"><ellipse cy="-50" rx="46" ry="70" fill="url(#jlTg)"/><path d="M-26 0C-12 -20 -8 -50 -4 -100h8C8 -50 12 -20 26 0h-10C10 -10 4 -18 0 -18S-10 -10 -16 0z" fill="url(#jlTw)"/><path d="M-18 -30h36M-10 -62h20" stroke="#e0a64a" stroke-width="3"/><path d="M0 -100v-12" stroke="#e0a64a" stroke-width="1.6"/><circle cy="-113" r="2" fill="#fff6c0" class="ft-tw"/>
      ${ftSparks(Array.from({ length: 16 }, (_, i) => [((i * 7) % 13 - 6) * (1 - (i * 6) / 100), -8 - i * 6, .9]), '#fff6c0')}</g>
    <path d="M0 196H390V230H0z" fill="#0a1236"/>
    ${[200, 208, 218].map((y, i) => `<path d="M${40 + i * 20} ${y}h${60}M${230 + i * 10} ${y + 2}h50" stroke="${['#4d7dff', '#ffffff', '#ff3b4e'][i]}" stroke-opacity=".3" stroke-width="1.4" class="ft-tw" style="animation-delay:-${i * .5}s"/>`).join('')}
    <path d="M0 196q40 -26 80 0q40 -26 80 0" stroke="#2a2a4a" stroke-width="5" fill="none"/><path d="M0 192h160" stroke="#2a2a4a" stroke-width="4"/>
    <path d="M0 230V170h20v-10h26v16h20v-20h30v24h24v-12h22v22h20V230z" fill="#101a44"/>${[[8, 176], [28, 168], [52, 180], [74, 164], [104, 174], [130, 184], [150, 178]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="4" height="5" fill="#ffd98a" class="ft-win" style="animation-delay:-${i}s"/>`).join('')}`,
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Fête nationale', t: '14 juillet',
    lines: ['Liberté, égalité… et séance de jambes.', 'Le défilé, c\'est toi à la salle ce matin.', 'Ce soir, feu d\'artifice. Ce matin, feu dans les cuisses.', 'Bonne fête nationale !'],
    btn: '🎆 Lancer le feu d\'artifice', done: '🎆 Quel bouquet ! Reviens demain.', toast: 'Quel bouquet 🎆', wait: 2200,
    art: () => ftArt(`<g class="fa-coc"><g transform="translate(39 -2) scale(1.8)">${jlCoc}</g></g>${jlBurst(22, 26, 14, '#4d7dff', 0)}${jlBurst(130, 22, 12, '#ff3b4e', 1)}${jlBurst(132, 78, 10, '#ffffff', 2)}`),
    fx: () => { if (typeof fireworks === 'function') setTimeout(() => { scrollTo(0, 0); fireworks(14000, ['#2f6bff', '#ffffff', '#ff3045'], 'juillet'); }, 2300); },
  },
  item: { id: 'cocarde', name: 'Cocarde tricolore', src: 'Le 14 juillet (du 10 au 15 juillet)', d: 'Une cocarde bleu blanc rouge et ses rubans.', svg: ftItem(jlCoc) },
  fx: ['🎆', '🇫🇷', '🎇', '✨', '🎆', '⭐'], notes: [523, 659, 784, 1047, 1319], amb: 'Feux d\'artifice, tour Eiffel qui scintille et fanions', snd: ['fanfare', 'des feux d\'artifice'],
  css: `.jl-fw{position:absolute;width:4px;height:4px;border-radius:50%;color:var(--c);animation:jlFw 4.4s ease-out infinite}
@keyframes jlFw{0%,40%{box-shadow:0 0 0 0 currentColor;opacity:0;transform:scale(.2)}45%{opacity:1}100%{opacity:0;transform:scale(1);box-shadow:30px 0 0 0 currentColor,-30px 0 0 0 currentColor,0 30px 0 0 currentColor,0 -30px 0 0 currentColor,21px 21px 0 0 currentColor,-21px 21px 0 0 currentColor,21px -21px 0 0 currentColor,-21px -21px 0 0 currentColor}}
:root[data-mode="light"] .jl-fw{display:none}
.jl-b{transform-box:fill-box;transform-origin:center;animation:jlB 3.2s ease-out infinite}
@keyframes jlB{0%,30%{transform:scale(.1);opacity:0}38%{opacity:1}100%{transform:scale(1.2);opacity:0}}
.ftc-juillet .fa-coc{transform-box:fill-box;transform-origin:50% 40%;animation:ftBobY 2.6s ease-in-out infinite alternate}
.ftc-juillet.go .fa-coc{animation:jlSpin 1.2s ease-in-out}
@keyframes jlSpin{to{transform:rotate(360deg)}}`,
});

/* ================= 14. 15 août (été) ================= */
const etGlass = `<g><path d="M3 16h34" stroke="#2a2030" stroke-width="2.4"/><path d="M4 16c0 8 3 12 8 12s7-4 7-10l1-2 1 2c0 6 2 10 7 10s8-4 8-12" fill="url(#etL)" stroke="#2a2030" stroke-width="2"/>
  <path d="M7 19l3 5M25 19l3 5" stroke="#fff" stroke-width="1.6" opacity=".7" stroke-linecap="round"/><path d="M3 16L0 12M37 16l3 -4" stroke="#2a2030" stroke-width="2" stroke-linecap="round"/></g>`;
const etDef = ftGrad('etL', [[0, '#ff6a5a'], [.5, '#ffb03b'], [1, '#23b5d3']]);
ftDef('ete', {
  pal: { a: '#ffb03b', a2: '#23b5d3', a3: '#e0702a', a4: '#0a3a4a', bg: '#080a14', ink: '#3a1a00', card: 'rgba(26,18,30,.86)', card2: 'rgba(40,28,44,.92)', la: '#d9801a', la2: '#0a7a96', ld: '#9a5a10', lbg: '#fffaf0', lcard: 'rgba(255,253,248,.94)' },
  top: ['rgba(120,50,60,.95)', 'rgba(14,10,20,.95)', 'rgba(10,90,110,.92)'], ttl: ['#fff4d6', '#ffb03b', '#ff6a5a'], btn: ['#ffd590', '#ffb03b', '#e0702a'], lab: '#ffc46a',
  cardBg: ['rgba(80,36,60,.92)', 'rgba(14,10,22,.94)'],
  sky: 'linear-gradient(#140c30, #4a1e5a 35%, #c0405a 65%, #ff9a5a 85%, #ffd08a 100%)',
  skyL: 'linear-gradient(#bfeaff, #fff3d6)', stars: 14,
  skyx: () => '<div class="et-sun"></div>',
  parts: { n: 10, t: [12, 20], spin: false, dir: 'up', items: [ftDot('#fff3d0', 5), ftDot('#ffe0a0', 4), ftStarS('#fff6d0', 8)] },
  gar: { line: '#e8d8c0', items: [ftPennant('#ff6a5a', '#fff'), ftPennant('#23b5d3', '#fff'), ftPennant('#ffb03b', '#fff'), '<svg viewBox="-8 -8 16 16" width="13" height="13"><path d="M0-7l2 5 5 .5-4 3.4 1.4 5L0 4.1l-4.4 2.8 1.4-5-4-3.4 5-.5z" fill="#ff8a5c"/></svg>'] },
  icon: `<svg viewBox="0 0 40 32"><defs>${etDef}</defs>${etGlass}</svg>`, corner: '<svg viewBox="-8 -8 16 16" width="22" height="22"><path d="M0-7l2 5 5 .5-4 3.4 1.4 5L0 4.1l-4.4 2.8 1.4-5-4-3.4 5-.5z" fill="#ff8a5c"/></svg>',
  scene: () => `<defs>${ftRad('etSun', '#ffd08a', .8)}${ftGrad('etSea', [[0, '#2a6a9a'], [1, '#0a2a4a']])}</defs>
    <ellipse cx="195" cy="166" rx="110" ry="50" fill="url(#etSun)"/><circle cx="195" cy="168" r="26" fill="#ffd590"/>
    <path d="M0 166H390V230H0z" fill="url(#etSea)"/>
    ${[170, 176, 184, 194, 204].map((y, i) => `<path d="M${180 - i * 8} ${y}h${30 + i * 16}" stroke="#ffd590" stroke-opacity="${.7 - i * .12}" stroke-width="1.6" class="ft-tw" style="animation-delay:-${i * .4}s"/>`).join('')}
    <g class="ft-bob"><path d="M300 172h34l-5 6h-24z" fill="#f4efe6"/><path d="M316 171v-30l-14 28z" fill="#fff"/><path d="M319 171v-26l12 24z" fill="#ff6a5a"/></g>
    ${[[60, 120], [84, 110], [250, 100]].map(([x, y], i) => `<path d="M${x} ${y}q5 -5 10 0q5 -5 10 0" stroke="#2a1a30" stroke-width="1.6" fill="none" class="ft-dr" style="animation-duration:${55 + i * 12}s;animation-delay:-${i * 18}s"/>`).join('')}
    <path d="M0 204Q100 194 200 202T390 198V230H0z" fill="#e8c890"/><path d="M0 214Q100 206 200 212T390 210V230H0z" fill="#d8b070"/>
    ${[0, 1].map(i => `<path d="M${i * 200 - 10} 204q20 -4 40 0t40 0t40 0t40 0t40 0" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none" class="po-wave"/>`).join('')}
    ${gaPalm(36, 216, 1.8, '#2e7a44', '#6a4a2a')}
    <g transform="translate(250 216)"><path d="M0 0v-40" stroke="#5a4a3a" stroke-width="1.6"/><path d="M-26 -38q26 -16 52 0z" fill="#ff6a5a"/><path d="M-13 -44q13 -10 13 6M13 -44q-13 -10 -13 6" fill="#fff"/><path d="M-26 -38q26 -16 52 0" stroke="#c8402a" stroke-width="1" fill="none"/>
      <path d="M-30 4l8 -10h34l-8 10z" fill="#23b5d3"/><path d="M-26 -1h34" stroke="#fff" stroke-width="2"/></g>
    <g transform="translate(160 214)"><circle r="7" fill="#fff"/><path d="M-7 0a7 7 0 0 0 7 7V-7a7 7 0 0 0-7 7z" fill="#ff6a5a"/><path d="M0 -7a7 7 0 0 1 7 7H0z" fill="#23b5d3"/></g>
    <g transform="translate(330 220)"><path d="M-14 0v-10h6v-4h4v4h8v-4h4v4h6V0z" fill="#e0b070"/><path d="M-4 -14v-6h8v6z" fill="#d8a060"/><path d="M0 -20v-8" stroke="#5a3a22" stroke-width=".8"/><path d="M0 -28l6 2-6 2z" fill="#ff6a5a"/></g>
    <g transform="translate(110 222)"><ellipse rx="6" ry="4" fill="#e8503a"/><path d="M-6 -2l-4 -3M6 -2l4 -3M-4 2l-4 3M4 2l4 3" stroke="#e8503a" stroke-width="1.2"/><circle cx="-2" cy="-4" r="1" fill="#2a1a1a"/><circle cx="2" cy="-4" r="1" fill="#2a1a1a"/></g>`,
  card: {
    k: d => d ? 'Aujourd\'hui' : 'Plein été', t: d => d ? '15 août' : 'Été',
    lines: ['Hydrate-toi : l\'eau, c\'est ton meilleur complément.', 'Séance tôt le matin, plage l\'après-midi.', 'Le corps d\'été, c\'est celui qui va à la plage.', '15 août, jour férié : la salle est peut-être fermée, la plage non.'],
    btn: '🕶️ Chausser les lunettes', done: '😎 Lunettes au top ! Reviens demain.', toast: 'Lunettes au top 😎',
    art: () => ftArt(`<circle cx="75" cy="58" r="52" fill="url(#etSunC)"/><g class="fa-rays"><g transform="translate(75 58)">${Array.from({ length: 12 }, (_, i) => `<path d="M-4 -36L0 -48 4 -36z" fill="${i % 2 ? '#ffb03b' : '#ffd590'}" transform="rotate(${i * 30})"/>`).join('')}</g></g>
      <circle cx="75" cy="58" r="31" fill="url(#etSunF)"/><circle cx="56" cy="66" r="5" fill="#ff7a5a" opacity=".45"/><circle cx="94" cy="66" r="5" fill="#ff7a5a" opacity=".45"/><path d="M63 72q12 10 24 0" stroke="#8a3a10" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <g class="fa-eyes"><circle cx="64" cy="54" r="2.6" fill="#5a2a10"/><circle cx="86" cy="54" r="2.6" fill="#5a2a10"/></g>
      <g class="fa-gl"><g transform="translate(43 18) scale(1.6)">${etGlass}</g></g><path class="fa-glint" d="M50 56l5 -5M53 60l3 -3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`, etDef + ftRad('etSunC', '#ffd08a', .55) + `<radialGradient id="etSunF" cx=".4" cy=".35"><stop offset="0" stop-color="#fff2b0"/><stop offset=".6" stop-color="#ffc84a"/><stop offset="1" stop-color="#ff9a2a"/></radialGradient>`),
  },
  item2: { id: 'crabe', slot: 'compagnon', at: 3, name: 'Petit crabe', d: 'Il traverse la barre du bas en marchant de côté, claque des pinces, s\'enfouit dans le sable, fait des bulles, danse et regarde partout avec ses yeux sur tiges. Touche-le !' },
  item: { id: 'lunettes', name: 'Lunettes de soleil', src: 'Le 15 août (du 8 au 16 août : 1er jour = le cadre, 3e = le crabe)', d: 'Des lunettes de soleil aux verres couleur coucher de soleil.', svg: `<svg viewBox="0 0 40 40"><defs>${etDef}</defs><g transform="translate(0 4)">${etGlass}</g></svg>` },
  fx: ['☀️', '🕶️', '🌊', '🍦', '🏖️', '✨'], notes: [659, 784, 988, 1175], amb: 'Coucher de soleil, mouettes et vagues', snd: ['petit air d\'été', 'des soleils'],
  css: `.et-sun{position:absolute;left:50%;bottom:-10%;width:520px;height:340px;margin-left:-260px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,220,150,.45),rgba(255,140,80,.18) 55%,rgba(255,140,60,0));animation:tsHalo 4s ease-in-out infinite alternate}
:root[data-mode="light"] .et-sun{opacity:.5}
.ftc-ete .fa-glint{opacity:0}
.ftc-ete .fa-rays{transform-box:fill-box;transform-origin:center;animation:ftSpin 24s linear infinite}
.ftc-ete .fa-gl{animation:etGl 3.2s ease-in-out infinite alternate}
@keyframes etGl{from{transform:translateY(0)}to{transform:translateY(-3px)}}
.ftc-ete.go .fa-gl{animation:etDown .8s cubic-bezier(.3,1.5,.5,1)}
@keyframes etDown{from{transform:translateY(-40px)}}
.ftc-ete.go .fa-glint{animation:etGlint .6s .8s ease-out}
@keyframes etGlint{50%{opacity:1}}`,
});

ftInstall();
