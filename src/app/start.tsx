import { router } from 'expo-router';
import { View } from 'react-native';

import { openGoalTime } from '@/components/goal-bits';
import { Close } from '@/components/race-bits';
import { Button, Check, Row, s, Screen, T } from '@/components/ui';
import { useFace } from '@/lib/faces';
import { ME, nextRace } from '@/lib/select';
import { startSteps, type Step } from '@/lib/start';
import { useStore } from '@/lib/store';

/** The first things to do, ticked off as you go. */
export default function Start() {
  const { state, hideStart } = useStore();
  const steps = startSteps(state, undefined, !!useFace(ME)), left = steps.filter((x) => !x.done).length;
  const race = nextRace(state);
  const go = (key: Step['key']) => {
    if (key === 'friend') router.push('/add-friend');
    else if (key === 'picture') router.push('/picture');
    else if (key === 'workout' && race) router.dismissTo('/train');
    else if (key === 'goal' && race) openGoalTime(race.id);
    // Without a race there is no plan and no goal yet, so start there.
    else router.dismissTo({ pathname: '/races', params: { near: '1' } });
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{left ? 'Getting started' : 'You’re all set'}</T>
        <Close />
      </View>
      <T>{left ? 'A few quick things, and your crew is ready to go.' : 'That’s everything. Have fun out there.'}</T>
      <View>
        {steps.map((x, i) => (
          <Row key={x.key} first={!i} title={x.title} sub={!race && !x.done && (x.key === 'goal' || x.key === 'workout') ? 'Pick a race first' : x.sub} left={<Check on={x.done} />} onPress={x.done ? undefined : () => go(x.key)} />
        ))}
      </View>
      {left > 0 && <Button quiet title="Hide this list" onPress={() => { hideStart(); router.back(); }} />}
    </Screen>
  );
}
