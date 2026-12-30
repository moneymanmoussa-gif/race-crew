import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pitch } from '@/components/pitch';
import { DateTile } from '@/components/race-bits';
import { Bib, Button, CityField, Faces, Field, FIXED, Icon, IconButton, s, Screen, T, tap, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { DREAMS, firstRaces, planFit } from '@/lib/first-race';
import { getFirstName } from '@/lib/first-name';
import { farAway } from '@/lib/near';
import { committed, nameList } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Filter, Race } from '@/lib/types';

/** The first minute: what this is, your bib, what you’re training for, and a race to say yes to. */
export default function Welcome() {
  const { state, saveProfile, setStage, setParty } = useStore();
  const c = useColors(), inset = useSafeAreaInsets();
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
        <ScrollView contentContainerStyle={[w.pitch, { paddingTop: inset.top + 28, paddingBottom: inset.bottom + 20 }]}>
          <Pitch />
          <View style={{ gap: 12 }}>
            <Button title="Get started" onPress={() => setStep('bib')} />
            <T kind="small" color={FIXED.onBlue} style={{ textAlign: 'center' }}>This is a demo, so everyone in it is made up.</T>
          </View>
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
          {DREAMS.map(([key, label, ios, web]) => (
            <Pressable key={key} accessibilityRole="button" onPress={() => { tap(); setDream(key); setStep('race'); }} style={({ pressed }) => [w.dream, { borderColor: c.edge, backgroundColor: c.bg }, pressed && { opacity: 0.6 }]}>
              <View style={w.badge}><Icon ios={ios} web={web} size={24} color={FIXED.white} /></View>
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
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <DateTile race={race} mine={false} />
              <View style={s.flex}>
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
  pitch: { flexGrow: 1, justifyContent: 'space-between', gap: 28, paddingHorizontal: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dream: { flexGrow: 1, flexBasis: '45%', minHeight: 116, borderWidth: 1.5, borderRadius: 16, padding: 14, justifyContent: 'space-between', gap: 14 },
  badge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: FIXED.blue },
  pick: { borderWidth: 1.5, gap: 14 },
});
