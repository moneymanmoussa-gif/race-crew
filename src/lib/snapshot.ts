import { ME, weekKey } from './select';
import type { Act, Division, Level, Medal, Person, Race, RaceType, SentPlan, Stage, State } from './types';

/** What the server's snapshot function returns. */
export type Snapshot = {
  me: { name: string; home: string; level: Level; open: boolean; code: string; reviewer: boolean } | null;
  to_check: number;
  private: { entries?: Record<string, { bib?: string }>; gear?: Record<string, boolean>; extraGear?: Record<string, string[]>; division?: Division } | null;
  entries: { race: string; stage: Stage; level: Level }[];
  checkins: { race: string; session: number }[];
  cheers: { to: string; race: string }[];
  cheered: number;
  people: Person[];
  picks: Record<string, string>;
  medals: Medal[];
  asks: State['asks'];
  asked: string[];
  plans: SentPlan[];
  sent: State['sent'];
  feed: Act[];
  posts: { id: string; race: string; who: string; text: string; at: string }[];
  races: { id: string; type: RaceType; name: string; label: string; city: string; start: string; lat: number; lon: number; mine: boolean }[];
  counts: Record<string, number>;
  blocked: { id: string; name: string }[];
};

export const cheerKey = (person: string, race: string, now?: Date) => `${person}|${weekKey(race, now)}`;

/** Replace what we show with what the server says. */
export function applySnapshot(s: State, x: Snapshot, uid: string, now?: Date): State {
  const mine: State['mine'] = {};
  for (const e of x.entries) mine[e.race] = { stage: e.stage, level: e.level, bib: x.private?.entries?.[e.race]?.bib ?? '' };
  const done: State['done'] = {};
  for (const c of x.checkins) (done[weekKey(c.race, now)] ??= []).push(c.session);
  return {
    onboarded: !!x.me,
    name: x.me?.name ?? s.name,
    home: x.me?.home ?? s.home,
    level: x.me?.level ?? s.level,
    open: x.me?.open ?? s.open,
    mine,
    done,
    gear: x.private?.gear ?? {},
    extraGear: x.private?.extraGear ?? {},
    cheers: Object.fromEntries(x.cheers.map((c) => [cheerKey(c.to, c.race, now), true])),
    cheered: x.cheered,
    people: x.people,
    posts: x.posts.map((p) => ({ ...p, who: p.who === uid ? ME : p.who })),
    added: x.races.map((r): Race => ({ ...r, end: '', site: '', dist: r.mine ? 'Added by you' : 'Added by the community' })),
    counts: x.counts,
    blocked: x.blocked,
    code: x.me?.code ?? '',
    asks: x.asks,
    asked: x.asked,
    plans: x.plans,
    sent: x.sent,
    feed: x.feed.map((f) => ({ ...f, who: f.who === uid ? ME : f.who, fives: f.fives.map((id) => (id === uid ? ME : id)) })),
    picks: x.picks,
    medals: x.medals,
    division: x.private?.division ?? '',
    reviewer: x.me?.reviewer ?? false,
    toCheck: x.to_check,
  };
}

/** The part of the state only its owner may see. */
export const privatePart = (s: State): NonNullable<Snapshot['private']> => ({
  entries: Object.fromEntries(Object.entries(s.mine).filter(([, m]) => m.bib).map(([id, m]) => [id, { bib: m.bib }])),
  gear: Object.fromEntries(Object.entries(s.gear).filter(([, on]) => on)),
  extraGear: s.extraGear,
  division: s.division,
});
