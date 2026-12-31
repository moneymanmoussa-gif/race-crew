import { dateRange, isPast } from './dates';
import { clock } from './medals';
import { firstName, friendsOf, me, ME } from './select';
import { STAGES, type Person, type Race, type RaceType, type Rank, type Stage, type State } from './types';

// The puzzle medal: friends on the same race hold one medal together, a piece each. A piece clicks in when its owner finishes.

/** Someone with a piece. `rank` is the metal it is made of once they finish. */
export type Holder = { person: Person; stage: Stage; done: boolean; rank: Rank; secs: number | null };
/** More pieces than this are too small to tell apart. */
const MOST = 12;
export type Puzzle = { race: Race; /** Me first, then my friends by name, so a piece stays with the same person */ holders: Holder[]; /** Friends who did not get a piece, because there are too many */ more: number; /** There is room for one more */ open: boolean; past: boolean; done: number; whole: boolean };

/** The medal my friends and I hold together for a race. Null when I am not on it. */
export function puzzleOf(s: State, race: Race, now?: Date): Puzzle | null {
  if (!((s.mine[race.id]?.stage ?? 0) > 0)) return null;
  const past = isPast(race, now), end = race.end || race.start;
  const all = [me(s), ...friendsOf(s).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))].flatMap((person): Holder[] => {
    const stage = person.races.find((r) => r.race === race.id)?.stage ?? 0;
    if (!stage) return [];
    // Friends' medals come without the race, so they are found by what is on them.
    const medal = person.id === ME ? s.medals.find((m) => m.race === race.id) : person.medals.find((m) => m.type === race.type && m.name === race.name && m.date >= race.start && m.date <= end);
    return [{ person, stage, done: stage === 3 || !!medal, rank: medal?.rank || 1, secs: (medal?.shown ? medal.secs : null) ?? null }];
  });
  const holders = all.slice(0, MOST), done = holders.filter((h) => h.done).length;
  // Only whoever added a private race can bring in more people.
  return { race, holders, more: all.length - holders.length, open: !past && all.length < MOST && (!race.private || !!race.mine), past, done, whole: past && done === holders.length };
}
/** How many pieces it is cut in: one for everyone, and one for whoever is still missing */
export const cutIn = (p: Puzzle) => p.holders.length + Number(p.open);

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const many = (n: number) => `${COUNT[n] ?? n} ${n === 1 ? 'piece' : 'pieces'}`;
/** The title and the line under it */
export function puzzleWords(p: Puzzle): { title: string; text: string } {
  const n = p.holders.length;
  if (p.whole) return n === 1 ? { title: 'Your medal is whole', text: 'You did this one on your own. Next time, bring a friend.' } : { title: 'It’s whole', text: `All ${COUNT[n]} of you finished.` };
  if (p.past) return n === 1 ? { title: 'Your piece is still loose', text: 'Tap Finished on the race, and it clicks in.' } : { title: `${p.done} of ${n} pieces are in`, text: 'A piece clicks in when its owner taps Finished.' };
  return n === 1 ? { title: 'You hold the first piece', text: 'Every friend who joins this race gets one too.' } : { title: `One medal, ${many(n)}`, text: 'One for each of you. Yours clicks in when you finish.' };
}
/** What is next to someone's name */
export const pieceLine = (p: Puzzle, h: Holder) => (h.done ? ['Finished', clock(h.secs)].filter(Boolean).join(' in ') : p.past ? 'Not finished yet' : STAGES[h.stage]);

/** The words in steel on the picture, and the message that travels with it. Friends' names stay off, like on every picture. */
export function puzzleMessage(p: Puzzle, code = ''): { big: string; message: string } {
  const n = p.holders.length, { name, city } = p.race, add = code ? ` Get Race Crew and type in my friend code when you sign up: ${code}` : '';
  if (p.whole) return { big: n === 1 ? 'Finished' : `All ${COUNT[n]} of us`, message: n === 1 ? `I finished ${name}!` : `All ${COUNT[n]} of us finished ${name}. The medal is whole.` };
  if (p.past) return { big: `${p.done} of ${n}`, message: `${p.done} of ${n} pieces are in for ${name}.` };
  return p.open ? { big: 'Missing: you', message: `This medal is missing a piece, and it’s yours. ${name}, ${dateRange(p.race)}, ${city}. Are you in?${add}` }
    : { big: `${many(n)}`, message: `One medal, ${many(n)}: ${name}, ${dateRange(p.race)}.` };
}
/** For VoiceOver: who has a piece */
export const puzzleLabel = (p: Puzzle) => `The medal for ${p.race.name}, in ${many(cutIn(p))}. ${p.holders.map((h) => `${firstName(h.person)}${h.done ? ', in place' : ''}`).join('. ')}${p.open ? '. One is still free' : ''}.`;

