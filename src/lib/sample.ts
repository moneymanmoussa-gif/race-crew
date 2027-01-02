import { daysTo, iso, midnight, monday, parse } from './dates';
import { yearFrom } from './golden';
import { best, profileRank, rankFor, STANDARDS } from './medals';
import { dateOf } from './days';
import { planWeek } from './plan';
import { RACES } from './races';
import { mainRace, me, workouts } from './select';
import { hung } from './wall';
import { kindOf } from './workout';
import type { Year } from './year';
import { EMPTY, type Act, type Activity, type Athlete, type Callout, type Challenge, type Division, type Extra, type ExtraKind, type Level, type Inviter, type Listed, type Meet, type Medal, type Person, type Post, type RaceType, type Rank, type Stage, type State, type Workout } from './types';

// Made-up people for the demo, which is what runs when no server is set up. The real app never shows them.

// The demo's races are real ones, and real ones pass. Two weeks before, each is swapped for the next one of its kind, so the demo stays fresh.
const used = new Map<string, string>();
function fresh<T>(x: T): T {
  const text = JSON.stringify(x), ids = /\b(?:hx|ha|ma|tr|ob|ul)-[a-z]{3}\b/g;
  // Nobody should end up on the same race twice.
  const named = new Set(text.match(ids));
  return JSON.parse(text.replace(ids, (id) => {
    const race = RACES.find((r) => r.id === id);
    if (!race || used.has(id)) return used.get(id) ?? id;
    const open = RACES.filter((r) => daysTo(r) > 28 && !named.has(r.id) && ![...used.values()].includes(r.id)).sort((a, b) => a.start.localeCompare(b.start));
    // Between seasons a kind can run out. Then any race will do.
    used.set(id, (daysTo(race) > 14 ? race : open.find((r) => r.type === race.type) ?? open[0] ?? race).id);
    return used.get(id)!;
  }));
}

type Raw = { id: string; name: string; home: string; level: Level; races: { race: string; stage: Stage }[]; done: Record<string, number> };
const RAW = fresh<Raw[]>([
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
]);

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
  theo: [medal('hyrox', 'Dallas Hybrid Race', '2026-11-14', 4131, 3), medal('hyrox', 'Houston Hybrid Race', '2025-11-01', 4705, 2), medal('marathon', 'Chicago Marathon', '2025-10-12', 12890, 2)],
  ben: [medal('marathon', 'New York City Marathon', '2026-11-01', 9742, 4), medal('marathon', 'Boston Marathon', '2026-04-20', 9981, 3), medal('half', 'Brooklyn Half', '2026-05-16', 4702, 4), medal('full', 'Lake Placid Full Triathlon', '2025-07-20', 36120, 3)],
  nina: [medal('ultra', 'Leadville 100', '2026-08-15', 102840, 1), medal('ultra', 'Black Canyon 100K', '2026-02-14', 48600, 1), medal('ultra', 'Javelina 100', '2025-10-25', 99000, 1), medal('half', 'Moab Half', '2025-11-02', 6920, 3)],
  maya: [medal('half', 'Austin Half', '2026-02-15', 8890, 1)],
  sofia: [medal('hyrox', 'Los Angeles Hybrid Race', '2026-12-05', 5640, 2), medal('obstacle', 'Big Bear Obstacle Race', '2026-06-06', null, 1)],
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
/** How some sessions went: the first run of the week, the second gym session. Plans change from week to week, so they are found by kind. */
const LOGS: Record<string, [race: string, kind: ExtraKind, nth: number, w: Workout][]> = fresh({
  maya: [['hx-phx', 'gym', 0, log(0, 38, 2)], ['hx-phx', 'run', 0, log(4, 37, 2, 'First time every rep felt even.')]],
  theo: [['hx-phx', 'run', 0, log(4.5, 36, 3)], ['hx-phx', 'gym', 1, log(0, 45, 3, 'The sled still hates me.')]],
  sofia: [['hx-phx', 'run', 0, log(4, 34, 2)], ['hx-phx', 'run', 1, log(1.9, 24, 4)]],
  nina: [['ul-lea', 'run', 0, log(5, 52, 1)], ['ul-lea', 'run', 2, log(12, 158, 2, 'Snow up high. Slow and happy.')]],
});
/** The number of someone's nth session of a kind that week. -1 when the plan has fewer. */
function nth(id: string, race: string, kind: ExtraKind, n: number, week: string) {
  const r = RACES.find((x) => x.id === race), level = RAW.find((p) => p.id === id)!.level;
  return r ? planWeek(r, level, parse(week)).sessions.flatMap((q, i) => (kindOf(q.title) === kind ? [i] : []))[n] ?? -1 : -1;
}
const logsOf = (id: string, week: string) => Object.fromEntries((LOGS[id] ?? []).flatMap(([race, kind, n, w]) => { const i = nth(id, race, kind, n, week); return i < 0 ? [] : [[`${race}|${week}|${i}`, w]]; }));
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
  gold: p.id === 'sofia' ? yearFrom(ago(600)) : null,
}));

