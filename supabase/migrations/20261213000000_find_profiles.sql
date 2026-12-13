-- =========================================================
-- Amis reliés automatiquement, quelle que soit la façon dont on les a ajoutés
-- (message « Envoyer mes progrès », code ami, ou nouveau code après une restauration).
-- À coller dans Supabase → SQL Editor → Run (une seule fois).
-- =========================================================
-- On retrouve la fiche synchronisée d'un ami grâce à l'identifiant de profil que l'app connaît
-- déjà (il est dans le message ou la fiche reçus). Sans cet identifiant, rien n'est listable.
create index if not exists profiles_pid on public.profiles ((data->>'id'));

create or replace function public.find_profiles(pids text[])
returns table (id text, data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (p.data->>'id') p.id, p.data, p.updated_at
  from public.profiles p
  where p.data->>'id' = any (pids[1:50])
    and length(p.data->>'id') >= 8
  order by p.data->>'id', p.updated_at desc;
$$;
revoke all on function public.find_profiles(text[]) from public;
grant execute on function public.find_profiles(text[]) to authenticated;
