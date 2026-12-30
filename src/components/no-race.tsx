import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { firstRaces } from '@/lib/first-race';
import { useStore } from '@/lib/store';
import { RaceRow } from './race-bits';
import { Button, FIXED, Screen, T } from './ui';
import { WeekStrip } from './week-strip';

/** What a week could look like, for someone who has not picked a race yet */
const SAMPLE = [{ kind: 'gym', done: true }, null, { kind: 'run', done: true }, null, { kind: 'gym', done: false }, null, { kind: 'run', done: false }] as const;

/** `week` shows what a plan looks like. */
export function NoRace({ title, top, week, children }: { title: string; top?: ReactNode; week?: boolean; children?: ReactNode }) {
  const { state } = useStore();
  return (
    <Screen
      header={
        <View style={{ gap: 6 }}>
          <T kind="title" color={FIXED.white}>{title}</T>
          <T kind="hero" color={FIXED.white} style={{ paddingTop: 10 }}>{week ? 'Your plan starts with a race.' : 'Your crew starts with a race.'}</T>
          <T color={FIXED.onBlue}>{week ? 'Pick one and you get a week-by-week plan that ends on race day.' : 'Pick one and meet everyone else who’s doing it.'}</T>
        </View>
      }>
      {top}
      {week && (
        <View style={{ gap: 8 }}>
          <T kind="heading">A week could look like this</T>
          <WeekStrip days={[...SAMPLE]} today={4} />
          <T kind="small">Every plan has three levels, tells you how to do each session, and gets easier before the big day.</T>
        </View>
      )}
      <View>
        <T kind="heading">Good first picks near {state.home}</T>
        {firstRaces(state, state.home).map(({ race }, i) => <RaceRow key={race.id} race={race} first={!i} />)}
      </View>
      <Button title="See every race on the map" onPress={() => router.navigate('/')} />
      {children}
    </Screen>
  );
}
