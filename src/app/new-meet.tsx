import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { TimeField } from '@/components/time-field';
import { Button, Chips, Field, s, Screen, success, T } from '@/components/ui';
import { iso, midnight } from '@/lib/dates';
import { firstName, friendsOf } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { ExtraKind } from '@/lib/types';
import { EXTRA_CHIPS } from '@/lib/workout';

const plus = (n: number) => { const d = midnight(); d.setDate(d.getDate() + n); return iso(d); };

/** Ask friends to train together at a time and place. */
export default function NewMeet() {
  const { state, planMeet } = useStore();
  /** Filled in when this starts from a run club */
  const from = useLocalSearchParams<{ day?: string; time?: string; place?: string; note?: string }>();
  const [kind, setKind] = useState<ExtraKind>('run');
  const [day, setDay] = useState(() => from.day || plus(1));
  const [time, setTime] = useState(from.time || '08:00');
  const [place, setPlace] = useState(from.place ?? '');
  const [note, setNote] = useState(from.note ?? '');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const friends = friendsOf(state), ready = picked.filter((id) => friends.some((p) => p.id === id)).slice(0, 30);
  const badDay = !/^\d{4}-\d\d-\d\d$/.test(day) || day < plus(0) || day > plus(60), badTime = !/^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const plan = async () => {
    setBusy(true);
    const ok = await planMeet({ kind, day, time, place: place.trim(), note: note.trim() || null }, ready);
    setBusy(false);
    if (!ok) return;
    success();
    router.back();
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Plan a meetup</T>
        <Close />
      </View>
      {!friends.length ? (
        <>
          <T>Meetups are between friends. Add one first.</T>
          <Button title="Add a friend" onPress={() => router.replace('/add-friend')} />
        </>
      ) : (
        <>
          <Chips items={EXTRA_CHIPS} value={kind} onChange={setKind} />
          <DateField label="Day" value={day} onChange={setDay} />
          <TimeField label="Time" value={time} onChange={setTime} />
          {(badDay || badTime) && <T kind="bold">{badDay ? 'Pick a day in the next two months.' : 'Pick a time.'}</T>}
          <Field label="Where to meet" value={place} onChangeText={setPlace} maxLength={60} returnKeyType="done" placeholder="Park, gym or corner" />
          <Field label="Note" value={note} onChangeText={setNote} maxLength={140} returnKeyType="done" placeholder="Easy pace, coffee after" />
          <View>
            <T kind="heading">Who to ask</T>
            <FriendPicker choices={friends.map((person) => ({ person, note: `From ${person.home}` }))} picked={ready} onChange={setPicked} />
          </View>
          <Button
            disabled={busy || badDay || badTime || !place.trim() || !ready.length} onPress={() => { plan(); }}
            title={!place.trim() ? 'Add where to meet' : ready.length === 1 ? `Ask ${firstName(friends.find((p) => p.id === ready[0])!)}` : ready.length ? `Ask ${ready.length} friends` : 'Pick who to ask'}
          />
          <T kind="small">Only the friends you ask see the time and place. Everyone going sees who else is. Meet somewhere public.</T>
        </>
      )}
    </Screen>
  );
}
