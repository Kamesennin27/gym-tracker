-- Coach IA : quota renforcé (v1.28)
-- Avant : 30 questions par jour et par compte. Créer un nouveau compte anonyme remettait le compteur à zéro.
-- Maintenant, en une seule opération atomique : par compte, par adresse IP (empreinte, jamais l'adresse en clair)
-- et un plafond global pour tout le projet. Si UN des trois est dépassé, la question est refusée et rien n'est compté.
-- ai_take_quota (ancienne fonction) est conservée telle quelle : l'ancienne fonction « coach » continue de marcher.
-- Retour arrière : supabase/rollbacks/20261222000000_ai_quota_v2.down.sql

create table if not exists public.ai_usage_keys (
  k     text not null check (k ~ '^(ip:[0-9a-f]{64}|all)$'),   -- « ip:<empreinte HMAC> » ou « all » (global)
  day   date not null,
  count int  not null default 0,
  primary key (k, day)
);
alter table public.ai_usage_keys enable row level security;   -- aucune règle : accès direct interdit
revoke all on table public.ai_usage_keys from anon, authenticated;

/* Réserve une question. Réponse : {ok: true, remaining} ou {ok: false, reason: 'user'|'ip'|'all'}.
   Les compteurs ne bougent pas quand la question est refusée. */
create or replace function public.ai_take_quota2(p_uid uuid, p_ip text, max_user int, max_ip int, max_all int)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/Paris')::date; nu int; ni int; na int; ik text;
begin
  if p_uid is null or max_user is null or max_user < 1 or max_ip < 1 or max_all < 1 then
    raise exception 'quota : paramètres invalides';
  end if;
  ik := case when p_ip ~ '^[0-9a-f]{64}$' then 'ip:' || p_ip end;
  -- verrou par jour : deux questions simultanées ne peuvent pas dépasser le plafond global ensemble
  perform pg_advisory_xact_lock(hashtext('ai_quota:' || d));

  select coalesce((select u.count from public.ai_usage u where u.uid = p_uid and u.day = d), 0) into nu;
  select coalesce((select x.count from public.ai_usage_keys x where x.k = 'all' and x.day = d), 0) into na;
  ni := case when ik is null then 0 else coalesce((select x.count from public.ai_usage_keys x where x.k = ik and x.day = d), 0) end;
  if nu >= max_user then return jsonb_build_object('ok', false, 'reason', 'user'); end if;
  if ik is not null and ni >= max_ip then return jsonb_build_object('ok', false, 'reason', 'ip'); end if;
  if na >= max_all then return jsonb_build_object('ok', false, 'reason', 'all'); end if;

  insert into public.ai_usage as u (uid, day, count) values (p_uid, d, 1)
    on conflict (uid, day) do update set count = u.count + 1;
  insert into public.ai_usage_keys as x (k, day, count) values ('all', d, 1)
    on conflict (k, day) do update set count = x.count + 1;
  if ik is not null then
    insert into public.ai_usage_keys as x (k, day, count) values (ik, d, 1)
      on conflict (k, day) do update set count = x.count + 1;
  end if;
  -- ménage : les compteurs de plus de 30 jours ne servent plus
  if random() < 0.02 then
    delete from public.ai_usage where day < d - 30;
    delete from public.ai_usage_keys where day < d - 30;
  end if;
  return jsonb_build_object('ok', true, 'remaining', max_user - nu - 1);
end $$;
revoke all on function public.ai_take_quota2(uuid, text, int, int, int) from public, anon, authenticated;
grant execute on function public.ai_take_quota2(uuid, text, int, int, int) to service_role;   -- seule la fonction « coach » (clé serveur)

notify pgrst, 'reload schema';
