/* ==========================================================================
   Fêtes du calendrier (v1.1) — moteur commun à 14 thèmes de saison :
   galette des rois, Chandeleur, Saint-Valentin, Mardi gras, poisson d'avril, Pâques,
   1er mai, 8 mai / 11 novembre, Ascension et Pentecôte, fête des mères, fête des pères,
   fête de la musique, 14 juillet, 15 août.
   Chaque thème (fetes-art.js) décrit : ses couleurs, son ciel, ses particules, sa guirlande,
   sa scène du bas, sa carte d'accueil (un geste par jour) et un objet à débloquer.
   Les dates sont dans core.js (seasonWins) : le thème s'active tout seul.
   ========================================================================== */
const FT = {};
const ftKey = () => { const t = document.documentElement.dataset.theme; return FT[t] ? t : ''; };
const ftStill = () => state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ftR = (a, b) => a + Math.random() * (b - a);
const ftF = n => +n.toFixed(1);
const ftRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ');
function ftHue(h) {   // teinte (°) d'une couleur hexadécimale
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (x * 60 + 360) % 360;
}
const ftUri = svg => `url("data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg xmlns=\'http://www.w3.org/2000/svg\' '))}")`;

/* ---------- petits dessins réutilisables (SVG) ---------- */
const ftHeart = (c, w = 18) => `<svg viewBox="0 0 20 18" width="${w}" height="${ftF(w * .9)}"><path d="M10 17C3 12 1 8.6 1 5.6A4.6 4.6 0 0 1 10 3.4 4.6 4.6 0 0 1 19 5.6C19 8.6 17 12 10 17z" fill="${c}"/><ellipse cx="5.6" cy="5.4" rx="1.6" ry="2.4" transform="rotate(-30 5.6 5.4)" fill="#fff" opacity=".45"/></svg>`;
const ftStarS = (c, w = 16) => `<svg viewBox="-10 -10 20 20" width="${w}" height="${w}"><path d="M0-9l2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L0 4.6l-5.4 3 1.2-6.1-4.5-4.2 6.1-.7z" fill="${c}"/></svg>`;
const ftPetal = (c, w = 14) => `<svg viewBox="0 0 12 16" width="${w}" height="${ftF(w * 1.33)}"><path d="M6 0C10 3 12 8 6 16 0 8 2 3 6 0z" fill="${c}"/><path d="M6 3v10" stroke="rgba(255,255,255,.45)" stroke-width=".7"/></svg>`;
const ftConf = (c, w = 10) => `<svg viewBox="0 0 10 6" width="${w}" height="${ftF(w * .6)}"><rect width="10" height="6" rx="1" fill="${c}"/></svg>`;
const ftDot = (c, w = 8) => `<svg viewBox="0 0 10 10" width="${w}" height="${w}"><circle cx="5" cy="5" r="4" fill="${c}"/><circle cx="3.6" cy="3.6" r="1.2" fill="#fff" opacity=".55"/></svg>`;
const ftNote = (c, w = 16) => `<svg viewBox="0 0 16 20" width="${w}" height="${ftF(w * 1.25)}"><path d="M6 15V2l8-2v13" stroke="${c}" stroke-width="2" fill="none"/><ellipse cx="4" cy="16" rx="3.6" ry="2.8" transform="rotate(-20 4 16)" fill="${c}"/><ellipse cx="12" cy="14" rx="3.6" ry="2.8" transform="rotate(-20 12 14)" fill="${c}"/></svg>`;
const ftFish = (c, c2, w = 22) => `<svg viewBox="0 0 26 14" width="${w}" height="${ftF(w * .54)}"><path d="M2 7C6 1 15 0 20 7 15 14 6 13 2 7z" fill="${c}"/><path d="M19 7l6-5v10z" fill="${c2}"/><circle cx="7" cy="6" r="1.2" fill="#0b2a4a"/><path d="M11 3q2 4 0 8M14.5 3.4q2 3.6 0 7.2" stroke="${c2}" stroke-width="1" fill="none"/></svg>`;
const ftFlake = (c, w = 10) => `<svg viewBox="-6 -6 12 12" width="${w}" height="${w}"><path d="M0-5v10M-4.3-2.5l8.6 5M-4.3 2.5l8.6-5" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/></svg>`;
const ftCrown = (c, w = 18) => `<svg viewBox="0 0 20 14" width="${w}" height="${ftF(w * .7)}"><path d="M1 13L2 3l4.5 4L10 1l3.5 6L18 3l1 10z" fill="${c}" stroke="rgba(120,80,0,.5)" stroke-width=".8"/><circle cx="10" cy="9" r="1.4" fill="#e63946"/><circle cx="5" cy="10" r="1" fill="#3ba7ff"/><circle cx="15" cy="10" r="1" fill="#2ec27e"/></svg>`;
/** Fleur à pétales ronds (cx, cy, r, couleur, cœur, nb de pétales). */
function ftFlower(cx, cy, r, c, h = '#ffd23f', n = 5) {
  let p = '';
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p += `<circle cx="${ftF(cx + Math.cos(a) * r * .62)}" cy="${ftF(cy + Math.sin(a) * r * .62)}" r="${ftF(r * .5)}" fill="${c}"/>`; }
  return p + `<circle cx="${cx}" cy="${cy}" r="${ftF(r * .36)}" fill="${h}"/>`;
}
const ftCloud = (x, y, s, c, o = 1, cls = '') => `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M-22 6a8 8 0 0 1 4-13 11 11 0 0 1 20-4 9 9 0 0 1 16 5 7 7 0 0 1 2 12z" fill="${c}"/></g>`;
const ftTree = (x, y, s, c, t = '#3a2a1e') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.6 0v-14h3.2V0z" fill="${t}"/><circle cy="-20" r="9" fill="${c}"/><circle cx="-6" cy="-15" r="6" fill="${c}"/><circle cx="6" cy="-15" r="6.4" fill="${c}"/><circle cx="-3" cy="-24" r="4" fill="#fff" opacity=".08"/></g>`;
const ftPine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-34L9-14H5L12 0H-12l7-14h-4z" fill="${c}"/></g>`;
/** Maison simple : x, y (bas gauche), largeur, hauteur, toit, mur, fenêtres éclairées ? */
function ftHouse(x, y, w, h, roof, wall, lit = '#ffd27a', n = 2) {
  let win = '';
  for (let i = 0; i < n; i++) win += `<rect x="${ftF(x + w * (i + 1) / (n + 1) - 2.4)}" y="${ftF(y - h * .62)}" width="4.8" height="5.4" rx=".6" fill="${lit}" class="ft-win" style="animation-delay:-${(i * 1.3 + x % 5).toFixed(1)}s"/>`;
  return `<path d="M${x} ${y}v-${h}h${w}v${h}z" fill="${wall}"/><path d="M${x - 3} ${y - h}l${w / 2 + 3} -${ftF(h * .55)} ${w / 2 + 3} ${ftF(h * .55)}z" fill="${roof}"/>${win}`;
}
/** Fanion triangulaire (pour guirlandes). */
const ftPennant = (c, c2, w = 13) => `<svg viewBox="0 0 12 15" width="${w}" height="${ftF(w * 1.25)}"><path d="M0 0h12L6 15z" fill="${c}"/><path d="M0 0h12L6 15z" fill="none" stroke="${c2}" stroke-width=".8"/><path d="M0 0h12v2.4H0z" fill="${c2}" opacity=".7"/></svg>`;
const ftBell = (c, w = 16) => `<svg viewBox="0 0 20 20" width="${w}" height="${w}"><path d="M10 2c-4 0-6 3-6 7v4l-2 3h16l-2-3V9c0-4-2-7-6-7z" fill="${c}"/><circle cx="10" cy="17.4" r="1.8" fill="${c}"/><path d="M6.4 6.6q1.6-2.6 3.6-2.6" stroke="#fff" stroke-width="1" opacity=".5" fill="none"/></svg>`;

