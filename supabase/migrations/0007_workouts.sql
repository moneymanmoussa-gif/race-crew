-- How a session went: distance, time, how it felt and a note. Friends see it. The race crew only sees that it is done.

alter table app.checkins
  add column meters int check (meters between 50 and 500000),
  add column secs int check (secs between 60 and 172800),
  -- 1 easy, 2 strong, 3 hard, 4 a struggle. The words live in the app.
  add column feel smallint check (feel between 1 and 4),
  add column note text check (char_length(note) between 1 and 140);

-- What was logged for a session, or null when it was only ticked off
create function app.workout(c app.checkins) returns jsonb language sql immutable set search_path = '' as $$
  select case when c.meters is not null or c.secs is not null or c.feel is not null or c.note is not null
    then jsonb_build_object('meters', c.meters, 'secs', c.secs, 'feel', c.feel, 'note', c.note) end;
$$;

-- Say how a session went, once it is ticked off. Sending nothing clears it.
create function public.log_workout(p_race text, p_week date, p_session int, p_meters int, p_secs int, p_feel int, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_words(coalesce(p_note, ''));
  update app.checkins set meters = p_meters, secs = p_secs, feel = p_feel, note = nullif(trim(p_note), '')
  where user_id = app.uid() and race_id = p_race and week = p_week and session = p_session;
  if not found then raise exception 'gone'; end if;
end $$;

revoke all on function public.log_workout(text, date, int, int, int, int, text) from public, anon;
grant execute on function public.log_workout(text, date, int, int, int, int, text) to authenticated;

-- A report about a person now keeps their latest workout notes too.
create or replace function public.report(p_kind text, p_target text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare proof text;
begin
  if p_kind not in ('post', 'person', 'race') then raise exception 'bad_kind'; end if;
  proof := case p_kind
    when 'post' then (select p.user_id || ': ' || p.body from app.posts p where p.id::text = p_target)
    when 'person' then (select concat_ws(', ', p.name, p.home, (select string_agg(g.item, ', ') from app.gear_picks g where g.user_id = p.id),
      (select string_agg(m.name, ', ') from app.medals m where m.user_id = p.id and m.shown),
      (select string_agg(n.note, ' / ') from (select c.note from app.checkins c where c.user_id = p.id and c.note is not null order by c.created_at desc limit 5) n)) from app.profiles p where p.id::text = p_target)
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
      ) a where a.happened > now() - interval '14 days' order by a.happened desc limit 40
    )
    select jsonb_build_object(
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'code', code, 'nudges', nudges,
                'reviewer', exists (select 1 from app.reviewers where user_id = who)) from app.profiles where id = who),
      'to_check', (select count(*) from app.claims where state = 0 and exists (select 1 from app.reviewers where user_id = who)),
      'private', (select data from app.private_data where user_id = who),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'stage', stage, 'level', level, 'goal', goal)), '[]') from mine),
      'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'week', week, 'session', session, 'log', app.workout(c)) order by week, session), '[]')
                   from app.checkins c where user_id = who and week > p_week - 210),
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
