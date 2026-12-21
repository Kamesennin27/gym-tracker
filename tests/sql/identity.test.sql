-- Transfert d'identité : secret, récupération explicite, tout-ou-rien, tentatives limitées, délai de 7 jours,
-- reprise par l'ancien propriétaire, renouvellement, compatibilité des anciennes versions.
\set A '''00000000-0000-0000-0000-0000000000a1'''
\set B '''00000000-0000-0000-0000-0000000000b1'''
\set C '''00000000-0000-0000-0000-0000000000c1'''
\set D '''00000000-0000-0000-0000-0000000000d1'''
\set S '''1111111111111111111111111111111111111111111111111111111111111111'''
\set S2 '''2222222222222222222222222222222222222222222222222222222222222222'''
reset role;
insert into auth.users (id) values (:A), (:B), (:C), (:D) on conflict do nothing;
delete from public.claim_attempts; delete from public.identity_transfers;
delete from public.follows where from_code = 'IDAAAAAAAA'; delete from public.reactions where from_code = 'IDAAAAAAAA'; delete from public.comments where from_code = 'IDAAAAAAAA';
delete from public.profiles where owner in (:A, :B, :C, :D);
create temp table h as select encode(sha256(convert_to('gt-claim:' || :S, 'UTF8')), 'hex') s1, encode(sha256(convert_to('gt-claim:' || :S2, 'UTF8')), 'hex') s2;
grant select on h to authenticated;
-- ami de A (pour les commentaires / réactions)
insert into public.profiles (id, owner, data) values ('IDFRIEND01', :D, '{"name":"Ami"}');
set role authenticated;

/* ---------- A : sa fiche, son secret, son activité sociale ---------- */
select set_config('request.uid', :A, false);
insert into public.profiles (id, data) values ('IDAAAAAAAA', '{"name":"A","id":"pid-a"}'), ('IDAOTHER01', '{"name":"A autre"}');
select t_ok((public.claim_set('IDAAAAAAAA', (select s1 from h))->>'ok')::boolean, 'A enregistre son empreinte');
select t_ok((public.claim_set('IDAAAAAAAA', (select s1 from h))->>'same')::boolean, 'renvoi identique : sans effet');
insert into public.follows (from_code, to_code) values ('IDAAAAAAAA', 'IDFRIEND01');
insert into public.reactions (target_code, sess_key, from_code, emoji) values ('IDFRIEND01', '20800|Push', 'IDAAAAAAAA', '🔥');
select public.add_comment('IDFRIEND01', '20800|Push', 'IDAAAAAAAA', 'Bravo', null);
-- le secret n'est jamais lisible, même par son propriétaire
do $$ begin perform 1 from public.profile_claims; raise exception 'empreintes lisibles !'; exception when insufficient_privilege then null; end $$;

/* ---------- B (nouveau téléphone) : seul le propriétaire peut poser une empreinte ---------- */
select set_config('request.uid', :B, false);
select t_ok(public.claim_set('IDAAAAAAAA', (select s2 from h))->>'reason' = 'owner', 'un autre compte ne peut pas changer le secret');
-- mauvais secret : refus, rien ne bouge
select t_ok(public.claim_profile('IDAAAAAAAA', :S2)->>'reason' = 'secret', 'mauvais secret refusé');
select t_ok(public.claim_profile('IDAAAAAAAB', :S)->>'reason' = 'unknown', 'code inconnu');
select t_ok(public.claim_profile('IDAOTHER01', :S)->>'reason' = 'nosecret', 'fiche sans secret (ancienne version) : non récupérable');
reset role;
select t_ok((select owner from public.profiles where id = 'IDAAAAAAAA') = :A, 'après échecs : A toujours propriétaire');
set role authenticated;
select set_config('request.uid', :B, false);
do $$ begin perform public.claim_profile('IDAAAAAAAA', 'court'); raise exception 'secret trop court accepté'; exception when others then if sqlerrm not like '%demande invalide%' then raise; end if; end $$;

/* ---------- B récupère avec le bon secret ---------- */
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'kind' = 'claim', 'bon secret : identité récupérée');
reset role;
select t_ok((select owner from public.profiles where id = 'IDAAAAAAAA') = :B, 'fiche rattachée à B');
select t_ok((select owner from public.follows where from_code = 'IDAAAAAAAA') = :B, 'ajouts d''amis rattachés');
select t_ok((select owner from public.reactions where from_code = 'IDAAAAAAAA') = :B, 'réactions rattachées');
select t_ok((select owner from public.comments where from_code = 'IDAAAAAAAA') = :B, 'commentaires rattachés');
select t_ok((select owner from public.profiles where id = 'IDAOTHER01') = :A, 'autres données de A intactes');
select t_ok(exists (select 1 from auth.users where id = :A), 'ancien compte jamais supprimé');
select t_ok((select moved->>'comments' from public.identity_transfers order by id desc limit 1) = '1', 'journal : nombre de lignes rattachées');
set role authenticated;
select set_config('request.uid', :B, false);
-- B publie normalement (ce que fait l'app), et peut retirer « son » commentaire
insert into public.profiles (id, data) values ('IDAAAAAAAA', '{"name":"A","id":"pid-a","at":2}') on conflict (id) do update set data = excluded.data;
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'kind' = 'already', 'déjà propriétaire : rien à faire');
-- B ne peut pas encore changer le secret (7 jours)
select t_ok(public.claim_set('IDAAAAAAAA', (select s2 from h))->>'reason' = 'cooldown', 'nouveau propriétaire : secret figé 7 jours');

