# Turning on accounts

Until these steps are done the app runs as a demo with made-up people.

1. **Create a Supabase project** and run the two files in `supabase/migrations` in order. They create the private tables, the rules and the race list.
2. **Give the app the project's address.** Copy `.env.example` to `.env` and fill in the project URL and the publishable key. Add the same two values to the Expo project for real builds. Never use a secret key.
3. **Turn on Apple sign-in in Supabase.** Under Authentication, Providers, Apple, add the app's bundle ID (`com.racecrew.app`) as a client ID.
4. **Let deleted accounts be unlinked from Apple.** In the Apple Developer account, create a Sign in with Apple key. Deploy `supabase/functions/revoke-apple` and set its secrets: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` and `APPLE_CLIENT_ID`.

Steps 3 and 4 need the Apple Developer membership.

## Looking after the community

The app promises people that reports are reviewed within 24 hours, so someone has to check daily. In the Supabase SQL editor:

```sql
-- What needs a look
select id, kind, target, evidence, reason, created_at from app.reports where not resolved order by created_at;

-- Hide a post or an added race (three reports from different people do this automatically)
update app.posts set hidden = true where id = 'POST-ID';
update app.races set hidden = true where id = 'RACE-ID' and added;

-- Close someone's account
delete from auth.users where id = 'PERSON-ID';

-- Mark a report as dealt with
update app.reports set resolved = true where id = 1;
```

## Changing the race list

Edit `src/lib/races.ts` and run `npm run seed`. On a project that is already live, run the new `0002_seed.sql` again. It updates races in place.
