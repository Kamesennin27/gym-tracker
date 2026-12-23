'use strict';

/* =========================================================
   Gym Tracker — socle : utilitaires, données, historique
   Les fichiers sont chargés dans l'ordre : core → coach → charts → social → app
   ========================================================= */

const APP_VERSION = '1.28.2';
/** Mode démo : un profil séparé avec un an de fausses données (voir demo.js). */
const DEMO = (() => { try { return localStorage.getItem('gymtracker:mode') === 'demo'; } catch (e) { return false; } })();
const KEY = DEMO ? 'gymtracker:demo' : 'gymtracker:v1';

/* ---------- Utilitaires ---------- */
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const int = v => { const n = num(v); return n == null ? null : Math.round(n); };
const norm = s => String(s || '').trim().toLowerCase();
const round = (n, step) => Math.round(n / step) * step;
const floorTo = (n, step) => Math.floor(n / step + 1e-9) * step;
const r1 = n => Math.round(n * 10) / 10;
const fmt = n => n == null ? '–' : (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const fmt1 = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtPct = p => `${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(Math.round(p * 1000) / 10).toLocaleString('fr-FR')} %`;
const fmtK = n => n >= 10000 ? `${(Math.round(n / 100) / 10).toLocaleString('fr-FR')} t` : `${fmt(Math.round(n))} kg`;
const inVal = n => n == null ? '' : String(n).replace('.', ',');
const isoOf = ts => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const todayISO = () => isoOf(Date.now());
const dayN = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const today = () => dayN(todayISO());
const isoFromDayN = n => new Date(n * 864e5).toISOString().slice(0, 10);
const mondayOf = iso => { const n = dayN(iso); const dow = (new Date(n * 864e5).getUTCDay() + 6) % 7; return isoFromDayN(n - dow); };
const fmtDate = (v, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(typeof v === 'string' ? v + 'T12:00:00' : v).toLocaleDateString('fr-FR', opts);
const fmtDay = (n, opts = { day: 'numeric', month: 'short' }) => fmtDate(isoFromDayN(n), opts);
const fmtDur = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const fmtClock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const daysAgoN = d => { const x = today() - d; return x <= 0 ? "aujourd'hui" : x === 1 ? 'hier' : `il y a ${x} j`; };
const daysAgo = ts => daysAgoN(dayN(isoOf(ts)));
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const sum = xs => xs.reduce((a, b) => a + b, 0);

/** Clé d'exercice tolérante (accents, pluriels, ponctuation) : « Tractions » = « traction ». */
const _keyCache = new Map();
function keyEx(name) {
  const n = String(name || '');
  let k = _keyCache.get(n);
  if (k == null) {
    k = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
      .map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ');
    _keyCache.set(n, k);
  }
  return k;
}

/** « 8 », « 8-12 », 10 → {min, max} */
function parseReps(v) {
  if (v == null || v === '') return null;
  const m = String(v).match(/(\d+)\s*(?:[-–à]\s*(\d+))?/);
  if (!m) return null;
  const a = +m[1], b = m[2] ? +m[2] : a;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}
const repsLabel = rr => !rr ? '' : rr.min === rr.max ? `${rr.min}` : `${rr.min}–${rr.max}`;

/** 1RM estimé (Epley). Si un RPE est noté, les reps en réserve sont comptées. */
function e1rm(s) {
  if (!s || !s.w || !s.r || s.u) return 0;
  const rir = s.rpe ? Math.max(0, 10 - s.rpe) : 0;
  const reps = s.r + rir;
  return reps <= 1 ? s.w : s.w * (1 + Math.min(reps, 15) / 30);
}
/** Charge réalisable pour n reps avec un 1RM donné (Epley inversé). */
const loadFor = (oneRM, reps) => oneRM / (1 + reps / 30);

/* Types d'exercice : répétitions (par défaut), durée (gainage… en secondes) ou cardio (minutes, km, kcal).
   r porte les secondes / minutes ; s.u ('s' | 'min') l'indique sur chaque série enregistrée. */
const CARDIO_RE = /(?<![a-zà-ÿ])(tapis|course( [àa] pied)?|courir|footing|jogging|running|run|sprints?|fractionn[ée]s?|v[ée]lo|v[ée]lo elliptique|bike|biking|cyclisme|spinning|rameur|elliptique|corde [àa] sauter|stair ?master|stepper|escaliers?|marche|natation|nage|aquagym|aquabike|cardio|hiit|tabata|airbike|assault bike|ski ?erg|boxe|kick ?boxing|zumba|danse|randonn[ée]e|rando|trottinette|roller|padel|tennis|badminton|squash|foot|football|basket|basketball|handball)(?![a-zà-ÿ])/i;
const TIME_RE = /(?<![a-zà-ÿ])(gainage|planche|plank|chaise|wall ?sit|isom[ée]trique|suspension|dead ?hang|hollow|l-?sit|superman tenu)(?![a-zà-ÿ])/i;
function exKind(name) {
  const k = typeof meta === 'function' ? meta(name).kind : null;
  if (k) return k;
  return CARDIO_RE.test(name) && !/fermier|farmer/i.test(name) ? 'cardio' : TIME_RE.test(name) ? 'time' : 'reps';
}
const unitOf = name => ({ cardio: 'min', time: 's' }[exKind(name)] || '');
const fmtSec = n => n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n} s`;
/** Intensité du cardio (test de la parole) : 1 récup → 5 max. */
const CARDIO_IT = [null, ['Récup', 'très facile, tu pourrais chanter'], ['Facile', 'tu parles sans problème'], ['Modérée', 'phrases courtes'], ['Intense', 'quelques mots seulement'], ['Max', 'à fond, fractionné']];
const itName = v => (CARDIO_IT[v] ? CARDIO_IT[v][0] : '');
const setStr = (s, name) => s.u === 'min' ? `${s.r ?? '?'} min${s.km ? ` · ${fmt(s.km)} km` : ''}${s.km && s.r && typeof paceStr === 'function' ? ` · ${paceStr(s.km, s.r, name)}` : ''}${s.kcal ? ` · ${s.kcal} kcal` : ''}${s.it ? ` · ${itName(s.it).toLowerCase()}` : ''}`
  : (s.t === 'drop' ? '↘' : s.t === 'rp' ? 'RP ' : '') + (s.u === 's' ? (s.w ? `+${fmt(s.w)} kg ` : '') + fmtSec(s.r ?? 0) : s.w ? `${fmt(s.w)}×${s.r ?? '?'}` : `${s.r ?? '?'} reps`) + (s.rpe ? `@${fmt(s.rpe)}` : '') + (s.pr ? ' 🏆' : '');
const setsStr = (sets, name) => sets.map(x => setStr(x, name)).join(sets.some(s => s.u === 'min') ? ' + ' : ' · ');
const volumeOf = sets => sum(sets.map(s => (s.u ? 0 : (s.w || 0) * (s.r || 0))));
/** Volume d'un exercice : tractions, dips et pompes comptent aussi le poids du corps (pompes ≈ 65 %). */
const BW_VOL_RE = /traction|pull-?up|chin-?up|\bdips?\b(?!.*(machine|assis))|\bpompes?\b|push-?up/i;
function exVolume(e) {
  if (!BW_VOL_RE.test(e.name) || typeof bodyweightNow !== 'function') return volumeOf(e.sets);
  const bw = bodyweightNow() || 0, f = /pompe|push/i.test(e.name) ? 0.65 : 1;
  return sum(e.sets.map(s => (s.u ? 0 : (bw * f + (s.w || 0)) * (s.r || 0))));
}
const sessionVolume = s => sum(s.exercises.map(exVolume));
const sessionSets = s => sum(s.exercises.map(e => e.sets.length));
const sessionPRs = s => sum(s.exercises.map(e => e.sets.filter(x => x.pr).length));

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.classList.remove('has-undo');
  t.innerHTML = typeof iconHTML === 'function' ? iconHTML(msg) : esc(msg);
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
/** Illustration de fond (dossier img/), fondue vers la gauche. */
const art = (name, cls = '') => `<div class="art ${cls}" style="background-image:url(img/${name}.jpg)" aria-hidden="true"></div>`;
/** Bannière illustrée pleine largeur. */
const banner = (name, title, sub = '', cls = '', pos = '30%') => `<div class="banner ${cls}"><div class="banner-bg" style="background-image:url(img/${name}.jpg);background-position:${cls.includes('sm') ? 'right' : 'center'} ${pos}"></div><div class="banner-txt"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`;

function hideToast() { clearTimeout(toast._t); $('#toast').classList.remove('show'); }

/* ---------- Données ---------- */
const defaultSettings = () => ({
  defaultRest: 120, increment: 2.5, keepAwake: true, askRPE: true,
  bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], weeklyGoal: 4,
});
const defaultState = () => ({
  profile: { id: uid(), name: '', emoji: '💪', goal: 'mixte' },
  programs: [],   // {id, name, exercises:[{id, name, sets, reps:'8-12', rest, superset}]}
  sessions: [],   // {id, programId, name, start, end, exercises:[{name, sets:[{w, r, rpe, pr}]}]}
  active: null,   // séance en cours
  weights: [],    // {date:'AAAA-MM-JJ', kg}
  measures: [],   // {date, v:{bras, taille…}}
  exMeta: {},     // nom normalisé → {note, plates, muscle}
  friends: [],    // profils partagés par les amis (voir social.js)
  settings: defaultSettings(),
});

function hydrate(s) {
  const d = defaultState();
  return {
    ...d, ...s,
    profile: { ...d.profile, ...(s.profile || {}) },
    exMeta: s.exMeta || {}, friends: s.friends || [], measures: s.measures || [], cloud: s.cloud || null,
    settings: { ...d.settings, ...(s.settings || {}) },
  };
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); const s = JSON.parse(raw); if (s) { lastSaved = raw; return hydrate(s); } }
  catch (e) {
    // données illisibles : on garde une copie brute pour pouvoir les récupérer
    try { if (raw) localStorage.setItem(KEY + ':corrompu:' + Date.now(), raw); } catch (_) { /* plein */ }
    setTimeout(() => toast('⚠️ Données illisibles mises de côté. Restaure ta sauvegarde (⚙︎).', 6000), 800);
  }
  return defaultState();
}
/* Cache des calculs lourds : vidé à chaque sauvegarde (donc à chaque modification) et au changement de jour. */
let DATA_REV = 0;
function memo(fn, keyFn = (...a) => a.join('\u0001')) {
  let rev = -1, day = '', m = new Map();
  return (...a) => {
    const d = todayISO();
    if (rev !== DATA_REV || day !== d || m.size > 500) { m = new Map(); rev = DATA_REV; day = d; }
    const k = keyFn(...a);
    if (m.has(k)) return m.get(k);
    const v = fn(...a); m.set(k, v); return v;
  };
}
/* ---------- Écriture locale ----------
   localStorage reste le stockage principal (photos : IndexedDB, à part).
   - pas de réécriture si rien n'a changé ;
   - en cas d'échec (stockage plein, navigation privée) : alerte qui reste affichée tant que ce n'est pas réglé,
     les données restent en mémoire et chaque modification suivante retente l'écriture. Rien n'est effacé tout seul. */
let lastSaved = null, saveFail = null;
const isQuotaErr = e => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
function save() {
  DATA_REV++;
  let str;
  try { str = JSON.stringify(state); } catch (e) { console.error('save', e); return false; }
  if (str === lastSaved && !saveFail) return true;
  try {
    localStorage.setItem(KEY, str);
    lastSaved = str;
    if (saveFail) { saveFail = null; storageAlert(); toast('✅ Données de nouveau enregistrées sur le téléphone', 3000); }
    return true;
  } catch (e) {
    const first = !saveFail;
    saveFail = { quota: isQuotaErr(e), at: Date.now() };
    console.error('save', e);
    storageAlert();
    if (first) toast(saveFail.quota ? '⚠️ Stockage plein : erreur de sauvegarde sur le téléphone' : '⚠️ Erreur de sauvegarde sur le téléphone', 5000);
    return false;
  }
}
/** Bandeau persistant tant que l'écriture échoue. */
function storageAlert() {
  let el = document.getElementById('storage-alert');
  if (!saveFail) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'storage-alert'; el.setAttribute('role', 'alert');
    (document.body || document.documentElement).appendChild(el);
  }
  el.innerHTML = `<b>⚠️ ${saveFail.quota ? 'Stockage du téléphone plein' : 'Enregistrement impossible'}</b>
    <span>Tes dernières modifications ne sont pas enregistrées sur le téléphone${saveFail.quota ? '' : ' (navigation privée ?)'}. Exporte tes données maintenant${saveFail.quota ? ', puis libère de l\'espace (Réglages → Espace de stockage)' : ''}.</span>
    <span class="sa-row"><button class="btn small primary" data-action="export">Exporter mes données</button>${saveFail.quota ? '<button class="btn small" data-action="storage-open">Espace de stockage</button>' : ''}<button class="btn small ghost" data-action="storage-retry">Réessayer</button></span>`;
}
/** Place occupée par l'app dans localStorage (caractères × 2 octets). */
function storageUsage() {
  const out = { main: 0, demo: 0, copies: [], other: 0 };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), n = (k.length + (localStorage.getItem(k) || '').length) * 2;
      if (k === 'gymtracker:v1') out.main = n;
      else if (k === 'gymtracker:demo') out.demo = n;
      else if (k.startsWith('gymtracker:v1:corrompu:')) out.copies.push({ k, n, at: +k.split(':').pop() || 0 });
      else out.other += n;
    }
  } catch (e) { /* stockage inaccessible */ }
  out.total = out.main + out.demo + out.other + out.copies.reduce((a, c) => a + c.n, 0);
  return out;
}
const fmtMo = n => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024)).toLocaleString('fr-FR')} Ko` : `${(n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`);
/* Un autre onglet / fenêtre de l'app a enregistré : on relit (sinon la prochaine écriture d'ici effacerait la sienne). */
window.addEventListener('storage', e => {
  if (e.key !== KEY || e.newValue == null || e.newValue === lastSaved) return;
  try {
    const s = JSON.parse(e.newValue);
    if (!s) return;
    state = hydrate(s); lastSaved = e.newValue; DATA_REV++;
    if (typeof render === 'function') render();
    toast('🔄 Données mises à jour depuis une autre fenêtre de l\'app', 3000);
  } catch (err) { /* écriture incomplète ou illisible de l'autre côté : on garde nos données */ }
});
// demander au navigateur de ne pas effacer les données du site (sans effet si déjà accordé ou non supporté)
try { if (navigator.storage && navigator.storage.persist && !DEMO) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch (e) { /* rien */ }
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* rien */ } }

