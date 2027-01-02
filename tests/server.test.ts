/// <reference types="node" />
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

import type { PGlite } from '@electric-sql/pglite';

import { seedSql } from '../scripts/build-seed';
import { monday } from '../src/lib/dates';
import { CITY_NAMES } from '../src/lib/cities';
import { shortName } from '../src/lib/new-race';
import { CLUBS } from '../src/lib/clubs';
import { GEAR } from '../src/lib/gear';
import { TERMS } from '../src/lib/terms';
import { RACES } from '../src/lib/races';
import { STANDARDS } from '../src/lib/medals';
import { myScore, standings, status } from '../src/lib/challenge';
import { committed, headcount, ME, progress } from '../src/lib/select';
import { applySnapshot, cheerKey, privatePart } from '../src/lib/snapshot';
import { EMPTY } from '../src/lib/types';
import { yearOf } from '../src/lib/year';
import { call, openDb } from './db';

let db: PGlite;
const WEEK = monday();
const PHX = 'hx-phx';
const go = (uid: string | null, fn: string, args?: Record<string, unknown>) => call(db, uid, fn, args);
const snap = (uid: string) => go(uid, 'snapshot', { p_week: WEEK });
const person = async (name: string) => {
  const id = randomUUID();
  await db.query('insert into auth.users values ($1)', [id]);
  await go(id, 'save_profile', { p_name: name, p_home: 'Denver', p_level: 0 });
  return id;
};
// The test database's clock only ticks every millisecond. Wait one out when the order matters.
const tick = () => new Promise((r) => setTimeout(r, 3));
const join = (uid: string, race = PHX, stage = 1) => go(uid, 'set_stage', { p_race: race, p_stage: stage });
const post = async (uid: string, body: string, race = PHX) => {
  const id = randomUUID();
  await go(uid, 'add_post', { p_id: id, p_race: race, p_body: body });
  return id;
};
const names = (s: any) => s.people.map((p: any) => p.name).sort();

before(async () => { db = await openDb(); });

test('the seed file matches the race list in the app', () => {
  assert.equal(readFileSync('supabase/migrations/0002_seed.sql', 'utf8'), seedSql());
});

test('nobody gets in without signing in, and tables cannot be read directly', async () => {
  await assert.rejects(go(null, 'snapshot', { p_week: WEEK }), /permission denied/);
  await assert.rejects(go(null, 'delete_account'), /permission denied/);
  for (const role of ['anon', 'authenticated'])
    for (const t of ['profiles', 'entries', 'posts', 'reports', 'private_data', 'faces', 'races', 'friends', 'plans', 'gear_picks', 'high_fives', 'medals', 'claims', 'reviewers', 'rests', 'nudges', 'extras', 'challenges', 'players', 'wishes', 'comments', 'meets', 'meet_guests', 'callouts', 'golden'])
      await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query(`select * from app.${t}`); }), /permission denied/, `${role} ${t}`);
});

test('people only see friends and crewmates, never strangers', async () => {
  const [a, b, shy, pal] = [await person('Alex'), await person('Bea'), await person('Shy'), await person('Olly')];
  await join(a); await join(b); await join(b, 'ma-bos'); await join(shy, 'ma-ber'); await join(pal, 'ma-ber'); await join(pal, 'ma-chi', 0);
  await befriend(a, pal);
  const s = await snap(a);
  assert.deepEqual(names(s), ['Bea', 'Olly']);
  assert.deepEqual(find(s, b).races.map((r: any) => r.race), [PHX], 'a crewmate only shows the shared race');
  assert.equal(find(s, pal).races.length, 2, 'a friend shows all of them');
  assert.equal(s.counts['ma-ber'], 2, 'counts include strangers without naming them');
  assert.equal(s.counts['ma-chi'], undefined, 'interested does not count as committed');
  assert.ok(!JSON.stringify(s).includes(shy));
  await assert.rejects(go(a, 'ask_friend', { p_user: shy }), /nobody_there/, 'a stranger can only be added with their code');
});

test('a huge race sends 200 crewmates, friends and whoever is chatting', async () => {
  const [a, pal, talker] = [await person('Ana'), await person('Pal'), await person('Talker')];
  for (const u of [a, pal, talker]) await join(u, 'ma-tyo', 1);
  await befriend(a, pal);
  await post(talker, 'hello Tokyo', 'ma-tyo');
  await db.exec(`with u as (insert into auth.users select gen_random_uuid() from generate_series(1, 1500) returning id),
    p as (insert into app.profiles (id, name, home, level, code) select id, 'Runner', 'Denver', 0, app.new_code() from u returning id)
    select count(*) from p;
    insert into app.entries (user_id, race_id, stage) select id, 'ma-tyo', 2 from app.profiles where name = 'Runner'`);
  const start = Date.now();
  const s = await snap(a);
  assert.ok(Date.now() - start < 2000, 'and stays quick');
  assert.equal(s.people.length, 202);
  assert.ok(find(s, pal) && find(s, talker));
  assert.equal(s.counts['ma-tyo'], 1503);
  await db.exec(`delete from auth.users where id in (select id from app.profiles where name = 'Runner')`);
});

test('packing lists and bib numbers stay private', async () => {
  const [a, b] = [await person('Gia'), await person('Hal')];
  await join(a); await join(b);
  await go(a, 'save_private', { p_data: { entries: { [PHX]: { bib: '4821', aim: 5432 } } } });
  assert.deepEqual((await snap(a)).private.entries[PHX], { bib: '4821', aim: 5432 });
  assert.ok(!JSON.stringify(await snap(b)).includes('4821'));
});

test('check-ins are counted for the crew, and only for races you are on', async () => {
  const [a, b] = [await person('Ina'), await person('Jo')];
  await join(a); await join(b);
  const tick = (p_done: boolean, p_session: number, p_race = PHX, p_week = WEEK) => go(a, 'set_checkin', { p_race, p_week, p_session, p_done });
  await tick(true, 0); await tick(true, 2); await tick(true, 2); await tick(true, 1); await tick(false, 1);
  assert.equal((await snap(b)).people.find((p: any) => p.name === 'Ina').done[PHX].length, 2);
  assert.equal((await snap(a)).checkins.length, 2);
  await assert.rejects(tick(true, 0, 'ma-bos'), /not_on_race/);
  await assert.rejects(tick(true, 0, PHX, '2020-01-06'), /bad_week/);
});

test('chat: only the crew, no foul words, no flooding, and only you delete yours', async () => {
  const [a, b, out] = [await person('Kai'), await person('Lea'), await person('Moe')];
  await join(a, 'ob-atl'); await join(b, 'ob-atl');
  const id = await post(a, '100 wall balls. My butt hurts and the sled sucks!', 'ob-atl');
  assert.ok((await snap(b)).posts.some((p: any) => p.id === id && p.who === a));
  assert.equal((await snap(out)).posts.length, 0);
  await assert.rejects(post(out, 'hi', 'ob-atl'), /not_on_race/);
  for (const bad of ['what a cunt', 'you C.U.N.T'.replace(/\./g, ''), 'total b1tch']) await assert.rejects(post(a, bad, 'ob-atl'), /blocked_words/, bad);
  await go(b, 'delete_post', { p_id: id });
  assert.ok((await snap(a)).posts.some((p: any) => p.id === id), 'someone else cannot delete it');
  await go(a, 'delete_post', { p_id: id });
  assert.ok(!(await snap(a)).posts.some((p: any) => p.id === id));
  for (let i = 0; i < 10; i++) await post(b, `post ${i}`, 'ob-atl');
  await assert.rejects(post(b, 'one more', 'ob-atl'), /slow_down/);
  await assert.rejects(go(a, 'save_profile', { p_name: 'Cunt', p_home: 'Denver', p_level: 0 }), /blocked_words/);
});

test('blocking works both ways, tells the owner, and can be undone', async () => {
  const [a, b] = [await person('Ned'), await person('Ola')];
  await join(a, 'ul-lea'); await join(b, 'ul-lea');
  await post(b, 'hello Ned', 'ul-lea');
  await go(a, 'set_block', { p_user: b, p_on: true });
  const [sa, sb] = [await snap(a), await snap(b)];
  assert.ok(!names(sa).includes('Ola') && !names(sb).includes('Ned'));
  assert.equal(sa.posts.length, 0);
  assert.deepEqual(sa.blocked, [{ id: b, name: 'Ola' }]);
  assert.deepEqual(sb.blocked, [], 'the other person is not told');
  await assert.rejects(go(b, 'send_cheer', { p_to: a, p_race: 'ul-lea', p_week: WEEK }), /not_on_race/);
  assert.equal((await db.query(`select 1 from app.reports where kind = 'block' and target = $1`, [b])).rows.length, 1);
  await go(b, 'set_block', { p_user: a, p_on: false });
  assert.ok(!names(await snap(b)).includes('Ned'), 'the blocked person cannot lift it');
  await go(a, 'set_block', { p_user: b, p_on: false });
  assert.ok(names(await snap(a)).includes('Ola'));
});

test('a report hides the post for you, and three reports hide it for everyone', async () => {
  const [author, ...r] = [await person('Pat'), await person('Q1'), await person('Q2'), await person('Q3'), await person('Q4')];
  for (const u of [author, ...r]) await join(u, 'tr-tul');
  const id = await post(author, 'buy my stuff', 'tr-tul');
  const sees = async (u: string) => (await snap(u)).posts.some((p: any) => p.id === id);
  const rep = (u: string) => go(u, 'report', { p_kind: 'post', p_target: id, p_reason: 'Spam' });
  await rep(r[0]); await rep(r[0]); await rep(r[0]);
  assert.equal(await sees(r[0]), false);
  assert.equal(await sees(r[3]), true, 'one person cannot hide it alone');
  await rep(r[1]); await rep(r[2]);
  assert.equal(await sees(r[3]), false);
  await assert.rejects(go(r[0], 'report', { p_kind: 'race', p_target: PHX, p_reason: 'x' }), /gone/, 'built-in races cannot be reported away');
});

test('added races: shared, limited, and cleaned up', async () => {
  const [a, b] = [await person('Rae'), await person('Sol')];
  const add = (o: object = {}, part: object = {}) => go(a, 'add_race', { p_id: `added-${randomUUID()}`, p_type: 'half', p_race: { name: 'Moab Trail Half Marathon', city: 'Denver', start: `${new Date().getFullYear() + 1}-06-05`, lat: 38, lon: -109, note: null, ...part }, p_private: false, p_to: [], ...o });
  const id = `added-${randomUUID()}`;
  await add({ p_id: id });
  const seen = (await snap(b)).races.find((r: any) => r.id === id);
  assert.equal(seen.label, 'Moab Trail Half');
  assert.equal(seen.mine, false);
  await assert.rejects(add({ p_id: 'hx-phx' }), /bad_id/);
  await assert.rejects(add({}, { start: '2020-01-01' }), /bad_date/);
  for (let i = 0; i < 4; i++) await add();
  await assert.rejects(add(), /slow_down/);
  await join(b, id);
  await go(a, 'leave_race', { p_race: id });
  assert.ok((await snap(b)).races.some((r: any) => r.id === id), 'stays while someone is on it');
  await go(b, 'leave_race', { p_race: id });
  assert.ok(!(await snap(b)).races.some((r: any) => r.id === id));
  await go(a, 'leave_race', { p_race: PHX });
  assert.equal((await db.query('select 1 from app.races where not added')).rows.length, RACES.length, 'built-in races are never removed');
});

test('deleting an account removes every trace of that person', async () => {
  const [a, b] = [await person('Tia'), await person('Uma')];
  await join(a, 'ma-dul'); await join(b, 'ma-dul');
  await post(a, 'goodbye', 'ma-dul');
  await go(a, 'save_private', { p_data: { gear: {} } });
  await go(a, 'set_checkin', { p_race: 'ma-dul', p_week: WEEK, p_session: 0, p_done: true });
  await go(b, 'send_cheer', { p_to: a, p_race: 'ma-dul', p_week: WEEK });
  await go(a, 'delete_account');
  assert.ok(!JSON.stringify(await snap(b)).includes(a));
  for (const [t, c] of [['profiles', 'id'], ['entries', 'user_id'], ['posts', 'user_id'], ['checkins', 'user_id'], ['private_data', 'user_id'], ['cheers', 'to_user']])
    assert.equal((await db.query(`select 1 from app.${t} where ${c} = $1`, [a])).rows.length, 0, t);
  assert.equal((await db.query('select 1 from auth.users where id = $1', [a])).rows.length, 0);
  assert.equal((await db.query('select 1 from auth.users where id = $1', [b])).rows.length, 1);
});

const befriend = async (a: string, b: string) => { await go(a, 'add_friend', { p_code: (await snap(b)).me.code }); await go(b, 'answer_friend', { p_user: a, p_yes: true }); };
const find = (s: any, id: string) => s.people.find((p: any) => p.id === id);

test('friends: ask with a code, accept, and see each other’s races', async () => {
  const [a, b, c] = [await person('Ada'), await person('Bo'), await person('Cy')];
  await join(b, 'ma-ber', 2); await go(b, 'set_checkin', { p_race: 'ma-ber', p_week: WEEK, p_session: 2, p_done: true });
  const code = (await snap(b)).me.code;
  assert.match(code, /^[B-DF-HJ-NP-TV-Z2-9]{6}$/);
  assert.equal(await go(a, 'add_friend', { p_code: ` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} ` }), 'asked', 'spaces, dashes and small letters are fine');
  assert.equal(find(await snap(a), b), undefined, 'asking shows nothing yet');
  assert.deepEqual((await snap(a)).asked, [b]);
  assert.deepEqual((await snap(b)).asks, [{ id: a, name: 'Ada', home: 'Denver' }]);
  await go(b, 'answer_friend', { p_user: a, p_yes: true });
  const seen = find(await snap(a), b);
  assert.equal(seen.friend, true);
  assert.deepEqual(seen.races, [{ race: 'ma-ber', stage: 2, level: 0, goal: null }], 'a friend’s races show even when you do not share one');
  assert.deepEqual(seen.done, { 'ma-ber': [2] });
  assert.equal(find(await snap(c), b), undefined);
  await assert.rejects(go(a, 'add_friend', { p_code: 'ZZZZZZ' }), /nobody_there/);
  await assert.rejects(go(a, 'add_friend', { p_code: (await snap(a)).me.code }), /that_is_you/);
  await assert.rejects(go(c, 'ask_friend', { p_user: a }), /nobody_there/, 'no asking private strangers without a code');
  await go(b, 'remove_friend', { p_user: a });
  assert.equal(find(await snap(a), b), undefined);
});

