import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { RaceRow } from '@/components/race-bits';
import { Button, Chips, Field, s, Screen, T } from '@/components/ui';
import { format, parse } from '@/lib/dates';
import { searchRaces } from '@/lib/select';
import { useStore } from '@/lib/store';
import { FILTERS, type Race } from '@/lib/types';

/** Rows drawn before "Show more", so the list opens fast with a long calendar. */
const PAGE = 40;

export default function RacesScreen() {
  const { state, filter, setFilter } = useStore();
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const all = searchRaces(state, q, filter);
  const months = new Map<string, Race[]>();
  for (const r of all.slice(0, shown)) {
    const k = format(parse(r.start), { month: 'long', year: 'numeric' });
    months.set(k, [...(months.get(k) ?? []), r]);
  }
  return (
    <Screen>
      <View style={s.between}>
        <T kind="title">Races</T>
        <Button quiet title="Add a race" onPress={() => router.push('/add-race')} />
      </View>
      <Field
        value={q} onChangeText={(t) => { setQ(t); setShown(PAGE); }} placeholder="Find a race, city, state or month" autoCorrect={false}
        clearButtonMode="while-editing" returnKeyType="search"
      />
      <Chips items={FILTERS} value={filter} onChange={(k) => { setFilter(k); setShown(PAGE); }} />
      {[...months].map(([month, list]) => (
        <View key={month}>
          <T kind="sub">{month}</T>
          {list.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        </View>
      ))}
      {all.length > shown && <Button quiet title={`Show more races (${all.length - shown} left)`} onPress={() => setShown(shown + PAGE)} />}
      {!months.size && <T>{q.trim() ? 'Nothing found. Check the spelling, or add the race yourself above.' : filter === 'friends' ? 'None of your friends has picked a race yet. Send them your plan.' : 'No races of this type yet. Add one above.'}</T>}
      <T kind="small">Dates come from public listings. Confirm with the race before you book.</T>
    </Screen>
  );
}
