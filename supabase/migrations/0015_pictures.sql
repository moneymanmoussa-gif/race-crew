-- Profile pictures. Small square photos that only friends can see. They live in the database, not in a file store,
-- so the same rules decide who sees them as for everything else.

-- "jpeg" is the photo itself as text (base64). The app sends about 25,000 characters.
create table app.faces (
  user_id uuid primary key references app.profiles (id) on delete cascade,
  jpeg text not null check (char_length(jpeg) <= 90000 and jpeg ~ '^/9j/[A-Za-z0-9+/]+={0,2}$'),
  -- Three reports from different people hide it from everyone else
  hidden boolean not null default false,
  changed_at timestamptz not null default clock_timestamp()
);
alter table app.faces enable row level security;

-- Put up my picture, or take it down with nothing.
create function public.set_face(p_jpeg text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := app.uid();
begin
  if coalesce(p_jpeg, '') = '' then
    delete from app.faces where user_id = who;
    return;
  end if;
  if char_length(p_jpeg) > 90000 or p_jpeg !~ '^/9j/[A-Za-z0-9+/]+={0,2}$' then raise exception 'bad_picture'; end if;
  -- A hidden picture stays hidden until it is a different one.
  insert into app.faces as f (user_id, jpeg) values (who, p_jpeg)
  on conflict (user_id) do update set jpeg = excluded.jpeg, hidden = f.hidden and f.jpeg = excluded.jpeg, changed_at = clock_timestamp();
end $$;

-- Mine and my friends' pictures. p_have says which version of each the phone already has, so only new ones are sent, 30 at a time.
create function public.faces(p_have jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with seen as materialized (
    select f.user_id as id, f.jpeg, to_char(f.changed_at at time zone 'utc', 'YYYYMMDDHH24MISSUS') as at
    from app.faces f
    where f.user_id = app.uid()
      or (not f.hidden and f.user_id in (select app.friends_of(app.uid()))
        and not exists (select 1 from app.reports r where r.reporter = app.uid() and r.kind = 'picture' and r.target = f.user_id::text and not r.resolved))
  )
  select jsonb_build_object(
    'keep', (select coalesce(jsonb_agg(s.id), '[]') from seen s),
    'fresh', (select coalesce(jsonb_agg(to_jsonb(n)), '[]') from (select * from seen s where p_have ->> s.id::text is distinct from s.at order by s.id limit 30) n));
$$;

-- Reports: a friend's picture can be reported too. The picture is kept with the report, because its owner can change it before anyone looks.
alter table app.reports drop constraint reports_kind_check;
alter table app.reports add constraint reports_kind_check check (kind in ('post', 'person', 'race', 'block', 'comment', 'picture'));

-- Everything else in report and my_data stays as it was, so this changes only these places and stops if one is not there exactly once.
do $$
declare
  edits text[] := array[
    'public.report(text,text,text)', '''race'', ''comment'') then',
      '''race'', ''comment'', ''picture'') then',
    'public.report(text,text,text)', 'when ''person'' then',
      'when ''picture'' then (select ''data:image/jpeg;base64,'' || f.jpeg from app.faces f where f.user_id::text = p_target and app.are_friends(app.uid(), f.user_id))
    when ''person'' then',
    'public.report(text,text,text)', 'update app.races set hidden = true',
      'update app.faces set hidden = true where p_kind = ''picture'' and user_id::text = p_target;
    update app.races set hidden = true',
    'public.my_data()', '''private_notes'',',
      '''picture'', (select f.jpeg from app.faces f where f.user_id = who),
    ''private_notes'','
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

revoke all on function public.set_face(text), public.faces(jsonb) from public, anon;
grant execute on function public.set_face(text), public.faces(jsonb) to authenticated;
