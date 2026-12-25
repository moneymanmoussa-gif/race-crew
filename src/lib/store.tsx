import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { revokeApple } from './apple';
import { tell } from './ask';
import { db, explain, LIVE, rpc } from './backend';
import { monday } from './dates';
import type { Focus } from './map-model';
import { demoState } from './sample';
import { gearKey, ME, weekKey } from './select';
import { applySnapshot, cheerKey, privatePart, type Snapshot } from './snapshot';
import { EMPTY, type Filter, type Level, type Race, type Stage, type State } from './types';

const CACHE = 'race-crew/v2/';
const DEMO_USER = 'demo';
const blank = () => (LIVE ? EMPTY : demoState());

type Profile = { name: string; home: string; level: Level; open: boolean };

function useStoreValue() {
  const [state, setState] = useState<State>(blank);
  /** undefined while we check, null when signed out */
  const [uid, setUid] = useState<string | null | undefined>(LIVE ? undefined : DEMO_USER);
  const [ready, setReady] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [focus, setFocus] = useState<Focus>({});

  const now = useRef({ state, uid });
  now.current = { state, uid };
  const line = useRef(Promise.resolve());
  const waiting = useRef(0);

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
      if (!waiting.current) setState((s) => applySnapshot(s, snap, id));
    } catch (e) {
      console.warn('Could not refresh', e);
      setUnreachable(true);
    }
  }, []);

  /** Send changes one at a time, in order. If one fails, say so and go back to what the server has. */
  const send = useCallback((job: () => Promise<unknown>, undo: State, fresh = false) => {
    if (!LIVE) return Promise.resolve(true);
    waiting.current++;
    const result = line.current.then(async () => {
      let ok = true;
      try {
        await job();
      } catch (e) {
        ok = false;
        tell('Not saved', explain(e));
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
        const cached = raw ? ({ ...blank(), ...JSON.parse(raw) } as State) : null;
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

  // Typing in gear, bib and time fields is saved a moment after you stop
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const savePrivate = useCallback(() => {
    if (!LIVE) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => send(() => rpc('save_private', { p_data: privatePart(now.current.state) }), now.current.state), 800);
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
          () => rpc('save_profile', { p_name: s.name, p_home: s.home, p_level: s.level, p_open: s.open }),
          true,
        );
      },
      setStage: (race: string, stage: Stage) =>
        act((s) => ({ ...s, mine: { ...s.mine, [race]: { ...(s.mine[race] ?? { bib: '', time: '' }), stage } } }), () => rpc('set_stage', { p_race: race, p_stage: stage }), true),
      setEntry: (race: string, e: { bib?: string; time?: string }) => {
        setState((s) => (s.mine[race] ? { ...s, mine: { ...s.mine, [race]: { ...s.mine[race], ...e } } } : s));
        savePrivate();
      },
      leave: (race: string) =>
        act(
          (s) => {
            const { [race]: _, ...mine } = s.mine;
            return { ...s, mine, added: s.added.filter((r) => r.id !== race || (LIVE && s.people.some((p) => p.races.some((x) => x.race === race)))) };
          },
          () => rpc('leave_race', { p_race: race }), true,
        ),
      toggleSession: (race: string, i: number) => {
        const k = weekKey(race);
        const on = !(now.current.state.done[k] ?? []).includes(i);
        return act(
          (s) => ({ ...s, done: { ...s.done, [k]: on ? [...(s.done[k] ?? []), i] : (s.done[k] ?? []).filter((x) => x !== i) } }),
          () => rpc('set_checkin', { p_race: race, p_week: week(), p_session: i, p_done: on }),
        );
      },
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
      addRace: (race: Omit<Race, 'id'>) => {
        const id = `added-${Crypto.randomUUID()}`;
        const sent = act(
          (s) => ({ ...s, added: [...s.added, { ...race, id }], mine: { ...s.mine, [id]: { stage: 1, bib: '', time: '' } } }),
          () => rpc('add_race', { p_id: id, p_type: race.type, p_name: race.name, p_city: race.city, p_start: race.start, p_lat: race.lat, p_lon: race.lon }),
          true,
        );
        return { id, sent };
      },
      report: async (kind: 'post' | 'person' | 'race', target: string, reason: string) => {
        const ok = await act(
          (s) => (kind === 'post' ? { ...s, posts: s.posts.filter((p) => p.id !== target) } : s),
          () => rpc('report', { p_kind: kind, p_target: target, p_reason: reason }), true,
        );
        if (ok) tell('Thanks for telling us', 'We review reports within 24 hours.');
      },
      setBlock: (id: string, name: string, on: boolean) =>
        act(
          (s) => on
            ? { ...s, people: s.people.filter((p) => p.id !== id), posts: s.posts.filter((p) => p.who !== id), blocked: [...s.blocked, { id, name }] }
            : { ...s, blocked: s.blocked.filter((b) => b.id !== id) },
          () => rpc('set_block', { p_user: id, p_on: on }), true,
        ),
      signOut: async () => {
        clearTimeout(timer.current);
        const id = now.current.uid;
        await line.current;
        await db?.auth.signOut({ scope: 'local' });
        if (id) await AsyncStorage.removeItem(CACHE + id);
      },
      /** Delete the account on the server, or wipe the demo. */
      deleteAccount: async () => {
        const id = now.current.uid;
        clearTimeout(timer.current);
        if (!LIVE) return setState(blank());
        if (!(await revokeApple())) return;
        try {
          await line.current;
          await rpc('delete_account');
        } catch (e) {
          tell('Your account was not deleted', explain(e).replace('That was not saved.', 'Please try again.'));
          return;
        }
        await db?.auth.signOut({ scope: 'local' });
        if (id) await AsyncStorage.removeItem(CACHE + id);
        tell('Account deleted', 'Your profile, races, check-ins and posts are gone.');
      },
    };
  }, [savePrivate, send]);

  return { state, uid, ready, unreachable, refresh, filter, setFilter, focus, setFocus, ...actions };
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
