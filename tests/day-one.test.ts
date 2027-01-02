/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clipsOf, keepClips, takeClips } from '../src/lib/clip-store';
import { clipWords, CLIPS, filesOf, lockOf, opensOn, readClips, type Clips } from '../src/lib/day-one';
import { iso } from '../src/lib/dates';
import { canGo } from '../src/lib/photo-store';
import { RACES } from '../src/lib/races';
import { remindersFor } from '../src/lib/reminders';
import { demoState } from '../src/lib/sample';
import type { Race, State } from '../src/lib/types';

const phx = RACES.find((r) => r.id === 'hx-phx')!, race: Race = { ...phx, start: '2027-02-25', end: '2027-02-28' };
const clip = (file = 'abc-1.mov') => ({ file, at: '2026-12-31T10:00:00.000Z', secs: 9 }), kept: Clips = { start: clip() };
const on = (day: string) => new Date(`${day}T12:00:00`);

test('it stays shut until the race is done', () => {
  assert.equal(lockOf(race, 1, undefined, on('2026-12-31')), 'empty'); assert.equal(lockOf(race, 1, kept, on('2026-12-31')), 'locked'); assert.equal(lockOf(race, 1, kept, on('2027-02-24')), 'locked');
  assert.deepEqual(['2027-02-25', '2027-02-28'].map((d) => lockOf(race, 2, kept, on(d))), ['today', 'today'], 'race day: once they say so');
  assert.equal(lockOf(race, 2, kept, on('2027-03-01')), 'ready'); assert.equal(lockOf(race, 3, kept, on('2027-02-26')), 'ready', 'they finished');
  assert.equal(lockOf(race, 3, { ...kept, opened: true }, on('2027-03-01')), 'open'); assert.equal(lockOf(race, 1, { ...kept, opened: true }, on('2026-12-31')), 'open', 'nobody can shut it again');
  assert.equal(lockOf(race, 3, undefined, on('2027-03-01')), 'late', 'day one has passed'); assert.equal(opensOn(race), 'February 28'); assert.equal(opensOn({ ...race, end: '' }), 'February 25');
});

test('only a list the app wrote itself is used', () => {
  assert.deepEqual(readClips(JSON.stringify({ start: clip(), finish: clip('b-2.mp4'), opened: true })), { start: clip(), finish: clip('b-2.mp4'), opened: true });
  for (const bad of [null, '', 'x', '{}', 'null', '[]', JSON.stringify({ start: { file: '../../secret.mov', at: '', secs: 1 } }), JSON.stringify({ start: { file: 'a.mov', at: '', secs: 'nine' } }), JSON.stringify({ finish: clip() })]) assert.equal(readClips(bad), null, String(bad));
  assert.deepEqual(readClips(JSON.stringify({ start: clip(), finish: 'x', opened: 'yes' })), { start: clip() }); assert.deepEqual(filesOf({ start: clip('a.mov'), finish: clip('b.mov') }), ['a.mov', 'b.mov']); assert.deepEqual(filesOf(undefined), []);
});

test('films belong to one account, survive a reset after a crash, and go with the account', async () => {
  const box = new Map<string, string>(), fake = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); }, key: (i: number) => [...box.keys()][i] ?? null, get length() { return box.size; } };
  (globalThis as { window?: unknown }).window = { localStorage: new Proxy(fake, { ownKeys: () => [...box.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (o, k) => { const v = Reflect.get(o, k); return typeof v === 'function' ? v.bind(o) : v; } }) };
  await keepClips('ana', 'hx-phx', { start: clip('a.mov'), finish: clip('b.mov') }); await keepClips('ana', 'ma-bos', { start: clip('c.mov') }); await keepClips('anabel', 'hx-phx', { start: clip('d.mov') });
  assert.deepEqual(Object.keys(await clipsOf('ana')).sort(), ['hx-phx', 'ma-bos']); assert.deepEqual(Object.keys(await clipsOf('anabel')), ['hx-phx']);
  for (const k of box.keys()) assert.ok(!canGo(k), k); assert.ok(canGo('race-crew/v7/live/ana')); assert.ok([...box.keys()].every((k) => k.startsWith(CLIPS)));
  await keepClips('ana', 'ma-bos', null); assert.deepEqual((await takeClips('ana')).sort(), ['a.mov', 'b.mov']); assert.deepEqual(await clipsOf('ana'), {}); assert.equal(Object.keys(await clipsOf('anabel')).length, 1);
});

test('a reminder says it is waiting, on the evening of the last race day', () => {
  const s: State = { ...demoState(), onboarded: true, name: 'Alex', remind: 7, added: [{ ...race, id: 'added-1' }], mine: { 'added-1': { stage: 1, level: 0, goal: null, bib: '' } } };
  const list = (now: Date, sealed: string[], x = s) => remindersFor(x, now, sealed).filter((r) => r.title === 'You’ve got a message');
  const [one, ...rest] = list(on('2027-02-20'), ['added-1']); assert.deepEqual([iso(one.at), one.at.getHours(), rest.length], ['2027-02-28', 19, 0]); assert.match(one.body, new RegExp(race.name));
  assert.equal(list(on('2027-02-20'), []).length, 0); assert.equal(list(on('2026-12-31'), ['added-1']).length, 0, 'not weeks ahead'); assert.equal(list(on('2027-03-01'), ['added-1']).length, 0); assert.equal(list(on('2027-02-20'), ['added-1'], { ...s, mine: {} }).length, 0); assert.equal(list(on('2027-02-20'), ['added-1'], { ...s, remind: null }).length, 0, 'only when reminders are on');
});

test('the words that go along name the race', () => { assert.match(clipWords(race, 'start'), /day one.*Phoenix/); assert.match(clipWords(race, 'finish'), /finish.*Phoenix/); });
