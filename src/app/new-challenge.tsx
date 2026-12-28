import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { Button, Chip, Chips, s, Screen, success, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { LENGTHS, MEASURES, nextMonday } from '@/lib/challenge';
import { monday } from '@/lib/dates';
import { firstName, friendsOf } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Measure } from '@/lib/types';

const KEYS = Object.keys(MEASURES) as Measure[];

export default function NewChallenge() {
  const from = useLocalSearchParams<{ measure?: Measure; weeks?: string; to?: string }>();
  const { state, startChallenge, refresh } = useStore();
  // Someone may have become a friend since the last look.
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const [measure, setMeasure] = useState<Measure>(KEYS.find((k) => k === from.measure) ?? 'sessions');
  const [weeks, setWeeks] = useState<'1' | '2' | '4'>(LENGTHS.find(([k]) => k === from.weeks)?.[0] ?? '1');
  // Late in the week there is little left to win.
  const [starts, setStarts] = useState<'now' | 'next'>([1, 2, 3].includes(new Date().getDay()) ? 'now' : 'next');
  const [picked, setPicked] = useState<string[]>(from.to ? from.to.split(',') : []);
  const [busy, setBusy] = useState(false);
  const friends = friendsOf(state);
  const ready = picked.filter((id) => friends.some((p) => p.id === id));
  const start = async () => {
    setBusy(true);
    const ok = await startChallenge({ measure, starts: starts === 'now' ? monday() : nextMonday(), weeks: Number(weeks) }, ready);
    setBusy(false);
    if (!ok) return;
    success();
    router.back();
  };

  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Start a challenge</T>
        <Close />
      </View>
      {!friends.length ? (
        <>
          <T>Challenges are between friends. Add one first.</T>
          <Button title="Add a friend" onPress={() => router.replace('/add-friend')} />
        </>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <T kind="bold">Who wins</T>
            <View style={s.wrap}>{KEYS.map((k) => <Chip key={k} label={MEASURES[k].name(state.units)} on={k === measure} onPress={() => setMeasure(k)} />)}</View>
            <T kind="small">{MEASURES[measure].how}</T>
          </View>
          <View style={{ gap: 8 }}>
            <T kind="bold">How long</T>
            <Chips items={LENGTHS} value={weeks} onChange={setWeeks} />
          </View>
          <View style={{ gap: 8 }}>
            <T kind="bold">When</T>
            <Chips items={[['now', 'This week'], ['next', 'Next Monday']] as const} value={starts} onChange={setStarts} />
            <T kind="small">{starts === 'now' ? 'Everything since Monday counts, up to the last Sunday.' : 'It starts fresh on Monday and ends on a Sunday.'}</T>
          </View>
          <View>
            <T kind="heading">Friends</T>
            <FriendPicker choices={friends.map((person) => ({ person, note: `From ${person.home}` }))} picked={ready} onChange={setPicked} />
          </View>
          <Button disabled={busy || !ready.length} onPress={() => { start(); }} title={ready.length === 1 ? `Challenge ${firstName(friends.find((p) => p.id === ready[0])!)}` : ready.length ? `Challenge ${ready.length} friends` : 'Pick who to challenge'} />
          <T kind="small">Everyone in a challenge sees each other’s name and total, even if they’re not friends with each other.</T>
        </>
      )}
    </Screen>
  );
}
