-- Retour arrière de 20261221000000_backups_versioning.sql
-- ⚠️ Supprime les versions « précédente » et « conflit » gardées par le serveur (la version courante reste).
-- Les apps 1.27+ repassent automatiquement à l'ancienne méthode (save_backup / load_backup) si backup_save n'existe plus.

drop function if exists public.backup_save(text, jsonb, bigint, text, text, boolean);
drop function if exists public.backup_load(text, text);
drop function if exists public.backup_summary(jsonb);

create or replace function public.save_backup(key_hash text, payload jsonb)
returns timestamptz
language sql security definer set search_path = public as $$
  insert into public.backups (id, data, updated_at) values (key_hash, payload, now())
  on conflict (id) do update set data = excluded.data, updated_at = now()
  returning updated_at;
$$;
revoke all on function public.save_backup(text, jsonb) from public;
grant execute on function public.save_backup(text, jsonb) to authenticated;

alter table public.backups drop constraint if exists backups_prev_size;
alter table public.backups drop constraint if exists backups_conflict_size;
alter table public.backups
  drop column if exists rev, drop column if exists device, drop column if exists hash,
  drop column if exists prev_data, drop column if exists prev_rev, drop column if exists prev_at, drop column if exists prev_device,
  drop column if exists conflict_data, drop column if exists conflict_at, drop column if exists conflict_device, drop column if exists conflict_base;

notify pgrst, 'reload schema';
