/// <reference types="node" />
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { buildSite } from '../scripts/build-site';
import { fillIn } from '../scripts/fill-in';
import { CLUBS } from '../src/lib/clubs';
import { RACES } from '../src/lib/races';
import { LEVELS, TYPES } from '../src/lib/types';

const pagesIn = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.html')).sort();
/** Every link and picture leads somewhere, and no yellow gap is left */
function sound(dir: string) {
  for (const f of pagesIn(dir)) {
    const text = readFileSync(join(dir, f), 'utf8');
    assert.ok(!text.includes('class="blank"'), `${f} has a blank`);
    for (const [, to] of text.matchAll(/(?:href|src)="([^"]+)"/g)) if (!/^(https:|mailto:|#)/.test(to)) assert.ok(existsSync(join(dir, to.split('#')[0])), `${f} leads to ${to}`);
  }
}

test('the front page goes online alone first, and the rest once nothing is blank', () => {
  const root = mkdtempSync(join(tmpdir(), 'race-crew-site-'));
  for (const f of ['site', 'eas.json', 'store.config.json']) cpSync(f, join(root, f), { recursive: true });
  const log = console.log, front = () => readFileSync(join(root, 'dist/site/index.html'), 'utf8');
  buildSite(root);
  sound(join(root, 'dist/site')); assert.deepEqual(pagesIn(join(root, 'dist/site')), ['index.html']); assert.doesNotMatch(front(), /<nav|run by/);

  // The company exists, and the lawyer is still reading.
  const fill = (facts: Record<string, string>) => { console.log = () => {}; try { fillIn(facts, root); } finally { console.log = log; } };
  fill({ name: 'Smith & Sons LLC', email: 'help@racecrew.test' });
  buildSite(root);
  sound(join(root, 'dist/site')); assert.deepEqual(pagesIn(join(root, 'dist/site')), ['index.html']);
  assert.match(front(), /Race Crew is run by Smith &amp; Sons LLC\. Write to us at help@racecrew\.test\./);

  fill({ address: '1 Main Street, Denver, CO 80202', state: 'Colorado', answer: '2 working days' });
  for (const f of pagesIn(join(root, 'site'))) { const at = join(root, 'site', f); writeFileSync(at, readFileSync(at, 'utf8').replace(/ ?<span class="blank">Draft[^<]*<\/span>/g, '')); }
  assert.deepEqual(buildSite(root).waiting, []);
  sound(join(root, 'dist/site')); assert.deepEqual(pagesIn(join(root, 'dist/site')), pagesIn('site')); assert.match(front(), /<a href="privacy\.html">/);
});

test('the numbers on the front page are the real ones', () => {
  const text = readFileSync('site/index.html', 'utf8'), cities = new Set(CLUBS.map((c) => c.city)).size;
  assert.ok(text.includes(`<b>${RACES.length}</b>races to pick from`), `${RACES.length} races`);
  assert.ok(text.includes(`<b>${Object.keys(TYPES).length * LEVELS.length}</b>training plans`), `${Object.keys(TYPES).length * LEVELS.length} plans`);
  assert.ok(text.includes(`<b>${CLUBS.length}</b>run clubs in ${cities} cities`) && text.includes(`<li>${CLUBS.length} run clubs in ${cities} cities</li>`), `${CLUBS.length} clubs in ${cities} cities`);
});
