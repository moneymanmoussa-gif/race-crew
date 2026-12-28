# Race Crew

An iPhone app for groups who commit to races together. Built with Expo (React Native) and Apple Maps.

- `src/app` holds the screens, `src/components` the shared pieces, `src/lib` the race data, training plans and logic.
- `*.web.tsx` files are browser stand-ins, used only to preview screens on a computer.
- `supabase` holds the server: the database, its rules, and the Apple unlink function.
- iPhone builds use the live database (`eas.json`). On a computer, without a `.env` file, the app runs as a demo with made-up people. See `docs/accounts-setup.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Installs what the app needs |
| `npm start` | Runs the app for a phone or simulator |
| `npm run web` | Previews the screens in a browser |
| `npm test` and `npm run typecheck` | Check the logic and the code |
| `npx eas-cli build -p ios --profile production` | Builds the App Store version on Expo's servers |
| `npx eas-cli submit -p ios` | Sends that build to App Store Connect |

See `docs/app-store-checklist.md` for what is left before launch.
