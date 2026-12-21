'use strict';

/* =========================================================
   Partage de programmes : visibles par les amis via la synchro
   (copie en une touche) ou envoyés par message (code GP1.…).
   ========================================================= */

/** Programme en format compact : { n, x: [[exercice, séries, reps, repos, superset]] }. */
const compactProgram = p => ({ n: p.name, x: p.exercises.filter(e => e.name).map(e => [e.name, e.sets || 3, e.reps || '8-12', e.rest || 0, e.superset ? 1 : 0]) });
const myProgramsForProfile = () => (state.settings.sharePrograms === false ? [] : state.programs.slice(0, 12).map(compactProgram));

/** Ajoute un programme reçu à mes programmes (nom unique). */
function importProgram(c, from) {
  const taken = new Set(state.programs.map(p => norm(p.name)));
  let name = String(c.n || 'Programme').slice(0, 34) + (from ? ` (${from})` : '');
  while (taken.has(norm(name))) name += ' bis';
  const p = { id: uid(), name, exercises: (c.x || []).slice(0, 20).map(([n, sets, reps, rest, ss]) => ({ id: uid(), name: String(n).slice(0, 60), sets: Math.max(1, Math.min(10, +sets || 3)), reps: String(reps || '8-12').slice(0, 9), rest: +rest || null, superset: !!ss })) };
  if (!p.exercises.length) return null;
  state.programs.push(p);
  if (typeof perWeekOf === 'function') perWeekOf.cache = null;
  return p;
}

/** Section « Ses programmes » sur la fiche d'un ami. */
function friendProgramsHtml(f) {
  if (!f.pg) return `<span class="label">Ses programmes</span><div class="card muted" style="font-size:14px">Ses programmes apparaîtront ici quand ${esc(f.name)} aura mis l'app à jour.</div>`;
  if (!f.pg.length) return '';
  return `<span class="label">Ses programmes</span>
    ${f.pg.map((c, i) => `<div class="card fp-card">
      <div class="ex-head"><b>${esc(c.n)}</b><button class="btn small" data-action="prog-copy" data-f="${esc(f.id)}" data-i="${i}">Copier</button></div>
      <div class="muted" style="font-size:13px;margin-top:4px">${c.x.map(([n, s, r]) => `${esc(n)} <span style="opacity:.7">${s}×${esc(r)}</span>`).join(' · ')}</div></div>`).join('')}
    ${f.pg.length > 1 ? `<button class="btn ghost" data-action="prog-copy-all" data-f="${esc(f.id)}">Copier ses ${f.pg.length} programmes</button>` : ''}`;
}

/* ---------- Envoi par message ---------- */
async function encodePrograms(list) {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, t: 'prog', from: state.profile.name || '', p: list }));
  if ('CompressionStream' in window) { try { return 'GP1.' + b64u(await pipeBytes(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* repli */ } }
  return 'GP0.' + b64u(bytes);
}
async function decodePrograms(text) {
  const m = String(text || '').match(/GP([01])\.([A-Za-z0-9_-]{10,})/);
  if (!m) throw new Error(/GT[01]\./.test(text) ? 'Ce sont des progrès d\'un ami : colle-les dans l\'onglet Amis' : 'Aucun programme trouvé dans ce texte (il commence par GP1.)');
  const o = await unpackCode(m[1], m[2]);
  if (!o || o.t !== 'prog' || !Array.isArray(o.p) || !o.p.length) throw new Error('Ce message n\'est pas un programme Gym Tracker');
  return o;
}

Object.assign(actions, {
  'prog-copy'(d) {
    const f = state.friends.find(x => x.id === d.f), c = f && f.pg && f.pg[+d.i];
    if (!c) return;
    const p = importProgram(c, f.name);
    save(); render();
    toast(p ? `« ${p.name} » ajouté à tes programmes` : 'Programme vide', 3000);
  },
  async 'prog-copy-all'(d) {
    const f = state.friends.find(x => x.id === d.f);
    if (!f || !f.pg) return;
    if (!await askConfirm(`Copier les ${f.pg.length} programmes de ${f.name} ?\n\nIls s'ajoutent aux tiens, rien n'est supprimé. Tu pourras ensuite les mettre dans ton cycle (Programmes → Mon cycle).`, { okText: 'Copier' })) return;
    const n = f.pg.map(c => importProgram(c, f.name)).filter(Boolean).length;
    save(); render(); toast(`${plural(n, 'programme')} ajouté${n > 1 ? 's' : ''}`, 3000);
  },
  async 'prog-send'(d) {
    const p = state.programs.find(x => x.id === d.id);
    if (!p) return;
    const code = await encodePrograms([compactProgram(p)]);
    const text = `Mon programme « ${p.name} » sur Gym Tracker 💪\nOuvre l'app → Programmes → « Importer un programme » et colle ce message :\n\n${code}`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Copié ! Colle-le dans un message 📋'); }
    catch (e) { await askPrompt('Copie ce texte et envoie-le :', text); }
  },
  async 'prog-import'() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch (e) { /* pas d'accès au presse-papiers */ }
    if (!/GP[01]\./.test(text)) text = await askPrompt('Colle ici le message reçu (GP1.…)', '');
    if (!text) return;
    try {
      const o = await decodePrograms(text);
      if (!await askConfirm(`Importer ${o.p.length > 1 ? `${o.p.length} programmes` : `« ${o.p[0].n} »`}${o.from ? ` de ${o.from}` : ''} ?\n\n${o.p.map(c => `${c.n} : ${c.x.length} exercices`).join('\n')}`, { okText: 'Importer' })) return;
      const n = o.p.map(c => importProgram(c, o.from)).filter(Boolean).length;
      save(); render(); toast(`${plural(n, 'programme')} importé${n > 1 ? 's' : ''}`, 3000);
    } catch (e) { toast(userMsg(e), 3500); }
  },
});
