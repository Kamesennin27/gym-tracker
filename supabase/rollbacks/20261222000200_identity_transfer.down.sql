-- Retour arrière de 20261222000200_identity_transfer.sql
-- Les transferts DÉJÀ faits restent faits (les fiches gardent leur nouveau propriétaire) : c'est voulu,
-- revenir en arrière ne doit faire perdre son code à personne. Pour annuler un transfert précis à la main,
-- AVANT ce script : consulter public.identity_transfers (code, from_uid, to_uid) et réaffecter owner.
-- Perdus : les empreintes des secrets (il faudra les renvoyer si la migration est réappliquée — l'app le fait seule),
-- le journal des transferts et des tentatives.
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then perform cron.unschedule('claim-attempts-cleanup'); end if;
exception when others then null;
end $$;
drop function if exists public.claim_set(text, text);
drop function if exists public.claim_profile(text, text);
drop function if exists public.claim_status(text);
drop table if exists public.claim_attempts;
drop table if exists public.identity_transfers;
drop table if exists public.profile_claims;
notify pgrst, 'reload schema';
