import { format, iso, midnight, parse } from './dates';
import { findPerson, firstName, listNames, ME, myCommitted } from './select';
import { threadKey } from './snapshot';
import type { Act, Comment, Meet, Person, State } from './types';
import { EXTRAS } from './workout';

/** Comments from people I can still see */
export const commentsOn = (s: State, act: Act) => act.comments.filter((k) => findPerson(s, k.who));

/** The newest comment by someone else since I last looked or wrote, under something I did or commented on. */
export function newComment(s: State, act: Act): Comment | null {
  const all = commentsOn(s, act), mine = all.filter((k) => k.who === ME).at(-1);
  if (act.who !== ME && !mine) return null;
  const last = all.filter((k) => k.who !== ME).at(-1);
  const seen = Math.max(+new Date(s.read[threadKey(act)] ?? 0), +new Date(mine?.at ?? 0));
  return last && +new Date(last.at) > seen ? last : null;
}
export const newComments = (s: State) => s.feed.flatMap((act) => { const comment = newComment(s, act); return comment ? [{ act, comment }] : []; });

/** High fives I got since I last looked, with who they are from. */
export const newFives = (s: State): { act: Act; from: Person[] }[] =>
  s.feed.flatMap((act) => {
    if (act.who !== ME) return [];
    const seen = s.fived[threadKey(act)] ?? [];
    const from = act.fives.flatMap((id) => (id !== ME && !seen.includes(id) && findPerson(s, id)) || []);
    return from.length ? [{ act, from }] : [];
  });

/** Posts by others in a crew chat since I last looked or wrote. */
export function newPosts(s: State, race: string) {
  const all = s.posts.filter((p) => p.race === race);
  const seen = Math.max(0, ...[s.chats[race], ...all.filter((p) => p.who === ME).map((p) => p.at)].flatMap((at) => +new Date(at ?? 0) || 0));
  return all.filter((p) => p.who !== ME && +new Date(p.at) > seen && findPerson(s, p.who));
}
/** New posts in the chats of all my crews */
export const newInCrews = (s: State) => myCommitted(s).reduce((n, r) => n + newPosts(s, r.id).length, 0);
/** "Race crews · 2 new" */
export const withNew = (label: string, n: number) => (n ? `${label} · ${n > 9 ? '9+' : n} new` : label);

/** "08:00" → "8:00 am" */
export const hour = (time: string) => { const [h, m] = time.split(':'); return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`; };
export function when(m: Pick<Meet, 'day' | 'time'>, now?: Date) {
  const n = Math.round((+parse(m.day) - +midnight(now)) / 864e5);
  return `${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : format(parse(m.day), { weekday: 'short', month: 'short', day: 'numeric' })} at ${hour(m.time)}`;
}
const left = (s: State, now?: Date) => s.meets.filter((m) => m.day >= iso(midnight(now)));
export const meetAsks = (s: State, now?: Date) => left(s, now).filter((m) => m.state === 0 && findPerson(s, m.host));
export const myMeets = (s: State, now?: Date) => left(s, now).filter((m) => m.state === 1);
export const isToday = (m: Meet, now?: Date) => m.day === iso(midnight(now));

/** "Maya, Theo and you are going" */
export function goingLine(m: Meet) {
  const names = m.going.filter((g) => g.id !== ME).map((g) => g.name.split(' ')[0]), more = m.size - m.going.length;
  const all = [...names, ...(more > 0 ? [`${more} more`] : []), ...(m.going.some((g) => g.id === ME) ? ['you'] : [])];
  if (all.length === 1) return all[0] === 'you' ? 'Just you so far' : `${all[0]} is going`;
  return `${listNames(all)} are going`;
}
export const meetWaiting = (s: State, m: Meet) => {
  const names = m.asked.flatMap((id) => { const p = findPerson(s, id); return p ? [firstName(p)] : []; }).sort();
  return names.length ? `Waiting for ${listNames(names)}` : '';
};
export const meetTitle = (m: Meet) => EXTRAS[m.kind];
