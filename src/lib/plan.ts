import { daysTo, format, parse } from './dates';
import { TYPES, type Level, type Race, type RaceType } from './types';

export type Session = { day: string; title: string; detail: string };
export type Week = {
  length: number;
  /** Weeks left, counting race week as 1 */
  left: number;
  /** Which week of the plan this is, from 1 */
  number: number;
  waiting: boolean;
  phase: string;
  note: string;
  sessions: Session[];
};

type Scale = (from: number, to: number) => number;
type Row = [string, string, string];

// Example plans. A qualified coach should review them before launch.
const PLANS: Record<RaceType, (v: Scale, x: boolean) => Row[]> = {
  hyrox: (v, x) => [
    ['Mon', 'Strength', `Squat, row and press, ${x ? '5 × 5' : '3 × 8'}`],
    ['Wed', 'Race-pace runs', `${v(3, x ? 8 : 6)} × 1 km with 90 s rest`],
    ['Fri', 'Stations', `${x ? 4 : 3} rounds: 500 m row, 25 m sled push, 15 wall balls`],
    ...(x ? ([['Sat', 'Compromised run', '3 × (1 km run straight into 20 lunges)']] as Row[]) : []),
    ['Sun', 'Easy run', `${v(x ? 5 : 3, x ? 9 : 6)} miles, able to talk`],
  ],
  marathon: (v, x) => [
    ['Tue', 'Easy run', `${v(x ? 5 : 3, x ? 8 : 5)} miles`],
    ['Wed', 'Strength', '30 minutes: hips, calves, core'],
    ['Thu', x ? 'Marathon-pace run' : 'Steady run', `${v(x ? 5 : 3, x ? 10 : 7)} miles`],
    ...(x ? ([['Fri', 'Easy run', `${v(3, 6)} miles`]] as Row[]) : []),
    ['Sun', 'Long run', `${v(x ? 10 : 7, 20)} miles, easy`],
  ],
  half: (v, x) => [
    ['Tue', 'Easy run', `${v(x ? 4 : 2, x ? 6 : 4)} miles`],
    ['Thu', x ? 'Tempo run' : 'Steady run', `${v(x ? 4 : 2, x ? 7 : 5)} miles`],
    ['Fri', 'Strength', '25 minutes: hips, calves, core'],
    ['Sun', 'Long run', `${v(x ? 7 : 4, x ? 13 : 11)} miles, easy`],
  ],
  full: (v, x) => [
    ['Mon', 'Swim', `${v(x ? 20 : 12, x ? 42 : 36) * 100} yards`],
    ['Tue', 'Bike intervals', `${v(45, x ? 90 : 75)} minutes`],
    ['Wed', 'Run', `${v(x ? 5 : 3, x ? 10 : 8)} miles`],
    ['Thu', 'Swim and strength', `${v(x ? 18 : 10, x ? 35 : 28) * 100} yards, then 25 minutes`],
    ['Sat', 'Long ride', `${v(x ? 35 : 22, x ? 110 : 95)} miles`],
    ['Sun', 'Long run', `${v(x ? 8 : 5, x ? 20 : 18)} miles, easy`],
  ],
  mid: (v, x) => [
    ['Mon', 'Swim', `${v(x ? 15 : 8, x ? 28 : 22) * 100} yards`],
    ['Tue', 'Bike intervals', `${v(40, x ? 75 : 60)} minutes`],
    ['Thu', 'Run', `${v(x ? 4 : 3, x ? 8 : 6)} miles`],
    ['Sat', 'Long ride', `${v(x ? 25 : 15, x ? 60 : 50)} miles`],
    ['Sun', 'Long run', `${v(x ? 6 : 4, x ? 13 : 11)} miles, easy`],
  ],
  obstacle: (v, x) => [
    ['Mon', 'Grip and pull', `Dead hangs, rows, ${x ? 'pull-ups 5 × 5' : 'band pull-ups 4 × 6'}`],
    ['Wed', 'Hill repeats', `${v(4, x ? 10 : 7)} × 90 s uphill`],
    ['Fri', 'Carry circuit', `${x ? 4 : 3} rounds: bucket carry, crawl, burpees`],
    ['Sun', 'Trail run', `${v(x ? 5 : 3, x ? 12 : 8)} miles`],
  ],
  ultra: (v, x) => [
    ['Tue', 'Easy run', `${v(x ? 6 : 4, x ? 9 : 7)} miles`],
    ['Wed', 'Hill repeats', `${v(5, x ? 12 : 9)} × 3 minutes uphill`],
    ['Thu', 'Strength', '35 minutes: legs and core'],
    ['Sat', 'Long trail run', `${v(x ? 14 : 10, x ? 31 : 26)} miles, hike the climbs`],
    ['Sun', 'Tired-legs run', `${v(x ? 6 : 4, x ? 14 : 10)} miles`],
  ],
};

const NOTES: Record<string, string> = {
  Base: 'Base: build the habit, keep it easy.',
  'Recovery week': 'Recovery week: less volume so the work sinks in.',
  Build: 'Build: longer and closer to race effort.',
  Peak: 'Peak: the biggest weeks. Sleep more.',
  Taper: 'Taper: do less, arrive fresh.',
  'Race week': 'Trust the work. Stay off your feet.',
};

/** This week's sessions for a race, worked back from race day. */
export function planWeek(race: Race, level: Level, now?: Date): Week {
  const length = TYPES[race.type].weeks;
  const left = Math.max(1, Math.ceil((daysTo(race, now) + 1) / 7));
  const taperWeeks = ['marathon', 'full', 'ultra'].includes(race.type) ? 3 : 2;
  const waiting = left > length;
  const taper = left <= taperWeeks && left > 1;
  const recovery = !waiting && !taper && left % 4 === 0;
  const p = waiting ? 0 : Math.min(1, Math.max(0, (length - left) / (length - taperWeeks - 1)));
  const v: Scale = (a, b) => Math.max(1, Math.round((a + (b - a) * p) * (taper ? 0.6 : recovery ? 0.8 : 1)));

  const rows: Row[] =
    left === 1
      ? [
          ['Early', 'Easy run', '20 minutes with 4 short pickups'],
          ['Mid', 'Shakeout', '15 minutes easy, then lay out your gear'],
          ['Race', 'Race day', race.name],
        ]
      : PLANS[race.type](v, level === 1);

  const phase = waiting
    ? 'Base'
    : left === 1
      ? 'Race week'
      : taper
        ? 'Taper'
        : recovery
          ? 'Recovery week'
          : p < 0.35
            ? 'Base'
            : p < 0.75
              ? 'Build'
              : 'Peak';
  const starts = parse(race.start);
  starts.setDate(starts.getDate() - length * 7 + 1);
  return {
    length,
    left,
    number: length - left + 1,
    waiting,
    phase,
    note: waiting
      ? `Your ${length}-week plan starts ${format(starts, { weekday: 'long', month: 'long', day: 'numeric' })}. Hold this easy base until then.`
      : NOTES[phase],
    sessions: rows.map(([day, title, detail]) => ({ day, title, detail })),
  };
}
