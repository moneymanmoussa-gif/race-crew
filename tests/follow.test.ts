/// <reference types="node" />
import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { back, begin, follow, keep, longer, next, notesOf, pause, reps, resume, setsOf, shown, stop, tick, total, watch, type Part } from '../src/lib/follow';
import { MOVES } from '../src/lib/moves';
import { ALL_MOVES, DRILLS, findMoves, findRoutine, ROUTINES, routineParts } from '../src/lib/routines';
import { raceWeekOf, sessionsIn, SHAPE, type Session } from '../src/lib/sessions';
import { RACES } from '../src/lib/races';
import type { Level, RaceType } from '../src/lib/types';

const TYPES = Object.keys(SHAPE) as RaceType[], LEVELS: Level[] = [0, 1, 2];
const every = [...TYPES.flatMap((t) => LEVELS.flatMap((l) => Array.from({ length: SHAPE[t].taper }, (_, i) => sessionsIn(t, l, i + 1)).flat())), ...TYPES.flatMap((t) => raceWeekOf(RACES.find((r) => r.type === t)!))];
const find = (t: RaceType, l: Level, n: number, title: string) => sessionsIn(t, l, n).find((s) => s.title === title)!;
const brief = (parts: Part[]) => parts.map((p) => `${p.title}${p.secs ? ` ${p.secs}` : ''}`);

test('every session either can be followed from start to finish or is left out on purpose', () => {
  const skipped = new Set<string>();
  for (const s of every) {
    const parts = follow(s);
    if (!parts.length) { skipped.add(s.title); continue; }
    for (const p of parts) {
      assert.ok(p.title && !/undefined|NaN/.test([p.title, p.note ?? '', p.count ?? ''].join(' ')), `${s.title}: ${JSON.stringify(p)}`);
      assert.ok(p.secs === undefined || (Number.isInteger(p.secs) && p.secs > 0), `${s.title}: ${p.title} ${p.secs}`);
      assert.ok(!p.move || ALL_MOVES[p.move], p.move);
    }
    assert.notEqual(parts.at(-1)!.kind, 'rest', `${s.title} ends with a rest`);
    // A timer that is far off the plan means a step was read wrong.
    assert.ok(parts.reduce((n, p) => n + (p.secs ?? 0), 0) <= s.mins * 60 * 1.25 + 60, `${s.title}, ${s.detail}`);
  }
  // Easy runs are only left out when they have no quick bits at the end.
  assert.deepEqual([...skipped].sort(), ['Easy run', 'Long ride', 'Long run', 'Long trail run', 'Race day', 'Shakeout', 'Swim', 'Tired-legs run', 'Trail run']);
});

test('no step that repeats is shown as one long part', () => {
  for (const s of every) for (const step of s.steps) {
    const n = /^(\d+) (×|rounds|easy rounds|times)/.exec(step.text)?.[1];
    if (!n || !follow(s).length || s.title.startsWith('Swim')) continue;
    const last = follow(s).filter((p) => p.count?.endsWith(`of ${n}`));
    assert.ok(last.length >= +n, `${s.title}: ${step.text}`);
    // The rest the step asks for is in there too.
    if (/between|after each/.test(step.text) && !step.text.includes('No breaks') && +n > 1) assert.ok(follow(s).some((p) => p.kind === 'rest'), `${s.title}: ${step.text}`);
  }
});

test('the parts say what the plan says', () => {
  assert.deepEqual(brief(follow(find('marathon', 1, 5, 'Speed repeats'))).slice(0, 6), ['Warm up 900', '4 × 20 seconds quick', '800 m', 'Jog slowly 120', '800 m', 'Jog slowly 120']);
  const run = follow(find('full', 1, 10, 'Run'));
  assert.deepEqual(brief(run), ['Warm up 600', 'Strong 300', 'Jog slowly 120', 'Strong 300', 'Jog slowly 120', 'Strong 300', 'Finish']);
  const both = find('mid', 2, 5, 'Ride then run'), ride = follow(both);
  assert.equal(ride[1].secs, 1200);
  assert.ok(both.detail.startsWith(`${(ride[0].secs! + 1200) / 60} min`) || both.detail.startsWith('1 h'));
  // Heavy sets rest for longer than the others.
  const gym = follow(find('hyrox', 1, 6, 'Strength'));
  assert.equal(gym[gym.findIndex((p) => p.move === 'Squat') + 1].secs, 120);
  assert.equal(gym.at(-2)!.secs, 60);
  // One station after each kilometer, in race order.
  const sim = follow(find('hyrox', 1, 6, 'Race simulation')).filter((p) => p.kind === 'work');
  assert.deepEqual(brief(sim).slice(0, 4).map((x) => x.split(',')[0]), ['Run 1 km', 'Sled push', 'Run 1 km', 'Burpee broad jump']);
  // The pool part is not on the phone.
  assert.ok(follow(find('full', 1, 6, 'Swim and strength')).every((p) => p.kind === 'rest' || p.move));
  assert.ok(notesOf(find('hyrox', 1, 3, 'Stations'), 'before').length);
});

