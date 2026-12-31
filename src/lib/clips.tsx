import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { tell } from './ask';
import { LIVE } from './backend';
import { dropFilm, saveFilm } from './clip-files';
import { clipsOf, keepClips } from './clip-store';
import { filesOf, type Clips } from './day-one';
import { useStore } from './store';

// The messages from day one. Nobody else ever gets them: they are not in the state that goes to the server.

type Value = {
  clips: Record<string, Clips>;
  /** Keep a film for a race: the one from day one, or the answer from the finish. False when there was no room. */
  keep: (race: string, which: 'start' | 'finish', uri: string, secs: number) => Promise<boolean>;
  unseal: (race: string) => Promise<void>;
  drop: (race: string) => Promise<void>;
};
const Films = createContext<Value>({ clips: {}, keep: async () => false, unseal: async () => {}, drop: async () => {} });

export function ClipsProvider({ children }: { children: ReactNode }) {
  const { uid, state } = useStore();
  const [clips, setClips] = useState<Record<string, Clips>>({});
  const who = useRef(uid), now = useRef(clips);
  who.current = uid;
  now.current = clips;
  useEffect(() => {
    setClips({});
    if (!uid) return;
    let stop = false;
    clipsOf(uid).then((all) => { if (!stop) setClips(all); }).catch((e) => console.warn('Could not get the films', e));
    return () => { stop = true; };
  }, [uid]);

  const put = useCallback(async (race: string, next: Clips | null) => {
    if (!who.current) return;
    await keepClips(who.current, race, next);
    setClips(({ [race]: _, ...rest }) => (next ? { ...rest, [race]: next } : rest));
  }, []);
  const drop = useCallback(async (race: string) => {
    const files = filesOf(now.current[race]);
    if (!files.length) return;
    await put(race, null);
    for (const f of files) await dropFilm(f).catch(() => {});
  }, [put]);

  // Starting the demo over takes them along. In the real app that happens when the account is deleted.
  const before = useRef(false);
  useEffect(() => {
    if (before.current && !state.onboarded && !LIVE) for (const race of Object.keys(now.current)) drop(race).catch(() => {});
    before.current = state.onboarded;
  }, [state.onboarded, drop]);

  const keep = useCallback(async (race: string, which: 'start' | 'finish', uri: string, secs: number) => {
    const had = now.current[race], old = had?.[which]?.file;
    try {
      const file = await saveFilm(uri);
      await put(race, { ...had, [which]: { file, at: new Date().toISOString(), secs } });
      if (old) await dropFilm(old).catch(() => {});
      return true;
    } catch (e) {
      console.warn('Could not keep the film', e);
      tell('That video was not saved', 'There may be no room left for it. Free some up and try again.');
      return false;
    }
  }, [put]);
  const unseal = useCallback(async (race: string) => { const c = now.current[race]; if (c) await put(race, { ...c, opened: true }); }, [put]);

  const value = useMemo(() => ({ clips, keep, unseal, drop }), [clips, keep, unseal, drop]);
  return <Films value={value}>{children}</Films>;
}
export const useClips = () => use(Films);