/** The feed line for one of the sessions above */
const did = (id: string, which: number, week: string) => { const [race, kind, n] = LOGS[id][which]; return `done|${race}|${week}|${nth(id, race, kind, n, week)}`; };
const FEED: { who: string; hours: number; item: (week: string) => string; fives: string[] }[] = [
  { who: 'theo', hours: 2, item: (w) => did('theo', 1, w), fives: ['maya', 'sofia'] },
  { who: 'ben', hours: 3, item: () => 'medal|marathon|4|New York City Marathon', fives: ['theo'] },
  { who: 'maya', hours: 5, item: () => fresh('race|ha-zio|1'), fives: [] },
  { who: 'ben', hours: 7, item: () => 'extra|ben-swim|swim', fives: ['nina'] },
  { who: 'sofia', hours: 9, item: () => 'gear|hyrox|shoes|Saucony Endorphin Pro 5', fives: ['theo'] },
  { who: 'nina', hours: 12, item: () => 'club|den-park', fives: ['maya'] },
  { who: 'nina', hours: 20, item: (w) => did('nina', 1, w), fives: ['ben'] },
  { who: 'ben', hours: 27, item: () => fresh('race|ma-bos|2'), fives: ['maya', 'theo', 'nina'] },
  { who: 'maya', hours: 31, item: (w) => did('maya', 1, w), fives: [] },
];

const POSTS: (Omit<Post, 'at'> & { hours: number })[] = fresh([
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
]);

const SAID: Record<string, [who: string, hoursAgo: number, text: string][]> = {
  'theo done|': [['maya', 1.5, 'It hates everyone. See you Saturday?'], ['theo', 1, 'I’m in. Coffee after.']],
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
  nudges: [{ from: 'theo', race: fresh('hx-phx'), note: 1, at: ago(1).toISOString() }],
  code: 'RCDM42',
  challenges: CHALLENGES,
  asks: [{ id: 'priya', name: 'Priya S.', home: 'Dallas' }],
  plans: [{ from: 'sofia', race: fresh('hx-san'), level: 1 }],
  callouts: [{ from: 'theo', to: 'me', race: fresh('ma-aus'), at: ago(17).toISOString(), answer: 0 }],
  // Sofia came with the first one, long enough ago that it is no news.
  golden: [{ n: 1, code: null, used: ago(600).toISOString(), who: 'sofia' }, { n: 2, code: 'RCGD27KN', used: null, who: null }, { n: 3, code: 'RCGD35XT', used: null, who: null }],
  meets: MEETS,
  feed: FEED.flatMap(({ who, hours, item, fives }): Act[] => {
    const week = monday(ago(hours)), it = item(week);
    // A plan without that session has nothing to tell.
    return it.endsWith('|-1') ? [] : [{ who, item: it, at: ago(hours).toISOString(), fives, comments: saidOn(who, it), log: EXTRAS[who]?.find((x) => it.startsWith(`extra|${x.id}|`))?.log ?? logsOf(who, week)[it.slice(5)] ?? null }];
  }),
  posts: POSTS.map(({ hours, ...p }) => ({ ...p, at: ago(hours).toISOString() })),
});

