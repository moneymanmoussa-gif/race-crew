# Before Race Crew can go on the App Store

## Only the owner can do
- [ ] Join the Apple Developer Program, as an individual or a company
- [ ] Create an Expo account, which builds the app without a Mac
- [ ] Confirm the name "Race Crew" is free on the App Store and is not someone's trademark
- [ ] Settle the app's ID (now `com.racecrew.app` in `app.json`). It is permanent after the first release
- [ ] Get a privacy policy page and a support contact page online

## Still to build
- [ ] Real accounts and shared crews, so people see each other (includes a server and database)
- [ ] Sign in with Apple
- [ ] Delete my account, inside the app (Apple requires this once there are accounts)
- [ ] Report a post, block a person, and filter offensive content (Apple requires this for chat)
- [ ] Reminders for training days and race week

## Check before submitting
- [ ] Set `SHOW_SAMPLE_PEOPLE` to `false` in `src/lib/sample.ts`
- [ ] Confirm every race date with its organiser
- [ ] Have a coach review the training plans in `src/lib/plan.ts`
- [ ] Use race brands such as HYROX and IRONMAN only to name the events. No logos, and no suggestion of a partnership
- [ ] Test on real iPhones through TestFlight
- [ ] App Store screenshots, description, age rating and privacy answers
