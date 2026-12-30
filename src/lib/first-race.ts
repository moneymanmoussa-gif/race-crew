import { daysTo } from './dates';
import { kmFrom } from './near';
import { planWeek } from './plan';
import { upcoming } from './select';
import type { Filter, Level, Race, State } from './types';

/** What someone may be training for, as they would say it */
export const DREAMS: [Filter, string, ios: string, web: string][] = [
  ['hyrox', 'Hybrid race', 'dumbbell.fill', 'fitness_center'],
  ['half', 'Half marathon', 'figure.run', 'directions_run'],
  ['marathon', 'Marathon', 'figure.run', 'directions_run'],
  ['tri', 'Triathlon', 'figure.open.water.swim', 'pool'],
  ['obstacle', 'Obstacle race', 'figure.climbing', 'landscape'],
  ['ultra', 'Ultra', 'mountain.2.fill', 'terrain'],
];

/** "Time for the full 12-week plan", or where someone would join it */
export function planFit(race: Race, level: Level, now?: Date) {
  const w = planWeek(race, level, now);
  return w.left === 1 ? 'It’s race week' : w.waiting || w.number === 1 ? `Time for the full ${w.length}-week plan` : `Join the ${w.length}-week plan at week ${w.number}`;
}

/** A few good first races: close to home, and with enough time left to get ready. Ones with most of the plan left come first. */
export function firstRaces(s: State, home: string, filter: Filter = 'all', now?: Date, most = 4): { race: Race; km: number | null }[] {
  return upcoming(s, filter, now)
    .filter((race) => !race.private && daysTo(race, now) >= 28)
    .map((race) => { const w = planWeek(race, s.level, now); return { race, km: kmFrom(home, race), late: !w.waiting && w.number > w.length / 2 }; })
    .sort((a, b) => Number(a.late) - Number(b.late) || (a.km ?? 1e5) - (b.km ?? 1e5) || a.race.start.localeCompare(b.race.start))
    .slice(0, most).map(({ race, km }) => ({ race, km }));
}
