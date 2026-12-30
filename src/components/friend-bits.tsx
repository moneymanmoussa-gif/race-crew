import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';

import { dateRange, format, parse, timeAgo, toGo } from '@/lib/dates';
import { clock } from '@/lib/medals';
import { planWeek } from '@/lib/plan';
import { findPerson, findRace, firstName, isResting, ME } from '@/lib/select';
import { describe, fivesLine, medalOf } from '@/lib/social';
import { useStore } from '@/lib/store';
import { commentsOn } from '@/lib/together';
import { LEVELS, type Act, type Person, type Race, type SentPlan } from '@/lib/types';
import { RaceMedal } from './race-medal';
import { Avatar, Bib, Button, FIXED, IconButton, Row, s, success, T, tap, useColors } from './ui';

export const openPerson = (id: string) => router.push({ pathname: '/person/[id]', params: { id } });

/** A person with how much of their week goal is done. `hit` when that is not simply done against goal, as with several races. */
export function WeekRow({ person, week: [x, y], hit = y > 0 && x >= y, note, right, first, onPress }: {
  person: Person; week: [number, number]; hit?: boolean; note?: string; right?: ReactNode; first?: boolean; onPress?: () => void;
}) {
  const c = useColors();
  const text = (
    <View style={s.flex}>
      <T kind="bold">{person.name}{person.id === ME ? ' (you)' : ''}</T>
      <T kind="small">{!y ? 'No race yet' : isResting(person) ? 'Taking this week off' : hit ? `${x} this week, goal hit` : `${x} of ${y} this week`}{note ? ` · ${note}` : ''}</T>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.rule, marginTop: 5, overflow: 'hidden' }}>
        <View style={{ height: 8, width: `${Math.min(100, (x / Math.max(1, y)) * 100)}%`, backgroundColor: person.id === ME ? FIXED.red : c.blue }} />
      </View>
    </View>
  );
  const box = [s.row, { borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.rule }];
  if (!onPress) return <View style={box}><Avatar person={person} />{text}{right}</View>;
  return (
    <View style={box}>
      <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.flex, f.press, pressed && { opacity: 0.6 }]}>
        <Avatar person={person} />
        {text}
      </Pressable>
      {right}
    </View>
  );
}

/** Someone who wants to be friends. */
export function AskCard({ ask }: { ask: { id: string; name: string; home: string } }) {
  const { answerFriend } = useStore();
  const c = useColors();
  const name = ask.name.split(' ')[0];
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View style={f.press}>
        <Avatar person={ask} />
        <View style={s.flex}>
          <T kind="bold">{ask.name} wants to be friends</T>
          <T kind="small">From {ask.home}</T>
        </View>
      </View>
      <View style={s.pair}>
        <Button style={s.flex} title={`Add ${name}`} onPress={() => { answerFriend(ask.id, true); success(); }} />
        <Button style={s.flex} quiet title="Not now" onPress={() => { answerFriend(ask.id, false); }} />
      </View>
    </View>
  );
}

/** A friend invites me to a race that is not public. */
export function RaceAskCard({ race, who }: { race: Race; who: Person }) {
  const { setStage, declineRace } = useStore();
  const c = useColors();
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 14 }]}>
      <T kind="bold">{firstName(who)} invited you to a private race</T>
      <Bib race={race.name} name="You’re invited" size={40} foot={`${dateRange(race)} · ${race.city}`} />
      {!!race.note && <T>{race.note}</T>}
      <View style={s.pair}>
        <Button style={s.flex} title="I’m in" onPress={() => { setStage(race.id, 1); success(); }} />
        <Button style={s.flex} quiet title="No thanks" onPress={() => { declineRace(race.id); }} />
      </View>
      <Button quiet title="See the race" onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })} />
    </View>
  );
}

/** Cards side by side when there are a few, so invitations don’t push everyone’s week down the page. */
export function Deck({ cards }: { cards: ReactElement[] }) {
  const { width } = useWindowDimensions();
  const c = useColors();
  // The edge of the next card shows, so you know there is more.
  const wide = Math.min(width, 640) - 60;
  if (cards.length < 2) return cards;
  return (
    <View style={{ gap: 10 }}>
      <View style={s.between}>
        <T kind="heading" style={s.flex}>Waiting for you</T>
        <T kind="bold" color={c.dim}>{cards.length} invitations</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={wide + 10} decelerationRate="fast" style={s.chipBar} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {cards.map((card) => <View key={card.key} style={{ width: wide, borderRadius: 16, backgroundColor: c.soft }}>{card}</View>)}
      </ScrollView>
    </View>
  );
}

