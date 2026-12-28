import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { addMedal, MedalRow, RankTag } from '@/components/medals';
import { Close } from '@/components/race-bits';
import { Button, s, Screen, T } from '@/components/ui';
import { profileRank } from '@/lib/medals';
import { findPerson, firstName, ME } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Everything someone has finished, newest first. */
export default function Log() {
  const { person: id } = useLocalSearchParams<{ person: string }>();
  const { state } = useStore();
  const person = findPerson(state, id);
  if (!person) return <Screen sheet><View style={s.between}><T kind="title">Race log</T><Close /></View><T>We could not find that person.</T></Screen>;
  const own = person.id === ME;
  const medals = own ? state.medals : person.medals;
  const rank = profileRank(person.medals);
  const years = [...new Set(medals.map((m) => m.date.slice(0, 4)))].sort().reverse();
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{own ? 'Your race log' : `${firstName(person)}’s race log`}</T>
        <Close />
      </View>
      <View style={[s.between, { justifyContent: 'flex-start' }]}>
        <T kind="huge">{medals.length}</T>
        <T style={s.flex}>{medals.length === 1 ? 'race' : 'races'} finished</T>
        {rank > 0 && <RankTag rank={rank} />}
      </View>
      {years.map((y) => (
        <View key={y}>
          <T kind="heading">{y}</T>
          {medals.filter((m) => m.date.startsWith(y)).map((m, i) => (
            <MedalRow key={m.id} medal={m} all={medals} first={!i} onPress={own ? () => router.push({ pathname: '/medal', params: { id: m.id } }) : undefined} />
          ))}
        </View>
      ))}
      {own && <Button title="Add a race you’ve done" onPress={() => addMedal()} />}
      <T kind="small">Silver is about the faster half of finishers, gold about the top 10% and elite about the top 1%. Obstacle and ultra courses vary too much for that, so 3 finishes make silver and 10 checked finishes make gold. Gold and elite are matched to the official result. Other times are what people enter themselves.</T>
    </Screen>
  );
}
