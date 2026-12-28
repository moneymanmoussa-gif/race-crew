-- Workouts outside the plan, and challenges between friends.

-- A run, ride, swim or gym session that is not in the plan. Friends see it, the race crew does not.
create table app.extras (
  id uuid primary key,
  user_id uuid not null references app.profiles (id) on delete cascade,
  kind text not null check (kind in ('run', 'ride', 'swim', 'gym')),
  day date not null,
  meters int check (meters between 50 and 500000),
  secs int check (secs between 60 and 172800),
  feel smallint check (feel between 1 and 4),
  note text check (char_length(note) between 1 and 140),
  created_at timestamptz not null default now(),
  check (meters is not null or secs is not null)
);
create index on app.extras (user_id, day desc);

-- What kind of session a logged one was, as the app names it, so that only runs count as miles run
alter table app.checkins add column kind text check (kind in ('run', 'ride', 'swim', 'gym'));

-- A challenge runs over whole weeks, Monday to Sunday, so it means the same in every time zone.
create table app.challenges (
  id uuid primary key,
  made_by uuid references app.profiles (id) on delete set null,
  measure text not null check (measure in ('sessions', 'miles', 'time')),
  starts date not null check (extract(isodow from starts) = 1),
  weeks smallint not null check (weeks in (1, 2, 4)),
  -- Set once the scores are final
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index on app.challenges (made_by, created_at desc);

create table app.players (
  challenge_id uuid not null references app.challenges (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  -- 0 asked, 1 in, 2 said no or left
  state smallint not null default 0 check (state between 0 and 2),
  invited_by uuid references app.profiles (id) on delete set null,
  -- Filled in when the challenge is over
  score bigint,
  won boolean not null default false,
  primary key (challenge_id, user_id)
);
create index on app.players (user_id);

alter table app.extras enable row level security;
alter table app.challenges enable row level security;
alter table app.players enable row level security;

-- Helpers ---------------------------------------------------------------

create function app.how(p_meters int, p_secs int, p_feel int, p_note text) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('meters', p_meters, 'secs', p_secs, 'feel', p_feel, 'note', p_note);
$$;

create function app.extras_of(p uuid, p_since date) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'day', day, 'log', app.how(meters, secs, feel, note)) order by day desc, created_at desc), '[]')
  from app.extras where user_id = p and day >= p_since;
$$;

create function app.wins(p uuid) returns int language sql stable set search_path = '' as $$
  select count(*)::int from app.players where user_id = p and won;
$$;

-- Someone's total: how many workouts, meters run, or seconds trained
create function app.score(p uuid, c app.challenges) returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(case c.measure when 'sessions' then 1 when 'time' then x.secs else case when x.kind = 'run' then x.meters end end), 0)::bigint from (
    select kind, meters, secs from app.checkins where user_id = p and week >= c.starts and week < c.starts + c.weeks * 7
    union all
    select kind, meters, secs from app.extras where user_id = p and day >= c.starts and day < c.starts + c.weeks * 7
  ) x;
$$;

-- Fix the scores of challenges that are over. Whoever opens the app first does it for everyone, from a day
-- after the last Sunday, so a late workout still counts wherever someone lives.
create function app.settle(p uuid) returns void language plpgsql set search_path = '' as $$
declare c app.challenges;
begin
  for c in select x.* from app.challenges x join app.players y on y.challenge_id = x.id
           where y.user_id = p and y.state = 1 and x.done_at is null and current_date > x.starts + x.weeks * 7
           for update of x skip locked loop
    update app.players q set score = app.score(q.user_id, c) where q.challenge_id = c.id and q.state = 1;
    update app.players q set won = true from (select max(score) as top, count(*) as n from app.players where challenge_id = c.id and state = 1) b
    where q.challenge_id = c.id and q.state = 1 and b.n > 1 and b.top > 0 and q.score = b.top;
    update app.challenges set done_at = now() where id = c.id;
  end loop;
end $$;

-- What the app can call -------------------------------------------------

