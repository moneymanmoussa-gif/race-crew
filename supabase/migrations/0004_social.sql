-- Friends, training plans sent between friends, gear picks, high fives and medals.
-- As before, tables stay in the private "app" schema and the app only calls the functions below.

-- Each race now keeps its own plan level, so a plan can be handed to a friend as it is.
alter table app.entries add column level smallint not null default 0 check (level in (0, 1));
alter table app.entries add column changed_at timestamptz not null default now();
update app.entries e set level = p.level, changed_at = e.created_at from app.profiles p where p.id = e.user_id;
alter table app.checkins add column created_at timestamptz not null default now();

-- A short code to give to friends. No vowels, so it cannot spell anything.
alter table app.profiles add column code text;
create function app.new_code() returns text language plpgsql volatile set search_path = '' as $$
declare
  letters constant text := 'BCDFGHJKLMNPQRSTVWXYZ23456789';
  bytes bytea;
  made text;
begin
  loop
    bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(letters, 1 + get_byte(bytes, i) % 29, 1), '') into made from generate_series(0, 5) i;
    exit when not exists (select 1 from app.profiles where code = made);
  end loop;
  return made;
end $$;
update app.profiles set code = app.new_code();
alter table app.profiles alter column code set default app.new_code(), alter column code set not null, add unique (code);

create table app.friends (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  -- 0 asked, 1 friends, 2 turned down. The person who asked is not told about 2.
  state smallint not null default 0 check (state in (0, 1, 2)),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create unique index on app.friends (least(from_user, to_user), greatest(from_user, to_user));
create index on app.friends (to_user);

create table app.plans (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  level smallint not null check (level in (0, 1)),
  -- 0 waiting, 1 training together, 2 not now
  state smallint not null default 0 check (state in (0, 1, 2)),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, race_id)
);
create index on app.plans (to_user);
create index on app.plans (race_id);

-- What someone uses, by kind of race and kind of gear. Friends and crewmates can see it.
create table app.gear_picks (
  user_id uuid not null references app.profiles (id) on delete cascade,
  type text not null check (type in ('hyrox', 'marathon', 'half', 'full', 'mid', 'obstacle', 'ultra')),
  slot text not null check (slot ~ '^[a-z-]{1,20}$'),
  item text not null check (char_length(item) between 1 and 40),
  changed_at timestamptz not null default now(),
  primary key (user_id, type, slot)
);

create table app.high_fives (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  item text not null check (char_length(item) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (to_user, item, from_user),
  check (from_user <> to_user)
);
create index on app.high_fives (from_user);

-- Races someone has finished, in the app or before it. The time and rank are what they told us.
create table app.medals (
  id uuid primary key,
  user_id uuid not null references app.profiles (id) on delete cascade,
  race_id text references app.races (id) on delete set null,
  type text not null check (type in ('hyrox', 'marathon', 'half', 'full', 'mid', 'obstacle', 'ultra')),
  name text not null check (char_length(name) between 1 and 60),
  raced_on date not null check (raced_on >= '1950-01-01'),
  secs int check (secs between 600 and 400000),
  -- 1 finisher, 2 silver, 3 gold, 4 elite. Worked out in the app from src/lib/medals.ts, so a rank stays as it was earned.
  rank smallint not null check (rank between 1 and 4),
  shown boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, race_id),
  check (rank = 1 or secs is not null)
);
create index on app.medals (race_id);

alter table app.medals enable row level security;
alter table app.friends enable row level security;
alter table app.plans enable row level security;
alter table app.gear_picks enable row level security;
alter table app.high_fives enable row level security;

-- Helpers ---------------------------------------------------------------

create function app.friends_of(p uuid) returns setof uuid language sql stable set search_path = '' as $$
  select case when from_user = p then to_user else from_user end from app.friends where state = 1 and p in (from_user, to_user);
$$;

create function app.are_friends(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.friends where state = 1 and ((from_user = a and to_user = b) or (from_user = b and to_user = a)));
$$;