test('friends: turning someone down is quiet and sticks, and asking each other counts as yes', async () => {
  const [a, b] = [await person('Dot'), await person('Eli')];
  await join(a, 'ha-den'); await join(b, 'ha-den');
  assert.equal(await go(a, 'ask_friend', { p_user: b }), 'asked');
  await go(b, 'answer_friend', { p_user: a, p_yes: false });
  assert.deepEqual((await snap(a)).asked, [b], 'still just looks asked');
  await go(a, 'ask_friend', { p_user: b }); await go(a, 'remove_friend', { p_user: b }); await go(a, 'ask_friend', { p_user: b });
  assert.deepEqual((await snap(b)).asks, [], 'asking again does not bother them');
  assert.equal(await go(b, 'ask_friend', { p_user: a }), 'friends', 'they can change their mind');
  assert.equal(find(await snap(a), b).friend, true);
});

test('blocking ends a friendship and stops new requests', async () => {
  const [a, b] = [await person('Fay'), await person('Gus')];
  await join(a); await befriend(a, b); await go(a, 'send_plan', { p_race: PHX, p_to: [b] });
  await go(b, 'set_block', { p_user: a, p_on: true });
  assert.equal(find(await snap(a), b), undefined);
  assert.deepEqual((await snap(b)).plans, []);
  await assert.rejects(go(a, 'add_friend', { p_code: (await snap(b)).me.code }), /nobody_there/, 'looks the same as a wrong code');
  await go(b, 'set_block', { p_user: a, p_on: false });
  assert.equal(find(await snap(a), b), undefined, 'unblocking does not bring the friendship back');
});

test('a plan goes to friends only, and saying yes starts the same plan', async () => {
  const [a, b, c] = [await person('Hana'), await person('Ike'), await person('Jun')];
  await join(a, 'tr-lak', 2); await go(a, 'set_level', { p_race: 'tr-lak', p_level: 1 });
  await assert.rejects(go(a, 'send_plan', { p_race: 'tr-lak', p_to: [b] }), /not_friends/);
  await befriend(a, b); await befriend(a, c);
  await assert.rejects(go(a, 'send_plan', { p_race: 'ma-bos', p_to: [b] }), /not_on_race/);
  await go(a, 'send_plan', { p_race: 'tr-lak', p_to: [b, c, b] });
  assert.deepEqual((await snap(b)).plans, [{ from: a, race: 'tr-lak', level: 1 }]);
  assert.equal((await snap(a)).sent.length, 2);
  await join(b, 'tr-lak', 0);
  await go(b, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: true });
  assert.deepEqual((await snap(b)).entries, [{ race: 'tr-lak', stage: 1, level: 1, goal: null }]);
  await go(c, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: false });
  assert.deepEqual((await snap(c)).entries, []);
  await go(a, 'send_plan', { p_race: 'tr-lak', p_to: [c] });
  assert.deepEqual((await snap(c)).plans, [], 'no pestering after a no');
  await assert.rejects(go(c, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: true }), /plan_gone/);
  // Someone who already registered keeps that
  const d = await person('Kit'); await befriend(a, d); await join(d, 'tr-lak', 2);
  await go(a, 'send_plan', { p_race: 'tr-lak', p_to: [d] }); await go(d, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: true });
  assert.deepEqual((await snap(d)).entries, [{ race: 'tr-lak', stage: 2, level: 1, goal: null }]);
});

