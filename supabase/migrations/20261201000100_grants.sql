-- Droits d'accès explicites sur la table de synchro
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant execute on function public.get_profiles(text[]) to authenticated;
