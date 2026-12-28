import { format, iso, monday, parse } from './dates';
import { listNames, me, ME, workouts } from './select';
import type { Challenge, Measure, State, Units } from './types';
import { distance, kindOf, span } from './workout';

export const MEASURES: Record<Measure, { name: (u: Units) => string; how: string }> = {
  sessions: { name: () => 'Most workouts', how: 'Every session you tick off counts, and so does every extra workout.' },
  miles: { name: (u) => (u === 'mi' ? 'Most miles run' : 'Most km run'), how: 'Only runs count. Add the distance when you log one.' },
  time: { name: () => 'Most time training', how: 'Every workout counts. Add the time when you log one.' },
};
export const LENGTHS = [['1', '1 week'], ['2', '2 weeks'], ['4', '4 weeks']] as const;

const plus = (day: string, n: number) => { const d = parse(day); d.setDate(d.getDate() + n); return iso(d); };
export const nextMonday = (now?: Date) => plus(monday(now), 7);
/** The Monday after the last day */
export const endOf = (c: Challenge) => plus(c.starts, c.weeks * 7);
export const isOver = (c: Challenge, now = new Date()) => c.done || iso(now) >= endOf(c);

export function scoreText(measure: Measure, score: number, units: Units) {
  if (measure === 'sessions') return `${score} ${score === 1 ? 'workout' : 'workouts'}`;
  if (measure === 'time') return score ? span(score) : '0 min';
  return distance(score, 'run', units, 1);
}

/** My total, worked out here so it moves as soon as I log something. Mirrors app.score on the server. */
export function myScore(s: State, c: Challenge) {
  const end = endOf(c), inside = (day: string) => day >= c.starts && day < end;
  // Ticks are counted as they are, since a plan can change after a session is done.
  if (c.measure === 'sessions') return Object.entries(s.done).reduce((n, [key, ticks]) => n + (inside(key.split('|')[1]) ? ticks.length : 0), s.extras.filter((x) => inside(x.day)).length);
  return workouts(s, me(s)).filter((w) => (w.extra ? inside(w.day) : inside(w.week))).reduce((n, w) => n + ((c.measure === 'time' ? w.log?.secs : kindOf(w.title) === 'run' && w.log?.meters) || 0), 0);
}

export type Place = { id: string; name: string; score: number; won: boolean; place: number };
/** Everyone in it, best first. People with the same score share a place. */
export function standings(s: State, c: Challenge): Place[] {
  const list = c.board.map((b) => ({ ...b, score: b.id === ME && !c.done ? myScore(s, c) : b.score }))
    .sort((a, b) => b.score - a.score || Number(b.id === ME) - Number(a.id === ME) || a.name.localeCompare(b.name));
  return list.map((b) => ({ ...b, place: list.findIndex((x) => x.score === b.score) + 1 }));
}

const first = (p: { id: string; name: string }) => (p.id === ME ? 'You' : p.name.split(' ')[0]);
/** "5 days left", "Maya won" */
export function status(c: Challenge, now = new Date()): string {
  const today = iso(now);
  if (c.done) {
    const won = c.board.filter((b) => b.won).sort((a, b) => Number(b.id === ME) - Number(a.id === ME)).map(first);
    return won.length > 1 ? `${listNames(won)} tied for first` : won.length ? `${won[0]} won` : 'Finished';
  }
  if (today < c.starts) return c.starts === plus(today, 1) ? 'Starts tomorrow' : `Starts ${format(parse(c.starts), { weekday: 'long' })}`;
  const left = Math.round((+parse(endOf(c)) - +parse(today)) / 864e5);
  return left <= 0 ? 'Adding up the last workouts' : left === 1 ? 'Last day' : `${left} days left`;
}

/** Challenges to show: the ones I am in, with those still going first. */
export const myChallenges = (s: State, now?: Date) => s.challenges.filter((c) => c.state === 1).sort((a, b) => Number(isOver(a, now)) - Number(isOver(b, now)));
export const invites = (s: State, now?: Date) => s.challenges.filter((c) => c.state === 0 && !isOver(c, now) && s.people.some((p) => p.friend && p.id === c.from));
export const winsLine = (n: number) => (n ? `${n} challenge ${n === 1 ? 'win' : 'wins'}` : '');
