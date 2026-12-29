-- Comparing with faster people. Nobody is in it unless they switched it on, and the app only offers that to adults.

-- When they switched it on. Empty means off.
alter table app.profiles add column compare_since timestamptz;
create index on app.profiles (id) where compare_since is not null;
create index on app.medals (type, secs) where shown;

create function public.set_compare(p_on boolean) returns void
language sql security definer set search_path = '' as $$
  update app.profiles set compare_since = case when p_on then coalesce(compare_since, now()) end where id = app.uid();
$$;

-- The gold times in src/lib/medals.ts. A test keeps the two the same.
create function app.gold_time(p_type text, p_field text) returns int language sql immutable set search_path = '' as $$
  select case p_type
    when 'hyrox' then case p_field when 'm' then 4260 else 4740 end
    when 'marathon' then case p_field when 'm' then 12180 else 13800 end
    when 'half' then case p_field when 'm' then 6060 else 7020 end
    when 'mid' then case p_field when 'm' then 17700 else 19620 end
    when 'full' then case p_field when 'm' then 36600 else 40020 end
  end;
$$;

-- Medals that may stand next to a stranger's: shown, not from a private race, and nothing as fast as gold that nobody checked.
create function app.fair_medals(p uuid) returns table (id uuid, type text, name text, raced_on date, secs int, rank smallint, verified boolean, field text)
language sql stable set search_path = '' as $$
  select x.id, x.type, x.name, x.raced_on, x.secs, x.rank, x.verified, x.field from (
    select m.id, m.type, m.name, m.raced_on, m.secs, m.rank, coalesce(k.state = 1, false) as verified,
      case when k.state = 1 and k.field is not null then k.field else (select nullif(d.data ->> 'division', '') from app.private_data d where d.user_id = p) end as field
    from app.medals m left join app.claims k on k.medal_id = m.id left join app.races r on r.id = m.race_id
    where m.user_id = p and m.shown and not coalesce(r.private or r.hidden, false)
  ) x
  where x.verified or x.secs is null or app.gold_time(x.type, x.field) is null or x.secs > app.gold_time(x.type, x.field);
$$;

-- People who let others compare, for one kind of race. `top` is checked gold and elite, the fastest first.
-- `near` is whoever is just ahead of p_secs, by up to 15%, the closest first. Obstacle and ultra courses differ too much to compare
-- times, so there `top` is who has the most checked finishes.
create function public.athletes(p_type text, p_field text, p_secs int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  who uuid := app.uid();
  timed boolean := app.gold_time(p_type, 'm') is not null;
begin
  return (
    with best as (
      select distinct on (p.id) p.id, p.name, p.home, f.name as race, f.raced_on, f.secs, f.rank, f.verified, f.field,
        count(*) filter (where f.verified) over (partition by p.id) as finishes
      from app.profiles p cross join lateral app.fair_medals(p.id) f
      where p.compare_since is not null and p.id <> who and not app.blocked(who, p.id) and f.type = p_type
        and (not timed or (f.secs is not null and (p_field is null or f.field = p_field)))
      order by p.id, case when timed then f.secs end, f.verified desc, f.raced_on desc
    ),
    line as (
      select b.id, b.secs, b.finishes, b.raced_on, b.rank, b.verified, jsonb_build_object('id', b.id, 'name', b.name, 'home', b.home, 'friend', app.are_friends(who, b.id),
        'race', b.race, 'date', b.raced_on, 'secs', b.secs, 'rank', b.rank, 'verified', b.verified, 'field', b.field, 'finishes', b.finishes) as j from best b
    )
    select jsonb_build_object(
      'top', case when timed
        then (select coalesce(jsonb_agg(t.j order by t.secs, t.id), '[]') from (select * from line where verified and rank >= 3 order by secs, id limit 25) t)
        else (select coalesce(jsonb_agg(t.j order by t.finishes desc, t.raced_on desc, t.id), '[]') from (select * from line where finishes > 0 order by finishes desc, raced_on desc, id limit 25) t) end,
      'near', (select coalesce(jsonb_agg(t.j order by t.secs desc, t.id), '[]') from (select * from line where timed and secs between p_secs * 0.85 and p_secs order by secs desc, id limit 10) t)
    )
  );
end $$;

-- One person to compare with: a friend, or someone who lets others. Only full weeks that are over, so nobody learns
-- what they are doing now, and never notes or how it felt. A session for a race I may not see only says what kind it was.
create function public.athlete(p_user uuid, p_week date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  who uuid := app.uid();
  p app.profiles;
  pal boolean := app.are_friends(who, p_user);
  until date := least(p_week, date_trunc('week', current_date)::date);
begin
  perform app.check_week(p_week);
  select * into p from app.profiles where id = p_user;
  if p.id is null or p.id = who or app.blocked(who, p_user) or not (pal or p.compare_since is not null) then raise exception 'athlete_gone'; end if;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'home', p.home, 'friend', pal,
    -- The race they chose to train for first, or else the one they have trained for most. Empty when I may not see that one.
    'main', (select t.id from (
               select r.id, r.hidden from app.entries e join app.races r on r.id = e.race_id
               where e.user_id = p.id and e.stage in (1, 2) and coalesce(r.end_date, r.start_date) >= current_date
               order by r.id is not distinct from app.main_of(p.id) desc,
                 (select count(*) from app.checkins c where c.user_id = p.id and c.race_id = r.id and c.week < until and c.week >= until - 56) desc, r.start_date, r.id
               limit 1) t where not t.hidden and app.sees_race(who, t.id)),
    'gear', (select coalesce(jsonb_object_agg(g.type || '|' || g.slot, g.item), '{}') from app.gear_picks g where g.user_id = p.id),
    'medals', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'type', f.type, 'name', f.name, 'date', f.raced_on, 'secs', f.secs, 'rank', f.rank, 'shown', true,
                 'verified', f.verified) order by f.raced_on desc), '[]') from app.fair_medals(p.id) f),
    'sessions', (select coalesce(jsonb_agg(jsonb_build_object('week', c.week, 'kind', c.kind, 'meters', c.meters, 'secs', c.secs)
                   || case when app.sees_race(who, r.id) and not r.hidden then jsonb_build_object('race', r.id, 'level', e.level, 'session', c.session) else '{}' end
                   order by c.week, c.session), '[]')
                 from app.checkins c join app.races r on r.id = c.race_id join app.entries e on e.user_id = c.user_id and e.race_id = c.race_id
                 where c.user_id = p.id and c.week < until and c.week >= until - 56),
    'extras', (select coalesce(jsonb_agg(jsonb_build_object('week', date_trunc('week', x.day)::date, 'kind', x.kind, 'meters', x.meters, 'secs', x.secs) order by x.day), '[]')
               from app.extras x where x.user_id = p.id and x.day < until and x.day >= until - 56)
  );
end $$;

revoke all on function public.set_compare(boolean), public.athletes(text, text, int), public.athlete(uuid, date) from public, anon;
grant execute on function public.set_compare(boolean), public.athletes(text, text, int), public.athlete(uuid, date) to authenticated;

-- Tell me whether I switched it on. This changes one place in snapshot and stops if it is not there.
do $$
declare
  was text := pg_get_functiondef('public.snapshot(date)'::regprocedure);
  spot text := '''nudges'', nudges, ''wins''';
begin
  if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception 'snapshot is not what this expects'; end if;
  execute replace(was, spot, '''nudges'', nudges, ''compare'', compare_since is not null, ''wins''');
end $$;
