/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cutIn, pieceLine, pieces, puzzleLabel, puzzleMessage, puzzleOf, puzzleWords } from '../src/lib/puzzle';
import { RACES } from '../src/lib/races';
import { demoState } from '../src/lib/sample';
import { ME } from '../src/lib/select';
import type { Medal, Race, RaceType, Stage, State } from '../src/lib/types';

const NOW = new Date(2026, 11, 31, 12), phx = RACES.find((r) => r.id === 'hx-phx')!;
const mine = (race: string, stage: Stage = 1): State['mine'] => ({ [race]: { stage, level: 0, goal: null, bib: '' } });
const base: State = { ...demoState(), onboarded: true, name: 'Alex', mine: mine('hx-phx') };

/** The corners of a piece, with its curves cut in short lines */
function flat(d: string): [number, number][] {
  const out: [number, number][] = [], nums = (t: string) => (t.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  for (const [, kind, rest] of d.matchAll(/([MLC])([^MLCz]*)/g)) {
    const n = nums(rest);
    if (kind !== 'C') { for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]); continue; }
    const [x0, y0] = out.at(-1)!;
    for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t, at = (a: number, b: number, c: number, e: number) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * e; out.push([at(x0, n[0], n[2], n[4]), at(y0, n[1], n[3], n[5])]); }
  }
  return out;
}
const inside = ([x, y]: [number, number], shape: [number, number][]) => shape.reduce((on, [ax, ay], i) => { const [bx, by] = shape[(i + 1) % shape.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on; }, false);

test('the pieces of every shape fit: together they are the whole medal, and none lies over another', () => {
  for (const type of ['marathon', 'half', 'hyrox', 'obstacle', 'ultra', 'full', 'mid'] as RaceType[]) for (let n = 2; n <= 12; n++) {
    const list = pieces(type, n), shapes = list.map((p) => flat(p.d));
    assert.equal(list.length, n, `${type} in ${n}`);
    for (let x = 4.13; x < 97; x += 4.7) for (let y = 4.31; y < 97; y += 4.9) assert.equal(shapes.filter((s) => inside([x, y], s)).length, 1, `${type} in ${n} at ${x.toFixed(1)} ${y.toFixed(1)}`);
    assert.ok(inside([50, 5], shapes[0]), `${type} in ${n}: the loop is on the first piece`);
    for (const [i, p] of list.entries()) { assert.ok(inside(p.at, shapes[i]), `${type} in ${n}: the middle of piece ${i}`); assert.ok(Math.hypot(p.dx, p.dy) > 1 || n > 6, 'loose pieces are apart'); }
  }
  assert.equal(pieces('marathon', 1).length, 1);
});

test('my friends on a race hold a piece each, me first, and there is room for one more until race day', () => {
  const p = puzzleOf(base, phx, NOW)!; assert.deepEqual(p.holders.map((h) => h.person.id), [ME, 'maya', 'sofia', 'theo'], 'nobody from the crew who isn’t a friend');
  assert.deepEqual([p.open, p.past, p.done, p.whole, cutIn(p), p.more], [true, false, 0, false, 5, 0]); assert.equal(puzzleWords(p).title, 'One medal, four pieces'); assert.equal(pieceLine(p, p.holders[1]), 'Registered');
  assert.equal(puzzleOf({ ...base, mine: {} }, phx, NOW), null); assert.equal(puzzleOf({ ...base, mine: mine('hx-phx', 0) }, phx, NOW), null, 'only interested');
  const lonely = puzzleOf({ ...base, people: [] }, phx, NOW)!; assert.deepEqual([lonely.holders.length, cutIn(lonely)], [1, 2]); assert.equal(puzzleWords(lonely).title, 'You hold the first piece');
  const crowd = puzzleOf({ ...base, people: Array.from({ length: 15 }, (_, i) => ({ ...base.people[0], id: `f${i}`, name: `F${i}`, friend: true, races: [{ race: 'hx-phx', stage: 1 as const, level: 0 as const, goal: null }] })) }, phx, NOW)!;
  assert.deepEqual([crowd.holders.length, crowd.more, crowd.open, cutIn(crowd)], [12, 4, false, 12]);
});

test('only whoever added a private race looks for a missing piece', () => {
  const race: Race = { ...phx, id: 'added-x', private: true }, s = { ...base, mine: mine('added-x') };
  assert.equal(puzzleOf(s, race, NOW)!.open, false); assert.equal(puzzleOf(s, { ...race, mine: true }, NOW)!.open, true);
});

test('a piece clicks in when its owner finishes, in the metal they earned', () => {
  const race: Race = { ...phx, id: 'added-old', name: 'Old Town Half', type: 'half', start: '2026-11-01', end: '' }, medal = (over: Partial<Medal>): Medal => ({ id: 'x', type: 'half', name: 'Old Town Half', date: '2026-11-01', secs: 5400, rank: 3, shown: true, verified: true, ...over });
  const [maya, theo] = ['maya', 'theo'].map((id) => base.people.find((p) => p.id === id)!), on = (stage: Stage) => [{ race: 'added-old', stage, level: 0 as const, goal: null }];
  const s: State = { ...base, mine: mine('added-old', 3), medals: [medal({ rank: 2, secs: 6420, shown: false, race: 'added-old' })], people: [{ ...maya, races: on(2), medals: [medal({})] }, { ...theo, races: on(2), medals: [medal({ date: '2025-11-02' })] }] };
  const p = puzzleOf(s, race, NOW)!; assert.deepEqual(p.holders.map((h) => [h.person.id, h.done, h.rank]), [[ME, true, 2], ['maya', true, 3], ['theo', false, 1]], 'last year’s medal doesn’t count');
  assert.deepEqual([p.done, p.whole, p.open], [2, false, false]); assert.deepEqual(p.holders.map((h) => pieceLine(p, h)), ['Finished', 'Finished in 1:30:00', 'Not finished yet'], 'a time I keep to myself stays off');
  assert.equal(puzzleMessage(p).big, '2 of 3'); assert.equal(puzzleWords(p).title, '2 of 3 pieces are in');
  assert.equal(puzzleWords(puzzleOf({ ...s, mine: mine('added-old'), medals: [], people: [] }, race, NOW)!).title, 'Your piece is still loose');
  const whole = puzzleOf({ ...s, people: s.people.map((x) => ({ ...x, races: on(3) })) }, race, NOW)!; assert.ok(whole.whole); assert.equal(puzzleMessage(whole).big, 'All three of us');
});

test('the picture never names a friend, and the code only goes along while there is room', () => {
  const p = puzzleOf(base, phx, NOW)!, { big, message } = puzzleMessage(p, 'ABC234'); assert.equal(big, 'Missing: you'); assert.match(message, /ABC234/); assert.match(message, /2027/);
  for (const name of ['Maya', 'Theo', 'Sofia']) assert.ok(!(big + message).includes(name)); assert.match(puzzleLabel(p), /Maya/);
  assert.doesNotMatch(puzzleMessage({ ...p, open: false }, 'ABC234').message, /ABC234/);
});
