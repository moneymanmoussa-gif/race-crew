import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { Bib, Button, s, Screen, success, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { planWeek } from '@/lib/plan';
import { findRace, firstName, friendsOf } from '@/lib/select';
import { sendText } from '@/lib/send-text';
import { planMessage } from '@/lib/social';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/types';

export default function SendPlan() {
  const { race: id, to } = useLocalSearchParams<{ race: string; to?: string }>();
  const { state, sendPlan, inviteTo, refresh } = useStore();
  // Someone may have said yes since the last look.
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const [picked, setPicked] = useState<string[]>(to ? [to] : []);
  const race = findRace(state, id);
  const mine = race && state.mine[race.id];
  if (!race || !mine) return <Screen sheet><View style={s.between}><T kind="title">Send a plan</T><Close /></View><T>Commit to a race first, then you can send its plan.</T></Screen>;
  // A private race: whoever added it invites people by sending the plan. Anyone else can only send it to people already on it.
  const closed = race.private && !race.mine;
  const friends = friendsOf(state).map((person) => {
    const on = person.races.find((x) => x.race === race.id && x.stage > 0);
    const same = on?.level === mine.level;
    const sent = state.sent.some((x) => x.to === person.id && x.race === race.id);
    return { person, off: same || sent || (closed && !on), note: closed && !on ? 'Not on this private race' : same ? 'Already on this plan with you' : sent ? 'Sent' : on ? `On this race, ${LEVELS[on.level].toLowerCase()} plan` : `From ${person.home}` };
  });
  const ready = picked.filter((p) => friends.some((x) => x.person.id === p && !x.off));
  const send = async () => {
    const sent = sendPlan(race.id, ready);
    success();
    if (await sent) router.back();
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Send your plan</T>
        <Close />
      </View>
      <Bib race={race.name} name="Train with me" size={48} foot={`${LEVELS[mine.level]} plan · ${toGo(race)}`} />
      <T>{planWeek(race, mine.level).sessions.length} sessions a week. Friends who say yes join you on this race with the same plan, and you see each other’s check-ins.</T>
      {friends.length > 0 && <FriendPicker choices={friends} picked={ready} onChange={setPicked} />}
      {friends.length > 0 && (
        <Button
          disabled={!ready.length} onPress={send}
          title={ready.length === 1 ? `Send to ${firstName(friends.find((x) => x.person.id === ready[0])!.person)}` : ready.length ? `Send to ${ready.length} friends` : 'Pick who to send it to'}
        />
      )}
      {!friends.length && <Button title="Add a friend" onPress={() => router.replace('/add-friend')} />}
      {!closed && <Button quiet title="Send it as a message" onPress={() => { sendText(planMessage(race, mine.level, state.code, state.units)).then((sent) => { if (sent) inviteTo(race); }); }} />}
      <T kind="small">{race.private ? `This race is private.${closed ? '' : ' Sending the plan invites them to it, and a message shows its name.'}` : 'A message works for friends who don’t have the app yet.'}</T>
    </Screen>
  );
}
