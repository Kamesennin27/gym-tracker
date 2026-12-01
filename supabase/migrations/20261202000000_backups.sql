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
