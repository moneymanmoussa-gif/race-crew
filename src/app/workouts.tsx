import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { openWorkout } from '@/components/training';
import { Button, Icon, Row, s, Screen, T } from '@/components/ui';
import { format, iso, monday, parse } from '@/lib/dates';
import { findPerson, firstName, ME, workouts } from '@/lib/select';
import { useStore } from '@/lib/store';
import { brief, kindOf, totalsLine } from '@/lib/workout';

const ICONS = { run: ['figure.run', 'directions_run'], ride: ['figure.outdoor.cycle', 'directions_bike'], swim: ['figure.pool.swim', 'pool'], gym: ['dumbbell.fill', 'fitness_center'], race: ['flag.checkered', 'flag'] } as const;
const PAGE = 8;

/** Every session someone did, week by week. */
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
            <T style={s.flex}>{recent.length === 1 ? 'workout' : 'workouts'} in the last eight weeks</T>
          </View>
          {!!total && <T kind="bold">{total}</T>}
        </View>
      ) : <T>{own ? 'Tick off a session in the Train tab and it shows up here.' : 'Nothing logged yet.'}</T>}
      {weeks.slice(0, pages * PAGE).map((week) => {
        const list = all.filter((w) => w.week === week);
        const sum = totalsLine(list, state.units);
        return (
          <View key={week}>
            <T kind="heading">{week === monday() ? 'This week' : `Week of ${format(parse(week))}`}</T>
            {!!sum && weeks.length > 1 && <T kind="small">{sum}</T>}
            {list.map(({ key, race, i, title, log }, k) => {
              const kind = kindOf(title), [ios, web] = ICONS[kind];
              const line = log && brief(log, kind, state.units);
              const editable = own && kind !== 'race';
              return (
                <Row
                  key={key} first={!k} title={title} left={<Icon ios={ios} web={web} size={22} />}
                  sub={[line || (editable && !log ? 'Add how it went' : ''), log?.note && `“${log.note}”`, race.name].filter(Boolean).join('\n')}
                  onPress={editable ? () => openWorkout(race.id, week, i) : undefined}
                />
              );
            })}
          </View>
        );
      })}
      {weeks.length > pages * PAGE && <Button quiet title="Show earlier weeks" onPress={() => setPages(pages + 1)} />}
    </Screen>
  );
}
