import letters from './letters.json';

// Words drawn as outlines instead of text, so a medal or a picture looks the same on every phone.
// scripts/build-letters.js writes letters.json: capitals and digits of six typefaces on a grid of 360, each point counted from the one before.

type Font = { cap: number; glyphs: Record<string, string>; kern: Record<string, number> };
export type Face = keyof typeof letters;
export const FACES = letters as Record<Face, Font>;

const GRID = 360, SPACE = 90;
type Move = [command: string, points: number[]];
const seen = new Map<string, Move[]>();

/** One letter as a list of steps from its own corner */
function trace(face: Face, ch: string): Move[] {
  const had = seen.get(face + ch);
  if (had) return had;
  const out: Move[] = [];
  let x = 0, y = 0, fromX = 0, fromY = 0;
  for (const [, c, list] of FACES[face].glyphs[ch].replace(/^\d+/, '').matchAll(/([mlhvqcz])([^mlhvqcz]*)/g)) {
    if (c === 'z') {
      out.push(['Z', []]);
      [x, y] = [fromX, fromY];
      continue;
    }
    const v = (list.match(/-?\d+/g) ?? []).map(Number), step = { m: 2, l: 2, h: 1, v: 1, q: 4, c: 6 }[c]!;
    for (let i = 0; i < v.length; i += step) {
      if (c === 'h' || c === 'v') {
        if (c === 'h') x += v[i]; else y += v[i];
        out.push(['L', [x, y]]);
        continue;
      }
      const p = v.slice(i, i + step).map((n, j) => n + (j % 2 ? y : x));
      [x, y] = p.slice(-2);
      if (c === 'm') [fromX, fromY] = [x, y];
      out.push([c === 'm' ? 'M' : c.toUpperCase(), p]);
    }
  }
  seen.set(face + ch, out);
  return out;
}

const wide = (face: Face, ch: string) => (ch === ' ' ? SPACE : parseInt(FACES[face].glyphs[ch], 10));
const kern = (face: Face, a: string, b: string) => FACES[face].kern[a + b] ?? 0;

/** The words in capitals, with only the letters this typeface has. É turns into E when there is no É, and 東京 into nothing. */
export function spell(face: Face, text: string) {
  const has = (ch: string) => ch === ' ' || !!FACES[face].glyphs[ch];
  return [...text.toUpperCase().replace(/[–—]/g, '-')].map((ch) => (has(ch) ? ch : [...ch.normalize('NFD')].filter(has).join(''))).join('').replace(/\s+/g, ' ').trim();
}

/** How wide words are at a size, with `gap` between letters */
export function measure(face: Face, text: string, size: number, gap = 0) {
  const c = [...text];
  return c.reduce((sum, ch, i) => sum + (wide(face, ch) + (i ? kern(face, c[i - 1], ch) : 0)) * (size / GRID) + (i ? gap : 0), 0);
}
/** How tall its capitals are at a size */
export const capital = (face: Face, size: number) => (size / GRID) * FACES[face].cap;
/** The biggest size at which words fit a space. `tall` is the height of the capitals. */
export const sizeFor = (face: Face, text: string, room: number, tall: number, gap = 0) =>
  Math.max(0.1, Math.min((tall / FACES[face].cap) * GRID, (room - gap * (text.length - 1)) / Math.max(0.01, measure(face, text, 1))));

const short = (v: number) => String(Math.round(v * 100) / 100);
/** Words on one line, standing on `y`. `anchor` is where `x` is: 0 at the start, 0.5 in the middle, 1 at the end. `turn` in degrees around that point. */
export function line(face: Face, text: string, size: number, x: number, y: number, { gap = 0, turn = 0, anchor = 0.5 } = {}) {
  const k = size / GRID, a = (turn * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), c = [...text];
  let at = -measure(face, text, size, gap) * anchor, d = '';
  c.forEach((ch, i) => {
    if (i) at += gap + kern(face, c[i - 1], ch) * k;
    if (ch !== ' ') {
      for (const [command, p] of trace(face, ch)) {
        d += command;
        for (let j = 0; j < p.length; j += 2) {
          const px = at + p[j] * k, py = p[j + 1] * k;
          d += `${j ? ' ' : ''}${short(x + px * cos - py * sin)} ${short(y + px * sin + py * cos)}`;
        }
      }
    }
    at += wide(face, ch) * k;
  });
  return d;
}
