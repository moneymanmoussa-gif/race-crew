import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { INK } from '../src/lib/art/ink';
import { FACES, line, measure, sizeFor, spell, type Face } from '../src/lib/art/lettering';
import { medal, ribbon, SHAPES } from '../src/lib/art/medal';
import { drawn, lookOf } from '../src/lib/art/places';
import { SCENES, SKIES } from '../src/lib/art/scenes';
import { RACES } from '../src/lib/races';
import { TYPES, type RaceType, type Rank } from '../src/lib/types';

const BRANDS = /hyrox|iron ?man|70\.3|140\.6|spartan|mudder|savage|rock.{0,4}roll/i;
const race = (type: RaceType, name: string, date = '2026-05-01', city?: string) => lookOf({ type, name, date, city });

test('every race in the app has a drawing of its place, and its name fits on the medal', () => {
  assert.deepEqual([...new Set(RACES.filter((r) => !drawn(r.city)).map((r) => r.city))], [], 'add these cities to ROWS in src/lib/art/places.ts');
  for (const r of RACES) {
    const look = race(r.type, r.name, r.start, r.city);
    assert.ok(SCENES[look.scene], r.name);
    assert.ok(look.words.length > 1 && look.words !== 'FINISHER', r.name);
    assert.ok([...look.words].every((ch) => ch === ' ' || FACES[look.face].glyphs[ch]), `${look.words} in ${look.face}`);
    const size = sizeFor(look.face, look.words, 84, 8.1, 0.4);
    assert.ok(measure(look.face, look.words, size, 0.4) <= 84.01 && size > 4, `${look.words} is ${size}`);
  }
});

test('every drawing is made of the inks we have, and closes its shapes', () => {
  for (const [name, scene] of Object.entries(SCENES)) {
    assert.ok(INK[scene.sky] && INK[scene.land], name);
    for (const text of scene.draw) {
      const [, ink, d] = /^([a-z]+)(?:\/[\d.]+(?:\/[\d.,]+)?)? (M.+)$/s.exec(text) ?? [];
      assert.ok(INK[ink as keyof typeof INK], `${name}: ${text.slice(0, 30)}`);
      assert.doesNotMatch(d, /NaN|undefined|Infinity/, name);
    }
  }
  for (const [name, skies] of Object.entries(SKIES)) assert.ok(SCENES[name] && skies.every((x) => INK[x]), name);
});

test('no race brand is ever on a medal', () => {
  for (const r of RACES) assert.doesNotMatch(race(r.type, r.name, r.start, r.city).words, BRANDS, r.name);
  // Friends' medals and typed ones only have a name.
  for (const r of RACES) assert.doesNotMatch(race(r.type, r.name, r.start).words, BRANDS, r.name);
  for (const name of ['HYROX', 'Ironman', 'IRONMAN 70.3', 'Spartan Race', 'Tough Mudder', 'HYROX Championship Finals', 'Rock ’n’ Roll Half', 'Rock n Roll Marathon Series', 'Spartan Beast'])
    assert.equal(race('half', name).words, 'FINISHER', name);
  assert.equal(race('mid', 'IRONMAN 70.3 Oceanside').words, 'OCEANSIDE');
  assert.equal(race('hyrox', 'Hyrox Dallas 2025').words, 'DALLAS');
});

test('a name that says where the race is gets that place', () => {
  const at = (name: string) => { const l = race('half', name); return [l.words, l.scene]; };
  assert.deepEqual(at('Virginia Beach Half'), ['VIRGINIA BEACH', 'wave']);
  assert.deepEqual(at('Berlin Marathon'), ['BERLIN', 'gate']);
  assert.deepEqual(at('Lakeside Half Marathon'), ['LAKESIDE', 'lake']);
  assert.deepEqual(at('Nice Easy 10k'), ['NICE EASY', 'road']);
  assert.deepEqual(at('Turkey Trot'), ['TURKEY TROT', 'road']);
  // The same race looks the same on my wall and on a friend's profile.
  for (const r of RACES) assert.deepEqual(race(r.type, r.name, r.start), race(r.type, r.name, r.start, RACES.find((x) => x.name === r.name)!.city), r.name);
});

