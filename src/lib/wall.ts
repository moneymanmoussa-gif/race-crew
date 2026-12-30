import { STANDARDS, typeRank } from './medals';
import { findRace } from './select';
import { withCode } from './share';
import { TYPES, type Medal, type RaceType, type Rank, type State } from './types';

// The medal wall: every medal someone chose to show, on a steel hanger with their name on it, in one picture made for posting.

/** One medal as it hangs there. The city picks the drawing on it. */
export type Hung = Pick<Medal, 'id' | 'type' | 'name' | 'date' | 'secs'> & { rank: Rank; city?: string };

const KINDS = Object.keys(TYPES) as RaceType[];

/** My medals for the wall, newest first. Hidden ones stay off, and so do private races, because the picture gets posted. */
export function hung(s: State): Hung[] {
  const open = s.medals.filter((m) => m.shown && !findRace(s, m.race ?? '')?.private);
  return open.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)).map((m) => ({
    id: m.id, type: m.type, name: m.name, date: m.date, secs: m.secs, city: findRace(s, m.race ?? '')?.city,
    // Courses without time ranks take the metal of that whole kind, like in the race log.
    rank: STANDARDS[m.type] ? m.rank : typeRank(m.type, open),
  }));
}

/** How many of each kind of race, with the best time when there is one to show. */
export function totals(list: Hung[], times: boolean) {
  return KINDS.flatMap((type) => {
    const of = list.filter((m) => m.type === type), secs = of.flatMap((m) => (times && m.secs ? [m.secs] : []));
    return of.length ? [{ type, n: of.length, kind: `${TYPES[type].name.toLowerCase()}${of.length > 1 ? 's' : ''}`, best: secs.length ? Math.min(...secs) : 0 }] : [];
  });
}

/** The message that travels with the picture */
export function wallMessage(list: Hung[], code = '') {
  const parts = totals(list, false).map((t) => `${t.n} ${t.kind}`), last = parts.pop();
  return withCode(list.length === 1 ? `My first medal is up: ${list[0].name}!` : `${list.length} races finished: ${parts.length ? `${parts.join(', ')} and ` : ''}${last}.`, code);
}

// Where everything hangs. The picture is 360 wide and 640 tall here, the shape of a story, and is drawn bigger later.

export const WALL = { w: 360, h: 640 };
/** The steel bar under the name: where it starts and how thick it is */
export const BAR = { y: 116, thick: 8 };
/** Up to this many races are listed by name under the medals. With more, the list counts them by kind. */
export const LISTED = 12;
/** How far the loop sticks out above a medal, as part of its size */
export const LOOP = 0.07;
const EDGE = 12, FOOT = 602, BETWEEN = 12;

/** One medal: `x` is the middle of its ribbon, `y` the bar it hangs on, `long` its ribbon and `size` how wide it is. */
export type Spot = { x: number; y: number; long: number; size: number; tilt: number; /** The part of the ribbon that is not behind another medal */ seen: [number, number] };
export type Plan = { bars: number[]; spots: Spot[]; list: { y: number; columns: 1 | 2; tall: number } };

/** Which height the next ribbon gets. It goes up and down, so medals that hang side by side do not cover each other. */
const STEPS: Record<number, number[]> = { 1: [0], 2: [0, 1], 3: [1, 0, 2], 4: [1, 3, 0, 2], 5: [2, 4, 1, 3, 0] };
/** The same small odds and ends every time, because nobody hangs medals with a ruler */
const nudge = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

