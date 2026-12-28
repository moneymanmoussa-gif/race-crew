import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { NoRace } from '@/components/no-race';
import { Avatar, Button, Check, Chips, FIXED, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { isPast, toGo } from '@/lib/dates';
import { planWeek } from '@/lib/plan';
import { LIVE } from '@/lib/backend';
import { alsoDid, doneThisWeek, firstName, myCommitted } from '@/lib/select';
import { listNames } from '@/lib/social';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/types';

export default function TrainScreen() {
  const { state, setLevel, toggleSession, refresh } = useStore();
  // Show what friends have checked off since the last look.
  useFocusEffect(useCallback(() => { if (LIVE) refresh(); }, [refresh]));
  const { race: asked } = useLocalSearchParams<{ race?: string }>();
  const c = useColors();
  const [pick, setPick] = useState('');
  useEffect(() => {
    if (!asked) return;
    setPick(asked);
    router.setParams({ race: '' });
  }, [asked]);
  const mine = myCommitted(state);
  const race = mine.find((r) => r.id === pick) ?? mine.find((r) => !isPast(r)) ?? mine[0];
  if (!race) return <NoRace title="Train" />;
  const chooser = mine.length > 1 && <Chips items={mine.map((r) => [r.id, r.label] as const)} value={race.id} onChange={setPick} />;
  if (isPast(race))
    return (
      <Screen>
        <T kind="title">Train</T>
        {chooser}
        <T>{race.name} is done. Mark it Finished, then pick the next one.</T>
        <Button title="Open the race" onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })} />
      </Screen>
    );

  const level = state.mine[race.id].level;
  const week = planWeek(race, level);
  const done = doneThisWeek(state, race);
  return (
    <Screen
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>{week.waiting ? 'Getting ready' : week.left === 1 ? 'Race week' : `Week ${week.number} of ${week.length}`}</T>
            <T color={FIXED.onBlue}>{race.name} · {toGo(race)}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={week.waiting ? 'Plan not started' : `Week ${week.number} of ${week.length}`}>
            {Array.from({ length: week.length }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 26, borderRadius: 3, backgroundColor: week.waiting || i >= week.number ? '#ffffff44' : i === week.number - 1 ? '#ff6a4a' : FIXED.white }} />
            ))}
          </View>
          <T color={FIXED.white}>{week.note}</T>
        </>
      }>
      {chooser}
      <Chips items={[['0', LEVELS[0]], ['1', LEVELS[1]]] as const} value={level ? '1' : '0'} onChange={(v) => { setLevel(race.id, v === '1' ? 1 : 0); }} />
      <View>
        <View style={s.between}>
          <T kind="heading">This week</T>
          <T kind="bold" color={done.length === week.sessions.length ? c.red : c.dim}>{done.length} of {week.sessions.length} done</T>
        </View>
        {week.sessions.map((x, i) => {
          const on = done.includes(i);
          const others = alsoDid(state, race, x);
          return (
            <Row
              key={x.day + x.title} first={!i} title={x.title} left={<Check on={on} />} checked={on}
              sub={x.detail + (others.length ? `\n${listNames(others.map(firstName))} did this` : '')}
              right={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T kind="small">{x.day}</T>
                  {!!others.length && <View style={{ flexDirection: 'row' }}>{others.slice(0, 3).map((p, n) => <View key={p.id} style={{ marginLeft: n ? -8 : 0 }}><Avatar person={p} size={26} /></View>)}</View>}
                </View>
              }
              onPress={() => { toggleSession(race.id, i); if (!on) success(); }}
            />
          );
        })}
      </View>
      <Button title="Send this plan to friends" onPress={() => router.push({ pathname: '/send-plan', params: { race: race.id } })} />
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
