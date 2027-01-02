import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { shortName } from './new-race';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking } from 'react-native';

import { revokeApple } from './apple';
import { ask, tell } from './ask';
import { db, explain, LIVE, rpc } from './backend';
import { calloutKey } from './callout';
import { receive } from './connect';
import { iso, midnight, monday } from './dates';
import { moveSession, resetDays } from './days';
import { TERMS } from './terms';
import { newFives, newPosts } from './together';
import type { Focus } from './map-model';
import { hangs } from './medals';
import { MOST_CITIES } from './places';
import { dropPhotos } from './photo-store';
import { dropFilm } from './clip-files';
import { takeClips } from './clip-store';
import { askPhone, forgetPhone } from './push';
import { allowReminders, clearReminders } from './remind';
import { restore } from './restore';
import type { Offer } from './plus';
import { yearFrom } from './golden';
import { demoAnswer, demoInviter, demoJoins, demoState, demoYear } from './sample';
import { gearKey, ME, weekKey } from './select';
import { applySnapshot, cheerKey, privatePart, threadKey, type Snapshot } from './snapshot';
import { EMPTY, type Activity, type Callout, type Challenge, type Claim, type Division, type Extra, type ExtraKind, type Filter, type Inviter, type Level, type Medal, type Meet, type Race, type RaceType, type Rank, type Source, type Stage, type State, type Units, type Workout } from './types';
import { isEmpty } from './workout';
import { yearOf, type Year, type YearRows } from './year';

const CACHE = 'race-crew/v7/';
const DEMO_USER = 'demo';
const blank = () => (LIVE ? EMPTY : demoState());

/** Put something I just did at the top of the feed, in place of older items that start the same way. */
const log = (s: State, prefix: string, item?: string, w?: Workout): State => ({
  ...s,
  feed: [
    ...(item ? [{ who: ME, item, at: new Date().toISOString(), fives: [], comments: [], log: w }] : []),
    ...s.feed.filter((f) => f.who !== ME || !f.item.startsWith(prefix)),
  ],
});

/** The feed with nothing someone did or wrote */
const without = (s: State, id: string) => s.feed.filter((f) => f.who !== id).map((f) => ({ ...f, comments: f.comments.filter((k) => k.who !== id) }));

/** The parts of an added race its owner can change, as the server takes them */
const raceParts = (r: Pick<Race, 'name' | 'city' | 'start' | 'end' | 'lat' | 'lon' | 'exact' | 'place' | 'dist' | 'site' | 'note'>) => ({ name: r.name, city: r.city, start: r.start, end: r.end || null, lat: r.lat, lon: r.lon, exact: !!r.exact, place: r.place ?? null, dist: r.dist, site: r.site, note: r.note ?? null });

type Profile = { name: string; home: string; level: Level };

