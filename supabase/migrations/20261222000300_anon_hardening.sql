-- Durcissement (v1.28) : rien n'est accessible sans connexion.
-- Supabase donne par défaut à « anon » (requête avec la seule clé publiable, sans compte) l'exécution de toutes
-- les fonctions et tous les droits sur les tables du schéma public ; nos règles RLS et nos revoke protégeaient
-- déjà l'essentiel, mais quelques fonctions de lecture restaient appelables sans compte (avec un code ou une clé).
-- L'app (toutes versions) appelle TOUJOURS avec un compte anonyme connecté (rôle authenticated) : aucun impact.
-- TRUNCATE / REFERENCES / TRIGGER ne servent à aucun client : retirés (TRUNCATE ignore les règles RLS).
-- Retour arrière : supabase/rollbacks/20261222000300_anon_hardening.down.sql
do $$
declare f record; t record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('find_profiles', 'get_profiles', 'get_reactions', 'load_backup', 'save_backup',
      'my_followers', 'push_on_follow', 'push_on_profile', 'push_on_reaction', 'get_comments', 'add_comment', 'delete_comment',
      'backup_save', 'backup_load', 'backup_summary', 'push_vapid', 'push_subscribe', 'push_seen', 'push_unsubscribe', 'push_test',
      'lim_profiles', 'lim_backups', 'lim_follows', 'lim_reactions', 'claim_set', 'claim_profile', 'claim_status')
  loop
    execute format('revoke execute on function %s from anon', f.sig);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on table public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
-- fonctions déclenchées par la base uniquement : personne ne doit pouvoir les appeler
do $$ begin
  revoke all on function public.push_on_follow(), public.push_on_profile(), public.push_on_reaction() from public, authenticated;
exception when undefined_function then null; end $$;
notify pgrst, 'reload schema';
