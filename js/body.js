'use strict';

/* =========================================================
   Corps : poids (vue dans app.js), mensurations, photos.
   Les photos sont stockées dans IndexedDB (trop lourdes pour localStorage).
   ========================================================= */

const MEASURES = [
  ['bras', 'Bras'], ['avantbras', 'Avant-bras'], ['epaules', 'Épaules'], ['poitrine', 'Poitrine'],
  ['taille', 'Taille'], ['hanches', 'Hanches'], ['cuisse', 'Cuisse'], ['mollet', 'Mollet'], ['cou', 'Cou'],
];
const POSES = ['Face', 'Profil', 'Dos'];

function viewCorps() {
  const m = ui.bodyMode || 'poids';
  const seg = `<div class="seg seg3">
      <button class="${m === 'poids' ? 'on' : ''}" data-action="body-mode" data-m="poids">Poids</button>
      <button class="${m === 'mesures' ? 'on' : ''}" data-action="body-mode" data-m="mesures">Mensurations</button>
      <button class="${m === 'photos' ? 'on' : ''}" data-action="body-mode" data-m="photos">Photos</button>
    </div>`;
  return banner('tete-cote', 'Ton corps', 'Poids, mensurations, photos', 'sm', '58%') + seg + (m === 'mesures' ? viewMesures() : m === 'photos' ? viewPhotos() : viewPoids());
}

/* ---------- Mensurations ---------- */
const sortedMeasures = () => [...(state.measures || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
function measureSeries(key) {
  return sortedMeasures().filter(x => x.v[key] != null).map(x => ({ x: dayN(x.date), y: x.v[key], date: x.date }));
}

function viewMesures() {
  const M = sortedMeasures();
  const lastVal = k => { const s = measureSeries(k); return s.length ? s[s.length - 1].y : null; };
  const lastD = M.length ? M[M.length - 1].date : null, ago = lastD ? today() - dayN(lastD) : null;
  let h = compCard() + `<span class="label">Nouvelle mesure</span><div class="card">
      ${lastD ? `<p class="muted" style="font-size:14px;margin:0 0 10px">Dernière mesure : <b style="color:${ago >= 28 ? 'var(--warn)' : 'var(--text)'}">${ago === 0 ? "aujourd'hui" : ago === 1 ? 'hier' : `il y a ${ago} jours`}</b>${ago >= 28 ? ' · c\'est le bon moment pour refaire le point' : ''}</p>` : ''}
      <input type="date" id="m-date" class="txt" aria-label="Date des mesures" value="${todayISO()}" max="${todayISO()}" style="margin-bottom:10px">
      <div class="grid-m">${MEASURES.map(([k, l]) => `<label>${l}<span class="fld"><input data-mfield="${k}" inputmode="decimal" placeholder="${lastVal(k) != null ? inVal(lastVal(k)) : '–'}"><span>cm</span></span></label>`).join('')}</div>
      <button class="btn primary big" data-action="add-measure" style="margin:12px 0 0">Enregistrer</button>
      <p class="muted" style="font-size:13px;margin:8px 0 0">Mesure à froid, le matin, toujours au même endroit (bras contracté, taille au nombril…). Une fois toutes les 2 à 4 semaines suffit.</p>
    </div>`;
  if (!M.length) return h + `<div class="card empty"><p>Aucune mensuration pour l'instant.</p></div>`;

  const t = today();
  const rows = MEASURES.map(([k, l]) => {
    const s = measureSeries(k);
    if (!s.length) return '';
    const last = s[s.length - 1], first = s[0];
    const b30 = [...s].reverse().find(p => p.x <= t - 30);
    const d = (a, b) => { const x = a - b; return `<span class="${Math.abs(x) < 0.05 ? 'muted' : ''}">${x > 0 ? '+' : x < 0 ? '−' : '±'}${fmt1(Math.abs(x))}</span>`; };
    return `<button class="m-row${ui.measure === k ? ' sel' : ''}" data-action="pick-measure" data-k="${k}">
      <span>${l}</span><b>${fmt1(last.y)}</b><span>${s.length > 1 ? d(last.y, first.y) : '–'}</span><span>${b30 && b30 !== last ? d(last.y, b30.y) : '–'}</span></button>`;
  }).join('');
  const sel = ui.measure && measureSeries(ui.measure).length ? ui.measure : MEASURES.find(([k]) => measureSeries(k).length)[0];
  const c = chart({ series: [{ label: MEASURES.find(x => x[0] === sel)[1] + ' (cm)', pts: measureSeries(sel) }], aria: 'Mensuration' });
  h += `<span class="label">Évolution · touche une ligne pour la courbe</span>
    <div class="card m-table"><div class="m-row m-h"><span></span><span>Actuel</span><span>Depuis début</span><span>30 j</span></div>${rows}</div>
    ${c ? `<div class="card">${c}</div>` : `<div class="card muted">La courbe apparaîtra à la 2ᵉ mesure.</div>`}
    <span class="label">Historique</span>
    <div class="card">${[...M].reverse().map(x => `<div class="list-row"><div>${fmtDate(x.date)}<div class="muted" style="font-size:13px">${MEASURES.filter(([k]) => x.v[k] != null).map(([k, l]) => `${l} ${fmt1(x.v[k])}`).join(' · ')}</div></div>
      <button class="x-btn" data-action="del-measure" data-date="${x.date}" aria-label="Supprimer">×</button></div>`).join('')}</div>`;
  return h;
}

/* ---------- Photos (IndexedDB) ---------- */
const PhotoDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open(DEMO ? 'gymtracker-photos-demo' : 'gymtracker-photos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', mode), q = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(q && q.result);
      tx.onerror = () => rej(tx.error);
    });
  },
  all() { return this.run('readonly', s => s.getAll()).then(xs => (xs || []).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at))); },
  put(p) { return this.run('readwrite', s => s.put(p)); },
  del(id) { return this.run('readwrite', s => s.delete(id)); },
};
const photoURLs = new Map();
const photoURL = p => { if (!photoURLs.has(p.id)) photoURLs.set(p.id, URL.createObjectURL(p.blob)); return photoURLs.get(p.id); };

