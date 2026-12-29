import { format, iso, monday, parse } from './dates';
import { best, clock } from './medals';
import { me, workouts, type Done } from './select';
import { distance, kindOf, span } from './workout';
import type { Medal, RaceType, State, Units } from './types';

/** What the chart can show */
export type Look = 'count' | 'time' | 'run' | 'ride' | 'swim';
const NAMES: [Look, string][] = [['count', 'Workouts'], ['time', 'Time'], ['run', 'Running'], ['ride', 'Riding'], ['swim', 'Swimming']];
export type Week = { week: string; list: Done[] };

/** The last `n` weeks with what I did in them, oldest first. Empty weeks are kept. */
export function weeksBack(s: State, n = 12, now?: Date): Week[] {
  const all = workouts(s, me(s));
  return Array.from({ length: n }, (_, i) => {
    const d = parse(monday(now));
    d.setDate(d.getDate() - (n - 1 - i) * 7);
    const week = iso(d);
    return { week, list: all.filter((w) => w.week === week) };
  });
}

/** Workouts, seconds or meters */
export function sum(look: Look, list: Done[]) {
  if (look === 'count') return list.length;
  return list.reduce((n, w) => n + (look === 'time' ? w.log?.secs ?? 0 : kindOf(w.title) === look ? w.log?.meters ?? 0 : 0), 0);
}
/** Only what there is something to show for */
export const looks = (weeks: Week[]) => NAMES.filter(([k]) => k === 'count' || weeks.some((w) => sum(k, w.list) > 0));

export const say = (look: Look, n: number, units: Units) =>
  look === 'count' ? `${n} ${n === 1 ? 'workout' : 'workouts'}` : !n ? 'Nothing logged' : look === 'time' ? span(n) : distance(n, look, units, 1);

/** Height of the chart in its own unit, and the lines to draw: nothing, half and full. */
export function scale(look: Look, most: number, units: Units): { top: number; marks: { at: number; label: string }[] } {
  const one = look === 'count' ? 1 : look === 'time' ? 3600 : look === 'swim' ? (units === 'mi' ? 0.9144 : 1) : units === 'mi' ? 1609.344 : 1000;
  const steps = [...(look === 'count' || look === 'swim' ? [] : [0.5]), 1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000, 1500, 2000, 2500, 5000, 10000, 20000];
  const step = steps.find((x) => x * 2 * one >= most) ?? most / one / 2;
  const unit = look === 'time' ? ' h' : look === 'count' ? '' : look === 'swim' ? (units === 'mi' ? ' yd' : ' m') : units === 'mi' ? ' mi' : ' km';
  return { top: step * 2 * one, marks: [0, 1, 2].map((i) => ({ at: i / 2, label: i ? `${(step * i).toLocaleString('en-US')}${unit}` : '0' })) };
}

/** The last four full weeks against the four before. Empty until there is something to compare. */
export function trend(look: Look, weeks: Week[], units: Units) {
  const full = weeks.slice(0, -1), of = (list: Week[]) => list.reduce((n, w) => n + sum(look, w.list), 0);
  const now = of(full.slice(-4)), before = of(full.slice(-8, -4));
  if (!now || !before) return '';
  const gap = Math.abs(now - before);
  // A few minutes or yards either way is the same.
  const same = gap < (look === 'count' ? 1 : before * 0.03);
  return `${say(look, now, units)} in the last 4 full weeks, ${same ? 'about the same as' : `${look === 'count' ? gap : say(look, gap, units)} ${now > before ? 'more' : 'less'} than`} the 4 before.`
    .replace(/^(\d+ workouts? .*, \d+) less than/, '$1 fewer than');
}

/** My best time for each kind of race, and how far I have come since the first. */
export function bests(medals: Medal[]): { type: RaceType; medal: Medal; line: string }[] {
  return [...new Set(medals.map((m) => m.type))].flatMap((type) => {
    const medal = best(type, medals);
    if (!medal) return [];
    const [first] = medals.filter((m) => m.type === type && m.secs).sort((a, b) => a.date.localeCompare(b.date));
    const gained = first.secs! - medal.secs!;
    return [{ type, medal, line: gained > 0 ? `${clock(gained).replace(/^0:0?/, '')} faster than your first, in ${format(parse(first.date), { month: 'short', year: 'numeric' })}` : '' }];
  });
}
