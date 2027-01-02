# The App Store page

Everything Apple asks for on the app’s page, ready to use. The texts, the age rating answers and the pictures are in `store.config.json`, so nobody has to type them: `npx eas-cli metadata:push` sends them to App Store Connect. That tool is still being tested by Expo, so read the page over in App Store Connect afterwards.

These parts can’t be sent that way. Fill them in by hand, from this page: **app privacy**, **notes for the reviewer** and **where the app is sold**.

## What people see

| Part | Text | Longest |
| --- | --- | --- |
| Name | Race Crew: Train With Friends | 30 |
| Subtitle | Marathon & triathlon training | 30 |
| Category | Health & Fitness, then Sports | |
| Price | Free, nothing to buy | |
| Age | 18+ | |

Under the icon on the phone it just says Race Crew. The longer name helps people find it, and it is more likely to be free. We found no app called exactly Race Crew on December 30, 2026, but there is a [Run Crew](https://apps.apple.com/us/app/id6752634081). Only App Store Connect can say if the name is free.

The description, the keywords and the promotion line are in `store.config.json`. Never put a race’s brand in any of them.

## The pictures

Six pictures in two sizes, in `store`. The people and the races in them are made up.

They were made from the browser preview. Letters and a few details look a little different on a real iPhone, and Apple wants pictures of the real app. **Take the same six screens on a real iPhone once the test version runs, and swap them in.** There is no picture of the map yet, because the browser draws another map than the iPhone.

## Age rating

The answers are in `store.config.json`: people can post and chat, it has health and fitness topics, it checks ages, and there are no ads, no gambling and no medical advice. The rating is set higher by hand, to 18+.

App Store Connect asks a few things the tool doesn’t send yet:

| Question | Answer |
| --- | --- |
| Social media | Yes |
| Turned off for people under 13 | Yes. Nobody under 18 can make an account |
| Shared location | No. Friends see a home city that you type in, never where you are |
| Contests | No. Challenges between friends have no prizes |

## App privacy

First question, “Do you or your partners collect data from this app?”: **Yes**. Then tick these. For every one: **linked to the person**, **not used for tracking**, and only for **App Functionality**.

| Apple’s name | What it is in Race Crew |
| --- | --- |
| Contact Info: Name | First name. Full name only while a gold or elite result is checked |
| Contact Info: Email Address | The one Apple passes on when someone signs in |
| Health & Fitness: Fitness | Sessions, distance, time and how it felt |
| Location: Coarse Location | The home city people pick. The app never reads the phone’s location |
| Contacts | Who is friends with whom in the app. The phone’s address book is never read |
| User Content: Photos or Videos | The profile picture |
| User Content: Other User Content | Posts, comments, notes, meetups, medals and races people add |
| Identifiers: User ID | The account number |
| Identifiers: Device ID | The address Apple gives a phone for notifications, if someone turns them on |
| Other Data | Birth date and bib number for a result check, and the technical details in `site/privacy.html` |

Leave everything else empty. The same list is in `app.json` under `privacyManifests` and the longer version in `site/privacy.html`. Change all three together.

## Notes for the reviewer

Fill in the friend code (see “A friend for Apple’s reviewer” in `accounts-setup.md`), then paste this under App Review Information. Your name, phone number and email go in the boxes there. Don’t write them in this repository.

> Race Crew helps friends pick a race, train for it together and share the finish.
>
> SIGNING IN: The app only uses Sign in with Apple, so any Apple Account works and there is no password to give you. Tick the box and sign in. On the next screen type a name, an age of 18 or more, and this friend code: FRIEND-CODE. Our test account Casey has saved you a spot in a race. Tap “I’m in too”.
>
> THE PARTS WITH FRIENDS: Casey is a test account and becomes your friend right away. Pull down to refresh, then look at the Friends tab for workouts, comments, challenges and medals.
>
> SAFETY: Names, posts, comments, meetups and races are checked for offensive words before they are saved. To report or block someone, tap the person, or the dots beside a post or comment. Three reports hide something right away, and we review every report within 24 hours. To reach us: You tab, Contact us.
>
> DELETING AN ACCOUNT: You tab, scroll down, Delete my account.
>
> AGE: The app is for adults. It asks for an age, and uses Apple’s age check where the law asks for it.
>
> NOTHING TO BUY: Everything is free in this version.
>
> HEALTH: Plans are general information, with sources in the app under Read more. The app says it is not medical advice when you sign up, on every plan and in the terms.
>
> RACES: Names, dates and places are public facts. Races with a company’s brand have a plain name of our own, such as Chicago Hybrid Race. The organizer’s own name only appears once, in the small print of the race page, so people can tell which race it is. There are no race logos, the medals are our own drawings, and the app says it is not connected to any race.
>
> LOCATION: The app never reads it. The map shows the home city a person picked. Camera and photos are only asked for when someone adds a picture.

## Other questions Apple asks

| Question | Answer |
| --- | --- |
| Encryption | Only the standard kind. `app.json` already answers this |
| Content from others | Yes: open source parts and public facts about races and clubs. We may use them |
| Advertising identifier | Not used |
| Where to sell | United States only at first, see `legal-checklist.md` |
| Trader status, for Europe | Not needed while the app isn’t sold there |
| When to release | By hand, after approval. Pick the day yourselves |