/* ---------- déclaration d'un thème ---------- */
/** Cartes presque opaques : la lune, les cloches et les étoiles du ciel ne transparaissent plus à travers. */
const ftOp = (s, a = .97) => s.replace(/,\s*\.\d+\)$/, `,${a})`);
const FT_CSS = [];
function ftDef(k, c) {
  c.k = k; FT[k] = c;
  const p = c.pal, T = `:root[data-theme="${k}"]`, L = `:root[data-mode="light"][data-theme="${k}"]`;
  const ico = ftUri(c.icon);
  FT_CSS.push(`${T}{--accent:${p.a};--accent-rgb:${ftRgb(p.a)};--accent-2:${p.a2};--accent-3:${p.a3};--accent-4:${p.a4};--accent-5:${p.bg};--accent-ink:${p.ink};--img-hue:hue-rotate(${Math.round(ftHue(p.a) - 142)}deg) saturate(1.1);--bg:${p.bg};--card:${ftOp(p.card)};--card2:${ftOp(p.card2)}}
${L}{--accent:${p.la};--accent-rgb:${ftRgb(p.la)};--accent-2:${p.la2 || p.la};--bg:${p.lbg};--card:${p.lcard || 'rgba(255,255,255,.92)'};--card2:${p.lcard2 || 'rgba(244,240,248,.95)'}}
${T} body{background:transparent}
${T} .home-hero{background-color:var(--card);background-image:radial-gradient(90% 60% at 100% 0%,rgba(${ftRgb(p.a)},.22),transparent 65%),radial-gradient(80% 60% at 0% 100%,rgba(${ftRgb(p.a2)},.18),transparent 65%)}
${T}[data-mode="dark"] .topbar{background:linear-gradient(100deg,${c.top[0]},${c.top[1]} 50%,${c.top[2]})}
${T}[data-mode="dark"] .tabbar{background:linear-gradient(100deg,${c.top[2]},${c.top[1]} 50%,${c.top[0]})}
${T} .tabbar::before{content:'';position:absolute;left:0;right:0;top:-1px;height:1px;pointer-events:none;background:linear-gradient(90deg,transparent,${p.a} 25%,${p.a2} 75%,transparent);opacity:.85}
${T} .top-logo{filter:drop-shadow(0 0 6px rgba(${ftRgb(p.a)},.5))}
${T} #title{background:linear-gradient(180deg,${c.ttl[0]},${c.ttl[1]} 55%,${c.ttl[2]});-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 8px rgba(${ftRgb(p.a)},.3))}
${L} #title{background-image:linear-gradient(180deg,${p.la},${p.ld || p.la2 || p.la});filter:none}
${T} #title::after{content:'';display:inline-block;width:22px;height:22px;margin-left:8px;vertical-align:-3px;background:${ico} center/contain no-repeat}
${T}:not(.xl-still) #title::after{animation:ftSway 3.2s ease-in-out infinite alternate;transform-origin:50% 90%}
${T}[data-mode="dark"] .label{color:${c.lab || p.a};text-shadow:0 0 10px rgba(${ftRgb(p.a)},.25)}
${L} .label{color:${p.ld || p.la}}
${T} .label::before{width:13px;height:13px;border-radius:0;box-shadow:none;vertical-align:-1px;background:${ico} center/contain no-repeat}
${T} :is(.hh-k,.hero-k){color:${c.lab || p.a}}
${L} :is(.hh-k,.hero-k){color:${p.ld || p.la}}
${T} .btn.primary{background:linear-gradient(180deg,${c.btn[0]},${c.btn[1]} 50%,${c.btn[2]});color:${p.ink}}
${T} .btn.primary.big{box-shadow:0 0 18px -2px rgba(${ftRgb(p.a)},.5)}
${L} .btn.primary{background:linear-gradient(180deg,${p.la},${p.ld || p.la2 || p.la});color:#fff}
${T} .ws.done{background:radial-gradient(circle at 35% 30%,${c.btn[0]},${p.a} 50%,${c.btn[2]});box-shadow:inset 0 0 0 1.5px ${c.btn[0]},0 0 8px rgba(${ftRgb(p.a)},.5)}
${T} .ws.done :is(.ws-n,.ws-t){color:${p.ink}}
${T} .ftsky{background:${c.sky}}
${L} .ftsky{background:${c.skyL}}
${T} .ft-card{border-color:rgba(${ftRgb(p.a)},.4);background:radial-gradient(90% 70% at 50% 115%,rgba(${ftRgb(p.a)},.24),transparent 70%),linear-gradient(180deg,${ftOp(c.cardBg[0], 1)},${ftOp(c.cardBg[1], 1)})}
${L} .ft-card{background:radial-gradient(90% 70% at 50% 115%,rgba(${ftRgb(p.la)},.2),transparent 70%),${p.lcard || '#fff'}}
${T} .ftc-t{background-image:linear-gradient(180deg,${c.ttl[0]},${c.ttl[1]} 60%,${c.ttl[2]})}
${L} .ftc-t{background-image:linear-gradient(180deg,${p.la},${p.ld || p.la2 || p.la})}
${T} .ftc-k{color:${c.lab || p.a}}
${L} .ftc-k{color:${p.ld || p.la}}
${T} .ft-card .btn{background:linear-gradient(180deg,rgba(${ftRgb(p.a)},.28),rgba(${ftRgb(p.a)},.1));border:1px solid rgba(${ftRgb(p.a)},.6);color:${c.lab || p.a};box-shadow:0 0 16px -4px rgba(${ftRgb(p.a)},.6)}
${L} .ft-card .btn{color:${p.ld || p.la};border-color:rgba(${ftRgb(p.la)},.6);background:rgba(${ftRgb(p.la)},.1)}
${c.css || ''}`);
}

