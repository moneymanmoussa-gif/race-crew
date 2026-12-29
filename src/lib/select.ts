import { daysTo, format, iso, isPast, monday, parse } from './dates';
import { BARE, CITY_NAMES } from './cities';
import { courseOf } from './facts';
import { GEAR } from './gear';
import { planWeek, sessionDate } from './plan';
import { RACES } from './races';
import { EXTRAS } from './workout';
import { TYPES, type Extra, type Filter, type Person, type Race, type RaceType, type Stage, type State, type Workout } from './types';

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

const STATES = Object.fromEntries(
  'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York NYC,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,ON Ontario Canada,QC Quebec Canada,BC British Columbia Canada,AB Alberta Canada'
    .split(',').map((x) => [x.slice(0, 2), x.slice(3)]),
);
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[\s,/·-]+/).filter(Boolean);
/** Does every word typed start a word in this text? "texas mar" finds a Texas marathon and a Texas race in March. */
export const wordMatch = (q: string, text: string) => { const all = words(text); return words(q).every((w) => all.some((x) => x.startsWith(w))); };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const searchRaces = (s: State, q: string, filter: Filter = 'all', now?: Date) =>
  upcoming(s, filter, now).filter((r) =>
    wordMatch(q, `${r.name} ${r.label} ${r.city} ${STATES[r.city.slice(-2)] ?? ''} ${TYPES[r.type].name} ${MONTHS[+r.start.slice(5, 7) - 1]} ${courseOf(r) ?? ''}`));
/** Home cities by name, state or country, the biggest first. */
export const findCities = (q: string, most = 8) => {
  const start = words(q)[0] ?? '';
  return CITY_NAMES.filter((n) => wordMatch(q, `${n} ${BARE[n] ?? ''} ${STATES[(BARE[n] ?? n).slice(-2)] ?? ''}`))
    .sort((a, b) => Number(words(b)[0].startsWith(start)) - Number(words(a)[0].startsWith(start))).slice(0, most);
};

export const me = (s: State): Person => ({
  id: ME,
  name: s.name || 'You',
  home: s.home,
  races: Object.entries(s.mine).map(([race, m]) => ({ race, stage: m.stage, level: m.level, goal: m.goal })),
  done: {},
  friend: false,
  gear: s.picks,
  medals: s.medals.filter((m) => m.shown),
  history: {},
  rests: s.rests,
  logs: s.logs,
  extras: s.extras,
  wins: s.wins,
  nudges: false,
});
export const friendsOf = (s: State) => s.people.filter((p) => p.friend);
/** Who goes on the map: me and my friends, nobody else. */
export const mapPeople = (s: State) => [me(s), ...friendsOf(s)];
/** Everyone I can look at: friends with all their races, and crewmates with the races we share. */
export const allPeople = (s: State): Person[] => [
  me(s),
  ...s.people.flatMap((p) => {
    if (p.friend) return [p];
    const races = p.races.filter((x) => s.mine[x.race]);
    return races.length ? [{ ...p, races }] : [];
  }),
];
export const findPerson = (s: State, id?: string) => allPeople(s).find((p) => p.id === id);
/** "Maya", "Maya and Theo", "Maya, Theo and 2 more" */
export const listNames = (n: string[]) =>
  n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : (n[0] ?? '');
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

