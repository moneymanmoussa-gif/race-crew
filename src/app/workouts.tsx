import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { DoneRow, openExtra, openProgress, openShare, openWorkout } from '@/components/training';
import { Button, s, Screen, T, Tiles } from '@/components/ui';
import { format, iso, monday, parse } from '@/lib/dates';
import { findPerson, firstName, ME, workouts } from '@/lib/select';
import { useStore } from '@/lib/store';
import { kindOf, totalsLine } from '@/lib/workout';

const PAGE = 8;

/** Everything someone did, week by week. */
export default function Workouts() {
  const { person: id } = useLocalSearchParams<{ person: string }>();
  const { state } = useStore();
  const [pages, setPages] = useState(1);
  const person = findPerson(state, id);
  if (!person) return <Screen sheet><View style={s.between}><T kind="title">Workouts</T><Close /></View><T>We could not find that person.</T></Screen>;
  const own = person.id === ME;
  const all = workouts(state, person);
  const since = parse(monday());
  since.setDate(since.getDate() - 49);
  const recent = all.filter((w) => w.week >= iso(since));
  const weeks = [...new Set(all.map((w) => w.week))];
  const total = totalsLine(recent, state.units);
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{own ? 'Your workouts' : `${firstName(person)}’s workouts`}</T>
        <Close />
      </View>
      {all.length ? (
        <View>
          <View style={[s.between, { justifyContent: 'flex-start' }]}>
            <T kind="huge">{recent.length}</T>
            <T style={s.flex}>{recent.length === 1 ? 'workout' : 'workouts'}{own ? '' : ' logged'} in the last eight weeks</T>
          </View>
          {!!total && <T kind="bold">{total}</T>}
        </View>
      ) : <T>{own ? 'Tick off a session in the Train tab, or log one below, and it shows up here.' : 'Nothing logged yet.'}</T>}
      {own && !all.length && <Button title="Log a workout" onPress={() => openExtra()} />}
      {own && !!all.length && (
        <Tiles
          items={[
            { ios: 'plus', web: 'add', label: 'Log one', onPress: () => openExtra() },
            { ios: 'chart.bar.fill', web: 'bar_chart', label: 'Progress', onPress: openProgress },
            ...(all.some((w) => w.week === monday()) ? [{ ios: 'photo', web: 'image', label: 'Share week', onPress: () => openShare() }] : []),
          ]}
        />
      )}
      {weeks.slice(0, pages * PAGE).map((week) => {
        const list = all.filter((w) => w.week === week);
        const sum = totalsLine(list, state.units);
        return (
          <View key={week}>
            <T kind="heading">{week === monday() ? 'This week' : `Week of ${format(parse(week))}`}</T>
            {!!sum && weeks.length > 1 && <T kind="small">{sum}</T>}
            {list.map((w, k) => (
              <DoneRow key={w.key} first={!k} item={w} onPress={!own || kindOf(w.title) === 'race' ? undefined : w.extra ? () => openExtra(w.key) : () => openWorkout(w.race.id, week, w.i)} />
            ))}
          </View>
        );
      })}
      {weeks.length > pages * PAGE && <Button quiet title="Show earlier weeks" onPress={() => setPages(pages + 1)} />}
    </Screen>
  );
}
