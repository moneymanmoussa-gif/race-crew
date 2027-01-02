# Where the race dates come from

First gathered on 29 December 2026 from web searches, then checked on 30 December 2026 against the organizers' own pages where those could be read.
The pages were read as copies saved that day or shortly before, not live. "Read on the organizer's page" below says which dates that covers.
**For every other race, open the organizer's page and confirm the date before launch.**
To change a race, edit `src/lib/races.ts`, run `npm run seed`, then run the races part of `supabase/migrations/0002_seed.sql` on the live database.

| Races | Sources |
| --- | --- |
| HYROX | [Hybrid Fitness Media, worldwide](https://hybridfitnessmedia.com/2026/12/17/hyrox-2027-schedule/), [North America](https://hybridfitnessmedia.com/2026/07/14/hyrox-north-america-2027-schedule-so-far/), [Roxwall](https://roxwall.fr/en/blog/calendrier-hyrox-2026-2027-dates), [endurance.biz](https://endurance.biz/2026/industry-news/targeting-2-million-athletes-hyrox-expands-global-calendar-for-2026-27-season/), [Rox Connect](https://roxconnect.com/races/), [HYROX Races](https://hyroxraces.com/races/world-schedule/), [Spized](https://www.spized.com/en/magazin/sport-hyrox-calendar-2027), [BOXROX](https://www.boxrox.com/hyrox-expands-global-2026-27-season-to-2-million-athletes-and-107-races/), [RoxRadar](https://www.roxradar.com/), [ma.to, Hong Kong](https://ma.to/event/aia-hyrox-hong-kong-07-jan-2027) |
| IRONMAN and 70.3 | [Slowtwitch](https://www.slowtwitch.com/triathlon/ironman-releases-full-2027-american-and-canadian-race-schedule/), [Triathlon Atlas](https://triathlonatlas.com/en/ironman-70-3-schedule), [TriRating, Kona](https://www.trirating.com/kona-2027/), [KRTV, Montana](https://www.krtv.com/news/great-falls-selected-to-host-montanas-first-full-distance-ironman-race), [Lake George Examiner](https://www.lakegeorgeexaminer.com/ironman-triathlon-coming-to-lake-george/). Outside North America: [Triathlon Atlas](https://triathlonatlas.com/en/ironman-schedule), [Triatlon Noticias](https://en.triatlonnoticias.com/calendario/calendario-ironman-europa-larga-distancia-2027/), [TriMetric](https://mytrimetric.com/en/triathlons/series-ironman/), [Smagpie](https://smagpie.com/key-events/ironman-triathlon-calendar), [Route Printer](https://www.routeprinter.com/races/ironman-70-3) |
| Tough Mudder | [Tough Mudder events](https://toughmudder.com/events/), venues checked with [Groupon](https://www.groupon.com/deals/gl-tough-mudder-2027) |
| Spartan | [Spartan 2027 schedule](https://www.spartan.com/en/blog/2027-spartan-race-schedule), [Find a race](https://www.spartan.com/en/race/find-race) |
| Marathons | [Rundida US](https://rundida.com/marathon/usa/), [Rundida world](https://rundida.com/marathon/2027/), [Runningix Europe](https://runningix.com/en/european-marathons-2027/), [Marathon Scout](https://marathonscout.com/collections/2027-race-dates-announced), [Marathon Journal](https://marathonjournal.com/2027-global-running-calendar/), [Runner's Math](https://runnersmath.com/marathons-2027), [Sunrise Run Co](https://sunriserunco.com/the-best-spring-marathons-in-the-united-states/), [Racecast](https://racecast.io/spring-marathons), [iRun Canada](https://irun.ca/racing-news/2027-canadian-races/), [Finishers](https://www.finishers.com/en/activities/road-running/marathon/marathons-in-the-united-states), [Find My Marathon](https://findmymarathon.com/calendar-international-marathons.php), [Marathon Routes](https://marathonroutes.com/map/) |
| Half marathons | [Rock 'n' Roll events](https://www.runrocknroll.com/events), [Indy Mini](https://indymini.com/5k/), [Sapphire Running Zone](https://www.sapphirerunningzone.com/post/top-20-us-half-marathons-2027), [RunGuides](https://www.runguides.com/north-america/runs/half-marathon/all), [Racecast](https://racecast.io/spring-half-marathons), [SuperHalfs](https://www.superhalfs.com/en/), [Monterey Bay](https://www.montereybayhalfmarathon.org/), [runDisney guide](https://www.wdw-magazine.com/rundisney/), [Find My Next Race](https://findmynextrace.com/en/guides/best-half-marathons-in-the-world/) |
| Ultras | [The Mile After](https://themileafter.com/ultramarathon-schedule), [Ultra Race Calendar](https://ultraracecalendar.com/calendar/2027/100mi/united-states/), [Summit Line](https://runsummitline.com/guides/ultramarathon-calendar-2027), [Aravaipa](https://www.aravaiparunning.com/cocodona/), [Comrades](https://comrades.com/race-information), [Destination Trail](https://www.destinationtrailrun.com/race-calendar), [Tarawera](https://tarawera.utmb.world/runners/entry-info), [Marathon Scout](https://marathonscout.com/collections/us-ultramarathons) |

The date came from the organiser's own page or announcement for: the marathons in Houston, Miami, Mesa, Little Rock, Virginia Beach (Shamrock),
Vienna, Cincinnati (Flying Pig), Copenhagen, Stockholm, San Francisco, Dayton (Air Force), Long Beach, Detroit, Minneapolis (Twin Cities), Toronto,
Dublin, Amsterdam and Honolulu, the Walt Disney World weekend, Indy Mini, the Rock 'n' Roll races, Cocodona, Canyons, Vermont 100, Run Rabbit Run,
UTMB, Comrades, Tarawera, Lavaredo, Tahoe 200, Bigfoot 200, Moab 240, the Monterey Bay, Copenhagen, Prague, Cardiff, Lisbon and Valencia halves, the Spartan and Tough Mudder races, and HYROX
[Bilbao](https://hyrox.com/events/hyrox-bilbao/), [Basel](https://hyrox.com/event/hyrox-basel/), [Katowice](https://hyrox.com/event/hyrox-katowice/), [Bari](https://hyrox.com/event/hyrox-bari/), [Málaga](https://hyrox.com/events/hyrox-malaga/), [Kraków](https://hyrox.com/event/hyrox-krakow/),
[Bengaluru](https://hyrox.com/event/hyrox-bengaluru/), [Rimini](https://hyrox.com/events/hyrox-rimini/) and [Noida](https://hyrox.com/event/hyrox-noida/). A race with no `site` in `races.ts` is one whose web address could not be confirmed.

## Read on the organizer's page, 30 December 2026

- **HYROX:** every HYROX race in the app except Puebla, on [HYROX's race list](https://hyrox.com/find-my-race/).
- **Spartan:** all of them, on [Spartan's 2027 schedule](https://cn.spartan.com/en/blog/2027-spartan-race-schedule) and, for Jacksonville, [its own page](https://www.spartan.com/en/race/detail/10706/overview).
- **Tough Mudder:** all of them, on [the events page](https://toughmudder.com/events/). Philly is at Bear Creek Mountain Resort (Macungie).
- **Marathons:** Osaka, Surf City, Austin, Los Angeles, Tokyo, Barcelona, Rome, Manchester, Boston, London, Big Sur, Colorado, Lincoln, Prague, Edinburgh,
  [Ottawa](https://www.runottawa.ca/torw/runners/faq/), [Calgary](https://raceroster.com/events/2027/140597/2027-beneva-calgary-marathon), Berlin, Portland, Wineglass, Chicago, Baltimore, [Melbourne](https://melbournemarathon.com.au/),
  Auckland, Frankfurt, Marine Corps, Richmond, [Fort Worth](https://runsignup.com/Race/FortWorthMarathon/Page/FAQ), [California International](https://raceroster.com/events/2027/164690/2027-california-international-marathon).
- **Half marathons:** [Brooklyn](https://events.nyrr.org/RBC-Brooklyn-Half), Surf City, Akron, [DC Half](https://runsignup.com/Race/DC/Washington/DCHalf), [Lisbon, Prague, Berlin, Copenhagen, Cardiff and Valencia](https://www.superhalfs.com/en/),
  and Rock 'n' Roll Arizona, Las Vegas, Washington DC, Nashville, San Diego and San Jose.
- **Ultras:** [Bandera 100K](https://tejastrails.com/bandera), Black Canyon, [Transgrancanaria Classic](https://transgrancanaria.net/en/classic-126km/) (starts Feb 26 at 11:59 PM), Tahoe 200, Western States, [Badwater 135](https://www.badwater.com/?p=550) (Jul 19 to 21), Bigfoot 200, Moab 240.

**Changed on 30 December 2026**

| Race | Was | Now | Source |
| --- | --- | --- | --- |
| Brooklyn Half | May 22 | May 15 | [NYRR](https://events.nyrr.org/RBC-Brooklyn-Half) |
| HYROX Shanghai | May 14 to 16 | Feb 26 to 28 | [HYROX](https://hyrox.com/event/hyrox-shanghai/) |
| HYROX Bengaluru | May 12 to 16 | May 19 to 23 | [HYROX](https://hyrox.com/event/hyrox-bengaluru/) |
| HYROX Noida | Jan 15 to 17 | Jan 16 to 17 | [HYROX](https://hyrox.com/event/hyrox-noida/) |
| HYROX Brisbane | Mar 31 to Apr 4 | Mar 31 to Apr 5 | [HYROX](https://hyrox.com/event/hyrox-brisbane/) |
| HYROX Santiago | Mar 6 | Mar 6 to 7 | [HYROX](https://hyrox.com/event/hyrox-santiago/) |
| HYROX Nagoya | Apr 16 | Apr 16 to 18 | [HYROX](https://hyrox.com/event/hyrox-nagoya/) |

## The 180 races added on 30 December 2026

A race went in if two race calendars gave the same day, or the organizer's own page did. The few exceptions are under "Less sure". Nobody has asked an organizer.

| Races | Sources |
| --- | --- |
| 15 IRONMAN and 78 IRONMAN 70.3 | [Triathlon Atlas, full](https://triathlonatlas.com/en/ironman-schedule) and [70.3](https://triathlonatlas.com/en/ironman-70-3-schedule), the same day on [TriData](https://tridata.live/ironman). ironman.com could not be opened, and both calendars may copy it |
| 36 trail ultras with `utmb.world` | The organizer's own calendar on the [Ultra-Trail Australia page](https://uta.utmb.world/utmb-world-series). Places and distances from [Finishers](https://www.finishers.com/en/c/utmb-r-events) |
| Two Oceans ultra and half | [The organizer](https://www.twooceansmarathon.org.za/?p=9246) |
| 8 Spartan races | [Spartan 2027 schedule](https://www.spartan.com/en/blog/2027-spartan-race-schedule) for Canada and Hawaii, [Spartan Morzine](https://www.spartan.com/en/race/detail/11313/overview), and for Sparta only [Shank Gym](https://www.shankgym.com/post/2027-race-season-calendar) |
| 33 marathons | Two of [Rundida world](https://rundida.com/marathon/2027/), [Rundida US](https://rundida.com/marathon/usa/), [Runner's Math](https://runnersmath.com/marathons-2027), [Find My Marathon](https://findmymarathon.com/calendar-international-marathons.php), [Wavestart](https://wavestart.io/series/marathon/), [Runningix](https://runningix.com/en/european-marathons-2027/), [Marathon Index](https://marathon-index.com/discover/races-by-month/), [Marathon Journal](https://marathonjournal.com/2027-global-running-calendar/), [Marathon Scout](https://marathonscout.com/collections/2027-race-dates-announced), [Marathon 82](https://marathon82.com/en/2027/) and [iRun Canada](https://irun.ca/racing-news/2027-canadian-races/). Also [Belfast](https://belfastcitymarathon.com/events/2027-phoenix-energy-belfast-city-marathon), [Loch Ness](https://caledoniangroupevents.co.uk/loch-ness-marathon), [Tromsø](https://msm.no/en/events/midnight-sun-marathon/), [Reykjavik](https://www.rmi.is/en/the-race), [Marrakech](https://marathonmarrakech.ma/?lang=en), [Jungfrau](https://jungfrauregion.swiss/en/discover/events/highlights/detail/jungfrau-marathon-2.html), [Porto](https://www.marathonballot.com/races/porto) and [Florence](https://www.finishers.com/en/event/marathon-de-florence) |
| 8 half marathons | [Marathon Index](https://marathon-index.com/discover/half-marathons/) and [Marathon Journal](https://marathonjournal.com/2027-global-running-calendar/), with [Gothenburg](https://goteborgsvarvet.se/en), [Paris](https://www.sortiraparis.com/en/what-to-do-in-paris/sport-wellness/articles/210126-paris-half-marathon-2027-when-it-takes-place-and-how-to-register), [Barcelona](https://www.timeout.es/barcelona/es/noticias/inscripcions-obertes-per-la-hyundai-mitja-marato-barcelona-2027-dates-preus-i-recorregut-051426), [Bogotá](https://www.finishers.com/es/evento/media-maraton-de-bogota) and [Ras Al Khaimah](https://whatson.ae/2026/12/the-ras-al-khaimah-half-marathon-returns-to-al-marjan-island-january-30-2027/) |

- **Less sure:** Riga half and Ljubljana Marathon (one page gives only the weekend), Florence (its page also names the 29th in one place), Julian Alps (starts Sep 16 or 17),
  Mont-Saint-Michel (October on the organizer's calendar, September on Finishers), and Spartan Sparta (one source).
- **Pins** are in the right town, not at the start line. The Spartan Toronto and Ottawa venues were not named, so those pins are near the city.
- **Left out** because sources disagree or only one lists them: Warsaw half, Red Deer Marathon, IRONMAN Brazil and Croatia, 70.3 Chennai, Ha Long Bay, Asunción, Goiânia, Ohrid and Mamaia, Medellín, Zurich, Kraków, Perth and Wellington marathons.
- **Course and tips** for these races are general knowledge, like the others.

## Check these first

- **The organizer has no date yet:** HYROX Puebla. The app says May 28 to 30, but [HYROX's page](https://hyrox.com/event/smart-fit-hyrox-puebla) says "Date coming soon". Decide whether to keep it.
- **The organizer's own page disagrees with itself:** HYROX Buenos Aires. [The heading](https://hyrox.com/event/hyrox-buenos-aires/) says Mar 19 to 21, but the schedule only has Mar 20 and 21 and says two days. The app has Mar 20 to 21.
- **The organizer gives the weekend, not the marathon's day:** [Oklahoma City](https://www.okcmarathon.com/) (Apr 23 to 25, [News 9](https://www.news9.com/runtoremember/all-50-states-represented-in-2027-oklahoma-city-memorial-marathon) says Sunday Apr 25), [Blue Nose](https://raceroster.com/events/2027/112559/medavie-blue-nose-marathon) (May 21 to 23, [Marathon Guide](https://marathonguide.com/races/run/medavie-blue-nose-marathon/2027/details/) says May 23),
  Atlanta (Mar 6 to 7), Eugene (Apr 23 to 25), Cleveland (May 15 to 16), Cape Town (May 22 to 23), Rio (May 27 to 30), Gold Coast (Jul 3 to 4), Santa Rosa (Aug 21 to 22), Philadelphia (Nov 19 to 21).
- **The organizer's page could not be opened or has no date, so other sites only (unconfirmed):**
  - Paris Marathon, Apr 4: [Sortir à Paris](https://www.sortiraparis.com/en/what-to-do-in-paris/sport-wellness/articles/50290-paris-marathon-2027-the-date-of-the-city-s-biggest-race-and-the-registration-details).
  - St. George Marathon, Oct 2: [Marathon Guide](https://marathonguide.com/races/run/st-george-marathon-28/2027/details/). The [city's page](https://www.sgcityutah.gov/activity/special_events/st._george_marathon/index.php) only says when registration opens.
  - Every IRONMAN and 70.3 race: ironman.com is blocked. The US and Canada dates match [Slowtwitch's copy of IRONMAN's schedule](https://www.slowtwitch.com/triathlon/ironman-releases-full-2027-american-and-canadian-race-schedule/), Mont-Tremblant (Jun 20) included. 70.3 Oklahoma (Oct 3) is not on that list, only on [Sport Express](https://www.sport-express.net/trops/calendar/news/ironman-70-3-oklahoma-2027-data-3-oktyabrya-marshrut-v-talse-i-registraciya-2489190/).
    Rockford (Jun 13) also matches [the city's visitor site](https://www.gorockford.com/ironman/). IRONMAN Leeds, Wales and Cozumel, and 70.3 Bolton, Weymouth and Cozumel, are the weakest.
  - Wasatch Front 100, Sep 10: [UltraSignup](https://ultrasignup.com/register.aspx?did=147503). It fits [the organizer's rule](https://wasatch100.com/), the first Friday after Labor Day.
  - Napa to Sonoma Half, Jul 18: [Let's Do This](https://www.letsdothis.com/us/e/2027-napa-to-sonoma-268524).
- **Not checked again on 30 December:** every race not named above, including the ones listed under the table as coming from the organizer.
- **Place not confirmed:** Spartan SoCal, Arizona, Houston, Palm Beach, Charlotte, San Diego, New Jersey, Seattle (May), Montana, Cincinnati,
  New England, Poconos, Michigan, Nashville and Virginia, and Tough Mudder Nashville. The pin is in the right region, not at the venue.
- **No firm 2027 date yet:** HYROX New York (HYROX says "Date coming soon"), 70.3 Michigan, Milwaukee, Tucson, Rocket City and Lisbon marathons,
  Philadelphia and Detroit halves, IRONMAN South Africa, Western Australia and Brazil, JFK 50, Rocky Raccoon 100, Mt. Fuji.

## Race facts

- **Weather** in `src/lib/conditions.ts` is the usual low, high and chance of a wet day on the race date. US races use
  [NOAA daily normals](https://registry.opendata.aws/noaa-climate-normals/) for 1991 to 2020. Other races average the last 20 years of
  [NOAA GHCN daily records](https://registry.opendata.aws/noaa-ghcn/), seven days either side. The station is the nearest good one, and temperatures are
  corrected for height. **Altitude** comes from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) at the pin, so a race that climbs goes higher.
  Rebuild with `python3 scripts/build-conditions.py FOLDER_FOR_DOWNLOADS` after changing dates or places.
- **No weather shown** for races where the pin only marks a state, or with no good station nearby (Rio, Cozumel, Taupō, Tarawera, Comrades, Bigfoot).
- **Course** (flat, rolling, hilly, downhill) in `src/lib/facts.ts` is general knowledge, not measured. Check it with people who have run each race.

## Home cities

`src/lib/cities.ts` has 18,211 cities and towns, 12,402 of them in the US. The first 1,349 come from
[Natural Earth](https://www.naturalearthdata.com/) (public domain) and are kept in `scripts/cities-first.json`. Never change those names, because
people may already have picked one as home. The rest come from [GeoNames](https://www.geonames.org/) (CC BY 4.0, credited in the app), through the
`all-the-cities` package. `scripts/build-cities.mjs` says how to build the list again and which towns are big enough to be in it.
