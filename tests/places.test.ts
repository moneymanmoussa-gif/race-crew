/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { fitted, shift, zoom } from '../src/components/web-map';
import { bibOf } from '../src/lib/bib';
import { CITIES, CITY_NAMES } from '../src/lib/cities';
import { iso } from '../src/lib/dates';
import { cityBox, declutter, focusPoints, mercator, openGroup, pinsFor, project, USA, wide } from '../src/lib/map-model';
import { kmBetween, kmFrom } from '../src/lib/near';
import { cleanSite, guessType, mapLink, similar, shortName, siteOk, toDraft, toRace, whatsMissing, type Draft } from '../src/lib/new-race';
import { AROUND, around, bigNear, citiesNamed, cityFor, cityKey, cityLine, cityName, nearestCity, raceCity } from '../src/lib/places';
import { RACES } from '../src/lib/races';
import { restore } from '../src/lib/restore';
import { demoState } from '../src/lib/sample';
import { findCities, searchRaces, upcoming } from '../src/lib/select';
import { EMPTY, type Race, type State } from '../src/lib/types';

const by = (id: string) => RACES.find((r) => r.id === id)!;
const soon = (n = 90) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const draft = (part: Partial<Draft> = {}): Draft => ({ type: 'half', name: 'Mesa Trail Half', city: 'Boulder, CO', start: soon(), end: '', at: null, place: '', dist: '', site: '', note: '', ...part });

test('the first cities never change, because someone may live there', () => {
  const first = JSON.parse(readFileSync('scripts/cities-first.json', 'utf8')) as { cities: [string, number, number][] };
  assert.equal(first.cities.length, 1349);
  for (const [name, lat, lon] of first.cities) assert.deepEqual(CITIES[name], [lat, lon], name);
  assert.ok(CITY_NAMES.length > 18000);
  assert.ok(CITY_NAMES.every((n) => n.length <= 40 && CITIES[n].length === 2 && CITIES[n].every(Number.isFinite)));
});

test('small towns can be found, and the place most people mean comes first', () => {
  const first = (q: string) => findCities(q)[0];
  for (const [q, city] of [['paris', 'Paris, France'], ['silverton co', 'Silverton, CO'], ['st paul', 'St. Paul, MN'], ['saint paul mn', 'St. Paul, MN'], ['mt pleasant sc', 'Mount Pleasant, SC'], ["o'fallon il", "O'Fallon, IL"], ['o fallon', "O'Fallon, MO"], ['coeur', "Coeur d'Alene, ID"], ['new york', 'New York'], ['denver co', 'Denver'], ['chamonix', 'Chamonix, France'], ['moab', 'Moab, UT'], ['hopkinton ma', 'Hopkinton, MA']]) assert.equal(first(q), city, q);
  assert.ok(!CITY_NAMES.includes('New York City, NY') && !CITY_NAMES.includes('Saint Paul, MN'), 'no town twice under two spellings');
  assert.ok(bigNear('Denver').includes('Denver') && bigNear('Denver', 6).length === 6 && bigNear('Denver').every((n) => kmBetween(CITIES.Denver, CITIES[n]) <= AROUND));
});

test('every race belongs to a city that is close to it', () => {
  assert.equal(cityKey('Chicago, IL'), 'Chicago'); assert.equal(cityKey('Near Phoenix, AZ'), 'Phoenix'); assert.equal(cityKey('London, UK'), 'London'); assert.equal(cityKey('Cancun, Mexico'), 'Cancún, Mexico'); assert.equal(cityKey('New England'), undefined);
  const far = RACES.filter((r) => { const c = raceCity(r); return !CITIES[c] || kmBetween([r.lat, r.lon], CITIES[c]) > 90; });
  assert.deepEqual(far.map((r) => `${r.name}: ${r.city} is ${raceCity(r)}`), []);
  assert.equal(nearestCity(40.01, -105.27), 'Boulder, CO');
  assert.equal(cityFor([39.76, -105.02]), 'Denver', 'the city, not the suburb next to the pin');
});

