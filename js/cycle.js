'use strict';

/* =========================================================
   Suivi du cycle menstruel (profils « Femme », sur activation).
   Données strictement locales : jamais dans le profil partagé ;
   envoyées au Coach IA seulement si l'utilisatrice l'autorise.
   state.mcycle = { on, starts: ['AAAA-MM-JJ'…], plen: durée des règles, hormonal, ai }
   ========================================================= */

const MC = () => state.mcycle || {};
const mcOn = () => state.profile.sex === 'F' && MC().on;
const mcStarts = () => [...(MC().starts || [])].sort();

/** Durée moyenne du cycle sur les 6 derniers cycles plausibles (21–45 j), sinon 28. */
function mcLength() {
  const S = mcStarts().map(dayN), gaps = [];
  for (let i = 1; i < S.length; i++) { const g = S[i] - S[i - 1]; if (g >= 21 && g <= 45) gaps.push(g); }
  const last = gaps.slice(-6);
  return last.length ? Math.round(sum(last) / last.length) : 28;
}
const MC_PHASES = {
  regles: { name: 'Règles', color: '#f87171', tip: 'Écoute ton corps : si fatigue ou crampes, garde la séance mais baisse un peu la charge ou le volume. Beaucoup de femmes s\'entraînent normalement à ce moment.' },
  folliculaire: { name: 'Phase folliculaire', color: '#4ade80', tip: 'L\'énergie remonte souvent : bon moment pour pousser fort et viser des records, si tu te sens bien.' },
  ovulation: { name: 'Ovulation', color: '#facc15', tip: 'Souvent un pic d\'énergie. Soigne bien ton échauffement et ta technique sur les charges lourdes.' },
  luteale: { name: 'Phase lutéale', color: '#a78bfa', tip: 'Fatigue, chaleur ou rétention d\'eau possibles en fin de cycle : hydrate-toi, et adapte le volume si tu en ressens le besoin.' },
};
/** Phase d'un jour donné (dayN), ou null si pas assez d'infos. */
function mcPhaseAt(d) {
  const S = mcStarts().map(dayN).filter(x => x <= d);
  if (!S.length) return null;
  const start = S[S.length - 1], L = mcLength(), P = MC().plen || 5, day = d - start + 1;
  if (day > L + 15) return null;                                // trop ancien : cycle non renseigné
  if (MC().hormonal) return { day, L, key: day <= P ? 'regles' : null, start };
  const ov = Math.max(P + 2, L - 14);
  const key = day <= P ? 'regles' : day < ov - 1 ? 'folliculaire' : day <= ov + 1 ? 'ovulation' : 'luteale';
  return { day, L, key, start, ov, P };
}
function mcNext() { const S = mcStarts(); return S.length ? dayN(S[S.length - 1]) + mcLength() : null; }

/** Tendances personnelles : performance moyenne par phase (1RM de la séance vs moyenne de l'exercice sur ±45 j). */
function mcInsights() {
  if (MC().hormonal || mcStarts().length < 3) return null;
  const by = {};
  state.sessions.forEach(s => {
    const d = dayN(isoOf(s.start)), ph = mcPhaseAt(d);
    if (!ph || !ph.key) return;
    s.exercises.forEach(e => {
      const H = exHistory(e.name).filter(h => Math.abs(h.day - d) <= 45);
      if (H.length < 3) return;
      const avg = sum(H.map(h => h.best)) / H.length, cur = Math.max(...e.sets.map(e1rm));
      if (!avg || !cur) return;
      (by[ph.key] = by[ph.key] || []).push(cur / avg - 1);
    });
  });
  const out = Object.entries(by).filter(([, v]) => v.length >= 8).map(([k, v]) => ({ k, v: sum(v) / v.length, n: v.length }));
  return out.length >= 2 ? out : null;
}

