import { alsoTyped } from './also';
import { daysTo, format, iso, isPast, monday, parse } from './dates';
import { BARE, CITY_NAMES } from './cities';
import { courseOf } from './facts';
import { GEAR } from './gear';
import { dateOf } from './days';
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
  'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York NYC,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,ON Ontario Canada,QC Quebec Canada,BC British Columbia Canada,AB Alberta Canada,MB Manitoba Canada,NB New Brunswick Canada,NL Newfoundland Canada,NS Nova Scotia Canada,PE Prince Edward Island Canada,SK Saskatchewan Canada,DC District of Columbia'
    .split(',').map((x) => [x.slice(0, 2), x.slice(3)]),
);
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '').toLowerCase().split(/[\s,/·-]+/).map((w) => w.replace(/\.$/, '')).filter(Boolean);
/** Does every word typed start a word in this text? "texas mar" finds a Texas marathon and a Texas race in March. */
export const wordMatch = (q: string, text: string) => { const all = words(text); return words(q).every((w) => all.some((x) => x.startsWith(w))); };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const searchRaces = (s: State, q: string, filter: Filter = 'all', now?: Date) =>
  upcoming(s, filter, now).filter((r) =>
    wordMatch(q, `${r.name} ${r.label} ${r.city} ${STATES[r.city.slice(-2)] ?? ''} ${TYPES[r.type].name} ${TYPES[r.type].short} ${MONTHS[+r.start.slice(5, 7) - 1]} ${courseOf(r) ?? ''} ${alsoTyped(r)}`));