const FRESH = (() => { try { return !localStorage.getItem(KEY); } catch (e) { return false; } })();
let state = load();
if (!state.profile.id) state.profile.id = uid();

/* ---------- Thème de couleur ---------- */
const THEMES = [['vert', 'Vert', '#4ade80'], ['rouge', 'Rouge sang', '#ef4444'], ['glace', 'Bleu glace', '#38bdf8'], ['or', 'Or', '#facc15'], ['violet', 'Violet', '#a78bfa'], ['noel', 'Noël', '#e63946', 'linear-gradient(135deg, #e63946 50%, #16a34a 50%)'], ['nouvelan', 'Nouvel An', '#f5c451', 'linear-gradient(135deg, #10183a 50%, #f5c451 50%)'], ['halloween', 'Halloween', '#ff7a1a', 'linear-gradient(135deg, #ff7a1a 50%, #2a0f3d 50%)'], ['toussaint', 'Toussaint', '#f0a656', 'linear-gradient(135deg, #f0a656 50%, #3a2350 50%)'], ['kawaii', 'Kawaii', '#ff6fae', 'linear-gradient(135deg, #ffb3d4 50%, #ff4f9a 50%)'],
  // fêtes du calendrier (5e valeur : icône d'écran d'accueil empruntée à un thème de base)
  ['galette', 'Galette des rois', '#f2c14e', 'linear-gradient(135deg, #f2c14e 50%, #1d2a6b 50%)', 'or'], ['chandeleur', 'Chandeleur', '#f0a24a', 'linear-gradient(135deg, #f6d08a 50%, #c0622a 50%)', 'or'],
  ['valentin', 'Saint-Valentin', '#ff4f7b', 'linear-gradient(135deg, #ff4f7b 50%, #5a0f2a 50%)', 'rouge'], ['carnaval', 'Mardi gras', '#c06bff', 'linear-gradient(135deg, #c06bff 50%, #ffcc33 50%)', 'violet'],
  ['poisson', 'Poisson d\'avril', '#38c6ff', 'linear-gradient(135deg, #38c6ff 50%, #ff8a5c 50%)', 'glace'], ['paques', 'Pâques', '#ffcf5a', 'linear-gradient(135deg, #ffcf5a 50%, #8fe0b0 50%)', 'or'],
  ['muguet', '1er mai', '#7fe0a0', 'linear-gradient(135deg, #f4fff6 50%, #3d9a50 50%)', 'vert'], ['memoire', 'Mémoire (8 mai, 11 novembre)', '#7d97ff', 'linear-gradient(135deg, #7d97ff 50%, #1a2340 50%)', 'glace'],
  ['ciel', 'Ascension et Pentecôte', '#7cc4ff', 'linear-gradient(135deg, #ffffff 50%, #7cc4ff 50%)', 'glace'], ['mamans', 'Fête des mères', '#ff8fc8', 'linear-gradient(135deg, #ff8fc8 50%, #c9a7ff 50%)', 'kawaii'],
  ['papas', 'Fête des pères', '#5b9dff', 'linear-gradient(135deg, #5b9dff 50%, #1c2c55 50%)', 'glace'], ['musique', 'Fête de la musique', '#ff4fd8', 'linear-gradient(135deg, #ff4fd8 50%, #32e0ff 50%)', 'violet'],
  ['juillet', '14 juillet', '#4d7dff', 'linear-gradient(90deg, #2f5bff 33%, #ffffff 33% 66%, #ff3b4e 66%)', 'glace'], ['ete', '15 août', '#ffb03b', 'linear-gradient(135deg, #ffb03b 50%, #23b5d3 50%)', 'or']];
// page d'installation d'un thème (noel.html…) : thème choisi d'office sur une app neuve
if (window.FORCE_THEME && (FRESH || !state.settings.theme)) { state.settings.theme = window.FORCE_THEME; save(); }
/** Après une restauration : l'app installée depuis une page de thème garde ce thème. */
function keepInstallTheme() { if (window.FORCE_THEME) state.settings.theme = window.FORCE_THEME; if (typeof applyTheme === 'function') applyTheme(); }
// lien « ?theme=rouge » : choisit la couleur dès l'ouverture dans Safari (pour l'icône d'écran d'accueil)
try {
  const qt = new URLSearchParams(location.search).get('theme');
  if (qt && THEMES.some(x => x[0] === qt)) { state.settings.theme = qt; save(); }
} catch (e) { /* rien */ }
/* ---------- Thèmes de saison ----------
   Halloween : octobre. Toussaint : 1er → 14 novembre. Noël : 15 novembre → 29 décembre. Nouvel An : 30 décembre → 3 janvier.
   + les fêtes du calendrier (v1.1) : galette des rois, Chandeleur, Saint-Valentin, Mardi gras, poisson d'avril, Pâques,
   1er mai, 8 mai / 11 novembre, Ascension et Pentecôte, fête des mères, fête des pères, fête de la musique, 14 juillet, 15 août.
   Chaque fenêtre a son « jour J » ; si deux fenêtres se chevauchent, la fête la plus proche l'emporte.
   Hors saison ils disparaissent du choix (le code reste) ; en démo ils sont toujours proposés.
   Au début de chaque saison, l'app passe d'office sur le thème de saison (quel que soit le thème
   actuel) ; à la fin, elle enchaîne sur la saison suivante ou rend la couleur d'avant. */
