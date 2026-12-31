import type { Effort } from './pace';
import type { Amount, Session, Step } from './sessions';

// Turns a session into parts to follow one at a time: a timer where the plan gives a time, and a button where it gives a distance or reps.
// Nothing is added to the plan here. A step this cannot take apart is shown in its own words.

export type Part = {
  /** "Run 800 m" */
  title: string;
  /** Rest covers standing still and the easy parts between hard ones */
  kind: 'work' | 'easy' | 'rest';
  /** Counts down and moves on by itself. Without it the clock counts up until they tap. */
  secs?: number;
  /** "Set 2 of 4" */
  count?: string;
  note?: string;
  /** Opens how to do it */
  move?: string;
  /** Turns into a pace, for the step it came from */
  effort?: Effort;
};

const work = (title: string, more: Partial<Part> = {}): Part => ({ title, kind: 'work', ...more });
const rest = (secs: number, title = 'Rest', more: Partial<Part> = {}): Part => ({ title, kind: 'rest', secs, ...more });
const upper = (x: string) => x[0].toUpperCase() + x.slice(1);
const NUM = '(?:a|\\d+)', UNIT = '(minutes?|seconds?)';
const toSecs = (n: string, unit: string) => (n === 'a' ? 1 : +n) * (unit.startsWith('m') ? 60 : 1);
/** "1 h 15 min" at the start of a text, in seconds */
const startTime = (text: string) => {
  const m = /^(?:Walk for )?(?:(\d+) h\b ?)?(?:(\d+) min(?:utes?)?\b)?/.exec(text)!;
  return (+(m[1] ?? 0) * 60 + +(m[2] ?? 0)) * 60;
};

/** To read before setting off, and what to read at the end. The rest is done in order. */
const BEFORE = ['Check first', 'Before you go', 'Weights', 'Hold back', 'Practice', 'Eat and drink'], AFTER = ['After'];
export const notesOf = (session: Session, when: 'before' | 'after') => session.steps.filter((s) => (when === 'before' ? BEFORE : AFTER).includes(s.name));

/** "12" → "12 reps", "5 heavy" → "5 heavy reps", "40 m" stays */
export const reps = (amount: string) => amount.replace(/^(\d+)( heavy)?(?=$| each| with)/, '$1$2 reps');
/** Every set of every move, with rest in between. Holds count down, one side at a time. */
export function setsOf(moves: Amount[], pause: (amount: string) => number): Part[] {
  const all = moves.flatMap(({ name, amount }) => {
    const [, n, each] = /^(\d+) × (.+)$/.exec(amount) ?? [, '1', amount], hold = /^(\d+) s\b(.*)$/.exec(each);
    return Array.from({ length: +n }, (_, i): Part[] => {
      const count = +n > 1 ? `Set ${i + 1} of ${n}` : undefined, one = { move: name, count };
      const set = !hold ? [work(`${name}, ${reps(each)}`, one)]
        : / each side/.test(hold[2]) ? [work(`${name}, first side`, { ...one, secs: +hold[1] }), rest(5, 'Switch sides', { move: name }), work(`${name}, other side`, { ...one, secs: +hold[1] })]
        : [work(`${name}${hold[2].includes('heavy') ? ', heavy' : ''}`, { ...one, secs: +hold[1] })];
      return [...set, rest(pause(each), 'Rest', { note: pause(each) > 60 ? 'Take up to a minute more if you need it.' : undefined })];
    });
  });
  // No rest after the last one. A hold that nothing comes before needs a moment to get into place.
  const out = all.flatMap((set, i) => (i < all.length - 1 ? set : set.slice(0, -1)));
  return out[0]?.secs ? [rest(10, 'Get ready', { move: out[0].move, note: `Next: ${out[0].move}` }), ...out] : out;
}

/** The same thing a few times, with something easy in between */
function repeats(n: number, one: Part, between: Part | null): Part[] {
  return Array.from({ length: n }, (_, i) => [{ ...one, count: `${i + 1} of ${n}` }, ...(between && i < n - 1 ? [between] : [])]).flat();
}

