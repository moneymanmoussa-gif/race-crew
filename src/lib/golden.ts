import { dateRange, iso, parse } from './dates';
import { findPerson } from './select';
import type { Golden, Person, Race, State } from './types';

// Golden bibs: everyone gets three to give away, ever. Whoever signs up with one is a friend right away, and their name is gold for a year.

export const GIVE = 3;
export const isGold = (p: { gold?: string | null }, now = new Date()) => !!p.gold && p.gold >= iso(now);
/** A year from a day, for the demo. The server decides it in the real app. */
export const yearFrom = (day: Date) => { const d = parse(iso(day)); d.setFullYear(d.getFullYear() + 1); return iso(d); };

/** A golden code in two halves, so it can be read out loud */
export const spaced = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`.trim();
/** How many are still mine to give */
export const goldenLeft = (s: State) => (s.golden.length ? s.golden.filter((g) => !g.used).length : GIVE);

type Shown = Golden & { /** Whose name is on it: who has it, or who I said it is for */ name: string; person?: Person; state: 'mine' | 'sent' | 'used' };
/** My three, with the names on them */
export const myGolden = (s: State): Shown[] => s.golden.map((g) => {
  const person = g.who ? findPerson(s, g.who) : undefined, typed = s.goldenTo[g.n] ?? '';
  return { ...g, person, name: person ? person.name.split(' ')[0] : typed, state: g.used ? 'used' : typed ? 'sent' : 'mine' };
});

/** Friends who came in with one of my golden bibs in the last two weeks, until I have seen it */
export const goldenNews = (s: State, now = new Date()): Shown[] => myGolden(s).filter((g) => g.used && g.person && !s.goldenSeen.includes(g.n) && +now - +new Date(g.used) < 14 * 864e5);

/** The message that travels with the bib */
export const goldenWords = (name: string, code: string, race?: Race) =>
  `${name ? `${name}, I` : 'I'} only get three golden bibs on Race Crew, and one is yours. Get the app and type this in when you sign up: ${spaced(code)}. It works once.${race ? ` I’m doing ${race.name}, ${dateRange(race)}. Come with me?` : ''}`;
