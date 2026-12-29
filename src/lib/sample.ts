import { iso, monday, parse } from './dates';
import { planWeek } from './plan';
import { RACES } from './races';
import { EMPTY, type Act, type Challenge, type Extra, type ExtraKind, type Level, type Meet, type Medal, type Person, type Post, type RaceType, type Rank, type Stage, type State, type Workout } from './types';

// Made-up people for the demo, which is what runs when no server is set up. The real app never shows them.

type Raw = { id: string; name: string; home: string; level: Level; races: { race: string; stage: Stage }[]; done: Record<string, number> };
const RAW: Raw[] = [
  {"id":"maya","name":"Maya R.","home":"Salt Lake City","races":[{"race":"hx-phx","stage":2},{"race":"ha-zio","stage":1}],"level":0,"done":{"hx-phx":3,"ha-zio":3}},
  {"id":"theo","name":"Theo K.","home":"El Paso","races":[{"race":"hx-phx","stage":2},{"race":"ma-aus","stage":1}],"level":1,"done":{"hx-phx":4,"ma-aus":4}},
  {"id":"priya","name":"Priya S.","home":"Dallas","races":[{"race":"hx-phx","stage":1},{"race":"tr-tex","stage":2}],"level":0,"done":{"hx-phx":2,"tr-tex":2}},
  {"id":"marcus","name":"Marcus W.","home":"Los Angeles","races":[{"race":"hx-phx","stage":1},{"race":"ma-lax","stage":2}],"level":0,"done":{"hx-phx":0,"ma-lax":0}},
  {"id":"sofia","name":"Sofia D.","home":"San Diego","races":[{"race":"hx-phx","stage":2},{"race":"hx-san","stage":2}],"level":1,"done":{"hx-phx":4,"hx-san":4}},
  {"id":"jonah","name":"Jonah B.","home":"Seattle","races":[{"race":"hx-pdx","stage":2},{"race":"tr-sac","stage":1}],"level":0,"done":{"hx-pdx":3,"tr-sac":3}},
  {"id":"aisha","name":"Aisha M.","home":"Atlanta","races":[{"race":"ob-atl","stage":2},{"race":"hx-mia","stage":1}],"level":0,"done":{"ob-atl":4,"hx-mia":4}},
  {"id":"ben","name":"Ben C.","home":"Boston","races":[{"race":"ma-bos","stage":2},{"race":"tr-lak","stage":1}],"level":0,"done":{"ma-bos":5,"tr-lak":5}},
  {"id":"lucia","name":"Lucía G.","home":"Mexico City","races":[{"race":"hx-pue","stage":2},{"race":"ma-nyc","stage":0}],"level":0,"done":{"hx-pue":3,"ma-nyc":3}},
  {"id":"kenji","name":"Kenji T.","home":"San Francisco","races":[{"race":"ma-tyo","stage":2},{"race":"ul-wes","stage":1}],"level":0,"done":{"ma-tyo":4,"ul-wes":4}},
  {"id":"hannah","name":"Hannah V.","home":"Minneapolis","races":[{"race":"ma-dul","stage":2},{"race":"hx-chi","stage":2}],"level":0,"done":{"ma-dul":4,"hx-chi":4}},
  {"id":"diego","name":"Diego P.","home":"Miami","races":[{"race":"hx-mia","stage":2},{"race":"tr-jax","stage":2}],"level":0,"done":{"hx-mia":1,"tr-jax":1}},
  {"id":"zoe","name":"Zoe L.","home":"New York","races":[{"race":"ma-nyc","stage":1},{"race":"tr-lak","stage":2},{"race":"ma-bos","stage":2}],"level":0,"done":{"ma-nyc":4,"tr-lak":4,"ma-bos":4}},
  {"id":"omar","name":"Omar F.","home":"Detroit","races":[{"race":"hx-chi","stage":2},{"race":"ma-chi","stage":1}],"level":0,"done":{"hx-chi":2,"ma-chi":2}},
  {"id":"grace","name":"Grace N.","home":"Nashville","races":[{"race":"ob-atl","stage":1},{"race":"ma-chi","stage":2}],"level":0,"done":{"ob-atl":3,"ma-chi":3}},
  {"id":"tyler","name":"Tyler J.","home":"Kansas City","races":[{"race":"tr-tul","stage":2},{"race":"ma-chi","stage":1}],"level":0,"done":{"tr-tul":3,"ma-chi":3}},
  {"id":"nina","name":"Nina H.","home":"Denver","races":[{"race":"ul-lea","stage":2},{"race":"ha-den","stage":2},{"race":"ob-cos","stage":1}],"level":0,"done":{"ul-lea":5,"ha-den":5,"ob-cos":5}},
  {"id":"sam","name":"Sam O.","home":"Billings","races":[{"race":"ul-lea","stage":1},{"race":"ob-cos","stage":2}],"level":0,"done":{"ul-lea":2,"ob-cos":2}},
  {"id":"ivy","name":"Ivy Z.","home":"Vancouver","races":[{"race":"hx-pdx","stage":2},{"race":"ma-syd","stage":0}],"level":0,"done":{"hx-pdx":4,"ma-syd":4}},
  {"id":"rafael","name":"Rafael A.","home":"Houston","races":[{"race":"tr-tex","stage":2},{"race":"ma-aus","stage":2}],"level":0,"done":{"tr-tex":4,"ma-aus":4}},
  {"id":"chloe","name":"Chloe E.","home":"London","races":[{"race":"ma-lon","stage":2},{"race":"ma-ber","stage":2},{"race":"ma-nyc","stage":1}],"level":0,"done":{"ma-lon":4,"ma-ber":4,"ma-nyc":4}},
  {"id":"andre","name":"Andre Y.","home":"Washington, DC","races":[{"race":"ma-mcm","stage":2},{"race":"ma-bos","stage":0}],"level":0,"done":{"ma-mcm":3,"ma-bos":3}},
  {"id":"mei","name":"Mei X.","home":"Toronto","races":[{"race":"tr-lak","stage":2},{"race":"hx-chi","stage":1}],"level":0,"done":{"tr-lak":4,"hx-chi":4}},
  {"id":"will","name":"Will Q.","home":"Charlotte","races":[{"race":"ob-atl","stage":2},{"race":"tr-jax","stage":1}],"level":0,"done":{"ob-atl":3,"tr-jax":3}},
  {"id":"tess","name":"Tess I.","home":"Boise","races":[{"race":"ul-wes","stage":2},{"race":"ul-har","stage":0}],"level":0,"done":{"ul-wes":5,"ul-har":5}},
  {"id":"leo","name":"Leo U.","home":"New Orleans","races":[{"race":"tr-tex","stage":1},{"race":"ob-atl","stage":1}],"level":0,"done":{"tr-tex":1,"ob-atl":1}},
];