/** A training plan from a friend, shown as a race bib. */
export function PlanCard({ plan }: { plan: SentPlan }) {
  const { state } = useStore();
  const c = useColors();
  const race = findRace(state, plan.race);
  const from = findPerson(state, plan.from);
  if (!race || !from) return null;
  const week = planWeek(race, plan.level);
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 14 }]}>
      <T kind="bold">{firstName(from)} sent you a training plan</T>
      <Bib race={race.name} name={`Train with ${firstName(from)}`} size={40} foot={`${LEVELS[plan.level]} plan · ${toGo(race)}`} />
      <View>
        <T kind="bold">{week.length} weeks, {week.sessions.length} sessions a week</T>
        <T>Say yes and you both train for {race.name}.</T>
      </View>
      <Button title="Look at the plan" onPress={() => router.push({ pathname: '/plan', params: { from: plan.from, race: plan.race } })} />
    </View>
  );
}

export const openTalk = (act: Act) => router.push({ pathname: '/talk', params: { who: act.who, item: act.item } });

export function FiveButton({ act, person }: { act: Act; person: Person }) {
  const { highFive } = useStore();
  const on = act.fives.includes(ME);
  return <IconButton ios="hand.raised.fill" web="front_hand" on={on} label={`High five ${firstName(person)}`} onPress={() => { highFive(act.who, act.item); if (!on) success(); }} />;
}

/** The medal someone earned, hanging from its own card. The biggest thing that happens in the feed. */
export function ActMedal({ act }: { act: Act }) {
  const { state } = useStore();
  const c = useColors(), medal = medalOf(state, act);
  if (!medal) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 0, marginTop: 8 }]}>
      <RaceMedal {...medal} size={92} strap={0.26} label="" />
      <View style={s.flex}>
        <T kind="title" maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>{clock(medal.secs) || 'Finished'}</T>
        <T kind="small">{format(parse(medal.date), { month: 'short', day: 'numeric', year: 'numeric' })}</T>
      </View>
    </View>
  );
}

/** Something from the feed. Tapping it opens the comments. */
export function ActRow({ act, first }: { act: Act; first?: boolean }) {
  const { state } = useStore();
  const c = useColors();
  const person = findPerson(state, act.who);
  const text = describe(state, act);
  if (!person || !text) return null;
  const said = commentsOn(state, act), last = said.at(-1), by = last && findPerson(state, last.who);
  return (
    <View style={[s.row, { alignItems: 'flex-start', borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.rule }]}>
      <Pressable accessibilityRole="button" accessibilityHint="Opens the comments" onPress={() => { tap(); openTalk(act); }} style={({ pressed }) => [s.flex, f.press, { alignItems: 'flex-start' }, pressed && { opacity: 0.6 }]}>
        <Avatar person={person} />
        <View style={s.flex}>
          <T kind="bold">{text.title}</T>
          <T kind="small">{[text.note && `“${text.note}”`, medalOf(state, act) ? timeAgo(act.at) : text.sub, fivesLine(state, act)].filter(Boolean).join('\n')}</T>
          <ActMedal act={act} />
          {last && by && <T kind="small" color={c.ink} numberOfLines={2} style={{ marginTop: 4 }}><T kind="bold" style={{ fontSize: 14 }}>{by.id === ME ? 'You' : firstName(by)}</T> {last.text}</T>}
          <T kind="bold" color={c.blue} style={{ fontSize: 14, marginTop: 4 }}>{said.length > 1 ? `See all ${said.length} comments` : said.length ? 'Reply' : 'Comment'}</T>
        </View>
      </Pressable>
      {act.who !== ME && <FiveButton act={act} person={person} />}
    </View>
  );
}

/** Add, answer or show the state of a friendship. */
export function FriendButton({ person, style }: { person: Person; style?: object }) {
  const { state, askFriend, answerFriend } = useStore();
  if (person.id === ME || person.friend) return null;
  if (state.asks.some((a) => a.id === person.id)) return <Button style={style} title="Add back" onPress={() => { answerFriend(person.id, true); success(); }} />;
  const asked = state.asked.includes(person.id);
  return <Button style={style} disabled={asked} title={asked ? 'Asked' : 'Add friend'} onPress={() => { askFriend(person.id); success(); }} />;
}

export const shareCode = (code: string) => {
  Share.share({ message: `Train with me on Race Crew. My friend code is ${code}. Open Friends, tap Add friend and type it in.` }).catch(() => {});
};

const f = StyleSheet.create({ press: { flexDirection: 'row', alignItems: 'center', gap: 12 } });
