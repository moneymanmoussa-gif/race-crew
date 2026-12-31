import { bibOf } from './bib';
import { CITIES } from './cities';
import { clubsByCity } from './club';
import { CLUBS } from './clubs';
import { isPast } from './dates';
import { isGold } from './golden';
import { kmBetween } from './near';
import { around, cityName, raceCity } from './places';
import { allRaces, findRace, firstName, headcount, mapPeople, matches, ME } from './select';
import { type Filter, type Person, type RaceType, type State } from './types';

export type Focus = { race?: string; person?: string; city?: string };
export type LatLon = { latitude: number; longitude: number };
export type Pin = {
  key: string;
  /** `clubs` is every run club in one city, and `city` one I put on the map */
  kind: 'race' | 'people' | 'clubs' | 'city';
  at: LatLon;
  title: string;
  /** Read aloud in place of the title */
  label?: string;
  /** Pictures of the people it names, if they have one */
  faces?: string[];
  /** Someone here has a golden bib */
  gold?: boolean;
  type?: RaceType;
  /** The top line of a race bib */
  top?: string;
  /** Where a tap goes */
  target: string;
  count: number;
  mine: boolean;
  faded: boolean;
  priority: number;
  width: number;
  height: number;
};
export type Line = { key: string; points: LatLon[]; mine: boolean; dashed: boolean; focused: boolean };
export type Region = LatLon & { latitudeDelta: number; longitudeDelta: number };

export const USA: Region = { latitude: 38.5, longitude: -96.5, latitudeDelta: 34, longitudeDelta: 60 };
/** The whole map for someone: the US, or as much of the world around a home that is not in North America */
export function wide(home: string): Region {
  const [lat, lon] = CITIES[home] ?? CITIES.Denver;
  return lat > 14 && lat < 73 && lon > -170 && lon < -50 ? USA : { ...USA, latitude: Math.max(-45, Math.min(55, lat)), longitude: lon };
}
/** The corners of the box that shows a city with everything around it */
export function cityBox(city: string): LatLon[] {
  const [lat, lon] = CITIES[city] ?? CITIES.Denver, side = 0.62 / Math.max(0.3, Math.cos((lat * Math.PI) / 180));
  return [at(lat - 0.62, lon - side), at(lat + 0.62, lon + side)];
}

const at = (lat: number, lon: number): LatLon => ({ latitude: lat, longitude: lon });
export const homeOf = (p: Person) => at(...(CITIES[p.home] ?? CITIES.Denver));

