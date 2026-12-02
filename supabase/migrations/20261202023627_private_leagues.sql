create table public.private_leagues (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  invite_hash text unique check (invite_hash ~ '^[a-f0-9]{64}$')
);

create table public.private_league_members (
  league_id uuid not null references public.private_leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (league_id, user_id)
);
create index private_league_members_by_user on public.private_league_members (user_id, league_id);

create table public.private_league_results (
  encounter_id uuid primary key,
  league_id uuid not null references public.private_leagues (id) on delete cascade,
  winner_id uuid references auth.users (id) on delete set null,
  winner_name text not null,
  participants jsonb not null check (jsonb_typeof(participants) = 'array'),
  finished_at timestamptz not null default now()
);
create index private_league_results_by_date on public.private_league_results (league_id, finished_at desc);
create index private_league_results_by_winner on public.private_league_results (league_id, winner_id);

alter table public.private_leagues enable row level security;
alter table public.private_league_members enable row level security;
alter table public.private_league_results enable row level security;
revoke all on public.private_leagues, public.private_league_members, public.private_league_results
  from public, anon, authenticated;
grant select, update on public.private_leagues to service_role;
grant select on public.private_league_members, public.private_league_results to service_role;
grant select (id, owner_id, name) on public.private_leagues to authenticated;
grant select on public.private_league_members, public.private_league_results to authenticated;

create policy private_league_own_memberships on public.private_league_members
  for select to authenticated using ((select auth.uid()) = user_id);
create policy private_league_member_read on public.private_leagues
  for select to authenticated using (exists (
    select 1 from public.private_league_members m
    where m.league_id = private_leagues.id and m.user_id = (select auth.uid())
  ));
create policy private_league_result_member_read on public.private_league_results
  for select to authenticated using (exists (
    select 1 from public.private_league_members m
    where m.league_id = private_league_results.league_id and m.user_id = (select auth.uid())
  ));

create function public.create_private_league(p_user uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  league uuid;
begin
  insert into public.private_leagues (owner_id, name) values (p_user, p_name) returning id into league;
  insert into public.private_league_members (league_id, user_id) values (league, p_user);
  return league;
end;
$$;

create function public.join_private_league(p_user uuid, p_invite_hash text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  league uuid;
begin
  select id into league from public.private_leagues where invite_hash = p_invite_hash for share;
  if league is null then return null; end if;
  insert into public.private_league_members (league_id, user_id) values (league, p_user)
    on conflict do nothing;
  return league;
end;
$$;

create function public.private_league_standings(p_league uuid)
returns table (name text, wins bigint, "position" bigint)
language sql security definer set search_path = '' as $$
  select coalesce(p.display_name, 'Jogador'), count(r.encounter_id),
    rank() over (order by count(r.encounter_id) desc)
  from public.private_league_members m
  left join public.profiles p on p.id = m.user_id
  left join public.private_league_results r on r.league_id = m.league_id and r.winner_id = m.user_id
  where m.league_id = p_league
  group by m.user_id, p.display_name
  order by 3, 1;
$$;

create function public.record_private_league_result()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  winner jsonb;
  league uuid := (new.state #>> '{league,id}')::uuid;
  encounter uuid := (new.state #>> '{league,encounterId}')::uuid;
begin
  select jsonb_agg(player) into winner
  from jsonb_array_elements(new.state -> 'players') as p(player)
  where not coalesce((player ->> 'left')::boolean, false)
    and not coalesce((player ->> 'kicked')::boolean, false)
    and (player ->> 'stack')::numeric > 0;
  if winner is null or jsonb_array_length(winner) <> 1 then return new; end if;
  winner := winner -> 0;
  if winner ->> 'userId' is null or winner ->> 'bot' is not null then return new; end if;

  insert into public.private_league_results (encounter_id, league_id, winner_id, winner_name, participants)
  select encounter, l.id, u.id, winner ->> 'name', new.state #> '{league,participants}'
  from public.private_leagues l
  left join auth.users u on u.id = (winner ->> 'userId')::uuid
  where l.id = league
  on conflict (encounter_id) do nothing;
  return new;
end;
$$;

-- Só uma atualização da sala que vence a comparação por versão dispara o registro.
create trigger record_private_league_result after update on public.poker_rooms
  for each row when (
    new.state #> '{league,participants}' is not null
    and new.state ->> 'phase' = 'settled'
    and (new.state ->> 'hand')::integer > 0
  ) execute function public.record_private_league_result();

revoke all on function public.create_private_league(uuid, text),
  public.join_private_league(uuid, text), public.private_league_standings(uuid),
  public.record_private_league_result() from public, anon, authenticated;
grant execute on function public.create_private_league(uuid, text),
  public.join_private_league(uuid, text), public.private_league_standings(uuid) to service_role;
