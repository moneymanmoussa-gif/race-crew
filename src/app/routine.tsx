import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { MoveList } from '@/components/moves';
import { LinkRow } from '@/components/plan-bits';
import { Close } from '@/components/race-bits';
import { openFollow } from '@/components/training';
import { Button, s, Screen, T } from '@/components/ui';
import { reps } from '@/lib/follow';
import { findRoutine } from '@/lib/routines';

/** A warm-up, some stretches or extra strength, with where it comes from. */
export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routine = findRoutine(id);
  if (!routine) return <Screen sheet><View style={s.between}><T kind="title">Routine</T><Close /></View><T>We could not find that one.</T></Screen>;
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{routine.title}</T>
          <T>About {routine.mins} minutes. {routine.when}.</T>
        </View>
        <Close />
      </View>
      <T>{routine.why}</T>
      <Button title="Follow along" onPress={() => openFollow({ routine: routine.id })} />
      <MoveList title="The moves" note="Tap one to see how to do it." moves={routine.moves.map((m) => ({ ...m, amount: reps(m.amount) }))} />
      <View style={{ gap: 6 }}>
        <T kind="sub">Good to know</T>
        {routine.tips.map((tip) => <T key={tip}>{tip}</T>)}
      </View>
      <View>
        <T kind="sub">Where this comes from</T>
        {routine.links.map((x, i) => <LinkRow key={x.url} first={!i} title={x.label} url={x.url} />)}
      </View>
      <T kind="small">Not written by a coach. Stop if something hurts.</T>
    </Screen>
  );
}
