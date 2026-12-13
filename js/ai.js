'use strict';

// ancien « 0 restante » enregistré à tort par les versions ≤ 0.22.4
if (state.ai && !('diag' in state.ai)) { state.ai.remaining = null; state.ai.diag = ''; }

/* =========================================================
   Coach IA : discussion avec une IA (Groq, via la fonction
   Supabase « coach ») qui reçoit un résumé de tes données.
   Hors connexion ou en cas d'erreur : analyse locale à base de règles.
   ========================================================= */

const AI_SUGGESTIONS = [
  ['stagne', '📉 Pourquoi je stagne ?'],
  ['equilibre', '⚖️ Mon programme est-il équilibré ?'],
  ['aujourdhui', '🎯 Que faire aujourd\'hui ?'],
  ['semaine', '📅 Analyse ma semaine'],
];

/* ---------- Résumé des données envoyé à l'IA ---------- */
function coachContext() {
  const L = [], t = today(), g = goal();
  L.push(`Profil : ${state.profile.name || 'anonyme'}, objectif ${g.label} (RPE cible ${fmt(targetRPE())}), volume ${vol().label.toLowerCase()} (zone ${weeklyZone().join('–')} séries/muscle/semaine).`);
  const bw = bodyweightNow();
  if (bw) {
    const tr = weightTrend(), wg = weightGoalInfo();
    L.push(`Poids : ${fmt1(bw)} kg (moyenne 7 j)${tr ? `, tendance ${tr.perWeek > 0 ? '+' : ''}${fmt(Math.round(tr.perWeek * 100) / 100)} kg/semaine` : ''}${wg && wg.G ? `, objectif ${fmt1(wg.G.target)} kg (${wg.mode})` : ''}.`);
  }
  L.push(`Sexe : ${state.profile.sex === 'F' ? 'femme' : 'homme'}${state.profile.height ? `, taille ${state.profile.height} cm` : ''}.`);
  const dY = iso => fmtDate(iso, { day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== todayISO().slice(0, 4) ? { year: 'numeric' } : {}) });
  // historique du poids : moyennes par semaine sur 12 semaines
  const W = [...state.weights].sort((x, y) => (x.date < y.date ? -1 : 1));
  if (W.length) {
    const wk = new Map();
    W.filter(w => dayN(w.date) > t - 84).forEach(w => { const k = mondayOf(w.date); (wk.get(k) || wk.set(k, []).get(k)).push(w.kg); });
    const weeks = [...wk.entries()].map(([k, xs]) => `${fmtDate(k, { day: 'numeric', month: 'short' })} ${fmt1(sum(xs) / xs.length)}`);
    L.push(`Pesées : ${W.length} au total, première le ${dY(W[0].date)} (${fmt1(W[0].kg)} kg), dernière le ${dY(W[W.length - 1].date)} (${fmt1(W[W.length - 1].kg)} kg).${weeks.length ? ` Moyennes par semaine (12 dernières) : ${weeks.join(' ; ')}.` : ''}`);
  }
  // mensurations : dernière valeur, évolution sur 30 jours et depuis le début
  if (typeof MEASURES !== 'undefined' && (state.measures || []).length) {
    const rows = MEASURES.map(([k, l]) => {
      const S = measureSeries(k);
      if (!S.length) return null;
      const last = S[S.length - 1], first = S[0], b30 = [...S].reverse().find(x => x.x <= t - 30);
      const d = (a, b) => `${a - b >= 0 ? '+' : ''}${fmt1(a - b)}`;
      return `${l} ${fmt1(last.y)} cm (${dY(last.date)}${b30 && b30 !== last ? `, ${d(last.y, b30.y)} sur 30 j` : ''}${S.length > 1 ? `, ${d(last.y, first.y)} depuis le ${dY(first.date)}` : ''})`;
    }).filter(Boolean);
    if (rows.length) L.push(`Mensurations : ${rows.join(' ; ')}.`);
  }
  const full = fullCycle();
  if (planMode() === 'jours') L.push(`Planning à jours fixes : ${WEEK_ORDER.map(d => `${DAY_NAMES[d]} ${validPid(weekPlan()[d]) ? state.programs.find(p => p.id === weekPlan()[d]).name : 'repos'}`).join(', ')}.`);
  else if (full.length) L.push(`Cycle (${planMode() === 'auto' ? 'automatique' : 'ordre fixe'}) : ${full.map(id => id === REST ? 'repos' : (state.programs.find(p => p.id === id) || {}).name).join(' → ')}.`);
  state.programs.forEach(p => L.push(`Programme « ${p.name} » : ${p.exercises.map(x => `${x.name} ${x.sets || '?'}×${x.reps || '?'}`).join(', ')}.`));
  const n7 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 7).length, n28 = state.sessions.filter(s => dayN(isoOf(s.start)) > t - 28).length;
  L.push(`Séances : ${n7} sur 7 jours, ${n28} sur 28 jours, ${state.sessions.length} au total. Objectif hebdo : ${state.settings.weeklyGoal || '–'}.`);
  [...state.sessions].slice(-8).reverse().forEach(s => {
    L.push(`- ${fmtDate(s.start)} ${s.name} (${fmtDur(s.end - s.start)}) : ${s.exercises.map(e => `${e.name} ${setsStr(e.sets, e.name)}`).join(' ; ')}`);
  });
  const names = new Map();
  state.sessions.filter(s => dayN(isoOf(s.start)) > t - 90).forEach(s => s.exercises.forEach(e => names.set(keyEx(e.name), e.name)));
  const lifts = [...names.values()].map(n => { const H = exHistory(n); return { n, H, now: currentE1RM(n, H) }; }).filter(x => x.now).sort((a, b) => b.H.length - a.H.length).slice(0, 10);
  if (lifts.length) {
    L.push('Exercices (1RM estimé actuel, évolution 30 j, nb de séances) :');
    lifts.forEach(x => {
      const p = progressSince(x.H, 30), rpes = x.H.slice(-3).flatMap(h => h.sets.map(s => s.rpe).filter(Boolean));
      L.push(`- ${x.n} : ${fmt(round(x.now, 0.5))} kg, ${p != null ? fmtPct(p) : 'n/a'}, ${x.H.length} séances${plateauOf(x.n, x.H) ? ', STAGNATION' : ''}${rpes.length ? `, RPE récent moyen ${fmt(Math.round(sum(rpes) / rpes.length * 10) / 10)}` : ''}`);
    });
  }
  const rv = realWeeklyVolume();
  if (rv) L.push(`Volume réel par semaine (séries, muscle principal) : ${Object.entries(rv.sets).map(([m, v]) => `${m} ${Math.round(v)} (${fmt(Math.round(rv.freq[m] * 10) / 10)}×/sem)`).join(', ')}.`);
  const R = recoveryLevels();
  const tired = Object.entries(R.lvl).filter(([, v]) => v < 1).map(([m, v]) => `${m} ${Math.round(v * 100)} %`);
  if (tired.length) L.push(`Récupération actuelle : ${tired.join(', ')} (le reste est récupéré).`);
  const A = state.active;
  if (A) {
    L.push(`SÉANCE EN COURS : ${A.name}, commencée il y a ${fmtDur(Date.now() - A.start)}${A.readiness && A.readiness.txt ? ` (forme du jour : ${A.readiness.txt})` : ''}. Détail (✓ = série faite, sinon prévue) :`);
    A.exercises.forEach(e => {
      const done = e.sets.filter(x => x.done), todo = e.sets.filter(x => !x.done);
      const presc = e.presc && e.presc.w != null ? `, charge conseillée ${fmt(e.presc.w)} kg` : '';
      L.push(`- ${e.name}${e.reps ? ` (${repsLabel(e.reps)} reps)` : ''}${presc} : ${done.length ? '✓ ' + setsStr(done) : 'rien de fait'}${todo.length ? ` · reste ${setsStr(todo)}` : ''}${e.last ? ` · dernière fois ${setsStr(e.last.sets)}` : ''}`);
    });
  }
  [painContext(), balanceContext(), compContext(), typeof mcContext === 'function' ? mcContext() : ''].filter(Boolean).forEach(x => L.push(x));
  return L.join('\n');
}

