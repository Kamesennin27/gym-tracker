/* ==========================================================================
   Inventaire : objets de décoration uniques, débloqués pendant les fêtes,
   qu'on peut porter quand on veut (tous thèmes, toute l'année).
   - « tete » : se pose sur le logo en haut de l'écran ;
   - « carte » : trône sur la carte du jour ;
   - « compagnon » : passe de temps en temps en bas de l'écran.
   Stockage : state.settings.inv = { id: date }, state.settings.deco = { slot: id }.
   ========================================================================== */
const INV_SLOTS = { tete: 'Logo', carte: 'Carte du jour', compagnon: 'Compagnon', profil: 'Profil · vu par tes amis' };
const INV_SRC = { noel: 'Cadeaux du père Noël, le 25 décembre', halloween: '« Un bonbon ou un sort ? » le soir du 31 octobre', nouvelan: 'Le 1er janvier, en ouvrant l\'app' };
const ivFur = (pts, r) => pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${(r * (i % 2 ? .86 : 1)).toFixed(2)}"/>`).join('');
/* cadres de profil : dessinés autour d'un avatar de 100 × 100 (centre 50, 50) */
const ivRing = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return f(50 + Math.cos(a) * r, 50 + Math.sin(a) * r, a * 180 / Math.PI + 90, i); }).join('');
const INV_FRAMES = {
  houx: `<svg viewBox="-14 -14 128 128"><circle cx="50" cy="50" r="53" fill="none" stroke="#14532d" stroke-width="6"/>
    ${ivRing(14, 54, (x, y, a, i) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a + (i % 2 ? 62 : -62)).toFixed(0)})" d="M0-10c3 2 2 4 5 5-2 1-1 3-3 4 2 1 1 3 3 4-3 1-4 3-5 5-1-2-2-4-5-5 2-1 1-3 3-4-2-1-1-3-3-4 3-1 4-3 5-5z" fill="${i % 3 ? '#1f7a3f' : '#2ea558'}" stroke="#0d3b20" stroke-width=".6"/>`)}
    ${ivRing(5, 55, (x, y) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle cx="-2.4" cy="1" r="3.2" fill="#d61f2c"/><circle cx="2.4" cy="1.4" r="3" fill="#e63946"/><circle cx="0" cy="-2.6" r="3" fill="#c1121f"/><circle cx="-.8" cy="-3.4" r=".9" fill="#fff" opacity=".7"/></g>`)}
    <g transform="translate(50 104)"><path d="M0 0c-6-7-16-8-15-2 1 5 9 4 15 2zM0 0c6-7 16-8 15-2-1 5-9 4-15 2z" fill="#d61f2c" stroke="#8e0f19"/><path d="M-1 1l-5 9M1 1l5 9" stroke="#d61f2c" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="#ff4d5a"/></g></svg>`,
  toile: `<svg viewBox="-14 -14 128 128"><circle cx="50" cy="50" r="53" fill="none" stroke="#2a0f3d" stroke-width="6"/><circle cx="50" cy="50" r="53" fill="none" stroke="#ff7a1a" stroke-width="1.4" stroke-dasharray="3 5" opacity=".8"/>
    <g stroke="#ece4ff" stroke-width=".9" fill="none" opacity=".85"><path d="M-8 -8L22 18M-8 -8L36 4M-8 -8L6 34"/><path d="M8 6q5-2 8 2M2 14q7-3 11 3M-2 22q9-4 14 3"/><path d="M14 -1q4 4 2 9M24 0q2 6-3 11"/></g>
    <g transform="translate(18 14)"><path d="M0 0v10" stroke="#ece4ff" stroke-width=".7"/><ellipse cy="13" rx="3.4" ry="4" fill="#12091a"/><path d="M-3 11l-4-2M-3 13l-5 0M-3 15l-4 2M3 11l4-2M3 13l5 0M3 15l4 2" stroke="#12091a" stroke-width="1"/><circle cx="-1.2" cy="12" r=".7" fill="#ff3b3b"/><circle cx="1.2" cy="12" r=".7" fill="#ff3b3b"/></g>
    <g transform="translate(92 8) rotate(15)"><path d="M0 0c-4-4-11-4-14-1 3 0 4 2 4 4 2-2 5-1 6 1 1-2 3-3 4-4zM0 0c4-4 11-4 14-1-3 0-4 2-4 4-2-2-5-1-6 1-1-2-3-3-4-4z" fill="#160a22" stroke="#7d5aa6" stroke-width=".5"/><circle cx="-1.4" cy="-.6" r=".6" fill="#ff3b3b"/><circle cx="1.4" cy="-.6" r=".6" fill="#ff3b3b"/></g>
    <g transform="translate(90 92)"><ellipse cx="-4" cy="0" rx="6" ry="8" fill="#b8460f"/><ellipse cx="4" cy="0" rx="6" ry="8" fill="#b8460f"/><ellipse rx="6" ry="8.6" fill="#e8641a"/><path d="M0-8c0-3 1-4 3-4" stroke="#2f4f1f" stroke-width="2" fill="none"/><path d="M-5-1l3-2 .5 3zM5-1l-3-2-.5 3zM-5 3c2 4 8 4 10 0l-2 1-1 2-1.5-1.4L0 5l-1.2-1.4L-2.6 5l-1-1.4z" fill="#ffcf4a"/></g></svg>`,
  dore: `<svg viewBox="-14 -14 128 128"><defs><linearGradient id="ivFd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".35" stop-color="#f5c451"/><stop offset=".65" stop-color="#b8860b"/><stop offset="1" stop-color="#ffe58a"/></linearGradient></defs>
    <circle cx="50" cy="50" r="54" fill="none" stroke="url(#ivFd)" stroke-width="5"/><circle cx="50" cy="50" r="59" fill="none" stroke="#f5c451" stroke-width="1" opacity=".7"/>
    ${ivRing(8, 59, (x, y, a, i) => `<path class="iv-tw" style="animation-delay:-${(i * .35).toFixed(2)}s" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${i % 2 ? .6 : 1})" d="M0-7l1.6 5.4L7 0l-5.4 1.6L0 7l-1.6-5.4L-7 0l5.4-1.6z" fill="#fff4b8"/>`)}
    <g transform="translate(50 -4)"><path d="M-12 6l-2-11 7 5 7-9 7 9 7-5-2 11z" fill="url(#ivFd)" stroke="#8a5e05" stroke-width=".8"/><circle cx="0" cy="2.4" r="1.8" fill="#e63946"/></g></svg>`,
};
const INV_SVG = {
  bonnet: `<svg viewBox="0 0 50 42"><defs><linearGradient id="ivH" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="#ff5a66"/><stop offset=".55" stop-color="#d61f2c"/><stop offset="1" stop-color="#8e0f19"/></linearGradient>
    <radialGradient id="ivFur" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#eef3fa"/><stop offset="1" stop-color="#c9d4e3"/></radialGradient></defs>
    <path d="M5 32C6 20 11 10 21 6c8-3 16-1 19 6 2 5 2 10 1 14-2-4-5-7-9-7 2 4 3 9 3 13z" fill="url(#ivH)"/>
    <path d="M32 19c4-1 7 2 9 7" stroke="#6e0a13" stroke-width="1.3" fill="none" opacity=".55"/><path d="M10 27c1-8 5-15 12-18" stroke="#ff9aa3" stroke-width="1.8" fill="none" opacity=".5" stroke-linecap="round"/>
    <g fill="url(#ivFur)"><rect x="2" y="29" width="37" height="9.6" rx="4.8"/>${ivFur([[5, 30], [9.5, 29.2], [14, 29.6], [18.5, 29], [23, 29.6], [27.5, 29.2], [32, 29.6], [36, 30.2]], 2.6)}${ivFur([[5, 37.6], [10, 38.4], [15, 37.8], [20, 38.4], [25, 37.8], [30, 38.4], [35, 37.6]], 2.2)}</g>
    <g fill="url(#ivFur)"><circle cx="41.4" cy="28" r="4.8"/>${ivFur([[38.6, 25.4], [44.2, 25.8], [45, 30], [41.6, 32.6], [37.8, 30.4]], 2.5)}</g></svg>`,
  couronne: `<svg viewBox="0 0 48 34"><defs><linearGradient id="ivC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".45" stop-color="#f5c451"/><stop offset="1" stop-color="#a87406"/></linearGradient>
    <linearGradient id="ivCb" x1="0" x2="1"><stop offset="0" stop-color="#8a5e05"/><stop offset=".3" stop-color="#ffe58a"/><stop offset=".6" stop-color="#e0a92a"/><stop offset="1" stop-color="#7a5204"/></linearGradient>
    <radialGradient id="ivPe" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e8dcc0"/></radialGradient></defs>
    <path d="M8 26c4-6 28-6 32 0v2H8z" fill="#7a1022"/>
    <path d="M6 28L3 11l9 8 2.4-11 5 9.6L24 4l4.6 13.6 5-9.6L36 19l9-8-3 17z" fill="url(#ivC)" stroke="#8a5e05" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M24 9l2.4 6.4L24 22l-2.4-6.6z" fill="#e63946" stroke="#7a0c15" stroke-width=".5"/><path d="M23.4 11l.8 2.6" stroke="#fff" stroke-width=".7" opacity=".7"/>
    <g fill="url(#ivPe)"><circle cx="3" cy="11" r="2.2"/><circle cx="14.4" cy="8" r="2"/><circle cx="24" cy="3.4" r="2.4"/><circle cx="33.6" cy="8" r="2"/><circle cx="45" cy="11" r="2.2"/></g>
    <rect x="4.6" y="25.6" width="38.8" height="7" rx="2" fill="url(#ivCb)" stroke="#8a5e05" stroke-width=".8"/>
    <ellipse cx="13" cy="29.1" rx="2.2" ry="1.8" fill="#3b82f6"/><path d="M24 26.8l2.4 2.3-2.4 2.3-2.4-2.3z" fill="#22c55e"/><ellipse cx="35" cy="29.1" rx="2.2" ry="1.8" fill="#e63946"/>
    <path d="M7 27.4h34" stroke="#fff8d0" stroke-width=".7" opacity=".7"/></svg>`,
  globe: `<svg viewBox="0 0 48 58"><defs><clipPath id="ivGc"><circle cx="24" cy="24" r="19"/></clipPath><radialGradient id="ivGg" cx=".32" cy=".28"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#dff1ff" stop-opacity=".12"/><stop offset="1" stop-color="#9fd0ff" stop-opacity=".4"/></radialGradient>
    <linearGradient id="ivGb" x1="0" x2="1"><stop offset="0" stop-color="#5a2a10"/><stop offset=".5" stop-color="#9a5326"/><stop offset="1" stop-color="#4a220c"/></linearGradient></defs>
    <g clip-path="url(#ivGc)"><rect width="48" height="48" fill="#17345a"/><path d="M4 33q20-9 40 0v12H4z" fill="#eef6ff"/>
    <path d="M15 33l5-14 5 14z" fill="#1f7a3f"/><path d="M16.4 28l3.6-6 3.6 6z" fill="#2a9a50"/><rect x="19" y="33" width="2" height="2.6" fill="#6b3a16"/><circle cx="20" cy="18.6" r="1.2" fill="#ffd23f"/>
    <g fill="#3a4256"><rect x="26" y="31" width="12" height="1.5" rx=".7"/><rect x="26.4" y="28.6" width="2.4" height="6.4" rx=".6"/><rect x="35.2" y="28.6" width="2.4" height="6.4" rx=".6"/></g>
    <g class="iv-sn" fill="#fff">${Array.from({ length: 14 }, (_, i) => `<circle cx="${(7 + (i * 37) % 34).toFixed(0)}" cy="${(6 + (i * 23) % 26).toFixed(0)}" r="${(i % 3 ? .8 : 1.1)}" style="animation-delay:-${(i * .37).toFixed(2)}s"/>`).join('')}</g></g>
    <circle cx="24" cy="24" r="19" fill="url(#ivGg)" stroke="#e9f6ff" stroke-opacity=".7" stroke-width="1.2"/><path d="M12 15a14 14 0 0 1 9-6" stroke="#fff" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/>
    <path d="M8 41h32l3 13H5z" fill="url(#ivGb)"/><rect x="6" y="40" width="36" height="3.4" rx="1.2" fill="#f5c451"/><text x="24" y="51" text-anchor="middle" font-size="5" font-weight="800" fill="#f5c451" font-family="Georgia,serif">GYM</text></svg>`,
  etoile: `<svg viewBox="0 0 48 62"><defs><radialGradient id="ivSg"><stop offset="0" stop-color="#fff3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient><linearGradient id="ivS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#d4a017"/></linearGradient>
    <linearGradient id="ivT" x1="0" x2="1"><stop offset="0" stop-color="#14532d"/><stop offset=".5" stop-color="#1f7a3f"/><stop offset="1" stop-color="#0f3d22"/></linearGradient></defs>
    <path d="M24 30L8 60h32z" fill="url(#ivT)"/><path d="M24 30l-9 17h18z" fill="#2a9a50" opacity=".55"/><path d="M12 54c8 3 16 3 25-2M16 45c6 2 12 2 17-1" stroke="#f5c451" stroke-width="1.1" fill="none"/>
    <circle cx="15" cy="56" r="1.5" fill="#e63946"/><circle cx="30" cy="51" r="1.4" fill="#3b82f6"/><circle cx="22" cy="44" r="1.3" fill="#e63946"/><rect x="21" y="26" width="6" height="6" fill="#b8860b"/>
    <circle cx="24" cy="18" r="19" fill="url(#ivSg)" class="iv-halo"/><path d="M24 1l5 10.6 11.6 1.4-8.5 8 2.2 11.4L24 26.8l-10.3 5.6 2.2-11.4-8.5-8 11.6-1.4z" fill="url(#ivS)" stroke="#b8860b" stroke-width="1" stroke-linejoin="round"/>
    <path d="M24 6l2.6 5.8M16.4 13.6h5.4" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".75"/></svg>`,
  renne: `<svg viewBox="0 0 76 60"><defs><linearGradient id="ivR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c08445"/><stop offset=".7" stop-color="#9a6130"/><stop offset="1" stop-color="#7d4a22"/></linearGradient>
    <radialGradient id="ivRh" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#d0975a"/><stop offset="1" stop-color="#9f6532"/></radialGradient><radialGradient id="ivRn" cx=".35" cy=".3"><stop offset="0" stop-color="#ff8a8a"/><stop offset=".5" stop-color="#ff2a3a"/><stop offset="1" stop-color="#c0101e"/></radialGradient></defs>
    <g class="lg b r"><path d="M53 38v15" stroke="#7d4a22" stroke-width="3.6" stroke-linecap="round"/><path d="M53 49v5" stroke="#e8c79a" stroke-width="3.2" stroke-linecap="round"/><path d="M51 56.6h4.4" stroke="#3a2412" stroke-width="2.8" stroke-linecap="round"/></g>
    <g class="lg a f"><path d="M31 38v15" stroke="#7d4a22" stroke-width="3.6" stroke-linecap="round"/><path d="M31 49v5" stroke="#e8c79a" stroke-width="3.2" stroke-linecap="round"/><path d="M29 56.6h4.4" stroke="#3a2412" stroke-width="2.8" stroke-linecap="round"/></g>
    <g class="tl"><circle cx="60.6" cy="27" r="3.2" fill="#fff8ec"/><circle cx="62.6" cy="25.4" r="2.2" fill="#fff8ec"/><circle cx="59" cy="25" r="1.8" fill="#f3e3cc"/></g>
    <ellipse cx="44" cy="32" rx="17.4" ry="10.6" fill="url(#ivR)"/><path d="M33 38c6 3.4 16 3.4 22 0" stroke="#e8c79a" stroke-width="3.4" stroke-linecap="round" fill="none" opacity=".75"/>
    <path d="M36 25c5-2 13-2 18 1" stroke="#d9a366" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"/>
    <g class="lg a r"><path d="M49 38v15" stroke="#9a6130" stroke-width="3.8" stroke-linecap="round"/><path d="M49 49v5" stroke="#f0d4ac" stroke-width="3.4" stroke-linecap="round"/><path d="M47 56.6h4.4" stroke="#3a2412" stroke-width="3" stroke-linecap="round"/></g>
    <g class="lg b f"><path d="M35 38v15" stroke="#9a6130" stroke-width="3.8" stroke-linecap="round"/><path d="M35 49v5" stroke="#f0d4ac" stroke-width="3.4" stroke-linecap="round"/><path d="M33 56.6h4.4" stroke="#3a2412" stroke-width="3" stroke-linecap="round"/></g>
    <path d="M33 29c-3-4-5-8-6-12l-7 3c1 5 4 9 8 12z" fill="#a86a34"/>
    <g fill="#fff8ec"><circle cx="30" cy="31" r="4"/><circle cx="27.4" cy="27.6" r="3.2"/><circle cx="31.6" cy="34.6" r="3"/><circle cx="33.6" cy="30" r="2.6"/></g>
    <g class="scarf"><path d="M33.6 25.6c3 3 4 8 3 13l-4.4-.6c.8-4 0-8-2.4-10.4z" fill="#d61f2c"/><path d="M34.6 31l3.4.4M34.4 35l3 .4" stroke="#fff" stroke-width="1.4"/></g>
    <path d="M22.4 22.6c3.6 3 8 4 12 3.4l-.6 3.4c-4.6.6-9.6-.8-13.4-4.2z" fill="#e63946"/><path d="M26 25l-.4 3M29.6 26.2l-.2 3" stroke="#fff" stroke-width="1.3"/>
    <g class="hd">
    <g stroke="#6b4423" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M19 7c-2-4-1-7 1-9M19.6 3.4l-3.4-1.6M19.4 1l2.6-2.4"/><path d="M23 7.4c1-4 4-6 7-6.4M26.4 2.6l.6-3.4M28.6 1.4l3 1"/></g>
    <path class="ear" d="M24.6 10.4c3-2.6 6.4-2.8 8.4-1.6-1.4 2.6-4.6 4.4-8 4.2z" fill="#a86a34"/><path d="M26 10.8c2-1.4 4-1.6 5.4-1-1 1.4-3 2.4-5.2 2.4z" fill="#f2a7b5"/>
    <circle cx="17" cy="14" r="9.4" fill="url(#ivRh)"/><ellipse cx="9.4" cy="18.6" rx="6" ry="4.6" fill="#ecc596"/>
    <g class="ey"><ellipse cx="15.4" cy="12.6" rx="2.5" ry="3" fill="#24140a"/><circle cx="14.6" cy="11.4" r="1" fill="#fff"/><circle cx="16.2" cy="14" r=".5" fill="#fff"/></g>
    <path d="M13 9.6c1-1 2.6-1.4 4-.8" stroke="#5a3418" stroke-width=".8" fill="none" stroke-linecap="round"/>
    <ellipse cx="13.4" cy="18" rx="2.4" ry="1.4" fill="#ff8fa3" opacity=".55"/>
    <path d="M7 21.4c1.4 1.2 3.2 1.2 4.4 0" stroke="#5a3418" stroke-width=".9" fill="none" stroke-linecap="round"/>
    <circle class="iv-nose" cx="4.4" cy="18.2" r="3.4" fill="url(#ivRn)"/><ellipse cx="3.4" cy="16.9" rx="1.2" ry=".8" fill="#fff" opacity=".8"/></g></svg>`,
  chat: `<svg viewBox="0 0 66 46"><defs><linearGradient id="ivCk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1842"/><stop offset=".55" stop-color="#160c24"/><stop offset="1" stop-color="#100818"/></linearGradient>
    <radialGradient id="ivCh" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#33204f"/><stop offset=".65" stop-color="#170d26"/><stop offset="1" stop-color="#100818"/></radialGradient>
    <radialGradient id="ivCe" cx=".4" cy=".35"><stop offset="0" stop-color="#d4ffd9"/><stop offset=".55" stop-color="#7dff9a"/><stop offset="1" stop-color="#2fbf5a"/></radialGradient></defs><g class="tl"><path d="M50 22c7-2 11-8 10-15-.4-3 2.6-3.6 3.4-.6 2 9-3 17-12 19z" fill="#12091a"/></g>
    <g class="lg b r"><path d="M45 29l1 8-1 7" stroke="#1d1128" stroke-width="3.6" fill="none" stroke-linecap="round"/></g><g class="lg a f"><path d="M20 30v14" stroke="#1d1128" stroke-width="3.6" stroke-linecap="round"/></g>
    <path d="M14 22c2-7 13-9 24-8 9 1 15 5 14 11-1 6-8 7-16 7H22c-5 0-9-4-8-10z" fill="url(#ivCk)"/><path d="M24 16.6c7-1.6 16-.6 22 3" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".25"/>
    <g class="lg a r kx"><path d="M41 29l2 8-1 7" stroke="#12091a" stroke-width="3.8" fill="none" stroke-linecap="round"/></g><g class="lg b f"><path d="M24 30v14" stroke="#12091a" stroke-width="3.8" stroke-linecap="round"/></g>
    <g transform="translate(-0.6 -1.4) rotate(0 15 16) scale(1)"><g class="hd"><g class="ear"><path d="M8 10.4L6.2 .6c-.2-1.4 1-2 2-1.2L14.4 6z" fill="#12091a"/><path d="M8.6 8.4L7.6 2.6l3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <g class="ear"><path d="M22 10.4l1.8-9.8c.2-1.4-1-2-2-1.2L15.6 6z" fill="#12091a"/><path d="M21.4 8.4l1-5.8-3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <circle cx="15" cy="16" r="10" fill="url(#ivCh)"/><path d="M8 10.6c1.8-2.6 4.6-3.8 7.4-3.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="8.4" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/><ellipse cx="21.6" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/>
    <g class="ey"><ellipse cx="11.2" cy="16" rx="2.6" ry="3" fill="url(#ivCe)"/><ellipse cx="18.8" cy="16" rx="2.6" ry="3" fill="url(#ivCe)"/><ellipse cx="11.4" cy="16.2" rx=".85" ry="2.4" fill="#0b0514"/><ellipse cx="18.6" cy="16.2" rx=".85" ry="2.4" fill="#0b0514"/>
    <circle cx="10.3" cy="14.6" r=".9" fill="#fff"/><circle cx="17.9" cy="14.6" r=".9" fill="#fff"/><circle cx="12.2" cy="17.7" r=".4" fill="#fff"/><circle cx="19.8" cy="17.7" r=".4" fill="#fff"/></g><path d="M14 19.4h2l-1 1.2z" fill="#ff8fb1" stroke="#ff8fb1" stroke-width=".4" stroke-linejoin="round"/><path d="M13 21.2q1 1.1 2 0q1 1.1 2 0" stroke="#ff8fb1" stroke-width=".7" fill="none" stroke-linecap="round"/>
    <path d="M6.6 19.6l-5.4-.6M6.6 21l-5 1.6M23.4 19.6l5.4-.6M23.4 21l5 1.6" stroke="#8a7aa8" stroke-width=".5" stroke-linecap="round"/>
    <path d="M10 25.2c2.6 2.4 7.4 2.4 10 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="15" cy="27.8" r="1.8" fill="#ffd23f"/><path d="M13.7 27.8h2.6" stroke="#b8860b" stroke-width=".5"/><circle cx="14.4" cy="27.2" r=".5" fill="#fff" opacity=".8"/></g></g></svg>`,
  chatAssis: `<svg viewBox="0 0 66 46"><g class="tl2"><path d="M40 43c8 0 16-1 18-5 1-3-1-5-3-4 0 3-5 5-15 5z" fill="#12091a"/></g>
    <ellipse cx="38" cy="35" rx="11" ry="9.6" fill="url(#ivCk)"/><path d="M26 44c-2-8-1-16 3-22l8 2c0 7 1 14 3 20z" fill="url(#ivCk)"/><path d="M31 27.6c4-1.6 9-1.2 12 1.4" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".25"/>
    <path d="M28 44V30M33 44V30" stroke="#1d1128" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="28.2" cy="44" rx="2.6" ry="1.5" fill="#1d1128"/><ellipse cx="33.2" cy="44" rx="2.6" ry="1.5" fill="#1d1128"/>
    <g transform="translate(15 -2) rotate(0 15 16) scale(1)"><g class="hd"><g class="ear"><path d="M8 10.4L6.2 .6c-.2-1.4 1-2 2-1.2L14.4 6z" fill="#12091a"/><path d="M8.6 8.4L7.6 2.6l3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <g class="ear"><path d="M22 10.4l1.8-9.8c.2-1.4-1-2-2-1.2L15.6 6z" fill="#12091a"/><path d="M21.4 8.4l1-5.8-3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <circle cx="15" cy="16" r="10" fill="url(#ivCh)"/><path d="M8 10.6c1.8-2.6 4.6-3.8 7.4-3.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="8.4" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/><ellipse cx="21.6" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/>
    <g class="ey"><ellipse cx="11.2" cy="16" rx="2.6" ry="3" fill="url(#ivCe)"/><ellipse cx="18.8" cy="16" rx="2.6" ry="3" fill="url(#ivCe)"/><ellipse cx="11.4" cy="16.2" rx=".85" ry="2.4" fill="#0b0514"/><ellipse cx="18.6" cy="16.2" rx=".85" ry="2.4" fill="#0b0514"/>
    <circle cx="10.3" cy="14.6" r=".9" fill="#fff"/><circle cx="17.9" cy="14.6" r=".9" fill="#fff"/><circle cx="12.2" cy="17.7" r=".4" fill="#fff"/><circle cx="19.8" cy="17.7" r=".4" fill="#fff"/></g><path d="M14 19.4h2l-1 1.2z" fill="#ff8fb1" stroke="#ff8fb1" stroke-width=".4" stroke-linejoin="round"/><path d="M13 21.2q1 1.1 2 0q1 1.1 2 0" stroke="#ff8fb1" stroke-width=".7" fill="none" stroke-linecap="round"/>
    <path d="M6.6 19.6l-5.4-.6M6.6 21l-5 1.6M23.4 19.6l5.4-.6M23.4 21l5 1.6" stroke="#8a7aa8" stroke-width=".5" stroke-linecap="round"/>
    <path d="M10 25.2c2.6 2.4 7.4 2.4 10 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="15" cy="27.8" r="1.8" fill="#ffd23f"/><path d="M13.7 27.8h2.6" stroke="#b8860b" stroke-width=".5"/><circle cx="14.4" cy="27.2" r=".5" fill="#fff" opacity=".8"/></g></g></svg>`,
  chatBoule: `<svg viewBox="0 0 66 46"><g class="bd">
    <path d="M22 45c-3-7 2-15 15-16.4 12-1.2 20 3 20.4 9.4.4 5.4-4 7.4-9 7.4z" fill="url(#ivCk)"/><path d="M32 30.4c6-1.2 13-.4 18 2.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".25"/>
    <g class="tl3"><path d="M55 40c2.4 4-2 6-9 5.6-8-.4-16-.4-21-1.2-2.6-.4-3.4-2.4-1.6-3.6" stroke="#1d1128" stroke-width="3.6" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="25.6" cy="43.6" rx="3.4" ry="1.8" fill="#1d1128"/></g>
    <g class="hb"><g transform="translate(7 17) rotate(-16 15 16) scale(0.92)"><g class="hd"><g class="ear"><path d="M8 10.4L6.2 .6c-.2-1.4 1-2 2-1.2L14.4 6z" fill="#12091a"/><path d="M8.6 8.4L7.6 2.6l3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <g class="ear"><path d="M22 10.4l1.8-9.8c.2-1.4-1-2-2-1.2L15.6 6z" fill="#12091a"/><path d="M21.4 8.4l1-5.8-3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <circle cx="15" cy="16" r="10" fill="url(#ivCh)"/><path d="M8 10.6c1.8-2.6 4.6-3.8 7.4-3.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="8.4" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/><ellipse cx="21.6" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/>
    <g class="ey" stroke="#7dff9a" stroke-width="1" fill="none" stroke-linecap="round"><path d="M8.8 16.2q2.4 2 4.8 0M16.4 16.2q2.4 2 4.8 0"/></g><path d="M14 19.4h2l-1 1.2z" fill="#ff8fb1" stroke="#ff8fb1" stroke-width=".4" stroke-linejoin="round"/><path d="M13 21.2q1 1.1 2 0q1 1.1 2 0" stroke="#ff8fb1" stroke-width=".7" fill="none" stroke-linecap="round"/>
    <path d="M6.6 19.6l-5.4-.6M6.6 21l-5 1.6M23.4 19.6l5.4-.6M23.4 21l5 1.6" stroke="#8a7aa8" stroke-width=".5" stroke-linecap="round"/>
    <path d="M10 25.2c2.6 2.4 7.4 2.4 10 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="15" cy="27.8" r="1.8" fill="#ffd23f"/><path d="M13.7 27.8h2.6" stroke="#b8860b" stroke-width=".5"/><circle cx="14.4" cy="27.2" r=".5" fill="#fff" opacity=".8"/></g></g></g></svg>`,
  chatEtire: `<svg viewBox="0 0 66 46"><g class="tl"><path d="M52 22c6-3 8-9 6-15-.6-2.6 2.4-3.4 3.4-.8 2.4 7.6-1.6 15-9 17z" fill="#12091a"/></g>
    <path d="M47 26v18M51 25l1 19" stroke="#1d1128" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M20 41c-3-4-1-9 6-12 7-3 13-7 19-9 5-1.6 9 1 8.4 5.6-.6 4.6-4.6 6.6-10 7.6-8 1.4-12 5-16 7.6-2.6 1.6-5.6 1.6-7.4.2z" fill="url(#ivCk)"/><path d="M30 26.6c5-2.6 10-5.2 15-6.4" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".25"/>
    <path d="M25 40L2 43.4M27 41.6L5 44.6" stroke="#12091a" stroke-width="3.6" stroke-linecap="round"/><path d="M49 26l.6 18" stroke="#12091a" stroke-width="3.8" stroke-linecap="round"/>
    <g transform="translate(-1.4 18.2) rotate(-8 15 16) scale(0.95)"><g class="hd"><g class="ear"><path d="M8 10.4L6.2 .6c-.2-1.4 1-2 2-1.2L14.4 6z" fill="#12091a"/><path d="M8.6 8.4L7.6 2.6l3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <g class="ear"><path d="M22 10.4l1.8-9.8c.2-1.4-1-2-2-1.2L15.6 6z" fill="#12091a"/><path d="M21.4 8.4l1-5.8-3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <circle cx="15" cy="16" r="10" fill="url(#ivCh)"/><path d="M8 10.6c1.8-2.6 4.6-3.8 7.4-3.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="8.4" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/><ellipse cx="21.6" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/>
    <g class="ey" stroke="#7dff9a" stroke-width="1" fill="none" stroke-linecap="round"><path d="M8.8 17q2.4-2.6 4.8 0M16.4 17q2.4-2.6 4.8 0"/></g><path d="M14 19.4h2l-1 1.2z" fill="#ff8fb1" stroke="#ff8fb1" stroke-width=".4" stroke-linejoin="round"/><ellipse class="mo" cx="15" cy="22.2" rx="1.4" ry="1.8" fill="#5a1030" stroke="#ff8fb1" stroke-width=".5"/>
    <path d="M6.6 19.6l-5.4-.6M6.6 21l-5 1.6M23.4 19.6l5.4-.6M23.4 21l5 1.6" stroke="#8a7aa8" stroke-width=".5" stroke-linecap="round"/>
    <path d="M10 25.2c2.6 2.4 7.4 2.4 10 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="15" cy="27.8" r="1.8" fill="#ffd23f"/><path d="M13.7 27.8h2.6" stroke="#b8860b" stroke-width=".5"/><circle cx="14.4" cy="27.2" r=".5" fill="#fff" opacity=".8"/></g></g></svg>`,
  chatToilette: `<svg viewBox="0 0 66 46"><g class="tl2"><path d="M40 43c8 0 16-1 18-5 1-3-1-5-3-4 0 3-5 5-15 5z" fill="#12091a"/></g>
    <ellipse cx="38" cy="35" rx="11" ry="9.6" fill="url(#ivCk)"/><path d="M26 44c-2-8-1-16 3-22l8 2c0 7 1 14 3 20z" fill="url(#ivCk)"/><path d="M31 27.6c4-1.6 9-1.2 12 1.4" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".25"/>
    <path d="M33 44V30" stroke="#1d1128" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="33.2" cy="44" rx="2.6" ry="1.5" fill="#1d1128"/>
    <g class="hg"><g transform="translate(15 -2) rotate(-14 15 16) scale(1)"><g class="hd"><g class="ear"><path d="M8 10.4L6.2 .6c-.2-1.4 1-2 2-1.2L14.4 6z" fill="#12091a"/><path d="M8.6 8.4L7.6 2.6l3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <g class="ear"><path d="M22 10.4l1.8-9.8c.2-1.4-1-2-2-1.2L15.6 6z" fill="#12091a"/><path d="M21.4 8.4l1-5.8-3.8 3.2z" fill="#ff8fb1" opacity=".75"/></g>
    <circle cx="15" cy="16" r="10" fill="url(#ivCh)"/><path d="M8 10.6c1.8-2.6 4.6-3.8 7.4-3.6" stroke="#b9a0ff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="8.4" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/><ellipse cx="21.6" cy="20" rx="2" ry="1.1" fill="#ff7fae" opacity=".4"/>
    <g class="ey" stroke="#7dff9a" stroke-width="1" fill="none" stroke-linecap="round"><path d="M8.8 17q2.4-2.6 4.8 0M16.4 17q2.4-2.6 4.8 0"/></g><path d="M14 19.4h2l-1 1.2z" fill="#ff8fb1" stroke="#ff8fb1" stroke-width=".4" stroke-linejoin="round"/><path d="M13 21.2q1 1.1 2 0q1 1.1 2 0" stroke="#ff8fb1" stroke-width=".7" fill="none" stroke-linecap="round"/><ellipse class="tg" cx="15.3" cy="22.4" rx=".8" ry="1.1" fill="#ff8fb1"/>
    <path d="M6.6 19.6l-5.4-.6M6.6 21l-5 1.6M23.4 19.6l5.4-.6M23.4 21l5 1.6" stroke="#8a7aa8" stroke-width=".5" stroke-linecap="round"/>
    <path d="M10 25.2c2.6 2.4 7.4 2.4 10 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="15" cy="27.8" r="1.8" fill="#ffd23f"/><path d="M13.7 27.8h2.6" stroke="#b8860b" stroke-width=".5"/><circle cx="14.4" cy="27.2" r=".5" fill="#fff" opacity=".8"/></g></g></g>
    <g class="paw"><path d="M28.6 38L28.4 24.4" stroke="#3a2654" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="28.4" cy="23.2" rx="2.4" ry="2" fill="#3a2654"/><g fill="#ff8fb1"><circle cx="27.4" cy="22.6" r=".45"/><circle cx="28.6" cy="22.2" r=".45"/><circle cx="29.6" cy="22.8" r=".45"/></g></g></svg>`,
};
Object.keys(INV_FRAMES).forEach(k => { INV_SVG[k] = INV_FRAMES[k]; });
const INV = [
  { id: 'bonnet', slot: 'tete', src: 'noel', name: 'Bonnet du père Noël', d: 'Se pose sur le logo, en haut de l\'écran.' },
  { id: 'globe', slot: 'carte', src: 'noel', name: 'Boule à neige', d: 'Posée au bas de ta carte du jour : la neige tombe sur un petit sapin et une haltère.' },
  { id: 'etoile', slot: 'carte', src: 'noel', name: 'Étoile du sommet', d: 'Un petit sapin et son étoile, posés au bas de ta carte du jour.' },
  { id: 'renne', slot: 'compagnon', src: 'noel', name: 'Petit renne', d: 'Il vient trotter sur la barre du bas, s\'arrête brouter et fait briller son nez. Touche-le !' },
  { id: 'houx', slot: 'profil', src: 'noel', name: 'Couronne de houx', d: 'Une couronne de houx et son nœud rouge autour de ta photo de profil. Tes amis la voient.' },
  { id: 'chat', slot: 'compagnon', src: 'halloween', name: 'Chat de la sorcière', d: 'Il se balade sur la barre du bas, s\'assoit, cligne des yeux et remue la queue. Touche-le !' },
  { id: 'toile', slot: 'profil', src: 'halloween', name: 'Cadre d\'Halloween', d: 'Toile, araignée, chauve-souris et citrouille autour de ta photo de profil. Tes amis le voient.' },
  { id: 'couronne', slot: 'tete', src: 'nouvelan', name: 'Couronne de la nouvelle année', d: 'Une couronne dorée sur le logo, pour régner sur la salle toute l\'année.' },
  { id: 'dore', slot: 'profil', src: 'nouvelan', name: 'Cadre doré scintillant', d: 'Un cadre en or qui scintille autour de ta photo de profil. Tes amis le voient.' },
];
const invS = () => { const st = state.settings; st.inv = st.inv || {}; st.deco = st.deco || {}; return st; };
const invItem = id => INV.find(x => x.id === id);
/** Donne un objet pas encore possédé de cette source (au hasard). Le porte tout de suite si l'emplacement est libre. */
function invGive(src) {
  const st = invS(), left = INV.filter(x => x.src === src && !st.inv[x.id]);
  if (!left.length) return null;
  const it = left[Math.random() * left.length | 0];
  st.inv[it.id] = Date.now();
  if (!st.deco[it.slot]) st.deco[it.slot] = it.id;
  save(); invDeco();
  return it;
}
/** Grande annonce « Nouvel objet ! » */
function invUnlockFx(it) {
  document.querySelector('.inv-un')?.remove();
  const worn = invS().deco[it.slot] === it.id;
  const el = document.createElement('div'); el.className = 'inv-un';
  el.innerHTML = `<div class="inv-un-c" role="dialog" aria-label="Nouvel objet débloqué"><div class="inv-un-rays"></div><div class="inv-un-k">Nouvel objet !</div>
    <div class="inv-un-ic iv-${it.id}">${it.slot === 'profil' && typeof avatar === 'function' ? avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: it.id }, 'big') : INV_SVG[it.id]}</div><b>${it.name}</b><p>${it.d}</p><small>${INV_SLOTS[it.slot]} · objet unique${worn ? ' · déjà porté' : ''} · à retrouver dans Réglages → Inventaire</small>
    <div class="inv-un-b"><button class="btn ghost" data-action="inv-wear" data-id="${it.id}">${worn ? 'Le ranger' : 'Le porter'}</button><button class="btn primary" data-action="inv-close">${worn ? 'Super, je le garde !' : 'Super !'}</button></div></div>`;
  document.body.appendChild(el);
  if (typeof hapticPattern === 'function') hapticPattern('pr');
  if (typeof unlockAudio === 'function') unlockAudio();
  if (typeof bell === 'function' && typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) { try { [[1046.5, 0], [1318.5, .12], [1568, .24], [2093, .4]].forEach(([f, t]) => bell(f, t, .8, .16)); } catch (e) { /* audio indisponible */ } }
}