test('a city shows what is around it', () => {
  const s = demoState(), den = around(s, 'Denver');
  assert.ok(den.clubs.length > 5 && den.clubs.every((c, i) => !i || kmBetween(CITIES.Denver, CITIES[c.city]) >= kmBetween(CITIES.Denver, CITIES[den.clubs[i - 1].city])), 'the closest clubs first');
  assert.ok(den.races.every((r, i) => (kmFrom('Denver', r) ?? 1e9) <= AROUND && (!i || r.start >= den.races[i - 1].start)));
  assert.equal(den.races.length, upcoming(s).filter((r) => kmBetween(CITIES.Denver, [r.lat, r.lon]) <= AROUND).length);
  const friend = s.people.find((p) => p.friend)!;
  assert.ok(around(s, friend.home).friends.some((p) => p.id === friend.id)); assert.match(cityLine(s, friend.home), new RegExp(friend.name.split(' ')[0]));
  assert.equal(cityLine(EMPTY, 'Alert, AK' in CITIES ? 'Alert, AK' : 'Ushuaia, Argentina' in CITIES ? 'Ushuaia, Argentina' : 'Lagos, Nigeria').includes('run club'), false);
  assert.deepEqual(around(s, 'Nowhere'), { races: [], friends: [], clubs: [] });
});

test('a search offers cities, but not when it is about a kind of race or a month', () => {
  assert.deepEqual(citiesNamed('boulder', 1), ['Boulder, CO']); assert.ok(citiesNamed('st. geo').includes('Saint George, UT') || citiesNamed('st. geo').includes('St. George, UT'));
  for (const q of ['marathon', 'half', 'may', 'ultra', 'march', 'de', '', 'zzzz']) assert.deepEqual(citiesNamed(q), [], q);
  assert.ok(!citiesNamed('texas').includes('Houston'), 'a state is not one of its cities');
});

test('a name says what kind of race it is', () => {
  for (const [name, type] of [['Mesa Trail Half', 'half'], ['Boston Marathon', 'marathon'], ['IRONMAN 70.3 Boulder', 'mid'], ['IRONMAN Texas', 'full'], ['HYROX Dallas', 'hyrox'], ['Spartan Beast', 'obstacle'], ['Leadville 100 mile', 'ultra'], ['Backyard Ultra', 'ultra'], ['Big Bend Backyard', 'ultra'], ['Backyard Canyon Half Marathon', 'half'], ['Canyon 50K', 'ultra'], ['Half Ironman', 'mid']]) assert.equal(guessType(name), type, name);
  assert.equal(guessType('Turkey Trot'), undefined); assert.equal(guessType('Rocky 5K'), undefined);
  for (const r of RACES) { const says = guessType(r.name); if (says && r.type !== says) assert.ok(/IRONMAN|Challenge|Ultra|Tri|Half|Marathon|50|100/i.test(r.name), `${r.name} is ${r.type}, not ${says}`); }
});

test('a race that is already listed is pointed out', () => {
  const s = demoState(), chi = by('ma-chi');
  assert.equal(similar(s, { type: 'marathon', name: 'chicago marathon', city: 'Chicago', start: chi.start })[0].id, 'ma-chi');
  assert.equal(similar(s, { type: 'marathon', name: 'Chicago Marathon', city: 'Denver', start: soon() })[0].id, 'ma-chi', 'by name, before the rest is filled in');
  assert.ok(similar(s, { type: 'marathon', name: 'Windy big run', city: 'Naperville, IL', start: chi.start }).some((r) => r.id === 'ma-chi'), 'same kind, same week, next town');
  assert.deepEqual(similar(s, { type: 'ultra', name: 'Backyard Secret Thing', city: 'Denver', start: soon(33) }).filter((r) => r.type !== 'ultra'), []);
  assert.deepEqual(similar(s, { type: 'marathon', name: 'Mar', city: 'Chicago', start: chi.start }), [], 'not while the name is only started');
  assert.ok(similar(s, { type: 'marathon', name: 'The Half Marathon Run', city: 'Lagos, Nigeria', start: soon(33) }).length === 0, 'words every race has say nothing');
  assert.ok(similar(s, { type: 'marathon', name: 'Rock', city: 'Denver', start: '' }).length <= 3, 'a date that is not finished is fine');
});

