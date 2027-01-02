/// <reference types="node" />
import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BARE, CITIES, CITY_NAMES } from '../src/lib/cities';
import { byWeek, lines, mark, myPieces, sharedTypes, standsOut, theirPieces, timeGap, weeksOf, type Piece } from '../src/lib/compare';
import { daysTo, isPast, iso, monday, parse, toGo } from '../src/lib/dates';
import { CONDITIONS } from '../src/lib/conditions';
import { COURSES, raceFacts } from '../src/lib/facts';
import { GEAR, TIPS } from '../src/lib/gear';
import { growth, hint } from '../src/lib/hint';
import { MOVES, STATIONS } from '../src/lib/moves';
import { BUILT_ON, COMING_BACK, LIBRARY, MOVING, plansFor, SOURCES } from '../src/lib/library';
import { inUnits, isShort, sessionsIn, SHAPE } from '../src/lib/sessions';
import { arc, declutter, linesFor, pinsFor, project, USA } from '../src/lib/map-model';
import { GUIDES } from '../src/lib/guide';
import { brief, distance, EXTRAS, FEELS, headline, isEmpty, kindOf, pace, readDistance, span, tooQuick, totalsLine, typed } from '../src/lib/workout';
import { CITIES as CITY_MAP } from '../src/lib/cities';
import { cityLabel, clubLink, clubsByCity, clubsIn, daysOf, findClub, friendsLine, isClock, nextRun, runLine, searchClubs, timeWord } from '../src/lib/club';
import { CLUBS } from '../src/lib/clubs';
import { byDistance, fromHome, kmBetween, kmFrom } from '../src/lib/near';
import { aimLine, aimProblem, paceNotes, predict, racePlan, sessionPace, stepPace } from '../src/lib/pace';
import { privatePart } from '../src/lib/snapshot';
import { keySessions, planWeek, readyFor, sessionDate, weekTotal, wholePlan } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { raceAsks, toInvite, whoSees } from '../src/lib/private';
import { demoAthlete, demoAthletes, demoState } from '../src/lib/sample';
import { article, best, canCheck, clock, hangs, isResultLink, profileRank, readDate, typeDate, rankFor, RANKS, STANDARDS, tooFast, toSecs, typeRank } from '../src/lib/medals';
import { canShareRace, drawing, medalWords, raceWords, weekDays, weekWords } from '../src/lib/share';
import { startSteps } from '../src/lib/start';
import { bests, looks, say, scale, sum, trend, weeksBack } from '../src/lib/progress';
import { monthMarks, seasonOf, tooClose, weeksApart } from '../src/lib/season';
import { applySnapshot } from '../src/lib/snapshot';
import { remindersFor } from '../src/lib/reminders';
import { findCities, searchRaces, wordMatch, friendsRacing, inRaceWeek, justRaced, myRaceWeek, packed, raceWhen, workouts, allPeople, alsoDid, committed, crewOf, doneThisWeek, extrasThisWeek, friendsOf, headcount, hitGoal, lastWeeks, listNames, me as self, ME, myNudges, nameList, nextRace, nudgeRace, nudgeState, streak, progress, upcoming, usedBy, weekKey, weekOf } from '../src/lib/select';
import { mainRace } from '../src/lib/select';
import { endOf, invites, isOver, MEASURES, myChallenges, myScore, nextMonday, scoreText, standings, status } from '../src/lib/challenge';
import { describe, fivesLine, NUDGES, nudgeWorked, planMessage, medalOf } from '../src/lib/social';
import { goingLine, hour, meetAsks, meetWaiting, myMeets, newComment, newComments, when } from '../src/lib/together';
import { EMPTY, TYPES, type Act, type Athlete, type Challenge, type Medal, type Meet, type Race, type RaceType, type State } from '../src/lib/types';

const NOW = new Date(2026, 11, 25, 15, 30);
const race = (o: Partial<Race> = {}): Race => ({ ...RACES[0], start: '2027-01-10', end: '', ...o });
const DEMO = demoState();
const me: State = { ...DEMO, onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } } };

test('race data is complete', () => {
  assert.equal(new Set(RACES.map((r) => r.id)).size, RACES.length);
  for (const r of RACES) {
    assert.match(r.start, /^2027-\d\d-\d\d$/, r.id);
    assert.ok(!r.end || r.end > r.start, r.id);
    assert.ok(GEAR[r.type].length && TYPES[r.type], r.id);
    assert.ok(Math.abs(r.lat) < 80 && Math.abs(r.lon) <= 180, r.id);
    assert.ok(r.label.length <= 16 && r.name.length <= 50 && r.dist, r.id);
    // Two races on the same spot could never both be tapped on the map
    assert.ok(!RACES.some((x) => x !== r && Math.hypot(x.lat - r.lat, x.lon - r.lon) < 0.025), r.id);
  }
  for (const p of DEMO.people) {
    assert.ok(CITIES[p.home], p.id);
    for (const x of p.races) assert.ok(RACES.some((r) => r.id === x.race), `${p.id} ${x.race}`);
  }
  for (const f of DEMO.posts) assert.ok(DEMO.people.some((p) => p.id === f.who && p.races.some((x) => x.race === f.race && x.stage > 0)), f.id);
});

test('races can be found by name, place, state, type and month', () => {
  const find = (q: string, f: Parameters<typeof searchRaces>[2] = 'all') => searchRaces(me, q, f, NOW).map((r) => r.id);
  assert.deepEqual(find('houston half'), ['ha-hou']);
  assert.deepEqual(find('NYC'), RACES.filter((r) => r.city.endsWith(', NY')).sort((a, b) => (a.start < b.start ? -1 : 1)).map((r) => r.id));
  assert.ok(find('texas').includes('tr-wac') && find('canada').includes('ma-tor') && find('sao paulo').includes('hx-sao'));
  assert.deepEqual(find('florida november'), ['tr-flo']);
  assert.ok(find('70.3', 'tri').every((id) => id.startsWith('tr-')));
  assert.equal(find('').length, RACES.length); assert.deepEqual(find('zzz'), []);
  assert.ok(wordMatch('may', 'Maya Lopez') && !wordMatch('aya', 'Maya Lopez'));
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
    for (const level of [0, 1, 2] as const)
      for (let d = 0; d < 260; d += 7) {
        const w = planWeek(race({ type, start: '2027-12-01' }), level, new Date(2027, 11, 1 - d));
        assert.ok(w.sessions.length >= 3 && w.sessions.length <= 7);
        assert.equal(new Set(w.sessions.map((x) => x.day)).size, w.sessions.length, 'one session a day');
        for (const x of w.sessions) assert.doesNotMatch(x.detail, /NaN|undefined|\b0 /, `${type} ${d}`);
        if (!w.waiting) assert.ok(w.number >= 1 && w.number <= w.length);
      }
});

test('the plan peaks, then tapers', () => {
  const long = (left: number) => {
    const w = planWeek(race({ type: 'marathon', start: '2027-12-05' }), 0, new Date(2027, 11, 5 - (left - 1) * 7));
    return parseInt(w.sessions.at(-1)!.detail, 10);
  };
  assert.equal(long(16), 9);
  assert.ok(long(13) < long(14), 'recovery weeks are shorter');
  for (const type of Object.keys(TYPES) as RaceType[]) assert.equal(wholePlan(race({ type, start: '2027-12-05' }), 0)[0].week.phase, 'Base', 'a plan never starts with a recovery week');
  assert.deepEqual([long(5), long(4)], [12, 18], 'the longest run is three weeks before the race');
  assert.ok(long(3) < long(4) && long(2) < long(3));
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
  assert.deepEqual(new Set(upcoming(me, 'hyrox', NOW).map((x) => x.id)), new Set(RACES.filter((x) => x.type === 'hyrox').map((x) => x.id)));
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
    if (zoom === 1) assert.ok(pins.filter((p) => p.kind === 'people' && shapes[p.key].shape === 'full').length >= 3);
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t)));
    for (const p of pins.filter((x) => x.mine)) assert.notEqual(shapes[p.key].shape, 'hidden');
  }
});

test('lines join home to race and go the short way to Tokyo', () => {
  const l = linesFor(me, 'all', { race: 'hx-phx' });
  assert.equal(l.length, 4, 'me and the three friends on it, not the whole crew');
  assert.equal(l.filter((x) => x.mine).length, 1);
  const pts = arc({ latitude: 37.77, longitude: -122.42 }, { latitude: 35.68, longitude: 139.69 });
  assert.ok(Math.abs(pts.at(-1)!.longitude - 139.69) < 1e-6);
  assert.ok(pts.every((p) => Math.abs(p.longitude) > 120)); // over the Pacific, not Europe
});

test('the advanced plan asks for more than the others', () => {
  for (const type of Object.keys(TYPES) as RaceType[]) {
    const at = (level: 0 | 1 | 2) => wholePlan(race({ type, start: '2027-12-05' }), level).reduce((n, w) => n + w.week.sessions.length, 0);
    assert.ok(at(2) > at(1) && at(1) >= at(0), type);
  }
  const peak = wholePlan(race({ type: 'marathon', start: '2027-12-05' }), 2)[11].week.sessions;
  assert.equal(peak.at(-1)!.title, 'Long run'); assert.equal(kindOf('Speed repeats'), 'run'); assert.equal(kindOf('Ride then run'), 'ride');
});
const PLANS = (Object.keys(TYPES) as RaceType[]).flatMap((type) => ([0, 1, 2] as const).map((level) => ({ type, level, name: `${type} ${level}`, all: wholePlan(race({ type, start: '2027-12-05' }), level).map((w) => w.week) })));
const LAST = (type: RaceType) => SHAPE[type].taper;

test('every exercise is explained and belongs to a session in a plan', () => {
  const used = new Set(STATIONS.map(([, m]) => m)); assert.equal(STATIONS.length, 8);
  for (const { name, all } of PLANS) for (const week of all) for (const q of week.sessions) {
    q.moves.forEach((m) => { used.add(m.name); assert.ok(m.amount, `${name} ${m.name}`); });
    assert.equal(new Set(q.moves.map((m) => m.name)).size, q.moves.length, `${name} ${q.title} lists a move twice`);
    if (kindOf(q.title) === 'gym') assert.ok(q.moves.length, `${name} ${q.title} says which exercises to do`);
  }
  assert.deepEqual([...used].filter((m) => !MOVES[m]), []); assert.deepEqual(Object.keys(MOVES).filter((m) => !used.has(m)), []);
});

test('every session says what to do, and how long it takes', () => {
  for (const { type, name, all } of PLANS) {
    assert.equal(all.length, TYPES[type].weeks, name); assert.equal(LAST(type), TYPES[type].weeks - 1, `${name}: the taper ends the week before the race`);
    all.forEach((week, i) => {
      for (const q of week.sessions) {
        const at = `${name} week ${i + 1} ${q.title}`;
        assert.ok(q.steps.length && q.steps.every((x) => x.name && x.text.length > 5), at);
        for (const x of q.steps) assert.doesNotMatch(x.text, /NaN|undefined|Infinity|\b0 (min|miles?|yards|×)|\b1 (miles|yards|minutes)\b/, at);
        if (q.day !== 'Race') assert.ok(q.mins >= 15 && q.mins <= 420, `${at}: ${q.mins}`);
        assert.ok(q.hard <= q.mins || q.day === 'Race', at);
      }
      if (i < all.length - 1) assert.ok(weekTotal(week, 'mi').startsWith('About '), name);
    });
    assert.equal(weekTotal(all.at(-1)!, 'mi'), '');
    assert.match(readyFor(type, 0, 'mi'), /^(run|swim) /);
  }
});

