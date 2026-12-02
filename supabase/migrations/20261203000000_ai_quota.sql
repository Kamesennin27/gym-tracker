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
grant execute on function public.ai_take_quota(uuid, int) to service_role;   -- seule la fonction « coach » (clé serveur) peut l'appeler
