'use strict';

/* =========================================================
   Extras : annulation, récap de la semaine,
   historique express en séance, rappel de sauvegarde.
   ========================================================= */

/* ---------- Annuler (au lieu de « es-tu sûr ? ») ---------- */
let undoFn = null, undoTimer = null;
function toastUndo(msg, restore, ms = 5000) {
  const t = $('#toast');
  t.innerHTML = '';
  const span = document.createElement('span'); span.innerHTML = iconHTML(msg);
  const btn = document.createElement('button'); btn.className = 'undo-btn'; btn.textContent = 'Annuler';
  t.append(span, btn);
  t.classList.add('show', 'has-undo');
  undoFn = restore;
  clearTimeout(toast._t); clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { t.classList.remove('show', 'has-undo'); undoFn = null; }, ms);
  btn.onclick = () => {
    if (undoFn) { undoFn(); undoFn = null; save(); render(); haptic(); }
    t.classList.remove('show', 'has-undo');
  };
}
/** Supprime un élément d'un tableau d'état et propose de l'annuler. */
function removeWithUndo(getArr, setArr, pred, msg) {
  const arr = getArr(), idx = arr.findIndex(pred);
  if (idx < 0) return;
  const item = arr[idx];
  setArr(arr.filter((_, i) => i !== idx));
  save(); render();
  toastUndo(msg, () => { const a = getArr().slice(); a.splice(Math.min(idx, a.length), 0, item); setArr(a); });
}

/* ---------- Récap de la semaine ---------- */
function weekRecap(offset = 1) {
  const mon = dayN(mondayOf(todayISO())) - 7 * offset;
  const inW = (from) => state.sessions.filter(s => { const d = dayN(isoOf(s.start)); return d >= from && d < from + 7; });
  const cur = inW(mon), prev = inW(mon - 7);
  const vol = ss => sum(ss.map(sessionVolume));
  const prs = sum(cur.map(sessionPRs));
  const muscles = {};
  cur.forEach(s => s.exercises.forEach(e => { const m = muscleOf(e.name); if (m !== 'Autre') muscles[m] = (muscles[m] || 0) + e.sets.length; }));
  const top = Object.entries(muscles).sort((a, b) => b[1] - a[1])[0];
  return { mon, n: cur.length, pn: prev.length, vol: vol(cur), pvol: vol(prev), prs, top, goal: state.settings.weeklyGoal || 0 };
}
function recapCard() {
  const r = weekRecap(1);
  const key = 'recap:' + r.mon;
  if (!r.n || (state.seen || {})[key]) return '';
  const dv = r.pvol ? (r.vol - r.pvol) / r.pvol : null;
  const verdict = r.goal && r.n >= r.goal ? '🎯 Objectif hebdo tenu, bravo !' : r.goal ? `${r.n}/${r.goal} séances : on vise mieux cette semaine 💪` : '';
  return `<div class="card recap art-card">${art('cercle', 'faint')}
    <div class="ex-head"><div><div class="hero-k">Ta semaine</div><b style="font-size:20px">du ${fmtDay(r.mon)} au ${fmtDay(r.mon + 6)}</b></div>
      <button class="icon-sm" data-action="recap-close" data-k="${key}" aria-label="Fermer">✕</button></div>
    <div class="sum-grid">
      <div><div class="big-num">${r.n}</div><div class="muted">séances${r.pn ? ` (${r.n >= r.pn ? '+' : ''}${r.n - r.pn})` : ''}</div></div>
      <div><div class="big-num">${fmtK(r.vol)}</div><div class="muted">${dv != null ? `<span class="${dv >= 0 ? 'down' : 'up'}">${fmtPct(dv)}</span>` : 'volume'}</div></div>
      <div><div class="big-num">${r.prs}</div><div class="muted">records</div></div>
    </div>
    ${r.top ? `<p class="muted" style="margin:4px 0 0;font-size:14px">Muscle le plus travaillé : <b style="color:var(--text)">${r.top[0]}</b> (${plural(r.top[1], 'série')})</p>` : ''}
    ${verdict ? `<p style="margin:6px 0 0;font-size:14px">${verdict}</p>` : ''}
  </div>`;
}

