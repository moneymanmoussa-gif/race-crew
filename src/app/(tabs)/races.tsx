import { router } from 'expo-router';
import { View } from 'react-native';

import { RaceRow } from '@/components/race-bits';
import { Button, Chips, s, Screen, T } from '@/components/ui';
import { format, parse } from '@/lib/dates';
import { upcoming } from '@/lib/select';
import { useStore } from '@/lib/store';
import { FILTERS, type Race } from '@/lib/types';

export default function RacesScreen() {
  const { state, filter, setFilter } = useStore();
  const months = new Map<string, Race[]>();
  for (const r of upcoming(state, filter)) {
    const k = format(parse(r.start), { month: 'long', year: 'numeric' });
    months.set(k, [...(months.get(k) ?? []), r]);
  }
  return (
    <Screen>
      <View style={s.between}>
        <T kind="title">Races</T>
        <Button quiet title="Add a race" onPress={() => router.push('/add-race')} />
      </View>
      <Chips items={FILTERS} value={filter} onChange={setFilter} />
      {[...months].map(([month, list]) => (
        <View key={month}>
          <T kind="sub">{month}</T>
          {list.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        </View>
      ))}
      {!months.size && <T>{filter === 'friends' ? 'None of your friends has picked a race yet. Send them your plan.' : 'No races of this type yet. Add one above.'}</T>}
      <T kind="small">Dates come from public listings. Confirm with the race before you book.</T>
    </Screen>
  );
}
