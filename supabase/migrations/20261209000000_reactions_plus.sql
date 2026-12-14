-- =========================================================
-- Gym Tracker : 4 nouvelles réactions (💯 🚀 🏆 🐉), en plus de 👊 🔥 💪 👏.
-- À coller dans Supabase → SQL Editor → Run (une seule fois ; sans risque si déjà fait).
-- Le pacte à deux (v1.20) n'a besoin de rien de plus : ses relances passent en 👊.
-- =========================================================
alter table public.reactions drop constraint if exists reactions_emoji_check;
alter table public.reactions add constraint reactions_emoji_check
  check (emoji in ('👊', '🔥', '💪', '👏', '💯', '🚀', '🏆', '🐉'));
