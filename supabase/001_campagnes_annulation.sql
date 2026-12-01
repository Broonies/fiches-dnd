-- =====================================================================
-- Annule 001_campagnes.sql. ATTENTION : supprime toutes les campagnes,
-- membres et fiches enregistrés en ligne. Exportez les fiches avant.
-- =====================================================================
alter publication supabase_realtime drop table public.characters, public.members;
drop function if exists public.join_campaign(text, text, text);
drop function if exists public.create_campaign(text, text, text);
drop trigger if exists characters_touch on public.characters;
drop function if exists public.touch_updated_at();
drop table if exists public.characters;
drop table if exists public.members;
drop table if exists public.campaigns;
drop function if exists public.is_member(uuid);
