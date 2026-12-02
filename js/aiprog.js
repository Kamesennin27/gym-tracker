'use strict';

/* =========================================================
   Programme généré par l'IA : tu décris ce que tu veux, le coach
   (fonction Supabase « coach », mode programme) renvoie des séances
   et un cycle au format JSON, que l'on importe en un geste.
   ========================================================= */

const AIPROG_EXAMPLES = [
  '6 jours, pecs et dos 2 fois, 1 h max',
  '4 jours haut / bas, focus force',
  '5 jours, priorité bras et épaules',
  '3 jours full body, 45 min',
];
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

/** Nettoie la réponse de l'IA : noms, bornes, cycle cohérent. */
function cleanPlan(j) {
  if (!j || typeof j !== 'object') return null;
  const programs = (Array.isArray(j.programs) ? j.programs : []).slice(0, 8).map(p => ({
    name: String(p && p.name || 'Séance').trim().slice(0, 40),
    exercises: (Array.isArray(p && p.exercises) ? p.exercises : []).slice(0, 10).map(e => {
      const rr = parseReps(String(e && e.reps || ''));
      return {
        name: String(e && e.name || '').trim().slice(0, 60),
        sets: lim(int(e && e.sets) || 3, 1, 8),
        reps: rr ? (rr.min === rr.max ? `${rr.min}` : `${rr.min}-${rr.max}`) : '8-12',
        rest: lim(int(e && e.rest) || 90, 30, 300),
      };
    }).filter(e => e.name),
  })).filter(p => p.exercises.length);
  if (!programs.length) return null;
  const byName = n => programs.find(p => norm(p.name) === norm(n));
  let cycle = (Array.isArray(j.cycle) ? j.cycle : []).slice(0, 14)
    .map(x => (/^(repos|rest|off)/i.test(String(x).trim()) ? REST : byName(x) ? byName(x).name : null)).filter(Boolean);
  if (!cycle.some(x => x !== REST)) cycle = programs.map(p => p.name);
  return { title: String(j.title || 'Programme IA').slice(0, 60), summary: String(j.summary || '').slice(0, 600), programs, cycle };
}

