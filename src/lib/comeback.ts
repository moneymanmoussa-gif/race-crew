import { iso, monday, parse } from './dates';
import { planWeek, type Session } from './plan';
import { mainRace, me } from './select';
import { time } from './sessions';
import type { Race, State } from './types';

// Easing back in after time away. The shares are published advice, see docs/training-sources.md.

const back = (week: string, n: number) => { const at = parse(week); at.setDate(at.getDate() - 7 * n); return iso(at); };
const trained = (s: State, week: string) =>
  Object.entries(s.done).some(([k, list]) => list.length > 0 && k.split('|')[1] === week) || s.extras.some((x) => monday(parse(x.day)) === week);

/** This week's sessions I have not ticked off yet. Advice is only for what is still to come. */
export const stillOpen = (s: State, race: Race, now?: Date) => {
  const done = s.done[`${race.id}|${monday(now)}`] ?? [];
  return planWeek(race, s.mine[race.id]?.level ?? 0, now).sessions.filter((_, i) => !done.includes(i));
};

export type Comeback = { /** Full weeks without any training */ away: number; /** How much of each session to do this week */ share: 0.5 | 0.75; /** More to come next week? */ next: boolean };
/** Set in the first week back after a week away, and in the first two after a longer break. Only for the race I train for, not in race week, and not once the week is done. */
export function comeback(s: State, race: Race, now?: Date): Comeback | null {
  const week = monday(now), plan = planWeek(race, s.mine[race.id]?.level ?? 0, now);
  if (plan.left === 1 || mainRace(s, me(s), now)?.id !== race.id || !stillOpen(s, race, now).length) return null;
  // Someone who has never trained here is new, not back.
  const weeks = [...Object.entries(s.done).filter(([, l]) => l.length).map(([k]) => k.split('|')[1]), ...s.extras.map((x) => monday(parse(x.day)))].sort();
  const first = weeks[0];
  if (!first || first >= week) return null;
  const gap = (n: number) => { let k = 0; while (back(week, n + k) > first && !trained(s, back(week, n + k))) k++; return k; };
  const now0 = gap(1);
  if (now0) return { away: now0, share: now0 > 1 ? 0.5 : 0.75, next: now0 > 1 };
  const before = gap(2);
  return before > 1 ? { away: before, share: 0.75, next: false } : null;
}

const MILE = 1609.344;
/** The longest run of the last four full weeks, in miles: what I logged, or else what the plan had */
function longest(s: State, now?: Date): number {
  const week = monday(now), from = back(week, 4), miles = s.extras.filter((x) => x.kind === 'run' && x.day >= from && x.day < week).map((x) => (x.log.meters ?? 0) / MILE);
  return Math.max(0, ...miles);
}
/** This week's longest run when it is still to come and far past what I have done lately, with what to run instead. A mile or 10% more is fine. */
export function tooFar(s: State, race: Race, find: (id: string) => Race | undefined, now?: Date): { session: Session; miles: number; lately: number } | null {
  const week = monday(now), plan = planWeek(race, s.mine[race.id]?.level ?? 0, now);
  if (plan.left === 1 || plan.waiting || mainRace(s, me(s), now)?.id !== race.id || comeback(s, race, now)) return null;
  const long = plan.sessions.reduce((a, b) => (b.miles > a.miles ? b : a));
  if (!long.miles || (s.done[`${race.id}|${week}`] ?? []).includes(plan.sessions.indexOf(long))) return null;
  let lately = longest(s, now), weeks = 0;
  for (const [key, list] of Object.entries(s.done)) {
    const [id, at] = key.split('|'), r = find(id);
    if (!r || at < back(week, 4) || at >= week || !list.length) continue;
    weeks++;
    const all = planWeek(r, s.mine[id]?.level ?? 0, parse(at)).sessions;
    for (const i of list) if (all[i]?.miles) lately = Math.max(lately, s.logs[`${key}|${i}`]?.meters ? s.logs[`${key}|${i}`].meters! / MILE : all[i].miles);
  }
  // Nothing to go by in someone's first weeks. The card about starting late covers them.
  if (weeks < 2 || !lately) return null;
  const fine = Math.floor(Math.max(lately + 1, lately * 1.1) + 0.05);
  return long.miles - fine >= 2 ? { session: long, miles: fine, lately: Math.round(lately) } : null;
}

/** What the card says when the long run is too far past the last ones. Every distance needs its unit, or it stays in miles for people who use km. */
export const tooFarWords = (far: { session: Session; miles: number; lately: number }) =>
  `Your longest run in the last four weeks is ${far.lately} ${far.lately === 1 ? 'mile' : 'miles'}. Make this week’s ${far.session.title.toLowerCase()} about ${far.miles} miles instead of ${far.session.miles} miles. One big jump raises your chance of getting hurt.`;

const SHARE = { 0.5: 'half', 0.75: 'three quarters' };
/** "About 7 miles is plenty this week." */
export function lessOf(q: Session, share: Comeback['share']): string {
  if (q.miles) { const n = Math.max(1, Math.round(q.miles * share)); return `About ${n} ${n === 1 ? 'mile' : 'miles'} is plenty this week.`; }
  return q.mins ? `About ${time(Math.max(10, Math.round((q.mins * share) / 5) * 5))} is plenty this week.` : '';
}
/** What the card in the Train tab says. `sessions` are the ones still open. */
export function comebackWords(c: Comeback, plan: { left: number; sessions: Session[] }, aim: boolean): string[] {
  const big = plan.sessions.reduce((a, b) => (b.mins > a.mins ? b : a));
  return [
    `${c.next || c.away === 1 ? `You had ${c.away === 1 ? 'a week' : c.away > 12 ? 'a few months' : `${c.away} weeks`} away` : 'Your second week back'}. Do about ${SHARE[c.share]} of each session this week${c.next ? ', and three quarters next week' : ', then carry on as planned'}. Keep it easy, and don’t make up what you missed.`,
    `${big.title}: ${lessOf(big, c.share).toLowerCase().replace('this week.', 'this time.')}`,
    ...(c.away >= 2 && plan.left <= 8 ? [`Your race is ${plan.left - 1} ${plan.left === 2 ? 'week' : 'weeks'} away, so ${aim ? 'be open to a slower goal time' : 'don’t aim for your fastest time'}.`] : []),
    ...(c.away >= 4 ? ['After a break this long, an easier plan or a later race may suit you better.'] : []),
  ];
}
