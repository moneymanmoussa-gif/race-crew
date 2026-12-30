-- More about a race someone adds: the exact spot, a last day, a distance and a website. And whoever added it can change it.

alter table app.races
  -- Where it starts, in words
  add column place text check (char_length(place) between 1 and 60),
  -- Whether lat and lon are the start itself or just the middle of the city
  add column exact boolean not null default false,
  add column dist text check (char_length(dist) between 1 and 24),
  add column site text check (char_length(site) <= 120 and site ~ '^([a-z0-9-]+\.)+[a-z]{2,}(/[^[:space:]]*)?$'),
  -- The date before the last change, so people on the race can see that it moved
  add column was date;

-- Real towns with a name the word filter would stop.
create or replace function app.check_place(t text) returns void language plpgsql stable set search_path = '' as $$
begin
  if t ~ '[0-9@/:<>]' then raise exception 'bad_place'; end if;
  if t in ('Coon Rapids, MN', 'West Coon Rapids, MN', 'Cumming, GA') then return; end if;
  perform app.check_words(t);
end $$;

-- What the form sends, checked, as a row. Only the parts people can type in are filled.
create function app.read_race(p jsonb) returns app.races language plpgsql stable set search_path = '' as $$
declare
  r app.races;
  -- Empty, or only spaces, counts as nothing.
  said jsonb := (select coalesce(jsonb_object_agg(key, trim(value)), '{}') from jsonb_each_text(p) where trim(value) <> '');
begin
  r.name := said ->> 'name';
  -- Short enough for the map, and never half a word unless the first one is that long.
  r.label := case when char_length(r.name) <= 16 then r.name when left(r.name, 17) ~ '\s' then regexp_replace(left(r.name, 17), '\s+\S*$', '') else left(r.name, 16) end;
  r.city := said ->> 'city';
  r.start_date := said ->> 'start';
  r.end_date := nullif(said ->> 'end', said ->> 'start');
  r.lat := said ->> 'lat';
  r.lon := said ->> 'lon';
  r.exact := coalesce((said ->> 'exact')::boolean, false);
  r.place := said ->> 'place';
  r.dist := said ->> 'dist';
  r.site := said ->> 'site';
  r.note := said ->> 'note';
  if r.end_date < r.start_date or r.end_date > r.start_date + 14 then raise exception 'bad_end'; end if;
  if r.site !~ '^([a-z0-9-]+\.)+[a-z]{2,}(/[^[:space:]]*)?$' or char_length(r.site) > 120 then raise exception 'bad_site'; end if;
  perform app.check_words(r.name);
  perform app.check_place(r.city);
  perform app.check_words(concat_ws(' . ', r.place, r.dist, r.site, r.note));
  return r;
end $$;

drop function public.add_race(text, text, text, text, date, double precision, double precision, boolean, text, uuid[]);
create function public.add_race(p_id text, p_type text, p_race jsonb, p_private boolean, p_to uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare r app.races := app.read_race(p_race);
begin
  if p_id !~ '^added-[0-9a-f-]{36}$' then raise exception 'bad_id'; end if;
  if r.start_date is null or r.start_date < current_date - 1 or r.start_date > current_date + 1500 then raise exception 'bad_date'; end if;
  if (select count(*) from app.races where created_by = app.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'slow_down';
  end if;
  insert into app.races (id, type, name, label, city, start_date, end_date, lat, lon, added, created_by, private, note, place, exact, dist, site)
  values (p_id, p_type, r.name, r.label, r.city, r.start_date, r.end_date, r.lat, r.lon, true, app.uid(), p_private, r.note, r.place, r.exact, r.dist, r.site);
  insert into app.entries (user_id, race_id, stage, level) values (app.uid(), p_id, 1, (select level from app.profiles where id = app.uid()));
  if p_private and cardinality(p_to) > 0 then perform app.invite_to(p_id, p_to); end if;
end $$;

-- Whoever added a race can fix it until it is over. What kind of race it is stays, because plans and medals hang on that.
create function public.change_race(p_race text, p_new jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r app.races := app.read_race(p_new);
  old app.races;
begin
  select * into old from app.races where id = p_race and added and not hidden and created_by = app.uid() for update;
  if not found then raise exception 'host_only'; end if;
  if coalesce(old.end_date, old.start_date) < current_date - 1 then raise exception 'race_over'; end if;
  if r.start_date is null or r.start_date > current_date + 1500 or (r.start_date < current_date - 1 and r.start_date <> old.start_date) then raise exception 'bad_date'; end if;
  update app.races set name = r.name, label = r.label, city = r.city, start_date = r.start_date, end_date = r.end_date, lat = r.lat, lon = r.lon,
    note = r.note, place = r.place, exact = r.exact, dist = r.dist, site = r.site,
    was = case when r.start_date = old.start_date then old.was when r.start_date = old.was then null else old.start_date end
  where id = p_race;
end $$;

revoke all on function app.read_race(jsonb), public.add_race(text, text, jsonb, boolean, uuid[]), public.change_race(text, jsonb) from public, anon;
grant execute on function public.add_race(text, text, jsonb, boolean, uuid[]), public.change_race(text, jsonb) to authenticated;

-- Send the new parts to the app, and put them in a report. Each change is one place in a function, and stops if it is not there.
do $$
declare
  fn text; spot text; now_is text; was text;
begin
  for fn, spot, now_is in values
    ('public.snapshot(date)', '''lat'', r.lat, ''lon'', r.lon, ''mine'', coalesce(r.created_by = who, false), ''private'', r.private, ''note'', r.note,',
      '''lat'', r.lat, ''lon'', r.lon, ''mine'', coalesce(r.created_by = who, false), ''private'', r.private, ''note'', r.note, ''end'', r.end_date, ''place'', r.place, ''exact'', r.exact, ''dist'', r.dist, ''site'', r.site, ''was'', r.was,'),
    ('public.snapshot(date)', '(start_date >= current_date - 1', '(coalesce(end_date, start_date) >= current_date - 1'),
    ('public.report(text,text,text)', 'concat_ws('': '', r.created_by::text, r.name, r.note)', 'concat_ws('': '', r.created_by::text, r.name, r.place, r.dist, r.site, r.note)')
  loop
    was := pg_get_functiondef(fn::regprocedure);
    if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception '% is not what this expects', fn; end if;
    execute replace(was, spot, now_is);
  end loop;
end $$;
