/// <reference types="node" />
// Says what is still missing before Race Crew can go to Apple. Run: npm run launch-check
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { RACES } from '../src/lib/races';
import { BLANKS, NO_SITE } from './fill-in';

/** The width and height of a JPEG */
export function sizeOf(file: string): [number, number] {
  const b = readFileSync(file);
  for (let i = 2; i < b.length - 9; ) {
    if (b[i] !== 0xff) return [0, 0];
    const kind = b[i + 1];
    if (kind >= 0xc0 && kind <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [0, 0];
}

/** Brands that stay off the App Store page and the website. In the app they are only in the small print of a race page. */
export const BRANDS = /hyrox|iron ?man|\b70\.3|140\.6|spartan|mudder|rock.{0,4}n.{0,3} ?roll|disney|\butmb\b|strava/i;

/** Sizes Apple takes for a large and a medium iPhone, upright */
export const SIZES: Record<string, string[]> = { APP_IPHONE_67: ['1320x2868', '1290x2796', '1260x2736'], APP_IPHONE_61: ['1206x2622', '1179x2556'] };

export type Check = { name: string; ok: boolean; how: string; /** Waits for the company, the website or the live database, so the code alone can’t make it true */ waits?: boolean };
export function checks(root = '.', now = new Date()): Check[] {
  const read = (f: string) => readFileSync(`${root}/${f}`, 'utf8'), json = (f: string) => JSON.parse(read(f));
  const app = json('app.json').expo, env = json('eas.json').build.live.env, store = json('store.config.json').apple, page = store.info['en-US'], text = read('store.config.json');
  const pages = readdirSync(`${root}/site`).filter((f) => f.endsWith('.html')).map((f) => read(`site/${f}`)), blanks = Object.values(BLANKS).reduce((n, x) => n + pages.join('').split(`>${x}<`).length - 1, 0);
  const icon = readFileSync(`${root}/${app.icon}`), setup = read('docs/accounts-setup.md'), live = /up to `(\d{4})`/.exec(setup)?.[1], newest = readdirSync(`${root}/supabase/migrations`).map((f) => f.slice(0, 4)).sort().pop();
  const soon = RACES.filter((r) => r.start > now.toISOString().slice(0, 10)).length, words = [page.title, page.subtitle, page.promoText, page.description, ...page.keywords].join(' ');
  const pictures = Object.entries(page.screenshots as Record<string, string[]>);
  return [
    { name: 'The website’s blanks are filled in', ok: !blanks, how: `${blanks} left. Run npm run fill-in, see docs/launch-steps.md`, waits: true },
    { name: 'A lawyer has read the terms', ok: !pages.some((p) => /Draft: have a lawyer/.test(p)), how: 'Take the word Draft off site/terms.html afterwards', waits: true },
    { name: 'The app knows the website’s address', ok: /^https:\/\/(?!.*\.example)/.test(env.EXPO_PUBLIC_SITE_URL ?? ''), how: 'Run npm run fill-in with site=', waits: true },
    { name: 'The app knows your support email', ok: /.@./.test(env.EXPO_PUBLIC_SUPPORT_EMAIL ?? ''), how: 'Run npm run fill-in with email=. Apple wants a way to reach you inside the app', waits: true },
    { name: 'The App Store page has your website and company', ok: !text.includes(NO_SITE) && !text.includes(BLANKS.name), how: 'Run npm run fill-in with site= and name=', waits: true },
    { name: 'Every database file is on the live database', ok: live === newest && !setup.includes('Waiting to be run'), how: `It is at ${live}, and the newest file is ${newest}. See “Waiting to be run” in docs/accounts-setup.md`, waits: true },
    { name: 'The App Store texts fit', ok: page.title.length <= 30 && page.subtitle.length <= 30 && page.promoText.length <= 170 && page.description.length <= 4000 && Buffer.byteLength(page.keywords.join(',')) <= 100 && page.keywords.every((k: string) => k.length > 2), how: 'Name and subtitle 30, promotion 170, description 4000, keywords 100 together' },
    { name: 'No race brand on the App Store page', ok: !BRANDS.test(words), how: 'Say hybrid race, full triathlon and so on' },
    { name: 'The App Store pictures are the right size', ok: pictures.length > 0 && pictures.every(([kind, list]) => list.length > 0 && list.length <= 10 && list.every((f) => existsSync(`${root}/${f}`) && SIZES[kind]?.includes(sizeOf(`${root}/${f}`).join('x')))), how: 'See store and docs/app-store-listing.md' },
    { name: 'The icon is 1024 by 1024, without see-through parts', ok: icon.readUInt32BE(16) === 1024 && icon.readUInt32BE(20) === 1024 && icon[25] === 2, how: `Check ${app.icon}` },
    { name: 'The version is the same everywhere', ok: app.version === store.version, how: 'app.json and store.config.json' },
    { name: 'There are races to pick from', ok: soon >= 100, how: `${soon} left. Add next year’s races to src/lib/races.ts` },
  ];
}

if (process.argv[1]?.includes('launch-check')) {
  const all = checks(), left = all.filter((c) => !c.ok);
  for (const c of all) console.log(`${c.ok ? '✓' : '✗'} ${c.name}${c.ok ? '' : `\n    ${c.how}`}`);
  console.log(left.length ? `\n${left.length} to go.` : '\nEverything this can check is ready.');
  console.log('It can’t see your Apple and Expo accounts, a real iPhone, or whether the race dates are right. Those are in docs/launch-steps.md.');
  process.exit(left.length ? 1 : 0);
}
