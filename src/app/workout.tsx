import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Button, Chips, Field, s, Screen, success, T } from '@/components/ui';
import { format, parse } from '@/lib/dates';
import { clock, toSecs } from '@/lib/medals';
import { planWeek, sessionDate } from '@/lib/plan';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Units } from '@/lib/types';
import { FEELS, isEmpty, kindOf, pace, readDistance, tooQuick, typed, unitChips } from '@/lib/workout';

type Time = [string, string, string];

/** Say how a session went, once it is ticked off. */
export default function WorkoutForm() {
  const { race: id, week, i: n } = useLocalSearchParams<{ race: string; week: string; i: string }>();
  const { state, logWorkout, setUnits } = useStore();
  const race = findRace(state, id), i = Number(n);
  const session = race && state.mine[race.id] ? planWeek(race, state.mine[race.id].level, parse(week)).sessions[i] : undefined;
  const kind = kindOf(session?.title ?? '');
  const [old] = useState(() => state.logs[`${id}|${week}|${i}`]);
  const [far, setFar] = useState(() => typed(old?.meters ?? null, kind, state.units));
  const [time, setTime] = useState<Time>(() => (old?.secs ? (clock(old.secs).split(':').map((x) => String(Number(x) || '')) as Time) : ['', '', '']));
  const [feel, setFeel] = useState(String(old?.feel ?? ''));
  const [note, setNote] = useState(old?.note ?? '');
  const [busy, setBusy] = useState(false);
  if (!race || !session || !(state.done[`${id}|${week}`] ?? []).includes(i))
    return <Screen sheet><View style={s.between}><T kind="title">Your workout</T><Close /></View><T>Tick this session off first, then say how it went.</T></Screen>;

  const meters = readDistance(far, kind, state.units), secs = toSecs(time);
  const wrong = Number.isNaN(meters) ? 'Check the distance.'
    : Number.isNaN(secs) ? 'Minutes and seconds go up to 59.'
    : secs !== null && (secs < 60 || secs > 172800) ? 'Check the time.'
    : tooQuick(kind, meters, secs) ? 'That looks too fast. Check the numbers.' : '';
  const work = { meters, secs, feel: Number(feel) || null, note: note.trim() || null };
  const speed = wrong ? '' : pace(work, kind, state.units);
  const change = (units: Units) => {
    // Keep the same distance when the unit changes, unless nothing sensible is typed yet.
    if (meters) setFar(typed(meters, kind, units));
    setUnits(units);
  };
  const save = async () => {
    setBusy(true);
    const ok = await logWorkout(race.id, week, i, work);
    setBusy(false);
    if (!ok) return;
    if (!isEmpty(work)) success();
    router.back();
  };

  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">How did it go?</T>
          <T>{session.title} · {format(parse(sessionDate(race, week, session)), { weekday: 'long', month: 'short', day: 'numeric' })}</T>
          <T kind="small">The plan: {session.detail}</T>
        </View>
        <Close />
      </View>
      {kind !== 'gym' && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={s.flex}><Field label="Distance" value={far} onChangeText={setFar} keyboardType="decimal-pad" inputMode="decimal" maxLength={7} placeholder="0" /></View>
          <Chips items={unitChips(kind)} value={state.units} onChange={change} />
        </View>
      )}
      <View style={{ gap: 6 }}>
        <View style={s.pair}>
          {(['Hours', 'Minutes', 'Seconds'] as const).map((label, k) => (
            <Field
              key={label} label={label} value={time[k]} keyboardType="number-pad" inputMode="numeric" maxLength={2} placeholder="0"
              onChangeText={(v) => setTime((t) => t.map((x, m) => (m === k ? v.replace(/\D/g, '') : x)) as Time)}
            />
          ))}
        </View>
        {wrong ? <T kind="bold">{wrong}</T> : speed ? <T kind="bold">{speed}</T> : null}
      </View>
      <View style={{ gap: 8 }}>
        <T kind="bold" style={{ fontSize: 15 }}>How it felt</T>
        <Chips items={FEELS} value={feel as '1'} onChange={(f) => setFeel(f === feel ? '' : f)} />
      </View>
      <Field label="Note" value={note} onChangeText={setNote} maxLength={140} returnKeyType="done" placeholder="Legs woke up after mile two" />
      <Button title="Save" disabled={busy || !!wrong} onPress={() => { save(); }} />
      <T kind="small">Fill in as much as you like. Your friends see this. Your race crew only sees that you did the session.</T>
    </Screen>
  );
}
