import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { LogForm } from '@/components/log-form';
import { Close } from '@/components/race-bits';
import { s, Screen, success, T } from '@/components/ui';
import { format, parse } from '@/lib/dates';
import { dateOf } from '@/lib/days';
import { planWeek } from '@/lib/plan';
import { findRace } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import { isEmpty, kindOf } from '@/lib/workout';

/** Say how a session went, once it is ticked off. */
export default function WorkoutForm() {
  const { race: id, week, i: n } = useLocalSearchParams<{ race: string; week: string; i: string }>();
  const { state, logWorkout } = useStore();
  const race = findRace(state, id), i = Number(n);
  const session = race && state.mine[race.id] ? planWeek(race, state.mine[race.id].level, parse(week)).sessions[i] : undefined;
  const kind = kindOf(session?.title ?? '');
  const [old] = useState(() => state.logs[`${id}|${week}|${i}`]);
  if (!race || !session || kind === 'race' || !(state.done[`${id}|${week}`] ?? []).includes(i))
    return <Screen sheet><View style={s.between}><T kind="title">Your workout</T><Close /></View><T>Tick this session off first, then say how it went.</T></Screen>;

  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">How did it go?</T>
          <T>{session.title} · {format(parse(dateOf(state, race, week, session)), { weekday: 'long', month: 'short', day: 'numeric' })}</T>
          <T kind="small">The plan: {inUnits(session.detail, state.units)}</T>
        </View>
        <Close />
      </View>
      <LogForm
        kind={kind} old={old} foot="Fill in as much as you like. Your friends see this. Your race crew only sees that you did the session."
        onSave={async (work) => {
          if (!(await logWorkout(race.id, week, i, kind, work))) return;
          if (!isEmpty(work)) success();
          router.back();
        }}
      />
    </Screen>
  );
}
