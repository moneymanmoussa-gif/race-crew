import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Button, Check, Chip, Field, Row, s, Screen, T, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { GEAR, TIPS, type GearItem } from '@/lib/gear';
import { findRace, firstName, gearFor, gearKey, usedBy } from '@/lib/select';
import { listNames } from '@/lib/social';
import { useStore } from '@/lib/store';
import { TYPES, type Race } from '@/lib/types';

export default function GearScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, toggleGear, addGear, refresh } = useStore();
  // Friends may have picked gear since the last look.
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const c = useColors();
  const [text, setText] = useState('');
  const race = findRace(state, id);
  if (!race) return <Screen sheet><T>This race is no longer on the map.</T></Screen>;
  const all = gearFor(state, race);
  const own = state.extraGear[race.id] ?? [];
  const add = () => {
    if (text.trim()) addGear(race.id, text.trim());
    setText('');
  };
  const tick = (name: string, first: boolean) => {
    const on = !!state.gear[gearKey(race.id, name)];
    return <Row key={name} first={first} title={name} left={<Check on={on} />} checked={on} onPress={() => toggleGear(race.id, name)} />;
  };
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Gear</T>
          <T color={c.dim}>{race.name} · {all.filter((g) => state.gear[gearKey(race.id, g)]).length} of {all.length} sorted</T>
        </View>
        <Close />
      </View>
      {TIPS[race.id] && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 4 }]}>
          <T kind="sub">At {race.name}</T>
          <T>{TIPS[race.id]}</T>
        </View>
      )}
      <T>Tick what you have sorted. Tap a product to show friends and your crew that you use it.</T>
      {GEAR[race.type].map((g) => (
        <View key={g.slot} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule, paddingTop: 6, gap: 8 }}>
          {tick(g.name, true)}
          <Slot race={race} item={g} />
        </View>
      ))}
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule, paddingTop: 14, gap: 8 }}>
        <T kind="heading">Your own list</T>
        {own.map((name, i) => tick(name, !i))}
        <View style={s.pair}>
          <Field placeholder="Add your own item" value={text} onChangeText={setText} onSubmitEditing={add} maxLength={60} returnKeyType="done" />
          <Button quiet title="Add" onPress={add} />
        </View>
        <T kind="small">Only you see this list and your ticks.</T>
      </View>
      <T kind="small">Products are ones that independent {TYPES[race.type].name} and running reviews picked as of December 2026. No one pays to be here. Try things in training, and check the race’s own kit rules.</T>
    </Screen>
  );
}

function Slot({ race, item }: { race: Race; item: GearItem }) {
  const { state, setPick } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const mine = state.picks[`${race.type}|${item.slot}`];
  const used = usedBy(state, race.type, item.slot);
  const names = [...new Set([...used.map(([name]) => name), ...item.picks, ...(mine ? [mine] : [])])];
  const save = () => {
    const t = text.trim();
    // Put the words back if they were turned down, so they can be fixed.
    if (t && t !== mine) setPick(race.type, item.slot, t).then((ok) => { if (!ok) { setText(t); setOpen(true); } });
    setText('');
    setOpen(false);
  };
  return (
    <View style={{ gap: 10, paddingBottom: 8 }}>
      <T kind="small">{item.look}</T>
      <View style={s.wrap}>
        {names.map((name) => <Chip key={name} label={name} on={name === mine} onPress={() => { setPick(race.type, item.slot, name); }} />)}
        <Chip label={names.length ? 'Something else' : 'Add what you use'} on={false} onPress={() => setOpen(!open)} />
      </View>
      {open && (
        <View style={s.pair}>
          <Field placeholder="Brand and model" value={text} onChangeText={setText} onSubmitEditing={save} maxLength={40} autoFocus autoCorrect={false} returnKeyType="done" />
          <Button title="Save" onPress={save} />
        </View>
      )}
      {used.slice(0, 3).map(([name, people]) => (
        <T key={name} kind="bold" style={{ fontSize: 14 }}>{listNames(people.map(firstName))} {people.length > 1 ? 'use' : 'uses'} {name}</T>
      ))}
    </View>
  );
}