drop function public.log_workout(text, date, int, int, int, int, text);
create function public.log_workout(p_race text, p_week date, p_session int, p_kind text, p_meters int, p_secs int, p_feel int, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_words(coalesce(p_note, ''));
  update app.checkins set kind = p_kind, meters = p_meters, secs = p_secs, feel = p_feel, note = nullif(trim(p_note), '')
  where user_id = app.uid() and race_id = p_race and week = p_week and session = p_session;
  if not found then raise exception 'gone'; end if;
end $$;

-- Add a workout outside the plan, or change one.
create function public.save_extra(p_id uuid, p_kind text, p_day date, p_meters int, p_secs int, p_feel int, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if p_day > current_date + 1 or p_day < current_date - 61 then raise exception 'bad_day'; end if;
  perform app.check_words(coalesce(p_note, ''));
  if (select count(*) from app.extras where user_id = who and day = p_day and id <> p_id) >= 6 then raise exception 'too_many'; end if;
  insert into app.extras as x (id, user_id, kind, day, meters, secs, feel, note) values (p_id, who, p_kind, p_day, p_meters, p_secs, p_feel, nullif(trim(p_note), ''))
  on conflict (id) do update set kind = excluded.kind, day = excluded.day, meters = excluded.meters, secs = excluded.secs, feel = excluded.feel, note = excluded.note
    where x.user_id = who;
  if not found then raise exception 'gone'; end if;
end $$;

create function public.delete_extra(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from app.extras where id = p_id and user_id = app.uid();
$$;

-- Ask friends into a challenge I am in. Someone who said no is not asked again.
create function public.invite_challenge(p_id uuid, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not exists (select 1 from app.players y join app.challenges c on c.id = y.challenge_id
                 where c.id = p_id and y.user_id = who and y.state = 1 and c.done_at is null and current_date < c.starts + c.weeks * 7 + 1) then raise exception 'challenge_gone'; end if;
  if exists (select 1 from unnest(p_to) t where not app.are_friends(who, t)) then raise exception 'not_friends'; end if;
  insert into app.players (challenge_id, user_id, invited_by) select distinct p_id, t, who from unnest(p_to) t on conflict do nothing;
  if (select count(*) from app.players where challenge_id = p_id) > 30 then raise exception 'challenge_full'; end if;
end $$;

create function public.start_challenge(p_id uuid, p_measure text, p_starts date, p_weeks int, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  perform app.check_week(p_starts);
  if (select count(*) from app.challenges where made_by = who and created_at > now() - interval '1 day') >= 10 then raise exception 'slow_down'; end if;
  insert into app.challenges (id, made_by, measure, starts, weeks) values (p_id, who, p_measure, p_starts, p_weeks);
  insert into app.players (challenge_id, user_id, state) values (p_id, who, 1);
  perform public.invite_challenge(p_id, p_to);
end $$;

-- Join, say no, or leave. A challenge nobody is in goes away.
create function public.answer_challenge(p_id uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  update app.players y set state = case when p_yes then 1 else 2 end from app.challenges c
  where c.id = p_id and y.challenge_id = c.id and y.user_id = who and c.done_at is null
    and (y.state = 1 or (y.state = 0 and (not p_yes or (current_date < c.starts + c.weeks * 7 + 1 and app.are_friends(who, y.invited_by)))));
  if not found then raise exception 'challenge_gone'; end if;
  delete from app.challenges c where c.id = p_id and not exists (select 1 from app.players where challenge_id = c.id and state = 1);
end $$;

-- A report about a person keeps their latest workout notes, now with those from extra workouts.
create or replace function public.report(p_kind text, p_target text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare proof text;
begin
  if p_kind not in ('post', 'person', 'race') then raise exception 'bad_kind'; end if;
  proof := case p_kind
    when 'post' then (select p.user_id || ': ' || p.body from app.posts p where p.id::text = p_target)
    when 'person' then (select concat_ws(', ', p.name, p.home, (select string_agg(g.item, ', ') from app.gear_picks g where g.user_id = p.id),
      (select string_agg(m.name, ', ') from app.medals m where m.user_id = p.id and m.shown),
      (select string_agg(n.note, ' / ') from (select x.note from (select note, created_at from app.checkins where user_id = p.id union all select note, created_at from app.extras where user_id = p.id) x
        where x.note is not null order by x.created_at desc limit 5) n)) from app.profiles p where p.id::text = p_target)
    else (select r.created_by || ': ' || r.name from app.races r where r.id = p_target and r.added) end;
  if proof is null then raise exception 'gone'; end if;
  insert into app.reports (reporter, kind, target, evidence, reason) values (app.uid(), p_kind, p_target, proof, p_reason)
  on conflict do nothing;
  if (select count(distinct reporter) from app.reports where kind = p_kind and target = p_target and not resolved) >= 3 then
    update app.posts set hidden = true where p_kind = 'post' and id::text = p_target;
    update app.races set hidden = true where p_kind = 'race' and id = p_target and added;
  end if;
end $$;

create or replace function public.snapshot(p_week date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  perform app.settle(who);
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
        select e.user_id, 'race|' || e.race_id || '|' || e.stage as item, e.changed_at as happened, null::jsonb as log
        from app.entries e join app.races r on r.id = e.race_id where e.stage > 0 and not r.hidden and e.user_id in (select id from circle)
          -- The medal says it better
          and not (e.stage = 3 and exists (select 1 from app.medals m where m.user_id = e.user_id and m.race_id = e.race_id and m.shown))
        union all
        select c.user_id, 'done|' || c.race_id || '|' || c.week || '|' || c.session, c.created_at, app.workout(c)
        from app.checkins c join app.races r on r.id = c.race_id where not r.hidden and c.user_id in (select id from circle)
        union all
        select g.user_id, 'gear|' || g.type || '|' || g.slot || '|' || g.item, g.changed_at, null from app.gear_picks g where g.user_id in (select id from circle)
        union all
        select m.user_id, 'medal|' || m.type || '|' || m.rank || '|' || m.name, m.created_at, null from app.medals m where m.shown and m.user_id in (select id from circle)
        union all
        select x.user_id, 'extra|' || x.id || '|' || x.kind, x.created_at, app.how(x.meters, x.secs, x.feel, x.note) from app.extras x where x.user_id in (select id from circle)
        union all
        select q.user_id, 'win|' || c.id || '|' || c.measure || '|' || q.score, c.done_at, null
        from app.players q join app.challenges c on c.id = q.challenge_id where q.won and q.user_id in (select id from circle)
      ) a where a.happened > now() - interval '14 days' order by a.happened desc limit 40
    )
    select jsonb_build_object(
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'code', code, 'nudges', nudges, 'wins', app.wins(who),
                'reviewer', exists (select 1 from app.reviewers where user_id = who)) from app.profiles where id = who),
      'to_check', (select count(*) from app.claims where state = 0 and exists (select 1 from app.reviewers where user_id = who)),
      'private', (select data from app.private_data where user_id = who),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'stage', stage, 'level', level, 'goal', goal)), '[]') from mine),
      'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'week', week, 'session', session, 'log', app.workout(c)) order by week, session), '[]')
                   from app.checkins c where user_id = who and week > p_week - 210),
      'extras', app.extras_of(who, p_week - 210),
      -- Challenges I am in or asked to join, and finished ones for two weeks. Until I join I see which friends are in, not the scores.
      'challenges', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'measure', c.measure, 'starts', c.starts, 'weeks', c.weeks, 'done', c.done_at is not null,
                       'state', y.state, 'from', y.invited_by,
                       'size', (select count(*) from app.players q where q.challenge_id = c.id and q.state = 1),
                       'asked', (select coalesce(jsonb_agg(q.user_id), '[]') from app.players q where q.challenge_id = c.id and q.state = 0),
                       'board', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'won', q.won,
                                   'score', case when y.state = 1 then coalesce(q.score, app.score(p.id, c)) else 0 end) order by p.created_at), '[]')
                                 from app.players q join app.profiles p on p.id = q.user_id
                                 where q.challenge_id = c.id and q.state = 1 and q.user_id not in (select id from away) and (y.state = 1 or q.user_id in (select id from pals)))
                     ) order by c.starts + c.weeks * 7, c.created_at), '[]')
                     from app.players y join app.challenges c on c.id = y.challenge_id
                     where y.user_id = who and ((y.state = 1 and c.starts + c.weeks * 7 > p_week - 14)
                       or (y.state = 0 and c.starts + c.weeks * 7 > p_week and y.invited_by in (select id from pals)))),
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
          -- How their sessions went. Friends only: the crew just sees that they are done.
          'logs', (select coalesce(jsonb_object_agg(c.race_id || '|' || c.week || '|' || c.session, app.workout(c)), '{}') from app.checkins c
                   where c.user_id = s.id and s.pal and c.week >= p_week - 49 and app.workout(c) is not null),
          'extras', case when s.pal then app.extras_of(s.id, p_week - 49) else '[]' end,
          'wins', case when s.pal then app.wins(s.id) else 0 end,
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
      'feed', (select coalesce(jsonb_agg(jsonb_build_object('who', a.user_id, 'item', a.item, 'at', a.happened, 'log', a.log,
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
           where n.nspname = 'public' and p.proname in ('log_workout', 'save_extra', 'delete_extra', 'start_challenge', 'invite_challenge', 'answer_challenge') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
