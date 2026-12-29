# Connecting Garmin and Strava

People connect Garmin or Strava once, and the workouts they finish add themselves.

**So far this only works in the demo.** The screen (`src/app/connect.tsx`) and the rules for where a workout goes (`src/lib/connect.ts`) are done and tested. The workouts are made up by `demoActivity` in `src/lib/sample.ts`, and nothing is sent to or from Garmin or Strava. The iPhone app hides all of it until the steps below are done.

## Where a workout goes

| What comes in | What we do |
| --- | --- |
| Fits a session of the main race: same kind, the same day or a day either side, and at least half of what the plan asked for | Tick it off and add the numbers |
| Any other run, ride, swim or gym session | Add it as an extra workout, up to six a day like on the server |
| The same workout from the other app, or already typed in | Keep one. Many people have Garmin send everything to Strava |
| A session ticked off by hand, without numbers | Add the numbers |
| Walks, yoga, e-bikes and anything else | Leave it out |

We only use the kind of workout, the day, the distance and the time.

## Making it real

Checked on December 29, 2026 through search summaries. The pages could not be opened from the build machine, so read the current terms before applying.

1. **Apply to Garmin first.** Garmin reopened its [developer program](https://developer.garmin.com/gc-developer-program/overview/) in October 2026. The Starter level is [reported](https://www.dcrainmaker.com/2026/10/garmin-connect-api-revamps-connect-developer.html) to be free for up to 1,000 users. Expect to need a public website and a privacy policy, and maybe a registered company. Workouts are sent to us after each sync, starting from the day someone connects.
2. **Ask Strava before building anything.** Its [API policy](https://www.strava.com/legal/api_policy) is a poor fit today:
   - Section 6.2 says data can’t be kept longer than seven days. We show eight weeks and more.
   - Section 2.3 says a person’s data may only be shown to that person. Friends, challenges and the feed all show it to others. Section 6.1 seems to make an exception for apps with up to 9,999 people, but developers [asking about it](https://communityhub.strava.com/developers-api-7/standard-tier-showing-members-activities-in-a-private-club-group-retention-beyond-the-7-day-cache-14100) have had no clear answer.
   - Section 7.4 says data goes within 30 days after someone disconnects. The demo keeps it, so that has to change.
   - The developer needs a [paid Strava subscription](https://communityhub.strava.com/insider-journal-9/an-update-to-our-developer-program-13428).
3. **Build the server part.** A function that signs people in to Garmin, one that takes in their workouts and uses the rules above, and a new migration that stores the connection, the app each workout came from and its id.
4. **Show the credit.** Garmin’s [brand guidelines](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf) ask for it wherever others see the data. The app says “From Garmin” in the feed, the plan and the workout list. Check the exact wording. Use their official buttons for signing in.
5. **Update the privacy policy** and the App Store privacy answers before switching it on.

Apple Health is another way in. Garmin’s iPhone app can [send workouts there](https://support.garmin.com/en-US/?faq=lK5FPB9iPF5PXFkIpFlFPA), but only while it is open, and Apple Watch workouts are there too. It needs no approval from Garmin or Strava. The privacy policy says we don’t collect Apple Health data, so that would have to change first.
