import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TYPES, type Medal, type RaceType, type Rank, type State } from '../src/lib/types';
import { demoState } from '../src/lib/sample';
import { EXAMPLE, hang, hung, totals, WALL, wallMessage, years } from '../src/lib/wall';

let n = 0;
const medal = (type: RaceType, rank: Rank, date: string, secs: number | null = null, more: Partial<Medal> = {}): Medal =>
  ({ id: `m${++n}`, type, rank, goal: rank, name: `${TYPES[type].name} ${n}`, date, secs, shown: true, verified: rank > 2, ...more });
const having = (...medals: Medal[]): State => ({ ...demoState(), medals });

test('hidden medals and private races never get on the wall', () => {
  const open = medal('marathon', 2, '2026-10-11', 13000);
  const hidden = medal('half', 2, '2026-04-19', 6000, { shown: false });
  const secret = medal('half', 3, '2026-05-01', 5800, { race: 'my-secret' });
  const s = having(open, hidden, secret);
  s.added = [{ id: 'my-secret', type: 'half', name: 'Work Relay', label: 'Work', city: 'Denver', start: '2026-05-01', lat: 0, lon: 0, dist: '', private: true } as unknown as State['added'][number]];
  assert.deepEqual(hung(s).map((m) => m.id), [open.id]);
  // The same race in the open is fine.
  s.added = s.added.map((r) => ({ ...r, private: false }));
  assert.deepEqual(hung(s).map((m) => m.id), [secret.id, open.id]);
});

test('the best metal hangs first, and the best of each kind before the rest', () => {
  const slow = medal('marathon', 2, '2026-10-11', 14000), fast = medal('marathon', 2, '2024-10-13', 12500), half = medal('half', 2, '2022-04-19', 6000), gold = medal('hyrox', 3, '2021-01-01', 4200), first = medal('half', 1, '2026-12-01', 8000);
  assert.deepEqual(hung(having(first, slow, half, fast, gold)).map((m) => m.id), [gold.id, fast.id, half.id, slow.id, first.id]);
});

test('courses without time ranks take the metal of the whole kind, counting only what is on the wall', () => {
  const three = ['2024-01-01', '2025-01-01', '2026-01-01'].map((d) => medal('ultra', 1, d));
  assert.deepEqual(hung(having(...three)).map((m) => m.rank), [2, 2, 2]);
  assert.deepEqual(hung(having(three[0], three[1], { ...three[2], shown: false })).map((m) => m.rank), [1, 1]);
});

test('the numbers below: best time per kind, or how many', () => {
  const list = hung(having(medal('marathon', 2, '2026-10-11', 14000), medal('marathon', 2, '2024-10-13', 12500), medal('obstacle', 1, '2025-06-01'), medal('half', 1, '2025-05-01')));
  assert.deepEqual(totals(list, true).map((t) => [t.n, t.kind, t.best]), [[2, 'marathons', 12500], [1, 'half marathon', 0], [1, 'obstacle race', 0]]);
  assert.ok(totals(list, false).every((t) => !t.best), 'no times when they are turned off');
  assert.equal(years(list), '2024 to 2026');
  assert.equal(years(list.slice(0, 1)), '2024');
  assert.equal(years([]), '');
});

test('the message counts what is on the picture and never gives a time away', () => {
  const one = [medal('half', 1, '2026-05-17', 6710, { name: 'Boulder Half' })];
  assert.equal(wallMessage(hung(having(...one))), 'My first medal is up: Boulder Half!');
  const more = hung(having(...one, medal('marathon', 2, '2026-10-11', 14000), medal('marathon', 2, '2024-10-13', 12500), medal('ultra', 1, '2023-10-13')));
  assert.equal(wallMessage(more), '4 races finished: 2 marathons, 1 half marathon and 1 ultra.');
  assert.equal(wallMessage(more.filter((m) => m.type === 'marathon')), '2 races finished: 2 marathons.');
  assert.match(wallMessage(more, 'K7Q2M'), /My Race Crew friend code is K7Q2M\.$/);
});

test('everything fits on the picture, from 1 medal to the 300 an account can hold', () => {
  for (let many = 1; many <= 300; many++) {
    for (let kinds = 1; kinds <= Math.min(many, 7); kinds++) {
      const { rails, board } = hang(many, kinds), at = `${many} medals of ${kinds} kinds`;
      assert.equal(rails.reduce((sum, r) => sum + r.xs.length, 0), many, at);
      let above = 150; // the bottom of the bib
      for (const r of rails) {
        assert.ok(r.y >= above, `${at}: a rail starts above the row before it ends`);
        assert.ok(r.xs[0] - r.size / 2 >= 10 && r.xs.at(-1)! + r.size / 2 <= WALL.w - 10, `${at}: medals stick out at the sides`);
        assert.ok(r.size > 8 && r.ribbon > 0 && r.size <= rails[0].size, `${at}: size ${r.size}`);
        // Medals with words under them must not run into each other.
        if (r.label && r.xs.length > 1) assert.ok(r.xs[1] - r.xs[0] >= r.size, `${at}: labels overlap`);
        above = r.y + r.ribbon + r.size + [0, 17, 39][r.label];
      }
      assert.ok(above <= board, `${at}: runs into the numbers (${above} > ${board})`);
      assert.ok(board + (many > 3 ? Math.ceil(kinds / 4) * 39 : 0) <= WALL.h - 34, `${at}: numbers run into the name of the app`);
    }
  }
});

test('the example is made up, looks full, and is not mine', () => {
  assert.ok(EXAMPLE.length > 6 && new Set(EXAMPLE.map((m) => m.id)).size === EXAMPLE.length);
  assert.ok(EXAMPLE.every((m) => !/hyrox|ironman|spartan|70\.3|boston|chicago/i.test(m.name)), 'no real event names');
  assert.deepEqual([...EXAMPLE].sort((a, b) => b.rank - a.rank).map((m) => m.rank), EXAMPLE.map((m) => m.rank), 'best first, like a real wall');
  assert.deepEqual(hung(demoState()), []);
});
