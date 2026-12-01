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
