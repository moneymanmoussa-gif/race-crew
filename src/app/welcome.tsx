import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoldBib, NIGHT } from '@/components/golden';
import { Pitch } from '@/components/pitch';
import { DateTile } from '@/components/race-bits';
import { RaceMedal, wonAt } from '@/components/race-medal';
import { Avatar, Bib, Button, CityField, Faces, Field, FIXED, Icon, IconButton, s, Screen, T, tap, useColors } from '@/components/ui';
import { tell } from '@/lib/ask';
import { explain, LIVE } from '@/lib/backend';
import { isPast } from '@/lib/dates';
import { DREAMS, firstRaces, planFit } from '@/lib/first-race';
import { getFirstName } from '@/lib/first-name';
import { farAway, kmFrom } from '@/lib/near';
import { DEMO_CODE, DEMO_GOLD } from '@/lib/sample';
import { committed, findRace, firstName, listNames } from '@/lib/select';
import { useStore } from '@/lib/store';
import { ADULT, readAge } from '@/lib/terms';
import type { Inviter, Race, RaceType } from '@/lib/types';

/** The first minute: what this is, your bib, who invited you, what you’re training for, and a race to say yes to. */
export default function Welcome() {
  const { state, saveProfile, setStage, setParty, whoInvited, acceptInvite, turnAway } = useStore();
  const c = useColors(), inset = useSafeAreaInsets(), { height, width } = useWindowDimensions();
  // People who signed in have seen the pitch already.
  const [step, setStep] = useState<'pitch' | 'bib' | 'invited' | 'dream' | 'race'>(LIVE ? 'bib' : 'pitch');
  const [name, setName] = useState(getFirstName);
  const [home, setHome] = useState('Denver');
  const [age, setAge] = useState('');
  const [code, setCode] = useState('');
  const [from, setFrom] = useState<Inviter | null>(null);
  const [dream, setDream] = useState<RaceType | 'all'>('all');
  const [busy, setBusy] = useState(false);

  const finish = async (race?: Race) => {
    setBusy(true);
    if (await saveProfile({ name: name.trim(), home })) {
      if (from) await acceptInvite(from, code);
      if (race) { setParty(race.id); await setStage(race.id, 1); }
    }
    setBusy(false);
  };

  // The races whoever invited me asked me to
  const theirs = (from?.races ?? []).map((id) => findRace(state, id)).filter((r): r is Race => !!r && !isPast(r));
  const years = readAge(age);
  const next = async () => {
    if (years === null) return tell('Check your age', 'Type it as a number, like 27.');
    if (years < ADULT) {
      tell('Race Crew is for adults', `It’s for people ${ADULT} and over, so we can’t make an account for you.`);
      return turnAway();
    }
    if (!code.trim()) { setFrom(null); return setStep('dream'); }
    setBusy(true);
    try {
      const who = await whoInvited(code);
      setFrom(who);
      if (!who) tell('No one has that code', 'Check it with your friend, or clear it and add them later.');
      else setStep(who.gold || who.races.some((id) => { const r = findRace(state, id); return r && !isPast(r); }) ? 'invited' : 'dream');
    } catch (e) { tell('We couldn’t check that code', explain(e)); }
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
        <View style={s.pair}>
          <View style={{ flex: 2 }}><Field label="Your first name" value={name} onChangeText={setName} placeholder="First name" maxLength={24} autoComplete="given-name" returnKeyType="done" /></View>
          <View style={{ flex: 1 }}><Field label="Your age" value={age} onChangeText={setAge} placeholder="Age" maxLength={3} keyboardType="number-pad" autoComplete="off" /></View>
        </View>
        <T kind="small">We only use your age to check you’re {ADULT} or older. We don’t save it or show it to anyone.</T>
        <CityField label="Home city" value={home} onChange={setHome} />
        <T kind="small">Your city puts you on your friends’ maps, and nobody else’s. We never ask for your exact location.</T>
        <Field label="Did a friend invite you?" value={code} onChangeText={setCode} placeholder="Their friend code, if you have one" maxLength={10} autoCapitalize="characters" autoCorrect={false} autoComplete="off" returnKeyType="done" />
        {!LIVE && <T kind="small">This is a demo. To see how an invite looks, type {DEMO_CODE}, or {DEMO_GOLD} for a golden bib.</T>}
        <Button title="Next" disabled={!name.trim() || !age.trim() || busy} onPress={next} />
      </Screen>
    );

  const card = (race: Race, km: number | null, yes: string) => {
    const friends = committed(state, race.id).filter((m) => m.person.friend && m.person.id !== from?.id).map((m) => m.person);
    const people = [...(from?.races.includes(race.id) ? [from] : []), ...friends], names = people.map(firstName);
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
        {!!people.length && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Faces people={people} size={26} /><T kind="small" style={s.flex}>{listNames(names)} {names.length > 1 ? 'are' : 'is'} in</T></View>}
        <Button title={yes} disabled={busy} onPress={() => { finish(race); }} />
      </View>
    );
  };

  if (step === 'invited' && from)
    return (
      <Screen
        tone={from.gold ? NIGHT : undefined}
        header={from.gold ? (
          <>
            <Back onPress={() => setStep('bib')} />
            <T kind="hero" color="#ffd257">You got a golden bib.</T>
            <View style={{ alignItems: 'center', paddingVertical: 6 }}><GoldBib n={from.gold} name={name.trim() || 'You'} by={firstName(from)} width={Math.min(width - 48, 340)} shine /></View>
            <T color={FIXED.onBlue}>{firstName(from)} only gets three of these to give away, ever. You’re friends from the start, and friends see your name in gold for a year.</T>
          </>
        ) : (
          <>
            <Back onPress={() => setStep('bib')} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar person={from} size={76} />
              <T kind="hero" color={FIXED.white} style={s.flex}>{firstName(from)} saved you a spot.</T>
            </View>
            <T color={FIXED.onBlue}>Say yes and you’ll train for the same race, counting down together.</T>
          </>
        )}>
        {from.gold && !!theirs.length && <T kind="heading">{firstName(from)} is doing this one</T>}
        {theirs.map((race) => card(race, kmFrom(home, race), 'I’m in too'))}
        <Button quiet={!!theirs.length} title={theirs.length ? 'See other races' : 'Pick a race'} disabled={busy} onPress={() => setStep('dream')} />
      </Screen>
    );

  if (step === 'dream')
    return (
      <Screen header={<><Back onPress={() => setStep(theirs.length || from?.gold ? 'invited' : 'bib')} /><T kind="hero" color={FIXED.white}>What’s the dream?</T><T color={FIXED.onBlue}>Pick one to see races you could do.</T></>}>
        <View style={w.grid}>
          {DREAMS.map(([key, label, like]) => (
            <Pressable key={key} accessibilityRole="button" onPress={() => { tap(); setDream(key); setStep('race'); }} style={({ pressed }) => [w.dream, { borderColor: c.edge, backgroundColor: c.bg }, pressed && { opacity: 0.6 }]}>
              <RaceMedal {...wonAt(like)} rank={3} size={79} strap={0.1} label="" />
              <View>
                <T kind="sub">{label}</T>
                <T kind="small">Like {like.name}</T>
              </View>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Not sure yet" onPress={() => { tap(); setDream('all'); setStep('race'); }} style={({ pressed }) => [w.dream, { borderColor: c.edge, backgroundColor: c.bg }, pressed && { opacity: 0.6 }]}>
            <View style={w.any}><Icon ios="map.fill" web="map" size={44} color={c.blue} /></View>
            <View>
              <T kind="sub">Not sure yet</T>
              <T kind="small">Show me some near home</T>
            </View>
          </Pressable>
        </View>
      </Screen>
    );

  const picks = firstRaces(state, home, dream);
  return (
    <Screen header={<><Back onPress={() => setStep('dream')} /><T kind="hero" color={FIXED.white}>Say you’re in.</T><T color={FIXED.onBlue}>{picks.length ? `Races you still have time to train for, the nearest to ${home} first.` : 'New dates for these come out soon.'}</T></>}>
      {picks.map(({ race, km }) => card(race, km, 'I’m in'))}
      <Button quiet title={picks.length ? 'I’ll choose later' : 'Show me the map'} disabled={busy} onPress={() => { finish(); }} />
    </Screen>
  );
}

const Back = ({ onPress }: { onPress: () => void }) => <View style={{ alignSelf: 'flex-start' }}><IconButton ios="chevron.left" web="chevron_left" label="Back" onPress={onPress} /></View>;

const w = StyleSheet.create({
  pitch: { flexGrow: 1, paddingHorizontal: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dream: { flexGrow: 1, flexBasis: '45%', minHeight: 116, borderWidth: 1.5, borderRadius: 16, padding: 14, justifyContent: 'space-between', gap: 14 },
  any: { flexGrow: 1, justifyContent: 'center', minHeight: 79 },
  pick: { borderWidth: 1.5, gap: 14 },
  // From the top edge of the card
  hang: { position: 'absolute', right: 12, top: -1.5 },
});