// How it is cut

/** Where the pieces of each shape meet, from where to where it goes down, and how wide it is from the middle in the top, middle and bottom third */
const ROUND = { middle: [50, 50], tall: [2, 98], wide: [36, 48, 36] }, PICK = { middle: [50, 40], tall: [2, 88], wide: [46, 42, 23] };
const CUTS: Record<RaceType, { middle: number[]; tall: number[]; wide: number[] }> = {
  marathon: ROUND, hyrox: ROUND, full: PICK, mid: PICK, half: { middle: [50, 51], tall: [2, 97], wide: [35, 46, 46] },
  obstacle: { middle: [50, 44], tall: [4, 92], wide: [45, 41, 24] }, ultra: { middle: [50, 44], tall: [3, 85], wide: [48, 55, 48] },
};
/** Up to this many pieces meet in the middle. More are cut in three rows, like any jigsaw. */
const AROUND = 6;
const FAR = 95, OUT = 28;

type Point = [number, number];
const num = (n: number) => String(Math.round(n * 100) / 100);
const at = ([x, y]: Point) => `${num(x)} ${num(y)}`;
/** Every third point is on the line, and the two between pull it. */
const curve = (points: Point[]) => points.reduce((d, p, i) => d + (i % 3 === 1 ? 'C' : i ? ' ' : '') + at(p), '');
/** The same small odds and ends every time, because nobody saws with a ruler */
const odd = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

/** One cut from a to b, with knobs of size `r` at those distances along it. A knob reaches to the right of the way it goes, or to the left with a minus. */
function cut(a: Point, b: Point, knobs: { at: number; r: number }[]): Point[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / long, s = (b[1] - a[1]) / long, p = (u: number, v: number): Point => [a[0] + c * u - s * v, a[1] + s * u + c * v];
  const out: Point[] = [p(0, 0)];
  let from = 0;
  const straight = (to: number) => { out.push(p(from + (to - from) / 3, 0), p(from + ((to - from) * 2) / 3, 0), p(to, 0)); from = to; };
  for (const { at: u, r } of knobs) {
    const w = Math.abs(r);
    straight(u - w * 0.95);
    out.push(
      p(u - w * 0.4, 0), p(u - w * 0.28, r * 0.35), p(u - w * 0.55, r * 0.8),
      p(u - w * 1.15, r * 1.5), p(u - w * 0.75, r * 2.3), p(u, r * 2.3),
      p(u + w * 0.75, r * 2.3), p(u + w * 1.15, r * 1.5), p(u + w * 0.55, r * 0.8),
      p(u + w * 0.28, r * 0.35), p(u + w * 0.4, 0), p(u + w * 0.95, 0),
    );
    from = u + w * 0.95;
  }
  straight(long);
  return out;
}
const reversed = (points: Point[]) => [...points].reverse();

/** One piece: what it is cut to, its sawn edges, how far it is pulled out when it is loose, and its middle */
export type Piece = { d: string; edges: string; dx: number; dy: number; turn: number; at: Point };

/** Cut a medal in `n` pieces. The loop is on the first one. */
export function pieces(type: RaceType, n: number): Piece[] {
  const middle = CUTS[type].middle as Point;
  return n < 2 ? [{ d: 'M-60-60h220v220H-60z', edges: '', dx: 0, dy: 0, turn: 0, at: middle }] : n <= AROUND ? around(middle, n) : rows(type, n);
}

