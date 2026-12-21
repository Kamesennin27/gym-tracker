-- Transfert d'identité sociale (v1.28) : garder son code ami, ses commentaires, réactions et ajouts d'amis
-- en changeant de téléphone ou après la perte de la connexion.
--
-- Principe
--  * Chaque téléphone crée un SECRET de transfert (256 bits aléatoires) gardé dans ses données et dans sa
--    sauvegarde cloud (jamais dans l'export). Le serveur ne garde que son empreinte SHA-256.
--  * Sur un nouveau téléphone, l'utilisateur DEMANDE explicitement la récupération : l'app présente le secret,
--    le serveur vérifie l'empreinte et rattache au nouveau compte la fiche et ce qui a été publié sous ce code.
--  * Rien n'est jamais effacé : l'ancien compte reste intact (il perd seulement la main sur ce code).
--    Si quoi que ce soit échoue, la transaction entière est annulée : aucun changement.
--  * Protection : 5 tentatives par heure et par compte ; 10 échecs par heure sur un code le bloquent 1 h ;
--    après un transfert, 7 jours pendant lesquels seul l'ancien propriétaire peut reprendre son code
--    (« ce n'était pas moi ») et le nouveau ne peut pas changer le secret. Après une reprise, le code est
--    verrouillé 7 jours au profit de celui qui l'a repris, qui peut aussitôt renouveler le secret.
--  * Renouvellement / révocation : le propriétaire remplace l'empreinte ; les anciennes copies du secret
--    (vieilles sauvegardes) ne servent plus à rien.
--  * Anciennes versions de l'app : rien ne change pour elles (nouvelles tables et fonctions seulement).
-- Retour arrière : supabase/rollbacks/20261222000200_identity_transfer.down.sql

create table if not exists public.profile_claims (
  code         text primary key references public.profiles(id) on delete cascade,
  hash         text not null check (hash ~ '^[0-9a-f]{64}$'),   -- SHA-256 de « gt-claim:<secret> »
  updated_at   timestamptz not null default now(),
  locked_until timestamptz,                                       -- après une reprise : verrou
  lock_owner   uuid
);
create table if not exists public.identity_transfers (           -- journal (audit, reprise, retour arrière manuel)
  id       bigint generated always as identity primary key,
  code     text not null,
  from_uid uuid not null,
  to_uid   uuid not null,
  kind     text not null check (kind in ('claim', 'revert')),
  moved    jsonb not null default '{}'::jsonb,                  -- nombre de lignes rattachées par table
  at       timestamptz not null default now()
);
create index if not exists identity_transfers_code on public.identity_transfers (code, at desc);
create table if not exists public.claim_attempts (
  uid uuid not null,
  code text not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index if not exists claim_attempts_uid on public.claim_attempts (uid, at);
create index if not exists claim_attempts_code on public.claim_attempts (code, at);
alter table public.profile_claims enable row level security;      -- aucune règle : accès direct interdit
alter table public.identity_transfers enable row level security;
alter table public.claim_attempts enable row level security;
revoke all on table public.profile_claims, public.identity_transfers, public.claim_attempts from anon, authenticated;

/* Le propriétaire d'une fiche enregistre (ou renouvelle) l'empreinte de son secret.
   Réponse : {ok: true} ou {ok: false, reason: 'owner'|'cooldown'|'locked'}. */
create or replace function public.claim_set(p_code text, p_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c record; t record;
begin
  if me is null then raise exception 'non connecté'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  if not exists (select 1 from public.profiles where id = p_code and owner = me) then
    return jsonb_build_object('ok', false, 'reason', 'owner');
  end if;
  perform pg_advisory_xact_lock(hashtext('claim:' || p_code));
  select * into c from public.profile_claims where code = p_code;
  if c.code is not null and c.hash = p_hash then return jsonb_build_object('ok', true, 'same', true); end if;
  if c.locked_until > now() and c.lock_owner is distinct from me then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'until', c.locked_until);
  end if;
  -- récupéré il y a moins de 7 jours : le nouveau propriétaire ne peut pas encore changer le secret
  -- (sinon un voleur empêcherait le vrai propriétaire de reprendre son code)
  select * into t from public.identity_transfers where code = p_code order by at desc limit 1;
  if t.id is not null and t.kind = 'claim' and t.to_uid = me and t.at > now() - interval '7 days'
     and (c.lock_owner is distinct from me or c.locked_until <= now() or c.locked_until is null) then
    return jsonb_build_object('ok', false, 'reason', 'cooldown', 'until', t.at + interval '7 days');
  end if;
  insert into public.profile_claims (code, hash, updated_at) values (p_code, p_hash, now())
    on conflict (code) do update set hash = excluded.hash, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

/* Récupérer une identité avec son secret. Réponse :
   {ok: true, kind: 'claim'|'revert'|'already'} ou {ok: false, reason: 'busy'|'locked'|'nosecret'|'secret'|'cooldown'|'unknown', until?} */
create or replace function public.claim_profile(p_code text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c record; p record; t record; k text; m jsonb; n int;
begin
  if me is null then raise exception 'non connecté'; end if;
  if p_code is null or p_code !~ '^[A-Z0-9]{10}$' or p_secret is null or length(p_secret) not between 32 and 128 then
    raise exception 'demande invalide';
  end if;
  -- tentatives : 5 par heure et par compte (réussies ou non)
  if (select count(*) from public.claim_attempts where uid = me and at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'busy');
  end if;
  -- 10 échecs en 1 h sur ce code (tous comptes confondus) : bloqué 1 h
  if (select count(*) from public.claim_attempts where code = p_code and not ok and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;
  perform pg_advisory_xact_lock(hashtext('claim:' || p_code));
  select * into p from public.profiles where id = p_code;
  select * into c from public.profile_claims where code = p_code;
  if p.id is null then
    insert into public.claim_attempts (uid, code, ok) values (me, p_code, false);
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  if c.code is null then
    insert into public.claim_attempts (uid, code, ok) values (me, p_code, false);
    return jsonb_build_object('ok', false, 'reason', 'nosecret');
  end if;
  if encode(sha256(convert_to('gt-claim:' || p_secret, 'UTF8')), 'hex') <> c.hash then
    insert into public.claim_attempts (uid, code, ok) values (me, p_code, false);
    return jsonb_build_object('ok', false, 'reason', 'secret');
  end if;
  insert into public.claim_attempts (uid, code, ok) values (me, p_code, true);
  if p.owner = me then return jsonb_build_object('ok', true, 'kind', 'already'); end if;
  if c.locked_until > now() and c.lock_owner is distinct from me then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'until', c.locked_until);
  end if;
  k := 'claim';
  select * into t from public.identity_transfers where code = p_code order by at desc limit 1;
  if t.id is not null and t.at > now() - interval '7 days' then
    if t.kind = 'claim' and t.from_uid = me then k := 'revert';   -- « ce n'était pas moi » : l'ancien propriétaire reprend
    else return jsonb_build_object('ok', false, 'reason', 'cooldown', 'until', t.at + interval '7 days');
    end if;
  end if;

  -- rattachement (une seule transaction : tout ou rien)
  m := '{}'::jsonb;
  update public.profiles set owner = me where id = p_code; get diagnostics n = row_count; m := m || jsonb_build_object('profiles', n);
  update public.follows set owner = me where from_code = p_code and owner = p.owner; get diagnostics n = row_count; m := m || jsonb_build_object('follows', n);
  update public.reactions set owner = me where from_code = p_code and owner = p.owner; get diagnostics n = row_count; m := m || jsonb_build_object('reactions', n);
  if to_regclass('public.comments') is not null then
    execute 'update public.comments set owner = $1 where from_code = $2 and owner = $3' using me, p_code, p.owner;
    get diagnostics n = row_count; m := m || jsonb_build_object('comments', n);
  end if;
  insert into public.identity_transfers (code, from_uid, to_uid, kind, moved) values (p_code, p.owner, me, k, m);
  if k = 'revert' then
    update public.profile_claims set locked_until = now() + interval '7 days', lock_owner = me where code = p_code;
  end if;
  return jsonb_build_object('ok', true, 'kind', k, 'moved', m);
end $$;

/* L'ancien téléphone demande ce qui est arrivé à son code (seulement s'il en était le propriétaire).
   Réponse : {moved: false} ou {moved: true, at, revert_until} */
create or replace function public.claim_status(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); t record;
begin
  if me is null then raise exception 'non connecté'; end if;
  select * into t from public.identity_transfers where code = p_code order by at desc limit 1;
  if t.id is null or t.from_uid <> me then return jsonb_build_object('moved', false); end if;
  return jsonb_build_object('moved', true, 'at', t.at, 'kind', t.kind,
    'revert_until', case when t.kind = 'claim' and t.at > now() - interval '7 days' then t.at + interval '7 days' end);
end $$;

revoke all on function public.claim_set(text, text), public.claim_profile(text, text), public.claim_status(text) from public, anon;
grant execute on function public.claim_set(text, text), public.claim_profile(text, text), public.claim_status(text) to authenticated;

-- ménage des tentatives (> 30 jours) quand pg_cron est disponible ; sinon elles restent (quelques octets chacune)
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('claim-attempts-cleanup', '17 4 * * *', $c$delete from public.claim_attempts where at < now() - interval '30 days'$c$);
  end if;
exception when others then null;
end $$;

notify pgrst, 'reload schema';
