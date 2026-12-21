-- Phase 1 · vérification AVANT les migrations (lecture seule : aucune écriture).
-- À coller dans Supabase → SQL Editor. Garde le résultat (capture) pour le comparer à phase1_apres.sql.

-- 1. Prérequis : les migrations précédentes sont bien là (attendu : 3 × true)
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'backups' and column_name = 'rev') as backups_versionnees,
  to_regclass('public.comments') is not null as commentaires,
  to_regprocedure('public.backup_save(text, jsonb, bigint, text, text, boolean)') is not null as backup_save;

-- 2. Rien de la Phase 1 n'existe encore (attendu : 4 × false ; sinon dis-le-moi avant d'aller plus loin)
select
  to_regclass('public.ai_usage_keys') is not null as quota_v2,
  to_regclass('public.profile_claims') is not null as transfert,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'backups' and column_name = 'created_by') as limites,
  exists (select 1 from pg_trigger where tgname like 'lim\_%') as declencheurs;

-- 3. Compteurs de référence (à comparer après : ils doivent être IDENTIQUES)
select
  (select count(*) from public.profiles)  as profils,
  (select count(*) from public.backups)   as sauvegardes,
  (select count(*) from public.follows)   as abonnements,
  (select count(*) from public.reactions) as reactions,
  (select count(*) from public.comments)  as commentaires;

-- 4. Comptes déjà au-delà des nouvelles limites (attendu : aucune ligne).
--    S'il y en a, rien n'est cassé : ces comptes gardent leurs lignes, mais ne pourront pas en créer de NOUVELLES.
select 'profils par compte ≥ 20' as limite, owner::text as compte, count(*) as n from public.profiles group by owner having count(*) >= 20
union all
select 'abonnements par compte ≥ 1000', owner::text, count(*) from public.follows group by owner having count(*) >= 1000;

-- 5. Données au mauvais format (attendu : 0 et 0). Les nouvelles règles ne s'appliquent PAS aux lignes existantes,
--    mais ces lignes ne pourraient plus être réécrites telles quelles.
select
  (select count(*) from public.profiles where jsonb_typeof(data) is distinct from 'object') as profils_mal_formes,
  (select count(*) from public.backups where jsonb_typeof(data) is distinct from 'object'
                                       or coalesce(jsonb_typeof(data->'state'), '') <> 'object') as sauvegardes_mal_formees;

-- 6. Extensions (pour info) : pg_cron présent → le nettoyage automatique sera programmé
select extname, extversion from pg_extension where extname in ('pg_cron', 'pg_net', 'pgcrypto') order by 1;
