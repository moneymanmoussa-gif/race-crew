/// <reference types="node" />
import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comeback, comebackWords, lessOf, stillOpen, tooFar, tooFarWords } from '../src/lib/comeback';
import { place } from '../src/lib/connect';
import { iso, monday, parse } from '../src/lib/dates';
import { canMove, dateOf, daysOn, moveSession, myWeek, patternOn, resetDays, spots, usualWeek } from '../src/lib/days';
import { DAYS, planWeek, SAME, wholePlan } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { remindersFor } from '../src/lib/reminders';
import { restore } from '../src/lib/restore';
import { me, workouts } from '../src/lib/select';
import { applySnapshot, privatePart, type Snapshot } from '../src/lib/snapshot';
import { inUnits } from '../src/lib/sessions';
import { EMPTY, TYPES, type Level, type Race, type RaceType, type State } from '../src/lib/types';

const find = (id: string) => RACES.find((r) => r.id === id);
// Wednesday of a build week of the Chicago Marathon plan (October 10), intermediate: Tue, Wed, Thu, Sat, Sun
const race = find('ma-chi')!, NOW = new Date(2027, 7, 11, 9), WEEK = '2027-08-09', NEXT = '2027-08-16';
const on = (r: Race = race, level: Level = 1): State => ({ ...EMPTY, onboarded: true, name: 'Alex', mine: { [r.id]: { stage: 1, level, goal: null, bib: '' } } });
const at = (s: State, week = WEEK, r = race) => myWeek(s, r, week).map((p) => `${p.day} ${p.i}`).join(', ');
const go = (s: State, i: number, to: number, how: Partial<{ both: boolean; every: boolean }> = {}, week = WEEK, now = NOW) => ({ ...s, days: moveSession(s, race, week, i, to, { both: false, every: false, ...how }, now).days });

test('a session moves to a free day, or swaps', () => {
  const s = on();
  assert.equal(at(s), 'Tue 0, Wed 1, Thu 2, Sat 3, Sun 4');
  const free = go(s, 2, 4);
  assert.equal(at(free), 'Tue 0, Wed 1, Fri 2, Sat 3, Sun 4');
  assert.equal(at(free, NEXT), at(s), 'only this week');
  const swap = go(s, 4, 5);
  assert.equal(at(swap), 'Tue 0, Wed 1, Thu 2, Sat 4, Sun 3');
  assert.equal(dateOf(swap, race, WEEK, planWeek(race, 1, NOW).sessions[4]), '2027-08-14');
  assert.equal(at(go(s, 4, 5, { both: true })), 'Tue 0, Wed 1, Thu 2, Sat 3, Sat 4');
  assert.deepEqual(go(swap, 4, 6).days[race.id].week, {}, 'back where it was leaves nothing behind');
});

test('a change for every week starts now, or next week when this one is under way', () => {
  const s = on(), swap = go(s, 4, 5, { every: true });
  assert.equal(at(swap), 'Tue 0, Wed 1, Thu 2, Sat 4, Sun 3');
  assert.equal(at(swap, NEXT), at(swap));
  assert.equal(at(swap, '2027-08-02'), at(s), 'weeks that are over stay as they were');
  // Tuesday is gone already
  const { days, from } = moveSession(s, race, WEEK, 0, 0, { both: false, every: true }, NOW), late = { ...s, days };
  assert.equal(from, NEXT);
  assert.equal(at(late), at(s));
  assert.equal(at(late, NEXT), 'Mon 0, Wed 1, Thu 2, Sat 3, Sun 4');
  // The same when the long run is ticked off
  const did = { ...s, done: { [`${race.id}|${WEEK}`]: [4] } };
  assert.equal(moveSession(did, race, WEEK, 4, 5, { both: false, every: true }, NOW).from, NEXT);
  // One week on top of the usual ones, and back
  const once = go(swap, 1, 4);
  assert.equal(at(once), 'Tue 0, Thu 2, Fri 1, Sat 4, Sun 3');
  assert.equal(usualWeek(once, race, WEEK).map((p) => p.day).join(), 'Tue,Wed,Thu,Sat,Sun');
  const back = resetDays(once, race, NOW);
  assert.equal(back.from, WEEK);
  assert.equal(at({ ...once, days: back.days }), at(s));
  // Changing it again leaves one pattern, not a pile
  const again = go(go(swap, 4, 6, { every: true }), 4, 5, { every: true });
  assert.deepEqual(again.days[race.id], { week: {}, from: { [WEEK]: '0123465' } });
});