test('the form says what is wrong, and gives back what it was given', () => {
  assert.equal(whatsMissing(draft()), '');
  assert.match(whatsMissing(draft({ name: ' ' })), /name/); assert.match(whatsMissing(draft({ start: '2020-01-01' })), /still to come/); assert.match(whatsMissing(draft({ start: '2030-1' })), /still to come/);
  assert.match(whatsMissing(draft({ end: soon(89) })), /last day/); assert.match(whatsMissing(draft({ end: soon(120) })), /last day/); assert.equal(whatsMissing(draft({ end: soon(91) })), '');
  assert.match(whatsMissing(draft({ site: 'my race' })), /website/);
  for (const [typed, kept] of [['https://www.MyRace.com/2027/', 'www.myrace.com/2027'], [' myrace.com ', 'myrace.com'], ['http://run.example.co.uk/A?b=C', 'run.example.co.uk/A?b=C']]) { assert.equal(cleanSite(typed), kept); assert.ok(siteOk(typed), typed); }
  for (const bad of ['javascript:alert(1)', 'myrace', 'my race.com', 'user@race.com', 'ftp://x.com', '1.2.3.4']) assert.ok(!siteOk(bad), bad);
  const race = toRace(draft({ at: [40.1, -105.2], place: ' Park ', dist: '50K', site: 'https://a.com/', note: ' ', end: soon(91) }));
  assert.deepEqual([race.lat, race.lon, race.exact, race.place, race.site, race.note, race.dist], [40.1, -105.2, true, 'Park', 'a.com', null, '50K']);
  assert.deepEqual(toRace(toDraft({ ...race, id: 'added-1' } as Race)), race, 'changing nothing changes nothing');
  const plain = toRace(draft()); assert.deepEqual([[plain.lat, plain.lon], plain.exact], [CITIES['Boulder, CO'], false]);
  assert.equal(mapLink({ ...plain, id: 'added-1' } as Race), null); assert.match(mapLink({ ...plain, id: 'added-1', place: 'City Park' } as Race)!, /q=City%20Park%2C%20Boulder/); assert.match(mapLink({ ...race, id: 'added-1' } as Race)!, /ll=40\.1,-105\.2&q=Park/);
});

test('a race with an exact spot is measured from there', () => {
  const race = { ...by('ma-chi'), id: 'added-1', city: 'Denver', lat: 40.01, lon: -105.27 };
  assert.ok(kmFrom('Boulder, CO', race)! > 30, 'only the city is known'); assert.ok(kmFrom('Boulder, CO', { ...race, exact: true })! < 10);
});

const W = 393;
test('races too close to tell apart become one dot with a number, and none get lost', () => {
  const s = demoState(), pins = pinsFor(s, 'all', {}), shapes = declutter(pins, USA, W), races = pins.filter((p) => p.kind === 'race' && !p.faded);
  const counted = races.reduce((n, p) => n + (shapes[p.key].shape === 'hidden' ? 0 : shapes[p.key].group?.length ?? 1), 0), inView = races.filter((p) => { const q = project(p.at, USA, W); return q.x > 0 && q.x < W; }).length;
  assert.ok(counted >= inView, `${counted} of ${inView}`);
  const all = Object.values(shapes).flatMap((x) => x.group ?? []);
  assert.equal(new Set(all).size, all.length, 'in one group only'); assert.ok(all.length > 50);
  for (const x of Object.values(shapes)) if (x.group) assert.ok(x.shape === 'dot' && x.group.length > 1);
  // The numbers and bibs never cover each other
  const boxes = pins.flatMap((p) => { const x = shapes[p.key]; if (x.shape === 'hidden' || p.faded) return []; const q = project(p.at, USA, W), bib = p.kind === 'race' && x.shape === 'full', [w, h] = x.shape === 'full' ? [p.width, p.height] : p.kind === 'race' ? [22, 22] : [12, 12]; return [{ key: p.key, mine: p.mine, l: q.x + (x.dx ?? 0) - w / 2, t: q.y + (bib ? -h : x.dy - h / 2), w, h }]; });
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) if (!a.mine && !b.mine) assert.ok(a.l + a.w <= b.l || b.l + b.w <= a.l || a.t + a.h <= b.t || b.t + b.h <= a.t, `${a.key} and ${b.key}`);
});

