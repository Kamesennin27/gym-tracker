'use strict';

/* =========================================================
   Erreurs lisibles : aucun message serveur brut à l'écran.
   - AppError garde le message technique (e.message, e.raw) pour la logique et la console,
     et une catégorie (e.kind) qui donne le texte affiché (userMsg).
   - Nouvelle tentative automatique seulement pour les opérations sûres (lectures, écritures idempotentes).
   ========================================================= */
class AppError extends Error {
  constructor(kind, raw, extra = {}) {
    super(raw || kind);
    this.name = 'AppError'; this.kind = kind; this.raw = raw || ''; Object.assign(this, extra);
  }
}
const ERR_TXT = {
  offline: 'Pas de connexion internet. Réessaie quand tu as du réseau.',
  network: 'Serveur injoignable pour le moment. Vérifie ta connexion et réessaie.',
  session: 'Ta session a expiré. Reconnexion en cours : réessaie dans un instant.',
  sync: 'La synchro avec tes amis n\'a pas pu se faire. Elle reprendra toute seule.',
  backup: 'Sauvegarde cloud impossible pour le moment. Tes données restent sur ce téléphone ; nouvel essai automatique.',
  conflict: 'Une sauvegarde plus récente existe (autre téléphone). Choisis laquelle garder : Réglages → Sauvegarde cloud.',
  server: 'Le serveur a un souci temporaire. Réessaie dans quelques minutes.',
  busy: 'Trop de demandes d\'un coup. Patiente un peu et réessaie.',
  missing: 'Cette fonction n\'est pas encore installée sur le serveur. Réessaie plus tard.',
  denied: 'Action refusée par le serveur.',
  unknown: 'Une erreur inattendue est survenue. Tes données sont intactes.',
};
/** Catégorie d'une réponse HTTP en erreur (Supabase / PostgREST). */
function errKind(status, code, msg) {
  const m = String(msg || '');
  if (status === 401 || /JWT|jwt expired|invalid claim|non connecté/i.test(m)) return 'session';
  if (status === 404 || code === 'PGRST202' || /Could not find the function|schema cache/i.test(m)) return 'missing';
  if (status === 409 && code !== '23505') return 'conflict';
  if (status === 429) return 'busy';
  if (code === 'P0001') return 'refused';                       // message écrit par nos fonctions SQL, en français
  if (status === 403 || code === '42501' || /row-level/i.test(m)) return 'denied';
  if (status >= 500) return 'server';
  return 'server';
}
/** Texte à montrer. ctx : 'sync' | 'backup' | … pour un message adapté quand la cause est générique. */
function userMsg(e, ctx) {
  if (!e) return ERR_TXT.unknown;
  if (e instanceof AppError) {
    if (e.kind === 'refused' && e.raw) { const t = String(e.raw).replace(/^ÉCHEC : /, '').slice(0, 140); return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.'); }
    if (['network', 'server', 'denied'].includes(e.kind) && ctx && ERR_TXT[ctx]) return ERR_TXT[ctx];
    return ERR_TXT[e.kind] || ERR_TXT.unknown;
  }
  // erreurs JavaScript (bug) : jamais affichées telles quelles
  if (!(e instanceof Error) || e.name !== 'Error') return ctx && ERR_TXT[ctx] ? ERR_TXT[ctx] : ERR_TXT.unknown;
  return String(e.message || ERR_TXT.unknown).slice(0, 160);   // message écrit par l'app elle-même (ex. code invalide)
}
/** Erreur réseau (fetch qui n'aboutit pas) → AppError. */
const netError = err => new AppError(navigator.onLine === false ? 'offline' : 'network', String((err && err.message) || err));
const RETRY_KINDS = new Set(['network', 'server', 'busy']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Nouvelle tentative (opérations sûres uniquement) : 2 essais de plus, après 0,7 s puis 2 s. */
async function withRetry(fn, tries = 2) {
  for (let i = 0; ; i++) {
    try { return await fn(i); }
    catch (e) {
      if (i >= tries || !(e instanceof AppError) || !RETRY_KINDS.has(e.kind) || navigator.onLine === false) throw e;
      await sleep(i ? 2000 : 700);
    }
  }
}
