-- Coach IA : quota par compte, par IP et global, atomique ; refus sans décompte ; réservé à la clé serveur.
\set ipA '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set ipB '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
reset role;
delete from public.ai_usage; delete from public.ai_usage_keys;
set role service_role;

-- compte 1 : 3 questions max
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000001', :ipA, 3, 5, 100)->>'remaining')::int = 2, '1re question : reste 2');
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000001', :ipA, 3, 5, 100)->>'remaining')::int = 1, 'reste 1');
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000001', :ipA, 3, 5, 100)->>'remaining')::int = 0, 'reste 0');
select t_ok(public.ai_take_quota2('00000000-0000-0000-0000-000000000001', :ipA, 3, 5, 100) = '{"ok":false,"reason":"user"}', 'compte : 4e refusée');
reset role;
select t_ok((select count from public.ai_usage where uid = '00000000-0000-0000-0000-000000000001') = 3, 'refus non décompté (compte)');
set role service_role;

-- nouveau compte anonyme, même IP : bloqué par la limite IP (5)
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000002', :ipA, 3, 5, 100)->>'ok')::boolean, 'nouveau compte : 4e question de cette IP');
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000002', :ipA, 3, 5, 100)->>'ok')::boolean, '5e question de cette IP');
select t_ok(public.ai_take_quota2('00000000-0000-0000-0000-000000000003', :ipA, 3, 5, 100)->>'reason' = 'ip', 'contournement par nouveau compte bloqué (IP)');
reset role;
select t_ok((select count from public.ai_usage_keys where k = 'ip:' || :ipA) = 5, 'refus non décompté (IP)');
set role service_role;
reset role;
select t_ok(not exists (select 1 from public.ai_usage where uid = '00000000-0000-0000-0000-000000000003'), 'compte refusé : aucune ligne créée');
set role service_role;

-- autre IP : passe ; plafond global
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000003', :ipB, 3, 5, 100)->>'ok')::boolean, 'autre IP : accepté');
select t_ok(public.ai_take_quota2('00000000-0000-0000-0000-000000000004', :ipB, 3, 5, 6)->>'reason' = 'all', 'plafond global atteint (6 questions)');
-- IP inconnue (pas d'en-tête) : seuls compte et global comptent
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000005', null, 3, 5, 100)->>'ok')::boolean, 'sans IP : accepté');
select t_ok((public.ai_take_quota2('00000000-0000-0000-0000-000000000005', 'pas-une-empreinte', 3, 5, 100)->>'ok')::boolean, 'IP mal formée ignorée, pas d''erreur');
reset role;
select t_ok((select count(*) from public.ai_usage_keys where k like 'ip:%') = 2, 'aucune clé IP mal formée stockée');
set role service_role;

-- paramètres invalides : erreur (la fonction coach la traite comme un refus)
do $$ begin perform public.ai_take_quota2(null, null, 3, 5, 100); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%paramètres invalides%' then raise; end if; end $$;
do $$ begin perform public.ai_take_quota2('00000000-0000-0000-0000-000000000001', null, 0, 5, 100); raise exception 'aurait dû refuser'; exception when others then if sqlerrm not like '%paramètres invalides%' then raise; end if; end $$;

-- l'ancien compteur existe toujours (ancienne fonction coach)
select t_ok(public.ai_take_quota('00000000-0000-0000-0000-000000000009', 2) = 1, 'ancien compteur intact');
reset role;

-- personne d'autre que la clé serveur ne peut toucher aux compteurs
set role authenticated;
select set_config('request.uid', '00000000-0000-0000-0000-000000000001', false);
do $$ begin perform public.ai_take_quota2('00000000-0000-0000-0000-000000000001', null, 999, 999, 999); raise exception 'un utilisateur a pu réserver !'; exception when insufficient_privilege then null; end $$;
do $$ begin perform 1 from public.ai_usage_keys; raise exception 'lecture directe possible !'; exception when insufficient_privilege then null; end $$;
do $$ begin delete from public.ai_usage_keys; raise exception 'effacement possible !'; exception when insufficient_privilege then null; end $$;
reset role;
set role anon;
do $$ begin perform public.ai_take_quota2('00000000-0000-0000-0000-000000000001', null, 999, 999, 999); raise exception 'anon a pu réserver !'; exception when insufficient_privilege then null; end $$;
reset role;
delete from public.ai_usage; delete from public.ai_usage_keys;