test('moving to a free day keeps sessions apart after a change of level', () => {
  const beginner = on(race, 0), s = go(beginner, 3, 5, { every: true });
  assert.equal(at(s), 'Tue 0, Wed 1, Thu 2, Sat 3');
  assert.equal(at({ ...s, mine: on(race, 1).mine }), 'Tue 0, Wed 1, Thu 2, Sat 4, Sun 3');
});

test('any session of any plan can go to any day, and nothing gets lost', () => {
  for (const type of Object.keys(TYPES) as RaceType[]) for (const level of [0, 1, 2] as Level[]) {
    const r = RACES.find((x) => x.type === type)!, s = on(r, level);
    for (const { monday: week, week: plan } of wholePlan(r, level).filter((_, n) => n % 5 === 0 || n > TYPES[type].weeks - 3)) {
      const now = parse(week);
      plan.sessions.forEach((q, i) => {
        if (!canMove(r, week, q, now)) return assert.equal(plan.left, 1, `${r.id} ${q.title}`);
        for (const every of [false, true]) for (const spot of spots(s, r, week, i, every, now)) for (const both of [false, true]) {
          const { days } = moveSession(s, r, week, i, spot.to, { both, every }, now), all = myWeek({ ...s, days }, r, week);
          assert.equal(new Set(all.map((p) => p.i)).size, plan.sessions.length);
          assert.equal(all.find((p) => p.i === i)!.day, DAYS[spot.to]);
          assert.ok(all.every((p) => p.date >= week && monday(parse(p.date)) === week));
          if (!both) assert.equal(new Set(all.map((p) => p.date)).size, plan.sessions.length, 'one a day');
        }
      });
    }
  }
});

test('days on offer: no going back in time, and a word about two hard days in a row', () => {
  const s = on(), names = (i: number, st = s, every = false) => spots(st, race, WEEK, i, every, NOW).map((x) => x.name.slice(0, 3)).join(' ');
  assert.equal(names(4), 'Wed Thu Fri Sat Sun');
  assert.equal(names(4, s, true), 'Mon Tue Wed Thu Fri Sat Sun');
  // Tuesday was missed: it can still go somewhere, but not swap, which would send another one into the past
  const missed = spots(s, race, WEEK, 0, false, NOW);
  assert.deepEqual(missed.map((x) => [x.name.slice(0, 3), x.here, x.swap]), [['Tue', true, false], ['Wed', false, false], ['Thu', false, false], ['Fri', false, false], ['Sat', false, false], ['Sun', false, false]]);
  // One that is done can only have been on a day that has been
  const did = { ...s, done: { [`${race.id}|${WEEK}`]: [0] } };
  assert.equal(names(0, did), 'Mon Tue Wed');
  assert.ok(spots(did, race, WEEK, 0, false, NOW).every((x) => !x.tight));
  // Next week's fast run is on Tuesday, and the long run on Sunday
  const { sessions } = planWeek(race, 1, parse(NEXT)), fast = (name: string) => spots(s, race, NEXT, 0, false, NOW).find((x) => x.name === name)!.tight;
  assert.ok(sessions[0].hard >= 10);
  // Friday would be the day after Thursday's speed
  assert.equal(fast('Friday'), `${sessions[2].title} and ${sessions[0].title} would be back to back.`);
  assert.equal(fast('Tuesday'), '');
  // An easy run can go anywhere
  assert.ok(spots(s, race, NEXT, 3, false, NOW).filter((x) => !x.there.length).every((x) => !x.tight));
  assert.equal(fast('Saturday'), `${sessions[0].title} and ${sessions[4].title} would be back to back.`);
  // Saturday and Sunday swap: the long run is still two days after Thursday
  assert.equal(spots(s, race, NEXT, 4, false, NOW).find((x) => x.name === 'Saturday')!.tight, '');
  // Monday comes right after Sunday
  assert.match(fast('Monday'), /^Long run and .* would be back to back\.$/);
});

test('reminders, workouts and connected apps know the new day', () => {
  const s: State = { ...go(on(), 4, 5), remind: 7 }, long = planWeek(race, 1, NOW).sessions[4];
  const on14 = remindersFor(s, NOW).filter((x) => iso(x.at) === '2027-08-14');
  assert.equal(on14.length, 1); assert.match(on14[0].title, new RegExp(long.title));
  const did = { ...s, done: { [`${race.id}|${WEEK}`]: [4] } };
  assert.equal(workouts(did, me(did))[0].day, '2027-08-14');
  const landed = place({ ...s, links: { garmin: { last: null } } }, { id: 'g1', source: 'garmin', sport: 'running', start: '2027-08-14T08:00', meters: long.miles * 1609, secs: long.miles * 600 }, new Date(2027, 7, 14, 20));
  assert.ok(typeof landed === 'object' && 'i' in landed && landed.i === 4);
});