const back = (weeks: number) => { const d = new Date(`${WEEK}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - weeks * 7); return d.toISOString().slice(0, 10); };
const nudge = (from: string, to: string, race = PHX, note = 1) => go(from, 'send_nudge', { p_to: to, p_race: race, p_note: note });
test('the advanced plan can be picked, trained and sent, and nothing past it', async () => {
  const [a, b] = [await person('Ada'), await person('Ben')]; await befriend(a, b);
  await join(a, 'ma-seo', 1); await go(a, 'set_level', { p_race: 'ma-seo', p_level: 2 });
  await go(a, 'set_checkin', { p_race: 'ma-seo', p_week: WEEK, p_session: 6, p_done: true });
  await go(a, 'send_plan', { p_race: 'ma-seo', p_to: [b] });
  assert.deepEqual((await snap(b)).plans.map((x: { level: number }) => x.level), [2]);
  await go(b, 'answer_plan', { p_from: a, p_race: 'ma-seo', p_yes: true });
  assert.deepEqual((await snap(b)).entries, [{ race: 'ma-seo', stage: 1, level: 2, goal: null }]);
  await assert.rejects(go(a, 'set_level', { p_race: 'ma-seo', p_level: 3 }), /level_check/);
  await go(a, 'save_profile', { p_name: 'Ada', p_home: 'São Paulo, Brazil', p_level: 2 }); assert.equal((await snap(a)).me.home, 'São Paulo, Brazil');
});
test('a nudge reaches a friend, goes once they train, and tells the sender it worked', async () => {
  const [a, b, crew] = [await person('Ari'), await person('Bo'), await person('Cy')];
  await befriend(a, b);
  for (const u of [a, b, crew]) await join(u);
  await nudge(a, b);
  const [n] = (await snap(b)).nudges;
  assert.deepEqual([n.from, n.race, n.note], [a, PHX, 1]);
  assert.equal((await snap(a)).nudged[0].did, null);
  await assert.rejects(nudge(a, b), /nudged_already/, 'once a day');
  await assert.rejects(nudge(crew, b), /not_friends/, 'crewmates cannot nudge');
  await go(b, 'set_checkin', { p_race: PHX, p_week: WEEK, p_session: 2, p_done: true });
  assert.deepEqual((await snap(b)).nudges, []);
  assert.equal((await snap(a)).nudged[0].did, `${WEEK}|2`);
  assert.deepEqual((await snap(crew)).nudged, []);
  await db.query(`update app.nudges set created_at = now() - interval '21 hours' where from_user = $1`, [a]);
  await db.query('delete from app.checkins where user_id = $1', [b]);
  await nudge(a, b, PHX, 0);
  assert.equal((await snap(b)).nudges[0].note, 0);
  await go(b, 'close_nudge', { p_from: a });
  assert.deepEqual((await snap(b)).nudges, []);
  await go(b, 'remove_friend', { p_user: a });
  assert.deepEqual((await snap(a)).nudged, []);
});
test('nobody is nudged when they said no, took the week off, or are not training', async () => {
  const [a, b] = [await person('Dee'), await person('Eli')];
  await befriend(a, b);
  await assert.rejects(nudge(a, b), /no_nudge/, 'not on the race');
  await join(b, PHX, 0); await assert.rejects(nudge(a, b), /no_nudge/, 'only interested');
  await join(b);
  await go(b, 'set_nudges', { p_on: false });
  assert.equal(find(await snap(a), b).nudges, false);
  await assert.rejects(nudge(a, b), /no_nudge/);
  await go(b, 'set_nudges', { p_on: true }); await go(b, 'set_rest', { p_week: WEEK, p_on: true });
  assert.deepEqual(find(await snap(a), b).rests, [WEEK]); assert.deepEqual((await snap(b)).rests, [WEEK]);
  await assert.rejects(nudge(a, b), /no_nudge/);
  await go(b, 'set_rest', { p_week: WEEK, p_on: false });
  await assert.rejects(nudge(a, b, PHX, 10), /check/); await assert.rejects(nudge(a, a), /not_friends/);
  await nudge(a, b);
  for (const [fn, args] of [['send_nudge', { p_to: b, p_race: PHX, p_note: 1 }], ['close_nudge', { p_from: a }], ['set_goal', { p_race: PHX, p_goal: 1 }], ['set_rest', { p_week: WEEK, p_on: true }], ['set_nudges', { p_on: true }]] as const)
    await assert.rejects(go(null, fn, args), /permission denied/, fn);
});
test('friends see week goals and past weeks, crewmates only see this week', async () => {
  const [a, b, crew] = [await person('Fay'), await person('Gus'), await person('Hana')];
  await befriend(a, b);
  for (const u of [a, crew]) await join(u, 'ma-aus');
  await go(a, 'set_goal', { p_race: 'ma-aus', p_goal: 3 });
  for (const [w, sessions] of [[0, 1], [1, 3], [2, 2], [9, 4]] as const)
    for (let i = 0; i < sessions; i++) await db.query('insert into app.checkins (user_id, race_id, week, session) values ($1, $2, $3, $4)', [a, 'ma-aus', back(w), i]);
  // The app only takes this week off, and the server turns down older weeks from midweek on.
  await db.query('insert into app.rests (user_id, week) values ($1, $2)', [a, back(1)]);
  const seen = find(await snap(b), a);
  assert.deepEqual(seen.history, { 'ma-aus': { [back(1)]: 3, [back(2)]: 2 } }, 'seven weeks back, without this one');
  assert.deepEqual(seen.done, { 'ma-aus': [0] });
  assert.equal(seen.races[0].goal, 3); assert.deepEqual(seen.rests, [back(1)]);
  const c = find(await snap(crew), a);
  assert.deepEqual([c.history, c.rests, c.nudges], [{}, [], false]);
  const own = applySnapshot(EMPTY, await snap(a), a);
  assert.equal(own.mine['ma-aus'].goal, 3);
  assert.deepEqual(own.done[`ma-aus|${back(9)}`], [0, 1, 2, 3], 'my own log keeps every week of the plan');
  await assert.rejects(go(a, 'set_goal', { p_race: 'ma-aus', p_goal: 0 }), /check/);
  await go(a, 'set_goal', { p_race: 'ma-aus', p_goal: null });
  assert.equal((await snap(a)).entries[0].goal, null);
  await assert.rejects(go(a, 'set_rest', { p_week: back(5), p_on: true }), /bad_week/);
});

test('gear picks reach friends and crewmates, are filtered, and can be cleared', async () => {
  const [a, b, crew, far] = [await person('Lou'), await person('Mo'), await person('Nan'), await person('Oz')];
  await befriend(a, b); await join(a, 'ob-big'); await join(crew, 'ob-big'); await join(far, 'ma-tyo');
  await go(a, 'set_pick', { p_type: 'obstacle', p_slot: 'shoes', p_item: ' Salomon Speedcross 6 ' });
  await go(a, 'set_pick', { p_type: 'marathon', p_slot: 'shoes', p_item: 'Nike Alphafly 3' });
  await go(far, 'set_pick', { p_type: 'marathon', p_slot: 'shoes', p_item: 'secret shoe' });
  assert.deepEqual(find(await snap(b), a).gear, { 'marathon|shoes': 'Nike Alphafly 3', 'obstacle|shoes': 'Salomon Speedcross 6' });
  assert.deepEqual(find(await snap(crew), a).gear, { 'obstacle|shoes': 'Salomon Speedcross 6' }, 'crew only see gear for the race you share');
  assert.equal(find(await snap(b), far), undefined);
  await assert.rejects(go(a, 'set_pick', { p_type: 'obstacle', p_slot: 'shoes', p_item: 'cunt shoes' }), /blocked_words/);
  await go(a, 'set_pick', { p_type: 'obstacle', p_slot: 'shoes', p_item: '' });
  assert.deepEqual((await snap(a)).picks, { 'marathon|shoes': 'Nike Alphafly 3' });
  await go(b, 'report', { p_kind: 'person', p_target: a, p_reason: 'x' });
  assert.match((await db.query<any>(`select evidence from app.reports where target = $1`, [a])).rows[0].evidence, /Alphafly/);
});

const medal = (o: Record<string, unknown> = {}) => ({ p_id: randomUUID(), p_race: null, p_type: 'marathon', p_name: 'Chicago Marathon', p_on: '2025-10-12', p_secs: 11045, p_rank: 3, p_shown: true, ...o });
test('medals show to people who can see you, unless you hide them', async () => {
  const [a, b, crew, out] = [await person('Tia'), await person('Uma'), await person('Vic'), await person('Wes')];
  await befriend(a, b); await join(a, 'ma-dul'); await join(crew, 'ma-dul');
  const one = medal(), hidden = medal({ p_name: 'Slow Marathon', p_shown: false, p_rank: 1 });
  await go(a, 'save_medal', one); await go(a, 'save_medal', hidden);
  assert.equal((await snap(a)).medals.length, 2);
  for (const u of [b, crew]) {
    const got = find(await snap(u), a).medals;
    assert.deepEqual(got, [{ id: one.p_id, type: 'marathon', name: 'Chicago Marathon', date: '2025-10-12', secs: 11045, rank: 2, shown: true, verified: false }], 'a gold time hangs as silver until it is checked');
  }
  assert.equal(find(await snap(out), a), undefined);
  assert.ok(!JSON.stringify([await snap(b), await snap(crew)]).includes('Slow Marathon'));
  assert.deepEqual((await snap(b)).feed.map((f: any) => f.item).filter((x: string) => x.startsWith('medal')), ['medal|marathon|2|Chicago Marathon']);
  // Only the owner can change or remove one
  await assert.rejects(go(b, 'save_medal', { ...one, p_name: 'Mine now' }), /gone/);
  await go(b, 'delete_medal', { p_id: one.p_id });
  await go(a, 'save_medal', { ...one, p_secs: 9900, p_rank: 4 });
  assert.equal((await snap(a)).medals.find((m: any) => m.id === one.p_id).goal, 4);
  await go(a, 'delete_medal', { p_id: one.p_id });
  assert.equal((await snap(a)).medals.length, 1);
});
test('medals are checked', async () => {
  const a = await person('Xan');
  await assert.rejects(go(a, 'save_medal', medal({ p_name: 'cunt run' })), /blocked_words/);
  await assert.rejects(go(a, 'save_medal', medal({ p_on: '2099-01-01' })), /bad_date/);
  await assert.rejects(go(a, 'save_medal', medal({ p_race: 'ma-bos' })), /bad_date/, 'not before the race has happened');
  await assert.rejects(go(a, 'save_medal', medal({ p_race: 'nope' })), /race_gone/);
  await assert.rejects(go(a, 'save_medal', medal({ p_secs: null, p_rank: 4 })), /check/, 'no rank without a time');
  await assert.rejects(go(a, 'save_medal', medal({ p_rank: 5 })), /check/);
  await assert.rejects(call(db, null, 'save_medal', medal()));
  // A race in the app names its own medal, and only gives one
  await db.query(`insert into app.races (id, type, name, label, city, start_date, lat, lon) values ('old', 'half', 'Old Half', 'Old', 'Denver', current_date - 3, 1, 1)`);
  await join(a, 'old', 3);
  const m = medal({ p_race: 'old', p_name: 'Something else', p_secs: 7000, p_rank: 2 });
  await go(a, 'save_medal', m);
  assert.deepEqual((({ type, name, race }) => ({ type, name, race }))((await snap(a)).medals[0]), { type: 'half', name: 'Old Half', race: 'old' });
  assert.deepEqual((await snap(a)).feed.map((f: any) => f.item), ['medal|half|2|Old Half'], 'the medal replaces "finished"');
  await assert.rejects(go(a, 'save_medal', { ...m, p_id: randomUUID() }), /unique/);
  await go(a, 'report', { p_kind: 'person', p_target: a, p_reason: 'x' });
  assert.match((await db.query<any>(`select evidence from app.reports where target = $1`, [a])).rows[0].evidence, /Old Half/);
  await db.query(`delete from app.races where id = 'old'`);
  assert.equal((await snap(a)).medals.length, 1, 'a medal outlives its race');
});
const proof = (m: string, o: Record<string, unknown> = {}) => ({ p_medal: m, p_link: 'https://results.example.com/chicago?bib=123', p_name: 'Yara Example', p_born: '1990-06-15', p_bib: '123', p_field: 'w', ...o });
const reviewer = async (name: string) => { const id = await person(name); await db.query('insert into app.reviewers values ($1)', [id]); return id; };
const mine = async (u: string, id: string) => (await snap(u)).medals.find((m: any) => m.id === id);
test('gold needs a result that a reviewer has matched', async () => {
  const [a, b, rev] = [await person('Yara'), await person('Zed'), await reviewer('Rev')];
  await befriend(a, b);
  const m = medal();
  await go(a, 'save_medal', m);
  assert.deepEqual((({ rank, goal, verified, waiting }) => ({ rank, goal, verified, waiting }))(await mine(a, m.p_id)), { rank: 2, goal: 3, verified: false, waiting: false });
  await go(a, 'check_medal', proof(m.p_id));
  assert.equal((await mine(a, m.p_id)).waiting, true);
  // Nobody else learns about the check, or anything in it
  const seen = JSON.stringify([await snap(b), await snap(a)]);
  for (const secret of ['Yara Example', '1990-06-15', 'results.example.com']) assert.ok(!seen.includes(secret), secret);
  assert.ok(!('waiting' in find(await snap(b), a).medals[0]) && !('goal' in find(await snap(b), a).medals[0]));
  for (const u of [a, b]) {
    await assert.rejects(go(u, 'results_to_check'), /not_allowed/);
    await assert.rejects(go(u, 'review_medal', { p_medal: m.p_id, p_sent: new Date().toISOString(), p_ok: true, p_note: null }), /not_allowed/);
  }
  assert.equal((await snap(b)).me.reviewer, false); assert.equal((await snap(b)).to_check, 0);
  const s = await snap(rev);
  assert.equal(s.me.reviewer, true); assert.equal(s.to_check, 1);
  const [c] = await go(rev, 'results_to_check');
  assert.deepEqual([c.name, c.age, c.bib, c.secs, c.goal, c.race, c.clash, c.field], ['Yara Example', 35, '123', 11045, 3, 'Chicago Marathon', false, 'w']);
  assert.ok(!JSON.stringify(c).includes('1990'), 'the reviewer sees an age, not a birth date');
  // Sent again since the reviewer looked: the old decision no longer counts
  await go(a, 'check_medal', proof(m.p_id, { p_bib: '124' }));
  await assert.rejects(go(rev, 'review_medal', { p_medal: m.p_id, p_sent: c.sent, p_ok: true, p_note: null }), /claim_changed/);
  const [again] = await go(rev, 'results_to_check');
  await go(rev, 'review_medal', { p_medal: m.p_id, p_sent: again.sent, p_ok: true, p_note: null });
  const got = find(await snap(b), a).medals[0];
  assert.deepEqual([got.rank, got.verified], [3, true]);
  assert.equal((await snap(b)).feed[0].item, 'medal|marathon|3|Chicago Marathon', 'friends hear when it turns gold');
  const row = (await db.query<any>('select full_name, born, bib from app.claims where medal_id = $1', [m.p_id])).rows[0];
  assert.deepEqual(row, { full_name: null, born: null, bib: '124' }, 'name and birth date are erased');
  await assert.rejects(go(a, 'check_medal', proof(m.p_id)), /already_checked/);
  // Hiding it keeps the gold. A new time, name or date loses it.
  await go(a, 'save_medal', { ...m, p_shown: false });
  assert.equal((await mine(a, m.p_id)).rank, 3);
  await go(a, 'save_medal', { ...m, p_secs: 9000, p_rank: 4 });
  assert.deepEqual([(await mine(a, m.p_id)).rank, (await mine(a, m.p_id)).verified], [2, false]);
});
test('a result that does not match, or is already taken, stays silver', async () => {
  const [a, b, rev] = [await person('Abe'), await person('Bea'), await reviewer('Ref')];
  const [one, two] = [medal({ p_on: '2025-04-21', p_name: 'Boston Marathon' }), medal({ p_on: '2025-04-21', p_name: 'Boston' })];
  await go(a, 'save_medal', one); await go(b, 'save_medal', two);
  const todo = async (id: string) => (await go(rev, 'results_to_check')).find((x: any) => x.medal === id);
  const decide = async (id: string, ok: boolean, note: string | null = null) => go(rev, 'review_medal', { p_medal: id, p_sent: (await todo(id)).sent, p_ok: ok, p_note: note });
  await go(a, 'check_medal', proof(one.p_id, { p_bib: 'A9' }));
  await decide(one.p_id, false, 'The name doesn’t match');
  assert.deepEqual((({ rank, note, waiting }) => ({ rank, note, waiting }))(await mine(a, one.p_id)), { rank: 2, note: 'The name doesn’t match', waiting: false });
  assert.deepEqual((await db.query<any>('select link, full_name, born, bib from app.claims where medal_id = $1', [one.p_id])).rows[0], { link: null, full_name: null, born: null, bib: null });
  await go(a, 'check_medal', proof(one.p_id, { p_bib: 'A9' })); await go(b, 'check_medal', proof(two.p_id, { p_bib: 'a9', p_link: 'http://www.results.example.com/chicago?bib=123' }));
  assert.equal((await todo(two.p_id)).clash, true);
  await decide(one.p_id, true);
  await assert.rejects(decide(two.p_id, true), /already_claimed/);
  assert.equal((await mine(b, two.p_id)).rank, 2);
  // Deleting the medal withdraws the claim
  await go(b, 'delete_medal', { p_id: two.p_id });
  assert.equal(await todo(two.p_id), undefined);
});
test('result checks are checked themselves', async () => {
  const [a, b] = [await person('Cat'), await person('Dov')];
  const gold = medal(), silver = medal({ p_rank: 2 }), ultra = medal({ p_type: 'ultra', p_rank: 1, p_name: 'Hill 100' });
  for (const m of [gold, silver, ultra]) await go(a, 'save_medal', m);
  await assert.rejects(go(b, 'check_medal', proof(gold.p_id)), /gone/);
  await assert.rejects(go(a, 'check_medal', proof(silver.p_id)), /no_check_needed/);
  for (const p_link of ['results', 'https://results.example.com', 'https://results.example.com/', 'javascript:alert(1)', 'https://x@y.com/a b', 'ftp://a.com/b'])
    await assert.rejects(go(a, 'check_medal', proof(gold.p_id, { p_link })), /bad_link/, p_link);
  await assert.rejects(go(a, 'check_medal', proof(gold.p_id, { p_born: '2020-01-01' })), /too_young/);
  await assert.rejects(go(a, 'check_medal', proof(gold.p_id, { p_bib: ' ' })), /check/);
  await assert.rejects(call(db, null, 'check_medal', proof(gold.p_id)), /permission denied/);
  await go(a, 'check_medal', proof(ultra.p_id, { p_field: null, p_bib: 'U1' }));
  const rev = await reviewer('Jo');
  const c = (await go(rev, 'results_to_check')).find((x: any) => x.medal === ultra.p_id);
  await go(rev, 'review_medal', { p_medal: ultra.p_id, p_sent: c.sent, p_ok: true, p_note: null });
  assert.deepEqual([(await mine(a, ultra.p_id)).rank, (await mine(a, ultra.p_id)).verified], [1, true], 'ultras build up with finishes, so one stays a finisher');
  await go(a, 'check_medal', proof(gold.p_id));
  await go(a, 'delete_account');
  assert.equal((await db.query('select 1 from app.claims where medal_id = any($1)', [`{${gold.p_id},${ultra.p_id}}`])).rows.length, 0, 'gone with the account');
});
test('the friends feed and high fives', async () => {
  const [a, b, c, out] = [await person('Pia'), await person('Quin'), await person('Rio'), await person('Sol')];
  await befriend(a, b); await befriend(a, c); await join(a, 'ul-bla', 2); await join(out, 'ul-bla');
  await go(a, 'set_checkin', { p_race: 'ul-bla', p_week: WEEK, p_session: 0, p_done: true });
  const item = `done|ul-bla|${WEEK}|0`;
  assert.deepEqual((await snap(b)).feed.map((f: any) => f.item).sort(), [item, 'race|ul-bla|2']);
  assert.equal((await snap(out)).feed.some((f: any) => f.who === a), false, 'crewmates who are not friends do not get the feed');
  await go(b, 'high_five', { p_to: a, p_item: item, p_on: true }); await go(b, 'high_five', { p_to: a, p_item: item, p_on: true });
  await go(c, 'high_five', { p_to: a, p_item: item, p_on: true });
  await assert.rejects(go(out, 'high_five', { p_to: a, p_item: item, p_on: true }), /not_friends/);
  const fives = async (u: string) => (await snap(u)).feed.find((f: any) => f.item === item).fives.sort();
  assert.deepEqual(await fives(a), [b, c].sort());
  assert.deepEqual(await fives(b), [b], 'someone you do not know is not named to you');
  await go(b, 'high_five', { p_to: a, p_item: item, p_on: false });
  assert.deepEqual(await fives(a), [c]);
  await go(a, 'save_medal', medal());
  await go(a, 'delete_account');
  for (const [t, col] of [['friends', 'to_user'], ['friends', 'from_user'], ['high_fives', 'to_user'], ['gear_picks', 'user_id'], ['medals', 'user_id'], ['plans', 'from_user']])
    assert.equal((await db.query(`select 1 from app.${t} where ${col} = $1`, [a])).rows.length, 0, t);
});

test('the app understands what the server sends', async () => {
  const [a, b, c] = [await person('Vic'), await person('Wen'), await person('Xan')];
  await join(a, 'ul-wes', 2); await join(b, 'ul-wes'); await join(c, 'ul-har');
  await go(b, 'set_checkin', { p_race: 'ul-wes', p_week: WEEK, p_session: 1, p_done: true });
  await go(a, 'set_checkin', { p_race: 'ul-wes', p_week: WEEK, p_session: 0, p_done: true });
  await go(a, 'send_cheer', { p_to: b, p_race: 'ul-wes', p_week: WEEK });
  await post(a, 'mine', 'ul-wes');
  const days = { 'ul-wes': { week: {}, from: { [WEEK]: '0123465' } } };
  await go(a, 'save_private', { p_data: privatePart({ ...EMPTY, mine: { 'ul-wes': { stage: 2, level: 0, goal: null, bib: '77', aim: 91234 } }, days, gear: { x: true, y: false } }) });
  const s = applySnapshot(EMPTY, await snap(a), a);
  assert.deepEqual(s.days, days);
  assert.ok(!JSON.stringify(await snap(b)).includes('0123465'), 'nobody else sees my training days');
  assert.equal(s.onboarded, true);
  assert.deepEqual(s.mine['ul-wes'], { stage: 2, level: 0, goal: null, bib: '77', aim: 91234 });
  assert.deepEqual(s.gear, { x: true });
  assert.equal(s.posts[0].who, ME);
  assert.ok(s.cheers[cheerKey(b, 'ul-wes')]);
  const race = RACES.find((r) => r.id === 'ul-wes')!;
  assert.deepEqual(committed(s, race.id).map((m) => [m.person.name, progress(s, m.person, race)[0]]), [['Vic', 1], ['Wen', 1]]);
  assert.equal(headcount(s, 'ul-har'), 1);
  assert.equal(applySnapshot(EMPTY, await snap(b), b).cheered, 1);
  const fresh = randomUUID();
  await db.query('insert into auth.users values ($1)', [fresh]);
  assert.equal(applySnapshot(EMPTY, await snap(fresh), fresh).onboarded, false, 'a new sign-in still has to make a profile');
});

test('how a workout went: friends see it, the crew only sees the tick', async () => {
  const [a, b, c] = [await person('Ana'), await person('Bo'), await person('Cy')];
  for (const p of [a, b, c]) await join(p, 'ma-ber');
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [a, b]);
  const w = (x: object = {}, uid = a) => go(uid, 'log_workout', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_kind: 'run', p_meters: 8047, p_secs: 2650, p_feel: 2, p_note: '  Legs woke up  ', ...x });
  const KEY = `ma-ber|${WEEK}|0`, LOG = { meters: 8047, secs: 2650, feel: 2, note: 'Legs woke up' };
  const find = (s: any, id: string) => s.people.find((p: any) => p.id === id);
  await assert.rejects(w(), /gone/, 'tick it off first');
  await go(a, 'set_checkin', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_done: true });
  assert.equal((await snap(a)).checkins[0].log, null, 'a tick alone says nothing more');
  await w();
  await assert.rejects(w({}, b), /gone/, 'nobody can write on someone else’s session');
  assert.deepEqual(applySnapshot(EMPTY, await snap(a), a).logs, { [KEY]: LOG });
  const sb = await snap(b);
  assert.deepEqual(find(sb, a).logs, { [KEY]: LOG });
  assert.deepEqual(sb.feed.find((f: any) => f.item === `done|${KEY}`).log, LOG);
  const sc = await snap(c);
  assert.deepEqual([find(sc, a).done, find(sc, a).logs], [{ 'ma-ber': [0] }, {}]);
  // As whole values, because a random id can have the same digits in it.
  assert.ok(!/Legs woke|:(8047|2650)\b/.test(JSON.stringify(sc)), 'nothing about it reaches a crewmate');
  assert.match(JSON.stringify(sb), /:8047\b.*:2650\b/, 'and that would find it');
  await assert.rejects(w({ p_note: 'cunt of a run' }), /blocked_words/);
  for (const bad of [{ p_meters: 10 }, { p_secs: 5 }, { p_feel: 5 }, { p_note: 'x'.repeat(141) }]) await assert.rejects(w(bad), /check/);
  await assert.rejects(go(null, 'log_workout', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_kind: 'run', p_meters: 1, p_secs: 1, p_feel: 1, p_note: '' }), /permission denied/);
  await go(b, 'report', { p_kind: 'person', p_target: a, p_reason: 'Rude note' });
  assert.match((await db.query<any>('select evidence from app.reports where target = $1', [a])).rows[0].evidence, /Legs woke up/);
  await w({ p_meters: null, p_secs: null, p_feel: null, p_note: ' ' });
  assert.equal((await snap(a)).checkins[0].log, null, 'saving nothing clears it');
  await w(); await go(a, 'set_checkin', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_done: false }); await go(a, 'set_checkin', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_done: true });
  assert.equal((await snap(a)).checkins[0].log, null, 'unticking throws it away');
  // An old week can still be filled in by its owner, and friends see eight weeks of them
  const back = (n: number) => { const d = new Date(`${WEEK}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n * 7); return d.toISOString().slice(0, 10); };
  for (const n of [7, 8]) { await db.query('insert into app.checkins (user_id, race_id, week, session) values ($1, $2, $3, 0)', [a, 'ma-ber', back(n)]); await w({ p_week: back(n) }); }
  assert.deepEqual(Object.keys(find(await snap(b), a).logs), [`ma-ber|${back(7)}|0`]);
  assert.equal(Object.keys(applySnapshot(EMPTY, await snap(a), a).logs).length, 2);
});

