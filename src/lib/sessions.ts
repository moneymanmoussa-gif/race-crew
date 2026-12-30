import type { Effort } from './pace';
import type { Level, Race, RaceType, Units } from './types';

// Every session of every plan, week by week. Where the numbers come from is in docs/training-sources.md.
// They follow published guidance but are our own, so a qualified coach should review them before launch.

/** One part of a session: the warm-up, the main set and so on. `effort` turns into a pace when we know one. */
export type Step = { name: string; text: string; effort?: Effort };
export type Amount = { name: string; amount: string };
export type Session = {
  day: string; title: string; detail: string; steps: Step[]; moves: Amount[];
  /** About how long it takes, and how much of that is hard */
  mins: number; hard: number;
  /** Miles of running, 0 for everything else and for runs planned by time */
  miles: number;
  /** The ones to keep in a busy week */
  key: boolean;
};

/** The last week of each part of a plan, and its recovery weeks. The week after the taper is race week. */
export const SHAPE: Record<RaceType, { base: number; build: number; peak: number; taper: number; easy: number[] }> = {
  hyrox: { base: 4, build: 8, peak: 10, taper: 11, easy: [4, 8] },
  marathon: { base: 4, build: 8, peak: 13, taper: 15, easy: [4, 8, 12] },
  half: { base: 4, build: 8, peak: 10, taper: 11, easy: [4, 8] },
  full: { base: 8, build: 16, peak: 21, taper: 23, easy: [4, 8, 12, 16, 20] },
  mid: { base: 6, build: 12, peak: 14, taper: 15, easy: [4, 8, 12] },
  obstacle: { base: 3, build: 6, peak: 8, taper: 9, easy: [5] },
  ultra: { base: 8, build: 14, peak: 17, taper: 19, easy: [4, 8, 12, 16] },
};
export type Phase = 'Base' | 'Build' | 'Peak' | 'Taper';
export const phaseAt = (type: RaceType, n: number): Phase => {
  const { base, build, peak } = SHAPE[type];
  return n <= base ? 'Base' : n <= build ? 'Build' : n <= peak ? 'Peak' : 'Taper';
};

// The long session of each week. A run never grows by more than a mile or 10% over the longest of the four weeks before it.
const LONG: Record<RaceType, [number[], number[], number[]]> = {
  // Miles
  hyrox: [[3, 3, 4, 3, 4, 5, 5, 4, 5, 5, 3], [4, 5, 5, 4, 6, 6, 7, 5, 7, 7, 4], [7, 8, 9, 6, 9, 10, 10, 8, 11, 11, 7]],
  marathon: [
    [9, 10, 11, 8, 12, 13, 14, 10, 15, 16, 17, 12, 18, 12, 8],
    [11, 12, 13, 9, 14, 15, 16, 12, 17, 18, 19, 13, 20, 13, 9],
    [13, 14, 15, 11, 16, 17, 18, 13, 19, 20, 20, 14, 22, 15, 10],
  ],
  half: [[4, 5, 6, 4, 7, 8, 9, 6, 10, 11, 7], [7, 8, 9, 6, 10, 11, 12, 8, 13, 13, 8], [9, 10, 11, 8, 12, 13, 14, 10, 14, 15, 9]],
  obstacle: [[3, 4, 5, 6, 4, 7, 7, 8, 5], [4, 5, 6, 7, 5, 8, 9, 10, 6], [6, 7, 8, 9, 6, 10, 11, 12, 7]],
  ultra: [
    [10, 11, 12, 9, 13, 14, 15, 11, 16, 17, 18, 13, 19, 20, 22, 15, 24, 15, 9],
    [13, 14, 15, 11, 16, 17, 18, 13, 19, 20, 22, 15, 23, 25, 27, 18, 29, 18, 10],
    [15, 16, 17, 12, 18, 19, 20, 14, 22, 24, 26, 18, 27, 29, 31, 20, 33, 21, 12],
  ],
  // Minutes
  mid: [
    [40, 45, 50, 40, 55, 60, 65, 50, 75, 80, 85, 60, 90, 95, 60],
    [60, 65, 70, 50, 75, 80, 90, 65, 95, 100, 105, 75, 110, 120, 75],
    [75, 80, 85, 60, 90, 95, 105, 75, 110, 115, 120, 80, 125, 130, 80],
  ],
  full: [
    [40, 45, 50, 40, 55, 60, 65, 50, 75, 80, 85, 65, 90, 95, 100, 75, 110, 120, 130, 90, 140, 90, 50],
    [60, 65, 70, 50, 75, 80, 85, 60, 90, 95, 100, 75, 110, 115, 120, 85, 130, 135, 140, 95, 150, 100, 55],
    [75, 80, 85, 60, 90, 95, 100, 75, 105, 110, 120, 85, 125, 130, 135, 95, 140, 145, 150, 100, 160, 105, 60],
  ],
};
/** An ultra of 50 miles or less needs less than a 100. */
const SHORT_ULTRA: [number[], number[], number[]] = [
  [10, 11, 12, 9, 13, 14, 15, 11, 15, 16, 17, 12, 17, 18, 19, 13, 20, 13, 8],
  [13, 14, 15, 11, 15, 16, 17, 12, 17, 18, 19, 14, 20, 21, 23, 15, 24, 15, 9],
  [15, 16, 17, 12, 17, 18, 19, 14, 20, 21, 22, 16, 23, 24, 26, 17, 28, 18, 11],
];
/** The long ride in minutes */
const RIDE: Record<'mid' | 'full', [number[], number[], number[]]> = {
  mid: [
    [75, 90, 100, 75, 115, 130, 145, 100, 160, 175, 190, 130, 200, 210, 130],
    [105, 120, 135, 95, 150, 165, 180, 120, 190, 200, 210, 140, 210, 225, 140],
    [135, 150, 165, 120, 180, 195, 210, 140, 220, 230, 240, 160, 240, 255, 160],
  ],
  full: [
    [75, 90, 105, 75, 120, 135, 150, 105, 165, 180, 195, 135, 210, 225, 240, 165, 255, 270, 300, 195, 330, 210, 120],
    [120, 135, 150, 105, 165, 180, 195, 135, 210, 225, 240, 165, 255, 270, 285, 195, 300, 315, 330, 210, 360, 225, 135],
    [150, 165, 180, 120, 195, 210, 225, 150, 240, 255, 270, 180, 285, 300, 315, 210, 330, 345, 360, 225, 390, 240, 150],
  ],
};
/** The longer swim of the week in yards */
const SWIM: Record<'mid' | 'full', [number[], number[], number[]]> = {
  mid: [
    [1000, 1100, 1200, 1000, 1400, 1500, 1600, 1200, 1800, 1900, 2000, 1500, 2200, 2200, 1500],
    [1700, 1800, 1900, 1500, 2000, 2100, 2200, 1700, 2400, 2500, 2600, 1900, 2700, 2700, 1800],
    [2200, 2300, 2400, 1800, 2500, 2600, 2700, 2000, 2900, 3000, 3100, 2200, 3200, 3300, 2200],
  ],
  full: [
    [1000, 1200, 1400, 1100, 1600, 1800, 2000, 1500, 2200, 2400, 2600, 1900, 2800, 3000, 3200, 2300, 3400, 3600, 3800, 2700, 4200, 2500, 1500],
    [1700, 1900, 2100, 1600, 2300, 2500, 2700, 2000, 2900, 3100, 3200, 2300, 3400, 3500, 3600, 2600, 3800, 4000, 4000, 2900, 4300, 2700, 1700],
    [2400, 2600, 2800, 2000, 3000, 3200, 3300, 2400, 3400, 3500, 3600, 2600, 3800, 3900, 4000, 2900, 4100, 4200, 4300, 3000, 4500, 2900, 1800],
  ],
};

