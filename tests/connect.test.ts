/// <reference types="node" />
import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { myChallenges, myScore } from '../src/lib/challenge';
import { place, receive, sportOf } from '../src/lib/connect';
import { iso } from '../src/lib/dates';
import { planWeek } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { demoActivity, demoState } from '../src/lib/sample';
import { me as self, workouts } from '../src/lib/select';
import { applySnapshot, type Snapshot } from '../src/lib/snapshot';
import { describe } from '../src/lib/social';
import type { Activity, Source, State } from '../src/lib/types';
import { EXTRAS, kindOf, tooQuick } from '../src/lib/workout';

// A Wednesday. This week's plan: Mon Strength 20 min, Wed Race-pace runs 3 miles, Fri Stations 35 min, Sun Easy run 3 miles
const NOW = new Date(2026, 11, 30, 18, 0), WEEK = 'hx-phx|2026-12-28';
const me: State = { ...demoState(), onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } }, links: { garmin: { last: null }, strava: { last: null } } };
let n = 0;
const sent = (o: Partial<Activity> = {}): Activity => ({ id: `a${++n}`, source: 'garmin', sport: 'running', start: '2026-12-30T07:10', meters: 5000, secs: 1700, ...o });
const get = (s: State, ...list: Activity[]) => receive(s, list, NOW);

test('a workout from an app ticks off the session it belongs to', () => {
  assert.deepEqual(planWeek(RACES.find((r) => r.id === 'hx-phx')!, 0, NOW).sessions.map((q) => [q.day, kindOf(q.title)]), [['Mon', 'gym'], ['Wed', 'run'], ['Fri', 'gym'], ['Sun', 'run']]);
  const { state, landed, left } = get(me, sent());
  assert.deepEqual([landed.length, left.length, state.done[WEEK], state.extras.length], [1, 0, [1], 0]);
  assert.deepEqual(state.logs[`${WEEK}|1`], { meters: 5000, secs: 1700, feel: null, note: null, from: 'garmin' });
  assert.equal(state.nudges.length, 0, 'training answers the nudge');
  assert.equal(state.links.garmin?.last, NOW.toISOString());
  assert.match(describe(state, state.feed[0])!.sub, /From Garmin/); assert.match(describe(state, state.feed[0])!.title, /^You ran 3\.11 miles/);
  assert.equal(myScore(state, { ...myChallenges(state)[0], starts: '2026-12-28' }), 1, 'and it counts in challenges');
  assert.deepEqual(me.done, {}, 'the old state is left alone');
});

test('anything outside the plan is an extra workout', () => {
  const ride = get(me, sent({ sport: 'cycling', meters: 30000, secs: 4000 }));
  assert.deepEqual([ride.state.extras.length, ride.state.done], [1, {}]); assert.equal(workouts(ride.state, self(ride.state))[0].title, EXTRAS.ride);
  const jog = get(me, sent({ meters: 1500, secs: 600 })); assert.deepEqual([jog.state.extras.length, jog.state.done], [1, {}], 'a short jog is not the session');
  const free = get({ ...me, mine: {} }, sent()); assert.equal(free.state.extras.length, 1, 'no race, no plan');
  // A second run on the same day does not replace the first
  const two = get(me, sent(), sent({ start: '2026-12-30T17:00', meters: 6000, secs: 2100 }));
  assert.equal(two.state.logs[`${WEEK}|1`].meters, 5000); assert.equal(two.state.extras[0].log.meters, 6000);
});

test('a day early or late still counts, two days do not', () => {
  const late = (start: string) => place(me, sent({ sport: 'strength_training', meters: null, secs: 1500, start }), NOW) as { race?: string };
  assert.equal(late('2026-12-29T07:00').race, 'hx-phx'); assert.equal(late('2026-12-30T07:00').race, undefined);
  const did = { ...me, done: { [WEEK]: [0] } };
  assert.equal((place(did, sent({ sport: 'strength_training', secs: 1500, start: '2026-12-29T07:00' }), NOW) as { race?: string }).race, undefined, 'done already');
});

test('the same workout from two apps is kept once', () => {
  const garmin = sent(), strava = sent({ source: 'strava', sport: 'Run', meters: 5060, secs: 1655 });
  for (const list of [[garmin, strava], [strava, garmin]]) { const x = get(me, ...list); assert.deepEqual([x.landed.length, x.left, workouts(x.state, self(x.state)).length], [1, ['twice'], 1]); }
  const swim = { sport: 'lap_swimming', meters: 1500, secs: 1900 };
  assert.deepEqual(get(me, sent(swim), sent({ ...swim, source: 'strava', sport: 'Swim', secs: 1700 })).left, ['twice'], 'extra workouts too');
  const lift = { sport: 'strength_training', meters: null, secs: 2400 };
  assert.deepEqual(get(me, sent(lift), sent({ ...lift, source: 'strava', sport: 'WeightTraining', secs: 2460 })).left, ['twice'], 'and ones without a distance');
  // A session done a day late is found again
  const day = { start: '2026-12-29T07:00', sport: 'strength_training', meters: null, secs: 1500 };
  assert.deepEqual(get(me, sent(day), sent({ ...day, source: 'strava', sport: 'Workout' })).left, ['twice']);
  // Typed in by hand first, and rounded
  const typed: State = { ...me, extras: [{ id: 'x', kind: 'ride', day: '2026-12-30', log: { meters: 32187, secs: 3600, feel: 2, note: null } }] };
  assert.deepEqual(get(typed, sent({ sport: 'road_biking', meters: 32700, secs: 3712 })).left, ['twice']);
  // Riding to work and back is two rides, even at the same length
  assert.equal(get(me, sent({ sport: 'Ride', source: 'strava', meters: 8000, secs: 1500 }), sent({ sport: 'Ride', source: 'strava', meters: 8000, secs: 1500, start: '2026-12-30T17:00' })).landed.length, 2);
});

