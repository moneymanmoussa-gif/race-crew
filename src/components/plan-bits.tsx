import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { comeback, comebackWords, stillOpen, tooFar, tooFarWords } from '@/lib/comeback';
import { COMING_BACK, SOURCES, type SourceKey } from '@/lib/library';
import { stepPace } from '@/lib/pace';
import { planWeek, readyFor, type Session } from '@/lib/plan';
import { findRace } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import { LEVELS, type Race, type RaceType } from '@/lib/types';
import { Icon, s, T, tap, useColors } from './ui';

/** Training plans other people have published */
export const openPlans = (type?: RaceType) => router.push({ pathname: '/plans', params: type ? { type } : {} });

/** Opens a page on someone else's site. */
export function LinkRow({ title, sub, url, first }: { title: string; sub?: string; url: string; first?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="link" onPress={() => { tap(); Linking.openURL(url).catch(() => {}); }}
      style={({ pressed }) => [s.row, { borderTopColor: c.rule, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }, pressed && { opacity: 0.6 }]}>
      <View style={s.flex}>
        <T kind="bold">{title}</T>
        {!!sub && <T kind="small">{sub}</T>}
      </View>
      <Icon ios="arrow.up.right" web="open_in_new" size={16} color={c.dim} />
    </Pressable>
  );
}

/** Where the advice comes from */
export function Sources({ title, note, keys }: { title: string; note?: string; keys: SourceKey[] }) {
  return (
    <View>
      <T kind="sub">{title}</T>
      {!!note && <T kind="small">{note}</T>}
      {keys.map((key, i) => <LinkRow key={key} first={!i} title={SOURCES[key].label} url={SOURCES[key].url} />)}
    </View>
  );
}

/** What the plan expects of someone who starts it now. Gone once they have ticked off a session. */
export function ReadyCard({ race }: { race: Race }) {
  const { state } = useStore();
  const c = useColors();
  const { level } = state.mine[race.id], week = planWeek(race, level);
  if (week.left === 1 || Object.entries(state.done).some(([key, done]) => key.startsWith(`${race.id}|`) && done.length)) return null;
  const late = week.number > 1, easier = level ? `Switch to ${LEVELS[level - 1]}, or build` : 'Build';
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 6 }]}>
      <T kind="bold">{late ? `Starting at week ${week.number}` : 'Before week 1'}</T>
      <T>You should {late ? 'already ' : ''}be able to {readyFor(race.type, level, state.units, week.number)}. Not there yet? {late ? `${level ? `Switch to ${LEVELS[level - 1]}, or keep` : 'Keep'} your long sessions near what you’ve done lately. You can also pick a later race.` : `${easier} up to it slowly first.`}</T>
    </View>
  );
}

/** How to pick the plan up again after time away, or after missing the long runs. */
export function ComebackCard({ race }: { race: Race }) {
  const { state } = useStore();
  const c = useColors();
  const { level, aim } = state.mine[race.id];
  const back = comeback(state, race), far = tooFar(state, race, (id) => findRace(state, id));
  if (!back && !far) return null;
  const lines = back ? comebackWords(back, { left: planWeek(race, level).left, sessions: stillOpen(state, race) }, !!aim)
    : [tooFarWords(far!)];
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 6 }]}>
      <T kind="sub">{back ? 'Welcome back' : 'Take the long run easy'}</T>
      {lines.map((line) => <T key={line}>{inUnits(line, state.units)}</T>)}
      {!!back && <T kind="small">Were you ill or hurt? Check with a doctor before you start again.</T>}
      <Sources title="Read more" keys={back ? COMING_BACK : ['jump']} />
    </View>
  );
}

/** Every part of a session in order, with how fast to go when we know. */
export function StepList({ race, session }: { race: Race; session: Session }) {
  const { state } = useStore();
  const c = useColors();
  const mine = state.mine[race.id];
  return (
    <View style={{ gap: 4 }}>
      <T kind="sub">Step by step</T>
      <View style={{ gap: 14 }}>
        {session.steps.map((step, i) => {
          const pace = mine?.stage ? stepPace(race, session.title, session.detail, step.effort, mine.aim ?? null, state.medals, state.units) : '';
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 4, borderRadius: 2, backgroundColor: /^(Main set|Run|Ride)$/.test(step.name) ? c.red : c.rule }} />
              <View style={s.flex}>
                <T kind="bold">{step.name}</T>
                <T>{inUnits(step.text, state.units)}</T>
                {!!pace && <T kind="small" color={c.blue} style={{ fontWeight: '600' }}>{pace}</T>}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
