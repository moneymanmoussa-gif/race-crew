/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

import type { PGlite } from '@electric-sql/pglite';

import { CHEERS, isNight, NUDGED, words, type News } from '../supabase/functions/_shared/news';
import { letter, makePass, sendOne, sendWaiting, type Waiting } from '../supabase/functions/push/apple';
import { demoNews, screenFor, TELLING } from '../src/lib/news';
import { RACES } from '../src/lib/races';
import { restore } from '../src/lib/restore';
import { demoAnswer, demoJoins, demoState } from '../src/lib/sample';
import { applySnapshot } from '../src/lib/snapshot';
import { NUDGES } from '../src/lib/social';
import { EMPTY, type State } from '../src/lib/types';
import { call, openDb } from './db';

const SQL = readFileSync('supabase/migrations/0023_push.sql', 'utf8');
/** Every kind the database can put in the queue */
const KINDS = [...new Set([...SQL.matchAll(/app\.push\([^,]+, (?:case [^']*)?'(\w+)'(?: else '(\w+)' end)?/g)].flatMap((m) => m.slice(1).filter(Boolean)))].sort();
const DAY = '2027-01-09T16:00:00Z', NIGHT = '2027-01-09T06:00:00Z';

test('every kind the database knows has words, and they fit on a lock screen', () => {
  // Both ways: nothing the database sends is without words, and there are no words that nothing sends.
  assert.deepEqual(KINDS, [...readFileSync('supabase/functions/_shared/news.ts', 'utf8').matchAll(/case '(\w+)':/g)].map((m) => m[1]).sort());
  for (const kind of KINDS) for (const full of [true, false]) {
    const x: News = { kind, ...(full ? { who: 'Wilhelmina-Alexandra van', race: 'Half Triathlon World Championship', id: 'hx-phx', about: ['meet', 'coming', 'off'].includes(kind) ? 'gym|2027-01-09|18:30' : kind === 'moved' ? '2027-05-15' : 'done', n: 2 } : {}) };
    const said = words(x)!;
    assert.ok(said.title.length <= 62 && said.body.length <= 90 && /^[A-Z].*[^.]$/.test(said.title) && /[.?]$/.test(said.body), `${kind}: ${said.title} / ${said.body}`);
    assert.doesNotMatch(`${said.title} ${said.body}`, /undefined|null|NaN|Invalid|  /, kind);
  }
  assert.equal(words({ kind: 'from a newer version' }), null);
  assert.deepEqual(words({ kind: 'meet', who: 'Maya R.', about: 'run|2027-01-09|08:00' }), { title: 'Maya R. wants to train with you', body: 'A run on Saturday, January 9 at 8:00 am.', opens: '/friends' });
  assert.deepEqual(NUDGES.map((line, n) => words({ kind: 'nudge', who: 'Theo', n })!.body.replace(/\.$/, '')), NUDGES.map((x) => x.replace(/\.$/, ''))); assert.deepEqual([...NUDGES], NUDGED);
});

test('a tap opens the right screen, and never one it should not', () => {
  for (const kind of KINDS) for (const id of ['hx-phx', 'added-3f2504e0-4f89-41d3-9a0c-0305e82c3301', null]) { const { opens } = words({ kind, id })!; assert.equal(screenFor({ opens }), opens, kind); }
  for (const bad of [undefined, null, 'x', {}, { opens: 'https://example.com' }, { opens: '/race/../you' }, { opens: '//evil' }, { opens: '/sign-in' }, { opens: '/race/' }, { opens: 7 }]) assert.equal(screenFor(bad), '/train', JSON.stringify(bad));
  assert.deepEqual([...SQL.matchAll(/p_kind in \(([^)]+)\) then p\.push_cheers/g)].map((m) => m[1].match(/\w+/g)), [CHEERS], 'the app and the database agree on what cheers are');
});

test('the demo draws the ones that would have come', () => {
  const s: State = { ...demoState(), name: 'Alex', push: 'on' }, off: State = { ...s, push: '' }, kinds = (was: State, now: State) => demoNews(was, now).map((x) => `${x.kind} ${x.who} ${x.race}`);
  assert.deepEqual(kinds(off, s), ['callout Theo K. Austin Marathon'], 'the one that waits shows what they look like'); assert.deepEqual([kinds(s, s), kinds(off, off), kinds(off, { ...s, pushAsks: false })], [[], [], []]);
  const c = { from: 'me', to: 'maya', race: 'ma-aus', at: new Date().toISOString(), answer: 0 as const }, no = { ...c, to: 'ben' }, asked = { ...s, callouts: [c, no, ...s.callouts] };
  assert.deepEqual([kinds(s, asked), kinds(asked, demoAnswer(asked, c)), kinds(asked, demoAnswer(asked, no))], [[], ['in Maya R. Austin Marathon'], ['dodge Ben C. Austin Marathon']]);
  const given = { ...s, goldenTo: { 2: 'Sam' } }; assert.deepEqual(kinds(given, demoJoins(given, 2)), ['golden Sam undefined']);
});

test('the choice stays on the phone, and which kinds comes from the server', async () => {
  const snapshot = (me: object) => ({ me: { name: 'A', home: 'Denver', level: 0, code: 'X', ...me }, entries: [], checkins: [], extras: [], challenges: [], cheers: [], people: [], posts: [], races: [], feed: [], meets: [], nudges: [], rests: [], private: null }) as any;
  const on: State = { ...EMPTY, push: 'on', pushCheers: false };
  const a = applySnapshot(on, snapshot({ push_asks: false, push_cheers: true }), 'u'); assert.deepEqual([a.push, a.pushAsks, a.pushCheers], ['on', false, true]);
  const b = applySnapshot(on, snapshot({}), 'u'); assert.deepEqual([b.push, b.pushAsks, b.pushCheers], ['on', true, false], 'a server without 0023');
  assert.deepEqual(['on', 'off', 'maybe', 7, null].map((push) => restore(JSON.stringify({ ...EMPTY, push }), EMPTY)!.push), ['on', 'off', '', '', '']);
  const plugins = JSON.parse(readFileSync('app.json', 'utf8')).expo.plugins as (string | [string, any])[]; assert.equal(plugins.find((p) => p[0] === 'expo-notifications')?.[1].enableRemoteNotifications, true);
});

test('a private race never has its name on a lock screen', () => {
  for (const kind of ['callout', 'in', 'dodge', 'plan', 'moved', 'wish']) assert.match(Object.values(words({ kind, who: 'Theo', race: null, id: 'added-1', about: '2027-05-15' })!).join(' '), /private race|A race you’re on has a new date/, kind);
});

test('at night it comes without a sound, and a high five always does', () => {
  assert.deepEqual([isNight('America/Denver', new Date(NIGHT)), isNight('America/Denver', new Date(DAY)), isNight('Asia/Tokyo', new Date(DAY)), isNight('America/Denver', new Date('2027-01-09T14:00:00Z')), isNight('America/Denver', new Date('2027-01-10T05:00:00Z'))], [true, false, true, false, true]);
  const x: Waiting = { kind: 'callout', who: 'Theo K.', race: 'Austin Marathon', id: 'ma-aus', phone: 'aa', test: false, zone: 'America/Denver' };
  assert.deepEqual(letter(x, new Date(DAY)), { aps: { alert: { title: 'Theo K. called you out', body: 'For Austin Marathon. You have 48 hours to say you’re in.' }, 'interruption-level': 'active', sound: 'default' }, body: { opens: '/friends' } });
  assert.deepEqual(Object.keys(letter(x, new Date(NIGHT))!.aps), ['alert', 'interruption-level']); assert.equal(letter(x, new Date(NIGHT))!.aps['interruption-level'], 'passive');
  assert.ok(!('sound' in letter({ ...x, kind: 'five' }, new Date(DAY))!.aps));
});

const keys = async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  return { pair, pem: `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----\n` };
};

test('the pass is signed the way Apple checks it', async () => {
  const { pair, pem } = await keys(), now = new Date(DAY);
  // Pasted into a settings page, the line breaks often turn into \n.
  for (const text of [pem, pem.replace(/\n/g, '\\n')]) {
    const [head, claims, mark] = (await makePass({ team: 'TEAM123456', key: 'KEY1234567', pem: text, app: 'x' }, now)).split('.');
    assert.deepEqual([JSON.parse(Buffer.from(head, 'base64url').toString()), JSON.parse(Buffer.from(claims, 'base64url').toString())], [{ alg: 'ES256', kid: 'KEY1234567' }, { iss: 'TEAM123456', iat: +now / 1000 }]);
    assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, Buffer.from(mark, 'base64url'), Buffer.from(`${head}.${claims}`)));
  }
});

/** An Apple that gives these answers in turn, and remembers what it was asked */
const apple = (...answers: [status: number, reason?: string][]) => {
  const asked: { url: string; headers: Record<string, string>; body: any }[] = [];
  return { asked, post: async (url: string, init: any) => { asked.push({ url, headers: init.headers, body: JSON.parse(init.body) }); const [status, reason] = answers[Math.min(asked.length, answers.length) - 1]; if (status === 0) throw new Error('no line'); return new Response(status === 200 ? '' : JSON.stringify({ reason }), { status }); } };
};
const one: Waiting = { kind: 'ask', who: 'Priya', phone: 'ab12', test: false, zone: 'UTC' };

test('each answer from Apple is understood', async () => {
  const go = async (x: Waiting, ...answers: [number, string?][]) => { const a = apple(...answers), r = await sendOne(x, 'PASS', 'com.racecrew.app', a.post, new Date(DAY), 0); return { ...r, at: a.asked.map((q) => q.url.includes('sandbox')), asked: a.asked }; };
  const fine = await go(one, [200]);
  assert.deepEqual([fine.sent, fine.test, fine.asked[0].url], [true, false, 'https://api.push.apple.com/3/device/ab12']);
  assert.deepEqual([fine.asked[0].headers.authorization, fine.asked[0].headers['apns-topic'], fine.asked[0].headers['apns-push-type']], ['bearer PASS', 'com.racecrew.app', 'alert']);
  // A copy made for testing lives on the other server. Once we know, that one is asked first.
  const other = await go(one, [400, 'BadDeviceToken'], [200]); assert.deepEqual([other.sent, other.test, other.at], [true, true, [false, true]]);
  const next = await go({ ...one, test: true }, [200]); assert.deepEqual([next.sent, next.test, next.at], [true, true, [true]]);
  // The phone is gone
  for (const answers of [[[410, 'Unregistered']], [[400, 'BadDeviceToken'], [400, 'BadDeviceToken']], [[400, 'BadDeviceToken'], [410, 'ExpiredToken']]] as [number, string][][]) { const r = await go(one, ...answers); assert.deepEqual([r.sent, r.test], [false, null], JSON.stringify(answers)); }
  // Our own mistake, or a bad moment. The phone stays.
  for (const [n, ...answers] of [[1, [403, 'InvalidProviderToken']], [1, [400, 'DeviceTokenNotForTopic']], [2, [503, 'ServiceUnavailable']], [2, [429, 'TooManyRequests']], [2, [0]]] as [number, ...[number, string?][]][]) { const r = await go(one, ...answers); assert.deepEqual([r.sent, r.test, r.asked.length], [false, false, n], JSON.stringify(answers)); assert.ok(r.why); }
  assert.equal((await go(one, [500], [200])).sent, true, 'the second try counts'); assert.equal((await go({ ...one, kind: 'newer' }, [200])).asked.length, 0);
});

test('sending empties the queue, shares one pass and tidies up the phones', async () => {
  const { pem } = await keys(), ours = { team: 'T', key: 'K', pem, app: 'com.racecrew.app' }, notes: string[] = [];
  const queue = [[{ ...one, phone: 'a1' }, { ...one, phone: 'a2' }, { ...one, phone: 'a3', kind: 'newer' }], [{ ...one, phone: 'a4' }]]; let kept: string | null = null; const calls: string[] = [];
  const rpc = async (name: string, args: any = {}) => {
    calls.push(name === 'note_phone' ? `${args.p_token} ${args.p_test}` : name);
    if (name === 'take_pushes') return { list: queue.shift() ?? [], pass: kept };
    if (name === 'keep_pass') return (kept ??= args.p_pass);
    return null;
  };
  const passes = new Set<string>(), post = async (url: string, init: any) => { passes.add(init.headers.authorization); return url.endsWith('a2') ? new Response('{"reason":"Unregistered"}', { status: 410 }) : new Response(''); };
  assert.equal(await sendWaiting(ours, rpc, post, (x) => notes.push(x), new Date(DAY)), 2);
  assert.deepEqual(calls, ['take_pushes', 'keep_pass', 'a2 null', 'take_pushes', 'take_pushes']); assert.deepEqual([passes.size, notes.length], [1, 2]);
  // Someone else was first with a new pass, so that one is used. A pass from an old key is not.
  const theirs = await makePass({ ...ours }, new Date(NIGHT)); queue.push([one]); kept = theirs; passes.clear(); await sendWaiting(ours, rpc, post); assert.deepEqual([...passes], [`bearer ${theirs}`]);
  queue.push([one]); passes.clear(); await sendWaiting({ ...ours, key: 'NEW' }, rpc, post); assert.notDeepEqual([...passes], [`bearer ${theirs}`]);
});

// The queue -------------------------------------------------------------------

let db: PGlite;
const PHX = 'hx-phx', who = new Map<string, string>();
/** What the app asked that put something in the queue */
const told = new Set<string>(), waiting = async () => (await db.query<any>('select coalesce(max(id), 0)::int as n from app.pushes')).rows[0].n;
const go = async (uid: string | null, fn: string, args?: Record<string, unknown>) => { const n = await waiting(), r = await call(db, uid, fn, args); if (await waiting() > n) told.add(fn); return r; };
/** The way the sender calls the database */
const sender = (fn: string, args: Record<string, unknown> = {}) => db.transaction(async (tx) => {
  await tx.exec('set local role service_role'); const k = Object.keys(args);
  return (await tx.query<{ v: any }>(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as v`, k.map((x) => args[x]))).rows[0].v;
});
const token = () => randomBytes(32).toString('hex');
/** Someone new, with a phone that wants notifications unless `quiet` */
const person = async (name: string, quiet = false) => {
  const id = randomUUID(); await db.query('insert into auth.users values ($1)', [id]); await go(id, 'save_profile', { p_name: name, p_home: 'Denver', p_level: 0 });
  if (!quiet) { const t = token(); who.set(t, name); await go(id, 'set_phone', { p_token: t, p_zone: 'America/Denver' }); }
  return id;
};
const everything: string[] = [];
/** What went out since the last time: "Bo: callout from Ann, Phoenix" */
const news = async (whole = false) => {
  const { list } = await sender('take_pushes'); everything.push(JSON.stringify(list));
  return list.map((x: any) => (whole ? x : `${who.get(x.phone)}: ${x.kind}${x.who ? ` from ${x.who}` : ''}`)).sort();
};
const befriend = async (a: string, b: string) => { await db.query('insert into app.friends values ($1, $2, 1)', [a, b]); await news(); };
const join = (uid: string, race = PHX, stage = 1) => go(uid, 'set_stage', { p_race: race, p_stage: stage });
const iso = (days: number) => new Date(+new Date() + days * 864e5).toISOString().slice(0, 10);

before(async () => { db = await openDb(); });

test('friends: a request, a yes, and nothing for a no', async () => {
  const [ann, bo, cy, dee] = [await person('Ann'), await person('Bo'), await person('Cy'), await person('Dee', true)];
  const code = async (id: string) => (await db.query<any>('select code from app.profiles where id = $1', [id])).rows[0].code;
  await go(ann, 'add_friend', { p_code: await code(bo) }); assert.deepEqual(await news(), ['Bo: ask from Ann']);
  await go(ann, 'add_friend', { p_code: await code(bo) }); assert.deepEqual(await news(), [], 'asking twice is not news');
  await go(bo, 'answer_friend', { p_user: ann, p_yes: true }); assert.deepEqual(await news(), ['Ann: friends from Bo']);
  await go(cy, 'add_friend', { p_code: await code(ann) }); assert.deepEqual(await news(), ['Ann: ask from Cy']); await go(ann, 'answer_friend', { p_user: cy, p_yes: false }); assert.deepEqual(await news(), [], 'nobody is told about a no');
  await go(ann, 'add_friend', { p_code: await code(dee) }); assert.deepEqual(await news(), [], 'and Dee has no phone here');
});

test('a golden bib is one piece of news, for whoever gave it', async () => {
  const [host, guest] = [await person('Host'), await person('Guest')], [bib] = await go(host, 'golden_bibs');
  await go(guest, 'add_friend', { p_code: bib.code }); assert.deepEqual(await news(), ['Host: golden from Guest']);
});

test('a call-out: called, dodged, and in after all', async () => {
  const [a, b, pal] = [await person('Ada'), await person('Ben'), await person('Pal')]; await befriend(a, b); await befriend(a, pal); await join(a); await join(pal);
  await go(a, 'call_out', { p_to: b, p_race: PHX }); const [x] = await news(true); assert.deepEqual([x.kind, x.who, x.race, x.id, x.zone, x.test], ['callout', 'Ada', RACES.find((r) => r.id === PHX)!.name, PHX, 'America/Denver', false]);
  await go(b, 'dodge', { p_from: a, p_race: PHX }); assert.deepEqual(await news(), ['Ada: dodge from Ben']); await go(b, 'dodge', { p_from: a, p_race: PHX }); assert.deepEqual(await news(), []);
  await join(b, PHX, 0); assert.deepEqual(await news(), [], 'being interested is not a yes'); await join(b); assert.deepEqual(await news(), ['Ada: in from Ben'], 'and Pal, who called nobody out, hears nothing'); await join(b, PHX, 2); assert.deepEqual(await news(), []);
});

test('plans and private races: one piece of news each, and never the name', async () => {
  const [a, b, c] = [await person('Eve'), await person('Fay'), await person('Gus')], race = `added-${randomUUID()}`; await befriend(a, b); await befriend(a, c); await join(a);
  await go(a, 'send_plan', { p_race: PHX, p_to: [b] }); assert.deepEqual(await news(), ['Fay: plan from Eve']); await go(a, 'send_plan', { p_race: PHX, p_to: [b] }); assert.deepEqual(await news(), [], 'not twice in a day');
  await go(a, 'add_race', { p_id: race, p_type: 'half', p_race: { name: 'Secret Garden Half', city: 'Denver', start: '2027-08-01', lat: 39, lon: -104 }, p_private: true, p_to: [b] });
  const [x] = await news(true); assert.deepEqual([who.get(x.phone), x.kind, x.who, x.race, x.id], ['Fay', 'race', 'Eve', null, race]);
  await go(a, 'send_plan', { p_race: race, p_to: [c] }); assert.deepEqual(await news(), ['Gus: plan from Eve'], 'the plan opens the race to Gus, so that is one message'); await go(c, 'decline_race', { p_race: race });
  await db.query(`update app.race_guests set created_at = now() - interval '2 days' where race_id = $1`, [race]); await news(); await go(a, 'call_out', { p_to: c, p_race: race }); assert.deepEqual(await news(), ['Gus: callout from Eve'], 'so does a call-out');
  // The host moves the date. Whoever is on it hears, and the host knows already.
  await join(b, race); await news(); await go(a, 'change_race', { p_race: race, p_new: { name: 'Secret Garden Half', city: 'Denver', start: '2027-08-08', end: null, lat: 39, lon: -104, exact: false, place: null, dist: '', site: '', note: null } });
  const [moved, ...rest] = await news(true); assert.deepEqual([who.get(moved.phone), moved.kind, moved.race, moved.about, rest.length], ['Fay', 'moved', null, '2027-08-08', 0]);
  assert.ok(!everything.join().includes('Secret Garden'), 'the name never leaves');
});

test('a race in our list that gets a new date tells whoever is on it, and running the list again tells nobody', async () => {
  const [a, b] = [await person('Hal'), await person('Ivy')]; await join(a, 'ha-bro'); await join(b, 'ha-bro', 0); await news();
  await db.query(`update app.races set start_date = start_date + 7 where id = 'ha-bro'`); assert.deepEqual(await news(), ['Hal: moved']); await db.query(`update app.races set start_date = start_date where id = 'ha-bro'`); assert.deepEqual(await news(), []);
  await db.query(`update app.races set start_date = '2025-05-17' where id = 'ha-bro'`); assert.deepEqual(await news(), [], 'nor does one that is over');
});

test('meetups: asked, coming, and called off for whoever was going', async () => {
  const [a, b, c, d] = [await person('Jon'), await person('Kim'), await person('Lou'), await person('Max')], meet = randomUUID(); for (const x of [b, c, d]) await befriend(a, x);
  await go(a, 'plan_meet', { p_id: meet, p_kind: 'run', p_day: iso(3), p_time: '08:00', p_place: 'The hidden gate', p_note: 'Bring a towel', p_to: [b, c, d] }); const got = await news(true);
  assert.deepEqual(got.map((x: any) => `${who.get(x.phone)} ${x.kind} ${x.who} ${x.about}`).sort(), ['Kim', 'Lou', 'Max'].map((x) => `${x} meet Jon run|${iso(3)}|08:00`));
  await go(b, 'answer_meet', { p_id: meet, p_yes: true }); assert.deepEqual(await news(), ['Jon: coming from Kim']); await go(c, 'answer_meet', { p_id: meet, p_yes: false }); assert.deepEqual(await news(), []);
  await go(a, 'cancel_meet', { p_id: meet }); assert.deepEqual(await news(), ['Kim: off from Jon']); assert.equal((await db.query('select 1 from app.meets where id = $1', [meet])).rows.length, 0, 'and it is really gone');
  // Tidying up one that is over is no news, and someone who leaves the app calls theirs off.
  const old = randomUUID(), last = randomUUID(); await db.query(`insert into app.meets values ($1, $3, 'run', current_date - 2, '08:00', 'Here'), ($2, $3, 'gym', current_date + 2, '18:30', 'There')`, [old, last, a]); await db.query(`insert into app.meet_guests values ($1, $3, 1), ($2, $3, 1)`, [old, last, b]); await news();
  await go(a, 'cancel_meet', { p_id: old }); assert.deepEqual(await news(), []); await go(a, 'delete_account'); assert.deepEqual(await news(), ['Kim: off']);
});

test('challenges, nudges, good luck and comments', async () => {
  const [a, b, c] = [await person('Ned'), await person('Ona'), await person('Pia')]; await befriend(a, b); await befriend(a, c); await befriend(b, c); await join(a); await join(b);
  const week = new Date(); week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
  await go(a, 'start_challenge', { p_id: randomUUID(), p_measure: 'miles', p_starts: week.toISOString().slice(0, 10), p_weeks: 2, p_to: [b] }); const [x] = await news(true); assert.deepEqual([who.get(x.phone), x.kind, x.who, x.about, x.n], ['Ona', 'challenge', 'Ned', 'miles', 2]);
  await go(a, 'send_nudge', { p_to: b, p_race: PHX, p_note: 1 }); const [n] = await news(true); assert.deepEqual([n.kind, n.n], ['nudge', 1]); await go(b, 'close_nudge', { p_from: a }); assert.deepEqual(await news(), []);
  await db.query(`update app.nudges set created_at = now() - interval '2 days' where to_user = $1`, [b]); assert.deepEqual(await news(), ['Ona: nudge from Ned']); await go(a, 'send_nudge', { p_to: b, p_race: PHX, p_note: 0 }); assert.deepEqual(await news(), ['Ona: nudge from Ned'], 'a new one is news again');
  const soon = `added-${randomUUID()}`; await go(b, 'add_race', { p_id: soon, p_type: 'half', p_race: { name: 'Soon Half', city: 'Denver', start: iso(3), lat: 39, lon: -104 }, p_private: false, p_to: [] });
  await go(a, 'wish_luck', { p_to: b, p_race: soon, p_text: 'Fly like a purple bird' }); assert.deepEqual(await news(), ['Ona: wish from Ned']); await go(a, 'wish_luck', { p_to: b, p_race: soon, p_text: 'Fly!' }); assert.deepEqual(await news(), [], 'fixing the words is not');
  const say = (from: string, text: string) => go(from, 'add_comment', { p_id: randomUUID(), p_owner: b, p_item: `race|${PHX}|1`, p_text: text });
  await say(a, 'My zebra words'); assert.deepEqual(await news(), ['Ona: comment from Ned']); await say(c, 'Zebra too'); assert.deepEqual(await news(), ['Ona: comment from Pia']); await say(b, 'Thanks, zebras'); assert.deepEqual(await news(), ['Ned: reply from Ona', 'Pia: reply from Ona']);
  assert.ok(!/zebra|purple/i.test(everything.join()), 'nothing anyone wrote leaves');
});

test('high fives come every few hours at most', async () => {
  const [a, b, c] = [await person('Quin'), await person('Rae'), await person('Sol')]; await befriend(a, b); await befriend(a, c);
  const five = (from: string, item: string, on = true) => go(from, 'high_five', { p_to: a, p_item: item, p_on: on });
  await five(b, 'medal|half|2|Moab Half'); const [x] = await news(true); assert.deepEqual([who.get(x.phone), x.kind, x.who, x.about], ['Quin', 'five', 'Rae', 'medal']); assert.ok(!JSON.stringify(x).includes('Moab'));
  await five(c, 'done|hx-phx|2026-12-28|1'); await five(b, 'medal|half|2|Moab Half', false); await five(b, 'medal|half|2|Moab Half'); assert.deepEqual(await news(), [], 'not again so soon, whoever it is from');
  await db.query(`update app.phones set fived_at = now() - interval '4 hours' where user_id = $1`, [a]); await five(c, 'extra|x|run'); assert.deepEqual(await news(), ['Quin: five from Sol']);
});

test('nobody can flood a phone', async () => {
  const [a, b] = [await person('Calm'), await person('Loud')]; await befriend(a, b);
  const write = (n: number) => db.query(`insert into app.comments (id, owner, item, user_id, body) select gen_random_uuid(), $1, 'race|x|1', $2, 'Hey' from generate_series(1, ${n})`, [a, b]);
  await write(30); assert.equal((await news()).length, 19, 'with the one about being friends that makes twenty'); await write(3); assert.deepEqual(await news(), [], 'twenty an hour, whatever happens');
  await db.query(`update app.phones set hour_at = now() - interval '61 minutes' where user_id = $1`, [a]); await write(2); assert.equal((await news()).length, 2);
});

test('results and reports reach the people who look at them', async () => {
  const [a, rev, both] = [await person('Tao'), await person('Una'), await person('Vic')], medal = randomUUID(); await db.query('insert into app.reviewers values ($1), ($2)', [rev, both]);
  const add = (who: string, id: string) => go(who, 'save_medal', { p_id: id, p_race: null, p_type: 'ultra', p_name: 'Zion 100', p_on: '2026-05-02', p_secs: null, p_rank: 1, p_shown: true });
  const claim = (who: string, id: string, n: number) => go(who, 'check_medal', { p_medal: id, p_link: `https://results.example/r/${n}`, p_name: 'Tao Longname', p_born: '1990-01-01', p_bib: `${n}`, p_field: 'm' });
  const judge = async (id: string, ok: boolean) => go(rev, 'review_medal', { p_medal: id, p_sent: (await db.query<any>('select created_at::text as t from app.claims where medal_id = $1', [id])).rows[0].t, p_ok: ok, p_note: ok ? null : 'Wrong year' });
  await add(a, medal); await claim(a, medal, 71); assert.deepEqual(await news(), ['Una: check from Tao', 'Vic: check from Tao']); await judge(medal, false); assert.deepEqual(await news(), ['Tao: unmatched']);
  await db.query(`update app.claims set created_at = created_at - interval '1 minute'`); await news(); await claim(a, medal, 72); assert.equal((await news()).length, 2, 'sent again'); await judge(medal, true); const [x] = await news(true); assert.deepEqual([who.get(x.phone), x.kind, x.about, x.who], ['Tao', 'verified', 'Zion 100', null]);
  const mine = randomUUID(); await add(both, mine); await claim(both, mine, 73); assert.deepEqual(await news(), ['Una: check from Vic'], 'nobody is told to check their own');
  await go(a, 'report', { p_kind: 'person', p_target: both, p_reason: 'Rude' }); assert.deepEqual(await news(), ['Una: report from Tao', 'Vic: report from Tao']); assert.ok(!/Longname|Rude|Wrong year|results\.example/.test(everything.join()));
  await db.query('delete from app.reviewers');
});

test('what someone switched off stays off, and a block goes both ways', async () => {
  const [a, b] = [await person('Wes'), await person('Xia')]; await befriend(a, b); await join(a);
  const item = { p_owner: b, p_item: 'race|x|1' };
  assert.deepEqual(await go(b, 'snapshot', { p_week: '2026-12-28' }).then((s) => [s.me.push_asks, s.me.push_cheers]), [true, true]);
  await go(b, 'set_pushes', { p_asks: false, p_cheers: true }); await go(a, 'call_out', { p_to: b, p_race: PHX }); await go(a, 'add_comment', { p_id: randomUUID(), ...item, p_text: 'Hi' }); assert.deepEqual(await news(), ['Xia: comment from Wes']);
  await go(b, 'set_pushes', { p_asks: true, p_cheers: false }); await go(a, 'add_comment', { p_id: randomUUID(), ...item, p_text: 'Hi' }); await go(a, 'send_plan', { p_race: PHX, p_to: [b] }); assert.deepEqual(await news(), ['Xia: plan from Wes']);
  // Blocked while something was waiting
  await go(a, 'send_plan', { p_race: PHX, p_to: [b] }); await db.query(`insert into app.pushes (to_user, kind, from_user) values ($1, 'plan', $2)`, [b, a]); await go(b, 'set_block', { p_user: a, p_on: true }); assert.deepEqual(await news(), []);
  assert.deepEqual(await go(b, 'snapshot', { p_week: '2026-12-28' }).then((s) => [s.me.push_asks, s.me.push_cheers]), [true, false]);
});

test('a phone is one person’s at a time, and goes with them', async () => {
  const [a, b] = [await person('Yan', true), await person('Zed', true)], phones = async (id: string) => (await db.query<any>('select token, zone, test from app.phones where user_id = $1 order by seen_at', [id])).rows, t = token();
  await go(a, 'set_phone', { p_token: t.toUpperCase(), p_zone: 'Asia/Tokyo' }); assert.deepEqual(await phones(a), [{ token: t, zone: 'Asia/Tokyo', test: false }]);
  await go(b, 'set_phone', { p_token: t, p_zone: 'Middle/Earth' }); assert.deepEqual([await phones(a), await phones(b)], [[], [{ token: t, zone: 'UTC', test: false }]], 'someone else signed in on it');
  await go(a, 'forget_phone', { p_token: t }); assert.equal((await phones(b)).length, 1, 'only whose it is can take it off');
  await sender('note_phone', { p_token: t, p_test: true }); assert.equal((await phones(b))[0].test, true); await go(b, 'set_phone', { p_token: t, p_zone: 'UTC' }); assert.equal((await phones(b))[0].test, true);
  const copy = await go(b, 'my_data'); assert.deepEqual([copy.phones.map((p: any) => [p.address, p.time_zone]), copy.notifications_on_their_way, copy.profile.push_asks], [[[t, 'UTC']], 0, true]); await go(b, 'forget_phone', { p_token: t }); assert.equal((await phones(b)).length, 0);
  for (let i = 0; i < 7; i++) { await go(a, 'set_phone', { p_token: token(), p_zone: 'UTC' }); await new Promise((r) => setTimeout(r, 3)); } assert.equal((await phones(a)).length, 5);
  const [last] = (await phones(a)).slice(-1); await sender('note_phone', { p_token: last.token, p_test: null }); assert.equal((await phones(a)).length, 4, 'Apple says it is gone'); await go(a, 'delete_account'); assert.equal((await phones(a)).length, 0);
  for (const bad of ['', 'xyz', 'a'.repeat(63), `${'a'.repeat(64)}'`]) await assert.rejects(go(b, 'set_phone', { p_token: bad, p_zone: 'UTC' }), /check constraint/, bad);
});

test('after everything that is news for a friend, the app has it sent', async () => {
  // The ones that did not come up above
  const [a, b, c, rev] = [await person('Abe'), await person('Bee'), await person('Cat'), await person('Rev')], race = `added-${randomUUID()}`, game = randomUUID(); await befriend(a, b); await befriend(b, c); await join(a); await join(c);
  await go(c, 'ask_friend', { p_user: a }); assert.deepEqual(await news(), ['Abe: ask from Cat']); await go(a, 'answer_friend', { p_user: c, p_yes: true }); await news();
  await go(a, 'call_out', { p_to: b, p_race: PHX }); await go(a, 'send_plan', { p_race: PHX, p_to: [b] }); await news(); await go(b, 'answer_plan', { p_from: a, p_race: PHX, p_yes: true }); assert.deepEqual(await news(), ['Abe: in from Bee'], 'taking the plan is a yes too');
  await go(a, 'add_race', { p_id: race, p_type: 'half', p_race: { name: 'Quiet Half', city: 'Denver', start: '2027-08-01', lat: 39, lon: -104 }, p_private: true, p_to: [] }); assert.deepEqual(await news(), []); await go(a, 'invite_race', { p_race: race, p_to: [b] }); assert.deepEqual(await news(), ['Bee: race from Abe']);
  const week = new Date(); week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7)); await go(a, 'start_challenge', { p_id: game, p_measure: 'time', p_starts: week.toISOString().slice(0, 10), p_weeks: 1, p_to: [] }); assert.deepEqual(await news(), []); await go(a, 'invite_challenge', { p_id: game, p_to: [c] }); assert.deepEqual(await news(), ['Cat: challenge from Abe']);
  await db.query('insert into app.reviewers values ($1)', [rev]); await go(a, 'set_block', { p_user: b, p_on: true }); assert.deepEqual(await news(), ['Rev: report from Abe'], 'a block is something to look at');
  assert.deepEqual([...told].sort(), [...TELLING].sort());
});

test('nobody can read the queue, send one by hand, or use the pass', async () => {
  const a = await person('Nosy');
  for (const role of ['anon', 'authenticated', 'service_role']) for (const t of ['phones', 'pushes', 'push_pass']) await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query(`select * from app.${t}`); }), /permission denied/, `${role} ${t}`);
  for (const uid of [a, null]) for (const [fn, args] of [['take_pushes', {}], ['keep_pass', { p_pass: 'x' }], ['note_phone', { p_token: 'x', p_test: null }]] as const) await assert.rejects(go(uid, fn, args), /permission denied/, fn);
  for (const [fn, args] of [['set_phone', { p_token: token(), p_zone: 'UTC' }], ['forget_phone', { p_token: 'x' }], ['set_pushes', { p_asks: true, p_cheers: true }]] as const) await assert.rejects(go(null, fn, args), /permission denied/, fn);
});

