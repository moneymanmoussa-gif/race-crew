/// <reference types="node" />
import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { restore } from '../src/lib/restore';
import { demoState } from '../src/lib/sample';
import { ME } from '../src/lib/select';
import { applySnapshot, threadKey, type Snapshot } from '../src/lib/snapshot';
import { describe, quickLines } from '../src/lib/social';
import { newFives, newInCrews, newPosts, withNew } from '../src/lib/together';
import type { Act, Post, State } from '../src/lib/types';

const DEMO = demoState();
const PHX = DEMO.people.find((p) => p.id === 'theo')!.races[0].race;
const me: State = { ...DEMO, onboarded: true, name: 'Alex', mine: { [PHX]: { stage: 1, level: 0, goal: null, bib: '' } } };
const act = (o: Partial<Act> = {}): Act => ({ who: ME, item: `race|${PHX}|1`, at: '2026-12-25T10:00:00Z', fives: [], comments: [], ...o });

test('high fives are new until I have looked, and only on what I did', () => {
  const s = (fives: string[], fived: State['fived'] = {}, who = ME): State => ({ ...me, feed: [act({ who, fives })], fived });
  const names = (x: State) => newFives(x).map(({ from }) => from.map((p) => p.id));
  assert.deepEqual(names(s([])), []);
  assert.deepEqual(names(s(['maya', 'theo'])), [['maya', 'theo']]);
  assert.deepEqual(names(s(['maya'], {}, 'theo')), [], 'on what a friend did');
  assert.deepEqual(names(s([ME, 'stranger'])), [], 'nobody I cannot see');
  const key = threadKey(act());
  assert.deepEqual(names(s(['maya', 'theo'], { [key]: ['maya'] })), [['theo']], 'only the one I have not seen');
  assert.deepEqual(names(s(['maya'], { [key]: ['maya'] })), []);
});

test('a crew chat counts what others wrote since I looked or wrote', () => {
  const post = (who: string, h: number, race = PHX): Post => ({ id: `${who}${h}`, race, who, text: 'Hi', at: `2026-12-25T${h}:00:00.5+00:00` });
  const s = (posts: Post[], chats: State['chats'] = {}): State => ({ ...me, posts, chats });
  const ids = (x: State) => newPosts(x, PHX).map((p) => p.id);
  assert.deepEqual(ids(s([post('theo', 12), post('maya', 11)])), ['theo12', 'maya11']);
  assert.deepEqual(ids(s([post('theo', 12), post(ME, 11), post('maya', 10)])), ['theo12'], 'I wrote after Maya');
  assert.deepEqual(ids(s([post('theo', 12), post('maya', 11)], { [PHX]: post('maya', 11).at })), ['theo12']);
  assert.deepEqual(ids(s([post('theo', 12)], { [PHX]: '2026-12-25T12:00:00.500Z' })), [], 'the same moment, written another way');
  assert.deepEqual(ids(s([post('stranger', 12), post('theo', 12, 'ma-chi')])), [], 'nobody I cannot see, and no other race');
  assert.deepEqual(ids(s([post('theo', 12)], { [PHX]: 'nonsense' })), ['theo12']);
  assert.equal(newInCrews(s([post('theo', 12), post('maya', 11)])), 2);
  assert.equal(newInCrews({ ...s([post('theo', 12)]), mine: {} }), 0, 'only races I am on');
  assert.deepEqual([0, 2, 9, 10].map((n) => withNew('Phoenix', n)), ['Phoenix', 'Phoenix · 2 new', 'Phoenix · 9 new', 'Phoenix · 9+ new']);
});

test('quick lines fit what happened, and go once I have written', () => {
  const lines = (o: Partial<Act>, s = me) => quickLines(s, act({ who: 'theo', ...o }));
  const say = (who: string) => ({ id: who, who, text: 'Nice', at: '2026-12-25T11:00:00Z' });
  assert.ok(lines({ item: 'medal|marathon|2|Chicago Marathon' }).includes('Congratulations!')); assert.ok(lines({ item: `race|${PHX}|3` }).includes('Congratulations!'));
  assert.ok(lines({ item: `race|${PHX}|1` }).includes('See you there')); assert.ok(!lines({ item: `race|${PHX}|1` }, { ...me, mine: {} }).includes('See you there'), 'I am not on that race');
  assert.ok(lines({ item: `done|${PHX}|2026-12-21|0` }).includes('Nice work!'));
  assert.deepEqual(lines({ comments: [say(ME)] }), []); assert.ok(lines({ comments: [say('maya')] }).length);
  assert.deepEqual(lines({ who: ME }), [], 'nobody wrote to me yet'); assert.ok(lines({ who: ME, comments: [say('maya')] }).includes('Thank you!')); assert.deepEqual(lines({ who: ME, comments: [say('maya'), say(ME)] }), []);
  // Everything in the demo's feed has some, short enough for a small phone
  for (const f of DEMO.feed.filter((x) => describe(me, x) && !x.comments.some((k) => k.who === ME))) { const all = quickLines(me, f); assert.ok(all.length >= 2, f.item); assert.ok(all.every((x) => x.length <= 20)); }
});

test('what I have seen stays on the phone, and goes when it leaves the feed', () => {
  const none = { me: null, to_check: 0, private: null, entries: [], checkins: [], extras: [], challenges: [], rests: [], nudges: [], nudged: [], wishes: [], wished: [], cheers: [], cheered: 0, people: [], picks: {}, medals: [], asks: [], asked: [], plans: [], race_asks: [], sent: [], meets: [], posts: [], races: [], counts: {}, blocked: [] };
  const mine = act({ who: 'uid', fives: ['maya'] }), old: State = { ...me, fived: { [threadKey(act())]: ['maya'], [`${ME} gone`]: ['theo'] }, chats: { [PHX]: '2026-12-25T10:00:00Z' } };
  const next = applySnapshot(old, { ...none, feed: [mine] } as Snapshot, 'uid');
  assert.deepEqual(next.fived, { [threadKey(act())]: ['maya'] }); assert.deepEqual(next.chats, old.chats);
  // A phone that saved something odd, or saved before this was here, still opens
  const back = restore(JSON.stringify({ ...me, fived: { a: 'x', b: ['maya'] }, chats: { a: 1, b: 'x' } }), DEMO)!;
  assert.deepEqual([back.fived, back.chats], [{ b: ['maya'] }, { b: 'x' }]);
  const { fived, chats, ...before } = me; const opened = restore(JSON.stringify(before), DEMO)!; assert.deepEqual([opened.fived, opened.chats], [{}, {}]);
});
