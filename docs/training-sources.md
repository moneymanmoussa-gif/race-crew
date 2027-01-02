# Where the training plans come from

The plans are in `src/lib/sessions.ts`, the calendar around them is in `src/lib/plan.ts`, and the tips are in `src/lib/guide.ts`. **They are our own plans.** Nothing is copied from anyone's plan. The numbers follow what coaches and studies publish, and a qualified coach should review all of it before launch.

Checked in December 2026 through search summaries. Most pages could not be opened from the build machine, so open every link before launch. The links people see in the app are in `src/lib/library.ts`.

## Rules every plan follows

| Rule | What we do | Source |
| --- | --- | --- |
| Long runs grow slowly | Never more than 10%, or 1 mile, over the longest run of the last 4 weeks | [Study of 5,205 runners, 2025](https://findresearcher.sdu.dk/ws/files/295073070/1203.full.pdf): one run more than 10% longer than the longest of the last 30 days raised the risk of injury |
| Easy days between hard ones | When someone moves a session, we say so if it puts two hard ones, or a hard one and the longest one, next to each other | [RunnersConnect](https://runnersconnect.net/running-questions/scheduling-long-runs/): at least one easy day after the long run and between any two hard sessions |
| Back after a week away | About 75% for a week, then as planned | [RunVermont](https://www.runvermont.org/blog/how-to-get-back-on-track-when-your-marathon-training-takes-a-detour/) |
| Back after longer | About half for a week, then 75% for a week, then as planned | [RunVermont](https://www.runvermont.org/blog/how-to-get-back-on-track-when-your-marathon-training-takes-a-detour/) for up to two weeks. For 15 to 30 days, [RunnersConnect](https://runnersconnect.net/losing-running-fitness/) gives 2 to 3 weeks at 60 to 70% first, so we start lower and get there sooner. A coach should look at this one. |
| Missed sessions | Don’t make them up | [RunnersConnect](https://runnersconnect.net/training-flexibility/) |
| Away close to the race | After two weeks or more away in the last 8 weeks, be open to a slower goal | [Human Kinetics](https://us.humankinetics.com/blogs/excerpt/what-to-do-when-your-marathon-training-gets-interrupted), from *Advanced Marathoning*: 10 days or more |
| Easier weeks | Every 4th week, about 25% less | [Runna](https://support.runna.com/en/articles/6186980-the-ultimate-marathon-training-guide) suggests every 3 to 5 weeks |
| Mostly easy | At least 78% of running time is easy | [Runna](https://support.runna.com/en/articles/6186980-the-ultimate-marathon-training-guide), about 80% |
| Taper | Two weeks at about 75% and then 55%, or one week for shorter races. A little fast work stays in. | [Review, 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10171681/): cut 41 to 60%, keep the speed. [Runna](https://www.runna.com/blog/the-runners-guide-to-tapering-before-your-marathon): 20 to 30% and then 40 to 50% |
| Strength | Light and more reps first, then heavy with small hops, then less | [Review, 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11052887/): heavy lifting with jumps improves running economy |
| Food | 30 to 40 g of carbs an hour, building to 60 to 90 g | [Runna](https://support.runna.com/en/articles/11646849-how-to-train-your-gut-ahead-of-race-day), [review, 2025](https://www.tandfonline.com/doi/full/10.1080/15502783.2025.2529910) |

The tests in `tests/logic.test.ts` check these rules for all 21 plans, along with whether every swim and bike set adds up.

## By race

- **Marathon, 16 weeks.** Longest run 18, 20 or 22 miles, three weeks before the race. [Runna](https://support.runna.com/en/articles/9144831-how-is-my-long-run-distance-calculated-in-my-marathon-plan) suggests 20 miles at least once. The beginner plan stops at 18 on purpose, because that is already over 3 and a half hours at 12 minutes a mile. Runna suggests [at least 16 weeks](https://support.runna.com/en/articles/8975787-how-long-should-i-make-my-runna-training-plan).
- **Half marathon, 12 weeks.** Longest run 11, 13 or 15 miles.
- **Ironman, 24 weeks.** Base weeks 1 to 8, build 9 to 16, peak 17 to 21, then the taper. The phases and the easier 4th week follow [Triathlete](https://www.triathlete.com/training/take-ironman-next-level-24-week-training-plan/). Published beginner plans grow from about 7 to 18 hours a week, with rides up to 6 h 30 min and runs up to 2 h 30 min ([TrainingPeaks](https://www.trainingpeaks.com/training-plans/triathlon/ironman/tp-159178/beginner-ironman-24-weeks-by-heart-rate-pace)). Ours is gentler for beginners: about 5 to 14 hours, rides up to 5 h 30 min and runs up to 2 h 20 min.
- **70.3, 16 weeks.** About 5 to 10 hours a week for beginners, 6 to 11 for intermediates. Published plans give 4 to 8, 5 to 10 and 8 to 13 hours ([Triathlete](https://www.triathlete.com/training/20-week-training-plan-first-70-3-triathlon/)).
- **Triathlon effort.** Bike race effort is 65 to 75% of FTP for an Ironman ([Roadman](https://roadmancycling.com/blog/triathlon-ftp-pacing-strategy)). The 75 to 85% for a 70.3 is general coaching knowledge. The swim test and its sum come from [MyProCoach](https://www.myprocoach.net/calculators/critical-swim-speed/). Running straight after a ride at least every two weeks is from [Runna](https://support.runna.com/en/articles/7338896-top-running-tips-for-triathlon-training).
- **HYROX, 12 weeks.** 4 to 6 days a week, like [RoxUpdates](https://www.roxupdates.com/training/hyrox-training-plan/). Open weights are from [RoxHype](https://www.roxhype.com/guides/hyrox-weights) for 2026/27. Check them against the official rulebook.
- **Obstacle, 10 weeks.** Shaped after [Spartan's](https://www.spartan.com/en/blog/spartan-beast-training-plan) own 12-week Beast plan, which has 4 to 5 days a week and a longest run of about 11 miles.
- **Ultra, 20 weeks.** 5 to 13 hours a week. [CTS](https://trainright.com/ultramarathon-training-time-required/) says at least 6 hours for 50K to 50 miles and 9 hours for 100K to 100 miles. Races of 50 miles or less get shorter long runs, up to 20, 24 or 28 miles.

## Our own judgment

These have no single source: which sessions fall on which day, the exact table of long runs, how many repeats there are, the exercises, HYROX station sets, obstacle circuits, and how long each session takes.

## Plans by other people

`LIBRARY` in `src/lib/library.ts` lists 69 public plans for every kind of race, with links. The app only links to them. Weeks, days and longest runs come from search summaries, so check each one before launch and again every few months.
