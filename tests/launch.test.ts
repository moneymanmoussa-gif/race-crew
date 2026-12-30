/// <reference types="node" />
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { fillIn } from '../scripts/fill-in';
import { BRANDS, checks } from '../scripts/launch-check';

test('everything for the App Store that does not wait for the company is ready', () => {
  assert.deepEqual(checks('.', new Date(2026, 11, 30)).filter((c) => !c.ok && !c.waits), []);
});

test('no race brand is on the website, where it would look like advertising', () => {
  // Drawings are long lists of numbers, so only the words count
  for (const f of readdirSync('site').filter((x) => x.endsWith('.html'))) assert.doesNotMatch(readFileSync(join('site', f), 'utf8').replace(/<(svg|style)[\s\S]*?<\/\1>/g, '').replace(/https?:\/\/[^\s"<]+/g, ''), BRANDS, f);
});

test('one command fills in every blank, on the website, the App Store page and in the app', () => {
  const root = mkdtempSync(join(tmpdir(), 'race-crew-'));
  for (const f of ['site', 'store', 'docs', 'assets', 'supabase', 'app.json', 'eas.json', 'store.config.json']) cpSync(f, join(root, f), { recursive: true });
  const log = console.log; console.log = () => {};
  try { fillIn({ name: 'Smith & Sons "Race" LLC', address: '1 Main Street, Denver, CO 80202', email: 'help@racecrew.test', state: 'Colorado', answer: '2 working days', site: 'https://racecrew.test/' }, root); } finally { console.log = log; }
  const left = checks(root, new Date(2026, 11, 30)).filter((c) => !c.ok).map((c) => c.name);
  assert.ok(left.every((x) => /lawyer|live database/.test(x)), left.join());
  const read = (f: string) => readFileSync(join(root, f), 'utf8');
  assert.match(read('site/privacy.html'), /Race Crew is run by Smith &amp; Sons "Race" LLC\./);
  assert.equal(JSON.parse(read('store.config.json')).apple.copyright, '2027 Smith & Sons "Race" LLC'); assert.equal(JSON.parse(read('store.config.json')).apple.info['en-US'].privacyPolicyUrl, 'https://racecrew.test/privacy.html');
  assert.deepEqual([JSON.parse(read('eas.json')).build.live.env.EXPO_PUBLIC_SITE_URL, JSON.parse(read('eas.json')).build.live.env.EXPO_PUBLIC_SUPPORT_EMAIL], ['https://racecrew.test', 'help@racecrew.test']);
  assert.throws(() => fillIn({ site: 'racecrew.test' }, root), /https/); assert.throws(() => fillIn({ email: 'help' }, root), /email/);
});
