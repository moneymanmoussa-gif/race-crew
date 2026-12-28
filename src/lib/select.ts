import { isPast, monday } from './dates';
import { GEAR } from './gear';
import { planWeek } from './plan';
import { RACES } from './races';
import { TYPES, type Filter, type Person, type Race, type RaceType, type Stage, type State } from './types';

export const ME = 'me';
export const byDate = (a: Race, b: Race) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

export const allRaces = (s: State) => [...RACES, ...s.added];
export const findRace = (s: State, id?: string) => allRaces(s).find((r) => r.id === id);
/** Does a race pass the chips above the map? "Friends" means a friend has picked it. */
export const matches = (s: State, r: Race, filter: Filter) =>
  filter === 'all' || (filter === 'friends' ? s.people.some((p) => p.friend && p.races.some((x) => x.race === r.id)) : TYPES[r.type].filter === filter);
export const upcoming = (s: State, filter: Filter = 'all', now?: Date) =>
  allRaces(s)
    .filter((r) => !isPast(r, now) && matches(s, r, filter))
    .sort(byDate);

export const me = (s: State): Person => ({
  id: ME,
  name: s.name || 'You',
  home: s.home,
  races: Object.entries(s.mine).map(([race, m]) => ({ race, stage: m.stage, level: m.level })),
  done: {},
  friend: false,
  gear: s.picks,
  medals: s.medals.filter((m) => m.shown),
});
export const friendsOf = (s: State) => s.people.filter((p) => p.friend);
export const allPeople = (s: State) => [me(s), ...s.people];
export const findPerson = (s: State, id?: string) => allPeople(s).find((p) => p.id === id);
export const firstName = (p: Person) => (p.id === ME ? 'You' : p.name.split(' ')[0]);

export type Member = { person: Person; stage: Stage };
/** Everyone on a race: you, then your friends, then the most committed. */
export const crewOf = (s: State, race: string): Member[] =>
  allPeople(s)
    .flatMap((person) => person.races.filter((x) => x.race === race).map((x) => ({ person, stage: x.stage })))
    .sort((a, b) => Number(b.person.id === ME) - Number(a.person.id === ME) || Number(b.person.friend) - Number(a.person.friend) || b.stage - a.stage);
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
export const levelOn = (p: Person, race: string) => p.races.find((x) => x.race === race)?.level ?? 0;
export const doneThisWeek = (s: State, race: Race, now?: Date) => {
  const n = planWeek(race, levelOn(me(s), race.id), now).sessions.length;
  return (s.done[weekKey(race.id, now)] ?? []).filter((i) => i < n);
};
export const progress = (s: State, p: Person, race: Race, now?: Date): [number, number] => {
  const planned = planWeek(race, levelOn(p, race.id), now).sessions.length;
  const done = p.id === ME ? doneThisWeek(s, race, now) : (p.done[race.id] ?? []).filter((i) => i < planned);
  return [done.length, planned];
};
/** Everything someone has planned and done this week, over all the races they committed to. */
export const weekOf = (s: State, p: Person, now?: Date): [number, number] =>
  p.races.reduce<[number, number]>(([x, y], r) => {
    const race = r.stage > 0 && findRace(s, r.race);
    if (!race || isPast(race, now)) return [x, y];
    const [a, b] = progress(s, p, race, now);
    return [x + a, y + b];
  }, [0, 0]);
/** Friends and crewmates who did the same session this week, even if their plan has more sessions than mine. */
export const alsoDid = (s: State, race: Race, session: { day: string; title: string }, now?: Date) =>
  committed(s, race.id).map((m) => m.person).filter((p) => {
    if (p.id === ME) return false;
    const plan = planWeek(race, levelOn(p, race.id), now).sessions;
    return (p.done[race.id] ?? []).some((i) => plan[i]?.day === session.day && plan[i].title === session.title);
  });

export const gearFor = (s: State, race: Race) => [...GEAR[race.type].map((g) => g.name), ...(s.extraGear[race.id] ?? [])];
/** What people I can see use for one slot, most popular first. */
export const usedBy = (s: State, type: RaceType, slot: string): [string, Person[]][] => {
  const by = new Map<string, Person[]>();
  for (const p of [...friendsOf(s), ...s.people.filter((x) => !x.friend)]) {
    const item = p.gear[`${type}|${slot}`];
    if (item) by.set(item, [...(by.get(item) ?? []), p]);
  }
  return [...by].sort((a, b) => b[1].length - a[1].length);
};
export const gearKey = (race: string, item: string) => `${race}|${item}`;
