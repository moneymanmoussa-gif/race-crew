import type { RaceType, Rank } from '../types';
import { INK, LIGHT, o, type Ink } from './ink';
import { capital, line, measure, sizeFor } from './lettering';
import type { Look } from './places';
import { SCENES } from './scenes';

// Puts a medal together in a square of 100: metal, drawing, name plate. Flat colors and hard edges, like enamel.

/** One thing to draw: filled, drawn as a line, or both */
export type Paint = { d: string; fill?: string; line?: string; w?: number; dash?: string };
export type Art = {
  /** The loop, the metal and its thickness */
  back: Paint[];
  /** What the drawing is cut to */
  field: string; sky: string;
  /** The drawing, and where it goes: right, down, scale */
  scene: Paint[]; at: [number, number, number]; ground: Paint;
  /** The rim, the plate and its words */
  front: Paint[];
};

/** The metal, its shaded side and its raised lines, by rank. Elite is black with gold. */
export const METAL: Record<Rank, { base: string; dark: string; light: string }> = {
  0: { base: '#b9bfce', dark: '#969db0', light: '#e3e6ee' }, 1: { base: '#a5673a', dark: '#6f4122', light: '#e9b98c' }, 2: { base: '#a3abb6', dark: '#6d7582', light: '#eef1f4' },
  3: { base: '#c8952a', dark: '#8b6212', light: '#f8dc8c' }, 4: { base: '#2a2c33', dark: '#0e0f13', light: '#e8c25f' },
};

type Shape = { outline: string; field: string; /** Where the plate starts */ plate: number; full: Art['at']; /** Without the plate the drawing sits lower */ bare: Art['at'] };
/** Every kind of race has its own shape, so a wall is not a row of coins. */
const ROUND: Shape = { outline: o(50, 50, 48), field: o(50, 50, 41), plate: 66, full: [0, 0, 1], bare: [0, 9, 1] };
const PICK: Shape = { outline: 'M50 99C36 90 3 52 3 25 3 9 27 2 50 2s47 7 47 23c0 27-33 65-47 74z', field: 'M50 90C39 82 10.5 48 10.5 26 10.5 14 31 9 50 9s39.5 5 39.5 17c0 22-28.5 56-39.5 64z', plate: 54, full: [9, 0, 0.82], bare: [6, 5, 0.88] };
export const SHAPES: Record<RaceType, Shape> = {
  marathon: ROUND, full: PICK, mid: PICK,
  half: { outline: 'M4 92V48C4 20 24 2 50 2s46 18 46 46v44a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', field: 'M11 89V48C11 24 28 9 50 9s39 15 39 39v41a1.5 1.5 0 0 1-1.5 1.5h-75A1.5 1.5 0 0 1 11 89z', plate: 65, full: [0, 0, 1], bare: [0, 11, 1] },
  hyrox: { outline: 'M31 2h38l29 29v38L69 98H31L2 69V31z', field: 'M34 9h32l25 25v32L66 91H34L9 66V34z', plate: 66, full: [0, 0, 1], bare: [0, 10, 1] },
  obstacle: { outline: 'M6 9c15 3 30 1 44-7 14 8 29 10 44 7 4 36-3 70-44 90C9 79 2 45 6 9z', field: 'M12.5 16c13 2 26 0 37.5-6 11.5 6 24.5 8 37.5 6 2 31-5 58-37.5 75C17.5 74 10.5 47 12.5 16z', plate: 60, full: [6, 1, 0.88], bare: [5, 7, 0.9] },
  // Finishers of the big mountain ultras get a belt buckle.
  ultra: { outline: 'M10 3H90c1.5 7 7 12 15 13V72c-8 1-13.5 6-15 13H10C8.5 78 3 73-5 72V16C3 15 8.5 10 10 3z', field: 'M15 9.5H85c2 5.5 7 10 13.5 12V67C92 69 87 73 85 78.5H15C13 73 8 69 1.5 67V21C8 19 13 15 15 9.5z', plate: 52, full: [-5, -1, 1.1], bare: [-3, 3, 1.06] },
};

/** The frame around a photo of the real medal: always round, and thinner, because the photo already has a rim. */
export const FRAME = { outline: ROUND.outline, field: o(50, 50, 44) };

const LOOP = 'M31-3.5A3.5 3.5 0 0 1 34.5-7h31a3.5 3.5 0 0 1 3.5 3.5V6H31z', SLOT = 'M36-3.5h28v4H36z', TALL = 14.5;

