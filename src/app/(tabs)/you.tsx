import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { GearList, RaceRow, SampleNote } from '@/components/race-bits';
import { Bib, Button, CityField, Field, Row, Screen, T, useColors } from '@/components/ui';
import { VisibilityChoice } from '@/components/visibility';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { gearFor, gearKey, myRaces, nextRace } from '@/lib/select';
import { useStore } from '@/lib/store';

export default function YouScreen() {
  const { state, saveProfile, setBlock, signOut, deleteAccount, refresh } = useStore();
  const c = useColors();
  const [draft, setDraft] = useState(state.name);
  useEffect(() => setDraft(state.name), [state.name]);
  const next = nextRace(state);
  const races = myRaces(state);
  const bib = next && state.mine[next.id].bib;
  const name = state.name || 'You';

  const saveName = () => {
    if (!draft.trim()) setDraft(state.name);
    else if (draft.trim() !== state.name) saveProfile({ name: draft.trim() }).then((ok) => { if (!ok) setDraft(state.name); });
  };
  const remove = () =>
    ask(LIVE ? 'Delete your account?' : 'Start over?', LIVE ? 'Your profile, races, check-ins and posts are removed for good. Apple will ask you to confirm it’s you.' : 'This clears the demo on this phone.', [
      { text: LIVE ? 'Delete my account' : 'Start over', danger: true, onPress: () => { deleteAccount(); } },
    ]);

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={<Bib race={next?.name ?? 'No race yet'} name={bib || name} foot={[bib && name, state.home, next && toGo(next)].filter(Boolean).join(' · ')} />}>
      <Field label="Your name" value={draft} onChangeText={setDraft} onBlur={saveName} maxLength={24} autoComplete="given-name" returnKeyType="done" />
      <CityField label="Home city" value={state.home} onChange={(home) => { saveProfile({ home }); }} />
      {LIVE && <VisibilityChoice open={state.open} onChange={(open) => { saveProfile({ open }); }} />}
      <View>
        <T kind="heading">My races</T>
        {races.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        {!races.length && <T kind="small">None yet. Tap a bib on the map.</T>}
      </View>
      {next && (
        <View>
          <T kind="heading">Gear for {next.name}</T>
          <T kind="small">{gearFor(state, next).filter((g) => state.gear[gearKey(next.id, g)]).length} of {gearFor(state, next).length} sorted</T>
          <GearList race={next} />
        </View>
      )}
      {!!state.blocked.length && (
        <View>
          <T kind="heading">Blocked people</T>
          {state.blocked.map((b, i) => (
            <Row key={b.id} first={!i} title={b.name} right={<Button quiet title="Unblock" onPress={() => { setBlock(b.id, b.name, false); }} />} />
          ))}
        </View>
      )}
      <View>
        <T kind="heading">{LIVE ? 'Account' : 'About'}</T>
        <Row first title="Rules and privacy" onPress={() => router.push('/rules')} />
        {LIVE && <Row title="Sign out" onPress={() => { signOut(); }} right={null} />}
        <Row title={LIVE ? 'Delete my account' : 'Start the demo over'} onPress={remove} right={<T kind="bold" color={c.red}>{LIVE ? 'Delete' : 'Reset'}</T>} />
      </View>
      <SampleNote />
    </Screen>
  );
}
