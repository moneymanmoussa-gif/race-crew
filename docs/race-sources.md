# Where the race dates come from

Checked on 29 December 2026 with web searches. The race websites could not be opened from the build machine, so each date
is what a search result said the page shows. **Open each organiser's page and confirm the date before launch.**
To change a race, edit `src/lib/races.ts`, run `npm run seed`, then run the races part of `supabase/migrations/0002_seed.sql` on the live database.

| Races | Sources |
| --- | --- |
| HYROX | [Hybrid Fitness Media, worldwide](https://hybridfitnessmedia.com/2026/12/17/hyrox-2027-schedule/), [North America](https://hybridfitnessmedia.com/2026/07/14/hyrox-north-america-2027-schedule-so-far/), [Roxwall](https://roxwall.fr/en/blog/calendrier-hyrox-2026-2027-dates), [endurance.biz](https://endurance.biz/2026/industry-news/targeting-2-million-athletes-hyrox-expands-global-calendar-for-2026-27-season/) |
| IRONMAN and 70.3 | [Slowtwitch](https://www.slowtwitch.com/triathlon/ironman-releases-full-2027-american-and-canadian-race-schedule/), [Triathlon Atlas](https://triathlonatlas.com/en/ironman-70-3-schedule), [TriRating, Kona](https://www.trirating.com/kona-2027/), [KRTV, Montana](https://www.krtv.com/news/great-falls-selected-to-host-montanas-first-full-distance-ironman-race), [Lake George Examiner](https://www.lakegeorgeexaminer.com/ironman-triathlon-coming-to-lake-george/) |
| Spartan | [Spartan 2027 schedule](https://www.spartan.com/en/blog/2027-spartan-race-schedule), [Find a race](https://www.spartan.com/en/race/find-race) |
| Marathons | [Rundida US](https://rundida.com/marathon/usa/), [Rundida world](https://rundida.com/marathon/2027/), [Runningix Europe](https://runningix.com/en/european-marathons-2027/), [Marathon Scout](https://marathonscout.com/collections/2027-race-dates-announced), [Marathon Journal](https://marathonjournal.com/2027-global-running-calendar/), [Runner's Math](https://runnersmath.com/marathons-2027), [Sunrise Run Co](https://sunriserunco.com/the-best-spring-marathons-in-the-united-states/) |
| Half marathons | [Rock 'n' Roll events](https://www.runrocknroll.com/events), [Indy Mini](https://indymini.com/5k/), [Sapphire Running Zone](https://www.sapphirerunningzone.com/post/top-20-us-half-marathons-2027), [RunGuides](https://www.runguides.com/north-america/runs/half-marathon/all), [Racecast](https://racecast.io/spring-half-marathons) |
| Ultras | [The Mile After](https://themileafter.com/ultramarathon-schedule), [Ultra Race Calendar](https://ultraracecalendar.com/calendar/2027/100mi/united-states/), [Summit Line](https://runsummitline.com/guides/ultramarathon-calendar-2027), [Aravaipa](https://www.aravaiparunning.com/cocodona/), [Comrades](https://comrades.com/race-information) |

The date came from the organiser's own page or announcement for: the marathons in Houston, Miami, Mesa, Little Rock, Virginia Beach (Shamrock),
Vienna, Cincinnati (Flying Pig), Copenhagen, Stockholm, San Francisco, Dayton (Air Force), Long Beach, Detroit, Minneapolis (Twin Cities), Toronto,
Dublin, Amsterdam and Honolulu, the Walt Disney World weekend, Indy Mini, the Rock 'n' Roll races, Cocodona, Canyons, Vermont 100, Run Rabbit Run,
UTMB, Comrades and the Spartan races. A race with no `site` in `races.ts` is one whose web address could not be confirmed.

## Check these first

- **Sources disagree:** HYROX Cancun (starts Feb 17 or 19), Paris Marathon (Apr 4, older pages say Apr 11), 70.3 Mont-Tremblant (Jun 20 or 21),
  70.3 Rockford (missing from one schedule), Brooklyn Half (May 22, not on the organiser's page), Spartan Jacksonville (Feb 27 to 28, an older page says May 16).
- **Only one source:** HYROX Vienna, Cologne and London, California International Marathon, Bandera 100K.
- **Expected, not confirmed:** Wasatch Front 100.
- **Place not confirmed:** Spartan SoCal, Arizona, Houston, Palm Beach, Charlotte, San Diego, New Jersey, Seattle (May), Montana, Cincinnati,
  New England, Poconos, Michigan, Nashville and Virginia. The pin is in the right region, not at the venue.
- **No 2027 date found yet:** HYROX New York, 70.3 Michigan, Dallas, Vermont City, Vancouver, Ottawa and Valencia marathons, JFK 50, Rocky Raccoon 100.
