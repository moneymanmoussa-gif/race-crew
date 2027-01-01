import { Linking, View } from 'react-native';

import { Notice } from '@/components/notices';
import { Close } from '@/components/race-bits';
import { Button, Check, Chips, FIXED, Row, s, Screen, T } from '@/components/ui';
import { daysTo } from '@/lib/dates';
import { words } from '@/lib/news';
import { useAllowed } from '@/lib/push';
import { HOURS } from '@/lib/reminders';
import { mainRace, me } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Which notifications come to this phone, and when it reminds me to train. */
export default function NotificationsScreen() {
  const { state, setPush, setPushes, setRemind } = useStore();
  const allowed = useAllowed(), on = state.push === 'on', race = mainRace(state, me(state));
  // What they look like, with nobody's name: none of this happened.
  const examples = [
    { ...words({ kind: 'callout', who: 'A friend', race: race && !race.private && daysTo(race) > 0 ? race.name : 'your next race' })!, time: 'now' },
    { ...words({ kind: 'five', who: 'a friend', about: 'done' })!, time: '2h ago' },
  ];
  const quiet = <T kind="small">They never show what someone wrote, or the name of a private race. From 10 pm to 7 am they come without a sound.</T>;
  return (
    <Screen
      sheet
      header={
        <>
          <View style={s.between}>
            <T kind="title" color={FIXED.white} style={s.flex}>Notifications</T>
            <Close />
          </View>
          <View accessible accessibilityLabel="Two examples of notifications" style={{ gap: 8, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
            {examples.map((x) => <Notice key={x.title} said={x} time={x.time} />)}
          </View>
        </>
      }>
      {!on ? (
        <View style={{ gap: 12 }}>
          <T>Know right away when a friend calls you out, invites you, wants to train together or writes to you.</T>
          <Button title="Turn on notifications" onPress={() => { setPush(true); }} />
          {quiet}
        </View>
      ) : !allowed ? (
        <View style={{ gap: 12 }}>
          <T kind="heading">Your iPhone has them turned off</T>
          <T>Open Settings, tap Notifications and allow them for Race Crew.</T>
          <Button title="Open Settings" onPress={() => { Linking.openSettings().catch(() => {}); }} />
        </View>
      ) : (
        <View>
          <T kind="heading">Tell me about</T>
          <Row first title="Friends and invitations" sub="Friend requests, call-outs, plans, races, meetups and challenges" left={<Check on={state.pushAsks} />} checked={state.pushAsks} onPress={() => { setPushes(!state.pushAsks, state.pushCheers); }} />
          <Row title="Cheers" sub="High fives, comments, good luck messages and nudges" left={<Check on={state.pushCheers} />} checked={state.pushCheers} onPress={() => { setPushes(state.pushAsks, !state.pushCheers); }} />
          <View style={{ paddingTop: 8 }}>{quiet}</View>
        </View>
      )}
      <View style={{ gap: 8 }}>
        <T kind="heading">Remind me on training days</T>
        <Chips items={HOURS} value={state.remind === null ? '' : (String(state.remind) as '7')} onChange={(h) => { setRemind(h ? Number(h) : null); }} />
      </View>
      {on && <Button quiet title="Turn off on this phone" onPress={() => { setPush(false); }} />}
    </Screen>
  );
}