// The harder run of each week. h8x60 is 8 hills of 60 seconds, t2x3 is 2 times 3 miles at tempo pace, r6x800 is 6 fast 800s,
// m5 is 5 miles at marathon pace, s3 is 3 steady miles and e4 is 4 easy ones.
const split = (codes: string) => codes.split(' ');
const TUE: Partial<Record<RaceType, string[][]>> = {
  marathon: [
    split('s3 s4 h6x45 e3 t2x1 h8x45 t3x1 e4 m3 t3x1 m4 e4 m5 m3 m2'),
    split('h6x60 t1x3 h8x60 e4 r5x800 t1x4 r6x800 e5 r5x1000 t2x2 r6x1000 e5 t1x5 r5x800 t1x2'),
    split('h8x60 r6x800 h10x60 e6 r6x800 r5x1000 r8x800 e7 r6x1000 r4x1600 r7x1000 e7 r5x1600 r6x800 r5x400'),
  ],
  half: [
    split('s2 s3 h5x45 e2 t2x1 h6x45 t3x1 e3 t1x3 t2x2 t2x1'),
    split('h6x60 t1x2 r6x400 e4 t1x3 r8x400 t2x2 e4 r5x800 t1x4 r4x400'),
    split('h8x60 r8x400 r10x400 e5 r6x800 r5x1000 r7x800 e5 r6x1000 r8x800 r6x400'),
  ],
  ultra: [
    split('h5x60 s3 h6x60 e4 h6x90 s4 h7x90 e4 h4x180 t2x1 h5x180 e5 t3x1 h6x180 h3x480 e5 h4x480 h4x180 e3'),
    split('h6x60 t1x2 h8x60 e5 h8x90 t1x3 h9x90 e5 h5x180 t2x2 h6x180 e6 t1x4 h7x180 h3x480 e6 h4x480 h5x180 e4'),
    split('h8x60 t1x3 h10x60 e6 h10x90 t1x4 h12x90 e6 h6x180 t2x2 h8x180 e7 t1x5 h9x180 h4x480 e7 h5x480 h6x180 e4'),
  ],
  obstacle: [
    split('h4x60 h5x60 h6x60 h5x90 h4x60 h6x90 h7x90 h6x90 h4x60'),
    split('h5x60 h6x60 h8x60 h7x90 h5x60 h8x90 h9x90 h8x90 h5x60'),
    split('h8x60 h9x60 h10x60 h9x90 h6x60 h10x90 h12x90 h11x90 h6x60'),
  ],
};
const THU: Partial<Record<RaceType, string[][]>> = {
  marathon: [[], split('e5 e5 e6 e4 m3 e6 m4 e5 m5 e7 m6 e5 e7 m4 e4'), split('t1x4 t1x4 t1x5 e7 m6 t2x3 m8 e8 t1x6 m9 t2x3 e8 m8 m5 m3')],
  half: [[], split('e4 e4 e5 e3 e5 e5 e6 e4 e6 e6 e4'), split('t1x3 t1x3 t1x4 e5 t2x2 t1x5 t3x2 e5 t1x6 t2x3 t1x2')],
};
/** Miles at race pace near the end of a long run, by week */
const FINISH: Partial<Record<RaceType, Record<number, number>[]>> = {
  marathon: [{}, { 6: 4, 10: 6 }, { 6: 6, 9: 8, 11: 10 }],
  half: [{}, { 6: 2, 9: 4 }, { 6: 4, 9: 5 }],
};
const KM: [number[], number[], number[]] = [[3, 4, 4, 3, 5, 5, 6, 4, 6, 6, 4], [4, 5, 6, 4, 6, 7, 8, 5, 8, 8, 4], [5, 6, 7, 5, 8, 8, 10, 6, 10, 8, 5]];

/** Easy minutes a mile, and swim minutes per 100 yards, only to guess how long things take */
const EASY = [12, 10, 8.5], POOL = [2.6, 2.2, 1.8];
export const time = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const mi = (n: number) => `${n} ${n === 1 ? 'mile' : 'miles'}`;
const five = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const yards = (n: number) => `${n.toLocaleString('en-US')} yards`;
const make = (day: string, title: string, detail: string, mins: number, steps: Step[], more: Partial<Session> = {}): Session =>
  ({ day, title, detail, steps, moves: [], mins: five(mins), hard: 0, miles: 0, key: false, ...more });

type W = { type: RaceType; level: Level; n: number; phase: Phase; easy: boolean; p: number; cut: number; short: boolean };
/** Something that grows through the plan, and shrinks in recovery weeks and the taper */
const grow = (w: W, from: number, to: number) => Math.max(1, Math.round((from + (to - from) * w.p) * w.cut));
const light = (w: W) => w.easy || w.phase === 'Taper';

