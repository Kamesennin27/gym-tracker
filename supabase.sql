-- =========================================================
-- Gym Tracker : base de la synchro entre amis (Supabase)
-- À coller dans Supabase → SQL Editor → Run (une seule fois).
-- =========================================================

-- Fiches de progrès (une par téléphone), identifiées par le code ami
create table if not exists public.profiles (
  id          text primary key check (id ~ '^[A-Z0-9]{10}$'),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null check (pg_column_size(data) < 300000),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Droits d'accès explicites (les projets récents ne les donnent plus par défaut)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;

-- Chacun ne peut écrire / lire / effacer que SA fiche…
drop policy if exists "insert own" on public.profiles;
drop policy if exists "update own" on public.profiles;
drop policy if exists "select own" on public.profiles;
drop policy if exists "delete own" on public.profiles;
create policy "insert own" on public.profiles for insert to authenticated with check (owner = auth.uid());
create policy "update own" on public.profiles for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "select own" on public.profiles for select to authenticated using (owner = auth.uid());
create policy "delete own" on public.profiles for delete to authenticated using (owner = auth.uid());

-- …et lire celles de ses amis uniquement si on connaît leur code (pas de listing possible)
create or replace function public.get_profiles(ids text[])
returns table (id text, data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.data, p.updated_at from public.profiles p
  where p.id = any (ids[1:50]);
$$;
revoke all on function public.get_profiles(text[]) from public;
grant execute on function public.get_profiles(text[]) to authenticated;
-- Ajout réciproque : quand quelqu'un t'ajoute, ton app le voit et l'ajoute aussi
create table if not exists public.follows (
  from_code  text not null,
  to_code    text not null,
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_code, to_code)
);
alter table public.follows enable row level security;
grant select, insert, delete on table public.follows to authenticated;

drop policy if exists "insert own follow" on public.follows;
drop policy if exists "delete own follow" on public.follows;
drop policy if exists "select own follow" on public.follows;
-- on ne peut déclarer un ajout qu'au nom de SA propre fiche
create policy "insert own follow" on public.follows for insert to authenticated
  with check (owner = auth.uid() and exists (select 1 from public.profiles p where p.id = from_code and p.owner = auth.uid()));
create policy "delete own follow" on public.follows for delete to authenticated using (owner = auth.uid());
create policy "select own follow" on public.follows for select to authenticated using (owner = auth.uid());

-- « qui m'a ajouté ? » : uniquement pour le propriétaire de la fiche visée
create or replace function public.my_followers()
returns table (from_code text)
language sql stable security definer set search_path = public as $$
  select f.from_code from public.follows f
  join public.profiles p on p.id = f.to_code
  where p.owner = auth.uid()
  limit 100;
$$;
revoke all on function public.my_followers() from public;
grant execute on function public.my_followers() to authenticated;
