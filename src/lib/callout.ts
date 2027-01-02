import { dateRange, isPast } from './dates';
import { findPerson, findRace, firstName, friendsOf, ME, myCommitted } from './select';
import type { Callout, Person, Race, State } from './types';

// Calling someone out: their name on the bib of a race, and 48 hours to say they are in.

export const HOURS = 48;
const HOUR = 36e5;

export type Fate = 'waiting' | 'in' | 'dodged' | 'late';
/** Joining the race answers it, however someone got there. */
export function fateOf(s: State, c: Callout, now = new Date()): Fate {
  const joined = c.to === ME ? (s.mine[c.race]?.stage ?? 0) > 0 : c.to ? !!findPerson(s, c.to)?.races.some((r) => r.race === c.race && r.stage > 0) : false;
  if (c.answer === 1 || joined) return 'in';
  if (c.answer === 2) return 'dodged';
  return hoursLeft(c, now) > 0 ? 'waiting' : 'late';
}
/** Hours left to answer. The last one counts until it is over. */
export const hoursLeft = (c: Pick<Callout, 'at'>, now = new Date()) => Math.max(0, Math.min(HOURS, Math.ceil(HOURS - (+now - +new Date(c.at)) / HOUR)));
export const leftWords = (h: number) => (h > 1 ? `${h} hours left` : h ? 'Less than an hour left' : 'Time’s up');

/** What is stamped on the bib */
export const STAMPS: Record<Exclude<Fate, 'waiting'>, string> = { in: 'I’m in', dodged: 'Dodged', late: 'Too slow' };

/** The same friend and race can only be there once. */
export const calloutKey = (c: Callout) => [c.from, c.to || c.name, c.race].join('|');

type Shown = { callout: Callout; race: Race; fate: Fate; /** Whose name is on the bib */ name: string; by: string; person?: Person };
/** A call-out with everything to show it. Null when the race or the person is gone. */
export function calloutOf(s: State, c: Callout, now?: Date): Shown | null {
  const race = findRace(s, c.race), who = findPerson(s, c.from === ME ? c.to : c.from);
  if (!race || isPast(race, now) || (!who && (c.to || c.from !== ME))) return null;
  const mine = c.from === ME;
  return { callout: c, race, fate: fateOf(s, c, now), name: mine ? (who ? firstName(who) : c.name ?? '') : s.name || 'You', by: mine ? s.name || 'You' : firstName(who!), person: who };
}
/** Friends who called me out and still wait for an answer, the most urgent first */
export const calledMe = (s: State, now?: Date) =>
  s.callouts.flatMap((c) => { const x = c.to === ME ? calloutOf(s, c, now) : null; return x?.fate === 'waiting' ? [x] : []; }).sort((a, b) => a.callout.at.localeCompare(b.callout.at));
/** Whoever I called out, the newest first */
export const iCalled = (s: State, now?: Date) =>
  s.callouts.flatMap((c) => { const x = c.from === ME ? calloutOf(s, c, now) : null; return x ? [x] : []; }).sort((a, b) => b.callout.at.localeCompare(a.callout.at));

/** Races I can call someone out for: mine, still to come, and private ones only when I added them */
export const calloutRaces = (s: State, now?: Date) => myCommitted(s).filter((r) => !isPast(r, now) && (!r.private || r.mine));

const DAY = 24 * HOUR;
/** Friends to call out for a race, with why some can't be. Mirrors call_out on the server. */
export const toCallOut = (s: State, race: Race, now = new Date()): { person: Person; note: string; off: boolean }[] =>
  friendsOf(s).map((person) => {
    const on = person.races.some((r) => r.race === race.id && r.stage > 0), had = s.callouts.find((c) => c.from === ME && c.to === person.id && c.race === race.id);
    const note = on ? 'In already' : !person.nudges ? 'Not now' : had && +now - +new Date(had.at) < 7 * DAY ? { waiting: 'Called out', in: 'In already', dodged: 'Dodged it', late: 'Too slow' }[fateOf(s, had, now)] : '';
    return { person, note, off: !!note };
  }).sort((a, b) => Number(a.off) - Number(b.off));

/** The message that travels with the bib, for someone who may not have the app */
export const calloutWords = (name: string, race: Race, code: string) =>
  `${name ? `${name}, I` : 'I'} put your name on a bib for ${race.name}: ${dateRange(race)}, ${race.city}. You have ${HOURS} hours to say you’re in.${code ? ` Get Race Crew and type in my friend code when you sign up: ${code}` : ''}`;
/** What goes with a stamped bib */
export const stampedWords = ({ name, race, fate }: Pick<Shown, 'name' | 'race' | 'fate'>) =>
  fate === 'in' ? `${name} is in for ${race.name}!` : fate === 'dodged' ? `${name} dodged ${race.name}. Your bib’s still here.` : `${name}, your ${HOURS} hours are up. ${race.name} is still waiting.`;