/* ---------- Historique express (panneau en séance) ---------- */
function exQuick(name) {
  const H = exHistory(name), last = H.slice(-5).reverse();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet exq">
    <div class="sheet-grab"></div>
    <h3 class="sheet-title">${esc(name)}</h3>
    ${H.length ? `<p class="sheet-text">1RM actuel ≈ <b style="color:var(--accent)">${fmt(round(currentE1RM(name, H), 0.5))} kg</b> · record ${fmt(round(Math.max(...H.map(h => h.best)), 0.5))} kg</p>
      ${H.some(h => h.best) ? `<div class="card" style="margin-bottom:10px">${chart({ series: [{ label: '1RM estimé', pts: H.slice(-20).map(h => ({ x: h.day, y: h.best })) }], aria: 'Progression', height: 150 })}</div>` : ''}
      ${last.map(h => `<div class="list-row"><span>${fmtDate(h.date)}</span><span class="muted" style="text-align:right">${setsStr(h.sets)}</span></div>`).join('')}`
      : '<p class="sheet-text">Pas encore d\'historique sur cet exercice.</p>'}
    <div class="sheet-btns" style="margin-top:12px"><button class="btn" data-r="close">Fermer</button></div></div>`;
  const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-r]')) close(); });
  document.body.appendChild(bg);
}

/* ---------- Rappel de sauvegarde ---------- */
function backupNudge() {
  if (DEMO) return '';
  if (state.cloud && state.cloud.key) return '';
  if (state.sessions.length < 3) return '';
  const last = Math.max(state.lastExport || 0, (state.seen || {}).backupNudge || 0);
  if (Date.now() - last < 14 * 864e5) return '';
  return `<div class="card nudge"><span style="font-size:26px">🛟</span>
    <div style="flex:1"><b>Protège tes ${state.sessions.length} séances</b><div class="muted" style="font-size:13px">Active la sauvegarde cloud : si tu changes de téléphone, tout est récupérable.</div></div>
    <div style="display:flex;flex-direction:column;gap:6px"><button class="btn small primary" data-action="tab" data-tab="reglages">Activer</button><button class="btn small ghost" data-action="nudge-later">Plus tard</button></div></div>`;
}

/** Rappel mensurations : après 4 semaines sans mesure (ou jamais, une fois l'habitude de la salle prise). */
function measureNudge() {
  if (state.sessions.length < 4) return '';
  const M = state.measures || [], snooze = (state.seen || {}).measureNudge || 0;
  if (Date.now() - snooze < 10 * 864e5) return '';
  const last = M.length ? M.map(x => x.date).sort().pop() : null, ago = last ? today() - dayN(last) : null;
  if (last && ago < 28) return '';
  const wk = ago != null ? Math.floor(ago / 7) : 0;
  return `<div class="card nudge"><span style="font-size:26px">📏</span>
    <div style="flex:1"><b>${last ? `Mensurations à refaire` : 'Prends tes premières mensurations'}</b><div class="muted" style="font-size:13px">${last
      ? `Les dernières datent de ${wk >= 8 ? `${Math.round(ago / 30)} mois` : `${wk} semaines`}. Refais-les pour voir l'évolution de tes bras, de ta taille…`
      : 'Bras, taille, cuisses… Dans un mois, tu verras ce qui a changé, même si la balance ne bouge pas.'}</div></div>
    <div style="display:flex;flex-direction:column;gap:6px"><button class="btn small primary" data-action="measure-go">Mesurer</button><button class="btn small ghost" data-action="measure-later">Plus tard</button></div></div>`;
}

Object.assign(actions, {
  'measure-go'(d) { openMeasureSheet(!!(d && d.here)); },
  'measure-later'() { state.seen = { ...(state.seen || {}), measureNudge: Date.now() }; save(); render(); toast('Je te le rappelle dans 10 jours 📏'); },
  'recap-close'(d) { state.seen = { ...(state.seen || {}), [d.k]: Date.now() }; save(); render(); },
  'nudge-later'() { state.seen = { ...(state.seen || {}), backupNudge: Date.now() }; save(); render(); },
  'ex-quick'(d) { exQuick(d.name); },
});

/* =========================================================
   Carte de récupération musculaire (accueil)
   ========================================================= */
/** % de récupération par muscle (0 → 1) d'après la fin réelle des séances. */
function recoveryLevels() {
  const hits = recoveryHits(), now = Date.now(), lvl = {}, last = {}, by = {}, load = {};
  Object.keys(hits).forEach(m => {
    lvl[m] = readinessAt(hits, m, now);
    last[m] = readyAtMs(hits, m);
    const h = hits[m].reduce((a, x) => ((x.t + x.T) > (a.t + a.T) ? x : a));
    by[m] = h.by; load[m] = h.load;
  });
  return { lvl, last, by, load, hits };
}
/** Rouge (0) → orange (0,5) → vert (1), en continu ; gris si jamais travaillé. */
function recColor(v, a = 1) {
  if (v == null) return `rgba(60,70,64,${a})`;
  const h = v >= 1 ? 142 : v < 0.5 ? v * 2 * 32 : 32 + Math.pow((v - 0.5) * 2, 1.8) * 70;
  return `hsla(${h.toFixed(0)}, 82%, ${v >= 1 ? 52 : 56}%, ${a})`;
}
const readyIn = (last, m) => {
  const h = Math.ceil((last[m] - Date.now()) / 3600e3);
  if (h <= 0) return 'prêt';
  return h >= 24 ? `prêt dans ${String(Math.round(h / 24 * 10) / 10).replace('.', ',')} j` : `prêt dans ${h} h`;
};

/* Silhouette anatomique : viewBox 200×420, moitié gauche dessinée puis miroir */
const ANAT_SIL = 'M100 72 L88 68 C76 71 60 72 49 79 C38 86 34 99 34 114 C32 134 33 152 35 168 C29 186 25 202 25 220 L28 238 C30 246 38 246 40 238 C44 216 50 198 55 180 C59 168 62 152 64 138 C67 154 68 174 67 198 C62 218 59 244 60 270 C60 292 62 306 64 318 C60 340 61 362 66 382 L62 396 C70 402 82 400 86 394 L86 382 C90 360 92 338 90 318 C94 298 96 278 96 258 L100 236 Z';
/* [muscle, chemin, miroir, angle des fibres] — muscles non suivis : Cou, Avant-bras, Adducteurs */
/* Main gauche (paume vers la cuisse, pouce côté corps), miroir pour la droite */
const ANAT_HEAD = 'M100 4 C115 4 123 15 123 30 C123 41 120 49 114 55 C110 59 105 61 100 61 C95 61 90 59 86 55 C80 49 77 41 77 30 C77 15 85 4 100 4Z';
const ANAT_EARS = '<ellipse cx="76.5" cy="33" rx="3.5" ry="7"/><ellipse cx="123.5" cy="33" rx="3.5" ry="7"/>';
const ANAT_NECK = 'M88 52 H112 L113 74 H87Z';
/* Pied gauche (vu de face / de dos), miroir pour le droit */
const ANAT_FOOT = 'M64 380 C63 389 60 397 57 403 C55 408 58 413 66 413 L84 413 C89 413 91 410 89 404 C88 398 87 390 86 380Z';
const ANAT_TOES = 'M66 406 V412.5 M71 405.5 V412.5 M76 405.5 V412.5 M81 405.5 V412.5';
const ANAT_HAND = 'M27 222 C24 229 23 237 24 245 C25 251 27 257 30 259 C32 260 34 258 34 255 L35 259 C36 261 39 260 39 257 L39.5 251 C41 247 42 241 41.5 235 L44 238 C46 240 48.5 238 47.5 235 C46 231 44.5 227 42.5 223 C39 219 31 218 27 222Z';
const ANAT_FINGERS = 'M29.5 244 L30.5 256 M33.5 245 L34.2 256 M37.2 244 L37.8 254 M41.5 235 C40 232 38.5 230 37 229';
const ANAT = {
  front: [
    ['Cou', 'M92 48 C90 56 88 63 84 70 L90 72 C94 64 96 56 97 50Z', true, 70],
    ['Dos', 'M86 58 C80 64 72 68 63 71 C72 73 80 73 88 70Z', true, 20],
    ['Épaules', 'M66 70 C54 70 44 78 41 92 C39 104 42 116 46 124 C49 112 54 100 62 92 C66 86 70 80 72 76Z', true, 75],
    ['Pectoraux', 'M74 76 C84 72 94 74 99.5 78 L99.5 114 C92 120 80 122 70 116 C64 110 62 100 64 92 C66 84 70 79 74 76Z', true, 15],
    ['Abdos', 'M66 118 L73 122 L71 128 L67 125Z M68 129 L75 133 L73 139 L69 135Z M70 140 L77 144 L75 150 L71 146Z', true, 30],
    ['Abdos', 'M86 120 H98.5 V136 H86Z M86 138 H98.5 V154 H86Z M86 156 H98.5 V172 H86Z M86.5 174 H98.5 V206 C92 204 88 194 86.5 174Z', true, 90],
    ['Abdos', 'M72 124 C74 142 76 162 80 184 C82 194 84 200 85 204 L84.5 132 C80 128 76 125 72 124Z', true, 60],
    ['Biceps', 'M44 126 C40 138 40 152 44 162 C50 167 57 163 59 152 C60 141 58 131 54 124 C51 121 47 122 44 126Z', true, 95],
    ['Avant-bras', 'M41 168 C35 182 32 198 33 214 L38 215 C42 199 46 184 49 171 C47 167 44 166 41 168Z', true, 100],
    ['Avant-bras', 'M50 170 C46 186 42 202 39 216 L42 217 C47 201 52 186 55 171 C53 168 52 168 50 170Z', true, 100],
    ['Quadriceps', 'M72 212 C64 232 62 260 66 288 C68 296 72 300 76 300 C76 270 78 240 82 216 C78 211 75 210 72 212Z', true, 95],
    ['Quadriceps', 'M83 214 C79 240 78 270 80 296 C84 302 88 300 89 292 C92 268 92 240 88 216 C86 212 84 212 83 214Z', true, 90],
    ['Quadriceps', 'M90 268 C96 276 98 290 94 302 C90 304 88 298 88 292Z', true, 60],
    ['Adducteurs', 'M75 208 C85 234 92 262 96 300 L93.5 302 C89 266 81 238 72.5 212Z', true, 70],
    ['Adducteurs', 'M92 212 C98 220 99 238 98 256 C94 250 91 238 90 222Z', true, 80],
    ['Mollets', 'M78 320 C76 340 77 360 80 380 L84 380 C86 360 86 340 84 320 C82 316 80 316 78 320Z', true, 90],
    ['Mollets', 'M86 320 C92 332 93 350 89 366 C86 360 85 340 86 320Z', true, 90],
    ['Mollets', 'M67 322 C62 338 63 356 69 372 C73 360 76 342 76 322 C73 316 69 316 67 322Z', true, 90],
  ],
  back: [
    ['Dos', 'M100 48 C96 56 92 62 82 66 C74 70 66 72 62 74 C76 80 88 96 99.5 128Z', true, 35],
    ['Épaules', 'M66 70 C54 70 44 78 41 92 C39 104 42 116 46 124 C49 112 54 100 62 92 C66 86 70 80 72 76Z', true, 75],
    ['Dos', 'M68 84 C76 86 84 94 88 104 C82 108 74 108 68 104 C64 98 64 90 68 84Z', true, 25],
    ['Dos', 'M66 108 C76 114 88 122 99.5 134 L99.5 182 C90 178 80 166 74 152 C68 138 65 124 66 108Z', true, 55],
    ['Dos', 'M92 140 C95 160 97 180 99.5 200 L99.5 214 C94 212 90 196 88 176 C88 160 89 150 92 140Z', true, 90],
    ['Triceps', 'M44 124 C39 136 39 150 42 160 C46 164 50 162 51 154 C52 142 51 130 49 122 C47 120 45 121 44 124Z', true, 95],
    ['Triceps', 'M52 122 C55 132 57 144 56 156 C55 162 57 164 59 158 C61 146 60 132 56 122 C54 119 53 119 52 122Z', true, 95],
    ['Avant-bras', 'M41 168 C35 182 32 198 33 214 L41 216 C47 200 52 184 55 170 C51 165 45 165 41 168Z', true, 100],
    ['Fessiers', 'M70 200 C66 206 66 213 69 217 C78 211 88 209 99.5 209 L99.5 200 C90 197 78 197 70 200Z', true, 20],
    ['Fessiers', 'M69 219 C63 232 66 248 78 254 C88 258 99.5 252 99.5 240 L99.5 212 C90 211 78 213 69 219Z', true, 40],
    ['Ischios', 'M70 260 C64 278 64 294 68 308 C72 312 78 312 80 306 C80 286 80 272 82 260 C78 256 74 256 70 260Z', true, 95],
    ['Ischios', 'M84 260 C82 276 82 294 84 308 C88 312 92 308 93 302 C95 286 94 270 92 260 C89 256 86 256 84 260Z', true, 85],
    ['Mollets', 'M70 318 C64 332 66 352 72 364 C76 366 80 362 81 354 C82 340 81 326 80 316 C77 312 73 312 70 318Z', true, 90],
    ['Mollets', 'M82 316 C84 328 85 344 84 356 C86 364 90 362 91 352 C92 338 90 324 86 316 C85 312 83 312 82 316Z', true, 90],
    ['Mollets', 'M74 366 C76 373 79 380 82 384 L86 384 C88 376 88 368 87 362 C84 368 78 368 74 366Z', true, 90],
  ],
};
let anatSeq = 0;
/** Silhouette anatomique ; opts.color(v, muscle) et opts.action permettent de l'utiliser pour autre chose que la récupération. */
function anatomy(side, lvl, opts = {}) {
  const colorOf = opts.color || (v => recColor(v)), act = opts.action || 'recov-info';
  const id = 'a' + (++anatSeq);
  const mir = d => `<path d="${d}" transform="translate(200 0) scale(-1 1)"`;
  const angles = [...new Set(ANAT[side].map(x => x[3]))];
  const pats = angles.map(a => `<pattern id="${id}f${a}" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})"><line x1="0" y1="0" x2="0" y2="2.6" stroke="#000" stroke-opacity=".28" stroke-width=".7"/></pattern>`).join('');
  const parts = ANAT[side].map(([m, d, mirror, ang]) => {
    const v = lvl[m], tracked = MUSCLES.includes(m);
    const fill = tracked ? colorOf(v, m) : '#46524b';
    const attrs = tracked ? `class="mz${!opts.color && v != null && v < 0.5 ? ' tired' : ''}${state.pains && state.pains[m] ? ' pain lvl' + state.pains[m].lvl : ''}" data-action="${act}" data-m="${m}"` : 'class="mz-n"';
    const layer = dd => `<path d="${dd}" fill="${fill}" ${attrs}/><path d="${dd}" fill="url(#${id}f${ang})" class="gloss"/><path d="${dd}" fill="url(#${id}g)" class="gloss"/>`;
    const layerM = dd => `${mir(dd)} fill="${fill}" ${attrs}/>${mir(dd)} fill="url(#${id}f${ang})" class="gloss"/>${mir(dd)} fill="url(#${id}g)" class="gloss"/>`;
    return layer(d) + (mirror ? layerM(d) : '');
  }).join('');
  return `<svg viewBox="0 -2 200 418" class="anat">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/>
      </linearGradient>${pats}
      <filter id="${id}r" x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
    </defs>
    <g class="anat-rim" filter="url(#${id}r)"><path d="${ANAT_HEAD}"/><path d="${ANAT_FOOT}"/>${mir(ANAT_FOOT)}/><path d="${ANAT_SIL}"/>${mir(ANAT_SIL)}/><path d="${ANAT_HAND}"/>${mir(ANAT_HAND)}/></g>
    <g class="anat-base">${ANAT_EARS}<path d="${ANAT_NECK}"/><path d="${ANAT_HEAD}"/><path d="${ANAT_FOOT}"/>${mir(ANAT_FOOT)}/><path d="${ANAT_SIL}"/>${mir(ANAT_SIL)}/>
      <path d="${ANAT_HAND}"/>${mir(ANAT_HAND)}/>
      <ellipse cx="88" cy="310" rx="7" ry="6"/><ellipse cx="112" cy="310" rx="7" ry="6"/></g>
    ${parts}
    <path d="M100 78 V114 M100 120 V206" class="anat-line"/>
    <path d="${ANAT_FINGERS}" class="anat-finger"/><path d="${side === 'front' ? ANAT_TOES : 'M64 402 C70 406 80 406 88 402'}" class="anat-finger"/>${mir(side === 'front' ? ANAT_TOES : 'M64 402 C70 406 80 406 88 402')} class="anat-finger"/>${mir(ANAT_FINGERS)} class="anat-finger"/>
  </svg>`;
}

