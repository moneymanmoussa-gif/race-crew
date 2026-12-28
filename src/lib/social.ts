import { dateRange, timeAgo } from './dates';
import { GEAR } from './gear';
import { article, clock, RANKS } from './medals';
import { planWeek } from './plan';
import { findPerson, findRace, firstName, levelOn, ME } from './select';
import { LEVELS, TYPES, type Act, type Level, type Race, type RaceType, type State } from './types';

/** "Maya", "Maya and Theo", "Maya, Theo and 2 more" */
export const listNames = (n: string[]) =>
  n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : (n[0] ?? '');

export const slotName = (type: RaceType, slot: string) => GEAR[type].find((g) => g.slot === slot)?.name ?? 'Gear';

const VERBS = ['', 'committed to', 'registered for', 'finished'];

/** Put an item from the friends feed into words. Null when it is about something no longer in the app. */
export function describe(s: State, act: Act): { title: string; sub: string } | null {
  const person = findPerson(s, act.who);
  if (!person) return null;
  const who = firstName(person);
  const when = timeAgo(act.at);
  const [kind, a, b, ...rest] = act.item.split('|');
  if (kind === 'gear') {
    const type = a as RaceType;
    return TYPES[type] ? { title: `${who} ${person.id === ME ? 'use' : 'uses'} ${rest.join('|')}`, sub: `${TYPES[type].name} gear · ${when}` } : null;
  }
  if (kind === 'medal') {
    const type = a as RaceType, name = rest.join('|');
    const medal = person.medals.find((m) => m.type === type && m.name === name);
    return TYPES[type] && RANKS[Number(b)] ? { title: `${who} earned ${article(Number(b))} medal at ${name}`, sub: [clock(medal?.secs), when].filter(Boolean).join(' · ') } : null;
  }
  const race = findRace(s, a);
  if (!race) return null;
  if (kind === 'race') return { title: `${who} ${VERBS[Number(b)]} ${race.name}`, sub: `${dateRange(race)} · ${when}` };
  const session = planWeek(race, levelOn(person, race.id), new Date(act.at)).sessions[Number(rest[0])];
  return session ? { title: `${who} checked off ${session.title}`, sub: `${race.name} · ${when}` } : null;
}

export const fivesLine = (s: State, act: Act) => {
  const names = act.fives.flatMap((id) => { const p = findPerson(s, id); return p ? [p.id === ME ? 'you' : firstName(p)] : []; });
  return names.length ? `High five from ${listNames(names)}` : '';
};

/** This week's plan as a plain message, for friends who do not have the app yet. */
export function planMessage(race: Race, level: Level, code: string) {
  const week = planWeek(race, level);
  return [
    `Train for ${race.name} with me? ${dateRange(race)}, ${race.city}.`,
    `This week, ${LEVELS[level].toLowerCase()} plan:\n${week.sessions.map((x) => `${x.day}: ${x.title}. ${x.detail}`).join('\n')}`,
    ...(code ? [`My Race Crew friend code is ${code}.`] : []),
  ].join('\n\n');
}
