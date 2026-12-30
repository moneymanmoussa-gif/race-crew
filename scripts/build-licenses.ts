/// <reference types="node" />
// Writes src/lib/licenses.ts: who wrote the open source code inside the iPhone app. Run it after adding or updating packages:
//   npx expo export -p ios --source-maps --output-dir /tmp/ios
//   npx tsx scripts/build-licenses.ts /tmp/ios/_expo/static/js/ios/*.map
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..'), read = (...p: string[]) => readFileSync(join(root, ...p), 'utf8');
const map = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { sources?: string[]; sections?: { map: { sources: string[] } }[] };
const sources = map.sources ?? map.sections!.flatMap((x) => x.map.sources);
// What ends up in the bundle, and the packages with native code of their own
const names = new Set(Object.keys(JSON.parse(read('package.json')).dependencies));
for (const source of sources) { const hit = [...source.matchAll(/node_modules\/((?:@[^/]+\/)?[^/]+)/g)].pop(); if (hit) names.add(hit[1]); }

const OK = ['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MIT AND OFL-1.1'];
const list: Record<string, [name: string, notice: string][]> = {};
for (const name of [...names].sort()) {
  const dir = join(root, 'node_modules', name);
  // Build tools that never reach a phone
  if (!existsSync(join(dir, 'package.json')) || name === 'react-native-web') continue;
  const { license, author } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  if (!OK.includes(license)) throw new Error(`${name} has the license ${license}. Check what it asks for before shipping it.`);
  const file = readdirSync(dir).find((f) => /^licen[sc]e/i.test(f)), text = file ? readFileSync(join(dir, file), 'utf8') : '';
  const notice = (/^.*copyright (?:\(c\)|©|\d).*$/im.exec(text)?.[0] ?? '').replace(/^[\s*#/]+/, '').trim();
  const by = typeof author === 'string' ? author.replace(/\s*[<(].*$/, '') : author?.name;
  (list[license] ??= []).push([name, notice || (/^@?(expo|react-native)/.test(name) ? 'Copyright (c) Expo and Meta Platforms, Inc. and affiliates' : `By ${by ?? 'its contributors'}`)]);
}
const quote = (x: string) => `'${x.replace(/\\/g, '\\\\').replace(/'/g, '’')}'`;
writeFileSync(join(root, 'src/lib/licenses.ts'), `// Written by scripts/build-licenses.ts. Do not edit by hand.
export const PACKAGES: [license: string, packages: [name: string, notice: string][]][] = [
${Object.entries(list).map(([k, v]) => `  [${quote(k)}, [\n${v.map(([n, c]) => `    [${quote(n)}, ${quote(c)}],`).join('\n')}\n  ]],`).join('\n')}
];
`);
console.log(Object.entries(list).map(([k, v]) => `${k}: ${v.length}`).join(', '));
