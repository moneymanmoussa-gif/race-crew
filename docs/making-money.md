# How Race Crew can make money

Written December 30, 2026, from search summaries. Prices and rules change, so check them again before launch. Nothing here is a promise: whether it pays depends on how many people join and stay.

## The idea in one line

Everything people do together is free, because friends bring friends. **Race Crew Plus** is for people who want to do better on race day.

| Free, always | Plus |
| --- | --- |
| Races, crews, friends, map and run clubs | A pace for every session and race-day splits, from a goal time |
| Beginner and Intermediate plans | Advanced plans |
| Logging, challenges, meetups, comments and medals | Comparing with people just ahead and top athletes |
| Comparing with friends, and the last 12 weeks | The last 26 weeks in one chart |

What is locked is one list in `src/lib/plus.ts`. **The iPhone app locks nothing yet.** Plus only works in the demo, where nothing is charged.

## The price

**$49.99 a year with 7 days free, or $7.99 a month.** It is below what people already pay for training apps:

| App | A year | A month |
| --- | --- | --- |
| **Race Crew Plus** | **$49.99** | **$7.99** |
| [Strava](https://the5krunner.com/subscription-prices/) | $79.99 | $11.99 |
| [Runna](https://en.run-motion.com/what-running-coaching-apps-cost/) | $119.99 | $19.99 |
| [TrainingPeaks Premium](https://en.run-motion.com/trainingpeaks-alternatives/) | $134.99 | $19.95 |

Runna stops at the marathon. Race Crew also has hybrid races, triathlons, obstacle races and ultras in one place, with friends.

- Trials of 5 to 9 days do well for fitness apps: about 47% of people who start one pay ([RevenueCat's 2026 numbers](https://thesocialoutline.com/blog/subscription-app-funnel-benchmarks)).
- Free apps with a paid tier turn about 2.1% of downloads into payers within 35 days. Apps that ask for money up front get about 10.7%, but fewer people let their friends in. For an app that needs crews, free first is the better bet.

## What it takes

Apple keeps 15% for small businesses once you join its [Small Business Program](https://developer.apple.com/app-store/small-business-program/), so a yearly Plus brings in about $42.49. Running costs are about $415 a year: Apple's developer membership ($99), a paid Supabase plan (about $25 a month) and a web address (about $16).

| Goal | Needed a year | People paying yearly | Downloads, if 2.1% pay |
| --- | --- | --- | --- |
| Covers the basics | $415 | 10 | 500 |
| Covers a careful first year, with a lawyer and insurance | $3,400 | 81 | 3,900 |
| Leaves $1,000 a month | $12,415 | 293 | 14,000 |
| Leaves $5,000 a month | $60,415 | 1,422 | 67,700 |

That is before tax, ads and your own time. The second row assumes about $2,000 for a lawyer and $985 for insurance and registering a company, which vary a lot.

**The two numbers to watch:** how many people bring a friend in their first week, and how many who start a trial still pay after a year.

## How people find it

1. **The "You’re in" screen.** Right after picking a race, it asks people to bring their crew.
2. **Pictures.** Races, medals and weeks turn into pictures for Instagram and group chats.
3. **Run clubs and hybrid gyms.** One coach who sends a plan can bring 20 people. The app already lists 315 clubs in 46 cities. Start in one city.
4. **Race weekends.** Bibs and countdowns are most fun in the last month before a big race.

Later, and only with a clear label: links to gear that pay a commission, or races and clubs that pay to be featured. The gear page says “No one pays to be here”, so that has to change first, and the law asks for a clear notice next to every such link.

## Switching payments on

- [ ] Put the Plus parts back on the website, and ask everyone to agree to the new terms: `plus-texts.md`
- [ ] Agree with everyone involved, in writing, who owns the app and how money is shared
- [ ] In App Store Connect, sign the paid apps agreement and add bank and tax details. Join the Small Business Program
- [ ] Make two subscriptions in one group, `plus_year` with a 7-day free trial and `plus_month`
- [ ] Add a payments tool. RevenueCat (`react-native-purchases`) is a common choice, and is free for small amounts
- [ ] Show the App Store’s own price instead of the ones in `src/lib/plus.ts`, and connect buying, restoring and cancelling in `src/app/plus.tsx`
- [ ] Keep who has Plus on the server too, so it can’t be faked
- [ ] Put `site/` online first. Apple turns down subscriptions without working links to the terms and the privacy policy
- [ ] Turn it on with `SELLING` in `src/components/plus-bits.tsx`
- [ ] Send the yearly reminder that California asks for, before each renewal, and check with a lawyer whether Apple’s emails cover it
