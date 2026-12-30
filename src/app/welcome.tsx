import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pitch } from '@/components/pitch';
import { DateTile } from '@/components/race-bits';
import { RaceMedal, wonAt } from '@/components/race-medal';
import { Bib, Button, CityField, Faces, Field, FIXED, IconButton, s, Screen, T, tap, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { DREAMS, firstRaces, planFit } from '@/lib/first-race';
import { getFirstName } from '@/lib/first-name';
import { farAway } from '@/lib/near';
import { committed, nameList } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Filter, Race, RaceType } from '@/lib/types';

/** What the medals on the dream page show. The others have a drawing for their kind of race. */
const DREAMT: Partial<Record<Filter, string>> = { half: 'Harbor', marathon: 'City', ultra: 'Summit' };

/** The first minute: what this is, your bib, what you’re training for, and a race to say yes to. */
export default function Welcome() {
  const { state, saveProfile, setStage, setParty } = useStore();
  const c = useColors(), inset = useSafeAreaInsets(), { height } = useWindowDimensions();
  // People who signed in have seen the pitch already.
  const [step, setStep] = useState<'pitch' | 'bib' | 'dream' | 'race'>(LIVE ? 'bib' : 'pitch');
  const [name, setName] = useState(getFirstName);
  const [home, setHome] = useState('Denver');
  const [dream, setDream] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);

  const finish = async (race?: Race) => {
    setBusy(true);
    if (await saveProfile({ name: name.trim(), home })) {
      if (race) { setParty(race.id); await setStage(race.id, 1); }
    }
    setBusy(false);
  };

  if (step === 'pitch')
    return (
      <View style={[s.flex, { backgroundColor: FIXED.blue }]}>
        <ScrollView contentContainerStyle={[w.pitch, { paddingBottom: inset.bottom + 20 }]}>
          <Pitch above={inset.top + Math.min(140, Math.max(0, height - inset.top - 700) * 0.8)}>
            <View style={{ gap: 12, paddingTop: 14 }}>
              <Button title="Get started" onPress={() => setStep('bib')} />
              <T kind="small" color={FIXED.onBlue} style={{ textAlign: 'center' }}>This is a demo, so everyone in it is made up.</T>
            </View>
          </Pitch>
        </ScrollView>
      </View>
    );

  if (step === 'bib')
    return (
      <Screen
        header={
          <>
            <T kind="hero" color={FIXED.white} style={{ paddingTop: 8 }}>Make your bib.</T>
            <Bib race="Your next race" name={name.trim() || 'You'} foot={home} />
          </>
        }>
        <Field label="Your first name" value={name} onChangeText={setName} placeholder="First name" maxLength={24} autoComplete="given-name" returnKeyType="done" />
        <CityField label="Home city" value={home} onChange={setHome} />
        <T kind="small">Your city puts you on your friends’ maps, and nobody else’s. We never ask for your exact location.</T>
        <Button title="Next" disabled={!name.trim()} onPress={() => setStep('dream')} />
      </Screen>
    );

  if (step === 'dream')
    return (
      <Screen header={<><Back onPress={() => setStep('bib')} /><T kind="hero" color={FIXED.white}>What’s the dream?</T><T color={FIXED.onBlue}>Pick one to see races you could do.</T></>}>
        <View style={w.grid}>
          {DREAMS.map(([key, label]) => (
            <Pressable key={key} accessibilityRole="button" onPress={() => { tap(); setDream(key); setStep('race'); }} style={({ pressed }) => [w.dream, { borderColor: c.edge, backgroundColor: c.bg }, pressed && { opacity: 0.6 }]}>
              <RaceMedal type={key === 'tri' ? 'mid' : key as RaceType} name={DREAMT[key] ?? ''} date="2027" rank={3} size={82} strap={0.1} label="" />
              <T kind="sub">{label}</T>
            </Pressable>
          ))}
        </View>
        <Button quiet title="Not sure yet" onPress={() => { setDream('all'); setStep('race'); }} />
      </Screen>
    );

  const picks = firstRaces(state, home, dream);
  return (
    <Screen header={<><Back onPress={() => setStep('dream')} /><T kind="hero" color={FIXED.white}>Say you’re in.</T><T color={FIXED.onBlue}>{picks.length ? `Races you still have time to train for, the nearest to ${home} first.` : 'New dates for these come out soon.'}</T></>}>
      {picks.map(({ race, km }) => {
        const friends = committed(state, race.id).filter((m) => m.person.friend).map((m) => m.person);
        return (
          <View key={race.id} style={[s.card, w.pick, { borderColor: c.edge }]}>
            <RaceMedal {...wonAt(race)} rank={1} size={78} strap={0.24} label="" style={w.hang} />
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <DateTile race={race} mine={false} />
              <View style={[s.flex, { paddingRight: 78 }]}>
                <T kind="sub">{race.name}</T>
                <T kind="small">{[race.city, km !== null && farAway(km, state.units)].filter(Boolean).join(' · ')}</T>
                <T kind="small" color={c.blue} style={{ fontWeight: '600' }}>{planFit(race, state.level)}</T>
              </View>
            </View>
            {!!friends.length && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Faces people={friends} size={26} /><T kind="small">{nameList(committed(state, race.id).filter((m) => m.person.friend))} {friends.length > 1 ? 'are' : 'is'} in</T></View>}
            <Button title="I’m in" disabled={busy} onPress={() => { finish(race); }} />
          </View>
        );
      })}
      <Button quiet title={picks.length ? 'I’ll choose later' : 'Show me the map'} disabled={busy} onPress={() => { finish(); }} />
    </Screen>
  );
}

const Back = ({ onPress }: { onPress: () => void }) => <View style={{ alignSelf: 'flex-start' }}><IconButton ios="chevron.left" web="chevron_left" label="Back" onPress={onPress} /></View>;

const w = StyleSheet.create({
  pitch: { flexGrow: 1, paddingHorizontal: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dream: { flexGrow: 1, flexBasis: '45%', minHeight: 116, borderWidth: 1.5, borderRadius: 16, padding: 14, justifyContent: 'space-between', gap: 14 },
  pick: { borderWidth: 1.5, gap: 14 },
  // From the top edge of the card
  hang: { position: 'absolute', right: 12, top: -1.5 },
});
