-- A test account that says yes to every friend request, so whoever reviews the app for Apple sees the parts with friends right away.
-- The list is empty until someone adds that account by hand, see docs/accounts-setup.md. Nobody can put themselves on it from the app.
create table app.greeters (
  user_id uuid primary key references app.profiles on delete cascade
);
alter table app.greeters enable row level security;

create function app.greet() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.state = 0 and exists (select 1 from app.greeters where user_id = new.to_user) then new.state := 1; end if;
  return new;
end $$;
revoke all on function app.greet() from public, anon, authenticated;

create trigger greet before insert on app.friends for each row execute function app.greet();
