-- Closes the gaps found in the December 2026 review, records who agreed to which terms, and lets people get a copy of their data.

-- Two tables missed the row security the others have. Nobody could reach them, but every lock should be on.
alter table app.club_members enable row level security;
alter table app.race_guests enable row level security;

-- Without these, deleting an account or a race reads whole tables.
create index on app.cheers (race_id);
create index on app.players (invited_by);
create index on app.profiles (main_race);
create index on app.race_guests (invited_by);
create index on app.races (created_by);

-- The word filter ----------------------------------------------------------

-- Letters nobody can see are dropped first, so they cannot split a word. A number with no letters in it is a number: 455 meters
-- and 5/5 are not words. It becomes a #, so the letters on either side of it are not read as one word either.
create or replace function app.plain(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(regexp_replace(
      lower(regexp_replace(t, '[' || chr(173) || chr(8203) || '-' || chr(8207) || chr(8288) || chr(65279) || ']', '', 'g')),
      '(?<![[:alnum:]@$!])[@$!]*[0-9][0-9@$!]*(?![[:alnum:]@$!])', ' # ', 'g'),
    '013457@$!', 'oieastasi'), '[^[:alpha:]#]+', ' ', 'g');
$$;

-- "b.a.d" and "b a d" are read as "bad" too.
create or replace function app.check_words(t text) returns void language plpgsql stable set search_path = '' as $$
declare
  plain text := ' ' || app.plain(t) || ' ';
  glued text := regexp_replace(plain, '(?<= [[:alpha:]]) (?=[[:alpha:]] )', '', 'g');
begin
  if exists (select 1 from app.banned_words w where plain like '% ' || w.word || ' %' or glued like '% ' || w.word || ' %') then
    raise exception 'blocked_words';
  end if;
end $$;

-- A place is words. Anything with digits, an @ or a slash is a message in disguise.
create function app.check_place(t text) returns void language plpgsql stable set search_path = '' as $$
begin
  if t ~ '[0-9@/:<>]' then raise exception 'bad_place'; end if;
  perform app.check_words(t);
end $$;

