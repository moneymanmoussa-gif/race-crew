import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { Button, Chips, CityField, Field, s, Screen, success, T } from '@/components/ui';
import { CITIES } from '@/lib/cities';
import { iso, midnight, parse } from '@/lib/dates';
import { toInvite } from '@/lib/private';
import { useStore } from '@/lib/store';
import { TYPES, type RaceType } from '@/lib/types';

const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);

const WHO = [['invited', 'Only people I invite'], ['all', 'Everyone']] as const;

export default function AddRace() {
  const { state, addRace } = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState<RaceType>('marathon');
  const [city, setCity] = useState(state.home);
  const [date, setDate] = useState(() => { const d = midnight(); d.setMonth(d.getMonth() + 4); return iso(d); });
  // Private first: a race shown to everyone by mistake cannot be taken back.
  const [who, setWho] = useState<'invited' | 'all'>('invited');
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const friends = toInvite(state), hidden = who === 'invited';
  const ok = !busy && !!name.trim() && /^\d{4}-\d\d-\d\d$/.test(date) && parse(date) >= midnight();
  const save = async () => {
    setBusy(true);
    const [lat, lon] = CITIES[city];
    const nudge = 0.4 + (state.added.length % 4) * 0.25; // keeps the bib off the city's name tag
    const { id, sent } = addRace({ type, name: name.trim(), label: name.trim().slice(0, 16), city, start: date, end: '', lat: lat + nudge, lon: lon + nudge, dist: hidden ? 'Private race' : 'Added by you', site: '', mine: true, private: hidden, note: note.trim() || null }, hidden ? picked.filter((p) => friends.some((x) => x.person.id === p)) : []);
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
      {/* It gets its own medal, which changes while you type. */}
      <View style={{ alignItems: 'center' }}><RaceMedal type={type} name={name} date={date} city={city} rank={1} size={132} strap={0.3} label="The medal we draw for this race" /></View>
      <Field label="Race name" value={name} onChangeText={setName} maxLength={50} returnKeyType="done" />
      <Chips items={KINDS} value={type} onChange={setType} />
      <DateField value={date} onChange={setDate} />
      <CityField label="Nearest city" value={city} onChange={setCity} />
      <Field label="Details" value={note} onChangeText={setNote} maxLength={300} multiline placeholder="Start time, where to meet, how to sign up" />
      <View style={{ gap: 8 }}>
        <T kind="bold" style={{ fontSize: 15 }}>Who can see it</T>
        <Chips items={WHO} value={who} onChange={setWho} />
        <T kind="small">{hidden ? 'Nobody else can find this race or see that you’re on it. You can invite more friends later.' : 'Everyone on Race Crew can see this race with its details, and join it. Pick this only if the race is open to the public.'}</T>
      </View>
      {hidden && !!friends.length && (
        <View>
          <T kind="heading">Who to invite</T>
          <FriendPicker choices={friends} picked={picked} onChange={setPicked} />
        </View>
      )}
      <Button title={!hidden ? 'Put it on the map' : picked.length ? `Add it and invite ${picked.length}` : 'Add private race'} disabled={!ok} onPress={save} />
    </Screen>
  );
}
