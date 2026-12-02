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
-- Sauvegarde cloud : une copie complète des données de chacun, accessible uniquement avec sa clé de récupération
create table if not exists public.backups (
  id          text primary key check (id ~ '^[0-9a-f]{64}$'),   -- empreinte SHA-256 de la clé (la clé elle-même n'est jamais stockée)
  data        jsonb not null check (pg_column_size(data) < 5000000),
  updated_at  timestamptz not null default now()
);
alter table public.backups enable row level security;   -- aucune règle : accès direct interdit, seulement via les 2 fonctions
revoke all on table public.backups from anon, authenticated;

create or replace function public.save_backup(key_hash text, payload jsonb)
returns timestamptz
language sql security definer set search_path = public as $$
  insert into public.backups (id, data, updated_at) values (key_hash, payload, now())
  on conflict (id) do update set data = excluded.data, updated_at = now()
  returning updated_at;
$$;

create or replace function public.load_backup(key_hash text)
returns table (data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.data, b.updated_at from public.backups b where b.id = key_hash;
$$;

revoke all on function public.save_backup(text, jsonb) from public;
revoke all on function public.load_backup(text) from public;
grant execute on function public.save_backup(text, jsonb) to authenticated;
grant execute on function public.load_backup(text) to authenticated;
-- Coach IA : compteur de questions par utilisateur et par jour
create table if not exists public.ai_usage (
  uid   uuid not null,
  day   date not null default (now() at time zone 'Europe/Paris')::date,
  count int  not null default 0,
  primary key (uid, day)
);
alter table public.ai_usage enable row level security;   -- aucun accès direct depuis l'app
revoke all on table public.ai_usage from anon, authenticated;

-- Consomme une question ; renvoie le nombre restant, ou -1 si la limite est atteinte
create or replace function public.ai_take_quota(uid uuid, max_per_day int)
returns int
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare n int;
begin
  insert into public.ai_usage as u (uid, day, count) values (ai_take_quota.uid, (now() at time zone 'Europe/Paris')::date, 1)
  on conflict (uid, day) do update set count = u.count + 1
  returning u.count into n;
  if n > max_per_day then return -1; end if;
  return max_per_day - n;
end $$;
revoke all on function public.ai_take_quota(uuid, int) from public, anon, authenticated;
grant execute on function public.ai_take_quota(uuid, int) to service_role;
