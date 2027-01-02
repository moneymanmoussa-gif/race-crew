# Race Crew

An iPhone app for groups who commit to races together. Built with Expo (React Native) and Apple Maps.

- `src/app` holds the screens, `src/components` the shared pieces, `src/lib` the race data, training plans and logic.
- `*.web.tsx` files are browser stand-ins, used only to preview screens on a computer.
- `supabase` holds the server: the database, its rules, and the Apple unlink function.
- `site` is the website: a front page, terms, privacy, health data policy and support. Open `site/index.html` to see it.
- iPhone builds use the live database (`eas.json`). On a computer, without a `.env` file, the app runs as a demo with made-up people. See `docs/accounts-setup.md`.

Working on this with someone else? The rules both of you and your Claudes follow are in `CLAUDE.md`. Claude Code also saves your work to your own branch and tells you what the other person uploaded; that is `.claude/hooks/sync.mjs`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Installs what the app needs |
| `npm start` | Runs the app for a phone or simulator |
| `npm run web` | Previews the screens in a browser |
| `npm test` and `npm run typecheck` | Check the logic and the code |
| `npx eas-cli build -p ios --profile production` | Builds the App Store version on Expo's servers |
| `npx eas-cli submit -p ios` | Sends that build to App Store Connect |
| `npm run launch-check` | Says what is still missing before the App Store |
| `npm run site` | Makes the folder to put online, `dist/site` |
| `npm run fill-in` | Puts the company, address, email and website in every blank at once |
| `npx eas-cli metadata:push` | Fills in the App Store page from `store.config.json` |

## Where things come from

- Gear picks and race tips: `src/lib/gear.ts`, with sources in `docs/gear-sources.md`
- Medal ranks: `src/lib/medals.ts`, with sources in `docs/medal-standards.md`
- Profile pictures: `src/lib/faces.tsx` keeps them on the phone, `supabase/migrations/0015_pictures.sql` decides who sees them
- Signing up: `src/app/welcome.tsx`. The age is only checked on the phone. `supabase/migrations/0016_invites.sql` decides what a friend code shows
- Cities: `src/lib/cities.ts` is built by `scripts/build-cities.mjs`, with sources in `docs/race-sources.md`. `src/lib/places.ts` decides what is around a city
- Adding and changing a race: `src/app/add-race.tsx` and `src/lib/new-race.ts`. `supabase/migrations/0017_better_races.sql` decides who can
- Medal wall, the picture with every medal on it: `src/lib/wall.ts` decides what hangs where, `src/components/medal-wall.tsx` draws it
- What is on a medal: `src/lib/art`. `places.ts` says which drawing a place gets and `scenes.ts` holds the drawings, all our own. A race in a new city needs that city in `places.ts`, and a test says so
- Photos of real medals: `src/lib/photo-store.ts`. They stay on the phone and are never sent to the server
- Calling a friend out for a race: `src/lib/callout.ts`, `src/components/callout.tsx` draws the bib, and `supabase/migrations/0020_callouts.sql` decides who can
- Puzzle medal, one piece of a race's medal for each friend on it: `src/lib/puzzle.ts` cuts it and says who holds what, `src/components/puzzle.tsx` draws it
- Golden bibs, three special invites for everyone: `src/lib/golden.ts`, `src/components/golden.tsx`, and `supabase/migrations/0021_golden.sql` decides who can use one
- Message from day one, a video that opens at the finish: `src/lib/day-one.ts` says when it opens, `src/lib/clip-files.ts` keeps the films on the phone, and they are never sent to the server
- Your year, the recap in December and January: `src/lib/year.ts` counts, `src/components/year-pages.tsx` draws the pages, `src/components/story.tsx` turns them, and `supabase/migrations/0022_year.sql` sends the whole year
- Notifications: `supabase/migrations/0023_push.sql` decides who hears what, `supabase/functions/_shared/news.ts` says it, and `supabase/functions/push` hands it to Apple. In the app, `src/lib/push.ts` and `src/app/notifications.tsx`
- Goal times and training paces: `src/lib/pace.ts`, with sources in `docs/pace-sources.md`
- Follow along, the timer that walks through a session: `src/lib/follow.ts` reads the steps in `src/lib/sessions.ts`, so a new way of writing a step needs a look there, and a test says so
- Warm-ups, stretches and hip and core work: `src/lib/routines.ts`, with sources in `docs/routine-sources.md`
- Recovery time between races: `src/lib/season.ts`, with sources in `docs/season-sources.md`

See `docs/launch-steps.md` for the way to the App Store step by step, `docs/app-store-listing.md` for the App Store page, `docs/app-store-checklist.md` for the long list of what is left, `docs/legal-checklist.md` for what a lawyer should look at, and `docs/making-money.md` for the business side.