/* ---------- état : un geste par jour, objet au premier ---------- */
function ftState(k) {
  const box = DEMO ? ui : state.settings, cs = typeof curSeason === 'function' ? curSeason() : null, id = cs && cs.k === k ? cs.id : k + '-demo';
  box.ftDay = box.ftDay || {};
  if (!box.ftDay[k] || box.ftDay[k].id !== id) box.ftDay[k] = { id, d: [] };
  return box.ftDay[k];
}
const ftDoneToday = k => !DEMO && ftState(k).d.includes(todayISO());

/* ---------- ciel, particules, guirlande ---------- */
function ftSky(c) {
  let sky = document.querySelector('.ftsky');
  if (sky && sky.dataset.k !== (c && c.k)) { sky.remove(); sky = null; }
  if (!c) return;
  if (sky || !document.body) return;
  sky = document.createElement('div'); sky.className = 'ftsky'; sky.dataset.k = c.k; sky.setAttribute('aria-hidden', 'true');
  let h = c.skyx ? c.skyx() : '';
  for (let i = 0; i < (c.stars || 0); i++) h += `<b style="left:${ftR(0, 100).toFixed(1)}%;top:${ftR(0, 55).toFixed(1)}%;--s:${ftR(1, 2.4).toFixed(1)}px;animation-delay:-${ftR(0, 5).toFixed(1)}s"></b>`;
  sky.innerHTML = h; document.body.prepend(sky);
}
function ftParts(c) {
  let el = document.querySelector('.ft-parts');
  if (el && (!c || el.dataset.k !== c.k || ftStill())) { el.remove(); el = null; }
  if (!c || !c.parts || ftStill() || el || !document.body) return;
  const P = c.parts;
  el = document.createElement('div'); el.className = 'ft-parts ' + (P.dir || 'down'); el.dataset.k = c.k; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = Array.from({ length: P.n }, (_, i) => `<span style="left:${ftR(-4, 96).toFixed(1)}%;--dx:${ftR(-70, 70).toFixed(0)}px;animation-duration:${ftR(P.t[0], P.t[1]).toFixed(1)}s;animation-delay:-${ftR(0, P.t[1]).toFixed(1)}s;scale:${ftR(.6, 1.05).toFixed(2)}"><i class="${P.spin === false ? 'ns' : ''}" style="animation-duration:${ftR(2, 4).toFixed(1)}s">${P.items[i % P.items.length]}</i></span>`).join('');
  document.body.appendChild(el);
}
function ftGarland(c) {
  const n = Math.max(10, Math.round(innerWidth / 30)), G = c.gar;
  let h = `<svg class="ftg-tw" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 2Q12.5 10 25 3T50 3T75 3T100 2" stroke="${G.line}" stroke-width="1.3" fill="none" vector-effect="non-scaling-stroke"/></svg>`;
  for (let i = 0; i < n; i++) {
    const x = (i + .5) / n * 100, y = 2 + Math.abs(Math.sin(x / 100 * Math.PI * 4)) * 5;
    h += `<span class="ftg-i" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}px;animation-delay:-${ftR(0, 4).toFixed(1)}s">${G.items[i % G.items.length]}</span>`;
    if (G.bulbs && i % 2) h += `<b class="ftg-b" style="left:${(x + 50 / n).toFixed(1)}%;top:${(y + 3).toFixed(1)}px;--c:${G.bulbs[i % G.bulbs.length]};animation-delay:-${ftR(0, 3).toFixed(1)}s"></b>`;
  }
  return `<div class="ft-gar" data-k="${c.k}" aria-hidden="true">${h}</div>`;
}