/** Friends in the demo answer a call-out by themselves. Two of them always have something else on. */
export const demoAnswer = (s: State, c: Callout): State => {
  if (!s.callouts.some((x) => x.at === c.at && x.to === c.to)) return s;
  const no = ['ben', 'nina'].includes(c.to);
  return {
    ...s, callouts: s.callouts.map((x) => (x.at === c.at && x.to === c.to ? { ...x, answer: no ? 2 as const : 1 as const } : x)),
    people: s.people.map((p) => (p.id === c.to && !no ? { ...p, races: [...p.races.filter((r) => r.race !== c.race), { race: c.race, stage: 1 as const, level: p.races[0]?.level ?? 0, goal: null }] } : p)),
    feed: no ? s.feed : [{ who: c.to, item: `race|${c.race}|1`, at: new Date().toISOString(), fives: [], comments: [], log: null }, ...s.feed],
  };
};

/** Made-up people who are not friends and let others compare. `pace` is their easy pace in seconds a km. */
type Open = { id: string; name: string; home: string; field: 'm' | 'w'; race: string; level: Level; pace: number; medals: Medal[] };
const OPEN = fresh<Open[]>([
  { id: 'kofi', name: 'Kofi A.', home: 'Boulder', field: 'm', race: 'ma-bos', level: 2, pace: 268, medals: [medal('marathon', 'Chicago Marathon', '2026-10-11', 8954, 4), medal('half', 'Houston Half Marathon', '2026-01-11', 4180, 4)] },
  { id: 'ingrid', name: 'Ingrid L.', home: 'Portland', field: 'w', race: 'ma-bos', level: 2, pace: 292, medals: [medal('marathon', 'California International Marathon', '2026-12-06', 10102, 4), medal('half', 'Portland Half', '2026-06-07', 4890, 4)] },
  { id: 'mateo', name: 'Mateo F.', home: 'Tucson', field: 'm', race: 'tr-tex', level: 2, pace: 285, medals: [medal('full', 'Arizona Full Triathlon', '2026-11-22', 32310, 4), medal('mid', 'Oceanside Half Triathlon', '2026-03-28', 15620, 4), medal('marathon', 'Tucson Marathon', '2025-12-14', 11020, 3)] },
  { id: 'yuna', name: 'Yuna P.', home: 'San Jose', field: 'w', race: 'hx-phx', level: 2, pace: 300, medals: [medal('hyrox', 'Los Angeles Hybrid Race', '2026-12-05', 4010, 4), medal('half', 'San Jose Half', '2026-10-04', 5860, 2)] },
  { id: 'dre', name: 'Dre W.', home: 'Dallas', field: 'm', race: 'hx-phx', level: 2, pace: 310, medals: [medal('hyrox', 'Dallas Hybrid Race', '2026-11-14', 3905, 3), ...Array.from({ length: 6 }, (_, i) => ({ ...medal('obstacle', `Mud Run ${i + 1}`, `2026-0${3 + i}-08`, null, 1), verified: true }))] },
  { id: 'elena', name: 'Elena V.', home: 'Denver', field: 'w', race: 'ma-chi', level: 1, pace: 372, medals: [medal('marathon', 'Marine Corps Marathon', '2026-10-25', 14250, 2), medal('half', 'Colfax Half', '2026-05-16', 7020, 2)] },
  { id: 'ravi', name: 'Ravi N.', home: 'Austin', field: 'm', race: 'ma-chi', level: 1, pace: 365, medals: [medal('marathon', 'Austin Marathon', '2026-02-15', 13990, 2), medal('hyrox', 'Houston Hybrid Race', '2026-10-31', 5180, 2)] },
  { id: 'joy', name: 'Joy K.', home: 'Chicago', field: 'w', race: 'ma-chi', level: 1, pace: 385, medals: [medal('marathon', 'Chicago Marathon', '2026-10-11', 14395, 2)] },
  { id: 'wren', name: 'Wren H.', home: 'Flagstaff', field: 'w', race: 'ul-wes', level: 2, pace: 380, medals: Array.from({ length: 11 }, (_, i) => ({ ...medal('ultra', `Mountain Ultra ${i + 1}`, `20${26 - Math.floor(i / 3)}-0${1 + (i % 9)}-10`, null, 1), verified: true })) },
]);
const DEMO_OPEN = ['theo', 'ben'];

