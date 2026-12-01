'use strict';

/* =========================================================
   Configuration de la synchro entre amis (Supabase).
   L'URL et la clé « anon » sont publiques par conception :
   la sécurité repose sur les règles RLS de la base (voir supabase.sql).
   Laisser vide pour désactiver la synchro.
   ========================================================= */
const SYNC = window.SYNC_OVERRIDE || {
  url: 'https://gznncepdxkpuetujzynx.supabase.co',
  key: 'sb_publishable_o5Y4fw_UCNNf-NK6AezFLA_JcB4c_CL',   // clé publique (publishable)
};
