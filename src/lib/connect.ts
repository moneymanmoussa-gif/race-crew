import { iso, midnight, monday, parse } from './dates';
import { dateOf } from './days';
import { planWeek, type Session } from './plan';
import { mainRace, me, ME, workouts } from './select';
import type { Activity, ExtraKind, State, Workout } from './types';
import { kindOf, tooQuick } from './workout';

// Where a workout from Garmin or Strava goes. Nothing here needs a phone, so the server can use the same rules.

/** Their names for the workouts we know. A walk, yoga or anything with a motor is left out. */
const SPORTS: [ExtraKind, RegExp][] = [
  ['run', /run/],
  ['ride', /ride|cycl|bik|bmx/],
  ['swim', /swim/],
  ['gym', /strength|weight|crossfit|hiit|highintensity|cardio|workout|indoorrow|stair|elliptical|fitness|hyrox/],
];
export function sportOf(name: string): ExtraKind | null {
  const word = name.toLowerCase().replace(/[^a-z]/g, '');
  return /motor|ebike/.test(word) ? null : SPORTS.find(([, x]) => x.test(word))?.[0] ?? null;
}

/** Why a workout was not added */
export type Left = 'off' | 'seen' | 'sport' | 'empty' | 'day' | 'twice' | 'full';
/** Where a workout went: a session of my plan, or the extra ones */
export type Landed = { id: string; kind: ExtraKind; day: string; log: Workout } & ({ race: string; week: string; i: number; title: string } | { race?: undefined });

const days = (a: string, b: string) => Math.abs(Math.round((+parse(a) - +parse(b)) / 864e5));
const within = (a: number, b: number, share: number) => Math.abs(a - b) <= Math.max(a, b) * share;

/** Did another app send this one already, or did I type it in? Apps measure a little differently, and people round. */
const same = (x: Workout, y: Workout) =>
  x.from !== y.from && (x.meters && y.meters ? within(x.meters, y.meters, 0.05) && (!x.secs || !y.secs || within(x.secs, y.secs, 0.25)) : !!x.secs && !!y.secs && within(x.secs, y.secs, 0.1));

/** At least half of what the plan asked for. A jog around the block is not the long run. */
const enough = (q: Session, w: Workout) => (q.miles && w.meters ? w.meters >= q.miles * 804.672 : q.mins && w.secs ? w.secs >= q.mins * 30 : true);

/** The numbers the server takes. Null when there is nothing left to log. */
function numbers(a: Activity, kind: ExtraKind): Workout | null {
  const fit = (n: number | null, low: number, high: number) => { const x = Math.round(n ?? 0); return x >= low && x <= high ? x : null; };
  const secs = fit(a.secs, 60, 172800), far = kind === 'gym' ? null : fit(a.meters, 50, 500000);
  // A lost signal can turn a run into a flight. The time is still good.
  const meters = tooQuick(kind, far, secs) ? null : far;
  return meters || secs ? { meters, secs, feel: null, note: null, from: a.source } : null;
}

/** Find the place for one workout, without changing anything. */
export function place(s: State, a: Activity, now = new Date()): Landed | Left {
  if (!s.links[a.source]) return 'off';
  if (s.seen.includes(a.id)) return 'seen';
  const kind = sportOf(a.sport), day = a.start.slice(0, 10);
  if (!kind) return 'sport';
  const log = numbers(a, kind);
  if (!log) return 'empty';
  // The server takes the last two months.
  if (day > iso(midnight(now)) || days(day, iso(midnight(now))) > 60) return 'day';
  const self = me(s);
  // A session from the plan may have been done a day early or late.
  if (workouts(s, self).some((w) => w.log && kindOf(w.title) === kind && days(w.day, day) <= (w.extra ? 0 : 1) && same(w.log, log))) return 'twice';

  const race = mainRace(s, self, parse(day)), week = monday(parse(day));
  if (race) {
    const key = `${race.id}|${week}`, done = s.done[key] ?? [];
    const [best] = planWeek(race, s.mine[race.id].level, parse(week)).sessions
      .map((q, i) => ({ q, i, off: days(dateOf(s, race, week, q), day) }))
      // One I ticked by hand today gets its numbers. Another day's is only taken while it is open.
      .filter(({ q, i, off }) => kindOf(q.title) === kind && !s.logs[`${key}|${i}`] && (off === 0 || (off === 1 && !done.includes(i))) && enough(q, log))
      .sort((x, y) => x.off - y.off);
    if (best) return { id: a.id, kind, day, log, race: race.id, week, i: best.i, title: best.q.title };
  }
  return s.extras.filter((x) => x.day === day).length >= 6 ? 'full' : { id: a.id, kind, day, log };
}

/** Put what an app sent where it belongs, oldest first. */
export function receive(s: State, list: Activity[], now = new Date()): { state: State; landed: Landed[]; left: Left[] } {
  const landed: Landed[] = [], left: Left[] = [];
  let state = s;
  for (const a of [...list].sort((x, y) => x.start.localeCompare(y.start))) {
    const to = place(state, a, now);
    if (to === 'off') { left.push(to); continue; }
    state = { ...state, links: { ...state.links, [a.source]: { last: now.toISOString() } }, seen: [...new Set([...state.seen, a.id])].slice(-1000) };
    if (typeof to === 'string') { left.push(to); continue; }
    landed.push(to);
    state = add(state, to, now);
  }
  return { state, landed, left };
}

function add(s: State, x: Landed, now: Date): State {
  const item = x.race ? `done|${x.race}|${x.week}|${x.i}` : `extra|${x.id}|${x.kind}`;
  // One I ticked by hand is in the feed already, maybe with high fives.
  const feed = s.feed.some((f) => f.who === ME && f.item === item)
    ? s.feed.map((f) => (f.who === ME && f.item === item ? { ...f, log: x.log } : f))
    : [{ who: ME, item, at: now.toISOString(), fives: [], comments: [], log: x.log }, ...s.feed];
  if (!x.race) return { ...s, feed, extras: [{ id: x.id, kind: x.kind, day: x.day, log: x.log }, ...s.extras].sort((a, b) => b.day.localeCompare(a.day)) };
  const key = `${x.race}|${x.week}`;
  return {
    ...s, feed,
    done: { ...s.done, [key]: [...new Set([...(s.done[key] ?? []), x.i])] },
    logs: { ...s.logs, [`${key}|${x.i}`]: x.log },
    // Training answers any nudge about this race.
    nudges: x.week === monday(now) ? s.nudges.filter((n) => n.race !== x.race) : s.nudges,
  };
}
