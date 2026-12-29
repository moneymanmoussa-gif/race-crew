import { format, iso, monday, parse } from './dates';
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

// For people who already train most days. Same rules as above: review before launch.
const ADVANCED: Record<RaceType, (v: Scale) => Row[]> = {
  hyrox: (v) => [
    ['Mon', 'Strength', 'Squat, row and press, 6 × 4'],
    ['Tue', 'Easy run', `${v(5, 8)} miles`],
    ['Wed', 'Race-pace runs', `${v(5, 10)} × 1 km with 60 s rest`],
    ['Fri', 'Stations', '5 rounds: 500 m row, 50 m sled push, 25 wall balls'],
    ['Sat', 'Compromised run', `${v(3, 6)} × (1 km run straight into 20 lunges)`],
    ['Sun', 'Easy run', `${v(7, 12)} miles, able to talk`],
  ],
  marathon: (v) => [
    ['Tue', 'Speed repeats', `${v(4, 8)} × 800 m with 2 minutes of jogging`],
    ['Wed', 'Easy run', `${v(6, 9)} miles`],
    ['Thu', 'Marathon-pace run', `${v(6, 12)} miles`],
    ['Fri', 'Strength', '35 minutes: hips, calves, core'],
    ['Sat', 'Easy run', `${v(4, 7)} miles`],
    ['Sun', 'Long run', `${v(12, 22)} miles, easy`],
  ],
  half: (v) => [
    ['Tue', 'Speed repeats', `${v(6, 12)} × 400 m with 90 s of jogging`],
    ['Wed', 'Easy run', `${v(5, 7)} miles`],
    ['Thu', 'Tempo run', `${v(5, 8)} miles`],
    ['Fri', 'Strength', '30 minutes: hips, calves, core'],
    ['Sat', 'Easy run', `${v(3, 5)} miles`],
    ['Sun', 'Long run', `${v(9, 15)} miles, easy`],
  ],
  full: (v) => [
    ['Mon', 'Swim', `${v(25, 48) * 100} yards`],
    ['Tue', 'Bike intervals', `${v(60, 100)} minutes`],
    ['Wed', 'Run', `${v(6, 12)} miles`],
    ['Thu', 'Swim and strength', `${v(22, 40) * 100} yards, then 30 minutes`],
    ['Fri', 'Ride then run', `${v(60, 90)} minutes riding, then ${v(2, 5)} miles`],
    ['Sat', 'Long ride', `${v(45, 115)} miles`],
    ['Sun', 'Long run', `${v(10, 20)} miles, easy`],
  ],
  mid: (v) => [
    ['Mon', 'Swim', `${v(18, 32) * 100} yards`],
    ['Tue', 'Bike intervals', `${v(50, 85)} minutes`],
    ['Wed', 'Swim and strength', `${v(12, 24) * 100} yards, then 25 minutes`],
    ['Thu', 'Speed repeats', `${v(4, 8)} × 800 m with 2 minutes of jogging`],
    ['Sat', 'Ride then run', `${v(30, 60)} miles riding, then ${v(2, 4)} miles`],
    ['Sun', 'Long run', `${v(8, 15)} miles, easy`],
  ],
  obstacle: (v) => [
    ['Mon', 'Grip and pull', 'Dead hangs, rows, pull-ups 6 × 6'],
    ['Tue', 'Easy run', `${v(4, 7)} miles`],
    ['Wed', 'Hill repeats', `${v(6, 12)} × 90 s uphill`],
    ['Fri', 'Carry circuit', '5 rounds: bucket carry, crawl, burpees'],
    ['Sat', 'Strength', 'Squat, step-up and press, 5 × 5'],
    ['Sun', 'Trail run', `${v(6, 15)} miles`],
  ],
  ultra: (v) => [
    ['Tue', 'Easy run', `${v(7, 10)} miles`],
    ['Wed', 'Hill repeats', `${v(6, 14)} × 3 minutes uphill`],
    ['Thu', 'Strength', '40 minutes: legs and core'],
    ['Fri', 'Easy run', `${v(4, 7)} miles`],
    ['Sat', 'Long trail run', `${v(16, 34)} miles, hike the climbs`],
    ['Sun', 'Tired-legs run', `${v(8, 16)} miles`],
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

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** The Monday of race week. For a race on a Monday or Tuesday that is the week before, so the last easy runs still fit. */
const raceWeek = (race: Race) => {
  const d = parse(race.start);
  return monday(d.getDay() === 1 || d.getDay() === 2 ? addDays(d, -3) : d);
};

/** The date of a session in the week that starts on `week`, a Monday. */
export function sessionDate(race: Race, week: string, session: Session): string {
  const start = parse(week);
  if (DAYS.includes(session.day)) return iso(addDays(start, DAYS.indexOf(session.day)));
  const day = addDays(parse(race.start), session.day === 'Race' ? 0 : session.day === 'Mid' ? -2 : -4);
  return iso(day < start ? start : day);
}

/** Every week of the plan, first to last, with the Monday it starts on. */
export function wholePlan(race: Race, level: Level): { monday: string; week: Week }[] {
  const last = parse(raceWeek(race)), length = TYPES[race.type].weeks;
  return Array.from({ length }, (_, i) => {
    const at = addDays(last, (i + 1 - length) * 7);
    return { monday: iso(at), week: planWeek(race, level, at) };
  });
}

/** This week's sessions for a race, worked back from race week. Weeks run Monday to Sunday, like check-ins. */
export function planWeek(race: Race, level: Level, now?: Date): Week {
  const length = TYPES[race.type].weeks;
  const last = raceWeek(race);
  const left = Math.max(1, Math.round((+parse(last) - +parse(monday(now))) / (7 * 864e5)) + 1);
  const taperWeeks = ['marathon', 'full', 'ultra'].includes(race.type) ? 3 : 2;
  const waiting = left > length;
  const taper = left <= taperWeeks && left > 1;
  const recovery = left < length && !taper && left % 4 === 0;
  const p = waiting ? 0 : Math.min(1, Math.max(0, (length - left) / (length - taperWeeks - 1)));
  const v: Scale = (a, b) => Math.max(1, Math.round((a + (b - a) * p) * (taper ? 0.6 : recovery ? 0.8 : 1)));

  const rows: Row[] =
    left === 1
      ? [
          ['Early', 'Easy run', '20 minutes with 4 short pickups'],
          ['Mid', 'Shakeout', '15 minutes easy, then lay out your gear'],
          ['Race', 'Race day', race.name],
        ]
      : level === 2
        ? ADVANCED[race.type](v)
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
  const starts = addDays(parse(last), (1 - length) * 7);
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
