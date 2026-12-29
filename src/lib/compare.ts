import { iso, monday, parse } from './dates';
import { best, clock } from './medals';
import { HALF, MARATHON, MILE } from './pace';
import { planWeek } from './plan';
import { findRace, levelOn, me } from './select';
import { TYPES, type Athlete, type ExtraKind, type Level, type Medal, type RaceType, type State, type Units } from './types';
import { distance, EXTRAS, kindOf, span, type Kind } from './workout';

/** How many full weeks to look back */
export const WEEKS = 8;
/** One thing someone did. `about` means they only ticked it off, so it counts as what the plan asked for. */
export type Piece = { week: string; title: string; kind: Kind; meters: number; secs: number; about: boolean };

const back = (n: number, now?: Date) => { const d = parse(monday(now)); d.setDate(d.getDate() - n * 7); return iso(d); };

function piece(s: State, week: string, log: { meters: number | null; secs: number | null } | null | undefined, at: { race?: string; level?: Level; session?: number }, kind?: ExtraKind | null): Piece {
  const race = findRace(s, at.race);
  const plan = race && planWeek(race, at.level ?? 0, parse(week)).sessions[at.session ?? -1];
  const title = plan?.title ?? (kind ? EXTRAS[kind] : 'Workout');
  return {
    week, title, kind: plan ? kindOf(title) : kind ?? 'gym',
    meters: log?.meters ?? Math.round((plan?.miles ?? 0) * MILE * 1000),
    secs: log?.secs ?? (plan?.mins ?? 0) * 60,
    about: !log?.meters && !log?.secs,
  };
}
export const theirPieces = (s: State, a: Athlete): Piece[] =>
  [...a.sessions.map((x) => piece(s, x.week, x, x, x.kind)), ...a.extras.map((x) => piece(s, x.week, x, {}, x.kind))].sort((x, y) => y.week.localeCompare(x.week));

/** What I did in the same eight weeks. This week does not count for either of us, because it is not over. */
export function myPieces(s: State, now?: Date): Piece[] {
  const from = back(WEEKS, now), to = monday(now), self = me(s), inside = (week: string) => week >= from && week < to;
  return [
    ...Object.entries(s.done).flatMap(([key, list]) => {
      const [race, week] = key.split('|');
      return inside(week) ? list.map((session) => piece(s, week, s.logs[`${key}|${session}`], { race, level: levelOn(self, race), session })) : [];
    }),
    ...s.extras.flatMap((x) => { const week = monday(parse(x.day)); return inside(week) ? [piece(s, week, x.log, {}, x.kind)] : []; }),
  ].sort((a, b) => b.week.localeCompare(a.week));
}

/** Weeks to average over: since the first one with anything in it, so someone new is not marked down. */
export function weeksOf(list: Piece[], now?: Date): number {
  if (!list.length) return 0;
  const first = list.reduce((a, p) => (p.week < a ? p.week : a), list[0].week);
  return Array.from({ length: WEEKS }, (_, i) => i + 1).find((n) => back(n, now) <= first) ?? WEEKS;
}

export type Line = { key: 'count' | 'time' | 'run' | 'long' | 'ride' | 'swim' | 'gym'; label: string; mine: number; theirs: number; say: (n: number) => string };
/** A usual week for each of us, side by side. Rides and swims go by time, because their distance is often not logged. */
export function lines(mine: Piece[], theirs: Piece[], units: Units, now?: Date): Line[] {
  const n = [weeksOf(mine, now), weeksOf(theirs, now)];
  const week = (of: (p: Piece) => number) => [mine, theirs].map((list, i) => (n[i] ? list.reduce((a, p) => a + of(p), 0) / n[i] : 0));
  const most = (of: (p: Piece) => number) => [mine, theirs].map((list) => Math.max(0, ...list.map(of)));
  const time = (kind: Kind) => (p: Piece) => (p.kind === kind ? p.secs : 0);
  const run = (p: Piece) => (p.kind === 'run' ? p.meters : 0);
  const times = (x: number) => String(Number(x.toFixed(1))), hours = (x: number) => (x >= 60 ? span(Math.round(x / 300) * 300 || 60) : 'None'), far = (x: number) => (x ? distance(x, 'run', units, x < 16000 ? 1 : 0) : 'None');
  const all: [Line['key'], string, number[], Line['say']][] = [
    ['count', 'Workouts a week', week(() => 1), times],
    ['time', 'Training time a week', week((p) => p.secs), hours],
    ['run', 'Running a week', week(run), far],
    ['long', 'Longest run', most(run), far],
    ['ride', 'Riding a week', week(time('ride')), hours],
    ['swim', 'Swimming a week', week(time('swim')), hours],
    ['gym', 'Strength and gym a week', week((p) => (p.kind === 'gym' ? 1 : 0)), times],
  ];
  return all.filter(([, , [a, b]]) => a > 0 || b > 0).map(([key, label, [a, b], say]) => ({ key, label, mine: a, theirs: b, say }));
}