/** What to eat on long days. It starts low, because a stomach needs practice too. */
const fuel = (w: W, mins: number): Step[] =>
  mins < 75 ? [] : [{
    name: 'Eat and drink',
    text: `Take ${w.p < 0.35 ? '30 to 40' : w.p < 0.7 || mins < 150 ? '40 to 60' : '60 to 90'} g of carbs an hour, starting in the first 30 minutes. A gel is about 25 g. Sip water with it.`,
  }];

const easyRun = (w: W, day: string, miles: number, strides = false): Session =>
  make(day, 'Easy run', mi(miles), miles * EASY[w.level] + (strides ? 5 : 0), [
    { name: 'Run', text: `${mi(miles)}, relaxed from start to finish.`, effort: 'easy' },
    ...(strides ? [{ name: 'Finish', text: '4 × 20 seconds quick and smooth, walking for a minute after each.' }] : []),
  ], { miles });

/** The harder run of the week, from its code */
function quality(w: W, day: string, code: string): Session {
  const [, kind, a, b] = /^(\w)(\d+)(?:x([\d.]+))?$/.exec(code)!;
  const n = +a, x = +(b ?? 0), easy = EASY[w.level], warm = w.level === 2 ? 2 : 1;
  if (kind === 'e') return easyRun(w, day, n, true);
  if (kind === 's')
    return make(day, 'Steady run', mi(n), n * easy * 0.95, [
      { name: 'Warm up', text: '1 mile easy.', effort: 'easy' },
      { name: 'Main set', text: `${mi(n - 1)} a notch quicker, at one even pace.`, effort: 'steady' },
      { name: 'Cool down', text: 'Walk for 5 minutes.' },
    ], { miles: n, key: true });
  if (kind === 'm') {
    const miles = warm + n + 1, hard = n * easy * 0.85;
    return make(day, 'Marathon-pace run', `${mi(miles)}, ${n} at marathon pace`, (warm + 1) * easy + hard, [
      { name: 'Warm up', text: `${mi(warm)} easy.`, effort: 'easy' },
      { name: 'Main set', text: `${mi(n)} at the pace you want on race day.`, effort: 'race' },
      { name: 'Cool down', text: '1 mile easy.', effort: 'easy' },
    ], { miles, hard, key: true });
  }
  if (kind === 't') {
    const miles = warm + n * x + 1, hard = n * x * easy * 0.8;
    return make(day, 'Tempo run', `${mi(miles)}, ${n > 1 ? `${n} × ${x}` : x} at tempo pace`, (warm + 1) * easy + hard + (n - 1) * 2, [
      { name: 'Warm up', text: `${mi(warm)} easy, then 3 × 20 seconds quick.`, effort: 'easy' },
      { name: 'Main set', text: n > 1 ? `${n} × ${mi(x)}, jogging for 2 minutes between them.` : `${mi(x)} without stopping.`, effort: 'tempo' },
      { name: 'Cool down', text: '1 mile easy.', effort: 'easy' },
    ], { miles, hard, key: true });
  }
  if (kind === 'r') {
    const rest = x <= 400 ? 1.5 : x <= 1000 ? 2 : 3, each = (x / 1609) * easy * 0.76;
    return make(day, 'Speed repeats', `${n} × ${x.toLocaleString('en-US').replace(',', '')} m with ${rest === 1.5 ? '90 s' : `${rest} min`} of jogging`, 28 + n * each + (n - 1) * rest, [
      { name: 'Warm up', text: '15 minutes easy, then 4 × 20 seconds quick.', effort: 'easy' },
      { name: 'Main set', text: `${n} × ${x} m, all at the same speed. Jog slowly for ${rest === 1.5 ? '90 seconds' : `${rest} minutes`} after each.`, effort: x >= 1000 ? '10k' : '5k' },
      { name: 'Cool down', text: '10 minutes easy.', effort: 'easy' },
    ], { miles: Math.round((28 + (n - 1) * rest) / easy + (n * x) / 1609), hard: n * each, key: true });
  }
  const up = x < 120 ? `${x} s` : `${x / 60} min`, long = x > 240;
  return make(day, 'Hill repeats', `${n} × ${up} uphill`, 25 + (n * x * 2.2) / 60, [
    { name: 'Warm up', text: '15 minutes easy to the bottom of a steady hill.', effort: 'easy' },
    { name: 'Main set', text: long ? `${n} × ${x / 60} minutes up a long climb. Run what you can and hike the steep parts with quick steps. Jog back down.` : `${n} × ${x < 120 ? `${x} seconds` : `${x / 60} minutes`} up, strong and even. Walk or jog back down after each.`, effort: 'hill' },
    { name: 'Cool down', text: '10 minutes easy on the flat.', effort: 'easy' },
  ], { miles: Math.round((25 + (n * x * 2.2) / 60) / easy), hard: (n * x) / 60, key: true });
}

/** Run at least this far in the last month first, or the jump is too big. */
const before = (miles: number) => Math.min(miles - 1, Math.ceil(miles / 1.1));
function longRun(w: W, title: string, miles: number): Session {
  const last = FINISH[w.type]?.[w.level][w.n] ?? 0, trail = title !== 'Long run';
  const each = EASY[w.level] * (title === 'Long trail run' ? 1.25 : trail ? 1.15 : 1), mins = five(miles * each);
  return make('Sun', title, last ? `${mi(miles)}, ${last} near the end at race pace` : title === 'Long trail run' ? `${mi(miles)}, hike the climbs` : mi(miles), mins, [
    ...(miles >= 8 && !light(w) ? [{ name: 'Check first', text: `Have you run ${mi(before(miles))} or more in one go this past month? If not, stop a mile past your longest recent run.` }] : []),
    ...(last ? [
      { name: 'Start', text: `${mi(miles - last - 1)} easy.`, effort: 'easy' as const },
      { name: 'Main set', text: `${mi(last)} at the pace you want on race day.`, effort: 'race' as const },
      { name: 'Cool down', text: '1 mile easy.', effort: 'easy' as const },
    ] : [{ name: 'Run', text: trail ? `${mi(miles)} on ground like your race. Walk the steep parts from the start.` : `${mi(miles)} easy.${w.level === 0 ? ' Walk for a minute each mile if that keeps you talking.' : ''}`, effort: 'easy' as const }]),
    ...(title === 'Long trail run' && !light(w) && w.p > 0.4 ? [{ name: 'Practice', text: 'Wear the pack and shoes you’ll race in, and carry what your race makes you carry.' }] : []),
    ...fuel(w, mins),
  ], { miles, hard: last * EASY[w.level] * 0.85, key: true });
}

