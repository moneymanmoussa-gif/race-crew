import AsyncStorage from '@react-native-async-storage/async-storage';

import { CLIPS, filesOf, readClips, type Clips } from './day-one';

// Which films belong to which race. Only names of files are kept here. The films are in clip-files.

const at = (uid: string, race = '') => `${CLIPS}${uid}/${race}`;

export async function clipsOf(uid: string): Promise<Record<string, Clips>> {
  const names = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(at(uid)));
  return Object.fromEntries((await AsyncStorage.multiGet(names)).flatMap(([k, raw]) => { const c = readClips(raw); return c ? [[k.slice(at(uid).length), c]] : []; }));
}
/** Keep what belongs to a race, or let it go. */
export const keepClips = (uid: string, race: string, clips: Clips | null) => (clips ? AsyncStorage.setItem(at(uid, race), JSON.stringify(clips)) : AsyncStorage.removeItem(at(uid, race)));
/** Forget all of someone's, and say which films can go. */
export async function takeClips(uid: string): Promise<string[]> {
  const all = Object.entries(await clipsOf(uid));
  for (const [race] of all) await keepClips(uid, race, null);
  return all.flatMap(([, c]) => filesOf(c));
}
