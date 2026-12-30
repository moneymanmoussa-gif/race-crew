import { CITIES } from './cities';
import { clubsByCity } from './club';
import { CLUBS } from './clubs';
import { isPast } from './dates';
import { allRaces, findRace, firstName, headcount, mapPeople, matches, ME } from './select';
import { TYPES, type Filter, type Person, type RaceType, type State } from './types';

export type Focus = { race?: string; person?: string };
export type LatLon = { latitude: number; longitude: number };
export type Pin = {
  key: string;
  /** `clubs` is every run club in one city */
  kind: 'race' | 'people' | 'clubs';
  at: LatLon;
  title: string;
  /** Read aloud in place of the title */
  label?: string;
  type?: RaceType;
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

const at = (lat: number, lon: number): LatLon => ({ latitude: lat, longitude: lon });
export const homeOf = (p: Person) => at(...(CITIES[p.home] ?? CITIES.Denver));

/** Every race bib and name tag for the map, most important first. */
export function pinsFor(s: State, filter: Filter, focus: Focus): Pin[] {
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
    const chars = Math.max(r.label.length * 8.6, TYPES[r.type].short.length * 7 + 14);
    pins.push({
      key: r.id, kind: 'race', at: at(r.lat, r.lon), title: r.label, type: r.type, target: r.id, count, mine,
      faded: !on, priority: (focused && on ? 1000 : 0) + (mine ? 500 : 0) + count * 10 - (on ? 0 : 900),
      width: Math.max(66, chars + 18), height: 50,
    });
  }

  const homes = new Map<string, Person[]>();
  for (const p of people) homes.set(p.home, [...(homes.get(p.home) ?? []), p]);
  for (const [city, all] of homes) {
    const who = focus.race
      ? all.filter((p) => p.races.some((x) => x.race === focus.race))
      : person
        ? all.filter((p) => p.id === person.id)
        : all.filter((p) => p.id === ME || filter === 'all' || filter === 'friends' || (filter === 'clubs' ? p.clubs.length > 0 : p.races.some((x) => shows(x.race))));
    if (!who.length && !focused) continue;
    const list = who.length ? who : all;
    const title = list.slice(0, 2).map(firstName).join(', ') + (list.length > 2 ? ` +${list.length - 2}` : '');
    const mine = list.some((p) => p.id === ME);
    pins.push({
      key: city, kind: 'people', at: homeOf(list[0]), title, target: (list.find((p) => p.id !== ME) ?? list[0]).id,
      count: list.length, mine, faded: !who.length,
      priority: (focused && who.length ? 900 : 0) + (mine ? 450 : 0) + 16 + list.length * 9 - (who.length ? 0 : 900),
      width: title.length * 7.6 + 22, height: 24,
    });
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
/** `dy` moves a name tag up or down, in points, to find it a clear spot beside its city. */
export type Placement = { shape: Shape; dy: number };
/** Decide which pins get a full label at this zoom so that labels never overlap. */
export function declutter(pins: Pin[], region: Region, w: number): Record<string, Placement> {
  const placed: [number, number, number, number][] = [];
  const clash = (b: [number, number, number, number], gap: number) =>
    placed.some((p) => b[0] < p[0] + p[2] + gap && b[0] + b[2] + gap > p[0] && b[1] < p[1] + p[3] + gap && b[1] + b[3] + gap > p[1]);
  const out: Record<string, Placement> = {};
  for (const pin of pins) {
    const { x, y } = project(pin.at, region, w);
    const box = (dy: number): [number, number, number, number] =>
      pin.kind === 'race' ? [x - pin.width / 2, y - pin.height, pin.width, pin.height] : [x - pin.width / 2, y + dy - pin.height / 2, pin.width, pin.height];
    const dy = pin.faded ? undefined : (pin.kind === 'race' ? [0] : [0, -14, 14, -28, 28]).find((d) => !clash(box(d), 1));
    if (dy !== undefined) {
      placed.push(box(dy));
      out[pin.key] = { shape: 'full', dy };
      continue;
    }
    const s = pin.kind === 'race' ? 22 : 12;
    const dot: [number, number, number, number] = [x - s / 2, y - s / 2, s, s];
    if (clash(dot, 0) && !pin.mine && !(pin.priority > 800)) out[pin.key] = { shape: 'hidden', dy: 0 };
    else {
      placed.push(dot);
      out[pin.key] = { shape: 'dot', dy: 0 };
    }
  }
  return out;
}
