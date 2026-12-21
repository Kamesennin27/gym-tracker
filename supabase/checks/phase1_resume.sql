-- Phase 1 · résumé APRÈS les migrations, en un seul tableau (lecture seule).
-- Le SQL Editor n'affiche que le dernier résultat : cette requête regroupe tous les contrôles. Attendu : ok = true partout ; compteurs identiques à ceux de phase1_avant.sql.
select controle, obtenu, attendu, case when attendu = '= avant' then null else obtenu = attendu end as ok from (values
  ('1. ai_take_quota2 installée', (to_regprocedure('public.ai_take_quota2(uuid, text, integer, integer, integer)') is not null)::text, 'true'),
  ('1. colonnes backups.created_by', (exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'backups' and column_name = 'created_by'))::text, 'true'),
  ('1. 4 déclencheurs de limites', (select count(*) from pg_trigger where not tgisinternal and tgname in ('lim_profiles', 'lim_backups', 'lim_follows', 'lim_reactions'))::text, '4'),
  ('1. fonctions de transfert', (to_regprocedure('public.claim_set(text, text)') is not null and to_regprocedure('public.claim_profile(text, text)') is not null and to_regprocedure('public.claim_status(text)') is not null)::text, 'true'),
  ('1. règles sans toucher l''existant (NOT VALID)', (select count(*) from pg_constraint where conname in ('profiles_data_object', 'backups_data_object') and not convalidated)::text, '2'),
  ('2. sauvegardes marquées (0 juste après)', (select count(*) from public.backups where created_by is not null)::text, '0'),
  ('2. transferts (0 juste après)', (select count(*) from public.identity_transfers)::text, '0'),
  ('3. tables sans RLS', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity)::text, '0'),
  ('4. fonctions ouvertes sans compte (anon)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute'))::text, '0'),
  ('5. fonctions internes ouvertes aux téléphones', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
      and (p.proname in ('ai_take_quota2', 'ai_take_quota', 'backup_summary') or p.proname like 'lim\_%' or p.proname like 'push\_on\_%')
      and has_function_privilege('authenticated', p.oid, 'execute'))::text, '0'),
  ('6. tables internes lisibles / vidables', (
      has_table_privilege('authenticated', 'public.profile_claims', 'select') or has_table_privilege('authenticated', 'public.identity_transfers', 'select')
      or has_table_privilege('authenticated', 'public.claim_attempts', 'select') or has_table_privilege('authenticated', 'public.ai_usage_keys', 'select')
      or has_table_privilege('anon', 'public.profiles', 'truncate') or has_table_privilege('authenticated', 'public.profiles', 'truncate')
      or has_table_privilege('anon', 'public.backups', 'truncate') or has_table_privilege('authenticated', 'public.backups', 'truncate'))::text, 'false'),
  ('7. fonctions de l''app autorisées (sur 7)', (select count(*) from unnest(array[
      'public.backup_save(text, jsonb, bigint, text, text, boolean)', 'public.backup_load(text, text)', 'public.save_backup(text, jsonb)', 'public.load_backup(text)',
      'public.claim_set(text, text)', 'public.claim_profile(text, text)', 'public.claim_status(text)']) f
      where to_regprocedure(f) is not null and has_function_privilege('authenticated', to_regprocedure(f), 'execute'))::text, '7'),
  ('8. règles RLS (inchangées)', (select count(*) from pg_policies where schemaname = 'public')::text, '10'),
  ('compteur profils (comparer à avant)', (select count(*) from public.profiles)::text, '= avant'),
  ('compteur sauvegardes', (select count(*) from public.backups)::text, '= avant'),
  ('compteur abonnements', (select count(*) from public.follows)::text, '= avant'),
  ('compteur réactions', (select count(*) from public.reactions)::text, '= avant'),
  ('compteur commentaires', (select count(*) from public.comments)::text, '= avant')
) as t(controle, obtenu, attendu);