// Strength starts light with more reps, then gets heavier with fewer, which is what helps runners most.
const sets = (list: string): Amount[] => list.split(', ').map((x) => { const [, name, amount] = /^(.+?) (\d+ × .+)$/.exec(x)!; return { name, amount }; });
const LIFTS: Record<'run' | 'trail' | 'hyrox' | 'tri' | 'obstacle', [learn: Amount[], heavy: Amount[], light: Amount[]]> = {
  run: [
    sets('Glute bridge 3 × 12, Split squat 3 × 8 each side, Single-leg deadlift 3 × 8 each side, Calf raise 3 × 15, Plank 3 × 40 s, Side plank 2 × 30 s each side'),
    sets('Squat 3 × 6 heavy, Deadlift 3 × 6 heavy, Step-up 3 × 8 each side, Calf raise 3 × 12 each side, Pogo hop 3 × 20, Side plank 3 × 30 s each side'),
    sets('Squat 2 × 5, Single-leg deadlift 2 × 6 each side, Calf raise 2 × 12, Plank 2 × 40 s'),
  ],
  trail: [
    sets('Split squat 3 × 10 each side, Step-up 3 × 10 each side, Single-leg deadlift 3 × 8 each side, Calf raise 3 × 15, Side plank 3 × 30 s each side, Dead bug 3 × 10 each side'),
    sets('Squat 4 × 6 heavy, Deadlift 3 × 6 heavy, Step-up 3 × 12 each side with weight, Calf raise 4 × 10 each side, Pogo hop 3 × 20, Dead bug 3 × 10 each side'),
    sets('Squat 2 × 5, Step-up 2 × 8 each side, Calf raise 2 × 12, Side plank 2 × 30 s each side'),
  ],
  hyrox: [
    sets('Squat 3 × 10, Row 3 × 10, Overhead press 3 × 10, Deadlift 3 × 8, Farmers carry 3 × 40 m, Plank 3 × 40 s'),
    sets('Squat 4 × 5 heavy, Deadlift 4 × 5 heavy, Row 4 × 6, Overhead press 3 × 6, Farmers carry 4 × 50 m heavy, Pogo hop 3 × 20'),
    sets('Squat 2 × 5, Row 2 × 6, Overhead press 2 × 6, Farmers carry 2 × 40 m'),
  ],
  tri: [
    sets('Squat 2 × 10, Row 2 × 10, Overhead press 2 × 10, Plank 2 × 40 s, Dead bug 2 × 10 each side'),
    sets('Squat 3 × 6 heavy, Deadlift 2 × 6 heavy, Row 3 × 8, Overhead press 2 × 8, Plank 2 × 45 s'),
    sets('Squat 2 × 5, Row 2 × 8, Plank 2 × 40 s'),
  ],
  obstacle: [
    sets('Squat 3 × 8, Step-up 3 × 10 each side, Overhead press 3 × 8, Dead bug 3 × 10 each side'),
    sets('Squat 4 × 5 heavy, Deadlift 3 × 5 heavy, Step-up 3 × 8 each side with weight, Overhead press 3 × 6, Dead bug 3 × 10 each side'),
    sets('Squat 2 × 5, Step-up 2 × 8 each side, Overhead press 2 × 6'),
  ],
};
const GRIP: [Amount[], Amount[], Amount[]] = [
  sets('Dead hang 4 × 20 s, Row 3 × 10, Pull-up 3 × 5 with a band, Push-up 3 × 10, Farmers carry 3 × 60 s'),
  sets('Dead hang 4 × 40 s, Pull-up 4 × 6, Row 4 × 8, Push-up 3 × 12, Farmers carry 4 × 60 s heavy'),
  sets('Dead hang 3 × 30 s, Pull-up 2 × 5, Farmers carry 2 × 60 s'),
];
const stage = (w: W) => (light(w) ? 2 : w.phase === 'Base' ? 0 : 1);
const LIFT_WORDS = ['learn the moves', 'heavier, fewer reps', 'lighter week'];
/** Hard-training people get one more set of the big lifts. */
const more = (w: W, list: Amount[]) => (w.level === 2 && !light(w) ? list.map((m, i) => (i < 2 ? { ...m, amount: m.amount.replace(/^\d+/, (x) => String(+x + 1)) } : m)) : list);
const liftSteps = (w: W): Step[] => [
  { name: 'Warm up', text: '5 minutes of easy movement, then one light set of each move.' },
  { name: 'Main set', text: ['Do the moves below in order. Rest for a minute between sets.', 'Do the moves below in order. Rest 2 to 3 minutes after the heavy sets.', 'Keep the weight, but do fewer sets. Leave the gym fresh.'][stage(w)], effort: 'lift' },
];
const strength = (w: W, day: string, kind: keyof typeof LIFTS, title = 'Strength'): Session => {
  const moves = more(w, title === 'Strength' ? LIFTS[kind][stage(w)] : GRIP[stage(w)]), mins = [35, 45, 20][stage(w)];
  return make(day, title, `${mins} min: ${LIFT_WORDS[stage(w)]}`, mins, liftSteps(w), { moves, key: kind === 'hyrox' || title !== 'Strength' });
};

