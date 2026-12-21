-- Retour arrière de 20261222000300_anon_hardening.sql : rend à « anon » les droits par défaut de Supabase
-- (exécution des fonctions de lecture, TRUNCATE / REFERENCES / TRIGGER sur les tables). Rien n'est perdu.
do $$
declare f record; t record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('find_profiles', 'get_profiles', 'get_reactions', 'load_backup', 'my_followers',
      'push_on_follow', 'push_on_profile', 'push_on_reaction')
  loop
    execute format('grant execute on function %s to anon', f.sig);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' and tablename in ('profiles', 'follows', 'reactions') loop
    execute format('grant truncate, references, trigger on table public.%I to anon, authenticated', t.tablename);
  end loop;
end $$;
do $$ begin
  grant execute on function public.push_on_follow(), public.push_on_profile(), public.push_on_reaction() to authenticated;
exception when undefined_function then null; end $$;
notify pgrst, 'reload schema';
