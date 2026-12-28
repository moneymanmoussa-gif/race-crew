-- Workouts outside the plan, challenges, good luck messages, comments and meetups. All between friends.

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

-- One good luck message per friend per race. Only the person racing sees it.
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

-- What friends write under something in the feed. `owner` did it, and `item` names it the way high fives do.
create table app.comments (
  id uuid primary key,
  owner uuid not null references app.profiles (id) on delete cascade,
  item text not null check (char_length(item) between 1 and 120),
  user_id uuid not null references app.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 240),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on app.comments (owner, item, created_at desc);
create index on app.comments (user_id, created_at desc);
alter table app.comments enable row level security;

-- Training together at a set time and place. The time is the local time there.
create table app.meets (
  id uuid primary key,
  host uuid not null references app.profiles (id) on delete cascade,
  kind text not null check (kind in ('run', 'ride', 'swim', 'gym')),
  day date not null,
  at time not null,
  place text not null check (char_length(place) between 1 and 60),
  note text check (char_length(note) between 1 and 140),
  created_at timestamptz not null default now()
);
create index on app.meets (host, created_at desc);
create table app.meet_guests (
  meet_id uuid not null references app.meets (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  -- 0 asked, 1 going, 2 not going
  state smallint not null default 0 check (state between 0 and 2),
  primary key (meet_id, user_id)
);
create index on app.meet_guests (user_id);
alter table app.meets enable row level security;
alter table app.meet_guests enable row level security;

alter table app.reports drop constraint reports_kind_check;
alter table app.reports add constraint reports_kind_check check (kind in ('post', 'person', 'race', 'block', 'comment'));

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

-- When two people stop being friends, what they wrote to each other and their shared meetups go too.
create function app.part(a uuid, b uuid) returns void language sql set search_path = '' as $$
  delete from app.comments where (owner = a and user_id = b) or (owner = b and user_id = a);
  delete from app.wishes where (from_user = a and to_user = b) or (from_user = b and to_user = a);
  delete from app.meet_guests g using app.meets m where m.id = g.meet_id and ((m.host = a and g.user_id = b) or (m.host = b and g.user_id = a));
$$;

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
  -- The feed names an extra by its kind, so what friends said moves along when that changes.
  update app.comments set item = 'extra|' || p_id || '|' || p_kind where owner = who and item like 'extra|' || p_id || '|%';
  update app.high_fives set item = 'extra|' || p_id || '|' || p_kind where to_user = who and item like 'extra|' || p_id || '|%';
end $$;

create function public.delete_extra(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from app.comments where owner = app.uid() and item like 'extra|' || p_id || '|%';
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

-- Write under something a friend did, or answer under my own.
create function public.add_comment(p_id uuid, p_owner uuid, p_item text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if p_owner <> who and not app.are_friends(who, p_owner) then raise exception 'not_friends'; end if;
  if (select count(*) from app.comments where user_id = who and created_at > now() - interval '5 minutes') >= 20 then raise exception 'slow_down'; end if;
  perform app.check_words(p_text);
  insert into app.comments (id, owner, item, user_id, body) values (p_id, p_owner, p_item, who, trim(p_text));
end $$;

-- My own, or any under something I did
create function public.delete_comment(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from app.comments where id = p_id and app.uid() in (user_id, owner);
$$;

create function public.plan_meet(p_id uuid, p_kind text, p_day date, p_time time, p_place text, p_note text, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if p_day < current_date - 1 or p_day > current_date + 62 then raise exception 'bad_meet_day'; end if;
  if cardinality(p_to) not between 1 and 30 or exists (select 1 from unnest(p_to) t where not app.are_friends(who, t)) then raise exception 'not_friends'; end if;
  if (select count(*) from app.meets where host = who and created_at > now() - interval '1 day') >= 10 then raise exception 'slow_down'; end if;
  perform app.check_words(concat_ws(' ', p_place, p_note));
  insert into app.meets (id, host, kind, day, at, place, note) values (p_id, who, p_kind, p_day, p_time, trim(p_place), nullif(trim(p_note), ''));
  insert into app.meet_guests (meet_id, user_id) select distinct p_id, t from unnest(p_to) t;
end $$;

create function public.answer_meet(p_id uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  update app.meet_guests g set state = case when p_yes then 1 else 2 end from app.meets m
  where m.id = p_id and g.meet_id = m.id and g.user_id = who and m.day >= current_date - 1 and app.are_friends(who, m.host);
  if not found then raise exception 'meet_gone'; end if;
end $$;

create function public.cancel_meet(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from app.meets where id = p_id and host = app.uid();
$$;

create or replace function public.set_block(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_on then
    insert into app.blocks values (app.uid(), p_user) on conflict do nothing;
    -- Blocking also ends the friendship, and any request or plan between you.
    delete from app.friends where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    delete from app.plans where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    delete from app.high_fives where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    perform app.part(app.uid(), p_user);
    -- Apple asks that blocking someone also tells the app's owner.
    insert into app.reports (reporter, kind, target, evidence, reason)
    select app.uid(), 'block', p.id::text, p.name || ', ' || p.home, 'Blocked by another person' from app.profiles p where p.id = p_user
    on conflict do nothing;
  else
    delete from app.blocks where blocker = app.uid() and blocked = p_user;
  end if;
end $$;

create or replace function public.remove_friend(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  delete from app.friends where state = 1 and ((from_user = who and to_user = p_user) or (from_user = p_user and to_user = who));
  if found then
    delete from app.plans where (from_user = who and to_user = p_user) or (from_user = p_user and to_user = who);
    delete from app.high_fives where (from_user = who and to_user = p_user) or (from_user = p_user and to_user = who);
    perform app.part(who, p_user);
  end if;
end $$;

-- A report about a person keeps the latest things they wrote.
create or replace function public.report(p_kind text, p_target text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare proof text;
begin
  if p_kind not in ('post', 'person', 'race', 'comment') then raise exception 'bad_kind'; end if;
  proof := case p_kind
    when 'post' then (select p.user_id || ': ' || p.body from app.posts p where p.id::text = p_target)
    when 'comment' then (select m.user_id || ': ' || m.body from app.comments m where m.id::text = p_target)
    when 'person' then (select concat_ws(', ', p.name, p.home, (select string_agg(g.item, ', ') from app.gear_picks g where g.user_id = p.id),
      (select string_agg(m.name, ', ') from app.medals m where m.user_id = p.id and m.shown),
      (select string_agg(n.note, ' / ') from (select x.note from (select note, created_at from app.checkins where user_id = p.id union all select note, created_at from app.extras where user_id = p.id) x
        where x.note is not null order by x.created_at desc limit 5) n),
      (select string_agg(n.body, ' / ') from (select w.body from app.wishes w where w.from_user = p.id order by w.created_at desc limit 5) n),
      (select string_agg(n.body, ' / ') from (select m.body from app.comments m where m.user_id = p.id order by m.created_at desc limit 5) n),
      (select string_agg(n.body, ' / ') from (select concat_ws(': ', m.place, m.note) as body from app.meets m where m.host = p.id order by m.created_at desc limit 3) n)) from app.profiles p where p.id::text = p_target)
    else (select r.created_by || ': ' || r.name from app.races r where r.id = p_target and r.added) end;
  if proof is null then raise exception 'gone'; end if;
  insert into app.reports (reporter, kind, target, evidence, reason) values (app.uid(), p_kind, p_target, proof, p_reason)
  on conflict do nothing;
  if (select count(distinct reporter) from app.reports where kind = p_kind and target = p_target and not resolved) >= 3 then
    update app.posts set hidden = true where p_kind = 'post' and id::text = p_target;
    update app.comments set hidden = true where p_kind = 'comment' and id::text = p_target;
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
      -- Meetups I host, am going to or am asked to. `size` also counts anyone I cannot see.
      'meets', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'day', m.day, 'time', to_char(m.at, 'HH24:MI'), 'place', m.place, 'note', m.note,
                  'host', m.host, 'state', case when m.host = who then 1 else g.state end,
                  'size', 1 + (select count(*) from app.meet_guests q where q.meet_id = m.id and q.state = 1),
                  'going', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.id <> m.host, p.created_at), '[]') from app.profiles p
                            where p.id not in (select id from away) and (p.id = m.host or p.id in (select q.user_id from app.meet_guests q where q.meet_id = m.id and q.state = 1))),
                  'asked', case when m.host = who then (select coalesce(jsonb_agg(q.user_id), '[]') from app.meet_guests q where q.meet_id = m.id and q.state = 0) else '[]' end
                ) order by m.day, m.at), '[]')
                from app.meets m left join app.meet_guests g on g.meet_id = m.id and g.user_id = who
                where m.day >= current_date - 1 and (m.host = who or (g.state in (0, 1) and m.host in (select id from pals)))),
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
                           where h.to_user = a.user_id and h.item = a.item and h.from_user in (select id from circle)),
                 -- Like high fives: from me, my friends, and whoever did it
                 'comments', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'who', m.user_id, 'text', m.body, 'at', m.created_at) order by m.created_at), '[]') from (
                                select k.* from app.comments k
                                where k.owner = a.user_id and k.item = a.item and not k.hidden and k.user_id in (select id from circle)
                                  and not exists (select 1 from app.reports r where r.reporter = who and r.kind = 'comment' and r.target = k.id::text)
                                order by k.created_at desc limit 50) m))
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
           where n.nspname = 'public' and p.proname in ('log_workout', 'save_extra', 'delete_extra', 'start_challenge', 'invite_challenge', 'answer_challenge',
             'wish_luck', 'add_comment', 'delete_comment', 'plan_meet', 'answer_meet', 'cancel_meet') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