// Hybrid races
const STATION_SETS: Amount[][] = [
  [{ name: 'SkiErg', amount: '500 m' }, { name: 'Sled push', amount: '25 m' }, { name: 'Burpee broad jump', amount: '20 m' }],
  [{ name: 'Rowing machine', amount: '500 m' }, { name: 'Farmers carry', amount: '100 m' }, { name: 'Wall ball', amount: '20 reps' }],
  [{ name: 'Sled pull', amount: '25 m' }, { name: 'Sandbag lunge', amount: '40 m' }, { name: 'Wall ball', amount: '25 reps' }],
];
function stations(w: W, technique = false): Session {
  const moves = STATION_SETS[(w.n - 1) % 3], rounds = technique ? 2 : light(w) ? 2 + (w.level ? 1 : 0) : 3 + w.level - (w.phase === 'Base' && w.level ? 1 : 0);
  return make('Fri', 'Stations', `${rounds} rounds: ${moves.map((m) => m.name.toLowerCase().replace('skierg', 'SkiErg')).join(', ')}`, 15 + rounds * 11, [
    { name: 'Warm up', text: '10 minutes easy on any machine, then practice each move slowly.' },
    { name: 'Main set', text: technique ? '2 easy rounds. Work on clean technique and save your legs for tomorrow.' : `${rounds} rounds of the 3 stations below, moving straight from one to the next. Rest 2 to 3 minutes between rounds.`, effort: technique ? 'easy' : 'hard' },
    { name: 'Weights', text: w.phase === 'Base' ? 'Start at about half of race weight and get the moves right.' : 'Use race weight, or as close as you can hold with good form.' },
    { name: 'Cool down', text: '5 minutes easy, then stretch your calves and hips.' },
  ], { moves, hard: technique ? 0 : rounds * 7, key: !technique });
}
const FULL: Amount[] = [['SkiErg', '1,000 m'], ['Sled push', '50 m'], ['Sled pull', '50 m'], ['Burpee broad jump', '80 m'], ['Rowing machine', '1,000 m'], ['Farmers carry', '200 m'], ['Sandbag lunge', '100 m'], ['Wall ball', '100 reps']].map(([name, amount]) => ({ name, amount }));
function simulation(w: W, day: string, half: boolean): Session {
  const moves = half ? (w.n % 2 ? FULL.filter((_, i) => i % 2 === 0) : FULL.filter((_, i) => i % 2 === 1)) : FULL, km = moves.length;
  return make(day, 'Race simulation', half ? 'Half the race: 4 runs and 4 stations' : 'All 8 runs and 8 stations', (half ? 60 : 105) + (2 - w.level) * 10, [
    { name: 'Warm up', text: '10 minutes easy, then 3 × 20 seconds quick.' },
    { name: 'Main set', text: `${km} times: run 1 km, then do the next station below. No breaks in between.`, effort: 'race' },
    { name: 'Hold back', text: 'Run the first 2 km slower than feels right. Write down each time so you can plan race day.' },
    { name: 'Cool down', text: 'Walk for 10 minutes and eat something within the hour.' },
  ], { moves, hard: half ? 50 : 95, key: true });
}
function hyrox(w: W): Session[] {
  const { level, n } = w, reps = KM[level][n - 1], rest = w.phase === 'Base' ? 120 : w.phase === 'Build' ? 90 : 60;
  const sim = level === 0 ? n === 9 || n === 10 : n === 6 || n === 9 || n === 10, whole = n === 10 && level > 0;
  const runs = make('Wed', 'Race-pace runs', `${reps} × 1 km with ${rest === 120 ? '2 min' : `${rest} s`} rest`, 15 + reps * ([6.8, 5.6, 4.6][level] + rest / 60), [
    { name: 'Warm up', text: '10 minutes easy, then 3 × 20 seconds quick.', effort: 'easy' },
    { name: 'Main set', text: `${reps} × 1 km. Rest ${rest === 120 ? '2 minutes' : `${rest} seconds`} after each. The last one should match the first.`, effort: 'race' },
    { name: 'Cool down', text: '5 minutes easy.', effort: 'easy' },
  ], { miles: Math.round(reps * 0.62 + 1.5), hard: reps * [6.8, 5.6, 4.6][level], key: true });
  const again = light(w) ? 2 : 3 + (w.phase === 'Base' ? 0 : 1) + (level === 2 ? 1 : 0);
  const tired = make('Sat', 'Compromised run', `${again} × (1 km run straight into 20 lunges)`, 20 + again * 9, [
    { name: 'Warm up', text: '10 minutes easy.', effort: 'easy' },
    { name: 'Main set', text: `${again} rounds: run 1 km, do 20 ${w.phase === 'Base' ? 'walking lunges' : 'sandbag lunges and 15 wall balls'}, then run 200 m straight away. Rest 2 minutes between rounds.`, effort: 'race' },
    { name: 'Cool down', text: 'Walk for 5 minutes.' },
  ], { moves: w.phase === 'Base' ? [{ name: 'Lunge', amount: '20 a round' }] : [{ name: 'Sandbag lunge', amount: '20 a round' }, { name: 'Wall ball', amount: '15 a round' }], miles: Math.round(again * 0.75 + 1), hard: again * 7, key: true });
  // The day after a rehearsal is a short one.
  const far = LONG.hyrox[level][n - 1], sunday = easyRun(w, 'Sun', sim && level > 0 ? Math.max(3, Math.round(far * 0.6)) : far);
  return [
    strength(w, 'Mon', 'hyrox'),
    ...(level === 2 ? [easyRun(w, 'Tue', grow(w, 4, 6), true)] : []),
    runs,
    level === 0 && sim ? simulation(w, 'Fri', true) : stations(w, sim),
    ...(level > 0 ? [sim ? simulation(w, 'Sat', !whole) : tired] : []),
    sunday,
  ];
}

