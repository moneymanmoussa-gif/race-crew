import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Wins } from '@/components/challenge-bits';
import { openCompare } from '@/components/compare-bits';
import { TheirClubs } from '@/components/club-bits';
import { FriendButton, WeekRow } from '@/components/friend-bits';
import { Cabinet, GearUsed } from '@/components/medals';
import { Close, DateTile } from '@/components/race-bits';
import { useSafety } from '@/components/safety';
import { openWorkouts, PlanProgress } from '@/components/training';
import { Avatar, Button, Row, s, Screen, T } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { byDate, findPerson, findRace, firstName, hitGoal, mainRace, mapPeople, me, ME, weekOf } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES } from '@/lib/types';

export default function PersonSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setFocus, refresh, removeFriend } = useStore();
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
  const main = mainRace(state, person);
  const neighbours = mapPeople(state).filter((p) => p.home === person.home && p.id !== person.id);

  const next = mainRace(state, me(state));
  const together = person.races.some((x) => x.race === next?.id && x.stage > 0);
  const remove = () => ask(`Remove ${person.name}?`, 'You stop seeing each other’s races and check-ins, unless you share a race. They are not told.', [{ text: 'Remove friend', danger: true, onPress: () => { removeFriend(person.id); router.back(); } }]);

  return (
    <Screen sheet>
      <View style={s.between}>
        <Avatar person={person} size={56} />
        <View style={s.flex}>
          <T kind="heading">{person.name}</T>
          <T kind="small">{person.friend ? 'Friend · ' : ''}{person.home}</T>
        </View>
        <Close />
      </View>
      <FriendButton person={person} />
      {person.friend && next && !together && <Button title={`Send my ${next.label} plan`} onPress={() => router.push({ pathname: '/send-plan', params: { race: next.id, to: person.id } })} />}
      {!!both.length && <T>You’re both on {both.join(' and ')}.</T>}
      <Cabinet person={person} />
      {person.friend && <Button quiet title={`Compare with ${firstName(person)}`} onPress={() => openCompare(person.id)} />}
      <Wins person={person} />
      {person.id === ME && <WeekRow first person={person} week={weekOf(state, person)} hit={hitGoal(state, person)} />}
      {person.friend && !!main && (
        <View style={{ gap: 10 }}>
          <T kind="heading">How training is going</T>
          <PlanProgress person={person} race={main} />
        </View>
      )}
      {(!!Object.keys(person.logs).length || !!person.extras.length) && person.id !== ME && <Button quiet title={`See all of ${firstName(person)}’s workouts`} onPress={() => openWorkouts(person.id)} />}
      <View>
        {races.map((x, i) => (
          <Row
            key={x.race.id} first={!i} title={x.race.name} sub={`${STAGES[x.stage]} · ${toGo(x.race)}`} left={<DateTile race={x.race} mine={!!state.mine[x.race.id]} />}
            onPress={() => router.replace({ pathname: '/race/[id]', params: { id: x.race.id } })}
          />
        ))}
        {!races.length && <T kind="small">No races yet. Tap a bib on the map.</T>}
      </View>
      <TheirClubs person={person} title="Runs with" onPress={(club) => router.push({ pathname: '/club/[id]', params: { id: club } })} />
      <GearUsed person={person} />
      {!!neighbours.length && (
        <View>
          <T kind="sub">Also in {person.home}</T>
          {neighbours.map((p, i) => (
            <Row key={p.id} first={!i} title={p.id === ME ? `${p.name} (you)` : p.name} left={<Avatar person={p} />} onPress={() => router.replace({ pathname: '/person/[id]', params: { id: p.id } })} />
          ))}
        </View>
      )}
      {person.friend && <Button quiet title="Remove friend" onPress={remove} />}
      {LIVE && person.id !== ME && (
        <View style={s.pair}>
          <Button style={s.flex} quiet title="Report" onPress={() => reportIt('person', person.id)} />
          <Button style={s.flex} quiet title="Block" onPress={() => block(person.id, person.name, () => router.back())} />
        </View>
      )}
    </Screen>
  );
}