test('no run is a big jump, and the plan keeps its own promises', () => {
  const far = (type: RaceType, level: 0 | 1 | 2, short = false) => Array.from({ length: LAST(type) }, (_, i) => {
    const runs = sessionsIn(type, level, i + 1, short).filter((q) => kindOf(q.title) === 'run' && q.title !== 'Compromised run');
    return Math.max(...runs.map((q) => (type === 'mid' || type === 'full' ? q.mins : q.miles)));
  });
  for (const { type, level, name } of PLANS) for (const short of type === 'ultra' ? [false, true] : [false]) {
    const all = far(type, level, short), step = type === 'mid' || type === 'full' ? 10 : 1;
    // The longest run of the week may beat the longest of the last four weeks by a tenth, or by one mile (ten minutes).
    all.forEach((x, i) => { if (i) { const had = Math.max(...all.slice(Math.max(0, i - 4), i)); assert.ok(x <= Math.max(had + step, had * 1.1 + 0.01), `${name}${short ? ' short' : ''} week ${i + 1}: ${had} to ${x}`); } });
    // Anyone on plan passes the check the plan asks for.
    for (let n = 2; n <= LAST(type); n++) for (const q of sessionsIn(type, level, n, short)) {
      const need = /run (\d+) miles? or more in one go/.exec(q.steps.find((x) => x.name === 'Check first')?.text ?? '');
      if (need) assert.ok(Math.max(...all.slice(Math.max(0, n - 5), n - 1)) >= +need[1], `${name} week ${n} asks for ${need[1]}`);
    }
  }
});

test('recovery weeks, peak and taper have the right size', () => {
  for (const { type, name, all } of PLANS) {
    const { easy, peak, taper } = SHAPE[type], mins = all.map((w) => w.mins), top = Math.max(...mins);
    for (const n of easy) assert.ok(mins[n - 1] < mins[n - 2] * 0.88 && all[n - 1].phase === 'Recovery week', `${name} week ${n}`);
    // A hybrid race plan peaks in how hard it is, because the day after a rehearsal is short.
    const load = type === 'hyrox' ? all.map((w) => w.sessions.reduce((n, q) => n + (q.day === 'Race' ? 0 : q.hard), 0)) : mins, big = load.indexOf(Math.max(...load)) + 1;
    assert.ok(big > SHAPE[type].build && big <= peak, `${name} is biggest in week ${big}`);
    assert.ok(mins[taper - 1] < top * 0.65, `${name} last week before the race: ${mins[taper - 1]} of ${top}`);
    if (taper - peak === 2) assert.ok(mins[peak] < top * 0.8 && mins[peak] > mins[taper - 1], `${name} tapers in two steps`);
    assert.ok(all[taper - 1].sessions.some((q) => q.hard || /quick/.test(q.steps.map((x) => x.text).join())), `${name} stays quick in the taper`);
  }
  // Most of the running is easy.
  for (const { name, type, all } of PLANS.filter((p) => ['marathon', 'half', 'ultra'].includes(p.type))) {
    const runs = all.slice(0, LAST(type)).flatMap((w) => w.sessions).filter((q) => kindOf(q.title) === 'run');
    const hard = runs.reduce((n, q) => n + q.hard, 0) / runs.reduce((n, q) => n + q.mins, 0);
    assert.ok(hard <= 0.22, `${name}: ${Math.round(hard * 100)}% hard`);
  }
});

test('swim and bike sets add up', () => {
  const yards = (t: string) => [...t.replace(/,/g, '').matchAll(/(?:(\d+) × )?(\d+)(?= yards| easy| the same)/g)].reduce((n, [, a, b]) => n + (a ? +a : 1) * +b, 0);
  for (const { type, name, all } of PLANS.filter((p) => p.type === 'mid' || p.type === 'full')) for (const [i, week] of all.entries()) for (const q of week.sessions) {
    const at = `${name} week ${i + 1} ${q.title}`;
    if (kindOf(q.title) === 'swim') {
      const parts = q.steps.filter((x) => /^(Warm up|Drills|Main set|Cool down)$/.test(x.name)).map((x) => x.text);
      assert.equal(parts.reduce((n, t) => n + yards(t), 0), +/^[\d,]+/.exec(q.detail)![0].replace(/,/g, ''), `${at}: ${parts.join(' | ')}`);
      assert.ok(week.left === 1 || +/^[\d,]+/.exec(q.detail)![0].replace(',', '') <= (type === 'full' ? 4500 : 3300), at);
    }
    if (q.title === 'Bike intervals') {
      const [, reps, on, off] = /^(\d+) × (\d+) minutes.* for (\d+) minutes between/.exec(q.steps[1].text)!.map(Number);
      assert.ok(Math.abs(15 + reps * on + (reps - 1) * off + 10 - q.mins) <= 3, at);
    }
    // The race blocks fit inside the ride they are part of.
    const block = q.title === 'Long ride' && /^(?:(\d+) h)?(?: ?(\d+) min)?\. After the first hour, ride (\d) × (\d+)/.exec(q.steps.find((x) => x.name === 'Main set')?.text ?? '');
    if (block) assert.ok(60 + +block[3] * +block[4] + (+block[3] - 1) * 10 <= +(block[1] ?? 0) * 60 + +(block[2] ?? 0), `${at}: ${block[0]}`);
  }
});

test('what a plan expects of someone who joins late', () => {
  assert.equal(readyFor('marathon', 0, 'mi'), 'run 8 miles without stopping');
  assert.equal(readyFor('marathon', 0, 'mi', 9), 'run 14 miles without stopping', 'the longest of weeks 5 to 8');
  assert.equal(readyFor('marathon', 0, 'km', 9), 'run 23 km without stopping');
  assert.equal(readyFor('full', 0, 'mi', 8), 'swim 2,000 yards with short rests, ride for 2 h 30 min and run for 1 h 5 min');
  for (const { type, level, name } of PLANS) for (let n = 1; n <= LAST(type); n++) assert.doesNotMatch(readyFor(type, level, 'mi', n), /NaN|undefined|Infinity/, name);
});
test('races of 50 miles or less get shorter long runs', () => {
  const kinds = RACES.filter((r) => r.type === 'ultra').map((r) => [r.dist, isShort(r)] as const);
  assert.ok(kinds.some(([, x]) => x) && kinds.filter(([, x]) => x).every(([d]) => /^(About )?5\d/.test(d) && !/100/.test(d)), JSON.stringify(kinds));
  const at = (short: boolean) => sessionsIn('ultra', 0, 17, short).find((q) => q.title === 'Long trail run')!.miles;
  assert.deepEqual([at(false), at(true)], [24, 20]);
});

test('plans read right in km', () => {
  assert.equal(inUnits('15 miles, 4 near the end at race pace', 'km'), '24 km, 6.5 near the end at race pace');
  assert.equal(inUnits('7 miles, 2 × 2 at tempo pace', 'km'), '11 km, 2 × 3 at tempo pace');
  assert.equal(inUnits('1 mile easy.', 'km'), '1.5 km easy.'); assert.equal(inUnits('3,200 yards: 12 × 200', 'km'), '3,200 meters: 12 × 200');
  assert.equal(inUnits('15 miles', 'mi'), '15 miles');
  for (const { name, all } of PLANS) for (const w of all) for (const q of w.sessions) for (const t of [q.detail, ...q.steps.map((x) => x.text)]) assert.doesNotMatch(inUnits(t, 'km'), /\bmiles?\b|\byards?\b/, `${name}: ${t}`);
});

test('the public plans cover every race and level, with safe links', () => {
  for (const type of Object.keys(TYPES) as RaceType[]) {
    assert.ok(plansFor(type, null).length >= 7, type);
    for (const level of [0, 1, 2] as const) assert.ok(plansFor(type, level).length >= 2, `${type} ${level}`);
    assert.ok(BUILT_ON[type].length >= 5 && new Set(BUILT_ON[type]).size === BUILT_ON[type].length, type);
  }
  for (const { url } of [...LIBRARY, ...Object.values(SOURCES)]) { assert.equal(new URL(url).protocol, 'https:', url); assert.doesNotMatch(url, /\s/); }
  for (const type of Object.keys(TYPES) as RaceType[]) { const urls = plansFor(type, null).map((p) => p.url); assert.equal(new Set(urls).size, urls.length, `${type} has a link twice`); }
  assert.ok(LIBRARY.every((p) => p.note.endsWith('.') && p.levels.length && p.weeks));
  // Every source is used somewhere
  const used = new Set([...Object.values(BUILT_ON).flat(), ...MOVING, ...COMING_BACK, ...Object.values(GUIDES).flatMap((g) => g.links)]);
  assert.deepEqual(Object.keys(SOURCES).filter((k) => !used.has(k as keyof typeof SOURCES)), []);
});

test('the sessions to keep in a busy week', () => {
  const week = PLANS.find((p) => p.name === 'marathon 1')!.all[5];
  assert.deepEqual(keySessions(week), ['Tempo run', 'Long run']);
  for (const { name, all } of PLANS) for (const w of all.slice(0, -1)) { const k = keySessions(w); assert.ok(k.length >= 1 && k.length < w.sessions.length, `${name} week ${w.number}: ${k}`); }
  assert.deepEqual(keySessions(PLANS[0].all.at(-1)!), []);
});
test('race facts are sensible and follow miles or km', () => {
  const outside = RACES.filter((r) => r.type !== 'hyrox'), by = (id: string) => RACES.find((r) => r.id === id)!;
  // Many places outside the US and Europe have no NOAA station close by, so those races show no weather.
  assert.ok(outside.filter((r) => CONDITIONS[r.id]).length > outside.length * 0.85);
  for (const [id, [low, high, wet, feet]] of Object.entries(CONDITIONS)) {
    assert.ok(by(id) && low > 0 && low < high && high < 122 && high - low < 45, `${id} ${low} ${high}`);
    assert.ok(wet >= 0 && wet <= 75 && feet >= 0 && feet < 12000, id);
  }
  assert.deepEqual(RACES.filter((r) => (r.type === 'marathon' || r.type === 'half') && !COURSES[r.id]).map((r) => r.id), []);
  assert.deepEqual(Object.keys(COURSES).filter((id) => !by(id)), []);
  const say = (id: string, u: 'mi' | 'km') => raceFacts(by(id), u).map((f) => f.value).join(', ');
  assert.match(say('ha-den', 'mi'), /^4\d° to 7\d°F, \d+%, 5,\d00 ft, Rolling$/); assert.match(say('ha-den', 'km'), /°C, \d+%, 1,6\d0 m, Rolling$/);
  assert.match(say('hx-phx', 'mi'), /Indoors/); assert.deepEqual(raceFacts({ ...by('ma-chi'), id: 'added-1' }, 'mi'), []);
  assert.deepEqual(raceFacts({ ...by('hx-phx'), id: 'added-2' }, 'mi'), []);
});
test('home cities can be found by name, state and country', () => {
  assert.ok(CITY_NAMES.length > 1000 && CITY_NAMES.every((n) => n.length <= 40 && Math.abs(CITIES[n][0]) < 80 && Math.abs(CITIES[n][1]) <= 180));
  assert.deepEqual(findCities('portland', 2), ['Portland', 'Portland, ME']); assert.deepEqual(findCities('austin tx'), ['Austin']);
  assert.equal(findCities('sao paulo')[0], 'São Paulo, Brazil'); assert.ok(findCities('colorado').includes('Denver'));
  assert.equal(findCities('').length, 8); assert.deepEqual(findCities('zzz'), []);
  for (const n of Object.keys(BARE)) assert.ok(CITIES[n], n);
});
test('every race has a tip and every gear slot is usable', () => {
  assert.deepEqual(RACES.filter((r) => !TIPS[r.id]).map((r) => r.id), []);
  assert.equal(Object.keys(TIPS).length, RACES.length);
  for (const [type, items] of Object.entries(GEAR)) {
    assert.equal(new Set(items.map((g) => g.slot)).size, items.length, type);
    for (const g of items) {
      assert.match(g.slot, /^[a-z-]{1,20}$/, 'the server only takes slots like this');
      assert.ok(g.look.length > 10 && g.name);
      assert.ok(g.picks.every((p) => p.length <= 40), 'the server only takes 40 letters');
    }
  }
});

