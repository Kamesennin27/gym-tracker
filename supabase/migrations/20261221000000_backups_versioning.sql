-- Sauvegardes cloud versionnées (Gym Tracker 1.27)
-- Chaque sauvegarde a un numéro de révision. Un téléphone n'écrit que s'il part de la dernière révision connue :
-- sinon (autre téléphone passé entre-temps), RIEN n'est écrasé : sa version est mise de côté (« conflit »)
-- et l'app demande laquelle garder. La version remplacée par chaque écriture est aussi gardée (« précédente »).
-- Écriture atomique : verrou par clé + lecture/écriture dans la même transaction.
-- Retour arrière : supabase/rollbacks/20261221000000_backups_versioning.down.sql
-- Compatible avec les anciennes versions de l'app (save_backup / load_backup inchangées côté appel).

alter table public.backups
  add column if not exists rev             bigint not null default 1,
  add column if not exists device          text,
  add column if not exists hash            text,
  add column if not exists prev_data       jsonb,
  add column if not exists prev_rev        bigint,
  add column if not exists prev_at         timestamptz,
  add column if not exists prev_device     text,
  add column if not exists conflict_data   jsonb,
  add column if not exists conflict_at     timestamptz,
  add column if not exists conflict_device text,
  add column if not exists conflict_base   bigint;

