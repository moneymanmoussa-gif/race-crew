import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Close, DateTile } from '@/components/race-bits';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Row, s, Screen, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { allPeople, byDate, findPerson, findRace, ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES } from '@/lib/types';

export default function PersonSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setFocus, refresh } = useStore();
  const { reportIt, block } = useSafety();
  const person = findPerson(state, id);
  useEffect(() => {
    setFocus({ person: id });
    refresh();
    return () => setFocus({});
  }, [id, setFocus, refresh]);
  if (!person) return <Screen sheet><T>We could not find that person.</T></Screen>;

  const races = person.races
    .flatMap((x) => { const race = findRace(state, x.race); return race ? [{ race, stage: x.stage }] : []; })
    .sort((a, b) => byDate(a.race, b.race));
  const both = person.id === ME ? [] : races.filter((x) => state.mine[x.race.id]).map((x) => x.race.name);
  const neighbours = allPeople(state).filter((p) => p.home === person.home && p.id !== person.id);

  return (
    <Screen sheet>
      <View style={s.between}>
        <Avatar person={person} size={48} />
        <View style={s.flex}>
          <T kind="heading">{person.name}</T>
          <T kind="small">{person.home}</T>
        </View>
        <Close />
      </View>
      {!!both.length && <T>You’re both on {both.join(' and ')}.</T>}
      <View>
        {races.map((x, i) => (
          <Row
            key={x.race.id} first={!i} title={x.race.name} sub={`${STAGES[x.stage]} · ${toGo(x.race)}`} left={<DateTile race={x.race} mine={!!state.mine[x.race.id]} />}
            onPress={() => router.replace({ pathname: '/race/[id]', params: { id: x.race.id } })}
          />
        ))}
        {!races.length && <T kind="small">No races yet. Tap a bib on the map.</T>}
      </View>
      {!!neighbours.length && (
        <View>
          <T kind="sub">Also in {person.home}</T>
          {neighbours.map((p, i) => (
            <Row key={p.id} first={!i} title={p.id === ME ? `${p.name} (you)` : p.name} left={<Avatar person={p} />} onPress={() => router.replace({ pathname: '/person/[id]', params: { id: p.id } })} />
          ))}
        </View>
      )}
      {LIVE && person.id !== ME && (
        <View style={s.pair}>
          <Button style={s.flex} quiet title="Report" onPress={() => reportIt('person', person.id)} />
          <Button style={s.flex} quiet title="Block" onPress={() => block(person.id, person.name, () => router.back())} />
        </View>
      )}
    </Screen>
  );
}