function recoveryCard() {
  const fresh = !state.sessions.length;
  const { lvl, last } = recoveryLevels();
  const trained = Object.keys(lvl);
  // prochaine séance prévue et état de ses muscles principaux
  const pr = planCycle().length ? projection(7) : null;
  const nextIso = pr ? [...pr.keys()].find(k => pr.get(k) !== 'rest') : null;
  const np = nextIso ? state.programs.find(p => p.id === pr.get(nextIso)) : null;
  const ms = np ? [...primaryOfProgram(np)] : trained;
  const ready = ms.length ? Math.min(...ms.map(m => lvl[m] ?? 1)) : 1;
  const r = 40, C = 2 * Math.PI * r;
  const tiredN = trained.filter(m => lvl[m] < 1).length;
  const rows = trained.sort((a, b) => lvl[a] - lvl[b]);
  return `<div class="card recov-card">
    <div class="recov-top">
      <svg class="recov-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="gr-bg"/>
        <circle cx="50" cy="50" r="${r}" class="gr-fg" style="stroke:${recColor(ready)};stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - ready)).toFixed(1)}"/>
        <text x="50" y="55" class="gr-t">${Math.round(ready * 100)}%</text></svg>
      <div style="flex:1;min-width:0">
        <div class="hero-k">Récupération</div>
        <b style="font-size:18px">${np ? `Prêt pour ${esc(np.name)}` : tiredN ? `${plural(tiredN, 'muscle')} en récupération` : 'Tout est prêt'}</b>
        <div class="muted" style="font-size:13px">${fresh ? 'Fais ta 1ʳᵉ séance : tes muscles se coloreront selon leur fatigue' : ready >= 1 ? 'Muscles reposés : fonce 💪' : ready >= 0.5 ? 'Presque prêt : échauffe-toi bien' : 'Encore fatigué : séance légère ou autre groupe'}</div>
      </div>
    </div>
    <div class="recov-bodies">${anatomy('front', fresh ? Object.fromEntries(MUSCLES.map(m => [m, 1])) : lvl)}${anatomy('back', fresh ? Object.fromEntries(MUSCLES.map(m => [m, 1])) : lvl)}</div>
    <div class="recov-scale"><span>Fatigué</span><i></i><span>Prêt</span></div>
    ${painPanel()}
    ${fresh ? '' : `<button class="recov-more" data-action="recov-toggle">${ui.recovOpen ? 'Masquer le détail ▴' : `Détail par muscle ▾`}</button>
    ${ui.recovOpen ? `<div class="recov-list">${rows.map(m => `
      <div class="recov-row" data-action="recov-info" data-m="${m}"><span>${m}</span>
        <div class="recov-bar"><div style="width:${Math.max(4, lvl[m] * 100).toFixed(0)}%;background:${recColor(lvl[m])}"></div></div>
        <b style="color:${recColor(lvl[m])}">${Math.round(lvl[m] * 100)}%</b><small>${readyIn(last, m)}</small></div>`).join('')}</div>` : ''}`}
  </div>`;
}

