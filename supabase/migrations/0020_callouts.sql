-- Calling a friend out: their name on the bib of a race, and 48 hours to say they are in. Only between friends, and both of them see how it went.

create table app.callouts (
  from_user uuid not null references app.profiles (id) on delete cascade,
  to_user uuid not null references app.profiles (id) on delete cascade,
  race_id text not null references app.races (id) on delete cascade,
  -- Saying yes is joining the race, so only a no is kept here.
  dodged boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, race_id),
  check (from_user <> to_user)
);
create index on app.callouts (to_user);
create index on app.callouts (race_id);
alter table app.callouts enable row level security;

create function public.call_out(p_to uuid, p_race text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not app.are_friends(who, p_to) then raise exception 'not_friends'; end if;
  if not exists (select 1 from app.entries e join app.races r on r.id = e.race_id
                 where e.user_id = who and e.race_id = p_race and e.stage > 0 and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date) then
    raise exception 'not_on_race';
  end if;
  if exists (select 1 from app.entries where user_id = p_to and race_id = p_race and stage > 0) then raise exception 'in_already'; end if;
  -- Whoever turned nudges off is left alone here too.
  if not (select nudges from app.profiles where id = p_to) then raise exception 'no_callout'; end if;
  if (select count(*) from app.callouts where from_user = who and created_at > now() - interval '1 day') >= 10 then raise exception 'slow_down'; end if;
  -- A private race has to be opened to them first, which only the person who added it can do.
  if not app.sees_race(p_to, p_race) then perform app.invite_to(p_race, array[p_to]); end if;
  -- Old ones go. The app shows them for two weeks.
  delete from app.callouts where created_at < now() - interval '30 days';
  -- The same friend for the same race again only after a week
  insert into app.callouts as c (from_user, to_user, race_id) values (who, p_to, p_race)
  on conflict (from_user, to_user, race_id) do update set dodged = false, created_at = now() where c.created_at < now() - interval '7 days';
  if not found then raise exception 'called_already'; end if;
end $$;

create function public.dodge(p_from uuid, p_race text) returns void
language sql security definer set search_path = '' as $$
  update app.callouts set dodged = true where from_user = p_from and to_user = app.uid() and race_id = p_race;
$$;

-- Mine and those to me, for two weeks, while we are friends and the race is still to come. 0 waiting, 1 in, 2 dodged.
create function app.callouts_of(who uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('from', c.from_user, 'to', c.to_user, 'race', c.race_id, 'at', c.created_at,
    'answer', case when exists (select 1 from app.entries e where e.user_id = c.to_user and e.race_id = c.race_id and e.stage > 0) then 1 when c.dodged then 2 else 0 end)
    order by c.created_at desc), '[]')
  from app.callouts c join app.races r on r.id = c.race_id
  where who in (c.from_user, c.to_user) and c.created_at > now() - interval '14 days' and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date
    and app.are_friends(c.from_user, c.to_user) and app.sees_race(who, c.race_id);
$$;

-- When two people stop being friends, this goes too. The rest is as it was in 0008.
create or replace function app.part(a uuid, b uuid) returns void language sql set search_path = '' as $$
  delete from app.comments where (owner = a and user_id = b) or (owner = b and user_id = a);
  delete from app.wishes where (from_user = a and to_user = b) or (from_user = b and to_user = a);
  delete from app.meet_guests g using app.meets m where m.id = g.meet_id and ((m.host = a and g.user_id = b) or (m.host = b and g.user_id = a));
  delete from app.callouts where (from_user = a and to_user = b) or (from_user = b and to_user = a);
$$;

revoke all on function app.callouts_of(uuid), public.call_out(uuid, text), public.dodge(uuid, text) from public, anon;
grant execute on function public.call_out(uuid, text), public.dodge(uuid, text) to authenticated;

-- Send them to the app, and put them in the copy of my data. Each change is one place in a function, and stops if it is not there.
do $$
declare fn text; spot text; now_is text; was text;
begin
  for fn, spot, now_is in values
    ('public.snapshot(date)', '''plans'', (select', '''callouts'', app.callouts_of(who), ''plans'', (select'),
    ('public.my_data()', '''private_notes'',', '''call_outs'', (select coalesce(jsonb_agg(jsonb_build_object(''race'', c.race_id, ''at'', c.created_at, ''sent_by_me'', c.from_user = who, ''dodged'', c.dodged)), ''[]'') from app.callouts c where who in (c.from_user, c.to_user)),
    ''private_notes'',')
  loop
    was := pg_get_functiondef(fn::regprocedure);
    if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception '% is not what this expects', fn; end if;
    execute replace(was, spot, now_is);
  end loop;
end $$;
