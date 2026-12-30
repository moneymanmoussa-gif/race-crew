-- Showing someone who is signing up who invited them, and to which race.

-- The races I invited people to by sending my friend code with one. Whoever has the code sees these, and none of my other races.
create table app.invites (
  user_id uuid not null references app.profiles on delete cascade,
  race_id text not null references app.races on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, race_id)
);
create index on app.invites (race_id);
alter table app.invites enable row level security;

-- How many codes someone looked up today, so nobody can find people by guessing. This starts before there is a profile.
create table app.code_looks (
  user_id uuid primary key references auth.users on delete cascade,
  day date not null default current_date,
  looks int not null default 1
);
alter table app.code_looks enable row level security;

-- Only for a race anyone may see. A private race has its own invitations.
create function public.invite_to_race(p_race text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if not exists (select 1 from app.entries e join app.races r on r.id = e.race_id
                 where e.user_id = who and e.race_id = p_race and e.stage > 0 and not r.private and not r.hidden) then
    raise exception 'not_on_race';
  end if;
  insert into app.invites as i (user_id, race_id) values (who, p_race) on conflict (user_id, race_id) do update set created_at = now();
end $$;

-- Whose code is this? The first name, and the races they invited people to that they are still on. Nothing when there is no such person.
create function public.who_invited(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid(); host uuid;
begin
  insert into app.code_looks as l (user_id) values (who)
  on conflict (user_id) do update set looks = case when l.day = current_date then l.looks + 1 else 1 end, day = current_date;
  if (select looks from app.code_looks where user_id = who) > 20 then raise exception 'slow_down'; end if;
  select id into host from app.profiles where code = upper(regexp_replace(p_code, '[^[:alnum:]]', '', 'g'));
  if host is null or host = who or app.blocked(who, host) then return null; end if;
  return jsonb_build_object('id', host, 'name', (select name from app.profiles where id = host),
    'races', (select coalesce(jsonb_agg(i.race_id order by i.created_at desc), '[]')
              from app.invites i join app.entries e on e.user_id = i.user_id and e.race_id = i.race_id join app.races r on r.id = i.race_id
              where i.user_id = host and e.stage in (1, 2) and not r.private and not r.hidden and coalesce(r.end_date, r.start_date) >= current_date));
end $$;

-- Both belong in the copy of my data. The rest of my_data stays as it was, and this stops if it is not what it expects.
do $$
declare
  f regprocedure := 'public.my_data()';
  spot text := '''private_notes'',';
  was text := pg_get_functiondef(f);
begin
  if (length(was) - length(replace(was, spot, ''))) / length(spot) <> 1 then raise exception 'my_data is not what this expects'; end if;
  execute replace(was, spot, '''races_invited_to'', (select coalesce(jsonb_agg(to_jsonb(i) - ''user_id'' order by i.created_at), ''[]'') from app.invites i where i.user_id = who),
    ''codes_looked_up'', (select to_jsonb(l) - ''user_id'' from app.code_looks l where l.user_id = who),
    ''private_notes'',');
end $$;

revoke all on function public.invite_to_race(text), public.who_invited(text) from public, anon;
grant execute on function public.invite_to_race(text), public.who_invited(text) to authenticated;