/** The same rules as the athletes function on the server. */
export function demoAthletes(type: RaceType, field: Division, secs: number | null): { top: Listed[]; near: Listed[] } {
  const men = (m: Medal) => (rankFor(m.type, 'm', m.secs) === m.rank ? 'm' : 'w');
  const all = [...OPEN.map((p) => ({ ...p, friend: false })), ...PEOPLE.filter((p) => DEMO_OPEN.includes(p.id))].flatMap((p): Listed[] => {
    const of = p.medals.filter((m) => m.type === type), top = STANDARDS[type] ? best(type, p.medals) : of[0];
    if (!top) return [];
    return [{ id: p.id, name: p.name, home: p.home, friend: p.friend, field: 'field' in p ? p.field : men(top), race: top.name, date: top.date, secs: top.secs, rank: top.rank, verified: top.verified, finishes: of.filter((m) => m.verified).length }];
  }).filter((x) => !field || x.field === field);
  if (!STANDARDS[type]) return { top: all.filter((x) => x.finishes).sort((a, b) => b.finishes - a.finishes), near: [] };
  all.sort((a, b) => a.secs! - b.secs!);
  return { top: all.filter((x) => x.verified && x.rank > 2), near: secs ? all.filter((x) => x.secs! <= secs && x.secs! >= secs * 0.85).reverse().slice(0, 10) : [] };
}

/** Eight earlier weeks for someone in the demo: mostly on plan, with runs logged a little over or under it. */
export function demoAthlete(id: string): Athlete {
  const pal = PEOPLE.find((p) => p.id === id && p.friend), open = OPEN.find((p) => p.id === id);
  const p = pal ?? open;
  if (!p) throw new Error('athlete_gone');
  const race = RACES.find((r) => r.id === (open?.race ?? pal!.races[0].race))!, level = open?.level ?? (profileRank(p.medals) > 2 ? 2 : pal!.races[0].level);
  const sessions = Array.from({ length: 8 }, (_, w) => {
    const at = parse(monday());
    at.setDate(at.getDate() - (8 - w) * 7);
    const week = iso(at), plan = planWeek(race, level, at).sessions;
    return plan.flatMap((q, i): Athlete['sessions'] => {
      if ((w * 5 + i * 3 + id.length) % 11 === 0) return [];
      const meters = q.miles && (w + i) % 4 ? Math.round(q.miles * 1609.344 * (0.96 + ((w * 3 + i) % 9) / 100)) : null;
      return [{ week, kind: null, meters, secs: meters && Math.round((meters / 1000) * (open?.pace ?? 380)), race: race.id, level, session: i }];
    });
  }).flat();
  return { id, name: p.name, home: p.home, friend: !!pal, main: race.id, gear: pal?.gear ?? {}, medals: p.medals, sessions, extras: [] };
}

