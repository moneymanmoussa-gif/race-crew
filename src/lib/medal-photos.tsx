import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { tell } from './ask';
import { LIVE } from './backend';
import { dropPhotos, keepPhoto, photosOf } from './photo-store';
import { useStore } from './store';

// A photo of the real medal in place of the drawn one. Nobody else sees it, except on a picture someone shares themselves.

type Value = { photos: Record<string, string>; setPhoto: (medal: string, jpeg: string) => Promise<boolean> };
const Photos = createContext<Value>({ photos: {}, setPhoto: async () => false });

export function PhotosProvider({ children }: { children: ReactNode }) {
  const { uid, state } = useStore();
  const [kept, setKept] = useState<Record<string, string>>({});
  const who = useRef(uid);
  who.current = uid;
  useEffect(() => {
    setKept({});
    if (!uid) return;
    let stop = false;
    photosOf(uid).then((all) => { if (!stop) setKept((now) => ({ ...all, ...now })); }).catch((e) => console.warn('Could not get the medal photos', e));
    return () => { stop = true; };
  }, [uid]);

  // Starting the demo over takes them along. In the real app that happens when the account is deleted.
  const before = useRef(false);
  useEffect(() => {
    if (before.current && !state.onboarded && !LIVE && who.current) {
      setKept({});
      dropPhotos(who.current).catch(() => {});
    }
    before.current = state.onboarded;
  }, [state.onboarded]);

  /** Use a photo for a medal, or with an empty one go back to the drawing. */
  const setPhoto = useCallback(async (medal: string, jpeg: string) => {
    if (!who.current) return false;
    try {
      await keepPhoto(who.current, medal, jpeg);
    } catch (e) {
      console.warn('Could not keep the photo', e);
      tell('That photo was not saved', 'There may be no room left for it. Free some up and try again.');
      return false;
    }
    setKept(({ [medal]: _, ...rest }) => (jpeg ? { ...rest, [medal]: jpeg } : rest));
    return true;
  }, []);

  const value = useMemo(() => ({ photos: Object.fromEntries(Object.entries(kept).map(([id, jpeg]) => [id, `data:image/jpeg;base64,${jpeg}`])), setPhoto }), [kept, setPhoto]);
  return <Photos value={value}>{children}</Photos>;
}

/** Photos of my medals, by medal, ready to show */
export const usePhotos = () => use(Photos).photos;
export const useSetPhoto = () => use(Photos).setPhoto;