/** Every race bib and name tag for the map, most important first. `faces` has the pictures of people who have one. */
export function pinsFor(s: State, filter: Filter, focus: Focus, faces: Record<string, string> = {}): Pin[] {
  const people = mapPeople(s);
  const person = people.find((p) => p.id === focus.person);
  const focused = !!focus.race || !!person;
  const races = focus.race ? [focus.race] : person?.races.map((r) => r.race);
  const shows = (id: string) => {
    const r = findRace(s, id);
    return !!r && matches(s, r, filter);
  };
  const pins: Pin[] = [];

  for (const r of allRaces(s)) {
    const mine = !!s.mine[r.id];
    const on = races ? races.includes(r.id) : shows(r.id);
    if ((!focused && !on) || (isPast(r) && !mine)) continue;
    const count = headcount(s, r.id);
    const bib = bibOf(r);
    pins.push({
      key: r.id, kind: 'race', at: at(r.lat, r.lon), title: bib.title, top: bib.top, label: r.name, type: r.type, target: r.id, count, mine,
      faded: !on, priority: (focused && on ? 1000 : 0) + (mine ? 500 : 0) + Math.min(count, 20) * 10 - (on ? 0 : 900),
      width: bib.width, height: 50,
    });
  }

  const homes = new Map<string, Person[]>();
  for (const p of people) homes.set(p.home, [...(homes.get(p.home) ?? []), p]);
  // My own races come first, then me and my friends, then the other races. Past eight cities, friends would leave no room for those.
  const cities = [...homes].sort((a, b) => b[1].length - a[1].length);
  for (const [n, [city, all]] of cities.entries()) {
    const who = focus.race
      ? all.filter((p) => p.races.some((x) => x.race === focus.race))
      : person
        ? all.filter((p) => p.id === person.id)
        : all.filter((p) => p.id === ME || filter === 'all' || filter === 'friends' || (filter === 'clubs' ? p.clubs.length > 0 : p.races.some((x) => shows(x.race))));
    if (!who.length && !focused) continue;
    const list = who.length ? who : all;
    const title = list.slice(0, 2).map(firstName).join(', ') + (list.length > 2 ? ` +${list.length - 2}` : '');
    const mine = list.some((p) => p.id === ME), seen = list.slice(0, 2).flatMap((p) => faces[p.id] ?? []);
    pins.push({
      faces: seen, gold: list.some((p) => isGold(p)), key: city, kind: 'people', at: homeOf(list[0]), title, target: (list.find((p) => p.id !== ME) ?? list[0]).id,
      count: list.length, mine, faded: !who.length,
      priority: (focused && who.length ? 900 : 0) + (mine ? 450 : n < 8 ? 300 : 16) + list.length * 9 - (who.length ? 0 : 900),
      width: title.length * 7.6 + 22 + seen.length * 19, height: seen.length ? 30 : 24,
    });
  }
  if (filter !== 'clubs' && !focused)
    for (const city of s.cities) {
      if (!CITIES[city]) continue;
      const n = around(s, city, filter).races.length, title = `${cityName(city)} ${n}`;
      pins.push({ key: `city-${city}`, kind: 'city', at: at(...CITIES[city]), title, label: `${cityName(city)}, ${n} race${n === 1 ? '' : 's'} nearby`, target: city, count: n, mine: false, faded: false, priority: 480, width: title.length * 7.6 + 42, height: 28 });
    }
  if (filter === 'clubs' && !focused)
    for (const { city, clubs } of clubsByCity(CLUBS, s.home)) {
      const title = `${city.split(',')[0]} ${clubs.length}`, mine = clubs.some((c) => s.clubs.includes(c.id)), home = city === s.home;
      pins.push({ key: `clubs-${city}`, kind: 'clubs', at: at(...CITIES[city]), title, label: `${clubs.length} run club${clubs.length > 1 ? 's' : ''} in ${city.split(',')[0]}`, target: city, count: clubs.length, mine, faded: false, priority: (home ? 700 : mine ? 400 : 100) + clubs.length, width: title.length * 7.6 + 42, height: 28 });
    }
  return pins.sort((a, b) => b.priority - a.priority);
}

/** A gentle curve from home to race, going the short way round the world. */
export function arc(a: LatLon, b: LatLon, steps = 24): LatLon[] {
  let dLon = b.longitude - a.longitude;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  const dLat = b.latitude - a.latitude;
  const lift = Math.min(12, Math.hypot(dLat, dLon) * 0.18);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const lon = a.longitude + dLon * t;
    return at(a.latitude + dLat * t + lift * 4 * t * (1 - t), ((lon + 540) % 360) - 180);
  });
}

export function linesFor(s: State, filter: Filter, focus: Focus): Line[] {
  const focused = !!focus.race || !!focus.person;
  return mapPeople(s).flatMap((p) =>
    p.races.flatMap(({ race, stage }) => {
      const r = findRace(s, race);
      if (!r) return [];
      const on = focused ? focus.race === race || focus.person === p.id : filter === 'friends' || matches(s, r, filter);
      if (!on) return [];
      return [{ key: `${p.id}-${race}`, points: arc(homeOf(p), at(r.lat, r.lon)), mine: p.id === ME, dashed: stage === 0, focused }];
    }),
  );
}

export function focusPoints(s: State, focus: Focus): LatLon[] {
  const race = findRace(s, focus.race);
  if (race) return [at(race.lat, race.lon), ...mapPeople(s).filter((p) => p.races.some((x) => x.race === race.id)).map(homeOf)];
  if (focus.city) return cityBox(focus.city);
  const p = mapPeople(s).find((x) => x.id === focus.person);
  if (!p) return [];
  return [homeOf(p), ...p.races.flatMap((x) => { const r = findRace(s, x.race); return r ? [at(r.lat, r.lon)] : []; })];
}

export const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI);
export function project(p: LatLon, region: Region, w: number) {
  const k = w / region.longitudeDelta;
  return { x: (p.longitude - region.longitude) * k + w / 2, y: (mercator(region.latitude) - mercator(p.latitude)) * k };
}

