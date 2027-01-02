-- Notifications on the phone. When something happens that a friend would want to know, it goes in a queue, and the function in
-- supabase/functions/push hands it to Apple and empties the queue. They say who did what, never what someone wrote, and never the name of a private race.

create table app.phones (
  -- The address Apple gave this phone for this app. It is of no use to anyone without our key.
  token text primary key check (token ~ '^[0-9a-f]{64,200}$'),
  user_id uuid not null references app.profiles (id) on delete cascade,
  -- So nothing makes a sound at night where they are
  zone text not null check (char_length(zone) between 1 and 64),
  -- A copy of the app that is made for testing has its own server at Apple. The sender finds out which one it is.
  test boolean not null default false,
  -- When it last heard of a high five, because those come every few hours at most
  fived_at timestamptz,
  -- How many it got since when, because nobody should be able to flood a phone
  hour_n int not null default 0,
  hour_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index on app.phones (user_id);
alter table app.phones enable row level security;

-- What still has to go out. The sender takes them out as it reads them, so nothing is kept.
create table app.pushes (
  id bigint generated always as identity primary key,
  to_user uuid not null references app.profiles (id) on delete cascade,
  kind text not null,
  from_user uuid references app.profiles (id) on delete cascade,
  race_id text references app.races (id) on delete cascade,
  -- A date, a kind of workout or the name of their own medal. Never something a friend wrote.
  about text,
  n smallint,
  created_at timestamptz not null default now()
);
create index on app.pushes (to_user);
create index on app.pushes (from_user);
create index on app.pushes (race_id);
alter table app.pushes enable row level security;

-- What shows Apple that it is us. It is good for an hour, and Apple wants the same one used for at least twenty minutes, so whoever sends shares it.
create table app.push_pass (
  only_one boolean primary key default true check (only_one),
  pass text not null,
  made_at timestamptz not null default now()
);
alter table app.push_pass enable row level security;

-- Which ones someone wants: friends and invitations, and cheers like high fives and comments
alter table app.profiles add column push_asks boolean not null default true, add column push_cheers boolean not null default true;

-- What the phone can call --------------------------------------------------

-- This phone wants notifications, for whoever is signed in on it now.
create function public.set_phone(p_token text, p_zone text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  -- A time zone nobody has heard of would break whatever reads it later.
  begin
    perform now() at time zone p_zone;
  exception when others then p_zone := 'UTC';
  end;
  insert into app.phones as h (token, user_id, zone) values (lower(p_token), who, p_zone)
  on conflict (token) do update set user_id = excluded.user_id, zone = excluded.zone, seen_at = now(), fived_at = case when h.user_id = excluded.user_id then h.fived_at end;
  -- The newest five are plenty.
  delete from app.phones where user_id = who and token not in (select h.token from app.phones h where h.user_id = who order by h.seen_at desc limit 5);
end $$;

create function public.forget_phone(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from app.phones where token = lower(p_token) and user_id = app.uid();
$$;

create function public.set_pushes(p_asks boolean, p_cheers boolean) returns void
language sql security definer set search_path = '' as $$
  update app.profiles set push_asks = p_asks, push_cheers = p_cheers where id = app.uid();
$$;

-- What goes in the queue ----------------------------------------------------

-- For someone who has a phone for it and wants this kind, never about something they did themselves, and twenty an hour at most. The app shows the rest.
create function app.push(p_to uuid, p_kind text, p_from uuid, p_race text default null, p_about text default null, p_n int default null) returns void
language plpgsql set search_path = '' as $$
begin
  if p_to is null or p_to = p_from or app.blocked(p_to, p_from) then return; end if;
  if not exists (select 1 from app.phones h join app.profiles p on p.id = h.user_id where h.user_id = p_to and case
      when p_kind in ('five', 'comment', 'reply', 'wish', 'nudge') then p.push_cheers
      -- About their own result, or something they look after for everyone
      when p_kind in ('verified', 'unmatched', 'check', 'report') then true
      else p.push_asks end) then return; end if;
  update app.phones h set hour_n = case when h.hour_at > now() - interval '1 hour' then h.hour_n + 1 else 1 end, hour_at = case when h.hour_at > now() - interval '1 hour' then h.hour_at else now() end
  where h.user_id = p_to;
  if (select min(h.hour_n) from app.phones h where h.user_id = p_to) > 20 then return; end if;
  insert into app.pushes (to_user, kind, from_user, race_id, about, n) values (p_to, p_kind, p_from, p_race, p_about, p_n);
end $$;

-- One place that knows what is news to whom. A notification must never get in the way of what someone was doing, so if this goes wrong it is only noted.
create function app.tell() returns trigger language plpgsql set search_path = '' as $$
declare x record; gold boolean;
begin
  case tg_table_name
  when 'friends' then
    -- With a golden bib they are friends in the same moment, so there is nothing to answer.
    gold := exists (select 1 from app.golden g where g.owner = new.from_user and g.used_by = new.to_user and g.used_at = now());
    if new.state = 1 and (tg_op = 'INSERT' or old.state <> 1) then perform app.push(new.from_user, case when gold then 'golden' else 'friends' end, new.to_user);
    elsif new.state = 0 and tg_op = 'INSERT' and not gold then perform app.push(new.to_user, 'ask', new.from_user);
    end if;
  when 'callouts' then
    if tg_op = 'INSERT' or new.created_at <> old.created_at then
      -- When this also opened a private race to them, one of the two is enough.
      delete from app.pushes q where q.to_user = new.to_user and q.race_id = new.race_id and q.kind = 'race' and q.created_at = now();
      perform app.push(new.to_user, 'callout', new.from_user, new.race_id);
    elsif new.dodged and not old.dodged then perform app.push(new.from_user, 'dodge', new.to_user, new.race_id);
    end if;
  when 'entries' then
    -- Joining the race is how someone says yes to a call-out.
    if new.stage > 0 and (tg_op = 'INSERT' or old.stage = 0) then
      for x in select c.from_user from app.callouts c where c.to_user = new.user_id and c.race_id = new.race_id and c.created_at > now() - interval '14 days' loop
        perform app.push(x.from_user, 'in', new.user_id, new.race_id);
      end loop;
    end if;
  when 'plans' then
    if new.state = 0 and (tg_op = 'INSERT' or new.created_at <> old.created_at) then
      delete from app.pushes q where q.to_user = new.to_user and q.race_id = new.race_id and q.kind = 'race' and q.created_at = now();
      perform app.push(new.to_user, 'plan', new.from_user, new.race_id);
    end if;
  when 'race_guests' then
    if new.state = 0 and (tg_op = 'INSERT' or old.state <> 0) then perform app.push(new.user_id, 'race', new.invited_by, new.race_id); end if;
  when 'races' then
    -- Someone moved the date of a race they added, or we corrected one in the list.
    for x in select e.user_id from app.entries e where e.race_id = new.id and e.stage in (1, 2) and new.start_date >= current_date loop
      perform app.push(x.user_id, 'moved', new.created_by, new.id, new.start_date::text);
    end loop;
  when 'meet_guests' then
    select m.host, concat_ws('|', m.kind, m.day, to_char(m.at, 'HH24:MI')) as about into x from app.meets m where m.id = new.meet_id;
    if tg_op = 'INSERT' and new.state = 0 then perform app.push(new.user_id, 'meet', x.host, null, x.about);
    elsif tg_op = 'UPDATE' and new.state = 1 and old.state <> 1 then perform app.push(x.host, 'coming', new.user_id, null, x.about);
    end if;
  when 'meets' then
    -- Called off, for everyone who was going, unless it already was
    for x in select distinct g.user_id from app.meet_guests g join app.phones h on h.user_id = g.user_id
             where g.meet_id = old.id and g.state = 1 and (old.day + old.at) at time zone h.zone > now() loop
      perform app.push(x.user_id, 'off', (select p.id from app.profiles p where p.id = old.host), null, concat_ws('|', old.kind, old.day, to_char(old.at, 'HH24:MI')));
    end loop;
  when 'players' then
    if new.state = 0 then
      select c.measure, c.weeks into x from app.challenges c where c.id = new.challenge_id;
      perform app.push(new.user_id, 'challenge', new.invited_by, null, x.measure, x.weeks);
    end if;
  when 'comments' then
    if new.user_id <> new.owner then perform app.push(new.owner, 'comment', new.user_id);
    else
      -- An answer, for everyone who wrote there
      for x in select distinct c.user_id from app.comments c where c.owner = new.owner and c.item = new.item and c.user_id <> new.owner and not c.hidden loop
        perform app.push(x.user_id, 'reply', new.user_id);
      end loop;
    end if;
  when 'high_fives' then
    update app.phones set fived_at = now() where user_id = new.to_user and (fived_at is null or fived_at < now() - interval '3 hours');
    if found then perform app.push(new.to_user, 'five', new.from_user, null, split_part(new.item, '|', 1)); end if;
  when 'wishes' then perform app.push(new.to_user, 'wish', new.from_user, new.race_id);
  when 'nudges' then
    if tg_op = 'INSERT' or new.created_at <> old.created_at then perform app.push(new.to_user, 'nudge', new.from_user, new.race_id, null, new.note); end if;
  when 'claims' then
    select m.user_id, m.name into x from app.medals m where m.id = new.medal_id;
    if new.state = 0 and (tg_op = 'INSERT' or new.created_at <> old.created_at) then perform app.push(r.user_id, 'check', x.user_id) from app.reviewers r;
    elsif tg_op = 'UPDATE' and new.state <> old.state and new.state > 0 then perform app.push(x.user_id, case new.state when 1 then 'verified' else 'unmatched' end, null, null, x.name);
    end if;
  when 'reports' then perform app.push(r.user_id, 'report', new.reporter) from app.reviewers r;
  end case;
  if tg_op = 'DELETE' then return old; end if;
  return new;
exception when others then
  raise warning 'No notification for %: %', tg_table_name, sqlerrm;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger tell after insert or update of state on app.friends for each row execute function app.tell();
create trigger tell after insert or update on app.callouts for each row execute function app.tell();
create trigger tell after insert or update of stage on app.entries for each row execute function app.tell();
create trigger tell after insert or update on app.plans for each row execute function app.tell();
create trigger tell after insert or update of state on app.race_guests for each row execute function app.tell();
create trigger tell after update of start_date on app.races for each row when (new.start_date <> old.start_date) execute function app.tell();
create trigger tell after insert or update of state on app.meet_guests for each row execute function app.tell();
-- Before, because the guests go together with the meetup
create trigger tell before delete on app.meets for each row execute function app.tell();
create trigger tell after insert on app.players for each row execute function app.tell();
create trigger tell after insert on app.comments for each row execute function app.tell();
create trigger tell after insert on app.high_fives for each row execute function app.tell();
create trigger tell after insert on app.wishes for each row execute function app.tell();
create trigger tell after insert or update on app.nudges for each row execute function app.tell();
create trigger tell after insert or update of state, created_at on app.claims for each row execute function app.tell();
create trigger tell after insert on app.reports for each row execute function app.tell();

-- What only the sender can call ---------------------------------------------

-- Empties the queue: one line for each phone, with names where the one who gets it may see them. After six hours something is no news any more.
create function public.take_pushes() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare list jsonb;
begin
  delete from app.pushes where created_at < now() - interval '6 hours';
  with taken as (
    delete from app.pushes where id in (select q.id from app.pushes q order by q.id limit 300 for update skip locked) returning *
  )
  select jsonb_agg(jsonb_build_object('phone', h.token, 'test', h.test, 'zone', h.zone, 'kind', t.kind, 'who', p.name,
    'race', case when not r.private then r.name end, 'id', t.race_id, 'about', t.about, 'n', t.n) order by t.id) into list
  from taken t join app.phones h on h.user_id = t.to_user left join app.profiles p on p.id = t.from_user left join app.races r on r.id = t.race_id
  where not app.blocked(t.to_user, t.from_user);
  return jsonb_build_object('list', coalesce(list, '[]'), 'pass', (select k.pass from app.push_pass k where k.made_at > now() - interval '45 minutes'));
end $$;

-- Shares a new pass and says which one to use. When two start at the same moment, both get the first one.
create function public.keep_pass(p_pass text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.push_pass as k (pass) values (p_pass)
  on conflict (only_one) do update set pass = excluded.pass, made_at = now() where k.made_at < now() - interval '20 minutes';
  return (select k.pass from app.push_pass k);
end $$;

-- What Apple said about a phone: which of its two servers it belongs to, or, when that is empty, that it is gone.
create function public.note_phone(p_token text, p_test boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_test is null then delete from app.phones where token = p_token;
  else update app.phones set test = p_test where token = p_token;
  end if;
end $$;

revoke all on function app.push(uuid, text, uuid, text, text, int), app.tell(), public.set_phone(text, text), public.forget_phone(text), public.set_pushes(boolean, boolean),
  public.take_pushes(), public.keep_pass(text), public.note_phone(text, boolean) from public, anon, authenticated;
grant execute on function public.set_phone(text, text), public.forget_phone(text), public.set_pushes(boolean, boolean) to authenticated;
grant execute on function public.take_pushes(), public.keep_pass(text), public.note_phone(text, boolean) to service_role;

-- The app learns which ones I want, and my phones are in the copy of my data. Each change is one place in a function, and stops if it is not there.
do $$
declare fn text; spot text; now_is text; was text;
begin
  for fn, spot, now_is in values
    ('public.snapshot(date)', '''agreed'', coalesce(agreed_to, ''''),', '''agreed'', coalesce(agreed_to, ''''), ''push_asks'', push_asks, ''push_cheers'', push_cheers,'),
    ('public.my_data()', '''private_notes'',', '''phones'', (select coalesce(jsonb_agg(jsonb_build_object(''address'', h.token, ''time_zone'', h.zone, ''last_seen'', h.seen_at) order by h.seen_at), ''[]'') from app.phones h where h.user_id = who),
    ''notifications_on_their_way'', (select count(*) from app.pushes q where q.to_user = who),
    ''private_notes'',')
  loop
    was := pg_get_functiondef(fn::regprocedure);
    if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception '% is not what this expects', fn; end if;
    execute replace(was, spot, now_is);
  end loop;
end $$;
