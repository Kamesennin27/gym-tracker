-- Phase 1 · vérification APRÈS les 4 migrations (lecture seule : aucune écriture).

-- 1. Tout est installé (attendu : 7 × true)
select
  to_regprocedure('public.ai_take_quota2(uuid, text, integer, integer, integer)') is not null as quota_v2,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'backups' and column_name = 'created_by') as colonnes_sauvegardes,
  (select count(*) from pg_trigger where not tgisinternal and tgname in ('lim_profiles', 'lim_backups', 'lim_follows', 'lim_reactions')) = 4 as declencheurs,
  to_regprocedure('public.claim_set(text, text)') is not null as claim_set,
  to_regprocedure('public.claim_profile(text, text)') is not null as claim_profile,
  to_regprocedure('public.claim_status(text)') is not null as claim_status,
  (select count(*) from pg_constraint where conname in ('profiles_data_object', 'backups_data_object') and not convalidated) = 2 as regles_sans_toucher_l_existant;

-- 2. Compteurs : IDENTIQUES à ceux d'avant (aucune donnée modifiée ni supprimée)
select
  (select count(*) from public.profiles)  as profils,
  (select count(*) from public.backups)   as sauvegardes,
  (select count(*) from public.follows)   as abonnements,
  (select count(*) from public.reactions) as reactions,
  (select count(*) from public.comments)  as commentaires,
  (select count(*) from public.backups where created_by is not null) as sauvegardes_marquees,   -- attendu : 0 juste après
  (select count(*) from public.identity_transfers) as transferts;                                 -- attendu : 0 juste après

-- 3. RLS active sur TOUTES les tables publiques (attendu : aucune ligne)
select c.relname as table_sans_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- 4. Sans compte (anon) : aucune fonction exécutable (attendu : aucune ligne)
select p.oid::regprocedure as fonction_ouverte_a_anon
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute');

-- 5. Fonctions réservées au serveur, jamais aux téléphones (attendu : aucune ligne)
select p.oid::regprocedure as fonction_interne_ouverte
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname in ('ai_take_quota2', 'ai_take_quota', 'backup_summary') or p.proname like 'lim\_%' or p.proname like 'push\_on\_%')
  and has_function_privilege('authenticated', p.oid, 'execute');

-- 6. Tables internes : aucun accès direct pour les téléphones (attendu : 8 × false)
select
  has_table_privilege('authenticated', 'public.profile_claims', 'select')     as claims_lisibles,
  has_table_privilege('authenticated', 'public.identity_transfers', 'select') as journal_lisible,
  has_table_privilege('authenticated', 'public.claim_attempts', 'select')     as tentatives_lisibles,
  has_table_privilege('authenticated', 'public.ai_usage_keys', 'select')      as quotas_lisibles,
  has_table_privilege('anon', 'public.profiles', 'truncate')                  as anon_vide_profils,
  has_table_privilege('authenticated', 'public.profiles', 'truncate')         as auth_vide_profils,
  has_table_privilege('anon', 'public.backups', 'truncate')                   as anon_vide_sauvegardes,
  has_table_privilege('authenticated', 'public.backups', 'truncate')          as auth_vide_sauvegardes;

-- 7. Ce que les téléphones connectés peuvent encore appeler (attendu : true partout, sinon l'app perd une fonction)
select f as fonction, to_regprocedure(f) is not null and has_function_privilege('authenticated', to_regprocedure(f), 'execute') as autorisee
from unnest(array[
  'public.backup_save(text, jsonb, bigint, text, text, boolean)', 'public.backup_load(text, text)',
  'public.save_backup(text, jsonb)', 'public.load_backup(text)',
  'public.claim_set(text, text)', 'public.claim_profile(text, text)', 'public.claim_status(text)'
]) as f;

-- 8. Règles RLS en place (pour lecture : elles ne sont pas modifiées par la Phase 1)
select tablename, policyname, cmd, roles from pg_policies where schemaname = 'public' order by 1, 2;
