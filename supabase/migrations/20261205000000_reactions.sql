-- =========================================================
-- Réactions 👊 🔥 💪 👏 sur les séances des amis
-- À coller dans Supabase → SQL Editor → Run (une seule fois).
-- =========================================================
create table if not exists public.reactions (
  target_code text not null check (target_code ~ '^[A-Z0-9]{10}$'),   -- fiche de l'ami qui a fait la séance
  sess_key    text not null check (length(sess_key) between 3 and 90), -- « jour|nom de la séance »
  from_code   text not null check (from_code ~ '^[A-Z0-9]{10}$'),     -- fiche de celui qui réagit
  emoji       text not null check (emoji in ('👊', '🔥', '💪', '👏')),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (target_code, sess_key, from_code, emoji)
);
create index if not exists reactions_target on public.reactions (target_code, created_at desc);
alter table public.reactions enable row level security;
grant select, insert, delete on table public.reactions to authenticated;

drop policy if exists "insert own reaction" on public.reactions;
drop policy if exists "delete own reaction" on public.reactions;
drop policy if exists "select own reaction" on public.reactions;
-- on ne réagit qu'au nom de SA propre fiche
create policy "insert own reaction" on public.reactions for insert to authenticated
  with check (owner = auth.uid() and exists (select 1 from public.profiles p where p.id = from_code and p.owner = auth.uid()));
create policy "delete own reaction" on public.reactions for delete to authenticated using (owner = auth.uid());
create policy "select own reaction" on public.reactions for select to authenticated using (owner = auth.uid());

-- Lecture : seulement pour les fiches dont on connaît le code (comme get_profiles).
-- Le code de celui qui réagit n'est jamais renvoyé : juste son pseudo, son emoji, et « c'est moi ».
create or replace function public.get_reactions(ids text[])
returns table (target_code text, sess_key text, emoji text, from_name text, from_emoji text, mine boolean)
language sql stable security definer set search_path = public as $$
  select r.target_code, r.sess_key, r.emoji,
         coalesce(left(p.data->>'name', 24), '?'), coalesce(left(p.data->>'emoji', 8), '💪'),
         r.owner = auth.uid()
  from public.reactions r
  left join public.profiles p on p.id = r.from_code
  where r.target_code = any (ids[1:51])
    and r.created_at > now() - interval '21 days'
  order by r.created_at desc
  limit 600;
$$;
revoke all on function public.get_reactions(text[]) from public;
grant execute on function public.get_reactions(text[]) to authenticated;
