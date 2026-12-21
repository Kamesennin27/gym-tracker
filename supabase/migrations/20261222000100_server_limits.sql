-- Limites serveur explicites (v1.28) : contre les abus, bien au-dessus d'un usage normal.
-- Rien n'est effacé, aucune donnée existante n'est modifiée : les nouvelles règles ne s'appliquent qu'aux
-- nouvelles écritures (contraintes « not valid »). Les anciennes versions de l'app ne sont pas concernées
-- tant qu'elles restent sous ces plafonds ; au-delà, elles reçoivent un message en français.
-- Déjà en place et inchangé : fiche ≤ 300 Ko, sauvegarde ≤ 5 Mo (taille réelle, non compressée),
-- commentaires ≤ 280 caractères et 20 / 10 min, 150 / jour ; 4 abonnements aux notifications par compte.
-- Retour arrière : supabase/rollbacks/20261222000100_server_limits.down.sql

/* ---------- Fiches ami (profiles) : 20 par compte ----------
   Normal : 1 par téléphone (+1 à chaque changement de code). */
create index if not exists profiles_owner on public.profiles (owner);
create or replace function public.lim_profiles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = new.id) then return new; end if;   -- mise à jour (upsert) : jamais limitée
  if (select count(*) from public.profiles where owner = new.owner) >= 20 then
    raise exception 'trop de fiches pour ce compte (20 au plus)';
  end if;
  return new;
end $$;
drop trigger if exists lim_profiles on public.profiles;
create trigger lim_profiles before insert on public.profiles for each row execute function public.lim_profiles();
alter table public.profiles drop constraint if exists profiles_data_object;
alter table public.profiles add constraint profiles_data_object check (jsonb_typeof(data) = 'object') not valid;

/* ---------- Sauvegardes cloud : nouvelles clés limitées par compte ----------
   Normal : 1 clé par personne (re-création rare). On note quel compte a créé la clé ; les écritures sur une clé
   existante (restauration sur un nouveau téléphone) ne sont jamais limitées. */
alter table public.backups add column if not exists created_by uuid;
alter table public.backups add column if not exists created_at timestamptz;
alter table public.backups alter column created_at set default now();
create index if not exists backups_created_by on public.backups (created_by, created_at);
create or replace function public.lim_backups() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return new; end if;   -- administration (SQL Editor) : pas de limite
  if exists (select 1 from public.backups where id = new.id) then return new; end if;   -- clé existante (upsert) : jamais limitée
  new.created_by := me;
  if (select count(*) from public.backups where created_by = me and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.backups where created_by = me) >= 20 then
    raise exception 'trop de nouvelles sauvegardes pour ce compte, réessaie demain';
  end if;
  return new;
end $$;
drop trigger if exists lim_backups on public.backups;
create trigger lim_backups before insert on public.backups for each row execute function public.lim_backups();
alter table public.backups drop constraint if exists backups_data_object;
alter table public.backups add constraint backups_data_object check (jsonb_typeof(data) = 'object' and coalesce(jsonb_typeof(data->'state'), '') = 'object') not valid;

/* ---------- Ajouts d'amis (follows) : 100 par jour, 1000 au total par compte ----------
   Chaque ajout peut envoyer une notification : la limite évite le spam. */
create index if not exists follows_owner on public.follows (owner, created_at);
create or replace function public.lim_follows() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.follows where from_code = new.from_code and to_code = new.to_code) then return new; end if;   -- doublon : ignoré plus loin
  if (select count(*) from public.follows where owner = new.owner and created_at > now() - interval '1 day') >= 100
     or (select count(*) from public.follows where owner = new.owner) >= 1000 then
    raise exception 'trop d''ajouts d''amis aujourd''hui, réessaie demain';
  end if;
  return new;
end $$;
drop trigger if exists lim_follows on public.follows;
create trigger lim_follows before insert on public.follows for each row execute function public.lim_follows();

/* ---------- Réactions : 300 par jour par compte ---------- */
create index if not exists reactions_owner on public.reactions (owner, created_at);
create or replace function public.lim_reactions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reactions where target_code = new.target_code and sess_key = new.sess_key
             and from_code = new.from_code and emoji = new.emoji) then return new; end if;
  if (select count(*) from public.reactions where owner = new.owner and created_at > now() - interval '1 day') >= 300 then
    raise exception 'trop de réactions aujourd''hui, réessaie demain';
  end if;
  return new;
end $$;
drop trigger if exists lim_reactions on public.reactions;
create trigger lim_reactions before insert on public.reactions for each row execute function public.lim_reactions();

revoke all on function public.lim_profiles(), public.lim_backups(), public.lim_follows(), public.lim_reactions() from public, anon, authenticated;
notify pgrst, 'reload schema';
