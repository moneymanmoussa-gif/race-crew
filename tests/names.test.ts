import './clock';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { alsoTyped, plainly } from '../src/lib/also';
import { lookOf } from '../src/lib/art/places';
import { bibOf } from '../src/lib/bib';
import { CLUBS } from '../src/lib/clubs';
import { GEAR } from '../src/lib/gear';
import { LIBRARY, SOURCES } from '../src/lib/library';
import { similar } from '../src/lib/new-race';
import { RACES } from '../src/lib/races';
import { demoState } from '../src/lib/sample';
import { searchRaces } from '../src/lib/select';
import { FILTERS, TYPES, type Race } from '../src/lib/types';

const BRANDS = /hyrox|iron ?man|\b70\.3|140\.6|spartan|mudder|rock.{0,4}n.{0,3} ?roll|disney|\butmb\b/i;
const NOW = new Date(2026, 11, 25), by = (id: string) => RACES.find((r) => r.id === id)!;
const find = (q: string) => searchRaces(demoState(), q, 'all', NOW).map((r) => r.id);
/** Every piece of text in a thing, without ids, links and what an organizer calls a race */
const said = (x: unknown): string[] => (typeof x === 'string' ? (/^https?:/.test(x) ? [] : [x]) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (['id', 'type', 'url', 'race', 'item', 'filter', 'real'].includes(k) ? [] : said(v))) : []);

test('no brand of a race company is in anything people can read', () => {
  for (const [name, list] of Object.entries({ RACES, bibs: RACES.map(bibOf), CLUBS, GEAR, LIBRARY, SOURCES, TYPES, FILTERS: FILTERS.map(([, name]) => name), demo: demoState() }))
    // A few trail races are only found at an address with their organizer's name in it.
    for (const text of said(list)) if (!text.includes('|') && !/^(\w+\.)?utmb\.world$/.test(text)) assert.doesNotMatch(text, BRANDS, name);
});

test('no screen names one either', () => {
  const SHOWN = /HYROX|Hyrox|IRONMAN|Iron ?man|\b70\.3|Spartan\b|Mudder|[’']n[’'] Roll|Disney|UTMB/, root = join(__dirname, '..');
  const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|html)$/.test(f.name) ? [join(dir, f.name)] : []));
  const all = [...files('src'), ...files('site')]; assert.ok(all.length > 100);
  // The list of races has what their organizers call them, the next two only look for brands in what people type, and the last has coordinates.
  for (const file of all) if (!/lib\/(races|also|bib|cities)\.ts$/.test(file)) {
    // Notes for ourselves and web addresses are not shown.
    const text = readFileSync(join(root, file), 'utf8').replace(/https?:\/\/[^\s'"`]+|\$\{[A-Z0-9]+\}[^'"`]*/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
    assert.doesNotMatch(text, SHOWN, file);
  }
});

test('a race with a brand gets a plain name by itself, and keeps the real one for the small print', () => {
  const made = (name: string, label: string, id = 'xx-new') => { const r = plainly({ id, name, label, site: '' } as Race); return [r.name, r.label, r.real?.name]; };
  assert.deepEqual(made('HYROX Denver', 'Denver'), ['Denver Hybrid Race', 'Denver', 'HYROX Denver']);
  assert.deepEqual(made('IRONMAN Brazil', 'Brazil'), ['Brazil Full Triathlon', 'Brazil', 'IRONMAN Brazil']);
  assert.deepEqual(made('IRONMAN 70.3 Vichy', 'Vichy 70.3'), ['Vichy Half Triathlon', 'Vichy Half Tri', 'IRONMAN 70.3 Vichy']);
  assert.deepEqual(made('IRONMAN 70.3 Port Macquarie', 'Port Mac 70.3'), ['Port Macquarie Half Triathlon', 'Port Mac', 'IRONMAN 70.3 Port Macquarie'], 'the kind only where it fits');
  assert.deepEqual(made('Tough Mudder Dallas', 'TM Dallas'), ['Dallas Mud Run', 'Dallas Mud Run', 'Tough Mudder Dallas']);
  assert.deepEqual(made('Boston Marathon', 'Boston'), ['Boston Marathon', 'Boston', undefined]);
  assert.deepEqual([by('hx-chi').name, by('hx-chi').site, by('hx-chi').real], ['Chicago Hybrid Race', '', { name: 'HYROX Chicago', site: 'hyrox.com' }]);
  assert.ok(RACES.filter((r) => r.real).length > 170 && RACES.every((r) => !r.real || BRANDS.test(r.real.name)), 'only for races with a brand');
});

test('every race has a name of its own, short enough for the map and the server', () => {
  assert.equal(new Set(RACES.map((r) => r.name)).size, RACES.length);
  for (const r of RACES) assert.ok(r.name.length <= 50 && r.label.length >= 2 && r.label.length <= 16, `${r.name}, ${r.label}`);
});

test('typing the name you know still finds the race', () => {
  assert.deepEqual(find('hyrox chicago'), ['hx-chi']); assert.deepEqual(find('HYROX'), find('hybrid'));
  assert.deepEqual(find('ironman').sort(), RACES.filter((r) => r.real?.name.startsWith('IRONMAN')).map((r) => r.id).sort());
  assert.deepEqual(['iron man lake placid', '70.3 boulder', 'half ironman boulder', '140.6 lake placid'].map((q) => find(q).join()), ['tr-lak', 'tr-bou', 'tr-bou', 'tr-lak']);
  assert.deepEqual(['eagleman', 'musselman', 'tough mudder austin', 'spartan big bear', 'dodger stadium'].map((q) => find(q).join()), ['tr-eag', 'tr-mus', 'ob-tau', 'ob-big', 'ob-lad']);
  for (const roll of ['rock n roll', 'rock ’n’ roll', "rock 'n' roll", 'rock and roll', 'Rock & Roll']) assert.deepEqual(find(`${roll} nashville`), ['ha-nas'], roll);
  assert.deepEqual(find('disney').sort(), ['ha-dis', 'ha-pri', 'ma-wdw']); assert.deepEqual(find('rundisney princess'), ['ha-pri']); assert.ok(find('utmb').includes('ul-utm'));
  // and nothing else
  assert.ok(!find('boston').some((id) => id.startsWith('hx-')) && alsoTyped(by('ma-bos')) === '');
  // Someone who adds one we have is told, whichever way they write it.
  for (const [type, name, id] of [['hyrox', 'HYROX Chicago', 'hx-chi'], ['half', 'Rock n Roll Nashville', 'ha-nas'], ['mid', 'Eagleman 70.3', 'tr-eag']] as const)
    assert.equal(similar(demoState(), { type, name, city: '', start: '' }, NOW)[0]?.id, id, name);
});

test('a medal saved under the name an organizer uses looks the same as the race in the app', () => {
  for (const r of RACES) if (r.real) assert.deepEqual(lookOf({ type: r.type, name: r.real.name, date: r.start }), lookOf({ type: r.type, name: r.name, date: r.start, city: r.city }), r.name);
});
