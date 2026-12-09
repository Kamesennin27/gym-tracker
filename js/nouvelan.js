/* ==========================================================================
   Thème Nouvel An — décor complet (uniquement avec data-theme="nouvelan")
   Ciel de minuit avec petits feux d'artifice au loin, fanions dorés, ballons
   chiffres de l'année qui s'envolent, suspensions (boule à facettes, étoiles),
   ville illuminée en bas des pages avec horloge et coupes de champagne,
   carte « compte à rebours » / « Bonne année » sur l'accueil.
   ========================================================================== */
const NY_FOIL = ['#f5c451', '#e6e9f5', '#ffe08a', '#10183a', '#d9a63a', '#c9d2ea'];
const NY_FW = ['#ffd27a', '#ffc04d', '#fff1c2', '#ffffff', '#e6e9f5', '#ffb3d9', '#9fd8ff', '#c9a7ff'];
let nyBallTimer = 0, nyFwRaf = 0, nyLastLeft = null;
const nyIsOn = () => document.documentElement.dataset.theme === 'nouvelan';
const nyStill = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** L'année fêtée : en décembre, celle qui arrive ; en janvier, celle qui commence. */
const nyYear = () => { const d = new Date(); return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); };
const nyGreeting = () => { const d = new Date(); return d.getMonth() === 0 && d.getDate() <= 15; };

/* ---------- fanions dorés (barre du haut et carte du jour) ---------- */
function nyBunting(n, cls = '') {
  const seg = 100 / n; let d = 'M0 2', fl = '';
  for (let i = 0; i < n; i++) {
    const x0 = i * seg, xm = x0 + seg / 2, x1 = x0 + seg;
    d += ` Q${xm.toFixed(2)} 16 ${x1.toFixed(2)} 2`;
    [0.22, 0.5, 0.78].forEach((t, j) => {
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xm + t * t * x1, y = 2 * (1 - t) * t * 14 + 2;
      const k = (i * 3 + j) % NY_FOIL.length;
      fl += `<i class="nf f${k}" style="left:${x.toFixed(2)}%;top:${y.toFixed(1)}px;--d:-${((i * 3 + j) * .23).toFixed(2)}s"></i>`;
    });
    fl += `<b class="ns" style="left:${x1.toFixed(2)}%;--d:-${(i * .4).toFixed(1)}s"></b>`;
  }
  return `<div class="nyb ${cls}" aria-hidden="true"><svg viewBox="0 0 100 18" preserveAspectRatio="none"><path d="${d}"/></svg>${fl}</div>`;
}

