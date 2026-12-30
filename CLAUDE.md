# Race Crew: shared rules

Two people build this iPhone app, each with their own Claude. These rules keep the two from getting in each other's way. `README.md` says where things are, and `docs/app-store-checklist.md` says what is left before launch.

## Before you change anything

1. Run `git fetch origin` and start a new branch from `origin/main`. One branch for each feature, named after it, like `apple-health`.
2. Look at the open pull requests (`gh pr list`, or the GitHub tools you have). If one already does this, or changes the files you need, tell your person before you start.
3. Never push to `main`, and never push to the other person's branch unless your person asks.

## Who does what

| Area | Who |
| --- | --- |
| Training plans, races, run clubs, friends, medals, Compare | moneymanmoussa-gif |
| The live database | moneymanmoussa-gif |
| Look and design, Garmin and Strava, website, legal pages, paid version | nateanson1-lab |

Working in the other person's area is fine when both agree on it first.

Almost every feature touches these files, so keep changes to them small, add rather than reorganize, and get them merged soon: `src/lib/store.tsx`, `src/lib/types.ts`, `src/lib/snapshot.ts`, `src/lib/sample.ts`, `src/components/ui.tsx`, `tests/server.test.ts`.

## When a feature is done

1. `npm run typecheck` and `npm test` must pass. Add tests for new rules and logic, and look at new screens in light, dark and large text.
2. Push the branch and open a pull request to `main`. Say what people will notice, what you tested, what you did not test, and what has to be decided or run by hand.
3. Keep it small enough to check in one sitting. If it passes about 30 files, split it.
4. The other person's Claude tests it before it is merged. Merge only when your person says so.
5. After a merge, both start again from the newest `main`.

Say plainly what has not been tried. A browser preview is not an iPhone.

## Both people decide

Ask before you build any of these, and list them at the top of the pull request: the age limit, prices and what is free, what we call things, who can see what about someone, and anything in the terms or privacy policy.

## The database

- Only moneymanmoussa-gif's Claude changes the live database, and only after that person says yes to that change. Everyone else writes the file and leaves it for them.
- Changes go in a new numbered file in `supabase/migrations`. Check `main` and the open pull requests for the next free number.
- Never edit a file that has been run on the live database. `docs/accounts-setup.md` says how far that is, so update it after running one. `0002_seed.sql` is the exception: `npm run seed` writes it from the race list.
- Say in the pull request if a file must be run before the next iPhone build.
- Tables live in the private schema `app`, and the app only calls functions in `public`. Each new one needs `security definer`, `set search_path = ''`, a check of who is asking, `revoke all ... from public, anon` and `grant execute ... to authenticated`. Test it in `tests/server.test.ts`, also as someone who should not get through.

## Writing for the app

- Plain, short American English. Say what happens, not how it works inside.
- Take colors, text sizes and buttons from `src/components/ui.tsx`.
- Files ending in `.web.ts` or `.web.tsx` only serve the browser preview. The iPhone uses the one without `.web`.
- Dates, times, paces and advice need a source in `docs`. Never make one up.

## Never in this repository

Passwords, secret keys, `.env` files, or anyone's private details. The Supabase address and publishable key in `eas.json` are meant to be public.
