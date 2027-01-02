-- My year: everything I did in one year, for the recap in the app. The phone only keeps the last thirty weeks.
-- Only my own workouts, and how many high fives went back and forth. The three friends who gave me the most are named.

create function public.my_year(p_year int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare who uuid := app.uid(); a date; b date;
begin
  if p_year is null or p_year < 2024 or p_year > extract(year from current_date) + 1 then raise exception 'bad_year'; end if;
  a := make_date(p_year, 1, 1);
  b := make_date(p_year + 1, 1, 1);
  return jsonb_build_object(
    -- Sessions are kept by week, so the week that has New Year in it comes along. The app knows the day.
    'checkins', (select coalesce(jsonb_agg(jsonb_build_object('race', c.race_id, 'week', c.week, 'session', c.session, 'kind', c.kind, 'meters', c.meters, 'secs', c.secs) order by c.week, c.race_id, c.session), '[]')
                 from app.checkins c where c.user_id = who and c.week > a - 7 and c.week < b),
    'extras', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'day', x.day, 'meters', x.meters, 'secs', x.secs) order by x.day, x.id), '[]')
               from app.extras x where x.user_id = who and x.day >= a and x.day < b),
    'got', (select count(*) from app.high_fives h where h.to_user = who and h.created_at >= a and h.created_at < b and not app.blocked(who, h.from_user)),
    'gave', (select count(*) from app.high_fives h where h.from_user = who and h.created_at >= a and h.created_at < b),
    'fans', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'n', f.n) order by f.n desc, f.name), '[]') from (
               select p.id, p.name, count(*) as n from app.high_fives h join app.profiles p on p.id = h.from_user
               where h.to_user = who and h.created_at >= a and h.created_at < b and app.are_friends(who, h.from_user) group by p.id, p.name order by n desc, p.name limit 3) f));
end $$;

revoke all on function public.my_year(int) from public, anon;
grant execute on function public.my_year(int) to authenticated;