/* ---------- Analyse locale (sans IA, hors connexion) ---------- */
function localAnswer(kind) {
  const t = today(), out = [];
  if (kind === 'stagne') {
    const names = new Map();
    state.sessions.forEach(s => s.exercises.forEach(e => names.set(keyEx(e.name), e.name)));
    const stuck = [...names.values()].filter(n => plateauOf(n));
    if (!stuck.length) return 'Aucune stagnation détectée 👏 Tous tes mouvements ont progressé sur les 3 dernières séances (ou manquent encore d\'historique).';
    out.push(`**Stagnation détectée** sur : ${stuck.join(', ')}.`);
    const rpes = state.sessions.slice(-6).flatMap(s => s.exercises.flatMap(e => e.sets.map(x => x.rpe).filter(Boolean)));
    const avg = rpes.length ? sum(rpes) / rpes.length : null;
    if (avg && avg >= 9.3) out.push(`- Tes séries sont très proches de l'échec (RPE moyen ${fmt(Math.round(avg * 10) / 10)}) : vise RPE 8 quelques semaines pour mieux récupérer.`);
    const tr = weightTrend();
    if (tr && tr.perWeek < -0.2) out.push(`- Ton poids baisse (${fmt(Math.round(tr.perWeek * 100) / 100)} kg/sem) : en déficit, maintenir sa force est déjà une victoire.`);
    const rv = realWeeklyVolume(), [lo, hi] = weeklyZone();
    stuck.forEach(n => { const m = muscleOf(n); if (rv && rv.sets[m] > hi) out.push(`- ${m} : ${Math.round(rv.sets[m])} séries/semaine, au-dessus de ta zone (${hi}) — réduis un peu le volume.`); else if (rv && rv.sets[m] < lo) out.push(`- ${m} : ${Math.round(rv.sets[m] || 0)} séries/semaine seulement — ajoute 2 à 4 séries.`); });
    out.push('- Le coach proposera un deload à −10 % si tu rates le bas de ta fourchette : accepte-le, c\'est souvent ce qui relance la progression.');
    return out.join('\n');
  }
  if (kind === 'equilibre') {
    const rv = realWeeklyVolume() || { sets: muscleFrequency().sets };
    const S = m => Math.round(rv.sets[m] || 0), [lo, hi] = weeklyZone();
    const push = S('Pectoraux') + S('Épaules') + S('Triceps'), pull = S('Dos') + S('Biceps');
    out.push(`**Poussée / tirage** : ${push} / ${pull} séries par semaine${pull && push / pull > 1.4 ? ' → trop de poussée, ajoute du dos (épaules et posture te remercieront).' : push && pull / push > 1.4 ? ' → beaucoup de tirage, c\'est sans risque.' : ' → bon équilibre ✓'}`);
    const legs = S('Quadriceps') + S('Ischios') + S('Fessiers'), upper = push + pull;
    if (upper && legs < upper * 0.3) out.push(`- **Jambes** : ${legs} séries contre ${upper} pour le haut → les jambes sont en retrait.`);
    if (S('Quadriceps') && S('Ischios') < S('Quadriceps') * 0.5) out.push(`- **Ischios** (${S('Ischios')}) faibles face aux quadriceps (${S('Quadriceps')}) → ajoute un leg curl ou un soulevé roumain.`);
    MUSCLES.filter(m => m !== 'Autre' && m !== 'Abdos' && S(m) && S(m) < lo).forEach(m => out.push(`- ${m} sous la zone (${S(m)} < ${lo}).`));
    MUSCLES.filter(m => S(m) > hi).forEach(m => out.push(`- ${m} au-dessus de la zone (${S(m)} > ${hi}).`));
    return out.join('\n');
  }
  if (kind === 'aujourdhui') {
    const pr = planCycle().length ? projection(2) : null, iso = todayISO(), v = pr && pr.get(iso);
    const R = recoveryLevels(), tired = Object.entries(R.lvl).filter(([, x]) => x < 0.75).map(([m]) => m);
    if (state.sessions.some(s => isoOf(s.start) === iso)) return 'Séance déjà faite aujourd\'hui ✅ Récupère bien : sommeil et protéines.';
    if (v === 'rest') return `**Repos aujourd'hui** 😴 (${pr.why.get(iso)}).${tired.length ? ` Muscles encore en récupération : ${tired.join(', ')}.` : ''}`;
    const p = v && state.programs.find(x => x.id === v);
    return `${p ? `**Aujourd'hui : ${p.name}**` : 'Pas de cycle défini : choisis une séance dont les muscles sont récupérés.'}${tired.length ? `\n- Encore en récupération : ${tired.join(', ')} — échauffe-toi bien, ou allège si une série paraît très dure (RPE ≥ 9 dès la 1ʳᵉ).` : '\n- Tous tes muscles sont récupérés : fonce 💪'}`;
  }
  if (kind === 'semaine') {
    const r = weekRecap(0), p = weekRecap(1);
    return `**Cette semaine** : ${plural(r.n, 'séance')} (semaine passée : ${p.n}), ${fmtK(r.vol)} soulevés${p.vol ? ` (${fmtPct((r.vol - p.vol) / p.vol)})` : ''}, ${plural(r.prs, 'record')}.${r.top ? `\n- Muscle le plus travaillé : ${r.top[0]}.` : ''}${r.goal ? `\n- Objectif : ${r.n}/${r.goal} séances.` : ''}`;
  }
  return 'Je ne peux répondre qu\'aux questions suggérées sans connexion. Reconnecte-toi pour discuter librement avec le coach IA.';
}