function partsOf(step: Step, session: Session): Part[] {
  const { name, text, effort } = step, { moves } = session;
  const kind = effort === 'easy' || /^(Warm up|Cool down)$/.test(name) ? 'easy' as const : 'work' as const;
  if (effort === 'lift') {
    const heavy = /Rest (\d+) to \d+ minutes after the heavy sets/.exec(text);
    return setsOf(moves, (each) => (heavy && each.includes('heavy') ? +heavy[1] * 60 : 60));
  }
  const each = (m: Amount): Part => work(`${m.name}, ${reps(m.amount.replace(/ (reps )?a round$/, ''))}`, { move: m.name });

  // Rounds of moves, with or without running
  const rounds = /^(\d+) (?:easy )?(?:rounds|times)\b/.exec(text);
  if (rounds) {
    const n = +rounds[1], run = /run (\d+ (?:km|mile))/.exec(text), again = /then run (\d+ m) straight/.exec(text), pause = /Rest (\d+)(?: to (\d+))? minutes between rounds/.exec(text);
    const station = text.includes('the next station');
    return Array.from({ length: n }, (_, i) => {
      const count = `Round ${i + 1} of ${n}`, list = station ? moves.slice(i, i + 1) : moves;
      const round = [...(run ? [work(`Run ${run[1]}`, { effort })] : []), ...list.map(each), ...(again ? [work(`Run ${again[1]}`, { effort })] : [])];
      return [...round.map((p) => ({ ...p, count })), ...(pause && i < n - 1 ? [rest(+pause[1] * 60, 'Rest', { note: pause[2] ? `Take up to ${pause[2]} minutes if you need it.` : undefined })] : [])];
    }).flat();
  }

  // 6 × 800 m, 3 × 10 minutes, 2 × 3 miles
  const set = /^(\d+) × ([\d.]+) (\w+)/.exec(text);
  if (set) {
    const [, n, amount, unit] = set, timed = /^(min|sec)/.test(unit);
    const gap = new RegExp(`(?:[Jj]og[a-z]*|[Ss]pin|[Rr]est|[Ww]alk[a-z]*|with)[a-z ]*? (${NUM}) ${UNIT}`).exec(text);
    const words = name === 'Finish' ? 'Walk' : /[Jj]og/.test(text) ? 'Jog slowly' : /[Ss]pin/.test(text) ? 'Spin easily' : /Rest/.test(text) ? 'Rest' : 'Go easy';
    const between = gap ? rest(toSecs(gap[1], gap[2]), words) : /[Jj]og back down/.test(text) ? { title: /[Ww]alk or/.test(text) ? 'Walk or jog back down' : 'Jog back down', kind: 'rest' as const } : null;
    const title = effort === 'hill' ? 'Uphill' : name === 'Finish' ? 'Quick and smooth' : timed ? upper(HOW[effort ?? 'strong'] ?? 'strong') : `${amount} ${unit}`;
    // What is said about how to do it, without the numbers that are on the screen already
    const note = text.split(/(?<=\.) /).filter((x) => !/^\d+ ×|^(Jog|Spin|Rest|Walk)\b/.test(x)).join(' ');
    return repeats(+n, work(title, { effort, note: note || undefined, ...(timed && { secs: toSecs(amount, unit) }) }), between);
  }

  // A ride that ends at race effort
  const end = /^(.+)\. Do the last (\d+) minutes at race effort/.exec(text), secs = startTime(text);
  if (end) return [work('Ride easy', { kind: 'easy', secs: secs - +end[2] * 60 }), work('Race effort', { secs: +end[2] * 60 })];

  // "15 minutes easy, then 4 × 20 seconds quick."
  const [first, then] = text.split(/, then (?=\d|one|stretch|practice)/);
  const title = name === 'Main set' ? upper(HOW[effort ?? 'strong'] ?? name) : name;
  return [{ title, kind, note: `${first.replace(/\.$/, '')}.`, effort, ...(secs && { secs }) }, ...(then ? [{ title: upper(then).replace(/\.$/, ''), kind }] : [])];
}
const HOW: Partial<Record<Effort, string>> = { race: 'race pace', strong: 'strong', hard: 'hard', steady: 'steady', tempo: 'tempo pace', easy: 'easy' };

