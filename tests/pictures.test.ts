import './clock';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { merge, MEDAL_SIDE, readKept, SIDE, square, type Kept } from '../src/lib/face-data';
import { canGo, dropPhotos, keepPhoto, photosOf } from '../src/lib/photo-store';
import { demoState } from '../src/lib/sample';
import { SAMPLE_FACES } from '../src/lib/sample-faces.web';
import { SAMPLE_FACES as ON_IPHONE } from '../src/lib/sample-faces';
import { declutter, pinsFor, project, USA } from '../src/lib/map-model';
import { friendsOf, ME } from '../src/lib/select';
import { startSteps } from '../src/lib/start';

test('the phone keeps pictures I may see, and drops the rest', () => {
  const kept: Kept = { [ME]: { at: '', jpeg: '/9j/mine' }, pal: { at: '1', jpeg: '/9j/pal' }, ex: { at: '1', jpeg: '/9j/ex' } };
  // "ex" is no friend any more, my own came back with its version, and "pal" has a new one.
  const now = merge(kept, { keep: ['uid-1', 'pal', 'new'], fresh: [{ id: 'uid-1', at: '5', jpeg: '/9j/mine' }, { id: 'pal', at: '2', jpeg: '/9j/pal2' }, { id: 'new', at: '1', jpeg: '/9j/new' }] }, 'uid-1');
  assert.deepEqual(now, { [ME]: { at: '5', jpeg: '/9j/mine' }, pal: { at: '2', jpeg: '/9j/pal2' }, new: { at: '1', jpeg: '/9j/new' } });
  assert.deepEqual(merge(now, { keep: ['uid-1', 'pal', 'new'], fresh: [] }, 'uid-1'), now, 'nothing new changes nothing');
  assert.deepEqual(merge(now, { keep: [], fresh: [] }, 'uid-1'), {}, 'taken down everywhere, mine too');
});

test('damaged or strange saved pictures are left out instead of breaking the app', () => {
  for (const bad of [null, '', '{', '[]', '7', 'null', '{"a":null}', '{"a":{"at":1,"jpeg":"/9j/x"}}', '{"a":{"at":"1"}}', '{"a":{"at":"1","jpeg":"javascript:alert(1)"}}']) assert.deepEqual(readKept(bad), {}, String(bad));
  assert.deepEqual(readKept('{"a":{"at":"1","jpeg":"/9j/abc="},"b":{"at":"1","jpeg":"no"}}'), { a: { at: '1', jpeg: '/9j/abc=' } });
});

test('any photo becomes a square that stays inside it', () => {
  for (const [w, h] of [[3024, 4032], [4032, 3024], [320, 320], [1, 5000], [8064, 6048], [1179, 2556]]) {
    const s = square(w, h);
    assert.ok(s.originX >= 0 && s.originY >= 0 && s.originX + s.width <= w && s.originY + s.height <= h && s.width === s.height && s.width === Math.min(w, h), `${w}x${h}`);
  }
  assert.ok(square(3000, 4000).originY < 500, 'closer to the top, where the face is');
  // 320 dots at this quality is about 25,000 characters. The server takes 90,000.
  assert.ok(SIDE * SIDE < 90000 * 1.2);
});

test('the drawn faces are only for made-up friends in the browser preview', () => {
  assert.deepEqual(ON_IPHONE, {});
  const friends = new Set([...friendsOf(demoState()), ...demoState().asks].map((p) => p.id));
  for (const [id, uri] of Object.entries(SAMPLE_FACES)) assert.ok(friends.has(id) && uri.startsWith('data:image/svg+xml,'), id);
});

test('the iPhone says why it wants the camera, photos and the microphone, which is only for a message from day one', () => {
  const plugins = JSON.parse(readFileSync('app.json', 'utf8')).expo.plugins as (string | [string, Record<string, unknown>])[];
  const [, picker] = plugins.find((p) => p[0] === 'expo-image-picker') as [string, Record<string, unknown>];
  assert.match(String(picker.photosPermission), /profile picture/); assert.match(String(picker.cameraPermission), /profile picture.*film a message/); assert.match(String(picker.microphonePermission), /film a message.*stays on your phone/);
});

test('a picture is one of the first steps, and gets ticked off', () => {
  const step = (face?: boolean) => startSteps(demoState(), undefined, face).find((x) => x.key === 'picture');
  assert.deepEqual([step(false)?.done, step(true)?.done, step()], [false, true, undefined]);
});

