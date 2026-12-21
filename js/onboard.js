'use strict';

/* =========================================================
   Premier lancement : accueil en quelques étapes (profil,
   corps, objectif, programme), puis une courte visite guidée.
   ========================================================= */

const OB_STEPS = 5;   // 0 bienvenue · 1 profil · 2 corps · 3 objectif · 4 programme

function obDots(i) {
  return `<div class="ob-dots">${Array.from({ length: OB_STEPS - 1 }, (_, k) => `<i class="${k < i ? 'done' : k === i - 1 ? 'on' : ''}"></i>`).join('')}</div>`;
}
function obNav(i, next = 'Suivant', skip) {
  return `<div class="ob-nav">${i > 0 ? `<button class="btn ghost" data-action="ob-step" data-d="-1">Retour</button>` : ''}
    ${skip ? `<button class="btn ghost" data-action="ob-step" data-d="1" data-skip="1">${skip}</button>` : ''}
    <button class="btn primary" data-action="ob-step" data-d="1">${next}</button></div>`;
}

function viewOnboardingSteps() {
  const i = ui.obStep || 0, P = state.profile;
  if (i === 0) return `${banner('duo-bras-croises', 'Bienvenue', 'Ta machine de guerre pour la salle')}<div class="card onboard ob">
      <h2>Salut ${ic('hand')}</h2>
      <p>En 1 minute, on règle l'app pour toi. Ensuite le coach s'occupe du reste : charges, reps, échauffement, progression, récupération.</p>
      <div class="ob-feats">
        <div>${ic('dumbbell')}<span>La charge exacte à mettre à chaque série</span></div>
        <div>${ic('chartup')}<span>Ta progression, tes records, ton niveau</span></div>
        <div>${ic('users')}<span>Des défis chaque semaine avec tes potes</span></div>
      </div>
      <button class="btn primary big" data-action="ob-step" data-d="1">C'est parti</button>
      ${syncConfigured() ? `<button class="btn ghost" data-action="cloud-restore">J'ai déjà un compte : restaurer ma sauvegarde</button>` : ''}
      <button class="btn ghost" data-action="demo-on">Voir d'abord la démo (fausses données)</button>
    </div>`;
  if (i === 1) return `<div class="card onboard ob">${obDots(i)}
      <h2>Ton profil</h2>
      <label class="ob-l">Ton pseudo</label>
      <input class="txt" id="ob-name" value="${esc(P.name)}" placeholder="ex. Romain" maxlength="24" autocomplete="off">
      <label class="ob-l">Tu es</label>
      <div class="sex-pick"><button class="${(P.sex || 'H') === 'H' ? 'on' : ''}" data-action="ob-sex" data-s="H">Homme</button><button class="${P.sex === 'F' ? 'on' : ''}" data-action="ob-sex" data-s="F">Femme</button></div>
      <label class="ob-l">Ton avatar</label>
      <div class="av-grid ob-av">${AVATARS.slice(0, 16).map(id => `<button class="${P.avatar === id ? 'on' : ''}" data-action="ob-av" data-a="${id}">${avatarImg(id)}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Tu pourras en choisir d'autres plus tard dans l'onglet Amis.</p>
      ${obNav(i)}</div>`;
  if (i === 2) return `<div class="card onboard ob">${obDots(i)}
      <h2>Ton corps</h2>
      <p class="muted">Sert à tes niveaux de force, aux classements justes entre gabarits et à ta composition corporelle. Facultatif.</p>
      <div class="ob-row">
        <label class="ob-l">Poids<span class="fld"><input id="ob-kg" inputmode="decimal" placeholder="75" value="${state.weights.length ? inVal(state.weights[state.weights.length - 1].kg) : ''}"><span>kg</span></span></label>
        <label class="ob-l">Taille<span class="fld"><input id="ob-h" inputmode="numeric" placeholder="${P.sex === 'F' ? '165' : '178'}" value="${P.height || ''}"><span>cm</span></span></label>
      </div>
      ${obNav(i, 'Suivant', 'Plus tard')}</div>`;
  if (i === 3) return `<div class="card onboard ob">${obDots(i)}
      <h2>Ton objectif</h2>
      ${goalPicker()}
      <label class="ob-l">Séances par semaine</label>
      <div class="ob-chips">${[2, 3, 4, 5, 6].map(n => `<button class="chip${(state.settings.weeklyGoal || 4) === n ? ' on' : ''}" data-action="ob-goal" data-n="${n}">${n}</button>`).join('')}</div>
      <h3 style="margin:18px 0 0">Ton expérience</h3>
      <p class="muted" style="margin:4px 0 0">Tes blasons comptent tes jours de séance. Si tu t'entraînais déjà, une partie de ton passé est ajoutée.</p>
      ${histFields()}
      ${obNav(i)}</div>`;
  return `<div class="card onboard ob">${obDots(i)}
      <h2>Ton programme</h2>
      <p class="muted">Choisis une base, tu pourras tout modifier ensuite.</p>
      ${(() => { const g = state.settings.weeklyGoal || 4, rec = g <= 3 ? 'fb' : g === 4 ? 'ul' : 'ppl';
        return Object.entries(TEMPLATES).sort(([a], [b]) => (b === rec) - (a === rec)).map(([k, t]) => `<button class="btn prog${k === rec ? ' rec' : ''}" data-action="ob-seed" data-t="${k}">${k === rec ? `<span class="ob-rec">★ Recommandé pour ${g} séances / semaine</span>` : ''}<span class="prog-name">${t.label}</span><span class="muted">${t.desc} · ${t.progs.map(p => p[0]).join(', ')}</span></button>`).join(''); })()}
      <button class="btn" data-action="ob-ai">${ic('sparkles')} Le faire créer par l'IA</button>
      <button class="btn ghost" data-action="ob-own">Je crée mon propre programme</button>
      <div class="ob-nav"><button class="btn ghost" data-action="ob-step" data-d="-1">Retour</button></div></div>`;
}

/** Enregistre ce qui a été saisi sur l'étape en cours. */
function obSave() {
  const i = ui.obStep || 0, v = id => ($('#' + id) || {}).value;
  if (i === 1) { const n = (v('ob-name') || '').trim(); if (n) state.profile.name = n.slice(0, 24); if (!state.profile.sex) state.profile.sex = 'H'; }
  if (i === 2) {
    const kg = num(v('ob-kg')), h = num(v('ob-h'));
    if (kg && kg > 30 && kg < 300) {
      const d = todayISO(); state.weights = state.weights.filter(w => w.date !== d); state.weights.push({ date: d, kg: r1(kg) });
    }
    if (h && h >= 120 && h <= 230) state.profile.height = Math.round(h);
  }
  if (i === 3) histSave();
  save();
}
/** Fin de l'accueil : cycle calé sur le nombre de séances par semaine, puis visite guidée. */
function obFinish() {
  if (!(state.plan && state.plan.cycle && state.plan.cycle.length) && state.programs.length) {
    state.plan = { ...(state.plan || {}), mode: 'ordre', cycle: cycleForGoal(state.programs.map(p => p.id), state.settings.weeklyGoal || 4), anchor: { i: 0, at: Date.now() } };
  }
  ui.obStep = 0; ui.tab = 'seance'; save(); render(); window.scrollTo(0, 0);
}

/* ---------- Visite guidée ---------- */
const TOUR = [
  { tab: 'seance', sel: '.goal2', t: 'Ta semaine', d: 'L\'anneau se remplit à chaque séance. Juste en dessous : ta série de séances d\'affilée et tes 7 prochains jours.' },
  { tab: 'seance', sel: '.hero', t: 'Ta séance du jour', d: 'Touche « Commencer » : chaque série est pré-remplie avec la charge à mettre. Tu valides d\'une touche, la minuterie de repos se lance toute seule.' },
  { tab: 'seance', sel: '.recov-card', t: 'Ta récupération', d: 'Rouge = muscle encore fatigué, vert = prêt. Touche un muscle pour signaler une gêne : les séances s\'adaptent.' },
  { tab: 'seance', sel: '.tabbar [data-tab=programmes]', t: 'Programmes', d: 'Tes séances, ton cycle avec tes jours de repos, et la création de programme par l\'IA.' },
  { tab: 'seance', sel: '.tabbar [data-tab=progres]', t: 'Progrès', d: 'Tes courbes, records, niveaux de force et prochains objectifs. L\'app te prévient si tu stagnes.' },
  { tab: 'seance', sel: '.tabbar [data-tab=amis]', t: 'Amis', d: 'Active la synchro, ajoute tes potes avec leur code ami, et lancez-vous des concours quand vous voulez.' },
  { tab: 'seance', sel: '.tabbar [data-tab=poids]', t: 'Corps', d: 'Poids, objectif, composition corporelle, mensurations et photos de progression.' },
  { tab: 'seance', sel: '.top-actions [data-action=ai-open]', t: 'Coach IA', d: 'Pose-lui tes questions : il connaît tes vraies séances. Le « ? » à côté ouvre le mode d\'emploi complet.' },
];
function maybeTour() {
  if (state.tourDone === false && ui.tour == null && ui.tab === 'seance' && state.programs.length && !state.active && !ui.checkin) {
    ui.tour = -1; setTimeout(tourStart, 500);
  }
}
function tourStart() { ui.tour = 0; tourShow(); }
function tourEnd() {
  ui.tour = null; state.tourDone = true; save();
  const el = document.querySelector('.tour'); if (el) el.remove();
}
function tourShow() {
  let i = ui.tour;
  document.querySelectorAll('.tour').forEach(e => e.remove());
  while (i < TOUR.length) {
    const S = TOUR[i];
    if (ui.tab !== S.tab) { ui.tab = S.tab; render(); }
    if (document.querySelector(S.sel)) break;
    i++;
  }
  if (i >= TOUR.length) { tourEnd(); return; }
  ui.tour = i;
  const S = TOUR[i], target = document.querySelector(S.sel);
  if (!target.closest('.tabbar, .topbar')) target.scrollIntoView({ block: 'center' });
  const r = target.getBoundingClientRect(), pad = 6, below = r.top + r.height / 2 < innerHeight / 2;
  const el = document.createElement('div');
  el.className = 'tour';
  el.innerHTML = `<div class="tour-hole" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>
    <div class="tour-tip" style="${below ? `top:${Math.min(r.bottom + 14, innerHeight - 220)}px` : `bottom:${Math.min(innerHeight - r.top + 14, innerHeight - 120)}px`}">
      <div class="tour-k">${i + 1} / ${TOUR.length}</div><b>${S.t}</b><p>${S.d}</p>
      <div class="tour-btns"><button class="btn ghost small" data-tour="skip">Passer</button><button class="btn primary small" data-tour="next">${i === TOUR.length - 1 ? 'Terminé' : 'Suivant'}</button></div></div>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tour]');
    if (!b) return;
    e.stopPropagation(); haptic();
    if (b.dataset.tour === 'skip' || ui.tour >= TOUR.length - 1) { tourEnd(); if (b.dataset.tour === 'next') toast('À toi de jouer 💪'); return; }
    ui.tour++; tourShow();
  });
  document.body.appendChild(el);
}

Object.assign(actions, {
  'ob-step'(d) {
    if (!ui.obStep && +d.d > 0 && state.tourDone == null) state.tourDone = false;   // nouvel utilisateur : la visite suivra
    if (!d.skip) obSave();
    if (ui.obStep === 1 && +d.d > 0 && !(state.profile.name || '').trim()) {
      toast('Choisis un pseudo : c\'est le nom que verront tes amis'); const el = $('#ob-name'); if (el) { el.focus(); el.classList.add('shake'); } return;
    }
    ui.obStep = Math.max(0, Math.min(OB_STEPS - 1, (ui.obStep || 0) + +d.d));
    render(); window.scrollTo(0, 0);
  },
  'ob-sex'(d) { obSave(); state.profile.sex = d.s; save(); render(); },
  'ob-av'(d) { obSave(); state.profile.avatar = d.a; save(); haptic(); render(); },
  'ob-goal'(d) { state.settings.weeklyGoal = +d.n; save(); render(); },
  'ob-seed'(d) { actions.seed(d); obFinish(); },
  'ob-own'() { actions['new-program'](); },
  'ob-ai'() { ui.tab = 'programmes'; ui.aiProg = { draft: `${state.settings.weeklyGoal || 4} jours par semaine` }; render(); },
  'tour-replay'() { ui.tab = 'seance'; render(); window.scrollTo(0, 0); setTimeout(tourStart, 300); },
});