/* ---------- carte « Inventaire » dans Réglages ---------- */
function invCard() {
  const st = invS(), n = INV.filter(x => st.inv[x.id]).length;
  return `<span class="label" id="inventaire">Inventaire · ${n}/${INV.length}</span><div class="card inv-card">
    <p class="muted" style="margin:0 0 10px;font-size:13px">Des objets uniques se débloquent pendant les fêtes. Touche un objet pour le porter ou le ranger. Il reste affiché quel que soit le thème. Les cadres de profil sont visibles par tes amis.</p>
    <div class="inv-grid">${INV.map(it => {
      if (!st.inv[it.id]) return `<div class="inv-t lock"><span class="inv-ic">${INV_SVG[it.id]}</span><b>???</b><small>${INV_SRC[it.src]}</small></div>`;
      const on = st.deco[it.slot] === it.id;
      return `<button class="inv-t${on ? ' on' : ''}" data-action="inv-wear" data-id="${it.id}"><span class="inv-ic iv-${it.id}">${it.slot === 'profil' && typeof avatar === 'function' ? avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: it.id }) : INV_SVG[it.id]}</span><b>${it.name}</b><small>${INV_SLOTS[it.slot]} · ${on ? 'porté' : 'rangé'}</small></button>`;
    }).join('')}</div></div>`;
}
/** Objet posé sur la carte du jour (appelé dans le rendu de l'accueil). */
function invHero() {
  const id = invS().deco.carte;
  return id && INV_SVG[id] ? `<div class="inv-shelf" aria-hidden="true"><span class="inv-hero iv-${id}">${INV_SVG[id]}</span></div>` : '';
}

