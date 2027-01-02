import type { Level, RaceType } from './types';

// Where the training advice comes from, and training plans other people have published.
// Checked in December 2026 through search, because most pages could not be opened. Open every link before launch.

export type Source = { label: string; url: string };
const src = (label: string, url: string): Source => ({ label, url });
const RUNNA = 'https://support.runna.com/en/articles';
const NCBI = 'https://www.ncbi.nlm.nih.gov/pmc/articles';
export const SOURCES = {
  easy: src('Runna: how long your long run should be', `${RUNNA}/9144831-how-is-my-long-run-distance-calculated-in-my-marathon-plan`),
  marathon: src('Runna: marathon training guide', `${RUNNA}/6186980-the-ultimate-marathon-training-guide`),
  length: src('Runna: how long a plan should be', `${RUNNA}/8975787-how-long-should-i-make-my-runna-training-plan`),
  tempo: src('Runna: tempo runs and intervals', `${RUNNA}/13848642-what-s-the-difference-between-a-tempo-and-interval-running-session`),
  intervals: src('Runna: interval training', `${RUNNA}/9027121-what-are-interval-runs-a-guide-to-interval-training-for-runners`),
  taper: src('Runna: how to taper', 'https://www.runna.com/blog/the-runners-guide-to-tapering-before-your-marathon'),
  balance: src('Runna: strength next to running', 'https://www.runna.com/guides/how-to/how-to-balance-strength-training-and-running'),
  gut: src('Runna: train your gut for race day', `${RUNNA}/11646849-how-to-train-your-gut-ahead-of-race-day`),
  ultra: src('Runna: ultramarathon guide', `${RUNNA}/6186995-the-ultimate-ultramarathon-training-guide`),
  tri: src('Runna: running for triathlon', `${RUNNA}/7338896-top-running-tips-for-triathlon-training`),
  jump: src('Study: long runs and injuries in 5,205 runners', 'https://findresearcher.sdu.dk/ws/files/295073070/1203.full.pdf'),
  taperStudy: src('Study review: how much to cut in a taper', `${NCBI}/PMC10171681/`),
  spacing: src('RunnersConnect: where to put your long run', 'https://runnersconnect.net/running-questions/scheduling-long-runs/'),
  away: src('RunVermont: back on track after missed weeks', 'https://www.runvermont.org/blog/how-to-get-back-on-track-when-your-marathon-training-takes-a-detour/'),
  missed: src('RunnersConnect: what missed runs really cost', 'https://runnersconnect.net/training-flexibility/'),
  strength: src('Study review: strength training for runners', `${NCBI}/PMC11052887/`),
  carbs: src('Study review: carbs during long exercise', 'https://www.tandfonline.com/doi/full/10.1080/15502783.2025.2529910'),
  css: src('MyProCoach: find your swim threshold pace', 'https://www.myprocoach.net/calculators/critical-swim-speed/'),
  bike: src('Roadman: how hard to ride in a triathlon', 'https://roadmancycling.com/blog/triathlon-ftp-pacing-strategy'),
  iron24: src('Triathlete: 24-week full triathlon plan', 'https://www.triathlete.com/training/take-ironman-next-level-24-week-training-plan/'),
  ironBegin: src('TrainingPeaks: first full triathlon in 24 weeks', 'https://www.trainingpeaks.com/training-plans/triathlon/ironman/tp-159178/beginner-ironman-24-weeks-by-heart-rate-pace'),
  half70: src('Triathlete: 20-week first half triathlon plan', 'https://www.triathlete.com/training/20-week-training-plan-first-70-3-triathlon/'),
  keyTri: src('TrainingPeaks: 6 key long-distance workouts', 'https://www.trainingpeaks.com/blog/6-key-workouts-to-prepare-for-your-ironman-70-3/'),
  cts: src('CTS: how much time an ultra takes', 'https://trainright.com/ultramarathon-training-time-required/'),
  hyroxPlan: src('RoxUpdates: 12-week hybrid race plan', 'https://www.roxupdates.com/training/hyrox-training-plan/'),
  hyroxMoves: src('RoxUpdates: hybrid race workouts', 'https://www.roxupdates.com/training/hyrox-workouts/'),
  hyroxWeights: src('RoxHype: hybrid race weights', 'https://www.roxhype.com/guides/hyrox-weights'),
  spartan: src('12-week plan for a 21K obstacle race', 'https://www.spartan.com/en/blog/spartan-beast-training-plan'),
  obstacle: src('Outside: obstacle race plan', 'https://www.outsideonline.com/health/training-performance/ultimate-obstacle-course-race-training-plan/'),
} satisfies Record<string, Source>;
export type SourceKey = keyof typeof SOURCES;

