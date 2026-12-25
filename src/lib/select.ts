import { isPast, monday } from './dates';
import { GEAR } from './gear';
import { planWeek } from './plan';
import { RACES } from './races';
import { TYPES, type Filter, type Person, type Race, type Stage, type State } from './types';

export const ME = 'me';
export const byDate = (a: Race, b: Race) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

export const allRaces = (s: State) => [...RACES, ...s.added];
export const findRace = (s: State, id?: string) => allRaces(s).find((r) => r.id === id);
export const upcoming = (s: State, filter: Filter = 'all', now?: Date) =>
  allRaces(s)
    .filter((r) => !isPast(r, now) && (filter === 'all' || TYPES[r.type].filter === filter))
    .sort(byDate);

export const me = (s: State): Person => ({
  id: ME,
  name: s.name || 'You',
  home: s.home,
  races: Object.entries(s.mine).map(([race, m]) => ({ race, stage: m.stage })),
  level: s.level,
  done: {},
});
export const allPeople = (s: State) => [me(s), ...s.people];
export const findPerson = (s: State, id?: string) => allPeople(s).find((p) => p.id === id);
export const firstName = (p: Person) => (p.id === ME ? 'You' : p.name.split(' ')[0]);

export type Member = { person: Person; stage: Stage };
/** Everyone on a race, you first, then the most committed. */
export const crewOf = (s: State, race: string): Member[] =>
  allPeople(s)
    .flatMap((person) => person.races.filter((x) => x.race === race).map((x) => ({ person, stage: x.stage })))
    .sort((a, b) => Number(b.person.id === ME) - Number(a.person.id === ME) || b.stage - a.stage);
export const committed = (s: State, race: string) => crewOf(s, race).filter((m) => m.stage > 0);

/** How many have committed, including people whose names I cannot see. */
export const headcount = (s: State, race: string) => Math.max(s.counts[race] ?? 0, committed(s, race).length);

export const nameList = (m: Member[]) => {
  const n = m.map((x) => firstName(x.person));
  return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : n.join(', ');
};

export const myRaces = (s: State) =>
  Object.keys(s.mine)
    .map((id) => findRace(s, id))
    .filter((r): r is Race => !!r)
    .sort(byDate);
export const myCommitted = (s: State) => myRaces(s).filter((r) => s.mine[r.id].stage > 0);
export const nextRace = (s: State, now?: Date) => myCommitted(s).find((r) => !isPast(r, now));

export const weekKey = (race: string, now?: Date) => `${race}|${monday(now)}`;
export const doneThisWeek = (s: State, race: Race, now?: Date) => {
  const n = planWeek(race, s.level, now).sessions.length;
  return (s.done[weekKey(race.id, now)] ?? []).filter((i) => i < n);
};
export const progress = (s: State, p: Person, race: Race, now?: Date): [number, number] => {
  if (p.id === ME) return [doneThisWeek(s, race, now).length, planWeek(race, s.level, now).sessions.length];
  const planned = planWeek(race, p.level, now).sessions.length;
  return [Math.min(p.done[race.id] ?? 0, planned), planned];
};

export const gearFor = (s: State, race: Race) => [...GEAR[race.type], ...(s.extraGear[race.id] ?? [])];
export const gearKey = (race: string, item: string) => `${race}|${item}`;
