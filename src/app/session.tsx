import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Avatar, Button, Row, s, Screen, success, T } from '@/components/ui';
import { format, isPast, monday, parse } from '@/lib/dates';
import { GUIDES } from '@/lib/guide';
import { planWeek, sessionDate } from '@/lib/plan';
import { alsoDid, doneThisWeek, findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Level } from '@/lib/types';

/** What a session is for and how to do it. */
export default function SessionScreen() {
  const { race: id, level: l, week, i: n } = useLocalSearchParams<{ race: string; level: string; week: string; i: string }>();
  const { state, toggleSession } = useStore();
  const race = findRace(state, id);
  const level = (Number(l) ? 1 : 0) as Level, i = Number(n);
  const session = race && planWeek(race, level, parse(week)).sessions[i];
  if (!race || !session) return <Screen sheet><View style={s.between}><T kind="title">Session</T><Close /></View><T>This session is no longer in the plan.</T></Screen>;
  const guide = GUIDES[session.title];
  const mine = state.mine[race.id];
  // Only this week of my own plan can be ticked off.
  const open = !!mine?.stage && mine.level === level && week === monday() && !isPast(race);
  const on = open && doneThisWeek(state, race).includes(i);
  const others = week === monday() ? alsoDid(state, race, session) : [];
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{session.title}</T>
          <T>{format(parse(sessionDate(race, week, session)), { weekday: 'long', month: 'long', day: 'numeric' })} · {race.name}</T>
        </View>
        <Close />
      </View>
      <T kind="heading">{session.detail}</T>
      {open && <Button quiet={on} title={on ? 'Done. Tap to undo' : 'I did it'} onPress={() => { toggleSession(race.id, i); if (!on) success(); }} />}
      {guide && (
        <>
          <View style={{ gap: 4 }}>
            <T kind="sub">What it’s for</T>
            <T>{guide.why}</T>
          </View>
          <View style={{ gap: 4 }}>
            <T kind="sub">How hard</T>
            <T>{guide.effort}</T>
          </View>
          <View style={{ gap: 8 }}>
            <T kind="sub">How to do it</T>
            {guide.steps.map((step, k) => (
              <View key={step} style={{ flexDirection: 'row', gap: 10 }}>
                <T kind="sub" style={{ width: 16 }}>{k + 1}</T>
                <T style={s.flex}>{step}</T>
              </View>
            ))}
          </View>
        </>
      )}
      {!!others.length && (
        <View>
          <T kind="sub">Did this one this week</T>
          {others.slice(0, 10).map((p, k) => <Row key={p.id} first={!k} title={p.name} left={<Avatar person={p} />} />)}
        </View>
      )}
      <T kind="small">Example session, not written by a coach. Stop if something hurts.</T>
    </Screen>
  );
}
