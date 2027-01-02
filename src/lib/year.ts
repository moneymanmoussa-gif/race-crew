import { CITIES, CITY_NAMES } from './cities';
import { iso, monday, parse } from './dates';
import { kmBetween } from './near';
import { cityName } from './places';
import { me, workouts } from './select';
import type { ExtraKind, State } from './types';
import { hung, type Hung } from './wall';
import { kindOf } from './workout';

// My year: a recap to tap through in December and January, and one picture to share. Never call it by the name other apps use for theirs.

/** What my_year on the server returns */
export type YearRows = {
  checkins: { race: string; week: string; session: number; kind: ExtraKind | null; meters: number | null; secs: number | null }[];
  extras: { id: string; kind: ExtraKind; day: string; meters: number | null; secs: number | null }[];
  got: number; gave: number; fans: { id: string; name: string; n: number }[];
};
export type Year = {
  year: number; total: number;
  /** Workouts in each month, and on each day of the week from Monday */
  months: number[]; days: number[];
  kinds: Record<ExtraKind, number>; meters: Record<'run' | 'ride' | 'swim', number>; secs: number;
  /** The longest run, in meters */
  longest: number;
  /** Weeks with a workout in them, how many there have been since the first, and the longest break between two */
  weeks: number; span: number; gap: number;
  got: number; gave: number; fans: { id: string; name: string; n: number }[];
  /** Finished this year and shown on the profile, the newest first */
  medals: Hung[];
  /** The numbers of the demo */
  made?: boolean;
};

/** The year to look back on: this one in December, and last year in January. Null the rest of the time. */
export const yearNow = (now = new Date()): number | null => (now.getMonth() === 11 ? now.getFullYear() : now.getMonth() === 0 ? now.getFullYear() - 1 : null);
/** With fewer there is not much to tell. */
export const ENOUGH = 10;

const WEEK = 7 * 864e5;
/** Everything the pages need, counted from what the server has. */
export function yearOf(s: State, rows: YearRows, year: number, now = new Date()): Year {
  // The same list the app shows, so a session has the day and the kind it has everywhere else.
  const done: State['done'] = {}, logs: State['logs'] = {};
  for (const c of rows.checkins) {
    (done[`${c.race}|${c.week}`] ??= []).push(c.session);
    logs[`${c.race}|${c.week}|${c.session}`] = { meters: c.meters, secs: c.secs, feel: null, note: null };
  }
  const all: State = { ...s, done, logs, extras: rows.extras.map((x) => ({ id: x.id, kind: x.kind, day: x.day, log: { meters: x.meters, secs: x.secs, feel: null, note: null } })) };
  const known = workouts(all, me(all)), found = new Set(known.map((w) => w.key));
  type One = { day: string; kind: ExtraKind; meters: number; secs: number };
  const list: One[] = [
    // A race counts as what it is: mostly running.
    ...known.map((w): One => { const k = kindOf(w.title); return { day: w.day, kind: k === 'race' ? 'run' : k, meters: w.log?.meters ?? 0, secs: w.log?.secs ?? 0 }; }),
    // Races that left the app, or a plan that changed since: still a workout, some day that week
    ...rows.checkins.filter((c) => !found.has(`${c.race}|${c.week}|${c.session}`)).map((c): One => ({ day: c.week, kind: c.kind ?? 'gym', meters: c.meters ?? 0, secs: c.secs ?? 0 })),
  ].filter((w) => w.day.slice(0, 4) === String(year) && w.day <= iso(now));
  const months = Array<number>(12).fill(0), days = Array<number>(7).fill(0), kinds: Year['kinds'] = { run: 0, ride: 0, swim: 0, gym: 0 }, meters: Year['meters'] = { run: 0, ride: 0, swim: 0 };
  let secs = 0, longest = 0;
  for (const w of list) {
    months[Number(w.day.slice(5, 7)) - 1]++;
    days[(parse(w.day).getDay() + 6) % 7]++;
    kinds[w.kind]++;
    if (w.kind !== 'gym') meters[w.kind] += w.meters;
    if (w.kind === 'run') longest = Math.max(longest, w.meters);
    secs += w.secs;
  }
  const weeks = [...new Set(list.map((w) => monday(parse(w.day))))].sort(), apart = (a: string, b: string) => Math.round((+parse(b) - +parse(a)) / WEEK);
  const end = year === now.getFullYear() ? monday(now) : monday(new Date(year, 11, 31));
  return {
    year, total: list.length, months, days, kinds, meters, secs, longest, weeks: weeks.length, span: weeks.length ? Math.max(weeks.length, apart(weeks[0], end) + 1) : 0,
    gap: Math.max(0, ...weeks.slice(1).map((w, i) => apart(weeks[i], w) - 1)),
    got: rows.got, gave: rows.gave, fans: rows.fans, medals: hung(s).filter((m) => m.date.slice(0, 4) === String(year)),
  };
}

export type Page = 'cover' | 'far' | 'months' | 'hours' | 'fans' | 'medals' | 'type' | 'poster';
/** Only pages with something on them */
export const pagesOf = (y: Year): Page[] =>
  (['cover', mostMeters(y) >= 40000 && 'far', 'months', y.secs >= 36000 && 'hours', y.fans.length > 0 && 'fans', y.medals.length > 0 && 'medals', 'type', 'poster'] as const).filter((x): x is Page => !!x);

/** What they covered the most ground with */
export const mainKind = (y: Year) => (['run', 'ride', 'swim'] as const).reduce((a, b) => (y.meters[b] > y.meters[a] ? b : a));
export const mostMeters = (y: Year) => y.meters[mainKind(y)];