/* =========================================================
   Gestes sur les séries : → valider, ← supprimer
   ========================================================= */
let sw = null;
document.addEventListener('touchstart', e => {
  const row = e.target.closest('.set');
  if (!row || e.target.closest('input') || !row.id) { sw = null; return; }
  const t = e.touches[0];
  sw = { row, x: t.clientX, y: t.clientY, dx: 0, lock: null };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (sw.lock == null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) sw.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (sw.lock !== 'x') return;
  sw.dx = dx;
  sw.row.style.transform = `translateX(${dx}px)`;
  sw.row.classList.toggle('sw-ok', dx > 70);
  sw.row.classList.toggle('sw-del', dx < -70);
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!sw) return;
  const { row, dx, lock } = sw; sw = null;
  row.style.transform = ''; row.classList.remove('sw-ok', 'sw-del');
  if (lock !== 'x' || !state.active) return;
  const [, ei, si] = row.id.split('-').map(Number);
  if (dx > 70) { haptic(); actions['toggle-set']({ ei: String(ei), si: String(si) }); }
  else if (dx < -70) {
    haptic();
    const ex = state.active.exercises[ei], set = ex.sets[si];
    ex.sets.splice(si, 1); recomputePR(ex); save(); render();
    toastUndo(`Série ${si + 1} supprimée`, () => { if (state.active && state.active.exercises[ei] === ex) { ex.sets.splice(si, 0, set); recomputePR(ex); } });
  }
});