const day = (n: number) => { const d = new Date(`${WEEK}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const extra = (uid: string | null, x: object = {}, id: string = randomUUID()) => go(uid, 'save_extra', { p_id: id, p_kind: 'run', p_day: day(0), p_meters: 5000, p_secs: 1500, p_feel: 2, p_note: 'Lake loop', ...x }).then(() => id);

test('extra workouts: friends see them, crewmates and strangers do not', async () => {
  const [a, b, c] = [await person('Ana'), await person('Bo'), await person('Cy')];
  await join(a, 'ma-ber'); await join(c, 'ma-ber'); await befriend(a, b);
  const id = await extra(a);
  const LOG = { meters: 5000, secs: 1500, feel: 2, note: 'Lake loop' }, X = { id, kind: 'run', day: day(0), log: LOG };
  assert.deepEqual(applySnapshot(EMPTY, await snap(a), a).extras, [X]);
  const sb = await snap(b), sc = await snap(c);
  assert.deepEqual(sb.people.find((p: any) => p.id === a).extras, [X]); assert.deepEqual(sb.feed.find((f: any) => f.item === `extra|${id}|run`).log, LOG);
  assert.deepEqual(sc.people.find((p: any) => p.id === a).extras, []); assert.ok(!/Lake loop/.test(JSON.stringify(sc)));
  await extra(a, { p_kind: 'ride', p_meters: 20000 }, id);
  assert.equal((await snap(a)).extras[0].kind, 'ride');
  await assert.rejects(extra(b, {}, id), /gone/, 'nobody can change someone else’s'); await go(b, 'delete_extra', { p_id: id }); assert.equal((await snap(a)).extras.length, 1);
  await assert.rejects(extra(a, { p_note: 'what a cunt' }), /blocked_words/); await assert.rejects(extra(a, { p_meters: null, p_secs: null }), /check/); await assert.rejects(extra(a, { p_kind: 'nap' }), /check/);
  await assert.rejects(extra(a, { p_day: day(30) }), /bad_day/); await assert.rejects(extra(a, { p_day: day(-90) }), /bad_day/); await assert.rejects(extra(null), /permission denied/);
  for (let i = 0; i < 5; i++) await extra(a); await assert.rejects(extra(a), /too_many/); await extra(a, { p_note: null }, id);
  await go(b, 'report', { p_kind: 'person', p_target: a, p_reason: 'Rude' }); assert.match((await db.query<any>('select evidence from app.reports where target = $1', [a])).rows[0].evidence, /Lake loop/);
  await go(a, 'delete_extra', { p_id: id }); assert.ok(!(await snap(a)).extras.some((x: any) => x.id === id));
});

test('challenges: only friends are asked, and scores stay inside', async () => {
  const [a, b, c, d] = [await person('Ana'), await person('Bo'), await person('Cy'), await person('Di')];
  await befriend(a, b); await befriend(a, c); await join(a, 'ma-ber');
  const id = randomUUID(), start = (x: object = {}, uid = a) => go(uid, 'start_challenge', { p_id: randomUUID(), p_measure: 'miles', p_starts: WEEK, p_weeks: 1, p_to: [b], ...x });
  const ch = async (uid: string) => (await snap(uid)).challenges.find((x: any) => x.id === id);
  await assert.rejects(start({ p_to: [d] }), /not_friends/); await assert.rejects(start({ p_starts: day(1) }), /bad_week/); await assert.rejects(start({ p_weeks: 3 }), /check/); await assert.rejects(start({ p_measure: 'naps' }), /check/);
  assert.equal((await db.query('select 1 from app.challenges where made_by = $1', [a])).rows.length, 0, 'a refused one leaves nothing behind');
  await start({ p_id: id, p_to: [b, c] });
  await go(a, 'set_checkin', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_done: true }); await go(a, 'log_workout', { p_race: 'ma-ber', p_week: WEEK, p_session: 0, p_kind: 'run', p_meters: 8000, p_secs: 2400, p_feel: null, p_note: null });
  await extra(a); await extra(a, { p_kind: 'ride', p_meters: 30000 }); await extra(a, { p_day: day(-1), p_meters: 9000 });
  assert.deepEqual([(await ch(a)).board.map((x: any) => x.score), (await ch(a)).asked.sort()], [[13000], [b, c].sort()]);
  let inv = await ch(b); assert.deepEqual([inv.state, inv.from, inv.size, inv.board.map((x: any) => [x.name, x.score])], [0, a, 1, [['Ana', 0]]], 'no scores before joining'); assert.deepEqual(applySnapshot(EMPTY, await snap(b), b).challenges[0].asked, [c], 'I am not waiting for myself');
  assert.equal(await ch(d), undefined); await assert.rejects(go(d, 'answer_challenge', { p_id: id, p_yes: true }), /challenge_gone/); await assert.rejects(go(b, 'invite_challenge', { p_id: id, p_to: [a] }), /challenge_gone/, 'only those in it can ask others');
  await go(b, 'answer_challenge', { p_id: id, p_yes: true }); await go(c, 'answer_challenge', { p_id: id, p_yes: true });
  await extra(b, { p_meters: 21000 });
  const sb = await snap(b), mine = applySnapshot(EMPTY, sb, b).challenges[0];
  assert.deepEqual(mine.board.map((x) => [x.id === ME ? 'me' : x.name, x.score]).sort(), [['Ana', 13000], ['Cy', 0], ['me', 21000]], 'friends of friends show as a name and a total');
  assert.ok(!sb.people.some((p: any) => p.id === c), 'and nothing else about them');
  const sa = applySnapshot(EMPTY, await snap(a), a); assert.equal(myScore(sa, sa.challenges[0]), 13000, 'the phone adds up the same as the server'); assert.deepEqual(standings(sa, sa.challenges[0]).map((p) => p.place), [1, 2, 3]);
  // Blocking hides people from each other, and leaving takes you off the board for good
  await go(b, 'set_block', { p_user: c, p_on: true }); assert.deepEqual((await ch(b)).board.map((x: any) => x.name).sort(), ['Ana', 'Bo']); assert.deepEqual((await ch(c)).board.map((x: any) => x.name).sort(), ['Ana', 'Cy']);
  await go(c, 'answer_challenge', { p_id: id, p_yes: false }); assert.equal(await ch(c), undefined); await go(a, 'invite_challenge', { p_id: id, p_to: [c] }); assert.equal(await ch(c), undefined, 'someone who left is not asked again'); await assert.rejects(go(c, 'answer_challenge', { p_id: id, p_yes: true }), /challenge_gone/);
  await go(a, 'answer_challenge', { p_id: id, p_yes: false }); await go(b, 'answer_challenge', { p_id: id, p_yes: false }); assert.equal((await db.query('select 1 from app.challenges where id = $1', [id])).rows.length, 0, 'an empty one goes away');
  for (let i = 0; i < 10; i++) await start(); await assert.rejects(start(), /slow_down/);
  await go(a, 'remove_friend', { p_user: b }); assert.equal((await snap(b)).challenges.length, 0, 'invites go with the friendship');
  await go(a, 'delete_account'); assert.equal((await db.query('select 1 from app.players where user_id = $1', [a])).rows.length, 0);
});

test('challenges end by themselves and the winner keeps the win', async () => {
  const [a, b, c] = [await person('Ana'), await person('Bo'), await person('Cy')]; await befriend(a, b); await befriend(b, c);
  const id = randomUUID();
  const old = async (cid: string, starts: string, weeks: number, players: string[]) => { await db.query(`insert into app.challenges (id, made_by, measure, starts, weeks) values ($1, $2, 'sessions', $3, $4)`, [cid, a, starts, weeks]); for (const p of players) await db.query('insert into app.players (challenge_id, user_id, state) values ($1, $2, 1)', [cid, p]); };
  // Ends two Sundays ago, so it is over in every time zone
  await old(id, day(-14), 1, [a, b]); await extra(a, { p_day: day(-13) }); await extra(a, { p_day: day(-8) }); await extra(b, { p_day: day(-9) }); await extra(b, { p_day: day(-7) });
  const sb = await snap(b), won = sb.challenges.find((x: any) => x.id === id);
  assert.deepEqual([won.done, won.board.map((x: any) => [x.name, x.score, x.won])], [true, [['Ana', 2, true], ['Bo', 1, false]]]);
  assert.equal(status(applySnapshot(EMPTY, sb, b).challenges[0]), 'Ana won'); assert.equal(sb.people.find((p: any) => p.id === a).wins, 1);
  assert.ok(sb.feed.some((f: any) => f.who === a && f.item === `win|${id}|sessions|2`)); assert.ok(!(await snap(c)).feed.some((f: any) => f.item.startsWith('win|')), 'only friends of the winner hear about it');
  await extra(b, { p_day: day(-9) }); await extra(b, { p_day: day(-9) }); assert.deepEqual((await snap(a)).challenges[0].board.map((x: any) => x.score), [2, 1], 'final means final');
  assert.equal(applySnapshot(EMPTY, await snap(a), a).wins, 1);
  await assert.rejects(go(a, 'answer_challenge', { p_id: id, p_yes: false }), /challenge_gone/, 'no leaving after the end'); await assert.rejects(go(a, 'invite_challenge', { p_id: id, p_to: [b] }), /challenge_gone/);
  // Alone, or nobody trained: no winner. A tie: both win.
  const [solo, none, tie] = [randomUUID(), randomUUID(), randomUUID()]; await old(solo, day(-14), 1, [a]); await old(none, day(-21), 1, [a, b]); await old(tie, day(-14), 1, [b, c]); for (const x of [0, 1]) await extra(c, { p_day: day(-10 + x) }); await extra(c, { p_day: day(-12) });
  await snap(a); await snap(b); const wins = async (cid: string) => (await db.query<any>('select count(*)::int as n from app.players where challenge_id = $1 and won', [cid])).rows[0].n;
  assert.deepEqual([await wins(solo), await wins(none), await wins(tie)], [0, 0, 2]);
  assert.equal((await snap(a)).challenges.length, 2, 'finished ones leave the list after two weeks');
});

test('good luck messages: friends only, in race week only, and only the racer reads them', async () => {
  const [a, b, c, d] = [await person('Ana'), await person('Bo'), await person('Cy'), await person('Di')]; await befriend(a, b); await befriend(a, d);
  const today = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const soon = `added-${randomUUID()}`, far = `added-${randomUUID()}`;
  for (const [id, n] of [[soon, 3], [far, 40]] as const) await go(a, 'add_race', { p_id: id, p_type: 'half', p_race: { name: 'Lake Half', city: 'Denver', start: today(n), lat: 39, lon: -105, note: null }, p_private: false, p_to: [] });
  await join(c, soon);
  const wish = (uid: string | null, text = 'You’ve got this', race = soon, to = a) => go(uid, 'wish_luck', { p_to: to, p_race: race, p_text: text });
  await assert.rejects(wish(c), /not_friends/, 'sharing a race is not enough'); await assert.rejects(wish(b, 'Go', far), /not_race_week/); await assert.rejects(wish(a, 'Go', soon, b), /not_race_week/, 'Bo is not racing');
  await assert.rejects(wish(b, 'go you cunt'), /blocked_words/); await assert.rejects(wish(b, ' '), /check/); await assert.rejects(wish(b, 'x'.repeat(141)), /check/); await assert.rejects(wish(null), /permission denied/);
  await wish(b); await wish(b, 'Run like the wind'); await wish(d, 'Snacks at the end');
  const sa = applySnapshot(EMPTY, await snap(a), a); assert.deepEqual(sa.wishes.map((w) => [w.from, w.text]).sort(), [[b, 'Run like the wind'], [d, 'Snacks at the end']].sort());
  const sb = await snap(b); assert.deepEqual(sb.wished, [{ to: a, race: soon, text: 'Run like the wind' }]); assert.ok(!JSON.stringify(sb).includes('Snacks'), 'friends do not see each other’s messages'); assert.ok(!/Snacks|like the wind/.test(JSON.stringify(await snap(c))));
  await go(a, 'report', { p_kind: 'person', p_target: d, p_reason: 'Rude' }); assert.match((await db.query<any>('select evidence from app.reports where target = $1', [d])).rows[0].evidence, /Snacks at the end/);
  await go(a, 'set_block', { p_user: d, p_on: true }); assert.deepEqual((await snap(a)).wishes.map((w: any) => w.from), [b]);
  await db.query('update app.races set start_date = current_date - 5 where id = $1', [soon]); assert.equal((await snap(a)).wishes.length, 1, 'still there after the race'); await assert.rejects(wish(b), /not_race_week/);
  await db.query('update app.races set start_date = current_date - 20 where id = $1', [soon]); assert.equal((await snap(a)).wishes.length, 0);
});

test('comments: friends only, seen by friends in common, and the owner can tidy up', async () => {
  const [a, b, c, d, x] = [await person('Ana'), await person('Bo'), await person('Cy'), await person('Di'), await person('Xi')]; await befriend(a, b); await befriend(a, c); await befriend(a, d); await befriend(b, d);
  const extra = randomUUID(), save = (kind: string) => go(a, 'save_extra', { p_id: extra, p_kind: kind, p_day: new Date().toISOString().slice(0, 10), p_meters: 5000, p_secs: 1500, p_feel: 1, p_note: null }); await save('run');
  let item = `extra|${extra}|run`;
  const say = async (uid: string | null, text: string, on = a) => { const id = randomUUID(); await go(uid, 'add_comment', { p_id: id, p_owner: on, p_item: item, p_text: text }); await tick(); return id; };
  const seen = async (uid: string) => { const f = applySnapshot(EMPTY, await snap(uid), uid).feed.find((q) => q.item === item); return f?.comments.map((q) => q.text); };
  await assert.rejects(say(x, 'Hi'), /not_friends/); await assert.rejects(say(null, 'Hi'), /permission denied/); await assert.rejects(say(b, 'you cunt'), /blocked_words/); await assert.rejects(say(b, '  '), /check/); await assert.rejects(say(b, 'x'.repeat(241)), /check/);
  const one = await say(b, 'Flying'); const two = await say(c, 'Wait for me'); const three = await say(a, ' Thanks both ');
  assert.deepEqual(await seen(a), ['Flying', 'Wait for me', 'Thanks both']); assert.deepEqual(await seen(d), ['Flying', 'Thanks both'], 'Di does not know Cy'); assert.deepEqual(await seen(c), ['Wait for me', 'Thanks both']); assert.equal(await seen(x), undefined);
  assert.equal(applySnapshot(EMPTY, await snap(a), a).feed.find((q) => q.item === item)!.comments[2].who, ME);
  await go(a, 'high_five', { p_to: b, p_item: 'x', p_on: true }); await save('ride'); item = `extra|${extra}|ride`; assert.equal((await seen(a))!.length, 3, 'they move along when the kind changes');
  await go(d, 'delete_comment', { p_id: one }); assert.equal((await seen(a))!.length, 3, 'not theirs to delete'); await go(c, 'delete_comment', { p_id: two }); assert.deepEqual(await seen(a), ['Flying', 'Thanks both']);
  await go(d, 'report', { p_kind: 'comment', p_target: one, p_reason: 'Rude' }); assert.deepEqual(await seen(d), ['Thanks both'], 'gone for whoever reported it'); assert.equal((await seen(a))!.length, 2);
  assert.match((await db.query<any>('select evidence from app.reports where target = $1', [one])).rows[0].evidence, /Flying$/); await go(c, 'report', { p_kind: 'person', p_target: a, p_reason: 'Rude' }); assert.match((await db.query<any>("select evidence from app.reports where kind = 'person' and target = $1", [a])).rows[0].evidence, /Thanks both/);
  for (const u of [a, c]) await go(u, 'report', { p_kind: 'comment', p_target: one, p_reason: 'Rude' }); assert.equal((await db.query<any>('select hidden from app.comments where id = $1', [one])).rows[0].hidden, true, 'three reports hide it');
  await go(a, 'delete_comment', { p_id: one }); await say(b, 'Sorry'); await go(a, 'set_block', { p_user: b, p_on: true }); assert.deepEqual(await seen(a), ['Thanks both']); assert.deepEqual((await db.query<any>('select body from app.comments where user_id = $1', [b])).rows, []);
  await say(c, 'Still here'); await go(c, 'remove_friend', { p_user: a }); assert.deepEqual(await seen(a), ['Thanks both']); assert.ok(three);
  await go(a, 'delete_extra', { p_id: extra }); assert.equal((await db.query<any>('select count(*)::int as n from app.comments where owner = $1', [a])).rows[0].n, 0);
  item = 'race|hx-phx|1'; for (let i = 0; i < 20; i++) await say(a, `n${i}`); await assert.rejects(say(a, 'one more'), /slow_down/);
});

test('meetups: only the people asked know where and when', async () => {
  const [a, b, c, d, x] = [await person('Ana'), await person('Bo'), await person('Cy'), await person('Di'), await person('Xi')]; await befriend(a, b); await befriend(a, c); await befriend(a, d);
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), id = randomUUID();
  const plan = (uid: string | null, o = {}) => go(uid, 'plan_meet', { p_id: randomUUID(), p_kind: 'run', p_day: day(3), p_time: '08:00', p_place: 'Lake loop', p_note: 'Easy pace', p_to: [b], ...o });
  await assert.rejects(plan(null), /permission denied/); await assert.rejects(plan(a, { p_to: [x] }), /not_friends/); await assert.rejects(plan(a, { p_to: [] }), /not_friends/); await assert.rejects(plan(a, { p_day: day(-3) }), /bad_meet_day/); await assert.rejects(plan(a, { p_day: day(90) }), /bad_meet_day/);
  await assert.rejects(plan(a, { p_place: ' ' }), /check/); await assert.rejects(plan(a, { p_note: 'bring your cunt' }), /blocked_words/); await assert.rejects(plan(a, { p_kind: 'nap' }), /check/);
  await plan(a, { p_id: id, p_to: [b, c] });
  const meet = async (uid: string) => applySnapshot(EMPTY, await snap(uid), uid).meets[0];
  const mine = await meet(a); assert.deepEqual([mine.day, mine.time, mine.place, mine.note, mine.host, mine.state, mine.size], [day(3), '08:00', 'Lake loop', 'Easy pace', ME, 1, 1]); assert.deepEqual(mine.asked.sort(), [b, c].sort()); assert.deepEqual(mine.going, [{ id: ME, name: 'Ana' }]);
  for (const u of [d, x]) assert.ok(!JSON.stringify(await snap(u)).includes('Lake loop'), 'not asked, not told');
  const answer = (uid: string, yes: boolean) => go(uid, 'answer_meet', { p_id: id, p_yes: yes });
  assert.deepEqual([(await meet(b)).state, (await meet(b)).asked], [0, []]); await answer(b, true); await answer(c, true); await assert.rejects(answer(d, true), /meet_gone/);
  const hers = await meet(b); assert.deepEqual([hers.state, hers.size, hers.going.map((g) => g.name)], [1, 3, ['Ana', 'Bo', 'Cy']]); assert.equal(hers.going[1].id, ME);
  await go(b, 'set_block', { p_user: c, p_on: true }); const less = await meet(b); assert.deepEqual([less.size, less.going.map((g) => g.name)], [3, ['Ana', 'Bo']], 'someone I blocked still counts');
  await answer(c, false); assert.equal(await meet(c), undefined); assert.equal((await meet(a)).size, 2); await answer(c, true); assert.equal((await meet(c)).state, 1, 'they can change their mind');
  await go(b, 'cancel_meet', { p_id: id }); assert.ok(await meet(a), 'only the host can call it off');
  await go(c, 'remove_friend', { p_user: a }); assert.equal((await meet(a)).size, 2); assert.equal(await meet(c), undefined);
  await go(b, 'report', { p_kind: 'person', p_target: a, p_reason: 'Unsafe' }); assert.match((await db.query<any>("select evidence from app.reports where kind = 'person' and target = $1", [a])).rows[0].evidence, /Lake loop: Easy pace/);
  await db.query('update app.meets set day = current_date - 3 where id = $1', [id]); assert.equal(await meet(a), undefined); await assert.rejects(answer(b, false), /meet_gone/);
  await go(a, 'cancel_meet', { p_id: id }); assert.equal((await db.query<any>('select count(*)::int as n from app.meet_guests where meet_id = $1', [id])).rows[0].n, 0);
});

test('one main race, which only friends learn about', async () => {
  const [a, b, c] = [await person('Mara'), await person('Nils'), await person('Oda')];
  await join(a); await join(a, 'ma-chi'); await join(b); await join(c);
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [a, b]);
  assert.equal((await snap(a)).me.main, null);
  await go(a, 'set_main', { p_race: 'ma-chi' });
  assert.equal((await snap(a)).me.main, 'ma-chi');
  const seen = async (who: string) => (await snap(who)).people.find((p: any) => p.id === a);
  assert.equal((await seen(b)).main, 'ma-chi');
  const mate = await seen(c);
  assert.equal(mate.main, null); assert.ok(!JSON.stringify(mate).includes('ma-chi'), 'a race we do not share stays unknown');
  await assert.rejects(go(a, 'set_main', { p_race: 'ma-nyc' }), /not_on_race/);
  await assert.rejects(call(db, null, 'set_main', { p_race: 'ma-chi' }), /permission denied/);
  // Leaving it, or only being interested, lets the app pick again
  await join(a, 'ma-chi', 0); assert.equal((await snap(a)).me.main, null);
  await join(a, 'ma-chi', 1); assert.equal((await snap(a)).me.main, 'ma-chi');
  await go(a, 'leave_race', { p_race: 'ma-chi' }); assert.equal((await snap(a)).me.main, null); assert.equal((await seen(b)).main, null);
  await go(a, 'set_main', { p_race: null });
});

test('run clubs are between friends', async () => {
  const [a, b, c] = [await person('Pia'), await person('Quin'), await person('Rae')];
  await join(a); await join(b); await join(c);
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [a, b]);
  const set = (who: string, club: string, on = true) => go(who, 'set_club', { p_club: club, p_on: on });
  assert.deepEqual((await snap(a)).me.clubs, []);
  await set(a, 'den-park'); await tick(); await set(a, 'den-trail'); await set(a, 'den-trail');
  assert.deepEqual((await snap(a)).me.clubs, ['den-trail', 'den-park'], 'the newest first, and once each');
  assert.deepEqual(applySnapshot(EMPTY, await snap(a), a).clubs, ['den-trail', 'den-park']);
  const theirs = await snap(b);
  assert.deepEqual(theirs.people.find((p: any) => p.id === a).clubs, ['den-trail', 'den-park']);
  assert.ok(theirs.feed.some((f: any) => f.who === a && f.item === 'club|den-park'));
  const crew = await snap(c);
  assert.deepEqual(crew.people.find((p: any) => p.id === a).clubs, []);
  assert.ok(!JSON.stringify(crew).includes('den-park'), 'a crewmate never learns where they run');
  await go(b, 'high_five', { p_to: a, p_item: 'club|den-park', p_on: true });
  assert.deepEqual((await snap(a)).feed.find((f: any) => f.item === 'club|den-park').fives, [b]);
  await set(a, 'den-park', false); assert.deepEqual((await snap(b)).people.find((p: any) => p.id === a).clubs, ['den-trail']);
  assert.ok(!(await snap(b)).feed.some((f: any) => f.item === 'club|den-park'));
  for (const bad of ['', 'Den Park', 'den-', "x'); drop", 'a'.repeat(41)]) await assert.rejects(set(a, bad), /check constraint/);
  for (let i = 0; i < 9; i++) await set(a, `test-${i}`);
  await assert.rejects(set(a, 'one-more'), /too_many_clubs/); await set(a, 'test-0'); await set(a, 'not-there', false);
  await assert.rejects(call(db, null, 'set_club', { p_club: 'den-park', p_on: true }), /permission denied/);
  for (const role of ['anon', 'authenticated'])
    await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query('select * from app.club_members'); }), /permission denied/);
  await go(b, 'remove_friend', { p_user: a }); assert.ok(!JSON.stringify(await snap(b)).includes('den-trail'));
  await go(a, 'delete_account'); assert.equal((await db.query<any>('select count(*)::int as n from app.club_members where user_id = $1', [a])).rows[0].n, 0);
});

test('a private race stays between the people who were invited', async () => {
  const [host, pal, other, stranger] = [await person('Hana'), await person('Ivo'), await person('Jude'), await person('Kit')];
  for (const [x, y] of [[host, pal], [host, other], [pal, other]]) await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [x, y]);
  const id = `added-${randomUUID()}`, start = `${new Date().getFullYear() + 1}-06-05`;
  const add = (o: object = {}, part: object = {}) => go(host, 'add_race', { p_id: id, p_type: 'half', p_race: { name: 'Secret Canyon Half', city: 'Denver', start: start, lat: 38, lon: -109, note: ' Gate 4 at 6 am ', ...part }, p_private: true, p_to: [pal], ...o });
  await assert.rejects(add({ p_to: [stranger] }), /not_friends/); await assert.rejects(add({}, { note: 'what a cunt' }), /blocked_words/); await assert.rejects(add({}, { note: 'x'.repeat(301) }), /check constraint/);
  await add();
  /** Nothing about the race in what someone receives: not its name, its note or its id. `sent` is their own list of plans they sent, which has only ids. */
  const blind = async (who: string, why: string) => { const { sent, ...rest } = await snap(who); const all = JSON.stringify(rest); assert.ok(!JSON.stringify(sent).includes('Canyon')); for (const x of [id, 'Secret Canyon', 'Gate 4']) assert.ok(!all.includes(x), `${why}: ${x}`); };
  const hosts = (await snap(host)).races.find((r: any) => r.id === id);
  assert.deepEqual([hosts.private, hosts.note, hosts.mine, hosts.asked], [true, 'Gate 4 at 6 am', true, [pal]]);
  // Hana trains for it, makes it the main race and writes a note, and still nothing gets out
  await go(host, 'set_checkin', { p_race: id, p_week: WEEK, p_session: 0, p_done: true });
  await go(host, 'log_workout', { p_race: id, p_week: WEEK, p_session: 0, p_kind: 'run', p_meters: 5000, p_secs: 1500, p_feel: 2, p_note: 'ok' });
  await db.query('insert into app.checkins (user_id, race_id, week, session) values ($1, $2, $3::date - 14, 1)', [host, id, WEEK]);
  await go(host, 'set_main', { p_race: id });
  await blind(other, 'a friend who was not invited'); await blind(stranger, 'a stranger');
  const seen = (await snap(other)).people.find((p: any) => p.id === host);
  assert.deepEqual([seen.races, seen.main, seen.done, seen.history, seen.logs], [[], null, {}, {}, {}]);
  for (const who of [other, stranger]) for (const stage of [0, 1]) await assert.rejects(join(who, id, stage), /race_gone/, 'knowing the id is not enough');
  await assert.rejects(go(other, 'report', { p_kind: 'race', p_target: id, p_reason: 'x' }), /gone/);
  for (const who of [pal, other, stranger]) { await assert.rejects(go(who, 'invite_race', { p_race: id, p_to: [other] }), /host_only/); await assert.rejects(go(who, 'open_race', { p_race: id }), /host_only/); }
  // The invitation
  let s = await snap(pal);
  assert.deepEqual(s.race_asks, [{ race: id, from: host }]);
  assert.deepEqual([s.races.find((r: any) => r.id === id).note, s.races.find((r: any) => r.id === id).asked], ['Gate 4 at 6 am', []]);
  assert.deepEqual(applySnapshot(EMPTY, s, pal).raceAsks, [{ race: id, from: host }]);
  await join(pal, id); s = await snap(pal);
  assert.deepEqual(s.race_asks, []); assert.equal(s.people.find((p: any) => p.id === host).main, id); assert.ok(s.feed.some((f: any) => f.item.includes(id)));
  assert.deepEqual((await snap(host)).races.find((r: any) => r.id === id).asked, []);
  await blind(other, 'a friend of both');
  // A guest cannot bring in anyone, not even with a training plan. The host can.
  await assert.rejects(go(pal, 'send_plan', { p_race: id, p_to: [other] }), /host_only/); await go(pal, 'send_plan', { p_race: id, p_to: [host] });
  await go(host, 'send_plan', { p_race: id, p_to: [other] }); s = await snap(other);
  assert.equal(s.plans[0].race, id); assert.equal(s.race_asks.length, 1);
  await go(other, 'decline_race', { p_race: id }); await blind(other, 'after saying no'); await assert.rejects(join(other, id), /race_gone/);
  await assert.rejects(go(other, 'answer_plan', { p_from: host, p_race: id, p_yes: true }), /plan_gone/);
  await go(host, 'invite_race', { p_race: id, p_to: [other] }); await blind(other, 'asking again the same day does nothing');
  await db.query("update app.race_guests set created_at = now() - interval '2 days' where user_id = $1", [other]);
  await go(host, 'invite_race', { p_race: id, p_to: [other] }); assert.equal((await snap(other)).race_asks.length, 1);
  await go(host, 'remove_friend', { p_user: other }); await blind(other, 'no longer a friend'); await assert.rejects(join(other, id), /race_gone/);
  // Leaving closes the door behind you
  await go(pal, 'leave_race', { p_race: id }); await blind(pal, 'after leaving'); await assert.rejects(join(pal, id), /race_gone/);
  // Opened to everyone, it is an ordinary race
  await go(host, 'open_race', { p_race: id }); const open = (await snap(stranger)).races.find((r: any) => r.id === id);
  assert.deepEqual([open.name, open.private, open.mine, open.asked], ['Secret Canyon Half', false, false, []]); await join(stranger, id);
  await assert.rejects(go(host, 'invite_race', { p_race: id, p_to: [pal] }), /host_only/); await assert.rejects(go(host, 'open_race', { p_race: id }), /host_only/);
  // Signed out
  for (const [fn, args] of [['invite_race', { p_race: id, p_to: [] }], ['decline_race', { p_race: id }], ['open_race', { p_race: id }]] as const) await assert.rejects(call(db, null, fn, args), /permission denied/);
  for (const role of ['anon', 'authenticated']) await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query('select * from app.race_guests'); }), /permission denied/);
  assert.equal((await db.query<any>("select count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname = 'add_race'")).rows[0].n, 1, 'the old way to add a race is gone');
});

test('a private race goes with its host, or stays for whoever is on it', async () => {
  const [host, pal] = [await person('Lena'), await person('Milo')];
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [host, pal]);
  const add = async (to: string[]) => { const id = `added-${randomUUID()}`; await go(host, 'add_race', { p_id: id, p_type: 'ultra', p_race: { name: 'Backyard Fifty', city: 'Denver', start: `${new Date().getFullYear() + 1}-06-05`, lat: 38, lon: -109, note: null }, p_private: true, p_to: to }); return id; };
  const [one, two] = [await add([pal]), await add([pal])];
  await join(pal, one); await go(host, 'delete_account');
  const s = await snap(pal), ids = s.races.map((r: any) => r.id);
  assert.ok(ids.includes(one) && !ids.includes(two)); assert.deepEqual(s.race_asks, []);
  assert.equal((await db.query('select 1 from app.races where id = $1', [two])).rows.length, 0);
});

test('comparing: only people who switched it on, and nothing faster than was checked', async () => {
  const [me, fast, near, shy, liar] = [await person('Me'), await person('Fast'), await person('Near'), await person('Shy'), await person('Liar')];
  const run = async (u: string, secs: number, rank: number, field: string, race: string | null = null, type = 'marathon') => {
    const id = randomUUID();
    await go(u, 'save_private', { p_data: { division: field } });
    await go(u, 'save_medal', { p_id: id, p_race: race, p_type: type, p_name: 'City Marathon', p_on: '2026-05-01', p_secs: secs, p_rank: rank, p_shown: true });
    return id;
  };
  const checked = async (id: string, field: string | null, rank: number) => {
    await db.query(`insert into app.claims (medal_id, link, full_name, born, bib, field, state) values ($1, $2, 'A B', '1990-01-01', '7', $3, 1)`, [id, `https://x.com/${id}`, field]);
    await db.query('update app.medals set rank = $2 where id = $1', [id, rank]);
  };
  await checked(await run(fast, 9900, 4, 'm'), 'm', 4);
  await run(near, 14000, 2, 'w');
  await checked(await run(shy, 9800, 4, 'm'), 'm', 4);
  await run(liar, 7500, 4, 'm');
  for (const u of [fast, near, liar]) await go(u, 'set_compare', { p_on: true });
  const list = (over: object = {}) => go(me, 'athletes', { p_type: 'marathon', p_field: null, p_secs: 15000, ...over });
  const who = (l: any[]) => l.map((x) => x.name);
  let l = await list();
  assert.deepEqual(who(l.top), ['Fast']);
  assert.deepEqual(who(l.near), ['Near'], 'someone far ahead is not just ahead');
  assert.deepEqual(who((await list({ p_secs: 11000 })).near), ['Fast']);
  assert.ok(!JSON.stringify(l).includes('Liar'), 'a gold time nobody checked is not listed');
  assert.ok(!JSON.stringify(l).includes('Shy'), 'nor is someone who did not switch it on');
  assert.deepEqual(who((await list({ p_field: 'w' })).near), ['Near']);
  assert.deepEqual(who((await list({ p_field: 'w' })).top), []);
  assert.deepEqual(who((await list({ p_secs: null })).near), []);
  // Leaving the choice empty does not get a fast time in
  await run(liar, 7500, 1, '');
  assert.ok(!JSON.stringify(await list()).includes('Liar'));
  assert.deepEqual((await go(me, 'athlete', { p_user: liar, p_week: WEEK })).medals, []);
  await assert.rejects(go(me, 'athlete', { p_user: shy, p_week: WEEK }), /athlete_gone/);
  assert.equal((await snap(fast)).me.compare, true);
  assert.equal((await snap(shy)).me.compare, false);
  await go(me, 'set_block', { p_user: fast, p_on: true });
  assert.ok(!JSON.stringify(await list()).includes('Fast'), 'blocking works here too');
  await assert.rejects(go(me, 'athlete', { p_user: fast, p_week: WEEK }), /athlete_gone/);
  await assert.rejects(go(fast, 'athlete', { p_user: me, p_week: WEEK }), /athlete_gone/);
  await go(near, 'set_compare', { p_on: false });
  await assert.rejects(go(me, 'athlete', { p_user: near, p_week: WEEK }), /athlete_gone/, 'switching it off works at once');
  await assert.rejects(go(null, 'athletes', { p_type: 'marathon', p_field: null, p_secs: null }), /permission denied/);
  await assert.rejects(go(null, 'athlete', { p_user: near, p_week: WEEK }), /permission denied/);
});