function around(middle: Point, n: number): Piece[] {
  const step = (Math.PI * 2) / n, r = Math.min(6.4, (step * OUT * 0.5) / 2.3), out = 3.4 / Math.sin(step / 2);
  const angles = Array.from({ length: n + 1 }, (_, i) => -Math.PI / 2 + (i - 0.5) * step + odd(i % n, n) * step * 0.05), to = (t: number, far: number): Point => [middle[0] + Math.cos(t) * far, middle[1] + Math.sin(t) * far];
  const cuts = Array.from({ length: n }, (_, i) => cut(middle, to(angles[i], FAR), [{ at: OUT + odd(i, n + 7) * 1.6, r }]));
  return cuts.map((a, i) => {
    const b = cuts[(i + 1) % n], wide = angles[i + 1] - angles[i], mid = angles[i] + wide / 2;
    const rim = [1, 2, 3, 4, 5].map((k) => `L${at(to(angles[i] + (wide * k) / 6, FAR * 1.4))}`).join('');
    return { d: `M${curve(a)}${rim}L${curve(reversed(b))}z`, edges: `M${curve(a)}M${curve(b)}`, dx: Math.cos(mid) * out, dy: Math.sin(mid) * out, turn: odd(i, 3) * 3, at: to(mid, n > 3 ? 34 : OUT) };
  });
}

function rows(type: RaceType, n: number): Piece[] {
  const { middle, tall: [top, bottom], wide } = CUTS[type], high = (bottom - top) / 3, sum = wide.reduce((a, b) => a + b);
  // Every row gets as many pieces as it is wide.
  const share = wide.map((w) => (w / sum) * n), count = share.map((x) => Math.max(1, Math.floor(x))), left = share.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; count.reduce((a, b) => a + b) < n; k++) count[left[k % 3][1]]++;
  const xs = count.map((c, y) => Array.from({ length: c + 1 }, (_, i) => (i === 0 ? -40 : i === c ? 140 : 50 - wide[y] + ((wide[y] * 2) / c) * i + odd(i + y * 5, n) * 1.4)));
  const ys = [-40, top + high, top + high * 2, 140], r = Math.min(4.2, (Math.min(...wide.map((w, i) => w / count[i])) * 2) / 5.4);
  // A cut across, with a knob between any two cuts that are far enough apart. All of it goes from left to right.
  const across = [1, 2].map((y) => {
    const stops = [50 - Math.min(wide[y - 1], wide[y]), ...xs[y - 1].slice(1, -1), ...xs[y].slice(1, -1), 50 + Math.min(wide[y - 1], wide[y])].sort((a, b) => a - b);
    return stops.slice(1).flatMap((x, i) => (x - stops[i] > r * 3 ? [{ at: (x + stops[i]) / 2 + 40, r: i % 2 ? r : -r }] : []));
  });
  const level = (y: number, from: number, to: number): Point[] => (y === 0 || y === 3 ? cut([from, ys[y]], [to, ys[y]], []) : cut([from, ys[y]], [to, ys[y]], across[y - 1].filter((k) => k.at - 40 > from && k.at - 40 < to).map((k) => ({ ...k, at: k.at - 40 - from }))));
  const down = (y: number, i: number): Point[] => cut([xs[y][i], ys[y]], [xs[y][i], ys[y + 1]], i === 0 || i === count[y] ? [] : [{ at: (y === 0 ? top + high * 0.55 : ys[y] + high * 0.5) - ys[y], r: (i + y) % 2 ? r : -r }]);
  const list = count.flatMap((c, y) => Array.from({ length: c }, (_, i): Piece => {
    const [x0, x1] = [xs[y][i], xs[y][i + 1]], over = level(y, x0, x1), under = level(y + 1, x0, x1), before = down(y, i), after = down(y, i + 1);
    const mid: Point = [(Math.max(x0, 50 - wide[y]) + Math.min(x1, 50 + wide[y])) / 2, top + high * (y + 0.5)];
    return {
      d: `M${curve(over)}L${curve(after)}L${curve(reversed(under))}L${curve(reversed(before))}z`, edges: `M${curve(over)}M${curve(after)}M${curve(under)}M${curve(before)}`,
      dx: (mid[0] - middle[0]) * 0.17, dy: (mid[1] - middle[1]) * 0.17, turn: odd(i + y * 5, 3) * 2.4, at: mid,
    };
  }));
  // The one under the loop goes first.
  const first = xs[0].findIndex((x) => x > 50) - 1;
  return [list[first], ...list.filter((_, i) => i !== first)];
}
