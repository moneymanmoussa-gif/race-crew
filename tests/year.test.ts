/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SCENES } from '../src/lib/art/scenes';
import { spell } from '../src/lib/art/lettering';
import { iso, monday, parse } from '../src/lib/dates';
import { planWeek, sessionDate } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { demoState, demoYear } from '../src/lib/sample';
import type { State } from '../src/lib/types';
import { asFarAs, bestDay, bestMonth, ENOUGH, farWords, mainKind, nonstop, pagesOf, racerOf, RACER_KEYS, yearNow, yearOf, type Year, type YearRows } from '../src/lib/year';
import { kindOf } from '../src/lib/workout';

const NOW = new Date(2026, 11, 31, 12), phx = RACES.find((r) => r.id === 'hx-phx')!;
const s: State = { ...demoState(), onboarded: true, name: 'Alex', home: 'Denver', mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } }, medals: [], extras: [], done: {}, logs: {} };
const none: YearRows = { checkins: [], extras: [], got: 0, gave: 0, fans: [] }, extra = (day: string, kind: 'run' | 'ride' | 'swim' | 'gym', meters: number | null = null, secs: number | null = null) => ({ id: day + kind, kind, day, meters, secs });
const plain: Year = { ...demoYear(s, 2026), medals: [], fans: [], gap: 0, longest: 9000, weeks: 42, span: 50, days: [20, 21, 20, 21, 20, 21, 20], months: Array(12).fill(12), total: 144, kinds: { run: 110, ride: 4, swim: 0, gym: 30 } };

test('it is there in December and January, for the right year', () => {
  assert.deepEqual([new Date(2026, 10, 30), new Date(2026, 11, 1), new Date(2026, 11, 31), new Date(2027, 0, 1), new Date(2027, 0, 31), new Date(2027, 1, 1), new Date(2027, 6, 4)].map(yearNow), [null, 2026, 2026, 2026, 2026, null, null]);
});

test('sessions land on the day the plan had them, extra workouts on theirs, and only this year counts', () => {
  const week = '2026-12-07', plan = planWeek(phx, 0, parse(week)).sessions, one = { race: 'hx-phx', week, session: 0, kind: null, meters: 5000, secs: 1800 };
  const y = yearOf(s, { ...none, checkins: [one, { ...one, session: 1, meters: null, secs: 600 }], extras: [extra('2026-03-01', 'swim', 1000, 1500), extra('2026-01-01', 'ride', 30000, 4000)] }, 2026, NOW);
  assert.equal(y.total, 4); assert.deepEqual([y.months[0], y.months[2], y.months[11]], [1, 1, 2]); assert.equal(y.secs, 7900); assert.equal(y.meters.ride, 30000); assert.equal(y.meters.swim, 1000);
  const day = parse(sessionDate(phx, week, plan[0])), kind = kindOf(plan[0].title); assert.ok(y.days[(day.getDay() + 6) % 7] >= 1); assert.ok(kind === 'race' || y.kinds[kind] >= 1);
  // The week around New Year belongs to both, day by day.
  const turn = Array.from({ length: 4 }, (_, i) => ({ race: 'hx-phx', week: '2026-12-28', session: i, kind: null, meters: null, secs: 600 })), a = yearOf(s, { ...none, checkins: turn }, 2026, NOW), b = yearOf(s, { ...none, checkins: turn }, 2027, new Date(2027, 0, 20));
  assert.equal(a.total + b.total, 4); assert.ok(a.total > 0 && a.total < 4, 'some of that week is in 2027');
});

test('a race that left the app still counts, by what was logged', () => {
  const y = yearOf(s, { ...none, checkins: [{ race: 'gone-xxx', week: '2026-05-04', session: 3, kind: 'run', meters: 8000, secs: 2400 }, { race: 'gone-xxx', week: '2026-05-04', session: 9, kind: null, meters: null, secs: null }] }, 2026, NOW);
  assert.equal(y.total, 2); assert.equal(y.meters.run, 8000); assert.deepEqual([y.kinds.run, y.kinds.gym, y.months[4]], [1, 1, 2]);
});

test('weeks, breaks and the longest run', () => {
  const y = yearOf(s, { ...none, extras: [extra('2026-02-02', 'run', 5000, 1500), extra('2026-02-04', 'run', 16000, 5400), extra('2026-02-10', 'gym', null, 1800), extra('2026-04-06', 'run', 3000, 900)] }, 2026, NOW);
  assert.deepEqual([y.weeks, y.gap, y.longest], [3, 7, 16000]); assert.equal(y.span, Math.round((+parse(monday(NOW)) - +parse('2026-02-02')) / (7 * 864e5)) + 1);
  const empty = yearOf(s, none, 2026, NOW); assert.deepEqual([empty.total, empty.weeks, empty.span, empty.gap, empty.longest], [0, 0, 0, 0, 0]); assert.ok(empty.total < ENOUGH);
});

