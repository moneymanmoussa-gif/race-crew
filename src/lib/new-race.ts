import { alsoTyped } from './also';
import { CITIES } from './cities';
import { daysTo, midnight, parse } from './dates';
import { kmFrom } from './near';
import { allRaces, wordMatch } from './select';
import type { Race, RaceType, State } from './types';

/** What the form asks for. `at` is set once someone puts the pin on the exact spot. */
export type Draft = { type: RaceType; name: string; city: string; start: string; end: string; at: [number, number] | null; place: string; dist: string; site: string; note: string };

const TELLS: [RegExp, RaceType][] = [
  [/70\.3|half[ -]?(iron|tri)|middle[ -]distance/i, 'mid'], [/iron ?man|140\.6|(full|long)[ -](tri|distance)/i, 'full'], [/hyrox|hybrid/i, 'hyrox'],
  [/spartan|mudder|obstacle|savage|warrior|\bmud\b/i, 'obstacle'], [/ultra|\b(50|60|100|120|160) ?k(m|\b)|\b(50|100|200)[ -]?mile/i, 'ultra'], [/half|13\.1|\b21 ?k/i, 'half'], [/marathon|26\.2|\b42 ?k/i, 'marathon'],
  // A backyard is a kind of ultra, but also where someone holds a half.
  [/backyard/i, 'ultra'],
];
/** What kind of race a name sounds like */
export const guessType = (name: string) => TELLS.find(([says]) => says.test(name))?.[1];

/** Words so many races share that they say nothing about which one it is */
const COMMON = new Set('the a of and in at to for half full marathon ultra trail run runs running race races relay triathlon tri ironman spartan hyrox tough mudder hybrid obstacle series classic challenge festival annual city 5k 10k 50k 100k mile miles km'.split(' '));
const telling = (name: string) => name.toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter((w) => w.length > 2 && !COMMON.has(w) && !/^\d{4}$/.test(w));

/** Races already here that this could be: the same words in the name, or the same kind of race in the same place and week. The likeliest first. */
export function similar(s: State, d: Pick<Draft, 'type' | 'name' | 'city' | 'start'>, now?: Date): Race[] {
  if (d.name.trim().length < 4) return [];
  const words = telling(d.name).join(' '), day = /^\d{4}-\d\d-\d\d$/.test(d.start) ? +parse(d.start) / 864e5 : NaN;
  const found = allRaces(s).flatMap((race) => {
    if (daysTo(race, now) < 0) return [];
    const named = words.length > 2 && wordMatch(words, `${race.name} ${race.label} ${race.city} ${alsoTyped(race)}`), away = Math.abs(+parse(race.start) / 864e5 - day);
    const same = race.type === d.type, here = same && away <= 7 && (kmFrom(d.city, race) ?? Infinity) <= 40;
    return named || here ? [{ race, same, score: (named ? 2 : 0) + (here ? 3 : 0) + (same ? 1 : 0), away }] : [];
  }).sort((a, b) => b.score - a.score || (a.away || 0) - (b.away || 0));
  // Next to one of the right kind, another kind of race in the same city is no help.
  return found.filter((x) => x.same || !found[0].same).slice(0, 3).map((x) => x.race);
}

/** "https://www.Example.com/race/" as we keep it: "www.example.com/race" */
export const cleanSite = (text: string) => text.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').replace(/^[^/]+/, (host) => host.toLowerCase());
export const siteOk = (text: string) => !text.trim() || (cleanSite(text).length <= 120 && /^([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/.test(cleanSite(text)));

/** What is still wrong with the form, in words. Empty when it can be saved. */
export function whatsMissing(d: Draft, now?: Date): string {
  const isDay = (x: string) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(+parse(x));
  if (!d.name.trim()) return 'Give the race a name.';
  if (!isDay(d.start) || parse(d.start) < midnight(now)) return 'Pick a race date that is still to come.';
  if (d.end && (!isDay(d.end) || d.end < d.start || +parse(d.end) - +parse(d.start) > 14 * 864e5 + 36e5)) return 'The last day has to be within two weeks of the first.';
  if (!siteOk(d.site)) return 'Check the website. It should look like myrace.com.';
  return '';
}

/** Short enough for the map, and never half a word unless the first one is that long. The database does the same. */
export const shortName = (name: string) => (name.length <= 16 ? name : /\s/.test(name.slice(0, 17)) ? name.slice(0, 17).replace(/\s+\S*$/, '') : name.slice(0, 16));

/** What the app and the server keep */
export function toRace(d: Draft): Pick<Race, 'type' | 'name' | 'label' | 'city' | 'start' | 'end' | 'lat' | 'lon' | 'exact' | 'place' | 'dist' | 'site' | 'note'> {
  const [lat, lon] = d.at ?? CITIES[d.city], name = d.name.trim();
  return { type: d.type, name, label: shortName(name), city: d.city, start: d.start, end: d.end > d.start ? d.end : '', lat, lon, exact: !!d.at, place: d.place.trim() || null, dist: d.dist.trim(), site: cleanSite(d.site), note: d.note.trim() || null };
}
export const toDraft = (r: Race): Draft => ({ type: r.type, name: r.name, city: r.city, start: r.start, end: r.end, at: r.exact ? [r.lat, r.lon] : null, place: r.place ?? '', dist: r.dist, site: r.site, note: r.note ?? '' });

/** Where to send someone who wants directions. Null when all we know is the city. */
export function mapLink(r: Race) {
  if (r.exact) return `https://maps.apple.com/?ll=${r.lat},${r.lon}&q=${encodeURIComponent(r.place || r.name)}`;
  return r.place ? `https://maps.apple.com/?q=${encodeURIComponent(`${r.place}, ${r.city}`)}` : null;
}
