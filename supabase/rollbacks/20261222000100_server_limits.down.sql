-- Retour arrière de 20261222000100_server_limits.sql
-- Rien n'est perdu sauf l'information « quel compte a créé cette sauvegarde » (colonnes created_by / created_at).
drop trigger if exists lim_profiles on public.profiles;
drop trigger if exists lim_backups on public.backups;
drop trigger if exists lim_follows on public.follows;
drop trigger if exists lim_reactions on public.reactions;
drop function if exists public.lim_profiles();
drop function if exists public.lim_backups();
drop function if exists public.lim_follows();
drop function if exists public.lim_reactions();
alter table public.profiles drop constraint if exists profiles_data_object;
alter table public.backups drop constraint if exists backups_data_object;
drop index if exists public.profiles_owner;
drop index if exists public.backups_created_by;
drop index if exists public.follows_owner;
drop index if exists public.reactions_owner;
alter table public.backups drop column if exists created_by;
alter table public.backups drop column if exists created_at;
notify pgrst, 'reload schema';
