import { daysTo, format, monday, parse } from './dates';
import { planWeek, wholePlan } from './plan';
import { levelOn, mainRace, me, training } from './select';
import type { Race, RaceType, State } from './types';

/** Easy weeks most people need after a race before training hard again. Sources are in docs/season-sources.md. */
const EASY: Record<RaceType, number> = { hyrox: 1, half: 1, obstacle: 1, mid: 2, marathon: 3, full: 4, ultra: 4 };
const BIG: RaceType[] = ['marathon', 'full', 'ultra'];
const KIND: Record<RaceType, string> = { hyrox: 'a hybrid race', half: 'a half marathon', obstacle: 'an obstacle race', mid: 'a half triathlon', marathon: 'a marathon', full: 'a full triathlon', ultra: 'an ultra' };

export type Stop = {
  race: Race; main: boolean;
  /** Where its plan is */
  plan: string;
  /** Days from now that the plan covers, for the bar */
  from: number; to: number;
  /** "6 weeks later", and a warning when that is short */
  gap: string; tight: string;
};

const DAY = 864e5;
export const weeksApart = (a: Race, b: Race) => Math.round((+parse(b.start) - +parse(a.end || a.start)) / (7 * DAY));

/** Is there enough time to recover between two races? Empty when there is. */
export function tooClose(a: Race, b: Race) {
  const n = weeksApart(a, b), easy = EASY[a.type];
  if (n <= easy) return `Most people need ${easy === 1 ? 'an easy week' : `about ${easy} easy weeks`} after ${KIND[a.type]}. Do one of these two just for fun.`;
  if (BIG.includes(a.type) && BIG.includes(b.type) && n < 16) return 'Many coaches suggest about 4 months between two races this long. Pick the one that matters most.';
  return '';
}

/** Every race I am training for, soonest first. */
export function seasonOf(s: State, now?: Date): Stop[] {
  const self = me(s), all = training(s, self, now), main = mainRace(s, self, now);
  return all.map((race, i) => {
    const level = levelOn(self, race.id), week = planWeek(race, level, now), starts = parse(wholePlan(race, level)[0].monday);
    const before = all[i - 1], n = before && weeksApart(before, race), is = race.id === main?.id;
    return {
      race, main: is,
      plan: week.waiting ? `Plan starts ${format(starts, { month: 'long', day: 'numeric' })}` : week.left === 1 ? 'Race week' : is ? `Week ${week.number} of ${week.length}` : `Waits while you train for ${main!.label}`,
      from: Math.max(0, Math.round((+starts - +parse(monday(now))) / DAY)), to: Math.max(1, daysTo(race, now)),
      gap: before ? (n < 1 ? 'The same week' : n === 1 ? '1 week later' : `${n} weeks later`) : '',
      tight: before ? tooClose(before, race) : '',
    };
  });
}

/** The first of each month up to the last race, thinned out so the names fit. */
export function monthMarks(days: number, now = new Date(), most = 6): { at: number; name: string }[] {
  const out: { at: number; name: string }[] = [];
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (; ; d.setMonth(d.getMonth() + 1)) {
    const at = Math.round((+d - +today) / DAY);
    if (at > days) break;
    out.push({ at, name: format(d, { month: 'short' }) });
  }
  const step = Math.ceil(out.length / most);
  return out.filter((_, i) => i % step === 0);
}