test('friends come first, count in the week, and show who did a session', () => {
  const r = RACES.find((x) => x.id === 'hx-phx')!;
  assert.deepEqual(crewOf(me, r.id).slice(1, 4).map((m) => m.person.friend), [true, true, true]);
  assert.equal(friendsOf(me).length, 5);
  // Theo is on the longer plan, so his third session is Stations there and here
  assert.deepEqual(alsoDid(me, r, { day: 'Fri', title: 'Stations' }, NOW).map((p) => p.id).sort(), ['maya', 'sofia', 'theo']);
  assert.deepEqual(alsoDid(me, r, { day: 'Sun', title: 'Easy run' }, NOW).map((p) => p.id), [], 'a session counts by what it is, not its number');
  const maya = friendsOf(me).find((p) => p.id === 'maya')!;
  assert.equal(weekOf(me, maya, NOW)[0], 3); assert.equal(extrasThisWeek(me, maya, NOW), 3, 'the other plan counts as extra');
  assert.equal(weekOf(EMPTY, { ...maya, id: ME, races: [] }, NOW)[1], 0);
  assert.ok(upcoming(me, 'friends', NOW).every((x) => friendsOf(me).some((p) => p.races.some((y) => y.race === x.id))));
  const pins = pinsFor(me, 'friends', {});
  assert.ok(pins.filter((p) => p.kind === 'people' && !p.faded).length <= 6, 'only friends and me on the friends map');
});

test('the feed reads well', () => {
  const lines = me.feed.map((f) => describe(me, f)!);
  assert.ok(lines.every(Boolean));
  assert.match(lines[0].title, /^Theo did [A-Z].* for 45 min$/);
  assert.match(lines[2].title, /^Maya committed to .*Half/);
  assert.equal(lines[4].title, 'Sofia uses Saucony Endorphin Pro 5');
  assert.equal(describe(me, { who: ME, item: 'gear|hyrox|shoes|A | B', at: new Date().toISOString(), fives: [], comments: [] })!.title, 'You use A | B');
  assert.equal(describe(me, { who: 'theo', item: 'race|gone|1', at: new Date().toISOString(), fives: [], comments: [] }), null);
  assert.equal(fivesLine(me, { ...me.feed[0], fives: ['maya', ME] }), 'High five from Maya and you');
  assert.equal(listNames(['A', 'B', 'C', 'D']), 'A, B and 2 more');
  assert.equal(usedBy(me, 'hyrox', 'shoes')[0][0], 'Saucony Endorphin Pro 5');
  const phx = RACES.find((x) => x.id === 'hx-phx')!, text = planMessage(phx, 1, 'ABC234', 'mi');
  for (const part of ['Phoenix Hybrid Race', 'ABC234', ...planWeek(phx, 1).sessions.map((q) => q.title)]) assert.ok(text.includes(part), part);
});

test('ranks follow the standards, and times read back as typed', () => {
  for (const [type, by] of Object.entries(STANDARDS)) for (const cuts of Object.values(by!)) {
    assert.ok(cuts[0] > cuts[1] && cuts[1] > cuts[2], type);
    assert.ok(!tooFast(type as 'marathon', cuts[2]), 'an elite time is not a typing mistake');
  }
  for (const by of Object.values(STANDARDS)) by!.m.forEach((t, i) => assert.ok(t < by!.w[i]));
  assert.equal(toSecs(['3', '23', '0']), 12180); assert.equal(toSecs(['', '', '']), null); assert.ok(Number.isNaN(toSecs(['3', '75', '0'])));
  assert.equal(toSecs(['1', '', '']), 3600); assert.equal(clock(12180), '3:23:00'); assert.equal(clock(null), '');
  assert.equal(rankFor('marathon', 'm', 12180), 3); assert.equal(rankFor('marathon', 'm', 12181), 2); assert.equal(rankFor('marathon', 'w', 12181), 3);
  assert.equal(rankFor('marathon', '', 8000), 1); assert.equal(rankFor('marathon', 'm', null), 1); assert.equal(rankFor('ultra', 'm', 50000), 1);
  assert.equal(rankFor('hyrox', 'w', 4140), 4);
  assert.ok(tooFast('marathon', 3600)); assert.equal(article(4), 'an elite'); assert.equal(RANKS[3], 'Gold');
});

test('profiles take the best rank from any kind of race', () => {
  const who = (id: string) => me.people.find((p) => p.id === id)!.medals;
  assert.equal(profileRank([]), 0);
  assert.equal(profileRank(who('theo')), 3); assert.equal(profileRank(who('ben')), 4);
  assert.equal(typeRank('ultra', who('nina')), 2, 'three ultras make silver');
  assert.equal(best('marathon', who('ben')).name, 'New York City Marathon');
  // The demo's ranks are ones the app would give
  for (const p of me.people) for (const m of p.medals) assert.ok([rankFor(m.type, 'm', m.secs), rankFor(m.type, 'w', m.secs)].includes(m.rank), `${p.name} ${m.name}`);
  const line = describe(me, me.feed.find((f) => f.item.startsWith('medal'))!)!;
  assert.equal(line.title, 'Ben earned an elite medal at New York City Marathon'); assert.match(line.sub, /^2:42:22/);
});

test('gold waits for a check, and what people type is read safely', () => {
  assert.deepEqual([1, 2, 3, 4].map((r) => hangs(r as 1)), [1, 2, 2, 2]);
  const m = { id: 'x', type: 'marathon' as const, name: 'X', date: '2025-01-01', secs: 11000, rank: 2 as const, goal: 3 as const, shown: true, verified: false };
  assert.ok(canCheck(m)); assert.ok(!canCheck({ ...m, waiting: true })); assert.ok(!canCheck({ ...m, verified: true })); assert.ok(!canCheck({ ...m, goal: 2 }));
  const ultra = { ...m, type: 'ultra' as const, goal: 1 as const, rank: 1 as const };
  assert.ok(canCheck(ultra));
  const ten = Array.from({ length: 10 }, (_, i) => ({ ...ultra, id: String(i) }));
  assert.equal(typeRank('ultra', ten), 2, 'ten unchecked finishes stay silver');
  assert.equal(typeRank('ultra', ten.map((x) => ({ ...x, verified: true }))), 3);
  for (const good of ['https://results.hyrox.com/season-8/?content=detail&idp=1', 'http://timing.co.uk/r#22', ' https://a.com/x ']) assert.ok(isResultLink(good), good);
  for (const bad of ['hyrox.com/results', 'https://hyrox.com', 'https://hyrox.com/', 'javascript:alert(1)', 'https://a.com/x y', 'https://me@a.com/x']) assert.ok(!isResultLink(bad), bad);
  assert.equal(typeDate('0307'), '03/07'); assert.equal(typeDate('03/07/1990'), '03/07/1990'); assert.equal(typeDate('03/0'), '03/0'); assert.equal(typeDate('030719901'), '03/07/1990');
  assert.equal(readDate('03/07/1990'), '1990-03-07');
  for (const bad of ['02/30/1990', '13/01/1990', '03/07/90', '01/01/2999', '01/01/1800', '']) assert.equal(readDate(bad), '', bad);
});

test('only friends are on the map, and strangers cannot be looked up', () => {
  const tags = pinsFor(me, 'all', {}).filter((p) => p.kind === 'people');
  assert.equal(tags.reduce((n, p) => n + p.count, 0), 6, 'me and five friends');
  assert.ok(!tags.some((p) => /Kenji|Marcus/.test(p.title)));
  assert.ok(!allPeople(me).some((p) => p.id === 'kenji'), 'no race in common');
  const marcus = allPeople(me).find((p) => p.id === 'marcus')!;
  assert.deepEqual(marcus.races.map((r) => r.race), ['hx-phx'], 'a crewmate only shows the race we share');
  assert.equal(linesFor(me, 'all', { person: 'marcus' }).length, 0);
  assert.equal(headcount(me, 'hx-phx'), 6); assert.equal(headcount(me, 'ma-tyo'), 1, 'strangers still count');
  assert.equal(committed(me, 'ma-tyo').length, 0);
  const kenji = { ...me, people: me.people.map((p) => (p.id === 'kenji' ? { ...p, friend: true } : p)) };
  assert.ok(pinsFor(kenji, 'all', {}).some((p) => p.title === 'Kenji'), 'adding Kenji puts Kenji on the map');
  const crew = committed(me, 'hx-phx').filter((m) => m.person.id !== ME);
  assert.equal(nameList(crew, 40), 'Maya, Theo and 38 more'); assert.equal(nameList([], 1), '1 person'); assert.equal(nameList([], 0), ''); assert.equal(nameList(crew.slice(0, 2)), 'Maya, Theo');
});

test('plan weeks follow the calendar, whatever day the race is on', () => {
  for (const start of ['2027-04-19', '2027-04-20', '2027-04-21', '2027-04-22', '2027-04-23', '2027-04-24', '2027-04-25']) {
    const r = race({ type: 'marathon', start });
    const all = wholePlan(r, 1);
    assert.equal(all.length, 16);
    assert.deepEqual(all.map((w) => w.week.number), Array.from({ length: 16 }, (_, i) => i + 1), start);
    for (const { monday: at, week } of all) {
      const [y, m, d] = at.split('-').map(Number);
      for (let i = 0; i < 7; i++) assert.equal(planWeek(r, 1, new Date(y, m - 1, d + i)).number, week.number, `${start}: week of ${at} changes on day ${i}`);
      for (const q of week.sessions) assert.ok(sessionDate(r, at, q) >= at && sessionDate(r, at, q) <= start);
    }
    assert.equal(all.at(-1)!.week.phase, 'Race week');
    assert.equal(sessionDate(r, all.at(-1)!.monday, all.at(-1)!.week.sessions[2]), start);
    assert.ok(all.at(-1)!.monday <= start && planWeek(r, 1, new Date(2027, 3, Number(start.slice(8)))).phase === 'Race week');
  }
});

test('every session in every plan has a guide', () => {
  const seen = new Set(PLANS.flatMap((p) => p.all.flatMap((w) => w.sessions.map((q) => q.title))));
  for (const title of seen) { const g = GUIDES[title]; assert.ok(g && g.tips.length > 1 && g.why && g.effort && g.links.length, title); }
  assert.deepEqual(Object.keys(GUIDES).filter((t) => !seen.has(t)), []);
});

test('week goals, streaks and weeks off', () => {
  const r = RACES.find((x) => x.id === 'hx-phx')!;
  const goal = (g: number | null, done: State['done'], rests: string[] = []): State => ({ ...me, mine: { 'hx-phx': { ...me.mine['hx-phx'], goal: g } }, done, rests });
  const k = (w: string) => `hx-phx|${w}`;
  const three = [0, 1, 2];
  let s = goal(3, { [k('2026-11-30')]: three, [k('2026-12-07')]: three, [k('2026-12-14')]: three, [k('2026-12-21')]: [0] });
  assert.deepEqual(progress(s, self(s), r, NOW), [1, 3]);
  assert.deepEqual(lastWeeks(s, self(s), r, NOW).map((w) => w.done), [3, 3, 3, 1], 'starts with the first week of training');
  assert.equal(streak(lastWeeks(s, self(s), r, NOW)), 3, 'this week can still be saved');
  assert.equal(hitGoal(s, self(s), NOW), false);
  s = { ...s, done: { ...s.done, [k('2026-12-21')]: three } };
  assert.equal(streak(lastWeeks(s, self(s), r, NOW)), 4); assert.equal(hitGoal(s, self(s), NOW), true);
  const { [k('2026-12-14')]: _, ...gap } = s.done;
  assert.equal(streak(lastWeeks({ ...s, done: gap }, self({ ...s, done: gap }), r, NOW)), 1, 'a missed week ends it');
  const off = goal(3, gap, ['2026-12-14']);
  assert.equal(streak(lastWeeks(off, self(off), r, NOW)), 3, 'a week off does not');
  assert.equal(progress(goal(7, {}), self(goal(7, {})), r, NOW)[1], 4, 'a goal cannot be more than the plan');
  for (const p of friendsOf(me)) for (const x of p.races) { const at = RACES.find((q) => q.id === x.race)!; assert.ok(lastWeeks(me, p, at).length === 8, p.id); }
});

