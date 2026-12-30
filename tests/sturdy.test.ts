/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { myChallenges, standings, status } from '../src/lib/challenge';
import { iso, monday, parse } from '../src/lib/dates';
import { linesFor, pinsFor } from '../src/lib/map-model';
import { patient } from '../src/lib/patient';
import { bests, looks, sum, weeksBack } from '../src/lib/progress';
import { remindersFor } from '../src/lib/reminders';
import { restore } from '../src/lib/restore';
import { demoState } from '../src/lib/sample';
import { seasonOf } from '../src/lib/season';
import { allPeople, committed, friendsOf, hitGoal, lastWeeks, mainRace, me as self, myRaces, streak, upcoming, weekOf, workouts } from '../src/lib/select';
import { describe } from '../src/lib/social';
import { startSteps } from '../src/lib/start';
import { isGrown } from '../src/lib/terms';
import { meetAsks, myMeets, newComments } from '../src/lib/together';
import { EMPTY, FILTERS, TYPES, type State } from '../src/lib/types';

const back = (weeks: number) => { const d = parse(monday()); d.setDate(d.getDate() - weeks * 7); return iso(d); };
/** Someone who has used the app for a while */
const used: State = {
  ...demoState(), onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 2, level: 1, goal: 3, bib: '12', aim: 4900 }, 'ma-chi': { stage: 1, level: 0, goal: null, bib: '' } },
  done: { [`hx-phx|${monday()}`]: [0, 1], [`hx-phx|${back(1)}`]: [0, 1, 2] }, logs: { [`hx-phx|${monday()}|1`]: { meters: 5000, secs: 1700, feel: 2, note: 'Good' } },
  extras: [{ id: 'x', kind: 'ride', day: monday(), log: { meters: 20000, secs: 3000, feel: 1, note: null } }],
  medals: [{ id: 'm', type: 'half', name: 'Denver Half', date: '2026-05-17', secs: 6700, rank: 2, goal: 2, shown: true, verified: false }],
  feed: [{ who: 'me', item: `extra|x|ride`, at: new Date().toISOString(), fives: ['theo'], comments: [], log: { meters: 20000, secs: 3000, feel: 1, note: null } }, ...demoState().feed],
};

/** What the main screens work out before they draw */
function draw(s: State) {
  const own = self(s), race = mainRace(s, own);
  if (race) streak(lastWeeks(s, own, race));
  const weeks = weeksBack(s); for (const [look] of looks(weeks)) for (const w of weeks) sum(look, w.list);
  for (const p of allPeople(s)) { workouts(s, p); weekOf(s, p); hitGoal(s, p); }
  for (const a of s.feed) describe(s, a);
  for (const c of myChallenges(s)) { standings(s, c); status(c); }
  for (const r of myRaces(s)) committed(s, r.id);
  bests(s.medals); seasonOf(s); startSteps(s); remindersFor(s); meetAsks(s); myMeets(s); newComments(s); pinsFor(s, 'all', {}); linesFor(s, 'all', {}); upcoming(s); friendsOf(s);
}

test('what the phone saved comes back as it was', () => {
  assert.deepEqual(restore(JSON.stringify(used), demoState()), JSON.parse(JSON.stringify(used)));
  // Saved by an older version: new things get their starting value
  const { links, seen, agreed, ...old } = used;
  assert.deepEqual(restore(JSON.stringify(old), EMPTY), JSON.parse(JSON.stringify({ ...used, links: {}, seen: [], agreed: null })));
});

test('a damaged file never keeps the app from opening', () => {
  const whole = JSON.stringify(used);
  for (const raw of [null, '', 'null', '5', '"x"', '[]', '{', whole.slice(0, -1), whole.slice(0, whole.length / 2), `${whole}}`]) assert.equal(restore(raw, EMPTY), null, String(raw).slice(0, 20));
  assert.deepEqual(restore('{}', EMPTY), EMPTY);
  // Lists with a hole in them
  for (const hurt of [(s: State) => { s.people[0].races = [null] as never; }, (s: State) => { s.challenges[0].board = [null] as never; }, (s: State) => { s.feed[0].comments = [null] as never; }, (s: State) => { s.meets[0].going = [null] as never; }]) {
    const s = JSON.parse(whole) as State; hurt(s); draw(restore(JSON.stringify(s), demoState())!);
  }
  // Break one thing at a time, anywhere, and draw everything
  let seed = 7;
  const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const junk = [null, 0, -1, 1e9, '', 'x', 'a|b|c', '2026-99-99', true, [], {}, [null], [1], { a: 1 }];
  const broke = new Map<string, number>();
  for (let k = 0; k < 1500; k++) {
    const s = JSON.parse(whole);
    let at = s, path = '';
    for (;;) {
      const keys = Object.keys(at), key = keys[random(keys.length)];
      path += `.${/^\d+$/.test(key) ? '#' : key}`;
      if (at[key] === null || typeof at[key] !== 'object' || !Object.keys(at[key]).length || random(4) === 0) { if (random(5) === 0) delete at[key]; else at[key] = junk[random(junk.length)]; break; }
      at = at[key];
    }
    const got = restore(JSON.stringify(s), demoState());
    try { draw(got!); } catch (e) { const why = `${path}: ${(e as Error).message}`; broke.set(why, (broke.get(why) ?? 0) + 1); }
  }
  assert.deepEqual([...broke.keys()], []);
});

test('a lost request gives up, and says it is the connection', async () => {
  const never = ((_: unknown, init: RequestInit) => new Promise((_, no) => init.signal!.addEventListener('abort', () => no(new Error('Aborted'))))) as unknown as typeof fetch;
  await assert.rejects(patient(20, never)('https://example.com'), /timed out/);
  const stop = new AbortController(), asked = patient(5000, never)('https://example.com', { signal: stop.signal });
  stop.abort(); await assert.rejects(asked, /Aborted/, 'stopping it yourself is not a timeout');
  assert.equal(await patient(5000, (async () => 'fine') as unknown as typeof fetch)('https://example.com'), 'fine');
});

test('only adults get in when the phone knows their age', () => {
  assert.deepEqual([isGrown({ lowerBound: 18, upperBound: null }), isGrown({ lowerBound: null, upperBound: 17 }), isGrown({ lowerBound: 13, upperBound: 17 }), isGrown({ lowerBound: null, upperBound: null })], [true, false, false, true]);
});

test('brand names stay in the names of events', () => {
  for (const words of [...Object.values(TYPES).flatMap((t) => [t.name, t.short]), ...FILTERS.map(([, name]) => name)]) assert.doesNotMatch(words, /hyrox|ironman|70\.3|140\.6|spartan|tough mudder/i);
});
