-- Sauvegardes cloud versionnées : révisions, conflits, versions gardées, sécurité.
\set h1 '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set h2 '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
reset role;
delete from public.backups where id in (:h1, :h2);
set role authenticated;
select set_config('request.uid', '11111111-1111-1111-1111-111111111111', false);

-- 1re sauvegarde du téléphone A
select t_ok((public.backup_save(:h1, '{"v":1,"state":{"sessions":[1]}}', null, 'phone-A', 'x1')->>'rev')::int = 1, 'première écriture = révision 1');
-- A continue depuis sa révision : 2, puis 3
select t_ok((public.backup_save(:h1, '{"v":1,"state":{"sessions":[1,2]}}', 1, 'phone-A', 'x2')->>'rev')::int = 2, 'révision 2');
-- renvoi identique (réponse perdue) : sans effet, même révision
select t_ok((public.backup_save(:h1, '{"v":1,"state":{"sessions":[1,2]}}', 1, 'phone-A', 'x2')->>'same')::boolean, 'renvoi idempotent');
select t_ok((public.backup_load(:h1)->>'rev')::int = 2, 'toujours révision 2 après le renvoi');

-- B (restauré en révision 2) écrit : révision 3, la 2 est gardée en « précédente »
select t_ok((public.backup_save(:h1, '{"v":1,"state":{"sessions":[1,2,3]}}', 2, 'phone-B', 'x3')->>'rev')::int = 3, 'B écrit la 3');
select t_ok(public.backup_load(:h1, 'prev')->'data'->'state'->'sessions' = '[1,2]', 'version précédente conservée');

-- A, resté en révision 2, essaie d'écrire : CONFLIT, rien n'est écrasé
select t_ok(public.backup_save(:h1, '{"v":1,"state":{"sessions":[1,2,"A"]}}', 2, 'phone-A', 'x4')->>'status' = 'conflict', 'conflit détecté');
select t_ok(public.backup_load(:h1)->'data'->'state'->'sessions' = '[1,2,3]', 'la version la plus récente est intacte');
select t_ok(public.backup_load(:h1, 'conflict')->'data'->'state'->'sessions' = '[1,2,"A"]', 'la version du téléphone en retard est gardée');
select t_ok(jsonb_array_length(public.backup_load(:h1)->'versions') = 3, '3 versions proposées au choix');
select t_ok((public.backup_load(:h1)->'versions'->0->'n'->>'sessions')::int = 3, 'résumé : nombre de séances');
-- une app sans révision (ancienne mise à jour) ne passe pas non plus si un AUTRE téléphone a écrit
select t_ok(public.backup_save(:h1, '{"v":1,"state":{}}', null, 'phone-A', 'x5')->>'status' = 'conflict', 'sans révision : conflit aussi');

-- l'utilisateur choisit la version de A : écriture forcée, la 3 devient « précédente », conflit effacé
select t_ok((public.backup_save(:h1, '{"v":1,"state":{"sessions":[1,2,"A"]}}', 2, 'phone-A', 'x4', true)->>'rev')::int = 4, 'choix gardé : révision 4');
select t_ok(public.backup_load(:h1, 'prev')->'data'->'state'->'sessions' = '[1,2,3]', 'la version de B reste récupérable');
select t_ok(jsonb_array_length(public.backup_load(:h1)->'versions') = 2, 'plus de conflit en attente');

-- ancienne app : écrit toujours, mais garde la précédente et fait avancer la révision
select t_ok(public.save_backup(:h1, '{"v":1,"state":{"sessions":["old"]}}') is not null, 'ancienne app : écriture');
select t_ok((public.backup_load(:h1)->>'rev')::int = 5, 'ancienne app : révision 5');
select t_ok(public.backup_load(:h1, 'prev')->'data'->'state'->'sessions' = '[1,2,"A"]', 'ancienne app : précédente gardée');
select t_ok(public.backup_save(:h1, '{"v":1,"state":{}}', 4, 'phone-A', 'x6')->>'status' = 'conflict', 'téléphone à jour : détecte le passage de l''ancienne app');
-- ancienne lecture toujours compatible
select t_ok((select count(*) from public.load_backup(:h1)) = 1, 'load_backup compatible');

-- sauvegarde existante d'avant la migration (sans appareil) : le premier téléphone à jour la reprend
reset role;
insert into public.backups (id, data) values (:h2, '{"v":1,"state":{}}');
update public.backups set device = null where id = :h2;
set role authenticated;
select t_ok(public.backup_save(:h2, '{"v":1,"state":{"a":1}}', null, 'phone-C', 'y1')->>'status' = 'ok', 'reprise d''une sauvegarde ancienne');

-- entrées invalides
do $$ begin perform public.backup_save('pas-une-empreinte', '{}', null, 'phone-A', null); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%clé invalide%' then raise; end if; end $$;
do $$ begin perform public.backup_save(repeat('c', 64), '{}', null, 'x', null); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%appareil invalide%' then raise; end if; end $$;
do $$ begin perform public.backup_load(repeat('a', 64), 'tout'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%version inconnue%' then raise; end if; end $$;
select t_ok(public.backup_load(repeat('d', 64)) is null, 'clé inconnue : rien');

-- sécurité : pas de lecture directe de la table, pas d'accès sans connexion
do $$ begin perform 1 from public.backups; raise exception 'lecture directe possible !'; exception when insufficient_privilege then null; end $$;
select set_config('request.uid', '', false);
do $$ begin perform public.backup_load(repeat('a', 64)); raise exception 'accès sans connexion !'; exception when others then if sqlerrm not like '%non connecté%' then raise; end if; end $$;
reset role;
set role anon;
do $$ begin perform public.backup_save(repeat('a', 64), '{}', null, 'phone-A', null); raise exception 'anon a pu écrire !'; exception when insufficient_privilege then null; end $$;
reset role;
delete from public.backups where id in (:h1, :h2);
