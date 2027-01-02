/// <reference types="node" />
// Makes the folder to put online, dist/site: npm run site
// The other pages wait for the company and a lawyer. Until they have no blanks, the front page goes online alone, without links to them.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const BLANK = 'class="blank"', FRONT = 'index.html';

export function buildSite(root = '.', to = `${root}/dist/site`) {
  const pages = readdirSync(`${root}/site`).filter((f) => f.endsWith('.html')), read = (f: string) => readFileSync(`${root}/site/${f}`, 'utf8');
  const waiting = pages.filter((f) => f !== FRONT && read(f).includes(BLANK));
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  for (const f of ['style.css', 'img', 'fonts']) cpSync(`${root}/site/${f}`, `${to}/${f}`, { recursive: true });
  let front = read(FRONT);
  const nameless = front.includes(BLANK);
  // Who runs it is one line, so it is there completely or not at all.
  if (nameless) front = front.replace(/<p class="who">.*<\/p>\n/, '');
  if (waiting.length) {
    for (const f of pages) if (f !== FRONT) front = front.replaceAll(new RegExp(`<a href="${f}">[^<]*</a>`, 'g'), '');
    front = front.replace(/<nav[^>]*>\s*<\/nav>\n/, '');
  } else for (const f of pages) if (f !== FRONT) cpSync(`${root}/site/${f}`, `${to}/${f}`);
  if (front.includes(BLANK)) throw new Error('The front page still has a blank');
  writeFileSync(`${to}/${FRONT}`, front);
  return { to, waiting, nameless };
}

if (process.argv[1]?.includes('build-site')) {
  const { to, waiting, nameless } = buildSite();
  console.log(waiting.length ? `The front page alone is in ${to}. Still waiting: ${waiting.join(', ')}.` : `The whole website is in ${to}.`);
  if (nameless) console.log('It does not say who runs Race Crew yet. Apple looks for that: npm run fill-in -- name="..." email=...');
}
