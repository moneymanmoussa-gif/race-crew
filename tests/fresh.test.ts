/// <reference types="node" />
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

// The race list ends in December 2027, so this looks through to that autumn.
test('the demo makes sense on any day until new races are due', () => {
  const day = 864e5, end = +new Date(2027, 8, 15), left = Math.max(0, Math.floor((end - Date.now()) / day));
  for (const ahead of [0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => Math.round(x * left))) {
    const shift = `const D=Date;globalThis.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+${ahead * day})}static now(){return D.now()+${ahead * day}}};`;
    const run = spawnSync(process.execPath, ['--import', 'tsx', '--import', `data:text/javascript,${encodeURIComponent(shift)}`, join(__dirname, 'fresh-demo.ts')], { encoding: 'utf8' });
    assert.equal(run.status, 0, `${ahead} days ahead: ${run.stderr.split('\n').find((l) => /Error/.test(l)) ?? run.stderr.slice(0, 300)}`);
  }
});
