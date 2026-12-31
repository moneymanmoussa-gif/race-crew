import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AskCard, FriendButton, openPerson, shareCode } from '@/components/friend-bits';
import { MiniGold, openGolden } from '@/components/golden';
import { Close } from '@/components/race-bits';
import { Avatar, Bib, Button, Field, FIXED, Row, s, Screen, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { goldenLeft } from '@/lib/golden';
import { myRaces } from '@/lib/select';
import { useStore } from '@/lib/store';

export default function AddFriend() {
  const { state, addFriend, refresh } = useStore();
  // Someone may have said yes since the last look.
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    if (await addFriend(code)) setCode('');
    setBusy(false);
  };
  const shared = (id: string) => myRaces(state).filter((r) => state.people.find((p) => p.id === id)?.races.some((x) => x.race === r.id));
  const maybe = state.people.filter((p) => !p.friend && !state.asks.some((a) => a.id === p.id))
    .map((person) => ({ person, races: shared(person.id) })).filter((x) => x.races.length).slice(0, 12);
  return (
    <Screen
      sheet
      header={
        <>
          <View style={s.between}>
            <T kind="title" color={FIXED.white}>Add a friend</T>
            <Close />
          </View>
          <Bib race="Your friend code" name={state.code || '…'} foot="Friends type this in to find you" />
        </>
      }>
      <Button title="Send my code" disabled={!state.code} onPress={() => shareCode(state.code)} />
      {goldenLeft(state) > 0 && <Row first left={<MiniGold />} title="Give someone a golden bib" sub="You only get three. For someone who isn’t on Race Crew yet." onPress={openGolden} />}
      {state.asks.map((a) => <AskCard key={a.id} ask={a} />)}
      <View style={{ gap: 6 }}>
        <T kind="heading">Got a friend’s code?</T>
        <View style={s.pair}>
          <Field placeholder="Friend’s code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={10} onSubmitEditing={add} returnKeyType="done" />
          <Button title="Add" disabled={busy} onPress={add} />
        </View>
      </View>
      {!!maybe.length && (
        <View>
          <T kind="heading">On your races</T>
          {maybe.map(({ person, races }, i) => (
            <View key={person.id} style={[s.between, { gap: 8 }]}>
              <View style={s.flex}>
                <Row first={!i} title={person.name} sub={races.map((r) => r.name).join(', ')} left={<Avatar person={person} />} right={null} onPress={() => openPerson(person.id)} />
              </View>
              <FriendButton person={person} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