// Triathlon
/** A swim whose parts add up to the total */
function swim(w: W, day: string, total: number, kind: 'speed' | 'far' | 'test', after?: Session): Session {
  const warm = total >= 2000 ? 400 : 200, cool = total >= 1500 ? 200 : 100, main = total - warm - 200 - cool;
  const size = kind === 'speed' ? (main >= 2400 ? 200 : 100) : main >= 2400 ? 400 : main >= 1200 ? 300 : main >= 600 ? 200 : 100;
  const reps = Math.floor(main / size), extra = main - reps * size, off = Math.min(400, total - 800);
  const steps: Step[] = kind === 'test' ? [
    { name: 'Warm up', text: `${off} yards easy.` },
    { name: 'Main set', text: 'Swim 400 yards as fast as you can hold evenly. Go 100 easy. Then swim 200 the same way. Time both.', effort: 'hard' },
    { name: 'Your number', text: 'Take the 200 time away from the 400 time and halve it. That’s your threshold pace per 100 yards, for all the sets that ask for it.' },
    { name: 'Cool down', text: `${total - 700 - off} yards easy.` },
  ] : [
    { name: 'Warm up', text: `${warm + extra} yards easy.`, effort: 'easy' },
    { name: 'Drills', text: '4 × 50 yards. Swim two with one arm at a time, and two with as few strokes as you can.' },
    { name: 'Main set', text: kind === 'speed' ? `${reps} × ${size} yards at threshold pace, with ${size === 200 ? 20 : 15} seconds rest.` : `${reps} × ${size} yards at race effort, with ${size >= 300 ? 30 : 20} seconds rest.`, effort: kind === 'speed' ? 'pool' : 'steady' },
    { name: 'Cool down', text: `${cool} yards easy.`, effort: 'easy' },
    ...(w.phase === 'Peak' && !after && !w.easy ? [{ name: 'Open water', text: 'Do one of this week’s swims in open water if you can, in the wetsuit you’ll race in. Never go alone.' }] : []),
  ];
  const what = kind === 'test' ? 'speed test' : `${reps} × ${size}`, mins = (total / 100) * POOL[w.level] + 5;
  return make(day, after ? 'Swim and strength' : 'Swim', after ? `${yards(total)} (${what}), then ${after.mins} min of strength` : `${yards(total)}: ${what}`, mins + (after?.mins ?? 0), [
    ...steps, ...(after ? [{ name: 'Then strength', text: `${after.moves.length} moves, below. Rest for a minute or two between sets.`, effort: 'lift' as const }] : []),
  ], { moves: after?.moves ?? [], hard: kind === 'speed' ? (reps * size * POOL[w.level]) / 100 : 0, key: !after && kind !== 'far' });
}
function bike(w: W): Session {
  const half = w.p > (w.phase === 'Base' ? 0.15 : 0.55) ? 1 : 0;
  const [reps, on, off] = w.phase === 'Base' ? [3 + half, [8, 10, 12][w.level], 4] : w.phase === 'Build' ? [4 + half, [5, 6, 8][w.level], 4] : [3, [12, 15, 20][w.level], 5];
  const n = light(w) ? 2 : reps, total = 15 + n * on + (n - 1) * off + 10;
  const [word, say] = w.phase === 'Base' ? ['strong', 'Strong but steady, about 85 to 95% of FTP if you ride with power.'] : w.phase === 'Build' ? ['hard', 'Hard, about 95 to 100% of FTP if you ride with power.']
    : ['at race effort', `The effort you’ll race at, about ${w.type === 'full' ? '65 to 75' : '75 to 85'}% of FTP if you ride with power.`];
  return make('Tue', 'Bike intervals', `${time(five(total))}: ${n} × ${on} min ${word}`, total, [
    { name: 'Warm up', text: '15 minutes easy, with 3 × 30 seconds of fast pedaling.', effort: 'easy' },
    { name: 'Main set', text: `${n} × ${on} minutes. ${say} Spin easily for ${off} minutes between them.`, effort: w.phase === 'Build' ? 'hard' : 'strong' },
    { name: 'Cool down', text: '10 minutes easy.', effort: 'easy' },
  ], { hard: n * on, key: true });
}
function tri(w: W, type: 'mid' | 'full'): Session[] {
  const { level, n } = w, far = SWIM[type][level][n - 1], ride = RIDE[type][level][n - 1], long = LONG[type][level][n - 1];
  const second = Math.max(800, Math.round((far * 0.7) / 100) * 100), odd = n % 2 === 1;
  const mins = five(grow(w, [30, 40, 45][level], type === 'full' ? [50, 65, 75][level] : [45, 60, 70][level]));
  const [reps, on, how] = light(w) || w.phase === 'Base' ? [0, 0, ''] : w.phase === 'Build' ? [3 + (level === 2 ? 1 : 0), 5, 'strong'] : [2, level === 2 ? 15 : 10, 'at race pace'];
  const run = make('Wed', 'Run', reps ? `${time(mins)}, with ${reps} × ${on} min ${how}` : time(mins), mins, reps ? [
    { name: 'Warm up', text: '10 minutes easy.', effort: 'easy' },
    { name: 'Main set', text: `${reps} × ${on} minutes ${how}, jogging for 2 minutes between them.`, effort: how === 'strong' ? 'strong' : 'race' },
    { name: 'Finish', text: 'Easy for the rest of the time.', effort: 'easy' },
  ] : [{ name: 'Run', text: `${time(mins)} easy.`, effort: 'easy' }, { name: 'Finish', text: '4 × 20 seconds quick and smooth, walking for a minute after each.' }], { hard: reps * on });

  // Running straight off the bike, every other week at first and most weeks later
  const brick = level < 2 && !light(w) && n > (type === 'full' ? 8 : 4) && (w.phase === 'Peak' || odd) ? five([15, 20][level] + w.p * [15, 25][level]) : 0;
  const race = w.phase === 'Base' || light(w) ? 0 : w.phase === 'Build' ? 2 : 3, block = ride >= 270 ? 40 : ride >= 200 ? 30 : 20;
  const longRide = make('Sat', 'Long ride', brick ? `${time(ride)}, then run ${brick} min` : time(ride), ride + brick, [
    { name: 'Before you go', text: 'Check your tires and brakes, wear a helmet, and tell someone your route.' },
    race ? { name: 'Main set', text: `${time(ride)}. After the first hour, ride ${race} × ${block} minutes at race effort with 10 minutes easy between them.`, effort: 'steady' } : { name: 'Ride', text: `${time(ride)} at an effort you could hold all day.`, effort: 'easy' },
    ...fuel(w, ride),
    ...(brick ? [{ name: 'Straight after', text: `Change shoes and run for ${brick} minutes. Start slower than your legs want to.`, effort: 'race' as const }] : []),
  ], { hard: race * block, key: true });
  const finish = w.phase === 'Peak' && !w.easy && long >= 90 ? (level ? 2 : 1) : 0;
  const longRunning = make('Sun', 'Long run', finish ? `${time(long)}, with ${finish} × 15 min at race pace` : time(long), long, [
    ...(long >= 90 && !light(w) ? [{ name: 'Check first', text: `Have you run for ${time(five(Math.max(long - 10, long / 1.1)))} in one go this past month? If not, stop 10 minutes past your longest recent run.` }] : []),
    ...(finish ? [
      { name: 'Start', text: `${time(long - finish * 20)} easy.`, effort: 'easy' as const },
      { name: 'Main set', text: `${finish} × 15 minutes at race pace, with 5 minutes easy after each.`, effort: 'race' as const },
    ] : [{ name: 'Run', text: `${time(long)} easy. Walk for a minute whenever you can’t talk.`, effort: 'easy' as const }]),
    ...fuel(w, long),
  ], { hard: finish * 15, key: true });
  const spin = five(grow(w, 45, 75)), off = five(grow(w, 15, 30));
  const both = make('Fri', 'Ride then run', `${time(spin)} riding, then run ${off} min`, spin + off, [
    { name: 'Ride', text: `${time(spin)}. Do the last 20 minutes at race effort.`, effort: 'steady' },
    { name: 'Change', text: 'Rack the bike, swap shoes and go. Aim for under 3 minutes.' },
    { name: 'Run', text: `${off} minutes. Settle into race pace after the first 5.`, effort: 'race' },
  ], { hard: 20 + off / 2 });
  return [
    swim(w, 'Mon', far, n % 8 === 2 ? 'test' : odd ? 'speed' : 'far'), bike(w), run,
    swim(w, 'Thu', second, odd ? 'far' : 'speed', { ...strength(w, 'Thu', 'tri'), mins: stage(w) === 2 ? 15 : 25 }),
    ...(level === 2 ? [both] : []), longRide, longRunning,
  ];
}

