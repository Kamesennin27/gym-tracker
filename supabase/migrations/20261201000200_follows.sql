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
