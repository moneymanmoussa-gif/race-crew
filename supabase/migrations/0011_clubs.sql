-- The run clubs someone runs with. The list itself lives in the app, so a new club needs no change here,
-- and the app skips any id it does not know. Only friends learn about it, because it says where someone is each week.

create table app.club_members (
  user_id uuid not null references app.profiles (id) on delete cascade,
  club text not null check (club ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(club) <= 40),
  joined_at timestamptz not null default now(),
  primary key (user_id, club)
);

create function app.clubs_of(p uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(club order by joined_at desc, club), '[]') from app.club_members where user_id = p;
$$;

create function public.set_club(p_club text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not p_on then delete from app.club_members where user_id = who and club = p_club; return; end if;
  if exists (select 1 from app.club_members where user_id = who and club = p_club) then return; end if;
  if (select count(*) from app.club_members where user_id = who) >= 10 then raise exception 'too_many_clubs'; end if;
  insert into app.club_members (user_id, club) values (who, p_club) on conflict do nothing;
end $$;

revoke all on table app.club_members from public, anon, authenticated;
revoke all on function public.set_club(text, boolean) from public, anon;
grant execute on function public.set_club(text, boolean) to authenticated;

-- Adds my clubs, my friends' clubs, and joining one to the friends feed.
-- The rest of snapshot is as 0008 and 0010 left it, so this changes only these three places and stops if they are not there.
do $$
declare
  was text := pg_get_functiondef('public.snapshot(date)'::regprocedure);
  spots text[] := array[
    '''main'', app.main_of(who),',
    '''main'', case when s.pal then app.main_of(s.id) end,',
    'select g.user_id, ''gear|'' || g.type'
  ];
  adds text[] := array[
    '''main'', app.main_of(who), ''clubs'', app.clubs_of(who),',
    '''main'', case when s.pal then app.main_of(s.id) end, ''clubs'', case when s.pal then app.clubs_of(s.id) else ''[]'' end,',
    'select k.user_id, ''club|'' || k.club, k.joined_at, null from app.club_members k where k.user_id in (select id from circle)
        union all
        select g.user_id, ''gear|'' || g.type'
  ];
begin
  for i in 1..3 loop
    if (length(was) - length(replace(was, spots[i], ''))) / length(spots[i]) <> 1 then raise exception 'snapshot is not what this expects (%)', i; end if;
    was := replace(was, spots[i], adds[i]);
  end loop;
  execute was;
end $$;