/** What stands out, in a sentence. Empty when either of us has nothing to go by. */
export function standsOut(all: Line[], name: string, units: Units): string {
  const count = all.find((l) => l.key === 'count');
  if (!count?.mine || !count.theirs) return '';
  // The bigger the share they do on top of mine, the more it stands out. Under a sixth is about the same.
  const more = all.filter((l) => l.key !== 'count' && l.theirs > l.mine * 1.17).sort((a, b) => a.mine / a.theirs - b.mine / b.theirs)[0];
  if (!more) return `You train about as much as ${name}, or more.`;
  const gap = more.theirs - more.mine;
  if (more.key === 'long') return more.mine ? `The biggest difference: ${name}’s longest run was ${distance(gap, 'run', units, 0)} longer than yours.` : `The biggest difference: ${name} runs, and you haven’t logged a run yet.`;
  if (more.key === 'gym') return `The biggest difference: ${name} does more strength work than you.`;
  if (more.key === 'run') return `The biggest difference: ${name} runs ${distance(gap, 'run', units, 0)} more than you a week.`;
  const what = { time: 'trains', ride: 'rides', swim: 'swims' }[more.key as 'time' | 'ride' | 'swim'];
  return `The biggest difference: ${name} ${what} ${span(Math.max(300, Math.round(gap / 300) * 300))} more than you a week.`;
}

/** Their weeks, newest first, with what they did in each. Weeks with nothing are left out. */
export const byWeek = (list: Piece[]) =>
  [...new Set(list.map((p) => p.week))].sort().reverse().map((week) => ({ week, list: list.filter((p) => p.week === week) }));

/** How a kind of race reads in the middle of a sentence */
export const inWords = (type: RaceType) => (type === 'marathon' || type === 'half' ? TYPES[type].name.toLowerCase() : TYPES[type].name);
/** 254 → "4:14", 4214 → "1:10:14" */
export const gapText = (secs: number) => (secs < 3600 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : clock(secs));
const KM: Partial<Record<RaceType, number>> = { marathon: MARATHON, half: HALF };
/** "Ben is 28:14 faster. That’s 1:05 a mile." */
export function timeGap(type: RaceType, mine: number, theirs: number, name: string, units: Units): string {
  const gap = Math.abs(mine - theirs);
  if (!gap) return `You and ${name} have the same time.`;
  const each = KM[type] && Math.round(gap / (KM[type]! / (units === 'mi' ? MILE : 1)));
  return `${mine > theirs ? `${name} is` : 'You’re'} ${gapText(gap)} faster.${each ? ` That’s ${each < 60 ? `${each} sec` : gapText(each)} a ${units === 'mi' ? 'mile' : 'km'}.` : ''}`;
}

/** The time to measure others by: my goal when it beats my best, and otherwise my best. */
export function mark(s: State, type: RaceType): { secs: number; goal: boolean } | null {
  const mine = best(type, s.medals)?.secs;
  const aim = Object.entries(s.mine).flatMap(([id, m]) => (m.aim && m.stage > 0 && m.stage < 3 && findRace(s, id)?.type === type ? [m.aim] : [])).sort((a, b) => a - b)[0];
  if (aim && (!mine || aim < mine)) return { secs: aim, goal: true };
  return mine ? { secs: mine, goal: false } : null;
}

/** Kinds of race where they have a time, the ones I also have first. */
export const sharedTypes = (s: State, medals: Medal[]) => {
  const types = [...new Set(medals.filter((m) => m.secs).map((m) => m.type))];
  return types.sort((a, b) => Number(!!mark(s, b)) - Number(!!mark(s, a)));
};
