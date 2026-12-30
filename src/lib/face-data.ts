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

/** What was saved on the phone. Anything that does not look right is left out. */
export function readKept(raw: string | null): Kept {
  try {
    const all = JSON.parse(raw ?? '{}') as Kept;
    return Object.fromEntries(Object.entries(all).filter(([, f]) => typeof f?.at === 'string' && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(f.jpeg)));
  } catch {
    return {};
  }
}

/** Sharp in the biggest circle in the app, and sent in a second. */
export const SIDE = 320;

/** The square of a photo to keep. Faces are usually above the middle of a tall one. */
export function square(width: number, height: number) {
  const side = Math.min(width, height);
  return { originX: Math.round((width - side) / 2), originY: Math.round((height - side) * 0.3), width: side, height: side };
}
