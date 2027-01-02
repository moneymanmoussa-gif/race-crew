/// <reference types="node" />
import './clock';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calledMe, calloutKey, calloutOf, calloutRaces, calloutWords, fateOf, HOURS, hoursLeft, iCalled, leftWords, stampedWords, toCallOut } from '../src/lib/callout';
import { RACES } from '../src/lib/races';
import { restore } from '../src/lib/restore';
import { demoAnswer, demoState } from '../src/lib/sample';
import { ME } from '../src/lib/select';
import type { Callout, State } from '../src/lib/types';

const NOW = new Date(2026, 11, 31, 12), ago = (h: number) => new Date(+NOW - h * 36e5).toISOString();
const phx = RACES.find((r) => r.id === 'hx-phx')!;
const me: State = { ...demoState(), onboarded: true, name: 'Alex', mine: { 'hx-phx': { stage: 1, level: 0, goal: null, bib: '' } }, callouts: [] };
const out = (o: Partial<Callout> = {}): Callout => ({ from: ME, to: 'nina', race: 'hx-phx', at: ago(3), answer: 0, ...o });

test('someone who is called out has 48 hours', () => {
  assert.deepEqual([hoursLeft({ at: ago(0) }, NOW), hoursLeft({ at: ago(3) }, NOW), hoursLeft({ at: ago(47.5) }, NOW), hoursLeft({ at: ago(48) }, NOW), hoursLeft({ at: ago(90) }, NOW)], [48, 45, 1, 0, 0]);
  assert.equal(hoursLeft({ at: ago(-2) }, NOW), HOURS, 'a phone whose clock is behind');
  assert.deepEqual([leftWords(31), leftWords(1), leftWords(0)], ['31 hours left', 'Less than an hour left', 'Time’s up']);
});

test('joining the race is a yes, however they got there', () => {
  assert.deepEqual([fateOf(me, out(), NOW), fateOf(me, out({ at: ago(50) }), NOW), fateOf(me, out({ answer: 2 }), NOW), fateOf(me, out({ answer: 1 }), NOW)], ['waiting', 'late', 'dodged', 'in']);
  assert.equal(fateOf(me, out({ to: 'maya' }), NOW), 'in', 'Maya is on it already'); assert.equal(fateOf(me, out({ to: 'maya', answer: 2 }), NOW), 'in', 'and changed her mind after a dodge');
  const asked = out({ from: 'theo', to: ME, race: 'ma-aus' }), s = { ...me, callouts: [asked] };
  assert.deepEqual(calledMe(s, NOW).map((x) => [x.by, x.name, x.fate]), [['Theo', 'Alex', 'waiting']]);
  assert.equal(calledMe({ ...s, mine: { ...s.mine, 'ma-aus': { stage: 1, level: 0, goal: null, bib: '' } } }, NOW).length, 0);
  assert.equal(calledMe({ ...s, mine: { ...s.mine, 'ma-aus': { stage: 0, level: 0, goal: null, bib: '' } } }, NOW).length, 1, 'being interested is not a yes');
  assert.equal(calledMe({ ...s, callouts: [{ ...asked, at: ago(49) }] }, NOW).length, 0); assert.equal(calledMe(s, new Date(2027, 5, 1)).length, 0, 'gone once the race is over');
});

test('people without the app only have a name, and I say how it went', () => {
  const sam = out({ to: '', name: 'Sam' }), s = { ...me, callouts: [out({ at: ago(9) }), sam] };
  assert.deepEqual(iCalled(s, NOW).map((x) => [x.name, x.by, x.fate]), [['Sam', 'Alex', 'waiting'], ['Nina', 'Alex', 'waiting']]);
  assert.notEqual(calloutKey(sam), calloutKey(out())); assert.equal(calloutOf(s, out({ to: 'gone' }), NOW), null); assert.equal(calloutOf(s, out({ race: 'hx-xxx' }), NOW), null);
});

test('only friends who are not on the race yet can be picked, and private races only by whoever added them', () => {
  const list = Object.fromEntries(toCallOut({ ...me, callouts: [out({ to: 'ben', answer: 2 })], people: me.people.map((p) => (p.id === 'nina' ? { ...p, nudges: false } : p)) }, phx, NOW).map((f) => [f.person.id, f.note]));
  assert.deepEqual(list, { maya: 'In already', theo: 'In already', sofia: 'In already', nina: 'Not now', ben: 'Dodged it' });
  assert.equal(toCallOut({ ...me, callouts: [out({ to: 'ben', at: ago(24 * 8), answer: 2 })] }, phx, NOW).find((f) => f.person.id === 'ben')!.off, false, 'again after a week');
  const race = { ...phx, id: 'added-1', private: true }, mine = { 'added-1': { stage: 1 as const, level: 0 as const, goal: null, bib: '' } };
  assert.deepEqual([calloutRaces({ ...me, mine, added: [race] }, NOW).length, calloutRaces({ ...me, mine, added: [{ ...race, mine: true }] }, NOW).length], [0, 1]);
});

test('the message says who, what, when and how', () => {
  const text = calloutWords('Sam', phx, 'ABC234'); for (const part of ['Sam', phx.name, phx.city, '2027', '48 hours', 'ABC234']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(calloutWords('Sam', phx, ''), /code/);
  for (const fate of ['in', 'dodged', 'late'] as const) assert.match(stampedWords({ name: 'Sam', race: phx, fate }), /Sam/);
});

test('friends in the demo answer, and what is saved comes back', () => {
  const yes = out({ to: 'maya', race: 'ma-aus' }), no = out({ to: 'ben' }), s = { ...me, callouts: [yes, no] };
  const after = demoAnswer(demoAnswer(s, yes), no); assert.deepEqual(after.callouts.map((c) => c.answer), [1, 2]);
  assert.ok(after.people.find((p) => p.id === 'maya')!.races.some((r) => r.race === 'ma-aus' && r.stage === 1)); assert.equal(demoAnswer(me, yes), me, 'nothing left to answer');
  const back = restore(JSON.stringify({ ...me, callouts: [yes, { from: ME }, 'x', { ...no, answer: 7 }] }), me)!; assert.deepEqual(back.callouts, [yes]);
});
