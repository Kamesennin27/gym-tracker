-- Retour arrière de 20261222000000_ai_quota_v2.sql
-- Perdu : les compteurs par adresse IP et le compteur global (le compteur par compte, ai_usage, est conservé).
-- La fonction « coach » v1.28 repasse alors d'elle-même sur l'ancien compteur par compte (ai_take_quota).
drop function if exists public.ai_take_quota2(uuid, text, int, int, int);
drop table if exists public.ai_usage_keys;
notify pgrst, 'reload schema';