test('moved days are kept with the private things, and a broken file does not matter', () => {
  const s = go(go(on(), 4, 5, { every: true }), 1, 4);
  const part = privatePart(s);
  assert.deepEqual(part.days, s.days);
  assert.deepEqual(privatePart({ ...s, mine: {} }).days, {}, 'gone with the race');
  assert.ok(!JSON.stringify(privatePart({ ...EMPTY })).includes('0123'));
  assert.deepEqual(restore(JSON.stringify(s), EMPTY)!.days, s.days);
  const bad = restore(JSON.stringify({ ...s, days: { [race.id]: { week: { [WEEK]: '01234', soon: SAME, [NEXT]: '0123465' }, from: 7 }, x: null } }), EMPTY)!;
  assert.deepEqual(bad.days, { [race.id]: { week: { [NEXT]: '0123465' }, from: {} } });
  assert.equal(daysOn(bad, race.id, WEEK), SAME); assert.equal(patternOn(bad, 'nope', WEEK), SAME);
  const { days: _, ...old } = s;
  assert.deepEqual(restore(JSON.stringify(old), EMPTY)!.days, {}, 'a phone from before this');
  const snap = { me: null, private: { days: s.days }, entries: [], checkins: [], extras: [], challenges: [], cheers: [], people: [], posts: [], races: [], feed: [], meets: [] } as unknown as Snapshot;
  assert.deepEqual(applySnapshot(EMPTY, snap, 'u').days, s.days);
  assert.deepEqual(applySnapshot(EMPTY, { ...snap, private: null }, 'u').days, {});
});

test('advice stops once there is nothing left to do it on', () => {
  const week = (list: number[]) => ({ [`${race.id}|${WEEK}`]: list }), plan = planWeek(race, 1, NOW), long = plan.sessions[4];
  // Missed the long runs: the word about this one goes when it is ticked off, not before
  const skipped = trained([4, 3, 2, 1], 1, [0, 1, 2, 3]), far = (list: number[]) => tooFar({ ...skipped, done: { ...skipped.done, ...week(list) } }, race, find, NOW);
  assert.equal(far([0, 1, 2, 3])?.session.title, long.title);
  assert.equal(far([4]), null);
  // Back after a break: the card talks about a session that is still open, and goes with the last one
  const away = trained([5, 4]), on = (list: number[]): State => ({ ...away, done: { ...away.done, ...week(list) } });
  const words = (list: number[]) => comebackWords(comeback(on(list), race, NOW)!, { left: plan.left, sessions: stillOpen(on(list), race, NOW) }, false)[1];
  assert.match(words([]), new RegExp(`^${long.title}: `));
  assert.doesNotMatch(words([4]), new RegExp(`^${long.title}: `));
  assert.ok(comeback(on([0, 1, 2, 3]), race, NOW));
  assert.equal(comeback(on([0, 1, 2, 3, 4]), race, NOW), null);
  assert.equal(tooFar(on([0, 1, 2, 3, 4]), race, find, NOW), null);
  // Undoing one brings it back
  assert.equal(comeback(on([0, 1, 2, 4]), race, NOW)?.away, 3);
});

const weeksAgo = (n: number) => { const d = parse(WEEK); d.setDate(d.getDate() - 7 * n); return iso(d); };
const trained = (weeks: number[], level: Level = 1, some = [0, 1, 2, 3, 4]): State => ({ ...on(race, level), done: Object.fromEntries(weeks.map((n) => [`${race.id}|${weeksAgo(n)}`, some])) });

