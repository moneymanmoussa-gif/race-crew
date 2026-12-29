-- One plan at a time: the race someone trains for first. Empty means the app picks.

alter table app.profiles add column main_race text references app.races (id) on delete set null;

-- Only counts while they are committed to it.
create function app.main_of(p uuid) returns text language sql stable set search_path = '' as $$
  select e.race_id from app.profiles x join app.entries e on e.user_id = x.id and e.race_id = x.main_race and e.stage in (1, 2) where x.id = p;
$$;

create function public.set_main(p_race text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_race is not null and coalesce(app.my_stage(p_race), 0) not in (1, 2) then raise exception 'not_on_race'; end if;
  update app.profiles set main_race = p_race where id = app.uid();
end $$;

revoke all on function public.set_main(text) from public, anon;
grant execute on function public.set_main(text) to authenticated;

-- Adds it to what the app loads: mine, and my friends'. A crewmate's stays out, since it may be a race we do not share.
-- The rest of snapshot is as written in 0008, so this changes only these two lines and stops if they are not there.
do $$
declare
  was text := pg_get_functiondef('public.snapshot(date)'::regprocedure);
  mine text := '''nudges'', nudges, ''wins'', app.wins(who),';
  theirs text := '''nudges'', s.pal and s.nudges,';
begin
  if (length(was) - length(replace(was, mine, ''))) / length(mine) <> 1 or (length(was) - length(replace(was, theirs, ''))) / length(theirs) <> 1 then
    raise exception 'snapshot is not what this expects';
  end if;
  execute replace(replace(was, mine, mine || ' ''main'', app.main_of(who),'), theirs, theirs || E'\n          ''main'', case when s.pal then app.main_of(s.id) end,');
end $$;
