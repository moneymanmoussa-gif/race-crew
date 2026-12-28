-- Gold and elite medals are only given after someone has matched them to the official result.
-- Until then a gold time hangs as silver.

-- The rank the time is worth. `rank` is what actually hangs on the profile.
alter table app.medals add column goal smallint not null default 1 check (goal between 1 and 4);
update app.medals set goal = rank, rank = least(rank, 2);

-- People who may check results. Add someone with:
--   insert into app.reviewers select id from app.profiles where code = 'THEIR-FRIEND-CODE';
create table app.reviewers (user_id uuid primary key references app.profiles (id) on delete cascade);

-- What someone sent us to prove a result. Nobody but reviewers sees it.
-- The full name and birth date are erased as soon as it is decided.
create table app.claims (
  medal_id uuid primary key references app.medals (id) on delete cascade,
  link text check (char_length(link) <= 500),
  full_name text check (char_length(full_name) between 2 and 80),
  born date check (born >= '1900-01-01'),
  bib text check (char_length(bib) between 1 and 12),
  -- The men's or women's field, for races ranked by time
  field text check (field in ('m', 'w')),
  -- 0 waiting, 1 verified, 2 did not match
  state smallint not null default 0 check (state in (0, 1, 2)),
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references app.profiles (id) on delete set null,
  result text generated always as (lower(regexp_replace(link, '^https?://(www\.)?', '', 'i')) || '|' || lower(bib)) stored,
  check (state <> 0 or (link is not null and full_name is not null and born is not null and bib is not null))
);
-- One official result can only belong to one medal.
create unique index on app.claims (result) where state = 1;
create index on app.claims (created_at) where state = 0;
create index on app.claims (decided_by);

alter table app.reviewers enable row level security;
alter table app.claims enable row level security;

-- Same as before, except that the app can only ask for gold or elite, and changing a checked medal undoes the check.
create or replace function public.save_medal(p_id uuid, p_race text, p_type text, p_name text, p_on date, p_secs int, p_rank int, p_shown boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := app.uid();
  r app.races;
  old app.medals;
  same boolean;
begin
  if p_race is not null then
    select * into r from app.races where id = p_race;
    if r.id is null then raise exception 'race_gone'; end if;
    p_type := r.type; p_name := r.name; p_on := r.start_date;
  end if;
  if p_on > current_date + 1 then raise exception 'bad_date'; end if;
  if (select count(*) from app.medals where user_id = who) >= 300 then raise exception 'slow_down'; end if;
  perform app.check_words(p_name);
  select * into old from app.medals where id = p_id and user_id = who;
  same := old.id is not null and old.type = p_type and old.name = trim(p_name) and old.raced_on = p_on and old.goal = p_rank and old.secs is not distinct from p_secs;
  if old.id is not null and not same then delete from app.claims where medal_id = p_id; end if;
  insert into app.medals as m (id, user_id, race_id, type, name, raced_on, secs, goal, rank, shown)
  values (p_id, who, p_race, p_type, trim(p_name), p_on, p_secs, p_rank, case when same then old.rank else least(p_rank, 2) end, p_shown)
  on conflict (id) do update set type = excluded.type, name = excluded.name, raced_on = excluded.raced_on, secs = excluded.secs,
    goal = excluded.goal, rank = excluded.rank, shown = excluded.shown
    where m.user_id = who;
  if not found then raise exception 'gone'; end if;
end $$;

-- Send a medal to be checked, or send it again after it did not match.
create function public.check_medal(p_medal uuid, p_link text, p_name text, p_born date, p_bib text, p_field text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := app.uid();
  m app.medals;
begin
  select * into m from app.medals where id = p_medal and user_id = who for update;
  if m.id is null then raise exception 'gone'; end if;
  if m.goal < 3 and m.type not in ('obstacle', 'ultra') then raise exception 'no_check_needed'; end if;
  if trim(p_link) !~* '^https?://([a-z0-9-]+\.)+[a-z]{2,}(:[0-9]{1,5})?[/?#][^[:space:]]+$' then raise exception 'bad_link'; end if;
  if p_born > current_date - interval '13 years' then raise exception 'too_young'; end if;
  if (select count(*) from app.claims k join app.medals x on x.id = k.medal_id where x.user_id = who and k.created_at > now() - interval '1 day') >= 20 then
    raise exception 'slow_down';
  end if;
  insert into app.claims as k (medal_id, link, full_name, born, bib, field) values (p_medal, trim(p_link), trim(p_name), p_born, trim(p_bib), p_field)
  on conflict (medal_id) do update set link = excluded.link, full_name = excluded.full_name, born = excluded.born, bib = excluded.bib, field = excluded.field,
    state = 0, note = null, created_at = now(), decided_at = null, decided_by = null
    where k.state <> 1;
  if not found then raise exception 'already_checked'; end if;
end $$;

create function app.check_reviewer() returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from app.reviewers where user_id = app.uid()) then raise exception 'not_allowed'; end if;
end $$;

-- Reviewers see the age on race day, never the birth date.
create function public.results_to_check() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.check_reviewer();
  return (
    select coalesce(jsonb_agg(jsonb_build_object('medal', k.medal_id, 'sent', k.created_at, 'person', k.person, 'name', k.full_name, 'age', extract(year from age(k.raced_on, k.born))::int,
      'bib', k.bib, 'link', k.link, 'field', k.field, 'goal', k.goal, 'race', k.race, 'type', k.type, 'date', k.raced_on, 'secs', k.secs,
      -- Another medal uses the same bib at the same kind of race on the same day
      'clash', exists (select 1 from app.claims o join app.medals x on x.id = o.medal_id
                       where o.medal_id <> k.medal_id and o.state < 2 and lower(o.bib) = lower(k.bib) and x.type = k.type and x.raced_on = k.raced_on)
    ) order by k.created_at), '[]')
    from (select c.*, p.name as person, m.goal, m.name as race, m.type, m.raced_on, m.secs
          from app.claims c join app.medals m on m.id = c.medal_id join app.profiles p on p.id = m.user_id
          where c.state = 0 order by c.created_at limit 50) k
  );
end $$;

-- p_sent makes sure the decision is about what the reviewer was looking at, not something sent since.
create function public.review_medal(p_medal uuid, p_sent timestamptz, p_ok boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.check_reviewer();
  begin
    update app.claims set state = case when p_ok then 1 else 2 end, note = case when p_ok then null else p_note end,
      full_name = null, born = null, link = case when p_ok then link end, bib = case when p_ok then bib end, decided_at = now(), decided_by = app.uid()
    where medal_id = p_medal and state = 0 and created_at = p_sent;
  exception when unique_violation then raise exception 'already_claimed';
  end;
  if not found then raise exception 'claim_changed'; end if;
  -- Moves the medal to the top of the friends feed with its new rank.
  if p_ok then update app.medals set rank = case when goal > 2 then goal else rank end, created_at = now() where id = p_medal; end if;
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
      'me', (select jsonb_build_object('name', name, 'home', home, 'level', level, 'open', open, 'code', code,
                'reviewer', exists (select 1 from app.reviewers where user_id = who)) from app.profiles where id = who),
      'to_check', (select count(*) from app.claims where state = 0 and exists (select 1 from app.reviewers where user_id = who)),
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
           where n.nspname = 'public' and p.proname in ('check_medal', 'results_to_check', 'review_medal') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