/** Hang `n` medals, with `lines` lines of text below: on as many bars and at as many heights as keep them biggest. */
export function hang(n: number, lines: number): Plan {
  const columns = lines > 3 ? 2 : 1, tall = columns === 1 ? 21 : n > LISTED ? 17 : 14.5, listTop = FOOT - Math.ceil(lines / columns) * tall;
  const top = BAR.y + BAR.thick, room = listTop - 16 - top, across = WALL.w - EDGE * 2;
  let pick = { size: 0, bars: 1, steps: 1 };
  for (let bars = 1; bars <= 8; bars++) {
    for (let steps = 1; steps <= 5; steps++) {
      const most = Math.ceil(n / bars), high = room / bars - (bars > 1 ? BETWEEN : 0);
      if (steps > most) break;
      // Two medals at the same height may just touch. The ones between them hang higher or lower.
      const q = steps / (0.985 * Math.max(1, most - 1)), wide = most === 1 ? across : (q / (1 + q)) * across;
      const size = Math.min(wide, high / (0.36 + (steps - 1) * 0.9 + 1 + LOOP), n === 1 ? 200 : n === 2 ? 164 : 152);
      // Another bar has to be worth it.
      if (size > pick.size * (bars > pick.bars ? 1.15 : 1.02)) pick = { size, bars, steps };
    }
  }
  const { size, bars } = pick, each = room / bars, high = each - (bars > 1 ? BETWEEN : 0), spots: Spot[] = [], ys: number[] = [];
  for (let b = 0, k = 0; b < bars; b++) {
    const many = Math.floor((n + b) / bars), y = top + each * b, steps = Math.min(pick.steps, many), from = spots.length;
    ys.push(y);
    const step = steps > 1 ? Math.min(size * 1.02, (high - size * (1.36 + LOOP)) / (steps - 1)) : 0;
    // The shortest ribbon still shows its colors. Whatever height is left makes all of them longer.
    const first = Math.min(high - size * (1 + LOOP) - step * (steps - 1), size * (n < 4 ? 1.1 : 0.95)) - Math.min(4, size * 0.04);
    for (let i = 0; i < many; i++, k++) {
      const x = many > 1 ? EDGE + size / 2 + ((across - size) * i) / (many - 1) : WALL.w / 2;
      spots.push({ x, y, size, long: first + step * STEPS[steps][i % steps] + nudge(k, 1) * Math.min(4, size * 0.04), tilt: nudge(k, 2) * 2, seen: [0, 0] });
    }
    for (const s of spots.slice(from)) s.seen = free(s, spots.slice(from));
  }
  return { bars: ys, spots, list: { y: listTop, columns, tall } };
}

/** The longest part of a ribbon with no other medal in front of it. Shorter ribbons hang in front of longer ones. */
function free(s: Spot, all: Spot[]): [number, number] {
  let from = 0, best: [number, number] = [0, 0];
  const end = s.long - s.size * LOOP;
  for (const o of all.filter((o) => o.long < s.long && Math.abs(o.x - s.x) < o.size * 0.56).sort((a, b) => a.long - b.long)) {
    const to = Math.min(end, o.long - o.size * LOOP);
    if (to - from > best[1] - best[0]) best = [from, to];
    from = Math.max(from, o.long + o.size);
  }
  return end - from > best[1] - best[0] ? [from, end] : best;
}

/** What a wall can look like, for someone who has no medals yet. Made up, and marked as an example on the picture. */
export const EXAMPLE: Hung[] = ([
  ['marathon', 4, 'Lighthouse Marathon', '2026-10-11', 9874], ['half', 3, 'Old Town Half', '2026-04-19', 5718], ['hyrox', 3, 'City Hybrid Race', '2025-11-14', 4182],
  ['ultra', 1, 'Summit 50K', '2025-08-16', 20340], ['marathon', 2, 'Harbor Marathon', '2025-05-12', 14906], ['obstacle', 2, 'Canyon Climb', '2024-09-21', null],
  ['full', 2, 'Palm Coast Triathlon', '2024-06-08', 43900], ['half', 1, 'Lakeside Half', '2023-10-08', 8052], ['half', 1, 'Desert Half', '2022-02-20', 8410],
] as const).map(([type, rank, name, date, secs], i) => ({ id: `example-${i}`, type, rank, name, date, secs }));