test('nudges go to friends who are behind, once a day', () => {
  const [maya, theo] = ['maya', 'theo'].map((id) => friendsOf(DEMO).find((p) => p.id === id)!), r = mainRace(DEMO, maya)!;
  const me: State = { ...DEMO, onboarded: true, name: 'Alex', mine: { [r.id]: { stage: 1, level: 0, goal: null, bib: '' } } };
  assert.equal(nudgeState(me, maya, r), 'ready'); assert.equal(nudgeRace(me, maya)?.id, r.id);
  assert.equal(nudgeState(me, { ...maya, nudges: false }, r), 'no');
  assert.equal(nudgeState(me, { ...maya, rests: [monday()] }, r), 'resting');
  assert.equal(nudgeState(me, allPeople(me).find((p) => p.id === 'marcus')!, r), 'no', 'crewmates cannot be nudged');
  assert.equal(nudgeState(me, { ...maya, done: { [r.id]: [0, 1, 2, 3, 4, 5] } }, r), 'no', 'the goal is done');
  const sent = (hours: number) => ({ ...me, nudged: [{ to: 'maya', race: r.id, at: new Date(Date.now() - hours * 36e5).toISOString(), did: `${monday()}|2` }] });
  assert.equal(nudgeState(sent(2), maya, r), 'sent'); assert.equal(nudgeState(sent(21), maya, r), 'ready');
  assert.equal(nudgeWorked(sent(2), sent(2).nudged[0]), `Maya did ${planWeek(r, 0).sessions[2].title} after your nudge`);
  assert.deepEqual(myNudges(me).map((n) => n.from), [theo.id]); assert.deepEqual(myNudges(DEMO), [], 'not before I am on the race');
  assert.ok(NUDGES.length <= 10, 'the server takes 0 to 9');
});

test('reminders skip what is done, weeks off and goals already hit', () => {
  // Friday afternoon. The beginner plan has Mon, Wed, Fri and Sun.
  const on: State = { ...me, remind: 7 };
  assert.deepEqual(remindersFor(me, NOW), []);
  const list = remindersFor(on, NOW);
  assert.deepEqual(list.map((x) => x.at.getDay()), [0, 1, 3, 5, 0, 1, 3]);
  assert.ok(list.every((x) => x.at > NOW && x.at.getHours() === 7 && !/undefined|NaN/.test(x.title + x.body)));
  assert.equal(list[0].title, 'Easy run today');
  assert.equal(remindersFor({ ...on, remind: 18 }, NOW)[0].at.getDay(), 5, 'tonight still counts');
  assert.equal(remindersFor({ ...on, done: { [weekKey('hx-phx', NOW)]: [3] } }, NOW)[0].at.getDay(), 1, 'Sunday is done');
  assert.equal(remindersFor({ ...on, rests: ['2026-12-28'] }, NOW).length, 3);
  const three = { ...on, mine: { 'hx-phx': { ...on.mine['hx-phx'], goal: 3 } }, done: { [weekKey('hx-phx', NOW)]: [0, 1, 2] } };
  assert.equal(remindersFor(three, NOW)[0].at.getDay(), 1, 'goal hit, so Sunday is free');
  const phx = RACES.find((x) => x.id === 'hx-phx')!, [y, m, d] = phx.start.split('-').map(Number);
  const eve = remindersFor(on, new Date(y, m - 1, d - 1, 20));
  assert.deepEqual([eve[0].title, eve.length], ['Race day', 1]);
});

test('workouts: kinds, distances, pace and words', () => {
  const kinds = Object.fromEntries(Object.keys(GUIDES).map((t) => [t, kindOf(t)]));
  const of = (k: string) => Object.keys(kinds).filter((t) => kinds[t] === k).sort();
  assert.deepEqual(of('ride'), ['Bike intervals', 'Long ride', 'Ride then run']); assert.deepEqual(of('swim'), ['Swim', 'Swim and strength']); assert.deepEqual(of('race'), ['Race day']);
  assert.deepEqual(of('gym'), ['Carry circuit', 'Grip and pull', 'Race simulation', 'Stations', 'Strength']);
  for (const [t, kind, units] of [['26.2', 'run', 'mi'], ['5', 'run', 'mi'], ['42.2', 'run', 'km'], ['112', 'ride', 'mi'], ['1200', 'swim', 'mi'], ['1500', 'swim', 'km'], ['0.25', 'run', 'mi']] as const)
    assert.equal(typed(readDistance(t, kind, units), kind, units), t, `${t} comes back as typed`);
  assert.equal(readDistance('5,2', 'run', 'km'), 5200); assert.equal(readDistance('1,200', 'swim', 'km'), 1200); assert.equal(readDistance(' ', 'run', 'mi'), null);
  for (const bad of ['abc', '-3', '1.2.3', '.', '0', '9999']) assert.ok(Number.isNaN(readDistance(bad, 'run', 'mi')), bad);
  assert.equal(distance(8047, 'run', 'mi'), '5 miles'); assert.equal(distance(1609, 'run', 'mi'), '1 mile'); assert.equal(distance(10000, 'run', 'km'), '10 km'); assert.equal(distance(1097, 'swim', 'mi'), '1,200 yards');
  assert.deepEqual([60, 2650, 3600, 5000].map(span), ['1 min', '44 min', '1 h', '1 h 23 min']);
  const w = { meters: 8047, secs: 2640, feel: 2, note: null }, ride = { ...w, meters: 32187, secs: 3600 };
  assert.equal(pace(w, 'run', 'mi'), '8:48 a mile'); assert.equal(pace(w, 'run', 'km'), '5:28 a km'); assert.equal(pace(ride, 'ride', 'mi'), '20.0 mph'); assert.equal(pace(w, 'swim', 'mi'), '');
  assert.equal(brief(w, 'run', 'mi'), '5 miles · 44 min · 8:48 a mile · felt strong');
  assert.equal(headline('Maya', 'Easy run', w, 'mi'), 'Maya ran 5 miles in 44 min'); assert.equal(headline('You', 'Long ride', ride, 'mi'), 'You rode 20 miles in 1 h');
  assert.equal(headline('Maya', 'Strength', { ...w, meters: null }, 'mi'), 'Maya did Strength for 44 min'); assert.equal(headline('Maya', 'Run', { ...w, meters: null }, 'mi'), 'Maya ran for 44 min');
  assert.equal(headline('Maya', 'Swim and strength', { ...w, meters: 1097 }, 'mi'), 'Maya swam 1,200 yards'); assert.equal(headline('Maya', 'Run', { ...w, meters: null, secs: null }, 'mi'), null);
  assert.equal(totalsLine([{ title: 'Run', log: w }, { title: 'Long run', log: w }, { title: 'Long ride', log: ride }, { title: 'Swim', log: null }], 'mi'), '10 miles run · 20 miles ridden · 2 h 28 min');
  assert.ok(tooQuick('run', 8047, 600) && !tooQuick('run', 8047, 1500) && !tooQuick('run', 8047, null)); assert.ok(isEmpty({ meters: null, secs: null, feel: null, note: null }) && !isEmpty(w));
  assert.deepEqual(FEELS.map(([k]) => k), ['1', '2', '3', '4'], 'the server takes 1 to 4');
});

test('workouts show in the feed and in the log', () => {
  const act = DEMO.feed.find((f) => f.who === 'maya' && f.item.startsWith('done|'))!;
  const said = describe(me, act)!;
  assert.match(said.title, /^Maya ran 4 miles in 37 min$/); assert.match(said.sub, /^[A-Z].+ · felt strong · .+ Hybrid Race · /); assert.equal(said.note, 'First time every rep felt even.');
  assert.match(describe({ ...me, units: 'km' }, act)!.title, /6\.44 km/); assert.match(describe(me, { ...act, log: null })!.title, /checked off [A-Z]/);
  assert.match(describe(me, DEMO.feed.find((f) => f.who === 'theo' && f.item.startsWith('done|'))!)!.sub, /^Felt hard · .+ Hybrid Race/);
  for (const p of friendsOf(me)) for (const x of workouts(me, p)) { const k = kindOf(x.title); assert.ok(!tooQuick(k, x.log!.meters, x.log!.secs), p.id + x.title); assert.ok(!(k === 'gym' && x.log!.meters), `${p.id}: ${x.title} has no distance`); }
  const s: State = { ...me, done: { [weekKey('hx-phx')]: [0, 3], 'hx-phx|2026-12-07': [1] }, logs: { [`${weekKey('hx-phx')}|3`]: { meters: 6437, secs: 2160, feel: 1, note: null } } };
  assert.deepEqual(workouts(s, self(s)).map((x) => [x.title, !!x.log]), [['Easy run', true], ['Strength', false], ['Race-pace runs', false]]);
});

test('extra workouts: words, lists and totals', () => {
  for (const [k, title] of Object.entries(EXTRAS)) assert.equal(kindOf(title), k);
  const w = { meters: null, secs: 2400, feel: 2, note: null };
  assert.equal(headline('Maya', EXTRAS.gym, w, 'mi'), 'Maya did a gym session for 40 min');
  const ben = describe(me, DEMO.feed.find((f) => f.item.startsWith('extra|ben'))!)!;
  assert.equal(ben.title, 'Ben swam 2,000 yards in 35 min'); assert.match(ben.sub, /^Felt easy · /); assert.match(ben.note!, /pool/);
  assert.equal(describe(me, { who: 'ben', item: 'extra|x|run', at: new Date().toISOString(), fives: [], comments: [], log: null }), null);
  const now = new Date(2026, 11, 30), s: State = { ...me, done: { 'hx-phx|2026-12-28': [0, 1] }, logs: {}, extras: [
    { id: 'a', kind: 'run', day: '2026-12-29', log: { meters: 5000, secs: 1500, feel: null, note: null } }, { id: 'b', kind: 'gym', day: '2026-12-27', log: w } ] };
  assert.deepEqual(workouts(s, self(s)).map((x) => [x.title, x.week, x.day]), [['Race-pace runs', '2026-12-28', '2026-12-30'], ['Run', '2026-12-28', '2026-12-29'], ['Strength', '2026-12-28', '2026-12-28'], ['Gym session', '2026-12-21', '2026-12-27']]);
  assert.equal(extrasThisWeek(s, self(s), now), 1); assert.deepEqual(extrasThisWeek(s, self(s), new Date(2026, 11, 27)), 1);
});

test('challenges: scores, places and status', () => {
  const base: Challenge = { id: 'c', measure: 'sessions', starts: '2026-12-28', weeks: 1, done: false, state: 1, from: null, size: 3, asked: [], board: [{ id: 'theo', name: 'Theo K.', score: 3, won: false }, { id: ME, name: 'Alex', score: 0, won: false }, { id: 'x', name: 'Zed P.', score: 1, won: false }] };
  const w = (meters: number | null, secs: number | null) => ({ meters, secs, feel: null, note: null });
  const s: State = { ...me, mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } }, done: { 'hx-phx|2026-12-28': [0, 1], 'hx-phx|2027-01-04': [0], 'hx-phx|2026-12-21': [0] }, logs: { 'hx-phx|2026-12-28|0': w(null, 1800), 'hx-phx|2026-12-28|1': w(5000, 1500), 'hx-phx|2026-12-21|0': w(null, 999) },
    extras: [{ id: 'a', kind: 'run', day: '2027-01-03', log: w(3000, 900) }, { id: 'b', kind: 'ride', day: '2026-12-29', log: w(20000, 2400) }, { id: 'c', kind: 'run', day: '2027-01-04', log: w(9000, 3000) }, { id: 'd', kind: 'run', day: '2026-12-27', log: w(9000, 3000) }] };
  assert.equal(endOf(base), '2027-01-04');
  assert.deepEqual((['sessions', 'miles', 'time'] as const).map((measure) => myScore(s, { ...base, measure })), [4, 8000, 1800 + 1500 + 900 + 2400]);
  assert.deepEqual(standings(s, base).map((p) => [p.id, p.score, p.place]), [[ME, 4, 1], ['theo', 3, 2], ['x', 1, 3]]);
  const tied = { ...base, board: base.board.map((b) => ({ ...b, score: 4 })) };
  assert.deepEqual(standings(s, tied).map((p) => [p.id, p.place]), [[ME, 1], ['theo', 1], ['x', 1]]);
  assert.equal(standings(s, { ...base, done: true })[0].id, 'theo', 'final scores come from the server');
  const at = (d: number, m = 11, y = 2026) => new Date(y, m, d, 18);
  assert.deepEqual([at(23), at(27), at(28), at(30), at(3, 0, 2027), at(4, 0, 2027)].map((d) => status(base, d)), ['Starts Monday', 'Starts tomorrow', '7 days left', '5 days left', 'Last day', 'Adding up the last workouts']);
  const won = (...ids: string[]) => ({ ...base, done: true, board: base.board.map((b) => ({ ...b, won: ids.includes(b.id) })) });
  assert.deepEqual([won('theo'), won(ME), won('theo', ME), won()].map((c) => status(c)), ['Theo won', 'You won', 'You and Theo tied for first', 'Finished']);
  assert.ok(!isOver(base, at(3, 0, 2027)) && isOver(base, at(4, 0, 2027)));
  assert.equal(nextMonday(at(27)), '2026-12-28'); assert.equal(nextMonday(at(28)), '2027-01-04');
  assert.deepEqual([scoreText('sessions', 1, 'mi'), scoreText('sessions', 0, 'mi'), scoreText('miles', 8047, 'mi'), scoreText('miles', 0, 'km'), scoreText('time', 0, 'mi'), scoreText('time', 5400, 'mi')], ['1 workout', '0 workouts', '5 miles', '0 km', '0 min', '1 h 30 min']);
  assert.equal(MEASURES.miles.name('km'), 'Most km run');
  assert.equal(myChallenges(me).length, 1); assert.deepEqual(invites(me).map((c) => c.from), ['nina']);
  assert.equal(describe(me, { who: 'theo', item: 'win|id|miles|32187', at: new Date().toISOString(), fives: [], comments: [] })!.sub, 'Most miles run · 20 miles · just now');
});