test('comparing: gold times are the ones in the app', async () => {
  for (const [type, cuts] of Object.entries(STANDARDS)) for (const field of ['m', 'w'] as const)
    assert.equal((await db.query<any>('select app.gold_time($1, $2) as t', [type, field])).rows[0].t, cuts[field][1], `${type} ${field}`);
  for (const type of ['obstacle', 'ultra']) assert.equal((await db.query<any>('select app.gold_time($1, $2) as t', [type, 'm'])).rows[0].t, null);
});

test('comparing: ultras go by checked finishes', async () => {
  const [me, a, b] = [await person('Me'), await person('Ada'), await person('Bo')];
  const finish = async (u: string, n: number, ok: number) => {
    for (let i = 0; i < n; i++) {
      const id = randomUUID();
      await go(u, 'save_medal', { p_id: id, p_race: null, p_type: 'ultra', p_name: `Ultra ${i}`, p_on: '2026-05-01', p_secs: null, p_rank: 1, p_shown: true });
      if (i < ok) await db.query(`insert into app.claims (medal_id, link, full_name, born, bib, state) values ($1, $2, 'A B', '1990-01-01', '7', 1)`, [id, `https://x.com/${id}`]);
    }
    await go(u, 'set_compare', { p_on: true });
  };
  await finish(a, 3, 1); await finish(b, 3, 3);
  const l = await go(me, 'athletes', { p_type: 'ultra', p_field: null, p_secs: null });
  assert.deepEqual(l.top.map((x: any) => [x.name, x.finishes]), [['Bo', 3], ['Ada', 1]]);
  assert.deepEqual(l.near, []);
});

