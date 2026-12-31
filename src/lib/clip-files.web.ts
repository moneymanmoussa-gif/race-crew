import { CameraType, launchCameraAsync } from 'expo-image-picker';

import { SECS } from './day-one';

// Browser preview only: a phone's browser opens its camera and a computer asks for a file. Films are kept by the browser.

const open = () => new Promise<IDBDatabase>((yes, no) => {
  const ask = indexedDB.open('race-crew-films', 1);
  ask.onupgradeneeded = () => { ask.result.createObjectStore('films'); };
  ask.onsuccess = () => yes(ask.result);
  ask.onerror = () => no(ask.error);
});
async function store<T>(mode: IDBTransactionMode, job: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try { return await new Promise<T>((yes, no) => { const r = job(db.transaction('films', mode).objectStore('films')); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); }
  finally { db.close(); }
}
/** For a browser that keeps nothing, and so a film does not get a new address every time */
const seen = new Map<string, string>();
/** What was just filmed, by its address */
const fresh = new Map<string, Blob>();

export async function film(): Promise<{ uri: string; secs: number } | null> {
  const got = (await launchCameraAsync({ mediaTypes: ['videos'], cameraType: CameraType.front })).assets?.[0];
  if (got?.file) fresh.set(got.uri, got.file);
  return got ? { uri: got.uri, secs: Math.max(1, Math.round((got.duration ?? SECS * 1000) / 1000)) } : null;
}
export async function saveFilm(uri: string): Promise<string> {
  const name = `${Math.random().toString(36).slice(2)}.mp4`;
  seen.set(name, uri);
  try { const blob = fresh.get(uri) ?? await (await fetch(uri)).blob(); await store('readwrite', (s) => s.put(blob, name)); }
  catch (e) { console.warn('This browser does not keep films', e); }
  return name;
}
export async function filmAt(name: string): Promise<string | null> {
  if (!seen.has(name)) { const blob = await store<Blob | undefined>('readonly', (s) => s.get(name)).catch(() => undefined); if (blob) seen.set(name, URL.createObjectURL(blob)); }
  return seen.get(name) ?? null;
}
export async function dropFilm(name: string) { seen.delete(name); await store('readwrite', (s) => s.delete(name)).catch(() => {}); }
