import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TYPES, type Medal, type RaceType, type Rank, type State } from '../src/lib/types';
import { demoState } from '../src/lib/sample';
import { BAR, EXAMPLE, hang, hung, LISTED, LOOP, totals, WALL, wallMessage } from '../src/lib/wall';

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
  assert.deepEqual(hung(s).map((m) => m.id), [open.id, secret.id]);
});

test('the newest hangs first, with the city of its race for the drawing', () => {
  const old = medal('marathon', 4, '2021-10-11', 9000), mid = medal('half', 1, '2024-04-19', 6000), last = medal('marathon', 1, '2026-04-20', 16000, { race: 'ma-bos' });
  assert.deepEqual(hung(having(mid, old, last)).map((m) => [m.id, m.city]), [[last.id, 'Boston, MA'], [mid.id, undefined], [old.id, undefined]]);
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
    for (const lines of many <= LISTED ? [many] : [1, 2, 3, 4, 5, 6, 7]) {
      const { bars, spots, list } = hang(many, lines), at = `${many} medals, ${lines} lines`;
      assert.equal(spots.length, many, at);
      assert.equal(bars[0], BAR.y + BAR.thick, at);
      assert.ok(list.y + Math.ceil(lines / list.columns) * list.tall <= WALL.h - 30, `${at}: the list runs into the name of the app`);
      for (const s of spots) {
        const below = bars.find((y) => y > s.y) ?? list.y - 8;
        assert.ok(s.x - s.size / 2 >= 8 && s.x + s.size / 2 <= WALL.w - 8, `${at}: sticks out at the side`);
        assert.ok(s.y + s.long + s.size * (1 + LOOP) <= below, `${at}: runs into what is below it`);
        assert.ok(s.size > 14 && s.long > s.size * 0.25, `${at}: size ${s.size}, ribbon ${s.long}`);
        assert.ok(s.seen[0] >= 0 && s.seen[1] <= s.long && s.seen[1] >= s.seen[0], at);
      }
    }
  }
});

test('the name on a medal is never behind another medal', () => {
  for (let many = 2; many <= 80; many++) {
    const { spots } = hang(many, many <= LISTED ? many : 5);
    for (const s of spots) for (const o of spots) {
      // Shorter ribbons hang in front. A plate is at two thirds of the way down, a little narrower than its medal.
      if (o === s || o.y !== s.y || o.long >= s.long) continue;
      const plate = s.long + s.size * 0.66, low = o.long + o.size;
      assert.ok(Math.abs(o.x - s.x) >= (o.size + s.size * 0.7) / 2 - s.size * 0.06 || low <= plate, `${many}: covered`);
    }
  }
});

test('the example is made up, looks full, and is not mine', () => {
  assert.ok(EXAMPLE.length > 6 && new Set(EXAMPLE.map((m) => m.id)).size === EXAMPLE.length);
  assert.ok(EXAMPLE.every((m) => !/hyrox|ironman|spartan|70\.3|boston|chicago/i.test(m.name)), 'no real event names');
  assert.deepEqual([...EXAMPLE].sort((a, b) => b.date.localeCompare(a.date)).map((m) => m.id), EXAMPLE.map((m) => m.id), 'newest first, like a real wall');
  assert.deepEqual(hung(demoState()), []);
});
