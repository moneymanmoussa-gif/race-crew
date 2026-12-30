import { daysTo } from './dates';
import { kmFrom } from './near';
import { planWeek } from './plan';
import { upcoming } from './select';
import { RACES } from './races';
import type { Level, Race, RaceType, State } from './types';

/**
 * What someone may be training for, and a real race of that kind most people have heard of. The brand names are what people know,
 * but they are trademarks, so they only appear as part of the name of a real event.
 */
export const DREAMS: [RaceType, string, like: Race][] = ([
  ['full', 'Full triathlon', 'tr-lak'],
  ['mid', 'Half triathlon', 'tr-oce'],
  ['marathon', 'Marathon', 'ma-bos'],
  ['half', 'Half marathon', 'ha-bro'],
  ['hyrox', 'Hybrid race', 'hx-chi'],
  ['obstacle', 'Obstacle race', 'ob-big'],
  ['ultra', 'Ultra', 'ul-lea'],
] as const).map(([type, label, like]) => [type, label, RACES.find((r) => r.id === like)!]);

/** "Time for the full 12-week plan", or where someone would join it */
export function planFit(race: Race, level: Level, now?: Date) {
  const w = planWeek(race, level, now);
  return w.left === 1 ? 'It’s race week' : w.waiting || w.number === 1 ? `Time for the full ${w.length}-week plan` : `Join the ${w.length}-week plan at week ${w.number}`;
}

/** A few good first races: close to home, and with enough time left to get ready. Ones with most of the plan left come first. */
export function firstRaces(s: State, home: string, kind: RaceType | 'all' = 'all', now?: Date, most = 4): { race: Race; km: number | null }[] {
  return upcoming(s, 'all', now)
    .filter((race) => (kind === 'all' || race.type === kind) && !race.private && daysTo(race, now) >= 28)
    .map((race) => { const w = planWeek(race, s.level, now); return { race, km: kmFrom(home, race), late: !w.waiting && w.number > w.length / 2 }; })
    .sort((a, b) => Number(a.late) - Number(b.late) || (a.km ?? 1e5) - (b.km ?? 1e5) || a.race.start.localeCompare(b.race.start))
    .slice(0, most).map(({ race, km }) => ({ race, km }));
}
