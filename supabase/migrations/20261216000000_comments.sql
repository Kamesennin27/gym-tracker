-- =========================================================
-- Gym Tracker : commentaires sur les séances, avec réponses (v1.26).
-- À coller dans Supabase → SQL Editor → Run (une seule fois ; sans risque si relancé).
--
-- Comme les réactions : un commentaire vise une séance (fiche de l'auteur + « jour|nom »).
-- Seuls ceux qui connaissent le code de la fiche (son auteur et ses amis) lisent la discussion.
-- Tout passe par des fonctions : texte nettoyé (280 caractères), réponses sur un seul niveau,
-- limite anti-abus, et l'auteur d'une séance peut retirer un commentaire chez lui.
-- Notifications : l'auteur de la séance, et la personne à qui l'on répond (mêmes garde-fous anti-spam).
-- =========================================================

create table if not exists public.comments (
  id          bigint generated always as identity primary key,
  target_code text not null check (target_code ~ '^[A-Z0-9]{10}$'),    -- fiche de celui qui a fait la séance
  sess_key    text not null check (length(sess_key) between 3 and 90),  -- « jour|nom de la séance »
  from_code   text not null check (from_code ~ '^[A-Z0-9]{10}$'),      -- fiche de celui qui écrit
  body        text not null check (length(body) between 1 and 280),
  reply_to    bigint references public.comments (id) on delete cascade, -- fil : le premier commentaire
  to_code     text,                                                     -- à qui l'on répond (fiche)
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.comments add column if not exists to_code text;
create index if not exists comments_target on public.comments (target_code, created_at desc);
create index if not exists comments_owner on public.comments (owner, created_at desc);
alter table public.comments enable row level security;
-- aucun accès direct : tout passe par les fonctions ci-dessous
revoke all on table public.comments from anon, authenticated;

-- Écrire (ou répondre). Renvoie { id, at }.
create or replace function public.add_comment(p_target text, p_key text, p_from text, p_body text, p_reply bigint default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b text; par record; r bigint; tc text; nid bigint; nat timestamptz;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if not exists (select 1 from public.profiles where id = p_from and owner = auth.uid()) then raise exception 'fiche inconnue'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'séance introuvable'; end if;
  if p_key is null or p_key like 'pacte|%' or length(p_key) not between 3 and 90 then raise exception 'séance invalide'; end if;
  -- texte : sans caractères de contrôle (sauf retours à la ligne), 3 lignes vides au plus, 280 caractères
  b := regexp_replace(regexp_replace(coalesce(p_body, ''), '[\x01-\x09\x0B-\x1F\x7F]', '', 'g'), '\n{3,}', E'\n\n', 'g');
  b := btrim(left(btrim(b, E' \n'), 280), E' \n');
  if b = '' then raise exception 'commentaire vide'; end if;
  if p_reply is not null then
    select id, reply_to, target_code, sess_key, from_code into par from public.comments where id = p_reply;
    if par.id is null or par.target_code <> p_target or par.sess_key <> p_key then raise exception 'commentaire introuvable'; end if;
    r := coalesce(par.reply_to, par.id);   -- un seul niveau de réponses
    tc := par.from_code;                    -- mais on sait à qui l'on répond
  end if;
  if (select count(*) from public.comments where owner = auth.uid() and created_at > now() - interval '10 minutes') >= 20
     or (select count(*) from public.comments where owner = auth.uid() and created_at > now() - interval '1 day') >= 150 then
    raise exception 'trop de commentaires, réessaie plus tard';
  end if;
  insert into public.comments (target_code, sess_key, from_code, body, reply_to, to_code)
  values (p_target, p_key, p_from, b, r, tc) returning id, created_at into nid, nat;
  return jsonb_build_object('id', nid, 'at', nat, 'r', r, 'to', tc, 'b', b);
end $$;

-- Lire les discussions des fiches qu'on connaît (la sienne et celles de ses amis), 30 derniers jours.
drop function if exists public.get_comments(text[]);
create function public.get_comments(ids text[])
returns table (id bigint, target_code text, sess_key text, body text, reply_to bigint, to_code text, created_at timestamptz,
               from_code text, from_name text, from_emoji text, from_av text, from_fr text, mine boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.target_code, c.sess_key, c.body, c.reply_to, c.to_code, c.created_at,
         c.from_code, coalesce(left(p.data->>'name', 24), '?'), coalesce(left(p.data->>'emoji', 8), '💪'),
         left(p.data->>'av', 40), left(p.data->>'fr', 40), c.owner = auth.uid()
  from public.comments c
  left join public.profiles p on p.id = c.from_code
  where c.target_code = any (ids[1:51])
    and c.created_at > now() - interval '30 days'
  order by c.id
  limit 1500;
$$;

-- Retirer : son propre commentaire, ou n'importe lequel sur SA séance (les réponses partent avec).
create or replace function public.delete_comment(p_id bigint)
returns boolean language sql security definer set search_path = public as $$
  delete from public.comments c
  where c.id = p_id
    and (c.owner = auth.uid() or exists (select 1 from public.profiles p where p.id = c.target_code and p.owner = auth.uid()))
  returning true;
$$;

revoke all on function public.add_comment(text, text, text, text, bigint), public.get_comments(text[]), public.delete_comment(bigint) from public, anon;
grant execute on function public.add_comment(text, text, text, text, bigint), public.get_comments(text[]), public.delete_comment(bigint) to authenticated;

-- ---------- Notifications (si les notifications push sont installées) ----------
do $$ begin
  if to_regclass('public.push_events') is not null then
    alter table public.push_events drop constraint if exists push_events_kind_check;
    alter table public.push_events add constraint push_events_kind_check
      check (kind in ('react', 'nudge', 'invite', 'signed', 'friend', 'gym', 'remind', 'pk', 'test', 'comment'));
  end if;
end $$;

-- Nouveau commentaire : prévient l'auteur de la séance, et celui à qui l'on répond.
create or replace function public.push_on_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare dest uuid; par uuid; nm text; info jsonb;
begin
  begin
    select data->>'name' into nm from public.profiles where id = new.from_code;
    info := jsonb_build_object('n', left(split_part(new.sess_key, '|', 2), 40), 't', left(new.body, 120), 'id', new.id);
    if new.to_code is not null then
      select owner into par from public.profiles where id = new.to_code;
      if par is not null and par <> new.owner then
        perform public.push_enqueue(par, 'comment', nm, info || '{"r": 1}'::jsonb, 'c|' || new.id || '|' || par);
      end if;
    end if;
    select owner into dest from public.profiles where id = new.target_code;
    if dest is not null and dest <> new.owner and dest is distinct from par then
      perform public.push_enqueue(dest, 'comment', nm, info, 'c|' || new.id || '|' || dest);
    end if;
  exception when others then null;   -- une notification ratée ne doit jamais bloquer un commentaire
  end;
  return new;
end $$;
revoke all on function public.push_on_comment() from public, anon, authenticated;
drop trigger if exists push_on_comment on public.comments;
create trigger push_on_comment after insert on public.comments for each row execute function public.push_on_comment();

-- l'app voit tout de suite les nouvelles fonctions
notify pgrst, 'reload schema';
