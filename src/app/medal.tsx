import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Medal } from '@/components/medals';
import { Close } from '@/components/race-bits';
import { Button, Check, Chips, Field, Row, s, Screen, success, T } from '@/components/ui';
import { ask } from '@/lib/ask';
import { dateRange, iso, midnight, parse } from '@/lib/dates';
import { clock, RANKS, rankFor, STANDARDS, tooFast, toSecs } from '@/lib/medals';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import { TYPES, type Division, type RaceType } from '@/lib/types';

const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);
const FIELDS = [['m', 'Men'], ['w', 'Women'], ['', 'Don’t compare']] as const;

/** Add a finished race, or change one. */
export default function MedalForm() {
  const { race: raceId, id } = useLocalSearchParams<{ race?: string; id?: string }>();
  const { state, saveMedal, deleteMedal, setDivision } = useStore();
  const [old] = useState(() => state.medals.find((m) => (id ? m.id === id : !!raceId && m.race === raceId)));
  const race = findRace(state, raceId ?? old?.race ?? '');
  const [type, setType] = useState<RaceType>(old?.type ?? race?.type ?? 'marathon');
  const [name, setName] = useState(old?.name ?? race?.name ?? '');
  const [date, setDate] = useState(old?.date ?? race?.start ?? iso(midnight()));
  const [time, setTime] = useState<[string, string, string]>(() => (old?.secs ? (clock(old.secs).split(':') as [string, string, string]) : ['', '', '']));
  const [division, choose] = useState<Division>(old && old.rank === 1 && old.secs ? '' : state.division);
  const [shown, setShown] = useState(old?.shown ?? true);
  const [busy, setBusy] = useState(false);

  const secs = toSecs(time);
  const bad = secs !== null && (Number.isNaN(secs) ? 'Minutes and seconds go up to 59.' : tooFast(type, secs) ? 'That looks too fast for this race. Check the numbers.' : '');
  const good = bad ? null : secs;
  const rank = rankFor(type, division, good);
  const cuts = division && STANDARDS[type]?.[division];
  const set = (i: number) => (v: string) => setTime((t) => t.map((x, n) => (n === i ? v.replace(/\D/g, '') : x)) as [string, string, string]);
  const ok = !busy && !!name.trim() && !bad && /^\d{4}-\d\d-\d\d$/.test(date) && parse(date) <= midnight();

  const save = async () => {
    setBusy(true);
    if (division !== state.division) setDivision(division);
    const sent = await saveMedal({ id: old?.id ?? Crypto.randomUUID(), type, name: name.trim(), date, secs: good, rank, shown, race: race?.id ?? old?.race ?? null });
    setBusy(false);
    if (!sent) return;
    success();
    router.back();
  };
  const remove = () => ask('Remove this medal?', 'It leaves your race log and your profile.', [{ text: 'Remove', danger: true, onPress: () => { deleteMedal(old!); router.back(); } }]);

  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{old ? 'Your medal' : race ? 'You did it' : 'Add a race you’ve done'}</T>
        <Close />
      </View>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Medal type={type} rank={rank} size={120} />
        <T kind="heading">{RANKS[rank]}</T>
      </View>
      {race || old?.race ? <T style={{ textAlign: 'center' }}>{name}{race ? `, ${dateRange(race)}` : ''}</T> : (
        <>
          <Field label="Race name" value={name} onChangeText={setName} maxLength={50} returnKeyType="done" placeholder="Chicago Marathon" />
          <Chips items={KINDS} value={type} onChange={setType} />
          <DateField past value={date} onChange={setDate} />
        </>
      )}
      <View style={{ gap: 6 }}>
        <View style={s.pair}>
          {(['Hours', 'Minutes', 'Seconds'] as const).map((label, i) => (
            <Field key={label} label={label} value={time[i]} onChangeText={set(i)} keyboardType="number-pad" inputMode="numeric" maxLength={2} placeholder="0" />
          ))}
        </View>
        {bad ? <T kind="bold">{bad}</T> : <T kind="small">Leave the time empty if you don’t remember it.</T>}
      </View>
      {STANDARDS[type] ? (
        <View style={{ gap: 8 }}>
          <T kind="bold" style={{ fontSize: 15 }}>Compare my time with</T>
          <Chips items={FIELDS} value={division} onChange={choose} />
          <T kind="small">
            {cuts ? `Silver is ${clock(cuts[0])} or faster, gold ${clock(cuts[1])} and elite ${clock(cuts[2])}.` : 'Without a comparison you get a finisher medal.'}
            {type === 'hyrox' ? ' These are for racing Open on your own, so pick Don’t compare for doubles, relay or Pro.' : ''} Only you see this choice.
          </T>
        </View>
      ) : <T kind="small">Courses differ too much to compare times here. 3 finishes make silver and 10 make gold.</T>}
      <Row first title="Show on my profile" sub="Friends, your crews and anyone who can see your profile" left={<Check on={shown} />} checked={shown} onPress={() => setShown(!shown)} />
      <Button title={old ? 'Save' : 'Hang it up'} disabled={!ok} onPress={() => { save(); }} />
      {old && <Button quiet title="Remove this medal" onPress={remove} />}
    </Screen>
  );
}