function aiProgPanel() {
  const A = ui.aiProg;
  if (!A) return `<button class="card ai-cta aiprog-cta" data-action="aiprog-open"><span class="ai-cta-ic">${ic('sparkles')}</span>
      <div style="flex:1;text-align:left"><b>Créer un programme avec l'IA</b><div class="muted" style="font-size:13px">Décris ce que tu veux, le coach construit les séances et le cycle</div></div><span class="muted">›</span></button>`;
  if (A.plan) {
    const P = A.plan;
    return `<div class="card aiprog">
      <div class="ex-head"><b style="font-size:18px">${ic('sparkles')} ${esc(P.title)}</b><button class="btn small ghost" data-action="aiprog-close">✕</button></div>
      ${P.summary ? `<p class="muted" style="font-size:14px;margin:6px 0 10px">${esc(P.summary)}</p>` : ''}
      <div class="aiprog-cycle">${P.cycle.map((x, i) => `<span class="${x === REST ? 'rest' : ''}"><small>J${i + 1}</small>${x === REST ? `${ic('sleep')} Repos` : esc(x)}</span>`).join('')}</div>
      ${P.programs.map(p => `<div class="aiprog-p"><b>${esc(p.name)}</b>
        ${p.exercises.map(e => `<div class="aiprog-ex"><span>${esc(e.name)}</span><span class="muted">${e.sets} × ${esc(e.reps)} · ${fmtClock(e.rest)}</span></div>`).join('')}</div>`).join('')}
      <button class="btn primary" data-action="aiprog-import" data-replace="1">Importer et remplacer mon cycle</button>
      <button class="btn" data-action="aiprog-import" data-replace="0">Ajouter les séances sans toucher au cycle</button>
      <div class="row"><button class="btn small" data-action="aiprog-retry" style="flex:1">${ic('sync')} Régénérer</button><button class="btn small ghost" data-action="aiprog-edit" style="flex:1">Modifier la demande</button></div>
    </div>`;
  }
  return `<div class="card aiprog">
    <div class="ex-head"><b style="font-size:18px">${ic('sparkles')} Programme sur mesure</b><button class="btn small ghost" data-action="aiprog-close">✕</button></div>
    <p class="muted" style="font-size:14px;margin:6px 0 8px">Jours par semaine, durée, muscles prioritaires, matériel, contraintes… Le coach connaît déjà ton objectif, ton niveau et tes gênes.</p>
    <textarea id="aiprog-q" class="txt" rows="3" placeholder="Ex. : 5 jours, focus pecs et bras, 1 h max, pas de squat barre" ${A.busy ? 'disabled' : ''}>${esc(A.draft || '')}</textarea>
    <div class="chips" style="margin:8px 0">${AIPROG_EXAMPLES.map(x => `<button class="chip" data-action="aiprog-ex" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <button class="btn primary" data-action="aiprog-go" ${A.busy ? 'disabled' : ''}>${A.busy ? '<span class="spin"></span> Le coach prépare ton programme…' : `${ic('sparkles')} Générer`}</button>
    ${A.error ? `<p style="color:var(--warn);font-size:13px;margin:6px 0 0">${esc(A.error)}</p>` : ''}
  </div>`;
}

async function aiProgGenerate() {
  const A = ui.aiProg;
  const q = String(A.draft || '').trim();
  if (!q) { toast('Décris le programme que tu veux'); return; }
  if (!syncConfigured() || !navigator.onLine) { A.error = 'Il faut être connecté à internet pour utiliser l\'IA.'; render(); return; }
  A.busy = true; A.error = ''; render();
  try {
    const ctx = coachContext() + '\nExercices de la bibliothèque de l\'app : ' + Object.values(LIBRARY).flat().join(', ') + '.';
    const r = await sb('/functions/v1/coach', { method: 'POST', body: JSON.stringify({ mode: 'program', question: q, context: ctx }) });
    if (r && typeof r.remaining === 'number' && r.remaining >= 0) { state.ai = state.ai || { messages: [] }; state.ai.remaining = r.remaining; }
    if (!r || !r.v) A.error = 'Redéploie la fonction « coach » sur Supabase pour activer la création de programmes.';
    else if (!r.program) A.error = r.error || 'L\'IA n\'a pas renvoyé de programme exploitable, réessaie.';
    else { const P = cleanPlan(r.program); if (P) A.plan = P; else A.error = 'Programme incomplet, réessaie en précisant ta demande.'; }
  } catch (e) {
    const m = String(e.message || '');
    A.error = /429/.test(m) ? 'Limite de questions IA atteinte pour aujourd\'hui.' : /404/.test(m) ? 'Fonction « coach » pas encore déployée sur Supabase.' : 'IA indisponible pour le moment : ' + m.slice(0, 80);
  }
  A.busy = false; save(); render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function aiProgImport(replace) {
  const P = ui.aiProg && ui.aiProg.plan;
  if (!P) return;
  const taken = new Set(state.programs.map(p => norm(p.name))), ids = {};
  P.programs.forEach(p => {
    let name = p.name;
    if (taken.has(norm(name))) name += ' (IA)';
    taken.add(norm(name));
    const prog = { id: uid(), name, exercises: p.exercises.map(e => ({ id: uid(), name: e.name, sets: e.sets, reps: e.reps, rest: e.rest, superset: false })) };
    state.programs.push(prog); ids[p.name] = prog.id;
  });
  if (replace) {
    state.plan = { ...(state.plan || {}), mode: 'ordre', cycle: P.cycle.map(x => (x === REST ? REST : ids[x])).filter(Boolean),
      anchor: { i: 0, at: Date.now() }, restDates: [], workDates: [] };
  }
  if (typeof perWeekOf === 'function') perWeekOf.cache = null;
  ui.aiProg = null; save(); render(); window.scrollTo(0, 0);
  toast(replace ? `${plural(P.programs.length, 'séance')} importées, cycle prêt : il démarre aujourd'hui` : `${plural(P.programs.length, 'séance')} ajoutées`, 3200);
  confetti();
}

Object.assign(actions, {
  'aiprog-open'() { ui.aiProg = { draft: '' }; render(); setTimeout(() => { const t = $('#aiprog-q'); if (t) t.focus(); }, 60); },
  'aiprog-close'() { ui.aiProg = null; render(); },
  'aiprog-ex'(d) { ui.aiProg.draft = d.q; render(); },
  'aiprog-go'() { const t = $('#aiprog-q'); if (t) ui.aiProg.draft = t.value; aiProgGenerate(); },
  'aiprog-retry'() { ui.aiProg.plan = null; aiProgGenerate(); },
  'aiprog-edit'() { ui.aiProg.plan = null; render(); },
  async 'aiprog-import'(d) {
    const rep = d.replace === '1';
    if (rep && fullCycle().length && !await askConfirm('Remplacer ton cycle actuel ?\n\nTes anciennes séances restent dans tes programmes (tu pourras les supprimer), mais le cycle suivra le nouveau plan à partir d\'aujourd\'hui.', { okText: 'Remplacer le cycle' })) return;
    aiProgImport(rep);
  },
});
document.addEventListener('input', e => { if (e.target.id === 'aiprog-q' && ui.aiProg) ui.aiProg.draft = e.target.value; });
