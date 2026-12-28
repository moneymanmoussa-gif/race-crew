# How medal ranks work

- **Finisher (bronze):** any finished race.
- **Silver:** about the faster half of finishers.
- **Gold:** about the top 10%.
- **Elite:** about the top 1%.

Times are set in `src/lib/medals.ts`, separately for the men's and women's field. Checked in December 2026 from search summaries of the pages below, because the pages could not be opened from the build machine. Open them and check before launch.

| Race | Men: silver, gold, elite | Women: silver, gold, elite | Sources |
| --- | --- | --- | --- |
| HYROX Open | 1:28, 1:11, 1:02 | 1:37, 1:19, 1:09 | [Data Driven Body](https://stats.datadrivenbody.com/hyrox-times/), [Athlete Tools](https://athlete.tools/hyrox/benchmarks/women-open), [Hybrid Race Data](https://hybridracedata.com/hyrox-times) |
| Marathon | 4:15, 3:23, 2:45 | 4:42, 3:50, 3:12 | [RunRepeat](https://runrepeat.com/how-do-you-masure-up-the-runners-percentile-calculator) |
| Half marathon | 2:03, 1:41, 1:19 | 2:22, 1:57, 1:36 | [RunRepeat](https://runrepeat.com/how-do-you-masure-up-the-runners-percentile-calculator), [Outside](https://run.outsideonline.com/road/road-racing/whats-a-good-half-marathon-time-heres-what-the-latest-data-says/) |
| 70.3 | 5:52, 4:55, 4:25 | 6:18, 5:27, 4:54* | [Kona Metrics](https://www.kona-metrics.com/blog/average-ironman-703-finish-time-by-age-group), [AGS](https://agegroupstats.com/races/im703-western-massachusetts/2023/thresholds/) |
| Ironman | 12:20, 10:10, 9:08* | 13:22, 11:07, 9:59* | [Triathlon Loop](https://triathlonloop.com/blogs/triathlon/ironman-finish-time-percentiles) |

\* Estimate. We found no published top 1% time, so this uses the same gap between gold and elite as men's 70.3.

The 70.3 gold and elite times lean on one race (Western Massachusetts 2023), so they are the weakest measured numbers here.

**Obstacle races and ultras** have no time ranks, because courses differ too much. Three finishes make silver, and ten checked finishes make gold.

## How gold and elite are checked

1. A gold or elite time hangs as silver at first. The person sends the link to their official result, their full name, birth date and bib number.
2. A reviewer opens the link and compares the name, age on race day, time, bib and race.
3. If it all matches, the medal turns gold or elite and gets a verified tick. If not, the person sees the reason and can send it again.

The server enforces this, so a changed copy of the app cannot award itself gold. One official result (link and bib) can only belong to one medal. Changing the race, date or time of a checked medal undoes the check. The full name and birth date are erased as soon as a check is decided, and reviewers only ever see an age.

## Known limits

- Bronze and silver times are what people type in. Only gold and elite are checked.
- A check shows that the result is real and that the person knows the name, birth date and bib behind it. Those details are often public, so it does not prove who they are. An ID check would.
- Age is not taken into account.
- HYROX doubles, relay and Pro do not compare with Open times. The app tells people to choose "Don't compare" for those.
