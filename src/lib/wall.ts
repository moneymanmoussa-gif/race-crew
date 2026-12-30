import { best, STANDARDS, typeRank } from './medals';
import { findRace } from './select';
import { withCode } from './share';
import { TYPES, type Medal, type RaceType, type Rank, type State } from './types';

// The medal wall: every medal someone chose to show, in one picture made for posting.

/** One medal as it hangs there. */
export type Hung = Pick<Medal, 'id' | 'type' | 'name' | 'date' | 'secs'> & { rank: Rank };

const KINDS = Object.keys(TYPES) as RaceType[];

/** My medals for the wall, best first. Hidden ones stay off, and so do private races, because the picture gets posted. */
export function hung(s: State): Hung[] {
  const open = s.medals.filter((m) => m.shown && !findRace(s, m.race ?? '')?.private);
  // Courses without time ranks take the metal of that whole kind, like in the race log.
  const list = open.map((m): Hung => ({ id: m.id, type: m.type, name: m.name, date: m.date, secs: m.secs, rank: STANDARDS[m.type] ? m.rank : typeRank(m.type, open) }));
  list.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  // Within one metal the best of each kind comes first, so the top rail shows different races.
  const lead = new Set(KINDS.map((k) => (best(k, open) ?? list.find((m) => m.type === k))?.id));
  return list.sort((a, b) => b.rank - a.rank || Number(lead.has(b.id)) - Number(lead.has(a.id)));
}

/** How many of each kind of race, with the best time when there is one to show. */
export function totals(list: Hung[], times: boolean) {
  return KINDS.flatMap((type) => {
    const of = list.filter((m) => m.type === type), secs = of.flatMap((m) => (times && m.secs ? [m.secs] : []));
    return of.length ? [{ type, n: of.length, kind: `${TYPES[type].name.toLowerCase()}${of.length > 1 ? 's' : ''}`, best: secs.length ? Math.min(...secs) : 0 }] : [];
  });
}

/** "2022 to 2026" */
export function years(list: Hung[]) {
  const all = list.map((m) => m.date.slice(0, 4)).sort();
  return all[0] === all.at(-1) ? all[0] ?? '' : `${all[0]} to ${all.at(-1)}`;
}

/** The message that travels with the picture */
export function wallMessage(list: Hung[], code = '') {
  const parts = totals(list, false).map((t) => `${t.n} ${t.kind}`), last = parts.pop();
  return withCode(list.length === 1 ? `My first medal is up: ${list[0].name}!` : `${list.length} races finished: ${parts.length ? `${parts.join(', ')} and ` : ''}${last}.`, code);
}

// Where everything hangs. The picture is 360 wide and 640 tall here, the shape of a story, and is drawn bigger later.

export const WALL = { w: 360, h: 640 };
/** Under a medal: nothing, its time, or its time and name */
export type Label = 0 | 1 | 2;
export type Rail = { y: number; size: number; ribbon: number; label: Label; xs: number[] };

const TOP = 170, FOOT = 596, WIDE = 324;
const BELOW = [0, 18, 40];
/** A medal smaller than this has no room for that label. */
const LEAST = [0, 46, 74];
const SHORTEST = 0.45, LONGEST = 1.15;

/** Spread medals over a rail. They only overlap when there is no other way. */
function spread(n: number, size: number, most: number) {
  const step = n > 1 ? Math.min(most, (WIDE - size) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => WALL.w / 2 + (i - (n - 1) / 2) * step);
}

/** Share medals out over rails. A shorter one goes on top. */
const share = (n: number, rails: number) => Array.from({ length: rails }, (_, i) => Math.floor((n + i) / rails));

/** Hang `n` medals of `kinds` kinds of race. The best three get the top rail to themselves, as big as they can be. */
export function hang(n: number, kinds: number): { rails: Rail[]; board: number } {
  // With up to three, the medals say it all and need no numbers below.
  const board = FOOT - (n > 3 ? Math.ceil(kinds / 4) * 40 : 0);
  const room = board - TOP - (n > 3 ? 12 : 0);
  if (n <= 3) {
    const size = [172, 142, 102][n - 1], tall = size + 58, ribbon = Math.min(room - tall, size * 2.4);
    return { board, rails: [{ y: TOP + (room - tall - ribbon) / 2, size, ribbon, label: 2, xs: spread(n, size, size * 1.12) }] };
  }
  const lead = n === 4 ? 2 : 3, size = n <= 12 ? 94 : n <= 30 ? 86 : 76, rest = n - lead;
  const left = room - size * (1 + SHORTEST) - BELOW[2] - 6;
  let pick = { size: 0, rails: 1, label: 0 as Label }, worth = 0;
  for (let rails = 1; rails <= rest; rails++) {
    const most = Math.ceil(rest / rails);
    for (const label of [2, 1, 0] as const) {
      const wide = label ? WIDE / most / 1.07 : WIDE / ((most - 1) * 0.84 + 1);
      const tall = (left / rails - BELOW[label]) / (1.1 + SHORTEST);
      const fits = Math.min(wide, tall, size);
      // A time under it is worth more than a slightly bigger medal.
      if (fits >= LEAST[label] && fits * (1 + label * 0.3) > worth) {
        pick = { size: fits, rails, label };
        worth = fits * (1 + label * 0.3);
      }
    }
  }
  // Whatever height is left goes into longer ribbons.
  const used = size + BELOW[2] + 6 + pick.rails * (pick.size * 1.1 + BELOW[pick.label]);
  const stretch = Math.min(LONGEST, (room - used) / (size + pick.rails * pick.size));
  const spare = room - used - stretch * (size + pick.rails * pick.size);
  const first: Rail = { y: TOP + spare / 2, size, ribbon: size * stretch, label: 2, xs: spread(lead, size, lead === 2 ? 156 : 112) };
  let y = first.y + size * (1 + stretch) + BELOW[2] + 6;
  return {
    board,
    rails: [first, ...share(rest, pick.rails).map((many): Rail => {
      const rail = { y, size: pick.size, ribbon: pick.size * stretch, label: pick.label, xs: spread(many, pick.size, pick.size * 1.66) };
      y += pick.size * (1.1 + stretch) + BELOW[pick.label];
      return rail;
    })],
  };
}

/** What a wall can look like, for someone who has no medals yet. Made up, and marked as an example on the picture. */
export const EXAMPLE: Hung[] = ([
  ['marathon', 4, 'City Marathon', '2026-10-11', 9874], ['half', 3, 'Riverside Half', '2026-04-19', 5718], ['hyrox', 3, 'Hybrid Race Finals', '2026-11-14', 4182],
  ['marathon', 3, 'Harbor Marathon', '2025-10-12', 11906], ['half', 2, 'Spring Half', '2025-04-06', 6544], ['hyrox', 2, 'Winter Hybrid Race', '2025-01-25', 4903],
  ['obstacle', 2, 'Mud and Mountain', '2024-08-17', null], ['obstacle', 2, 'Summer Obstacle Run', '2024-06-08', null], ['obstacle', 2, 'Canyon Climb', '2023-09-23', null],
  ['ultra', 1, 'Pine Ridge 50K', '2024-05-04', 20340], ['half', 1, 'My First Half', '2022-09-18', 8052],
] as const).map(([type, rank, name, date, secs], i) => ({ id: `example-${i}`, type, rank, name, date, secs }));
