import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { endOf, invites, isOver, MEASURES, myChallenges, scoreText, standings, status, winsLine } from '@/lib/challenge';
import { format, iso, parse } from '@/lib/dates';
import { findPerson, firstName, listNames, ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Challenge, Person, State } from '@/lib/types';
import { Avatar, Bib, Button, FIXED, Icon, Row, s, success, T, tap, useColors } from './ui';

export const openChallenge = (id: string) => router.push({ pathname: '/challenge', params: { id } });
export const newChallenge = (from?: { measure?: string; weeks?: string; to?: string }) => router.push({ pathname: '/new-challenge', params: from ?? {} });

const long = (day: string) => format(parse(day), { weekday: 'short', month: 'short', day: 'numeric' });
/** "Mon, Dec 28 to Sun, Jan 10" */
export const dates = (c: Challenge) => {
  const last = parse(endOf(c));
  last.setDate(last.getDate() - 1);
  return `${long(c.starts)} to ${long(iso(last))}`;
};
const lengthOf = (c: Challenge) => (c.weeks === 1 ? '1 week' : `${c.weeks} weeks`);

/** Who is where. `top` keeps it to the first few, and always includes me. */
export function Board({ challenge: c, top = Infinity }: { challenge: Challenge; top?: number }) {
  const { state } = useStore();
  const col = useColors();
  const all = standings(state, c);
  const best = Math.max(1, ...all.map((p) => p.score));
  const shown = all.filter((p, i) => i < top || p.id === ME);
  return (
    <View>
      {shown.map((p, i) => (
        <View key={p.id} accessible accessibilityLabel={`${p.id === ME ? 'You' : p.name}, place ${p.place}, ${scoreText(c.measure, p.score, state.units)}`} style={[s.row, { borderTopColor: col.rule, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
          <T kind="sub" style={{ width: 20, textAlign: 'center' }}>{p.score ? p.place : '–'}</T>
          <Avatar person={findPerson(state, p.id) ?? p} />
          <View style={s.flex}>
            <View style={s.between}>
              <T kind="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{p.id === ME ? 'You' : p.name}</T>
              {p.won && <Icon ios="trophy.fill" web="emoji_events" size={18} color="#d99a00" />}
              <T kind="small" style={{ marginLeft: 'auto' }}>{scoreText(c.measure, p.score, state.units)}</T>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: col.rule, marginTop: 5, overflow: 'hidden' }}>
              <View style={{ height: 8, width: `${(p.score / best) * 100}%`, backgroundColor: p.id === ME ? FIXED.red : col.blue }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** "Waiting for Ben and Nina". People I don't know are only counted. */
export function waitingFor(s: State, c: Challenge) {
  const names = c.asked.flatMap((id) => findPerson(s, id) ?? []).map(firstName).sort();
  const others = c.asked.length - names.length;
  return c.asked.length && !isOver(c) ? `Waiting for ${listNames([...names, ...(others ? [`${others} ${names.length ? 'more' : others === 1 ? 'person' : 'people'}`] : [])])}` : '';
}

export function ChallengeCard({ challenge: c }: { challenge: Challenge }) {
  const { state } = useStore();
  const col = useColors();
  const asked = waitingFor(state, c);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Open challenge: ${MEASURES[c.measure].name(state.units)}, ${status(c)}`} onPress={() => { tap(); openChallenge(c.id); }}
      style={({ pressed }) => [s.card, { borderWidth: 1.5, borderColor: col.rule, gap: 4 }, pressed && { opacity: 0.6 }]}>
      <View style={s.between}>
        <T kind="sub" style={s.flex}>{MEASURES[c.measure].name(state.units)}</T>
        <T kind="bold" color={isOver(c) ? col.ink : col.red}>{status(c)}</T>
      </View>
      <Board challenge={c} top={3} />
      {!!asked && <T kind="small">{asked}</T>}
    </Pressable>
  );
}

/** A friend asks me into a challenge, shown as a race bib. */
export function InviteCard({ challenge: c }: { challenge: Challenge }) {
  const { state, answerChallenge } = useStore();
  const col = useColors();
  const from = findPerson(state, c.from ?? undefined);
  if (!from) return null;
  const others = c.board.filter((b) => b.id !== c.from).map((b) => b.name.split(' ')[0]);
  const more = c.size - c.board.length;
  return (
    <View style={[s.card, { backgroundColor: col.soft, gap: 14 }]}>
      <View>
        <T kind="bold">{firstName(from)} challenged you</T>
        {(others.length > 0 || more > 0) && <T>{others.length ? `${listNames(others)}${more > 0 ? ` and ${more} more` : ''}` : `${more} more ${more === 1 ? 'person' : 'people'}`} {others.length + more === 1 ? 'is' : 'are'} in too.</T>}
      </View>
      <Bib race={lengthOf(c)} name={MEASURES[c.measure].name(state.units)} size={40} foot={dates(c)} />
      <View style={s.pair}>
        <Button style={s.flex} title="Join" onPress={() => { answerChallenge(c.id, true); success(); }} />
        <Button style={[s.flex, { backgroundColor: col.bg }]} quiet title="Not now" onPress={() => { answerChallenge(c.id, false); }} />
      </View>
      <T kind="small">Everyone in it sees your name and your total, even if you’re not friends.</T>
    </View>
  );
}

export const Invites = () => {
  const { state } = useStore();
  return <>{invites(state).map((c) => <InviteCard key={c.id} challenge={c} />)}</>;
};

export function Challenges() {
  const { state } = useStore();
  const list = myChallenges(state);
  return (
    <View style={{ gap: 12 }}>
      <T kind="heading">Challenges</T>
      {!list.length && <T>Pick a few friends and see who trains the most this week.</T>}
      {list.map((c) => <ChallengeCard key={c.id} challenge={c} />)}
      <Button quiet={!!list.length} title="Start a challenge" onPress={() => newChallenge()} />
    </View>
  );
}

/** Challenge wins on a profile. */
export function Wins({ person }: { person: Person }) {
  if (!person.wins) return null;
  return <Row first title={winsLine(person.wins)} left={<View style={{ width: 38, alignItems: 'center' }}><Icon ios="trophy.fill" web="emoji_events" size={26} color="#d99a00" /></View>} />;
}
