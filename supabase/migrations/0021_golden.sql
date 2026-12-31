-- Golden bibs: everyone gets three to give away, ever. Each is a code that works once, for someone who is new here. They are friends right away, and friends see their name in gold for a year.
-- Whoever gave all three away gets a gold name too.

create table app.golden (
  code text primary key,
  owner uuid not null references app.profiles (id) on delete cascade,
  n smallint not null check (n between 1 and 3),
  -- Empty again when they delete their account, but the bib stays used.
  used_by uuid unique references app.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner, n)
);
alter table app.golden enable row level security;

-- Until when friends see this person's name in gold
alter table app.profiles add column gold_until date;

-- Two characters longer than a friend code, so the two are never mixed up and nobody can guess one
create function app.new_golden_code() returns text language plpgsql volatile set search_path = '' as $$
declare
  letters constant text := 'BCDFGHJKLMNPQRSTVWXYZ23456789';
  bytes bytea;
  made text;
begin
  loop
    bytes := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
    -- Bytes 6 and 8 of a random uuid are not all random, so those are skipped.
    select string_agg(substr(letters, 1 + get_byte(bytes, i) % 29, 1), '' order by i) into made from unnest(array[0, 1, 2, 3, 16, 17, 18, 19]) i;
    exit when not exists (select 1 from app.golden where code = made);
  end loop;
  return made;
end $$;

-- Mine, once I have asked for them. The code is only there while it still works, and who used it only while we are friends.
create function app.golden_of(who uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', g.n, 'code', case when g.used_at is null then g.code end, 'used', g.used_at,
    'who', case when app.are_friends(who, g.used_by) then g.used_by end) order by g.n), '[]')
  from app.golden g where g.owner = who;
$$;

-- Hands out my three the first time I ask.
create function public.golden_bibs() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  insert into app.golden (code, owner, n) select app.new_golden_code(), p.id, i from app.profiles p, generate_series(1, 3) i where p.id = who on conflict (owner, n) do nothing;
  return app.golden_of(who);
end $$;

-- Whose code is this? As in 0016, and now also for a golden bib that has not been used.
create or replace function public.who_invited(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid(); clean text := upper(regexp_replace(p_code, '[^[:alnum:]]', '', 'g')); host uuid; bib app.golden;
begin
  insert into app.code_looks as l (user_id) values (who)
  on conflict (user_id) do update set looks = case when l.day = current_date then l.looks + 1 else 1 end, day = current_date;
  if (select looks from app.code_looks where user_id = who) > 20 then raise exception 'slow_down'; end if;
  select id into host from app.profiles where code = clean;
  if host is null then
    select * into bib from app.golden where code = clean;
    if bib.used_at is not null then raise exception 'golden_used'; end if;
    host := bib.owner;
  end if;
  if host is null or host = who or app.blocked(who, host) then return null; end if;
  -- `gold` is which of the three it is.
  return case when bib.code is null then '{}'::jsonb else jsonb_build_object('gold', bib.n) end || jsonb_build_object('id', host, 'name', (select name from app.profiles where id = host),
    'races', (select coalesce(jsonb_agg(i.race_id order by i.created_at desc), '[]')
              from app.invites i join app.entries e on e.user_id = i.user_id and e.race_id = i.race_id join app.races r on r.id = i.race_id
              where i.user_id = host and e.stage in (1, 2) and not r.private and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date));
end $$;

-- A friend code asks. A golden bib makes friends right away, because whoever gave it picked them.
create or replace function public.add_friend(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid(); clean text := upper(regexp_replace(p_code, '[^[:alnum:]]', '', 'g')); bib app.golden;
begin
  -- Locked, so two people who type it at the same moment cannot both have it
  select * into bib from app.golden where code = clean for update;
  if bib.code is null then return app.befriend((select id from app.profiles where code = clean)); end if;
  if bib.used_at is not null then raise exception 'golden_used'; end if;
  if bib.owner = who then raise exception 'that_is_you'; end if;
  if app.blocked(who, bib.owner) then raise exception 'nobody_there'; end if;
  -- For people who are new: in their first week, and one each
  if not exists (select 1 from app.profiles where id = who and created_at > now() - interval '7 days')
     or exists (select 1 from app.golden where used_by = who) or app.are_friends(who, bib.owner) then
    raise exception 'golden_new';
  end if;
  update app.golden set used_by = who, used_at = now() where code = clean;
  insert into app.friends (from_user, to_user) values (bib.owner, who) on conflict do nothing;
  perform app.befriend(bib.owner);
  update app.profiles set gold_until = (current_date + interval '1 year')::date
  where id = who or (id = bib.owner and (select count(*) from app.golden where owner = bib.owner and used_at is not null) = 3);
  return 'golden';
end $$;

revoke all on function app.new_golden_code(), app.golden_of(uuid), public.golden_bibs(), public.who_invited(text), public.add_friend(text) from public, anon;
grant execute on function public.golden_bibs(), public.who_invited(text), public.add_friend(text) to authenticated;

-- Send it to the app: gold names for me and my friends, and my three. And put them in the copy of my data. Each change is one place, and stops if it is not there.
do $$
declare fn text; spot text; now_is text; was text;
begin
  for fn, spot, now_is in values
    ('public.snapshot(date)', '''main'', app.main_of(who),', '''main'', app.main_of(who), ''gold'', (select g.gold_until from app.profiles g where g.id = who), ''golden'', app.golden_of(who),'),
    ('public.snapshot(date)', '''nudges'', s.pal and s.nudges,', '''nudges'', s.pal and s.nudges, ''gold'', (select g.gold_until from app.profiles g where g.id = s.id and s.pal),'),
    ('public.my_data()', '''private_notes'',', '''golden_bibs'', (select coalesce(jsonb_agg(jsonb_build_object(''number'', g.n, ''code'', g.code, ''used'', g.used_at) order by g.n), ''[]'') from app.golden g where g.owner = who),
    ''private_notes'',')
  loop
    was := pg_get_functiondef(fn::regprocedure);
    if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception '% is not what this expects', fn; end if;
    execute replace(was, spot, now_is);
  end loop;
end $$;
