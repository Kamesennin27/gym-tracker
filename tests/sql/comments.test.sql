-- Commentaires : écriture, réponses aplaties, nettoyage, interdits, sécurité, notifications.
reset role;
delete from public.comments; delete from public.push_events where kind = 'comment';
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c') on conflict do nothing;
insert into public.profiles (id, owner, data) values
 ('AAAAAAAAAA', '00000000-0000-0000-0000-00000000000a', '{"name":"Alex"}'),
 ('BBBBBBBBBB', '00000000-0000-0000-0000-00000000000b', '{"name":"Lucas"}'),
 ('CCCCCCCCCC', '00000000-0000-0000-0000-00000000000c', '{"name":"Mehdi"}') on conflict (id) do nothing;
delete from public.push_subs where endpoint like 'https://p/%';
insert into public.push_subs (endpoint, p256dh, auth, owner) values
 ('https://p/a', repeat('B', 87), repeat('A', 22), '00000000-0000-0000-0000-00000000000a'),
 ('https://p/b', repeat('B', 87), repeat('A', 22), '00000000-0000-0000-0000-00000000000b'),
 ('https://p/c', repeat('B', 87), repeat('A', 22), '00000000-0000-0000-0000-00000000000c');
create temp table ids (k text primary key, id bigint);
grant all on ids to authenticated;
set role authenticated;

-- Lucas commente la séance d'Alex (texte nettoyé : caractères de contrôle, sauts de ligne en trop, espaces)
select set_config('request.uid', '00000000-0000-0000-0000-00000000000b', false);
insert into ids select 'c1', (public.add_comment('AAAAAAAAAA', '20800|Pec / Triceps', 'BBBBBBBBBB', E'  Grosse séance 🔥\u0007\n\n\n\nbravo  ', null) ->> 'id')::bigint;
-- Alex répond ; Mehdi répond à la réponse → rattaché au même fil, destinataire = Alex
select set_config('request.uid', '00000000-0000-0000-0000-00000000000a', false);
insert into ids select 'r1', (public.add_comment('AAAAAAAAAA', '20800|Pec / Triceps', 'AAAAAAAAAA', 'Merci', (select id from ids where k = 'c1')) ->> 'id')::bigint;
select set_config('request.uid', '00000000-0000-0000-0000-00000000000c', false);
select t_ok((public.add_comment('AAAAAAAAAA', '20800|Pec / Triceps', 'CCCCCCCCCC', 'combien au DC ?', (select id from ids where k = 'r1')) ->> 'r')::bigint = (select id from ids where k = 'c1'), 'réponse à une réponse : aplatie sous le 1er commentaire');
select t_ok(length(public.add_comment('AAAAAAAAAA', '20800|Pec / Triceps', 'CCCCCCCCCC', repeat('x', 400), null) ->> 'b') = 280, 'coupé à 280 caractères');

-- interdits
do $$ begin perform public.add_comment('AAAAAAAAAA', '20800|Pec', 'BBBBBBBBBB', 'je suis Lucas', null); raise exception 'usurpation possible !'; exception when others then if sqlerrm not like '%fiche inconnue%' then raise; end if; end $$;
do $$ begin perform public.add_comment('AAAAAAAAAA', '20800|Pec', 'CCCCCCCCCC', E'   \n  ', null); raise exception 'vide accepté !'; exception when others then if sqlerrm not like '%vide%' then raise; end if; end $$;
do $$ begin perform public.add_comment('AAAAAAAAAA', 'pacte|x|1', 'CCCCCCCCCC', 'yo', null); raise exception 'pacte accepté !'; exception when others then if sqlerrm not like '%invalide%' then raise; end if; end $$;
do $$ begin perform public.add_comment('ZZZZZZZZZZ', '20800|Pec', 'CCCCCCCCCC', 'yo', null); raise exception 'fiche inconnue acceptée !'; exception when others then if sqlerrm not like '%introuvable%' then raise; end if; end $$;
do $$ begin perform 1 from public.comments; raise exception 'lecture directe possible !'; exception when insufficient_privilege then null; end $$;

-- lecture par la fonction prévue : le fil complet, texte nettoyé
select t_ok((select count(*) from public.get_comments(array['AAAAAAAAAA'])) = 4, 'lecture du fil');
reset role;
select t_ok((select body from public.comments where id = (select id from ids where k = 'c1')) = E'Grosse séance 🔥\n\nbravo', 'texte nettoyé (contrôle, sauts de ligne, espaces)');
set role authenticated;

-- suppression : un tiers ne peut pas, le propriétaire de la séance peut modérer
select set_config('request.uid', '00000000-0000-0000-0000-00000000000b', false);
select t_ok(public.delete_comment((select id from ids where k = 'r1')) is null, 'un tiers ne peut pas supprimer');
select set_config('request.uid', '00000000-0000-0000-0000-00000000000a', false);
select t_ok(public.delete_comment((select id from ids where k = 'c1')) is true, 'le propriétaire de la séance modère');
reset role;
-- notifications : Alex prévenu du commentaire de Lucas, Alex prévenu de la réponse de Mehdi ; jamais l'auteur lui-même
select t_ok((select count(*) from public.push_events e join auth.users u on u.id = e.owner where e.kind = 'comment' and e.owner = '00000000-0000-0000-0000-00000000000a') >= 2, 'le propriétaire de la séance est prévenu');
select t_ok((select count(*) from public.push_events where kind = 'comment' and owner = '00000000-0000-0000-0000-00000000000c') = 0, 'pas de notification pour soi-même');
delete from public.comments; delete from public.push_events where kind = 'comment';
delete from public.push_subs where endpoint like 'https://p/%';