/* ---------- logo et compagnon ---------- */
let invPetTimer = 0;
function invDeco() {
  const st = invS(), brand = document.querySelector('.brand');
  if (brand) {
    let h = brand.querySelector('.inv-head'); const id = st.deco.tete;
    if (!id) { if (h) h.remove(); }
    else if (!h || h.dataset.id !== id) { if (h) h.remove(); brand.insertAdjacentHTML('afterbegin', `<span class="inv-head iv-${id}" data-id="${id}" aria-hidden="true">${INV_SVG[id]}</span>`); }
  }
  const pet = st.deco.compagnon;
  if (!pet) { clearTimeout(invPetTimer); invPetTimer = 0; document.querySelector('.inv-pet')?.remove(); return; }
  if (invPetTimer && invDeco.pet === pet) return;
  invDeco.pet = pet; clearTimeout(invPetTimer); invPetTimer = setTimeout(invWalk, 4000);
}
/* Le compagnon arrive sur la barre du bas, s'arrête faire quelque chose (tiré au hasard, jamais deux fois de suite), puis repart.
   Chat : s'assoit, sieste, s'étire, toilette, papillon. Renne : broute, saute de joie, renifle, s'ébroue, s'allonge. Parfois il arrive en courant. */
const invGround = () => { const t = document.querySelector('.tabbar'); const r = t && t.getBoundingClientRect(); return r && r.height ? Math.max(0, innerHeight - r.top) : 0; };
const PET_ACTS = { chat: ['sit', 'nap', 'stretch', 'groom', 'bfly'], renne: ['graze', 'jump', 'sniff', 'shake', 'lie'] };
const PET_POSES = { s: 'chatAssis', b: 'chatBoule', e: 'chatEtire', g: 'chatToilette' };   // poses du chat, en fondu
const PET_BF = '<svg viewBox="0 0 20 16"><g class="w"><path d="M10 8C7 1 1 0 1 4s5 5 9 4zM10 8c-3 3-7 6-5 7s4-3 5-7z" fill="#ffb35a"/><path d="M10 8c3-7 9-8 9-4s-5 5-9 4zM10 8c3 3 7 6 5 7s-4-3-5-7z" fill="#ff7a1a"/></g><path d="M10 4v9" stroke="#3a2412" stroke-width="1.4" stroke-linecap="round"/></svg>';
const PET_GRASS = '<svg viewBox="0 0 26 10"><g stroke-linecap="round" fill="none"><path d="M3 10q-1-5 2-9M6 10q1-4-1-7M9 10q0-4 3-6" stroke="#4caf50" stroke-width="1.4"/><path d="M15 10q-2-5 1-8M18 10q1-5 4-7M21 10q0-3-2-5" stroke="#66bb6a" stroke-width="1.3"/></g></svg>';
function petFx(el, cls, txt, n, life) {   // petites particules (z de sieste, étoiles, poussière)
  for (let i = 0; i < n; i++) setTimeout(() => {
    if (!el.isConnected) return;
    const f = document.createElement('i'); f.className = cls; f.textContent = txt; f.style.setProperty('--dx', (Math.random() * 40 - 20).toFixed(0) + 'px'); f.style.setProperty('--dy', (-(14 + Math.random() * 22)).toFixed(0) + 'px');
    el.appendChild(f); setTimeout(() => f.remove(), life);
  }, i * (cls === 'pet-z' ? 1100 : 40));
}
function invWalk(force) {
  clearTimeout(invPetTimer);
  const id = invS().deco.compagnon; if (!id) { invPetTimer = 0; return; }
  invPetTimer = setTimeout(invWalk, 25000 + Math.random() * 20000);
  if (document.hidden || state.active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const old = document.querySelector('.inv-pet'); if (old) { if (!force) return; clearTimeout(old._t); clearInterval(old._i); old.remove(); }
  const cat = id === 'chat', W = innerWidth, w = cat ? 66 : 78;
  const pool = PET_ACTS[cat ? 'chat' : 'renne'].filter(a => a !== invWalk.last);
  const act = PET_ACTS[cat ? 'chat' : 'renne'].includes(force) ? force : pool[Math.random() * pool.length | 0]; invWalk.last = act;
  const run = force ? false : Math.random() < .25;
  const el = document.createElement('button'); el.className = `inv-pet iv-${id}${run ? ' run' : ''}`; el.setAttribute('aria-label', invItem(id).name);
  el.style.bottom = invGround() + 'px';
  el.innerHTML = `<span class="pet-sh"></span><span class="pet-in"><span class="pet-w">${INV_SVG[id]}</span>${cat ? Object.entries(PET_POSES).map(([k, v]) => `<span class="pet-x pet-${k}">${INV_SVG[v]}</span>`).join('') : ''}</span>`;
  document.body.appendChild(el);
  const on = (...c) => el.classList.add(...c), off = (...c) => el.classList.remove(...c);
  const pose = k => { if (k) el.dataset.pose = k; else delete el.dataset.pose; };
  const go = (x, fast, then) => {
    const from = parseFloat(el.dataset.x), d = Math.abs(from - x) / ((cat ? 46 : 62) * (fast ? 2.6 : 1));
    on('walk'); el.classList.toggle('run', !!fast); el.style.transition = `translate ${d.toFixed(2)}s linear`; el.style.translate = x + 'px 0'; el.dataset.x = x;
    el._t = setTimeout(() => { off('walk', 'run'); then(); }, d * 1000 + 30);
  };
  // déroulé : liste d'étapes [action, durée en ms]
  const seq = (steps, done) => { let i = 0; const nx = () => { if (!el.isConnected) return; if (i >= steps.length) { done(); return; } const [f, d] = steps[i++]; if (f) f(); el._t = setTimeout(nx, d); }; nx(); };
  const every = (f, ms) => { clearInterval(el._i); f(); el._i = setInterval(f, ms); }, stop = () => clearInterval(el._i);
  const sound = f => { if (typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) { try { f(); } catch (e) { /* audio */ } } };
  const creep = () => { const x = parseFloat(el.dataset.x) - 9; on('walk', 'slow'); el.style.transition = 'translate 1.2s ease-in-out'; el.style.translate = x + 'px 0'; el.dataset.x = x; setTimeout(() => off('walk', 'slow'), 1200); };   // petits pas
  const start = W + 8, stopX = Math.round(W * (.25 + Math.random() * .4)), S = 9000 + Math.random() * 6000;
  el.dataset.x = start; el.style.translate = start + 'px 0'; void el.offsetWidth;
  const leave = () => { stop(); el.querySelectorAll('.pet-grass').forEach(g => g.classList.add('gone')); go(-w - 10, Math.random() < .3, () => el.remove()); };
  const ACTS = {
    // chat
    sit: [[() => pose('s'), S], [() => pose(), 350]],
    nap: [[() => pose('s'), 1500], [() => { pose('b'); on('a-nap'); every(() => { if (el.classList.contains('a-nap')) petFx(el, 'pet-z', 'z', 3, 2600); }, 3300); }, S],
      [() => { stop(); off('a-nap'); el.querySelectorAll('.pet-z').forEach(z => z.remove()); pose('s'); }, 1300], [() => pose('e'), 2000], [() => pose(), 350]],
    stretch: [[null, 400], [() => pose('e'), 2600], [() => pose(), 600], [() => on('legx'), 1700], [() => off('legx'), 600], [() => pose('s'), 2600], [() => pose(), 350]],
    groom: [[() => { pose('g'); on('lick'); }, 3000], [() => { off('lick'); on('wipe'); }, 2700], [() => { off('wipe'); on('lick'); }, 2400], [() => { off('lick'); pose('s'); }, 1500], [() => pose(), 350]],
    bfly: [[() => { pose('s'); on('a-bfly'); const bf = document.createElement('span'); bf.className = 'pet-bf'; bf.innerHTML = PET_BF; el.appendChild(bf); }, 4200],
      [() => { pose(); on('crouch'); }, 1600], [() => { off('crouch'); on('pounce'); el.querySelector('.pet-bf')?.classList.add('away'); }, 650],
      [() => { off('pounce', 'a-bfly'); pose('s'); on('puzzled'); }, 1600], [() => { off('puzzled'); pose(); }, 350]],
    // renne
    graze: [[() => { el.insertAdjacentHTML('beforeend', `<span class="pet-grass">${PET_GRASS}</span>`); on('a-graze'); }, S * .45], [() => { off('a-graze'); on('lift', 'chew'); }, 2000],
      [() => { off('lift', 'chew'); on('a-graze'); }, S * .4], [() => { off('a-graze'); on('lift'); }, 550], [() => off('lift'), 0]],
    jump: [[() => { on('a-jump'); every(() => petFx(el, 'pet-st', '✦', 3, 900), 1100); }, 3300], [() => { stop(); off('a-jump'); on('pant'); }, 2000], [() => off('pant'), 0]],
    sniff: [[() => { on('a-sniff'); every(() => petFx(el, 'pet-pf', '·', 3, 700), 900); }, 2400], [creep, 2600], [creep, 2600], [() => { stop(); off('a-sniff'); on('lift2'); }, 550], [() => off('lift2'), 0]],
    shake: [[() => { on('a-shake'); every(() => { setTimeout(() => petFx(el, 'pet-du', '•', 10, 800), 700); sound(() => { jingle(.7, .07); jingle(.82, .06); jingle(.95, .05); }); }, 2600); }, 5200], [() => { stop(); off('a-shake'); }, 500]],
    lie: [[() => on('lie1'), 900], [() => on('lie2'), 900], [() => on('doze'), S - 900], [() => off('doze'), 700], [() => off('lie2'), 900], [() => off('lie1'), 800]],
  };
  go(stopX, run, () => seq(ACTS[act], leave));
  el.onclick = () => {
    if (typeof haptic === 'function') haptic();
    if (el.classList.contains('a-nap')) { el.classList.remove('a-nap'); el.dataset.pose = 's'; el.querySelectorAll('.pet-z').forEach(z => z.remove()); petFx(el, 'pet-st', '!', 1, 900); return; }   // réveillé en sursaut
    if (el.classList.contains('doze')) { el.classList.remove('doze'); }
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    const hrt = document.createElement('i'); hrt.className = 'inv-heart'; hrt.textContent = cat ? '♥' : '★'; el.appendChild(hrt); setTimeout(() => hrt.remove(), 1100);
    if (!cat) { el.classList.add('glow'); setTimeout(() => el.classList.remove('glow'), 1200); if (typeof jingle === 'function' && typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) { try { jingle(0, .1); jingle(.14, .08); } catch (e) { /* audio */ } } }
  };
}

Object.assign(actions, {
  'inv-wear'(d) {
    const it = invItem(d.id), st = invS(); if (!it || !st.inv[it.id]) return;
    if (st.deco[it.slot] === it.id) delete st.deco[it.slot]; else st.deco[it.slot] = it.id;
    save(); invDeco(); if (typeof haptic === 'function') haptic();
    if (it.slot === 'compagnon' && st.deco.compagnon) { clearTimeout(invPetTimer); invPetTimer = setTimeout(invWalk, 800); }
    const un = document.querySelector('.inv-un');
    if (un) { const b = un.querySelector('[data-action="inv-wear"]'); if (b) b.textContent = st.deco[it.slot] === it.id ? 'Le ranger' : 'Le porter'; const c = un.querySelector('[data-action="inv-close"]'); if (c) c.textContent = st.deco[it.slot] === it.id ? 'Super, je le garde !' : 'Super !'; }
    render();
  },
  'inv-close'() { const un = document.querySelector('.inv-un'); if (un) { un.classList.add('out'); setTimeout(() => un.remove(), 300); } setTimeout(invNewYear, 700); },
  'inv-open'() { ui.tab = 'reglages'; render(); setTimeout(() => document.getElementById('inventaire')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); },
});

/* 1er janvier : la couronne (ou un autre objet du Nouvel An) arrive à l'ouverture de l'app */
function invNewYear() {
  const d = new Date();
  if (d.getMonth() !== 0 || d.getDate() !== 1 || !document.querySelector('#view')) return;
  if (document.querySelector('.inv-un')) return;
  const it = invGive('nouvelan'); if (it) setTimeout(() => invUnlockFx(it), 1500);
}
setTimeout(() => { invDeco(); invNewYear(); }, 0);
setInterval(invNewYear, 60000);