/* ---------- Rendu du texte (gras, listes) ---------- */
function mdLite(txt) {
  return esc(txt).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(par => {
    const lines = par.split('\n');
    if (lines.every(l => /^\s*[-•*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${l.replace(/^\s*[-•*]\s+/, '')}</li>`).join('')}</ul>`;
    return `<p>${lines.map(l => /^\s*[-•*]\s+/.test(l) ? '• ' + l.replace(/^\s*[-•*]\s+/, '') : l).join('<br>')}</p>`;
  }).join('');
}

/* ---------- Écran ---------- */
function viewCoachIA() {
  const msgs = (state.ai && state.ai.messages) || [];
  const online = syncConfigured() && navigator.onLine;
  return `${banner('double-biceps-casque', 'Coach IA', online ? 'Pose tes questions sur ton entraînement' : 'Hors connexion : analyse locale', 'sm', '22%')}
    <div class="ai-chat" id="ai-chat">
      ${msgs.length ? '' : `<div class="card ai-hello"><b>Salut ${esc(state.profile.name || '')} 👋</b><p class="muted" style="margin:6px 0 0">Je connais tes séances, tes records, ton volume, ta récupération et ton poids. Demande-moi ce que tu veux, ou choisis une question ci-dessous.</p></div>`}
      ${msgs.map(m => `<div class="ai-msg ${m.role}">${m.role === 'assistant' ? mdLite(m.content) : esc(m.content)}${m.local ? '<small>analyse hors ligne</small>' : ''}</div>`).join('')}
      ${ui.aiBusy ? '<div class="ai-msg assistant typing"><i></i><i></i><i></i></div>' : ''}
    </div>
    <div class="chips ai-sugg">${AI_SUGGESTIONS.map(([k, l]) => `<button class="chip" data-action="ai-ask" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="ai-input">
      <textarea id="ai-q" class="txt" rows="1" placeholder="Ta question…" ${ui.aiBusy ? 'disabled' : ''}>${esc(ui.aiDraft || '')}</textarea>
      <button class="btn primary" data-action="ai-send" ${ui.aiBusy ? 'disabled' : ''} aria-label="Envoyer">➤</button>
    </div>
    <p class="muted" style="font-size:11px;text-align:center;margin:8px 0 0">${state.ai && state.ai.diag ? `<span style="color:var(--warn)">${esc(state.ai.diag)}</span><br>` : ''}${(state.ai && state.ai.remaining != null) ? `${plural(state.ai.remaining, 'question')} restante${state.ai.remaining > 1 ? 's' : ''} aujourd'hui · ` : ''}Conseils généraux, pas un avis médical. Un résumé de tes données est envoyé à l'IA (Groq) pour répondre ; jamais tes photos.
      ${msgs.length ? '<button class="link" data-action="ai-clear">Effacer la discussion</button>' : ''}</p>`;
}

async function aiAsk(question, kind) {
  question = String(question || '').trim();
  if (!question || ui.aiBusy) return;
  state.ai = state.ai || { messages: [] };
  state.ai.messages.push({ role: 'user', content: question });
  ui.aiBusy = true; ui.aiDraft = ''; save(); render(); aiScroll();
  let answer = null, local = false;
  if (syncConfigured() && navigator.onLine) {
    try {
      const history = state.ai.messages.slice(-7, -1).map(({ role, content }) => ({ role, content }));
      const r = await sb('/functions/v1/coach', { method: 'POST', body: JSON.stringify({ question, context: coachContext(), history }) });
      answer = r && r.answer;
      if (r) {
        // r.v absent = ancienne fonction (affichait 0 à tort) → on n'affiche rien
        state.ai.remaining = r.v && typeof r.remaining === 'number' && r.remaining >= 0 ? r.remaining : null;
        state.ai.diag = !r.v ? 'Fonction « coach » à redéployer sur Supabase (ancienne version)' : r.quotaError ? `Compteur indisponible : ${r.quotaError}` : '';
      }
    } catch (e) {
      const m = String(e.message || '');
      if (/429/.test(m)) toast('Limite de questions atteinte pour aujourd\'hui', 3500);
      else if (/404/.test(m)) toast('Fonction « coach » pas encore déployée sur Supabase', 4000);
      else toast('Coach IA indisponible : analyse locale', 3000);
    }
  }
  if (!answer) { answer = localAnswer(kind); local = true; }
  state.ai.messages.push({ role: 'assistant', content: answer, ...(local ? { local: true } : {}) });
  state.ai.messages = state.ai.messages.slice(-30);
  ui.aiBusy = false; save(); render(); aiScroll();
}
const aiScroll = () => requestAnimationFrame(() => {
  // en séance, la saisie n'est plus collée en bas : on descend tout en bas pour l'avoir sous le pouce, au-dessus du chrono
  if (document.body.matches('.has-pill, .has-timer')) { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); return; }
  const el = document.getElementById('ai-chat'); if (el && el.lastElementChild) el.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' }); });

VIEWS.coachia = viewCoachIA;
Object.assign(actions, {
  'ai-open'() { ui.prevTab = ui.tab !== 'coachia' ? ui.tab : ui.prevTab; ui.tab = 'coachia'; render(); aiScroll(); },
  'ai-ask'(d) { const s = AI_SUGGESTIONS.find(x => x[0] === d.k); aiAsk(s ? s[1].replace(/^\S+\s/, '') : '', d.k); },
  'ai-send'() { const q = ($('#ai-q') || {}).value; aiAsk(q, null); },
  async 'ai-clear'() { if (!await askConfirm('Effacer la discussion ?')) return; state.ai = { messages: [], remaining: state.ai && state.ai.remaining }; save(); render(); },
});
document.addEventListener('input', e => { if (e.target.id === 'ai-q') { ui.aiDraft = e.target.value; e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; } });
document.addEventListener('keydown', e => { if (e.target.id === 'ai-q' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); actions['ai-send'](); } });
