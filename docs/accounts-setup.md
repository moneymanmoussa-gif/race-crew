# Turning on accounts

## Done

- **The live database** is the Supabase project `race-crew` (`pcvpsdezmhnqcmkelamo`, US East, free plan). Every file in `supabase/migrations` up to `0017` has been run on it, so never edit those. Put new changes in a new file. (`0002_seed.sql` is the exception: it is safe to run again after changing the race list.)
- **iPhone builds use it.** Its address and publishable key are in `eas.json`. Both are safe to ship in the app. Never put a secret key there.

**Waiting to be run** (take this out once it’s done, and change the number above):

1. `0019_review.sql`, new. The number skips `0018`, which the 5K and 10K work plans to use. The two don’t depend on each other. It lets one test account say yes to friend requests by itself, for Apple’s reviewer. It can wait until the app goes to Apple.
2. `0020_callouts.sql`, for calling friends out.
3. `0021_golden.sql`, for golden bibs.
4. `0022_year.sql`, for the recap of the year.
5. `0023_push.sql`, for notifications. Step 3 below says what else they need.
6. `0002_seed.sql` again, for the new races, dates and names.

Run 2 to 6 in this order before the next iPhone build, once both owners are fine with those features. A file that has been run can’t be changed any more.

On your own computer the app still runs as a demo with made-up people. To use the live database there, copy `.env.example` to `.env` and fill in the same two values.

## Still to do

1. **Turn on Apple sign-in in Supabase.** Under Authentication, Providers, Apple, add the app's bundle ID (`com.racecrew.app`) as a client ID. On the same page, turn off Email, because the app only uses Apple.
2. **Let deleted accounts be unlinked from Apple.** In the Apple Developer account, create a Sign in with Apple key. Deploy `supabase/functions/revoke-apple` and set its secrets: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` and `APPLE_CLIENT_ID`. This needs the Apple Developer membership.
3. **Switch on notifications.** In the Apple Developer account, under Keys, create a second key and tick Apple Push Notifications service. Pick Team Scoped, and an environment that covers testing and the App Store if Apple lets you choose both. Download it right away, because Apple shows it once. Run `0023_push.sql` on the live database, deploy `supabase/functions/push`, and set two more secrets: `APPLE_PUSH_KEY_ID` and `APPLE_PUSH_KEY`, the text of the file. The app's ID at Apple needs Push Notifications turned on, which Expo's tool does by itself with the first build. Try it on two real iPhones: turn notifications on in the Friends tab, and have a friend call you out. If nothing comes, the function's log in Supabase says what Apple answered. Reviewers (below) also hear when a report or a result comes in.
4. **Move to a paid plan before launch.** Free projects pause after about a week without use.

## A friend for Apple’s reviewer

Whoever reviews the app starts with no friends, so the best parts would look empty. Make one test account, on a second Apple account or a friend’s, that they can add:

1. Sign up with a made-up first name, such as Casey. Pick a race that is 6 to 10 weeks away and tap “I’m in”. Tick off a few sessions, add two medals and start a challenge.
2. On the race, tap **Invite** and send the code to yourself. That is the code for the review notes in `app-store-listing.md`.
3. Put the account on the list that says yes by itself, in the Supabase SQL editor:

```sql
insert into app.greeters select id from app.profiles where code = 'FRIEND-CODE';

-- When the app is approved
delete from app.greeters;
```

## Looking after the community

The app promises people that reports are reviewed within 24 hours, so someone has to check daily. In the Supabase SQL editor:

```sql
-- What needs a look
select id, kind, target, evidence, reason, created_at from app.reports where not resolved order by created_at;

-- Hide a post or an added race (three reports from different people do this automatically)
update app.posts set hidden = true where id = 'POST-ID';
update app.races set hidden = true where id = 'RACE-ID' and added;

-- Hide a comment, or remove a meetup (three reports hide a comment automatically)
update app.comments set hidden = true where id = 'COMMENT-ID';
delete from app.meets where host = 'PERSON-ID';

-- Remove a good luck message
delete from app.wishes where from_user = 'PERSON-ID';

-- Remove a workout note
update app.checkins set note = null where user_id = 'PERSON-ID' and note is not null;
update app.extras set note = null where user_id = 'PERSON-ID' and note is not null;

-- Look at a reported picture: copy its evidence, which starts with data:image, into the address bar of a browser.
-- Then take the picture down, or put a wrongly reported one back. Three reports hide it automatically.
delete from app.faces where user_id = 'PERSON-ID';
update app.faces set hidden = false where user_id = 'PERSON-ID';

-- Close someone's account
delete from auth.users where id = 'PERSON-ID';

-- Mark a report as dealt with
update app.reports set resolved = true where id = 1;
```

## Checking gold and elite results

Reviewers get a "Results to check" row in the You tab, with a number on the tab when something is waiting. Make someone a reviewer once they have an account, using the friend code from their You tab:

```sql
insert into app.reviewers select id from app.profiles where code = 'FRIEND-CODE';

-- Stop someone from reviewing
delete from app.reviewers where user_id = (select id from app.profiles where code = 'FRIEND-CODE');

-- Take a medal back to silver after a mistake. Deleting the claim first frees the result for its real owner.
delete from app.claims where medal_id = 'MEDAL-ID';
update app.medals set rank = least(rank, 2) where id = 'MEDAL-ID';
```

Only pick people you trust, because they see full names, ages and bib numbers.

## Changing the race list

Edit `src/lib/races.ts` and run `npm run seed`. On a project that is already live, run the new `0002_seed.sql` again. It updates races in place.