/** What someone might do outside their plan: the sport, meters a second and minutes */
const OTHER: [sport: string, speed: number, mins: number][] = [['cycling', 7.4, 50], ['lap_swimming', 0.8, 30], ['strength_training', 0, 35], ['running', 2.8, 28]];
const SPEED = { run: 2.8, ride: 7.4, swim: 0.8, gym: 0, race: 0 };
/** A workout that ended just now, for trying out connected apps: the next open session of my plan, or else something extra. */
export function demoActivity(s: State, now = new Date()): Omit<Activity, 'id' | 'source'> {
  const self = me(s), race = mainRace(s, self, now), today = iso(midnight(now)), week = monday(now);
  const plan = race ? planWeek(race, s.mine[race.id].level, now).sessions : [];
  const near = (d: string) => Math.round((+parse(d) - +parse(today)) / 864e5);
  const [next] = plan.map((q, i) => ({ q, off: near(dateOf(s, race!, week, q)), open: !(s.done[`${race!.id}|${week}`] ?? []).includes(i) }))
    .filter(({ q, off, open }) => open && q.mins && kindOf(q.title) !== 'race' && Math.abs(off) <= 1).sort((a, b) => Math.abs(a.off) - Math.abs(b.off));
  const kind = next && kindOf(next.q.title);
  // Each extra one is a little longer than the last, so no two look the same.
  const n = workouts(s, self).filter((w) => w.extra && w.log?.from).length, other = OTHER[n % OTHER.length];
  const [sport, speed, mins] = next ? [{ run: 'running', ride: 'cycling', swim: 'lap_swimming', gym: 'strength_training', race: '' }[kind], SPEED[kind], next.q.mins * 0.97] : [other[0], other[1], other[2] * (1 + n * 0.08)];
  const secs = Math.round(mins * 60) + 17, meters = Math.round(next?.q.miles ? next.q.miles * 1609.344 * 1.02 : speed * secs);
  return { sport, start: `${today}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, meters: meters || null, secs };
}

/** A whole year for the recap. Whoever tries the demo only just joined, so it is made up, and the first page says so. */
export const demoYear = (s: State, year: number): Year => ({
  year, total: 143, months: [5, 8, 11, 10, 14, 12, 9, 13, 15, 19, 15, 12], days: [14, 36, 19, 24, 9, 26, 15], kinds: { run: 96, ride: 12, swim: 5, gym: 30 },
  meters: { run: 663000, ride: 391000, swim: 7400 }, secs: 424800, longest: 24100, weeks: 44, span: 50, gap: 2, got: 96, gave: 131,
  fans: [['maya', 41], ['theo', 28], ['ben', 17]].flatMap(([id, n]) => { const p = s.people.find((x) => x.id === id && x.friend); return p ? [{ id: p.id, name: p.name, n: Number(n) }] : []; }),
  medals: [
    ...hung(s).filter((m) => m.date.slice(0, 4) === String(year)),
    { id: 'year-1', type: 'marathon' as const, name: 'Lakefront Marathon', date: `${year}-10-11`, secs: 14906, rank: 2 as const, city: 'Chicago' },
    { id: 'year-2', type: 'hyrox' as const, name: 'City Hybrid Race', date: `${year}-06-14`, secs: 4320, rank: 3 as const, city: 'Miami' },
    { id: 'year-3', type: 'half' as const, name: 'Red Rock Half', date: `${year}-04-19`, secs: 6920, rank: 1 as const, city: 'Moab, UT' },
  ].slice(0, 6),
  made: true,
});

/** Codes to try in the demo: a friend code, and one on a golden bib */
export const DEMO_CODE = 'MAYA24', DEMO_GOLD = 'GOLD24';
export const demoInviter = (s: State, code: string): Inviter | null => {
  const typed = code.replace(/[^a-z0-9]/gi, '').toUpperCase(), maya = [DEMO_CODE, DEMO_GOLD].includes(typed) && s.people.find((p) => p.id === 'maya');
  return maya ? { id: maya.id, name: maya.name, races: maya.races.filter((r) => r.stage > 0).slice(0, 1).map((r) => r.race), ...(typed === DEMO_GOLD && { gold: 2 }) } : null;
};

/** Whoever I gave a golden bib in the demo signs up by themselves a moment later. They live nearby and are on my race. */
export const demoJoins = (s: State, n: number): State => {
  const bib = s.golden.find((g) => g.n === n), name = s.goldenTo[n], id = `gold-${n}`;
  if (!bib || bib.used || !name) return s;
  const now = new Date(), race = mainRace(s, me(s)), gold = yearFrom(now), golden = s.golden.map((g) => (g.n === n ? { ...g, code: null, used: now.toISOString(), who: id } : g));
  const like = PEOPLE.find((p) => p.id === 'marcus')!;
  return {
    ...s, golden, gold: golden.every((g) => g.used) ? gold : s.gold,
    people: [...s.people, { ...like, id, name, home: ['', 'Chicago', 'Portland', 'Atlanta'][n], friend: true, gold, medals: [], extras: [], logs: {}, history: {}, done: {}, main: null, races: race ? [{ race: race.id, stage: 1, level: 0, goal: null }] : [] }],
    feed: race ? [{ who: id, item: `race|${race.id}|1`, at: now.toISOString(), fives: [], comments: [], log: null }, ...s.feed] : s.feed,
  };
};
