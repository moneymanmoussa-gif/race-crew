import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Button, Chip, Field, s, Screen, success, T } from '@/components/ui';
import { findPerson, findRace, firstName, raceWhen } from '@/lib/select';
import { useStore } from '@/lib/store';

const LINES = ['Good luck!', 'You’ve got this', 'Trust your training', 'Enjoy every minute', 'See you at the finish'];

export default function GoodLuck() {
  const { to, race: id } = useLocalSearchParams<{ to: string; race: string }>();
  const { state, wishLuck } = useStore();
  const [text, setText] = useState(() => state.wished.find((w) => w.to === to && w.race === id)?.text ?? '');
  const [busy, setBusy] = useState(false);
  const person = findPerson(state, to), race = findRace(state, id);
  if (!person || !race) return <Screen sheet><View style={s.between}><T kind="title">Good luck</T><Close /></View><T>We could not find that race.</T></Screen>;
  const send = async () => {
    setBusy(true);
    const ok = await wishLuck(person.id, race.id, text.trim());
    setBusy(false);
    if (!ok) return;
    success();
    router.back();
  };
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Wish {firstName(person)} luck</T>
          <T>{race.name}, {raceWhen(race)}</T>
        </View>
        <Close />
      </View>
      <View style={s.wrap}>{LINES.map((line) => <Chip key={line} label={line} on={text === line} onPress={() => setText(line)} />)}</View>
      <Field label="Or write your own" value={text} onChangeText={setText} maxLength={140} returnKeyType="done" placeholder="Save me some snacks" />
      <Button title="Send" disabled={busy || !text.trim()} onPress={() => { send(); }} />
      <T kind="small">Only {firstName(person)} sees this. It waits on their race week page.</T>
    </Screen>
  );
}