test('one pass at a time, and old news is thrown away', async () => {
  assert.equal(await sender('keep_pass', { p_pass: 'one' }), 'one'); assert.equal(await sender('keep_pass', { p_pass: 'two' }), 'one', 'too soon for another'); assert.equal((await sender('take_pushes')).pass, 'one');
  await db.query(`update app.push_pass set made_at = now() - interval '50 minutes'`); assert.equal((await sender('take_pushes')).pass, null); assert.equal(await sender('keep_pass', { p_pass: 'three' }), 'three');
  const a = await person('Late'); await db.query(`insert into app.pushes (to_user, kind, created_at) values ($1, 'ask', now() - interval '7 hours')`, [a]); assert.deepEqual(await news(), []); assert.equal((await db.query('select 1 from app.pushes')).rows.length, 0);
});

test('when a notification goes wrong, what someone was doing still works', async () => {
  const [a, b] = [await person('Safe'), await person('Sound')]; await db.exec('alter function app.push(uuid, text, uuid, text, text, int) rename to gone');
  await go(a, 'add_friend', { p_code: (await db.query<any>('select code from app.profiles where id = $1', [b])).rows[0].code }); assert.equal((await go(b, 'snapshot', { p_week: '2026-12-28' })).asks.length, 1);
  await db.exec('alter function app.gone(uuid, text, uuid, text, text, int) rename to push');
});