/** Short and long ways to write the start of a town's name, so "st paul" finds Saint Paul */
const ALIKE: Record<string, string> = { st: 'saint', saint: 'st', mt: 'mount', mount: 'mt', ft: 'fort', fort: 'ft' };
/** Every place with the words it can be found by. There are thousands, so it is made once, the first time someone looks. */
const long = (all: string[]) => all.map((w) => (w.length === 2 && ALIKE[w]) || w).join(' ');
let index: { name: string; own: string; text: string }[] | undefined;
const cityIndex = () => (index ??= CITY_NAMES.map((name) => {
  const all = words(`${name} ${BARE[name] ?? ''}`), apart = /['’]/.test(name) ? words(name.replace(/['’]/g, ' ')) : [];
  return { name, own: long(words(name.split(',')[0])), text: ` ${[...all, ...apart, ...all.flatMap((w) => ALIKE[w] ?? []), ...words(STATES[(BARE[name] ?? name).slice(-2)] ?? '')].join(' ')}` };
}));
/** Cities and towns by name, state or country. A full name comes first, then names that start that way, and the ones most people mean before the rest. */
export const findCities = (q: string, most = 8) => {
  const typed = words(q);
  if (!typed.length) return CITY_NAMES.slice(0, most);
  const start = long(typed), hits = cityIndex().filter((x) => typed.every((w) => x.text.includes(` ${w}`)));
  const rank = (own: string) => (own === start || start.startsWith(`${own} `) ? 0 : own.startsWith(start) ? 1 : own.startsWith(typed[0]) ? 2 : 3);
  return hits.map((x) => [rank(x.own), x.name] as const).sort((a, b) => a[0] - b[0]).slice(0, most).map((x) => x[1]);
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
  main: s.main,
  clubs: s.clubs,
  gold: s.gold,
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
export const firstName = (p: Pick<Person, 'id' | 'name'>) => (p.id === ME ? 'You' : p.name.split(' ')[0]);

export type Member = { person: Person; stage: Stage };
/** Everyone on a race: you, then your friends, then the most committed. */
export const crewOf = (s: State, race: string): Member[] =>
  allPeople(s)
    .flatMap((person) => person.races.filter((x) => x.race === race).map((x) => ({ person, stage: x.stage })))
    .sort((a, b) => Number(b.person.id === ME) - Number(a.person.id === ME) || Number(b.person.friend) - Number(a.person.friend) || b.stage - a.stage);
export const committed = (s: State, race: string) => crewOf(s, race).filter((m) => m.stage > 0);

/** The friend who invited me to this race when I signed up */
export const inviterOf = (s: State, race: string) => {
  const who = s.invitedBy[race];
  return who && !s.blocked.some((b) => b.id === who.id) ? who : undefined;
};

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
/**
 * The one race someone trains for now. Nobody can follow three plans in one week, so the others wait.
 * Unless they chose, it is the one with the longest plan among those that have started, or else the soonest.
 */
export function mainRace(s: State, p: Person, now?: Date): Race | undefined {
  const all = training(s, p, now);
  const chosen = all.find((r) => r.id === p.main);
  if (chosen || all.length < 2) return chosen ?? all[0];
  const started = all.filter((r) => !planWeek(r, levelOn(p, r.id), now).waiting);
  return started.sort((a, b) => TYPES[b.type].weeks - TYPES[a.type].weeks || byDate(a, b))[0] ?? all[0];
}
/** Has someone reached this week's goal on the race they train for? */
export const hitGoal = (s: State, p: Person, now?: Date) => {
  const [x, y] = weekOf(s, p, now);
  return y > 0 && x >= y;
};

export type WeekStat = { week: string; done: number; goal: number; rest: boolean; current: boolean };
/**
 * The last eight weeks on a race, oldest first, starting with the first week they trained.
 * On their main race, earlier weeks count whichever race they trained for then, so moving on to the next one keeps the streak.
 */
export function lastWeeks(s: State, p: Person, race: Race, now?: Date): WeekStat[] {
  const theirs = mainRace(s, p, now)?.id === race.id ? p.races.flatMap((x) => (x.stage > 0 && x.race !== race.id && findRace(s, x.race)) || []) : [];
  const count = (r: Race, week: string) => (p.id === ME ? s.done[`${r.id}|${week}`]?.length : p.history[r.id]?.[week]) ?? 0;
  const all = Array.from({ length: 8 }, (_, i) => {
    const at = parse(monday(now));
    at.setDate(at.getDate() - (7 - i) * 7);
    const week = iso(at), current = i === 7;
    const best = current
      ? { done: progress(s, p, race, now)[0], goal: goalOn(p, race, at) }
      : [race, ...theirs].map((r) => ({ done: count(r, week), goal: goalOn(p, r, at) })).reduce((a, b) => (b.done / b.goal > a.done / a.goal ? b : a));
    return { week, ...best, rest: p.rests.includes(week), current };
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

/** `day` is when the plan had it, the day I moved it to, or the day of an extra workout. */
export type Done = { key: string; week: string; day: string; title: string; log: Workout | null } & ({ race: Race; i: number; extra?: undefined } | { extra: Extra; race?: undefined; i?: undefined });
/** Everything someone did, newest first: sessions from their plan and extra workouts. For friends, only sessions they said more about. */
export function workouts(s: State, p: Person): Done[] {
  const keys = p.id === ME ? Object.entries(s.done).flatMap(([k, list]) => list.map((i) => `${k}|${i}`)) : Object.keys(p.logs);
  const plan = keys.flatMap((key): Done[] => {
    const [id, week, n] = key.split('|');
    const race = findRace(s, id), i = Number(n);
    const session = race && planWeek(race, levelOn(p, id), parse(week)).sessions[i];
    return session ? [{ key, race, week, day: p.id === ME ? dateOf(s, race, week, session) : sessionDate(race, week, session), i, title: session.title, log: p.logs[key] ?? null }] : [];
  });
  return [...p.extras.map((extra): Done => ({ key: extra.id, week: monday(parse(extra.day)), day: extra.day, title: EXTRAS[extra.kind], log: extra.log, extra })), ...plan]
    .sort((a, b) => b.week.localeCompare(a.week) || b.day.localeCompare(a.day) || (b.i ?? 0) - (a.i ?? 0));
}
/** How many workouts someone did this week outside their main plan: extra ones, and sessions for their other races. */
export const extrasThisWeek = (s: State, p: Person, now?: Date) => {
  const main = mainRace(s, p, now)?.id;
  const others = p.races.reduce((n, x) => { const race = x.stage > 0 && x.race !== main && findRace(s, x.race); return race ? n + progress(s, p, race, now)[0] : n; }, 0);
  return others + p.extras.filter((x) => monday(parse(x.day)) === monday(now)).length;
};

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
  if (!p.friend || !p.nudges || mainRace(s, p, now)?.id !== race.id) return 'no';
  if (isResting(p, now)) return 'resting';
  const [x, y] = progress(s, p, race, now);
  if (x >= y) return 'no';
  return s.nudged.some((n) => n.to === p.id && +(now ?? new Date()) - +new Date(n.at) < (DAY * 20) / 24) ? 'sent' : 'ready';
}
/** The race to nudge a friend about: the one they train for, when they are short of their goal. */
export const nudgeRace = (s: State, p: Person, now?: Date) => {
  const race = mainRace(s, p, now);
  return race && nudgeState(s, p, race, now) !== 'no' ? race : undefined;
};
/** Nudges for me, about races I am training for. */
export const myNudges = (s: State, now?: Date) => s.nudges.filter((n) => training(s, me(s), now).some((r) => r.id === n.race) && s.people.some((p) => p.id === n.from));

/** Sessions done and aimed for this week on the race someone trains for. */
export const weekOf = (s: State, p: Person, now?: Date): [number, number] => {
  const race = mainRace(s, p, now);
  return race ? progress(s, p, race, now) : [0, 0];
};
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