/* ---------- scène du bas ---------- */
function ftScene() {
  const k = ftKey(); if (!k) return '';
  return `<div class="xscene fts fts-${k}" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">${FT[k].scene()}</svg></div>`;
}

/* ---------- carte de l'accueil ---------- */
function ftCard() {
  const k = ftKey(); if (!k) return '';
  const c = FT[k], C = c.card, st = ftState(k), cs = typeof curSeason === 'function' ? curSeason() : null;
  const isDay = cs && cs.k === k && cs.left === 0, tag = cs && cs.k === k ? cs.tag : '';
  const today = ftDoneToday(k), got = typeof invS === 'function' && invS().inv[c.item.id];
  const val = v => typeof v === 'function' ? v(isDay, tag) : v;
  const d = new Date(), line = C.lines[(d.getDate() + d.getMonth()) % C.lines.length];
  const XS = ftX(c), I2 = XS.find(x => !invS().inv[x.id]);
  const hint = !got ? `Ton premier geste débloque : <b>${c.item.name}</b>.${XS.length ? ' ' + XS.map((x, i) => `${i ? 'au' : 'Au'} ${x.at}e jour : <b>${x.name}</b>`).join(', ') + ' !' : ''}` : I2 ? `Encore ${Math.max(1, I2.at - st.d.length)} jour${I2.at - st.d.length > 1 ? 's' : ''} pour débloquer : <b>${I2.name}</b>.` : (C.hintGot || 'Objets débloqués. Reviens chaque jour pour le geste du jour.');
  const corners = c.corner ? `<span class="ftc-co l">${c.corner}</span><span class="ftc-co r">${c.corner}</span>` : '';
  return `<div class="card ft-card ftc-${k}">${corners}
    <div class="ftc-k">${val(C.k)}</div><div class="ftc-t">${val(C.t)}</div>
    <div class="ftc-art">${C.art()}</div>
    <p>${line}</p>
    <small class="muted ftc-h">${hint}${st.d.length ? ` · ${st.d.length} jour${st.d.length > 1 ? 's' : ''} cette saison` : ''}</small>
    ${today ? `<div class="ftc-done">${C.done}</div>` : `<button class="btn small" data-action="ft-act">${C.btn}</button>`}</div>`;
}
/** Objets en plus d'une fête (compagnons gagnés au 2e ou 3e jour), dans l'ordre. */
const ftX = c => [].concat(c.item2 || []).sort((a, b) => a.at - b.at);
/** Donne un objet précis (et le porte si l'emplacement est libre). */
function ftGive(id) {
  if (typeof invS !== 'function') return null;
  const st = invS(), it = invItem(id); if (!it || st.inv[id]) return null;
  st.inv[id] = Date.now(); if (!st.deco[it.slot]) st.deco[it.slot] = id;
  save(); invDeco(); return it;
}
function ftBurst(x, y, items, n = 16) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = document.createElement('div'); b.className = 'ft-burst'; b.setAttribute('aria-hidden', 'true'); b.style.cssText = `left:${x}px;top:${y}px`;
  b.innerHTML = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + ftR(-.2, .2), r = ftR(60, 130); return `<i style="--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r - 40).toFixed(0)}px;--r:${ftR(-260, 260).toFixed(0)}deg;animation-delay:${(i % 4 * .04).toFixed(2)}s">${items[i % items.length]}</i>`; }).join('');
  document.body.appendChild(b); setTimeout(() => b.remove(), 1700);
}
Object.assign(actions, {
  'ft-act'(d, btn) {
    const k = ftKey(); if (!k || ftDoneToday(k)) return;
    const c = FT[k], st = ftState(k), card = btn && btn.closest('.ft-card'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof haptic === 'function') haptic();
    st.d.push(DEMO ? 'demo-' + st.d.length : todayISO()); if (!DEMO) save();
    const it = ftGive(c.item.id) || ftX(c).filter(x => st.d.length >= x.at).map(x => ftGive(x.id)).find(Boolean) || null;
    if (btn) btn.disabled = true;
    if (card && !calm) {
      card.classList.add('go');
      const art = card.querySelector('.ftc-art'), r = (art || btn).getBoundingClientRect();
      setTimeout(() => ftBurst(r.left + r.width / 2, r.top + r.height / 2, c.parts ? c.parts.items : [ftStarS(c.pal.a)]), c.card.burstAt || 500);
    }
    if (c.card.fx) try { c.card.fx(card); } catch (e) { /* effet facultatif */ }
    if (typeof bell === 'function' && typeof actx !== 'undefined' && state.settings.fxSound !== false) { try { if (typeof unlockAudio === 'function') unlockAudio(); if (actx) c.notes.forEach((f, i) => bell(f, .15 + i * .13, 1.1, .1)); } catch (e) { /* audio */ } }
    setTimeout(() => { render(); if (it && typeof invUnlockFx === 'function') setTimeout(() => invUnlockFx(it), 400); else toast(c.card.toast || c.card.done.replace(/<[^>]+>/g, ''), 2600); }, calm ? 0 : (c.card.wait || 1800));
  },
});