test('race week: who is racing, when, and what is left to pack', () => {
  const phx = RACES.find((r) => r.id === 'hx-phx')!, [y, m, d] = phx.start.split('-').map(Number), at = (n: number, h = 9) => new Date(y, m - 1, d + n, h);
  assert.deepEqual([-7, -6, -1, 0].map((n) => inRaceWeek(phx, at(n))), [false, true, true, true]);
  const one = race({ start: '2027-01-10' }), day = (n: number) => new Date(2027, 0, n, 20); assert.ok(inRaceWeek(one, day(10)) && !inRaceWeek(one, day(11)));
  assert.deepEqual([day(10), day(9), day(7)].map((n) => raceWhen(one, n)), ['today', 'tomorrow', 'on Sunday']); assert.equal(raceWhen(race({ start: '2027-01-10', end: '2027-01-12' }), day(11)), 'right now');
  assert.deepEqual(friendsRacing(me, at(-2)).map((x) => [x.person.id, x.race.id]), [['maya', 'hx-phx'], ['theo', 'hx-phx'], ['sofia', 'hx-phx'], ['maya', 'ha-zio']].filter(([, r]) => inRaceWeek(RACES.find((q) => q.id === r)!, at(-2)))); assert.deepEqual(friendsRacing(me, at(-30)), []);
  assert.deepEqual(myRaceWeek(me, at(-3)).map((r) => r.id), ['hx-phx']); assert.deepEqual(myRaceWeek(me, at(-9)), []);
  const over = phx.end ? Math.round((+new Date(...(phx.end.split('-').map(Number).map((v, i) => (i === 1 ? v - 1 : v)) as [number, number, number])) - +at(0, 0)) / 864e5) : 0;
  assert.deepEqual([over, over + 1, 21, 22].map((n) => justRaced(me, at(n)).length), [0, 1, 1, 0]);
  const stage = (n: 0 | 3): State => ({ ...me, mine: { 'hx-phx': { ...me.mine['hx-phx'], stage: n } } }); assert.deepEqual([justRaced(stage(3), at(over + 2)).length, justRaced(stage(0), at(over + 2)).length, myRaceWeek(stage(0), at(-1)).length], [0, 0, 0]);
  const [zero, all] = packed(me, phx); assert.equal(zero, 0); const first = GEAR.hyrox[0].name; const s: State = { ...me, remind: 7, gear: { [`hx-phx|${first}`]: true } }; assert.deepEqual(packed(s, phx), [1, all]);
  const eve = remindersFor(s, at(-1, 12)); assert.deepEqual(eve.map((r) => [r.title, r.at.getHours()]), [['Race day tomorrow', 18], ['Race day', 7]]); assert.match(eve[0].body, new RegExp(`${all - 1} things left`));
  assert.match(remindersFor({ ...s, gear: Object.fromEntries(GEAR.hyrox.map((g) => [`hx-phx|${g.name}`, true])) }, at(-1, 12))[0].body, /Everything is packed/);
});

test('comments: what is new to me, and what I have seen', () => {
  const act = (o: Partial<Act> = {}): Act => ({ who: ME, item: 'race|hx-phx|1', at: '2026-12-25T10:00:00Z', fives: [], comments: [], ...o });
  const say = (who: string, h: number, text = 'Nice') => ({ id: `${who}${h}`, who, text, at: `2026-12-25T${h}:00:00.5+00:00` });
  const s: State = { ...me, people: DEMO.people };
  assert.equal(newComment(s, act()), null);
  assert.equal(newComment(s, act({ comments: [say('maya', 11)] }))?.who, 'maya');
  assert.equal(newComment(s, act({ comments: [say('maya', 11), say(ME, 12)] })), null, 'I have answered');
  assert.equal(newComment(s, act({ comments: [say('maya', 11), say(ME, 12), say('theo', 13)] }))?.who, 'theo');
  assert.equal(newComment(s, act({ who: 'maya', comments: [say('theo', 11)] })), null, 'not my conversation');
  assert.equal(newComment(s, act({ who: 'maya', comments: [say(ME, 11), say('maya', 12)] }))?.who, 'maya', 'they wrote back');
  assert.equal(newComment(s, act({ comments: [say('stranger', 11)] })), null, 'someone I cannot see');
  const seen = { ...s, read: { [`${ME} race|hx-phx|1`]: say('maya', 11).at } };
  assert.equal(newComment(seen, act({ comments: [say('maya', 11)] })), null); assert.ok(newComment(seen, act({ comments: [say('maya', 11), say('theo', 12)] })));
  assert.equal(newComments({ ...s, feed: [act({ comments: [say('maya', 11)] }), act({ who: 'maya' })] }).length, 1);
  assert.equal(DEMO.feed.reduce((n, f) => n + f.comments.length, 0), 3, 'the demo has some');
});

test('meetups: words, order and reminders', () => {
  const m = (o: Partial<Meet> = {}): Meet => ({ id: 'x', kind: 'run', day: '2026-12-27', time: '08:05', place: 'Lake loop', note: null, host: 'maya', state: 1, size: 2, going: [{ id: 'maya', name: 'Maya R.' }, { id: ME, name: 'Alex' }], asked: [], ...o });
  assert.deepEqual(['00:00', '08:05', '12:30', '23:59'].map(hour), ['12:00 am', '8:05 am', '12:30 pm', '11:59 pm']);
  assert.deepEqual(['2026-12-25', '2026-12-26', '2026-12-27'].map((day) => when(m({ day }), NOW)), ['Today at 8:05 am', 'Tomorrow at 8:05 am', 'Sun, Dec 27 at 8:05 am']);
  assert.equal(goingLine(m()), 'Maya and you are going'); assert.equal(goingLine(m({ size: 4 })), 'Maya, 2 more and you are going');
  assert.equal(goingLine(m({ host: ME, size: 1, going: [{ id: ME, name: 'Alex' }] })), 'Just you so far'); assert.equal(goingLine(m({ size: 1, going: [{ id: 'maya', name: 'Maya R.' }] })), 'Maya is going');
  assert.equal(meetWaiting(me, m({ asked: ['theo', 'maya'] })), 'Waiting for Maya and Theo'); assert.equal(meetWaiting(me, m()), '');
  const s: State = { ...me, mine: {}, meets: [m({ id: 'old', day: '2026-12-24' }), m({ id: 'today', day: '2026-12-25', time: '16:00' }), m(), m({ id: 'ask', state: 0 })] };
  assert.deepEqual(myMeets(s, NOW).map((x) => x.id), ['today', 'x']); assert.deepEqual(meetAsks(s, NOW).map((x) => x.id), ['ask']); assert.deepEqual(meetAsks({ ...s, people: [] }, NOW), []);
  assert.deepEqual(remindersFor({ ...s, remind: 7 }, NOW).map((r) => [r.title, r.at.getDate(), r.at.getHours(), r.at.getMinutes(), r.body]), [['Run at 8:05 am', 27, 7, 5, 'Lake loop']], 'an hour before, and not when that has passed'); assert.deepEqual(remindersFor(s, NOW), []);
  const day = DEMO.meets[0].day.split('-').map(Number); assert.equal(new Date(day[0], day[1] - 1, day[2]).getDay(), 6);
});

test('distance from home', () => {
  const ny = CITIES['New York'], la = CITIES['Los Angeles'];
  // About 2,450 miles as the crow flies
  assert.ok(Math.abs(kmBetween(ny, la) / 1.609344 - 2450) < 25);
  assert.equal(kmBetween(ny, ny), 0);
  const denver = RACES.find((r) => r.id === 'ha-den')!;
  assert.equal(fromHome('Denver', denver, 'mi'), 'Close to Denver');
  assert.match(fromHome('New York', denver, 'mi'), /^About 1,[56]00 miles from New York$/);
  assert.match(fromHome('New York', denver, 'km'), /^About 2,[56]00 km from New York$/);
  assert.equal(fromHome('Atlantis', denver, 'mi'), '');
  for (const units of ['mi', 'km'] as const) {
    const groups = byDistance(RACES, 'Denver', units), all = groups.flatMap((g) => g.races);
    assert.equal(all.length, RACES.length, 'every race is in one group');
    assert.ok(all.every((x, i) => !i || x.km >= all[i - 1].km), 'nearest first');
  }
  // Every city someone can pick has a place
  assert.ok(CITY_NAMES.every((n) => kmFrom(n, denver) !== null));
});

const medal = (type: RaceType, secs: number, date = '2026-10-04'): Medal => ({ id: `${type}${secs}`, type, name: 'Some race', date, secs, rank: 1, shown: true, verified: false });
const at = (h: number, m: number, sec = 0) => h * 3600 + m * 60 + sec;
const on = new Date(2027, 0, 5);
test('goal times and what races so far point to', () => {
  // The usual formula would say 4:10 after a 2:00 half, which is too fast for most people.
  assert.equal(predict('marathon', [medal('half', at(2, 0))], on)!.secs, at(4, 20, 24));
  assert.equal(predict('marathon', [medal('half', at(1, 30)), medal('marathon', at(4, 0))], on)!.secs, at(4, 0), 'a marathon says more about a marathon');
  assert.ok(Math.abs(predict('half', [medal('marathon', at(4, 0))], on)!.secs - at(1, 55)) < 60);
  assert.equal(predict('marathon', [medal('half', at(2, 0), '2024-01-01')], on), null, 'too long ago');
  assert.equal(predict('hyrox', [medal('half', at(2, 0))], on), null);
  assert.equal(aimLine('marathon', at(4, 0), 'mi'), '9:09 a mile');
  assert.equal(aimLine('marathon', at(4, 0), 'km'), '5:41 a km');
  assert.equal(aimLine('half', at(2, 0), 'mi'), '9:09 a mile');
  assert.equal(aimLine('hyrox', at(1, 30), 'mi'), '5:51 for each 1 km run');
  assert.ok(aimProblem('marathon', at(1, 30)) && aimProblem('marathon', at(9, 0)) && !aimProblem('marathon', at(4, 0)) && !aimProblem('full', at(16, 59)));
});

