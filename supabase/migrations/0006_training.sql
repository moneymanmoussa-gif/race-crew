-- The map is for friends. Nobody can be seen by people they are not friends with, except in the crew of a race they share.
-- Training gets week goals, weeks off, and nudges between friends.

drop function public.save_profile(text, text, int, boolean);
alter table app.profiles drop column open;
-- Friends may nudge me
alter table app.profiles add column nudges boolean not null default true;

create function public.save_profile(p_name text, p_home text, p_level int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_words(p_name);
  insert into app.profiles (id, name, home, level) values (app.uid(), trim(p_name), p_home, p_level)
  on conflict (id) do update set name = excluded.name, home = excluded.home, level = excluded.level;
end $$;

-- Without a code you can only ask people on one of your races.
create or replace function public.ask_friend(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.entries a join app.entries b on b.race_id = a.race_id where a.user_id = app.uid() and b.user_id = p_user)
     and not exists (select 1 from app.friends where from_user = p_user and to_user = app.uid()) then
    raise exception 'nobody_there';
  end if;
  return app.befriend(p_user);
end $$;

-- Sessions a week someone aims for on a race. Empty means every session in the plan.
alter table app.entries add column goal smallint check (goal between 1 and 7);

create function public.set_goal(p_race text, p_goal int) returns void
language sql security definer set search_path = '' as $$
  update app.entries set goal = p_goal where user_id = app.uid() and race_id = p_race;
$$;

-- Weeks someone took off, for an injury or a holiday. They cannot be nudged and keep their streak.
create table app.rests (
  user_id uuid not null references app.profiles (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  primary key (user_id, week)
);
alter table app.rests enable row level security;

create function public.set_rest(p_week date, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_week(p_week);
  if p_on then insert into app.rests values (app.uid(), p_week) on conflict do nothing;
  else delete from app.rests where user_id = app.uid() and week = p_week; end if;
end $$;

create function public.set_nudges(p_on boolean) returns void
language sql security definer set search_path = '' as $$
  update app.profiles set nudges = p_on where id = app.uid();
$$;

-- The last nudge from one friend to another. The words live in the app, so there is nothing to moderate.
create table app.nudges (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  note smallint not null check (note between 0 and 9),
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index on app.nudges (to_user);
create index on app.nudges (race_id);
alter table app.nudges enable row level security;

-- Friends only, about a race they are training for, and once a day.
create function public.send_nudge(p_to uuid, p_race text, p_note int) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not app.are_friends(who, p_to) then raise exception 'not_friends'; end if;
  if not exists (
    select 1 from app.entries e join app.races r on r.id = e.race_id join app.profiles p on p.id = e.user_id
    where e.user_id = p_to and e.race_id = p_race and e.stage in (1, 2) and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date - 1 and p.nudges
      and not exists (select 1 from app.rests x where x.user_id = p_to and x.week > current_date - 7 and x.week <= current_date + 1)
  ) then raise exception 'no_nudge'; end if;
  insert into app.nudges as n (from_user, to_user, race_id, note) values (who, p_to, p_race, p_note)
  on conflict (from_user, to_user) do update set race_id = excluded.race_id, note = excluded.note, seen = false, created_at = now()
    where n.created_at < now() - interval '20 hours';
  if not found then raise exception 'nudged_already'; end if;
end $$;

create function public.close_nudge(p_from uuid) returns void
language sql security definer set search_path = '' as $$
  update app.nudges set seen = true where from_user = p_from and to_user = app.uid();
$$;

create or replace function public.snapshot(p_week date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  return (
    with
    away as (
      select blocked as id from app.blocks where blocker = who
      union select blocker from app.blocks where blocked = who
    ),
    mine as (select race_id, stage, level, goal from app.entries where user_id = who),
    pals as (select f as id from app.friends_of(who) f),
    circle as (select id from pals union select who),
    wall as (
      select p.* from app.posts p
      where p.race_id in (select race_id from mine where stage > 0) and not p.hidden and p.user_id not in (select id from away)
        and not exists (select 1 from app.reports r where r.reporter = who and r.kind = 'post' and r.target = p.id::text)
      order by p.created_at desc limit 200
    ),
    -- A big race can have thousands on it, so this is the most committed 200, plus whoever wrote in the chat.
    crew as (
      (select e.user_id as id from app.entries e
       where e.race_id in (select race_id from mine) and e.user_id <> who and e.user_id not in (select id from away)
       group by e.user_id order by max(e.stage) desc, max(e.changed_at) desc, e.user_id limit 200)
      union select user_id from wall where user_id <> who
    ),
    seen as (
      select p.*, p.id in (select id from pals) as pal from app.profiles p
      where p.id in (select id from pals) or p.id in (select id from crew)
    ),
    acts as (
      select a.* from (
        select e.user_id, 'race|' || e.race_id || '|' || e.stage as item, e.changed_at as happened
        from app.entries e join app.races r on r.id = e.race_id where e.stage > 0 and not r.hidden and e.user_id in (select id from circle)
          -- The medal says it better
          and not (e.stage = 3 and exists (select 1 from app.medals m where m.user_id = e.user_id and m.race_id = e.race_id and m.shown))
        union all
        select c.user_id, 'done|' || c.race_id || '|' || c.week || '|' || c.session, c.created_at
        from app.checkins c join app.races r on r.id = c.race_id where not r.hidden and c.user_id in (select id from circle)
        union all
        select g.user_id, 'gear|' || g.type || '|' || g.slot || '|' || g.item, g.changed_at from app.gear_picks g where g.user_id in (select id from circle)
        union all
        select m.user_id, 'medal|' || m.type || '|' || m.rank || '|' || m.name, m.created_at from app.medals m where m.shown and m.user_id in (select id from circle)
      ) a where a.happened > now() - interval '14 days' order by a.happened desc limit 40
    )
    select jsonb_build_object(
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'code', code, 'nudges', nudges,
                'reviewer', exists (select 1 from app.reviewers where user_id = who)) from app.profiles where id = who),
      'to_check', (select count(*) from app.claims where state = 0 and exists (select 1 from app.reviewers where user_id = who)),
      'private', (select data from app.private_data where user_id = who),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'stage', stage, 'level', level, 'goal', goal)), '[]') from mine),
      'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'week', week, 'session', session) order by week, session), '[]')
                   from app.checkins where user_id = who and week > p_week - 210),
      'rests', (select coalesce(jsonb_agg(week order by week), '[]') from app.rests where user_id = who and week > p_week - 210),
      -- Nudges I have not answered yet, by closing them or by training
      'nudges', (select coalesce(jsonb_agg(jsonb_build_object('from', n.from_user, 'race', n.race_id, 'note', n.note, 'at', n.created_at) order by n.created_at desc), '[]')
                 from app.nudges n join mine e on e.race_id = n.race_id and e.stage in (1, 2)
                 where n.to_user = who and not n.seen and n.created_at > now() - interval '7 days' and n.from_user in (select id from pals)
                   and not exists (select 1 from app.checkins c where c.user_id = who and c.race_id = n.race_id and c.created_at > n.created_at)),
      -- Nudges I sent, and the first session they did afterwards
      'nudged', (select coalesce(jsonb_agg(jsonb_build_object('to', n.to_user, 'race', n.race_id, 'at', n.created_at,
                   'did', (select c.week || '|' || c.session from app.checkins c
                           where c.user_id = n.to_user and c.race_id = n.race_id and c.created_at > n.created_at order by c.created_at limit 1)) order by n.created_at desc), '[]')
                 from app.nudges n where n.from_user = who and n.created_at > now() - interval '7 days' and n.to_user in (select id from pals)),
      'cheers', (select coalesce(jsonb_agg(jsonb_build_object('to', to_user, 'race', race_id)), '[]')
                 from app.cheers where from_user = who and week = p_week),
      'cheered', (select count(*) from app.cheers c where c.to_user = who and c.week = p_week and c.from_user not in (select id from away)),
      'people', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'home', s.home, 'level', s.level, 'friend', s.pal,
          -- Friends see everything here. A crewmate only shows the races you share.
          'races', (select coalesce(jsonb_agg(jsonb_build_object('race', e.race_id, 'stage', e.stage, 'level', e.level, 'goal', e.goal)), '[]') from app.entries e
                    where e.user_id = s.id and (s.pal or e.race_id in (select race_id from mine))),
          'done', (select coalesce(jsonb_object_agg(d.race_id, d.sessions), '{}') from (
                     select race_id, jsonb_agg(session order by session) as sessions from app.checkins c
                     where c.user_id = s.id and c.week = p_week and (s.pal or c.race_id in (select race_id from mine)) group by race_id) d),
          -- How many sessions in each of the seven weeks before this one, and weeks they took off. Friends only.
          'history', (select coalesce(jsonb_object_agg(h.race_id, h.weeks), '{}') from (
                        select k.race_id, jsonb_object_agg(k.week::text, k.n) as weeks from (
                          select race_id, week, count(*) as n from app.checkins
                          where user_id = s.id and s.pal and week < p_week and week >= p_week - 49 group by race_id, week) k group by k.race_id) h),
          'rests', (select coalesce(jsonb_agg(week order by week), '[]') from app.rests where user_id = s.id and s.pal and week >= p_week - 49),
          'nudges', s.pal and s.nudges,
          'gear', (select coalesce(jsonb_object_agg(g.type || '|' || g.slot, g.item), '{}') from app.gear_picks g
                   where g.user_id = s.id and (s.pal or g.type in (
                     select r.type from app.races r join app.entries e on e.race_id = r.id where e.user_id = s.id and r.id in (select race_id from mine)))),
          'medals', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'type', m.type, 'name', m.name, 'date', m.raced_on, 'secs', m.secs, 'rank', m.rank, 'shown', true,
                         'verified', coalesce(k.state = 1, false)) order by m.raced_on desc), '[]')
                     from app.medals m left join app.claims k on k.medal_id = m.id where m.user_id = s.id and m.shown)
        ) order by s.created_at), '[]') from seen s),
      'picks', (select coalesce(jsonb_object_agg(type || '|' || slot, item), '{}') from app.gear_picks where user_id = who),
      'medals', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'type', m.type, 'name', m.name, 'date', m.raced_on, 'secs', m.secs, 'rank', m.rank, 'shown', m.shown, 'race', m.race_id,
                     'goal', m.goal, 'verified', coalesce(k.state = 1, false), 'waiting', coalesce(k.state = 0, false), 'note', k.note) order by m.raced_on desc), '[]')
                 from app.medals m left join app.claims k on k.medal_id = m.id where m.user_id = who),
      'asks', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'home', p.home) order by f.created_at desc), '[]')
               from app.friends f join app.profiles p on p.id = f.from_user where f.to_user = who and f.state = 0),
      -- Someone who was turned down still just sees that they asked.
      'asked', (select coalesce(jsonb_agg(to_user), '[]') from app.friends where from_user = who and state <> 1),
      'plans', (select coalesce(jsonb_agg(jsonb_build_object('from', l.from_user, 'race', l.race_id, 'level', l.level) order by l.created_at desc), '[]')
                from app.plans l join app.races r on r.id = l.race_id
                where l.to_user = who and l.state = 0 and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date and l.from_user in (select id from pals)),
      'sent', (select coalesce(jsonb_agg(jsonb_build_object('to', to_user, 'race', race_id)), '[]') from app.plans where from_user = who),
      'feed', (select coalesce(jsonb_agg(jsonb_build_object('who', a.user_id, 'item', a.item, 'at', a.happened,
                 'fives', (select coalesce(jsonb_agg(h.from_user), '[]') from app.high_fives h
                           where h.to_user = a.user_id and h.item = a.item and h.from_user in (select id from circle)))
               order by a.happened desc), '[]') from acts a),
      'posts', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'race', x.race_id, 'who', x.user_id, 'text', x.body, 'at', x.created_at)
                  order by x.created_at desc), '[]') from wall x),
      'races', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'type', r.type, 'name', r.name, 'label', r.label, 'city', r.city,
                  'start', r.start_date, 'lat', r.lat, 'lon', r.lon, 'mine', coalesce(r.created_by = who, false))), '[]') from (
          select * from app.races
          where added and not hidden and (id in (select race_id from mine) or (start_date >= current_date - 1
            and (created_by is null or created_by not in (select id from away))
            and not exists (select 1 from app.reports q where q.reporter = who and q.kind = 'race' and q.target = app.races.id)))
          order by created_at desc limit 300) r),
      'counts', (select coalesce(jsonb_object_agg(race_id, n), '{}') from (
          select race_id, count(*) as n from app.entries where stage > 0 group by race_id) c),
      'blocked', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name)), '[]')
                  from app.blocks b join app.profiles p on p.id = b.blocked where b.blocker = who)
    )
  );
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('save_profile', 'set_goal', 'set_rest', 'set_nudges', 'send_nudge', 'close_nudge') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
