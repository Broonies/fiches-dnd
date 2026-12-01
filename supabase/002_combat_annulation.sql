-- =====================================================================
-- Annule 002_combat.sql (les campagnes et les fiches sont conservées).
-- =====================================================================
alter publication supabase_realtime drop table public.combats, public.combat_participants;
drop policy if exists "le créateur supprime la campagne" on public.campaigns;
drop function if exists public.end_combat(uuid);
drop function if exists public.next_round(uuid, int);
drop function if exists public.start_combat(uuid);
drop table if exists public.combat_participants;
drop function if exists public.combat_campaign(uuid);
drop table if exists public.combats;
