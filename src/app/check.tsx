import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { Button, Chips, Field, s, Screen, success, T } from '@/components/ui';
import { tell } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { clock, isResultLink, RANKS, rankFor, readDate, STANDARDS, typeDate } from '@/lib/medals';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Division } from '@/lib/types';

/** Send a medal to be matched with the official result. */
export default function CheckResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, checkMedal } = useStore();
  const [medal] = useState(() => state.medals.find((m) => m.id === id));
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [bib, setBib] = useState(medal?.race ? (state.mine[medal.race]?.bib ?? '') : '');
  const [field, setField] = useState<Division>(() => (medal && ([state.division, 'm', 'w'] as const).find((d) => rankFor(medal.type, d, medal.secs) === medal.goal)) || '');
  const [busy, setBusy] = useState(false);
  if (!medal) return <Screen sheet><View style={s.between}><T kind="title">Check a result</T><Close /></View><T>This medal is no longer in your log.</T></Screen>;

  const timed = !!STANDARDS[medal.type];
  const goal = medal.goal && medal.goal > 2 ? medal.goal : medal.rank;
  const birth = readDate(born);
  const badLink = link.trim().length > 8 && !isResultLink(link);
  const ok = !busy && isResultLink(link) && name.trim().length > 1 && !!birth && !!bib.trim() && (!timed || !!field);
  const save = async () => {
    setBusy(true);
    const sent = await checkMedal(medal.id, { link: link.trim(), name: name.trim(), born: birth, bib: bib.trim(), field: timed ? field : '' });
    setBusy(false);
    if (!sent) return;
    success();
    tell('Sent for checking', LIVE ? 'Your medal changes as soon as it’s matched.' : 'This is the demo, so nobody will check it.');
    router.back();
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{medal.goal && medal.goal > 2 ? `Prove your ${medal.goal === 4 ? 'elite time' : 'gold'}` : 'Check your result'}</T>
        <Close />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <RaceMedal {...medal} city={findRace(state, medal.race ?? '')?.city} rank={goal} size={84} strap={0.2} />
        <View style={s.flex}>
          <T kind="heading">{medal.name}</T>
          <T>{[clock(medal.secs), RANKS[goal]].filter(Boolean).join(' · ')}</T>
        </View>
      </View>
      <T>We compare these with the official result. Enter them exactly as they were on your race entry.</T>
      <View style={{ gap: 6 }}>
        <Field label="Link to your official result" value={link} onChangeText={setLink} placeholder="https://" keyboardType="url" inputMode="url" autoCapitalize="none" autoCorrect={false} maxLength={500} />
        <T kind={badLink ? 'bold' : 'small'}>{badLink ? 'That isn’t a link to a result. Copy the whole address.' : 'Find yourself on the race’s results page, then copy the address.'}</T>
      </View>
      <Field label="Full name on the result" value={name} onChangeText={setName} autoComplete="name" autoCapitalize="words" autoCorrect={false} maxLength={80} />
      <View style={s.pair}>
        <Field label="Birth date" value={born} onChangeText={(v) => setBorn(typeDate(v))} placeholder="MM/DD/YYYY" keyboardType="number-pad" inputMode="numeric" maxLength={10} />
        <Field label="Bib number" value={bib} onChangeText={setBib} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
      </View>
      {born.length === 10 && !birth && <T kind="bold">That birth date doesn’t exist. Use month, day, year.</T>}
      {timed && (
        <View style={{ gap: 8 }}>
          <T kind="bold" style={{ fontSize: 15 }}>I raced in the</T>
          <Chips items={[['m', 'Men’s field'], ['w', 'Women’s field']] as const} value={field as 'm' | 'w'} onChange={setField} />
        </View>
      )}
      <Button title="Send for checking" disabled={!ok} onPress={() => { save(); }} />
      <T kind="small">Only the people who run Race Crew see this. Your full name and birth date are erased once it’s decided, and everyone else just sees a verified tick.</T>
    </Screen>
  );
}