function mcCard() {
  if (!mcOn()) return '';
  const t = today(), ph = mcPhaseAt(t), next = mcNext();
  if (!ph) return `<div class="card mc-card"><div class="hero-k" style="color:#f472b6">Cycle</div>
    <p style="margin:4px 0 10px">Note le premier jour de tes dernières règles pour suivre ton cycle.</p>
    <div class="row" style="margin:0"><button class="btn small primary" data-action="mc-start" style="flex:1">Mes règles ont commencé aujourd'hui</button><button class="btn small ghost" data-action="mc-past">Autre date</button></div></div>`;
  const P = ph.key ? MC_PHASES[ph.key] : null, L = ph.L;
  const seg = (a, b, c) => `<i style="left:${((a - 1) / L * 100).toFixed(1)}%;width:${((b - a + 1) / L * 100).toFixed(1)}%;background:${c}"></i>`;
  const bar = MC().hormonal ? seg(1, ph.P || 5, MC_PHASES.regles.color)
    : seg(1, ph.P, MC_PHASES.regles.color) + seg(ph.P + 1, ph.ov - 2, MC_PHASES.folliculaire.color) + seg(ph.ov - 1, ph.ov + 1, MC_PHASES.ovulation.color) + seg(ph.ov + 2, L, MC_PHASES.luteale.color);
  const left = next != null ? next - t : null;
  return `<div class="card mc-card">
    <div class="ex-head"><div><div class="hero-k" style="color:${P ? P.color : '#f472b6'}">${P ? P.name : 'Cycle'}</div><b style="font-size:18px">Jour ${ph.day}${MC().hormonal ? '' : ` sur ${L}`}</b></div>
      <button class="link" data-action="mc-open">${ui.mcOpen ? 'Fermer' : 'Gérer'}</button></div>
    <div class="mc-bar">${bar}<b style="left:${Math.min(100, (ph.day - 0.5) / L * 100).toFixed(1)}%"></b></div>
    <div class="muted" style="font-size:13px">${left == null ? '' : left > 0 ? `Prochaines règles estimées ${left === 1 ? 'demain' : `dans ${left} jours`} (${fmtDay(next, { day: 'numeric', month: 'short' })})` : left === 0 ? 'Règles attendues aujourd\'hui' : `Règles en retard de ${plural(-left, 'jour')} sur l'estimation`}</div>
    ${P && !MC().hormonal ? `<p class="mc-tip">${esc(P.tip)}</p>` : ''}
    ${ph.day > 3 ? `<button class="btn small" data-action="mc-start" style="margin:8px 0 0;width:100%">Mes règles ont commencé aujourd'hui</button>` : ''}
    ${ui.mcOpen ? mcManage() : ''}
  </div>`;
}
function mcManage() {
  const S = mcStarts().reverse().slice(0, 8), I = mcInsights();
  return `<div class="mc-manage">
    <span class="label" style="margin-top:10px">Débuts de règles</span>
    ${S.map(d => `<div class="list-row"><span>${fmtDate(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span><button class="x-btn" data-action="mc-del" data-d="${d}" aria-label="Supprimer">×</button></div>`).join('')}
    <button class="btn small ghost" data-action="mc-past" style="margin:6px 0 0;width:100%">+ Ajouter une date passée</button>
    <div class="setting" style="margin-top:8px"><span>Durée des règles</span><span class="fld" style="max-width:100px"><input data-mcf="plen" inputmode="numeric" value="${MC().plen || 5}"><span>j</span></span></div>
    <div class="muted" style="font-size:12px">Cycle moyen calculé : ${mcLength()} jours${mcStarts().length < 3 ? ' (28 par défaut tant qu\'il y a moins de 3 dates)' : ''}.</div>
    ${I ? `<span class="label" style="margin-top:12px">Tes tendances</span><div class="mc-ins">${I.map(x => `<div><span style="color:${MC_PHASES[x.k].color}">${MC_PHASES[x.k].name}</span><b>${fmtPct(x.v)}</b></div>`).join('')}</div>
      <div class="muted" style="font-size:12px">Performance moyenne par rapport à ton niveau du moment. Les écarts de moins de 2 % ne sont pas significatifs.</div>` : `<div class="muted" style="font-size:12px;margin-top:10px">Après 3 cycles et assez de séances, l'app te montrera tes performances selon la phase.</div>`}
    <p class="muted" style="font-size:12px;margin:10px 0 0">Ces données restent sur ton téléphone (et dans ta sauvegarde). Elles ne sont jamais partagées avec tes amis. Les effets du cycle sur la performance varient beaucoup d'une femme à l'autre : ces conseils sont des repères, pas un avis médical.</p>
  </div>`;
}
/** Ligne pour le Coach IA (seulement si autorisé). */
const mcContext = () => {
  if (!mcOn() || !MC().ai) return '';
  const ph = mcPhaseAt(today());
  return ph ? `Cycle menstruel (partagé avec l'accord de l'utilisatrice) : jour ${ph.day}${MC().hormonal ? ', contraception hormonale' : ` sur ${ph.L}, ${MC_PHASES[ph.key].name.toLowerCase()}`}.` : '';
};

function mcAddStart(iso) {
  state.mcycle = { plen: 5, ...MC(), on: true };
  const S = new Set(state.mcycle.starts || []);
  // une date à moins de 10 jours d'une autre = même règles : on garde la plus ancienne
  if ([...S].some(d => Math.abs(dayN(d) - dayN(iso)) < 10)) { toast('Des règles sont déjà notées à cette période'); return false; }
  S.add(iso); state.mcycle.starts = [...S].sort(); save(); return true;
}
Object.assign(actions, {
  'mc-start'() { if (mcAddStart(todayISO())) { render(); toast('Noté. Le cycle repart au jour 1'); } },
  async 'mc-past'() {
    const v = await askPrompt('Premier jour des règles (JJ/MM/AAAA)', '');
    if (!v) return;
    const m = String(v).trim().match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
    if (!m) { toast('Date au format JJ/MM/AAAA'); return; }
    const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : todayISO().slice(0, 4);
    const iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (!Number.isFinite(Date.parse(iso)) || iso > todayISO()) { toast('Date invalide'); return; }
    if (mcAddStart(iso)) { render(); toast('Date ajoutée'); }
  },
  'mc-del'(d) { state.mcycle.starts = (state.mcycle.starts || []).filter(x => x !== d.d); save(); render(); },
  'mc-open'() { ui.mcOpen = !ui.mcOpen; render(); },
  'mc-toggle'(d) { state.mcycle = { plen: 5, starts: [], ...MC() }; state.mcycle[d.k] = !state.mcycle[d.k]; save(); render(); },
});
document.addEventListener('change', e => {
  const f = e.target.dataset && e.target.dataset.mcf;
  if (f === 'plen') { const v = int(e.target.value); if (v >= 2 && v <= 10) { state.mcycle.plen = v; save(); render(); } }
});