test('two races in one city can both be reached, however far you zoom in', () => {
  const spot = { ...by('ma-chi'), city: 'Boulder, CO', lat: 40.01, lon: -105.27 };
  const s: State = { ...EMPTY, home: 'Omaha', added: ['a', 'b', 'c'].map((x) => ({ ...spot, id: `added-${x}`, name: `Race ${x}`, label: x })) };
  const pins = pinsFor(s, 'all', {}), close = { latitude: 40.01, longitude: -105.27, latitudeDelta: 0.1, longitudeDelta: 0.1 }, shapes = declutter(pins, close, W);
  const mine = ['a', 'b', 'c'].map((x) => shapes[`added-${x}`]);
  assert.deepEqual(mine.map((x) => x.shape).sort(), ['dot', 'full', 'hidden']);
  const group = mine.find((x) => x.group)!.group!; assert.equal(group.length, 2);
  assert.deepEqual(openGroup(s, pins, group), { city: 'Boulder, CO' }, 'the same place opens a list');
  assert.ok('zoom' in openGroup(s, pins, ['ma-chi', 'ma-bos']), 'places apart zoom in');
});

test('cities on my map get a pin that counts the races around them', () => {
  const s = { ...demoState(), cities: ['Austin', 'Nowhere, XX'] }, pin = pinsFor(s, 'all', {}).find((p) => p.kind === 'city')!, n = around(s, 'Austin').races.length;
  assert.deepEqual([pin.title, pin.target, pin.count], [`Austin ${n}`, 'Austin', n]); assert.ok(n > 0);
  assert.equal(pinsFor(s, 'all', {}).filter((p) => p.kind === 'city').length, 1, 'a city we do not know is skipped');
  assert.equal(pinsFor(s, 'hyrox', {}).find((p) => p.kind === 'city')!.count, around(s, 'Austin', 'hyrox').races.length, 'and follows the chips');
  for (const [filter, focus] of [['clubs', {}], ['all', { race: 'ma-chi' }]] as const) assert.ok(!pinsFor(s, filter, focus).some((p) => p.kind === 'city'));
  assert.ok(pinsFor(s, 'all', { city: 'Austin' }).some((p) => p.kind === 'city' && !p.faded), 'looking at a city fades nothing');
  assert.deepEqual(focusPoints(s, { city: 'Austin' }), cityBox('Austin'));
  assert.deepEqual(restore(JSON.stringify({ cities: ['Austin', 4, null] }), EMPTY)!.cities, ['Austin']);
  assert.deepEqual(restore(JSON.stringify({ name: 'Old' }), EMPTY)!.cities, [], 'saved by the version before');
  assert.equal(cityName('Boulder, CO'), 'Boulder'); assert.equal(cityName('Washington, DC'), 'Washington');
});

test('the whole map is the part of the world I live in', () => {
  for (const home of ['Denver', 'Honolulu', 'Toronto', 'Mexico City']) assert.equal(wide(home), USA, home);
  const ldn = wide('London'); assert.ok(Math.abs(ldn.longitude) < 1 && ldn.latitude > 50);
  assert.equal(wide('gone'), USA);
  for (const city of ['Denver', 'Oslo, Norway', 'Singapore']) { const [a, b] = cityBox(city), wideKm = kmBetween([a.latitude, a.longitude], [a.latitude, b.longitude]); assert.ok(wideKm > 90 && wideKm < 200, `${city} ${wideKm}`); }
});

test('the map in a browser drags and zooms around the finger', () => {
  const r = { latitude: 39.74, longitude: -104.99, latitudeDelta: 8, longitudeDelta: 8 }, p = { latitude: 41, longitude: -103 };
  const before = project(p, r, W), dragged = project(p, shift(r, 30, -20, W), W);
  assert.ok(Math.abs(dragged.x - before.x - 30) < 1e-6 && Math.abs(dragged.y - before.y + 20) < 1e-6);
  for (const by of [0.5, 1.7]) { const z = zoom(r, by, before.x - W / 2, before.y, W), after = project(p, z, W); assert.ok(Math.abs(after.x - before.x) < 1e-6 && Math.abs(after.y - before.y) < 1e-6, `${by}`); }
  assert.equal(zoom(r, 1e-9, 0, 0, W).longitudeDelta, 0.08); assert.equal(shift({ ...r, longitude: 179 }, -W, 0, W).longitude, -173);
  const f = fitted(cityBox('Denver'), W, 400); for (const q of cityBox('Denver')) { const at = project(q, f, W); assert.ok(at.x > 0 && at.x < W && Math.abs(at.y) < 200); }
  assert.ok(Math.abs(mercator(f.latitude) - (mercator(cityBox('Denver')[0].latitude) + mercator(cityBox('Denver')[1].latitude)) / 2) < 1e-9);
});

