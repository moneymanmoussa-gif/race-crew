import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { tell } from './ask';
import { explain, LIVE, rpc } from './backend';
import { merge, readKept, type Kept, type Sent } from './face-data';
import { SAMPLE_FACES } from './sample-faces';
import { friendsOf, ME } from './select';
import { useStore } from './store';

// Profile pictures. They are kept apart from everything else the app saves, so ticking off a workout does not write them all again.

const KEY = 'race-crew/faces/';

type Value = { faces: Record<string, string>; setFace: (jpeg: string) => Promise<boolean>; dropFace: (id: string) => void };
const Faces = createContext<Value>({ faces: {}, setFace: async () => false, dropFace: () => {} });

export function FacesProvider({ children }: { children: ReactNode }) {
  const { uid, state } = useStore();
  const [kept, setKept] = useState<Kept>({});
  /** Whose pictures are loaded, so nobody else's are written over them */
  const [whose, setWhose] = useState('');
  const now = useRef(kept);
  now.current = kept;

  const sync = useCallback(async () => {
    if (!LIVE || !uid) return;
    try {
      for (let more = true; more; ) {
        const have = Object.fromEntries(Object.entries(now.current).map(([id, f]) => [id === ME ? uid : id, f.at]));
        const sent = await rpc<Sent>('faces', { p_have: have });
        now.current = merge(now.current, sent, uid);
        setKept(now.current);
        more = sent.fresh.length === 30;
      }
    } catch (e) {
      console.warn('Could not get the pictures', e);
    }
  }, [uid]);

  const last = useRef('');
  useEffect(() => {
    if (!uid) {
      // Signed out: nothing of theirs stays on the phone.
      setKept({});
      setWhose('');
      if (last.current) AsyncStorage.removeItem(KEY + last.current).catch(() => {});
      last.current = '';
      return;
    }
    last.current = uid;
    let stop = false;
    AsyncStorage.getItem(KEY + uid).catch(() => null).then((raw) => {
      if (stop) return;
      setKept(readKept(raw));
      setWhose(uid);
    });
    return () => { stop = true; };
  }, [uid]);
  useEffect(() => {
    if (whose) AsyncStorage.setItem(KEY + whose, JSON.stringify(kept)).catch((e) => console.warn('Could not save the pictures', e));
  }, [whose, kept]);

  // A new friend brings a new picture, and so may coming back to the app.
  const friends = friendsOf(state).map((p) => p.id).sort().join();
  useEffect(() => { if (whose) sync(); }, [whose, friends, sync]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') sync(); });
    return () => sub.remove();
  }, [sync]);

  // Starting the demo over takes my picture with it.
  const before = useRef(false);
  useEffect(() => {
    if (before.current && !state.onboarded) setKept({});
    before.current = state.onboarded;
  }, [state.onboarded]);

  /** Show a new picture of me at once, then send it. Nothing takes it down. */
  const setFace = useCallback(async (jpeg: string) => {
    const old = now.current, { [ME]: _, ...others } = old;
    setKept(jpeg ? { ...others, [ME]: { at: '', jpeg } } : others);
    if (!LIVE) return true;
    try {
      await rpc('set_face', { p_jpeg: jpeg });
      sync();
      return true;
    } catch (e) {
      setKept(old);
      tell('Your picture was not saved', explain(e));
      return false;
    }
  }, [sync]);

  /** Stop showing someone's picture, once I reported it. The server stops sending it too. */
  const dropFace = useCallback((id: string) => setKept(({ [id]: _, ...rest }) => rest), []);

  const value = useMemo(() => {
    const made = LIVE ? [] : friends.split(',').flatMap((id) => (SAMPLE_FACES[id] ? [[id, SAMPLE_FACES[id]]] : []));
    return { faces: Object.fromEntries([...made, ...Object.entries(kept).map(([id, f]) => [id, `data:image/jpeg;base64,${f.jpeg}`])]), setFace, dropFace };
  }, [kept, friends, setFace, dropFace]);
  return <Faces value={value}>{children}</Faces>;
}

/** Someone's picture, if they have one and I may see it. */
export const useFace = (id: string): string | undefined => use(Faces).faces[id];
export const useSetFace = () => use(Faces).setFace;
export const useFaces = () => use(Faces);
