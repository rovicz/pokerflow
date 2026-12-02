create table public.player_weekly_stats (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  hands_played integer not null check (hands_played >= 0),
  hands_won integer not null check (hands_won between 0 and hands_played),
  primary key (user_id, week_start)
);

alter table public.player_weekly_stats enable row level security;
revoke all on public.player_weekly_stats from public, anon, authenticated, service_role;
grant select on public.player_weekly_stats to authenticated;
create policy player_weekly_stats_select_own on public.player_weekly_stats
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.record_hand_stats(p_entries jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  v_uid uuid;
begin
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    return;
  end if;

  for item in select * from jsonb_array_elements(p_entries) loop
    v_uid := (item ->> 'userId')::uuid;
    if v_uid is null then
      continue;
    end if;

    -- S? grava se o perfil existir (evita erro se conta acabou de ser exclu?da)
    if not exists (select 1 from public.profiles where id = v_uid) then
      continue;
    end if;

    insert into public.player_stats (
      user_id,
      hands_played,
      hands_won,
      matches_played,
      matches_won,
      biggest_pot,
      total_chips_won
    )
    values (
      v_uid,
      greatest(0, coalesce((item ->> 'handsPlayed')::integer, 0)),
      greatest(0, coalesce((item ->> 'handsWon')::integer, 0)),
      greatest(0, coalesce((item ->> 'matchesPlayed')::integer, 0)),
      greatest(0, coalesce((item ->> 'matchesWon')::integer, 0)),
      greatest(0, coalesce((item ->> 'biggestPot')::integer, 0)),
      greatest(0, coalesce((item ->> 'chipsWon')::bigint, 0))
    )
    on conflict (user_id) do update set
      hands_played = public.player_stats.hands_played + excluded.hands_played,
      hands_won = public.player_stats.hands_won + excluded.hands_won,
      matches_played = public.player_stats.matches_played + excluded.matches_played,
      matches_won = public.player_stats.matches_won + excluded.matches_won,
      biggest_pot = greatest(public.player_stats.biggest_pot, excluded.biggest_pot),
      total_chips_won = public.player_stats.total_chips_won + excluded.total_chips_won,
      updated_at = now();
    if item ->> 'settledAt' is not null and (item ->> 'handsPlayed')::integer > 0 then
      insert into public.player_weekly_stats (user_id, week_start, hands_played, hands_won)
      values (
        v_uid,
        date_trunc('week', to_timestamp((item ->> 'settledAt')::double precision / 1000)
          at time zone 'America/Sao_Paulo')::date,
        (item ->> 'handsPlayed')::integer,
        (item ->> 'handsWon')::integer
      )
      on conflict (user_id, week_start) do update set
        hands_played = public.player_weekly_stats.hands_played + excluded.hands_played,
        hands_won = public.player_weekly_stats.hands_won + excluded.hands_won;
    end if;
  end loop;
end;
$$;

revoke all on function public.record_hand_stats(jsonb) from public, anon, authenticated;
grant execute on function public.record_hand_stats(jsonb) to service_role;

notify pgrst, 'reload schema';