test('paces for each session', () => {
  const find = (id: string) => RACES.find((r) => r.id === id)!;
  const chi = find('ma-chi'), run = (title: string, aim: number | null, medals: Medal[] = [], detail = '') => sessionPace(chi, title, detail, aim, medals, 'mi', on);
  assert.equal(run('Marathon-pace run', at(4, 0)), '9:09 a mile');
  assert.equal(run('Easy run', at(4, 0)), '10:30 to 11:50 a mile');
  assert.equal(run('Speed repeats', at(4, 0), [], '4 × 800 m with 2 minutes of jogging'), 'Each 800 m in 3:56 to 4:01');
  assert.equal(run('Speed repeats', at(4, 0), [], '5 × 1600 m with 3 min of jogging'), 'Each 1600 m in 8:12 to 8:23', 'longer repeats are a little slower');
  assert.equal(run('Strength', at(4, 0)), '');
  const part = (effort: Parameters<typeof stepPace>[3], detail = '') => stepPace(chi, 'Long run', detail, effort, at(4, 0), [], 'mi', on);
  assert.deepEqual([part('easy'), part('race'), part('lift'), part(undefined)], ['10:30 to 11:50 a mile', '9:09 a mile', '', '']);
  assert.equal(run('Easy run', null), '', 'nothing to go on');
  // A big goal changes race pace, not what someone can hold on easy days.
  const slow = [medal('marathon', at(4, 30))];
  assert.equal(run('Marathon-pace run', at(3, 30), slow), '8:00 a mile');
  assert.equal(run('Easy run', at(3, 30), slow), run('Easy run', null, slow));
  // A modest goal keeps the easy days modest too.
  assert.equal(run('Easy run', at(5, 0), slow), run('Easy run', at(5, 0)));
  // Faster sessions are faster, in every plan that has them
  const secs = (t: string) => { const [, m, s] = /(\d+):(\d\d)/.exec(t)!; return +m * 60 + +s; };
  assert.ok(secs(run('Tempo run', at(4, 0))) < secs(run('Marathon-pace run', at(4, 0))));
  assert.ok(secs(run('Marathon-pace run', at(4, 0))) < secs(run('Steady run', at(4, 0))));
  assert.ok(secs(run('Steady run', at(4, 0))) < secs(run('Easy run', at(4, 0))));
  // Every running session of a road plan gets a pace, and nothing ever comes out broken.
  for (const race of RACES) for (const level of [0, 1, 2] as const) for (const { week } of wholePlan(race, level)) for (const q of week.sessions) {
    const aim = { hyrox: at(1, 30), marathon: at(4, 0), half: at(2, 0), mid: at(6, 0), full: at(13, 0) }[race.type as 'half'] ?? null;
    const line = sessionPace(race, q.title, q.detail, aim, [], 'mi', on);
    assert.ok(!/NaN|undefined|Infinity|:6\d/.test(line), line);
    if ((race.type === 'marathon' || race.type === 'half') && kindOf(q.title) === 'run' && q.title !== 'Hill repeats') assert.ok(line, `${race.type} ${q.title}`);
    for (const x of q.steps) assert.doesNotMatch(stepPace(race, q.title, q.detail, x.effort, aim, [], 'mi', on), /NaN|undefined|Infinity|:6\d/);
  }
});

test('race-day plan adds up', () => {
  const secs = (t: string) => t.split(':').reduce((n, x) => n * 60 + +x, 0);
  for (const [id, aim] of [['ma-chi', at(4, 0)], ['ha-den', at(2, 0)], ['tr-kon', at(12, 0)], ['tr-ni7', at(6, 0)], ['hx-osa', at(1, 30)]] as const) for (const units of ['mi', 'km'] as const) {
    const race = RACES.find((r) => r.id === id)!, plan = racePlan(race, aim, units), times = plan.map((p) => secs(p.time));
    if (race.type === 'marathon' || race.type === 'half') {
      assert.equal(times.at(-1), aim);
      assert.ok(times.every((x, i) => !i || x > times[i - 1]), 'in order');
    } else assert.ok(Math.abs(times.reduce((a, b) => a + b, 0) - aim) <= 2, `${id} parts make the whole`);
  }
  assert.equal(racePlan(RACES.find((r) => r.id === 'ma-chi')!, at(4, 0), 'mi').find((p) => p.at === 'Halfway')!.time, '2:00:00');
  assert.equal(racePlan(RACES.find((r) => r.id === 'ma-chi')!, at(4, 0), 'mi')[0].time, '45:46');
  assert.ok(paceNotes(RACES.find((r) => r.id === 'ma-bos')!, 'mi').some((n) => n.includes('hilly')));
});

test('a goal time stays private and comes back', () => {
  const s: State = { ...EMPTY, mine: { a: { stage: 1, level: 0, goal: null, bib: '', aim: 14400 }, b: { stage: 1, level: 0, goal: null, bib: '77' }, c: { stage: 1, level: 0, goal: null, bib: '' } } };
  assert.deepEqual(privatePart(s).entries, { a: { aim: 14400 }, b: { bib: '77' } });
  assert.ok(!JSON.stringify(self(s)).includes('14400'), 'not in what others could be shown');
});

const sharer = (): State => ({
  ...EMPTY, onboarded: true, name: 'Alex', home: 'Denver', code: 'ABC234',
  mine: { 'ma-chi': { stage: 1, level: 0, goal: null, bib: '4821', aim: 13500 }, 'ul-lea': { stage: 0, level: 0, goal: null, bib: '' } },
  people: [{ ...self(EMPTY), id: 'f', name: 'Maya R.', friend: true, races: [{ race: 'ma-chi', stage: 2, level: 0, goal: null }] }],
});

test('a race picture says what I did, and nothing private', () => {
  const race = RACES.find((r) => r.id === 'ma-chi')!, now = new Date(2027, 0, 4), s = sharer();
  const w = raceWords(s, race, '', now);
  assert.equal(w.big, 'I’m in');
  assert.equal(w.message, 'I’m in for Chicago Marathon on October 10. Who’s coming with me?');
  const all = JSON.stringify(w);
  for (const secret of ['Maya', '4821', '3:45', '13500', 'ABC234']) assert.ok(!all.includes(secret), secret);
  assert.ok(raceWords(s, race, s.code, now).message.endsWith('My Race Crew friend code is ABC234.'));
  assert.equal(raceWords({ ...s, mine: { 'ma-chi': { ...s.mine['ma-chi'], stage: 2 } } }, race, '', now).big, 'I’m registered');
  assert.ok(canShareRace(s, race));
  assert.ok(!canShareRace(s, RACES.find((r) => r.id === 'ul-lea')!), 'only interested');
});

test('a medal picture can leave the time out, and never shows a gold that is not checked', () => {
  const s = sharer(), m = { id: 'a', type: 'marathon' as const, name: 'Austin Marathon', date: '2026-02-15', secs: 10800, rank: 2 as const, goal: 3 as const, shown: true, verified: false };
  s.medals = [m, { ...m, id: 'b', secs: 12000, name: 'Old one' }];
  const w = medalWords(s, m, true);
  assert.deepEqual([w.big, w.rank, w.lines.at(-1)], ['3:00:00', 2, 'Personal best']);
  assert.equal(medalWords(s, s.medals[1], true).lines.length, 1);
  const quiet = JSON.stringify(medalWords(s, m, false));
  assert.ok(!quiet.includes('3:00') && !quiet.includes('Personal best') && quiet.includes('Finisher'));
});

test('a week picture counts plan sessions and extra workouts', () => {
  const now = new Date(2027, 6, 7), s = sharer();
  assert.equal(weekWords(s, '', now), null);
  s.done = { [`ma-chi|${monday(now)}`]: [0, 1] };
  s.extras = [{ id: 'x', day: '2027-07-06', kind: 'run', log: { meters: 8047, secs: 2700, feel: 2, note: 'secret spot' } }];
  const w = weekWords(s, '', now)!;
  assert.equal(w.big, '3');
  assert.ok(w.lines.includes('Training for Chicago Marathon') && w.lines.some((l) => l.includes('5 miles')), w.lines.join('|'));
  assert.ok(!JSON.stringify(w).includes('secret spot'));
  assert.ok(!w.lines.some((l) => l.includes('goal hit')), 'two of the plan is not the goal');
  s.mine['ma-chi'].goal = 2;
  s.mine['ma-nyc'] = { stage: 1, level: 0, goal: null, bib: '' };
  assert.ok(weekWords(s, '', now)!.lines.includes('Week goal hit'), 'the goal of the race it names, not of every race');
});

test('the hint in a search field always fits, down to the smallest phone with the largest text', () => {
  const at = (text: string, width: number, scale: number) => hint(text, Math.min(width, 640) - 96, 16 * Math.min(1.5, scale));
  const races = 'Find a race, city, state or month';
  assert.equal(at(races, 390, 1), races);
  assert.equal(at(races, 320, 1), 'Race, city, state or month');
  assert.equal(at(races, 320, 3), 'Search');
  assert.equal(at('Find an athlete', 240, 1.5), 'Athlete');
  for (const text of [races, 'Find a race, club, city or friend', 'Find a club, city or place'])
    for (const width of [320, 375, 390, 430, 834]) for (const scale of [0.8, 1, 1.2, 1.5, 3.1]) {
      const said = at(text, width, scale);
      assert.ok(said === 'Search' || said.length * 16 * Math.min(1.5, scale) * 0.47 <= Math.min(width, 640) - 96, `${said} at ${width}, ${scale}`);
    }
});

test('a label grows until its longest word fills the space, and never shrinks', () => {
  assert.equal(growth('Plan', 80, 14, 1.3), 1.3);
  assert.ok(growth('Workouts', 80, 14, 1.3) > 1.05 && growth('Workouts', 80, 14, 1.3) < 1.2);
  assert.equal(growth('Send my plan', 80, 14, 1.3), 1.3, 'words can take a line each');
  assert.equal(growth('Unbelievably', 40, 14, 1.3), 1);
});

test('a week picture hangs every workout under its own day', () => {
  const now = new Date(2027, 6, 7), s = sharer(), extra = (id: string, day: string, kind: 'run' | 'swim' | 'gym') => ({ id, day, kind, log: { meters: null, secs: 1800, feel: null, note: null } });
  assert.deepEqual(weekDays(s, now), [[], [], [], [], [], [], []]);
  s.extras = [extra('a', '2027-07-05', 'run'), extra('b', '2027-07-06', 'swim'), extra('c', '2027-07-06', 'gym'), extra('d', '2027-07-11', 'run'), extra('e', '2027-07-04', 'run'), extra('f', '2027-07-12', 'run')];
  assert.deepEqual(weekDays(s, now).map((d) => [...d].sort()), [['run'], ['gym', 'swim'], [], [], [], [], ['run']], 'last week and next week stay out');
  assert.equal(weekDays(s, now).flat().length, Number(weekWords(s, '', now)!.big));
  // The week the clocks change is an hour short, and Sunday is still Sunday.
  s.extras = [extra('g', '2027-03-14', 'run'), extra('h', '2027-03-08', 'gym')];
  assert.deepEqual(weekDays(s, new Date(2027, 2, 14)), [['gym'], [], [], [], [], [], ['run']]);
});

test('a medal in the feed knows its time, and one we no longer have still shows', () => {
  const s = demoState(), act = (item: string) => ({ who: 'ben', item, at: '2026-12-29T10:00:00Z', fives: [], comments: [] });
  const known = medalOf(s, act('medal|marathon|4|New York City Marathon'))!;
  assert.deepEqual([known.name, known.rank, known.secs], ['New York City Marathon', 4, 9742]);
  const gone = medalOf(s, act('medal|half|1|A|Strange|Name'))!;
  assert.deepEqual([gone.name, gone.secs, gone.date], ['A|Strange|Name', null, '2026-12-29']);
  for (const item of ['race|ma-bos|1', 'medal|cycling|2|Tour', 'medal|half|9|Half', 'win|x|count|3']) assert.equal(medalOf(s, act(item)), null, item);
});

test('the map on a picture holds the whole line, for every race and from both sides of the world', () => {
  const W = 343, H = 214;
  for (const home of [[39.74, -104.98], [-33.87, 151.21], [35.68, 139.69], [21.31, -157.86]] as const)
    for (const r of RACES) {
      const d = drawing({ latitude: home[0], longitude: home[1] }, { latitude: r.lat, longitude: r.lon }, W, H);
      for (const q of [d.home, d.race]) assert.ok(q.x > 40 && q.x < W - 40 && q.y > 30 && q.y < H - 10, `${home} to ${r.id}: ${q.x}, ${q.y}`);
      const xs = [...d.line.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => +m[1]);
      assert.ok(Math.min(...xs) > 0 && Math.max(...xs) < W && xs.every((x, i) => !i || Math.abs(x - xs[i - 1]) < W / 4), `${r.id} does not jump`);
      assert.ok(d.land.length > 0, `${r.id} has land`);
    }
});

