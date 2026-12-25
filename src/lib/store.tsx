import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Focus } from './map-model';
import { gearKey, weekKey } from './select';
import { EMPTY, type Filter, type Race, type Stage, type State } from './types';

const KEY = 'race-crew/v1';

function useStoreValue() {
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [focus, setFocus] = useState<Focus>({});
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...EMPTY, ...JSON.parse(raw) });
      })
      .catch((e) => console.warn('Could not load saved data', e))
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch((e) => console.warn('Could not save', e));
  }, [state]);

  const patch = useCallback((p: Partial<State>) => setState((s) => ({ ...s, ...p })), []);

  const actions = useMemo(
    () => ({
      setStage: (race: string, stage: Stage) =>
        setState((s) => ({ ...s, mine: { ...s.mine, [race]: { ...(s.mine[race] ?? { bib: '', time: '' }), stage } } })),
      setEntry: (race: string, e: { bib?: string; time?: string }) =>
        setState((s) => (s.mine[race] ? { ...s, mine: { ...s.mine, [race]: { ...s.mine[race], ...e } } } : s)),
      leave: (race: string) =>
        setState((s) => {
          const { [race]: _, ...mine } = s.mine;
          return { ...s, mine, added: s.added.filter((r) => r.id !== race) };
        }),
      toggleSession: (race: string, i: number) =>
        setState((s) => {
          const k = weekKey(race);
          const cur = s.done[k] ?? [];
          return { ...s, done: { ...s.done, [k]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } };
        }),
      toggleGear: (race: string, item: string) =>
        setState((s) => ({ ...s, gear: { ...s.gear, [gearKey(race, item)]: !s.gear[gearKey(race, item)] } })),
      addGear: (race: string, item: string) =>
        setState((s) => ({ ...s, extraGear: { ...s.extraGear, [race]: [...new Set([...(s.extraGear[race] ?? []), item])] } })),
      cheer: (key: string) => setState((s) => ({ ...s, cheers: { ...s.cheers, [key]: true } })),
      post: (race: string, text: string) =>
        setState((s) => ({ ...s, posts: [{ id: `${Date.now()}`, race, text, at: new Date().toISOString() }, ...s.posts] })),
      deletePost: (id: string) => setState((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== id) })),
      addRace: (race: Race) =>
        setState((s) => ({ ...s, added: [...s.added, race], mine: { ...s.mine, [race.id]: { stage: 1, bib: '', time: '' } } })),
      eraseAll: () => setState(EMPTY),
    }),
    [],
  );

  return { state, ready, patch, filter, setFilter, focus, setFocus, ...actions };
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