// Obstacle races
function obstacle(w: W): Session[] {
  const { level, n } = w, rounds = (light(w) ? 2 : w.phase === 'Base' ? 3 : 4) + (level === 2 && !light(w) ? 1 : 0), sim = n === 8 || (level > 0 && n === 6);
  const circuit = make('Fri', 'Carry circuit', `${rounds} rounds: bucket carry, crawl, burpees`, 15 + rounds * 9, [
    { name: 'Warm up', text: '10 minutes easy, with some squats and arm swings.' },
    { name: 'Main set', text: `${rounds} rounds of the 3 moves below without stopping. Rest 2 minutes between rounds.`, effort: 'hard' },
    { name: 'Finish', text: 'Hang from a bar for as long as you can, less 5 seconds, twice.' },
  ], { moves: [{ name: 'Bucket carry', amount: w.phase === 'Base' ? '100 m' : '200 m' }, { name: 'Bear crawl', amount: '20 m' }, { name: 'Burpee', amount: w.phase === 'Base' ? '10 reps' : '15 reps' }], hard: rounds * 7, key: true });
  const laps = 3 + level;
  const practice = make('Fri', 'Race simulation', `${laps} laps: 1 mile run, then 4 obstacles`, laps * (EASY[level] + 7) + 15, [
    { name: 'Warm up', text: '10 minutes easy, then 3 × 20 seconds quick.' },
    { name: 'Main set', text: `${laps} times: run 1 mile, then do the 4 moves below. Keep moving the whole time.`, effort: 'race' },
    { name: 'Practice', text: 'Wear your race shoes and get your hands wet before the hangs.' },
    { name: 'Cool down', text: 'Walk for 10 minutes.' },
  ], { moves: [{ name: 'Burpee', amount: '15 reps' }, { name: 'Bucket carry', amount: '200 m' }, { name: 'Bear crawl', amount: '20 m' }, { name: 'Dead hang', amount: '30 s' }], miles: laps, hard: laps * 12, key: true });
  return [
    strength(w, 'Mon', 'obstacle', 'Grip and pull'),
    ...(level ? [easyRun(w, 'Tue', grow(w, level === 2 ? 4 : 3, level === 2 ? 7 : 5), true)] : []),
    { ...quality(w, 'Wed', TUE.obstacle![level][n - 1]), key: level > 0 },
    ...(level === 2 ? [strength(w, 'Thu', 'obstacle')] : []),
    sim ? practice : circuit,
    longRun(w, 'Trail run', LONG.obstacle[level][n - 1]),
  ];
}

function road(w: W, type: 'marathon' | 'half'): Session[] {
  const { level, n } = w, long = longRun(w, 'Long run', LONG[type][level][n - 1]), hard = TUE[type]![level][n - 1], thu = THU[type]![level][n - 1], full = type === 'marathon';
  // The strength day never sits right before the long run or a fast one.
  if (level === 0) return full
    ? [easyRun(w, 'Tue', grow(w, 4, 7), true), strength(w, 'Wed', 'run'), quality(w, 'Thu', hard), long]
    : [easyRun(w, 'Tue', grow(w, 2, 4), true), quality(w, 'Thu', hard), strength(w, 'Fri', 'run'), long];
  if (level === 1) return [quality(w, 'Tue', hard), strength(w, 'Wed', 'run'), quality(w, 'Thu', thu), easyRun(w, 'Sat', full ? grow(w, 3, 5) : grow(w, 2, 4)), long];
  return [quality(w, 'Tue', hard), easyRun(w, 'Wed', full ? grow(w, 6, 9) : grow(w, 5, 7)), quality(w, 'Thu', thu), strength(w, 'Fri', 'run'), easyRun(w, 'Sat', full ? grow(w, 4, 6) : grow(w, 3, 5)), long];
}

function ultra(w: W): Session[] {
  const { level, n } = w, far = (w.short ? SHORT_ULTRA : LONG.ultra)[level][n - 1];
  const long = { ...longRun(w, 'Long trail run', far), day: 'Sat' }, next = Math.max(3, Math.round(far * [0.35, 0.42, 0.48][level]));
  return [
    easyRun(w, 'Tue', grow(w, [4, 5, 7][level], [6, 8, 10][level]), true), quality(w, 'Wed', TUE.ultra![level][n - 1]), strength(w, 'Thu', 'trail'),
    ...(level === 2 ? [easyRun(w, 'Fri', grow(w, 4, 6))] : []), long,
    make('Sun', 'Tired-legs run', mi(next), next * EASY[level] * 1.1, [
      { name: 'Run', text: `${mi(next)} slow, on easy ground. The first 2 will feel stiff.`, effort: 'easy' }, ...fuel(w, next * EASY[level] * 1.1),
      { name: 'After', text: 'Eat within the hour, then put your feet up.' },
    ], { miles: next }),
  ];
}