const mdNow = () => { const d = new Date(); return (d.getMonth() + 1) * 100 + d.getDate(); };
const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
function easterNum(y) {   // jour de Pâques (Meeus / Jones / Butcher), en jours depuis 1970
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return dayNum(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}
const FETE_KEYS = ['galette', 'chandeleur', 'valentin', 'carnaval', 'poisson', 'paques', 'muguet', 'memoire', 'ciel', 'mamans', 'papas', 'musique', 'juillet', 'ete'];
const SEASON_THEMES = ['halloween', 'toussaint', 'noel', 'nouvelan', ...FETE_KEYS];
/** Fenêtres de l'année y : [thème, début, fin, jour J] (en jours). */
function seasonWins(y) {
  const W = [], md = (yy, x) => dayNum(yy, x / 100 | 0, x % 100);
  const fx = (k, a, b, c) => { const s = md(y, a), e = md(b < a ? y + 1 : y, b); W.push([k, s, e, md(c < a ? y + 1 : y, c)]); };
  const mv = (k, c, a, b, tag) => W.push([k, c + a, c + b, c, tag]);
  const E = easterNum(y), dow = n => (new Date(n * 864e5).getUTCDay());
  let mere = md(y, 531); mere -= dow(mere); if (mere === E + 49) mere += 7;   // dernier dimanche de mai (sauf Pentecôte)
  let pere = md(y, 601); pere += (7 - dow(pere)) % 7 + 14;                     // 3e dimanche de juin
  fx('halloween', 1001, 1031, 1031); fx('toussaint', 1101, 1114, 1101); fx('noel', 1115, 1229, 1225); fx('nouvelan', 1230, 103, 101);
  fx('galette', 104, 115, 106); fx('chandeleur', 129, 203, 202); fx('valentin', 208, 215, 214); fx('poisson', 330, 401, 401);
  fx('muguet', 428, 501, 501); fx('memoire', 506, 508, 508); fx('memoire', 1110, 1111, 1111); fx('musique', 619, 622, 621);
  fx('juillet', 710, 715, 714); fx('ete', 808, 816, 815);
  mv('carnaval', E - 47, -6, 0); mv('paques', E, -8, 1); mv('ciel', E + 39, -3, 1, 'ascen'); mv('ciel', E + 49, -2, 1, 'pente');
  mv('mamans', mere, -6, 0); mv('papas', pere, -6, 0);
  return W;
}
/** Saison en cours : { k, id, day, tag } (id = thème + début de fenêtre, pour ne basculer qu'une fois). */
function curSeason() {
  const d = new Date(), t = dayNum(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const S = [...seasonWins(d.getFullYear() - 1), ...seasonWins(d.getFullYear())].filter(w => t >= w[1] && t <= w[2])
    .sort((a, b) => Math.abs(t - a[3]) - Math.abs(t - b[3]) || (a[2] - a[1]) - (b[2] - b[1]))[0];
  return S ? { k: S[0], id: S[0] + '-' + S[1], day: S[3], tag: S[4] || '', left: S[3] - t } : null;
}
const seasonOn = k => !SEASON_THEMES.includes(k) || (curSeason() || {}).k === k;
const themeInSeason = k => DEMO || seasonOn(k);
function seasonTheme() {
  if (DEMO) return false;
  const s = state.settings, before = s.theme || 'vert', cur = curSeason(), seen = s.seasonSeen;
  if (cur && s.seasonSeen !== cur.id) {   // une nouvelle saison commence : on bascule
    if (!SEASON_THEMES.includes(before)) s.themePrev = before;
    s.theme = cur.k; s.seasonSeen = cur.id;
  } else if (!seasonOn(before)) {   // thème de saison terminé
    s.theme = cur ? cur.k : (s.themePrev && !SEASON_THEMES.includes(s.themePrev) ? s.themePrev : 'vert');
  }
  if ((s.theme || 'vert') === before) { if (s.seasonSeen !== seen) save(); return false; }
  save(); return true;
}
seasonTheme();
/** Neige qui tombe (thème Noël) : légère, ne bloque aucun geste. */
/** Particules d'ambiance : 'snow' (Noël), 'hearts' (Kawaii) ou rien. */
function snow(kind) {
  let el = document.querySelector('.snow');
  if (el && el.dataset.kind !== kind) { el.remove(); el = null; }
  if (!kind || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (el) el.remove(); return; }
  if (el || !document.body) return;
  const H = kind === 'hearts', G = kind === 'sparkle', B = kind === 'bats';
  el = document.createElement('div');
  el.className = H ? 'snow hearts' : G ? 'snow sparkle' : B ? 'snow sparkle bats' : 'snow'; el.dataset.kind = kind; el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < (H ? 16 : 36); i++) {
    const f = document.createElement('i'), s = H ? 8 + Math.random() * 9 : 2 + Math.random() * 4;
    if ((G && i % 4 === 2) || (B && i % 4 !== 3)) f.className = B ? 'lf' : 'cf';
    if (!H && !B && i % 4 === 0) { f.className = 'fk'; f.textContent = [...(G ? '✦✧✶' : '❄❅❆')][i % 3]; f.style.fontSize = (10 + Math.random() * 10).toFixed(0) + 'px'; }
    f.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;opacity:${(0.35 + Math.random() * 0.5).toFixed(2)};animation-duration:${((H ? 14 : 9) + Math.random() * 12).toFixed(1)}s,${(3 + Math.random() * 3).toFixed(1)}s;animation-delay:-${(Math.random() * 20).toFixed(1)}s,-${(Math.random() * 3).toFixed(1)}s`;
    if (f.className === 'cf') f.style.setProperty('--cc', ['#f5c451', '#e6e9f5', '#ffb3d9', '#9fd8ff', '#ffe08a'][i % 5]);
    if (f.className === 'lf') f.style.setProperty('--cc', ['#ff7a1a', '#c2410c', '#e0a92e', '#9a3412', '#d97706'][i % 5]);
    el.appendChild(f);
  }
  document.body.appendChild(el);
}
/* ---------- Thème Noël : guirlandes électriques + traîneau ---------- */
const XL_COLORS = ['#ff3b4e', '#ffd23f', '#2ee66b', '#3ba7ff', '#ff9f1c', '#f8f4ff'];
const KW_COLORS = ['#ff8fc8', '#c9a7ff', '#8fe3cf', '#ffd58a', '#8fc9ff', '#ffb3a7'];
const decoTheme = () => { const t = document.documentElement.dataset.theme; return t === 'noel' || t === 'kawaii' ? t : ''; };
function xmasLights(n, cls = '', pal) {
  pal = pal || (document.documentElement.dataset.theme === 'kawaii' ? KW_COLORS : XL_COLORS);
  if (pal === KW_COLORS) cls += ' kw';
  const seg = 100 / n;
  let d = 'M0 2', bulbs = '';
  for (let i = 0; i < n; i++) {
    const x0 = i * seg, xm = x0 + seg / 2, x1 = x0 + seg;
    d += ` Q${xm.toFixed(2)} 16 ${x1.toFixed(2)} 2`;
    for (const t of [0.3, 0.7]) {   // deux ampoules par feston, posées sur la courbe
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xm + t * t * x1, y = 2 * (1 - t) * t * 14 + 2;
      const k = i * 2 + (t > .5 ? 1 : 0);
      bulbs += `<i style="left:${x.toFixed(2)}%;top:${(y / 18 * 100).toFixed(1)}%;--c:${pal[k % pal.length]};--d:${(k * 0.12).toFixed(2)}s;--k:${k};--q:${(Math.random() * 1.6).toFixed(2)}s;--r:${t < .5 ? -14 : 14}deg"></i>`;
    }
  }
  return `<div class="xl ${cls}" aria-hidden="true"><svg viewBox="0 0 100 18" preserveAspectRatio="none"><path d="${d}"/></svg>${bulbs}</div>`;
}
const SLEIGH_SVG = (() => {
  const deer = (ox, lead) => `<g transform="translate(${ox} 0)">
    <g class="lg2"><path d="M40 32 L45 38 L50 41 M37 33 L41 40 L46 44" stroke="#5a3519" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M49 40l3 2M45 43l3 2" stroke="#2a1708" stroke-width="2.8" stroke-linecap="round"/></g>
    <path d="M14 26C14 19 22 16 32 17C40 18 46 21 46 27C46 33 40 35 32 35C24 35 16 33 14 26Z" fill="url(#slDeer)"/>
    <path d="M18 30C24 34 36 34 42 30C38 35.5 24 36.5 18 30Z" fill="#d2a476"/>
    <path d="M45 23c3-2 5-1 5 1c-1 2-3 2-5 1z" fill="#f6ead8"/>
    <path d="M17 24C13 18 10 13 9 9L15 7C16 12 19 17 22 21Z" fill="url(#slDeer)"/>
    <path d="M16 21C13.5 25 14.5 29 18 30.5C17 27 18 24.5 20.5 22.5Z" fill="#efdcc0"/>
    <path d="M11 3C10-3 7-6 4-8M10-1 6-2.5M9.5-4.5 11.5-9.5M13.5 3C14.5-3 17.5-6 20.5-8M15.5-1 19.5 0M16.5-4.5 15.5-9.5" stroke="#e8c690" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M6 4.5C9 1.5 14 2.5 16 5.5C17 8 15.5 10 12.5 10L6.5 12.2C3.2 13.2 .8 11.5 1.6 9.2C2.4 7 4 5.6 6 4.5Z" fill="url(#slDeer)"/>
    <path d="M13 4L18.5 1 16.5 6.5Z" fill="#7a4a26"/><path d="M14.3 4.2 17 2.6 16 5.4Z" fill="#e7a7a0"/>
    <circle cx="9.3" cy="6.2" r="1" fill="#1b0f06"/><circle cx="9.6" cy="5.9" r=".35" fill="#fff"/>
    ${lead ? '<circle class="rglow" cx="1.6" cy="10" r="5" fill="#ff2a3d" opacity=".35"/><circle class="rnose" cx="1.6" cy="10" r="2.4" fill="#ff2a3d"/>' : '<circle cx="1.8" cy="10" r="1.8" fill="#2b1a0c"/>'}
    <g class="lg1"><path d="M18 32 L14 40 L16 46 M22 33 L19 41 L22 46" stroke="#6e4122" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M15 46h3M21 46h3" stroke="#2a1708" stroke-width="2.8" stroke-linecap="round"/></g>
    <path d="M15 21.5C18 27 22 29 27.5 28" stroke="#c1121f" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="19" cy="26.5" r="1.9" fill="#ffd23f" stroke="#b8860b" stroke-width=".5"/><circle cx="23.5" cy="28.4" r="1.9" fill="#ffd23f" stroke="#b8860b" stroke-width=".5"/>
    <path d="M31 17.2C30 24 30.6 30 31.6 35" stroke="#c1121f" stroke-width="3.2" fill="none"/><rect x="29.4" y="24" width="4" height="4" rx=".8" fill="none" stroke="#ffd23f" stroke-width="1"/></g>`;
  const star = (x, y, r, i) => `<path class="sp" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" style="animation-delay:-${(i * .21).toFixed(2)}s"/>`;
  const dust = [[336, 56, 4], [350, 48, 2.6], [362, 62, 3.2], [378, 52, 2.2], [392, 60, 2.8], [406, 50, 1.8], [420, 62, 2], [344, 66, 1.8], [370, 44, 1.6], [398, 68, 1.5]]
    .map(([x, y, r], i) => star(x, y, r, i)).join('');
  return `<svg viewBox="-6 -14 440 92" aria-hidden="true">
    <defs><linearGradient id="slDeer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a86d3c"/><stop offset="1" stop-color="#6b3f1f"/></linearGradient>
      <linearGradient id="slRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0434f"/><stop offset="1" stop-color="#9d0b22"/></linearGradient>
      <linearGradient id="slSack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a87442"/><stop offset="1" stop-color="#6b4220"/></linearGradient>
      <linearGradient id="slTrail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe08a" stop-opacity=".7"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></linearGradient></defs>
    <path d="M322 62Q370 52 430 66" stroke="url(#slTrail)" stroke-width="7" fill="none" stroke-linecap="round"/>
    <g fill="#fff3c4">${dust}</g>
    <path d="M20 27Q100 36 212 34" stroke="#e8c45a" stroke-width="1.1" fill="none"/><path d="M74 27Q130 33 212 34M128 27Q170 31 212 34" stroke="#e8c45a" stroke-width=".9" fill="none"/>
    ${deer(0, true)}${deer(54)}${deer(108)}
    <g><path d="M264 46C255 28 258 12 276 10C293 10 299 28 291 46Z" fill="url(#slSack)"/>
      <rect x="264" y="2" width="11" height="10" rx="1.5" fill="#1f8f4a" transform="rotate(-12 269 7)"/><path d="M268 2.5v10" stroke="#ffd23f" stroke-width="1.6" transform="rotate(-12 269 7)"/>
      <rect x="277" y="-2" width="10" height="12" rx="1.5" fill="#3b6fe0" transform="rotate(10 282 4)"/><path d="M282-2v12" stroke="#fff" stroke-width="1.6" transform="rotate(10 282 4)"/>
      <path d="M266 14Q277 19 289 13" stroke="#5b3416" stroke-width="2" fill="none"/></g>
    <path d="M214 46C212 31 220 22 232 22C244 22 251 31 250 46Z" fill="url(#slRed)"/>
    <path d="M232 23V45" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>
    <rect x="214" y="36" width="36" height="4" fill="#1d1d1d"/><rect x="229" y="35.2" width="6" height="5.6" rx="1" fill="none" stroke="#ffd23f" stroke-width="1.3"/>
    <path d="M221 30L208 37" stroke="url(#slRed)" stroke-width="6" stroke-linecap="round"/><circle cx="207" cy="37.5" r="3" fill="#1f7a3f"/>
    <g class="wave"><path d="M244 29L255 17" stroke="#d62839" stroke-width="6" stroke-linecap="round"/><path d="M252.5 20l3.5 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="257" cy="14.5" r="3.3" fill="#1f7a3f"/></g>
    <circle cx="232" cy="13" r="7" fill="#f5cfa8"/><circle cx="227.6" cy="15" r="1.9" fill="#f29a9a" opacity=".7"/><circle cx="236.4" cy="15" r="1.9" fill="#f29a9a" opacity=".7"/>
    <path d="M229 11.6q1-1 2 0M233 11.6q1-1 2 0" stroke="#2b1a0c" stroke-width="1" fill="none" stroke-linecap="round"/>
    <path d="M223.5 14C223 25 229 31 232 31C235 31 241 25 240.5 14C238 19 226 19 223.5 14Z" fill="#fff"/>
    <path d="M226.5 17.2C228.5 15 231 15.8 232 17C233 15.8 235.5 15 237.5 17.2C235.5 19.6 233.2 18.6 232 18C230.8 18.6 228.5 19.6 226.5 17.2Z" fill="#f4f4f4" stroke="#ddd" stroke-width=".4"/>
    <circle cx="232" cy="15.2" r="1.4" fill="#e9a07f"/>
    <path d="M224 8C226-1.5 236-5 244 1C248 4 250.5 9 253 14L248.5 12.5C246.5 8.5 243.5 6.5 240.5 7.5Z" fill="url(#slRed)"/>
    <rect x="222.5" y="5.6" width="20" height="5.4" rx="2.7" fill="#fff"/><circle cx="252.5" cy="15" r="3.2" fill="#fff"/>
    <path d="M178 62C171 48 174 36 187 36L199 45H293C305 45 309 37 307 26L319 22C326 39 319 62 301 62Z" fill="url(#slRed)"/>
    <path d="M199 45H293" stroke="#ffd23f" stroke-width="1.6"/><path d="M186 37C180 46 182 56 188 60" stroke="#ffd23f" stroke-width="1.6" fill="none"/>
    <path d="M196 55C200 49 208 51 206 56C204 60 198 58 200 55M290 55C286 49 278 51 280 56C282 60 288 58 286 55" stroke="#ffd23f" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M226 53h40" stroke="#ffd23f" stroke-width="1.2" stroke-dasharray="1 4" stroke-linecap="round"/>
    <path d="M174 72Q166 72 166 65Q166 58 173 60M174 72H302Q319 72 323 59M192 62V72M290 62V72" stroke="#ffcf4a" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  </svg>`;
})();
/* boules de Noël variées (SVG, 24×36, crochet en haut) */
function ornSVG(kind, c, c2 = '#ffd23f') {
  const cap = '<circle cx="12" cy="2.6" r="1.8" fill="none" stroke="#d9b25a" stroke-width="1.1"/><rect x="9" y="4" width="6" height="4" rx="1" fill="#d9b25a"/><path d="M9.5 5.2h5M9.5 6.8h5" stroke="#a8812f" stroke-width=".5"/>';
  const shine = '<ellipse cx="8" cy="15.5" rx="2.6" ry="3.8" fill="#fff" opacity=".55" transform="rotate(25 8 15.5)"/>';
  const shade = '<path d="M3 24a10.5 10.5 0 0 0 18 0a12 12 0 0 1-18 0z" fill="#000" opacity=".22"/>';
  const body = {
    ball: `<circle cx="12" cy="19" r="10.5" fill="${c}"/>${shade}${shine}`,
    stripe: `<circle cx="12" cy="19" r="10.5" fill="${c}"/><path d="M1.6 16.5Q12 20.5 22.4 16.5L22.5 19.8Q12 24 1.5 19.8Z" fill="${c2}"/><path d="M2.6 23.6Q12 27.2 21.4 23.6" stroke="${c2}" stroke-width="1.2" fill="none"/>${shade}${shine}`,
    glitter: `<circle cx="12" cy="19" r="10.5" fill="${c}"/>${[[7, 21], [15, 14], [17, 22], [11, 26], [9, 13], [14, 19], [5, 18], [19, 17]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="${c2}"/>`).join('')}${shade}${shine}`,
    flake: `<circle cx="12" cy="19" r="10.5" fill="${c}"/><g stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".9"><path d="M12 12v14M6 15.5l12 7M18 15.5l-12 7"/><path d="M10.5 13.5 12 15l1.5-1.5M10.5 24.5 12 23l1.5 1.5"/></g>${shade}`,
    drop: `<path d="M12 7.5C20 13 22 22 12 35C2 22 4 13 12 7.5Z" fill="${c}"/><path d="M5.2 17Q12 20 18.8 17M4.4 23Q12 26.5 19.6 23" stroke="${c2}" stroke-width="1.6" fill="none"/><ellipse cx="8.6" cy="16" rx="1.8" ry="4" fill="#fff" opacity=".5"/>`,
    star: `<path d="M12 7l3.3 7.6 8.2.7-6.2 5.4 1.9 8.1L12 24.5l-7.2 4.3 1.9-8.1L.5 15.3l8.2-.7z" fill="${c2}" stroke="#b8860b" stroke-width=".7"/><path d="M12 11l1.6 4 4 .3" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/>`,
    bell: `<path d="M12 8c-5 0-7 4-7 9v5l-2.5 4h19L19 22v-5c0-5-2-9-7-9z" fill="${c2}" stroke="#b8860b" stroke-width=".7"/><circle cx="12" cy="28" r="2.4" fill="#b8860b"/><path d="M8 14q2-3 5-3" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/><path d="M5 22h14" stroke="${c}" stroke-width="2"/>`,
    cane: `<path d="M15 34V15a4.5 4.5 0 0 0-9 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M15 34V15a4.5 4.5 0 0 0-9 0" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="2.6 2.6"/>`,
  }[kind];
  return `<svg viewBox="0 0 24 36" aria-hidden="true">${kind === 'cane' ? '<circle cx="10.5" cy="3" r="1.6" fill="none" stroke="#d9b25a" stroke-width="1.1"/>' : cap}${body}</svg>`;
}
/** Boules suspendues : [kind, couleur, couleur2, gauche %, longueur du fil px, taille px] */
function xmasHang(list) {
  return `<div class="orns" aria-hidden="true">${list.map(([k, c, c2, x, l, sz], i) =>
    `<span class="orn" style="left:${x}%;--l:${l}px;--z:${sz}px;--t:-${(i * .7).toFixed(1)}s;--a:${(2.6 + (i % 3) * .5).toFixed(1)}s">${ornSVG(k, c, c2)}</span>`).join('')}</div>`;
}
const HERO_ORNS = [['stripe', '#e63946', '#fff', 7, 6, 20], ['flake', '#3b6fe0', '', 17, 22, 18], ['bell', '#c1121f', '#ffd23f', 27, 4, 19], ['glitter', '#1f8f4a', '#ffd23f', 37, 18, 21],
  ['cane', '#e63946', '', 46, 8, 14], ['star', '#e63946', '#ffd23f', 55, 24, 20], ['drop', '#8b4fd8', '#ffd23f', 64, 6, 17], ['ball', '#ffd23f', '', 73, 20, 19],
  ['stripe', '#1f8f4a', '#e63946', 83, 4, 20], ['glitter', '#e63946', '#fff', 93, 16, 18]];
/* village enneigé en bas des pages */
function xmasScene() {
  const L = (i) => XL_COLORS[i % 5];
  const tree = (x, h, k) => { const w = h * .62;
    return `<g transform="translate(${x} ${172 - h})"><rect x="-2.5" y="${h - 8}" width="5" height="8" fill="#5b2d18"/>
      <path d="M0 0L${w * .32} ${h * .3}H${w * .18}L${w * .42} ${h * .58}H${w * .26}L${w * .5} ${h - 6}H-${w * .5}L-${w * .26} ${h * .58}H-${w * .42}L-${w * .18} ${h * .3}H-${w * .32}Z" fill="url(#vsTree)"/>
      <path d="M-${w * .3} ${h * .31}Q0 ${h * .25} ${w * .3} ${h * .31}M-${w * .41} ${h * .59}Q0 ${h * .52} ${w * .41} ${h * .59}M-${w * .49} ${h - 6}Q0 ${h - 13} ${w * .49} ${h - 6}" stroke="#f4f8ff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      ${k ? [[-.12, .4], [.1, .5], [-.22, .7], [.2, .75], [0, .62], [-.05, .88], [.3, .9], [-.32, .92], [.06, .25]].map(([dx, dy], i) => `<circle class="tw" cx="${(dx * h).toFixed(1)}" cy="${(dy * h).toFixed(1)}" r="1.7" fill="${L(i + x)}" style="animation-delay:-${(i * .37 + x / 90).toFixed(2)}s"/>`).join('') + `<path class="vs-star" d="M0 -7l1.8 3.8 4.2.5-3.1 2.9.8 4.1L0 1.3-3.7 3.3l.8-4.1-3.1-2.9 4.2-.5z" fill="#ffd23f"/>` : ''}</g>`; };
  const win = (x, y, w = 10, h = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" class="xs-win"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#6b3a1c" stroke-width="1.1"/>`;
  const icicles = (x, y, w) => `<path d="M${x} ${y}${Array.from({ length: Math.floor(w / 6) }, (_, i) => `l2 ${4 + (i * 7) % 5}l2 -${4 + (i * 7) % 5}l2 0`).join('')}" fill="#dff2ff" opacity=".85"/>`;
  const house = (x, y, wall, roofW) => `<g transform="translate(${x} ${y})">
      <rect x="0" y="16" width="${roofW - 12}" height="32" fill="${wall}"/>
      <path d="M-8 19L${(roofW - 12) / 2} -6L${roofW - 4} 19Z" fill="#7a2e1c"/><path d="M-9 19L${(roofW - 12) / 2} -7L${roofW - 3} 19" stroke="#f4f8ff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
      <rect x="${roofW - 30}" y="-1" width="7" height="12" fill="#5b2d18"/><rect x="${roofW - 31}" y="-3" width="9" height="3" rx="1" fill="#f4f8ff"/>
      ${icicles(-6, 21, roofW + 2)}${win(5, 25)}${win(roofW - 29, 25)}
      <rect x="${(roofW - 12) / 2 - 5}" y="32" width="10" height="16" rx="4" fill="#3d1d0f"/><circle cx="${(roofW - 12) / 2}" cy="31" r="3.6" fill="none" stroke="#1f8f4a" stroke-width="2"/><circle cx="${(roofW - 12) / 2}" cy="34" r=".9" fill="#e63946"/>
      <circle class="xs-smoke" cx="${roofW - 26.5}" cy="-8" r="4"/><circle class="xs-smoke s2" cx="${roofW - 23}" cy="-14" r="5"/></g>`;
  const lamp = (x) => `<g transform="translate(${x} 128)"><circle class="xs-halo" cx="0" cy="2" r="14" fill="url(#vsHalo)"/><rect x="-1.2" y="4" width="2.4" height="36" fill="#2b2b33"/><path d="M-4 4h8l-1.5-7h-5z" fill="#2b2b33"/><rect x="-2.6" y="-2" width="5.2" height="5" fill="#ffd77a"/><path d="M-5-3h10" stroke="#f4f8ff" stroke-width="2.2" stroke-linecap="round"/></g>`;
  const fence = Array.from({ length: 9 }, (_, i) => `<rect x="${300 + i * 10}" y="150" width="3" height="14" fill="#8a5a33"/><rect x="${299.5 + i * 10}" y="148.5" width="4" height="2.4" rx="1.2" fill="#fff"/>`).join('') + '<path d="M298 154h92M298 160h92" stroke="#8a5a33" stroke-width="1.8"/>';
  const glints = Array.from({ length: 14 }, (_, i) => `<circle class="tw" cx="${(i * 29 + 11) % 390}" cy="${168 + (i * 7) % 12}" r=".9" fill="#fff" style="animation-delay:-${(i * .3).toFixed(1)}s"/>`).join('');
  const bigTree = () => {
    const tiers = [[102, 152, 66], [76, 128, 58], [50, 102, 48], [24, 74, 36], [0, 44, 23]];
    const tier = ([t, b, w], i) => `<path d="M0 ${t}L${w} ${b}Q${w * .5} ${b + 7} 0 ${b - 2}Q-${w * .5} ${b + 7} -${w} ${b}Z" fill="url(#vsBig${i % 2})"/>
      <path d="M${w * .55} ${b - 1}Q${w * .8} ${b + 2} ${w} ${b}M-${w} ${b}Q-${w * .8} ${b + 2} -${w * .55} ${b - 1}" stroke="#f4f8ff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
    const gift = (x, y, w, h, c, rc, bow = 1) => `<g transform="translate(${x} ${y})"><rect x="0" y="0" width="${w}" height="${h}" rx="1.6" fill="${c}"/><rect x="0" y="0" width="${w}" height="${h}" rx="1.6" fill="url(#vsGiftShade)"/>
      <rect x="${w / 2 - 1.5}" y="0" width="3" height="${h}" fill="${rc}"/><rect x="0" y="${h * .38}" width="${w}" height="2.6" fill="${rc}" opacity="${bow ? 0 : 1}"/>
      <rect x="-1" y="-2.6" width="${w + 2}" height="4" rx="1" fill="${c}"/><rect x="${w / 2 - 1.5}" y="-2.6" width="3" height="4" fill="${rc}"/>
      ${bow ? `<path d="M${w / 2} -2c-5-7-11-3-5 0M${w / 2} -2c5-7 11-3 5 0" stroke="${rc}" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="${w / 2}" cy="-2.4" r="1.6" fill="${rc}"/>` : ''}</g>`;
    const W = y => Math.min(66, y * .44);   // demi-largeur du sapin à la hauteur y
    const RED = '#c8102e', GOLD = '#e8b931', IVORY = '#f6efdf', SILVER = '#cfd5de', DEEP = '#8e0e1f';
    const qpt = (x0, y0, cx, cy, x1, y1, t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    // guirlande lumineuse : fil qui s'enroule + ampoules chaudes
    const arcs = [[18, 30], [42, 58], [68, 86], [96, 114], [122, 142]];
    let wire = '', bulbs = '', bi = 0;
    arcs.forEach(([y0, y1], j) => {
      const dir = j % 2 ? -1 : 1, x0 = -dir * (W(y0) - 1), x1 = dir * (W(y1) - 1), cy = (y0 + y1) / 2 + 9;
      wire += `M${x0.toFixed(1)} ${y0}Q0 ${cy} ${x1.toFixed(1)} ${y1}`;
      const n = 3 + j;
      for (let k = 1; k <= n; k++) { const [x, y] = qpt(x0, y0, 0, cy, x1, y1, k / (n + 1));
        bulbs += `<g class="fl" style="animation-delay:-${(bi++ * .19).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${(y + 1.6).toFixed(1)}" r="4.2" fill="url(#vsFairy)"/><circle cx="${x.toFixed(1)}" cy="${(y + 1.6).toFixed(1)}" r="1.5" fill="#fff6d6"/></g>`; }
    });
    // ruban de velours rouge drapé + perles dorées
    const rib = [[30, 40], [56, 70], [84, 100], [110, 128], [136, 152]].map(([y0, y1], j) => { const dir = j % 2 ? 1 : -1, x0 = dir * (W(y0) - 2), x1 = -dir * (W(y1) - 2);
      return `M${x0.toFixed(1)} ${y0}Q0 ${(y0 + y1) / 2 + 10} ${x1.toFixed(1)} ${y1}`; });
    const beads = [[36, 50], [62, 78], [90, 106], [116, 134]].map(([y0, y1], j) => { const x0 = -(W(y0) - 3), x1 = W(y1) - 3;
      return `M${x0.toFixed(1)} ${y0}Q0 ${(y0 + y1) / 2 + 7} ${x1.toFixed(1)} ${y1}`; });
    const orn = (k, c, c2, x, y, sz) => ornSVG(k, c, c2).replace('<svg ', `<svg x="${(x - sz / 2).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="${sz}" height="${(sz * 1.5).toFixed(1)}" `);
    const bow = (x, y, sc = 1) => `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 0C-6-6-11-2-8 2C-6 4-2 2 0 0ZM0 0C6-6 11-2 8 2C6 4 2 2 0 0Z" fill="${RED}" stroke="${DEEP}" stroke-width=".6"/><path d="M0 0L-4 9M0 0L4 9" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/><circle r="1.8" fill="${DEEP}"/></g>`;
    const cone = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0-1v3" stroke="#5b3416" stroke-width="1"/><ellipse cx="0" cy="7" rx="3.6" ry="5.4" fill="#7a4a22"/>
      <path d="M-3 4.5h6M-3.4 7h6.8M-3 9.5h6M-1.8 11.6h3.6" stroke="#4d2c10" stroke-width=".8"/><path d="M-2.8 3.6h5.6M-3 6.2h6" stroke="#fff" stroke-width=".9" opacity=".8"/></g>`;
    const bird = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-6 2C-6-3-1-5 3-3L7-6 6-1C7 2 4 5-1 5C-4 5-6 4-6 2Z" fill="#d1121f"/><path d="M3-3L7-6 6-1Z" fill="#a50e18"/>
      <path d="M4-2.5L8-1.5 4-.5Z" fill="#f2a71b"/><path d="M2.5-3 5.5-1.5 4.5.5 2.5 0Z" fill="#1d1d1d"/><circle cx="3.6" cy="-1.8" r=".6" fill="#fff"/><path d="M-6 2L-11 0-8 4Z" fill="#a50e18"/><path d="M-1 5v2M1 5v2" stroke="#5b3416" stroke-width=".8"/></g>`;
    const decos = [
      orn('ball', RED, '', -8, 30, 8), orn('glitter', GOLD, IVORY, 9, 34, 7.5), orn('drop', IVORY, GOLD, -16, 50, 7), orn('stripe', IVORY, RED, 6, 54, 8.5), orn('bell', RED, GOLD, 22, 58, 7.5),
      orn('ball', GOLD, '', -20, 74, 9), orn('flake', RED, '', -6, 76, 9), orn('glitter', SILVER, '#fff', 16, 80, 8.5), orn('drop', RED, GOLD, 34, 84, 7.5),
      orn('stripe', RED, GOLD, -40, 98, 9.5), orn('ball', IVORY, '', -16, 104, 9), orn('star', '', GOLD, 4, 98, 9), orn('glitter', RED, GOLD, 26, 106, 9.5), orn('ball', SILVER, '', 46, 112, 8.5),
      orn('drop', GOLD, RED, -52, 126, 8), orn('glitter', GOLD, IVORY, -28, 130, 10), orn('ball', RED, '', -4, 132, 10.5), orn('stripe', IVORY, GOLD, 22, 128, 9.5), orn('bell', RED, GOLD, 44, 134, 8.5), orn('flake', DEEP, '', 58, 142, 8),
      cone(-30, 116), cone(36, 96), cone(10, 140), bow(-34, 92, .72), bow(10, 118, .68), bow(-20, 64, .66), bow(30, 72, .6), bird(-38, 68)].join('');
    return `<g transform="translate(195 38)">
      <circle cx="0" cy="-6" r="26" fill="url(#vsStarGlow)" class="xs-halo"/>
      <rect x="-6" y="148" width="12" height="16" fill="#5b2d18"/>
      ${tiers.map(tier).join('')}
      <path d="M-2-2C-20 20-14 60-30 100C-36 118-34 134-44 150" stroke="${RED}" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".95"/><path d="M-2-2C-20 20-14 60-30 100C-36 118-34 134-44 150" stroke="${GOLD}" stroke-width=".8" fill="none" transform="translate(1.2 0)"/>
      <path d="M2-2C20 22 12 62 28 104C34 120 32 134 42 148" stroke="${RED}" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".95"/><path d="M2-2C20 22 12 62 28 104C34 120 32 134 42 148" stroke="${GOLD}" stroke-width=".8" fill="none" transform="translate(-1.2 0)"/>
      ${rib.map(d => `<path d="${d}" stroke="${RED}" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#ff6b7d" stroke-width=".9" fill="none" stroke-linecap="round" transform="translate(0 -.9)" opacity=".7"/>`).join('')}
      ${beads.map(d => `<path d="${d}" stroke="${GOLD}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-dasharray=".1 3"/>`).join('')}
      ${decos}
      <path d="${wire}" stroke="#1d3a26" stroke-width=".9" fill="none"/>${bulbs}
      ${bow(0, 2, 1.1)}
      <g class="vs-bigstar"><path d="M0.0 -21.0L3.3 -12.5L12.4 -12.0L5.3 -6.3L7.6 2.5L0.0 -2.4L-7.6 2.5L-5.3 -6.3L-12.4 -12.0L-3.3 -12.5Z" fill="#ffd23f" stroke="#e0a800" stroke-width="1" stroke-linejoin="round"/><path d="M0-18l2 5" stroke="#fff" stroke-width="1.4" opacity=".8" stroke-linecap="round"/></g>
      <ellipse cx="0" cy="164" rx="60" ry="8" fill="${DEEP}"/><ellipse cx="0" cy="164" rx="60" ry="8" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 2.4"/>
      ${gift(-62, 146, 22, 18, RED, GOLD)}${gift(-38, 152, 18, 13, '#1f6b3f', GOLD)}${gift(-20, 156, 14, 10, GOLD, RED, 0)}
      ${gift(14, 150, 20, 15, IVORY, RED)}${gift(36, 146, 24, 19, DEEP, GOLD)}${gift(-4, 158, 16, 9, SILVER, RED, 0)}${gift(56, 156, 14, 10, '#1f6b3f', IVORY)}
    </g>`;
  };
  return `<div class="xscene" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">
    <defs><linearGradient id="vsTree" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9a55"/><stop offset="1" stop-color="#14522c"/></linearGradient>
      <linearGradient id="vsBig0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fa35a"/><stop offset="1" stop-color="#0f4a27"/></linearGradient>
      <linearGradient id="vsBig1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#37ad62"/><stop offset="1" stop-color="#135a30"/></linearGradient>
      <linearGradient id="vsGiftShade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
      <radialGradient id="vsFairy"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffd25e" stop-opacity=".8"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <radialGradient id="vsStarGlow"><stop offset="0" stop-color="#ffe08a" stop-opacity=".9"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>
      <linearGradient id="vsMnt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb4d6"/><stop offset="1" stop-color="#5d7398"/></linearGradient>
      <linearGradient id="vsSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbe7f7"/></linearGradient>
      <radialGradient id="vsHalo"><stop offset="0" stop-color="#ffd77a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient></defs>
    <g transform="translate(0 50)">
    <path d="M0 110L40 70L70 92L110 52L150 88L190 62L240 96L280 58L330 90L360 72L390 88V140H0Z" fill="url(#vsMnt)" opacity=".75"/>
    <path d="M100 58L110 52L121 62L114 60ZM270 64L280 58L291 68L283 65ZM183 67L190 62L199 70L192 68ZM33 76L40 70L49 79L42 77Z" fill="#fff" opacity=".9"/>
    <path d="M0 128Q80 104 170 122T390 116V180H0Z" fill="#c9d8ee"/>
    <g transform="translate(8 84)"><rect x="0" y="22" width="26" height="36" fill="#e9e2d6"/><path d="M-3 24L13 8L29 24Z" fill="#6c2a1a"/><path d="M-4 24L13 7L30 24" stroke="#fff" stroke-width="3.6" stroke-linejoin="round" fill="none"/>
      <rect x="7" y="-14" width="12" height="24" fill="#e9e2d6"/><path d="M5-14L13-30L21-14Z" fill="#6c2a1a"/><path d="M13-36v8M10-33h6" stroke="#ffd23f" stroke-width="1.6"/>
      <circle cx="13" cy="-4" r="3.6" class="xs-win"/><path d="M9 58V42a4 4 0 0 1 8 0v16" fill="#3d1d0f"/><rect x="3" y="30" width="5" height="9" rx="2.5" class="xs-win"/><rect x="18" y="30" width="5" height="9" rx="2.5" class="xs-win"/></g>
    ${tree(372, 50, 0)}${tree(130, 34, 0)}
    ${house(48, 104, '#c0392b', 64)}${house(270, 110, '#2e5d8f', 56)}
    ${lamp(118)}
    </g>
    ${bigTree()}
    <path d="M0 212Q100 194 200 208T390 204V230H0Z" fill="url(#vsSnow)"/>
    <g transform="translate(0 50)">${fence.replace(/x="(\d+(?:\.\d+)?)"/g, (m, v) => `x="${+v + 24}"`)}</g>
    <g transform="translate(78 176)"><ellipse cx="12" cy="44" rx="16" ry="3" fill="#000" opacity=".12"/><circle cx="12" cy="34" r="12" fill="#fdfdff"/><circle cx="12" cy="17" r="8.5" fill="#fdfdff"/><path d="M4 32a12 12 0 0 0 16 8" stroke="#c9d8ee" stroke-width="2" fill="none"/>
      <circle cx="9" cy="15.5" r="1.2" fill="#222"/><circle cx="15" cy="15.5" r="1.2" fill="#222"/><path d="M12 18l7 1.6-7 1.1z" fill="#f28c28"/><path d="M8.5 21q3.5 2 7 0" stroke="#222" stroke-width=".9" fill="none" stroke-dasharray="1 1.4"/>
      <path d="M4 24q8 4.5 16 0v3.4q-8 4.6-16 0z" fill="#e63946"/><path d="M16.5 26.4l3.4 9.6h-3.8l-1.6-8.6z" fill="#e63946"/><path d="M4.6 25.6l15 .2" stroke="#fff" stroke-width=".8" stroke-dasharray="1.6 1.6"/>
      <rect x="4.5" y="7.6" width="15" height="2.8" rx="1" fill="#222"/><rect x="7" y="-2" width="10" height="10" rx="1" fill="#222"/><rect x="7" y="4.6" width="10" height="2" fill="#e63946"/><circle cx="12" cy="31" r="1.2" fill="#222"/><circle cx="12" cy="36" r="1.2" fill="#222"/>
      <path d="M1 30L-9 21M-6 24l-3 0M23 30l10-8M30 24l3-1" stroke="#6b3d1f" stroke-width="1.8" stroke-linecap="round"/></g>
    <g transform="translate(0 50)">${glints}</g>
  </svg></div>`;
}
/* programmes de la guirlande : changent toutes les 7 s, comme une vraie guirlande électrique */
const XL_MODES = ['chase', 'alt', 'wave', 'twinkle', 'rainbow', 'pulse', 'sparkle', 'steady', 'bounce'];
let xlTimer = 0, xlIdx = 0;
function xlCycle() {
  clearInterval(xlTimer);
  const root = document.documentElement;
  if (!decoTheme()) { delete root.dataset.xl; return; }
  root.dataset.xl = XL_MODES[xlIdx % XL_MODES.length];
  xlTimer = setInterval(() => { if (!document.hidden) root.dataset.xl = XL_MODES[++xlIdx % XL_MODES.length]; }, 7000);
}
/* ---------- Noël : habillage des autres pages ---------- */
function stockingSVG(c, letter) {
  return `<svg viewBox="0 0 26 36" aria-hidden="true"><path d="M6 6h13v15c0 3 1 5 3 6.5c3 2.2 2 7.5-3 7.5H9c-5 0-8-4-6.5-8l3.5-6Z" fill="${c}"/>
    <path d="M7 27q5 2 9-1" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55" stroke-dasharray="2 2"/><rect x="4.5" y="2" width="16" height="7" rx="3" fill="#f6f9ff"/>
    <circle cx="20" cy="31" r="1.2" fill="#fff" opacity=".6"/><text x="12.5" y="20" text-anchor="middle" font-size="9" font-weight="900" fill="#fff" font-family="system-ui">${letter}</text></svg>`;
}
function adventLit() {   // bougies allumées : dimanches de l'Avent déjà passés
  const now = new Date(), y = now.getFullYear(), xmas = new Date(y, 11, 25);
  const s4 = new Date(y, 11, 24); s4.setDate(24 - s4.getDay());   // 4e dimanche de l'Avent
  let n = 0; for (let k = 3; k >= 0; k--) { const d = new Date(s4); d.setDate(s4.getDate() - k * 7); if (now >= d) n++; }
  return now > xmas ? 4 : n;
}
function wreathSVG(lit) {
  const leaves = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, x = 40 + Math.cos(a) * 26, y = 58 + Math.sin(a) * 9;
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="3.4" transform="rotate(${(a * 57.3 + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? '#1d6b3a' : '#2a8a4c'}"/>`; }).join('');
  const berries = [[18, 62], [30, 67], [52, 67], [63, 61], [40, 49], [24, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#e63946"/>`).join('');
  const candles = [[22, 40, '#c1121f'], [34, 36, '#c1121f'], [48, 36, '#c1121f'], [60, 40, '#c1121f']].map(([x, h, c], i) =>
    `<rect x="${x - 3.5}" y="${58 - h + 18}" width="7" height="${h - 14}" rx="1.5" fill="${i === 2 ? '#d8b4e2' : c}"/>${i < lit ? `<path class="flame" d="M${x} ${58 - h + 6}q4 5 0 10q-4-5 0-10z" fill="#ffd23f" style="animation-delay:-${i * .3}s"/><circle cx="${x}" cy="${58 - h + 13}" r="7" fill="#ffb020" opacity=".25" class="fglow"/>` : `<path d="M${x} ${58 - h + 18}v-3" stroke="#333" stroke-width="1.2"/>`}`).join('');
  return `<svg viewBox="0 0 80 76" aria-hidden="true">${candles}${leaves}${berries}</svg>`;
}
function globeSVG() {
  return `<svg viewBox="0 0 60 70" aria-hidden="true"><defs><clipPath id="gclip"><circle cx="30" cy="28" r="24"/></clipPath></defs>
    <circle cx="30" cy="28" r="24" fill="rgba(180,215,255,.22)" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
    <g clip-path="url(#gclip)"><path d="M6 44q24-8 48 0v10H6z" fill="#f4f8ff"/><path d="M30 14l9 13h-5l7 10H19l7-10h-5z" fill="#1d6b3a"/><rect x="28" y="37" width="4" height="5" fill="#7a3f22"/><path d="M30 10l1.3 2.7 3 .3-2.2 2 .6 3L30 16.6 27.3 18l.6-3-2.2-2 3-.3z" fill="#ffd23f"/>
      ${Array.from({ length: 14 }, (_, i) => `<circle class="gs" cx="${(10 + (i * 37) % 40).toFixed(0)}" cy="${(8 + (i * 23) % 34).toFixed(0)}" r="${i % 3 ? 1 : 1.5}" fill="#fff" style="animation-delay:-${(i * .37).toFixed(2)}s"/>`).join('')}</g>
    <ellipse cx="21" cy="17" rx="5" ry="9" fill="#fff" opacity=".25" transform="rotate(30 21 17)"/>
    <path d="M10 50h40l4 14H6z" fill="#7a3f22"/><path d="M10 50h40" stroke="#ffd23f" stroke-width="2"/><rect x="6" y="62" width="48" height="5" rx="2" fill="#5b2d18"/></svg>`;
}
function mistletoeSVG() {
  return `<svg viewBox="0 0 50 46" aria-hidden="true"><path d="M25 0v10" stroke="#e63946" stroke-width="2"/><path d="M19 9c3 3 9 3 12 0l-3 5h-6z" fill="#e63946"/>
    <path d="M25 13C18 16 10 15 4 22C12 26 20 22 25 15Z" fill="#7cb342"/><path d="M25 13C32 16 40 15 46 22C38 26 30 22 25 15Z" fill="#8bc34a"/>
    <path d="M25 14C21 22 16 27 12 36C20 34 24 26 25 16Z" fill="#689f38"/><path d="M25 14C29 22 34 27 38 36C30 34 26 26 25 16Z" fill="#7cb342"/>
    <circle cx="22" cy="18" r="3" fill="#f8f8f0"/><circle cx="28" cy="18" r="3" fill="#f8f8f0"/><circle cx="25" cy="21.5" r="3" fill="#f8f8f0"/></svg>`;
}
function xmasDress(view) {
  if (!view || !decoTheme() || state.active) return;
  if (decoTheme() === 'kawaii') return kawaiiDress(view);
  const cap = '<div class="xcap" aria-hidden="true"></div>';
  view.querySelectorAll('.bhero, .squad, .guide-intro').forEach(h => {
    if (h.querySelector(':scope > .xl')) return;
    let deco = '';
    if (h.classList.contains('pghero')) {
      const ps = state.programs.slice(0, 5);
      deco = `<div class="orns stock">${ps.map((p, i) => `<span class="orn" style="left:${(96 - (ps.length - 1 - i) * 11)}%;--l:${[10, 18, 6, 14, 8][i]}px;--z:24px;--t:-${i * .6}s;--a:${2.8 + i * .3}s">${stockingSVG(sessColor(p.name), esc((p.name.match(/\p{L}/u) || ['?'])[0].toUpperCase()))}</span>`).join('')}</div>`;
    } else if (h.classList.contains('phero')) deco = `<div class="xwreath" title="Couronne de l'Avent">${wreathSVG(adventLit())}</div>`;
    else if (h.classList.contains('bhero')) deco = `<div class="xglobe">${globeSVG()}</div>`;
    else if (h.classList.contains('squad')) deco = `<div class="orns"><span class="orn mist" style="left:84%;--l:6px;--z:56px;--t:0s;--a:3.4s">${mistletoeSVG()}</span></div>`;
    else deco = xmasHang([['stripe', '#e63946', '#fff', 70, 8, 18], ['star', '', '#ffd23f', 80, 22, 18], ['glitter', '#1f8f4a', '#ffd23f', 90, 6, 18]]);
    h.insertAdjacentHTML('afterbegin', cap + xmasLights(6, 'xl-card') + deco);
    h.classList.add('xdressed');
  });
}
/* ---------- Thème Kawaii : mobiles, montgolfière, village bonbon ---------- */
function kwOrn(kind, c, c2 = '#fff') {
  const hook = (y) => `<circle cx="12" cy="2.6" r="1.6" fill="none" stroke="#f3b6cf" stroke-width="1"/><path d="M12 4.2V${y}" stroke="#f3b6cf" stroke-width="1"/>`;
  const face = (x, y, s = 1) => `<path d="M${x - 3 * s} ${y}q1 -1.2 2 0M${x + 1 * s} ${y}q1 -1.2 2 0" stroke="#5a2a3f" stroke-width="${.9 * s}" fill="none" stroke-linecap="round"/><path d="M${x - .8 * s} ${y + 2 * s}q.8 .8 1.6 0" stroke="#5a2a3f" stroke-width="${.8 * s}" fill="none" stroke-linecap="round"/><circle cx="${x - 4 * s}" cy="${y + 1.8 * s}" r="${1.3 * s}" fill="#ff8fb5" opacity=".7"/><circle cx="${x + 4 * s}" cy="${y + 1.8 * s}" r="${1.3 * s}" fill="#ff8fb5" opacity=".7"/>`;
  const body = {
    heart: `${hook(11)}<path d="M12 33C3 26 1 20 1 16a5.5 5.5 0 0 1 11-3a5.5 5.5 0 0 1 11 3c0 4-2 10-11 17Z" fill="${c}"/><ellipse cx="6.5" cy="15.5" rx="2" ry="3" fill="#fff" opacity=".55" transform="rotate(-25 6.5 15.5)"/>${face(12, 20)}`,
    candy: `${hook(14)}<path d="M6.5 21L1 16.5v9ZM17.5 21L23 16.5v9Z" fill="${c}"/><ellipse cx="12" cy="21" rx="6.8" ry="6" fill="${c}"/><path d="M7 17l5 8M10.5 15.4l5.6 9" stroke="${c2}" stroke-width="1.6" opacity=".9"/><ellipse cx="9.5" cy="18.4" rx="1.6" ry="1" fill="#fff" opacity=".6"/>`,
    berry: `${hook(11)}<path d="M12 34C4.5 29 3.5 20.5 5.6 15.6C8 12.5 16 12.5 18.4 15.6C20.5 20.5 19.5 29 12 34Z" fill="#ff6b8b"/>${[[9, 19], [14, 18], [11.5, 23], [8, 25], [15.5, 24], [12, 28.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".6" ry=".9" fill="#ffe08a"/>`).join('')}<path d="M6.5 14.4l3-3 2.5 2 2.5-2 3 3-5.5 1z" fill="#5cc98a"/>`,
    moon: `${hook(9)}<path d="M15.5 9.5a11.5 11.5 0 1 0 0 23A9.5 9.5 0 1 1 15.5 9.5Z" fill="${c2}"/><path d="M8.5 20q1 -1.2 2 0" stroke="#5a2a3f" stroke-width=".9" fill="none" stroke-linecap="round"/><circle cx="8" cy="23" r="1.3" fill="#ff8fb5" opacity=".7"/>`,
    cloud: `${hook(14)}<path d="M5.5 29.5a5 5 0 0 1 .4-10a6.5 6.5 0 0 1 12.4-2a5.2 5.2 0 0 1 .6 12Z" fill="#fff"/>${face(12, 23, .9)}`,
    lolly: `${hook(9)}<circle cx="12" cy="17" r="8" fill="${c}"/><path d="M12 17a2 2 0 0 1 2 2a4 4 0 0 1-6 -2a6 6 0 0 1 10 -3" stroke="${c2}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12 25v10" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M9.5 26.5l5 2" stroke="#ff8fc8" stroke-width="1.4"/>`,
    star: `${hook(10)}<path d="M12 9.5l3.3 6.7 7.4 1.1-5.4 5.2 1.3 7.3L12 26.3l-6.6 3.5 1.3-7.3-5.4-5.2 7.4-1.1z" fill="${c2}" stroke-linejoin="round" stroke="${c2}" stroke-width="1.6"/>${face(12, 19.5, .8)}`,
    bow: `${hook(16)}<path d="M12 19C6 12 0 15 2 20C4 25 9 22 12 19ZM12 19C18 12 24 15 22 20C20 25 15 22 12 19Z" fill="${c}"/><path d="M12 19L8 29M12 19L16 29" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="19" r="2.4" fill="${c2}"/>`,
  }[kind];
  return `<svg viewBox="0 0 24 36" aria-hidden="true">${body}</svg>`;
}
const KW_HERO_ORNS = [['heart', '#ff8fc8', '', 6, 6, 22], ['moon', '', '#ffe08a', 16, 22, 22], ['candy', '#c9a7ff', '#fff', 26, 4, 25], ['berry', '', '', 36, 18, 21],
  ['star', '', '#ffd58a', 46, 6, 24], ['cloud', '', '', 56, 22, 25], ['lolly', '#8fe3cf', '#fff', 66, 4, 21], ['bow', '#ff8fc8', '#ffe08a', 76, 16, 23], ['heart', '#c9a7ff', '', 86, 4, 20], ['candy', '#8fe3cf', '#fff', 95, 18, 22]];
function kwHang(list) {
  return `<div class="orns" aria-hidden="true">${list.map(([k, c, c2, x, l, sz], i) =>
    `<span class="orn" style="left:${x}%;--l:${l}px;--z:${sz}px;--t:-${(i * .7).toFixed(1)}s;--a:${(2.6 + (i % 3) * .5).toFixed(1)}s">${kwOrn(k, c, c2)}</span>`).join('')}</div>`;
}
const KW_BALLOON = `<svg viewBox="0 0 80 112" aria-hidden="true">
  <defs><linearGradient id="kbB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3d9"/><stop offset="1" stop-color="#ff6fae"/></linearGradient></defs>
  <path d="M40 74C12 56 4 40 4 27A18 18 0 0 1 40 17A18 18 0 0 1 76 27C76 40 68 56 40 74Z" fill="url(#kbB)"/>
  <path d="M40 17C30 30 30 54 40 74C50 54 50 30 40 17Z" fill="#d6b3ff" opacity=".85"/><path d="M22 13C14 26 18 50 40 74C24 52 22 30 30 12Z" fill="#fff" opacity=".22"/>
  <ellipse cx="18" cy="25" rx="4" ry="7" fill="#fff" opacity=".5" transform="rotate(-25 18 25)"/>
  <path d="M31 38q2-2.4 4 0M45 38q2-2.4 4 0" stroke="#5a2a3f" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M37.5 43q2.5 2.4 5 0" stroke="#5a2a3f" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <circle cx="28" cy="42" r="3" fill="#ff5c9a" opacity=".45"/><circle cx="52" cy="42" r="3" fill="#ff5c9a" opacity=".45"/>
  <path d="M33 70L31 88M47 70L49 88M40 74V88" stroke="#c98ba8" stroke-width="1"/>
  <rect x="28" y="88" width="24" height="15" rx="3" fill="#d9a066"/><path d="M28 93h24M28 98h24M34 88v15M40 88v15M46 88v15" stroke="#b07a45" stroke-width=".8"/><rect x="27" y="86.5" width="26" height="3.5" rx="1.7" fill="#c4894f"/>
  <circle cx="32" cy="85" r="3" fill="#ff8fc8"/><circle cx="38" cy="84" r="3" fill="#ffe08a"/><circle cx="44" cy="85" r="3" fill="#8fe3cf"/><circle cx="32" cy="85" r="1" fill="#fff"/><circle cx="38" cy="84" r="1" fill="#fff"/><circle cx="44" cy="85" r="1" fill="#fff"/>
  <path d="M49 85v-9l7 3-7 3" fill="#c9a7ff" stroke="#9b7bd6" stroke-width=".6"/>
  <g class="kb-sp" fill="#fff"><path d="M8 60l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/><path d="M70 54l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></g>
</svg>`;
const KW_CLOUDS = ['14% 18% 1', '70% 34% .8', '30% 62% .9', '80% 78% 1.1'].map((v, i) => { const [x, y, sc] = v.split(' ');
  return `<span class="kcloud" style="left:${x};top:${y};--sc:${sc};animation-delay:-${i * 9}s"></span>`; }).join('');
function kawaiiDress(view) {
  const cap = '<div class="xcap kw" aria-hidden="true"></div>';
  view.querySelectorAll('.bhero, .squad, .guide-intro').forEach(h => {
    if (h.querySelector(':scope > .xl')) return;
    let deco;
    if (h.classList.contains('pghero')) {
      const ps = state.programs.slice(0, 5);
      deco = `<div class="orns">${ps.map((p, i) => `<span class="orn" style="left:${(34 + i * 9)}%;--l:${[10, 18, 6, 14, 8][i]}px;--z:22px;--t:-${i * .6}s;--a:${2.8 + i * .3}s">${kwOrn('candy', sessColor(p.name), '#fff').replace('</svg>', `<text x="12" y="23.4" text-anchor="middle" font-size="6.4" font-weight="900" fill="#fff" font-family="system-ui">${esc((p.name.match(/\p{L}/u) || ['?'])[0].toUpperCase())}</text></svg>`)}</span>`).join('')}</div>`;
    } else if (h.classList.contains('phero')) deco = `<div class="xwreath kcake">${KW_CAKE}</div>`;
    else deco = kwHang([['heart', '#ff8fc8', '', 36, 8, 16], ['star', '', '#ffd58a', 46, 22, 16], ['cloud', '', '', 56, 6, 18], ['berry', '', '', 66, 16, 15]]);
    h.insertAdjacentHTML('afterbegin', cap + xmasLights(6, 'xl-card', KW_COLORS) + deco);
    h.classList.add('xdressed');
  });
}
const KW_CAKE = `<svg viewBox="0 0 80 76" aria-hidden="true">
  <path d="M40 2v14" stroke="none"/><rect x="37" y="14" width="6" height="16" rx="2" fill="#c9a7ff"/><path d="M37 18l6-2M37 23l6-2M37 28l6-2" stroke="#fff" stroke-width="1.2"/>
  <path class="flame" d="M40 4q5 6 0 11q-5 -5 0 -11z" fill="#ffd23f"/><circle class="fglow" cx="40" cy="10" r="8" fill="#ffb020" opacity=".25"/>
  <path d="M12 46h56l-5 26H17z" fill="#ffb3a7"/><path d="M20 46l2 26M32 46l1 26M48 46l-1 26M60 46l-2 26" stroke="#ff8f80" stroke-width="1.4"/>
  <path d="M10 46C10 34 20 28 40 28C60 28 70 34 70 46C66 50 62 44 58 49C54 53 50 45 46 50C42 54 38 45 34 50C30 54 26 45 22 49C18 53 14 44 10 46Z" fill="#fff0f7"/>
  <path d="M20 36l3 1M30 32l1 3M48 33l3-1M58 38l1 3M38 38l3 1" stroke-width="2" stroke-linecap="round" stroke="#ff8fc8"/><path d="M26 40l2-2M52 41l3 1M44 34l1-2" stroke-width="2" stroke-linecap="round" stroke="#8fe3cf"/>
  <circle cx="40" cy="30" r="5" fill="#ff4f7a"/><circle cx="38.5" cy="28.5" r="1.4" fill="#fff" opacity=".7"/>
  <path d="M32 58q1.5-1.6 3 0M45 58q1.5-1.6 3 0" stroke="#5a2a3f" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M38.5 62q1.5 1.4 3 0" stroke="#5a2a3f" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <circle cx="28" cy="61" r="2.6" fill="#ff5c9a" opacity=".4"/><circle cx="52" cy="61" r="2.6" fill="#ff5c9a" opacity=".4"/></svg>`;
function kawaiiScene() {
  const P = ['#ff8fc8', '#c9a7ff', '#8fe3cf', '#ffd58a', '#8fc9ff', '#ffb3a7'];
  const lolly = (x, h, c, c2, i) => `<g transform="translate(${x} ${200 - h})"><path d="M0 14V${h}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M0 ${h * .6}l-3 3" stroke="#ff8fc8" stroke-width="1.2"/>
    <circle r="13" cy="0" fill="${c}"/><path d="M0 0a3 3 0 0 1 3 3a6 6 0 0 1-9-3a9 9 0 0 1 15-5a11 11 0 0 1-4 15" stroke="${c2}" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="-5" cy="-6" r="2.6" fill="#fff" opacity=".5"/>
    <path d="M-4 14q4 4 8 0" fill="${P[(i + 2) % 6]}"/></g>`;
  const cotton = (x, h, c) => `<g transform="translate(${x} ${200 - h})"><path d="M0 10V${h}" stroke="#f6d7a7" stroke-width="3" stroke-linecap="round"/>
    <circle cx="-8" cy="4" r="10" fill="${c}"/><circle cx="8" cy="4" r="10" fill="${c}"/><circle cx="0" cy="-6" r="12" fill="${c}"/><circle cx="-4" cy="-9" r="3.4" fill="#fff" opacity=".5"/></g>`;
  const mush = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M-12 8h24v26a3 3 0 0 1-3 3h-18a3 3 0 0 1-3-3z" fill="#fff6ea"/><path d="M-4 37V27a4 4 0 0 1 8 0v10" fill="#c98b5c"/><circle cx="7" cy="18" r="3.4" class="xs-win"/>
    <path d="M-24 10C-22-12 22-12 24 10C14 13-14 13-24 10Z" fill="${c}"/><circle cx="-12" cy="-1" r="3.4" fill="#fff"/><circle cx="4" cy="-5" r="4.2" fill="#fff"/><circle cx="14" cy="3" r="2.8" fill="#fff"/><circle cx="-2" cy="5" r="2.2" fill="#fff"/></g>`;
  const rainbow = P.slice(0, 5).map((c, i) => `<path d="M${40 + i * 7} 196A${155 - i * 7} ${150 - i * 7} 0 0 1 ${350 - i * 7} 196" stroke="${c}" stroke-width="7.5" fill="none" opacity=".85"/>`).join('');
  const castle = `<g transform="translate(195 110)">
    <rect x="-34" y="30" width="68" height="60" fill="#ffd1e6"/><path d="M-34 30h68v8c-5 6-9-2-13 4c-4 6-8-2-12 4c-4 6-8-2-12 4c-4 6-8-2-12 3c-5 5-9-1-11 2z" fill="#fff"/>
    ${[-46, 46].map(x => `<rect x="${x - 10}" y="20" width="20" height="70" fill="#e5d4ff"/><path d="M${x - 14} 22L${x} -6L${x + 14} 22Z" fill="#ff8fc8"/><path d="M${x} -6v-12" stroke="#c98ba8" stroke-width="1.2"/><path d="M${x} -18l9 3-9 3z" fill="#ffd58a"/><circle cx="${x}" cy="40" r="4" class="xs-win"/><path d="M${x - 10} 22h20" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`).join('')}
    <rect x="-12" y="4" width="24" height="30" fill="#e5d4ff"/><path d="M-17 6L0 -26L17 6Z" fill="#c9a7ff"/><path d="M0-26v-12" stroke="#c98ba8" stroke-width="1.2"/><path d="M0-38c-3-4-8-1-5 2l5 4 5-4c3-3-2-6-5-2z" fill="#ff5c9a"/><circle cx="0" cy="16" r="5" class="xs-win"/>
    <path d="M-10 90V70a10 10 0 0 1 20 0v20" fill="#ff8fc8"/><path d="M0 74c-2-3-6-1-4 2l4 3 4-3c2-3-2-5-4-2z" fill="#fff"/>
    <rect x="-28" y="50" width="9" height="12" rx="4.5" class="xs-win"/><rect x="19" y="50" width="9" height="12" rx="4.5" class="xs-win"/></g>`;
  const sprinkles = Array.from({ length: 26 }, (_, i) => `<rect x="${(i * 37 + 9) % 390}" y="${212 + (i * 11) % 14}" width="5" height="1.8" rx=".9" fill="${P[i % 6]}" transform="rotate(${(i * 47) % 180} ${(i * 37 + 9) % 390} ${212 + (i * 11) % 14})"/>`).join('');
  const twinkles = Array.from({ length: 10 }, (_, i) => `<path class="tw" d="M${(i * 41 + 20) % 390} ${30 + (i * 23) % 110}l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#fff" style="animation-delay:-${(i * .4).toFixed(1)}s"/>`).join('');
  return `<div class="xscene kw" aria-hidden="true"><svg viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice">
    ${twinkles}${rainbow}
    <g fill="#fff"><circle cx="40" cy="192" r="14"/><circle cx="58" cy="186" r="16"/><circle cx="76" cy="194" r="12"/><circle cx="314" cy="194" r="12"/><circle cx="332" cy="186" r="16"/><circle cx="350" cy="192" r="14"/></g>
    <path d="M0 176Q70 148 150 170T300 160T390 168V230H0Z" fill="#e8dbff"/>
    ${cotton(22, 66, '#ffc2e0')}${cotton(368, 72, '#c2e4ff')}
    ${castle}
    ${lolly(120, 64, '#ff8fc8', '#fff', 0)}${lolly(272, 58, '#8fe3cf', '#fff', 1)}${lolly(346, 46, '#ffd58a', '#ff8fc8', 2)}
    ${mush(70, 162, '#ff6b8b')}${mush(318, 166, '#c9a7ff')}
    <path d="M0 196Q100 182 200 194T390 190V230H0Z" fill="#ffe3f0"/>
    <path d="M0 196Q100 182 200 194T390 190" stroke="#fff" stroke-width="5" fill="none"/>
    <g transform="translate(150 182)"><path d="M0 0l6 20 6-20z" fill="#e8b47a"/><path d="M1 4l10 0M2 9l8 0M4 14l4 0" stroke="#c98b5c" stroke-width=".8"/><circle cx="6" cy="-4" r="7" fill="#ffb3d9"/><circle cx="6" cy="-12" r="5.5" fill="#c2f0e2"/><circle cx="6" cy="-18" r="2.4" fill="#ff4f7a"/></g>
    <g transform="translate(232 186)"><circle r="10" fill="#e8b47a"/><circle r="10" fill="none" stroke="#ff8fc8" stroke-width="5" stroke-dasharray="40 10"/><circle r="3.6" fill="#ffe3f0"/></g>
    ${sprinkles}
  </svg></div>`;
}
let sleighTimer = 0;
function sleighFly() {
  clearTimeout(sleighTimer);
  const th = decoTheme();
  if (!th || state.settings.snow === false || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.hidden) { sleighTimer = setTimeout(sleighFly, 8000); return; }
  let el = document.querySelector('.sleigh');
  if (el && el.dataset.kind !== th) { el.remove(); el = null; }
  if (!el) {
    const K = th === 'kawaii';
    el = document.createElement('button'); el.className = 'sleigh' + (K ? ' balloon' : ''); el.dataset.kind = th; el.setAttribute('aria-label', K ? 'Montgolfière cœur' : 'Traîneau du père Noël');
    el.innerHTML = `<div class="sl-in">${K ? KW_BALLOON : SLEIGH_SVG}</div>`;
    el.onclick = () => { toast(K ? '💖 Coucou ! Ta régularité fait battre le cœur de Mochi.' : '🎅 Ho ho ho ! Une séance de plus et tu es sur la liste des sages.', 3000); if (typeof confetti === 'function') confetti(); };
    el.addEventListener('animationend', e => { if (e.target === el) el.classList.remove('fly'); });
    document.body.appendChild(el);
  }
  el.style.setProperty('--y', (th === 'kawaii' ? 120 + Math.random() * 160 : 70 + Math.random() * 110).toFixed(0) + 'px');
  // 1er passage au premier plan, ensuite il vole au loin, derrière les cartes
  sleighFly.n = (sleighFly.n || 0) + 1;
  el.classList.toggle('far', sleighFly.n > 1);
  el.classList.remove('fly'); void el.offsetWidth; el.classList.add('fly');
  sleighTimer = setTimeout(sleighFly, 45000 + Math.random() * 30000);
}
function xmasDeco(th) {
  const on = !!th;
  document.documentElement.classList.toggle('xl-still', state.settings.snow === false);
  const bar = document.querySelector('.topbar');
  let xl = bar && bar.querySelector('.xl');
  if (xl && xl.dataset.kind !== th) { xl.remove(); xl = null; }
  const oldSky = document.querySelector('.xsky'); if (oldSky && oldSky.dataset.kind !== th) oldSky.remove();
  if (!on) { if (xl) xl.remove(); document.querySelectorAll('.sleigh, .xsky').forEach(e => e.remove()); clearTimeout(sleighTimer); xlCycle(); return; }
  if (bar && !xl) { bar.insertAdjacentHTML('beforeend', xmasLights(Math.max(6, Math.round(innerWidth / 52)), 'xl-top', th === 'kawaii' ? KW_COLORS : XL_COLORS)); bar.lastElementChild.dataset.kind = th; }
  if (!document.querySelector('.xsky') && document.body) {
    const sky = document.createElement('div'); sky.className = 'xsky' + (th === 'kawaii' ? ' kw' : ''); sky.dataset.kind = th; sky.setAttribute('aria-hidden', 'true');
    let h = '<div class="xs-moon"></div><i class="shoot"></i><i class="shoot s2"></i>' + (th === 'kawaii' ? KW_CLOUDS : '');
    const BK = th === 'kawaii' ? ['#ff8fc8', '#c9a7ff', '#8fe3cf', '#ffb3d9', '#ffd58a', '#8fc9ff', '#d6b3ff'] : ['#ff3b4e', '#ffd23f', '#2ee66b', '#ff3b4e', '#ffb020', '#3ba7ff', '#2ee66b'];
    BK.forEach((c, i) => { h += `<u style="--c:${c};left:${(i * 15 + Math.random() * 8).toFixed(0)}%;top:${(10 + Math.random() * 80).toFixed(0)}%;--z:${(90 + Math.random() * 120).toFixed(0)}px;animation-delay:-${(i * 3.1).toFixed(1)}s;animation-duration:${(18 + i * 3)}s"></u>`; });
    for (let i = 0; i < 18; i++) h += `<em style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;animation-delay:-${(Math.random() * 6).toFixed(1)}s"></em>`;
    for (let i = 0; i < 46; i++) h += `<b style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;--s:${(1 + Math.random() * 1.8).toFixed(1)}px;animation-delay:-${(Math.random() * 4).toFixed(1)}s;animation-duration:${(2.5 + Math.random() * 3).toFixed(1)}s"></b>`;
    sky.innerHTML = h; document.body.prepend(sky);
  }
  clearTimeout(sleighTimer); sleighTimer = setTimeout(sleighFly, 3500);
  xlCycle();
  if (state.settings.snow === false) { const sl = document.querySelector('.sleigh'); if (sl) sl.remove(); }
}
function applyTheme() {
  const t = THEMES.find(x => x[0] === state.settings.theme) || THEMES[0];
  document.documentElement.dataset.theme = t[0];
  // apparence claire / sombre (indépendante de la couleur)
  const m = state.settings.mode || 'sombre';
  const light = m === 'clair' || (m === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.mode = light ? 'light' : 'dark';
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = light ? '#f4f6f5' : '#050607';
  if (typeof COLORS !== 'undefined') COLORS[0] = t[2];
  snow(state.settings.snow === false ? null : t[0] === 'noel' ? 'snow' : t[0] === 'kawaii' ? 'hearts' : t[0] === 'nouvelan' ? 'sparkle' : t[0] === 'halloween' ? 'bats' : null);
  const ak = t[0] === 'nouvelan' || t[0] === 'halloween' || t[0] === 'toussaint' ? 'or' : t[4] || t[0];   // icônes / écrans de démarrage : ceux du thème Or
  xmasDeco(t[0] === 'noel' || t[0] === 'kawaii' ? t[0] : '');
  if (typeof nyDeco === 'function') nyDeco();
  if (typeof hwDeco === 'function') hwDeco();
  if (typeof tsDeco === 'function') tsDeco();
  if (typeof ftDeco === 'function') ftDeco();
  const link = document.querySelector('link[rel=apple-touch-icon]');
  if (link) link.href = ak === 'vert' ? 'icons/apple-touch-icon.png' : `icons/apple-touch-icon-${ak}.png`;
  // écrans de démarrage assortis (pris en compte par l'iPhone à l'ajout sur l'écran d'accueil)
  document.querySelectorAll('link[rel=apple-touch-startup-image]').forEach(l => {
    l.href = l.getAttribute('href').replace(/splash-(\d+x\d+)(-[a-z]+)?\.png/, `splash-$1${ak === 'vert' ? '' : '-' + ak}.png`);
  });
  const logo = document.querySelector('.top-logo');
  if (logo) logo.src = t[0] === 'noel' || t[0] === 'kawaii' ? `icons/icon-192-${t[0]}.png` : 'icons/icon-192.png';   // bonnets / nœuds
}
applyTheme();
// passage de saison pendant que l'app est ouverte (ex. 30 décembre à 0 h)
function seasonTick() { if (seasonTheme()) { applyTheme(); if (typeof render === 'function') render(); } }
setInterval(seasonTick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) seasonTick(); });
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (state.settings.mode === 'auto') applyTheme(); }); } catch (e) { /* ancien Safari */ }

