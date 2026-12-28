# Before Race Crew can go on the App Store

## Only the owner can do
- [ ] Join the Apple Developer Program, as an individual or a company
- [ ] Create an Expo account, which builds the app without a Mac
- [ ] Confirm the name "Race Crew" is free on the App Store and is not someone's trademark
- [ ] Settle the app's ID (now `com.racecrew.app` in `app.json`). It is permanent after the first release
- [ ] Get a privacy policy page and a support contact page online, and put the policy's address in `EXPO_PUBLIC_PRIVACY_URL`
- [ ] Decide who checks reports every day. The app promises a review within 24 hours

## Built
- [x] Real accounts with Sign in with Apple, and crews that see each other
- [x] Delete my account, inside the app
- [x] Report, block, a filter for offensive words, and community rules
- [x] A choice of who can see you on the map
- [x] Friends, training plans sent between friends, high fives, gear picks, and medals with a race log
- [x] Gold and elite medals only after a reviewer matches the official result
- [x] The live database, linked to the iPhone builds

## Still to build
- [ ] Finish turning on Apple sign-in: see `docs/accounts-setup.md`
- [ ] Reminders for training days and race week
- [ ] A way to alert the owner when a report comes in
- [ ] Phone notifications for friend requests and plans. For now they show as a number on the Friends tab
- [ ] Decide whether gold and elite need proof, such as a link to official results. Times are self-reported today

## Check before submitting
- [ ] Move Supabase to a paid plan. Free projects pause after about a week without use
- [ ] Confirm every race date with its organiser
- [ ] Have a coach review the training plans in `src/lib/plan.ts`
- [ ] Make yourself a reviewer (`docs/accounts-setup.md`) and list full name, birth date and result links in the App Store privacy answers
- [ ] Check the gear picks and race tips (`docs/gear-sources.md`) and the medal times (`docs/medal-standards.md`) against their sources
- [ ] Use race brands such as HYROX and IRONMAN only to name the events. No logos, and no suggestion of a partnership
- [ ] Test on real iPhones through TestFlight
- [ ] App Store screenshots, description, age rating and privacy answers
