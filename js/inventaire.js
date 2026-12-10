/* ==========================================================================
   Inventaire : objets de décoration uniques, débloqués pendant les fêtes,
   qu'on peut porter quand on veut (tous thèmes, toute l'année).
   - « profil » : un cadre autour de ta photo, vu par tes amis (un par objet de fête) ;
     les anciens emplacements « tete », « carte » et « charme » sont migrés automatiquement ;
   - « compagnon » : passe de temps en temps en bas de l'écran.
   Stockage : state.settings.inv = { id: date }, state.settings.deco = { slot: id }.
   ========================================================================== */
const INV_SLOTS = { compagnon: 'Compagnon', profil: 'Profil · vu par tes amis' };
const INV_SRC = { noel: 'Cadeaux du père Noël, le 25 décembre', halloween: '« Un bonbon ou un sort ? » le soir du 31 octobre', nouvelan: 'Le 1er janvier, en ouvrant l\'app', toussaint: 'Les bougies de la Toussaint (1re et 7e bougie, du 1er au 14 novembre)', veillee: 'La grande veillée : allumer les 14 bougies de la Toussaint' };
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
INV_FRAMES.chrys = (() => {
  const fl = [['#b07ad6', '#d9b8f2'], ['#f1ece4', '#fffaf0'], ['#f2c14e', '#ffe08a'], ['#d9733b', '#f2a26b']];
  const bloom = (x, y, r, c, c2) => { let p = ''; for (let k = 0; k < 2; k++) { const n = k ? 9 : 13, rr = k ? r * .62 : r; for (let i = 0; i < n; i++) p += `<ellipse cx="${x.toFixed(1)}" cy="${(y - rr * .52).toFixed(1)}" rx="${(rr * .2).toFixed(2)}" ry="${(rr * .52).toFixed(2)}" transform="rotate(${(i * 360 / n + k * 13).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${k ? c2 : c}"/>`; } return p + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * .2).toFixed(2)}" fill="${c2}"/>`; };
  const leaf = 'M0 0c1 3 3 4 5 3-1 2 0 4 3 5-2 1-3 3-2 5-2-1-4 0-5 2l-1 7-1-7c-1-2-3-3-5-2 1-2 0-4-2-5 3-1 4-3 3-5 2 1 4 0 5-3z';
  return `<svg viewBox="-14 -14 128 128"><circle cx="50" cy="50" r="53" fill="none" stroke="#3b2a1a" stroke-width="5"/><circle cx="50" cy="50" r="53" fill="none" stroke="#e08a2e" stroke-width="1" stroke-dasharray="2 6" opacity=".7"/>
    ${ivRing(10, 56, (x, y, a, i) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a + (i % 2 ? 50 : -50)).toFixed(0)}) scale(.62) translate(-10 -11)" d="${leaf}" fill="${['#c8501e', '#d9a93a', '#e08a2e', '#a8401c', '#b5652a'][i % 5]}"/>`)}
    ${ivRing(7, 55, (x, y, a, i) => bloom(x, y, 7.4, ...fl[i % 4]))}
    <g>${bloom(38, 104, 8, ...fl[0])}${bloom(62, 104, 8, ...fl[2])}${bloom(50, 108, 9, ...fl[1])}</g></svg>`;
})();
const INV_SVG = {
  lumignon: `<svg viewBox="0 0 40 46"><defs><radialGradient id="ivLg"><stop offset="0" stop-color="#ffb35a" stop-opacity=".7"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="iv-lh" cx="17" cy="20" rx="17" ry="17" fill="url(#ivLg)"/>
    <path d="M8 22h18l-1.4 22H9.4z" fill="rgba(255,190,110,.5)" stroke="rgba(255,235,205,.7)" stroke-width=".8"/><path d="M10.4 24.4l1 17" stroke="rgba(255,255,255,.45)" stroke-width="1.2" stroke-linecap="round"/>
    <rect x="11" y="28" width="12" height="15" rx="1.4" fill="#f3e6d0"/><path d="M17 28v-3" stroke="#3a2a1a" stroke-width="1"/>
    <g class="iv-lf"><path d="M17 13c3.4 4 4.2 6.8 2.4 9.4-1.3 1.8-3.5 1.8-4.8 0-1.8-2.6-1-5.4 2.4-9.4z" fill="#ffb347"/><path d="M17 17c1.6 2 1.8 3.4 1 4.8-.5.8-1.5.8-2 0-.8-1.4-.6-2.8 1-4.8z" fill="#fff4c2"/></g>
    <g transform="translate(32 44)"><path d="M-3.4 -6h6.8l-1 6h-4.8z" fill="#9a4a24"/>${(() => { let p = ''; for (let i = 0; i < 11; i++) p += `<ellipse cx="0" cy="-12.4" rx="1.2" ry="3.2" transform="rotate(${i * 33} 0 -9)" fill="#b07ad6"/>`; return p; })()}<circle cy="-9" r="1.4" fill="#d9b8f2"/></g></svg>`,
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
  lapin: `<svg viewBox="0 -12 60 60"><defs><radialGradient id="ivLp" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fffaf3"/><stop offset=".7" stop-color="#efe3d4"/><stop offset="1" stop-color="#d9c6b0"/></radialGradient></defs>
    <g class="lp-hl"><ellipse cx="43" cy="38" rx="9.4" ry="8" fill="#e6d6c2"/><ellipse cx="40" cy="45.4" rx="9.6" ry="2.6" fill="#f2e8dc"/><ellipse cx="34" cy="45.6" rx="2" ry="1.2" fill="#ffc2d2" opacity=".7"/></g>
    <ellipse cx="36" cy="32" rx="16.5" ry="12.5" fill="url(#ivLp)"/><circle cx="52.6" cy="27" r="5.4" fill="#fff" class="lp-tl"/><circle cx="51.6" cy="26" r="2.4" fill="#fff" opacity=".9"/>
    <g class="lp-fp"><path d="M23 33v9.6" stroke="#efe3d4" stroke-width="5.4" stroke-linecap="round"/><ellipse cx="21.6" cy="44.6" rx="4.4" ry="2.2" fill="#f7efe4"/></g>
    <g class="hd"><g class="ear lp-e2"><path d="M24 13C23 3 25 -6 29 -8 32 -7 31 3 27.6 13z" fill="#e6d6c2"/></g><g class="ear lp-e1"><path d="M17 13C14 3 15 -7 19.6 -9.6 24 -8 23.6 3 22 13z" fill="#f4ebdf"/><path d="M18.2 11C16.6 4 17.2 -4 19.6 -6.4 22 -4.6 21.4 4 20.6 11z" fill="#ffb3c8"/></g>
      <circle cx="18" cy="22" r="10.6" fill="url(#ivLp)"/><circle cx="12.6" cy="25.6" r="2.6" fill="#ffb3c8" opacity=".55"/>
      <g class="ey"><ellipse cx="14.4" cy="19.6" rx="2.1" ry="2.5" fill="#2a1f2a"/><circle cx="13.6" cy="18.6" r=".8" fill="#fff"/></g>
      <path class="lp-ns" d="M8 23.2l2.2-1 .6 2z" fill="#ff8fab"/><path d="M9.4 24.6q.6 1.8 2.4 1.6M9.4 24.6q-.4 1.8 -2 2" stroke="#b89a8a" stroke-width=".6" fill="none"/>
      <path d="M8 24l-6-1.4M8.4 25l-5.6 1.2" stroke="#c9b8aa" stroke-width=".4"/></g></svg>`,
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
  chat: `<svg viewBox="0 0 66 46"><defs><radialGradient id="ivCh" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#3d2860"/><stop offset=".6" stop-color="#1f1236"/><stop offset="1" stop-color="#130a22"/></radialGradient>
    <linearGradient id="ivCb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33204f"/><stop offset="1" stop-color="#140a22"/></linearGradient>
    <radialGradient id="ivCe" cx=".4" cy=".35"><stop offset="0" stop-color="#d4ffd9"/><stop offset=".55" stop-color="#7dff9a"/><stop offset="1" stop-color="#2fbf5a"/></radialGradient></defs>
    <g class="tl"><path d="M50 28c6-2 9.4-7.6 8.4-13.6-.6-3.6 1.8-5.6 4.2-4" stroke="#1c1030" stroke-width="4.6" fill="none" stroke-linecap="round"/></g>
    <g class="lg b r"><path d="M47 33v8.6" stroke="#120818" stroke-width="5" stroke-linecap="round"/><ellipse cx="46.4" cy="43.2" rx="3.2" ry="2" fill="#120818"/></g><g class="lg a f"><path d="M25 33v8.6" stroke="#120818" stroke-width="5" stroke-linecap="round"/><ellipse cx="24.4" cy="43.2" rx="3.2" ry="2" fill="#120818"/></g>
    <ellipse cx="37" cy="31" rx="15.4" ry="10.4" fill="url(#ivCb)"/><path d="M28 23.4c6-2.6 14-2.6 19.6 1" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".3"/>
    <g class="lg a r kx"><path d="M43 33v8.6" stroke="#1c1030" stroke-width="5" stroke-linecap="round"/><ellipse cx="42.4" cy="43.2" rx="3.2" ry="2" fill="#1c1030"/></g><g class="lg b f"><path d="M29 33v8.6" stroke="#1c1030" stroke-width="5" stroke-linecap="round"/><ellipse cx="28.4" cy="43.2" rx="3.2" ry="2" fill="#1c1030"/></g>
    <path d="M9.6 28.6c4.6 2.8 12.2 2.8 16.8 0" stroke="#ff7a1a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="18" cy="31.8" r="2.3" fill="#ffd23f"/><path d="M16.4 31.8h3.2" stroke="#b8860b" stroke-width=".6"/><circle cx="17.3" cy="31" r=".6" fill="#fff" opacity=".8"/>
    <g class="hd"><g class="ear"><path d="M8.4 11.6L6.6 -.4c-.2-1.6 1.2-2.4 2.4-1.4L16.4 6.6z" fill="#1c1030"/><path d="M9.6 9.4L8.6 2.4l4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <g class="ear"><path d="M27.6 11.6L29.4 -.4c.2-1.6-1.2-2.4-2.4-1.4L19.6 6.6z" fill="#1c1030"/><path d="M26.4 9.4l1-7-4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <circle cx="18" cy="18" r="12.6" fill="url(#ivCh)"/><path d="M9 11c2.4-3.4 6-4.8 9.6-4.6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".35"/>
    <g stroke="#cbb8ff" stroke-width=".55" stroke-linecap="round" opacity=".7"><path d="M8 22.4l-6.6-1.2M8 24l-6.2 1.4M28 22.4l6.6-1.2M28 24l6.2 1.4"/></g>
    <ellipse cx="10.6" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/><ellipse cx="25.4" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/>
    <g class="ey"><ellipse cx="13.4" cy="17.6" rx="3.5" ry="4" fill="url(#ivCe)"/><ellipse cx="22.6" cy="17.6" rx="3.5" ry="4" fill="url(#ivCe)"/>
    <ellipse cx="13.8" cy="18" rx="1.7" ry="2.9" fill="#0b0514"/><ellipse cx="22.2" cy="18" rx="1.7" ry="2.9" fill="#0b0514"/>
    <circle cx="12.4" cy="16" r="1.25" fill="#fff"/><circle cx="21.2" cy="16" r="1.25" fill="#fff"/><circle cx="14.6" cy="19.8" r=".55" fill="#fff"/><circle cx="23.4" cy="19.8" r=".55" fill="#fff"/></g><path d="M16.8 21.8h2.4l-1.2 1.4z" fill="#ff9ec4" stroke="#ff9ec4" stroke-width=".6" stroke-linejoin="round"/><path d="M15.6 23.6q1.2 1.4 2.4 0q1.2 1.4 2.4 0" stroke="#ff9ec4" stroke-width=".8" fill="none" stroke-linecap="round"/></g></svg>`,
  chatAssis: `<svg viewBox="0 0 66 46">
    <g class="tl2"><path d="M42 43.4c7 .6 12.4-1.4 13.4-5.4.6-2.6-1.4-4-3.2-2.8" stroke="#1c1030" stroke-width="4.4" fill="none" stroke-linecap="round"/></g>
    <path d="M33 26c-8 0-12.4 7-12 13.4.2 3.4 2.6 5.4 6 5.4h12c3.4 0 5.8-2 6-5.4.4-6.4-4-13.4-12-13.4z" fill="url(#ivCb)"/><ellipse cx="33" cy="37" rx="5.4" ry="6" fill="#3a2858" opacity=".55"/><g fill="#1c1030"><ellipse cx="28.6" cy="43.6" rx="3.6" ry="2.4"/><ellipse cx="37.4" cy="43.6" rx="3.6" ry="2.4"/></g><path d="M27.4 44.2v-1.2M29.8 44.2v-1.2M36.2 44.2v-1.2M38.6 44.2v-1.2" stroke="#4a3570" stroke-width=".6" stroke-linecap="round"/><path d="M24.6 28.6c4.6 2.8 12.2 2.8 16.8 0" stroke="#ff7a1a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="33" cy="31.8" r="2.3" fill="#ffd23f"/><path d="M31.4 31.8h3.2" stroke="#b8860b" stroke-width=".6"/><circle cx="32.3" cy="31" r=".6" fill="#fff" opacity=".8"/>
    <g transform="translate(15 0) rotate(0 18 18) scale(1)"><g class="hd"><g class="ear"><path d="M8.4 11.6L6.6 -.4c-.2-1.6 1.2-2.4 2.4-1.4L16.4 6.6z" fill="#1c1030"/><path d="M9.6 9.4L8.6 2.4l4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <g class="ear"><path d="M27.6 11.6L29.4 -.4c.2-1.6-1.2-2.4-2.4-1.4L19.6 6.6z" fill="#1c1030"/><path d="M26.4 9.4l1-7-4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <circle cx="18" cy="18" r="12.6" fill="url(#ivCh)"/><path d="M9 11c2.4-3.4 6-4.8 9.6-4.6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".35"/>
    <g stroke="#cbb8ff" stroke-width=".55" stroke-linecap="round" opacity=".7"><path d="M8 22.4l-6.6-1.2M8 24l-6.2 1.4M28 22.4l6.6-1.2M28 24l6.2 1.4"/></g>
    <ellipse cx="10.6" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/><ellipse cx="25.4" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/>
    <g class="ey"><ellipse cx="13.4" cy="17.6" rx="3.5" ry="4" fill="url(#ivCe)"/><ellipse cx="22.6" cy="17.6" rx="3.5" ry="4" fill="url(#ivCe)"/>
    <ellipse cx="13.8" cy="18" rx="1.7" ry="2.9" fill="#0b0514"/><ellipse cx="22.2" cy="18" rx="1.7" ry="2.9" fill="#0b0514"/>
    <circle cx="12.4" cy="16" r="1.25" fill="#fff"/><circle cx="21.2" cy="16" r="1.25" fill="#fff"/><circle cx="14.6" cy="19.8" r=".55" fill="#fff"/><circle cx="23.4" cy="19.8" r=".55" fill="#fff"/></g><path d="M16.8 21.8h2.4l-1.2 1.4z" fill="#ff9ec4" stroke="#ff9ec4" stroke-width=".6" stroke-linejoin="round"/><path d="M15.6 23.6q1.2 1.4 2.4 0q1.2 1.4 2.4 0" stroke="#ff9ec4" stroke-width=".8" fill="none" stroke-linecap="round"/></g></g></svg>`,
  chatBoule: `<svg viewBox="0 0 66 46"><g class="bd">
    <ellipse cx="38" cy="36.4" rx="17.6" ry="9.6" fill="url(#ivCb)"/><path d="M27 28.6c7-3 17-3 23 .6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".3"/>
    <g class="tl3"><path d="M54 40c2 4-2 6.4-10 6-9-.4-17-.6-22-1.6-3-.6-3.6-3-1.6-4" stroke="#1c1030" stroke-width="4.4" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="25" cy="42.6" rx="4.2" ry="2.4" fill="#1c1030"/><path d="M23.4 43.4v-1M25.6 43.4v-1" stroke="#4a3570" stroke-width=".6" stroke-linecap="round"/></g>
    <g class="hb"><g transform="translate(4 17.4) rotate(-14 18 18) scale(0.86)"><g class="hd"><g class="ear"><path d="M8.4 11.6L6.6 -.4c-.2-1.6 1.2-2.4 2.4-1.4L16.4 6.6z" fill="#1c1030"/><path d="M9.6 9.4L8.6 2.4l4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <g class="ear"><path d="M27.6 11.6L29.4 -.4c.2-1.6-1.2-2.4-2.4-1.4L19.6 6.6z" fill="#1c1030"/><path d="M26.4 9.4l1-7-4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <circle cx="18" cy="18" r="12.6" fill="url(#ivCh)"/><path d="M9 11c2.4-3.4 6-4.8 9.6-4.6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".35"/>
    <g stroke="#cbb8ff" stroke-width=".55" stroke-linecap="round" opacity=".7"><path d="M8 22.4l-6.6-1.2M8 24l-6.2 1.4M28 22.4l6.6-1.2M28 24l6.2 1.4"/></g>
    <ellipse cx="10.6" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/><ellipse cx="25.4" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/>
    <g class="ey" stroke="#d6c6ff" stroke-width="1.2" fill="none" stroke-linecap="round"><path d="M10.2 18.2q3.2 2.8 6.4 0M19.4 18.2q3.2 2.8 6.4 0"/><path d="M10.4 18.6l-1.2 .8M25.6 18.6l1.2 .8" stroke-width=".8"/></g><path d="M16.8 21.8h2.4l-1.2 1.4z" fill="#ff9ec4" stroke="#ff9ec4" stroke-width=".6" stroke-linejoin="round"/><path d="M15.6 23.6q1.2 1.4 2.4 0q1.2 1.4 2.4 0" stroke="#ff9ec4" stroke-width=".8" fill="none" stroke-linecap="round"/></g></g></g></svg>`,
  chatEtire: `<svg viewBox="0 0 66 46">
    <g class="tl"><path d="M53 23c4-4 5-10 3-15-1-3 1.4-4.6 3.6-3" stroke="#1c1030" stroke-width="4.6" fill="none" stroke-linecap="round"/></g>
    <path d="M48 26v17M52.4 25v18" stroke="#120818" stroke-width="5" stroke-linecap="round"/><ellipse cx="47.4" cy="43.4" rx="3" ry="1.9" fill="#120818"/>
    <path d="M21 42.6c-4.4-4.4-1.6-11.6 6.6-15 7-3 13-7.8 19.4-9.8 6.4-2 11 1.6 10 6.8-1 5.2-5.6 7.6-11.4 8.8-8 1.6-12 6-16.4 8.8-2.8 1.8-6.2 2-8.2-.6z" fill="url(#ivCb)"/>
    <path d="M31 28.4c6-3 13-6.4 19-7.4" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".3"/>
    <ellipse cx="51.8" cy="43.6" rx="3" ry="1.9" fill="#1c1030"/>
    <path d="M27 40.4L1.6 43.4M29 42L4.4 44.6" stroke="#1c1030" stroke-width="4.6" stroke-linecap="round"/><ellipse cx=".6" cy="43.6" rx="3" ry="1.9" fill="#1c1030"/><ellipse cx="3.4" cy="44.6" rx="3" ry="1.8" fill="#1c1030"/><path d="M-.6 44.2v-1M1.6 44.2v-1M2.4 45.2v-1M4.6 45.2v-1" stroke="#4a3570" stroke-width=".6" stroke-linecap="round"/>
    <g transform="translate(6 14.6) rotate(-6 18 18) scale(0.88)"><g class="hd"><g class="ear"><path d="M8.4 11.6L6.6 -.4c-.2-1.6 1.2-2.4 2.4-1.4L16.4 6.6z" fill="#1c1030"/><path d="M9.6 9.4L8.6 2.4l4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <g class="ear"><path d="M27.6 11.6L29.4 -.4c.2-1.6-1.2-2.4-2.4-1.4L19.6 6.6z" fill="#1c1030"/><path d="M26.4 9.4l1-7-4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <circle cx="18" cy="18" r="12.6" fill="url(#ivCh)"/><path d="M9 11c2.4-3.4 6-4.8 9.6-4.6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".35"/>
    <g stroke="#cbb8ff" stroke-width=".55" stroke-linecap="round" opacity=".7"><path d="M8 22.4l-6.6-1.2M8 24l-6.2 1.4M28 22.4l6.6-1.2M28 24l6.2 1.4"/></g>
    <ellipse cx="10.6" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/><ellipse cx="25.4" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/>
    <g class="ey" stroke="#d6c6ff" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M10.6 19q2.8-3.2 5.6 0M19.8 19q2.8-3.2 5.6 0"/></g><path d="M16.8 21.8h2.4l-1.2 1.4z" fill="#ff9ec4" stroke="#ff9ec4" stroke-width=".6" stroke-linejoin="round"/><ellipse class="mo" cx="18" cy="25" rx="2" ry="2.5" fill="#5a1030" stroke="#ff9ec4" stroke-width=".7"/><ellipse cx="18" cy="26.2" rx="1.1" ry=".8" fill="#ff7fae"/></g></g></svg>`,
  chatToilette: `<svg viewBox="0 0 66 46">
    <g class="tl2"><path d="M42 43.4c7 .6 12.4-1.4 13.4-5.4.6-2.6-1.4-4-3.2-2.8" stroke="#1c1030" stroke-width="4.4" fill="none" stroke-linecap="round"/></g>
    <path d="M33 26c-8 0-12.4 7-12 13.4.2 3.4 2.6 5.4 6 5.4h12c3.4 0 5.8-2 6-5.4.4-6.4-4-13.4-12-13.4z" fill="url(#ivCb)"/><ellipse cx="33" cy="37" rx="5.4" ry="6" fill="#3a2858" opacity=".55"/><ellipse cx="37.4" cy="43.6" rx="3.6" ry="2.4" fill="#1c1030"/><path d="M24.6 28.6c4.6 2.8 12.2 2.8 16.8 0" stroke="#ff7a1a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="33" cy="31.8" r="2.3" fill="#ffd23f"/><path d="M31.4 31.8h3.2" stroke="#b8860b" stroke-width=".6"/><circle cx="32.3" cy="31" r=".6" fill="#fff" opacity=".8"/>
    <g class="hg"><g transform="translate(15 0) rotate(-12 18 18) scale(1)"><g class="hd"><g class="ear"><path d="M8.4 11.6L6.6 -.4c-.2-1.6 1.2-2.4 2.4-1.4L16.4 6.6z" fill="#1c1030"/><path d="M9.6 9.4L8.6 2.4l4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <g class="ear"><path d="M27.6 11.6L29.4 -.4c.2-1.6-1.2-2.4-2.4-1.4L19.6 6.6z" fill="#1c1030"/><path d="M26.4 9.4l1-7-4.8 4z" fill="#ff9ec4" opacity=".8"/></g>
    <circle cx="18" cy="18" r="12.6" fill="url(#ivCh)"/><path d="M9 11c2.4-3.4 6-4.8 9.6-4.6" stroke="#b9a0ff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".35"/>
    <g stroke="#cbb8ff" stroke-width=".55" stroke-linecap="round" opacity=".7"><path d="M8 22.4l-6.6-1.2M8 24l-6.2 1.4M28 22.4l6.6-1.2M28 24l6.2 1.4"/></g>
    <ellipse cx="10.6" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/><ellipse cx="25.4" cy="23.2" rx="2.6" ry="1.5" fill="#ff7fae" opacity=".45"/>
    <g class="ey" stroke="#d6c6ff" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M10.6 19q2.8-3.2 5.6 0M19.8 19q2.8-3.2 5.6 0"/></g><path d="M16.8 21.8h2.4l-1.2 1.4z" fill="#ff9ec4" stroke="#ff9ec4" stroke-width=".6" stroke-linejoin="round"/><path d="M15.6 23.6q1.2 1.4 2.4 0q1.2 1.4 2.4 0" stroke="#ff9ec4" stroke-width=".8" fill="none" stroke-linecap="round"/><ellipse class="tg" cx="18.4" cy="25.4" rx="1.1" ry="1.5" fill="#ff7fae"/></g></g></g>
    <g class="paw"><path d="M28.4 37.6L29.4 28" stroke="#1c1030" stroke-width="5" stroke-linecap="round"/><ellipse cx="29.6" cy="26.4" rx="3.2" ry="2.6" fill="#1c1030"/><g fill="#ff9ec4"><circle cx="28.4" cy="25.6" r=".6"/><circle cx="30" cy="25" r=".6"/><circle cx="31.2" cy="26" r=".6"/><ellipse cx="29.8" cy="27.2" rx="1.1" ry=".8"/></g></g></svg>`,
};
Object.keys(INV_FRAMES).forEach(k => { INV_SVG[k] = INV_FRAMES[k]; });
if (typeof tsLantern === 'function') INV_SVG.lanterne = tsLantern(40).replace('viewBox="0 0 20 28"', 'viewBox="-5 -4 30 36"').replace(/ width="[^"]+" height="[^"]+"/, '').replace('<path d="M3 2', '<circle cx="10" cy="14" r="14" fill="#ffb24a" opacity=".18" class="iv-lh"/><path d="M3 2');
const INV = [
  { id: 'bonnet', slot: 'profil', src: 'noel', name: 'Bonnet du père Noël', d: 'Le bonnet rouge du père Noël et son pompon tout doux.' },
  { id: 'globe', slot: 'profil', src: 'noel', name: 'Boule à neige', d: 'Une boule à neige : la neige tombe sur un petit sapin et une haltère.' },
  { id: 'etoile', slot: 'profil', src: 'noel', name: 'Étoile du sommet', d: 'Un petit sapin décoré et son étoile dorée.' },
  { id: 'renne', slot: 'compagnon', src: 'noel', name: 'Petit renne', d: 'Il vient trotter sur la barre du bas, s\'arrête brouter et fait briller son nez. Touche-le !' },
  { id: 'houx', slot: 'profil', src: 'noel', name: 'Couronne de houx', d: 'Une couronne de houx et son nœud rouge autour de ta photo de profil. Tes amis la voient.' },
  { id: 'chat', slot: 'compagnon', src: 'halloween', name: 'Chat de la sorcière', d: 'Il se balade sur la barre du bas, s\'assoit, cligne des yeux et remue la queue. Touche-le !' },
  { id: 'toile', slot: 'profil', src: 'halloween', name: 'Cadre d\'Halloween', d: 'Toile, araignée, chauve-souris et citrouille autour de ta photo de profil. Tes amis le voient.' },
  { id: 'couronne', slot: 'profil', src: 'nouvelan', name: 'Couronne de la nouvelle année', d: 'Une couronne dorée pour régner sur la salle toute l\'année.' },
  { id: 'lumignon', slot: 'profil', src: 'toussaint', name: 'Lumignon de la Toussaint', d: 'Une petite bougie qui veille, avec son chrysanthème.' },
  { id: 'lanterne', slot: 'profil', src: 'veillee', name: 'Lanterne de la veillée', d: 'Une lanterne de papier qui flotte doucement. Pour celles et ceux qui ont allumé les 14 bougies.' },
  { id: 'chrys', slot: 'profil', src: 'toussaint', name: 'Couronne de chrysanthèmes', d: 'Chrysanthèmes et feuilles d\'automne autour de ta photo de profil. Tes amis la voient.' },
  { id: 'dore', slot: 'profil', src: 'nouvelan', name: 'Cadre doré scintillant', d: 'Un cadre en or qui scintille autour de ta photo de profil. Tes amis le voient.' },
];
const invS = () => {
  const st = state.settings; st.inv = st.inv || {}; st.deco = st.deco || {};
  const D = st.deco;   // v1.4 : logo, carte du jour et porte-bonheur deviennent des cadres de profil
  if (D.tete || D.carte || D.charme) { if (!D.profil) D.profil = D.charme || D.carte || D.tete; delete D.tete; delete D.carte; delete D.charme; }
  return st;
};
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
    <div class="inv-un-ic iv-${it.id}">${it.slot === 'profil' && typeof avatar === 'function' ? avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: it.id }, 'big') : INV_SVG[it.id]}</div><b>${it.name}</b><p>${it.d}</p><small>${INV_SLOTS[it.slot]} · objet unique${worn ? ' · déjà porté' : ''} </small><button class="inv-un-col" data-action="inv-open">Voir ma collection ›</button>
    <div class="inv-un-b"><button class="btn ghost" data-action="inv-wear" data-id="${it.id}">${worn ? 'Le ranger' : 'Le porter'}</button><button class="btn primary" data-action="inv-close">${worn ? 'Super, je le garde !' : 'Super !'}</button></div></div>`;
  document.body.appendChild(el);
  if (typeof hapticPattern === 'function') hapticPattern('pr');
  if (typeof unlockAudio === 'function') unlockAudio();
  if (typeof bell === 'function' && typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) { try { [[1046.5, 0], [1318.5, .12], [1568, .24], [2093, .4]].forEach(([f, t]) => bell(f, t, .8, .16)); } catch (e) { /* audio indisponible */ } }
}

/* ---------- v1.2 : la collection ----------
   Réglages → résumé (progression, objets portés, nouveautés) → page « Ma collection » :
   les 4 emplacements, des filtres, les objets rangés par fête dans l'ordre du calendrier
   (avec « en ce moment » ou « dans 12 jours »), et une fiche pour chaque objet. */
const INV_ORDER = ['nouvelan', 'galette', 'chandeleur', 'valentin', 'carnaval', 'poisson', 'paques', 'muguet', 'memoire', 'ciel', 'mamans', 'papas', 'musique', 'juillet', 'ete', 'halloween', 'toussaint', 'noel'];
const INV_SLOT_IC = { compagnon: '🐾', profil: '🖼️' };
const invSrcKey = src => src === 'veillee' ? 'toussaint' : src;
const invNameOf = k => (THEMES.find(x => x[0] === k) || [k, k])[1].replace(/ \(.*\)$/, '');
const invColOf = k => (THEMES.find(x => x[0] === k) || [0, 0, '#888'])[2];
/** Jours avant la prochaine fenêtre du thème k (0 = en ce moment), et sa date. */
function invNext(k) {
  const cs = typeof curSeason === 'function' ? curSeason() : null; if (cs && cs.k === k) return { d: 0 };
  if (typeof seasonWins !== 'function') return null;
  const now = new Date(), t = dayNum(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const W = [...seasonWins(now.getFullYear()), ...seasonWins(now.getFullYear() + 1)].filter(w => w[0] === k && w[1] > t).sort((a, b) => a[1] - b[1])[0];
  return W ? { d: W[1] - t, date: new Date(W[1] * 864e5) } : null;
}
const invWhen = nx => !nx ? '' : nx.d === 0 ? 'En ce moment' : nx.d === 1 ? 'Demain' : nx.d <= 45 ? `Dans ${nx.d} jours` : 'À partir du ' + nx.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const invIsNew = id => { const st = invS(); return st.inv[id] && !(st.invSeen || {})[id]; };
function invPic(it, big) {   // aperçu d'un objet (cadre : sur ta photo)
  return it.slot === 'profil' && typeof avatar === 'function' ? avatar({ av: state.profile.avatar, emoji: state.profile.emoji, fr: it.id }, big ? 'big' : '') : INV_SVG[it.id];
}
/* --- résumé dans Réglages --- */
function invCard() {
  const st = invS(), n = INV.filter(x => st.inv[x.id]).length, N = INV.length, nw = INV.filter(x => invIsNew(x.id)).length;
  const worn = Object.keys(INV_SLOTS).map(sl => { const it = invItem(st.deco[sl]); return `<span class="inv-mini${it ? '' : ' empty'}" title="${INV_SLOTS[sl]}">${it ? `<span class="iv-${it.id}">${invPic(it)}</span>` : INV_SLOT_IC[sl]}</span>`; }).join('');
  const nx = INV_ORDER.map(k => ({ k, nx: invNext(k), left: INV.filter(x => invSrcKey(x.src) === k && !st.inv[x.id]).length })).filter(x => x.nx && x.left).sort((a, b) => a.nx.d - b.nx.d)[0];
  return `<span class="label" id="inventaire">Inventaire</span><button class="card inv-sum" data-action="inv-open">
    <div class="inv-sum-top"><div><b>Ma collection</b><small>${n} objet${n > 1 ? 's' : ''} sur ${N}${nw ? ` · <em class="inv-new">${nw} nouveau${nw > 1 ? 'x' : ''}</em>` : ''}</small></div><span class="inv-sum-go">›</span></div>
    <div class="inv-bar"><i style="width:${(n / N * 100).toFixed(1)}%"></i></div>
    <div class="inv-sum-row">${worn}</div>
    ${nx ? `<small class="muted inv-sum-nx">${nx.nx.d === 0 ? `🎉 ${invNameOf(nx.k)} en ce moment : un objet est à gagner !` : `Prochain objet à gagner : ${invNameOf(nx.k)} · ${invWhen(nx.nx).toLowerCase()}`}</small>` : ''}</button>`;
}
/* --- page « Ma collection » --- */
function invView() {
  const st = invS(), n = INV.filter(x => st.inv[x.id]).length, N = INV.length, f = ui.invF || 'tout';
  const R = 30, C = 2 * Math.PI * R, pct = n / N;
  const slots = Object.keys(INV_SLOTS).map(sl => { const it = invItem(st.deco[sl]), own = INV.filter(x => x.slot === sl && st.inv[x.id]).length, all = INV.filter(x => x.slot === sl).length;
    return `<button class="inv-slot${f === sl ? ' on' : ''}${it ? '' : ' empty'}" data-action="inv-filter" data-f="${sl}"><span class="inv-slot-ic${it ? ' iv-' + it.id : ''}">${it ? invPic(it) : INV_SLOT_IC[sl]}</span><b>${INV_SLOTS[sl].replace(' · vu par tes amis', '')}</b><small>${it ? esc(it.name) : 'Vide'} · ${own}/${all}</small></button>`; }).join('');
  const chips = [['tout', 'Tout'], ['owned', 'Obtenus'], ['lock', 'À trouver'], ['new', 'Nouveaux']].map(([k, l]) => `<button class="chip${f === k ? ' on' : ''}" data-action="inv-filter" data-f="${k}">${l}</button>`).join('');
  const keep = it => f === 'tout' || (f === 'owned' && st.inv[it.id]) || (f === 'lock' && !st.inv[it.id]) || (f === 'new' && invIsNew(it.id)) || f === it.slot;
  const order = INV_ORDER.map((k, i) => ({ k, i, nx: invNext(k) })).sort((a, b) => (a.nx ? a.nx.d : 999) - (b.nx ? b.nx.d : 999) || a.i - b.i).map(x => x.k);
  const groups = order.map(k => {
    const all = INV.filter(x => invSrcKey(x.src) === k), items = all.filter(keep); if (!items.length) return '';
    const got = all.filter(x => st.inv[x.id]).length, nx = invNext(k), live = nx && nx.d === 0;
    return `<section class="inv-g${live ? ' live' : ''}" style="--gc:${invColOf(k)}"><header><i></i><b>${invNameOf(k)}</b><span class="inv-g-n${got === all.length ? ' full' : ''}">${got === all.length ? '✓ ' : ''}${got}/${all.length}</span>${nx && got < all.length ? `<em>${invWhen(nx)}</em>` : ''}</header>
      <div class="inv-grid">${items.map(it => { const own = st.inv[it.id], on = st.deco[it.slot] === it.id;
        return `<button class="inv-t${own ? '' : ' lock'}${on ? ' on' : ''}" data-action="inv-det" data-id="${it.id}">${invIsNew(it.id) ? '<span class="inv-nw">Nouveau</span>' : ''}${on ? '<span class="inv-on">Porté</span>' : ''}<span class="inv-ic iv-${it.id}">${own ? invPic(it) : INV_SVG[it.id]}</span><b>${own ? esc(it.name) : '???'}</b><small>${INV_SLOT_IC[it.slot]} ${INV_SLOTS[it.slot].replace(' · vu par tes amis', '')}</small></button>`; }).join('')}</div></section>`;
  }).join('');
  return `<div class="inv-head-c card"><svg class="inv-ring" viewBox="0 0 72 72"><circle cx="36" cy="36" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/><circle cx="36" cy="36" r="${R}" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor">${Math.round(pct * 100)}%</text></svg>
    <div><b>Ma collection</b><small>${n} objet${n > 1 ? 's' : ''} sur ${N} · un ou plusieurs à gagner à chaque fête du calendrier</small></div></div>
    <span class="label">Équipé</span><div class="inv-slots">${slots}</div>
    <div class="inv-chips">${chips}${['tout', 'owned', 'lock', 'new'].includes(f) ? '' : `<button class="chip on" data-action="inv-filter" data-f="tout">${INV_SLOT_IC[f]} ${INV_SLOTS[f].replace(' · vu par tes amis', '')} ✕</button>`}</div>
    ${groups || '<div class="card empty"><p class="muted">Aucun objet ici pour l\'instant.</p></div>'}`;
}
VIEWS.inventaire = invView;
/* --- fiche d'un objet --- */
function invMock(it) {   // l'objet en situation
  const pic = INV_SVG[it.id];
  if (it.slot === 'profil') return `<div class="inv-mock pf">${invPic(it, true)}<small>${esc(state.profile.name || 'Toi')}</small></div>`;
  if (it.slot === 'compagnon') return `<div class="inv-mock cp"><span class="iv-${it.id}">${pic}</span><i></i></div>`;
}
function invDet(id) {
  const it = invItem(id); if (!it) return;
  const st = invS(), own = st.inv[id], on = st.deco[it.slot] === id, k = invSrcKey(it.src), nx = invNext(k);
  if (own) { st.invSeen = st.invSeen || {}; if (!st.invSeen[id]) { st.invSeen[id] = 1; save(); } }
  document.querySelector('.inv-det')?.remove();
  const el = document.createElement('div'); el.className = 'inv-det'; el.dataset.id = id;
  const date = own ? new Date(own).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  el.innerHTML = `<div class="inv-det-c" role="dialog" aria-label="${esc(own ? it.name : 'Objet à trouver')}" style="--gc:${invColOf(k)}">
    <button class="inv-det-x" data-action="inv-det-close" aria-label="Fermer">✕</button>
    <div class="inv-det-k">${invNameOf(k)} · ${INV_SLOT_IC[it.slot]} ${INV_SLOTS[it.slot].replace(' · vu par tes amis', '')}</div>
    ${own ? invMock(it) : `<div class="inv-det-lock"><span class="inv-ic">${INV_SVG[id]}</span></div>`}
    <b class="inv-det-n">${own ? esc(it.name) : 'Objet mystère'}</b>
    <p>${own ? esc(it.d) : 'Pour l\'obtenir : ' + esc(INV_SRC[it.src] || '') + '.'}</p>
    <small class="muted">${own ? `Obtenu le ${date}${it.slot === 'profil' ? ' · tes amis le voient quand tu le portes' : ''}` : nx ? (nx.d === 0 ? '🎉 C\'est en ce moment : va voir l\'accueil !' : invWhen(nx)) : ''}</small>
    <div class="inv-det-b">${own ? `${it.slot === 'compagnon' && on ? '<button class="btn ghost" data-action="inv-call">Le faire venir</button>' : ''}<button class="btn ${on ? 'ghost' : 'primary'}" data-action="inv-wear" data-id="${id}">${on ? 'Le ranger' : 'Le porter'}</button>` : '<button class="btn ghost" data-action="inv-det-close">Fermer</button>'}</div></div>`;
  el.addEventListener('click', e => { if (e.target === el) actions['inv-det-close'](); });
  document.body.appendChild(el);
  if (typeof haptic === 'function') haptic();
}


/* ---------- logo et compagnon ---------- */
let invPetTimer = 0;
function invDeco() {
  const st = invS();
  const pet = st.deco.compagnon;
  if (!pet) { clearTimeout(invPetTimer); invPetTimer = 0; document.querySelector('.inv-pet')?.remove(); return; }
  if (invPetTimer && invDeco.pet === pet) return;
  invDeco.pet = pet; clearTimeout(invPetTimer); invPetTimer = setTimeout(invWalk, 4000);
}
/* Le compagnon arrive sur la barre du bas, s'arrête faire quelque chose (tiré au hasard, jamais deux fois de suite), puis repart.
   Chat : s'assoit, sieste, s'étire, toilette, papillon. Renne : broute, saute de joie, renifle, s'ébroue, s'allonge. Parfois il arrive en courant. */
const invGround = () => { const t = document.querySelector('.tabbar'); const r = t && t.getBoundingClientRect(); return r && r.height ? Math.max(0, innerHeight - r.top) : 0; };
const PET_ACTS = { chat: ['sit', 'nap', 'stretch', 'groom', 'bfly'], renne: ['graze', 'jump', 'sniff', 'shake', 'lie'], lapin: ['nibble', 'wash', 'binky', 'snif', 'loaf'] };
const PET_CARROT = '<svg viewBox="0 0 30 12"><path d="M2 6C6 2 18 2 24 4.6v2.8C18 10 6 10 2 6z" fill="#ff8a2a"/><path d="M8 4.4l1 2.6M13 3.8l1 3M18 4l.8 2.6" stroke="#d9661a" stroke-width=".8"/><path d="M24 6l5-4M24 6l6 0M24 6l5 4" stroke="#3d9a50" stroke-width="1.8" stroke-linecap="round"/></svg>';
const PET_POSES = { s: 'chatAssis', b: 'chatBoule', e: 'chatEtire', g: 'chatToilette' };   // poses du chat, en fondu
const PET_BF = '<svg viewBox="0 0 20 16"><g class="w"><path d="M10 8C7 1 1 0 1 4s5 5 9 4zM10 8c-3 3-7 6-5 7s4-3 5-7z" fill="#ffb35a"/><path d="M10 8c3-7 9-8 9-4s-5 5-9 4zM10 8c3 3 7 6 5 7s-4-3-5-7z" fill="#ff7a1a"/></g><path d="M10 4v9" stroke="#3a2412" stroke-width="1.4" stroke-linecap="round"/></svg>';
const PET_GRASS = '<svg viewBox="0 0 26 10"><g stroke-linecap="round" fill="none"><path d="M3 10q-1-5 2-9M6 10q1-4-1-7M9 10q0-4 3-6" stroke="#4caf50" stroke-width="1.4"/><path d="M15 10q-2-5 1-8M18 10q1-5 4-7M21 10q0-3-2-5" stroke="#66bb6a" stroke-width="1.3"/></g></svg>';

/* ---------- v1.5 : quatre nouveaux compagnons (crabe, hérisson, poussin, poisson rouge) ---------- */
(() => {
  // petit crabe (15 août) : marche de côté, pinces, yeux sur tiges
  const claw = `<g class="cr-c"><path d="M19 27Q12 25 11 18" stroke="#e04432" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M4.6 17.4c-1.4-4.6 2.4-8 7.4-7.2 3.4.6 4 4.6 1 6.8-2.8 2-6.4 2.2-8.4.4z" fill="url(#ivCr)"/><path class="cr-f" d="M6.4 12.6c-2.4-3.6-.6-7.8 3.6-8.2 1.2 3-.6 6.2-3.6 8.2z" fill="#f05a44"/><circle cx="9" cy="13" r="1" fill="#fff" opacity=".5"/></g>`;
  const legs = (m) => `<g class="lg a"><path d="${m ? 'M48 29L58 31 63 37' : 'M20 32L10 36 7 43'}" stroke="#c8321f" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
    <g class="lg b"><path d="${m ? 'M46 32L56 36 59 43' : 'M18 29L8 31 3 37'}" stroke="#c8321f" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
    <g class="lg ${m ? 'b' : 'a'}"><path d="${m ? 'M44 35L52 40 54 44' : 'M22 35L14 40 12 44'}" stroke="#b02a1a" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const eye = (x, tx) => `<g class="cr-st"><path d="M${x} 23L${tx} 12" stroke="#e04432" stroke-width="2.2" stroke-linecap="round"/><g class="ey"><circle cx="${tx}" cy="10" r="4.2" fill="#fff" stroke="#b8241e" stroke-width=".6"/><circle class="cr-p" cx="${tx - 1.2}" cy="10.4" r="2" fill="#221"/><circle cx="${tx - 1.8}" cy="9.4" r=".7" fill="#fff"/></g></g>`;
  INV_SVG.crabe = `<svg viewBox="0 0 66 46"><defs><radialGradient id="ivCr" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ff9a7a"/><stop offset=".55" stop-color="#ef4a3a"/><stop offset="1" stop-color="#b8241e"/></radialGradient></defs>
    ${legs(0)}${legs(1)}<g class="cr-ey">${eye(29, 26)}${eye(37, 40)}</g>
    <ellipse cx="33" cy="30" rx="17" ry="10.5" fill="url(#ivCr)"/><ellipse cx="28" cy="25.4" rx="7" ry="2.8" fill="#fff" opacity=".25"/>
    <circle cx="40" cy="25" r="1.2" fill="#d63a2a"/><circle cx="43" cy="28" r=".9" fill="#d63a2a"/><circle cx="24" cy="27" r="1" fill="#d63a2a"/>
    <circle cx="24.6" cy="32.4" r="2.2" fill="#ff9a8a" opacity=".6"/><circle cx="41.4" cy="32.4" r="2.2" fill="#ff9a8a" opacity=".6"/><path class="cr-m" d="M30 33.4q3 2.6 6 0" stroke="#7a1410" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <g class="cr-c1">${claw}</g><g class="cr-c2"><g transform="translate(66 0) scale(-1 1)">${claw}</g></g></svg>`;
  // hérisson (1er mai)
  let sp = '';
  for (let i = 0; i < 15; i++) { const a = (-172 + i * 11.4) * Math.PI / 180, b1 = a - .1, b2 = a + .1, t = a + .26, r1 = 12, r2 = 21 + (i % 2) * 2;
    sp += `<path d="M${(37 + Math.cos(b1) * r1).toFixed(1)} ${(30 + Math.sin(b1) * r1).toFixed(1)}L${(37 + Math.cos(t) * r2).toFixed(1)} ${(30 + Math.sin(t) * r2).toFixed(1)}L${(37 + Math.cos(b2) * r1).toFixed(1)} ${(30 + Math.sin(b2) * r1).toFixed(1)}z" fill="${i % 2 ? '#5a3a24' : '#7a5236'}"/>`; }
  INV_SVG.herisson = `<svg viewBox="0 0 64 46"><g class="lg b"><path d="M42 38v5" stroke="#4a2e1c" stroke-width="3.4" stroke-linecap="round"/></g><g class="lg a"><path d="M24 38v5" stroke="#4a2e1c" stroke-width="3.4" stroke-linecap="round"/></g>
    <g class="hr-sp">${sp}<ellipse cx="38" cy="30" rx="18" ry="12.6" fill="#6a4630"/><path d="M28 22q8-5 18 0" stroke="#8a6448" stroke-width="1.2" fill="none" opacity=".7"/></g>
    <g class="lg a"><path d="M46 39v4.4" stroke="#5a3a24" stroke-width="3.4" stroke-linecap="round"/></g><g class="lg b"><path d="M28 39v4.4" stroke="#5a3a24" stroke-width="3.4" stroke-linecap="round"/></g>
    <g class="hd"><path d="M27 22C18 24 10 28 5.4 33.4 9 37.4 18 39 28 38z" fill="#f0d4ae"/><path d="M27 22C22 24 21 33 28 38" fill="#e0bc90" opacity=".6"/>
      <circle cx="24.6" cy="22.6" r="2.8" fill="#d9b48a"/><circle cx="24.6" cy="22.8" r="1.4" fill="#b88a64"/>
      <g class="ey"><circle cx="16.4" cy="28.4" r="2" fill="#1a1010"/><circle cx="15.8" cy="27.7" r=".7" fill="#fff"/></g><circle cx="18" cy="33" r="2.2" fill="#ff9aa8" opacity=".5"/>
      <g class="hr-ns"><circle cx="5.8" cy="33.4" r="2.4" fill="#2a1a14"/><circle cx="5.2" cy="32.6" r=".7" fill="#fff" opacity=".6"/></g><path d="M9.6 35.6q2 1.4 4 .4" stroke="#a07a5a" stroke-width=".8" fill="none"/></g></svg>`;
  let sb = '';
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, t = a + .2, r2 = 23 + (i % 2) * 3;
    sb += `<path d="M${(32 + Math.cos(a - .17) * 12).toFixed(1)} ${(30 + Math.sin(a - .17) * 12).toFixed(1)}L${(32 + Math.cos(t) * r2).toFixed(1)} ${(30 + Math.sin(t) * r2).toFixed(1)}L${(32 + Math.cos(a + .17) * 12).toFixed(1)} ${(30 + Math.sin(a + .17) * 12).toFixed(1)}z" fill="${i % 2 ? '#5a3a24' : '#7a5236'}"/><circle cx="${(32 + Math.cos(t) * (r2 - 2)).toFixed(1)}" cy="${(30 + Math.sin(t) * (r2 - 2)).toFixed(1)}" r=".8" fill="#d9b48a"/>`; }
  INV_SVG.herissonBoule = `<svg viewBox="0 0 64 46" overflow="visible"><g class="hr-b">${sb}<circle cx="32" cy="30" r="15" fill="#6a4630"/><path d="M24 22q8-6 16 0" stroke="#8a6448" stroke-width="1.2" fill="none" opacity=".7"/><circle cx="21" cy="36" r="2" fill="#2a1a14"/></g></svg>`;
  // poussin (Pâques)
  INV_SVG.poussin = `<svg viewBox="0 0 44 46"><defs><radialGradient id="ivPu" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff6b8"/><stop offset=".6" stop-color="#ffd84a"/><stop offset="1" stop-color="#f0b020"/></radialGradient></defs>
    <g class="lg a"><path d="M19 38v5M17 43.4h4.6" stroke="#ff9a2a" stroke-width="1.6" stroke-linecap="round"/></g><g class="lg b"><path d="M27 38v5M25 43.4h4.6" stroke="#ff9a2a" stroke-width="1.6" stroke-linecap="round"/></g>
    <path d="M35 25l6-3-2 6z" fill="#f0b020"/><circle cx="24" cy="29" r="12.4" fill="url(#ivPu)"/>
    <g class="pu-wg"><ellipse cx="28" cy="28" rx="7" ry="4.6" fill="#f5c42a" transform="rotate(-24 28 28)"/></g>
    <g class="hd"><circle cx="15" cy="17" r="9" fill="url(#ivPu)"/><path d="M14 8.4c-1-3 1-5 3-4-1 1.4 0 2.6 1 3.6M14 8.4c-2-2-5-1-5 1 1.6-.4 3 0 4 .8" stroke="#f0b020" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <g class="ey"><circle cx="11.6" cy="15.6" r="1.8" fill="#2a1a10"/><circle cx="11" cy="14.9" r=".6" fill="#fff"/></g><circle cx="13.6" cy="20.6" r="2" fill="#ff9ab0" opacity=".55"/>
      <path class="pu-bu" d="M6.4 17l-4.4 1.4 4.6 1z" fill="#ff9a2a"/><path class="pu-bl" d="M6.6 19.2l-3.6.4 3.8 1.4z" fill="#e8801a"/></g></svg>`;
  // poisson rouge dans son bocal (1er avril)
  INV_SVG.poissonrouge = `<svg viewBox="0 0 56 58"><defs><radialGradient id="ivPr" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#ffd08a"/><stop offset=".5" stop-color="#ff8a2a"/><stop offset="1" stop-color="#e0501a"/></radialGradient></defs>
    <path class="pr-wt" d="M5.6 21q11-3 22.4 0t22.4 0c3 4 4.4 8.4 4.4 13 0 12.6-11 20-26.8 20S1.2 46.6 1.2 34c0-4.6 1.4-9 4.4-13z" fill="rgba(90,180,255,.34)"/>
    <path d="M9 48q19-5 38 0-7 6-19 6S16 54 9 48z" fill="#f0d8a0"/><circle cx="16" cy="49" r="1.6" fill="#c8a070"/><circle cx="21" cy="50.4" r="1.2" fill="#a0b8c8"/><circle cx="38" cy="49.6" r="1.4" fill="#e0a0a0"/>
    <g class="pr-pl"><path d="M41 49c-3-6 3-9 0-15s2-9 0-12M45 49c2-5-2-8 1-13" stroke="#3aa860" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
    <g class="pr-sw"><g class="pr-f"><g class="pr-tl"><path d="M30 34l7-5.4-1.6 5.4 1.6 5.4z" fill="#ff7a1a"/></g><ellipse cx="23.4" cy="34" rx="8" ry="5.6" fill="url(#ivPr)"/><path d="M22 29q3-4 6 0" fill="#ff9a3a"/><path d="M22 38q2 3 4 0" fill="#ff9a3a"/>
      <g class="ey"><circle cx="18.6" cy="32.6" r="1.6" fill="#1a1010"/><circle cx="18.1" cy="32.1" r=".55" fill="#fff"/></g><path class="pr-mo" d="M15.6 35q-.8.6 0 1.2" stroke="#b03a10" stroke-width=".9" fill="none" stroke-linecap="round"/></g></g>
    <path d="M14 7h28v4c8 5 12.6 13.4 12.6 22.6 0 13-11.4 21.4-26.6 21.4S1.4 46.6 1.4 33.6C1.4 24.4 6 16 14 11z" fill="rgba(200,235,255,.12)" stroke="rgba(215,240,255,.85)" stroke-width="1.4"/>
    <ellipse cx="28" cy="7.4" rx="14.6" ry="2.4" fill="none" stroke="rgba(230,248,255,.95)" stroke-width="1.4"/><path d="M7 26c-2 4-2.4 9-1 13" stroke="#fff" stroke-width="2" opacity=".55" fill="none" stroke-linecap="round"/></svg>`;
})();
const PET_POSE_SET = { chat: PET_POSES, herisson: { r: 'herissonBoule' } };
const PET_W = { chat: 66, renne: 78, crabe: 62, herisson: 58, poussin: 42, poissonrouge: 50 };
const PET_SPEED = { chat: 46, renne: 62, crabe: 58, herisson: 40, poussin: 44, poissonrouge: 36 };
Object.assign(PET_ACTS, { crabe: ['clap', 'dig', 'bubble', 'dance', 'peek'], herisson: ['ball', 'pomme', 'fouine', 'dodo', 'pique'], poussin: ['peck', 'flap', 'cheep', 'shell', 'nod'], poissonrouge: ['swim', 'bulles', 'saut', 'bisou', 'cache'] });
const PET_APPLE = '<svg viewBox="0 0 20 20"><path d="M10 5C6 2 1 4 2 10s5 9 8 8c3 1 7-2 8-8S14 2 10 5z" fill="#e63946"/><path d="M10 5q0-3 2-4" stroke="#6a4a2a" stroke-width="1.4" fill="none"/><path d="M11 3q4-2 6 1-4 1-6-1z" fill="#4caf50"/><ellipse cx="6" cy="8" rx="1.6" ry="2.6" fill="#fff" opacity=".4"/></svg>';
const PET_SEEDS = '<svg viewBox="0 0 24 6"><g fill="#d9a441"><ellipse cx="3" cy="4" rx="1.4" ry=".9"/><ellipse cx="8" cy="3.4" rx="1.3" ry=".9"/><ellipse cx="13" cy="4.2" rx="1.4" ry=".9"/><ellipse cx="18" cy="3.6" rx="1.3" ry=".9"/><ellipse cx="22" cy="4.4" rx="1.2" ry=".8"/></g></svg>';
const PET_SHELL = '<svg viewBox="0 0 50 26"><path d="M3 6l5 4 5-5 5 5 5-5 5 5 5-5 5 5 5-5 4 4c0 10-9 17-22 17S3 16 3 6z" fill="#fffaf0" stroke="#e8dcc0" stroke-width="1"/><path d="M10 16q15 6 30 0" stroke="#ff9ac0" stroke-width="2" fill="none"/></svg>';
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
  const cat = id === 'chat', ren = id === 'renne', W = innerWidth, w = PET_W[id] || 60, PA = PET_ACTS[id] || PET_ACTS.renne, PS = PET_POSE_SET[id];
  const pool = PA.filter(a => a !== invWalk.last);
  const act = PA.includes(force) ? force : pool[Math.random() * pool.length | 0]; invWalk.last = act;
  const run = force ? false : Math.random() < .25;
  const el = document.createElement('button'); el.className = `inv-pet iv-${id}${run ? ' run' : ''}`; el.setAttribute('aria-label', invItem(id).name);
  el.style.bottom = invGround() + 'px';
  el.innerHTML = `<span class="pet-sh"></span><span class="pet-in"><span class="pet-w">${INV_SVG[id]}</span>${PS ? Object.entries(PS).map(([k, v]) => `<span class="pet-x pet-${k}">${INV_SVG[v]}</span>`).join('') : ''}</span>`;
  document.body.appendChild(el);
  const on = (...c) => el.classList.add(...c), off = (...c) => el.classList.remove(...c);
  const pose = k => { if (k) el.dataset.pose = k; else delete el.dataset.pose; };
  const go = (x, fast, then) => {
    const from = parseFloat(el.dataset.x), d = Math.abs(from - x) / ((PET_SPEED[id] || 56) * (fast ? 2.6 : 1));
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
    // lapin
    nibble: [[() => { el.insertAdjacentHTML('beforeend', `<span class="pet-carrot" style="animation-duration:${(S * .8 / 1000).toFixed(1)}s">${PET_CARROT}</span>`); on('lp-nib'); }, S * .8], [() => { off('lp-nib'); on('lp-up'); }, 1600], [() => { off('lp-up'); el.querySelector('.pet-carrot')?.remove(); }, 200]],
    wash: [[() => on('lp-sit'), 700], [() => on('lp-wash'), 3400], [() => { off('lp-wash'); on('lp-ears'); }, 2600], [() => { off('lp-ears'); on('lp-wash'); }, 2400], [() => off('lp-wash'), 600], [() => off('lp-sit'), 400]],
    binky: [[() => { on('lp-binky'); every(() => petFx(el, 'pet-st', '✦', 3, 900), 1200); }, 3600], [() => { stop(); off('lp-binky'); on('lp-sit'); }, 2200], [() => off('lp-sit'), 300]],
    snif: [[() => on('lp-snif'), 2400], [creep, 1800], [creep, 1800], [() => on('lp-sit'), 2000], [() => off('lp-snif', 'lp-sit'), 300]],
    loaf: [[() => on('lp-loaf'), 1200], [() => { on('lp-zz'); every(() => petFx(el, 'pet-z', 'z', 3, 2600), 3300); }, S], [() => { stop(); off('lp-zz'); el.querySelectorAll('.pet-z').forEach(z => z.remove()); }, 900], [() => off('lp-loaf'), 800]],
    // crabe
    clap: [[() => { on('cr-clap'); every(() => { petFx(el, 'pet-st', '✦', 2, 900); sound(() => { pop(2200, 0, .06); pop(2400, .16, .05); }); }, 900); }, 3600], [() => { stop(); off('cr-clap'); }, 400]],
    dig: [[() => { on('cr-dig'); every(() => petFx(el, 'pet-du', '•', 6, 800), 700); }, 2200], [() => { stop(); on('cr-hid'); }, S * .55], [() => off('cr-hid', 'cr-dig'), 900], [() => petFx(el, 'pet-du', '•', 8, 800), 500]],
    bubble: [[() => { on('cr-bub'); every(() => petFx(el, 'pet-bub', '○', 2, 2000), 650); }, S * .7], [() => { stop(); off('cr-bub'); }, 500]],
    dance: [[() => { on('cr-dance'); every(() => petFx(el, 'pet-st', '♪', 1, 1200), 700); }, 4600], [() => { stop(); off('cr-dance'); }, 400]],
    peek: [[() => on('cr-peek'), 4200], [() => { off('cr-peek'); petFx(el, 'pet-st', '?', 1, 1000); }, 1200]],
    // hérisson
    ball: [[() => pose('r'), 700], [() => on('hr-roll'), 2200], [() => off('hr-roll'), 1400], [() => pose(), 600]],
    pomme: [[() => el.insertAdjacentHTML('beforeend', `<span class="pet-apple">${PET_APPLE}</span>`), 1400], [() => on('a-sniff'), 1400], [() => { off('a-sniff'); pose('r'); }, 500], [() => on('hr-roll1'), 900],
      [() => { off('hr-roll1'); el.querySelector('.pet-apple')?.classList.add('stuck'); pose(); petFx(el, 'pet-st', '!', 1, 900); }, 2400]],
    fouine: [[() => { on('a-sniff'); every(() => petFx(el, 'pet-pf', '·', 3, 700), 900); }, 2400], [creep, 2400], [creep, 2400], [() => { stop(); off('a-sniff'); }, 500]],
    dodo: [[() => pose('r'), 900], [() => { on('hr-zz'); every(() => petFx(el, 'pet-z', 'z', 3, 2600), 3300); }, S], [() => { stop(); off('hr-zz'); el.querySelectorAll('.pet-z').forEach(z => z.remove()); pose(); }, 800]],
    pique: [[() => on('hr-pik'), 1600], [() => off('hr-pik'), 900], [() => on('hr-pik'), 1200], [() => off('hr-pik'), 500]],
    // poussin
    peck: [[() => { el.insertAdjacentHTML('beforeend', `<span class="pet-seeds">${PET_SEEDS}</span>`); on('pu-peck'); }, S * .7], [() => { off('pu-peck'); el.querySelector('.pet-seeds')?.classList.add('gone'); }, 600]],
    flap: [[() => { on('pu-flap'); every(() => petFx(el, 'pet-fe', '•', 3, 900), 800); }, 3000], [() => { stop(); off('pu-flap'); }, 500]],
    cheep: [[() => { on('pu-chp'); every(() => { petFx(el, 'pet-st', '♪', 1, 1100); sound(() => { tone(2600, 0, .09, { to: 3400, vol: .06 }); tone(2800, .14, .09, { to: 3600, vol: .05 }); }); }, 1100); }, 4000], [() => { stop(); off('pu-chp'); }, 400]],
    shell: [[() => { el.insertAdjacentHTML('beforeend', `<span class="pet-shell">${PET_SHELL}</span>`); on('pu-in'); }, S * .7], [() => { off('pu-in'); on('hop'); el.querySelector('.pet-shell')?.classList.add('gone'); }, 700], [() => off('hop'), 200]],
    nod: [[() => on('pu-nod'), 1500], [() => { on('pu-zz'); every(() => petFx(el, 'pet-z', 'z', 2, 2400), 3000); }, S * .7], [() => { stop(); off('pu-zz', 'pu-nod'); el.querySelectorAll('.pet-z').forEach(z => z.remove()); petFx(el, 'pet-st', '!', 1, 900); }, 900]],
    // poisson rouge
    swim: [[() => on('pr-swim'), S * .8], [() => off('pr-swim'), 400]],
    bulles: [[() => every(() => petFx(el, 'pet-bub', '○', 2, 2000), 600), S * .6], [() => stop(), 600]],
    saut: [[() => on('pr-jump'), 1300], [() => { petFx(el, 'pet-sp', '•', 8, 900); sound(() => { tone(700, 0, .12, { to: 200, vol: .08 }); }); }, 900], [() => { off('pr-jump'); on('pr-swim'); }, 3000], [() => off('pr-swim'), 300]],
    bisou: [[() => on('pr-kiss'), 900], [() => every(() => petFx(el, 'pet-ht', '♥', 1, 1200), 800), 3200], [() => { stop(); off('pr-kiss'); }, 700]],
    cache: [[() => on('pr-hide'), 3000], [() => on('pr-peek'), 1600], [() => off('pr-peek', 'pr-hide'), 600]],
    lie: [[() => on('lie1'), 900], [() => on('lie2'), 900], [() => on('doze'), S - 900], [() => off('doze'), 700], [() => off('lie2'), 900], [() => off('lie1'), 800]],
  };
  go(stopX, run, () => seq(ACTS[act], leave));
  el.onclick = () => {
    if (typeof haptic === 'function') haptic();
    if (el.classList.contains('a-nap')) { el.classList.remove('a-nap'); el.dataset.pose = 's'; el.querySelectorAll('.pet-z').forEach(z => z.remove()); petFx(el, 'pet-st', '!', 1, 900); return; }   // réveillé en sursaut
    if (el.classList.contains('doze')) { el.classList.remove('doze'); }
    ['hr-zz', 'pu-zz'].forEach(c => { if (el.classList.contains(c)) { el.classList.remove(c); el.querySelectorAll('.pet-z').forEach(z => z.remove()); petFx(el, 'pet-st', '!', 1, 900); } });
    if (el.classList.contains('lp-zz')) { el.classList.remove('lp-zz'); el.querySelectorAll('.pet-z').forEach(z => z.remove()); petFx(el, 'pet-st', '!', 1, 900); }
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    const hrt = document.createElement('i'); hrt.className = 'inv-heart'; hrt.textContent = ren ? '★' : '♥'; el.appendChild(hrt); setTimeout(() => hrt.remove(), 1100);
    if (ren) { el.classList.add('glow'); setTimeout(() => el.classList.remove('glow'), 1200); if (typeof jingle === 'function' && typeof actx !== 'undefined' && actx && state.settings.fxSound !== false) { try { jingle(0, .1); jingle(.14, .08); } catch (e) { /* audio */ } } }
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
    if (document.querySelector('.inv-det')) invDet(it.id);
  },
  'inv-det'(d) { invDet(d.id); },
  'inv-det-close'() { const el = document.querySelector('.inv-det'); if (!el) return; el.classList.add('out'); setTimeout(() => el.remove(), 250); if (ui.tab === 'inventaire') render(); },
  'inv-filter'(d) { ui.invF = ui.invF === d.f ? 'tout' : d.f; if (typeof haptic === 'function') haptic(); render(); },
  'inv-call'() { actions['inv-det-close'](); setTimeout(() => invWalk('x'), 300); },
  'inv-close'() { const un = document.querySelector('.inv-un'); if (un) { un.classList.add('out'); setTimeout(() => un.remove(), 300); } setTimeout(invNewYear, 700); },
  'inv-open'() { document.querySelector('.inv-un')?.remove(); ui.prevTab = ui.tab !== 'inventaire' ? ui.tab : ui.prevTab; ui.tab = 'inventaire'; ui.invF = 'tout'; render(); window.scrollTo(0, 0); },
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

/* ---------- v1.4 : un cadre de profil pour chaque objet de fête ----------
   Chaque cadre : anneau aux couleurs de la fête, petits motifs tout autour, et l'objet dessiné
   en médaillon (en bas, ou posé sur la photo pour le bonnet, la couronne, le masque, les lunettes). */
const ivInner = svg => svg.replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
/** Place un dessin <svg viewBox> centré en (x, y), largeur w, tourné de rot degrés. */
function ivPut(svg, x, y, w, rot = 0) {
  const m = svg.match(/viewBox="([^"]+)"/), vb = m ? m[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 40, 40], h = w * vb[3] / vb[2];
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)})"><svg x="${(-w / 2).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${vb.join(' ')}" overflow="visible">${ivInner(svg)}</svg></g>`;
}
function ivFrame(o, item) {
  const ring = o.tri
    ? `<circle cx="50" cy="50" r="53" fill="none" stroke="#e63946" stroke-width="5.4"/><circle cx="50" cy="50" r="53" fill="none" stroke="#2f5bff" stroke-width="5.4" stroke-dasharray="166.5 166.5" transform="rotate(90 50 50)"/><circle cx="50" cy="50" r="53" fill="none" stroke="#ffffff" stroke-width="5.4" stroke-dasharray="26 140.5" stroke-dashoffset="13" transform="rotate(90 50 50)"/>`
    : `<circle cx="50" cy="50" r="53" fill="none" stroke="${o.c[0]}" stroke-width="5.4"/>`;
  const glow = `<circle cx="50" cy="50" r="53" fill="none" stroke="${o.c[1]}" stroke-width="1.3" stroke-dasharray="${o.dash || '3 5'}" opacity=".85"/>`;
  const skip = o.skip || (o.b[1] > 80 ? [150, 210] : o.b[1] < 20 ? [-30, 30] : null);   // pas de motifs sous le médaillon
  const deco = ivRing(o.n || 12, 56, (x, y, a, i) => { const ang = ((a % 360) + 360) % 360, A = ang > 180 ? ang - 360 : ang;
    if (skip && ((A >= skip[0] && A <= skip[1]) || (ang >= skip[0] && ang <= skip[1]))) return ''; return ivPut(o.d(i), x, y, o.s || 11, o.rot === false ? 0 : a + (o.r || 0)); });
  const [bx, by, bw, br = 0] = o.b;
  return `<svg viewBox="-14 -14 128 128">${ring}${glow}${o.extra || ''}${deco}<g filter="drop-shadow(0 2px 2px rgba(0,0,0,.45))">${ivPut(item, bx, by, bw, br)}</g></svg>`;
}
function invMakeFrames() {
  if (typeof ftHeart !== 'function') return;
  const pick = (arr) => i => arr[i % arr.length];
  const egg = (a, b, c) => typeof pqEgg === 'function' ? pqEgg(a, b, c) : ftDot(a);
  const flower = (c, c2) => `<svg viewBox="-10 -10 20 20">${ftFlower(0, 0, 6, c, c2)}</svg>`;
  const S = {
    bonnet: { c: ['#c81d2c', '#ffffff'], dash: '6 4', d: () => ftFlake('#e8f4ff'), b: [24, 4, 58, -26], skip: [-80, -10] },
    globe: { c: ['#3a86c8', '#e0f4ff'], d: i => ftFlake(i % 2 ? '#e0f4ff' : '#9fd4ff'), b: [50, 103, 40] },
    etoile: { c: ['#1f7a3f', '#ffd23f'], d: pick([ftDot('#e63946'), ftDot('#ffd23f'), ftDot('#4d9fff'), ftDot('#ff8ad8')]), s: 9, b: [50, 101, 40] },
    couronne: { c: ['#b8860b', '#fff1b8'], d: () => ftStarS('#ffe08a'), s: 10, b: [50, -7, 50] },
    lumignon: { c: ['#7a3a1a', '#ffb35a'], d: pick([ftPetal('#e08a2e'), ftPetal('#c8501e'), ftPetal('#d9a93a')]), r: 90, b: [50, 102, 44] },
    lanterne: { c: ['#3a2a5a', '#ffb24a'], d: pick([ftDot('#ffb24a'), ftDot('#ffd98a', 6)]), s: 9, b: [86, 86, 40], skip: [100, 170] },
    feve: { c: ['#26307a', '#f2c14e'], d: pick([ftCrown('#f2c14e'), ftStarS('#ffe08a')]), s: 12, rot: false, b: [50, 103, 44] },
    poele: { c: ['#7a3e0e', '#f4c46a'], d: pick([ftDot('#f4d58a'), ftDot('#e8b45a')]), s: 10, b: [50, 102, 54] },
    haltcoeur: { c: ['#c2185b', '#ff9ac0'], d: pick([ftHeart('#ff4f7b'), ftHeart('#ffc8dc'), ftHeart('#e63946')]), s: 12, b: [50, 103, 42] },
    masque: { c: ['#5a1a9a', '#f2c14e'], d: pick([ftConf('#ff4f7b'), ftConf('#ffd23f'), ftConf('#5ce0ff'), ftConf('#7fe0a0'), ftConf('#c06bff')]), s: 10, b: [50, -6, 50] },
    poisson: { c: ['#1a6a9a', '#7fd8ff'], d: pick([ftFish('#ffb03b', '#ff7a3a'), ftFish('#ff7aa8', '#c2185b'), ftFish('#7fe0a0', '#2e8a4e')]), s: 15, r: -90, b: [50, 103, 42] },
    oeuf: { c: ['#3a8a6a', '#ffcf5a'], d: pick([egg('#ffcf5a', '#ff7aa8', '#5cc8ff'), egg('#8fe0b0', '#fff', '#ff7aa8'), egg('#ff9ac0', '#ffcf5a', '#fff'), egg('#9fd8ff', '#c06bff', '#ffcf5a')]), s: 10, b: [50, 101, 38] },
    muguet: { c: ['#2e7a44', '#f4fff6'], d: () => `<svg viewBox="0 0 24 36">${typeof muSprig === 'function' ? muSprig() : ''}</svg>`, s: 12, b: [50, 101, 40] },
    bleuet: { tri: 1, c: ['#1a2a6a', '#ffffff'], d: () => flower('#4a6cff', '#1a2a8a'), s: 11, b: [50, 101, 40] },
    cerfvolant: { c: ['#3a7ac8', '#ffffff'], d: () => `<svg viewBox="-24 -16 44 24">${ftCloud(0, 0, 1, '#ffffff')}</svg>`, s: 15, rot: false, b: [90, 6, 42, 20], skip: [20, 70] },
    bouquet: { c: ['#c2407a', '#ffc8dc'], d: pick([flower('#ff8ab8', '#ffe08a'), flower('#c8a0ff', '#fff'), flower('#ffb3cf', '#ff4f7b')]), s: 11, b: [50, 101, 42] },
    trophee: { c: ['#1a2a6a', '#f2c14e'], d: pick([ftStarS('#f2c14e'), ftStarS('#ffffff')]), s: 10, b: [50, 101, 40] },
    guitare: { c: ['#8a1aa8', '#5ce0ff'], d: pick([ftNote('#ff4fd8'), ftNote('#5ce0ff'), ftNote('#ffe14f')]), s: 11, rot: false, b: [92, 90, 46, -24], skip: [110, 160] },
    cocarde: { tri: 1, c: ['#1a2a6a', '#ffffff'], d: () => ftStarS('#ffffff'), s: 9, b: [50, 101, 38] },
    lunettes: { c: ['#e0702a', '#23b5d3'], d: pick([ftStarS('#ffd590'), ftDot('#ff6a5a'), ftDot('#23b5d3')]), s: 9, b: [50, 4, 54] },
  };
  for (const id in S) if (INV_SVG[id] && !INV_FRAMES[id]) { INV_FRAMES[id] = ivFrame(S[id], INV_SVG[id]); INV_SVG[id] = INV_FRAMES[id]; }
}
