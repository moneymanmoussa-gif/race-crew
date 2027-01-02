import { isDays } from './days';
import { TYPES, type State } from './types';
import type { Workout } from './types';
import { APPS } from './workout';

type Bag = Record<string, unknown>;
const isBag = (x: unknown): x is Bag => typeof x === 'object' && x !== null && !Array.isArray(x);
const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
/** A list where every item is a thing with parts */
const bags = (x: unknown) => Array.isArray(x) && x.every(isBag);
const isLevel = (x: unknown) => x === 0 || x === 1 || x === 2;

/** A workout from an app we no longer work with stays, without the name of the app. */
const known = ({ from, ...w }: Workout): Workout => (from && from in APPS ? { ...w, from } : w);

/** Lists where one bad item would break a screen, and what a good one needs */
const GOOD: Partial<Record<keyof State, (x: Bag) => boolean>> = {
  extras: (x) => typeof x.id === 'string' && ['run', 'ride', 'swim', 'gym'].includes(x.kind as string) && isDay(x.day) && isBag(x.log),
  medals: (x) => typeof x.id === 'string' && (x.type as string) in TYPES && typeof x.name === 'string' && isDay(x.date),
  added: (x) => typeof x.id === 'string' && (x.type as string) in TYPES && typeof x.name === 'string' && isDay(x.start) && typeof x.lat === 'number' && typeof x.lon === 'number',
  people: (x) => typeof x.id === 'string' && typeof x.name === 'string' && bags(x.races) && bags(x.medals) && bags(x.extras) && Array.isArray(x.clubs) && Array.isArray(x.rests) && [x.done, x.gear, x.history, x.logs].every(isBag),
  feed: (x) => typeof x.who === 'string' && typeof x.item === 'string' && typeof x.at === 'string' && Array.isArray(x.fives) && bags(x.comments),
  posts: (x) => typeof x.id === 'string' && typeof x.who === 'string' && typeof x.text === 'string',
  callouts: (x) => [x.from, x.to, x.race, x.at].every((v) => typeof v === 'string') && [0, 1, 2].includes(x.answer as number),
  golden: (x) => Number.isInteger(x.n) && [x.code, x.used, x.who].every((v) => v === null || typeof v === 'string'),
  challenges: (x) => typeof x.id === 'string' && isDay(x.starts) && typeof x.weeks === 'number' && bags(x.board) && Array.isArray(x.asked),
  meets: (x) => typeof x.id === 'string' && isDay(x.day) && typeof x.time === 'string' && bags(x.going) && Array.isArray(x.asked),
};

/**
 * What this phone saved last time, on top of `blank`. A file that was cut off, comes from another version or lost a piece
 * must never keep the app from opening, so anything that does not fit is left out. Null when there is nothing to use.
 */
export function restore(raw: string | null, blank: State): State | null {
  let got: unknown;
  try { got = JSON.parse(raw ?? 'null'); } catch { return null; }
  if (!isBag(got)) return null;
  const out: Bag = { ...blank };
  for (const [key, like] of Object.entries(blank)) {
    const x = got[key];
    if (x === undefined || (x === null && like !== null)) continue;
    // Empty by default, like the main race: a word or a number
    if (like === null) { if (x === null || typeof x === 'string' || typeof x === 'number') out[key] = x; }
    else if (Array.isArray(like)) { if (Array.isArray(x)) { const good = GOOD[key as keyof State]; out[key] = good ? x.filter((y) => isBag(y) && good(y)) : x; } }
    else if (typeof x === typeof like && !Array.isArray(x)) out[key] = x;
  }
  const s = out as State;
  s.fived = Object.fromEntries(Object.entries(s.fived).filter(([, list]) => Array.isArray(list)));
  s.chats = Object.fromEntries(Object.entries(s.chats).filter(([, at]) => typeof at === 'string'));
  s.mine = Object.fromEntries(Object.entries(s.mine).filter(([, m]) => isBag(m) && [0, 1, 2, 3].includes(m.stage) && isLevel(m.level)));
  const good = (x: unknown) => Object.fromEntries(Object.entries(isBag(x) ? x : {}).filter(([k, v]) => isDay(k) && isDays(v))) as Record<string, string>;
  s.days = Object.fromEntries(Object.entries(s.days).filter(([, d]) => isBag(d)).map(([k, d]) => [k, { week: good(d.week), from: good(d.from) }]));
  s.done = Object.fromEntries(Object.entries(s.done).filter(([k, list]) => isDay(k.split('|')[1]) && Array.isArray(list)).map(([k, list]) => [k, list.filter(Number.isInteger)]));
  s.logs = Object.fromEntries(Object.entries(s.logs).filter(([k, w]) => isDay(k.split('|')[1]) && isBag(w)).map(([k, w]) => [k, known(w)]));
  s.extras = s.extras.map((x) => ({ ...x, log: known(x.log) }));
  s.links = Object.fromEntries(Object.entries(s.links).filter(([app]) => app in APPS));
  s.invitedBy = Object.fromEntries(Object.entries(s.invitedBy).filter(([, p]) => isBag(p) && typeof p.id === 'string' && typeof p.name === 'string'));
  s.goldenTo = Object.fromEntries(Object.entries(s.goldenTo).filter(([, name]) => typeof name === 'string'));
  s.cities = s.cities.filter((x) => typeof x === 'string');
  if (!isLevel(s.level)) s.level = 0;
  if (s.units !== 'mi' && s.units !== 'km') s.units = 'mi';
  if (s.push !== 'on' && s.push !== 'off') s.push = '';
  return s;
}
