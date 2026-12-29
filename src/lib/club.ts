import { BARE, CITIES } from './cities';
import { CLUBS } from './clubs';
import { iso, midnight } from './dates';
import { kmBetween } from './near';
import { friendsOf, listNames, wordMatch } from './select';
import { hour } from './together';
import type { Club, ClubRun, ClubTag, State } from './types';

export const MOST_CLUBS = 10;
export const CLUB_TAGS: [ClubTag | '', string][] = [['', 'All clubs'], ['all', 'All paces'], ['social', 'Social'], ['track', 'Track'], ['trail', 'Trail'], ['lgbtq', 'LGBTQ+']];
const TAG_LINES: Record<ClubTag, string> = { all: 'All paces welcome', social: 'Social', track: 'Track workouts', trail: 'Trail runs', lgbtq: 'LGBTQ+' };
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const BY_ID = new Map(CLUBS.map((c) => [c.id, c]));
export const findClub = (id?: string | null) => BY_ID.get(id ?? '');
/** The clubs I know from a list of ids */
export const clubsIn = (ids: string[]) => ids.flatMap((id) => findClub(id) ?? []);
/** "Denver, CO" */
export const cityLabel = (city: string) => (BARE[city] ? `${city}, ${BARE[city]}` : city);

export const daysOf = (run: ClubRun) => run[0].split(' ').map((d) => DAYS.findIndex((x) => x.startsWith(d)));
export const isClock = (time: string) => /^\d\d:\d\d$/.test(time);
/** "Mondays and Wednesdays at 6:30 pm", "Thursday evenings" or just "Tuesdays" */
export function runLine(run: ClubRun) {
  const days = daysOf(run).map((d) => DAYS[d]), join = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]);
  if (run[1] === 'morning' || run[1] === 'evening') return `${join(days)} ${run[1]}s`;
  return `${join(days.map((d) => `${d}s`))}${run[1] ? ` at ${hour(run[1])}` : ''}`;
}
export const timeWord = (time: string) => (isClock(time) ? hour(time).replace(':00', '') : time || 'see page');

/** Days until a run comes round, from 0 to 7. A run earlier today is a week away. */
function daysUntil(day: number, time: string, now: Date) {
  const n = (day - now.getDay() + 7) % 7;
  if (n) return n;
  const at = isClock(time) ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : time === 'morning' ? 12 * 60 : 24 * 60;
  return now.getHours() * 60 + now.getMinutes() < at ? 0 : 7;
}
export type Next = { run: ClubRun; day: number; inDays: number; date: string };
/** The next time a club runs, on one weekday if asked. Null when we do not know its days. */
export function nextRun(club: Club, weekday: number | null = null, now = new Date(), ok: (r: ClubRun) => boolean = () => true): Next | null {
  const all = club.runs.filter(ok).flatMap((run) => daysOf(run).filter((d) => weekday === null || d === weekday).map((day) => ({ run, day, inDays: daysUntil(day, run[1], now) })));
  const best = all.sort((a, b) => a.inDays - b.inDays || (a.run[1] || '99').localeCompare(b.run[1] || '99'))[0];
  if (!best) return null;
  const at = midnight(now);
  at.setDate(at.getDate() + best.inDays);
  return { ...best, date: iso(at) };
}

const words = (c: Club) => `${c.name} ${cityLabel(c.city)} ${c.runs.map((r) => `${r[2]} ${r[3] ?? ''}`).join(' ')}`;
export const searchClubs = (q: string, tag: ClubTag | '' = '', weekday: number | null = null) =>
  CLUBS.filter((c) => (!tag || c.tags?.includes(tag)) && (weekday === null || c.runs.some((r) => daysOf(r).includes(weekday))) && wordMatch(q, words(c)));

/** Clubs by city, the nearest city first, and in each city whichever runs next. */
export function clubsByCity(clubs: Club[], home: string, weekday: number | null = null, now = new Date()) {
  const cities = new Map<string, Club[]>();
  for (const c of clubs) cities.set(c.city, [...(cities.get(c.city) ?? []), c]);
  const soon = (c: Club) => { const n = nextRun(c, weekday, now); return n ? `${n.inDays}${n.run[1] || '99'}` : '9'; };
  return [...cities].map(([city, list]) => ({ city, km: CITIES[home] ? kmBetween(CITIES[home], CITIES[city]) : 0, clubs: list.map((c) => [soon(c), c] as const).sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]) }))
    .sort((a, b) => a.km - b.km);
}

export const friendsAt = (s: State, club: string) => friendsOf(s).filter((p) => p.clubs.includes(club));
/** "Maya runs here", leaving out whoever's page this is */
export const friendsLine = (s: State, club: string, but?: string) => { const all = friendsAt(s, club).filter((p) => p.id !== but).map((p) => p.name.split(' ')[0]); return all.length ? `${listNames(all)} ${all.length > 1 ? 'run' : 'runs'} here` : ''; };
export const tagLine = (c: Club) => (c.tags ?? []).map((t) => TAG_LINES[t]).join(' · ');

/** Their own page when we know it, or a web search for them. */
export const clubLink = (c: Club) => (c.site ? `https://${c.site}` : `https://www.google.com/search?q=${encodeURIComponent(`${c.name} ${cityLabel(c.city)} run club`)}`);
export const placeLink = (c: Club, place: string) => `https://maps.apple.com/?q=${encodeURIComponent(`${place}, ${cityLabel(c.city)}`)}`;
