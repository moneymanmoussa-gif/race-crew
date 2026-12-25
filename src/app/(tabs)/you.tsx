import { Alert, Platform, View } from 'react-native';

import { GearList, RaceRow, SampleNote } from '@/components/race-bits';
import { Bib, Button, CityField, Field, Screen, T } from '@/components/ui';
import { toGo } from '@/lib/dates';
import { gearFor, gearKey, myRaces, nextRace } from '@/lib/select';
import { useStore } from '@/lib/store';

export default function YouScreen() {
  const { state, patch, eraseAll } = useStore();
  const next = nextRace(state);
  const races = myRaces(state);
  const bib = next && state.mine[next.id].bib;
  const name = state.name || 'You';
  const erase = () => {
    if (Platform.OS === 'web') return eraseAll();
    Alert.alert('Erase everything?', 'This removes your races, check-ins and posts from this phone. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: eraseAll },
    ]);
  };
  return (
    <Screen header={<Bib race={next?.name ?? 'No race yet'} name={bib || name} foot={[bib && name, state.home, next && toGo(next)].filter(Boolean).join(' · ')} />}>
      <Field label="Your name" value={state.name} onChangeText={(v) => patch({ name: v })} maxLength={24} autoComplete="given-name" />
      <CityField label="Home city" value={state.home} onChange={(home) => patch({ home })} />
      <View>
        <T kind="heading">My races</T>
        {races.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        {!races.length && <T kind="small">None yet. Tap a bib on the map.</T>}
      </View>
      {next && (
        <View>
          <T kind="heading">Gear for {next.name}</T>
          <T kind="small">{gearFor(state, next).filter((g) => state.gear[gearKey(next.id, g)]).length} of {gearFor(state, next).length} sorted</T>
          <GearList race={next} />
        </View>
      )}
      <Button quiet title="Erase my data" onPress={erase} />
      <SampleNote />
    </Screen>
  );
}