/** A city about as far from home as all of that together, in a straight line. The bigger the city, the better it says something. */
export function asFarAs(meters: number, home: string): string | null {
  const from = CITIES[home], km = meters / 1000;
  if (!from) return null;
  for (const [known, least] of [[250, 0.86], [700, 0.8], [2500, 0.7]] as const) {
    const list = CITY_NAMES.slice(0, known).map((name) => ({ name, km: kmBetween(from, CITIES[name]) })).filter((c) => c.km <= km && c.km >= km * least);
    if (list.length) return list.reduce((a, b) => (b.km > a.km ? b : a)).name;
  }
  return null;
}
/** "Denver to Salt Lake City", or how many marathons it is */
export function farWords(y: Year, home: string): { city: string | null; text: string } {
  const m = mostMeters(y), city = asFarAs(m, home), n = Math.floor(m / 42195);
  return { city, text: city ? `As far as ${cityName(home)} to ${cityName(city)}.` : n > 1 ? `That’s ${n} marathons.` : 'One foot in front of the other.' };
}

const MONTHS = 'January February March April May June July August September October November December'.split(' '), DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const top = (list: number[]) => list.reduce((best, n, i) => (n > list[best] ? i : best), 0);
export const bestMonth = (y: Year) => { const i = top(y.months); return { i, name: MONTHS[i], n: y.months[i] }; };
export const bestDay = (y: Year) => { const i = top(y.days); return { i, name: DAYS[i], share: y.total ? y.days[i] / y.total : 0 }; };
/** 118 hours → "4 days and 22 hours" */
export function nonstop(secs: number) {
  const h = Math.round(secs / 3600), d = Math.floor(h / 24), r = h % 24, say = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [d && say(d, 'day'), r && say(r, 'hour')].filter(Boolean).join(' and ');
}

/** What kind of racer they were, with the drawing that goes on the shield. The first one that fits. */
export type Racer = { key: string; name: string; words: string; scene: string; line: string; why: string };
const RACERS: { key: string; name: string; words: string; scene: string; line: string; fits: (y: Year) => string | false }[] = [
  { key: 'collector', name: 'a Collector', words: 'Collector', scene: 'crown', line: 'You hear “finish line” and you’re already pinning a bib on.', fits: (y) => y.medals.length >= 4 && `${y.medals.length} medals in one year` },
  { key: 'whale', name: 'a Whale', words: 'Whale', scene: 'whale', line: 'Dry land is just how you get to the next pool.', fits: (y) => y.kinds.swim >= y.total * 0.34 && `${y.kinds.swim} swims` },
  { key: 'all', name: 'an All-Rounder', words: 'All-Rounder', scene: 'threesports', line: 'Pool, road, saddle. You said yes to all of it.', fits: (y) => (['run', 'ride', 'swim'] as const).every((k) => y.kinds[k] >= y.total * 0.12) && `${y.kinds.swim} swims, ${y.kinds.ride} rides and ${y.kinds.run} runs` },
  { key: 'bison', name: 'a Bison', words: 'Bison', scene: 'bison', line: 'Head down, one more mile, then a few more after that.', fits: (y) => y.longest >= 28000 && 'You love the long ones' },
  { key: 'bear', name: 'a Bear', words: 'Bear', scene: 'bear', line: 'You went quiet for a while. Then you came back hungry.', fits: (y) => y.gap >= 6 && y.total >= 20 && `${y.gap} weeks off, and still ${y.total} workouts` },
  { key: 'rocket', name: 'a Rocket', words: 'Rocket', scene: 'rocket', line: 'Slow countdown, big lift-off. Nobody saw the end of your year coming.', fits: (y) => y.months.slice(8).reduce((a, b) => a + b, 0) >= y.total * 0.55 && 'More than half of it after August' },
  { key: 'lighthouse', name: 'a Lighthouse', words: 'Lighthouse', scene: 'lighthouse', line: 'Rain, wind, holidays. You were there anyway.', fits: (y) => y.span >= 16 && y.weeks >= y.span * 0.85 && `You trained in ${y.weeks} of ${y.span} weeks` },
  { key: 'clock', name: 'a Clock', words: 'Clock', scene: 'clocktower', line: 'People could set their watch by you.', fits: (y) => bestDay(y).share >= 0.3 && `${Math.round(bestDay(y).share * 100)}% of it on a ${bestDay(y).name}` },
  { key: 'engine', name: 'an Engine', words: 'Engine', scene: 'weights', line: 'While others counted miles, you moved heavy things.', fits: (y) => y.kinds.gym >= y.total * 0.5 && `${y.kinds.gym} gym sessions` },
  { key: 'bee', name: 'a Bee', words: 'Bee', scene: 'bee', line: 'Always buzzing. Rest days make you nervous.', fits: (y) => y.weeks > 0 && y.total / y.weeks >= 3.5 && `${(y.total / y.weeks).toFixed(1)} workouts a week` },
  { key: 'road', name: 'a Road Runner', words: 'Road Runner', scene: 'road', line: 'Out the door, one foot in front of the other, again and again.', fits: (y) => `${y.total} workouts, one at a time` },
];
export const racerOf = (y: Year): Racer => { for (const { fits, ...r } of RACERS) { const why = fits(y); if (why) return { ...r, why }; } throw new Error('the last one always fits'); };
export const RACER_KEYS = RACERS.map((r) => [r.words, r.scene] as const);