/* ---------- suspensions de la carte du jour ---------- */
function nyOrnSVG(k) {
  if (k === 'disco') {
    let f = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      const x = 3 + c * 5.4, y = 3 + r * 5.4, dx = x + 2.7 - 18, dy = y + 2.7 - 18;
      if (dx * dx + dy * dy > 15.5 * 15.5) continue;
      f += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="4.8" height="4.8" fill="${['#e9edf7', '#b7c0d6', '#8c97b3', '#fff6d8'][(r * 7 + c * 3) % 4]}" class="df" style="animation-delay:-${((r + c) * .17).toFixed(2)}s"/>`;
    }
    return `<svg viewBox="0 0 36 40"><rect x="15" y="0" width="6" height="4" rx="1" fill="#d9a63a"/><g transform="translate(0 4)"><circle cx="18" cy="18" r="17" fill="#5d6680"/>${f}<circle cx="18" cy="18" r="17" fill="none" stroke="#2c3350" stroke-width="1"/><circle cx="12" cy="11" r="4" fill="#fff" opacity=".55"/></g></svg>`;
  }
  if (k === 'star' || k === 'star2') {
    const c = k === 'star' ? ['#ffe08a', '#d9a63a'] : ['#f2f4fa', '#a9b3cc'];
    return `<svg viewBox="0 0 30 30"><path d="M15 1.5l3.7 8 8.7 1-6.4 6 1.7 8.6L15 20.8l-7.7 4.3 1.7-8.6-6.4-6 8.7-1z" fill="${c[0]}" stroke="${c[1]}" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 5l2.4 5.3" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/></svg>`;
  }
  if (k === 'ball') return `<svg viewBox="0 0 30 34"><rect x="12" y="0" width="6" height="4" rx="1" fill="#d9a63a"/><circle cx="15" cy="19" r="13" fill="#10183a" stroke="#f5c451" stroke-width="1.4"/><path d="M3 17q12 6 24 0M4 23q11 5 22 0" stroke="#f5c451" stroke-width="1.3" fill="none"/>${[[9, 13], [15, 11], [21, 13], [11, 27], [19, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#ffe08a"/>`).join('')}<circle cx="10" cy="14" r="3" fill="#fff" opacity=".35"/></svg>`;
  if (k === 'clock') return `<svg viewBox="0 0 30 34"><rect x="12" y="0" width="6" height="4" rx="1" fill="#d9a63a"/><circle cx="15" cy="19" r="13" fill="#fff6dc" stroke="#d9a63a" stroke-width="2.4"/>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${(15 + Math.sin(a) * 10).toFixed(1)}" cy="${(19 - Math.cos(a) * 10).toFixed(1)}" r="${i % 3 ? .7 : 1.2}" fill="#8a6514"/>`; }).join('')}<path d="M15 19V10.5M15 19l-1.5-5" stroke="#10183a" stroke-width="1.6" stroke-linecap="round"/><circle cx="15" cy="19" r="1.4" fill="#c0392b"/></svg>`;
  if (k === 'flute') return `<svg viewBox="0 0 24 44"><path d="M5 2h14l-2.2 17a4.8 4.8 0 0 1-9.6 0z" fill="rgba(255,255,255,.18)" stroke="#e8ecf6" stroke-width="1.1"/><path d="M6.2 9h11.6l-1.5 10a4.3 4.3 0 0 1-8.6 0z" fill="#f5c451"/><circle class="bub" cx="10" cy="17" r=".9" fill="#fff"/><circle class="bub b2" cx="13.5" cy="15" r=".8" fill="#fff"/><circle class="bub b3" cx="12" cy="18" r=".7" fill="#fff"/><path d="M12 24v13M7 40h10" stroke="#e8ecf6" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  return '';
}
const NY_ORNS = [['disco', 50, 8, 38], ['star', 9, 4, 22], ['ball', 20, 20, 21], ['flute', 31, 6, 15], ['star2', 70, 16, 19], ['clock', 81, 4, 22], ['star', 92, 18, 18]];
function nyHang() {
  return `<div class="orns ny" aria-hidden="true">${NY_ORNS.map(([k, x, l, z], i) =>
    `<span class="orn ny-${k}" style="left:${x}%;--l:${l}px;--z:${z}px;--t:-${(i * .7).toFixed(1)}s;--a:${(2.6 + (i % 3) * .5).toFixed(1)}s">${nyOrnSVG(k)}</span>`).join('')}</div>`;
}

/* ---------- ville illuminée en bas des pages ---------- */
function nyScene() {
  const d = new Date(), hA = ((d.getHours() % 12) + d.getMinutes() / 60) * 30, mA = d.getMinutes() * 6;
  let b = '', win = '', seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  // immeubles (silhouette bleu nuit) + fenêtres dorées
  const B = [[0, 38, 120], [36, 30, 92], [64, 42, 138], [104, 26, 104], [128, 34, 80], [226, 30, 96], [254, 40, 128], [292, 28, 86], [318, 36, 116], [352, 40, 98]];
  B.forEach(([x, w, h], i) => {
    const y = 200 - h;
    b += `<rect x="${x}" y="${y}" width="${w}" height="${h + 30}" fill="${i % 2 ? '#141c44' : '#0f1636'}"/>`;
    if (i === 2 || i === 6) b += `<path d="M${x + w / 2} ${y - 16}v16" stroke="#2a3466" stroke-width="2"/><circle class="ny-blink" cx="${x + w / 2}" cy="${y - 17}" r="2" fill="#ff5c6a"/>`;
    for (let yy = y + 8; yy < 196; yy += 11) for (let xx = x + 5; xx < x + w - 6; xx += 9) {
      if (rnd() < .45) win += `<rect x="${xx}" y="${yy}" width="5" height="6" rx=".8" class="ny-win" style="animation-delay:-${(rnd() * 6).toFixed(1)}s"/>`;
    }
  });
  // tour de l'horloge (au centre), à l'heure réelle
  const tower = `<g transform="translate(195 0)">
    <path d="M-30 230V108h60v122z" fill="#18224f"/><path d="M-36 110h72l-6-10h-60z" fill="#222d63"/>
    <path d="M-24 100V70h48v30z" fill="#1c2658"/><path d="M-28 72L0 30 28 72z" fill="#222d63"/><path d="M0 30V14" stroke="#d9a63a" stroke-width="2"/><circle cx="0" cy="12" r="3.2" fill="#ffe08a" class="ny-top"/>
    <circle cx="0" cy="86" r="17" fill="#fff3c9" stroke="#d9a63a" stroke-width="3" class="ny-face"/>
    ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${(Math.sin(a) * 13).toFixed(1)}" cy="${(86 - Math.cos(a) * 13).toFixed(1)}" r="${i % 3 ? .8 : 1.5}" fill="#6b4c0f"/>`; }).join('')}
    <path d="M0 86V76" stroke="#10183a" stroke-width="2.4" stroke-linecap="round" transform="rotate(${hA.toFixed(1)} 0 86)"/>
    <path d="M0 86V72" stroke="#10183a" stroke-width="1.5" stroke-linecap="round" transform="rotate(${mA} 0 86)"/>
    <circle cx="0" cy="86" r="1.8" fill="#c0392b"/>
    ${[124, 144, 164].map(y => `<rect x="-20" y="${y}" width="8" height="11" rx="4" class="ny-win"/><rect x="-4" y="${y}" width="8" height="11" rx="4" class="ny-win"/><rect x="12" y="${y}" width="8" height="11" rx="4" class="ny-win"/>`).join('')}</g>`;
  // bouquets de feu d'artifice au-dessus de la ville (animés en CSS)
  const burst = (x, y, r, c, delay, n = 14) => `<g class="ny-burst" transform="translate(${x} ${y})" style="--c:${c};animation-delay:${delay}s"><g class="nbi">${Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return `<path d="M${(Math.cos(a) * r * .35).toFixed(1)} ${(Math.sin(a) * r * .35).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}"/><circle cx="${(Math.cos(a) * r * 1.12).toFixed(1)}" cy="${(Math.sin(a) * r * 1.12).toFixed(1)}" r="1.3"/>`; }).join('')}</g></g>`;
  // coupes qui trinquent (premier plan)
  const flute = (x, rot) => `<g transform="translate(${x} 150) rotate(${rot} 0 40)"><path d="M-7 0h14l-2.6 24a4.5 4.5 0 0 1-8.8 0z" fill="rgba(255,255,255,.16)" stroke="#eef1fa" stroke-width="1.2"/><path d="M-5.8 7h11.6l-1.9 16a3.9 3.9 0 0 1-7.8 0z" fill="#f5c451"/><circle class="bub" cx="-1.5" cy="19" r="1" fill="#fff"/><circle class="bub b2" cx="2" cy="17" r=".9" fill="#fff"/><circle class="bub b3" cx="0" cy="21" r=".8" fill="#fff"/><path d="M0 29v15M-6 45h12" stroke="#eef1fa" stroke-width="1.8" stroke-linecap="round"/></g>`;
  return `<div class="xscene nys" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">
    <defs><linearGradient id="nyRiver" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1b2556"/><stop offset="1" stop-color="#0a0f26"/></linearGradient></defs>
    ${burst(70, 52, 26, '#ffd27a', 0)}${burst(318, 40, 30, '#ffb3d9', 1.6)}${burst(250, 70, 18, '#9fd8ff', 3.1, 12)}${burst(130, 30, 20, '#fff1c2', 4.4, 12)}
    ${b}${win}${tower}
    <rect x="0" y="200" width="390" height="30" fill="url(#nyRiver)"/>
    ${[40, 110, 195, 280, 350].map((x, i) => `<rect class="ny-ref" x="${x - 10}" y="${206 + (i % 2) * 7}" width="20" height="1.6" rx=".8" fill="#ffd27a" style="animation-delay:-${i * .6}s"/>`).join('')}
    <g class="ny-toast">${flute(330, -14)}${flute(352, 14)}<path class="ny-tchin" d="M341 146l2-6 2 6 6 2-6 2-2 6-2-6-6-2z" fill="#fff6d0"/></g>
  </svg></div>`;
}

/* ---------- ciel de minuit + petits feux d'artifice au loin ---------- */
function nySky(on) {
  let sky = document.querySelector('.nysky');
  if (!on) { if (sky) sky.remove(); cancelAnimationFrame(nyFwRaf); nyFwRaf = 0; return; }
  if (!sky && document.body) {
    sky = document.createElement('div'); sky.className = 'nysky'; sky.setAttribute('aria-hidden', 'true');
    let h = '<canvas></canvas><i class="shoot"></i><i class="shoot s2"></i>';
    ['#f5c451', '#e6e9f5', '#ffd27a', '#c9a7ff', '#f5c451', '#9fd8ff', '#ffe08a'].forEach((c, i) => { h += `<u style="--c:${c};left:${(i * 15 + Math.random() * 8).toFixed(0)}%;top:${(10 + Math.random() * 80).toFixed(0)}%;--z:${(90 + Math.random() * 120).toFixed(0)}px;animation-delay:-${(i * 2.3).toFixed(1)}s"></u>`; });
    for (let i = 0; i < 50; i++) h += `<b style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 70).toFixed(1)}%;--s:${(1 + Math.random() * 1.8).toFixed(1)}px;animation-delay:-${(Math.random() * 4).toFixed(1)}s;animation-duration:${(1.5 + Math.random() * 2.5).toFixed(1)}s"></b>`;
    sky.innerHTML = h; document.body.prepend(sky);
  }
  if (nyStill()) { cancelAnimationFrame(nyFwRaf); nyFwRaf = 0; const c = sky && sky.querySelector('canvas'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); return; }
  if (!nyFwRaf) nyAmbient(sky.querySelector('canvas'));
}
function nyAmbient(cv) {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  fit(); addEventListener('resize', fit);
  const g = cv.getContext('2d'), P = [], R = [];
  let next = performance.now() + 900, prev = performance.now();
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const light = () => document.documentElement.dataset.mode === 'light';
  const launch = () => {
    const W = cv.width, H = cv.height;
    R.push({ x: rand(.1, .9) * W, y: H * .62, ty: rand(.1, .36) * H, vx: rand(-.25, .25) * dpr, c: pick(NY_FW), k: pick(['peony', 'peony', 'ring', 'willow', 'willow', 'crackle', 'heart']) });
  };
  const explode = r => {
    const n = r.k === 'ring' ? 36 : r.k === 'heart' ? 40 : 54, sp = (r.k === 'willow' ? 1.5 : 2.1) * dpr;
    const c2 = Math.random() < .4 ? pick(NY_FW) : r.c;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      let vx, vy;
      if (r.k === 'heart') { const t = a; vx = 16 * Math.sin(t) ** 3 / 16 * sp; vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * sp; }
      else { const s = r.k === 'ring' ? sp : sp * rand(.35, 1); vx = Math.cos(a) * s; vy = Math.sin(a) * s; }
      P.push({ x: r.x, y: r.y, vx, vy, life: 1, dec: r.k === 'willow' ? rand(.006, .009) : rand(.011, .017), c: i % 3 ? r.c : c2, g: r.k === 'willow' ? .022 : .03, w: r.k === 'willow', cr: r.k === 'crackle' });
    }
  };
  (function frame(now) {
    if (!nyIsOn() || nyStill() || !cv.isConnected) { nyFwRaf = 0; removeEventListener('resize', fit); g.clearRect(0, 0, cv.width, cv.height); return; }
    nyFwRaf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(3, (now - prev) / 16.67); prev = now;
    if (now > next) { launch(); if (Math.random() < .25) setTimeout(launch, 260); next = now + rand(2200, 4800); }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${.2 * dt})`; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = light() ? 'source-over' : 'lighter';
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i]; r.y -= 3.2 * dpr * dt; r.x += r.vx * dt;
      g.fillStyle = '#ffe9b0'; g.globalAlpha = .8; g.fillRect(r.x - dpr * .7, r.y, dpr * 1.4, dpr * 4);
      if (r.y <= r.ty) { explode(r); R.splice(i, 1); }
    }
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.vx *= p.w ? .975 : .965; p.vy = p.vy * (p.w ? .975 : .965) + p.g * dpr * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.dec * dt;
      if (p.life <= 0) { P.splice(i, 1); continue; }
      if (p.cr && p.life < .45 && Math.random() < .5) continue;   // crépitement
      g.globalAlpha = Math.min(1, p.life * 1.4) * (light() ? .5 : .85);
      g.fillStyle = light() ? '#b8862b' : p.c;
      const s = (p.w ? 1.3 : 1.6) * dpr;
      g.beginPath(); g.arc(p.x, p.y, s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  })(performance.now());
}

/* ---------- ballons chiffres de l'année qui s'envolent ---------- */
function nyBalloonSVG(y) {
  const digits = String(y).split('');
  const W = digits.length * 46 + 10;
  const ds = digits.map((c, i) => {
    const x = 28 + i * 46, dy = [0, 9, 3, 11][i % 4];
    return `<g transform="translate(${x} ${dy})">
      <path d="M0 74q${i % 2 ? 6 : -6} 18 ${(W / 2 - x) * .7} 46" stroke="#e9dcb0" stroke-width="1" fill="none"/>
      <text x="0" y="66" text-anchor="middle" font-size="76" font-weight="900" font-family="'Arial Rounded MT Bold','Nunito',system-ui,sans-serif" fill="#a87a1c" stroke="#a87a1c" stroke-width="10" stroke-linejoin="round">${c}</text>
      <text x="0" y="66" text-anchor="middle" font-size="76" font-weight="900" font-family="'Arial Rounded MT Bold','Nunito',system-ui,sans-serif" fill="url(#nyFoil)" stroke="#fff3c4" stroke-width="1.6" stroke-linejoin="round">${c}</text>
      <path d="M-6 74l6 5 6-5z" fill="#a87a1c"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} 150" width="${W * .62}" height="${150 * .62}"><defs><linearGradient id="nyFoil" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".35" stop-color="#f5c451"/><stop offset=".6" stop-color="#d9a63a"/><stop offset=".8" stop-color="#ffe08a"/><stop offset="1" stop-color="#b8862b"/></linearGradient></defs>
    ${ds}<path d="M${W / 2 - 4} 118l4 8 4-8z" fill="#d9a63a"/><circle cx="${W / 2}" cy="128" r="2.4" fill="#d9a63a"/></svg>`;
}
function nyBalloons() {
  clearTimeout(nyBallTimer);
  if (!nyIsOn() || nyStill()) { const e = document.querySelector('.nyball'); if (e) e.remove(); return; }
  if (document.hidden) { nyBallTimer = setTimeout(nyBalloons, 8000); return; }
  let el = document.querySelector('.nyball');
  if (!el) {
    el = document.createElement('button'); el.className = 'nyball'; el.setAttribute('aria-label', 'Ballons de la nouvelle année');
    el.onclick = () => {
      el.classList.add('pop'); haptic();
      toast(`🎈 Bonne année ${nyYear()} ! Que tes charges montent aussi haut que ces ballons.`, 3200);
      if (typeof confetti === 'function') confetti();
    };
    el.addEventListener('animationend', e => { if (e.target === el) el.classList.remove('fly', 'pop'); });
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="nyb-in">${nyBalloonSVG(nyYear())}</div>`;
  el.style.setProperty('--x', (8 + Math.random() * 40).toFixed(0) + 'vw');
  nyBalloons.n = (nyBalloons.n || 0) + 1;
  el.classList.toggle('far', nyBalloons.n > 1);
  el.classList.remove('fly', 'pop'); void el.offsetWidth; el.classList.add('fly');
  nyBallTimer = setTimeout(nyBalloons, 50000 + Math.random() * 30000);
}

