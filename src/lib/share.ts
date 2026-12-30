import { dateRange, format, isPast, iso, monday, parse, toGo } from './dates';
import { LAKES, LAND, STATES } from './land';
import { arc, mercator, type LatLon } from './map-model';
import { best, clock, STANDARDS, typeRank } from './medals';
import { lastWeeks, mainRace, me, myCommitted, streak, weekOf, workouts } from './select';
import type { Medal, Race, Rank, State } from './types';
import { kindOf, totalsLine, type Kind } from './workout';

/** What goes on a picture, and the message that travels with it. Friends' names never do. */
export type Words = { strip: string; big: string; lines: string[]; message: string; rank: Rank };

export const withCode = (message: string, code: string) => (code ? `${message} My Race Crew friend code is ${code}.` : message);

export function raceWords(s: State, race: Race, code = '', now?: Date): Words {
  const paid = (s.mine[race.id]?.stage ?? 0) > 1, past = isPast(race, now);
  const when = format(parse(race.start), { month: 'long', day: 'numeric' });
  return {
    strip: race.name, big: past ? 'I did it' : paid ? 'I’m registered' : 'I’m in', rank: 0,
    lines: [`${dateRange(race)} · ${race.city}`, past ? '' : toGo(race, now)].filter(Boolean),
    message: withCode(past ? `I did ${race.name}!` : `I’m in for ${race.name} on ${when}. Who’s coming with me?`, code),
  };
}

/** Asks friends along, with the way to find me */
export const crewWords = (race: Race, code: string) =>
  `I’m in for ${race.name}, ${dateRange(race)}, ${race.city}. Come train for it with me on Race Crew?${code ? ` Type in my friend code when you sign up: ${code}` : ''}`;

export function medalWords(s: State, medal: Medal, showTime: boolean, code = ''): Words {
  const time = showTime ? clock(medal.secs) : '';
  const pb = !!time && s.medals.filter((m) => m.type === medal.type && m.secs).length > 1 && best(medal.type, s.medals)?.id === medal.id;
  return {
    strip: medal.name, big: time || 'Finisher', rank: STANDARDS[medal.type] ? medal.rank : typeRank(medal.type, s.medals),
    lines: [format(parse(medal.date), { month: 'long', day: 'numeric', year: 'numeric' }), pb ? 'Personal best' : ''].filter(Boolean),
    message: withCode(`I finished ${medal.name}${time ? ` in ${time}` : ''}!`, code),
  };
}

/** What I did on each day of this week, Monday first */
export function weekDays(s: State, now?: Date): Kind[][] {
  const start = parse(monday(now)), days: Kind[][] = Array.from({ length: 7 }, () => []);
  for (const w of workouts(s, me(s)).filter((w) => w.week === monday(now))) days[Math.max(0, Math.min(6, Math.round((+parse(w.day) - +start) / 864e5)))].push(kindOf(w.title));
  return days;
}

/** Null when nothing is done yet this week. */
export function weekWords(s: State, code = '', now?: Date): Words | null {
  const self = me(s), start = monday(now);
  const list = workouts(s, self).filter((w) => w.week === start);
  if (!list.length) return null;
  const n = list.length, race = mainRace(s, self, now), [done, goal] = weekOf(s, self, now);
  const run = race ? streak(lastWeeks(s, self, race, now)) : 0;
  const end = parse(start);
  end.setDate(end.getDate() + 6);
  return {
    strip: `My week, ${format(parse(start))} to ${format(parse(iso(end)))}`, big: String(n), rank: 0,
    lines: [
      n === 1 ? 'workout done' : 'workouts done', totalsLine(list, s.units),
      goal > 0 && done >= goal ? `Week goal hit${run > 1 ? `, ${run} weeks in a row` : ''}` : '',
      race ? `Training for ${race.name}` : '',
    ].filter(Boolean),
    message: withCode(`${n} ${n === 1 ? 'workout' : 'workouts'} done this week${race ? `, training for ${race.name}` : ''}.`, code),
  };
}

// The little map on a race picture

const WORLD = 20000;
const x = (lon: number) => ((lon + 180) / 360) * WORLD;
const y = (lat: number) => WORLD / 2 - (mercator(lat) / 360) * WORLD;

type Shape = { d: string; box: [number, number, number, number] };
/** Cut an outline into its separate shapes, each with the box it fits in. */
function shapes(path: string): Shape[] {
  return (path.match(/M[^M]*/g) ?? []).map((d) => {
    const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    let [px, py] = n;
    const box: Shape['box'] = [px, py, px, py];
    for (let i = 2; i + 1 < n.length; i += 2) {
      px += n[i];
      py += n[i + 1];
      box[0] = Math.min(box[0], px); box[1] = Math.min(box[1], py);
      box[2] = Math.max(box[2], px); box[3] = Math.max(box[3], py);
    }
    return { d, box };
  });
}
let cut: { land: Shape[]; lakes: Shape[]; states: Shape[] } | undefined;

export type Drawing = {
  land: string; lakes: string; states: string;
  /** Moves the outlines into place: scale, then shift */
  k: number; dx: number; dy: number;
  line: string;
  home: { x: number; y: number }; race: { x: number; y: number };
  /** The labels cover the whole way, so there is no line to draw */
  near: boolean;
};

/** Everything needed to draw a line from home to a race on a map `w` by `h` points big. */
export function drawing(home: LatLon, race: LatLon, w: number, h: number): Drawing {
  cut ??= { land: shapes(LAND), lakes: shapes(LAKES), states: shapes(STATES) };
  const pts: [number, number][] = [];
  for (const p of arc(home, race)) {
    let px = x(p.longitude);
    // Keep going the same way when the line crosses the date line.
    const last = pts.at(-1)?.[0];
    if (last !== undefined) px += Math.round((last - px) / WORLD) * WORLD;
    pts.push([px, y(p.latitude)]);
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Room at the sides for the labels, and on top for the race bib that stands on its spot.
  const side = 66, top = 78, foot = 34;
  const k = Math.min((w - side * 2) / (x1 - x0), (h - top - foot) / (y1 - y0), w / 1500);
  const dx = w / 2 - ((x0 + x1) / 2) * k, dy = (top + h - foot) / 2 - ((y0 + y1) / 2) * k;
  const seen = (list: Shape[]) => list.filter(({ box }) => box[2] * k + dx > 0 && box[0] * k + dx < w && box[3] * k + dy > 0 && box[1] * k + dy < h).map((s) => s.d).join('');
  const spot = ([px, py]: [number, number]) => ({ x: px * k + dx, y: py * k + dy });
  const from = spot(pts[0]), to = spot(pts.at(-1)!);
  return {
    land: seen(cut.land), lakes: seen(cut.lakes), states: seen(cut.states), k, dx, dy, home: from, race: to,
    near: Math.hypot(from.x - to.x, from.y - to.y) < 50,
    line: pts.map((p, i) => { const q = spot(p); return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join(''),
  };
}

export const canShareRace = (s: State, race: Race) => myCommitted(s).some((r) => r.id === race.id);