test('a session ticked by hand gets its numbers and keeps its high fives', () => {
  const item = `done|${WEEK}|1`, at = '2026-12-30T10:00:00.000Z';
  const s: State = { ...me, done: { [WEEK]: [1] }, feed: [{ who: 'me', item, at, fives: ['theo'], comments: [], log: null }] };
  const { state } = get(s, sent());
  assert.deepEqual([state.done[WEEK], state.extras.length, state.feed.length], [[1], 0, 1]);
  assert.deepEqual([state.feed[0].fives, state.feed[0].at, state.feed[0].log?.meters], [['theo'], at, 5000]);
});

test('what we cannot use is left out', () => {
  const why = (o: Partial<Activity>, s = me) => place(s, sent(o), NOW);
  assert.equal(why({ sport: 'walking' }), 'sport'); assert.equal(why({ sport: 'Yoga' }), 'sport'); assert.equal(why({ sport: 'motorcycling' }), 'sport');
  assert.equal(why({ meters: 20, secs: 12 }), 'empty'); assert.equal(why({ meters: null, secs: null }), 'empty');
  assert.equal(why({ start: '2026-10-01T08:00' }), 'day'); assert.equal(why({ start: '2027-01-02T08:00' }), 'day');
  assert.equal(why({}, { ...me, links: {} }), 'off');
  const full: State = { ...me, extras: Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, kind: 'gym' as const, day: '2026-12-30', log: { meters: null, secs: 600 * (i + 1), feel: null, note: null } })) };
  assert.equal(why({ sport: 'cycling', meters: 30000, secs: 4000 }, full), 'full', 'the server takes six extra ones a day');
  // A gym session has no distance, and a run at 60 km/h keeps only its time
  const log = (o: Partial<Activity>) => (why(o) as { log: { meters: number | null; secs: number | null } }).log;
  assert.deepEqual([log({ sport: 'indoor_cardio', meters: 900 }).meters, log({ meters: 30000, secs: 1800 }).meters, log({ meters: 30000, secs: 1800 }).secs], [null, null, 1800]);
});

test('nothing is added twice, and what I remove stays away', () => {
  const run = sent({ sport: 'cycling', meters: 30000, secs: 4000 }), once = get(me, run).state;
  assert.deepEqual(get(once, run).left, ['seen']);
  assert.deepEqual(get({ ...once, extras: [] }, run).left, ['seen']);
  const off = get({ ...me, links: { strava: { last: null } } }, sent()); assert.deepEqual([off.left, off.state.seen, off.state.links], [['off'], [], { strava: { last: null } }]);
});

test('Garmin and Strava names for a sport are understood', () => {
  const is = (kind: string | null, names: string) => { for (const x of names.split(' ')) assert.equal(sportOf(x), kind, x); };
  is('run', 'RUNNING TRAIL_RUNNING TREADMILL_RUNNING INDOOR_RUNNING Run TrailRun VirtualRun');
  is('ride', 'CYCLING ROAD_BIKING MOUNTAIN_BIKING INDOOR_CYCLING GRAVEL_CYCLING Ride GravelRide MountainBikeRide VirtualRide');
  is('swim', 'LAP_SWIMMING OPEN_WATER_SWIMMING Swim');
  is('gym', 'STRENGTH_TRAINING INDOOR_CARDIO HIIT WeightTraining Workout Crossfit HighIntensityIntervalTraining');
  is(null, 'WALKING HIKING YOGA Walk Hike Golf Sail MOTORCYCLING EBikeRide HORSEBACK_RIDING');
});

test('the demo always has a workout that lands somewhere', () => {
  for (const id of ['hx-phx', 'ma-bos', 'tr-tex', 'ul-lea', 'ob-atl', '']) for (let d = 0; d < 7; d++) {
    const now = new Date(2026, 11, 28 + d, 9, 30);
    let s: State = { ...me, mine: id ? { [id]: { stage: 1, level: 1, goal: null, bib: '' } } : {} };
    const kinds = new Set<string>();
    for (let k = 0; k < 5; k++) {
      const w = demoActivity(s, now), at = `${id}${d}${k}`;
      const got = receive(s, (['garmin', 'strava'] as Source[]).map((source) => ({ ...w, source, id: source + at })), now);
      assert.deepEqual([got.landed.length, got.left], [1, ['twice']], `${id} ${iso(now)} ${k}`);
      const { kind, log } = got.landed[0]; assert.ok(!tooQuick(kind, log.meters, log.secs)); kinds.add(kind);
      s = got.state;
    }
    assert.ok(kinds.size > 1);
  }
});

test('connected apps stay on the phone when the server answers', () => {
  const x = { me: null, to_check: 0, private: null, entries: [], checkins: [], extras: [], challenges: [], rests: [], nudges: [], nudged: [], wishes: [], wished: [], cheers: [], cheered: 0, people: [], picks: {}, medals: [], asks: [], asked: [], plans: [], race_asks: [], sent: [], feed: [], meets: [], posts: [], races: [], counts: {}, blocked: [] } as Snapshot;
  const s = applySnapshot({ ...me, seen: ['a'] }, x, 'uid'); assert.deepEqual([s.links, s.seen], [me.links, ['a']]);
});
