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
    for (const t of ['profiles', 'entries', 'posts', 'reports', 'private_data', 'races'])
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

test('gear, bib numbers and times stay private', async () => {
  const [a, b] = [await person('Gia', true), await person('Hal', true)];
  await join(a); await join(b);
  await go(a, 'save_private', { p_data: { entries: { [PHX]: { bib: '4821', time: '' } } } });
  assert.equal((await snap(a)).private.entries[PHX].bib, '4821');
  assert.ok(!JSON.stringify(await snap(b)).includes('4821'));
});

test('check-ins are counted for the crew, and only for races you are on', async () => {
  const [a, b] = [await person('Ina'), await person('Jo')];
  await join(a); await join(b);
  const tick = (p_done: boolean, p_session: number, p_race = PHX, p_week = WEEK) => go(a, 'set_checkin', { p_race, p_week, p_session, p_done });
  await tick(true, 0); await tick(true, 2); await tick(true, 2); await tick(true, 1); await tick(false, 1);
  assert.equal((await snap(b)).people.find((p: any) => p.name === 'Ina').done[PHX], 2);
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

test('the app understands what the server sends', async () => {
  const [a, b, c] = [await person('Vic'), await person('Wen'), await person('Xan')];
  await join(a, 'ul-wes', 2); await join(b, 'ul-wes'); await join(c, 'ul-har');
  await go(b, 'set_checkin', { p_race: 'ul-wes', p_week: WEEK, p_session: 1, p_done: true });
  await go(a, 'set_checkin', { p_race: 'ul-wes', p_week: WEEK, p_session: 0, p_done: true });
  await go(a, 'send_cheer', { p_to: b, p_race: 'ul-wes', p_week: WEEK });
  await post(a, 'mine', 'ul-wes');
  await go(a, 'save_private', { p_data: privatePart({ ...EMPTY, mine: { 'ul-wes': { stage: 2, bib: '77', time: '' } }, gear: { x: true, y: false } }) });
  const s = applySnapshot(EMPTY, await snap(a), a);
  assert.equal(s.onboarded, true);
  assert.deepEqual(s.mine['ul-wes'], { stage: 2, bib: '77', time: '' });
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
