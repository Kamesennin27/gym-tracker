/* ==========================================================================
   Inventaire : objets de décoration uniques, débloqués pendant les fêtes,
   qu'on peut porter quand on veut (tous thèmes, toute l'année).
   - « tete » : se pose sur le logo en haut de l'écran ;
   - « carte » : trône sur la carte du jour ;
   - « compagnon » : passe de temps en temps en bas de l'écran.
   Stockage : state.settings.inv = { id: date }, state.settings.deco = { slot: id }.
   ========================================================================== */
const INV_SLOTS = { tete: 'Logo', carte: 'Carte du jour', compagnon: 'Compagnon' };
const INV_SRC = { noel: 'Cadeau du père Noël, le 25 décembre', halloween: '« Un bonbon ou un sort ? » le soir du 31 octobre', nouvelan: 'Le 1er janvier, en ouvrant l\'app' };
const INV_SVG = {
  bonnet: `<svg viewBox="0 0 42 32"><defs><linearGradient id="ivH" x1="0" x2="1"><stop offset="0" stop-color="#b3121f"/><stop offset=".5" stop-color="#e63946"/><stop offset="1" stop-color="#a10f1b"/></linearGradient></defs>
    <path d="M5 23C7 10 19 2 31 6c4 2 6 6 5 11-4-3-8-4-12-2-6 2-10 5-12 9z" fill="url(#ivH)"/><path d="M12 20c4-6 10-10 17-11" stroke="#ff8a95" stroke-width="1.4" fill="none" opacity=".6" stroke-linecap="round"/>
    <rect x="2" y="20" width="28" height="9" rx="4.5" fill="#fbfbff"/><path d="M5 23.5h3M10 25.5h3M15 23h3M20 25.5h3M25 23.5h3" stroke="#d8e2f0" stroke-width="1.3" stroke-linecap="round"/>
    <circle cx="36" cy="18" r="5" fill="#fbfbff"/><circle cx="34.6" cy="16.6" r="1.6" fill="#fff"/><circle cx="37.4" cy="19.6" r="1.2" fill="#d8e2f0"/></svg>`,
  couronne: `<svg viewBox="0 0 42 30"><defs><linearGradient id="ivC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#f5c451"/><stop offset="1" stop-color="#b8860b"/></linearGradient></defs>
    <path d="M5 26L3 7l9 8 9-13 9 13 9-8-2 19z" fill="url(#ivC)" stroke="#8a6508" stroke-width=".8" stroke-linejoin="round"/><rect x="4.4" y="23" width="33.2" height="5.4" rx="1.6" fill="#d4a017" stroke="#8a6508" stroke-width=".8"/>
    <circle cx="3" cy="7" r="2" fill="#fff1a8"/><circle cx="21" cy="2.4" r="2.2" fill="#fff1a8"/><circle cx="39" cy="7" r="2" fill="#fff1a8"/>
    <circle cx="13" cy="25.7" r="1.6" fill="#e63946"/><circle cx="21" cy="25.7" r="1.9" fill="#3b82f6"/><circle cx="29" cy="25.7" r="1.6" fill="#22c55e"/><path d="M21 9l2.4 5-2.4 5-2.4-5z" fill="#e63946"/></svg>`,
  globe: `<svg viewBox="0 0 48 58"><defs><clipPath id="ivGc"><circle cx="24" cy="24" r="19"/></clipPath><radialGradient id="ivGg" cx=".32" cy=".28"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#dff1ff" stop-opacity=".12"/><stop offset="1" stop-color="#9fd0ff" stop-opacity=".4"/></radialGradient>
    <linearGradient id="ivGb" x1="0" x2="1"><stop offset="0" stop-color="#5a2a10"/><stop offset=".5" stop-color="#9a5326"/><stop offset="1" stop-color="#4a220c"/></linearGradient></defs>
    <g clip-path="url(#ivGc)"><rect width="48" height="48" fill="#17345a"/><path d="M4 33q20-9 40 0v12H4z" fill="#eef6ff"/>
    <path d="M15 33l5-14 5 14z" fill="#1f7a3f"/><path d="M16.4 28l3.6-6 3.6 6z" fill="#2a9a50"/><rect x="19" y="33" width="2" height="2.6" fill="#6b3a16"/><circle cx="20" cy="18.6" r="1.2" fill="#ffd23f"/>
    <g fill="#3a4256"><rect x="26" y="31" width="12" height="1.5" rx=".7"/><rect x="26.4" y="28.6" width="2.4" height="6.4" rx=".6"/><rect x="35.2" y="28.6" width="2.4" height="6.4" rx=".6"/></g>
    <g class="iv-sn" fill="#fff">${Array.from({ length: 14 }, (_, i) => `<circle cx="${(7 + (i * 37) % 34).toFixed(0)}" cy="${(6 + (i * 23) % 26).toFixed(0)}" r="${(i % 3 ? .8 : 1.1)}" style="animation-delay:-${(i * .37).toFixed(2)}s"/>`).join('')}</g></g>
    <circle cx="24" cy="24" r="19" fill="url(#ivGg)" stroke="#e9f6ff" stroke-opacity=".7" stroke-width="1.2"/><path d="M12 15a14 14 0 0 1 9-6" stroke="#fff" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/>
    <path d="M8 41h32l3 13H5z" fill="url(#ivGb)"/><rect x="6" y="40" width="36" height="3.4" rx="1.2" fill="#f5c451"/><text x="24" y="51" text-anchor="middle" font-size="5" font-weight="800" fill="#f5c451" font-family="Georgia,serif">GYM</text></svg>`,
  etoile: `<svg viewBox="0 0 44 44"><defs><radialGradient id="ivSg"><stop offset="0" stop-color="#fff3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient><linearGradient id="ivS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#d4a017"/></linearGradient></defs>
    <circle cx="22" cy="22" r="21" fill="url(#ivSg)" class="iv-halo"/><path d="M22 4l5.3 11.3 12.4 1.5-9.1 8.5 2.4 12.2L22 31.6 11 37.5l2.4-12.2-9.1-8.5 12.4-1.5z" fill="url(#ivS)" stroke="#b8860b" stroke-width="1" stroke-linejoin="round"/>
    <path d="M22 9l3 6.6M14 17h6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/></svg>`,
  renne: `<svg viewBox="0 0 66 54"><g class="iv-body">
    <g stroke="#5a3414" stroke-width="2" stroke-linecap="round" fill="none"><path d="M15 12c-2-5-1-9 2-11M16.4 7l3-2M15 12c-4-3-7-4-10-3M9 9.4l-1.4-3.4"/></g>
    <g class="iv-lg a"><path d="M27 34l-1 15M45 34l2 15" stroke="#6b3e17" stroke-width="3.4" stroke-linecap="round"/></g><g class="iv-lg b"><path d="M31 34l1 15M49 33l-1 16" stroke="#7d4a1c" stroke-width="3.4" stroke-linecap="round"/></g>
    <ellipse cx="38" cy="28" rx="16" ry="9.4" fill="#9a5f2c"/><ellipse cx="38" cy="32" rx="11" ry="4.4" fill="#d2a06a"/><path d="M52 23c4-2 6 0 5 3-2 0-3-1-5-1z" fill="#fff4e0"/>
    <path d="M26 24c-4-4-7-8-9-11l-4 4c2 5 5 9 9 12z" fill="#9a5f2c"/><path d="M19 22l4 4" stroke="#c0392b" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="26.6" r="2" fill="#f5c451" stroke="#b8860b" stroke-width=".6"/>
    <ellipse cx="12" cy="16" rx="7.6" ry="5.4" fill="#a86a33"/><path d="M14 11.6l3.4-3 .6 4z" fill="#7d4a1c"/><ellipse cx="7" cy="18.4" rx="3.6" ry="2.8" fill="#d2a06a"/>
    <circle cx="12.6" cy="14.4" r="1.2" fill="#1b0f08"/><circle cx="12.9" cy="14" r=".4" fill="#fff"/>
    <circle class="iv-nose" cx="3.8" cy="18.2" r="2.8" fill="#ff2a3a"/></g></svg>`,
  chat: `<svg viewBox="0 0 60 44"><g class="iv-body">
    <path class="iv-tail" d="M44 22c8-2 12-8 10-16-1-3 2-4 3-1 3 9-2 18-12 20z" fill="#12091a"/>
    <g class="iv-lg a"><path d="M20 30v11M40 30v11" stroke="#12091a" stroke-width="3.6" stroke-linecap="round"/></g><g class="iv-lg b"><path d="M24 30v11M44 29v12" stroke="#1d1128" stroke-width="3.6" stroke-linecap="round"/></g>
    <ellipse cx="32" cy="25" rx="15" ry="8.4" fill="#12091a"/><circle cx="14" cy="17" r="8" fill="#12091a"/><path d="M8 12l-1-9 6 5zM17 10l3-8 2 9z" fill="#12091a"/><path d="M8.6 9.4l-.4-3.6 2.6 2.2z" fill="#6b3a7a"/>
    <ellipse cx="10.6" cy="16" rx="2" ry="2.3" fill="#7dff9a"/><ellipse cx="16.6" cy="16" rx="2" ry="2.3" fill="#7dff9a"/><path d="M10.6 14.2v3.6M16.6 14.2v3.6" stroke="#12091a" stroke-width=".9"/>
    <path d="M12.8 20l.8 1 .8-1z" fill="#ff8fb1"/><path d="M6 20l-5 .6M6 21.6l-5 2M21 20l5 .6M21 21.6l5 2" stroke="#6b5f80" stroke-width=".5"/>
    <path d="M10 25c2 2 6 2 8 0" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="14" cy="27.4" r="1.6" fill="#ffd23f"/></g></svg>`,
};
const INV = [
  { id: 'bonnet', slot: 'tete', src: 'noel', name: 'Bonnet du père Noël', d: 'Se pose sur le logo, en haut de l\'écran.' },
  { id: 'globe', slot: 'carte', src: 'noel', name: 'Boule à neige', d: 'Trône sur la carte du jour : la neige tombe sur un petit sapin et une haltère.' },
  { id: 'etoile', slot: 'carte', src: 'noel', name: 'Étoile du sommet', d: 'L\'étoile du grand sapin brille sur ta carte du jour.' },
  { id: 'renne', slot: 'compagnon', src: 'noel', name: 'Petit renne', d: 'Trotte de temps en temps en bas de l\'écran, le nez qui brille. Touche-le !' },
  { id: 'chat', slot: 'compagnon', src: 'halloween', name: 'Chat de la sorcière', d: 'Il s\'est échappé du balai. Il passe parfois en bas de l\'écran. Touche-le !' },
  { id: 'couronne', slot: 'tete', src: 'nouvelan', name: 'Couronne de la nouvelle année', d: 'Une couronne dorée sur le logo, pour régner sur la salle toute l\'année.' },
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
    <div class="inv-un-ic iv-${it.id}">${INV_SVG[it.id]}</div><b>${it.name}</b><p>${it.d}</p><small>${INV_SLOTS[it.slot]} · objet unique${worn ? ' · déjà porté' : ''} · à retrouver dans Réglages → Inventaire</small>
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
    <p class="muted" style="margin:0 0 10px;font-size:13px">Des objets uniques se débloquent pendant les fêtes. Touche un objet pour le porter ou le ranger. Il reste affiché quel que soit le thème.</p>
    <div class="inv-grid">${INV.map(it => {
      if (!st.inv[it.id]) return `<div class="inv-t lock"><span class="inv-ic">${INV_SVG[it.id]}</span><b>???</b><small>${INV_SRC[it.src]}</small></div>`;
      const on = st.deco[it.slot] === it.id;
      return `<button class="inv-t${on ? ' on' : ''}" data-action="inv-wear" data-id="${it.id}"><span class="inv-ic iv-${it.id}">${INV_SVG[it.id]}</span><b>${it.name}</b><small>${INV_SLOTS[it.slot]} · ${on ? 'porté' : 'rangé'}</small></button>`;
    }).join('')}</div></div>`;
}
/** Objet posé sur la carte du jour (appelé dans le rendu de l'accueil). */
function invHero() {
  const id = invS().deco.carte;
  return id && INV_SVG[id] ? `<span class="inv-hero iv-${id}" aria-hidden="true">${INV_SVG[id]}</span>` : '';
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
function invWalk() {
  clearTimeout(invPetTimer);
  const id = invS().deco.compagnon; if (!id) { invPetTimer = 0; return; }
  invPetTimer = setTimeout(invWalk, 40000 + Math.random() * 35000);
  if (document.hidden || state.active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector('.inv-pet')?.remove();
  const el = document.createElement('button'); el.className = `inv-pet iv-${id}`; el.setAttribute('aria-label', invItem(id).name);
  el.innerHTML = `<span class="inv-pet-in">${INV_SVG[id]}</span>`;
  el.onclick = () => {
    if (typeof haptic === 'function') haptic();
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    const hrt = document.createElement('i'); hrt.className = 'inv-heart'; hrt.textContent = id === 'chat' ? '♥' : '★'; el.appendChild(hrt); setTimeout(() => hrt.remove(), 1100);
  };
  el.addEventListener('animationend', e => { if (e.target === el) el.remove(); });
  document.body.appendChild(el);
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
  'inv-close'() { const un = document.querySelector('.inv-un'); if (un) { un.classList.add('out'); setTimeout(() => un.remove(), 300); } },
  'inv-open'() { ui.tab = 'reglages'; render(); setTimeout(() => document.getElementById('inventaire')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); },
});

/* 1er janvier : la couronne (ou un autre objet du Nouvel An) arrive à l'ouverture de l'app */
function invNewYear() {
  const d = new Date();
  if (d.getMonth() !== 0 || d.getDate() !== 1 || !document.querySelector('#view')) return;
  const it = invGive('nouvelan'); if (it) setTimeout(() => invUnlockFx(it), 1500);
}
setTimeout(() => { invDeco(); invNewYear(); }, 0);
setInterval(invNewYear, 60000);