/** What we say about moving sessions, and about coming back after time away */
export const MOVING: SourceKey[] = ['spacing'];
export const COMING_BACK: SourceKey[] = ['away', 'missed'];

/** What each of our plans is built on */
export const BUILT_ON: Record<RaceType, SourceKey[]> = {
  hyrox: ['hyroxPlan', 'hyroxMoves', 'hyroxWeights', 'intervals', 'balance', 'taperStudy'],
  marathon: ['marathon', 'easy', 'tempo', 'length', 'taper', 'gut', 'jump', 'strength'],
  half: ['tempo', 'intervals', 'length', 'balance', 'jump', 'taperStudy', 'strength'],
  full: ['iron24', 'ironBegin', 'keyTri', 'bike', 'css', 'tri', 'carbs'],
  mid: ['half70', 'keyTri', 'bike', 'css', 'tri', 'carbs'],
  obstacle: ['spartan', 'obstacle', 'intervals', 'jump', 'strength'],
  ultra: ['ultra', 'cts', 'gut', 'jump', 'strength'],
};

export type PublicPlan = {
  type: RaceType; name: string; by: string; url: string;
  /** Who it suits: 0 beginner, 1 intermediate, 2 advanced */
  levels: Level[];
  /** "16 weeks", or a range */
  weeks: string;
  /** How much it asks for and what stands out */
  note: string;
  cost?: 'Paid' | 'App';
};
const plan = (type: RaceType, by: string, name: string, levels: Level[], weeks: string, note: string, url: string, cost?: PublicPlan['cost']): PublicPlan => ({ type, by, name, levels, weeks, note, url, ...(cost ? { cost } : {}) });
const HIGDON = 'https://www.halhigdon.com/training-programs', HANDBOOK = 'https://marathonhandbook.com', BAA = 'https://www.baa.org/wp-content/uploads/docs/2018-07';
const LONDON = 'https://www.londonmarathonevents.co.uk', TRI = 'https://www.triathlete.com/training', PEAKS = 'https://www.trainingpeaks.com/training-plans', MPC = 'https://www.myprocoach.net/free-training-plans', TRI220 = 'https://www.220triathlon.com/training/training-plans';

