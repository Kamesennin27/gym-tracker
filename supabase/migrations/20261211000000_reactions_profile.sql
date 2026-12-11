-- =========================================================
-- Réactions : voir la photo de profil de celui qui réagit,
-- ouvrir sa fiche et l'ajouter en ami (même s'il n'est pas encore ton ami).
-- À coller dans Supabase → SQL Editor → Run (une seule fois).
-- =========================================================
-- Le code de celui qui réagit est maintenant renvoyé, avec son avatar et son cadre.
-- Il n'est visible que par ceux qui connaissent déjà le code de la séance visée
-- (l'auteur de la séance et ses amis), comme avant pour le pseudo.
drop function if exists public.get_reactions(text[]);
create function public.get_reactions(ids text[])
returns table (target_code text, sess_key text, emoji text, from_name text, from_emoji text, mine boolean,
               from_code text, from_av text, from_fr text)
language sql stable security definer set search_path = public as $$
  select r.target_code, r.sess_key, r.emoji,
         coalesce(left(p.data->>'name', 24), '?'), coalesce(left(p.data->>'emoji', 8), '💪'),
         r.owner = auth.uid(),
         r.from_code, left(p.data->>'av', 40), left(p.data->>'fr', 40)
  from public.reactions r
  left join public.profiles p on p.id = r.from_code
  where r.target_code = any (ids[1:51])
    and r.created_at > now() - interval '21 days'
  order by r.created_at desc
  limit 600;
$$;
revoke all on function public.get_reactions(text[]) from public;
grant execute on function public.get_reactions(text[]) to authenticated;
