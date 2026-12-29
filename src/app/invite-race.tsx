import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { Bib, Button, s, Screen, success, T } from '@/components/ui';
import { ask } from '@/lib/ask';
import { dateRange } from '@/lib/dates';
import { toInvite } from '@/lib/private';
import { findRace, firstName } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Ask friends to a private race I added. */
export default function InviteRace() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state, inviteRace, openRace } = useStore();
  const [picked, setPicked] = useState<string[]>([]);
  const race = findRace(state, id);
  if (!race?.private || !race.mine) return <Screen sheet><View style={s.between}><T kind="title">Invite friends</T><Close /></View><T>Only the person who added a private race can invite people to it.</T></Screen>;
  const friends = toInvite(state, race);
  const ready = picked.filter((p) => friends.some((x) => x.person.id === p && !x.off));
  const send = async () => {
    const sent = inviteRace(race.id, ready);
    success();
    if (await sent) router.back();
  };
  const open = () => ask('Show this race to everyone?', 'Everyone on Race Crew will see it, with its details, and can join. You can’t make it private again.', [{ text: 'Show it to everyone', onPress: () => { openRace(race.id); router.back(); } }]);
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Invite friends</T>
        <Close />
      </View>
      <Bib race={race.name} name="You’re invited" size={48} foot={`${dateRange(race)} · ${race.city}`} />
      <T>Only the friends you pick can see this race. They can’t invite anyone else.</T>
      {friends.length ? (
        <>
          <FriendPicker choices={friends} picked={ready} onChange={setPicked} />
          <Button
            disabled={!ready.length} onPress={() => { send(); }}
            title={ready.length === 1 ? `Invite ${firstName(friends.find((x) => x.person.id === ready[0])!.person)}` : ready.length ? `Invite ${ready.length} friends` : 'Pick who to invite'}
          />
        </>
      ) : <Button title="Add a friend" onPress={() => router.replace('/add-friend')} />}
      <Button quiet title="Show it to everyone instead" onPress={open} />
    </Screen>
  );
}
