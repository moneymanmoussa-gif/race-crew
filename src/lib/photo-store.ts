import AsyncStorage from '@react-native-async-storage/async-storage';

import { CLIPS } from './day-one';
import { isJpeg } from './face-data';

// Photos of real medals. They are only kept on this phone, each under its own name, so adding one does not write them all again.

const KEY = 'race-crew/medal-photos/';
const at = (uid: string, medal = '') => `${KEY}${uid}/${medal}`;
const namesOf = async (uid: string) => (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(at(uid)));

/** What can be cleared when the app breaks: everything the server has a copy of. It has none of these photos, and no messages from day one. */
export const canGo = (name: string) => name.startsWith('race-crew/') && !name.startsWith(KEY) && !name.startsWith(CLIPS);

/** The photos of one account by medal, as base64. Anything that does not look like a photo is left out. */
export async function photosOf(uid: string): Promise<Record<string, string>> {
  const all = await AsyncStorage.multiGet(await namesOf(uid));
  return Object.fromEntries(all.flatMap(([k, jpeg]) => (jpeg && isJpeg(jpeg) ? [[k.slice(at(uid).length), jpeg]] : [])));
}
/** Keep a photo, or with an empty one let it go. */
export const keepPhoto = (uid: string, medal: string, jpeg: string) => (jpeg ? AsyncStorage.setItem(at(uid, medal), jpeg) : AsyncStorage.removeItem(at(uid, medal)));
/** Once an account is deleted, its photos go too. */
export const dropPhotos = async (uid: string) => AsyncStorage.multiRemove(await namesOf(uid));