/** Training plans other people have published, in the order to show them. */
export const LIBRARY: PublicPlan[] = [
  plan('marathon', 'Hal Higdon', 'Novice 1', [0], '18 weeks', '4 runs a week plus cross-training. Longest run 20 miles.', `${HIGDON}/marathon-training/novice-1-marathon/`),
  plan('marathon', 'Hal Higdon', 'Novice 2', [0], '18 weeks', '4 runs a week, a little more running than Novice 1. Longest run 20 miles.', `${HIGDON}/marathon-training/novice-2-marathon/`),
  plan('marathon', 'Hal Higdon', 'Intermediate 1', [1], '18 weeks', '5 runs a week plus cross-training. Longest run 20 miles.', `${HIGDON}/marathon-training/intermediate-1-marathon/`),
  plan('marathon', 'Hal Higdon', 'Intermediate 2', [1], '18 weeks', '5 runs a week, with three 20-mile runs.', `${HIGDON}/marathon-training/intermediate-2-marathon/`),
  plan('marathon', 'Hal Higdon', 'Advanced 1', [2], '18 weeks', '6 runs a week, with hills, tempo and 800s. Three 20-mile runs.', `${HIGDON}/marathon-training/advanced-1-marathon/`),
  plan('marathon', 'Hal Higdon', 'Advanced 2', [2], '18 weeks', '6 runs a week, with two speed days.', `${HIGDON}/marathon-training/advanced-2-marathon/`),
  plan('marathon', 'Nike Run Club', 'Marathon plan', [0, 1], '18 weeks', '5 runs a week, with guided runs in the app.', 'https://www.nike.com/running/marathon-training-plan'),
  plan('marathon', 'London Marathon', 'Beginner plan', [0], '16 weeks', '3 runs a week. A PDF to print.', `${LONDON}/sites/default/files/2025-01/TCSLM2025_Beginners%20Training%20Plan%20V3.pdf`),
  plan('marathon', 'London Marathon', 'Improver plan', [1], '16 weeks', '4 runs a week. A PDF to print.', `${LONDON}/sites/default/files/2025-01/TCSLM2025_Improvers%20Training%20Plan%20V3.pdf`),
  plan('marathon', 'London Marathon', 'All plans and advice', [0, 1, 2], '16 weeks', 'Beginner, improver and advanced, with tips for each stage.', `${LONDON}/london-marathon/start-training`),
  plan('marathon', 'Boston Athletic Association', 'Boston Level Three', [2], '20 weeks', 'From the people who put on the Boston Marathon.', `${BAA}/Boston%20Marathon%20Level%20Three%20Training.pdf`),
  plan('marathon', 'Marathon Handbook', '16-week plan', [0, 1], '16 weeks', 'A written guide with a plan to download.', `${HANDBOOK}/16-week-marathon-training-plan/`),
  plan('marathon', 'MyProCoach', 'Marathon plans', [0, 1, 2], '8 or 12 weeks', 'Three levels, for a shorter build.', `${MPC}/marathon/`),
  plan('marathon', 'Jenny Hadfield', 'Marathon plans', [0], 'See the page', '3 runs a week, with run-walk plans for first-timers.', 'https://jennyhadfield.com/training-plans/marathon/'),
  plan('marathon', 'Runna', 'Marathon', [0, 1, 2], '6 to 26 weeks', 'Built around your days, level and goal time.', 'https://www.runna.com/training/marathon', 'App'),

  plan('half', 'Hal Higdon', 'Novice 1', [0], '12 weeks', '4 runs a week. Longest run 10 miles.', `${HIGDON}/half-marathon-training/novice-1-half-marathon/`),
  plan('half', 'Hal Higdon', 'Novice 2', [0], '12 weeks', 'A step up from Novice 1.', `${HIGDON}/half-marathon-training/novice-2-half-marathon/`),
  plan('half', 'Hal Higdon', 'Intermediate 1', [1], '12 weeks', '5 runs a week. Longest run 12 miles.', `${HIGDON}/half-marathon-training/intermediate-1-half-marathon/`),
  plan('half', 'Hal Higdon', 'Intermediate 2', [1], '12 weeks', '5 runs a week, with 400s that grow from 5 to 10. Longest run 12 miles.', `${HIGDON}/half-marathon-training/intermediate-2-half-marathon/`),
  plan('half', 'Hal Higdon', 'Advanced', [2], '12 weeks', '6 runs a week. Longest run 2 hours.', `${HIGDON}/half-marathon-training/advanced-half-marathon/`),
  plan('half', 'Boston Athletic Association', 'Level One', [0], '12 weeks', 'A PDF to print.', `${BAA}/2018_BAA_HalfMarathon_Training_Level1.pdf`),
  plan('half', 'Boston Athletic Association', 'Level Two', [1], '12 weeks', 'A PDF to print.', `${BAA}/2018_BAA_HalfMarathon_Training_Level2.pdf`),
  plan('half', 'Boston Athletic Association', 'Level Three', [2], '12 weeks', 'A PDF to print.', `${BAA}/2018_BAA_HalfMarathon_Training_Level3.pdf`),
  plan('half', 'Marathon Handbook', 'Couch to half marathon', [0], '15 weeks', '3 to 4 runs a week, starting from zero. Longest run 11 miles.', `${HANDBOOK}/couch-to-half-marathon/`),
  plan('half', 'Marathon Handbook', '10-week plan', [0, 1], '10 weeks', '4 runs a week plus strength. Longest run 10 miles.', `${HANDBOOK}/10-week-half-marathon-training-plan/`),
  plan('half', 'MyProCoach', 'Half marathon plans', [0, 1, 2], '8 or 12 weeks', 'Three levels. The beginner one averages under 4 hours a week.', `${MPC}/half-marathon/`),
  plan('half', 'Runna', 'Half marathon', [0, 1, 2], '12 to 20 weeks', 'Built around your days, level and goal time.', 'https://www.runna.com/training/half-marathon-plan', 'App'),

  plan('hyrox', 'PureGym', 'Hybrid race plan', [0, 1], '8 or 12 weeks', 'From the UK gym chain. Pick 8 or 12 weeks.', 'https://www.puregym.com/blog/hyrox-training-plan/'),
  plan('hyrox', 'RoxUpdates', 'Hybrid race plan', [0, 1], '8 or 12 weeks', '4 days a week, with 3-day and 5-day versions.', 'https://www.roxupdates.com/training/hyrox-training-plan/'),
  plan('hyrox', 'RoxUpdates', 'Sub-90 plan', [1, 2], '10 weeks', '4 days a week, for finishing under 1 h 30 min.', 'https://www.roxupdates.com/training/sub-90-hyrox-training-plan/'),
  plan('hyrox', 'FitVizPro', 'Hybrid race plan', [0, 1], '8 or 12 weeks', '4 days a week.', 'https://www.fitvizpro.com/hyrox-training-plan'),
  plan('hyrox', 'CrossFit Zeeburg', 'First-race plan', [0], '12 weeks', 'For your first hybrid race.', 'https://crossfitzeeburg.com/en/knowledge-base/hyrox-training-plan'),
  plan('hyrox', 'The Battle Bunker', '12-week plan', [1, 2], '12 weeks', '5 to 6 days a week.', 'https://thebattlebunker.com/blogs/logbook/hyrox-12-week-training-plan-intermediate-advanced'),
  plan('hyrox', 'Runna', 'Running for hybrid races', [0, 1, 2], 'You choose', 'Only the running part. Pick functional fitness in the app.', `${RUNNA}/18478978-how-to-create-a-training-plan-in-runna`, 'App'),

  plan('mid', 'Triathlete', 'First half triathlon', [0], '20 weeks', '3 swims, 3 rides and 3 runs a week.', `${TRI}/20-week-training-plan-first-70-3-triathlon/`),
  plan('mid', 'Triathlete', 'Super simple half', [1], '16 weeks', '9 workouts a week.', `${TRI}/super-simple-ironman-70-3-triathlon-training-plan/`),
  plan('mid', 'MyProCoach', 'Half triathlon plans', [0, 1, 2], '12 weeks', '2 swims, 2 rides and 3 runs. About 7 hours a week, 9 at most.', `${MPC}/half-ironman-70-3/`),
  plan('mid', '220 Triathlon', '12-week plan', [1], '12 weeks', 'For people who already swim, ride and run.', `${TRI220}/12-week-70-3-triathlon-training-plan`),
  plan('mid', '220 Triathlon', '6-month plan', [0, 1], '6 months', 'A longer, slower build.', `${TRI220}/free-6-month-ironman-70-3-training-plan`),
  plan('mid', 'TrainingPeaks', 'Low-volume half', [1], '16 weeks', 'By power and pace. 11 hours a week at most.', `${PEAKS}/triathlon/half-ironman/tp-157705/intermediate-low-volume-ironman-70-3-16-weeks-by-power-pace`, 'Paid'),
  plan('mid', 'Runna', 'Running for triathlon', [0, 1, 2], 'You choose', 'Only the running part.', 'https://www.runna.com/training/triathlon', 'App'),

  plan('full', 'Triathlete', '24-week plan', [1, 2], '24 weeks', '3 swims, 3 rides and 3 runs a week. Every 4th week is easier.', SOURCES.iron24.url),
  plan('full', 'Triathlete', 'Super simple full', [0, 1], '20 weeks', '3 of each a week, with Mondays off.', `${TRI}/super-simple-20-week-ironman-training-plan/`),
  plan('full', 'Triathlete', 'Low-volume full', [1], '16 weeks', '8 hours a week, growing to 15.', `${TRI}/16-week-low-volume-ironman-triathlon-training-plan/`),
  plan('full', 'Triathlete', '10 hours a week', [1], '7 weeks', 'The last 7 weeks before the race, on 4 days a week.', `${TRI}/10-hour-week-ironman-training-plan/`),
  plan('full', '220 Triathlon', 'Full triathlon plans', [0, 1, 2], '3 to 12 months', 'A set of plans, from a whole year to the last 3 months.', `${TRI220}/free-ironman-training-plans`),
  plan('full', 'TriWorldHub', '24-week plan', [1, 2], '24 weeks', '12 to 18 hours a week.', 'https://triworldhub.com/training-plans/ironman/24-week-plan/'),
  plan('full', 'Triathlon Pace', 'Full triathlon plans', [0, 1], '20 weeks', 'First-timers peak at about 14 hours a week.', 'https://triathlonpace.com/training-plans/ironman'),
  plan('full', 'GritUp', 'Beginner full triathlon', [0], '30 weeks', 'About 9 and a half hours a week.', 'https://gritup.fit/triathlon/ironman-training-plan-beginner'),
  plan('full', 'Scientific Triathlon', 'Advanced full distance', [2], '22 weeks', 'A PDF for experienced triathletes.', 'https://scientifictriathlon.com/wp-content/uploads/2022/03/Advanced-Full-Distance-IRONMAN-22-Week-Training-Plan.pdf'),
  plan('full', 'TrainingPeaks', 'Beginner full triathlon', [0], '24 weeks', 'By heart rate and pace. 7 hours a week, growing to about 18.', SOURCES.ironBegin.url, 'Paid'),
  plan('full', 'Runna', 'Running for triathlon', [0, 1, 2], 'You choose', 'Only the running part.', 'https://www.runna.com/training/triathlon', 'App'),

  plan('obstacle', 'From a race organizer', '21K plan', [1, 2], '12 weeks', '4 to 5 days a week, longest run about 11 miles.', SOURCES.spartan.url),
  plan('obstacle', 'Obstacle Course Racing UK', 'OCR plans', [0, 1, 2], '8, 12 or 16 weeks', 'Pick the length that fits the time you have.', 'https://obstaclecourseracing.co.uk/training'),
  plan('obstacle', 'OCR Races', 'Plans by distance', [0, 1], '6 to 12 weeks', '6 weeks for a 5K, 8 for a 10K, 12 for a 21K.', 'https://www.ocrraces.com/blog/spartan-race-training-plan'),
  plan('obstacle', 'Outside', 'Obstacle race plan', [1, 2], '8 weeks', 'For courses of 8 miles or more.', SOURCES.obstacle.url),
  plan('obstacle', 'The Battle Bunker', '5K obstacle plan', [0, 1], '8 weeks', 'For the shortest races.', 'https://thebattlebunker.com/blogs/logbook/how-to-train-for-a-spartan-race'),
  plan('obstacle', 'Runner’s Blueprint', 'Beginner obstacle plan', [0], '8 weeks', 'For people new to obstacle races.', 'https://www.runnersblueprint.com/the-ultimate-obstacle-course-race-training-guide/'),
  plan('obstacle', 'Death Fitness', 'Train at home', [0, 1], '8 weeks', 'No gym needed.', 'https://deathfitness.com/blogs/news/obstacle-course-race-training-at-home'),
  plan('obstacle', 'GetFitCraft', 'Obstacle race guide', [0], '8 weeks', '8 weeks you can do at home.', 'https://getfitcraft.com/guides/obstacle-course-race-training'),

  plan('ultra', 'Hal Higdon', '50K', [0, 1], '26 weeks', '5 runs a week. Longest runs 4 to 5 hours.', `${HIGDON}/more-training/ultramarathon-50k/`),
  plan('ultra', 'Marathon Handbook', '50K to 100 miles', [0, 1, 2], '26 weeks', '4 days a week. Longest run 26 to 37 miles.', `${HANDBOOK}/trainingplans/ultramarathon-training-plans/`),
  plan('ultra', 'Marathon Handbook', '50 miles, just finish', [0], 'See the page', 'For a first 50-miler.', `${HANDBOOK}/trainingplans/50-mile-training-plan-just-finish/`),
  plan('ultra', 'Flaming Phoenix', '50K, 50 miles, 100K, 100 miles', [0, 1], '16 to 24 weeks', 'Long runs by time, up to 6 hours.', 'https://flaming-phoenix.co.uk/pages/ultramarathon-training-plan'),
  plan('ultra', 'Mottiv', '50K', [0, 1], '20 weeks', 'A 20-week build to your 50K.', 'https://www.mymottiv.com/ultra-marathon-training-plan/20-week-50k-training-plan'),
  plan('ultra', 'Hart Endurance', 'Beginner 50K', [0], '24 weeks', 'For a first 50K.', 'https://www.hartendurancecoaching.com/free-training-plans/'),
  plan('ultra', 'MyProCoach', 'Ultra plans', [0, 1, 2], '9 or 12 weeks', 'The beginner one averages 5 hours a week, 8 and a half at most.', `${MPC}/ultra-marathon/`),
  plan('ultra', 'Jeff Browning', '50 miles or 100K', [1, 2], '20 weeks', 'From a veteran 100-mile racer.', `${PEAKS}/running/ultra/tp-114557/jeff-brownings-20-week-100k-or-50-mile-ultra-marathon-training-plan`, 'Paid'),
  plan('ultra', 'Runna', '50K', [0, 1, 2], 'You choose', 'Built around your days, level and goal time.', 'https://www.runna.com/training/ultramarathon', 'App'),
];
export const plansFor = (type: RaceType, level: Level | null) => LIBRARY.filter((p) => p.type === type && (level === null || p.levels.includes(level)));