test('coming back after time away', () => {
  assert.equal(comeback(on(), race, NOW), null, 'new, not back');
  assert.equal(comeback(trained([3, 2, 1]), race, NOW), null);
  assert.deepEqual(comeback(trained([4, 3, 2]), race, NOW), { away: 1, share: 0.75, next: false });
  assert.deepEqual(comeback(trained([5, 4, 3]), race, NOW), { away: 2, share: 0.5, next: true });
  // The second week back
  assert.deepEqual(comeback(trained([5, 4, 1]), race, NOW), { away: 2, share: 0.75, next: false });
  assert.equal(comeback(trained([5, 4, 3, 1]), race, NOW), null, 'one week away is over after a week');
  // Extra workouts are training too
  assert.equal(comeback({ ...trained([3, 2]), extras: [{ id: 'x', kind: 'run', day: weeksAgo(1), log: { meters: 5000, secs: 1800, feel: null, note: null } }] }, race, NOW), null);
  // A tick this week changes nothing about this week
  assert.equal(comeback({ ...trained([4, 3]), done: { ...trained([4, 3]).done, [`${race.id}|${WEEK}`]: [0] } }, race, NOW)?.share, 0.5);
  assert.equal(comeback(trained([12, 11]), race, parse(race.start)), null, 'race week stays as it is');

  const plan = planWeek(race, 1, NOW), long = plan.sessions[4], half = comebackWords(comeback(trained([5, 4, 3]), race, NOW)!, plan, false);
  assert.match(half[0], /^You had 2 weeks away\. Do about half of each session this week, and three quarters next week\. /);
  assert.equal(half[1], `${long.title}: about ${Math.round(long.miles / 2)} miles is plenty this time.`);
  assert.equal(half.length, plan.left <= 8 ? 3 : 2);
  assert.match(comebackWords({ away: 1, share: 0.75, next: false }, plan, false)[0], /^You had a week away\. Do about three quarters .* then carry on as planned\./);
  assert.match(comebackWords({ away: 3, share: 0.75, next: false }, plan, false)[0], /^Your second week back\./);
  const late = comebackWords({ away: 5, share: 0.5, next: true }, { ...plan, left: 5 }, true);
  assert.match(late[2], /4 weeks away, so be open to a slower goal time/); assert.match(late[3], /later race/);
  assert.equal(lessOf({ ...long, miles: 0, mins: 90 }, 0.5), 'About 45 min is plenty this week.');
  assert.equal(lessOf({ ...long, miles: 1 }, 0.5), 'About 1 mile is plenty this week.');
  for (const type of Object.keys(TYPES) as RaceType[]) for (const level of [0, 1, 2] as Level[]) for (const { week } of wholePlan(RACES.find((r) => r.type === type)!, level).slice(0, -1))
    for (const q of week.sessions) for (const share of [0.5, 0.75] as const) { assert.match(lessOf(q, share), /^About [\d ]+(h|min|miles?)/, `${type} ${q.title}`); assert.doesNotMatch(inUnits(lessOf(q, share), 'km'), /mile/); }
});

test('a long run far past the last ones is cut, and never for someone who follows the plan', () => {
  // Everything but the long runs
  const s = trained([4, 3, 2, 1], 1, [0, 1, 2, 3]), far = tooFar(s, race, find, NOW)!, long = planWeek(race, 1, NOW).sessions[4];
  assert.equal(far.session.title, long.title);
  assert.ok(far.miles < long.miles && far.miles <= Math.max(far.lately + 1, far.lately * 1.1) + 1);
  // Nothing is left in miles for people who use km
  const km = inUnits(tooFarWords(far), 'km'), [lately, less, planned] = [...km.matchAll(/(\d+(?:\.5)?) km/g)].map((m) => Number(m[1]));
  assert.doesNotMatch(km, /mile/); assert.ok(lately < less && less < planned && Math.abs(planned - long.miles * 1.609) < 1, km);
  assert.equal((km.match(/\d+/g) ?? []).length, 3, km);
  // What they logged counts, and so does a run outside the plan
  assert.equal(tooFar({ ...s, extras: [{ id: 'x', kind: 'run', day: weeksAgo(2), log: { meters: long.miles * 1609, secs: null, feel: null, note: null } }] }, race, find, NOW), null);
  assert.equal(tooFar(on(), race, find, NOW), null);
  for (const type of Object.keys(TYPES) as RaceType[]) for (const level of [0, 1, 2] as Level[]) {
    const r = RACES.filter((x) => x.type === type).at(-1)!, all = wholePlan(r, level);
    const st: State = { ...on(r, level), done: Object.fromEntries(all.map(({ monday: m, week }) => [`${r.id}|${m}`, week.sessions.map((_, i) => i)])) };
    for (const { monday: m } of all) {
      assert.equal(tooFar(st, r, find, parse(m)), null, `${r.id} ${level} ${m}`);
      assert.equal(comeback(st, r, parse(m)), null);
    }
  }
});