const FRIENDS = ['maya', 'theo', 'sofia', 'nina', 'ben'];
const GEAR: Record<string, Person['gear']> = {
  maya: { 'hyrox|shoes': 'PUMA Velocity NITRO 4', 'half|shoes': 'ASICS Novablast 6' },
  theo: { 'hyrox|shoes': 'Saucony Endorphin Pro 5', 'marathon|shoes': 'Nike Alphafly 3', 'marathon|fuel': 'Maurten Gel 100' },
  sofia: { 'hyrox|shoes': 'Saucony Endorphin Pro 5', 'hyrox|knees': 'Old volleyball pads' },
  nina: { 'ultra|shoes': 'HOKA Speedgoat 7', 'ultra|vest': 'Salomon ADV Skin 12', 'ultra|light': 'Petzl Nao RL', 'half|shoes': 'ASICS Novablast 6' },
  ben: { 'marathon|shoes': 'ASICS Metaspeed Sky Tokyo', 'marathon|fuel': 'SiS Beta Fuel' },
  priya: { 'hyrox|shoes': 'HOKA Mach 6' },
};
const medal = (type: RaceType, name: string, date: string, secs: number | null, rank: Rank): Medal => ({ id: name + date, type, name, date, secs, rank, shown: true, verified: rank > 2 });
const MEDALS: Record<string, Medal[]> = {
  theo: [medal('hyrox', 'HYROX Dallas', '2026-11-14', 4131, 3), medal('hyrox', 'HYROX Houston', '2025-11-01', 4705, 2), medal('marathon', 'Chicago Marathon', '2025-10-12', 12890, 2)],
  ben: [medal('marathon', 'New York City Marathon', '2026-11-01', 9742, 4), medal('marathon', 'Boston Marathon', '2026-04-20', 9981, 3), medal('half', 'Brooklyn Half', '2026-05-16', 4702, 4), medal('full', 'Ironman Lake Placid', '2025-07-20', 36120, 3)],
  nina: [medal('ultra', 'Leadville 100', '2026-08-15', 102840, 1), medal('ultra', 'Black Canyon 100K', '2026-02-14', 48600, 1), medal('ultra', 'Javelina 100', '2025-10-25', 99000, 1), medal('half', 'Moab Half', '2025-11-02', 6920, 3)],
  maya: [medal('half', 'Austin Half', '2026-02-15', 8890, 1)],
  sofia: [medal('hyrox', 'HYROX Los Angeles', '2026-12-05', 5640, 2), medal('obstacle', 'Spartan Big Bear', '2026-06-06', null, 1)],
};
/** Seven earlier weeks for a friend: mostly on plan, with a dip here and there. */
const pastWeeks = (id: string, level: Level, races: Raw['races']) =>
  Object.fromEntries(races.flatMap(({ race: rid }) => {
    const race = RACES.find((r) => r.id === rid);
    return race ? [[rid, Object.fromEntries(Array.from({ length: 7 }, (_, i) => {
      const at = parse(monday());
      at.setDate(at.getDate() - (i + 1) * 7);
      return [iso(at), Math.max(0, planWeek(race, level, at).sessions.length - ((i * 3 + id.length + rid.length) % 5 === 0 ? 2 : 0))];
    }))]] : [];
  }));
