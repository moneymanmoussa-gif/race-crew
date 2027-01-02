/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goldenLeft, goldenNews, goldenWords, isGold, myGolden, spaced, yearFrom } from '../src/lib/golden';
import { pinsFor } from '../src/lib/map-model';
import { RACES } from '../src/lib/races';
import { restore } from '../src/lib/restore';
import { DEMO_CODE, DEMO_GOLD, demoInviter, demoJoins, demoState } from '../src/lib/sample';
import { applySnapshot, privatePart } from '../src/lib/snapshot';
import { friendsOf, me } from '../src/lib/select';
import type { Golden, State } from '../src/lib/types';

const NOW = new Date(2026, 11, 31, 12), at = (days: number) => new Date(+NOW - days * 864e5).toISOString();
const three = (...used: [string, string | null][]): Golden[] => [1, 2, 3].map((n) => ({ n, code: used[n - 1] ? null : `BCDF${n}JKL`, used: used[n - 1]?.[0] ?? null, who: used[n - 1]?.[1] ?? null }));
const base: State = { ...demoState(), onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } }, golden: three(), goldenTo: {}, goldenSeen: [] };

test('a gold name lasts until its last day', () => {
  assert.deepEqual(['2026-12-30', '2026-12-31', '2027-12-31', '', null, undefined].map((gold) => isGold({ gold }, NOW)), [false, true, true, false, false, false]);
  assert.equal(yearFrom(new Date(2026, 11, 31)), '2027-12-31'); assert.equal(spaced('BCDF2JKL'), 'BCDF 2JKL');
});

test('each of the three is mine, on its way, or used', () => {
  const s = { ...base, golden: three([at(3), 'maya'], [at(40), null]), goldenTo: { 1: 'Mayita', 3: 'Sam' } };
  assert.deepEqual(myGolden(s).map((g) => [g.state, g.name]), [['used', 'Maya'], ['used', ''], ['sent', 'Sam']], 'someone who is no longer a friend has no name');
  assert.deepEqual([goldenLeft(s), goldenLeft(base), goldenLeft({ ...base, golden: [] })], [1, 3, 3]);
});

test('I hear about it once, and only when it is news', () => {
  const s = { ...base, golden: three([at(3), 'maya'], [at(15), 'theo'], [at(1), null]) };
  assert.deepEqual(goldenNews(s, NOW).map((g) => g.name), ['Maya']); assert.deepEqual(goldenNews({ ...s, goldenSeen: [1] }, NOW), []);
});

test('a gold name shows on the map, for friends and for me', () => {
  const gold = (s: State) => pinsFor(s, 'all', {}).filter((p) => p.kind === 'people' && p.gold).map((p) => p.title), plain = { ...base, home: 'Denver', people: base.people.map((p) => ({ ...p, gold: null })) };
  assert.deepEqual(gold(plain), []); assert.deepEqual(gold({ ...plain, people: plain.people.map((p) => ({ ...p, gold: p.id === 'theo' ? '2027-06-01' : null })) }), ['Theo']);
  assert.deepEqual(gold({ ...plain, gold: '2027-06-01' }), ['You, Nina']); assert.deepEqual(gold({ ...plain, gold: '2026-06-01' }), [], 'and not after a year');
});

test('the message has the code, and my race when I say so', () => {
  const race = RACES.find((r) => r.id === 'hx-phx')!, words = goldenWords('Sam', 'BCDF2JKL', race); for (const part of ['Sam', 'BCDF 2JKL', race.name, 'once']) assert.ok(words.includes(part), part);
  assert.ok(!goldenWords('Sam', 'BCDF2JKL').includes(race.name));
});

test('names I write on bibs stay on this phone, and the rest comes from the server', () => {
  const s = { ...base, goldenTo: { 2: 'Sam' }, goldenSeen: [1] }; assert.ok(!JSON.stringify(privatePart(s)).includes('Sam'));
  const snap: any = { me: { name: 'Alex', gold: '2027-12-31', golden: three([at(1), 'x']) }, entries: [], checkins: [], challenges: [], cheers: [], people: [], posts: [], races: [], feed: [], meets: [], private: null };
  const now = applySnapshot(s, snap, 'uid', NOW); assert.deepEqual([now.gold, now.golden.length, now.goldenTo, now.goldenSeen], ['2027-12-31', 3, { 2: 'Sam' }, [1]]);
  const before = applySnapshot(s, { ...snap, me: { name: 'Alex' } }, 'uid', NOW); assert.deepEqual([before.gold, before.golden], [null, []], 'a server without 0021 is fine');
  const back = restore(JSON.stringify({ ...s, golden: [...s.golden, 'x', { n: 'one' }], goldenTo: { 1: 5, 2: 'Sam' } }), base)!; assert.deepEqual([back.golden, back.goldenTo], [s.golden, { 2: 'Sam' }]);
});

test('in the demo a golden code works, and whoever I give one to turns up', () => {
  assert.equal(demoInviter(base, 'gold 24')?.gold, 2); assert.equal(demoInviter(base, DEMO_GOLD.toLowerCase())?.name, 'Maya R.'); assert.equal(demoInviter(base, DEMO_CODE)?.gold, undefined);
  const sent = { ...base, goldenTo: { 2: 'Sam' } }, after = demoJoins(sent, 2), sam = friendsOf(after).find((p) => p.name === 'Sam')!;
  assert.ok(isGold(sam)); assert.deepEqual(sam.races.map((r) => r.race), ['hx-phx']); assert.equal(goldenNews(after).length, 1); assert.equal(demoJoins(after, 2), after, 'only once'); assert.equal(demoJoins(base, 1), base, 'not without a name');
  assert.ok(!isGold(me(after))); const all = [1, 2, 3].reduce((s, n) => demoJoins(s, n), { ...base, goldenTo: { 1: 'A', 2: 'B', 3: 'C' } } as State); assert.ok(isGold(me(all)), 'all three in, and mine is gold too');
});
