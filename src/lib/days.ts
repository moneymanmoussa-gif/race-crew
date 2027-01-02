import { format, iso, midnight, monday, parse } from './dates';
import { DAYS, planWeek, SAME, sessionDate, type Session } from './plan';
import type { Race, State } from './types';

// Which day I do each session on. A plan has one session a day, so where they go is seven digits, Monday first:
// '0123465' swaps Saturday and Sunday. Days without a session have a place too, so a change of level keeps everyone apart.
// Race week stays as it is.

type Moves = State['days'][string];
export const isDays = (x: unknown): x is string => typeof x === 'string' && /^[0-6]{7}$/.test(x);

/** What holds every week, as of the week that starts on `week` */
export function patternOn(s: State, race: string, week: string): string {
  const from = s.days[race]?.from ?? {};
  const at = Object.keys(from).filter((k) => k <= week).sort().pop();
  return at ? from[at] : SAME;
}
export const daysOn = (s: State, race: string, week: string) => s.days[race]?.week[week] ?? patternOn(s, race, week);

/** When I do a session of my own plan */
export const dateOf = (s: State, race: Race, week: string, q: Session) => sessionDate(race, week, q, daysOn(s, race.id, week));
/** "Sat", or the plan's own word in race week */
const nameIn = (days: string, q: Session) => { const slot = DAYS.indexOf(q.day); return slot < 0 ? q.day : DAYS[Number(days[slot])]; };

export type Placed = { q: Session; i: number; date: string; day: string };
const placed = (s: State, race: Race, week: string, days: string): Placed[] =>
  planWeek(race, s.mine[race.id]?.level ?? 0, parse(week)).sessions
    .map((q, i) => ({ q, i, date: sessionDate(race, week, q, days), day: nameIn(days, q) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
/** A week of my plan in the order I do it. `i` is still the number the session is ticked off by. */
export const myWeek = (s: State, race: Race, week: string) => placed(s, race, week, daysOn(s, race.id, week));
/** The same, without what I moved for one week only */
export const usualWeek = (s: State, race: Race, week: string) => placed(s, race, week, patternOn(s, race.id, week));

/** Can sessions of this week be moved? Not once it is over, and not in race week. */
export const canMove = (race: Race, week: string, q: Session, now?: Date) => DAYS.includes(q.day) && week >= monday(now) && week <= race.start;

/** The hard sessions of a week and its longest one. Two in a row leave no time to recover. */
const tough = (all: Session[]) => { const most = Math.max(...all.map((q) => q.mins)); return all.filter((q) => q.hard >= 10 || q.mins === most); };
/** Pairs of tough sessions on the same day or on neighboring days. Sunday counts as the day before Monday. */
function pairs(all: Session[], days: string): Map<string, [Session, Session]> {
  const list = tough(all).map((q) => ({ q, on: Number(days[DAYS.indexOf(q.day)]) })), out = new Map<string, [Session, Session]>();
  for (const a of list) for (const b of list) {
    const gap = (b.on - a.on + 7) % 7;
    if (a !== b && (gap === 1 || (gap === 0 && list.indexOf(a) < list.indexOf(b)))) out.set([a.q.day, b.q.day].sort().join(), [a.q, b.q]);
  }
  return out;
}

/** Where everything goes when the session the plan has on `slot` moves to day `to`. Whatever is there swaps with it, unless both stay. */
function shift(all: Session[], days: string, slot: number, to: number, both: boolean): string {
  const from = days[slot], busy = (x: number) => all.some((q) => q.day === DAYS[x]);
  return [...days].map((on, x) => (x === slot ? String(to) : on === String(to) && !(both && busy(x)) ? from : on)).join('');
}

export type Spot = {
  to: number; date: string; name: string; here: boolean;
  /** What is on that day already */
  there: Placed[];
  /** May that swap with this one? If not, the day can only hold both. */
  swap: boolean;
  /** Two tough sessions this would put next to each other */
  tight: string;
};
/** The days a session can move to, for one week or for every week. An open one can’t go back in time, and a done one can’t go ahead. */
export function spots(s: State, race: Race, week: string, i: number, every: boolean, now = new Date()): Spot[] {
  const all = planWeek(race, s.mine[race.id].level, parse(week)).sessions, q = all[i], slot = DAYS.indexOf(q.day);
  const days = every ? patternOn(s, race.id, week) : daysOn(s, race.id, week), list = placed(s, race, week, days);
  const done = every ? [] : s.done[`${race.id}|${week}`] ?? [], today = iso(midnight(now)), was = pairs(all, days);
  return DAYS.flatMap((_, to): Spot[] => {
    const at = parse(week);
    at.setDate(at.getDate() + to);
    const date = iso(at), here = days[slot] === String(to);
    if (!every && !here && (done.includes(i) ? date > today : date < today)) return [];
    const there = list.filter((x) => x.date === date && x.i !== i);
    const swap = every || (!done.includes(i) && !there.some((x) => done.includes(x.i)) && list.find((x) => x.i === i)!.date >= today);
    const next = here ? undefined : [...pairs(all, shift(all, days, slot, to, !swap))].find(([k]) => !was.has(k))?.[1];
    return [{ to, date, here, there, swap, name: format(at, { weekday: 'long' }), tight: next && !done.includes(i) ? `${next[0].title} and ${next[1].title} would be back to back.` : '' }];
  });
}

/** Would this week keep up with a change for every week? Not when something in it is done or its day is over. */
function fits(s: State, race: Race, week: string, before: string, after: string, now: Date) {
  const done = s.done[`${race.id}|${week}`] ?? [], today = iso(midnight(now));
  return planWeek(race, s.mine[race.id].level, parse(week)).sessions.every((q, i) => {
    const a = sessionDate(race, week, q, before), b = sessionDate(race, week, q, after);
    return a === b || (!done.includes(i) && a >= today && b >= today);
  });
}
const nextWeek = (week: string) => { const at = parse(week); at.setDate(at.getDate() + 7); return iso(at); };

/** Set what holds from `week` on, or from the week after when this one is too far along. */
function setPattern(s: State, race: Race, week: string, after: string, now: Date): { days: State['days']; from: string } {
  const had: Moves = s.days[race.id] ?? { week: {}, from: {} };
  const start = fits(s, race, week, daysOn(s, race.id, week), after, now) ? week : nextWeek(week);
  const from = Object.fromEntries(Object.entries(had.from).filter(([k]) => k < start));
  const { [start]: _, ...once } = had.week;
  // This week keeps the days it had, also where they came from the old pattern.
  return { from: start, days: { ...s.days, [race.id]: { week: once, from: { ...from, [start]: after } } } };
}

/** Move a session. `from` is the Monday it holds from. */
export function moveSession(s: State, race: Race, week: string, i: number, to: number, how: { both: boolean; every: boolean }, now = new Date()): { days: State['days']; from: string } {
  const all = planWeek(race, s.mine[race.id].level, parse(week)).sessions, slot = DAYS.indexOf(all[i].day), usual = patternOn(s, race.id, week);
  if (how.every) return setPattern(s, race, week, shift(all, usual, slot, to, how.both), now);
  const had: Moves = s.days[race.id] ?? { week: {}, from: {} }, { [week]: _, ...others } = had.week;
  const after = shift(all, daysOn(s, race.id, week), slot, to, how.both);
  return { from: week, days: { ...s.days, [race.id]: { ...had, week: after === usual ? others : { ...others, [week]: after } } } };
}
/** Back to the days the plan came with */
export const resetDays = (s: State, race: Race, now = new Date()) => setPattern(s, race, monday(now), SAME, now);
