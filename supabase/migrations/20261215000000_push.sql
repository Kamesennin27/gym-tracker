-- =========================================================
-- Gym Tracker : notifications push (v1.25), sans spam.
-- À coller dans Supabase → SQL Editor → Run (une seule fois ; sans risque si relancé).
-- Va avec la fonction edge « push » (supabase/functions/push/index.ts).
--
-- Principe : les réactions, relances, pactes et ajouts d'amis déposent un événement
-- dans une file. Toutes les minutes, s'il y a quelque chose à faire, la base réveille
-- la fonction « push », qui regroupe tout en UNE notification par personne et applique
-- les garde-fous : 3 notifications max par jour, au moins 45 min entre deux, rien entre
-- 22 h et 8 h, rien si l'app est déjà ouverte, et chaque type se coupe dans les réglages.
-- Les clés de chiffrement (VAPID) sont créées par la fonction elle-même et restent
-- dans la base : aucune clé à copier nulle part.
-- =========================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- ---------- Tables (aucun accès direct depuis l'app : tout passe par les fonctions plus bas) ----------
create table if not exists public.push_keys (
  id   int primary key default 1 check (id = 1),
  pub  text,                -- clé publique VAPID (donnée à l'app)
  priv jsonb,               -- clé privée (JWK), jamais renvoyée à l'app
  tok  text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')   -- mot de passe du réveil
);
insert into public.push_keys (id) values (1) on conflict do nothing;

-- un abonnement = un iPhone (l'adresse d'envoi fournie par Apple)
create table if not exists public.push_subs (
  endpoint   text primary key check (endpoint ~ '^https://' and length(endpoint) < 800),
  p256dh     text not null check (length(p256dh) between 80 and 100),
  auth       text not null check (length(auth) between 16 and 32),
  owner      uuid not null references auth.users(id) on delete cascade,
  prefs      jsonb not null default '{}'::jsonb check (pg_column_size(prefs) < 2000),
  tz         text not null default 'Europe/Paris' check (length(tz) < 60),
  app        text check (app ~ '^https://' and length(app) < 200),   -- page d'accueil à ouvrir au toucher
  seen_at    timestamptz not null default now(),                      -- dernière ouverture de l'app
  fails      int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_owner on public.push_subs (owner);

create table if not exists public.push_events (
  id         bigserial primary key,
  owner      uuid not null references auth.users(id) on delete cascade,   -- destinataire
  kind       text not null check (kind in ('react', 'nudge', 'invite', 'signed', 'friend', 'gym', 'remind', 'pk', 'test')),
  who        text,                                                        -- pseudo de l'ami à l'origine
  info       jsonb not null default '{}'::jsonb,
  dedupe     text unique,                                                 -- pas deux fois la même chose
  created_at timestamptz not null default now(),
  due_at     timestamptz not null default now(),
  done_at    timestamptz,
  status     text                                                         -- sent, inapp, cap, off, stale
);
create index if not exists push_events_due on public.push_events (due_at) where done_at is null;
create index if not exists push_events_owner on public.push_events (owner, done_at);

create table if not exists public.push_sends (
  owner uuid not null references auth.users(id) on delete cascade,
  at    timestamptz not null default now(),
  kinds text[] not null default '{}'
);
create index if not exists push_sends_owner on public.push_sends (owner, at desc);

alter table public.push_keys enable row level security;
alter table public.push_subs enable row level security;
alter table public.push_events enable row level security;
alter table public.push_sends enable row level security;
revoke all on table public.push_keys, public.push_subs, public.push_events, public.push_sends from anon, authenticated;

-- ---------- Côté app (compte connecté) ----------
create or replace function public.push_vapid()
returns text language sql stable security definer set search_path = public as $$
  select pub from public.push_keys where id = 1;
$$;

-- Active (ou réactive) les notifications de cet iPhone. L'adresse d'envoi prouve qu'il s'agit bien de ce téléphone :
-- si elle appartenait à un ancien compte (restauration), elle passe au compte actuel.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_prefs jsonb, p_tz text, p_app text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  insert into public.push_subs as s (endpoint, p256dh, auth, owner, prefs, tz, app, seen_at, fails)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), coalesce(p_prefs, '{}'::jsonb), coalesce(nullif(p_tz, ''), 'Europe/Paris'), p_app, now(), 0)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, owner = excluded.owner,
    prefs = excluded.prefs, tz = excluded.tz, app = excluded.app, seen_at = now(), fails = 0;
  -- 4 iPhone au plus par compte
  delete from public.push_subs where owner = auth.uid() and endpoint in (
    select endpoint from public.push_subs where owner = auth.uid() order by seen_at desc offset 4);
  return true;
end $$;

-- L'app est ouverte : pas de notification pour ce qu'elle affiche déjà, pastille remise à zéro, réglages à jour.
create or replace function public.push_seen(p_endpoint text, p_prefs jsonb default null)
returns boolean language sql security definer set search_path = public as $$
  update public.push_subs set seen_at = now(), prefs = coalesce(p_prefs, prefs)
  where endpoint = p_endpoint and owner = auth.uid()
  returning true;
$$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns boolean language sql security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint and owner = auth.uid() returning true;
$$;

-- Notification d'essai (3 par jour au plus)
create or replace function public.push_test()
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or not exists (select 1 from public.push_subs where owner = auth.uid()) then return false; end if;
  select count(*) into n from public.push_events where owner = auth.uid() and kind = 'test' and created_at > now() - interval '1 day';
  if n >= 3 then return false; end if;
  insert into public.push_events (owner, kind) values (auth.uid(), 'test');
  return true;
end $$;

revoke all on function public.push_vapid(), public.push_subscribe(text, text, text, jsonb, text, text), public.push_seen(text, jsonb),
  public.push_unsubscribe(text), public.push_test() from public, anon;
grant execute on function public.push_vapid(), public.push_subscribe(text, text, text, jsonb, text, text), public.push_seen(text, jsonb),
  public.push_unsubscribe(text), public.push_test() to authenticated;

-- ---------- Ce qui déclenche une notification ----------
create or replace function public.push_enqueue(p_owner uuid, p_kind text, p_who text, p_info jsonb, p_dedupe text, p_delay interval default '0 minutes')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_owner is null or not exists (select 1 from public.push_subs where owner = p_owner) then return; end if;
  insert into public.push_events (owner, kind, who, info, dedupe, due_at)
  values (p_owner, p_kind, left(regexp_replace(coalesce(p_who, '?'), '[[:cntrl:]]', '', 'g'), 24), coalesce(p_info, '{}'::jsonb), p_dedupe, now() + p_delay)
  on conflict (dedupe) do nothing;
end $$;
revoke all on function public.push_enqueue(uuid, text, text, jsonb, text, interval) from public, anon, authenticated;

-- Réaction à ta séance (regroupées pendant 10 min) ou relance du pacte (👊 sur « pacte|… »)
create or replace function public.push_on_reaction()
returns trigger language plpgsql security definer set search_path = public as $$
declare dest uuid; nm text;
begin
  begin
    select owner into dest from public.profiles where id = new.target_code;
    if dest is null or dest = new.owner then return new; end if;
    select data->>'name' into nm from public.profiles where id = new.from_code;
    if new.sess_key like 'pacte|%' then
      perform public.push_enqueue(dest, 'nudge', nm, '{}'::jsonb, 'n|' || new.sess_key || '|' || new.from_code);
    else
      perform public.push_enqueue(dest, 'react', nm, jsonb_build_object('n', left(split_part(new.sess_key, '|', 2), 40), 'e', new.emoji),
        'r|' || new.target_code || '|' || new.sess_key || '|' || new.from_code, interval '10 minutes');
    end if;
  exception when others then null;   -- une notification ratée ne doit jamais bloquer une réaction
  end;
  return new;
end $$;
drop trigger if exists push_on_reaction on public.reactions;
create trigger push_on_reaction after insert on public.reactions for each row execute function public.push_on_reaction();

-- Quelqu'un t'ajoute en ami (pas quand c'est ton app qui lui rend son ajout)
create or replace function public.push_on_follow()
returns trigger language plpgsql security definer set search_path = public as $$
declare dest uuid; nm text; pid text;
begin
  begin
    select owner into dest from public.profiles where id = new.to_code;
    if dest is null or dest = new.owner then return new; end if;
    if exists (select 1 from public.follows f join public.profiles p on p.id = f.from_code
               where p.owner = dest and f.to_code = new.from_code) then return new; end if;
    select data->>'name', data->>'id' into nm, pid from public.profiles where id = new.from_code;
    perform public.push_enqueue(dest, 'friend', nm, '{}'::jsonb, 'f|' || dest || '|' || coalesce(pid, new.from_code), interval '1 minute');
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists push_on_follow on public.follows;
create trigger push_on_follow after insert on public.follows for each row execute function public.push_on_follow();

-- Fiche mise à jour : proposition de pacte, pacte signé, ami qui commence une séance (sur demande)
create or replace function public.push_dest_pid(p_pid text)
returns uuid language sql stable security definer set search_path = public as $$
  select owner from public.profiles where data->>'id' = p_pid and length(p_pid) >= 8 order by updated_at desc limit 1;
$$;
revoke all on function public.push_dest_pid(text) from public, anon, authenticated;

create or replace function public.push_on_profile()
returns trigger language plpgsql security definer set search_path = public as $$
declare x jsonb; me text; nm text; dest uuid; r record; d text;
begin
  begin
    me := new.data->>'id'; nm := new.data->>'name';
    if jsonb_typeof(new.data->'pa') = 'array' then
      for x in select * from jsonb_array_elements(new.data->'pa') loop
        continue when x->>'st' is distinct from 'ok' or coalesce(x->>'w', '') = '';
        -- déjà vu signé dans l'ancienne version de la fiche : rien de neuf
        continue when tg_op = 'UPDATE' and jsonb_typeof(old.data->'pa') = 'array' and exists (
          select 1 from jsonb_array_elements(old.data->'pa') y where y->>'id' = x->>'id' and y->>'st' = 'ok');
        dest := public.push_dest_pid(x->>'w');
        continue when dest is null or dest = new.owner;
        if x->>'by' = me then
          perform public.push_enqueue(dest, 'invite', nm, jsonb_build_object('wk', x->'wk', 'n', x->'n'), 'pi|' || (x->>'id'), interval '1 minute');
        elsif x ? 'from' and x->>'by' = x->>'w' then
          perform public.push_enqueue(dest, 'signed', nm, jsonb_build_object('wk', x->'wk'), 'ps|' || (x->>'id'), interval '1 minute');
        end if;
      end loop;
    end if;
    -- ami qui commence une séance : seulement pour ceux qui l'ont demandé, une fois par jour au plus
    if jsonb_typeof(new.data->'lv') = 'object' and (tg_op = 'INSERT' or (old.data->'lv'->>'t') is distinct from (new.data->'lv'->>'t'))
       and (new.data->'lv'->>'at')::bigint > (extract(epoch from now()) * 1000)::bigint - 600000 then
      d := to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD');
      for r in select distinct s.owner from public.follows f
                 join public.profiles p on p.id = f.from_code
                 join public.push_subs s on s.owner = p.owner
               where f.to_code = new.id and s.owner <> new.owner and s.prefs->>'g' = '1' loop
        perform public.push_enqueue(r.owner, 'gym', nm, jsonb_build_object('n', left(new.data->'lv'->>'n', 40)), 'g|' || r.owner || '|' || d);
      end loop;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists push_on_profile on public.profiles;
create trigger push_on_profile after insert or update of data on public.profiles for each row execute function public.push_on_profile();

-- ---------- Côté fonction « push » (clé serveur + mot de passe du réveil) ----------
-- Tout ce qu'il faut pour décider : événements dus, abonnements, envois récents, et de quoi faire les rappels.
create or replace function public.push_work(p_tok text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k record; ev jsonb; owners uuid[]; res jsonb;
begin
  select * into k from public.push_keys where id = 1;
  if p_tok is null or k.tok is distinct from p_tok then return null; end if;
  -- trop vieux pour être encore utile
  update public.push_events set done_at = now(), status = 'stale' where done_at is null and created_at < now() - interval '36 hours';
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'owner', e.owner, 'kind', e.kind, 'who', e.who, 'info', e.info, 'at', e.created_at) order by e.id), '[]'::jsonb)
    into ev from (select * from public.push_events where done_at is null and due_at <= now() order by id limit 500) e;
  -- destinataires des événements + ceux qui ont des rappels (séance prévue, pacte)
  select array_agg(distinct o) into owners from (
    select (x->>'owner')::uuid o from jsonb_array_elements(ev) x
    union select owner from public.push_subs where prefs->>'s' = '1' or jsonb_typeof(prefs->'pk') = 'object') t;
  select coalesce(jsonb_agg(jsonb_build_object(
      'owner', o.owner,
      'subs', (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'prefs', s.prefs, 'tz', s.tz, 'app', s.app, 'seen', s.seen_at) order by s.seen_at desc)
               from public.push_subs s where s.owner = o.owner),
      'sends', (select coalesce(jsonb_agg(jsonb_build_object('at', d.at, 'kinds', d.kinds) order by d.at desc), '[]'::jsonb)
                from public.push_sends d where d.owner = o.owner and d.at > now() - interval '26 hours'),
      'unseen', (select count(*) from public.push_events e where e.owner = o.owner and e.status = 'sent' and e.kind not in ('remind', 'pk', 'test')
                 and e.done_at > (select max(seen_at) from public.push_subs s where s.owner = o.owner)),
      'prof', (select jsonb_build_object(
                 's', (select coalesce(jsonb_agg(x->0), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(p.data->'s') = 'array' then p.data->'s' else '[]'::jsonb end) x
                       where jsonb_typeof(x->0) = 'number' and (x->>0)::int > (current_date - date '1970-01-01') - 21),
                 'nx', case when jsonb_typeof(p.data->'nx') = 'array' then p.data->'nx' else '[]'::jsonb end,
                 'lv', p.data->'lv'->'at')
               from public.profiles p where p.owner = o.owner order by p.updated_at desc limit 1)
    )), '[]'::jsonb) into res
  from (select unnest(owners) owner) o
  where exists (select 1 from public.push_subs s where s.owner = o.owner);
  return jsonb_build_object('keys', case when k.pub is null then null else jsonb_build_object('pub', k.pub, 'priv', k.priv) end,
                            'events', ev, 'owners', res);