do $$ begin
  alter table public.backups add constraint backups_prev_size check (prev_data is null or pg_column_size(prev_data) < 5000000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.backups add constraint backups_conflict_size check (conflict_data is null or pg_column_size(conflict_data) < 5000000);
exception when duplicate_object then null; end $$;

-- Résumé d'une version (pour choisir sans tout télécharger)
create or replace function public.backup_summary(d jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case when d is null then null else jsonb_build_object(
    'sessions', coalesce(jsonb_array_length(case jsonb_typeof(d->'state'->'sessions') when 'array' then d->'state'->'sessions' end), 0),
    'programs', coalesce(jsonb_array_length(case jsonb_typeof(d->'state'->'programs') when 'array' then d->'state'->'programs' end), 0),
    'weights',  coalesce(jsonb_array_length(case jsonb_typeof(d->'state'->'weights')  when 'array' then d->'state'->'weights'  end), 0),
    'app', d->>'app') end;
$$;

/* Écriture versionnée.
   base_rev : révision sur laquelle ce téléphone s'appuie (null = app qui ne la connaît pas encore).
   p_hash   : empreinte du contenu, pour qu'un renvoi identique (nouvelle tentative réseau) soit sans effet.
   force    : l'utilisateur a choisi de garder la version de ce téléphone (l'ancienne reste en « précédente »).
   Réponse  : {status: 'ok'|'conflict', rev, at, device, same?} */
create or replace function public.backup_save(key_hash text, payload jsonb, base_rev bigint, device text, p_hash text, force boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare b public.backups; nrev bigint;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if key_hash is null or key_hash !~ '^[0-9a-f]{64}$' then raise exception 'clé invalide'; end if;
  if device is null or length(device) not between 6 and 64 then raise exception 'appareil invalide'; end if;
  if payload is null or jsonb_typeof(payload) <> 'object' then raise exception 'sauvegarde invalide'; end if;
  if p_hash is not null and length(p_hash) > 128 then raise exception 'empreinte invalide'; end if;

  perform pg_advisory_xact_lock(hashtextextended('backup:' || key_hash, 0));   -- une écriture à la fois par clé
  select * into b from public.backups where id = key_hash for update;

  if not found then
    insert into public.backups (id, data, updated_at, rev, device, hash) values (key_hash, payload, now(), 1, device, p_hash);
    return jsonb_build_object('status', 'ok', 'rev', 1, 'at', now(), 'device', device);
  end if;

  -- renvoi du même contenu (réponse perdue, nouvelle tentative) : déjà enregistré, rien à faire
  if p_hash is not null and b.hash = p_hash and b.device = device then
    return jsonb_build_object('status', 'ok', 'rev', b.rev, 'at', b.updated_at, 'device', b.device, 'same', true);
  end if;

  if force or base_rev = b.rev or (base_rev is null and (b.device is null or b.device = device)) then
    nrev := b.rev + 1;
    update public.backups set
      prev_data = b.data, prev_rev = b.rev, prev_at = b.updated_at, prev_device = b.device,
      data = payload, rev = nrev, updated_at = now(), device = backup_save.device, hash = p_hash,
      conflict_data   = case when force or b.conflict_device = backup_save.device then null else b.conflict_data end,
      conflict_at     = case when force or b.conflict_device = backup_save.device then null else b.conflict_at end,
      conflict_device = case when force or b.conflict_device = backup_save.device then null else b.conflict_device end,
      conflict_base   = case when force or b.conflict_device = backup_save.device then null else b.conflict_base end
    where id = key_hash;
    return jsonb_build_object('status', 'ok', 'rev', nrev, 'at', now(), 'device', device);
  end if;

  -- conflit : la version du cloud est plus récente que celle d'où part ce téléphone.
  -- On ne l'écrase pas ; la version de ce téléphone est gardée à part pour pouvoir la choisir.
  update public.backups set conflict_data = payload, conflict_at = now(), conflict_device = backup_save.device, conflict_base = base_rev
  where id = key_hash;
  return jsonb_build_object('status', 'conflict', 'rev', b.rev, 'at', b.updated_at, 'device', b.device);
end $$;

/* Lecture : slot 'cur' (dernière), 'prev' (celle qu'elle a remplacée) ou 'conflict' (mise de côté).
   Réponse : {slot, data, rev, at, device, versions: [{slot, rev, at, device, n}]} ; null si aucune sauvegarde. */
create or replace function public.backup_load(key_hash text, slot text default 'cur')
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b public.backups; d jsonb; vs jsonb;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if slot not in ('cur', 'prev', 'conflict') then raise exception 'version inconnue'; end if;
  select * into b from public.backups where id = key_hash;
  if not found then return null; end if;
  vs := jsonb_build_array(jsonb_build_object('slot', 'cur', 'rev', b.rev, 'at', b.updated_at, 'device', b.device, 'n', public.backup_summary(b.data)));
  if b.prev_data is not null then
    vs := vs || jsonb_build_object('slot', 'prev', 'rev', b.prev_rev, 'at', b.prev_at, 'device', b.prev_device, 'n', public.backup_summary(b.prev_data));
  end if;
  if b.conflict_data is not null then
    vs := vs || jsonb_build_object('slot', 'conflict', 'rev', null, 'at', b.conflict_at, 'device', b.conflict_device, 'base', b.conflict_base, 'n', public.backup_summary(b.conflict_data));
  end if;
  d := case slot when 'cur' then b.data when 'prev' then b.prev_data else b.conflict_data end;
  return jsonb_build_object('slot', slot, 'data', d, 'rev', b.rev, 'at', b.updated_at, 'device', b.device, 'versions', vs);
end $$;

-- Ancienne app (avant mise à jour) : elle écrit toujours, mais la version remplacée est gardée
-- et la révision avance, ce qui permet aux téléphones à jour de détecter le changement.
create or replace function public.save_backup(key_hash text, payload jsonb)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare b public.backups;
begin
  perform pg_advisory_xact_lock(hashtextextended('backup:' || key_hash, 0));
  select * into b from public.backups where id = key_hash for update;
  if not found then
    insert into public.backups (id, data, updated_at, rev, device) values (key_hash, payload, now(), 1, 'ancienne-app');
  else
    update public.backups set prev_data = b.data, prev_rev = b.rev, prev_at = b.updated_at, prev_device = b.device,
      data = payload, rev = b.rev + 1, updated_at = now(), device = 'ancienne-app', hash = null
    where id = key_hash;
  end if;
  return now();
end $$;

revoke all on function public.backup_summary(jsonb) from public, anon, authenticated;
revoke all on function public.backup_save(text, jsonb, bigint, text, text, boolean) from public, anon;
revoke all on function public.backup_load(text, text) from public, anon;
revoke all on function public.save_backup(text, jsonb) from public, anon;
grant execute on function public.backup_save(text, jsonb, bigint, text, text, boolean) to authenticated;
grant execute on function public.backup_load(text, text) to authenticated;
grant execute on function public.save_backup(text, jsonb) to authenticated;

-- l'app voit tout de suite les nouvelles fonctions
notify pgrst, 'reload schema';
