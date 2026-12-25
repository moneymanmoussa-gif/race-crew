import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Close } from '@/components/race-bits';
import { Button, Chips, CityField, Field, s, Screen, success, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { CITIES } from '@/lib/cities';
import { iso, midnight, parse } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { TYPES, type RaceType } from '@/lib/types';

const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);

export default function AddRace() {
  const { state, addRace } = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState<RaceType>('marathon');
  const [city, setCity] = useState(state.home);
  const [date, setDate] = useState(() => { const d = midnight(); d.setMonth(d.getMonth() + 4); return iso(d); });
  const [busy, setBusy] = useState(false);
  const ok = !busy && !!name.trim() && /^\d{4}-\d\d-\d\d$/.test(date) && parse(date) >= midnight();
  const save = async () => {
    setBusy(true);
    const [lat, lon] = CITIES[city];
    const nudge = 0.4 + (state.added.length % 4) * 0.25; // keeps the bib off the city's name tag
    const { id, sent } = addRace({ type, name: name.trim(), label: name.trim().slice(0, 16), city, start: date, end: '', lat: lat + nudge, lon: lon + nudge, dist: 'Added by you', site: '', mine: true });
    const added = await sent;
    setBusy(false);
    if (!added) return;
    success();
    router.back();
    router.push({ pathname: '/race/[id]', params: { id } });
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title">Add a race</T>
        <Close />
      </View>
      <Field label="Race name" value={name} onChangeText={setName} maxLength={50} returnKeyType="done" />
      <Chips items={KINDS} value={type} onChange={setType} />
      <DateField value={date} onChange={setDate} />
      <CityField label="Nearest city" value={city} onChange={setCity} />
      {LIVE && <T kind="small">Everyone on Race Crew can see and join races you add.</T>}
      <Button title="Put it on the map" disabled={!ok} onPress={save} />
    </Screen>
  );
}
