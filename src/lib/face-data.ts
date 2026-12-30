import { ME } from './select';

/** Pictures on this phone by person: the photo as base64, and which version the server says it is. */
export type Kept = Record<string, { at: string; jpeg: string }>;
/** What the server sends: who I may still see, and the pictures this phone does not have yet, 30 at a time. */
export type Sent = { keep: string[]; fresh: { id: string; at: string; jpeg: string }[] };

/** Put what the server sent into what we have, and drop anyone I may not see any more. */
export function merge(kept: Kept, sent: Sent, uid: string): Kept {
  const id = (x: string) => (x === uid ? ME : x), stay = new Set(sent.keep.map(id));
  return { ...Object.fromEntries(Object.entries(kept).filter(([k]) => stay.has(k))), ...Object.fromEntries(sent.fresh.map((f) => [id(f.id), { at: f.at, jpeg: f.jpeg }])) };
}

/** The start of every JPEG, and nothing but base64 after it */
export const isJpeg = (t: string) => /^\/9j\/[A-Za-z0-9+/]+=*$/.test(t);

/** What was saved on the phone. Anything that does not look right is left out. */
export function readKept(raw: string | null): Kept {
  try {
    const all = JSON.parse(raw ?? '{}') as Kept;
    return Object.fromEntries(Object.entries(all).filter(([, f]) => typeof f?.at === 'string' && typeof f.jpeg === 'string' && isJpeg(f.jpeg)));
  } catch {
    return {};
  }
}

/** Sharp in the biggest circle in the app, and sent in a second. */
export const SIDE = 320;
/** A medal gets bigger than that, on a picture of its own. It never leaves the phone, so it may be. */
export const MEDAL_SIDE = 640;
/** What a photo is for */
export type Use = 'face' | 'medal';

/** The square of a photo to keep. Faces are usually above the middle of a tall one, and medals in it. */
export function square(width: number, height: number, use: Use = 'face') {
  const side = Math.min(width, height);
  return { originX: Math.round((width - side) / 2), originY: Math.round((height - side) * (use === 'face' ? 0.3 : 0.5)), width: side, height: side };
}
