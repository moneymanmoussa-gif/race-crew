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

## Still to build
- [ ] Turn accounts on: see `docs/accounts-setup.md`
- [ ] Reminders for training days and race week
- [ ] A way to alert the owner when a report comes in

## Check before submitting
- [ ] Fill in the Supabase settings for the App Store build. Without them it ships as a demo
- [ ] Confirm every race date with its organiser
- [ ] Have a coach review the training plans in `src/lib/plan.ts`
- [ ] Use race brands such as HYROX and IRONMAN only to name the events. No logos, and no suggestion of a partnership
- [ ] Test on real iPhones through TestFlight
- [ ] App Store screenshots, description, age rating and privacy answers
