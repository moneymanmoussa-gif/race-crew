import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as Picker from 'expo-image-picker';

import { tell } from './ask';
import { SECS } from './day-one';

// The films themselves, in the app's own folder. The folder moves when the app is updated, so only names are remembered.

const folder = () => { const d = new Directory(Paths.document, 'day-one'); d.create({ idempotent: true, intermediates: true }); return d; };

/** Opens the front camera for ten seconds. Null when they change their mind. */
export async function film(): Promise<{ uri: string; secs: number } | null> {
  if (!(await Picker.requestCameraPermissionsAsync()).granted) {
    tell('The camera is off', 'Turn it on for Race Crew in your iPhone’s Settings, then come back.');
    return null;
  }
  const got = (await Picker.launchCameraAsync({ mediaTypes: ['videos'], videoMaxDuration: SECS, cameraType: Picker.CameraType.front })).assets?.[0];
  return got ? { uri: got.uri, secs: Math.max(1, Math.round((got.duration ?? SECS * 1000) / 1000)) } : null;
}
/** Puts a film where the phone never clears it by itself, and says what it is called there. */
export async function saveFilm(uri: string): Promise<string> {
  const from = new File(uri), name = `${Crypto.randomUUID()}${/^\.\w+$/.test(from.extension) ? from.extension : '.mov'}`;
  await from.copy(new File(folder(), name));
  return name;
}
/** Where a film is right now. Null when it is gone. */
export async function filmAt(name: string): Promise<string | null> { const f = new File(folder(), name); return f.exists ? f.uri : null; }
export async function dropFilm(name: string) { const f = new File(folder(), name); if (f.exists) f.delete(); }
