/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITIES } from '../src/lib/cities';
import { daysTo, isPast, monday, toGo } from '../src/lib/dates';
import { GEAR } from '../src/lib/gear';
import { arc, declutter, linesFor, pinsFor, project, USA } from '../src/lib/map-model';
import { planWeek } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { demoState } from '../src/lib/sample';
import { committed, crewOf, doneThisWeek, nextRace, progress, upcoming, weekKey } from '../src/lib/select';
import { EMPTY, TYPES, type Race, type RaceType, type State } from '../src/lib/types';

const NOW = new Date(2026, 11, 25, 15, 30);
const race = (o: Partial<Race> = {}): Race => ({ ...RACES[0], start: '2027-01-10', end: '', ...o });
const DEMO = demoState();
const me: State = { ...DEMO, onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, bib: '', time: '' } } };

test('race data is complete', () => {
  assert.equal(new Set(RACES.map((r) => r.id)).size, RACES.length);
  for (const r of RACES) {
    assert.match(r.start, /^2027-\d\d-\d\d$/, r.id);
    assert.ok(!r.end || r.end > r.start, r.id);
    assert.ok(GEAR[r.type].length && TYPES[r.type], r.id);
    assert.ok(Math.abs(r.lat) < 80 && Math.abs(r.lon) <= 180, r.id);
  }
  for (const p of DEMO.people) {
    assert.ok(CITIES[p.home], p.id);
    for (const x of p.races) assert.ok(RACES.some((r) => r.id === x.race), `${p.id} ${x.race}`);
  }
  for (const f of DEMO.posts) assert.ok(committed(DEMO, f.race).some((m) => m.person.id === f.who), f.id);
});

test('countdown', () => {
  assert.equal(daysTo(race({ start: '2026-12-25' }), NOW), 0);
  assert.equal(toGo(race({ start: '2026-12-26' }), NOW), 'Tomorrow');
  assert.equal(toGo(race({ start: '2026-12-24', end: '2026-12-27' }), NOW), 'Race weekend');
  assert.equal(isPast(race({ start: '2026-12-24' }), NOW), true);
  assert.equal(daysTo(race({ start: '2027-04-19' }), NOW), 115); // crosses a clock change
  assert.equal(monday(NOW), '2026-12-21');
  assert.equal(monday(new Date(2026, 11, 27)), '2026-12-21'); // Sunday belongs to the week before
});

test('every plan, level and week has sensible sessions', () => {
  for (const type of Object.keys(TYPES) as RaceType[])
    for (const level of [0, 1] as const)
      for (let d = 0; d < 260; d += 7) {
        const w = planWeek(race({ type, start: '2027-12-01' }), level, new Date(2027, 11, 1 - d));
        assert.ok(w.sessions.length >= 3);
        for (const x of w.sessions) assert.doesNotMatch(x.detail, /NaN|undefined|\b0 /, `${type} ${d}`);
        if (!w.waiting) assert.ok(w.number >= 1 && w.number <= w.length);
      }
});

test('the plan peaks, then tapers', () => {
  const long = (left: number) => {
    const w = planWeek(race({ type: 'marathon', start: '2027-12-05' }), 0, new Date(2027, 11, 5 - (left - 1) * 7));
    return parseInt(w.sessions.at(-1)!.detail, 10);
  };
  assert.equal(long(16), 6); // 7 miles, cut back in a recovery week
  assert.equal(long(5), 19);
  assert.ok(long(2) < long(5));
  assert.equal(planWeek(race({ type: 'marathon', start: '2027-12-05' }), 0, new Date(2027, 11, 5)).phase, 'Race week');
});

test('crew and check-ins', () => {
  assert.equal(crewOf(me, 'hx-phx')[0].person.name, 'Alex');
  assert.equal(nextRace(me, NOW)?.id, 'hx-phx');
  assert.equal(nextRace(EMPTY, NOW), undefined);
  const r = RACES.find((x) => x.id === 'hx-phx')!;
  const s = { ...me, done: { [weekKey('hx-phx', NOW)]: [0, 2, 9] } };
  assert.deepEqual(doneThisWeek(s, r, NOW), [0, 2]); // an old tick that no longer exists is ignored
  assert.deepEqual(progress(s, crewOf(s, r.id)[0].person, r, NOW), [2, 4]);
  assert.equal(upcoming(me, 'hyrox', NOW).length, 7);
});

test('map labels never overlap and my pins always show', () => {
  for (const width of [375, 430]) for (const zoom of [1, 0.4, 0.1]) {
    const region = { ...USA, longitudeDelta: USA.longitudeDelta * zoom };
    const pins = pinsFor(me, 'all', {});
    const shapes = declutter(pins, region, width);
    const box = pins.filter((p) => shapes[p.key].shape === 'full').map((p) => {
      const { x, y } = project(p.at, region, width);
      return { l: x - p.width / 2, r: x + p.width / 2, t: y + shapes[p.key].dy - (p.kind === 'race' ? p.height : 12), b: y + shapes[p.key].dy + (p.kind === 'race' ? 0 : 12) };
    });
    if (zoom === 1) assert.ok(pins.filter((p) => p.kind === 'people' && shapes[p.key].shape === 'full').length >= 8);
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t)));
    for (const p of pins.filter((x) => x.mine)) assert.notEqual(shapes[p.key].shape, 'hidden');
  }
});

test('lines join home to race and go the short way to Tokyo', () => {
  const l = linesFor(me, 'all', { race: 'hx-phx' });
  assert.equal(l.length, crewOf(me, 'hx-phx').length);
  assert.equal(l.filter((x) => x.mine).length, 1);
  const pts = arc({ latitude: 37.77, longitude: -122.42 }, { latitude: 35.68, longitude: 139.69 });
  assert.ok(Math.abs(pts.at(-1)!.longitude - 139.69) < 1e-6);
  assert.ok(pts.every((p) => Math.abs(p.longitude) > 120)); // over the Pacific, not Europe
});