test('friends with a picture stay on the map, by name or by face, and nothing overlaps', () => {
  const faces = Object.fromEntries(friendsOf(demoState()).map((p) => [p.id, SAMPLE_FACES[p.id] ?? 'data:,']));
  // With my own races close by there is less room.
  const busy = { ...demoState(), home: 'Denver', mine: Object.fromEntries(['hx-phx', 'ha-den'].map((id) => [id, { stage: 2 as const, level: 1 as const, goal: null, bib: '' }])) };
  for (const s of [demoState(), busy]) for (const width of [320, 375, 390, 430]) {
    const pins = pinsFor(s, 'all', {}, faces), shapes = declutter(pins, USA, width);
    for (const p of pins.filter((x) => x.kind === 'people')) assert.notEqual(shapes[p.key].shape, 'hidden', `${p.title} at ${width}`);
    const box = pins.filter((p) => shapes[p.key].shape === 'full' || (p.faces?.length && shapes[p.key].shape === 'dot')).map((p) => {
      const { x, y } = project(p.at, USA, width), full = shapes[p.key].shape === 'full', w = full ? p.width : 28, h = full ? p.height : 28, top = p.kind === 'race' ? y - h : y + shapes[p.key].dy - h / 2, at = x + (shapes[p.key].dx ?? 0);
      return { name: p.title, l: at - w / 2, r: at + w / 2, t: top, b: top + h };
    });
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${a.name} and ${b.name} at ${width}`)));
  }
  assert.ok(pinsFor(demoState(), 'all', {}).every((p) => !p.faces?.length), 'no pictures, no faces');
});

/** The browser's storage, which the app uses outside an iPhone */
function storage(room = Infinity) {
  const kept = new Map<string, string>();
  const fake = {
    getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => { kept.delete(k); },
    setItem: (k: string, v: string) => { if (v.length > room) throw new Error('QuotaExceededError'); kept.set(k, v); },
    key: (i: number) => [...kept.keys()][i] ?? null, get length() { return kept.size; },
  };
  // Asking for all names looks at the keys of the object itself.
  (globalThis as { window?: unknown }).window = { localStorage: new Proxy(fake, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (o, k) => { const v = Reflect.get(o, k); return typeof v === 'function' ? v.bind(o) : v; } }) };
  return kept;
}

test('photos of medals stay with the account they belong to, and go with it', async () => {
  const kept = storage();
  await keepPhoto('ana', 'm1', '/9j/one');
  await keepPhoto('ana', 'm2', '/9j/two');
  await keepPhoto('anabel', 'm1', '/9j/hers');
  kept.set('race-crew/faces/ana', '{}');
  assert.deepEqual(await photosOf('ana'), { m1: '/9j/one', m2: '/9j/two' });
  assert.deepEqual(await photosOf('anabel'), { m1: '/9j/hers' });
  assert.deepEqual(await photosOf('nobody'), {});
  // Taking a photo off a medal
  await keepPhoto('ana', 'm1', '');
  assert.deepEqual(await photosOf('ana'), { m2: '/9j/two' });
  // Deleting the account
  await dropPhotos('ana');
  assert.deepEqual(await photosOf('ana'), {});
  assert.deepEqual(await photosOf('anabel'), { m1: '/9j/hers' });
  assert.ok(kept.has('race-crew/faces/ana'), 'nothing else is touched');
});

test('clearing the phone after a crash never touches photos of medals', () => {
  for (const k of ['race-crew/v7/live/ana', 'race-crew/faces/ana', 'race-crew/reminders']) assert.ok(canGo(k), k);
  for (const k of ['race-crew/medal-photos/ana/m1', 'supabase.auth.token', 'someone-else']) assert.ok(!canGo(k), k);
});

test('a damaged photo is left out, and a full phone says so', async () => {
  const kept = storage(1000);
  kept.set('race-crew/medal-photos/ana/bad', 'javascript:alert(1)');
  kept.set('race-crew/medal-photos/ana/empty', '');
  await keepPhoto('ana', 'good', '/9j/abc=');
  assert.deepEqual(await photosOf('ana'), { good: '/9j/abc=' });
  await assert.rejects(async () => keepPhoto('ana', 'big', `/9j/${'a'.repeat(2000)}`));
  assert.deepEqual(await photosOf('ana'), { good: '/9j/abc=' });
});

test('a medal is cut from the middle of its photo, and nothing sends it anywhere', () => {
  assert.deepEqual(square(3000, 4000, 'medal'), { originX: 0, originY: 500, width: 3000, height: 3000 });
  assert.ok(MEDAL_SIDE > SIDE);
  for (const file of ['src/lib/photo-store.ts', 'src/lib/medal-photos.tsx']) assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /rpc|fetch\(|supabase/i, file);
});
