-- Races that are not public. Only the person who added one can invite people, and nobody else learns that it exists:
-- not from the race list, a friend's profile, the feed, a training plan or the counts.
-- Any added race can also carry a short note, such as where to meet.

alter table app.races
  add column private boolean not null default false,
  add column note text check (char_length(note) between 1 and 300),
  add constraint races_private_added check (added or not private);
create index races_private on app.races (id) where private;

-- 0 asked, 1 joined, 2 said no or left
create table app.race_guests (
  race_id text not null references app.races (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  invited_by uuid not null references app.profiles (id) on delete cascade,
  state smallint not null default 0 check (state in (0, 1, 2)),
  created_at timestamptz not null default now(),
  primary key (race_id, user_id)
);
create index race_guests_user on app.race_guests (user_id);
revoke all on table app.race_guests from public, anon, authenticated;

create function app.sees_race(who uuid, p_race text) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.races r where r.id = p_race and (not r.private or r.created_by = who
    or exists (select 1 from app.entries e where e.race_id = r.id and e.user_id = who)
    or exists (select 1 from app.race_guests g where g.race_id = r.id and g.user_id = who and g.state = 0 and app.are_friends(who, g.invited_by))));
$$;

-- Asks friends to a private race I added. Someone who said no can be asked again after a day.
create function app.invite_to(p_race text, p_to uuid[]) returns void language plpgsql set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not exists (select 1 from app.races r where r.id = p_race and r.private and not r.hidden and r.created_by = who) then raise exception 'host_only'; end if;
  if cardinality(p_to) > 50 or exists (select 1 from unnest(p_to) t where not app.are_friends(who, t)) then raise exception 'not_friends'; end if;
  insert into app.race_guests as g (race_id, user_id, invited_by)
  select p_race, t, who from (select distinct unnest(p_to) as t) x where not exists (select 1 from app.entries e where e.race_id = p_race and e.user_id = t)
  on conflict (race_id, user_id) do update set state = 0, created_at = now() where g.state <> 0 and g.created_at < now() - interval '1 day';
  if (select count(*) from app.race_guests where race_id = p_race) > 500 then raise exception 'slow_down'; end if;
end $$;

