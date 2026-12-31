# Where the race dates come from

Checked on 29 December 2026 with web searches, and the HYROX races again on 30 December. The race websites could not be opened from the build machine, so each date
is what a search result said the page shows. **Open each organiser's page and confirm the date before launch.**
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

- **Sources disagree:** HYROX Cancun (starts Feb 17 or 19), Paris Marathon (Apr 4, older pages say Apr 11), 70.3 Mont-Tremblant (Jun 20 or 21),
  70.3 Rockford (missing from one schedule), Brooklyn Half (May 22, not on the organiser's page), Spartan Jacksonville (Feb 27 to 28, an older page says May 16),
  Ottawa and Calgary marathons (May 29 or 30), Blue Nose (May 23, one page says May 16), St. George (Oct 2 or 3), Oklahoma City (Apr 25 or 26), Badwater 135 (Jul 19 or 23),
  Transgrancanaria (race week Feb 22 to 28), HYROX Auckland, Bangkok and Taipei (a day or two apart), HYROX Bilbao (starts Feb 5 or 6), HYROX Noida (starts Jan 15 or 16) and HYROX Málaga (starts Apr 14 or 15), Tough Mudder Philly (Macungie, an older page says Coatesville).
- **Only one source:** HYROX Vienna, Cologne and London, California International Marathon, Bandera 100K, HYROX Singapore, Cardiff, Berlin and Incheon, Mexico City and Fort Worth marathons,
  Napa to Sonoma Half, DC Half, IRONMAN Leeds and Cozumel, 70.3 Bolton, Weymouth and Cozumel.
- **Expected, not confirmed:** Wasatch Front 100, Melbourne Marathon, IRONMAN Wales.
- **Place not confirmed:** Spartan SoCal, Arizona, Houston, Palm Beach, Charlotte, San Diego, New Jersey, Seattle (May), Montana, Cincinnati,
  New England, Poconos, Michigan, Nashville and Virginia, and Tough Mudder Nashville. The pin is in the right region, not at the venue.
- **No firm 2027 date yet:** HYROX New York (reported for May 27 to June 7, not confirmed by HYROX), 70.3 Michigan, Milwaukee, Tucson, Rocket City and Lisbon marathons,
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
