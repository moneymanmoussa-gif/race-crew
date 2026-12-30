// Run by fresh.test.ts, which moves the clock.
import assert from 'node:assert/strict';

import { daysTo, isPast } from '../src/lib/dates';
import { demoActivity, demoAthlete, demoAthletes, demoState } from '../src/lib/sample';
import { findRace, friendsOf, mainRace, me, weekOf, workouts } from '../src/lib/select';
import { describe } from '../src/lib/social';
import { TYPES, type RaceType } from '../src/lib/types';
import { kindOf, tooQuick } from '../src/lib/workout';

const s = { ...demoState(), onboarded: true, name: 'Alex' }, friends = friendsOf(s);
for (const a of s.feed) { const line = describe(s, a); assert.ok(line, a.item); assert.doesNotMatch(line.title, /Race day/); }
assert.ok(s.feed.some((a) => a.item.startsWith('done|') && a.log), 'someone trained');
for (const p of s.people) assert.equal(new Set(p.races.map((x) => x.race)).size, p.races.length, `${p.id} is on a race twice`);
for (const p of friends) {
  const race = mainRace(s, p); assert.ok(race && !isPast(race) && daysTo(race) > 0, `${p.id} has something to train for`); assert.ok(weekOf(s, p)[1] > 0);
  for (const w of workouts(s, p)) { const k = kindOf(w.title); assert.ok(!tooQuick(k, w.log!.meters, w.log!.secs)); assert.ok(k !== 'race' && !(k === 'gym' && w.log!.meters), `${p.id} ${w.title}`); }
}
for (const list of [s.nudges, s.plans, s.posts]) for (const x of list) { const race = findRace(s, x.race); assert.ok(race && !isPast(race), x.race); }
for (const type of Object.keys(TYPES) as RaceType[]) for (const x of demoAthletes(type, '', 1e6).top) assert.ok(demoAthlete(x.id).sessions.length > 8, x.id);
assert.ok(demoActivity(s).secs && me(s));
