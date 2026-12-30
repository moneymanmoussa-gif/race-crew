import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { LogForm } from '@/components/log-form';
import { Close } from '@/components/race-bits';
import { openConnect } from '@/components/training';
import { Button, Chips, s, Screen, success, T } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { iso, midnight, parse } from '@/lib/dates';
import { useStore } from '@/lib/store';
import type { ExtraKind } from '@/lib/types';
import { EXTRA_CHIPS } from '@/lib/workout';

/** Add a workout that is not in the plan, or change one. */
export default function ExtraForm() {
  const { id, kind: asked } = useLocalSearchParams<{ id?: string; kind?: ExtraKind }>();
  const { state, saveExtra, deleteExtra } = useStore();
  const [old] = useState(() => state.extras.find((x) => x.id === id));
  const [kind, setKind] = useState<ExtraKind>(old?.kind ?? asked ?? 'run');
  const [day, setDay] = useState(old?.day ?? iso(midnight()));
  // The server takes the last two months.
  const first = midnight();
  first.setDate(first.getDate() - 60);
  const wrongDay = !/^\d{4}-\d\d-\d\d$/.test(day) || day > iso(midnight()) || day < (old && old.day < iso(first) ? old.day : iso(first));
  const remove = () => ask('Remove this workout?', 'It leaves your list and your friends’ feed.', [{ text: 'Remove', danger: true, onPress: () => { deleteExtra(old!.id); router.back(); } }]);

  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{old ? 'Change workout' : 'Log a workout'}</T>
          <T>For anything outside your training plan.</T>
        </View>
        <Close />
      </View>
      {!old && !LIVE && !Object.keys(state.links).length && <Button quiet title="Skip the typing: connect Garmin or Strava" onPress={openConnect} />}
      <Chips items={EXTRA_CHIPS} value={kind} onChange={setKind} />
      <View style={{ gap: 6 }}>
        <DateField label="Day" past from={parse(old && old.day < iso(first) ? old.day : iso(first))} value={day} onChange={setDay} />
        {wrongDay && <T kind="bold">Pick a day in the last two months.</T>}
      </View>
      <LogForm
        needed kind={kind} old={old?.log} off={wrongDay} foot="Your friends see this, and it counts in your challenges. Your race crew doesn’t see it."
        onSave={async (log) => {
          if (!(await saveExtra({ id: old?.id ?? Crypto.randomUUID(), kind, day, log }))) return;
          success();
          router.back();
        }}>
        {old && <Button quiet title="Remove workout" onPress={remove} />}
      </LogForm>
    </Screen>
  );
}