test('one city is offered while typing, and both when two have the name', () => {
  assert.deepEqual(citiesNamed('aust'), ['Austin']); assert.deepEqual(citiesNamed('portland'), ['Portland', 'Portland, ME']);
  const found = (q: string) => citiesNamed(q, 2, searchRaces(demoState(), q));
  assert.deepEqual(found('colfax'), [], 'a race in Denver'); assert.ok(citiesNamed('colfax wa').includes('Colfax, WA')); assert.deepEqual(found('leadville'), ['Leadville, CO']); assert.deepEqual(found('silverton co'), ['Silverton, CO']); assert.deepEqual(found('boulder'), ['Boulder, CO']);
  const s = demoState(), aus = RACES.find((r) => r.name === 'Austin Marathon')!;
  assert.ok(similar(s, { type: 'marathon', name: 'Austin Marathon', city: 'Austin', start: soon(200) }).every((r) => r.type === 'marathon')); assert.equal(similar(s, { type: 'marathon', name: 'Austin Marathon', city: 'Austin', start: soon(200) })[0].id, aus.id);
  assert.ok(similar(s, { type: 'half', name: 'Tough Mudder Austin', city: 'Austin', start: soon(200) }).length > 0, 'a wrong kind still finds it');
});

test('a long name is cut between words on the map', () => {
  for (const [name, short] of [['Mine Road Half Marathon', 'Mine Road Half'], ['Moab Half', 'Moab Half'], ['Backyard Canyon Half', 'Backyard Canyon'], ['Llanfairpwllgwyngyll Run', 'Llanfairpwllgwyn'], ['Exactly Sixteen! x', 'Exactly Sixteen!']]) assert.equal(shortName(name), short);
});

test('a bib says what kind of race it is, and a brand only when someone typed it in the name of a race they added', () => {
  const says = (type: Race['type'], name: string) => { const b = bibOf({ type, name, label: shortName(name) }); return `${b.top} / ${b.title}`; };
  const of = (id: string) => { const b = bibOf(RACES.find((r) => r.id === id)!); return `${b.top} / ${b.title}`; };
  assert.deepEqual(['hx-chi', 'hx-wch', 'tr-lak', 'tr-oce', 'ma-bos'].map(of), ['Hybrid / Chicago', 'Hybrid / Hybrid Worlds', 'Full tri / Lake Placid', 'Half tri / Oceanside', 'Marathon / Boston']);
  assert.equal(says('hyrox', 'HYROX New York City'), 'HYROX / New York City');
  assert.equal(says('mid', 'Ironman 70.3 Michigan'), 'IRONMAN 70.3 / Michigan');
  // Not the name of an event, or not that kind of race
  assert.equal(says('hyrox', 'Gym HYROX sim'), 'Hybrid / Gym HYROX sim');
  assert.equal(says('hyrox', 'HYROX'), 'Hybrid / HYROX');
  assert.equal(says('full', 'Ironmanly Tri'), 'Full tri / Ironmanly Tri');
  assert.equal(says('marathon', 'HYROX Marathon'), 'Marathon / HYROX Marathon');
  for (const r of RACES) { const b = bibOf(r); assert.ok(b.title && b.title.length <= 17 && b.width >= 66 && b.width <= 170, `${r.name}: ${b.title}`); }
  assert.ok(RACES.filter((r) => r.type === 'hyrox').every((r) => bibOf(r).top === 'Hybrid'));
  // Whichever word someone types, they find them, also while adding a race that is already here.
  for (const [type, name, id] of [['hyrox', 'HYROX Chicago', 'hx-chi'], ['mid', 'Eagleman 70.3', 'tr-eag'], ['half', 'Rock n Roll Nashville', 'ha-nas']] as const) assert.ok(similar(demoState(), { type, name, city: 'Denver', start: '2027-12-01' }, new Date(2026, 11, 30)).some((r) => r.id === id), name);
  assert.equal(guessType('hyrox dallas'), 'hyrox');
});