/** `total` counts people whose names I do not have. */
export const nameList = (m: Member[], total = m.length) => {
  const n = m.map((x) => firstName(x.person));
  if (!n.length) return total ? `${total} ${total === 1 ? 'person' : 'people'}` : '';
  return total > 3 || total > n.length ? `${n.slice(0, 2).join(', ')} and ${total - Math.min(2, n.length)} more` : n.join(', ');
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
/** Sessions someone aims for in a week: their goal, or the whole plan when it is shorter. */
export const goalOn = (p: Person, race: Race, now?: Date) => {
  const planned = planWeek(race, levelOn(p, race.id), now).sessions.length;
  return Math.min(p.races.find((x) => x.race === race.id)?.goal ?? planned, planned);
};
/** Sessions done this week, and the goal. */
export const progress = (s: State, p: Person, race: Race, now?: Date): [number, number] => {
  const planned = planWeek(race, levelOn(p, race.id), now).sessions.length;
  const done = p.id === ME ? doneThisWeek(s, race, now) : (p.done[race.id] ?? []).filter((i) => i < planned);
  return [done.length, goalOn(p, race, now)];
};
export const isResting = (p: Person, now?: Date) => p.rests.includes(monday(now));
/** Races someone is training for right now, soonest first. */
export const training = (s: State, p: Person, now?: Date) =>
  p.races.flatMap((x) => { const race = x.stage > 0 && x.stage < 3 && findRace(s, x.race); return race && !isPast(race, now) ? [race] : []; }).sort(byDate);
/** Has someone reached their goal on every race they are training for? */
export const hitGoal = (s: State, p: Person, now?: Date) => {
  const races = training(s, p, now);
  return races.length > 0 && races.every((r) => { const [x, y] = progress(s, p, r, now); return x >= y; });
};

export type WeekStat = { week: string; done: number; goal: number; rest: boolean; current: boolean };
/** The last eight weeks on a race, oldest first, starting with the first week they trained. */
export function lastWeeks(s: State, p: Person, race: Race, now?: Date): WeekStat[] {
  const all = Array.from({ length: 8 }, (_, i) => {
    const at = parse(monday(now));
    at.setDate(at.getDate() - (7 - i) * 7);
    const week = iso(at), current = i === 7;
    const done = current ? progress(s, p, race, now)[0] : p.id === ME ? (s.done[`${race.id}|${week}`] ?? []).length : (p.history[race.id]?.[week] ?? 0);
    return { week, done, goal: goalOn(p, race, at), rest: p.rests.includes(week), current };
  });
  const first = all.findIndex((w) => w.done > 0 || w.current);
  return all.slice(first);
}
/** Weeks in a row that reached the goal. A week off does not break it, and this week only counts once it is there. */
export function streak(weeks: WeekStat[]) {
  let n = 0;
  for (const w of [...weeks].reverse()) {
    if (w.done >= w.goal) n++;
    else if (!w.rest && !w.current) break;
  }
  return n;
}

/** `day` is when the plan had it, or the day of an extra workout. */
export type Done = { key: string; week: string; day: string; title: string; log: Workout | null } & ({ race: Race; i: number; extra?: undefined } | { extra: Extra; race?: undefined; i?: undefined });
/** Everything someone did, newest first: sessions from their plan and extra workouts. For friends, only sessions they said more about. */
export function workouts(s: State, p: Person): Done[] {
  const keys = p.id === ME ? Object.entries(s.done).flatMap(([k, list]) => list.map((i) => `${k}|${i}`)) : Object.keys(p.logs);
  const plan = keys.flatMap((key): Done[] => {
    const [id, week, n] = key.split('|');
    const race = findRace(s, id), i = Number(n);
    const session = race && planWeek(race, levelOn(p, id), parse(week)).sessions[i];
    return session ? [{ key, race, week, day: sessionDate(race, week, session), i, title: session.title, log: p.logs[key] ?? null }] : [];
  });
  return [...p.extras.map((extra): Done => ({ key: extra.id, week: monday(parse(extra.day)), day: extra.day, title: EXTRAS[extra.kind], log: extra.log, extra })), ...plan]
    .sort((a, b) => b.week.localeCompare(a.week) || b.day.localeCompare(a.day) || (b.i ?? 0) - (a.i ?? 0));
}
/** How many workouts outside the plan someone did this week. */
export const extrasThisWeek = (p: Person, now?: Date) => p.extras.filter((x) => monday(parse(x.day)) === monday(now)).length;

/** The last six days before a race, up to its last day. */
export const inRaceWeek = (r: Race, now?: Date) => daysTo(r, now) <= 6 && !isPast(r, now);
export const myRaceWeek = (s: State, now?: Date) => training(s, me(s), now).filter((r) => inRaceWeek(r, now));
/** Races of mine from the last three weeks that I have not said anything about yet. */
export const justRaced = (s: State, now?: Date) => myCommitted(s).filter((r) => s.mine[r.id].stage < 3 && isPast(r, now) && daysTo(r, now) >= -21);
/** Friends with a race this week, soonest first. */
export const friendsRacing = (s: State, now?: Date) =>
  friendsOf(s).flatMap((person) => training(s, person, now).filter((race) => inRaceWeek(race, now)).map((race) => ({ person, race }))).sort((a, b) => byDate(a.race, b.race));
/** "tomorrow", "on Thursday" */
export const raceWhen = (r: Race, now?: Date) => {
  const n = daysTo(r, now);
  return n < 0 ? 'right now' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `on ${format(parse(r.start), { weekday: 'long' })}`;
};
/** What is ticked on the packing list, and how long it is. */
export const packed = (s: State, race: Race): [number, number] => {
  const all = gearFor(s, race);
  return [all.filter((g) => s.gear[gearKey(race.id, g)]).length, all.length];
};

const DAY = 864e5;
/** Can I nudge this friend about a race? Mirrors send_nudge on the server. */
export function nudgeState(s: State, p: Person, race: Race, now?: Date): 'no' | 'resting' | 'sent' | 'ready' {
  if (!p.friend || !p.nudges || !training(s, p, now).some((r) => r.id === race.id)) return 'no';
  if (isResting(p, now)) return 'resting';
  const [x, y] = progress(s, p, race, now);
  if (x >= y) return 'no';
  return s.nudged.some((n) => n.to === p.id && +(now ?? new Date()) - +new Date(n.at) < (DAY * 20) / 24) ? 'sent' : 'ready';
}
/** The race to nudge a friend about: the soonest one where they are short of their goal. */
export const nudgeRace = (s: State, p: Person, now?: Date) => training(s, p, now).find((r) => nudgeState(s, p, r, now) !== 'no');
/** Nudges for me, about races I am training for. */
export const myNudges = (s: State, now?: Date) => s.nudges.filter((n) => training(s, me(s), now).some((r) => r.id === n.race) && s.people.some((p) => p.id === n.from));

/** Everything someone aims for and has done this week, over all the races they committed to. */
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
  for (const p of [...friendsOf(s), ...allPeople(s).filter((x) => !x.friend && x.id !== ME)]) {
    const item = p.gear[`${type}|${slot}`];
    if (item) by.set(item, [...(by.get(item) ?? []), p]);
  }
  return [...by].sort((a, b) => b[1].length - a[1].length);
};
export const gearKey = (race: string, item: string) => `${race}|${item}`;