test('sets have a rest between them, and holds count down on each side', () => {
  assert.deepEqual(brief(setsOf([{ name: 'Side plank', amount: '2 × 30 s each side' }, { name: 'Squat', amount: '1 × 5 heavy' }], () => 60)), [
    'Get ready 10', 'Side plank, first side 30', 'Switch sides 5', 'Side plank, other side 30', 'Rest 60', 'Side plank, first side 30', 'Switch sides 5', 'Side plank, other side 30', 'Rest 60', 'Squat, 5 heavy reps',
  ]);
  assert.deepEqual(['12', '5 heavy', '8 each side', '5 with a band', '40 m', '50 m heavy', '15 reps'].map(reps), ['12 reps', '5 heavy reps', '8 reps each side', '5 reps with a band', '40 m', '50 m heavy', '15 reps']);
});

test('the clock stays right through pauses, a locked phone and going back', () => {
  const parts: Part[] = [{ title: 'a', kind: 'easy', secs: 60 }, { title: 'b', kind: 'rest', secs: 30 }, { title: 'c', kind: 'work' }, { title: 'd', kind: 'work', secs: 10 }];
  const at = (s: number) => 1e12 + s * 1000;
  let r = begin(at(0));
  assert.equal(shown(parts, r, at(0)), 60);
  assert.equal(tick(parts, r, at(59)).at, 0);
  // Asleep for five minutes: both timed parts are over, and the one without a timer waits.
  r = tick(parts, r, at(300));
  assert.equal(r.at, 2); assert.equal(shown(parts, r, at(300)), 210);
  // Paused time does not count.
  r = pause(r, at(310)); assert.equal(tick(parts, r, at(900)).at, 2); assert.equal(shown(parts, r, at(900)), 220); assert.equal(total(r, at(900)), 310);
  r = resume(r, at(900)); assert.equal(shown(parts, r, at(905)), 225); assert.equal(total(r, at(905)), 315);
  r = back(parts, r, at(905)); assert.equal(r.at, 1); assert.equal(shown(parts, r, at(905)), 30);
  r = longer(r); assert.equal(shown(parts, r, at(905)), 60);
  r = next(parts, r, at(910)); assert.equal(r.at, 2);
  r = next(parts, r, at(920)); r = tick(parts, r, at(1000));
  // It ends when the last part does, not when someone looks at the phone.
  assert.equal(r.end, at(930)); assert.equal(total(r, at(5000)), 340); assert.equal(next(parts, r, at(6000)), r);
  // Skipping ahead or stopping while paused leaves the pause out.
  const p = pause(begin(at(0)), at(20));
  assert.equal(total(stop(p, at(500)), at(500)), 20);
  assert.equal(next(parts, p, at(500)).paused, null);
  assert.deepEqual([0, 65, 3600, 3725].map(watch), ['0:00', '1:05', '1:00:00', '1:02:05']);
});

test('a workout that did not save can be saved again, without undoing the part that did', async () => {
  // A stand-in for the app: ticking is a switch, and either call can fail
  const phone = { done: false, secs: 0, calls: [] as string[] };
  const save = (tickWorks: boolean, tellWorks: boolean, timed = true) => {
    phone.calls = [];
    return keep(phone.done, async () => { phone.calls.push('tick'); if (tickWorks) phone.done = !phone.done; return tickWorks; }, timed ? async () => { phone.calls.push('tell'); if (tellWorks) phone.secs = 2700; return tellWorks; } : null);
  };
  assert.equal(await save(false, true), false);
  assert.deepEqual(phone, { done: false, secs: 0, calls: ['tick'] }, 'no signal at all');
  assert.equal(await save(true, false), false);
  assert.deepEqual(phone, { done: true, secs: 0, calls: ['tick', 'tell'] }, 'lost it halfway');
  assert.equal(await save(true, true), true);
  assert.deepEqual(phone, { done: true, secs: 2700, calls: ['tell'] }, 'still ticked off, now with the time');
  phone.done = false;
  assert.equal(await save(true, true, false), true);
  assert.deepEqual(phone.calls, ['tick'], 'nothing to say about it');
});

test('routines explain every move and say where they come from', () => {
  const used = new Set(ROUTINES.flatMap((r) => r.moves.map((m) => m.name)));
  assert.deepEqual([...used].filter((m) => !ALL_MOVES[m]), []);
  assert.deepEqual(Object.keys(DRILLS).filter((m) => !used.has(m) || m in MOVES), []);
  for (const r of ROUTINES) {
    assert.equal(findRoutine(r.id), r);
    assert.ok(r.links.length && r.tips.length && r.links.every((x) => new URL(x.url).protocol === 'https:'), r.id);
    const parts = routineParts(r);
    for (const m of r.moves) assert.ok(parts.some((p) => p.kind === 'work' && p.move === m.name), m.name);
    // The timed parts have to fit in the time it says it takes.
    assert.ok(parts.reduce((n, p) => n + (p.secs ?? 0), 0) <= r.mins * 60, r.id);
  }
  assert.deepEqual(findMoves('squat'), ['Split squat', 'Squat']);
  assert.equal(findMoves('').length, Object.keys(ALL_MOVES).length);
});