export type Shape = 'full' | 'dot' | 'hidden';
/** `dy` moves a name tag up or down, in points, to find it a clear spot beside its city. A face alone can move sideways too, by `dx`. */
export type Placement = { shape: Shape; dy: number; dx?: number; /** Races this dot stands for, when there is no room for each of them */ group?: string[] };
const BESIDE = [[0, 0], [0, -16], [0, 16], [-22, 0], [22, 0], [-22, -16], [22, -16], [-22, 16], [22, 16], [0, -32], [0, 32], [-34, 0], [34, 0], [-34, -18], [34, -18], [-34, 18], [34, 18]] as const;
/** Where a race without room for its bib can stand: on its spot, or just off a bib that is already there */
const BY_A_BIB = [[0, 0], [0, 15], [-24, 0], [24, 0], [-24, 15], [24, 15]] as const;
/** Races this close on the screen become one dot with a number, and further away when there is no other room. */
const TOGETHER = 27, SQUEEZED = 60;
/** Decide which pins get a full label at this zoom so that labels never overlap. */
export function declutter(pins: Pin[], region: Region, w: number): Record<string, Placement> {
  const placed: [number, number, number, number][] = [];
  const clash = (b: [number, number, number, number], gap: number) =>
    placed.some((p) => b[0] < p[0] + p[2] + gap && b[0] + b[2] + gap > p[0] && b[1] < p[1] + p[3] + gap && b[1] + b[3] + gap > p[1]);
  const out: Record<string, Placement> = {};
  const groups: { x: number; y: number; keys: string[] }[] = [];
  const closest = (x: number, y: number, most: number) =>
    groups.map((g) => [Math.hypot(g.x - x, g.y - y), g] as const).filter(([d]) => d < most).sort((a, b) => a[0] - b[0])[0]?.[1];
  for (const pin of pins) {
    const { x, y } = project(pin.at, region, w);
    const box = (dy: number): [number, number, number, number] =>
      pin.kind === 'race' ? [x - pin.width / 2, y - pin.height, pin.width, pin.height] : [x - pin.width / 2, y + dy - pin.height / 2, pin.width, pin.height];
    const dy = pin.faded ? undefined : (pin.kind === 'race' ? [0] : [0, -1, 1, -2, 2].map((n) => Math.round(n * pin.height * 0.585))).find((d) => !clash(box(d), 1));
    if (dy !== undefined) {
      placed.push(box(dy));
      out[pin.key] = { shape: 'full', dy };
      continue;
    }
    // A friend with a picture keeps it when there is no room for the name, a little to the side if need be.
    const face = pin.kind === 'people' && !!pin.faces?.length && !pin.faded, s = pin.kind === 'race' ? 22 : face ? 28 : 12;
    const dot = ([right, down]: readonly [number, number]): [number, number, number, number] => [x + right - s / 2, y + down - s / 2, s, s];
    const race = pin.kind === 'race' && !pin.faded, joins = race && !pin.mine;
    const near = joins ? closest(x, y, TOGETHER) : undefined;
    const spot = near ? undefined : (face ? BESIDE : race ? BY_A_BIB : BESIDE.slice(0, 1)).find((d) => !clash(dot(d), 0));
    const host = joins && !spot ? near ?? closest(x, y, SQUEEZED) : undefined;
    if (host) {
      host.keys.push(pin.key);
      out[pin.key] = { shape: 'hidden', dy: 0 };
      continue;
    }
    if (!spot && !pin.mine && !(pin.priority > 800)) out[pin.key] = { shape: 'hidden', dy: 0 };
    else {
      const [dx, down] = spot ?? BESIDE[0];
      placed.push(dot([dx, down]));
      out[pin.key] = { shape: 'dot', dy: down, dx };
      if (joins) groups.push({ x: x + dx, y: y + down, keys: [pin.key] });
    }
  }
  for (const { keys } of groups) if (keys.length > 1) out[keys[0]].group = keys;
  return out;
}

/** What a tap on a dot with a number does: zoom in on its races, or list them when they are all in one place. */
export function openGroup(s: State, pins: Pin[], keys: string[]): { zoom: LatLon[] } | { city: string } {
  const all = pins.filter((p) => keys.includes(p.key)).map((p) => p.at), here = ({ latitude, longitude }: LatLon) => [latitude, longitude] as const;
  const far = Math.max(...all.map((p) => kmBetween(here(all[0]), here(p))));
  return far > 25 ? { zoom: all } : { city: raceCity(findRace(s, keys[0])!) };
}
