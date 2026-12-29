import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { clock, toSecs } from '@/lib/medals';
import { useStore } from '@/lib/store';
import type { Units, Workout } from '@/lib/types';
import { FEELS, pace, readDistance, tooQuick, typed, unitChips, type Kind } from '@/lib/workout';
import { Button, Chips, Field, s, T } from './ui';

type Time = [string, string, string];

/** Distance, time, how it felt and a note. `needed` when there has to be a distance or a time. */
export function LogForm({ kind, old, needed, off, foot, children, onSave }: {
  kind: Kind; old?: Workout; needed?: boolean; off?: boolean; foot: string; children?: ReactNode; onSave: (w: Workout) => Promise<unknown>;
}) {
  const { state, setUnits } = useStore();
  const [far, setFar] = useState(() => typed(old?.meters ?? null, kind, state.units));
  const [time, setTime] = useState<Time>(() => (old?.secs ? (clock(old.secs).split(':').map((x) => String(Number(x) || '')) as Time) : ['', '', '']));
  const [feel, setFeel] = useState(String(old?.feel ?? ''));
  const [note, setNote] = useState(old?.note ?? '');
  const [busy, setBusy] = useState(false);

  const meters = kind === 'gym' ? null : readDistance(far, kind, state.units), secs = toSecs(time);
  const wrong = Number.isNaN(meters) ? 'Check the distance.'
    : Number.isNaN(secs) ? 'Minutes and seconds go up to 59.'
    : secs !== null && (secs < 60 || secs > 172800) ? 'Check the time.'
    : tooQuick(kind, meters, secs) ? 'That looks too fast. Check the numbers.' : '';
  const work: Workout = { meters, secs, feel: Number(feel) || null, note: note.trim() || null, ...(old?.from && { from: old.from }) };
  const speed = wrong ? '' : pace(work, kind, state.units);
  const change = (units: Units) => {
    // Keep the same distance when the unit changes, unless nothing sensible is typed yet.
    if (meters) setFar(typed(meters, kind, units));
    setUnits(units);
  };
  const save = async () => {
    setBusy(true);
    await onSave(work);
    setBusy(false);
  };

  return (
    <>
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
      <Button title={needed && !meters && !secs && !wrong ? `Add ${kind === 'gym' ? 'the time' : 'a distance or time'} to save` : 'Save'} disabled={busy || off || !!wrong || (needed && !meters && !secs)} onPress={() => { save(); }} />
      <T kind="small">{foot}</T>
      {children}
    </>
  );
}
