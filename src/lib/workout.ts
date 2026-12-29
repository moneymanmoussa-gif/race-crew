import type { ExtraKind, Source, Units, Workout } from './types';

export type Kind = 'run' | 'ride' | 'swim' | 'gym' | 'race';
/** What sort of session it is, from its title in the plan. */
export const kindOf = (title: string): Kind =>
  title === 'Race day' ? 'race' : /ride|bike/i.test(title) ? 'ride' : /swim/i.test(title) ? 'swim' : /run|repeats|shakeout/i.test(title) ? 'run' : 'gym';

/** Workouts outside the plan, by the name they get. kindOf turns these back into their kind. */
export const EXTRAS: Record<ExtraKind, string> = { run: 'Run', ride: 'Ride', swim: 'Swim', gym: 'Gym session' };
export const EXTRA_CHIPS = [['run', 'Run'], ['ride', 'Ride'], ['swim', 'Swim'], ['gym', 'Gym']] as const;

/** How it felt. The server stores the number, so keep the order. */
export const FEELS = [['1', 'Easy'], ['2', 'Strong'], ['3', 'Hard'], ['4', 'A struggle']] as const;
const FELT = ['', 'felt easy', 'felt strong', 'felt hard', 'a struggle'];
export const felt = (w: Workout) => FELT[w.feel ?? 0] ?? '';

export const APPS: Record<Source, string> = { garmin: 'Garmin', strava: 'Strava' };
/** "From Garmin", for a workout that added itself */
export const via = (w?: Workout | null) => (w?.from ? `From ${APPS[w.from]}` : '');

/** Meters in the unit people use for this kind of session: miles or km, and yards or meters in the pool. */
const size = (kind: Kind, units: Units) => (kind === 'swim' ? (units === 'mi' ? 0.9144 : 1) : units === 'mi' ? 1609.344 : 1000);
export const unitChips = (kind: Kind) => (kind === 'swim' ? ([['mi', 'Yards'], ['km', 'Meters']] as const) : ([['mi', 'Miles'], ['km', 'Km']] as const));
const amount = (meters: number, kind: Kind, units: Units, digits = 2) => Number((meters / size(kind, units)).toFixed(kind === 'swim' ? 0 : digits));
/** What to put back in the box when changing a workout */
export const typed = (meters: number | null, kind: Kind, units: Units) => (meters ? String(amount(meters, kind, units)) : '');

/** 8047 → "5 miles" */
export function distance(meters: number, kind: Kind, units: Units, digits?: number) {
  const n = amount(meters, kind, units, digits);
  const unit = kind === 'swim' ? (units === 'mi' ? 'yard' : 'meter') : units === 'mi' ? 'mile' : 'km';
  return `${n.toLocaleString('en-US')} ${unit}${unit === 'km' || n === 1 ? '' : 's'}`;
}

/** The distance box to meters. Null when empty, NaN when it is not a distance. */
export function readDistance(text: string, kind: Kind, units: Units): number | null {
  // "1,200" yards has a thousands comma. "5,2" km has a decimal one.
  const t = text.trim().replace(',', kind === 'swim' ? '' : '.');
  if (!t) return null;
  const m = /^\d{0,6}(\.\d*)?$/.test(t) && /\d/.test(t) ? Math.round(Number(t) * size(kind, units)) : NaN;
  return m >= 50 && m <= 500000 ? m : NaN;
}

/** 2650 → "44 min", 5000 → "1 h 23 min" */
export function span(secs: number) {
  const m = Math.max(1, Math.round(secs / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** Average pace for a run, or speed for a ride */
export function pace(w: Workout, kind: Kind, units: Units) {
  if (!w.meters || !w.secs || (kind !== 'run' && kind !== 'ride')) return '';
  const n = w.meters / size(kind, units);
  if (kind === 'ride') return `${((n / w.secs) * 3600).toFixed(1)} ${units === 'mi' ? 'mph' : 'km/h'}`;
  const each = Math.round(w.secs / n);
  return `${Math.floor(each / 60)}:${String(each % 60).padStart(2, '0')} a ${units === 'mi' ? 'mile' : 'km'}`;
}

/** Faster than the best in the world is a typing mistake. In meters a second. */
const LIMIT = { run: 7, ride: 20, swim: 2.3, gym: Infinity, race: Infinity };
export const tooQuick = (kind: Kind, meters: number | null, secs: number | null) => !!meters && !!secs && meters / secs > LIMIT[kind];

export const isEmpty = (w: Workout) => !w.meters && !w.secs && !w.feel && !w.note;

/** "5 miles · 44 min · 8:50 a mile · felt strong" */
export const brief = (w: Workout, kind: Kind, units: Units) =>
  [w.meters && distance(w.meters, kind, units), w.secs && span(w.secs), pace(w, kind, units), felt(w)].filter(Boolean).join(' · ');

const DID = { run: 'ran', ride: 'rode', swim: 'swam', gym: 'did', race: 'did' };
/** "Maya ran 5 miles in 44 min". Null when there is no distance or time to tell. */
export function headline(who: string, title: string, w: Workout, units: Units) {
  const kind = kindOf(title);
  // The time of "Swim and strength" is not just the swim.
  if (w.meters) return `${who} ${DID[kind]} ${distance(w.meters, kind, units)}${w.secs && !/ and /.test(title) ? ` in ${span(w.secs)}` : ''}`;
  if (!w.secs) return null;
  return kind === 'gym' || kind === 'race' || / and /.test(title) ? `${who} did ${title === EXTRAS.gym ? 'a gym session' : title} for ${span(w.secs)}` : `${who} ${DID[kind]} for ${span(w.secs)}`;
}

/** "9.2 miles run · 40 miles ridden · 2 h 10 min" */
export function totalsLine(list: { title: string; log: Workout | null }[], units: Units) {
  const sum = { run: 0, ride: 0, swim: 0, gym: 0, race: 0 };
  let secs = 0;
  for (const { title, log } of list) {
    sum[kindOf(title)] += log?.meters ?? 0;
    secs += log?.secs ?? 0;
  }
  const part = (kind: 'run' | 'ride' | 'swim', word: string) => (sum[kind] ? `${distance(sum[kind], kind, units, 1)} ${word}` : '');
  return [part('run', 'run'), part('ride', 'ridden'), part('swim', 'swum'), secs ? span(secs) : ''].filter(Boolean).join(' · ');
}
