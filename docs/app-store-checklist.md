# Before Race Crew can go on the App Store

**Start with `docs/launch-steps.md`: every step in order, and who does it.** `npm run launch-check` says what is still missing. This page is the long list behind it.

## Only the owner can do
- [ ] Join the Apple Developer Program, as an individual or a company
- [x] Create an Expo account, which builds the app without a Mac. The project’s number is in `app.json`
- [ ] Confirm the name is free. A web search on December 30, 2026 found no app called exactly Race Crew (there is a Run Crew) and one old trademark for tool bags that is no longer active. App Store Connect and a lawyer have the last word
- [ ] Settle the app's ID (now `com.racecrew.app` in `app.json`). It is permanent after the first release
- [x] Write the website in `site/`: a front page, terms, privacy policy, health data policy and support. Update the policies whenever the app collects, shares or keeps something new
- [ ] Fill in the yellow gaps in `site/`, put it online for anyone to open, and add its address and your support email to `eas.json` as `EXPO_PUBLIC_SITE_URL` and `EXPO_PUBLIC_SUPPORT_EMAIL`
- [ ] Go through `docs/legal-checklist.md` with a lawyer, and `docs/making-money.md` with everyone who shares in the app
- [ ] Have a lawyer read the policy, above all before launching in Europe or the UK, which have stricter rules on fitness and health information
- [ ] Decide who checks reports every day. The app promises a review within 24 hours

## Built
- [x] Real accounts with Sign in with Apple, and crews that see each other
- [x] Delete my account, inside the app
- [x] Report, block, a filter for offensive words, and community rules
- [x] A map of you and your friends only. Everyone else is just a number on a race
- [x] Friends, training plans sent between friends, high fives, gear picks, and medals with a race log
- [x] Week goals, streaks, weeks off, nudges between friends, a guide for every session, and the whole plan week by week
- [x] Workout logging: distance, time, how it felt and a note on each session, shared with friends
- [x] Workouts outside the plan, and challenges between friends with a leaderboard
- [x] Comments on what friends did, and meetups with a time and place
- [x] Run `supabase/migrations/0008_friends_together.sql` on the live database
- [x] Race week: good luck messages, a packing list, and asking for your time afterwards
- [x] 499 races with usual weather, altitude and course, an Advanced plan for every race type, how to do each exercise, and home cities worldwide
- [x] Run `supabase/migrations/0009_advanced.sql` and the new races on the live database
- [x] One main race at a time, a season page with all your races, and a progress page with weekly charts and best times
- [x] Run `supabase/migrations/0010_main_race.sql` on the live database
- [x] Run clubs: 315 public clubs in 46 cities, beside the races and on the map
- [x] Run `supabase/migrations/0011_clubs.sql` on the live database
- [x] Private races: only people you invite can see them
- [x] Run `supabase/migrations/0012_private_races.sql` on the live database
- [x] Run `supabase/migrations/0013_compare.sql`, then `0014_hardening.sql`, on the live database
- [x] Run `supabase/migrations/0015_pictures.sql` on the live database, for profile pictures
- [x] `supabase/migrations/0016_invites.sql` is on the live database, so a friend’s code shows who sent it when someone signs up
- [x] Run `supabase/migrations/0017_better_races.sql` on the live database
- [x] Run `supabase/migrations/0020_callouts.sql` on the live database, for calling friends out
- [x] Then run `supabase/migrations/0021_golden.sql`, for golden bibs
- [x] Then run `supabase/migrations/0022_year.sql`, for the recap of the year
- [x] Then run `supabase/migrations/0023_push.sql`
- [ ] Switch on notifications, step 3 in `docs/accounts-setup.md`
- [x] “Device ID” is in the privacy list in `app.json` and in the App Store privacy answers in `app-store-listing.md`. It’s the address Apple gives a phone for notifications. Tick it in App Store Connect too, with the other answers
- [ ] Invite 10 to 20 strong local athletes to get a result checked and turn on "Let others compare with me", so the Compare page is not empty at launch
- [ ] Open every link in `src/lib/library.ts` (69 public plans and the sources) and check the weeks and days, see `docs/training-sources.md`
- [ ] Check run club days and times with the clubs before launch, the ones in `docs/club-sources.md` first
- [x] Every main screen checked on a small phone and with large text (in a browser, not yet on a real iPhone)
- [x] Training reminders planned on the phone itself (not yet tried on a real iPhone)
- [x] Gold and elite medals only after a reviewer matches the official result
- [x] The live database, linked to the iPhone builds

