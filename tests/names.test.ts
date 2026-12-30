import './clock';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { alsoTyped, BRANDS } from '../src/lib/also';
import { CLUBS } from '../src/lib/clubs';
import { GEAR } from '../src/lib/gear';
import { LIBRARY, SOURCES } from '../src/lib/library';
import { RACES } from '../src/lib/races';
import { demoState, renamed } from '../src/lib/sample';
import { searchRaces } from '../src/lib/select';
import { FILTERS, TYPES } from '../src/lib/types';

const NOW = new Date(2026, 11, 25);
const find = (q: string) => searchRaces(demoState(), q, 'all', NOW).map((r) => r.id);
/** Every piece of text in a thing, without web addresses and ids */
const said = (x: unknown): string[] => (typeof x === 'string' ? (/^https?:/.test(x) ? [] : [x]) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (['id', 'type', 'site', 'url', 'race', 'item', 'filter'].includes(k) ? [] : said(v))) : []);

test('no brand of a race company or another app is in anything people can read', () => {
  for (const [name, list] of Object.entries({ RACES, CLUBS, GEAR, LIBRARY, SOURCES, TYPES, FILTERS: FILTERS.map(([, name]) => name), demo: demoState() }))
    for (const text of said(list)) if (!text.includes('|')) assert.doesNotMatch(text, BRANDS, name);
});

test('no screen names one either', () => {
  const SHOWN = /HYROX|Hyrox|IRONMAN|Iron ?man|\b70\.3|Spartan\b|Mudder|[’']n[’'] Roll|Disney|UTMB|Strava/, root = join(__dirname, '..');
  const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|html)$/.test(f.name) ? [join(dir, f.name)] : []));
  const all = [...files('src'), ...files('site')]; assert.ok(all.length > 100);
  for (const file of all) if (!file.endsWith('also.ts')) {
    // Notes for ourselves, web addresses and where a city is on the map (|-70.35) are not shown
    const text = readFileSync(join(root, file), 'utf8').replace(/https?:\/\/[^\s'"`]+|\$\{[A-Z0-9]+\}[^'"`]*/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '').replace(/\|-?\d+\.\d+/g, '');
    assert.doesNotMatch(text, SHOWN, file);
  }
});

test('a demo saved with the old names gets the new ones, and my own medals stay as they are', () => {
  const s = demoState(), mine = [{ ...s.people.flatMap((p) => p.medals)[0], id: 'x', name: 'HYROX Dallas' }];
  const old = { ...s, medals: mine, people: s.people.map((p) => ({ ...p, medals: p.medals.map((m) => ({ ...m, name: m.type === 'hyrox' ? 'HYROX Dallas' : m.type === 'full' ? 'Ironman Lake Placid' : m.name })) })) };
  assert.ok(old.people.some((p) => p.medals.some((m) => BRANDS.test(m.name))));
  assert.deepEqual(renamed(old).people, s.people); assert.equal(renamed(old).medals[0].name, 'HYROX Dallas');
});

test('every race still has a name of its own, short enough for the map and the server', () => {
  assert.equal(new Set(RACES.map((r) => r.name)).size, RACES.length);
  for (const r of RACES) assert.ok(r.name.length <= 50 && r.label.length >= 2 && r.label.length <= 16, `${r.name}, ${r.label}`);
  // With a plain name, the official site is how people check which race it is.
  for (const r of RACES) if (alsoTyped(r)) assert.ok(r.site, r.name);
});

test('typing the name you know still finds the race', () => {
  assert.deepEqual(find('hyrox chicago'), ['hx-chi']); assert.deepEqual(find('HYROX'), find('hybrid'));
  assert.ok(find('ironman').length === 64 && find('iron man lake placid').join() === 'tr-lak' && find('70.3 boulder').join() === 'tr-bou');
  assert.deepEqual(find('eagleman'), ['tr-eag']); assert.deepEqual(find('tough mudder austin'), ['ob-tau']); assert.deepEqual(find('spartan big bear'), ['ob-big']);
  for (const roll of ['rock n roll', 'rock ’n’ roll', "rock 'n' roll", 'rock and roll', 'Rock & Roll']) assert.deepEqual(find(`${roll} nashville`), ['ha-nas'], roll);
  assert.deepEqual(find('disney').sort(), ['ha-dis', 'ha-pri', 'ma-wdw']); assert.deepEqual(find('utmb').sort(), ['ul-can', 'ul-utm']);
  // A race somebody added is found by its own name, also when an old copy of it has no site
  const mine = { id: 'added-x', type: 'half', name: 'Backyard Half', label: 'Backyard', city: 'Denver, CO', start: '2027-08-01', end: '', lat: 39, lon: -104, dist: '' } as unknown as (typeof RACES)[number];
  assert.deepEqual(['backyard', 'hyrox backyard'].map((q) => searchRaces({ ...demoState(), added: [mine] }, q, 'all', NOW).map((r) => r.id)), [['added-x'], []]);
  // and nothing else
  assert.ok(!find('boston').some((id) => id.startsWith('hx-')) && alsoTyped(RACES.find((r) => r.id === 'ma-bos')!) === '');
});