/** A race of 50 miles or less needs shorter long runs than a 100. */
export const isShort = (race: Race) => race.type === 'ultra' && /^(About )?5\d(K| miles)/.test(race.dist) && !/\b1\d\d/.test(race.dist);

const cache = new Map<string, Session[]>();
/** All sessions of week `n` of a plan, from 1 to the last week of the taper. */
export function sessionsIn(type: RaceType, level: Level, n: number, short = false): Session[] {
  const key = `${type}|${level}|${n}|${short}`, had = cache.get(key);
  if (had) return had;
  const { peak, taper, easy } = SHAPE[type], phase = phaseAt(type, n), rest = easy.includes(n);
  const w: W = { type, level, n, phase, short, easy: rest, p: Math.min(1, (n - 1) / (peak - 1)), cut: rest ? 0.75 : phase !== 'Taper' ? 1 : n < taper ? 0.75 : 0.55 };
  const all = type === 'hyrox' ? hyrox(w) : type === 'mid' || type === 'full' ? tri(w, type) : type === 'obstacle' ? obstacle(w) : type === 'ultra' ? ultra(w) : road(w, type);
  cache.set(key, all);
  return all;
}

/** What to be able to do before week `n`. For week 1 that is close to its longest sessions, and later it is what the last four weeks built up to. */
export function readyAt(type: RaceType, level: Level, n: number): string {
  const most = (list: number[], first: number) => (n < 2 ? first : Math.max(...list.slice(Math.max(0, n - 5), n - 1)));
  const run = LONG[type][level];
  if (type !== 'mid' && type !== 'full') return `run ${mi(most(run, before(run[0])))} without stopping`;
  const swims = SWIM[type][level], rides = RIDE[type][level];
  return `swim ${yards(most(swims, Math.round((swims[0] * 0.8) / 100) * 100))} with short rests, ride for ${time(most(rides, five(rides[0] * 0.8)))} and run for ${time(most(run, five(run[0] - 10)))}`;
}

/** To the nearest half km for short runs, and whole ones for long runs */
const km = (miles: number) => (miles < 6 ? Math.round(miles * 1.609344 * 2) / 2 : Math.round(miles * 1.609344));
/** A plan is written in miles and yards. For people who use km, runs are turned into km and pool sets into meters of the same count. */
export const inUnits = (text: string, units: Units) =>
  units === 'mi' ? text : text.replace(/(\d+) miles?\b/g, (_, n) => `${km(+n)} km`)
    .replace(/, (\d+ × )?(\d+) (near the end|at marathon pace|at tempo pace)/g, (_, reps, n, rest) => `, ${reps ?? ''}${km(+n)} ${rest}`)
    .replace(/yards/g, 'meters').replace('a mile past', '1.5 km past').replace('each mile', 'every km or two');

const RACE_FOOD: Record<RaceType, string> = {
  hyrox: 'Sip water before the start. Most people don’t need food on the way.',
  half: 'Take a gel at about 45 minutes, and another at 1 h 30 min if you’re still out there.',
  marathon: 'Take a gel every 30 minutes from the start, with water. That’s about 50 g of carbs an hour.',
  mid: 'Get most of your 60 to 90 g of carbs an hour on the bike, then gels on the run.',
  full: 'Get 60 to 90 g of carbs an hour on the bike, a bit less on the run. Start 10 minutes into the ride.',
  obstacle: 'Take a gel every 45 minutes if you’ll be out for more than an hour.',
  ultra: 'Eat every 20 to 30 minutes from the start, 60 g of carbs an hour or more if your stomach is used to it.',
};
/** The last two easy days and the race itself */
export function raceWeekOf(race: Race): Session[] {
  const { type } = race, wet = type === 'mid' || type === 'full';
  const early = wet
    ? make('Early', 'Swim', '1,000 yards: 4 × 50 quick', 25, [{ name: 'Warm up', text: '400 yards easy.' }, { name: 'Main set', text: '4 × 50 yards at race speed, with 30 seconds rest.' }, { name: 'Cool down', text: '400 yards easy. Get used to your race goggles.' }])
    : make('Early', 'Easy run', '30 min with 4 short pickups', 30, [{ name: 'Run', text: '20 minutes easy.', effort: 'easy' }, { name: 'Main set', text: '4 × 1 minute at race pace, with 1 minute easy after each.', effort: canRace(type) ? 'race' : 'steady' }, { name: 'Cool down', text: 'Walk for 5 minutes.' }], { miles: 3 });
  const mid = make('Mid', 'Shakeout', wet ? '20 min ride, then a 10 min jog' : type === 'hyrox' ? '15 min easy, then 10 wall balls' : '15 min easy', wet ? 30 : 15, [
    { name: wet ? 'Ride and run' : 'Run', text: wet ? '20 minutes on the bike to check the gears and brakes, then jog for 10.' : `15 minutes easy${type === 'hyrox' ? ', then 10 light wall balls and 2 short sled pushes if you have one' : ''}.`, effort: 'easy' },
    { name: 'Get ready', text: 'Lay out everything you’ll wear and carry, and pin your bib on.' }, { name: 'Eat', text: 'Have more bread, rice, pasta and potatoes than usual, and less fiber.' },
  ], { miles: wet ? 0 : 1 });
  const day = make('Race', 'Race day', race.name, 5, [
    { name: 'Before', text: 'Eat the breakfast you know, 2 to 3 hours before the start. Get there early.' },
    { name: 'The start', text: 'Hold back for the first quarter. It should feel too easy.', effort: 'race' },
    { name: 'On the way', text: RACE_FOOD[type] },
    { name: 'After', text: 'Keep walking, eat something, and take at least a week easy.' },
  ], { mins: 0, key: true });
  return [early, mid, day];
}
const canRace = (type: RaceType) => type !== 'obstacle' && type !== 'ultra';