/* ---------- mise en place ---------- */
function ftDeco() {
  const k = ftKey(), c = FT[k], bar = document.querySelector('.topbar');
  let g = bar && bar.querySelector('.ft-gar');
  if (g && (!c || g.dataset.k !== k)) { g.remove(); g = null; }
  ftSky(c); ftParts(c);
  if (c && bar && !g) bar.insertAdjacentHTML('beforeend', ftGarland(c));
  document.querySelectorAll('.ft-burst').forEach(e => { if (!c) e.remove(); });
  if (!c) document.querySelector('.ft-prank')?.remove();
}
/** Installe les styles et les sons / confettis des thèmes (appelé une fois, après fetes-art.js). */
function ftInstall() {
  const s = document.createElement('style'); s.id = 'ft-css'; s.textContent = FT_CSS.join('\n'); document.head.appendChild(s);
  for (const k in FT) {
    const c = FT[k];
    if (typeof FX_GLYPHS !== 'undefined') FX_GLYPHS[k] = c.fx;
    if (typeof FX_EMOJI !== 'undefined') FX_EMOJI[k] = c.fx[0];
    if (typeof PR_SOUNDS !== 'undefined' && typeof bell === 'function') PR_SOUNDS[k] = () => c.notes.forEach((f, i) => bell(f, i * .14, 1.2, .11));
    if (typeof INV !== 'undefined' && !INV.some(x => x.id === c.item.id)) {
      INV.push({ id: c.item.id, slot: 'profil', src: k, name: c.item.name, d: c.item.d });
      INV_SVG[c.item.id] = c.item.svg; INV_SRC[k] = c.item.src;
    }
    if (typeof INV !== 'undefined') ftX(c).forEach(x => { if (!INV.some(y => y.id === x.id)) INV.push({ id: x.id, slot: x.slot, src: k, name: x.name, d: x.d }); });
  }
  if (typeof invMakeFrames === 'function') invMakeFrames();
  ftDeco();
}
