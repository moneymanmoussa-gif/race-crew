// Turns the browser build into a page that works inside Claude. Usage: node pack.mjs <build folder> <page folder>
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), [from, to] = process.argv.slice(2);
const only = (dir, end) => { const f = readdirSync(join(from, dir)).filter((n) => n.endsWith(end)); if (f.length !== 1) throw Error(`${f.length} ${end} files in ${dir}, expected 1`); return readFileSync(join(from, dir, f[0]), 'utf8'); };
let js = only('_expo/static/js/web', '.js');

const swap = (a, b, least) => { const n = js.split(a).length - 1; if (n < least) throw Error(`"${a}" is there ${n} times, expected at least ${least}`); js = js.replaceAll(a, b); };
swap('window.location', 'window.rcLocation', 10);
swap('window.history', 'window.rcHistory', 4);

// Fonts and pictures travel inside the script. Of the letters, only the weights the app uses.
const USED = /MaterialSymbols_400Regular|BarlowCondensed_700Bold\.|BarlowCondensed_800ExtraBold_Italic|\.png$/, kinds = { ttf: 'font/ttf', png: 'image/png' };
let kept = 0;
js = js.replace(/"(\/assets\/[^"]+\.(ttf|png))"/g, (_, path, kind) => {
  if (!USED.test(path)) return '""';
  kept++;
  return `"data:${kinds[kind]};base64,${readFileSync(join(from, path)).toString('base64')}"`;
});
// "/_expo/loaders" is for apps with their own server, which this is not.
if (/["'`]\/(assets|_expo(?!\/loaders))\//.test(js)) throw Error('Something still loads from the top of the site');

if (kept < 3 || !js.includes('Your medal wall')) throw Error('Most of the app is missing from this build');
const css = only('_expo/static/css', '.css');

mkdirSync(to, { recursive: true });
writeFileSync(join(to, 'race-crew.js'), js);
writeFileSync(join(to, 'app.html'), readFileSync(join(here, 'frame.html'), 'utf8').replace('<!--app css-->', `<style>${css}</style>`));
for (const f of ['index.html', 'frame.js']) copyFileSync(join(here, f), join(to, f));
console.log(`Packed: ${(js.length / 1e6).toFixed(1)} MB, ${kept} fonts and pictures`);