/* =========================================================
   Tableau de bord de la séance en cours : anneau des séries,
   chrono, fin prévue, volume et calories
   ========================================================= */
const fmtElapsed = ms => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`; };
function liveStats() {
  const a = state.active;
  const total = sum(a.exercises.map(e => e.sets.length)), done = sum(a.exercises.map(e => e.sets.filter(s => s.done).length));
  const vol = sum(a.exercises.map(e => exVolume({ name: e.name, sets: e.sets.filter(s => s.done) })));
  const left = sum(a.exercises.map(e => e.sets.filter(s => !s.done).length * ((e.rest || state.settings.defaultRest) + 45)));
  const end = new Date(Date.now() + left * 1000);
  const cardio = sum(a.exercises.filter(e => exKind(e.name) === 'cardio').map(e => sum(e.sets.filter(s => s.done).map(s => s.r || 0))));
  const prs = sum(a.exercises.map(e => e.sets.filter(s => s.pr).length));
  const K = typeof sessionKcal === 'function' ? sessionKcal({ id: 'live', start: a.start, end: Date.now(), exercises: a.exercises.map(e => ({ name: e.name, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length) }) : { total: 0 };
  const r = 34, C = 2 * Math.PI * r, frac = total ? done / total : 0, all = total > 0 && done === total;
  const tile = (cls, icon, v, l, id) => `<div class="lt ${cls}"><span class="lt-ic">${ic(icon)}</span><span class="lt-t"><b${id ? ` id="${id}"` : ''}>${v}</b><small>${l}</small></span></div>`;
  return `<div class="live-hud${all ? ' all' : ''}">
    <div class="lh-ring" role="progressbar" aria-label="Séries faites" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}">
      <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" class="lh-bg"/><circle cx="40" cy="40" r="${r}" class="lh-fg" transform="rotate(-90 40 40)" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(2)}"/></svg>
      <div class="lh-c"><b>${done}<small>/${total}</small></b><span>séries</span></div>
      ${prs ? `<span class="lh-pr" aria-label="${plural(prs, 'record')}">${ic('trophy')}${prs}</span>` : ''}
    </div>
    <div class="lh-grid">
      ${tile('c-time', 'timer', fmtElapsed(Date.now() - a.start), '<i class="lh-live"></i>en cours', 'elapsed')}
      ${tile('c-end', 'clock', left ? end.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h') : '✓', left ? 'fin prévue' : 'tout est fait')}
      ${vol || !cardio ? tile('c-vol', 'dumbbell', fmtK(vol), 'soulevés') : tile('c-card', 'heart', `${cardio} min`, 'cardio')}
      ${tile('c-kcal', 'flame', K.total ? `≈ ${fmt(K.total)}` : '0', 'kcal')}
    </div>
  </div>`;
}

/* =========================================================
   Compte à rebours 3-2-1 en fin de repos
   ========================================================= */
let lastCount = null;
function countdownTick(rem) {
  if (rem === lastCount) return;
  lastCount = rem;
  if (rem > 3 || rem < 0 || document.visibilityState !== 'visible' || document.querySelector('.sheet-bg,.pr-flash')) return;
  const el = document.createElement('div');
  el.className = 'countdown' + (rem === 0 ? ' go' : '');
  el.textContent = rem === 0 ? 'GO' : rem;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
  if (rem > 0) haptic();
}

Object.assign(actions, {
  'recov-toggle'() { ui.recovOpen = !ui.recovOpen; render(); },
  'recov-info'(d) {
    if (ui.painPick) { actions['pain-set'](d); return; }
    const { lvl, last, by } = recoveryLevels(), v = lvl[d.m];
    if (v == null) { toast(`${d.m} : pas encore travaillé`); return; }
    const R = recoveryLevels(), hh = R.hits[d.m].reduce((a, x) => ((x.t + x.T) > (a.t + a.T) ? x : a));
    const dd = today() - dayN(isoOf(hh.t));
    toast(`${d.m} · ${Math.round(v * 100)} % · ${hh.by} ${dd === 0 ? "aujourd'hui" : dd === 1 ? 'hier' : fmtDate(hh.t, { weekday: 'long' })} (${String(Math.round(hh.load * 10) / 10).replace('.', ',')} séries · ${Math.round(hh.T / 3600e3)} h de récup) · ${readyIn(last, d.m)}`, 4500);
  },
});

/* =========================================================
   Rappels de séance : export des 4 prochaines semaines vers le
   Calendrier (fichier .ics avec alarme). Une web app ne peut pas
   programmer de notification seule sur iPhone, le Calendrier si.
   ========================================================= */
function icsEsc(t) { return String(t).replace(/[\;,]/g, m => '\\' + m).replace(/\n/g, '\\n'); }
function buildIcs(hhmm, durMin = 60) {
  const P = projection(28), [h, m] = hhmm.split(':').map(Number), pad = n => String(n).padStart(2, '0');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gym Tracker//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  let n = 0;
  P.forEach((pid, iso) => {
    if (pid === 'rest' || iso < todayISO()) return;
    const p = state.programs.find(x => x.id === pid); if (!p) return;
    const d = iso.replace(/-/g, ''), st = `${d}T${pad(h)}${pad(m)}00`;
    const end = new Date(`${iso}T${pad(h)}:${pad(m)}:00`); end.setMinutes(end.getMinutes() + durMin);
    const en = `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}T${pad(end.getHours())}${pad(end.getMinutes())}00`;
    lines.push('BEGIN:VEVENT', `UID:gt-${d}-${pid}@gym-tracker`, `DTSTAMP:${stamp}`, `DTSTART:${st}`, `DTEND:${en}`,
      `SUMMARY:${icsEsc('🏋️ ' + p.name)}`, `DESCRIPTION:${icsEsc(p.exercises.map(e => e.name).join(', '))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Séance ' + p.name + ' dans 30 min')}`, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT');
    n++;
  });
  lines.push('END:VCALENDAR');
  return { text: lines.join('\r\n'), n };
}
Object.assign(actions, {
  async 'cal-export'() {
    const v = await askPrompt('À quelle heure tu t\'entraînes d\'habitude ? (ex. 18:30)', state.settings.remindAt || '18:30');
    if (!v) return;
    const mm = String(v).trim().match(/^(\d{1,2})[:hH.]?(\d{2})?$/);
    if (!mm || +mm[1] > 23 || +(mm[2] || 0) > 59) { toast('Heure au format 18:30'); return; }
    const hhmm = `${mm[1].padStart(2, '0')}:${mm[2] || '00'}`;
    state.settings.remindAt = hhmm; save();
    const { text, n } = buildIcs(hhmm);
    if (!n) { toast('Aucune séance prévue dans les 4 prochaines semaines'); return; }
    const file = new File([text], 'seances-gym-tracker.ics', { type: 'text/calendar' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Mes séances' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast(`${plural(n, 'séance')} prête${n > 1 ? 's' : ''} à ajouter au Calendrier`, 3000);
  },
});
