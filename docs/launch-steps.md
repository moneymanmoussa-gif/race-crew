# From here to the App Store

In this order. Most waiting is for the company and Apple, so start with step 1. `npm run launch-check` says what is still missing.

**A faster start, chosen on January 2, 2027:** moneymanmoussa-gif joins Apple in their own name first, so the app can be tested on real iPhones soon. That means steps 3, 7, 9 and 10 with a few friends come first. The company (step 1) follows before the public launch. Then ask Apple to change the membership to the company, which a founder can do with its D-U-N-S number. Do that early, because it can be slow. Until it’s done, that person’s legal name is the seller.

| | Step | Who | How long |
| --- | --- | --- | --- |
| 1 | **Start a company** such as an LLC, and ask for its free D-U-N-S number. Then the company’s name is on the App Store, and not yours | Both | Days to weeks |
| 2 | **Get a web address** and an email address such as help@, and put the front page online. Once the company exists, run `npm run fill-in -- name="..." email=...`, so the page says who runs Race Crew. Then `npm run site` makes the folder to upload, `dist/site`. While the other pages have blanks it holds the front page alone, without links to them. Apple looks at it in the next step | Website | A few hours |
| 3 | **Join the Apple Developer Program** as that company, $99 a year. It needs that website, and an email address on the same web address. Going first as a person is faster, but then that person’s full name is public | Owner | Days, sometimes weeks |
| 4 | **Fill in the blanks**: `npm run fill-in -- name="..." address="..." email=... state=... answer="2 working days" site=https://...` It changes the website, the App Store page and the app at once. The address is public, so use a business or mailbox address | Website | Minutes |
| 5 | **Have a lawyer read** the four pages in `site`, and `legal-checklist.md`. Then take the word Draft off the terms | Both | A week |
| 6 | **Put the rest of the website online**: `npm run site` again, and upload the whole folder. Then open all five pages on a phone | Website | An hour |
| 7 | **The live database**: run what is waiting in `accounts-setup.md`, turn on Apple sign-in, set the keys for unlinking accounts, move to the paid plan | Owner | An hour |
| 8 | **Make the test account** for Apple’s reviewer, see `accounts-setup.md` | Owner | Half an hour |
| 9 | **Build the app**, see “The first build” below | Owner | An hour |
| 10 | **Test it on real iPhones** with TestFlight. Go through “On a real iPhone” in `app-store-checklist.md`, then invite 20 to 50 runners for two weeks | Both | 2 to 3 weeks |
| 11 | **Take the six pictures again** on a real iPhone, see `app-store-listing.md` | Look and design | An hour |
| 12 | **Fill in the App Store page**: `npx eas-cli metadata:push`, then app privacy, the reviewer’s notes and the country by hand | Owner | An hour |
| 13 | **Send it in.** Apple says at least half of apps are looked at within a day and 90% within two. If it says no, it says why, and you can fix it and answer | Owner | Days |
| 14 | **Release it by hand** on a day you both picked | Both | |

## The first build

1. On [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list), under Identifiers, add an App ID for `com.racecrew.app`. Turn on **Sign in with Apple** and **Declared Age Range**. The second one matters: Expo’s tool can’t turn it on by itself (checked in version 28.5), and without it the build stops with a message about the provisioning profile.
2. `npx eas-cli login`, with the Expo account that owns the project. Its number is already in `app.json`, so don’t make a second project.
3. `npx eas-cli build -p ios --profile production`
4. `npx eas-cli submit -p ios`. A little later the build shows up under TestFlight in App Store Connect.

## Every day after that

- Look at the reports. The app promises an answer within 24 hours.
- Check results for gold and elite medals.
- Answer the support email.

## Would Apple say no?

What reviewers most often stop, and where Race Crew stands:

| Apple’s rule | Where we are |
| --- | --- |
| The app has to be finished (2.1) | No “coming soon” or demo text in the iPhone version. The reviewer gets a friend that answers |
| People’s posts need a filter, reporting, blocking and contact (1.2) | All four are in. The contact row shows up once the support email is filled in |
| Deleting the account inside the app (5.1.1) | In the You tab. Unlinking from Apple needs the keys in step 7 |
| Privacy policy in the app and on the page (5.1.1) | In the app once the website is online |
| Other people’s brands (5.2.1) | Done, both of you chose this in January 2027. These races have a plain name of ours, such as Chicago Hybrid Race, everywhere in the app. The organizer’s own name is only in the small print of the race page, next to a note that we’re not connected. No logos. None on the App Store page, its pictures or the website. `src/lib/also.ts` does this, and a test fails if a brand shows up anywhere else |
| Health advice (1.4.1) | General information, with sources and a warning at sign-up, on every plan and in the terms |
| Buying (3.1.1) | Nothing to buy, and the website doesn’t talk about it |
| Signing in (4.8) | Only Sign in with Apple |
| Reasons for the camera and photos (5.1.1) | Asked for when needed, and each says why |

Nobody can promise that Apple says yes. This has been checked in the code and in a browser, not on an iPhone.
