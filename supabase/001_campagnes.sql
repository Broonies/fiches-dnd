-- =====================================================================
-- 001 — Campagnes, membres et fiches de personnage
-- À coller dans Supabase : SQL Editor → New query → Run.
-- Pour annuler : 001_campagnes_annulation.sql
--
-- Principe de sécurité (connexion par pseudo + code de campagne) :
--   * chaque appareil reçoit un compte anonyme Supabase (aucun e-mail, aucun mot de passe) ;
--   * on entre dans une campagne avec son code et un pseudo ;
--   * tous les membres d'une campagne voient toutes ses fiches ;
--   * seul l'appareil qui a créé une fiche peut la modifier ou la supprimer ;
--   * personne ne voit les campagnes dont il ne connaît pas le code.
-- =====================================================================

create table public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  name        text not null check (char_length(name) between 1 and 80),
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.members (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pseudo      text not null check (char_length(pseudo) between 1 and 40),
  role        text not null default 'joueur' check (role in ('joueur', 'mj')),
  joined_at   timestamptz not null default now(),
  primary key (campaign_id, user_id),
  unique (campaign_id, pseudo)
);

create table public.characters (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,
  portrait    text,
  updated_at  timestamptz not null default now()
);
create index characters_campaign_idx on public.characters(campaign_id);

-- Appartenance à une campagne (security definer : évite la récursion des règles RLS).
create function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where campaign_id = c and user_id = auth.uid());
$$;

alter table public.campaigns  enable row level security;
alter table public.members    enable row level security;
alter table public.characters enable row level security;

create policy "membres voient la campagne" on public.campaigns
  for select using (public.is_member(id));

create policy "membres voient les membres" on public.members
  for select using (public.is_member(campaign_id));
create policy "chacun modifie son pseudo" on public.members
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "chacun peut quitter" on public.members
  for delete using (user_id = auth.uid());

create policy "membres voient les fiches" on public.characters
  for select using (public.is_member(campaign_id));
create policy "membres créent leurs fiches" on public.characters
  for insert with check (owner = auth.uid() and public.is_member(campaign_id));
create policy "propriétaire modifie sa fiche" on public.characters
  for update using (owner = auth.uid()) with check (owner = auth.uid() and public.is_member(campaign_id));
create policy "propriétaire supprime sa fiche" on public.characters
  for delete using (owner = auth.uid());

-- Date de modification tenue à jour par la base.
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
create trigger characters_touch before update on public.characters
  for each row execute function public.touch_updated_at();

-- Créer une campagne : génère un code à 6 caractères et inscrit le créateur.
create function public.create_campaign(p_name text, p_pseudo text, p_role text default 'joueur')
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare c public.campaigns; k text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  loop
    -- 6 caractères sans 0/O ni 1/I pour éviter les confusions à l'oral.
    k := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
          from generate_series(1, 6));
    exit when not exists (select 1 from campaigns where code = k);
  end loop;
  insert into campaigns (code, name, created_by) values (k, trim(p_name), auth.uid()) returning * into c;
  insert into members (campaign_id, user_id, pseudo, role) values (c.id, auth.uid(), trim(p_pseudo), p_role);
  return c;
end; $$;

-- Rejoindre une campagne avec son code (ou changer de pseudo/rôle si on y est déjà).
create function public.join_campaign(p_code text, p_pseudo text, p_role text default 'joueur')
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare c public.campaigns;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into c from campaigns where code = upper(trim(p_code));
  if not found then raise exception 'Code de campagne inconnu'; end if;
  insert into members (campaign_id, user_id, pseudo, role) values (c.id, auth.uid(), trim(p_pseudo), p_role)
    on conflict (campaign_id, user_id) do update set pseudo = excluded.pseudo, role = excluded.role;
  return c;
end; $$;

revoke all on function public.create_campaign(text, text, text) from public, anon;
revoke all on function public.join_campaign(text, text, text) from public, anon;
grant execute on function public.create_campaign(text, text, text) to authenticated;
grant execute on function public.join_campaign(text, text, text) to authenticated;

-- Mises à jour en direct des fiches et des membres.
alter publication supabase_realtime add table public.characters, public.members;