test('a race somebody added goes by its own name, with the nearest city as a second choice', () => {
  const at = (name: string) => { const l = race('half', name, '2027-02-28', 'Denver, CO'); return [l.words, l.scene]; };
  assert.deepEqual(at('Riverbend Half'), ['RIVERBEND', 'archbridge']);
  assert.deepEqual(at('Moab Half'), ['MOAB', 'arch']);
  assert.deepEqual(at('Turkey Trot'), ['TURKEY TROT', 'peaks']);
  assert.deepEqual(at('Half'), ['DENVER', 'peaks']);
  assert.deepEqual(at(''), ['DENVER', 'peaks']);
  assert.deepEqual(at('HYROX'), ['DENVER', 'peaks']);
  // One that is in the app keeps its city.
  assert.deepEqual([race('marathon', 'Boston Marathon', '2027-04-19', 'Boston, MA').words], ['BOSTON']);
});

test('every year of a race has its own look, and it never changes by itself', () => {
  const years = ['2024', '2025', '2026', '2027'].map((y) => race('marathon', 'Chicago Marathon', `${y}-10-10`));
  assert.equal(new Set(years.map((l) => `${l.sky} ${l.cloth} ${l.stripe}`)).size, 4);
  assert.deepEqual(race('marathon', 'Chicago Marathon', '2026-10-11'), race('marathon', 'Chicago Marathon', '2026-10-10'));
  assert.ok(years.every((l) => l.plate !== l.sky));
});

test('strange names never break a medal', () => {
  for (const name of ['', ' ', '東京マラソン', 'سباق', '🏅🏅', '!!!', 'a', 'Łódź Maraton', 'Å', 'ÄÖÜß', "L'Étape", 'x'.repeat(50), 'The Really Very Long Name of a Small Town Half', '2026', '…', '$^*()[]{}|\\'])
    for (const type of Object.keys(TYPES) as RaceType[]) {
      const look = race(type, name, '2026-05-01');
      assert.ok(look.words.length > 0 && look.words.length <= 24, `${name}: ${look.words}`);
      for (const bare of [true, false]) {
        const art = medal(type, 1, look, '2026-05-01', bare);
        assert.doesNotMatch([...art.back, ...art.scene, art.ground, ...art.front, ...ribbon(look, '2026-05-01', 120)].map((p) => p.d).join(''), /NaN|undefined|Infinity/, name);
      }
    }
  assert.equal(race('marathon', 'Łódź Maraton').words, 'ŁÓDŹ MARATON');
  assert.equal(race('half', '東京マラソン').words, 'FINISHER');
});

test('letters: capitals with the accents a typeface has, plain ones otherwise', () => {
  assert.equal(spell('plain', 'São Paulo – Zoë'), 'SÃO PAULO - ZOË');
  assert.equal(spell('slab', 'Zoë Ōta'), 'ZOE OTA');
  assert.equal(spell('west', '  a   b '), 'A B');
  for (const face of Object.keys(FACES) as Face[]) for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.&'’-/:") assert.ok(line(face, ch, 20, 0, 0).startsWith('M'), `${face} ${ch}`);
  // Turned a quarter, words are as tall as they were wide.
  const ys = [...line('plain', 'BOSTON', 20, 0, 0, { turn: 90 }).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]));
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - measure('plain', 'BOSTON', 20)) < 3);
});

test('each kind of race has a shape, each metal a look, and small medals carry no words', () => {
  const look = race('marathon', 'Boston Marathon');
  for (const type of Object.keys(TYPES) as RaceType[]) {
    assert.ok(SHAPES[type].outline && SHAPES[type].field, type);
    for (const rank of [0, 1, 2, 3, 4] as Rank[]) assert.ok(medal(type, rank, look, '2026-04-20').front.length > medal(type, rank, look, '2026-04-20', true).front.length);
  }
  assert.equal(new Set([1, 2, 3, 4].map((rank) => medal('marathon', rank as Rank, look, '2026-04-20').back[2].fill)).size, 4);
});

test('every line of every drawing has as many numbers as it needs, so no phone stops halfway', () => {
  const need: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  for (const [name, scene] of Object.entries(SCENES)) for (const text of scene.draw) for (const [, kind, rest] of text.slice(text.indexOf(' ') + 1).matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).length, each = need[kind.toLowerCase()];
    assert.ok(each === undefined ? false : each ? n > 0 && n % each === 0 : n === 0, `${name}: ${kind}${rest}`);
  }
});