test('medals are the ones from that year that are on show, without private races', () => {
  const medal = (id: string, date: string, over = {}) => ({ id, type: 'half' as const, name: `Race ${id}`, date, secs: 6000, rank: 2 as const, shown: true, verified: false, race: null, ...over });
  const y = yearOf({ ...s, added: [{ ...phx, id: 'added-p', private: true }], medals: [medal('a', '2026-04-01'), medal('b', '2025-04-01'), medal('c', '2026-09-01', { shown: false }), medal('d', '2026-10-01'), medal('e', '2026-11-01', { race: 'added-p' })] }, none, 2026, NOW);
  assert.deepEqual(y.medals.map((m) => m.id), ['d', 'a']);
});

test('as far as a city that is really about that far', () => {
  assert.equal(asFarAs(663000, 'Denver'), 'Salt Lake City'); assert.equal(asFarAs(1000, 'Denver'), null); assert.equal(asFarAs(663000, 'Nowhere'), null);
  assert.deepEqual(farWords({ ...plain, meters: { run: 663000, ride: 0, swim: 0 } }, 'Denver'), { city: 'Salt Lake City', text: 'As far as Denver to Salt Lake City.' });
  assert.equal(farWords({ ...plain, meters: { run: 90000, ride: 0, swim: 0 } }, 'Nowhere').text, 'That’s 2 marathons.'); assert.equal(mainKind({ ...plain, meters: { run: 10, ride: 20, swim: 5 } }), 'ride');
  // From anywhere, for any distance: a place that exists and is not farther than they went
  for (const home of ['Denver', 'New York', 'London', 'Tokyo, Japan', 'Honolulu, HI']) for (const km of [60, 200, 663, 2400, 9000]) { const text = farWords({ ...plain, meters: { run: km * 1000, ride: 0, swim: 0 } }, home).text; assert.ok(text.length < 70, text); }
});

test('only pages with something on them', () => {
  assert.deepEqual(pagesOf(demoYear(s, 2026)), ['cover', 'far', 'months', 'hours', 'fans', 'medals', 'type', 'poster']);
  assert.deepEqual(pagesOf({ ...plain, secs: 0, meters: { run: 0, ride: 0, swim: 0 } }), ['cover', 'months', 'type', 'poster']);
});

test('every kind of racer can be reached, and has a drawing and letters for its shield', () => {
  const is = (over: Partial<Year>) => racerOf({ ...plain, ...over }).key, medal = demoYear(s, 2026).medals[0];
  assert.equal(is({}), 'road'); assert.equal(is({ medals: [medal, medal, medal, medal] }), 'collector'); assert.equal(is({ kinds: { run: 40, ride: 10, swim: 60, gym: 34 } }), 'whale'); assert.equal(is({ kinds: { run: 60, ride: 40, swim: 30, gym: 14 } }), 'all'); assert.equal(is({ longest: 32000 }), 'bison'); assert.equal(is({ gap: 8 }), 'bear');
  assert.equal(is({ months: [1, 1, 2, 2, 3, 3, 4, 5, 25, 30, 35, 33] }), 'rocket'); assert.equal(is({ weeks: 44 }), 'lighthouse'); assert.equal(is({ days: [10, 74, 12, 12, 12, 12, 12] }), 'clock'); assert.equal(is({ kinds: { run: 40, ride: 4, swim: 0, gym: 100 } }), 'engine'); assert.equal(is({ weeks: 36 }), 'bee');
  for (const [words, scene] of RACER_KEYS) { assert.ok(SCENES[scene], scene); assert.equal([...spell('slab', words)].length, words.length, words); }
  assert.equal(racerOf(yearOf(s, { ...none, extras: [extra('2026-06-01', 'run', 5000, 1500)] }, 2026, NOW)).key.length > 0, true, 'also for one single workout');
});

test('the words fit the numbers', () => {
  assert.deepEqual([nonstop(3600), nonstop(86400), nonstop(424800), nonstop(90000)], ['1 hour', '1 day', '4 days and 22 hours', '1 day and 1 hour']);
  const y = demoYear(s, 2026); assert.equal(y.months.reduce((a, b) => a + b), y.total); assert.equal(y.days.reduce((a, b) => a + b), y.total); assert.equal(Object.values(y.kinds).reduce((a, b) => a + b), y.total);
  assert.deepEqual([bestMonth(y).name, bestDay(y).name], ['October', 'Tuesday']); assert.ok(y.made); assert.ok(y.medals.every((m) => m.date <= iso(NOW)));
});
