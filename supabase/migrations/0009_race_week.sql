-- Good luck messages between friends in race week. Only the person racing sees them.

create table app.wishes (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 140),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, race_id)
);
create index on app.wishes (to_user);
create index on app.wishes (race_id);
alter table app.wishes enable row level security;

-- One message per friend per race. Sending another replaces it.
create function public.wish_luck(p_to uuid, p_race text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not app.are_friends(who, p_to) then raise exception 'not_friends'; end if;
  if not exists (select 1 from app.entries e join app.races r on r.id = e.race_id
                 where e.user_id = p_to and e.race_id = p_race and e.stage in (1, 2) and not r.hidden
                   and r.start_date <= current_date + 8 and coalesce(r.end_date, r.start_date) >= current_date - 1) then raise exception 'not_race_week'; end if;
  perform app.check_words(p_text);
  insert into app.wishes as w (from_user, to_user, race_id, body) values (who, p_to, p_race, trim(p_text))
  on conflict (from_user, to_user, race_id) do update set body = excluded.body;
end $$;
revoke all on function public.wish_luck(uuid, text, text) from public, anon;
grant execute on function public.wish_luck(uuid, text, text) to authenticated;

-- A report about a person keeps their latest good luck messages too.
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
        where x.note is not null order by x.created_at desc limit 5) n),
      (select string_agg(n.body, ' / ') from (select w.body from app.wishes w where w.from_user = p.id order by w.created_at desc limit 5) n)) from app.profiles p where p.id::text = p_target)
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
      -- Good luck messages to me, and mine to friends, until two weeks after the race
      'wishes', (select coalesce(jsonb_agg(jsonb_build_object('from', w.from_user, 'race', w.race_id, 'text', w.body, 'at', w.created_at) order by w.created_at desc), '[]')
                 from app.wishes w join app.races r on r.id = w.race_id
                 where w.to_user = who and coalesce(r.end_date, r.start_date) > current_date - 15 and w.from_user in (select id from pals)),
      'wished', (select coalesce(jsonb_agg(jsonb_build_object('to', w.to_user, 'race', w.race_id, 'text', w.body)), '[]')
                 from app.wishes w join app.races r on r.id = w.race_id
                 where w.from_user = who and coalesce(r.end_date, r.start_date) > current_date - 15 and w.to_user in (select id from pals)),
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