create or replace function public.save_profile(p_name text, p_home text, p_level int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_name !~ '[[:alnum:]]' then raise exception 'bad_name'; end if;
  perform app.check_words(p_name);
  perform app.check_place(p_home);
  insert into app.profiles (id, name, home, level) values (app.uid(), trim(p_name), p_home, p_level)
  on conflict (id) do update set name = excluded.name, home = excluded.home, level = excluded.level;
end $$;

create or replace function public.add_race(p_id text, p_type text, p_name text, p_city text, p_start date, p_lat float8, p_lon float8, p_private boolean, p_note text, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare extra text := nullif(trim(coalesce(p_note, '')), '');
begin
  if p_id !~ '^added-[0-9a-f-]{36}$' then raise exception 'bad_id'; end if;
  if p_start < current_date - 1 or p_start > current_date + 1500 then raise exception 'bad_date'; end if;
  if (select count(*) from app.races where created_by = app.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'slow_down';
  end if;
  perform app.check_words(p_name);
  perform app.check_place(p_city);
  if extra is not null then perform app.check_words(extra); end if;
  insert into app.races (id, type, name, label, city, start_date, lat, lon, added, created_by, private, note)
  values (p_id, p_type, trim(p_name), trim(left(trim(p_name), 16)), p_city, p_start, p_lat, p_lon, true, app.uid(), p_private, extra);
  insert into app.entries (user_id, race_id, stage, level) values (app.uid(), p_id, 1, (select level from app.profiles where id = app.uid()));
  if p_private and cardinality(p_to) > 0 then perform app.invite_to(p_id, p_to); end if;
end $$;

-- Limits nobody meets by using the app --------------------------------------

create or replace function public.set_pick(p_type text, p_slot text, p_item text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if coalesce(trim(p_item), '') = '' then
    delete from app.gear_picks where user_id = who and type = p_type and slot = p_slot;
    return;
  end if;
  -- The app has 45 kinds of gear.
  if (select count(*) from app.gear_picks where user_id = who and not (type = p_type and slot = p_slot)) >= 100 then raise exception 'slow_down'; end if;
  perform app.check_words(p_item);
  insert into app.gear_picks as g (user_id, type, slot, item) values (who, p_type, p_slot, trim(p_item))
  on conflict (user_id, type, slot) do update set item = excluded.item, changed_at = case when g.item = excluded.item then g.changed_at else now() end;
end $$;

create or replace function public.high_five(p_to uuid, p_item text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not app.are_friends(who, p_to) then raise exception 'not_friends'; end if;
  if p_on then
    if (select count(*) from app.high_fives where from_user = who and created_at > now() - interval '1 day') >= 300 then raise exception 'slow_down'; end if;
    insert into app.high_fives (from_user, to_user, item) values (who, p_to, p_item) on conflict do nothing;
  else delete from app.high_fives where from_user = who and to_user = p_to and item = p_item;
  end if;
end $$;

-- Adults only ----------------------------------------------------------------

do $$
declare
  was text := pg_get_functiondef('public.check_medal(uuid,text,text,date,text,text)'::regprocedure);
  spot text := 'interval ''13 years''';
begin
  if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception 'check_medal is not what this expects'; end if;
  execute replace(was, spot, 'interval ''18 years''');
end $$;

-- Who agreed to what, and when ------------------------------------------------

-- The version is the date in src/lib/legal.ts. Empty for people who joined before this.
alter table app.profiles add column agreed_to text check (agreed_to ~ '^\d{4}-\d\d-\d\d$');

create function public.agree(p_version text) returns void
language sql security definer set search_path = '' as $$
  update app.profiles set agreed_to = p_version, agreed_at = now() where id = app.uid();
$$;

-- This changes one place in snapshot and stops if it is not there.
do $$
declare
  was text := pg_get_functiondef('public.snapshot(date)'::regprocedure);
  spot text := '''compare'', compare_since is not null,';
begin
  if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception 'snapshot is not what this expects'; end if;
  execute replace(was, spot, spot || ' ''agreed'', coalesce(agreed_to, ''''),');
end $$;

-- A copy of my data -----------------------------------------------------------

-- Everything someone gave us or made, in one file. Other people are left out: friends are a number, and nobody learns who blocked them.
create function public.my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  return jsonb_build_object(
    'made', now(),
    'email', (select to_jsonb(u) ->> 'email' from auth.users u where u.id = who),
    'profile', (select to_jsonb(p) - 'id' from app.profiles p where p.id = who),
    'private_notes', (select d.data from app.private_data d where d.user_id = who),
    'races', (select coalesce(jsonb_agg(to_jsonb(e) - 'user_id' || jsonb_build_object('name', r.name)), '[]') from app.entries e join app.races r on r.id = e.race_id where e.user_id = who),
    'sessions', (select coalesce(jsonb_agg(to_jsonb(c) - 'user_id' order by c.week, c.session), '[]') from app.checkins c where c.user_id = who),
    'other_workouts', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id' order by x.day), '[]') from app.extras x where x.user_id = who),
    'weeks_off', (select coalesce(jsonb_agg(w.week order by w.week), '[]') from app.rests w where w.user_id = who),
    'medals', (select coalesce(jsonb_agg(to_jsonb(m) - 'user_id' order by m.raced_on), '[]') from app.medals m where m.user_id = who),
    'result_checks', (select coalesce(jsonb_agg(to_jsonb(k) - 'decided_by' - 'result'), '[]') from app.claims k join app.medals m on m.id = k.medal_id where m.user_id = who),
    'gear', (select coalesce(jsonb_agg(to_jsonb(g) - 'user_id'), '[]') from app.gear_picks g where g.user_id = who),
    'run_clubs', (select coalesce(jsonb_agg(to_jsonb(c) - 'user_id'), '[]') from app.club_members c where c.user_id = who),
    'posts', (select coalesce(jsonb_agg(to_jsonb(p) - 'user_id' order by p.created_at), '[]') from app.posts p where p.user_id = who),
    'comments', (select coalesce(jsonb_agg(jsonb_build_object('text', c.body, 'at', c.created_at) order by c.created_at), '[]') from app.comments c where c.user_id = who),
    'good_luck_messages', (select coalesce(jsonb_agg(jsonb_build_object('race', w.race_id, 'text', w.body, 'at', w.created_at)), '[]') from app.wishes w where w.from_user = who),
    'nudges_sent', (select coalesce(jsonb_agg(jsonb_build_object('race', n.race_id, 'at', n.created_at)), '[]') from app.nudges n where n.from_user = who),
    'plans_sent', (select coalesce(jsonb_agg(jsonb_build_object('race', l.race_id, 'at', l.created_at)), '[]') from app.plans l where l.from_user = who),
    'challenges', (select coalesce(jsonb_agg(jsonb_build_object('counts', c.measure, 'starts', c.starts, 'weeks', c.weeks, 'state', y.state, 'score', y.score, 'won', y.won)), '[]')
                   from app.players y join app.challenges c on c.id = y.challenge_id where y.user_id = who),
    'meetups', (select coalesce(jsonb_agg(to_jsonb(t) - 'host' || jsonb_build_object('hosting', t.host = who)), '[]') from app.meets t
                where t.host = who or exists (select 1 from app.meet_guests g where g.meet_id = t.id and g.user_id = who and g.state = 1)),
    'races_added', (select coalesce(jsonb_agg(to_jsonb(r) - 'created_by'), '[]') from app.races r where r.created_by = who),
    'private_race_invites', (select coalesce(jsonb_agg(jsonb_build_object('race', g.race_id, 'state', g.state, 'at', g.created_at)), '[]') from app.race_guests g where g.user_id = who),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('kind', q.kind, 'reason', q.reason, 'at', q.created_at)), '[]') from app.reports q where q.reporter = who and q.kind <> 'block'),
    'counts', jsonb_build_object(
      'friends', (select count(*) from app.friends_of(who)),
      'people_blocked', (select count(*) from app.blocks b where b.blocker = who),
      'cheers_sent', (select count(*) from app.cheers c where c.from_user = who),
      'high_fives_sent', (select count(*) from app.high_fives h where h.from_user = who)));
end $$;

revoke all on function public.agree(text), public.my_data() from public, anon;
grant execute on function public.agree(text), public.my_data() to authenticated;