test('comparing: a stranger sees full weeks that are over, never notes, feelings or private races', async () => {
  const [me, pro, pal] = [await person('Me'), await person('Pro'), await person('Pal')];
  const back = (weeks: number) => { const d = new Date(`${WEEK}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - weeks * 7); return d.toISOString().slice(0, 10); };
  await befriend(pro, pal);
  await join(pro, 'ma-chi', 2);
  const hidden = `added-${randomUUID()}`;
  await go(pro, 'add_race', { p_id: hidden, p_type: 'half', p_race: { name: 'Hidden Canyon Half', city: 'Denver', start: `${new Date().getFullYear() + 1}-06-05`, lat: 38, lon: -109, note: null }, p_private: true, p_to: [] });
  await join(pro, hidden, 1);
  const add = (race: string, week: string, n: number) => db.query(`insert into app.checkins (user_id, race_id, week, session, meters, secs, feel, note, kind) values ($1, $2, $3, $4, 16000, 5400, 3, 'Secret note', 'run')`, [pro, race, week, n]);
  await add('ma-chi', WEEK, 0); await add('ma-chi', back(1), 1); await add('ma-chi', back(8), 2); await add('ma-chi', back(9), 0);
  await add(hidden, back(2), 0);
  await db.query(`insert into app.extras (id, user_id, kind, day, meters, secs, feel, note) values ($1, $2, 'ride', $3, 40000, 5000, 2, 'Secret ride')`, [randomUUID(), pro, back(1)]);
  await db.query(`insert into app.extras (id, user_id, kind, day, meters, secs) values ($1, $2, 'swim', $3, 1000, 1500)`, [randomUUID(), pro, WEEK]);
  await db.query(`insert into app.medals (id, user_id, race_id, type, name, raced_on, rank, goal) values ($1, $2, $3, 'half', 'Hidden Canyon Half', '2026-05-01', 1, 1)`, [randomUUID(), pro, hidden]);
  await assert.rejects(go(me, 'athlete', { p_user: pro, p_week: WEEK }), /athlete_gone/);
  const friendly = await go(pal, 'athlete', { p_user: pro, p_week: WEEK });
  assert.equal(friendly.friend, true, 'a friend can compare without it');
  await go(pro, 'set_compare', { p_on: true });
  for (const x of [friendly, await go(me, 'athlete', { p_user: pro, p_week: WEEK })]) {
    assert.deepEqual(x.sessions.map((c: any) => [c.week, c.race ?? null]), [[back(8), 'ma-chi'], [back(2), null], [back(1), 'ma-chi']], 'eight full weeks, and not this one');
    assert.equal(x.sessions[1].kind, 'run');
    assert.equal(x.main, 'ma-chi', 'the race they train for most');
    assert.deepEqual(x.extras.map((e: any) => [e.week, e.kind]), [[back(1), 'ride']]);
    assert.doesNotMatch(JSON.stringify(x), /Secret|Hidden|feel|note/);
    assert.ok(!JSON.stringify(x).includes(hidden));
  }
  await go(pro, 'set_main', { p_race: hidden });
  assert.equal((await go(me, 'athlete', { p_user: pro, p_week: WEEK })).main, null, 'a private race is not given away, or replaced by another');
  const ahead = new Date(`${WEEK}T12:00:00Z`); ahead.setUTCDate(ahead.getUTCDate() + 7);
  const peek = await go(me, 'athlete', { p_user: pro, p_week: ahead.toISOString().slice(0, 10) }).catch((e: Error) => e.message);
  assert.ok(typeof peek === 'string' || !peek.sessions.some((c: any) => c.week >= WEEK), 'asking for next week does not show this one');
});

test('the word filter reads through dots, spaces and invisible letters, and checks places', async () => {
  const [{ word }] = (await db.query<{ word: string }>('select word from app.banned_words where length(word) between 4 and 6 order by word limit 1')).rows;
  const a = await person('Filter'), save = (p_name: string, p_home = 'Denver') => go(a, 'save_profile', { p_name, p_home, p_level: 0 });
  for (const bad of [word, word.split('').join('.'), word.split('').join(' '), `${word.slice(0, 2)}\u200b${word.slice(2)}`]) await assert.rejects(save(bad), /blocked_words/, bad);
  await assert.rejects(save('Ann', word), /blocked_words/); await assert.rejects(save('Ann', 'see spam.example/x'), /bad_place/);
  await assert.rejects(save('\u200b\u200b'), /bad_name/); await assert.rejects(save('!!'), /bad_name/);
  for (const ok of ['Ann', 'J.R.', 'A J', '李', 'Zoë', 'Runner 5']) await save(ok);
  await assert.rejects(go(a, 'add_race', { p_id: `added-${randomUUID()}`, p_type: 'half', p_race: { name: 'Fun run', city: word, start: '2027-05-05', lat: 1, lon: 1, note: null }, p_private: false, p_to: [] }), /blocked_words/);
  // Nothing the app offers itself may be turned down
  const words = [...RACES.flatMap((r) => [r.name, r.city]), ...CLUBS.map((c) => c.name), ...Object.values(GEAR).flat().flatMap((g) => [g.name, ...g.picks])];
  const blocked: string[] = [];
  for (const w of new Set(words)) await db.query('select app.check_words($1)', [w]).catch(() => blocked.push(w));
  await db.exec("create function pg_temp.stopped(t text) returns boolean language plpgsql as $$ begin perform app.check_place(t); return false; exception when others then return true; end $$");
  blocked.push(...(await db.query<{ x: string }>('select x from jsonb_array_elements_text($1::jsonb) x where pg_temp.stopped(x)', [JSON.stringify(CITY_NAMES)])).rows.map((r) => r.x));
  assert.deepEqual(blocked, []);
});

test('numbers in a workout note are read as numbers', async () => {
  const no = async (t: string) => db.query('select app.check_words($1)', [t]).then(() => false, () => true);
  for (const ok of ['Rowed 455 m', 'Bib 717', 'Felt like a 5/5 today', 'Easy day, a 5 / 5', 'Did 5 + 3 x 400 m', 'Warm up, then 5, 3 x 10 min', 'Pace was 7 1 7', '5x5 @55 kg', '3 x 8 @ 60 kg', '$455 entry!', 'A 5 s, then 5 s rest', '4:55 a mile!!'])
    assert.equal(await no(ok), false, ok);
  // Numbers and signs that stand in for letters still count.
  for (const bad of ['you a55', '@$$', 'total b1tch', 'sh1t run', 'what a 5hit show', 'a.s.s', 'a s s', 'a\u200bss', 'A5S'])
    assert.equal(await no(bad), true, bad);
  // Every four-digit number, every short time and every set of reps
  const plain = (await db.query<{ n: number }>(`select count(*)::int as n from (
    select x::text as t from generate_series(0, 9999) x union all select x || ':' || lpad(y::text, 2, '0') from generate_series(0, 59) x, generate_series(0, 59) y
    union all select x || '/' || y from generate_series(0, 20) x, generate_series(0, 20) y union all select 'a ' || x || ' ' || y || ' ' || z from generate_series(0, 9) x, generate_series(0, 9) y, generate_series(0, 9) z) q,
    app.banned_words w where ' ' || app.plain(q.t) || ' ' like '% ' || w.word || ' %'`)).rows[0].n;
  assert.equal(plain, 0);
});

test('nobody can fill the database by hand', async () => {
  const a = await person('Filler'), b = await person('Friend');
  const slot = (i: number) => `x${[...String(i)].map((d) => 'abcdefghij'[Number(d)]).join('')}`;
  for (let i = 0; i < 100; i++) await go(a, 'set_pick', { p_type: 'half', p_slot: slot(i), p_item: 'thing' });
  await assert.rejects(go(a, 'set_pick', { p_type: 'half', p_slot: 'more', p_item: 'thing' }), /slow_down/);
  await go(a, 'set_pick', { p_type: 'half', p_slot: slot(3), p_item: 'changed' }); await go(a, 'set_pick', { p_type: 'half', p_slot: slot(4), p_item: '' });
  await db.query('insert into app.friends values ($1, $2, 1)', [a, b]);
  await db.query(`insert into app.high_fives select $1, $2, 'x' || i, now() from generate_series(1, 300) i`, [a, b]);
  await assert.rejects(go(a, 'high_five', { p_to: b, p_item: 'one-more', p_on: true }), /slow_down/); await go(a, 'high_five', { p_to: b, p_item: 'x1', p_on: false });
});

test('every table is locked and nothing of ours works without signing in', async () => {
  const rows = async (q: string) => (await db.query<{ n: string }>(q)).rows.map((r) => r.n);
  assert.deepEqual(await rows(`select c.relname as n from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'app' and c.relkind = 'r' and not c.relrowsecurity`), []);
  assert.deepEqual(await rows(`select p.proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and (has_function_privilege('anon', p.oid, 'execute') or not p.prosecdef or p.proconfig is null)`), []);
  // Every link between tables has an index, so deleting an account stays quick
  assert.deepEqual(await rows(`select c.conrelid::regclass || ' ' || c.conname as n from pg_constraint c where c.contype = 'f' and c.connamespace = 'app'::regnamespace
    and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)`), []);
});

test('agreeing to the terms is recorded, and the app learns which version', async () => {
  const a = await person('Agrees'); assert.equal((await snap(a)).me.agreed, '');
  await go(a, 'agree', { p_version: TERMS }); assert.equal((await snap(a)).me.agreed, TERMS); assert.equal(applySnapshot(EMPTY, await snap(a), a).agreed, TERMS);
  await assert.rejects(go(a, 'agree', { p_version: 'whatever' }), /check constraint/); await assert.rejects(go(null, 'agree', { p_version: TERMS }), /permission denied/);
});

test('a copy of my data has everything of mine and nothing of anyone else', async () => {
  const a = await person('Copy'), b = await person('Other');
  await join(a); await join(b); await post(a, 'my own words'); await post(b, 'their secret words');
  await go(a, 'set_checkin', { p_race: PHX, p_week: WEEK, p_session: 0, p_done: true });
  await go(b, 'set_block', { p_user: a, p_on: true });
  const data = await go(a, 'my_data'), text = JSON.stringify(data);
  assert.deepEqual([data.profile.name, data.races[0].race_id, data.sessions.length, data.posts[0].body], ['Copy', PHX, 1, 'my own words']);
  assert.ok(!text.includes('their secret words') && !text.includes(b) && !text.includes(a), 'no ids and nobody else');
  await assert.rejects(go(null, 'my_data'), /permission denied/);
  // A new table about people has to be added to the copy, or named here with a reason
  const tables = (await db.query<{ t: string }>(`select distinct c.conrelid::regclass::text as t from pg_constraint c where c.contype = 'f' and c.confrelid in ('app.profiles'::regclass, 'app.medals'::regclass, 'app.entries'::regclass)`)).rows.map((r) => r.t);
  const body = (await db.query<{ d: string }>(`select pg_get_functiondef('public.my_data()'::regprocedure) as d`)).rows[0].d;
  const leftOut = ['app.friends', 'app.reviewers', 'app.greeters']; // a number, a job rather than data, and a mark on our own test account
  assert.deepEqual(tables.filter((t) => !leftOut.includes(t) && !body.includes(`${t} `)), []);
});

const JPEG = (n: number) => `/9j/${'A'.repeat(200 + n)}`;
const seen = async (uid: string, have = {}) => { const x = await go(uid, 'faces', { p_have: have }); return Object.fromEntries(x.fresh.map((f: any) => [f.id, f.jpeg])); };

test('a profile picture is for friends only', async () => {
  const [a, pal, crew, stranger] = [await person('Pic'), await person('Pal'), await person('Mate'), await person('Nobody')];
  await join(a); await join(crew); await befriend(a, pal);
  await go(a, 'set_face', { p_jpeg: JPEG(1) });
  assert.deepEqual([await seen(a), await seen(pal), await seen(crew), await seen(stranger)], [{ [a]: JPEG(1) }, { [a]: JPEG(1) }, {}, {}]);
  assert.ok(!JSON.stringify(await snap(crew)).includes(JPEG(1)), 'a race crew never gets it');
  // Someone I only asked, and who has not said yes, does not see it either.
  await go(a, 'add_friend', { p_code: (await snap(stranger)).me.code });
  assert.deepEqual(await seen(stranger), {});
  // Only what the phone does not have yet is sent again.
  const first = await go(pal, 'faces', { p_have: {} }), have = Object.fromEntries(first.fresh.map((f: any) => [f.id, f.at]));
  assert.deepEqual(await go(pal, 'faces', { p_have: have }), { keep: [a], fresh: [] });
  await tick(); await go(a, 'set_face', { p_jpeg: JPEG(2) });
  assert.deepEqual(await seen(pal, have), { [a]: JPEG(2) });
  // Taking it down, unfriending and blocking all end it.
  await go(a, 'set_face', { p_jpeg: '' }); assert.deepEqual(await go(pal, 'faces', { p_have: have }), { keep: [], fresh: [] });
  await go(a, 'set_face', { p_jpeg: JPEG(3) }); await go(pal, 'set_block', { p_user: a, p_on: true }); assert.deepEqual(await seen(pal), {});
  assert.equal((await go(a, 'my_data')).picture, JPEG(3), 'it is in the copy of my data');
  await go(a, 'delete_account'); assert.equal((await db.query('select 1 from app.faces where user_id = $1', [a])).rows.length, 0);
});

test('only a small photo gets in, and a bad one can be reported', async () => {
  const [a, ...pals] = [await person('Shown'), await person('One'), await person('Two'), await person('Three'), await person('Four')];
  for (const bad of ['hello', 'iVBORw0KGgo', `/9j/${'A'.repeat(90000)}`, '/9j/<script>', `data:image/jpeg;base64,${JPEG(1)}`]) await assert.rejects(go(a, 'set_face', { p_jpeg: bad }), /bad_picture/, bad.slice(0, 30));
  await assert.rejects(go(null, 'set_face', { p_jpeg: JPEG(1) }), /permission denied/); await assert.rejects(go(null, 'faces', { p_have: {} }), /permission denied/);
  await go(a, 'set_face', { p_jpeg: JPEG(1) });
  const report = (who: string) => go(who, 'report', { p_kind: 'picture', p_target: a, p_reason: 'Their picture' });
  await assert.rejects(report(pals[0]), /gone/, 'a stranger cannot even learn that there is one');
  for (const p of pals) await befriend(p, a);
  await report(pals[0]);
  assert.deepEqual([await seen(pals[0]), await seen(pals[1])], [{}, { [a]: JPEG(1) }], 'gone for whoever reported it, right away');
  assert.equal((await db.query<{ evidence: string }>(`select evidence from app.reports where kind = 'picture' and target = $1`, [a])).rows[0].evidence, `data:image/jpeg;base64,${JPEG(1)}`);
  await report(pals[1]); await report(pals[2]);
  assert.deepEqual([await seen(pals[3]), await seen(a)], [{}, { [a]: JPEG(1) }], 'three reports hide it from everyone else');
  await go(a, 'set_face', { p_jpeg: JPEG(1) }); assert.deepEqual(await seen(pals[3]), {}, 'the same one stays hidden');
  await go(a, 'set_face', { p_jpeg: JPEG(2) }); assert.deepEqual(await seen(pals[3]), { [a]: JPEG(2) });
});

const lookUp = (uid: string | null, code: string) => go(uid, 'who_invited', { p_code: code });

test('a friend code shows who sent it, and only the races they sent it with', async () => {
  const host = await person('Maya'), id = randomUUID();
  await db.query('insert into auth.users values ($1)', [id]); // signed in with Apple, and no profile yet
  for (const race of [PHX, 'ma-ber', 'ha-den']) await join(host, race);
  const code = (await snap(host)).me.code;
  assert.deepEqual(await lookUp(id, ` ${code.toLowerCase().slice(0, 3)} ${code.slice(3)}`), { id: host, name: 'Maya', races: [] }, 'a code alone shows no races');
  await go(host, 'invite_to_race', { p_race: PHX }); await tick(); await go(host, 'invite_to_race', { p_race: 'ha-den' }); await go(host, 'invite_to_race', { p_race: 'ha-den' });
  assert.deepEqual((await lookUp(id, code)).races, ['ha-den', PHX], 'the newest first, and never Berlin');
  // Leaving, or only being interested, ends it.
  await go(host, 'leave_race', { p_race: 'ha-den' }); assert.deepEqual((await lookUp(id, code)).races, [PHX]);
  await join(host, PHX, 0); assert.deepEqual((await lookUp(id, code)).races, []); await join(host, PHX, 1);
  assert.equal(await lookUp(id, 'ZZZZZZ'), null); assert.equal(await lookUp(host, code), null, 'my own code is not an invitation');
  // Signing up with it asks to be friends, and shows nothing more until they say yes.
  await go(id, 'save_profile', { p_name: 'Sam', p_home: 'Denver', p_level: 0 });
  assert.equal(await go(id, 'add_friend', { p_code: code }), 'asked');
  assert.equal(find(await snap(id), host), undefined); assert.equal((await snap(host)).asks[0].name, 'Sam');
  assert.deepEqual((await go(host, 'my_data')).races_invited_to.map((x: any) => x.race_id), [PHX, 'ha-den']);
  assert.equal((await go(id, 'my_data')).codes_looked_up.looks, 5);
  await go(host, 'set_block', { p_user: id, p_on: true }); assert.equal(await lookUp(id, code), null, 'a block looks the same as a wrong code');
  await go(host, 'delete_account'); assert.equal((await db.query('select 1 from app.invites where user_id = $1', [host])).rows.length, 0);
});

test('nobody can invite to a private race this way, find people by guessing, or do any of it signed out', async () => {
  const [host, pal, a] = [await person('Host'), await person('Pal'), await person('Guess')], race = `added-${randomUUID()}`;
  await go(host, 'add_race', { p_id: race, p_type: 'half', p_race: { name: 'Backyard Half', city: 'Denver', start: '2027-08-01', lat: 39, lon: -104, note: '' }, p_private: true, p_to: [] });
  await assert.rejects(go(host, 'invite_to_race', { p_race: race }), /not_on_race/); await assert.rejects(go(pal, 'invite_to_race', { p_race: PHX }), /not_on_race/);
  // Not even when it was public before
  await join(host); await go(host, 'invite_to_race', { p_race: PHX }); await db.query('insert into app.invites values ($1, $2)', [host, race]);
  const code = (await snap(host)).me.code; assert.deepEqual((await lookUp(a, code)).races, [PHX]);
  for (let i = 0; i < 19; i++) await lookUp(a, `ZZZZZ${i}`);
  await assert.rejects(lookUp(a, code), /slow_down/, 'twenty a day'); await assert.rejects(lookUp(a, code), /slow_down/);
  await db.query('update app.code_looks set day = day - 1 where user_id = $1', [a]); assert.equal((await lookUp(a, code)).name, 'Host', 'and it starts over the next day');
  for (const [fn, args] of [['who_invited', { p_code: code }], ['invite_to_race', { p_race: PHX }]] as const) await assert.rejects(go(null, fn, args), /permission denied/);
});

test('a race someone adds keeps its spot, last day, distance and website, and only they can change it', async () => {
  const [host, pal, other] = [await person('Uma'), await person('Vic'), await person('Wes')], id = `added-${randomUUID()}`, year = new Date().getFullYear() + 1;
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [host, pal]);
  const full = { name: ' Mesa Trail Half ', city: 'Boulder, CO', start: `${year}-06-05`, end: `${year}-06-06`, lat: 39.99821, lon: -105.28112, exact: true, place: ' Chautauqua Park ', dist: '13.1 miles', site: 'mesatrail.example/half', note: 'Park early' };
  const add = (part: object, p_id = `added-${randomUUID()}`, p_private = false) => go(host, 'add_race', { p_id, p_type: 'half', p_race: { ...full, ...part }, p_private, p_to: p_private ? [pal] : [] });
  for (const [part, why] of [[{ end: `${year}-06-04` }, /bad_end/], [{ end: `${year}-07-04` }, /bad_end/], [{ site: 'javascript:alert(1)' }, /bad_site/], [{ site: 'https://mesatrail.example' }, /bad_site/], [{ site: 'mesatrail.example/a b' }, /bad_site/], [{ start: null }, /bad_date/],
    [{ place: 'shit park' }, /blocked_words/], [{ dist: 'shit' }, /blocked_words/], [{ site: 'shit.example' }, /blocked_words/], [{ city: 'see spam.example/x' }, /bad_place/], [{ place: 'x'.repeat(61) }, /check constraint/], [{ dist: 'x'.repeat(25) }, /check constraint/], [{ name: '  ' }, /null value/], [{ lat: 95 }, /check constraint/]] as const)
    await assert.rejects(add(part), why, JSON.stringify(part));
  await add({}, id, true);
  const seen = async (who: string) => (await snap(who)).races.find((r: any) => r.id === id);
  const got = await seen(host);
  assert.deepEqual([got.name, got.label, got.city, got.start, got.end, got.lat, got.lon, got.exact, got.place, got.dist, got.site, got.note, got.was], ['Mesa Trail Half', 'Mesa Trail Half', 'Boulder, CO', `${year}-06-05`, `${year}-06-06`, 39.99821, -105.28112, true, 'Chautauqua Park', '13.1 miles', 'mesatrail.example/half', 'Park early', null]);
  // What the app makes of it, and back
  const kept = applySnapshot(EMPTY, await snap(host), host).added.find((r) => r.id === id)!;
  assert.deepEqual([kept.end, kept.site, kept.dist, kept.exact, kept.place], [`${year}-06-06`, 'mesatrail.example/half', '13.1 miles', true, 'Chautauqua Park']);
  assert.equal(await seen(other), undefined, 'still private');
  // Changing it
  const change = (who: string | null, part: object, race = id) => go(who, 'change_race', { p_race: race, p_new: { ...full, ...part } });
  await join(pal, id);
  for (const who of [pal, other]) await assert.rejects(change(who, { name: 'Mine now' }), /host_only/);
  await assert.rejects(change(null, {}), /permission denied/); await assert.rejects(change(host, {}, PHX), /host_only/, 'not a race from our own list');
  await assert.rejects(change(host, { note: 'shit' }), /blocked_words/); await assert.rejects(change(host, { start: '2020-01-01', end: null }), /bad_date/);
  await change(host, { start: `${year}-06-12`, end: '', place: '', site: null, exact: false });
  const now = await seen(pal);
  assert.deepEqual([now.start, now.end, now.was, now.place, now.site, now.exact, now.mine], [`${year}-06-12`, null, `${year}-06-05`, null, null, false, false], 'the crew sees what it was');
  await change(host, { start: `${year}-06-12`, end: null, name: 'Mesa Trail Half 2' }); assert.deepEqual([(await seen(pal)).was, (await seen(pal)).name], [`${year}-06-05`, 'Mesa Trail Half 2'], 'and still does after another change');
  await change(host, { start: `${year}-06-05` }); assert.equal((await seen(pal)).was, null, 'changed back');
  // The short name on the map is the same as the one the phone makes
  for (const name of ['Mine Road Half Marathon', 'Backyard Canyon Half', 'Sixteen Letters!', 'Llanfairpwllgwyngyll Run', 'A B', 'Mesa Trail Half']) { await change(host, { name, start: `${year}-06-05` }); assert.equal((await seen(pal)).label, shortName(name), name); }
  // Over: a day of grace, then it stays as it was
  await db.query('update app.races set start_date = current_date - 5, end_date = current_date - 3 where id = $1', [id]); await assert.rejects(change(host, {}), /race_over/);
  await db.query('update app.races set private = false, end_date = current_date + 1 where id = $1', [id]); assert.ok(await seen(other), 'a race of several days is listed until its last one');
  // Reports keep what was written
  await go(other, 'report', { p_kind: 'race', p_target: id, p_reason: 'Spam' });
  const [{ evidence }] = (await db.query<any>('select evidence from app.reports where target = $1', [id])).rows;
  for (const x of ['Mesa Trail Half', 'Chautauqua Park', 'mesatrail.example/half', 'Park early']) assert.ok(evidence.includes(x), x);
});

test('calling a friend out: a yes is joining, a dodge is seen by both, and nobody else learns of it', async () => {
  const [a, b, crew, stranger] = [await person('Ann'), await person('Bo'), await person('Cy'), await person('Dee')];
  await befriend(a, b); await befriend(a, crew); await join(a); await join(crew);
  const call = (who: string, to: string, race = PHX) => go(who, 'call_out', { p_to: to, p_race: race }), seen = async (who: string) => (await snap(who)).callouts.map((c: any) => [c.from, c.to, c.race, c.answer]);
  await assert.rejects(call(a, stranger), /not_friends/); await assert.rejects(call(a, b, 'ma-bos'), /not_on_race/); await assert.rejects(call(a, crew), /in_already/); await assert.rejects(call(b, a), /not_on_race/);
  await call(a, b); assert.deepEqual([await seen(a), await seen(b), await seen(crew), await seen(stranger)], [[[a, b, PHX, 0]], [[a, b, PHX, 0]], [], []]);
  await assert.rejects(call(a, b), /called_already/);
  // Only whoever it is for can dodge it.
  await go(crew, 'dodge', { p_from: a, p_race: PHX }); assert.equal((await seen(a))[0][3], 0); await go(b, 'dodge', { p_from: a, p_race: PHX }); assert.equal((await seen(a))[0][3], 2);
  await join(b, PHX, 0); assert.equal((await seen(a))[0][3], 2, 'being interested is not a yes'); await join(b); assert.equal((await seen(a))[0][3], 1, 'and they can still change their mind');
  await go(b, 'leave_race', { p_race: PHX }); await db.query(`update app.callouts set created_at = now() - interval '8 days' where from_user = $1`, [a]); await call(a, b); assert.equal((await seen(b))[0][3], 0, 'after a week it can be done again');
  assert.deepEqual((await go(b, 'my_data')).call_outs.map((c: any) => [c.race, c.sent_by_me]), [[PHX, false]]);
  // It ends with the friendship, a block and the race.
  await go(b, 'remove_friend', { p_user: a }); assert.deepEqual([await seen(a), await seen(b)], [[], []]);
  await befriend(a, b); assert.deepEqual(await seen(a), [], 'and doesn’t come back with it'); await call(a, b); await go(b, 'set_block', { p_user: a, p_on: true }); await go(b, 'set_block', { p_user: a, p_on: false });
  assert.equal((await db.query('select 1 from app.callouts where from_user = $1', [a])).rows.length, 0);
});

test('nobody is called out who turned nudges off, ten a day is enough, and private races stay with whoever added them', async () => {
  const [host, guest, pal, quiet] = [await person('Host'), await person('Guest'), await person('Pal'), await person('Quiet')], race = `added-${randomUUID()}`;
  for (const p of [guest, pal, quiet]) await befriend(host, p); await befriend(guest, pal); await go(quiet, 'set_nudges', { p_on: false }); await join(host);
  await assert.rejects(go(host, 'call_out', { p_to: quiet, p_race: PHX }), /no_callout/);
  await go(host, 'add_race', { p_id: race, p_type: 'half', p_race: { name: 'Backyard Half', city: 'Denver', start: '2027-08-01', lat: 39, lon: -104 }, p_private: true, p_to: [guest] }); await join(guest, race);
  await assert.rejects(go(guest, 'call_out', { p_to: pal, p_race: race }), /host_only/); assert.deepEqual((await snap(pal)).callouts, []);
  await go(host, 'call_out', { p_to: pal, p_race: race }); const got = await snap(pal); assert.equal(got.callouts[0].race, race); assert.ok(got.races.some((r: any) => r.id === race), 'they can see the race they are called out for');
  const many = await Promise.all(Array.from({ length: 10 }, (_, i) => person(`P${i}`))); for (const p of many) await befriend(host, p);
  for (const p of many.slice(0, 9)) await go(host, 'call_out', { p_to: p, p_race: PHX }); await assert.rejects(go(host, 'call_out', { p_to: many[9], p_race: PHX }), /slow_down/);
  for (const [fn, args] of [['call_out', { p_to: pal, p_race: PHX }], ['dodge', { p_from: host, p_race: PHX }]] as const) await assert.rejects(go(null, fn, args), /permission denied/);
});

test('golden bibs: three each, for people who are new, and they are friends and gold right away', async () => {
  const [a, pal, stranger] = [await person('Ann'), await person('Pal'), await person('Dee')]; await befriend(a, pal); await join(a); await go(a, 'invite_to_race', { p_race: PHX });
  assert.deepEqual((await snap(a)).me.golden, [], 'nobody has any until they ask'); const mine = await go(a, 'golden_bibs'), codes = mine.map((g: any) => g.code);
  assert.deepEqual(mine.map((g: any) => [g.n, g.used, g.who]), [[1, null, null], [2, null, null], [3, null, null]]); for (const code of codes) assert.match(code, /^[B-DF-HJ-NP-TV-Z2-9]{8}$/); assert.equal(new Set(codes).size, 3);
  assert.deepEqual(await go(a, 'golden_bibs'), mine, 'the same three every time'); assert.deepEqual((await snap(a)).me.golden, mine); assert.ok(!JSON.stringify([await snap(pal), await snap(stranger)]).includes(codes[0]), 'and nobody else sees them');
  // Someone who is signing up sees who it is from, also with spaces in it.
  const fresh = randomUUID(); await db.query('insert into auth.users values ($1)', [fresh]);
  assert.deepEqual(await go(fresh, 'who_invited', { p_code: ` ${codes[0].slice(0, 4).toLowerCase()} ${codes[0].slice(4)}` }), { id: a, name: 'Ann', gold: 1, races: [PHX] });
  const code = (await db.query<{ code: string }>('select code from app.profiles where id = $1', [a])).rows[0].code; assert.equal((await go(fresh, 'who_invited', { p_code: code })).gold, undefined, 'a friend code is not gold');
  await go(fresh, 'save_profile', { p_name: 'Sam', p_home: 'Denver', p_level: 0 }); assert.equal(await go(fresh, 'add_friend', { p_code: codes[0] }), 'golden');
  const [mineNow, theirs] = [await snap(a), await snap(fresh)], year = new Date().getFullYear() + 1; assert.ok(theirs.people.find((p: any) => p.id === a).friend, 'friends without asking'); assert.equal(theirs.me.gold.slice(0, 4), String(year));
  assert.deepEqual(mineNow.me.golden.map((g: any) => [g.n, g.code === null, g.who]), [[1, true, fresh], [2, false, null], [3, false, null]]); assert.equal(mineNow.people.find((p: any) => p.id === fresh).gold, theirs.me.gold); assert.equal(mineNow.me.gold, null);
  // It works once, not for me, and not for people who have been here a while.
  const late = randomUUID(); await db.query('insert into auth.users values ($1)', [late]); await assert.rejects(go(late, 'who_invited', { p_code: codes[0] }), /golden_used/); await go(late, 'save_profile', { p_name: 'Lee', p_home: 'Denver', p_level: 0 });
  await assert.rejects(go(late, 'add_friend', { p_code: codes[0] }), /golden_used/); await assert.rejects(go(a, 'add_friend', { p_code: codes[1] }), /that_is_you/); await assert.rejects(go(pal, 'add_friend', { p_code: codes[1] }), /golden_new/);
  await db.query(`update app.profiles set created_at = now() - interval '8 days' where id = $1`, [stranger]); await assert.rejects(go(stranger, 'add_friend', { p_code: codes[1] }), /golden_new/);
  const other = (await go(stranger, 'golden_bibs'))[0].code; await assert.rejects(go(fresh, 'add_friend', { p_code: other }), /golden_new/, 'one each');
  // A crewmate who is not a friend does not see gold.
  await join(fresh); await join(stranger); assert.equal((await snap(stranger)).people.find((p: any) => p.id === fresh).gold, null);
});

test('whoever gave all three away is gold too, and it stays used when someone leaves', async () => {
  const [a, ...three] = [await person('Ann'), await person('B1'), await person('B2'), await person('B3')], codes = (await go(a, 'golden_bibs')).map((g: any) => g.code);
  for (const [i, p] of three.entries()) { assert.equal((await snap(a)).me.gold, null); await go(p, 'add_friend', { p_code: codes[i] }); }
  assert.ok((await snap(a)).me.gold); await go(three[0], 'delete_account'); assert.deepEqual((await snap(a)).me.golden.map((g: any) => [!!g.used, g.who]), [[true, null], [true, three[1]], [true, three[2]]]);
  await go(three[1], 'remove_friend', { p_user: a }); assert.equal((await snap(a)).me.golden[1].who, null); assert.ok((await snap(three[1])).me.gold, 'theirs to keep');
  const copy = await go(a, 'my_data'); assert.equal(copy.golden_bibs.length, 3); assert.ok(!JSON.stringify(copy.golden_bibs).includes(three[2]), 'without who has them');
  // Someone who is blocked cannot use one, and nobody can without signing in.
  const [host, foe] = [await person('Host'), await person('Foe')], code = (await go(host, 'golden_bibs'))[0].code; await go(host, 'set_block', { p_user: foe, p_on: true }); await assert.rejects(go(foe, 'add_friend', { p_code: code }), /nobody_there/); assert.equal(await go(foe, 'who_invited', { p_code: code }), null);
  await assert.rejects(go(null, 'golden_bibs'), /permission denied/); await assert.rejects(go(null, 'who_invited', { p_code: code }), /permission denied/); await assert.rejects(go(null, 'add_friend', { p_code: code }), /permission denied/);
});

test('my year: all of my own workouts, and only friends are named among those who high-fived me', async () => {
  const [a, b, c, ex, foe] = [await person('Ann'), await person('Bo'), await person('Cy'), await person('Ex'), await person('Foe')]; for (const p of [b, c, ex, foe]) await befriend(a, p);
  await join(a); await join(b); const year = new Date().getFullYear(), my = async (uid: string, p_year = year) => go(uid, 'my_year', { p_year }), item = `race|${PHX}|1`;
  assert.deepEqual(await my(a), { checkins: [], extras: [], got: 0, gave: 0, fans: [] });
  await go(a, 'set_checkin', { p_race: PHX, p_week: WEEK, p_session: 0, p_done: true }); await go(a, 'set_checkin', { p_race: PHX, p_week: WEEK, p_session: 1, p_done: true }); await go(a, 'log_workout', { p_race: PHX, p_week: WEEK, p_session: 1, p_kind: 'run', p_meters: 5000, p_secs: 1800, p_feel: 2, p_note: 'between us' }); await go(b, 'set_checkin', { p_race: PHX, p_week: WEEK, p_session: 2, p_done: true });
  // Further back than the phone keeps, and one from the year before
  await db.query(`insert into app.extras (id, user_id, kind, day, meters) values ($1, $3, 'run', make_date($4, 1, 1), 9000), ($2, $3, 'run', make_date($4 - 1, 12, 30), 7000)`, [randomUUID(), randomUUID(), a, year]);
  for (const p of [b, ex, foe]) await go(p, 'high_five', { p_to: a, p_item: item, p_on: true }); await go(b, 'high_five', { p_to: a, p_item: `done|${PHX}|${WEEK}|0`, p_on: true }); await go(a, 'high_five', { p_to: b, p_item: item, p_on: true });
  await go(a, 'remove_friend', { p_user: ex }); await go(a, 'set_block', { p_user: foe, p_on: true });
  const mine = await my(a), week = Number(WEEK.slice(0, 4)) === year || WEEK > `${year - 1}-12-25`;
  if (week) assert.deepEqual(mine.checkins.map((x: any) => [x.race, x.session, x.kind, x.meters]), [[PHX, 0, null, null], [PHX, 1, 'run', 5000]]);
  assert.deepEqual(mine.extras.map((x: any) => x.meters), [9000]); assert.deepEqual((await my(a, year - 1)).extras.map((x: any) => x.meters), [7000]);
  assert.deepEqual([mine.fans.map((f: any) => [f.name, f.n]), mine.gave], [[['Bo', 2]], 1]); const text = JSON.stringify(mine); for (const x of ['Ex', 'Foe', 'between us', foe, ex]) assert.ok(!text.includes(x), x);
  assert.ok(yearOf({ ...EMPTY, home: 'Denver', mine: { [PHX]: { stage: 1, level: 0, goal: null, bib: '' } } }, mine, year).total >= 1, 'the app can count it');
  for (const bad of [1999, year + 5, null]) await assert.rejects(go(a, 'my_year', { p_year: bad }), /bad_year/); await assert.rejects(go(null, 'my_year', { p_year: year }), /permission denied/);
});

test('cities on my map come back on another phone, and nobody else gets them', async () => {
  const [a, b] = [await person('Xan'), await person('Yui')];
  await db.query('insert into app.friends (from_user, to_user, state) values ($1, $2, 1)', [a, b]);
  await go(a, 'save_private', { p_data: privatePart({ ...EMPTY, cities: ['Moab, UT', 'Duluth, MN'] }) });
  assert.deepEqual(applySnapshot(EMPTY, await snap(a), a).cities, ['Moab, UT', 'Duluth, MN']);
  assert.ok(!JSON.stringify(await snap(b)).includes('Duluth'));
});

test('only the account for the app review says yes by itself', async () => {
  const [host, plain, a] = [await person('Casey'), await person('Plain'), await person('Reviewer')], code = async (id: string) => (await snap(id)).me.code;
  await db.query('insert into app.greeters values ($1)', [host]);
  await go(a, 'add_friend', { p_code: await code(host) }); await go(a, 'add_friend', { p_code: await code(plain) });
  assert.deepEqual([find(await snap(a), host)?.friend, find(await snap(a), plain)], [true, undefined]);
  assert.deepEqual([(await snap(host)).asks.length, (await snap(plain)).asks.length], [0, 1]);
  // It can still turn someone away, and asking others stays a question.
  await go(host, 'remove_friend', { p_user: a }); assert.equal(find(await snap(a), host), undefined);
  await go(host, 'add_friend', { p_code: await code(plain) }); assert.equal((await snap(plain)).asks.length, 2);
  for (const role of ['anon', 'authenticated']) await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query('insert into app.greeters values ($1)', [a]); }), /permission denied/);
  await go(host, 'delete_account'); assert.equal((await db.query('select 1 from app.greeters')).rows.length, 0);
});
