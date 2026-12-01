-- =====================================================================
-- 002 — Instance de combat (+ suppression d'une campagne par son créateur)
-- À coller dans Supabase : SQL Editor → New query → Run (après 001).
-- Pour annuler : 002_combat_annulation.sql
--
-- Une campagne a au plus un combat en cours. N'importe quel membre peut le lancer,
-- passer au round suivant ou le terminer (le MJ ne gère rien de plus pour l'instant).
-- Chaque joueur inscrit ses propres personnages et publie leur résumé (PV, CA, états…).
-- Aucun ennemi n'est enregistré : ils restent chez le MJ, sur Roll20.
-- =====================================================================

create table public.combats (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  round       int  not null default 1 check (round between 1 and 9999),
  active      boolean not null default true,
  started_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz
);
create unique index combats_un_actif on public.combats(campaign_id) where active;

create table public.combat_participants (
  combat_id    uuid not null references public.combats(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  initiative   int check (initiative between -10 and 99),
  stats        jsonb not null default '{}'::jsonb,
  joined_at    timestamptz not null default now(),
  primary key (combat_id, character_id)
);

alter table public.combats             enable row level security;
alter table public.combat_participants enable row level security;

create policy "membres voient les combats" on public.combats
  for select using (public.is_member(campaign_id));

create function public.combat_campaign(c uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select campaign_id from public.combats where id = c;
$$;

create policy "membres voient les participants" on public.combat_participants
  for select using (public.is_member(public.combat_campaign(combat_id)));
create policy "on inscrit ses propres personnages" on public.combat_participants
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.characters ch
                where ch.id = character_id and ch.owner = auth.uid()
                  and ch.campaign_id = public.combat_campaign(combat_id)));
create policy "on met à jour ses propres personnages" on public.combat_participants
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "on retire ses propres personnages" on public.combat_participants
  for delete using (user_id = auth.uid());

-- Lancer un combat (ou récupérer celui déjà en cours).
create function public.start_combat(p_campaign uuid) returns public.combats
language plpgsql security definer set search_path = public as $$
declare c public.combats;
begin
  if not public.is_member(p_campaign) then raise exception 'Pas membre de cette campagne'; end if;
  select * into c from combats where campaign_id = p_campaign and active;
  if found then return c; end if;
  insert into combats (campaign_id) values (p_campaign) returning * into c;
  return c;
end; $$;

-- Round suivant : p_from évite qu'un double clic fasse sauter deux rounds.
create function public.next_round(p_combat uuid, p_from int) returns public.combats
language plpgsql security definer set search_path = public as $$
declare c public.combats;
begin
  select * into c from combats where id = p_combat and active;
  if not found or not public.is_member(c.campaign_id) then raise exception 'Combat introuvable'; end if;
  update combats set round = round + 1 where id = p_combat and round = p_from returning * into c;
  if not found then select * into c from combats where id = p_combat; end if;
  return c;
end; $$;

create function public.end_combat(p_combat uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.combats;
begin
  select * into c from combats where id = p_combat;
  if not found or not public.is_member(c.campaign_id) then raise exception 'Combat introuvable'; end if;
  update combats set active = false, ended_at = now() where id = p_combat and active;
end; $$;

revoke all on function public.start_combat(uuid) from public, anon;
revoke all on function public.next_round(uuid, int) from public, anon;
revoke all on function public.end_combat(uuid) from public, anon;
grant execute on function public.start_combat(uuid) to authenticated;
grant execute on function public.next_round(uuid, int) to authenticated;
grant execute on function public.end_combat(uuid) to authenticated;

-- Le créateur d'une campagne peut la supprimer (fiches, membres et combats partent avec).
create policy "le créateur supprime la campagne" on public.campaigns
  for delete using (created_by = auth.uid());

alter publication supabase_realtime add table public.combats, public.combat_participants;
