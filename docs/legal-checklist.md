# Legal checklist

For the owner and a lawyer. Written December 30, 2026, from search summaries: the official pages could not be opened from the build machine. **This is not legal advice, and no app can be called fully legal without a lawyer who knows where it launches.**

**The simplest way to lower the risk: launch in the United States only, for adults only.** Europe and the UK add rules about privacy, online safety and traders that need their own work.

## What was done, and what is left

| Risk | Done in the app | Still to do |
| --- | --- | --- |
| **Brand names.** In October 2026 HYROX [sent legal letters](https://the5krunner.com/2026/10/15/hyrox-cease-and-desist-scrapers/) to at least eight sites and apps, about copied results and about using its name. “IRONMAN” and “[70.3](https://trademarks.justia.com/850/36/70-85036890.html)” are registered too, and Apple can refuse an app that uses other people’s brands | Kinds of race and the races themselves have plain names. The organizer’s own name only appears once, in the small print of the race page, next to a note that we’re not connected. Typing it in the search still finds the race. None on the App Store page, its pictures or the website. We never copied results, and there are no logos | Ask a lawyer about listing those events at all, before launch. Never use brand names or logos in the app’s name, keywords, screenshots or ads |
| **Age.** Texas can [enforce its app store age law](https://www.privacyworld.blog/2026/11/app-store-age-verification-laws-your-questions-answered-updated/), and [California’s](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/faq-digital-age-assurance-act-california-youth-safety-on-the-internet) starts January 1, 2027. About 20 states have rules for minors on social apps | Adults only. The app asks the iPhone’s age check where the law applies | Set the App Store age rating to 18+. Try the age check on a real iPhone. Have a lawyer confirm it is enough |
| **Health data.** Washington’s [My Health My Data Act](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy) covers fitness data and small companies too, and lets people sue | A separate health data policy, a copy of your data in the app, deleting in the app, no ads and no selling | Link the policy on the website’s front page (done in `site/`) and in the App Store listing |
| **People’s posts.** Apple asks for a filter, reporting, blocking and a way to reach you | All four, a stronger filter, and rules against sexual content made with software | Someone has to check reports every day. Register a [DMCA agent](https://www.copyright.gov/dmca-directory/), a small fee, for copyright complaints |
| **Injuries.** People train hard with this app | Clear warnings in the terms, when joining a race and under every plan | Have a coach review the plans. Ask an insurer about liability cover. Run the app through a company, not a person |
| **Subscriptions.** Nothing is for sale in the first version, and the website doesn’t mention Plus (the texts wait in `plus-texts.md`). The federal “click to cancel” rule is gone, but [states have their own](https://www.cooley.com/news/insight/2025/2025-06-04-california-automatic-renewal-law-amendments-take-effect-on-july-1-2025), and Apple wants the full terms next to the button | Price, renewal, trial end and how to cancel are on one screen, with a reminder two days before | See `making-money.md`. Confirm with a lawyer when payments go in |
| **Agreeing to the terms** | A box to tick before signing in. The server notes which version and when, and asks again when it changes | Fill in the yellow gaps in `site/`, then have the terms checked |
| **Garmin** | Nothing is connected yet. Strava is out, because its rules don’t let friends see each other’s workouts | See `connect-apps.md` |
| **Other people’s work** | All open source parts allow this use, and are credited in the app | Run `scripts/build-licenses.ts` after adding a package |
| **Who owns the app** | | Put in writing who owns the code, the name and the money, for everyone who worked on it |

## Before launch

- [ ] Start a company, such as an LLC, and publish the app under it
- [ ] Have the name “Race Crew” checked as a trademark. A web search on December 30, 2026 found one old, inactive registration for tool bags ([77835948](https://markinton.com/trademark/race-crew-77835948)), and an app called Run Crew
- [ ] Fill in every yellow gap in `site/` with `npm run fill-in`: name, address, email, state law and answer time
- [ ] Put `site/` online, then set `EXPO_PUBLIC_SITE_URL` and `EXPO_PUBLIC_SUPPORT_EMAIL` in `eas.json`
- [ ] Have a lawyer read the four pages in `site/`
- [x] Run `supabase/migrations/0014_hardening.sql` on the live database, after `0013`
- [ ] Ask the lawyer about race names. Races with a company’s brand have a plain name of ours, like “Chicago Hybrid Race”, on the map, bibs, medals and shared pictures. The organizer’s own name stands once in the small print of the race page, to say which race it is
- [ ] Agree who sees profile pictures. Only friends do now, which keeps strangers’ photos out of the app. Reported ones have to be looked at every day, see `docs/accounts-setup.md`
- [ ] Let the lawyer look at the drawings on the medals (`src/lib/art/scenes.ts`). They are our own and carry no race’s name or logo, but some show famous buildings, and the owners of a few buildings protect how they look
- [x] Make the App Store privacy answers match `site/privacy.html`. They are in `app-store-listing.md`
- [x] Take App Store screenshots with made-up race names. They are in `store`
