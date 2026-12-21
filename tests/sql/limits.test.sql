-- Limites serveur : fiches par compte, nouvelles clés de sauvegarde, ajouts d'amis, réactions, tailles et formats.
\set D '''00000000-0000-0000-0000-00000000000d'''
\set E '''00000000-0000-0000-0000-00000000000e'''
reset role;
insert into auth.users (id) values (:D), (:E) on conflict do nothing;
delete from public.profiles where owner in (:D, :E);
delete from public.backups where id like 'd%' or id like 'e%';
set role authenticated;
select set_config('request.uid', :D, false);

/* ---------- Fiches : 20 par compte, mise à jour toujours possible ---------- */
insert into public.profiles (id, data) select 'D' || lpad(i::text, 9, '0'), '{"name":"D"}' from generate_series(1, 20) i;
do $$ begin insert into public.profiles (id, data) values ('DXXXXXXXXX', '{"name":"D"}'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%trop de fiches%' then raise; end if; end $$;
-- upsert de sa fiche existante (ce que fait l'app à chaque envoi) : accepté même au plafond
insert into public.profiles (id, data) values ('D000000001', '{"name":"D2"}') on conflict (id) do update set data = excluded.data;
select t_ok((select data->>'name' from public.profiles where id = 'D000000001') = 'D2', 'mise à jour de sa fiche au plafond : acceptée');
-- un autre compte n'est pas concerné
select set_config('request.uid', :E, false);
insert into public.profiles (id, data) values ('EEEEEEEEE1', '{"name":"E"}');
-- format et taille
do $$ begin insert into public.profiles (id, data) values ('EEEEEEEEE2', '[1,2]'); raise exception 'tableau accepté !'; exception when check_violation then null; end $$;
do $$ begin insert into public.profiles (id, data) values ('EEEEEEEEE3', jsonb_build_object('x', repeat('a', 400000))); raise exception 'fiche de 400 Ko acceptée !'; exception when check_violation then null; end $$;
-- une fiche ancienne non conforme (créée avant la règle) reste lisible et modifiable par son nom
reset role;
alter table public.profiles drop constraint profiles_data_object;
insert into public.profiles (id, owner, data) values ('EEEEEEEEE4', :E, '"ancien"');
alter table public.profiles add constraint profiles_data_object check (jsonb_typeof(data) = 'object') not valid;
select t_ok((select count(*) from public.profiles where id = 'EEEEEEEEE4') = 1, 'ancienne ligne conservée (règle « not valid »)');
set role authenticated;

/* ---------- Sauvegardes : 5 nouvelles clés par jour, écritures sur une clé existante illimitées ---------- */
select set_config('request.uid', :D, false);
select public.backup_save('d' || repeat(i::text, 63), '{"v":1,"state":{}}', null, 'phone-D', 'h') from generate_series(1, 5) i;
do $$ begin perform public.backup_save('d' || repeat('6', 63), '{"v":1,"state":{}}', null, 'phone-D', 'h'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%trop de nouvelles sauvegardes%' then raise; end if; end $$;
-- l'ancienne fonction (anciennes versions de l'app) est soumise à la même règle
do $$ begin perform public.save_backup('d' || repeat('7', 63), '{"v":1,"state":{}}'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%trop de nouvelles sauvegardes%' then raise; end if; end $$;
-- mais continuer à sauvegarder sur ses clés existantes reste possible (nouvelle et ancienne fonction)
select t_ok((public.backup_save('d' || repeat('1', 63), '{"v":1,"state":{"a":1}}', 1, 'phone-D', 'h2')->>'rev')::int = 2, 'clé existante : écriture acceptée au plafond');
select t_ok(public.save_backup('d' || repeat('2', 63), '{"v":1,"state":{"a":1}}') is not null, 'ancienne fonction sur clé existante : acceptée');
-- un autre compte (restauration sur un nouveau téléphone) écrit sur la clé de D : accepté, le créateur ne change pas
select set_config('request.uid', :E, false);
select t_ok((public.backup_save('d' || repeat('1', 63), '{"v":1,"state":{"a":2}}', 2, 'phone-E', 'h3')->>'rev')::int = 3, 'nouveau téléphone : écriture sur la clé acceptée');
reset role;
select t_ok((select created_by from public.backups where id = 'd' || repeat('1', 63)) = :D, 'créateur de la clé inchangé');
set role authenticated;
select set_config('request.uid', :E, false);
-- format : payload sans « state »
do $$ begin perform public.backup_save('e' || repeat('1', 63), '{"v":1}', null, 'phone-E', 'h'); raise exception 'sauvegarde sans state acceptée !'; exception when check_violation then null; end $$;

/* ---------- Ajouts d'amis : 100 par jour ---------- */
select set_config('request.uid', :D, false);
insert into public.follows (from_code, to_code) select 'D000000001', 'T' || lpad(i::text, 9, '0') from generate_series(1, 100) i;
do $$ begin insert into public.follows (from_code, to_code) values ('D000000001', 'TXXXXXXXXX'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%trop d''ajouts%' then raise; end if; end $$;
-- redéclarer un ami déjà ajouté (ce que fait l'app) : ignoré sans erreur
insert into public.follows (from_code, to_code) values ('D000000001', 'T000000001') on conflict do nothing;

/* ---------- Réactions : 300 par jour ---------- */
insert into public.reactions (target_code, sess_key, from_code, emoji)
  select 'EEEEEEEEE1', 'key' || i, 'D000000001', '🔥' from generate_series(1, 300) i;
do $$ begin insert into public.reactions (target_code, sess_key, from_code, emoji) values ('EEEEEEEEE1', 'kxx', 'D000000001', '🔥'); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%trop de réactions%' then raise; end if; end $$;
insert into public.reactions (target_code, sess_key, from_code, emoji) values ('EEEEEEEEE1', 'key1', 'D000000001', '🔥') on conflict do nothing;

/* ---------- Les règles existantes tiennent toujours ---------- */
select set_config('request.uid', :E, false);
do $$ begin update public.profiles set data = '{"pirate":1}' where id = 'D000000001'; if found then raise exception 'fiche d''un autre modifiée !'; end if; end $$;
do $$ begin insert into public.follows (from_code, to_code) values ('D000000001', 'EEEEEEEEE1'); raise exception 'ajout au nom d''un autre !'; exception when insufficient_privilege then null; end $$;
reset role;
-- les fonctions de limite ne sont pas appelables directement
set role authenticated;
do $$ begin perform public.lim_profiles(); raise exception 'appel direct possible !'; exception when insufficient_privilege or feature_not_supported then null; end $$;
reset role;
delete from public.reactions where owner = :D; delete from public.follows where owner = :D;
delete from public.backups where id like 'd%' or id like 'e%';
delete from public.profiles where owner in (:D, :E);