test('getting started ticks off as you go', () => {
  const now = new Date(2027, 0, 4), done = (s: State) => startSteps(s, now).filter((x) => x.done).map((x) => x.key);
  assert.deepEqual(done(EMPTY), []);
  assert.deepEqual(done({ ...EMPTY, asked: ['z'] }), ['friend']);
  assert.deepEqual(done(sharer()), ['race', 'friend', 'goal']);
  assert.deepEqual(done({ ...sharer(), done: { 'ma-chi|2027-01-04': [1] } }), ['race', 'friend', 'goal', 'workout']);
  assert.deepEqual(startSteps({ ...EMPTY, mine: { 'ul-lea': { stage: 1, level: 0, goal: null, bib: '' } } }, now).map((x) => x.key), ['race', 'friend', 'workout'], 'no goal time for an ultra');
});

const racing = (ids: string[], more: Partial<State> = {}): State => ({ ...EMPTY, onboarded: true, mine: Object.fromEntries(ids.map((id) => [id, { stage: 1 as const, level: 0 as const, goal: null, bib: '' }])), ...more });

test('people train for one race at a time', () => {
  // Four months before Chicago, two before the hybrid race in the same summer
  const now = new Date(2027, 6, 7), all = ['ma-chi', 'ma-nyc', 'ha-den', 'tr-kon'], s = racing(all);
  const left = (id: string) => daysTo(RACES.find((r) => r.id === id)!, now);
  assert.ok(left('ha-den') < 0, 'the half is over');
  assert.equal(mainRace(s, self(s), now)?.id, 'tr-kon', 'the longest plan that has started');
  assert.equal(mainRace(racing(all, { main: 'ma-nyc' }), self(racing(all, { main: 'ma-nyc' })), now)?.id, 'ma-nyc', 'unless they chose');
  const gone = racing(['ma-chi'], { main: 'ma-nyc' });
  assert.equal(mainRace(gone, self(gone), now)?.id, 'ma-chi', 'a choice that is no longer theirs');
  const early = new Date(2027, 0, 4), two = racing(['ma-nyc', 'ma-chi']);
  assert.equal(mainRace(two, self(two), early)?.id, 'ma-chi', 'none has started, so the soonest');
  assert.equal(mainRace(EMPTY, self(EMPTY), now), undefined);
  // One plan's worth of sessions, not three
  assert.ok(weekOf(s, self(s), now)[1] <= 7);
  const ticked = racing(all, { main: 'ma-chi', done: { [weekKey('ma-chi', now)]: [0, 1], [weekKey('ma-nyc', now)]: [0] } });
  assert.equal(weekOf(ticked, self(ticked), now)[0], 2);
  assert.equal(extrasThisWeek(ticked, self(ticked), now), 1);
});

test('moving on to the next race keeps the streak', () => {
  const now = new Date(2027, 6, 7), back = (n: number) => weekKey('ha-den', new Date(2027, 6, 7 - n * 7)), full = [0, 1, 2, 3];
  const s = racing(['ma-chi', 'ha-den'], { done: { [back(1)]: full, [back(2)]: full, [back(3)]: full } }), chi = RACES.find((r) => r.id === 'ma-chi')!;
  assert.equal(mainRace(s, self(s), now)?.id, 'ma-chi');
  assert.equal(streak(lastWeeks(s, self(s), chi, now)), 3);
  assert.equal(streak(lastWeeks({ ...s, main: 'ma-nyc' }, self(s), chi, now)), 3);
  const nyc = racing(['ma-chi', 'ma-nyc', 'ha-den'], { main: 'ma-nyc', done: s.done });
  assert.equal(streak(lastWeeks(nyc, self(nyc), chi, now)), 0, 'a race that waits only counts its own weeks');
});

test('reminders follow the main race, and race day for every race', () => {
  const chi = RACES.find((r) => r.id === 'ma-chi')!, d = new Date(2027, 9, 4, 5), s = racing(['ma-chi', 'ma-nyc'], { remind: 7, main: 'ma-nyc' });
  const list = remindersFor(s, d);
  assert.ok(list.some((r) => r.title === 'Race day' && r.body.includes(chi.name)));
  assert.ok(list.every((r) => !r.title.includes('sessions today')), 'never two plans on one day');
});

test('a friend is nudged about the race they train for', () => {
  const maya = DEMO.people.find((p) => p.id === 'maya')!, race = mainRace(DEMO, maya)!;
  const other = maya.races.find((x) => x.race !== race.id)!;
  assert.equal(nudgeState(DEMO, maya, RACES.find((r) => r.id === other.race)!), 'no');
  assert.equal(mainRace(DEMO, { ...maya, main: other.race })?.id, other.race);
});

test('the season says when two races are too close', () => {
  const r = (type: RaceType, start: string) => race({ type, start });
  assert.equal(weeksApart(r('marathon', '2027-04-04'), r('half', '2027-04-25')), 3);
  assert.match(tooClose(r('marathon', '2027-04-04'), r('half', '2027-04-25')), /about 3 easy weeks after a marathon/);
  assert.equal(tooClose(r('marathon', '2027-04-04'), r('half', '2027-05-16')), '');
  assert.match(tooClose(r('marathon', '2027-04-04'), r('marathon', '2027-06-13')), /about 4 months/);
  assert.equal(tooClose(r('marathon', '2027-04-04'), r('marathon', '2027-10-10')), '');
  assert.match(tooClose(r('hyrox', '2027-04-04'), r('hyrox', '2027-04-10')), /an easy week after a hybrid race/);
  const now = new Date(2027, 6, 7), stops = seasonOf(racing(['ma-chi', 'ma-nyc', 'tr-kon']), now);
  assert.deepEqual(stops.map((x) => x.race.id), ['tr-kon', 'ma-chi', 'ma-nyc']);
  assert.equal(stops.filter((x) => x.main).length, 1);
  assert.equal(stops[1].gap, 'The same week'); assert.ok(stops[1].tight && stops[2].tight);
  assert.match(stops[0].plan, /^Week \d+ of 24$/); assert.equal(stops[1].plan, `Waits while you train for ${stops[0].race.label}`);
  for (const x of stops) assert.ok(x.from >= 0 && x.to > x.from, x.race.id);
  assert.ok(monthMarks(400, now).length <= 6 && monthMarks(60, now)[0].name === 'Aug');
});

