# Where goal times and paces come from

The numbers are in `src/lib/pace.ts`. They are estimates. A qualified coach should review them before launch. Checked in December 2026 from search summaries, because most of the pages could not be opened from the build machine.

## From one race to another

- **Up to a half marathon**, and from a marathon down to a half: `T2 = T1 × (D2 / D1) ^ 1.06`, from [Pete Riegel](https://en.wikipedia.org/wiki/Peter_Riegel).
- **From a half to a marathon:** the half time × 2.17. Riegel's formula gives × 2.09, and a [study of 2,303 recreational runners](https://link.springer.com/article/10.1186/s13102-016-0052-y) found that to be at least 10 minutes too fast for half of them. 2.17 adds about 10 minutes for a 2-hour half. The number is our own rounding of that finding.
- Only marathons and halves from the last two years count, and a time from the same kind of race beats one worked out from another.

## Training paces

Easy, steady, tempo and speed paces come from the pace someone can hold for a half marathon. That is the **slower** of their goal and their recent races, so a big goal never makes easy days too fast. Only race-pace sessions use the goal itself.

| Session | Compared with half-marathon pace |
| --- | --- |
| Easy run, long run, shakeout | 20 to 35% slower |
| Steady run | 8 to 15% slower |
| Tempo run | Up to 3% faster |
| Speed repeats under 1,000 m | 8 to 10% faster, about 5K pace |
| Speed repeats of 1,000 m or more | 4 to 6% faster, about 10K pace |

These shares are our own estimates. They were set to agree with common coaching advice, such as [threshold pace being 24 to 30 seconds a mile slower than 5K pace](https://news.vdoto2.com/?p=934). They were not copied from a published table.

## How a finish time splits up

| Race | Shares of the total | Sources |
| --- | --- | --- |
| HYROX | Running 52%, stations 40%, in between 8% | [HYROX Data Lab](https://hyroxdatalab.com/articles/how-to-beat-130). Other sources put running at 45 to 54%. |
| 70.3 | Swim 11.5%, bike 50%, run 35%, changing 3.5% | [Marathon Handbook](https://marathonhandbook.com/average-half-ironman-times/), [Athletedata](https://www.athletedata.health/tools/race-split-calculator) |
| Ironman | Swim 10%, bike 50%, run 37.5%, changing 2.5% | Averages of 1:16, 6:25 and 4:54 from 2011, by way of a search summary. The weakest numbers here. |

Triathlon runs in training are 0 to 12% slower than the race-day run for an Ironman, and 5 to 20% slower for a 70.3. Those are our own estimates.

**Obstacle races and ultras** have no goal times, because courses differ too much.
