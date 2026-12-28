import type { Division, Medal, RaceType, Rank } from './types';

export const RANKS = ['No medals yet', 'Finisher', 'Silver', 'Gold', 'Elite'] as const;
export const article = (rank: number) => (rank === 4 ? 'an elite' : `a ${RANKS[rank].toLowerCase()}`);

const at = (h: number, m: number) => h * 3600 + m * 60;
type Cuts = [silver: number, gold: number, elite: number];
/**
 * Slowest time for silver, gold and elite: about the faster half, top 10% and top 1% of finishers.
 * Sources, and which ones are estimates, are in docs/medal-standards.md.
 */
export const STANDARDS: Partial<Record<RaceType, Record<'m' | 'w', Cuts>>> = {
  hyrox: { m: [at(1, 28), at(1, 11), at(1, 2)], w: [at(1, 37), at(1, 19), at(1, 9)] },
  marathon: { m: [at(4, 15), at(3, 23), at(2, 45)], w: [at(4, 42), at(3, 50), at(3, 12)] },
  half: { m: [at(2, 3), at(1, 41), at(1, 19)], w: [at(2, 22), at(1, 57), at(1, 36)] },
  mid: { m: [at(5, 52), at(4, 55), at(4, 25)], w: [at(6, 18), at(5, 27), at(4, 54)] },
  full: { m: [at(12, 20), at(10, 10), at(9, 8)], w: [at(13, 22), at(11, 7), at(9, 59)] },
};
/** Anything under this is a typing mistake. */
const TOO_FAST: Partial<Record<RaceType, number>> = { hyrox: at(0, 45), marathon: at(1, 55), half: at(0, 55), mid: at(3, 15), full: at(6, 30) };
export const tooFast = (type: RaceType, secs: number) => secs < (TOO_FAST[type] ?? 600);

export function rankFor(type: RaceType, division: Division, secs: number | null): Rank {
  const cuts = division && STANDARDS[type]?.[division];
  if (!cuts || !secs) return 1;
  return secs <= cuts[2] ? 4 : secs <= cuts[1] ? 3 : secs <= cuts[0] ? 2 : 1;
}

/** Until a result is matched, gold and elite hang as silver. */
export const hangs = (goal: Rank) => Math.min(goal, 2) as Rank;
/** Can this medal of mine be sent for a check? Obstacle and ultra ones can, because gold there takes ten checked finishes. */
export const canCheck = (m: Medal) => !m.verified && !m.waiting && ((m.goal ?? 0) > 2 || !STANDARDS[m.type]);

/** A result page: a web address with something after the site's name. Same rule as check_medal on the server. */
export const isResultLink = (t: string) => /^https?:\/\/([a-z0-9-]+\.)+[a-z]{2,}(:\d{1,5})?[/?#]\S+$/i.test(t.trim());
/** "3/7/1990" typed as digits → "03/07/1990" shape while typing */
export const typeDate = (t: string) => t.replace(/\D/g, '').slice(0, 8).replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
/** "03/07/1990" → "1990-03-07", or empty when it is not a real date */
export function readDate(t: string) {
  const [, m, d, y] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t) ?? [];
  const at = new Date(Number(y), Number(m) - 1, Number(d));
  return y && Number(y) >= 1900 && at.getMonth() === Number(m) - 1 && +at < Date.now() ? `${y}-${m}-${d}` : '';
}

/** Obstacle and ultra courses are too different to compare times, so those build up with finishes. */
export function typeRank(type: RaceType, medals: Medal[]): Rank {
  const of = medals.filter((m) => m.type === type);
  if (STANDARDS[type]) return Math.max(0, ...of.map((m) => m.rank)) as Rank;
  return of.filter((m) => m.verified).length >= 10 ? 3 : of.length >= 3 ? 2 : of.length ? 1 : 0;
}
/** The best rank someone holds in any kind of race. */
export const profileRank = (medals: Medal[]) => Math.max(0, ...medals.map((m) => typeRank(m.type, medals))) as Rank;

/** Fastest race of one kind. */
export const best = (type: RaceType, medals: Medal[]) =>
  medals.filter((m) => m.type === type && m.secs).sort((a, b) => a.secs! - b.secs!)[0];

/** 11045 → "3:04:05" */
export const clock = (secs?: number | null) =>
  secs ? [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':') : '';

/** Three typed boxes to seconds. Null when empty, NaN when it is not a time. */
export function toSecs([h, m, s]: [string, string, string]): number | null {
  if (!h.trim() && !m.trim() && !s.trim()) return null;
  const [a, b, c] = [h, m, s].map((x) => (/^\d*$/.test(x.trim()) ? Number(x) : NaN));
  return b > 59 || c > 59 ? NaN : a * 3600 + b * 60 + c;
}