test('progress adds up weeks, and compares fairly', () => {
  const now = new Date(2027, 6, 7), day = (back: number) => { const d = new Date(2027, 6, 7 - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const x = (id: string, back: number, meters: number | null, secs: number | null, kind: 'run' | 'swim' | 'gym' = 'run') => ({ id, kind, day: day(back), log: { meters, secs, feel: null, note: null } });
  const s = racing([], { extras: [x('a', 1, 8047, 2700), x('b', 8, 8047, 2700), x('c', 9, null, 1800, 'gym'), x('d', 36, 8047, 2400), x('e', 400, 8047, 2400)] });
  const weeks = weeksBack(s, 12, now);
  assert.equal(weeks.length, 12); assert.equal(weeks.at(-1)!.week, monday(now)); assert.equal(weeks.flatMap((w) => w.list).length, 4, 'a year ago is not in it');
  assert.deepEqual(looks(weeks).map(([k]) => k), ['count', 'time', 'run']);
  assert.equal(sum('run', weeks.at(-1)!.list), 8047); assert.equal(sum('swim', weeks.at(-1)!.list), 0);
  assert.equal(trend('count', weeks, 'mi'), '2 workouts in the last 4 full weeks, 1 more than the 4 before.');
  assert.equal(trend('run', weeks, 'mi'), '5 miles in the last 4 full weeks, about the same as the 4 before.');
  const fewer = racing([], { extras: [x('a', 8, null, 60), x('b', 36, null, 60), x('c', 37, null, 60)] });
  assert.equal(trend('count', weeksBack(fewer, 12, now), 'mi'), '1 workout in the last 4 full weeks, 1 fewer than the 4 before.');
  assert.equal(trend('count', weeksBack(EMPTY, 12, now), 'mi'), '');
  assert.equal(say('time', 0, 'mi'), 'Nothing logged');
  for (const [look, most] of [['count', 1], ['count', 7], ['time', 40000], ['run', 90000], ['ride', 400000], ['swim', 9000], ['run', 0]] as const)
    for (const u of ['mi', 'km'] as const) { const { top, marks } = scale(look, most, u); assert.ok(top >= most * 0.999 && top > 0, `${look} ${most}`); assert.equal(marks.length, 3); }
  assert.deepEqual(scale('count', 5, 'mi').marks.map((m) => m.label), ['0', '3', '6']);
});

test('best times say how far you have come', () => {
  const m = (type: RaceType, date: string, secs: number | null): Medal => ({ id: date, type, name: 'R', date, secs, rank: 1, shown: true, verified: false });
  const [b] = bests([m('marathon', '2026-10-01', 14148), m('marathon', '2025-10-01', 14400), m('ultra', '2026-01-01', null)]);
  assert.deepEqual([b.medal.secs, b.line], [14148, '4:12 faster than your first, in Oct 2025']);
  assert.equal(bests([m('half', '2025-10-01', 7000), m('half', '2026-10-01', 7200)])[0].line, '', 'the first is still the best');
});

test('every run club has a place on the map, days that make sense and an honest time', () => {
  assert.ok(CLUBS.length > 250);
  assert.equal(new Set(CLUBS.map((c) => c.id)).size, CLUBS.length);
  assert.equal(new Set(CLUBS.map((c) => `${c.name}|${c.city}`)).size, CLUBS.length);
  for (const c of CLUBS) {
    assert.match(c.id, /^[a-z0-9]+(-[a-z0-9]+)*$/); assert.ok(c.id.length <= 40, c.id);
    assert.ok(CITY_MAP[c.city], c.city);
    assert.ok(!c.site || /^[a-z0-9.-]+\.[a-z]+(\/[\w-]+)?$/.test(c.site), c.id);
    assert.ok(!c.cost || ['Free', 'Membership fee', 'Free or by donation'].includes(c.cost), c.id);
    assert.ok(c.runs.length || c.about || c.site || c.cost || c.city === 'Baltimore, MD', `${c.id} says nothing`);
    for (const r of c.runs) {
      assert.ok(daysOf(r).length && daysOf(r).every((d) => d >= 0 && d < 7), `${c.id} ${r[0]}`);
      assert.match(r[1], /^(([01]\d|2[0-3]):[0-5]\d|morning|evening|)$/, c.id);
      assert.ok(r[2].length <= 60, `${c.id} ${r[2]}`);
    }
    for (const text of [c.name, c.about ?? '', ...c.runs.flatMap((r) => [r[2], r[3] ?? ''])]) assert.ok(!/['"]/.test(text) && text === text.trim(), `${c.id} ${text}`);
  }
});

test('run club times read well, and the next run is the next one', () => {
  assert.equal(runLine(['Mon Wed', '18:30', '']), 'Mondays and Wednesdays at 6:30 pm');
  assert.equal(runLine(['Mon Tue Wed Thu', '19:00', '']), 'Mondays, Tuesdays, Wednesdays and Thursdays at 7:00 pm');
  assert.equal(runLine(['Thu', 'evening', '']), 'Thursday evenings');
  assert.equal(runLine(['Wed Sat', 'morning', '']), 'Wednesday and Saturday mornings');
  assert.equal(runLine(['Tue', '', '']), 'Tuesdays');
  assert.deepEqual([timeWord('19:00'), timeWord('06:14'), timeWord('evening'), timeWord('')], ['7 pm', '6:14 am', 'evening', 'see page']);
  const club = { id: 'x', name: 'X', city: 'Denver', runs: [['Tue', '18:30', 'A'], ['Sat', 'morning', 'B'], ['Tue', '06:00', 'C'], ['Thu', '', 'D']] as any };
  const tue = (h: number, m = 0) => new Date(2026, 11, 29, h, m); // a Tuesday
  const next = (d: Date, w: number | null = null, ok?: any) => { const n = nextRun(club, w, d, ok); return n && [n.run[2], n.inDays, n.date]; };
  assert.deepEqual(next(tue(5)), ['C', 0, '2026-12-29']);
  assert.deepEqual(next(tue(12)), ['A', 0, '2026-12-29']);
  assert.deepEqual(next(tue(18, 30)), ['D', 2, '2026-12-31'], 'the one that just left does not count');
  assert.deepEqual(next(tue(19), 2), ['C', 7, '2027-01-05'], 'over the new year');
  assert.deepEqual(next(tue(19), 6), ['B', 4, '2027-01-02']);
  assert.deepEqual(next(tue(19), null, (r: any) => isClock(r[1])), ['C', 7, '2027-01-05']);
  assert.equal(next(tue(19), 0), null);
  assert.equal(nextRun({ ...club, runs: [] }), null);
});

test('run clubs come nearest first and can be searched', () => {
  const groups = clubsByCity(CLUBS, 'Denver');
  assert.deepEqual(groups.slice(0, 2).map((g) => g.city), ['Denver', 'Boulder, CO']);
  assert.ok(groups.every((g, i) => !i || g.km >= groups[i - 1].km));
  assert.equal(groups.flatMap((g) => g.clubs).length, CLUBS.length, 'nobody is lost');
  assert.ok(searchClubs('chicago').every((c) => c.city === 'Chicago') && searchClubs('chicago').length >= 10);
  assert.ok(searchClubs('prospect park').some((c) => c.id === 'nyc-crown'), 'by meeting place');
  assert.ok(searchClubs('', 'trail').every((c) => c.tags?.includes('trail')));
  assert.ok(searchClubs('', '', 0).every((c) => c.runs.some((r) => r[0].includes('Sun'))));
  assert.equal(searchClubs('zzzz').length, 0);
  assert.equal(cityLabel('Denver'), 'Denver, CO'); assert.equal(cityLabel('Boulder, CO'), 'Boulder, CO');
  assert.equal(clubLink(findClub('bos-srr')!), 'https://srr.org');
  assert.match(clubLink(findClub('la-323')!), /^https:\/\/www\.google\.com\/search\?q=323%20Runners/);
});

test('friends show up on their run clubs, on the map and in the feed', () => {
  const s = demoState();
  assert.equal(friendsLine(s, 'den-park'), 'Nina runs here');
  assert.equal(friendsLine(s, 'nyc-nbr'), '');
  assert.equal(friendsLine(s, 'den-park', 'nina'), '', 'not on her own page');
  assert.deepEqual(clubsIn(['den-park', 'no-such-club']).map((c) => c.id), ['den-park'], 'an id we do not know is skipped');
  assert.equal(describe(s, { who: 'nina', item: 'club|den-park', at: new Date().toISOString(), fives: [], comments: [] })!.title, 'Nina runs with Denver City Park Running Club');
  assert.equal(describe(s, { who: 'nina', item: 'club|gone', at: new Date().toISOString(), fives: [], comments: [] }), null);
  const pins = pinsFor({ ...s, clubs: ['bos-srr'] }, 'clubs', {});
  assert.equal(pins.filter((p) => p.kind === 'race' && !p.faded).length, 0, 'races make way');
  const cities = pins.filter((p) => p.kind === 'clubs');
  assert.equal(cities.reduce((n, p) => n + p.count, 0), CLUBS.length);
  assert.ok(cities.find((p) => p.target === 'Boston')!.mine);
  assert.ok(pins.some((p) => p.kind === 'people' && p.title.includes('Nina')));
  assert.ok(!pinsFor(s, 'all', {}).some((p) => p.kind === 'clubs'));
  const spots = declutter(pins, USA, 393);
  assert.equal(spots[`clubs-${s.home}`].shape, 'full', 'clubs at home always show their name');
  assert.equal(spots[s.home].shape, 'full', 'and so do I');
});

test('private races say who can see them and who can be invited', () => {
  const s = demoState(), race = { ...RACES[0], id: 'added-1', name: 'Canyon Half', start: '2099-05-01', end: '', private: true, asked: ['maya'] };
  const nina = { ...s.people.find((p) => p.id === 'nina')!, races: [{ race: 'added-1', stage: 1 as const, level: 0 as const, goal: null }] };
  const mine = { ...s, people: s.people.map((p) => (p.id === 'nina' ? nina : p)), added: [{ ...race, mine: true }] };
  assert.match(whoSees(mine, mine.added[0]), /^Private race\. Only people you invite/);
  assert.deepEqual(toInvite(mine, mine.added[0]).filter((x) => x.off).map((x) => [x.person.id, x.note]).sort(), [['maya', 'Invited'], ['nina', 'On this race']]);
  assert.ok(toInvite(mine).every((x) => !x.off), 'a new race can go to anyone');
  const asked = { ...s, added: [race], raceAsks: [{ race: 'added-1', from: 'nina' }] };
  assert.match(whoSees(asked, race), /Nina invited you\.$/);
  assert.deepEqual(raceAsks(asked).map((x) => [x.race.id, x.who.id]), [['added-1', 'nina']]);
  assert.equal(raceAsks({ ...asked, added: [{ ...race, start: '2020-01-01' }] }).length, 0, 'not after the race');
  assert.equal(raceAsks({ ...asked, plans: [{ from: 'nina', race: 'added-1', level: 0 }] }).length, 0, 'the plan asks the same thing');
  assert.match(whoSees(s, { ...race, private: false, mine: true }), /Everyone on Race Crew can see it/);
});

test('a race someone added in my city is close to home', () => {
  const race = { ...RACES[0], id: 'added-1', city: 'Denver', lat: 39.74 + 0.4, lon: -104.99 + 0.4 };
  assert.equal(fromHome('Denver', race, 'mi'), 'Close to Denver');
  assert.match(fromHome('Boulder, CO', race, 'mi'), /^About 25 miles from Boulder/);
});

const back = (n: number) => { const d = parse(monday()); d.setDate(d.getDate() - n * 7); return iso(d); };
test('comparing: only full weeks count, and averages start with the first active one', () => {
  const s: State = { ...EMPTY, mine: { 'ma-chi': { stage: 1, level: 0, goal: null, bib: '' } }, done: { [`ma-chi|${monday()}`]: [0], [`ma-chi|${back(1)}`]: [0, 1], [`ma-chi|${back(4)}`]: [0], [`ma-chi|${back(9)}`]: [0, 1, 2] },
    logs: { [`ma-chi|${back(1)}|0`]: { meters: 10000, secs: 3600, feel: null, note: null } },
    extras: [{ id: 'x', kind: 'ride', day: back(2), log: { meters: 30000, secs: 4000, feel: null, note: null } }, { id: 'y', kind: 'swim', day: monday(), log: { meters: 1000, secs: 1200, feel: null, note: null } }] };
  const mine = myPieces(s);
  assert.deepEqual(mine.map((p) => p.week), [back(1), back(1), back(2), back(4)], 'not this week, and not nine weeks ago');
  assert.equal(weeksOf(mine), 4);
  assert.equal(weeksOf([]), 0);
  const [ran, ticked] = [mine.find((p) => p.meters === 10000)!, mine.find((p) => p.week === back(4))!];
  assert.equal(ran.about, false); assert.equal(ran.secs, 3600);
  assert.equal(ticked.about, true); assert.ok(ticked.meters > 0 && ticked.secs > 0, 'a tick counts as planned');
});
test('comparing: a session for a race I cannot see still counts, without saying which', () => {
  const a: Athlete = { id: 'a', name: 'Ben', home: 'Boston', friend: false, main: null, gear: {}, medals: [], extras: [],
    sessions: [{ week: back(1), kind: 'run', meters: 5000, secs: 1500 }, { week: back(1), kind: null, meters: null, secs: null }, { week: back(1), kind: 'run', meters: null, secs: null, race: 'nowhere', level: 0, session: 1 }] };
  const list = theirPieces(EMPTY, a);
  assert.deepEqual(list.map((p) => [p.title, p.kind]).sort(), [['Run', 'run'], ['Run', 'run'], ['Workout', 'gym']]);
});
test('comparing: side by side lines and what stands out', () => {
  const run = (week: string, miles: number, min: number): Piece => ({ week, title: 'Easy run', kind: 'run', meters: miles * 1609.344, secs: min * 60, about: false });
  const mine = [run(back(1), 10, 100), run(back(2), 10, 100)], theirs = [run(back(1), 20, 160), run(back(1), 12, 100), run(back(2), 32, 260)];
  const all = lines(mine, theirs, 'mi');
  assert.deepEqual(all.map((l) => l.key), ['count', 'time', 'run', 'long']);
  const say = Object.fromEntries(all.map((l) => [l.key, [l.say(l.mine), l.say(l.theirs)]]));
  assert.deepEqual(say, { count: ['1', '1.5'], time: ['1 h 40 min', '4 h 20 min'], run: ['10 miles', '32 miles'], long: ['10 miles', '32 miles'] });
  assert.equal(standsOut(all, 'Ben', 'mi'), 'The biggest difference: Ben runs 22 miles more than you a week.');
  assert.match(standsOut(lines(mine, theirs, 'km'), 'Ben', 'km'), /35 km more/);
  assert.equal(standsOut(lines(theirs, mine, 'mi'), 'Ben', 'mi'), 'You train about as much as Ben, or more.');
  assert.equal(standsOut(lines([], theirs, 'mi'), 'Ben', 'mi'), '');
  assert.equal(lines([], [], 'mi').length, 0);
});
test('comparing: race times and who to measure against', () => {
  assert.equal(timeGap('marathon', 14400, 12706, 'Ben', 'mi'), 'Ben is 28:14 faster. That’s 1:05 a mile.');
  assert.equal(timeGap('marathon', 14886, 14250, 'Elena', 'mi'), 'Elena is 10:36 faster. That’s 24 sec a mile.');
  assert.equal(timeGap('hyrox', 4000, 4100, 'Ben', 'mi'), 'You’re 1:40 faster.');
  assert.equal(timeGap('full', 45000, 38000, 'Ben', 'mi'), 'Ben is 1:56:40 faster.');
  assert.equal(timeGap('half', 6000, 6000, 'Ben', 'km'), 'You and Ben have the same time.');
  const medals = [{ id: 'm', type: 'marathon' as const, name: 'x', date: '2026-01-01', secs: 15000, rank: 2 as const, shown: true, verified: false }];
  const aim = (n: number | null): State => ({ ...EMPTY, medals, mine: { 'ma-chi': { stage: 1, level: 0, goal: null, bib: '', aim: n } } });
  assert.deepEqual(mark(aim(14400), 'marathon'), { secs: 14400, goal: true });
  assert.deepEqual(mark(aim(16000), 'marathon'), { secs: 15000, goal: false }, 'a goal slower than my best is not a goal to look up to');
  assert.deepEqual(mark(aim(null), 'marathon'), { secs: 15000, goal: false });
  assert.equal(mark(aim(14400), 'half'), null);
});
test('comparing: the demo has people for every kind of race and follows the same rules', () => {
  for (const type of Object.keys(TYPES) as RaceType[]) {
    const { top, near } = demoAthletes(type, '', 1e6);
    assert.ok(top.length, type);
    for (const x of [...top, ...near]) assert.ok(demoAthlete(x.id).sessions.length > 8, x.id);
  }
  assert.ok(demoAthletes('marathon', 'w', 14400).near.every((x) => x.field === 'w' && x.secs! <= 14400));
  assert.throws(() => demoAthlete('priya'), /athlete_gone/);
  assert.deepEqual(sharedTypes(EMPTY, demoAthlete('ben').medals), ['marathon', 'half', 'full']);
  const weeks = byWeek(theirPieces(demoState(), demoAthlete('kofi')));
  assert.equal(weeks.length, 8); assert.equal(weeks[0].week, back(1), 'the newest first');
});
