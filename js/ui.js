'use strict';

/* =========================================================
   Briques d'interface : fenêtres (remplacent confirm / prompt / alert
   natifs), retour haptique, bannière de mise à jour, filet d'erreurs.
   ========================================================= */

/**
 * Feuille de dialogue au design de l'app. Renvoie une promesse :
 * true/false (confirmation), texte ou null (saisie), true (alerte).
 * En test automatisé (navigator.webdriver), on garde les dialogues natifs.
 */
function ask({ title = '', text = '', okText = 'OK', cancelText = 'Annuler', danger = false, input = null, alertOnly = false, icon = '' } = {}) {
  if (navigator.webdriver) {
    const msg = [title, text].filter(Boolean).join('\n\n');
    if (input) return Promise.resolve(window.prompt(msg, input.value || ''));
    if (alertOnly) { window.alert(msg); return Promise.resolve(true); }
    return Promise.resolve(window.confirm(msg));
  }
  return new Promise(resolve => {
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
        <div class="sheet-grab"></div>
        ${icon ? `<div class="sheet-icon">${iconHTML(icon)}</div>` : ''}
        <h3 class="sheet-title"></h3><p class="sheet-text"></p>
        ${input ? `<input class="txt sheet-input" ${input.inputmode ? `inputmode="${input.inputmode}"` : ''} autocomplete="off">` : ''}
        <div class="sheet-btns">
          ${alertOnly ? '' : '<button class="btn ghost" data-r="cancel"></button>'}
          <button class="btn ${danger ? 'danger-fill' : 'primary'}" data-r="ok"></button>
        </div></div>`;
    bg.querySelector('.sheet-title').innerHTML = iconHTML(title);
    bg.querySelector('.sheet-text').innerHTML = iconHTML(text);
    if (!title) bg.querySelector('.sheet-title').remove();
    if (!text) bg.querySelector('.sheet-text').remove();
    bg.querySelector('[data-r=ok]').textContent = okText;
    const cancelBtn = bg.querySelector('[data-r=cancel]');
    if (cancelBtn) cancelBtn.textContent = cancelText;
    const inp = bg.querySelector('.sheet-input');
    if (inp) { inp.value = input.value || ''; inp.placeholder = input.placeholder || ''; }
    const done = ok => {
      bg.classList.add('out');
      setTimeout(() => bg.remove(), 220);
      resolve(input ? (ok ? inp.value : null) : alertOnly ? true : ok);
    };
    bg.addEventListener('click', e => {
      const r = e.target.closest('[data-r]');
      if (r) { haptic(); done(r.dataset.r === 'ok'); }
      else if (e.target === bg) done(false);
    });
    bg.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    document.body.appendChild(bg);
    setTimeout(() => (inp || bg.querySelector('[data-r=ok]')).focus(), 60);
  });
}
const DANGER_VERBS = [['supprimer', 'Supprimer'], ['effacer', 'Effacer'], ['retirer', 'Retirer'], ['abandonner', 'Abandonner'], ['désactiver', 'Désactiver'], ['arrêter', 'Arrêter'], ['remplacer', 'Remplacer']];
const askConfirm = (text, opts = {}) => {
  let [title, ...rest] = String(text).split('\n\n');
  // « Question ? Détail. » → titre = la question, le reste en texte
  if (!rest.length) { const m = title.match(/^([^?]+\?)\s+(.+)$/s); if (m) { title = m[1]; rest = [m[2]]; } }
  const v = DANGER_VERBS.find(([w]) => title.toLowerCase().includes(w));
  return ask({ title, text: rest.join('\n\n'), okText: opts.okText || (v ? v[1] : 'Confirmer'), cancelText: opts.cancelText || 'Annuler', danger: opts.danger ?? !!v, icon: opts.icon || '' });
};
const askPrompt = (title, value = '', opts = {}) => { const m = String(title).match(/^(.+?)\s*\((.+)\)\s*:?\s*$/); return ask({ title: m ? m[1] : title, text: m ? m[2] : '', input: { value, placeholder: opts.placeholder || '', inputmode: opts.inputmode }, okText: opts.okText || 'Valider' }); };
const askAlert = (text, opts = {}) => {
  const [title, ...rest] = String(text).split('\n\n');
  return ask({ title, text: rest.join('\n\n'), alertOnly: true, okText: opts.okText || 'Compris', icon: opts.icon || '' });
};

/* ---------- Retour haptique (iOS 18+ via un interrupteur caché, vibreur ailleurs) ---------- */
let hapticEl = null;
function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(12); return; }
    if (!hapticEl) {
      hapticEl = document.createElement('label');
      hapticEl.className = 'haptic';
      hapticEl.innerHTML = '<input type="checkbox" switch>';
      document.body.appendChild(hapticEl);
    }
    hapticEl.click();
  } catch (e) { /* pas de retour haptique */ }
}

/* ---------- Mise à jour disponible ---------- */
if ('serviceWorker' in navigator) {
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }       // 1ʳᵉ installation : rien à signaler
    if (document.querySelector('.update-bar')) return;
    const bar = document.createElement('button');
    bar.className = 'update-bar';
    bar.innerHTML = ic('sparkles') + ' <b>Nouvelle version prête</b> · touche pour l\'installer';
    bar.addEventListener('click', () => location.reload());
    document.body.appendChild(bar);
  });
}

/* ---------- Filet de sécurité ---------- */
function crashScreen(err) {
  const v = document.getElementById('view');
  if (!v) return;
  v.innerHTML = `<div class="card crash">
    <div style="font-size:40px">${ic('wrench')}</div>
    <b>Oups, un écran a planté</b>
    <p class="muted">Tes données sont intactes. Reviens à l'accueil ; si ça se reproduit, exporte tes données (⚙︎) et envoie ce message au développeur :</p>
    <code>${esc(String(err && (err.stack || err.message) || err).slice(0, 400))}</code>
    <button class="btn primary" onclick="ui.tab='seance';ui.friend=null;ui.exDetail=null;ui.editing=null;render()">Retour à l'accueil</button>
  </div>`;
}
window.addEventListener('error', e => { if (e.message && !/Script error/.test(e.message)) toast('⚠️ ' + e.message.slice(0, 80), 3500); });
window.addEventListener('unhandledrejection', e => { const m = e.reason && e.reason.message; if (m) toast('⚠️ ' + m.slice(0, 80), 3500); });
