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
  let h = `<div class="card">
      <input type="date" id="m-date" class="txt" value="${todayISO()}" max="${todayISO()}" style="margin-bottom:10px">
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
      const r = indexedDB.open('gymtracker-photos', 1);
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
    const v = {};
    document.querySelectorAll('[data-mfield]').forEach(i => { const x = num(i.value); if (x != null && x > 0 && x < 300) v[i.dataset.mfield] = x; });
    if (!Object.keys(v).length) { toast('Remplis au moins une mesure'); return; }
    const date = $('#m-date').value || todayISO();
    state.measures = state.measures || [];
    const ex = state.measures.find(m => m.date === date);
    if (ex) Object.assign(ex.v, v); else state.measures.push({ date, v });
    save(); checkBadges(); render(); toast('Mensurations enregistrées 📏');
  },
  async 'del-measure'(d) {
    if (!await askConfirm(`Supprimer les mesures du ${fmtDate(d.date)} ?`)) return;
    state.measures = state.measures.filter(m => m.date !== d.date); save(); render();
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
