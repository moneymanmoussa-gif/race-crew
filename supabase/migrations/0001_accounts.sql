-- Race Crew accounts, crews and safety tools.
-- Tables live in the private "app" schema, which the API cannot reach. The app can only
-- call the functions at the bottom, and each one checks who is asking.

create schema if not exists app;
revoke all on schema app from public;

create table app.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  home text not null check (char_length(home) between 1 and 40),
  level smallint not null default 0 check (level in (0, 1)),
  -- true: anyone signed in can see this person on the map. false: only people on the same race.
  open boolean not null default false,
  agreed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Gear, bib numbers and finish times. Only ever returned to their owner.
create table app.private_data (
  user_id uuid primary key references app.profiles (id) on delete cascade,
  data jsonb not null default '{}' check (pg_column_size(data) < 32768)
);

create table app.races (
  id text primary key,
  type text not null check (type in ('hyrox', 'marathon', 'half', 'full', 'mid', 'obstacle', 'ultra')),
  name text not null check (char_length(name) between 1 and 60),
  label text not null check (char_length(label) between 1 and 16),
  city text not null check (char_length(city) between 1 and 60),
  start_date date not null,
  end_date date check (end_date >= start_date),
  lat double precision not null check (lat between -80 and 80),
  lon double precision not null check (lon between -180 and 180),
  added boolean not null default false,
  created_by uuid references app.profiles (id) on delete set null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table app.entries (
  user_id uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  stage smallint not null check (stage between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (user_id, race_id)
);
create index on app.entries (race_id);

create table app.checkins (
  user_id uuid not null,
  race_id text not null,
  week date not null check (extract(isodow from week) = 1),
  session smallint not null check (session between 0 and 9),
  primary key (user_id, race_id, week, session),
  foreign key (user_id, race_id) references app.entries (user_id, race_id) on delete cascade
);

create table app.posts (
  id uuid primary key,
  race_id text not null references app.races (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 240),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on app.posts (race_id, created_at desc);
create index on app.posts (user_id, created_at desc);

create table app.cheers (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  week date not null,
  primary key (from_user, to_user, race_id, week)
);

create table app.blocks (
  blocker uuid not null references app.profiles (id) on delete cascade,
  blocked uuid not null references app.profiles (id) on delete cascade,
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index on app.blocks (blocked);

create table app.reports (
  id bigint generated always as identity primary key,
  reporter uuid references app.profiles (id) on delete set null,
  kind text not null check (kind in ('post', 'person', 'race', 'block')),
  target text not null,
  -- A copy of what was reported, in case it is deleted before review
  evidence text,
  reason text not null check (char_length(reason) between 1 and 200),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (reporter, kind, target)
);

create table app.banned_words (word text primary key);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
end $$;

-- Helpers ---------------------------------------------------------------

create function app.uid() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return auth.uid();
end $$;

create function app.blocked(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

-- Lower-case, undo common letter swaps, and turn punctuation into spaces.
create function app.plain(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(lower(t), '013457@$!', 'oieastasi'), '[^[:alpha:]]+', ' ', 'g');
$$;

create function app.check_words(t text) returns void language plpgsql stable set search_path = '' as $$
begin
  if exists (select 1 from app.banned_words w where ' ' || app.plain(t) || ' ' like '% ' || w.word || ' %') then
    raise exception 'blocked_words';
  end if;
end $$;

create function app.my_stage(p_race text) returns smallint language sql stable set search_path = '' as $$
  select stage from app.entries where user_id = app.uid() and race_id = p_race;
$$;

create function app.check_week(p_week date) returns void language plpgsql stable set search_path = '' as $$
begin
  if extract(isodow from p_week) <> 1 or abs(p_week - current_date) > 8 then raise exception 'bad_week'; end if;
end $$;

-- What the app can call -------------------------------------------------

create function public.save_profile(p_name text, p_home text, p_level int, p_open boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_words(p_name);
  insert into app.profiles (id, name, home, level, open) values (app.uid(), trim(p_name), p_home, p_level, p_open)
  on conflict (id) do update set name = excluded.name, home = excluded.home, level = excluded.level, open = excluded.open;
end $$;

create function public.save_private(p_data jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into app.private_data (user_id, data) values (app.uid(), p_data)
  on conflict (user_id) do update set data = excluded.data;
$$;

create function public.set_stage(p_race text, p_stage int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.races r where r.id = p_race and not r.hidden) then raise exception 'race_gone'; end if;
  insert into app.entries (user_id, race_id, stage) values (app.uid(), p_race, p_stage)
  on conflict (user_id, race_id) do update set stage = excluded.stage;
end $$;

create function public.leave_race(p_race text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.entries where user_id = app.uid() and race_id = p_race;
  -- A race someone added goes away once nobody is on it.
  delete from app.races r where r.id = p_race and r.added and not exists (select 1 from app.entries e where e.race_id = r.id);
end $$;

create function public.set_checkin(p_race text, p_week date, p_session int, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_week(p_week);
  if coalesce(app.my_stage(p_race), 0) = 0 then raise exception 'not_on_race'; end if;
  if p_done then
    insert into app.checkins values (app.uid(), p_race, p_week, p_session) on conflict do nothing;
  else
    delete from app.checkins where user_id = app.uid() and race_id = p_race and week = p_week and session = p_session;
  end if;
end $$;

create function public.add_post(p_id uuid, p_race text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(app.my_stage(p_race), 0) = 0 then raise exception 'not_on_race'; end if;
  if (select count(*) from app.posts where user_id = app.uid() and created_at > now() - interval '5 minutes') >= 10 then
    raise exception 'slow_down';
  end if;
  perform app.check_words(p_body);
  insert into app.posts (id, race_id, user_id, body) values (p_id, p_race, app.uid(), trim(p_body));
end $$;

create function public.delete_post(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from app.posts where id = p_id and user_id = app.uid();
$$;

create function public.send_cheer(p_to uuid, p_race text, p_week date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_week(p_week);
  if coalesce(app.my_stage(p_race), 0) = 0 or app.blocked(app.uid(), p_to)
     or not exists (select 1 from app.entries where user_id = p_to and race_id = p_race) then
    raise exception 'not_on_race';
  end if;
  insert into app.cheers values (app.uid(), p_to, p_race, p_week) on conflict do nothing;
end $$;

create function public.add_race(p_id text, p_type text, p_name text, p_city text, p_start date, p_lat float8, p_lon float8) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_id !~ '^added-[0-9a-f-]{36}$' then raise exception 'bad_id'; end if;
  if p_start < current_date - 1 or p_start > current_date + 1500 then raise exception 'bad_date'; end if;
  if (select count(*) from app.races where created_by = app.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'slow_down';
  end if;
  perform app.check_words(p_name);
  insert into app.races (id, type, name, label, city, start_date, lat, lon, added, created_by)
  values (p_id, p_type, trim(p_name), trim(left(trim(p_name), 16)), p_city, p_start, p_lat, p_lon, true, app.uid());
  insert into app.entries (user_id, race_id, stage) values (app.uid(), p_id, 1);
end $$;

-- Three different people reporting a post or an added race hides it until someone reviews it.
create function public.report(p_kind text, p_target text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare proof text;
begin
  if p_kind not in ('post', 'person', 'race') then raise exception 'bad_kind'; end if;
  proof := case p_kind
    when 'post' then (select p.user_id || ': ' || p.body from app.posts p where p.id::text = p_target)
    when 'person' then (select p.name || ', ' || p.home from app.profiles p where p.id::text = p_target)
    else (select r.created_by || ': ' || r.name from app.races r where r.id = p_target and r.added) end;
  if proof is null then raise exception 'gone'; end if;
  insert into app.reports (reporter, kind, target, evidence, reason) values (app.uid(), p_kind, p_target, proof, p_reason)
  on conflict do nothing;
  if (select count(distinct reporter) from app.reports where kind = p_kind and target = p_target and not resolved) >= 3 then
    update app.posts set hidden = true where p_kind = 'post' and id::text = p_target;
    update app.races set hidden = true where p_kind = 'race' and id = p_target and added;
  end if;
end $$;

create function public.set_block(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_on then
    insert into app.blocks values (app.uid(), p_user) on conflict do nothing;
    -- Apple asks that blocking someone also tells the app's owner.
    insert into app.reports (reporter, kind, target, evidence, reason)
    select app.uid(), 'block', p.id::text, p.name || ', ' || p.home, 'Blocked by another person' from app.profiles p where p.id = p_user
    on conflict do nothing;
  else
    delete from app.blocks where blocker = app.uid() and blocked = p_user;
  end if;
end $$;

-- Removes the sign-in and, through the cascades above, everything the person stored or wrote.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  delete from app.races r where r.added and r.created_by = who
    and not exists (select 1 from app.entries e where e.race_id = r.id and e.user_id <> who);
  delete from auth.users where id = who;
end $$;

-- Everything the signed-in person may see, in one call.
create function public.snapshot(p_week date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  return (
    with
    away as (
      select blocked as id from app.blocks where blocker = who
      union select blocker from app.blocks where blocked = who
    ),
    mine as (select race_id, stage from app.entries where user_id = who),
    crew as (
      select distinct e.user_id as id from app.entries e
      where e.race_id in (select race_id from mine) and e.user_id <> who and e.user_id not in (select id from away)
    ),
    strangers as (
      select id from app.profiles
      where open and id <> who and id not in (select id from away) and id not in (select id from crew)
      order by created_at desc limit 500
    ),
    seen as (select p.* from app.profiles p where p.id in (select id from crew) or p.id in (select id from strangers))
    select jsonb_build_object(
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'open', open) from app.profiles where id = who),
      'private', (select data from app.private_data where user_id = who),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'stage', stage)), '[]') from mine),
      'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'session', session)), '[]')
                   from app.checkins where user_id = who and week = p_week),
      'cheers', (select coalesce(jsonb_agg(jsonb_build_object('to', to_user, 'race', race_id)), '[]')
                 from app.cheers where from_user = who and week = p_week),
      'cheered', (select count(*) from app.cheers c where c.to_user = who and c.week = p_week and c.from_user not in (select id from away)),
      'people', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'home', s.home, 'level', s.level,
          -- Someone who is not open only shows the races you share.
          'races', (select coalesce(jsonb_agg(jsonb_build_object('race', e.race_id, 'stage', e.stage)), '[]') from app.entries e
                    where e.user_id = s.id and (s.open or e.race_id in (select race_id from mine))),
          'done', (select coalesce(jsonb_object_agg(d.race_id, d.n), '{}') from (
                     select race_id, count(*) as n from app.checkins c
                     where c.user_id = s.id and c.week = p_week and c.race_id in (select race_id from mine) group by race_id) d)
        ) order by s.created_at), '[]') from seen s),
      'posts', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'race', x.race_id, 'who', x.user_id, 'text', x.body, 'at', x.created_at)
                  order by x.created_at desc), '[]') from (
          select p.* from app.posts p
          where p.race_id in (select race_id from mine where stage > 0) and not p.hidden and p.user_id not in (select id from away)
            and not exists (select 1 from app.reports r where r.reporter = who and r.kind = 'post' and r.target = p.id::text)
          order by p.created_at desc limit 200) x),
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

-- Only signed-in people may call these, and nothing else in "public" is ours.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('save_profile', 'save_private', 'set_stage', 'leave_race', 'set_checkin',
             'add_post', 'delete_post', 'send_cheer', 'add_race', 'report', 'set_block', 'delete_account', 'snapshot') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