end $$;

-- Premier passage : la fonction a créé les clés, on les garde (sans jamais écraser celles qui existent)
create or replace function public.push_set_keys(p_tok text, p_pub text, p_priv jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k record;
begin
  update public.push_keys set pub = p_pub, priv = p_priv where id = 1 and tok = p_tok and pub is null;
  select * into k from public.push_keys where id = 1;
  if k.tok is distinct from p_tok then return null; end if;
  return jsonb_build_object('pub', k.pub, 'priv', k.priv);
end $$;

-- Compte rendu de la fonction : événements traités ou repoussés, envois, abonnements morts, rappels envoyés
create or replace function public.push_done(p_tok text, p jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare x jsonb; n int := 0;
begin
  if p_tok is null or (select tok from public.push_keys where id = 1) is distinct from p_tok then return -1; end if;
  for x in select * from jsonb_array_elements(coalesce(p->'events', '[]'::jsonb)) loop
    if x->>'st' = 'defer' then
      update public.push_events set due_at = (x->>'due')::timestamptz where id = (x->>'id')::bigint and done_at is null;
    else
      update public.push_events set done_at = now(), status = x->>'st' where id = (x->>'id')::bigint and done_at is null;
    end if;
    n := n + 1;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p->'add', '[]'::jsonb)) loop
    insert into public.push_events (owner, kind, who, info, dedupe, done_at, status)
    values ((x->>'owner')::uuid, x->>'kind', x->>'who', coalesce(x->'info', '{}'::jsonb), x->>'dedupe', now(), x->>'st')
    on conflict (dedupe) do nothing;
  end loop;
  insert into public.push_sends (owner, kinds)
    select (s.v->>'owner')::uuid, array(select jsonb_array_elements_text(s.v->'kinds')) from jsonb_array_elements(coalesce(p->'sends', '[]'::jsonb)) as s(v);
  delete from public.push_subs where endpoint in (select jsonb_array_elements_text(coalesce(p->'gone', '[]'::jsonb)));
  update public.push_subs set fails = fails + 1 where endpoint in (select jsonb_array_elements_text(coalesce(p->'fail', '[]'::jsonb)));
  delete from public.push_subs where fails >= 10;
  update public.push_subs set fails = 0 where fails > 0 and endpoint in (select jsonb_array_elements_text(coalesce(p->'ok', '[]'::jsonb)));
  -- ménage
  delete from public.push_events where created_at < now() - interval '10 days';
  delete from public.push_sends where at < now() - interval '10 days';
  return n;
end $$;
revoke all on function public.push_work(text), public.push_set_keys(text, text, jsonb), public.push_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.push_work(text), public.push_set_keys(text, text, jsonb), public.push_done(text, jsonb) to service_role;

-- ---------- Le réveil : chaque minute, mais la fonction n'est appelée que s'il y a quelque chose à faire ----------
create or replace function public.push_kick()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare k record;
begin
  select * into k from public.push_keys where id = 1;
  if k.pub is not null
     and not exists (select 1 from public.push_events where done_at is null and due_at <= now())
     and extract(minute from now())::int <> 3                     -- tour des rappels : une fois par heure, à h03
  then return; end if;
  perform net.http_post(
    url := 'https://gznncepdxkpuetujzynx.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-tok', k.tok),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000);
end $$;
revoke all on function public.push_kick() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'gym-push') then perform cron.unschedule('gym-push'); end if;
end $$;
select cron.schedule('gym-push', '* * * * *', 'select public.push_kick()');

-- l'app voit tout de suite les nouvelles fonctions
notify pgrst, 'reload schema';