const GOALS: Record<string, number> = { maya: 4, priya: 3 };
const log = (miles: number, min: number, feel: number, note: string | null = null): Workout => ({ meters: miles ? Math.round(miles * 1609.344) : null, secs: min * 60, feel, note });
const LOGS: Record<string, Record<string, Workout>> = {
  maya: { 'hx-phx|0': log(0, 38, 2), 'hx-phx|1': log(4, 37, 2, 'First time every rep felt even.') },
  theo: { 'hx-phx|1': log(4.5, 36, 3), 'hx-phx|2': log(0, 45, 3, 'The sled still hates me.') },
  sofia: { 'hx-phx|1': log(4, 34, 2), 'hx-phx|3': log(1.9, 24, 4) },
  nina: { 'ul-lea|0': log(5, 52, 1), 'ul-lea|3': log(12, 158, 2, 'Snow up high. Slow and happy.') },
};
const logsOf = (id: string, week: string) => Object.fromEntries(Object.entries(LOGS[id] ?? {}).map(([k, w]) => { const [race, i] = k.split('|'); return [`${race}|${week}|${i}`, w]; }));
const ago = (hours: number) => new Date(Date.now() - hours * 36e5);
const extra = (id: string, kind: ExtraKind, hours: number, w: Workout): Extra => ({ id, kind, day: iso(ago(hours)), log: w });
const EXTRAS: Record<string, Extra[]> = {
  ben: [extra('ben-swim', 'swim', 7, { meters: 1829, secs: 2100, feel: 1, note: 'Week off from running, not from the pool.' })],
  theo: [extra('theo-ride', 'ride', 30, log(18, 62, 2))],
};
const CLUBS_OF: Record<string, string[]> = { nina: ['den-trail', 'den-park'], maya: ['slc-pub'], sofia: ['san-ob'], ben: ['bos-srr'] };
const WINS: Record<string, number> = { theo: 2, sofia: 1 };
const PEOPLE: Person[] = RAW.map(({ level, ...p }) => ({
  ...p,
  races: p.races.map((r) => ({ ...r, level, goal: GOALS[p.id] ?? null })),
  history: pastWeeks(p.id, level, p.races),
  rests: p.id === 'ben' ? [monday()] : [],
  nudges: true,
  logs: logsOf(p.id, monday()),
  extras: EXTRAS[p.id] ?? [],
  wins: WINS[p.id] ?? 0,
  clubs: CLUBS_OF[p.id] ?? [],
  done: Object.fromEntries(Object.entries(p.done).map(([race, n]) => [race, Array.from({ length: n }, (_, i) => i)])),
  friend: FRIENDS.includes(p.id),
  gear: GEAR[p.id] ?? {},
  medals: MEDALS[p.id] ?? [],
}));

const FEED: { who: string; hours: number; item: (week: string) => string; fives: string[] }[] = [
  { who: 'theo', hours: 2, item: (w) => `done|hx-phx|${w}|2`, fives: ['maya', 'sofia'] },
  { who: 'ben', hours: 3, item: () => 'medal|marathon|4|New York City Marathon', fives: ['theo'] },
  { who: 'maya', hours: 5, item: () => 'race|ha-zio|1', fives: [] },
  { who: 'ben', hours: 7, item: () => 'extra|ben-swim|swim', fives: ['nina'] },
  { who: 'sofia', hours: 9, item: () => 'gear|hyrox|shoes|Saucony Endorphin Pro 5', fives: ['theo'] },
  { who: 'nina', hours: 12, item: () => 'club|den-park', fives: ['maya'] },
  { who: 'nina', hours: 20, item: (w) => `done|ul-lea|${w}|3`, fives: ['ben'] },
  { who: 'ben', hours: 27, item: () => 'race|ma-bos|2', fives: ['maya', 'theo', 'nina'] },
  { who: 'maya', hours: 31, item: (w) => `done|hx-phx|${w}|1`, fives: [] },
];

