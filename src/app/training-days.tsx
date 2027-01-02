import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { openMove } from '@/components/training';
import { Button, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { tell } from '@/lib/ask';
import { format, monday, parse } from '@/lib/dates';
import { patternOn, usualWeek } from '@/lib/days';
import { DAYS, SAME } from '@/lib/plan';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';

const next = (week: string) => { const at = parse(week); at.setDate(at.getDate() + 7); return monday(at); };

/** Which day each session of my plan falls on, every week. */
export default function TrainingDays() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state, resetDays } = useStore();
  const c = useColors();
  const race = findRace(state, id), now = monday();
  if (!race || !state.mine[id]?.stage) return <Screen sheet><View style={s.between}><T kind="title">Your training days</T><Close /></View><T>Commit to this race to plan your days.</T></Screen>;
  // A change made late in the week holds from the next one, so show that.
  const later = patternOn(state, id, next(now)), week = later === patternOn(state, id, now) ? now : next(now);
  const list = usualWeek(state, race, week);
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Your training days</T>
          <T>{race.name}</T>
        </View>
        <Close />
      </View>
      <T>Tap a session to give it another day, every week. Your reminders move with it.</T>
      {week !== now && <T kind="bold">From {format(parse(week), { weekday: 'long', month: 'long', day: 'numeric' })}</T>}
      <View>
        {DAYS.map((day, k) => {
          const on = list.filter((x) => x.day === day);
          const left = <T kind="bold" maxFontSizeMultiplier={1.3} style={{ width: 60 }}>{day}</T>;
          return on.length
            ? on.map((x, j) => <Row key={x.i} first={!k && !j} title={x.q.title} sub={x.q.key ? 'A session to keep in a busy week' : undefined} left={j ? <View style={{ width: 60 }} /> : left} onPress={() => openMove(race, week, x.i, true)} />)
            : <View key={day} style={[s.row, { borderTopWidth: k ? 1 : 0, borderTopColor: c.rule }]}>{left}<T color={c.dim}>Rest</T></View>;
        })}
      </View>
      {later !== SAME && (
        <Button
          quiet title="Go back to the plan’s days"
          onPress={() => { const from = resetDays(race); success(); if (from !== now) tell(`Starts ${format(parse(from), { weekday: 'long', month: 'long', day: 'numeric' })}`, 'Part of this week is behind you already, so this week stays as it is.'); }}
        />
      )}
      <T kind="small">Only you see your training days. To move something for one week, open that session. Race week keeps its own days.</T>
    </Screen>
  );
}