function useStoreValue() {
  const [state, setState] = useState<State>(blank);
  /** undefined while we check, null when signed out */
  const [uid, setUid] = useState<string | null | undefined>(LIVE ? undefined : DEMO_USER);
  const [ready, setReady] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [focus, setFocus] = useState<Focus>({});
  /** A race I just picked in the first steps, to celebrate once the map is up */
  const [party, setParty] = useState<string | null>(null);

  const now = useRef({ state, uid });
  now.current = { state, uid };
  const line = useRef(Promise.resolve());
  const waiting = useRef(0);
  /** Set while private changes (gear ticks, bib, who I compare with) wait to be sent */
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Who is signed in
  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = db.auth.onAuthStateChange((_, session) => setUid(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  /** Get the latest from the server. Skipped while changes are still being sent, since those trigger their own. */
  const refresh = useCallback(async () => {
    const id = now.current.uid;
    if (!LIVE || !id) return;
    try {
      const snap = await rpc<Snapshot>('snapshot', { p_week: monday() });
      if (now.current.uid !== id) return;
      setUnreachable(false);
      // What the server says is older than changes that are still on their way.
      if (!waiting.current && !timer.current) setState((s) => applySnapshot(s, snap, id));
    } catch (e) {
      console.warn('Could not refresh', e);
      setUnreachable(true);
    }
  }, []);

  /** Send changes one at a time, in order. If one fails, say so and go back to what the server has. */
  const send = useCallback((job: () => Promise<unknown>, undo: State, fresh = false, title = 'Not saved') => {
    if (!LIVE) return Promise.resolve(true);
    waiting.current++;
    const result = line.current.then(async () => {
      let ok = true;
      try {
        await job();
      } catch (e) {
        ok = false;
        tell(title, explain(e));
        setState(undo);
      }
      waiting.current--;
      if (!waiting.current && (fresh || !ok)) await refresh();
      return ok;
    });
    line.current = result.then(() => {});
    return result;
  }, [refresh]);

  // Load what we saved on the phone, then the latest from the server
  useEffect(() => {
    if (uid === undefined) return;
    let stop = false;
    setReady(false);
    (async () => {
      if (!uid) setState(EMPTY);
      else {
        const raw = await AsyncStorage.getItem(CACHE + uid).catch(() => null);
        if (stop) return;
        const cached = restore(raw, blank());
        setState(cached ?? blank());
        if (cached?.onboarded) setReady(true);
        await refresh();
      }
      if (!stop) setReady(true);
    })();
    return () => { stop = true; };
  }, [uid, refresh]);

  useEffect(() => {
    if (ready && uid) AsyncStorage.setItem(CACHE + uid, JSON.stringify(state)).catch((e) => console.warn('Could not save on the phone', e));
  }, [state, ready, uid]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  // Typing in gear and bib fields is saved a moment after you stop
  const savePrivate = useCallback(() => {
    if (!LIVE) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      send(() => rpc('save_private', { p_data: privatePart(now.current.state) }), now.current.state, true);
    }, 800);
  }, [send]);

  const actions = useMemo(() => {
    /** Show the change at once, then send it. */
    const act = (change: (s: State) => State, job: () => Promise<unknown>, fresh?: boolean) => {
      const before = now.current.state;
      setState(change);
      return send(job, before, fresh);
    };
    const week = () => monday();

    return {
      /** Resolves to false when the server turned it down, for example over a word in the name. */
      saveProfile: (p: Partial<Profile>) => {
        const s = { ...now.current.state, ...p };
        return act(
          (x) => ({ ...x, ...p, onboarded: LIVE ? x.onboarded : true }),
          async () => {
            await rpc('save_profile', { p_name: s.name, p_home: s.home, p_level: s.level });
            // They ticked the box before signing in. Now there is a profile to note it on.
            if (!now.current.state.onboarded) await rpc('agree', { p_version: TERMS });
          },
          true,
        );
      },
      /** Agree to terms that changed since I joined. */
      agree: () => act((x) => ({ ...x, agreed: TERMS }), () => rpc('agree', { p_version: TERMS }), true),
      /** Everything the app keeps about me, as text. */
      myData: async () => {
        if (LIVE) return JSON.stringify(await rpc('my_data'), null, 2);
        const { name, home, mine, done, logs, extras, medals, picks, clubs, rests } = now.current.state;
        return JSON.stringify({ made: new Date().toISOString(), name, home, races: mine, sessions: done, workouts: logs, other_workouts: extras, medals, gear: picks, run_clubs: clubs, weeks_off: rests }, null, 2);
      },
      setStage: (race: string, stage: Stage) =>
        act(
          (s) => log({ ...s, mine: { ...s.mine, [race]: { ...(s.mine[race] ?? { level: s.level, goal: null, bib: '' }), stage } } }, `race|${race}|`, stage ? `race|${race}|${stage}` : undefined),
          () => rpc('set_stage', { p_race: race, p_stage: stage }), true,
        ),
      setLevel: (race: string, level: Level) =>
        act((s) => (s.mine[race] ? { ...s, mine: { ...s.mine, [race]: { ...s.mine[race], level } } } : s), () => rpc('set_level', { p_race: race, p_level: level })),
      /** Sessions a week to aim for. Null means all of them. */
      setGoal: (race: string, goal: number | null) =>
        act((s) => (s.mine[race] ? { ...s, mine: { ...s.mine, [race]: { ...s.mine[race], goal } } } : s), () => rpc('set_goal', { p_race: race, p_goal: goal })),
      /** Take this week off, or start it again. */
      setRest: (on: boolean) =>
        act((s) => ({ ...s, rests: on ? [...s.rests, week()] : s.rests.filter((w) => w !== week()) }), () => rpc('set_rest', { p_week: week(), p_on: on })),
      /** Train for this race first. Null lets the app pick. */
      setMain: (race: string | null) => act((s) => ({ ...s, main: race }), () => rpc('set_main', { p_race: race })),
      /** Say I run with this club, or take it off. */
      setClub: (club: string, on: boolean) =>
        act((s) => log({ ...s, clubs: on ? [club, ...s.clubs.filter((x) => x !== club)] : s.clubs.filter((x) => x !== club) }, `club|${club}`, on ? `club|${club}` : undefined), () => rpc('set_club', { p_club: club, p_on: on }), true),
      setNudgeable: (on: boolean) => act((s) => ({ ...s, nudgeable: on }), () => rpc('set_nudges', { p_on: on })),
      setComparable: (on: boolean) => act((s) => ({ ...s, comparable: on }), () => rpc('set_compare', { p_on: on })),
      nudge: (to: string, race: string, note: number) =>
        act((s) => ({ ...s, nudged: [{ to, race, at: new Date().toISOString(), did: null }, ...s.nudged.filter((n) => n.to !== to)] }), () => rpc('send_nudge', { p_to: to, p_race: race, p_note: note })),
      /** One message per friend per race. Sending another replaces it. */
      wishLuck: (to: string, race: string, text: string) =>
        act((s) => ({ ...s, wished: [...s.wished.filter((w) => w.to !== to || w.race !== race), { to, race, text }] }), () => rpc('wish_luck', { p_to: to, p_race: race, p_text: text })),
      closeNudge: (from: string) => act((s) => ({ ...s, nudges: s.nudges.filter((n) => n.from !== from) }), () => rpc('close_nudge', { p_from: from })),
      /** Remind me at this hour on training days. Kept on this phone only. */
      setRemind: async (hour: number | null) => {
        if (hour !== null && !(await allowReminders())) return tell('Reminders are off', 'Turn on notifications for Race Crew in your iPhone’s Settings, then try again.');
        setState((s) => ({ ...s, remind: hour }));
      },
      /** Notifications on this phone. The iPhone has to agree first. */
      setPush: async (on: boolean) => {
        const said = on ? await askPhone() : 'no', set = (push: State['push']) => setState((s) => ({ ...s, push }));
        // They start as soon as the iPhone lets them.
        if (said === 'settings') return ask('Your iPhone has them turned off', 'Open Settings, tap Notifications and allow them for Race Crew.', [{ text: 'Open Settings', onPress: () => { set('on'); Linking.openSettings().catch(() => {}); } }]);
        if (said === 'no') forgetPhone();
        set(said === 'yes' ? 'on' : 'off');
      },
      /** Which ones, on every phone I use */
      setPushes: (asks: boolean, cheers: boolean) => act((s) => ({ ...s, pushAsks: asks, pushCheers: cheers }), () => rpc('set_pushes', { p_asks: asks, p_cheers: cheers })),
      setEntry: (race: string, e: { bib?: string; aim?: number | null }) => {
        setState((s) => (s.mine[race] ? { ...s, mine: { ...s.mine, [race]: { ...s.mine[race], ...e } } } : s));
        savePrivate();
      },
      /** Put a session of my plan on another day. Gives the Monday it holds from. */
      move: (...[race, week, i, to, how]: Parameters<typeof moveSession> extends [State, ...infer R] ? R : never) => {
        const { days, from } = moveSession(now.current.state, race, week, i, to, how);
        setState((s) => ({ ...s, days }));
        savePrivate();
        return from;
      },
      /** Go back to the plan's own days. */
      resetDays: (race: Race) => {
        const { days, from } = resetDays(now.current.state, race);
        setState((s) => ({ ...s, days }));
        savePrivate();
        return from;
      },
      leave: (race: string) =>
        act(
          (s) => {
            const { [race]: _, ...mine } = s.mine, { [race]: __, ...days } = s.days;
            return { ...log(log(s, `race|${race}|`), `done|${race}|`), mine, days, added: s.added.filter((r) => r.id !== race || (LIVE && s.people.some((p) => p.races.some((x) => x.race === race)))) };
          },
          () => rpc('leave_race', { p_race: race }), true,
        ),
      toggleSession: (race: string, i: number) => {
        const k = weekKey(race), { [`${k}|${i}`]: _, ...logs } = now.current.state.logs;
        const on = !(now.current.state.done[k] ?? []).includes(i);
        return act(
          // Training answers any nudge about this race.
          (s) => log({ ...s, nudges: on ? s.nudges.filter((n) => n.race !== race) : s.nudges, logs, done: { ...s.done, [k]: on ? [...(s.done[k] ?? []), i] : (s.done[k] ?? []).filter((x) => x !== i) } }, `done|${race}|${week()}|${i}`, on ? `done|${race}|${week()}|${i}` : undefined),
          () => rpc('set_checkin', { p_race: race, p_week: week(), p_session: i, p_done: on }),
        );
      },
      /** Say how a ticked session went. Resolves to false when the server turned it down, for example over a word in the note. */
      logWorkout: (race: string, week: string, i: number, kind: ExtraKind, w: Workout) => {
        const key = `${race}|${week}|${i}`, empty = isEmpty(w);
        return act(
          (s) => {
            const { [key]: _, ...logs } = s.logs;
            return { ...s, logs: empty ? logs : { ...logs, [key]: w }, feed: s.feed.map((f) => (f.who === ME && f.item === `done|${key}` ? { ...f, log: empty ? null : w } : f)) };
          },
          () => rpc('log_workout', { p_race: race, p_week: week, p_session: i, p_kind: kind, p_meters: w.meters, p_secs: w.secs, p_feel: w.feel, p_note: w.note }),
        );
      },
      /** Add a workout outside the plan, or change one. */
      saveExtra: (x: Extra) =>
        act(
          (s) => {
            const item = `extra|${x.id}|${x.kind}`, isNew = !s.extras.some((e) => e.id === x.id);
            const next = { ...s, extras: [x, ...s.extras.filter((e) => e.id !== x.id)].sort((a, b) => b.day.localeCompare(a.day)) };
            return isNew ? log(next, '-', item, x.log) : { ...next, feed: s.feed.map((f) => (f.who === ME && f.item.startsWith(`extra|${x.id}|`) ? { ...f, item, log: x.log } : f)) };
          },
          () => rpc('save_extra', { p_id: x.id, p_kind: x.kind, p_day: x.day, p_meters: x.log.meters, p_secs: x.log.secs, p_feel: x.log.feel, p_note: x.log.note }),
        ),
      deleteExtra: (id: string) => act((s) => ({ ...log(s, `extra|${id}|`), extras: s.extras.filter((x) => x.id !== id) }), () => rpc('delete_extra', { p_id: id })),
      /** Let an app add my workouts by itself, or stop it. Only in the demo so far, see docs/connect-apps.md. */
      setLink: (app: Source, on: boolean) =>
        setState((s) => {
          const { [app]: _, ...links } = s.links;
          return { ...s, links: on ? { ...links, [app]: { last: null } } : links };
        }),
      /** Workouts a connected app sent. Says where they went. */
      bringIn: (list: Activity[]) => {
        const got = receive(now.current.state, list);
        setState(got.state);
        return got;
      },
      startChallenge: (c: Pick<Challenge, 'measure' | 'starts' | 'weeks'>, to: string[]) => {
        const id = Crypto.randomUUID();
        return act(
          (s) => ({ ...s, challenges: [...s.challenges, { ...c, id, done: false, state: 1, from: null, size: 1, asked: to, board: [{ id: ME, name: s.name, score: 0, won: false }] }] }),
          () => rpc('start_challenge', { p_id: id, p_measure: c.measure, p_starts: c.starts, p_weeks: c.weeks, p_to: to }), true,
        );
      },
      inviteChallenge: (id: string, to: string[]) =>
        act((s) => ({ ...s, challenges: s.challenges.map((c) => (c.id === id ? { ...c, asked: [...c.asked, ...to] } : c)) }), () => rpc('invite_challenge', { p_id: id, p_to: to }), true),
      /** Join, say no, or leave. */
      answerChallenge: (id: string, yes: boolean) =>
        act(
          (s) => ({ ...s, challenges: s.challenges.flatMap((c) => (c.id !== id ? [c] : yes ? [{ ...c, state: 1 as const, size: c.size + 1, asked: c.asked.filter((x) => x !== ME), board: [...c.board, { id: ME, name: s.name, score: 0, won: false }] }] : [])) }),
          () => rpc('answer_challenge', { p_id: id, p_yes: yes }), true,
        ),
      /** Miles or km. Kept on this phone only. */
      setUnits: (units: Units) => setState((s) => ({ ...s, units })),
      toggleGear: (race: string, item: string) => {
        setState((s) => ({ ...s, gear: { ...s.gear, [gearKey(race, item)]: !s.gear[gearKey(race, item)] } }));
        savePrivate();
      },
      addGear: (race: string, item: string) => {
        setState((s) => ({ ...s, extraGear: { ...s.extraGear, [race]: [...new Set([...(s.extraGear[race] ?? []), item])] } }));
        savePrivate();
      },
      cheer: (person: string, race: string) =>
        act((s) => ({ ...s, cheers: { ...s.cheers, [cheerKey(person, race)]: true } }), () => rpc('send_cheer', { p_to: person, p_race: race, p_week: week() })),
      post: (race: string, text: string) => {
        const id = Crypto.randomUUID();
        return act((s) => ({ ...s, posts: [{ id, race, who: ME, text, at: new Date().toISOString() }, ...s.posts] }), () => rpc('add_post', { p_id: id, p_race: race, p_body: text }), true);
      },
      deletePost: (id: string) => act((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== id) }), () => rpc('delete_post', { p_id: id })),
      /** Put a city on my map, or take it off. */
      setCity: (city: string, on: boolean) => {
        setState((s) => ({ ...s, cities: [...(on ? [city] : []), ...s.cities.filter((x) => x !== city)].slice(0, MOST_CITIES) }));
        savePrivate();
      },
      /** `to` is who to invite, for a private race. */
      addRace: (race: Omit<Race, 'id'>, to: string[] = []) => {
        const id = `added-${Crypto.randomUUID()}`;
        const sent = act(
          (s) => ({ ...s, added: [...s.added, { ...race, id, asked: to }], mine: { ...s.mine, [id]: { stage: 1, level: s.level, goal: null, bib: '' } } }),
          () => rpc('add_race', { p_id: id, p_type: race.type, p_race: raceParts(race), p_private: !!race.private, p_to: to }),
          true,
        );
        return { id, sent };
      },
      /** Change a race I added. Everyone on it sees the change, and what the date was. */
      changeRace: (id: string, to: Parameters<typeof raceParts>[0]) => {
        const race = raceParts(to);
        return act(
          (s) => ({ ...s, added: s.added.map((r) => (r.id === id ? { ...r, ...race, end: race.end ?? '', was: race.start === r.start ? r.was : race.start === r.was ? null : r.start, label: shortName(race.name) } : r)) }),
          () => rpc('change_race', { p_race: id, p_new: race }), true,
        );
      },
      inviteRace: (id: string, to: string[]) =>
        act((s) => ({ ...s, added: s.added.map((r) => (r.id === id ? { ...r, asked: [...(r.asked ?? []), ...to] } : r)) }), () => rpc('invite_race', { p_race: id, p_to: to }), true),
      declineRace: (id: string) =>
        act((s) => ({ ...s, raceAsks: s.raceAsks.filter((x) => x.race !== id), added: s.added.filter((r) => r.id !== id) }), () => rpc('decline_race', { p_race: id }), true),
      /** Let everyone see a private race I added. */
      openRace: (id: string) =>
        act((s) => ({ ...s, added: s.added.map((r) => (r.id === id ? { ...r, private: false, asked: [] } : r)) }), () => rpc('open_race', { p_race: id }), true),
      report: async (kind: 'post' | 'person' | 'race' | 'comment' | 'picture', target: string, reason: string) => {
        const ok = await act(
          (s) => (kind === 'post' ? { ...s, posts: s.posts.filter((p) => p.id !== target) } : kind === 'comment' ? { ...s, feed: s.feed.map((f) => ({ ...f, comments: f.comments.filter((k) => k.id !== target) })) } : s),
          () => rpc('report', { p_kind: kind, p_target: target, p_reason: reason }), true,
        );
        if (ok) tell('Thanks for telling us', 'We review reports within 24 hours.');
        return ok;
      },
      setBlock: (id: string, name: string, on: boolean) =>
        act(
          (s) => on
            ? { ...s, people: s.people.filter((p) => p.id !== id), asks: s.asks.filter((p) => p.id !== id), plans: s.plans.filter((p) => p.from !== id), callouts: s.callouts.filter((c) => c.from !== id && c.to !== id), raceAsks: s.raceAsks.filter((x) => x.from !== id), nudges: s.nudges.filter((n) => n.from !== id), nudged: s.nudged.filter((n) => n.to !== id), feed: without(s, id), meets: s.meets.filter((m) => m.host !== id), wishes: s.wishes.filter((w) => w.from !== id), posts: s.posts.filter((p) => p.who !== id), blocked: [...s.blocked, { id, name }] }
            : { ...s, blocked: s.blocked.filter((b) => b.id !== id) },
          () => rpc('set_block', { p_user: id, p_on: on }), true,
        ),
      /** What I use for one kind of gear. Picking it again, or an empty item, clears it. */
      setPick: (type: RaceType, slot: string, item: string) => {
        const key = `${type}|${slot}`;
        const next = now.current.state.picks[key] === item ? '' : item;
        return act(
          (s) => {
            const { [key]: _, ...rest } = s.picks;
            return log({ ...s, picks: next ? { ...rest, [key]: next } : rest }, `gear|${key}|`, next ? `gear|${key}|${next}` : undefined);
          },
          () => rpc('set_pick', { p_type: type, p_slot: slot, p_item: next }),
        );
      },
      /** Only in the demo until payments are set up, see docs/making-money.md. */
      startPlus: async (offer: Offer, remind: boolean) => {
        const ok = remind && (await allowReminders());
        setState((s) => ({ ...s, plus: `${offer}|${iso(midnight())}`, plusRemind: ok }));
      },
      endPlus: () => setState((s) => ({ ...s, plus: null, plusRemind: false })),
      hideStart: () => setState((s) => ({ ...s, startHidden: true })),
      setDivision: (division: Division) => {
        setState((s) => ({ ...s, division }));
        savePrivate();
      },
      /** `goal` is what the time is worth. What hangs is decided here the same way as on the server. */
      saveMedal: (m: Omit<Medal, 'rank' | 'verified' | 'waiting' | 'note'> & { goal: Rank }) =>
        act(
          (s) => {
            const old = s.medals.find((x) => x.id === m.id);
            const same = old && old.type === m.type && old.name === m.name && old.date === m.date && old.secs === m.secs && old.goal === m.goal;
            const made: Medal = same ? { ...old, shown: m.shown } : { ...m, rank: hangs(m.goal), verified: false };
            const next = { ...s, medals: [made, ...s.medals.filter((x) => x.id !== m.id)].sort((a, b) => b.date.localeCompare(a.date)) };
            const clean = old ? log(next, `medal|${old.type}|${old.rank}|${old.name}`) : m.race ? log(next, `race|${m.race}|`) : next;
            return m.shown ? log(clean, '-', `medal|${m.type}|${made.rank}|${m.name}`) : clean;
          },
          () => rpc('save_medal', { p_id: m.id, p_race: m.race ?? null, p_type: m.type, p_name: m.name, p_on: m.date, p_secs: m.secs, p_rank: m.goal, p_shown: m.shown }), true,
        ),
      /** Send a medal to be matched with the official result. These details go to the server only and are not kept on the phone. */
      checkMedal: (id: string, p: { link: string; name: string; born: string; bib: string; field: Division }) =>
        act(
          (s) => ({ ...s, medals: s.medals.map((m) => (m.id === id ? { ...m, waiting: true, note: null } : m)) }),
          () => rpc('check_medal', { p_medal: id, p_link: p.link, p_name: p.name, p_born: p.born, p_bib: p.bib, p_field: p.field || null }), true,
        ),
      reviewMedal: (claim: Claim, ok: boolean, note: string | null) =>
        send(() => rpc('review_medal', { p_medal: claim.medal, p_sent: claim.sent, p_ok: ok, p_note: note }), now.current.state, true),
      deleteMedal: (m: Medal) =>
        act((s) => ({ ...log(s, `medal|${m.type}|${m.rank}|${m.name}`), medals: s.medals.filter((x) => x.id !== m.id) }), () => rpc('delete_medal', { p_id: m.id }), true),
      addFriend: async (code: string) => {
        if (!LIVE) {
          tell('This is the demo', 'Codes work once accounts are switched on. Try saying yes to Priya instead.');
          return false;
        }
        let got = '';
        const ok = await send(async () => { got = await rpc<string>('add_friend', { p_code: code }); }, now.current.state, true, 'Not added');
        if (ok) tell(got === 'asked' ? 'Request sent' : 'You’re friends now', got === 'asked' ? 'You’ll see each other once they say yes.' : got === 'golden' ? 'And friends see your name in gold for a year.' : undefined);
        return ok;
      },
      /** Whose friend code is this? Null when it is nobody's. */
      whoInvited: async (code: string): Promise<Inviter | null> => (LIVE ? rpc<Inviter | null>('who_invited', { p_code: code }) : demoInviter(now.current.state, code)),
      /** I signed up with this friend's code. Remember who it was on their races, and ask to be friends. */
      acceptInvite: (from: Inviter, code: string) => {
        setState((s) => ({ ...s, gold: from.gold && !LIVE ? yearFrom(new Date()) : s.gold, invitedBy: { ...s.invitedBy, ...Object.fromEntries(from.races.map((id) => [id, { id: from.id, name: from.name }])) } }));
        // Signing up must not stop here if they are gone by now.
        return send(() => rpc('add_friend', { p_code: code }).catch((e) => console.warn('Could not add who invited me', e)), now.current.state, true);
      },
      /** Get my three golden bibs. They are made the first time. */
      getGolden: () => send(() => rpc('golden_bibs'), now.current.state, true),
      /** Whose name goes on one. Only this phone knows, and in the demo they turn up a moment later. */
      giveGolden: (n: number, name: string) => {
        setState((s) => ({ ...s, goldenTo: { ...s.goldenTo, [n]: name } }));
        if (!LIVE) setTimeout(() => setState((s) => demoJoins(s, n)), 9000);
      },
      sawGolden: (n: number) => setState((s) => ({ ...s, goldenSeen: [...s.goldenSeen, n] })),
      /** My year, for the recap. Fails when the phone is offline. */
      getYear: async (year: number): Promise<Year> => (LIVE ? yearOf(now.current.state, await rpc<YearRows>('my_year', { p_year: year }), year) : demoYear(now.current.state, year)),
      /** I sent my friend code with this race, so whoever signs up with it may see that I am on it. */
      inviteTo: (race: Race) => { if (LIVE && !race.private) line.current = line.current.then(() => rpc('invite_to_race', { p_race: race.id })).then(() => {}, (e) => console.warn('Could not save the invitation', e)); },
      /** Someone too young was signing up. Nothing is kept, not even the sign-in. */
      turnAway: async () => {
        if (!LIVE) return;
        await rpc('delete_account').catch((e) => console.warn('Could not remove the sign-in', e));
        await db?.auth.signOut({ scope: 'local' });
      },
      askFriend: (id: string) => act((s) => ({ ...s, asked: [...s.asked, id] }), () => rpc('ask_friend', { p_user: id }), true),
      answerFriend: (id: string, yes: boolean) =>
        act(
          (s) => ({ ...s, asks: s.asks.filter((p) => p.id !== id), people: s.people.map((p) => (yes && p.id === id ? { ...p, friend: true } : p)) }),
          () => rpc('answer_friend', { p_user: id, p_yes: yes }), true,
        ),
      removeFriend: (id: string) =>
        act(
          (s) => ({ ...s, people: s.people.map((p) => (p.id === id ? { ...p, friend: false } : p)), plans: s.plans.filter((p) => p.from !== id), callouts: s.callouts.filter((c) => c.from !== id && c.to !== id), sent: s.sent.filter((p) => p.to !== id), nudges: s.nudges.filter((n) => n.from !== id), nudged: s.nudged.filter((n) => n.to !== id), feed: without(s, id), meets: s.meets.filter((m) => m.host !== id) }),
          () => rpc('remove_friend', { p_user: id }), true,
        ),
      sendPlan: (race: string, to: string[]) =>
        act((s) => ({ ...s, sent: [...s.sent, ...to.map((id) => ({ to: id, race }))] }), () => rpc('send_plan', { p_race: race, p_to: to }), true),
      /** Saying yes puts me on the race with the same plan. */
      answerPlan: (from: string, race: string, yes: boolean) =>
        act(
          (s) => {
            const plan = s.plans.find((p) => p.from === from && p.race === race);
            const rest = { ...s, plans: s.plans.filter((p) => p !== plan) };
            if (!yes || !plan) return rest;
            const was = s.mine[race];
            const next = { ...rest, mine: { ...s.mine, [race]: { ...(was ?? { goal: null, bib: '' }), stage: Math.max(1, was?.stage ?? 0) as Stage, level: plan.level } } };
            return was?.stage ? next : log(next, `race|${race}|`, `race|${race}|1`);
          },
          () => rpc('answer_plan', { p_from: from, p_race: race, p_yes: yes }), true,
        ),
      /** Put a friend's name on the bib of a race. In the demo they answer after a moment. */
      callOut: (to: string, race: string) => {
        const c: Callout = { from: ME, to, race, at: new Date().toISOString(), answer: 0 };
        if (!LIVE) setTimeout(() => setState((s) => demoAnswer(s, c)), 5000);
        return act((s) => ({ ...s, callouts: [c, ...s.callouts.filter((x) => calloutKey(x) !== calloutKey(c))] }), () => rpc('call_out', { p_to: to, p_race: race }), true);
      },
      /** Someone without the app got a bib with their name on it, or I say how it went. Kept on this phone. */
      noteCallout: (c: Pick<Callout, 'race' | 'answer'> & { name: string; at?: string }) =>
        setState((s) => { const made: Callout = { from: ME, to: '', at: new Date().toISOString(), ...c }; return { ...s, callouts: [made, ...s.callouts.filter((x) => calloutKey(x) !== calloutKey(made))].slice(0, 60) }; }),
      /** Not this time. Whoever called me out sees that. */
      dodge: (from: string, race: string) =>
        act((s) => ({ ...s, callouts: s.callouts.map((c) => (c.from === from && c.to === ME && c.race === race ? { ...c, answer: 2 as const } : c)) }), () => rpc('dodge', { p_from: from, p_race: race })),
      comment: (who: string, item: string, text: string) => {
        const id = Crypto.randomUUID();
        return act(
          (s) => ({ ...s, feed: s.feed.map((f) => (f.who === who && f.item === item ? { ...f, comments: [...f.comments, { id, who: ME, text, at: new Date().toISOString() }] } : f)) }),
          () => rpc('add_comment', { p_id: id, p_owner: who === ME ? now.current.uid : who, p_item: item, p_text: text }), true,
        );
      },
      deleteComment: (id: string) => act((s) => ({ ...s, feed: s.feed.map((f) => ({ ...f, comments: f.comments.filter((k) => k.id !== id) })) }), () => rpc('delete_comment', { p_id: id })),
      /** I have seen everything under this so far. */
      markRead: (who: string, item: string) =>
        setState((s) => {
          const key = threadKey({ who, item }), last = s.feed.find((f) => f.who === who && f.item === item)?.comments.at(-1)?.at;
          return last && s.read[key] !== last ? { ...s, read: { ...s.read, [key]: last } } : s;
        }),
      /** I have seen the high fives I got so far. */
      markFives: () =>
        setState((s) => {
          const fresh = newFives(s);
          return fresh.length ? { ...s, fived: { ...s.fived, ...Object.fromEntries(fresh.map(({ act: a }) => [threadKey(a), a.fives])) } } : s;
        }),
      /** I have seen this crew chat so far. */
      markChat: (race: string) =>
        setState((s) => {
          const last = newPosts(s, race).map((p) => p.at).sort((a, b) => +new Date(b) - +new Date(a))[0];
          return last ? { ...s, chats: { ...s.chats, [race]: last } } : s;
        }),
      planMeet: (m: Pick<Meet, 'kind' | 'day' | 'time' | 'place' | 'note'>, to: string[]) => {
        const id = Crypto.randomUUID();
        return act(
          (s) => ({ ...s, meets: [...s.meets, { ...m, id, host: ME, state: 1 as const, size: 1, going: [{ id: ME, name: s.name }], asked: to }].sort((a, b) => `${a.day}${a.time}`.localeCompare(`${b.day}${b.time}`)) }),
          () => rpc('plan_meet', { p_id: id, p_kind: m.kind, p_day: m.day, p_time: m.time, p_place: m.place, p_note: m.note, p_to: to }), true,
        );
      },
      answerMeet: (id: string, yes: boolean) =>
        act(
          (s) => ({ ...s, meets: s.meets.flatMap((m) => (m.id !== id ? [m] : yes ? [{ ...m, state: 1 as const, size: m.size + 1, going: [...m.going, { id: ME, name: s.name }] }] : [])) }),
          () => rpc('answer_meet', { p_id: id, p_yes: yes }), true,
        ),
      cancelMeet: (id: string) => act((s) => ({ ...s, meets: s.meets.filter((m) => m.id !== id) }), () => rpc('cancel_meet', { p_id: id })),
      highFive: (who: string, item: string) => {
        const on = !now.current.state.feed.some((f) => f.who === who && f.item === item && f.fives.includes(ME));
        return act(
          (s) => ({ ...s, feed: s.feed.map((f) => (f.who === who && f.item === item ? { ...f, fives: on ? [...f.fives, ME] : f.fives.filter((id) => id !== ME) } : f)) }),
          () => rpc('high_five', { p_to: who, p_item: item, p_on: on }),
        );
      },
      signOut: async () => {
        clearTimeout(timer.current);
        timer.current = undefined;
        const id = now.current.uid;
        clearReminders();
        await line.current;
        await forgetPhone();
        await db?.auth.signOut({ scope: 'local' });
        if (id) await AsyncStorage.removeItem(CACHE + id);
      },
      /** Delete the account on the server, or wipe the demo. */
      deleteAccount: async () => {
        const id = now.current.uid;
        clearTimeout(timer.current);
        timer.current = undefined;
        if (!LIVE) return setState(blank());
        if (!(await revokeApple())) return;
        try {
          await line.current;
          await rpc('delete_account');
        } catch (e) {
          tell('Your account was not deleted', explain(e).replace('That was not saved.', 'Please try again.'));
          return;
        }
        clearReminders();
        await forgetPhone();
        await db?.auth.signOut({ scope: 'local' });
        if (id) await AsyncStorage.removeItem(CACHE + id);
        if (id) await dropPhotos(id).catch(() => {});
        for (const f of id ? await takeClips(id).catch(() => []) : []) await dropFilm(f).catch(() => {});
        tell('Account deleted', 'Your profile, races, check-ins and posts are gone.');
      },
    };
  }, [savePrivate, send]);

  return { state, uid, ready, unreachable, refresh, filter, setFilter, focus, setFocus, party, setParty, ...actions };
}

const Store = createContext<ReturnType<typeof useStoreValue> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Store value={useStoreValue()}>{children}</Store>;
}

export function useStore() {
  const v = use(Store);
  if (!v) throw new Error('useStore needs StoreProvider above it');
  return v;
}