/* ---------- Métadonnées d'exercice ---------- */
function meta(name) { return state.exMeta[norm(name)] || {}; }
function setMeta(name, patch) { const k = norm(name); state.exMeta[k] = { ...(state.exMeta[k] || {}), ...patch }; save(); }

/* ---------- Historique ---------- */
const exHistory = memo(exHistoryRaw);
function exHistoryRaw(name) {
  const k = keyEx(name), out = [];
  state.sessions.forEach(s => {
    const i = s.exercises.findIndex(x => keyEx(x.name) === k), e = s.exercises[i];
    if (e && e.sets.length) out.push({
      id: s.id, date: s.start, day: dayN(isoOf(s.start)), sets: e.sets,
      pf: typeof preFatigue === 'function' ? preFatigue(e.name, s.exercises.slice(0, i)) : false,
      best: Math.max(...e.sets.map(e1rm)), top: Math.max(...e.sets.map(x => x.w || 0)),
      maxReps: Math.max(...e.sets.map(x => x.r || 0)), vol: volumeOf(e.sets),
    });
  });
  return out;
}
function lastPerf(name) {
  const h = exHistory(name);
  return h.length ? { date: h[h.length - 1].date, sets: h[h.length - 1].sets } : null;
}
const bestE1RM = name => exHistory(name).reduce((m, h) => Math.max(m, h.best), 0);
/** Niveau actuel : meilleur 1RM estimé des 3 dernières séances (plus fiable qu'un vieux record). */
function currentE1RM(name, H = exHistory(name)) {
  return H.length ? Math.max(...H.slice(-3).map(h => h.best)) : 0;
}
function lastSessionOf(programId) {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].programId === programId) return state.sessions[i];
  return null;
}
function allExerciseNames() {
  const m = new Map();
  state.programs.forEach(p => p.exercises.forEach(e => e.name.trim() && m.set(keyEx(e.name), e.name.trim())));
  state.sessions.forEach(s => s.exercises.forEach(e => m.set(keyEx(e.name), e.name.trim())));
  return [...m.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}

/* Registres remplis par les autres fichiers */
const actions = {};
const VIEWS = {};