## Still to build
- [ ] Finish turning on Apple sign-in: see `docs/accounts-setup.md`
- [ ] A way to alert the owner when a report comes in
- [ ] Let workouts add themselves, from Apple Health or Garmin. The screen and the rules work in the demo: see `docs/connect-apps.md`. Strava is out, because its rules don’t let friends see each other’s workouts
- [ ] Phone notifications for nudges, friend requests, plans and challenges. They need an Apple push key and `enableRemoteNotifications` turned on in `app.json`. For now they show as a number on the Train and Friends tabs

## Check before submitting
- [ ] Move Supabase to a paid plan. Free projects pause after about a week without use
- [ ] Confirm every race date with its organizer (start with the list in `docs/race-sources.md`)
- [ ] Add new races before the list runs dry: the last hybrid race in it is on June 10, 2027, and the last of all in December 2027. Write the name the way its organizer does: `src/lib/also.ts` turns brands into plain names by itself
- [ ] Have a coach review the training plans in `src/lib/sessions.ts` (Ironman and ultra above all), the session guides in `src/lib/guide.ts`, the exercises in `src/lib/moves.ts` and the goal-time paces in `src/lib/pace.ts` (`docs/pace-sources.md`)
- [ ] Make yourself a reviewer (`docs/accounts-setup.md`) and list full name, birth date and result links in the App Store privacy answers
- [ ] Check the gear picks and race tips (`docs/gear-sources.md`) and the medal times (`docs/medal-standards.md`) against their sources
- [x] Races with a company’s brand have a plain name in the app. The organizer’s own name is only in the small print of the race page, to say which race it is. No logos, and no suggestion of a partnership
- [x] No race brand on the website or the App Store page. A test checks the words
- [ ] Run `supabase/migrations/0019_review.sql` on the live database
- [ ] Test on real iPhones through TestFlight
- [ ] On a real iPhone: share a race, medal and week picture, save one to Photos, and send one in Messages
- [ ] On a real iPhone: share the medal wall to an Instagram story, then fill the screen with it and take a screenshot. The clock should be gone, and a tap should bring you back
- [ ] On a real iPhone: use a photo of a real medal, from the camera and from Photos, then find it in the race log, on the medal wall and in a shared picture
- [ ] On two real iPhones: turn on notifications (say no to the iPhone first, then yes in Settings), lock the phone, and have a friend call you out, write a comment and invite you to a private race. Tap each one. Sign out and check that nothing comes any more
- [ ] On a real iPhone: watch your year (You tab, December and January), tap, hold, go back, and share two pages
- [ ] On a real iPhone: film a message from day one (say no to the camera and the microphone first, then yes), lock it, install an update, and check it’s still there. After the race break the seal, film an answer and share both videos
- [ ] On a real iPhone: choose a profile picture, take one with the camera (say no to the question first, then yes), move and zoom it, and see it on a friend’s phone
- [ ] On a real iPhone: friends’ pictures on the map, with the name when there is room and alone when there is not, also after zooming
- [x] App Store texts, age rating answers, privacy answers and notes for the reviewer, in `store.config.json` and `docs/app-store-listing.md`
- [ ] Take the six App Store pictures again on a real iPhone. The ones in `store` come from the browser