/* ---------- l'ancien téléphone (ancienne version comprise) ne peut plus écrire sous ce code ---------- */
select set_config('request.uid', :A, false);
do $$ begin update public.profiles set data = '{"x":1}' where id = 'IDAAAAAAAA'; if found then raise exception 'A écrit encore !'; end if; end $$;
do $$ begin insert into public.profiles (id, data) values ('IDAAAAAAAA', '{"x":1}') on conflict (id) do update set data = excluded.data; raise exception 'upsert de A accepté !'; exception when insufficient_privilege then null; end $$;
select t_ok((public.claim_status('IDAAAAAAAA')->>'moved')::boolean, 'A voit que son code a été récupéré');
select t_ok(public.claim_status('IDAAAAAAAA')->>'revert_until' is not null, 'et qu''il peut le reprendre');
select set_config('request.uid', :C, false);
select t_ok(not (public.claim_status('IDAAAAAAAA')->>'moved')::boolean, 'un tiers n''apprend rien');
-- un tiers qui aurait le secret ne peut pas re-récupérer pendant 7 jours
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'reason' = 'cooldown', 'tiers : refusé pendant 7 jours');

/* ---------- « Ce n'était pas moi » : A reprend, verrouille, renouvelle ---------- */
select set_config('request.uid', :A, false);
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'kind' = 'revert', 'A reprend son code');
reset role;
select t_ok((select owner from public.profiles where id = 'IDAAAAAAAA') = :A, 'A de nouveau propriétaire');
select t_ok((select owner from public.comments where from_code = 'IDAAAAAAAA') = :A, 'ses commentaires reviennent');
delete from public.claim_attempts;   -- B a déjà fait 5 tentatives cette heure-ci
set role authenticated;
select set_config('request.uid', :B, false);
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'reason' = 'locked', 'B ne peut plus le reprendre (verrou)');
select set_config('request.uid', :A, false);
select t_ok((public.claim_set('IDAAAAAAAA', (select s2 from h))->>'ok')::boolean, 'A renouvelle le secret aussitôt');
-- l'ancien secret ne sert plus à rien (même après le verrou)
reset role;
update public.profile_claims set locked_until = now() - interval '1 second' where code = 'IDAAAAAAAA';
update public.identity_transfers set at = at - interval '8 days' where code = 'IDAAAAAAAA';
set role authenticated;
select set_config('request.uid', :C, false);
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'reason' = 'secret', 'ancien secret révoqué');

/* ---------- Après 7 jours : le nouveau secret fonctionne, et le nouveau propriétaire peut le changer ---------- */
select t_ok(public.claim_profile('IDAAAAAAAA', :S2)->>'kind' = 'claim', 'nouveau secret : récupération possible');
reset role;
update public.identity_transfers set at = at - interval '8 days' where code = 'IDAAAAAAAA';
set role authenticated;
select set_config('request.uid', :C, false);
select t_ok((public.claim_set('IDAAAAAAAA', (select s1 from h))->>'ok')::boolean, 'après 7 jours : renouvellement permis');

/* ---------- Tentatives limitées ---------- */
select set_config('request.uid', :D, false);
select public.claim_profile('IDAAAAAAAA', repeat('9', 64)) from generate_series(1, 5);
select t_ok(public.claim_profile('IDAAAAAAAA', repeat('9', 64))->>'reason' = 'busy', '6e tentative en 1 h : refusée');
reset role;
-- 10 échecs en 1 h sur un code, de comptes différents : code bloqué 1 h (même pour le bon secret)
delete from public.claim_attempts;
insert into public.claim_attempts (uid, code, ok) select gen_random_uuid(), 'IDAAAAAAAA', false from generate_series(1, 10);
set role authenticated;
select set_config('request.uid', :A, false);
select t_ok(public.claim_profile('IDAAAAAAAA', :S)->>'reason' = 'locked', 'code bloqué après 10 échecs');

/* ---------- Sécurité d'accès ---------- */
do $$ begin perform 1 from public.identity_transfers; raise exception 'journal lisible !'; exception when insufficient_privilege then null; end $$;
do $$ begin perform 1 from public.claim_attempts; raise exception 'tentatives lisibles !'; exception when insufficient_privilege then null; end $$;
select set_config('request.uid', '', false);
do $$ begin perform public.claim_profile('IDAAAAAAAA', repeat('1', 64)); raise exception 'sans connexion !'; exception when others then if sqlerrm not like '%non connecté%' then raise; end if; end $$;
reset role;
set role anon;
do $$ begin perform public.claim_profile('IDAAAAAAAA', repeat('1', 64)); raise exception 'anon a pu appeler !'; exception when insufficient_privilege then null; end $$;
reset role;
delete from public.claim_attempts; delete from public.identity_transfers;
delete from public.comments where from_code = 'IDAAAAAAAA';
delete from public.profiles where owner in (:A, :B, :C, :D);
delete from public.follows where from_code = 'IDAAAAAAAA'; delete from public.reactions where from_code = 'IDAAAAAAAA';
