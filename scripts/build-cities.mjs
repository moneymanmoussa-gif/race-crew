/**
 * Writes src/lib/cities.ts: every city and town people can pick or look up, the ones most people mean first.
 *
 * Two sources: scripts/cities-first.json, the first 1,349 names, from Natural Earth (public domain). Someone may have picked one
 * of those as home, so they never change. Everything else is from GeoNames (geonames.org, CC BY 4.0, named on the credits page),
 * by way of the npm package all-the-cities.
 *
 * Run: npm i all-the-cities in an empty folder, then node scripts/build-cities.mjs <that folder>/node_modules/all-the-cities
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const all = createRequire(import.meta.url)(path.resolve(process.argv[2]));
const first = JSON.parse(fs.readFileSync('scripts/cities-first.json', 'utf8'));
const races = [...fs.readFileSync('src/lib/races.ts', 'utf8').matchAll(/"city":"([^"]+)".*?"lat":(-?[\d.]+),"lon":(-?[\d.]+)/g)].map((m) => [m[1], +m[2], +m[3]]);

const PROVINCES = { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', '10': 'QC', '11': 'SK', '12': 'YT', '13': 'NT', '14': 'NU' };
const LANDS = { GB: 'UK', AE: 'UAE', CZ: 'Czech Republic', HK: '', MO: '', BA: 'Bosnia', CD: 'DR Congo', CG: 'Congo', TR: 'Turkey', MM: 'Myanmar', PS: 'Palestine', CI: 'Ivory Coast' };
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const land = (code) => LANDS[code] ?? names.of(code);
const EUROPE = 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GR HR HU IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA XK'.split(' ');
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").toLowerCase();
const km = (a, b, c, d) => { const r = Math.PI / 180, h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

/** Small towns count in the US and Canada, where most races in the app are. Seats of a county are in whatever their size. */
const wanted = (c) => {
  const seat = /^PPL(A2?|C)$/.test(c.featureCode);
  if (/^PPL[XQHW]$/.test(c.featureCode)) return false; // part of a city, or nobody lives there now
  if (c.country === 'US') return c.population >= 2000 || seat;
  if (c.country === 'CA') return c.population >= 4000;
  if (['GB', 'IE', 'AU', 'NZ'].includes(c.country)) return c.population >= 10000;
  return c.population >= (EUROPE.includes(c.country) ? 40000 : 150000) || c.featureCode === 'PPLC';
};
/** Two names in one, as GeoNames writes some */
const ONE = { 'Gasteiz / Vitoria': 'Vitoria-Gasteiz', 'Donostia / San Sebastián': 'San Sebastián', 'Biel/Bienne': 'Biel' };
const label = (c) => {
  const name = (ONE[c.name] ?? c.name).replace(/\s+/g, ' ').replace(/ (City|Town)$/, (x) => (c.country === 'GB' ? '' : x)).trim();
  const tail = c.country === 'US' ? c.adminCode : c.country === 'CA' ? PROVINCES[c.adminCode] : land(c.country);
  return tail && tail !== name ? `${name}, ${tail}` : name;
};

const rows = first.cities.map(([name, lat, lon]) => ({ name, lat, lon, people: 0, us: false }));
const taken = new Map(rows.map((r) => [plain(r.name), r]));
// The first names leave out the state of a big city, so "Denver, CO" is known too.
for (const [city, state] of Object.entries(first.bare)) taken.set(plain(`${city}, ${state === 'United Kingdom' ? 'UK' : state}`), taken.get(plain(city)));

const big = [...all].sort((a, b) => b.population - a.population);
const near = (r, c, most) => km(r.lat, r.lon, c.loc.coordinates[1], c.loc.coordinates[0]) < most;
// How many people live in the ones we had, which decides what comes up first.
const grid = new Map();
for (const c of big) { const k = `${Math.round(c.loc.coordinates[1])} ${Math.round(c.loc.coordinates[0])}`; grid.set(k, [...(grid.get(k) ?? []), c]); }
for (const r of rows) {
  const spot = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => grid.get(`${Math.round(r.lat) + i} ${Math.round(r.lon) + j}`) ?? [])).filter((c) => near(r, c, 40));
  const word = plain(r.name.split(',')[0]);
  const c = spot.find((x) => plain(x.name) === word) ?? spot.find((x) => plain(x.name).startsWith(word) || word.startsWith(plain(x.name))) ?? spot.sort((a, b) => b.population - a.population)[0];
  r.people = c?.population ?? 20000; r.us = c?.country === 'US';
}
// The same town under another spelling: "Saint Paul" and "St. Paul", or "New York City" and "New York".
const bones = (name) => plain(name.split(',')[0]).replace(/\bst\.? /g, 'saint ').replace(/\bft\.? /g, 'fort ').replace(/\bmt\.? /g, 'mount ').replace(/ city$/, '').replace(/[^a-z0-9]/g, '');
const spots = new Map();
const note = (r) => { const k = bones(r.name); spots.set(k, [...(spots.get(k) ?? []), r]); };
rows.forEach(note);
const add = (name, lat, lon, people, us) => {
  if ((spots.get(bones(name)) ?? []).some((r) => km(r.lat, r.lon, lat, lon) < 25)) return;
  if (name.length > 40 || taken.has(plain(name)) || !/^[\p{L}\p{M} .,'’()/-]+$/u.test(name)) return;
  const r = { name, lat: +lat.toFixed(2), lon: +lon.toFixed(2), people, us };
  rows.push(r); taken.set(plain(name), r); note(r);
};
for (const c of big) if (wanted(c)) add(label(c), c.loc.coordinates[1], c.loc.coordinates[0], c.population, c.country === 'US');
// Every town with a race can be looked up, however small.
for (const [city, lat, lon] of races) if (/, /.test(city) && !/^Near |County/.test(city)) add(city, lat, lon, 1500, / [A-Z]{2}$/.test(city) && !/ (UK|ON|QC|BC|AB)$/.test(city));

// Most people here are in the US, so its cities count four times when two have the same name.
rows.sort((a, b) => b.people * (b.us ? 4 : 1) - a.people * (a.us ? 4 : 1));
const list = rows.map((r) => `${r.name}|${r.lat}|${r.lon}`).join('\n');
if (/[`\\$]/.test(list)) throw new Error('a name would break the file');
fs.writeFileSync('src/lib/cities.ts', `// Generated by scripts/build-cities.mjs from Natural Earth and GeoNames (CC BY 4.0). One place on each line with its latitude and longitude, the ones most people mean first.
const LIST = \`${list}\`;
/** Where every city and town is that people can pick or look up */
export const CITIES: Record<string, [number, number]> = {};
for (const line of LIST.split('\\n')) { const [name, lat, lon] = line.split('|'); CITIES[name] = [Number(lat), Number(lon)]; }
export const CITY_NAMES = Object.keys(CITIES);
/** Where the cities without a state in their name are. */
export const BARE: Record<string, string> = ${JSON.stringify(first.bare, null, 2)};
`);
console.log(rows.length, 'places,', rows.filter((r) => r.us).length, 'in the US');