async function downscale(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}

function viewPhotos() {
  return `<div class="card">
      <div class="grid2" style="margin:0">
        <label>Pose<select id="ph-pose">${POSES.map(p => `<option ${ui.phPose === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
        <label>Date<input type="date" id="ph-date" class="txt" value="${todayISO()}" max="${todayISO()}" style="padding:9px"></label>
      </div>
      <label class="btn primary big file-btn" style="margin:10px 0 0">📷 Ajouter une photo<input type="file" id="photo-file" accept="image/*"></label>
      <p class="muted" style="font-size:13px;margin:8px 0 0">Même endroit, même lumière, même heure (le matin), même pose. Une série toutes les 2 à 4 semaines. Les photos restent sur ce téléphone et ne sont jamais partagées avec tes amis.</p>
    </div>
    <div id="photo-cmp"></div>
    <div id="photo-grid"><p class="muted" style="text-align:center">Chargement…</p></div>`;
}

async function fillPhotos() {
  const grid = document.getElementById('photo-grid');
  if (!grid) return;
  let photos;
  try { photos = await PhotoDB.all(); } catch (e) { grid.innerHTML = '<div class="card muted">Stockage des photos indisponible sur ce navigateur.</div>'; return; }
  if (!grid.isConnected) return;   // l'écran a changé pendant le chargement des photos
  ui.phCount = photos.length;
  const sel = (ui.phSel || []).filter(id => photos.some(p => p.id === id));
  ui.phSel = sel;
  if (!photos.length) { grid.innerHTML = '<div class="card empty"><p>Aucune photo. Prends ta photo « avant » aujourd\'hui : dans 3 mois tu seras content de l\'avoir 📸</p></div>'; }
  else {
    const byDate = new Map();
    photos.forEach(p => (byDate.get(p.date) || byDate.set(p.date, []).get(p.date)).push(p));
    grid.innerHTML = `<p class="muted" style="font-size:14px">Touche 2 photos pour les comparer.</p>` + [...byDate].map(([d, ps]) => `
      <span class="label">${fmtDate(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      <div class="photo-grid">${ps.map(p => `<button class="ph${sel.includes(p.id) ? ' sel' : ''}" data-action="photo-pick" data-id="${p.id}">
        <img src="${photoURL(p)}" alt="${esc(p.pose)}" loading="lazy"><span>${esc(p.pose)}</span>${sel.includes(p.id) ? `<b class="ph-n">${sel.indexOf(p.id) + 1}</b>` : ''}</button>`).join('')}</div>`).join('');
  }
  const cmp = document.getElementById('photo-cmp');
  if (!cmp) return;
  const S = sel.map(id => photos.find(p => p.id === id)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (S.length === 2) {
    cmp.innerHTML = `<div class="card">
      <div class="ph-compare" id="ph-compare">
        <img src="${photoURL(S[0])}" alt="avant"><img src="${photoURL(S[1])}" alt="après" class="ph-after" style="clip-path:inset(0 0 0 50%)">
        <div class="ph-line" style="left:50%"></div>
        <span class="ph-tag l">${fmtDate(S[0].date, { day: 'numeric', month: 'short', year: '2-digit' })}</span><span class="ph-tag r">${fmtDate(S[1].date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
      </div>
      <input type="range" min="0" max="100" value="50" data-phslider class="ph-range" aria-label="Comparer">
      <div class="muted" style="text-align:center;font-size:14px">${daysBetweenTxt(S[0].date, S[1].date)} d'écart · glisse pour comparer</div>
      <div class="row"><button class="btn small ghost" data-action="photo-clear" style="flex:1">Fermer</button></div></div>`;
  } else if (S.length === 1) {
    cmp.innerHTML = `<div class="card"><img src="${photoURL(S[0])}" class="ph-full" alt="">
      <div class="row"><button class="btn small ghost" data-action="photo-clear" style="flex:1">Fermer</button>
      <button class="btn small ghost" data-action="photo-share" data-id="${S[0].id}">Partager</button>
      <button class="btn small ghost danger" data-action="photo-del" data-id="${S[0].id}">Supprimer</button></div></div>`;
  } else cmp.innerHTML = '';
}
function daysBetweenTxt(a, b) {
  const d = Math.abs(dayN(b) - dayN(a));
  return d >= 60 ? `${Math.round(d / 30)} mois` : d >= 14 ? `${Math.round(d / 7)} semaines` : plural(d, 'jour');
}

async function addPhoto(file) {
  try {
    toast('Enregistrement…');
    const blob = await downscale(file);
    const date = ($('#ph-date') && $('#ph-date').value) || todayISO();
    const pose = ($('#ph-pose') && $('#ph-pose').value) || 'Face';
    ui.phPose = pose;
    await PhotoDB.put({ id: uid(), date, pose, at: Date.now(), blob });
    toast('Photo ajoutée 📸');
    render();
  } catch (e) { toast('Impossible d\'enregistrer la photo'); }
}

Object.assign(actions, {
  'body-mode'(d) { ui.bodyMode = d.m; render(); window.scrollTo(0, 0); },
  'add-measure'() {
    const before = sortedMeasures();
    const v = {};
    document.querySelectorAll('[data-mfield]').forEach(i => { const x = num(i.value); if (x != null && x > 0 && x < 300) v[i.dataset.mfield] = x; });
    if (!Object.keys(v).length) { toast('Remplis au moins une mesure'); return; }
    const date = $('#m-date').value || todayISO();
    state.measures = state.measures || [];
    const ex = state.measures.find(m => m.date === date);
    if (ex) Object.assign(ex.v, v); else state.measures.push({ date, v });
    save(); checkBadges(); render();
    const d = measureDiff(v, before.filter(m => m.date < date));
    toast(d.length ? `📏 Enregistré · ${d.slice(0, 3).map(x => `${x.l} ${x.txt}`).join(' · ')}` : 'Mensurations enregistrées 📏', 4000);
  },
  'del-measure'(d) {
    removeWithUndo(() => state.measures, v => { state.measures = v; }, m => m.date === d.date, `Mesures du ${fmtDate(d.date)} supprimées`);
  },
  'pick-measure'(d) { ui.measure = d.k; render(); },
  'photo-pick'(d) {
    const s = ui.phSel || [];
    ui.phSel = s.includes(d.id) ? s.filter(x => x !== d.id) : [...s, d.id].slice(-2);
    fillPhotos();
    if (ui.phSel.length) requestAnimationFrame(() => document.getElementById('photo-cmp')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  },
  'photo-clear'() { ui.phSel = []; fillPhotos(); },
  async 'photo-del'(d) {
    if (!await askConfirm('Supprimer cette photo ?')) return;
    await PhotoDB.del(d.id);
    if (photoURLs.has(d.id)) { URL.revokeObjectURL(photoURLs.get(d.id)); photoURLs.delete(d.id); }
    ui.phSel = []; fillPhotos();
  },
  async 'photo-share'(d) {
    const p = (await PhotoDB.all()).find(x => x.id === d.id);
    if (!p) return;
    const file = new File([p.blob], `progression-${p.date}-${p.pose}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* annulé */ } }
    else toast('Partage indisponible : appui long sur la photo → Enregistrer');
  },
});

document.addEventListener('input', e => {
  if (e.target.matches('[data-phslider]')) {
    const v = e.target.value, box = document.getElementById('ph-compare');
    if (!box) return;
    box.querySelector('.ph-after').style.clipPath = `inset(0 0 0 ${v}%)`;
    box.querySelector('.ph-line').style.left = v + '%';
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'photo-file' && e.target.files[0]) { addPhoto(e.target.files[0]); e.target.value = ''; }
});

/* ---------- Composition corporelle (taille + mensurations) ----------
   Masse grasse estimée par la méthode de l'US Navy (cou, taille, hanches pour les femmes),
   masse maigre = poids × (1 − %MG), FFMI normalisé = masse maigre / taille² + 6,1 × (1,8 − taille). */
const sexF = () => state.profile.sex === 'F';
function weightAround(iso) {
  const n = dayN(iso), near = state.weights.filter(w => Math.abs(dayN(w.date) - n) <= 3).map(w => w.kg);
  if (near.length) return sum(near) / near.length;
  let best = null;
  state.weights.forEach(w => { const d = Math.abs(dayN(w.date) - n); if (d <= 14 && (!best || d < best.d)) best = { d, kg: w.kg }; });
  return best ? best.kg : null;
}
function navyBodyFat(h, neck, waist, hip) {
  const L = Math.log10;
  const v = sexF()
    ? 495 / (1.29579 - 0.35004 * L(waist + hip - neck) + 0.221 * L(h)) - 450
    : 495 / (1.0324 - 0.19077 * L(waist - neck) + 0.15456 * L(h)) - 450;
  return Number.isFinite(v) && v > 2 && v < 60 ? v : null;
}
function compSeries() {
  const h = state.profile.height;
  if (!h) return [];
  const cur = {}, out = [];
  sortedMeasures().forEach(m => {
    Object.assign(cur, m.v);
    if (m.v.cou == null && m.v.taille == null && m.v.hanches == null) return;
    if (!cur.cou || !cur.taille || (sexF() && !cur.hanches)) return;
    const w = weightAround(m.date), bf = navyBodyFat(h, cur.cou, cur.taille, cur.hanches);
    if (!w || bf == null) return;
    const hm = h / 100, lean = w * (1 - bf / 100);
    out.push({ date: m.date, x: dayN(m.date), w, bf, lean, fat: w - lean, ffmi: lean / (hm * hm) + 6.1 * (1.8 - hm) });
  });
  return out;
}
const FFMI_SCALE = () => (sexF()
  ? [[14.5, 'sous la moyenne'], [16.5, 'dans la moyenne'], [18, 'musclée'], [19.5, 'très musclée'], [21, 'exceptionnelle'], [99, 'au-delà de la limite naturelle habituelle']]
  : [[18, 'sous la moyenne'], [20, 'dans la moyenne'], [22, 'musclé'], [23.5, 'très musclé'], [25, 'exceptionnel'], [99, 'au-delà de la limite naturelle habituelle']]);
const ffmiLabel = v => FFMI_SCALE().find(([t]) => v < t)[1];

function heightForm(compact) {
  return `<div class="h-form"><span class="fld"><input id="h-in" inputmode="numeric" placeholder="${sexF() ? '165' : '178'}" value="${state.profile.height || ''}"><span>cm</span></span>
    <button class="btn small primary" data-action="save-height">${state.profile.height ? 'Modifier' : 'Enregistrer'}</button></div>${compact ? '' : '<p class="muted" style="font-size:12px;margin:6px 0 0">Ta taille, une seule fois.</p>'}`;
}
function compCard(mini) {
  const C = compSeries(), last = C[C.length - 1];
  if (mini) return last ? `<button class="card comp-mini" data-action="body-mode" data-m="mesures"><span>${ic('person')} Composition</span><b>${fmt1(last.bf)} % gras · FFMI ${fmt1(last.ffmi)}</b><span class="muted">›</span></button>` : '';
  let h = `<span class="label">Composition corporelle</span><div class="card comp">`;
  if (!state.profile.height) return h + `<p style="margin:0 0 8px">Renseigne ta taille pour estimer ton taux de gras, ta masse maigre et ton indice de muscle (FFMI) à partir de tes mensurations.</p>${heightForm()}</div>`;
  if (!last) return h + `<p style="margin:0">Note ton <b>tour de cou</b> et ton <b>tour de taille</b>${sexF() ? ' ainsi que tes <b>hanches</b>' : ''} ci-dessous (et une pesée proche de la date) pour voir ta composition.</p>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Taille au nombril, cou juste sous la pomme d'Adam, ruban à plat, sans serrer.</p>
    <details style="margin-top:8px"><summary class="muted" style="font-size:13px">Taille : ${state.profile.height} cm</summary>${heightForm(true)}</details></div>`;
  const sc = FFMI_SCALE(), lo = sexF() ? 12 : 16, hi = sexF() ? 23 : 27, pos = Math.max(0, Math.min(1, (last.ffmi - lo) / (hi - lo)));
  const first = C.find(p => p.x >= last.x - 120), ref = first && first !== last ? first : null;   // tendance sur ~4 mois
  let change = '';
  if (ref) {
    const dw = last.w - ref.w, dl = last.lean - ref.lean, df = last.fat - ref.fat, sg = v => `${v >= 0 ? '+' : '−'}${fmt1(Math.abs(v))}`;
    change = `<div class="comp-change">Depuis le ${fmtDate(ref.date, { day: 'numeric', month: 'short' })} : <b>${sg(dw)} kg</b>, dont <b class="lean">${sg(dl)} kg de masse maigre</b> et <b class="fat">${sg(df)} kg de gras</b></div>`;
  }
  const ch = C.length > 1 ? chart({ series: [{ label: 'FFMI', pts: C.map(p => ({ x: p.x, y: p.ffmi })) }], aria: 'FFMI', yFmt: v => fmt1(v) }) : '';
  return h + `<div class="comp-stats">
      <div><small>Masse grasse</small><b>${fmt1(last.bf)} %</b><span>${fmt1(last.fat)} kg</span></div>
      <div><small>Masse maigre</small><b>${fmt1(last.lean)} kg</b><span>sur ${fmt1(last.w)} kg</span></div>
      <div><small>FFMI</small><b>${fmt1(last.ffmi)}</b><span>${ffmiLabel(last.ffmi)}</span></div></div>
    <div class="ffmi-bar">${sc.slice(0, -1).map(([t]) => `<i style="left:${(Math.max(0, Math.min(1, (t - lo) / (hi - lo))) * 100).toFixed(1)}%"></i>`).join('')}<b style="left:${(pos * 100).toFixed(1)}%"></b></div>
    <div class="ffmi-legend"><span>${lo}</span><span>moyenne</span><span>très musclé${sexF() ? 'e' : ''}</span><span>limite ~${sexF() ? 21 : 25}</span></div>
    ${change}${ch ? `<div style="margin-top:8px">${ch}</div>` : ''}
    <p class="muted" style="font-size:12px;margin:8px 0 0">Estimation (méthode US Navy, environ ±3-4 %) : fiable pour suivre une tendance, pas pour une valeur exacte. Mesure toujours dans les mêmes conditions.</p>
    <details style="margin-top:6px"><summary class="muted" style="font-size:13px">Taille : ${state.profile.height} cm</summary>${heightForm(true)}</details>
  </div>`;
}
const compContext = () => { const C = compSeries(), l = C[C.length - 1]; return l ? `Composition estimée (${fmtDate(l.date)}) : ${fmt1(l.bf)} % de masse grasse, masse maigre ${fmt1(l.lean)} kg, FFMI ${fmt1(l.ffmi)} (${ffmiLabel(l.ffmi)}), taille ${state.profile.height} cm.` : (state.profile.height ? `Taille : ${state.profile.height} cm.` : ''); };

Object.assign(actions, {
  'save-height'() {
    const v = num(($('#h-in') || {}).value);
    if (!v || v < 120 || v > 230) { toast('Taille en cm, entre 120 et 230'); return; }
    state.profile.height = Math.round(v); save(); render(); toast('Taille enregistrée');
  },
});

/** Écart de chaque mesure avec la précédente valeur connue (avant la date saisie). */
function measureDiff(v, prev) {
  return MEASURES.map(([k, l]) => {
    if (v[k] == null) return null;
    const p = [...prev].reverse().find(m => m.v[k] != null);
    if (!p) return null;
    const d = Math.round((v[k] - p.v[k]) * 10) / 10;
    return { k, l, d, from: p.v[k], to: v[k], days: dayN(todayISO()) - dayN(p.date), txt: d === 0 ? '=' : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} cm` };
  }).filter(Boolean);
}

/** Saisie rapide des mensurations depuis l'accueil, puis bilan de l'évolution. */
function openMeasureSheet() {
  const before = sortedMeasures(), last = k => { const s = measureSeries(k); return s.length ? s[s.length - 1].y : null; };
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet ms-sheet" role="dialog" aria-modal="true" aria-label="Mensurations">
    <div class="sheet-grab"></div><h3 class="sheet-title">📏 Mensurations du jour</h3>
    <p class="sheet-text" style="margin-bottom:10px">À froid, toujours au même endroit. Remplis seulement ce que tu mesures : en gris, ta dernière valeur.</p>
    <div class="grid-m">${MEASURES.map(([k, l]) => `<label>${l}<span class="fld"><input data-qm="${k}" inputmode="decimal" placeholder="${last(k) != null ? inVal(last(k)) : '–'}"><span>cm</span></span></label>`).join('')}</div>
    <div class="sheet-btns" style="margin-top:14px"><button class="btn ghost" data-r="cancel">Plus tard</button><button class="btn primary" data-r="ok">Enregistrer</button></div></div>`;
  const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); };
  bg.addEventListener('click', e => {
    if (e.target === bg) return close();
    const r = e.target.closest('[data-r]'); if (!r) return;
    haptic();
    if (r.dataset.r === 'cancel') { actions['measure-later'](); return close(); }
    if (r.dataset.r === 'view') { close(); ui.tab = 'poids'; ui.bodyMode = 'mesures'; render(); window.scrollTo(0, 0); return; }
    if (r.dataset.r === 'close') return close();
    const v = {};
    bg.querySelectorAll('[data-qm]').forEach(i => { const x = num(i.value); if (x != null && x > 0 && x < 300) v[i.dataset.qm] = x; });
    if (!Object.keys(v).length) { toast('Remplis au moins une mesure'); return; }
    const date = todayISO();
    state.measures = state.measures || [];
    const ex = state.measures.find(m => m.date === date);
    if (ex) Object.assign(ex.v, v); else state.measures.push({ date, v });
    save(); checkBadges(); render();
    const D = measureDiff(v, before.filter(m => m.date < date)), days = D.length ? D[0].days : 0;
    bg.querySelector('.sheet').innerHTML = `<div class="sheet-grab"></div><h3 class="sheet-title">${D.length ? '📈 Ton évolution' : '✅ Enregistré'}</h3>
      ${D.length ? `<p class="sheet-text" style="margin-bottom:10px">Par rapport à ta dernière mesure${days ? ` (il y a ${plural(days, 'jour')})` : ''} :</p>
        <div class="ms-diff">${D.map(x => `<div><span>${x.l}</span><span class="muted">${fmt(x.from)} → <b style="color:var(--text)">${fmt(x.to)}</b></span><b class="${x.d === 0 ? '' : (x.k === 'taille' || x.k === 'hanches') === (x.d < 0) ? 'ms-good' : 'ms-mid'}">${x.txt}</b></div>`).join('')}</div>
        <p class="muted" style="font-size:12px;margin:8px 0 0">À ±0,5 cm près, c'est souvent la marge de mesure : regarde la tendance sur plusieurs mois.</p>`
      : `<p class="sheet-text">Premières mensurations notées : dans 4 semaines, je te proposerai de les refaire pour voir ce qui a changé.</p>`}
      <div class="sheet-btns" style="margin-top:14px"><button class="btn ghost" data-r="close">Fermer</button><button class="btn primary" data-r="view">Voir les courbes</button></div>`;
    hapticPattern('set');
  });
  document.body.appendChild(bg);
}
