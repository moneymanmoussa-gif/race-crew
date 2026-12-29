import { CITIES } from './cities';
import type { Race, Units } from './types';

const rad = Math.PI / 180;
/** Straight-line kilometers between two places */
export function kmBetween([a, b]: readonly [number, number], [c, d]: readonly [number, number]) {
  const h = Math.sin(((c - a) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** From someone's home city to a race. Null when we do not know the city. */
export function kmFrom(home: string, race: Race) {
  // The bib of a race someone added sits a little off its city, so measure from the city itself.
  const at = (race.id.startsWith('added-') && CITIES[race.city]) || ([race.lat, race.lon] as const);
  return CITIES[home] ? kmBetween(CITIES[home], at) : null;
}

const inUnits = (km: number, units: Units) => (units === 'mi' ? km / 1.609344 : km);
/** Homes and some races are only known to the city, so this never sounds exact. */
export function farAway(km: number, units: Units) {
  const n = inUnits(km, units), step = n < 100 ? 5 : n < 1000 ? 10 : 100;
  return n < 10 ? 'Close to home' : `${(Math.round(n / step) * step).toLocaleString('en-US')} ${units === 'mi' ? 'miles' : 'km'}`;
}
/** "About 40 miles from Denver" */
export function fromHome(home: string, race: Race, units: Units) {
  const km = kmFrom(home, race);
  if (km === null) return '';
  return inUnits(km, units) < 10 ? `Close to ${home}` : `About ${farAway(km, units)} from ${home}`;
}

const STEPS = { mi: [50, 200, 500], km: [100, 300, 800] };
/** Races grouped by how far they are, the nearest first. */
export function byDistance(races: Race[], home: string, units: Units): { title: string; races: { race: Race; km: number }[] }[] {
  const steps = STEPS[units], word = units === 'mi' ? 'miles' : 'km';
  const titles = [`Under ${steps[0]} ${word}`, `${steps[0]} to ${steps[1]} ${word}`, `${steps[1]} to ${steps[2]} ${word}`, `Over ${steps[2]} ${word}`];
  const all = races.flatMap((race) => { const km = kmFrom(home, race); return km === null ? [] : [{ race, km }]; }).sort((a, b) => a.km - b.km || a.race.start.localeCompare(b.race.start));
  return titles.map((title, i) => ({ title, races: all.filter(({ km }) => { const n = inUnits(km, units); return n >= (steps[i - 1] ?? 0) && n < (steps[i] ?? Infinity); }) })).filter((g) => g.races.length);
}