-- Ask someone, or say yes if they already asked. Returns 'asked' or 'friends'.
create function app.befriend(p_user uuid) returns text language plpgsql set search_path = '' as $$
declare who uuid := app.uid();
begin
  if p_user = who then raise exception 'that_is_you'; end if;
  if p_user is null or app.blocked(who, p_user) then raise exception 'nobody_there'; end if;
  update app.friends set state = 1 where from_user = p_user and to_user = who;
  if found or app.are_friends(who, p_user) then return 'friends'; end if;
  if (select count(*) from app.friends where from_user = who and created_at > now() - interval '1 day') >= 30 then raise exception 'slow_down'; end if;
  insert into app.friends (from_user, to_user) values (who, p_user) on conflict do nothing;
  return 'asked';
end $$;

-- What the app can call -------------------------------------------------

create function public.add_friend(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  return app.befriend((select id from app.profiles where code = upper(regexp_replace(p_code, '[^[:alnum:]]', '', 'g'))));
end $$;

-- Without a code you can only ask people you can already see: on one of your races, or open to everyone.
create function public.ask_friend(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.profiles where id = p_user and open)
     and not exists (select 1 from app.entries a join app.entries b on b.race_id = a.race_id where a.user_id = app.uid() and b.user_id = p_user)
     and not exists (select 1 from app.friends where from_user = p_user and to_user = app.uid()) then
    raise exception 'nobody_there';
  end if;
  return app.befriend(p_user);
end $$;

create function public.answer_friend(p_user uuid, p_yes boolean) returns void
language sql security definer set search_path = '' as $$
  update app.friends set state = case when p_yes then 1 else 2 end where from_user = p_user and to_user = app.uid() and state = 0;
$$;

create function public.remove_friend(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  delete from app.friends where state = 1 and ((from_user = who and to_user = p_user) or (from_user = p_user and to_user = who));
  if found then
    delete from app.plans where (from_user = who and to_user = p_user) or (from_user = p_user and to_user = who);
    delete from app.high_fives where (from_user = who and to_user = p_user) or (from_user = p_user and to_user = who);
  end if;
end $$;

create function public.set_level(p_race text, p_level int) returns void
language sql security definer set search_path = '' as $$
  update app.entries set level = p_level where user_id = app.uid() and race_id = p_race;
$$;

-- Send my plan for a race to friends. Sending again within a day does nothing.
create function public.send_plan(p_race text, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if coalesce(app.my_stage(p_race), 0) = 0 then raise exception 'not_on_race'; end if;
  if cardinality(p_to) > 50 or exists (select 1 from unnest(p_to) t where not app.are_friends(who, t)) then raise exception 'not_friends'; end if;
  insert into app.plans as l (from_user, to_user, race_id, level)
  select who, t, p_race, e.level from (select distinct unnest(p_to) as t) x join app.entries e on e.user_id = who and e.race_id = p_race
  on conflict (from_user, to_user, race_id) do update set level = excluded.level, state = 0, created_at = now()
    where l.created_at < now() - interval '1 day';
end $$;

-- Saying yes puts you on the race with the same plan.
create function public.answer_plan(p_from uuid, p_race text, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid(); lvl smallint;
begin
  update app.plans l set state = case when p_yes then 1 else 2 end from app.races r
  where l.from_user = p_from and l.to_user = who and l.race_id = p_race and l.state = 0 and r.id = l.race_id and not r.hidden
  returning l.level into lvl;
  if lvl is null then raise exception 'plan_gone'; end if;
  if p_yes then
    insert into app.entries as e (user_id, race_id, stage, level) values (who, p_race, 1, lvl)
    on conflict (user_id, race_id) do update set level = excluded.level, stage = greatest(e.stage, 1),
      changed_at = case when e.stage = 0 then now() else e.changed_at end;
  end if;
end $$;

-- An empty item clears the pick.
create function public.set_pick(p_type text, p_slot text, p_item text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if coalesce(trim(p_item), '') = '' then
    delete from app.gear_picks where user_id = who and type = p_type and slot = p_slot;
    return;
  end if;
  perform app.check_words(p_item);
  insert into app.gear_picks as g (user_id, type, slot, item) values (who, p_type, p_slot, trim(p_item))
  on conflict (user_id, type, slot) do update set item = excluded.item, changed_at = case when g.item = excluded.item then g.changed_at else now() end;
end $$;

create function public.high_five(p_to uuid, p_item text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not app.are_friends(who, p_to) then raise exception 'not_friends'; end if;
  if p_on then insert into app.high_fives (from_user, to_user, item) values (who, p_to, p_item) on conflict do nothing;
  else delete from app.high_fives where from_user = who and to_user = p_to and item = p_item;
  end if;
end $$;

-- Add or change a medal. For a race in the app, its name, kind and date come from the race.
create function public.save_medal(p_id uuid, p_race text, p_type text, p_name text, p_on date, p_secs int, p_rank int, p_shown boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := app.uid();
  r app.races;
begin
  if p_race is not null then
    select * into r from app.races where id = p_race;
    if r.id is null then raise exception 'race_gone'; end if;
    p_type := r.type; p_name := r.name; p_on := r.start_date;
  end if;
  if p_on > current_date + 1 then raise exception 'bad_date'; end if;
  if (select count(*) from app.medals where user_id = who) >= 300 then raise exception 'slow_down'; end if;
  perform app.check_words(p_name);
  insert into app.medals as m (id, user_id, race_id, type, name, raced_on, secs, rank, shown)
  values (p_id, who, p_race, p_type, trim(p_name), p_on, p_secs, p_rank, p_shown)
  on conflict (id) do update set type = excluded.type, name = excluded.name, raced_on = excluded.raced_on, secs = excluded.secs, rank = excluded.rank, shown = excluded.shown
    where m.user_id = who;
  if not found then raise exception 'gone'; end if;
end $$;

create function public.delete_medal(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from app.medals where id = p_id and user_id = app.uid();
$$;

-- Changes to what was there ---------------------------------------------

create or replace function public.set_stage(p_race text, p_stage int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.races r where r.id = p_race and not r.hidden) then raise exception 'race_gone'; end if;
  insert into app.entries as e (user_id, race_id, stage, level)
  values (app.uid(), p_race, p_stage, coalesce((select level from app.profiles where id = app.uid()), 0))
  on conflict (user_id, race_id) do update set stage = excluded.stage, changed_at = case when e.stage = excluded.stage then e.changed_at else now() end;
end $$;

create or replace function public.add_race(p_id text, p_type text, p_name text, p_city text, p_start date, p_lat float8, p_lon float8) returns void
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
  insert into app.entries (user_id, race_id, stage, level) values (app.uid(), p_id, 1, (select level from app.profiles where id = app.uid()));
end $$;

create or replace function public.report(p_kind text, p_target text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare proof text;
begin
  if p_kind not in ('post', 'person', 'race') then raise exception 'bad_kind'; end if;
  proof := case p_kind
    when 'post' then (select p.user_id || ': ' || p.body from app.posts p where p.id::text = p_target)
    when 'person' then (select concat_ws(', ', p.name, p.home, (select string_agg(g.item, ', ') from app.gear_picks g where g.user_id = p.id),
      (select string_agg(m.name, ', ') from app.medals m where m.user_id = p.id and m.shown)) from app.profiles p where p.id::text = p_target)
    else (select r.created_by || ': ' || r.name from app.races r where r.id = p_target and r.added) end;
  if proof is null then raise exception 'gone'; end if;
  insert into app.reports (reporter, kind, target, evidence, reason) values (app.uid(), p_kind, p_target, proof, p_reason)
  on conflict do nothing;
  if (select count(distinct reporter) from app.reports where kind = p_kind and target = p_target and not resolved) >= 3 then
    update app.posts set hidden = true where p_kind = 'post' and id::text = p_target;
    update app.races set hidden = true where p_kind = 'race' and id = p_target and added;
  end if;
end $$;

create or replace function public.set_block(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_on then
    insert into app.blocks values (app.uid(), p_user) on conflict do nothing;
    -- Blocking also ends the friendship, and any request or plan between you.
    delete from app.friends where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    delete from app.plans where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    delete from app.high_fives where (from_user = app.uid() and to_user = p_user) or (from_user = p_user and to_user = app.uid());
    -- Apple asks that blocking someone also tells the app's owner.
    insert into app.reports (reporter, kind, target, evidence, reason)
    select app.uid(), 'block', p.id::text, p.name || ', ' || p.home, 'Blocked by another person' from app.profiles p where p.id = p_user
    on conflict do nothing;
  else
    delete from app.blocks where blocker = app.uid() and blocked = p_user;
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
    mine as (select race_id, stage, level from app.entries where user_id = who),
    pals as (select f as id from app.friends_of(who) f),
    circle as (select id from pals union select who),
    crew as (
      select distinct e.user_id as id from app.entries e
      where e.race_id in (select race_id from mine) and e.user_id <> who and e.user_id not in (select id from away)
    ),
    strangers as (
      select id from app.profiles
      where open and id <> who and id not in (select id from away) and id not in (select id from crew) and id not in (select id from pals)
      order by created_at desc limit 500
    ),
    seen as (
      select p.*, p.id in (select id from pals) as pal from app.profiles p
      where p.id in (select id from pals) or p.id in (select id from crew) or p.id in (select id from strangers)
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
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'open', open, 'code', code) from app.profiles where id = who),
      'private', (select data from app.private_data where user_id = who),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'stage', stage, 'level', level)), '[]') from mine),
      'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', race_id, 'session', session)), '[]')
                   from app.checkins where user_id = who and week = p_week),
      'cheers', (select coalesce(jsonb_agg(jsonb_build_object('to', to_user, 'race', race_id)), '[]')
                 from app.cheers where from_user = who and week = p_week),
      'cheered', (select count(*) from app.cheers c where c.to_user = who and c.week = p_week and c.from_user not in (select id from away)),
      'people', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'home', s.home, 'level', s.level, 'friend', s.pal,
          -- Friends see everything here. Someone else who is not open only shows the races you share.
          'races', (select coalesce(jsonb_agg(jsonb_build_object('race', e.race_id, 'stage', e.stage, 'level', e.level)), '[]') from app.entries e
                    where e.user_id = s.id and (s.pal or s.open or e.race_id in (select race_id from mine))),
          'done', (select coalesce(jsonb_object_agg(d.race_id, d.sessions), '{}') from (
                     select race_id, jsonb_agg(session order by session) as sessions from app.checkins c
                     where c.user_id = s.id and c.week = p_week and (s.pal or c.race_id in (select race_id from mine)) group by race_id) d),
          'gear', (select coalesce(jsonb_object_agg(g.type || '|' || g.slot, g.item), '{}') from app.gear_picks g
                   where g.user_id = s.id and (s.pal or g.type in (
                     select r.type from app.races r join app.entries e on e.race_id = r.id where e.user_id = s.id and r.id in (select race_id from mine)))),
          'medals', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'type', m.type, 'name', m.name, 'date', m.raced_on, 'secs', m.secs, 'rank', m.rank, 'shown', true)
                       order by m.raced_on desc), '[]') from app.medals m where m.user_id = s.id and m.shown)
        ) order by s.created_at), '[]') from seen s),
      'picks', (select coalesce(jsonb_object_agg(type || '|' || slot, item), '{}') from app.gear_picks where user_id = who),
      'medals', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'name', name, 'date', raced_on, 'secs', secs, 'rank', rank, 'shown', shown, 'race', race_id)
                   order by raced_on desc), '[]') from app.medals where user_id = who),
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

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('add_friend', 'ask_friend', 'answer_friend', 'remove_friend', 'set_level',
             'send_plan', 'answer_plan', 'set_pick', 'high_five', 'save_medal', 'delete_medal') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