const paints = new Map<string, Paint[]>();
/** The lines of a drawing, ready to paint */
function painted(name: string) {
  let out = paints.get(name);
  if (!out) {
    out = SCENES[name].draw.map((text) => {
      const at = text.indexOf(' '), [ink, w, dash] = text.slice(0, at).split('/'), d = text.slice(at + 1), color = INK[ink as Ink];
      return w ? { d, line: color, w: Number(w), dash: dash?.replace(',', ' ') } : { d, fill: color };
    });
    paints.set(name, out);
  }
  return out;
}

/** What is stamped under the name: the distance when there is only one, or else the year. */
const stamp = (type: RaceType, date: string) => (type === 'marathon' ? '26.2' : type === 'half' ? '13.1' : date.slice(0, 4));

/** `bare` leaves out the words, for medals too small to read them. */
export function medal(type: RaceType, rank: Rank, look: Look, date: string, bare = false): Art {
  const shape = SHAPES[type], m = METAL[rank], land = SCENES[look.scene].land, y = shape.plate, at = bare ? shape.bare : shape.full;
  const base: Omit<Art, 'front'> = {
    back: [{ d: LOOP, fill: m.dark }, { d: SLOT, fill: 'rgba(0,0,0,0.35)' }, { d: shape.outline, fill: m.base }],
    field: shape.field, sky: INK[look.sky], scene: painted(look.scene), at,
    // Things in a drawing stand on 68. With a plate, the ground starts behind it.
    ground: { d: `M-10 ${bare ? at[1] + 69.5 * at[2] : y + 4}h120V110H-10z`, fill: INK[land] },
  };
  if (bare) return { ...base, front: [{ d: shape.field, line: m.light, w: 2.2 }] };
  const size = sizeFor(look.face, look.words, 84, TALL * 0.56, 0.4), wide = Math.min(96, Math.max(64, measure(look.face, look.words, size, 0.4) + 14)) + 2, x = 50 - wide / 2;
  return {
    ...base,
    // A row of beads around the drawing, like a coin
    back: [...base.back, { d: shape.field, line: m.light, w: 3.4, dash: '0.01 3.7' }],
    front: [
      { d: shape.field, line: m.light, w: 1.4 },
      { d: `M${x + 1} ${y + 1.6}h${wide}v${TALL}h${-wide}z`, fill: m.dark },
      { d: `M${x} ${y}h${wide}l-2.5 ${TALL / 2} 2.5 ${TALL / 2}h${-wide}l2.5 ${-TALL / 2}z`, fill: INK[look.plate], line: m.light, w: 1.3 },
      { d: line(look.face, look.words, size, 50, y + (TALL + capital(look.face, size)) / 2, { gap: 0.4 }), fill: LIGHT.has(look.plate) ? INK.ink : INK.cream },
      { d: line('plain', stamp(type, date), 9, 50, y + TALL + 8.9, { gap: 0.6 }), fill: LIGHT.has(land) ? INK.ink : INK.cream },
    ],
  };
}

/** The metal around a photo of the real medal */
export const framed = (rank: Rank): Pick<Art, 'back' | 'front'> => ({
  back: [{ d: LOOP, fill: METAL[rank].dark }, { d: SLOT, fill: 'rgba(0,0,0,0.35)' }, { d: FRAME.outline, fill: METAL[rank].base }],
  front: [{ d: FRAME.field, line: METAL[rank].light, w: 1.8 }],
});

export const RIBBON = 28;
/** A flat ribbon from 0,0 down, `long` high. The words run down the part of it that is not behind another medal. */
export function ribbon(look: Look, date: string, long: number, [from, to]: [number, number] = [0, long]): Paint[] {
  const half = RIBBON / 2, thin = `v${long}h`, band = [4, 1.5, 7][look.weave];
  const stripes = look.weave === 1
    ? `M${-half + 2.5} 0h${band}${thin}${-band}zM${half - 2.5 - band} 0h${band}${thin}${-band}z`
    : `M${-half} 0h${band}${thin}${-band}zM${half - band} 0h${band}${thin}${-band}z`;
  const cloth: Paint[] = [{ d: `M${-half} 0h${RIBBON}${thin}${-RIBBON}z`, fill: INK[look.cloth] }, { d: stripes, fill: INK[look.stripe] }];
  const words = `${look.words} ${date.slice(0, 4)}`, free = RIBBON - [8, 8, 14][look.weave];
  const size = Math.min(sizeFor(look.face, words, (to - from) * 0.88, free * 0.66, 0.5), 21);
  if (size < 7) return cloth;
  return [...cloth, { d: line(look.face, words, size, -capital(look.face, size) / 2, (from + to) / 2, { gap: 0.5, turn: 90 }), fill: INK[look.print] }];
}
