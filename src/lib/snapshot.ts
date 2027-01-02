import { ME, weekKey } from './select';
import type { Act, Callout, Challenge, Division, Entry, Extra, Golden, Level, Medal, Meet, Nudge, Nudged, Person, Race, RaceType, SentPlan, State, Wish, Workout } from './types';

/** What the server's snapshot function returns. */
export type Snapshot = {
  me: { name: string; home: string; level: Level; nudges: boolean; compare: boolean; agreed?: string; main?: string | null; clubs?: string[]; wins: number; code: string; reviewer: boolean; /** Missing until 0021 has been run */ gold?: string | null; golden?: Golden[]; /** And until 0023 */ push_asks?: boolean; push_cheers?: boolean } | null;
  to_check: number;
  private: { entries?: Record<string, { bib?: string; aim?: number }>; gear?: Record<string, boolean>; extraGear?: Record<string, string[]>; division?: Division; days?: State['days']; cities?: string[] } | null;
  entries: Entry[];
  checkins: { race: string; week: string; session: number; log: Workout | null }[];
  extras: Extra[];
  challenges: Challenge[];
  rests: string[];
  nudges: Nudge[];
  nudged: Nudged[];
  wishes: Wish[];
  wished: State['wished'];
  cheers: { to: string; race: string }[];
  cheered: number;
  people: Person[];
  picks: Record<string, string>;
  medals: Medal[];
  asks: State['asks'];
  asked: string[];
  plans: SentPlan[];
  /** Missing until 0020 has been run */
  callouts?: Callout[];
  race_asks: State['raceAsks'];
  sent: State['sent'];
  feed: Act[];
  meets: Meet[];
  posts: { id: string; race: string; who: string; text: string; at: string }[];
  races: { id: string; type: RaceType; name: string; label: string; city: string; start: string; lat: number; lon: number; mine: boolean; private: boolean; note: string | null; asked: string[]; end: string | null; place: string | null; exact: boolean; dist: string | null; site: string | null; was: string | null }[];
  counts: Record<string, number>;
  blocked: { id: string; name: string }[];
};

export const threadKey = (a: { who: string; item: string }) => `${a.who} ${a.item}`;
export const cheerKey = (person: string, race: string, now?: Date) => `${person}|${weekKey(race, now)}`;

/** Replace what we show with what the server says. */
export function applySnapshot(s: State, x: Snapshot, uid: string, now?: Date): State {
  const mine: State['mine'] = {};
  for (const e of x.entries) mine[e.race] = { stage: e.stage, level: e.level, goal: e.goal, bib: x.private?.entries?.[e.race]?.bib ?? '', aim: x.private?.entries?.[e.race]?.aim ?? null };
  const me = (id: string) => (id === uid ? ME : id);
  const done: State['done'] = {}, logs: State['logs'] = {};
  for (const c of x.checkins) {
    (done[`${c.race}|${c.week}`] ??= []).push(c.session);
    if (c.log) logs[`${c.race}|${c.week}|${c.session}`] = c.log;
  }
  return {
    onboarded: !!x.me,
    name: x.me?.name ?? s.name,
    home: x.me?.home ?? s.home,
    level: x.me?.level ?? s.level,
    nudgeable: x.me?.nudges ?? s.nudgeable,
    comparable: x.me?.compare ?? false,
    main: x.me?.main ?? null,
    clubs: x.me?.clubs ?? [],
    cities: x.private?.cities ?? [],
    mine,
    days: x.private?.days ?? {},
    done,
    logs,
    extras: x.extras,
    challenges: x.challenges.map((c) => ({ ...c, asked: c.asked.filter((id) => id !== uid), board: c.board.map((b) => (b.id === uid ? { ...b, id: ME } : b)) })),
    wins: x.me?.wins ?? 0,
    gear: x.private?.gear ?? {},
    extraGear: x.private?.extraGear ?? {},
    cheers: Object.fromEntries(x.cheers.map((c) => [cheerKey(c.to, c.race, now), true])),
    cheered: x.cheered,
    people: x.people,
    posts: x.posts.map((p) => ({ ...p, who: p.who === uid ? ME : p.who })),
    added: x.races.map((r): Race => ({ ...r, end: r.end ?? '', site: r.site ?? '', dist: r.dist ?? '' })),
    counts: x.counts,
    blocked: x.blocked,
    code: x.me?.code ?? '',
    asks: x.asks,
    asked: x.asked,
    plans: x.plans,
    // Those to people without the app are only kept here.
    callouts: [...(x.callouts ?? []).map((c) => ({ ...c, from: me(c.from), to: me(c.to) })), ...s.callouts.filter((c) => !c.to)],
    gold: x.me?.gold ?? null,
    golden: x.me?.golden ?? [],
    goldenTo: s.goldenTo,
    goldenSeen: s.goldenSeen,
    raceAsks: x.race_asks,
    sent: x.sent,
    feed: x.feed.map((f) => ({ ...f, who: me(f.who), fives: f.fives.map(me), comments: f.comments.map((k) => ({ ...k, who: me(k.who) })) })),
    read: Object.fromEntries(x.feed.flatMap((f) => { const k = threadKey({ who: me(f.who), item: f.item }); return s.read[k] ? [[k, s.read[k]]] : []; })),
    fived: Object.fromEntries(x.feed.flatMap((f) => { const k = threadKey({ who: me(f.who), item: f.item }); return s.fived[k] ? [[k, s.fived[k]]] : []; })),
    chats: s.chats,
    meets: x.meets.map((m) => ({ ...m, host: me(m.host), going: m.going.map((g) => ({ ...g, id: me(g.id) })) })),
    picks: x.picks,
    medals: x.medals,
    division: x.private?.division ?? '',
    reviewer: x.me?.reviewer ?? false,
    toCheck: x.to_check,
    rests: x.rests,
    nudges: x.nudges,
    nudged: x.nudged,
    wishes: x.wishes,
    wished: x.wished,
    remind: s.remind,
    push: s.push,
    pushAsks: x.me?.push_asks ?? s.pushAsks,
    pushCheers: x.me?.push_cheers ?? s.pushCheers,
    units: s.units,
    invitedBy: s.invitedBy,
    startHidden: s.startHidden,
    links: s.links,
    seen: s.seen,
    agreed: x.me?.agreed ?? null,
    plus: s.plus,
    plusRemind: s.plusRemind,
  };
}

/** The part of the state only its owner may see. */
export const privatePart = (s: State): NonNullable<Snapshot['private']> => ({
  entries: Object.fromEntries(Object.entries(s.mine).filter(([, m]) => m.bib || m.aim).map(([id, m]) => [id, { ...(m.bib && { bib: m.bib }), ...(m.aim && { aim: m.aim }) }])),
  gear: Object.fromEntries(Object.entries(s.gear).filter(([, on]) => on)),
  extraGear: s.extraGear,
  division: s.division,
  days: Object.fromEntries(Object.entries(s.days).filter(([id]) => s.mine[id])),
  ...(s.cities.length && { cities: s.cities }),
});
