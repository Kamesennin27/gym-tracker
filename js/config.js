'use strict';

/* =========================================================
   Configuration de la synchro entre amis (Supabase).
   L'URL et la clé « anon » sont publiques par conception :
   la sécurité repose sur les règles RLS de la base (voir supabase.sql).
   Laisser vide pour désactiver la synchro.
   ========================================================= */
const SYNC = window.SYNC_OVERRIDE || {
  url: '',   // ex. https://abcdefgh.supabase.co
  key: '',   // clé « anon public » du projet
};