const POSTS: (Omit<Post, 'at'> & { hours: number })[] = [
  {"id":"hx-phx0","race":"hx-phx","who":"theo","text":"All four sessions done. The sled still hates me.","hours":2},
  {"id":"hx-phx1","race":"hx-phx","who":"sofia","text":"Anyone want to go doubles? My partner hurt a knee and I have the entry.","hours":5},
  {"id":"hx-phx2","race":"hx-phx","who":"maya","text":"Booked the rental near the venue. Two beds left if anyone wants in.","hours":24},
  {"id":"hx-phx3","race":"hx-phx","who":"priya","text":"First full run-through of all 8 stations. Went out far too fast.","hours":48},
  {"id":"ma-bos0","race":"ma-bos","who":"ben","text":"Ran the last six miles of the course today. Those hills are real.","hours":3},
  {"id":"ma-bos1","race":"ma-bos","who":"zoe","text":"Taking the train up on Saturday. Dinner on me if you beat my time.","hours":24},
  {"id":"hx-chi0","race":"hx-chi","who":"hannah","text":"Wall balls every single day from here to Chicago.","hours":4},
  {"id":"hx-chi1","race":"hx-chi","who":"omar","text":"Missed two sessions with a cold. Back at it tomorrow.","hours":24},
  {"id":"ul-lea0","race":"ul-lea","who":"nina","text":"Snowshoes on the upper trail this morning. Slow and happy.","hours":6},
  {"id":"tr-lak0","race":"tr-lak","who":"mei","text":"Indoor bike season is officially open.","hours":24},
  {"id":"tr-lak1","race":"tr-lak","who":"zoe","text":"Pool pass renewed. No more excuses.","hours":48},
  {"id":"ob-atl0","race":"ob-atl","who":"aisha","text":"Hung from a bar for 90 seconds. Personal best.","hours":2},
  {"id":"ob-atl1","race":"ob-atl","who":"grace","text":"Is anyone doing the 21K or are we all on the 10K?","hours":24},
];

const SAID: Record<string, [who: string, hoursAgo: number, text: string][]> = {
  'theo done|hx-phx': [['maya', 1.5, 'It hates everyone. See you Saturday?'], ['theo', 1, 'I’m in. Coffee after.']],
  'ben medal|marathon': [['nina', 2, 'Unreal. How are the legs?']],
};
const saidOn = (who: string, item: string) => Object.entries(SAID).filter(([k]) => `${who} ${item}`.startsWith(k)).flatMap(([k, list]) => list.map(([by, h, text], i) => ({ id: `${k}${i}`, who: by, text, at: ago(h).toISOString() })));
/** The next Saturday that is not today */
const saturday = () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return iso(d); };
const MEETS: Meet[] = [
  { id: 'demo-meet', kind: 'run', day: saturday(), time: '08:00', place: 'Liberty Park, south gate', note: 'Easy pace, coffee after.', host: 'maya', state: 0, size: 2, going: [{ id: 'maya', name: 'Maya R.' }, { id: 'theo', name: 'Theo K.' }], asked: [] },
];

const seat = (id: string, score: number) => ({ id, name: RAW.find((p) => p.id === id)?.name ?? '', score, won: false });
const CHALLENGES: Challenge[] = [
  { id: 'demo-most', measure: 'sessions', starts: monday(), weeks: 2, done: false, state: 1, from: 'theo', size: 4, asked: [], board: [seat('theo', 5), seat('maya', 3), seat('sofia', 4), seat('me', 0)] },
  { id: 'demo-miles', measure: 'miles', starts: monday(), weeks: 1, done: false, state: 0, from: 'nina', size: 2, asked: [], board: [seat('nina', 0), seat('ben', 0)] },
];

export const demoState = (): State => ({
  ...EMPTY,
  people: PEOPLE,
  counts: Object.fromEntries(RACES.map((r) => [r.id, PEOPLE.filter((p) => p.races.some((x) => x.race === r.id && x.stage > 0)).length])),
  nudges: [{ from: 'theo', race: 'hx-phx', note: 1, at: ago(1).toISOString() }],
  code: 'RCDM42',
  challenges: CHALLENGES,
  asks: [{ id: 'priya', name: 'Priya S.', home: 'Dallas' }],
  plans: [{ from: 'sofia', race: 'hx-san', level: 1 }],
  meets: MEETS,
  feed: FEED.map(({ who, hours, item, fives }): Act => {
    const week = monday(ago(hours)), it = item(week);
    return { who, item: it, at: ago(hours).toISOString(), fives, comments: saidOn(who, it), log: EXTRAS[who]?.find((x) => it.startsWith(`extra|${x.id}|`))?.log ?? logsOf(who, week)[it.slice(5)] ?? null };
  }),
  posts: POSTS.map(({ hours, ...p }) => ({ ...p, at: ago(hours).toISOString() })),
});
