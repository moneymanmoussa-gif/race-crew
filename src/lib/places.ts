import { BARE, CITIES, CITY_NAMES } from './cities';
import { cityLabel } from './club';
import { CLUBS } from './clubs';
import { kmBetween, kmFrom } from './near';
import { findCities, firstName, friendsOf, upcoming, wordMatch } from './select';
import { TYPES, type Club, type Filter, type Person, type Race, type State, type Units } from './types';

/** Races this close count as being around a city, in kilometers: 50 miles */
export const AROUND = 80.5;
/** Friends and run clubs this close count as being in it */
const IN = 30;
/** How many cities someone can put on their map */
export const MOST_CITIES = 10;

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f’'‘]/g, '').toLowerCase();
let known: Map<string, string> | undefined;
/** The city in our list behind a name like "Chicago, IL" or "Near Phoenix, AZ". Undefined for a whole region, or somewhere we do not know. */
export function cityKey(name: string) {
  if (CITIES[name]) return name;
  known ??= new Map([...CITY_NAMES.map((n) => [plain(n), n] as const), ...Object.entries(BARE).map(([n, state]) => [plain(`${n}, ${state === 'United Kingdom' ? 'UK' : state}`), n] as const)]);
  return known.get(plain(name).replace(/^near /, ''));
}
export function nearestCity(lat: number, lon: number) {
  let best = '', far = Infinity;
  for (const name of CITY_NAMES) {
    const at = CITIES[name];
    if (Math.abs(at[0] - lat) * 111 > far) continue;
    const km = kmBetween([lat, lon], at);
    if (km < far) { far = km; best = name; }
  }
  return best;
}
/** The city people would name for a spot: the biggest one close by, or else the nearest town */
export const cityFor = (at: readonly [number, number]) => CITY_NAMES.find((n) => kmBetween(at, CITIES[n]) <= 25) ?? nearestCity(...at);
/** The city whose page a race belongs on */
export const raceCity = (r: Race) => cityKey(r.city) ?? nearestCity(r.lat, r.lon);

/** The biggest places close to one, to pick from before anything is typed */
export const bigNear = (city: string, most = 8) => (CITIES[city] ? CITY_NAMES.filter((n) => kmBetween(CITIES[city], CITIES[n]) <= AROUND).slice(0, most) : CITY_NAMES.slice(0, most));

const NOT_CITIES = `${Object.values(TYPES).map((t) => `${t.name} ${t.short}`).join(' ')} January February March April May June July August September October November December`;
/** How far down the list, the biggest first, a city is one most people know */
const KNOWN = 2500;
/**
 * Cities someone could mean while they search for a race. Not when the word is a kind of race or a month, though there is a Marathon in Florida.
 * With the races that were found, a small town only counts if one of them is near it: "colfax" is a race in Denver before it is a town in Washington.
 */
export function citiesNamed(q: string, most = 2, found: Race[] = []) {
  const typed = plain(q.trim());
  if (typed.length < 3 || wordMatch(typed, NOT_CITIES)) return [];
  const first = typed.split(/[\s,.-]+/)[0].replace(/^(st|mt|ft)$/, (x) => ({ st: 'saint', mt: 'mount', ft: 'fort' })[x]!);
  const all = findCities(q, 8).filter((n) => !found.length || CITY_NAMES.indexOf(n) < KNOWN || found.some((r) => (kmFrom(n, r) ?? Infinity) <= AROUND)).filter((n) => plain(n).replace(/^st\.? /, 'saint ').replace(/^mt\.? /, 'mount ').replace(/^ft\.? /, 'fort ').startsWith(first));
  // A second one only once the whole name is typed, like Portland in Maine.
  return all.filter((n, i) => !i || (cityName(n) === cityName(all[0]) && typed === plain(cityName(n)))).slice(0, most);
}

/** What is going on around a city: races still to come, the soonest first, friends who live there and run clubs, the closest first. */
export function around(s: State, city: string, filter: Filter = 'all', now?: Date): { races: Race[]; friends: Person[]; clubs: Club[] } {
  const at = CITIES[city], km = (name: string) => (CITIES[name] ? kmBetween(at, CITIES[name]) : Infinity);
  if (!at) return { races: [], friends: [], clubs: [] };
  return {
    races: upcoming(s, filter === 'clubs' ? 'all' : filter, now).filter((r) => (kmFrom(city, r) ?? Infinity) <= AROUND),
    friends: friendsOf(s).filter((p) => km(p.home) <= IN),
    clubs: CLUBS.map((c) => [km(c.city), c] as const).filter(([far]) => far <= IN).sort((a, b) => a[0] - b[0]).map((x) => x[1]),
  };
}
const some = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? '' : 's'}` : '');
/** "7 races, 12 run clubs and Maya" */
export function cityLine(s: State, city: string) {
  const { races, friends, clubs } = around(s, city);
  const all = [some(races.length, 'race'), some(clubs.length, 'run club'), friends.length > 2 ? `${friends.length} friends` : friends.map(firstName).join(' and ')].filter(Boolean);
  return all.join(' · ') || 'No races here yet';
}
export const aroundWords = (units: Units) => (units === 'mi' ? '50 miles' : '80 km');
/** "Boulder", for a button or a pin */
export const cityName = (city: string) => cityLabel(city).split(',')[0];
