# What was asked for and decided

A summary of the owner's chat with Claude about Race Crew, December 25 to 30, 2026, for anyone, or any Claude, who joins the project. The code shows what was built. This shows why.

It was written from the chat and checked against `main` at `a26071d`. If it disagrees with the code or with another file here, trust those. The owner is moneymanmoussa-gif, and the other builder is nateanson1-lab.

## The idea

An app for groups of friends who commit to races together: they pick a race, train for it, share gear and see how the others are doing. The owner asked for:

- **A real iPhone app** that people download from the App Store. Not a website.
- **Every kind of race**, from HYROX and marathons to Ironman, obstacle races and ultras.
- **A map feel**, with people's names and races on it.
- **Social first.** Friends matter as much as the training.

## Decisions, and the reason for each

| Decision | Why |
| --- | --- |
| The map shows only you and your friends. Everyone else is just a number on a race | The owner didn't want everyone on a public map |
| Gold and elite medals need proof | Anyone could type in a fast time. A reviewer matches the name, age, bib number and time with the official result |
| No ID checks for now | Matching official results came first. ID checks can come later |
| Races can be private | Many races are never announced. Only invited friends see one. It can be opened to everyone later, but not made private again |
| People choose to be in Compare, and it is off until they do. Friends can always compare | It shows training to people who aren't friends. Famous athletes who aren't on the app are never added |
| Training plans are our own | They follow published advice, mostly Runna for running and Triathlete for Ironman, with links in the app. Nothing is copied. See `training-sources.md` |
| Public plans from other coaches are listed as links | The owner wanted a full list for every kind of race. There are 69 |
| Run clubs sit beside the races | The owner asked for public clubs people can join. There are 315 in 46 cities |
| The app comes before the App Store page | The owner wanted to build more of the app first |

These three came with "Launch ready" from nateanson1-lab, and the owner had it merged:

- **Adults only.** The age limit went from 13 to 18.
- **Plain names for kinds of race.** HYROX became "Hybrid race", Ironman "Full triathlon" and 70.3 "Half triathlon". Real events keep their own names.
- **Race Crew Plus**, a paid version. It is only a demo, and the iPhone app locks and charges nothing. See `making-money.md`.

## What was built, in order

1. The iPhone app, accounts, and tools to report and block people
2. The live database
3. Friends, plans sent between friends, gear and medals
4. Proof for gold and elite medals
5. The friends-only map, nudges, week goals and a fuller training plan
6. The privacy policy
7. Workout logging, challenges, race week, comments and meetups
8. More races (305 now), race-day facts and Advanced plans
9. Goal times, races near home, pictures to share, a season page and progress charts
10. Run clubs
11. Private races
12. Rebuilt training plans and the list of public plans
13. Compare
14. From nateanson1-lab: the Garmin and Strava demo, the new look, crash protection, stricter server rules, the website and the legal notes
15. The shared rules in `CLAUDE.md`

## Being worked on

As of December 30, 2026. Check the open pull requests for what is true now.

- **Moving sessions to other days, and easing back in after time away.** Built and waiting to be tested and merged, in pull request 4. The privacy page needs a few words about it, which both people decide.
- **Automatic saving and updates between the two Claudes.** The owner asked for it. The plan is to save each person's work to their own branch and tell each Claude what the other changed. Merging and the live database stay manual, and nateanson1-lab has to agree first.

## Suggested, but not agreed

Ask the owner before building any of these:

- An inbox for reports and corrections
- "Do this run with your club" inside the training plan
- Apple Health, invite links and phone alerts

## Not tried yet

- A real iPhone. Everything was tested in a browser
- Real Apple sign-in, payments, Garmin and Strava
- Phone reminders, and sharing a picture from a phone

A coach hasn't reviewed the training plans, and a lawyer hasn't read the policies. Most sources were read through search only, so every link needs opening before launch.

## Where to look next

- `app-store-checklist.md`: everything left before launch
- `accounts-setup.md`: the database and Apple sign-in
- `../CLAUDE.md`: who does what, and the rules for changes
