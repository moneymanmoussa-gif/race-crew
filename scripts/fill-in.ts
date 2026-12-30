/// <reference types="node" />
// Fills in every blank that is waiting for the company, on the website, on the App Store page and in the iPhone build. All at once, or a few at a time:
//   npm run fill-in -- name="Race Crew LLC" address="1 Main Street, Denver, CO 80202" email=help@example.com state=Colorado answer="2 working days" site=https://example.com
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

export const BLANKS: Record<string, string> = {
  name: 'name to be added before launch', address: 'postal address to be added before launch', email: 'email address to be added before launch',
  state: 'state to be added by your lawyer', answer: 'time you can keep, such as 2 working days',
};
export const NO_SITE = 'https://site-to-be-added.example';
const html = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function fillIn(facts: Record<string, string>, root = '.') {
  const edit = (file: string, change: (text: string) => string) => { const was = readFileSync(`${root}/${file}`, 'utf8'), now = change(was); if (now !== was) { writeFileSync(`${root}/${file}`, now); console.log(`Changed ${file}`); } };
  if (facts.site && !/^https:\/\/[^\s/]+\.[^\s/]+(\/[^\s]*)?$/.test(facts.site)) throw new Error('The website’s address starts with https://');
  if (facts.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(facts.email)) throw new Error('That is not an email address');
  const site = facts.site?.replace(/\/+$/, '');
  for (const page of readdirSync(`${root}/site`).filter((f) => f.endsWith('.html')))
    edit(`site/${page}`, (t) => Object.entries(BLANKS).reduce((x, [key, blank]) => (facts[key] ? x.replaceAll(`<span class="blank">${blank}</span>`, html(facts[key])) : x), t));
  edit('store.config.json', (t) => { const x = site ? t.replaceAll(NO_SITE, site) : t; return facts.name ? x.replace(BLANKS.name, JSON.stringify(facts.name).slice(1, -1)) : x; });
  edit('eas.json', (t) => {
    const x = JSON.parse(t), env = x.build.live.env;
    if (site) env.EXPO_PUBLIC_SITE_URL = site;
    if (facts.email) env.EXPO_PUBLIC_SUPPORT_EMAIL = facts.email;
    return JSON.stringify(x, null, 2) + (t.endsWith('\n') ? '\n' : '');
  });
}

if (process.argv[1]?.includes('fill-in')) {
  const facts = Object.fromEntries(process.argv.slice(2).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1).trim()]));
  const wrong = Object.keys(facts).filter((k) => !(k in BLANKS) && k !== 'site');
  if (wrong.length || !Object.keys(facts).length) { console.error(`Say what to fill in: ${[...Object.keys(BLANKS), 'site'].map((k) => `${k}="..."`).join(' ')}`); process.exit(1); }
  fillIn(facts);
  console.log('Done. Look at the pages in site, then run: npm run launch-check');
}
