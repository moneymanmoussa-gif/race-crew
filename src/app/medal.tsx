import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { checkLine } from '@/components/medals';
import { Close } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { openShare } from '@/components/training';
import { Button, Check, Chips, Field, Row, s, Screen, success, T } from '@/components/ui';
import { ask, tell } from '@/lib/ask';
import { dateRange, iso, midnight, parse } from '@/lib/dates';
import { usePhotos, useSetPhoto } from '@/lib/medal-photos';
import { canCheck, clock, RANKS, rankFor, STANDARDS, tooFast, toSecs } from '@/lib/medals';
import { getPhoto } from '@/lib/photo';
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
  const [division, choose] = useState<Division>(() =>
    // Opening an old medal must not change what it was compared with.
    old ? ([state.division, 'm', 'w', ''] as const).find((d) => rankFor(old.type, d, old.secs) === old.goal) ?? '' : state.division);
  const [shown, setShown] = useState(old?.shown ?? !race?.private);
  const [busy, setBusy] = useState(false);
  const photos = usePhotos(), setPhoto = useSetPhoto();
  /** A photo for a medal that is not saved yet, as base64 */
  const [fresh, setFresh] = useState('');
  const photo = old ? photos[old.id] : fresh && `data:image/jpeg;base64,${fresh}`;

  const secs = toSecs(time);
  const bad = secs !== null && (Number.isNaN(secs) ? 'Minutes and seconds go up to 59.' : tooFast(type, secs) ? 'That looks too fast for this race. Check the numbers.' : '');
  const good = bad ? null : secs;
  const aim = race && state.mine[race.id]?.aim;
  const goal = rankFor(type, division, good);
  const same = !!old && old.type === type && old.name === name.trim() && old.date === date && old.secs === good && old.goal === goal;
  const rank = same && old.verified ? old.rank : goal;
  const needsCheck = goal > 2 && !(same && (old.verified || old.waiting));
  const cuts = division && STANDARDS[type]?.[division];
  const set = (i: number) => (v: string) => setTime((t) => t.map((x, n) => (n === i ? v.replace(/\D/g, '') : x)) as [string, string, string]);
  const ok = !busy && !!name.trim() && !bad && /^\d{4}-\d\d-\d\d$/.test(date) && parse(date) <= midnight();

  const save = async () => {
    setBusy(true);
    if (division !== state.division) setDivision(division);
    const id = old?.id ?? Crypto.randomUUID();
    const sent = await saveMedal({ id, type, name: name.trim(), date, secs: good, goal, shown, race: race?.id ?? old?.race ?? null });
    setBusy(false);
    if (!sent) return;
    if (fresh) await setPhoto(id, fresh);
    success();
    if (needsCheck && !same) router.replace({ pathname: '/check', params: { id } });
    // Just finished it: show the medal off right away.
    else if (raceId && !old && !race?.private) router.replace({ pathname: '/share', params: { medal: id, done: '1' } });
    else router.back();
  };
  const remove = () => ask('Remove this medal?', 'It leaves your race log and your profile.', [{ text: 'Remove', danger: true, onPress: () => { deleteMedal(old!); setPhoto(old!.id, ''); router.back(); } }]);
  const use = (jpeg: string) => { if (old) setPhoto(old.id, jpeg); else setFresh(jpeg); };
  const take = async (from: 'library' | 'camera') => {
    try {
      const jpeg = await getPhoto(from, 'medal');
      if (jpeg) { use(jpeg); success(); }
    } catch (e) {
      console.warn('Could not use that photo', e);
      tell('That photo didn’t work', 'Please try another one.');
    }
  };
  const pickPhoto = () => {
    // A browser offers the camera by itself.
    if (Platform.OS === 'web') { take('library'); return; }
    ask('A photo of the real medal', 'Lay it flat in good light, and fill the square with it.', [{ text: 'Take a photo', onPress: () => { take('camera'); } }, { text: 'Choose a photo', onPress: () => { take('library'); } }]);
  };

  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{old ? 'Your medal' : race ? 'You did it' : 'Add a race you’ve done'}</T>
        <Close />
      </View>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <RaceMedal photo={photo || undefined} type={type} name={name} date={date} city={race?.city} rank={rank} size={168} strap={0.36} style={{ marginTop: -8 }} />
        <T kind="heading">{RANKS[rank]}{needsCheck ? ', once it’s checked' : ''}</T>
        {same && !!checkLine(old) && !needsCheck && <T kind="small">{checkLine(old)}</T>}
        {needsCheck && <T style={{ textAlign: 'center' }}>{same && old.note ? `${checkLine(old)}. ` : ''}We match gold and elite times to the official result. Until then it hangs as silver.</T>}
        {same && old.verified && <T kind="small" style={{ textAlign: 'center' }}>If you change the race or the time, it needs a new check.</T>}
      </View>
      <View style={s.pair}>
        <Button quiet style={s.flex} title={photo ? 'Change the photo' : 'Use a photo of the real medal'} onPress={pickPhoto} />
        {!!photo && <Button quiet style={s.flex} title="Use the drawing" onPress={() => use('')} />}
      </View>
      {!!photo && <T kind="small">The photo stays on your phone. Your friends see the drawing, unless you send them a picture with it on.</T>}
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
        {bad ? <T kind="bold">{bad}</T> : aim && good ? <T kind="bold">{good <= aim ? `You beat your ${clock(aim)} goal${good < aim ? ` by ${clock(aim - good).replace(/^0:0?/, '')}` : ''}!` : `Your goal was ${clock(aim)}.`}</T> : <T kind="small">Leave the time empty if you don’t remember it.</T>}
      </View>
      {STANDARDS[type] ? (
        <View style={{ gap: 8 }}>
          <T kind="bold" style={{ fontSize: 15 }}>Compare my time with</T>
          <Chips items={FIELDS} value={division} onChange={choose} />
          <T kind="small">
            {cuts ? `Silver is ${clock(cuts[0])} or faster, gold ${clock(cuts[1])} and elite ${clock(cuts[2])}.` : 'Without a comparison you get a finisher medal.'}
            {type === 'hyrox' ? ' These are for racing Open on your own, so pick Don’t compare for doubles, relay or Pro.' : ''} {state.comparable ? 'People who compare with you see this choice.' : 'Only you see this choice.'}
          </T>
        </View>
      ) : <T kind="small">Courses differ too much to compare times here. 3 finishes make silver, and 10 checked finishes make gold.</T>}
      {same && canCheck(old) && <Button title={old.note ? 'Send my result again' : 'Get my result checked'} onPress={() => router.replace({ pathname: '/check', params: { id: old.id } })} />}
      <Row first title="Show on my profile" sub={race?.private ? 'This race is private. Showing the medal shows its name to your friends and race crews.' : 'Your friends and your race crews see it'} left={<Check on={shown} />} checked={shown} onPress={() => setShown(!shown)} />
      <Button quiet={same && canCheck(old)} title={old ? 'Save' : 'Hang it up'} disabled={!ok} onPress={() => { save(); }} />
      {old && same && <Button quiet title="Share a picture" onPress={() => openShare({ medal: old.id })} />}
      {old && <Button quiet title="Remove this medal" onPress={remove} />}
    </Screen>
  );
}
