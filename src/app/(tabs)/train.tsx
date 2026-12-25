import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Check, Chips, FIXED, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { isPast, toGo } from '@/lib/dates';
import { planWeek } from '@/lib/plan';
import { doneThisWeek, myCommitted } from '@/lib/select';
import { useStore } from '@/lib/store';
import { NoRace } from './crew';

export default function TrainScreen() {
  const { state, saveProfile, toggleSession } = useStore();
  const c = useColors();
  const [pick, setPick] = useState('');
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

  const week = planWeek(race, state.level);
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
      <Chips items={[['0', 'Beginner'], ['1', 'Intermediate']] as const} value={state.level ? '1' : '0'} onChange={(v) => { saveProfile({ level: v === '1' ? 1 : 0 }); }} />
      <View>
        <View style={s.between}>
          <T kind="heading">This week</T>
          <T kind="bold" color={done.length === week.sessions.length ? c.red : c.dim}>{done.length} of {week.sessions.length} done</T>
        </View>
        {week.sessions.map((x, i) => {
          const on = done.includes(i);
          return (
            <Row
              key={x.day + x.title} first={!i} title={x.title} sub={x.detail} left={<Check on={on} />} right={<T kind="small">{x.day}</T>} checked={on}
              onPress={() => { toggleSession(race.id, i); if (!on) success(); }}
            />
          );
        })}
      </View>
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
