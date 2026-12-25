import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { format, parse } from '@/lib/dates';
import { committed, gearFor, gearKey, nameList } from '@/lib/select';
import { SHOW_SAMPLE_PEOPLE } from '@/lib/sample';
import { useStore } from '@/lib/store';
import { STAGES, type Race } from '@/lib/types';
import { Button, Check, Field, FIXED, Icon, Row, s, T, useColors } from './ui';

export function DateTile({ race, mine }: { race: Race; mine: boolean }) {
  const c = useColors();
  const d = parse(race.start);
  const ink = mine ? FIXED.white : c.ink;
  return (
    <View style={{ width: 52, borderRadius: 8, paddingVertical: 5, alignItems: 'center', backgroundColor: mine ? FIXED.red : c.soft }}>
      <T kind="small" color={ink} style={{ fontSize: 13, lineHeight: 16 }}>{format(d, { month: 'short' })}</T>
      <T kind="heading" color={ink} style={{ lineHeight: 25 }}>{d.getDate()}</T>
    </View>
  );
}

export function RaceRow({ race, first }: { race: Race; first?: boolean }) {
  const { state } = useStore();
  const c = useColors();
  const mine = state.mine[race.id];
  const crew = nameList(committed(state, race.id));
  return (
    <Row
      first={first} title={race.name} sub={race.city + (crew ? ` · ${crew}` : '')} left={<DateTile race={race} mine={!!mine} />}
      right={mine ? <T kind="bold" color={c.red} style={{ fontSize: 14 }}>{STAGES[mine.stage]}</T> : undefined}
      onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })}
    />
  );
}

export function GearList({ race }: { race: Race }) {
  const { state, toggleGear, addGear } = useStore();
  const [text, setText] = useState('');
  const add = () => {
    if (text.trim()) addGear(race.id, text.trim());
    setText('');
  };
  return (
    <View>
      {gearFor(state, race).map((g, i) => {
        const on = !!state.gear[gearKey(race.id, g)];
        return <Row key={g} first={!i} title={g} left={<Check on={on} />} checked={on} onPress={() => toggleGear(race.id, g)} />;
      })}
      <View style={[s.pair, { marginTop: 8 }]}>
        <Field placeholder="Add your own item" value={text} onChangeText={setText} onSubmitEditing={add} maxLength={60} returnKeyType="done" />
        <Button quiet title="Add" onPress={add} />
      </View>
    </View>
  );
}

export function SampleNote() {
  if (!SHOW_SAMPLE_PEOPLE) return null;
  return <T kind="small">Test version. Everyone except you is a made-up sample.</T>;
}

export function Close() {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={6} onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios="xmark" web="close" size={16} />
    </Pressable>
  );
}