create function public.invite_race(p_race text, p_to uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.invite_to(p_race, p_to);
end $$;

create function public.decline_race(p_race text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update app.race_guests set state = 2 where race_id = p_race and user_id = app.uid() and state = 0;
end $$;

-- Lets everyone see a race. There is no way back, because people may have joined.
create function public.open_race(p_race text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update app.races set private = false where id = p_race and private and not hidden and created_by = app.uid();
  if not found then raise exception 'host_only'; end if;
  delete from app.race_guests where race_id = p_race;
end $$;

drop function public.add_race(text, text, text, text, date, double precision, double precision);
create function public.add_race(p_id text, p_type text, p_name text, p_city text, p_start date, p_lat double precision, p_lon double precision,
  p_private boolean, p_note text, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare extra text := nullif(trim(coalesce(p_note, '')), '');
begin
  if p_id !~ '^added-[0-9a-f-]{36}$' then raise exception 'bad_id'; end if;
  if p_start < current_date - 1 or p_start > current_date + 1500 then raise exception 'bad_date'; end if;
  if (select count(*) from app.races where created_by = app.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'slow_down';
  end if;
  perform app.check_words(p_name);
  if extra is not null then perform app.check_words(extra); end if;
  insert into app.races (id, type, name, label, city, start_date, lat, lon, added, created_by, private, note)
  values (p_id, p_type, trim(p_name), trim(left(trim(p_name), 16)), p_city, p_start, p_lat, p_lon, true, app.uid(), p_private, extra);
  insert into app.entries (user_id, race_id, stage, level) values (app.uid(), p_id, 1, (select level from app.profiles where id = app.uid()));
  if p_private and cardinality(p_to) > 0 then perform app.invite_to(p_id, p_to); end if;
end $$;

create or replace function public.set_stage(p_race text, p_stage integer) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not exists (select 1 from app.races r where r.id = p_race and not r.hidden) or not app.sees_race(who, p_race) then raise exception 'race_gone'; end if;
  insert into app.entries as e (user_id, race_id, stage, level)
  values (who, p_race, p_stage, coalesce((select level from app.profiles where id = who), 0))
  on conflict (user_id, race_id) do update set stage = excluded.stage, changed_at = case when e.stage = excluded.stage then e.changed_at else now() end;
  update app.race_guests set state = 1 where race_id = p_race and user_id = who and state = 0;
end $$;

create or replace function public.leave_race(p_race text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.entries where user_id = app.uid() and race_id = p_race;
  update app.race_guests set state = 2 where user_id = app.uid() and race_id = p_race;
  -- A race someone added goes away once nobody is on it.
  delete from app.races r where r.id = p_race and r.added and not exists (select 1 from app.entries e where e.race_id = r.id);
end $$;

-- Sending the plan of a private race invites people to it, so only the person who added it can send it to someone new.
create or replace function public.send_plan(p_race text, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if coalesce(app.my_stage(p_race), 0) = 0 then raise exception 'not_on_race'; end if;
  if cardinality(p_to) > 50 or exists (select 1 from unnest(p_to) t where not app.are_friends(who, t)) then raise exception 'not_friends'; end if;
  if exists (select 1 from app.races r where r.id = p_race and r.private and r.created_by = who) then perform app.invite_to(p_race, p_to);
  elsif exists (select 1 from unnest(p_to) t where not app.sees_race(t, p_race)) then raise exception 'host_only'; end if;
  insert into app.plans as l (from_user, to_user, race_id, level)
  select who, t, p_race, e.level from (select distinct unnest(p_to) as t) x join app.entries e on e.user_id = who and e.race_id = p_race
  on conflict (from_user, to_user, race_id) do update set level = excluded.level, state = 0, created_at = now()
    where l.created_at < now() - interval '1 day';
end $$;

create or replace function public.answer_plan(p_from uuid, p_race text, p_yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid(); lvl smallint;
begin
  update app.plans l set state = case when p_yes then 1 else 2 end from app.races r
  where l.from_user = p_from and l.to_user = who and l.race_id = p_race and l.state = 0 and r.id = l.race_id and not r.hidden and app.sees_race(who, r.id)
  returning l.level into lvl;
  if lvl is null then raise exception 'plan_gone'; end if;
  if p_yes then
    insert into app.entries as e (user_id, race_id, stage, level) values (who, p_race, 1, lvl)
    on conflict (user_id, race_id) do update set level = excluded.level, stage = greatest(e.stage, 1),
      changed_at = case when e.stage = 0 then now() else e.changed_at end;
    update app.race_guests set state = 1 where race_id = p_race and user_id = who and state = 0;
  end if;
end $$;

revoke all on function public.invite_race(text, uuid[]), public.decline_race(text), public.open_race(text),
  public.add_race(text, text, text, text, date, double precision, double precision, boolean, text, uuid[]) from public, anon;
grant execute on function public.invite_race(text, uuid[]), public.decline_race(text), public.open_race(text),
  public.add_race(text, text, text, text, date, double precision, double precision, boolean, text, uuid[]) to authenticated;

-- Everything else in snapshot and report stays as it was, so this changes only these places and stops if one is not there exactly once.
do $$
declare
  edits text[] := array[
    -- Private races I must not learn about. Everything below that shows someone else's race leaves these out.
    'public.snapshot(date)', 'circle as (select id from pals union select who),',
      'circle as (select id from pals union select who),
    secret as (
      select r.id from app.races r where r.private and r.created_by is distinct from who and r.id not in (select race_id from mine)
        and r.id not in (select g.race_id from app.race_guests g where g.user_id = who and g.state = 0 and g.invited_by in (select id from pals))
    ),',
    'public.snapshot(date)', 'where e.stage > 0 and not r.hidden and e.user_id in (select id from circle)',
      'where e.stage > 0 and not r.hidden and r.id not in (select id from secret) and e.user_id in (select id from circle)',
    'public.snapshot(date)', 'where not r.hidden and c.user_id in (select id from circle)',
      'where not r.hidden and r.id not in (select id from secret) and c.user_id in (select id from circle)',
    'public.snapshot(date)', 'where e.user_id = s.id and (s.pal or e.race_id in (select race_id from mine))),',
      'where e.user_id = s.id and e.race_id not in (select id from secret) and (s.pal or e.race_id in (select race_id from mine))),',
    'public.snapshot(date)', 'where c.user_id = s.id and c.week = p_week and (s.pal',
      'where c.user_id = s.id and c.week = p_week and c.race_id not in (select id from secret) and (s.pal',
    'public.snapshot(date)', 'where user_id = s.id and s.pal and week < p_week and week >= p_week - 49 group by',
      'where user_id = s.id and s.pal and week < p_week and week >= p_week - 49 and race_id not in (select id from secret) group by',
    'public.snapshot(date)', 'where c.user_id = s.id and s.pal and c.week >= p_week - 49 and app.workout(c) is not null),',
      'where c.user_id = s.id and s.pal and c.week >= p_week - 49 and c.race_id not in (select id from secret) and app.workout(c) is not null),',
    'public.snapshot(date)', '''main'', case when s.pal then app.main_of(s.id) end,',
      '''main'', case when s.pal and app.main_of(s.id) not in (select id from secret) then app.main_of(s.id) end,',
    'public.snapshot(date)', 'where l.to_user = who and l.state = 0 and not r.hidden and',
      'where l.to_user = who and l.state = 0 and not r.hidden and r.id not in (select id from secret) and',
    'public.snapshot(date)', '''sent'', (select',
      '''race_asks'', (select coalesce(jsonb_agg(jsonb_build_object(''race'', g.race_id, ''from'', g.invited_by) order by g.created_at desc), ''[]'')
                from app.race_guests g join app.races r on r.id = g.race_id
                where g.user_id = who and g.state = 0 and not r.hidden and r.start_date >= current_date and g.invited_by in (select id from pals) and r.id not in (select race_id from mine)),
      ''sent'', (select',
    'public.snapshot(date)', '''mine'', coalesce(r.created_by = who, false))), ''[]'') from (',
      '''mine'', coalesce(r.created_by = who, false), ''private'', r.private, ''note'', r.note,
                  ''asked'', case when r.private and r.created_by = who then (select coalesce(jsonb_agg(g.user_id), ''[]'') from app.race_guests g
                             where g.race_id = r.id and not exists (select 1 from app.entries e where e.race_id = r.id and e.user_id = g.user_id)) else ''[]'' end)), ''[]'') from (',
    'public.snapshot(date)', 'where added and not hidden and (id in (select race_id from mine)',
      'where added and not hidden and id not in (select id from secret) and (id in (select race_id from mine)',
    -- My own races and invitations must never fall off the end of the list
    'public.snapshot(date)', 'order by created_at desc limit 300) r),',
      'order by id in (select race_id from mine) desc, private desc, created_at desc limit 300) r),',
    'public.snapshot(date)', 'from app.entries where stage > 0 group by race_id) c),',
      'from app.entries where stage > 0 and race_id not in (select id from secret) group by race_id) c),',
    'public.report(text,text,text)', '(select r.created_by || '': '' || r.name from app.races r where r.id = p_target and r.added)',
      '(select concat_ws('': '', r.created_by::text, r.name, r.note) from app.races r where r.id = p_target and r.added and app.sees_race(app.uid(), r.id))'
  ];
  was text; f regprocedure;
begin
  for i in 0..array_length(edits, 1) / 3 - 1 loop
    f := edits[i * 3 + 1]::regprocedure;
    was := pg_get_functiondef(f);
    if (length(was) - length(replace(was, edits[i * 3 + 2], ''))) / length(edits[i * 3 + 2]) <> 1 then raise exception '% is not what edit % expects', f, i + 1; end if;
    execute replace(was, edits[i * 3 + 2], edits[i * 3 + 3]);
  end loop;
end $$;