/** Everything to do, in order. Empty for swims, because the phone stays dry, and for long days with nothing to keep count of. */
export function follow(session: Session): Part[] {
  if (/^(Swim|Shakeout|Race day)$|^Long|^Trail|^Tired/.test(session.title)) return [];
  const steps = session.steps.filter((s) => !BEFORE.includes(s.name) && !AFTER.includes(s.name));
  // After the pool only the strength part is left.
  const list = session.title === 'Swim and strength' ? steps.filter((s) => s.effort === 'lift') : steps;
  const parts = list.flatMap((s) => partsOf(s, session));
  return parts.length > 1 ? parts : [];
}

/** Where someone is. All times are clock times in ms, so it stays right while the phone is asleep. */
export type Run = { at: number; /** When this part began */ since: number; /** Seconds added to this part */ more: number; start: number; /** Time spent paused, all together */ idle: number; paused: number | null; end: number | null };
export const begin = (now: number): Run => ({ at: 0, since: now, more: 0, start: now, idle: 0, paused: null, end: null });

const lasts = (parts: Part[], r: Run) => (parts[r.at]?.secs ? (parts[r.at].secs! + r.more) * 1000 : Infinity);
const go = (parts: Part[], r: Run, at: number, now: number): Run => (at >= parts.length ? { ...r, at: parts.length, end: now } : { ...r, at, since: now, more: 0 });

/** Moves on past every timed part that is over. After a long sleep that can be more than one. */
export function tick(parts: Part[], r: Run, now: number): Run {
  if (r.paused !== null || r.end !== null) return r;
  let x = r;
  while (x.end === null && now - x.since >= lasts(parts, x)) x = go(parts, x, x.at + 1, x.since + lasts(parts, x));
  return x;
}
export const resume = (r: Run, now: number): Run => (r.paused === null ? r : { ...r, since: r.since + now - r.paused, idle: r.idle + now - r.paused, paused: null });
export const pause = (r: Run, now: number): Run => (r.paused === null ? { ...r, paused: now } : resume(r, now));
export const next = (parts: Part[], r: Run, now: number) => { const x = resume(r, now); return x.end === null ? go(parts, x, x.at + 1, now) : x; };
export const back = (parts: Part[], r: Run, now: number) => { const x = resume(r, now); return go(parts, x, Math.max(0, x.at - 1), now); };
export const longer = (r: Run, secs = 30): Run => ({ ...r, more: r.more + secs });
export const stop = (r: Run, now: number): Run => { const x = resume(r, now); return x.end === null ? { ...x, end: now } : x; };

/** Ticks a session off and then says how it went. False when one of the two did not get through, so there is something to try again. One that is ticked off already is left alone, since a second tick would undo it. */
export const keep = async (done: boolean, tick: () => Promise<boolean>, tell: (() => Promise<boolean>) | null) => (done || (await tick())) && (!tell || (await tell()));

/** Seconds on the big clock: what is left of a timed part, or how long this one has taken */
export function shown(parts: Part[], r: Run, now: number) {
  const gone = (r.paused ?? now) - r.since, all = lasts(parts, r);
  return all === Infinity ? Math.max(0, Math.floor(gone / 1000)) : Math.max(0, Math.ceil((all - gone) / 1000));
}
/** Seconds trained, without the time it was paused */
export const total = (r: Run, now: number) => Math.max(0, Math.round(((r.end ?? r.paused ?? now) - r.start - r.idle) / 1000));
export const watch = (secs: number) => {
  const h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60, two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(secs % 60)}` : `${m}:${two(secs % 60)}`;
};
