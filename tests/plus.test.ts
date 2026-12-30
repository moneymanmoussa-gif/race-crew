import './clock';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS } from '../src/lib/also';
import { iso } from '../src/lib/dates';
import { DREAMS, firstRaces, planFit } from '../src/lib/first-race';
import { fineprint, OFFERS, PERKS, plusOf, TRIAL } from '../src/lib/plus';
import { RACES } from '../src/lib/races';
import { remindersFor } from '../src/lib/reminders';
import { DEMO_CODE, demoInviter, demoState } from '../src/lib/sample';
import { crewWords } from '../src/lib/share';
import { committed, inviterOf } from '../src/lib/select';
import { restore } from '../src/lib/restore';
import { readAge } from '../src/lib/terms';
import { TYPES, type State } from '../src/lib/types';

const NOW = new Date(2026, 11, 30, 9), me: State = { ...demoState(), onboarded: true, name: 'Alex' };

test('the free week runs for exactly seven days, and only on the yearly offer', () => {
  assert.equal(plusOf({ plus: null }), null);
  for (const bad of ['', 'year', 'week|2026-12-30', 'year|soon']) assert.equal(plusOf({ plus: bad }), null, bad);
  assert.deepEqual(plusOf({ plus: 'year|2026-12-30' }, NOW), { offer: 'year', since: '2026-12-30', trial: '2027-01-06' });
  assert.equal(plusOf({ plus: 'year|2026-12-30' }, new Date(2027, 0, 5, 23))?.trial, '2027-01-06'); assert.equal(plusOf({ plus: 'year|2026-12-30' }, new Date(2027, 0, 6, 0, 1))?.trial, null);
  assert.equal(plusOf({ plus: 'month|2026-12-30' }, NOW)?.trial, null);
});

test('the price, the renewal and how to cancel are all next to the button', () => {
  for (const k of ['year', 'month'] as const) for (const part of [OFFERS[k].price, OFFERS[k].per, /renews by itself/, /cancel/i, /Apple account settings/]) assert.match(fineprint(k), typeof part === 'string' ? new RegExp(part.replace('$', '\\$')) : part);
  assert.match(fineprint('year'), new RegExp(`Free for ${TRIAL} days, then`)); assert.doesNotMatch(fineprint('month'), /free/i);
  // "Save 47%" and "about $4.17 a month" have to be true
  const [year, month] = [OFFERS.year.price, OFFERS.month.price].map((p) => Number(p.slice(1)));
  assert.equal(Math.floor((1 - year / (month * 12)) * 100), 47); assert.match(OFFERS.year.note, new RegExp((year / 12).toFixed(2)));
  assert.equal(new Set(PERKS.map((p) => p.key)).size, 4);
});

test('people are told two days before they are charged, even without training reminders', () => {
  const s: State = { ...me, remind: null, plus: 'year|2026-12-30', plusRemind: true };
  const [first, ...rest] = remindersFor(s, NOW);
  assert.equal(rest.length, 0); assert.equal(iso(first.at), '2027-01-04'); assert.ok(first.body.includes(OFFERS.year.price)); assert.match(first.body, /cancel/);
  assert.deepEqual(remindersFor({ ...s, plusRemind: false }, NOW), []); assert.deepEqual(remindersFor({ ...s, plus: null }, NOW), []); assert.deepEqual(remindersFor(s, new Date(2027, 0, 5)), []);
});

test('a first race is close, public and leaves time to train', () => {
  for (const [kind, name] of [...DREAMS, ['all', 'Not sure'] as const]) {
    const list = firstRaces(me, 'Denver', kind, NOW);
    assert.ok(list.length > 1 && list.every((x) => kind === 'all' || x.race.type === kind), name);
    for (const { race } of list) assert.ok(!race.private && +new Date(race.start) - +NOW > 27 * 864e5, race.id);
  }
  assert.equal(firstRaces(me, 'Denver', 'half', NOW)[0].race.id, 'ha-den', 'the one in town');
  assert.deepEqual(firstRaces(me, 'Nowhere', 'half', NOW).map((x) => x.km), [null, null, null, null], 'an unknown city still gets races');
  const at = (id: string) => planFit(RACES.find((r) => r.id === id)!, 0, NOW);
  assert.equal(at('ha-den'), 'Time for the full 12-week plan'); assert.match(at('hx-phx'), /^Join the 12-week plan at week \d$/);
});

test('asking the crew along says what, when, where and how', () => {
  const race = RACES.find((r) => r.id === 'ha-den')!, text = crewWords(race, 'ABC234');
  for (const part of [race.name, 'May 16, 2027', race.city, 'ABC234']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(crewWords(race, ''), /code/);
});

test('every kind of race is a dream, and the example is a real event with a plain name', () => {
  assert.deepEqual(DREAMS.map((d) => d[0]).sort(), Object.keys(TYPES).sort());
  for (const [kind, label, like] of DREAMS) {
    assert.equal(like?.type, kind, label); assert.equal(label, TYPES[kind].name); assert.doesNotMatch(`${label} ${like.name}`, BRANDS);
  }
  assert.equal(DREAMS[0][2].name, 'Lake Placid Full Triathlon');
});

test('an age is a whole number that someone could be', () => {
  assert.deepEqual(['18', ' 27 ', '99', '17', '7'].map(readAge), [18, 27, 99, 17, 7]);
  for (const bad of ['', '0', '-20', '18.5', '2o', '121', '999', 'ten']) assert.equal(readAge(bad), null, bad);
});

test('who invited me shows on that race, until I block them, and survives a damaged phone', () => {
  const from = demoInviter(me, ' maya-24 ')!; assert.equal(from.name, 'Maya R.'); assert.equal(demoInviter(me, 'NOPE'), null); assert.equal(DEMO_CODE.length, 6);
  const race = from.races[0], s: State = { ...me, invitedBy: { [race]: { id: from.id, name: from.name } } };
  assert.ok(committed(s, race).some((m) => m.person.id === from.id), 'she is on it herself');
  assert.equal(inviterOf(s, race)?.name, 'Maya R.'); assert.equal(inviterOf(s, 'ma-ber'), undefined);
  assert.equal(inviterOf({ ...s, blocked: [{ id: from.id, name: from.name }] }, race), undefined);
  assert.deepEqual(restore(JSON.stringify(s), me)?.invitedBy, s.invitedBy);
  assert.deepEqual(restore(JSON.stringify({ ...s, invitedBy: { [race]: null, x: { id: 4 }, y: 'Maya' } }), me)?.invitedBy, {});
});
