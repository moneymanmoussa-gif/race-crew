/// <reference types="node" />
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

import type { PGlite } from '@electric-sql/pglite';

import { seedSql } from '../scripts/build-seed';
import { monday } from '../src/lib/dates';
import { RACES } from '../src/lib/races';
import { committed, headcount, ME, progress } from '../src/lib/select';
import { applySnapshot, cheerKey, privatePart } from '../src/lib/snapshot';
import { EMPTY } from '../src/lib/types';
import { call, openDb } from './db';

let db: PGlite;
const WEEK = monday();
const PHX = 'hx-phx';
const go = (uid: string | null, fn: string, args?: Record<string, unknown>) => call(db, uid, fn, args);
const snap = (uid: string) => go(uid, 'snapshot', { p_week: WEEK });
const person = async (name: string, open = false) => {
  const id = randomUUID();
  await db.query('insert into auth.users values ($1)', [id]);
  await go(id, 'save_profile', { p_name: name, p_home: 'Denver', p_level: 0, p_open: open });
  return id;
};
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
    for (const t of ['profiles', 'entries', 'posts', 'reports', 'private_data', 'races', 'friends', 'plans', 'gear_picks', 'high_fives', 'medals', 'claims', 'reviewers'])
      await assert.rejects(db.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query(`select * from app.${t}`); }), /permission denied/, `${role} ${t}`);
});

test('people only see crewmates and people who chose to be open', async () => {
  const [a, b, shy, open] = [await person('Alex'), await person('Bea'), await person('Shy'), await person('Olly', true)];
  await join(a); await join(b); await join(b, 'ma-bos'); await join(shy, 'ma-ber'); await join(open, 'ma-ber'); await join(open, 'ma-chi', 0);
  const s = await snap(a);
  assert.deepEqual(names(s), ['Bea', 'Olly']);
  const bea = s.people.find((p: any) => p.name === 'Bea');
  assert.deepEqual(bea.races.map((r: any) => r.race), [PHX], 'a private person only shows the shared race');
  assert.equal(s.people.find((p: any) => p.name === 'Olly').races.length, 2);
  assert.equal(s.counts['ma-ber'], 2, 'counts include private people without naming them');
  assert.equal(s.counts['ma-chi'], undefined, 'interested does not count as committed');
  assert.ok(!JSON.stringify(s).includes(shy));
});

test('packing lists and bib numbers stay private', async () => {
  const [a, b] = [await person('Gia', true), await person('Hal', true)];
  await join(a); await join(b);
  await go(a, 'save_private', { p_data: { entries: { [PHX]: { bib: '4821' } } } });
  assert.equal((await snap(a)).private.entries[PHX].bib, '4821');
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
  const [a, b, out] = [await person('Kai'), await person('Lea'), await person('Moe', true)];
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
  await assert.rejects(go(a, 'save_profile', { p_name: 'Cunt', p_home: 'Denver', p_level: 0, p_open: false }), /blocked_words/);
});

test('blocking works both ways, tells the owner, and can be undone', async () => {
  const [a, b] = [await person('Ned', true), await person('Ola', true)];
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
  const add = (o: object = {}) => go(a, 'add_race', { p_id: `added-${randomUUID()}`, p_type: 'half', p_name: 'Moab Trail Half Marathon', p_city: 'Denver', p_start: `${new Date().getFullYear() + 1}-06-05`, p_lat: 38, p_lon: -109, ...o });
  const id = `added-${randomUUID()}`;
  await add({ p_id: id });
  const seen = (await snap(b)).races.find((r: any) => r.id === id);
  assert.equal(seen.label, 'Moab Trail Half');
  assert.equal(seen.mine, false);
  await assert.rejects(add({ p_id: 'hx-phx' }), /bad_id/);
  await assert.rejects(add({ p_start: '2020-01-01' }), /bad_date/);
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
  const [a, b] = [await person('Tia', true), await person('Uma')];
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
  assert.deepEqual(seen.races, [{ race: 'ma-ber', stage: 2, level: 0 }], 'a friend’s races show even when you do not share one');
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
  assert.deepEqual((await snap(b)).entries, [{ race: 'tr-lak', stage: 1, level: 1 }]);
  await go(c, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: false });
  assert.deepEqual((await snap(c)).entries, []);
  await go(a, 'send_plan', { p_race: 'tr-lak', p_to: [c] });
  assert.deepEqual((await snap(c)).plans, [], 'no pestering after a no');
  await assert.rejects(go(c, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: true }), /plan_gone/);
  // Someone who already registered keeps that
  const d = await person('Kit'); await befriend(a, d); await join(d, 'tr-lak', 2);
  await go(a, 'send_plan', { p_race: 'tr-lak', p_to: [d] }); await go(d, 'answer_plan', { p_from: a, p_race: 'tr-lak', p_yes: true });
  assert.deepEqual((await snap(d)).entries, [{ race: 'tr-lak', stage: 2, level: 1 }]);
});

test('gear picks reach friends and crewmates, are filtered, and can be cleared', async () => {
  const [a, b, crew, open] = [await person('Lou'), await person('Mo'), await person('Nan'), await person('Oz', true)];
  await befriend(a, b); await join(a, 'ob-big'); await join(crew, 'ob-big'); await join(open, 'ma-tyo');
  await go(a, 'set_pick', { p_type: 'obstacle', p_slot: 'shoes', p_item: ' Salomon Speedcross 6 ' });
  await go(a, 'set_pick', { p_type: 'marathon', p_slot: 'shoes', p_item: 'Nike Alphafly 3' });
  await go(open, 'set_pick', { p_type: 'marathon', p_slot: 'shoes', p_item: 'secret shoe' });
  assert.deepEqual(find(await snap(b), a).gear, { 'marathon|shoes': 'Nike Alphafly 3', 'obstacle|shoes': 'Salomon Speedcross 6' });
  assert.deepEqual(find(await snap(crew), a).gear, { 'obstacle|shoes': 'Salomon Speedcross 6' }, 'crew only see gear for the race you share');
  assert.deepEqual(find(await snap(b), open).gear, {});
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
  await go(a, 'save_private', { p_data: privatePart({ ...EMPTY, mine: { 'ul-wes': { stage: 2, level: 0, bib: '77' } }, gear: { x: true, y: false } }) });
  const s = applySnapshot(EMPTY, await snap(a), a);
  assert.equal(s.onboarded, true);
  assert.deepEqual(s.mine['ul-wes'], { stage: 2, level: 0, bib: '77' });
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