/* ---------- branchement sur le thème ---------- */
function nyDeco() {
  const on = nyIsOn();
  const bar = document.querySelector('.topbar');
  let top = bar && bar.querySelector('.nyb-top');
  if (!on) {
    if (top) top.remove(); nySky(false); clearTimeout(nyBallTimer);
    document.querySelectorAll('.nyball').forEach(e => e.remove()); return;
  }
  if (bar && !top) bar.insertAdjacentHTML('beforeend', nyBunting(Math.max(5, Math.round(innerWidth / 70)), 'nyb-top'));
  nySky(true);
  clearTimeout(nyBallTimer); nyBallTimer = setTimeout(nyBalloons, nyBalloons.n ? 30000 : 4000);
}

/* ---------- carte de l'accueil : compte à rebours / bonne année ---------- */
function nyTarget() { return new Date(nyYear(), 0, 1).getTime(); }
function nyParts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
}
function nyCard() {
  if (!nyIsOn()) return '';
  const y = nyYear();
  const ss = state.sessions.filter(s => new Date(s.start).getFullYear() === (nyGreeting() ? y : y - 1));
  if (nyGreeting()) {
    const n = ss.length;
    return `<div class="card ny-card hello"><div class="nyc-k">🥂 Bonne année</div><div class="nyc-y">${y}</div>
      <p>${n ? `Déjà ${plural(n, 'séance')} cette année. Belle lancée, continue comme ça !` : 'Ta première séance de l\'année t\'attend. Nouvelle année, nouveaux records !'}</p>
      <button class="btn small" data-action="ny-fw">🎆 Revoir le feu d'artifice</button></div>`;
  }
  const [d, h, m, s] = nyParts(nyTarget() - Date.now());
  const tile = (v, l, k) => `<span class="nyc-u"><b data-u="${k}">${String(v).padStart(2, '0')}</b><small>${l}</small></span>`;
  return `<div class="card ny-card"><div class="nyc-k">⏳ Compte à rebours</div>
    <div class="nyc-t">${tile(d, 'jours', 'd')}${tile(h, 'heures', 'h')}${tile(m, 'min', 'm')}${tile(s, 'sec', 's')}</div>
    <p>Avant ${y}. ${ss.length ? `Tu as fait ${plural(ss.length, 'séance')} en ${y - 1} : finis l'année en beauté 💪` : `Finis ${y - 1} en beauté 💪`}</p>
    <button class="btn small" data-action="ny-fw">🎆 Lancer un feu d'artifice</button></div>`;
}
setInterval(() => {
  const t = document.querySelector('.nyc-t'); if (!t) { nyLastLeft = null; return; }
  const left = nyTarget() - Date.now(), P = nyParts(left);
  ['d', 'h', 'm', 's'].forEach((k, i) => { const e = t.querySelector(`[data-u="${k}"]`); const v = String(P[i]).padStart(2, '0'); if (e && e.textContent !== v) { e.textContent = v; e.classList.remove('tick'); void e.offsetWidth; e.classList.add('tick'); } });
  t.closest('.ny-card').classList.toggle('final', left > 0 && left <= 10000);
  if (nyLastLeft !== null && nyLastLeft > 0 && left <= 0) {   // minuit !
    try { localStorage.setItem('gt-ny-' + todayISO(), '1'); } catch (e) { /* rien */ }
    if (typeof fireworks === 'function') fireworks(27000, null, 'ny');
    toast(`🎆 Bonne année ${new Date().getFullYear()} !`, 4000);
    setTimeout(() => { if (typeof render === 'function') render(); }, 400);
  }
  nyLastLeft = left;
}, 1000);

Object.assign(actions, {
  'ny-fw'() { if (typeof unlockAudio === 'function') unlockAudio(); if (typeof fireworks === 'function') fireworks(27000, null, 'ny'); haptic(); },
});
nyDeco();
