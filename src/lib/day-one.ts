import { daysTo, format, isPast, parse } from './dates';
import type { Race, Stage } from './types';

// A message from day one: ten seconds of video to the person who crosses the finish line. It stays on this phone, and stays shut until the race is done.

export const SECS = 10;
/** Where the phone remembers which films there are. One name for each account and race. */
export const CLIPS = 'race-crew/day-one/';
/** A film on this phone: the name of its file, when it was made and how long it is */
export type Clip = { file: string; at: string; secs: number };
/** What was filmed on day one, the answer from the finish, and whether the seal has been broken */
export type Clips = { start?: Clip; finish?: Clip; opened?: boolean };

/** `empty` nothing filmed yet, `late` and it is too late for it, `locked` until race day, `today` it opens once they say they finished, `ready` to open, and `open` */
export type Lock = 'empty' | 'late' | 'locked' | 'today' | 'ready' | 'open';
export function lockOf(race: Race, stage: Stage, clips: Clips | undefined, now?: Date): Lock {
  const done = stage === 3 || isPast(race, now);
  if (!clips?.start) return done ? 'late' : 'empty';
  return clips.opened ? 'open' : done ? 'ready' : daysTo(race, now) <= 0 ? 'today' : 'locked';
}
/** The day it can open, in words */
export const opensOn = (race: Race) => format(parse(race.end || race.start), { month: 'long', day: 'numeric' });

/** Something to say, for people who freeze in front of a camera */
export const PROMPTS = ['Why you said yes', 'What scares you a little', 'Your goal, out loud', 'What you’ll eat after'];

const isClip = (x: unknown): x is Clip => { const c = x as Clip | null; return !!c && typeof c === 'object' && typeof c.file === 'string' && /^[\w-]+\.\w+$/.test(c.file) && typeof c.at === 'string' && typeof c.secs === 'number'; };
/** What was saved on the phone. Null when it cannot be used. */
export function readClips(raw: string | null): Clips | null {
  try {
    const got = JSON.parse(raw ?? 'null') as Clips | null;
    return got && isClip(got.start) ? { start: got.start, ...(isClip(got.finish) && { finish: got.finish }), ...(got.opened === true && { opened: true }) } : null;
  } catch { return null; }
}
export const filesOf = (c: Clips | undefined) => [c?.start, c?.finish].flatMap((x) => (x ? [x.file] : []));

/** What goes along when someone shares one */
export const clipWords = (race: Race, which: 'start' | 'finish') => (which === 'start' ? `Me on day one of ${race.name}.` : `Me at the finish of ${race.name}.`);
