/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CITIES } from '../src/lib/cities';
import { daysTo, isPast, monday, toGo } from '../src/lib/dates';
import { GEAR, TIPS } from '../src/lib/gear';
import { arc, declutter, linesFor, pinsFor, project, USA } from '../src/lib/map-model';
import { planWeek } from '../src/lib/plan';
import { RACES } from '../src/lib/races';
import { demoState } from '../src/lib/sample';
import { article, best, canCheck, clock, hangs, isResultLink, profileRank, readDate, typeDate, rankFor, RANKS, STANDARDS, tooFast, toSecs, typeRank } from '../src/lib/medals';
import { alsoDid, committed, crewOf, doneThisWeek, friendsOf, ME, nextRace, progress, upcoming, usedBy, weekKey, weekOf } from '../src/lib/select';
import { describe, fivesLine, listNames, planMessage } from '../src/lib/social';
import { EMPTY, TYPES, type Race, type RaceType, type State } from '../src/lib/types';

const NOW = new Date(2026, 11, 25, 15, 30);
const race = (o: Partial<Race> = {}): Race => ({ ...RACES[0], start: '2027-01-10', end: '', ...o });
const DEMO = demoState();
const me: State = { ...DEMO, onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, level: 0, bib: '' } } };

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
  assert.equal(weekOf(me, maya, NOW)[0], 6);
  assert.equal(weekOf(EMPTY, { ...maya, id: ME, races: [] }, NOW)[1], 0);
  assert.ok(upcoming(me, 'friends', NOW).every((x) => friendsOf(me).some((p) => p.races.some((y) => y.race === x.id))));
  const pins = pinsFor(me, 'friends', {});
  assert.ok(pins.filter((p) => p.kind === 'people' && !p.faded).length <= 6, 'only friends and me on the friends map');
});

test('the feed reads well', () => {
  const lines = me.feed.map((f) => describe(me, f)!);
  assert.ok(lines.every(Boolean));
  assert.equal(lines[0].title, 'Theo checked off Stations');
  assert.equal(lines[2].title, 'Maya committed to Zion Half Marathon');
  assert.equal(lines[3].title, 'Sofia uses Saucony Endorphin Pro 5');
  assert.equal(describe(me, { who: ME, item: 'gear|hyrox|shoes|A | B', at: new Date().toISOString(), fives: [] })!.title, 'You use A | B');
  assert.equal(describe(me, { who: 'theo', item: 'race|gone|1', at: new Date().toISOString(), fives: [] }), null);
  assert.equal(fivesLine(me, { ...me.feed[0], fives: ['maya', ME] }), 'High five from Maya and you');
  assert.equal(listNames(['A', 'B', 'C', 'D']), 'A, B and 2 more');
  assert.equal(usedBy(me, 'hyrox', 'shoes')[0][0], 'Saucony Endorphin Pro 5');
  const text = planMessage(RACES[1], 1, 'ABC234');
  assert.match(text, /HYROX Phoenix/); assert.match(text, /Compromised run/); assert.match(text, /ABC234/);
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
