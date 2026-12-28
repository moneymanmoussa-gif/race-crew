import { router } from 'expo-router';
import { View } from 'react-native';

import { ask } from '@/lib/ask';
import { findPerson, firstName, ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { goingLine, hour, isToday, meetAsks, meetTitle, meetWaiting, myMeets, when } from '@/lib/together';
import type { Meet } from '@/lib/types';
import { Bib, Button, s, success, T, useColors } from './ui';

/** A friend asks me to train with them, shown as a race bib. */
export function MeetAsks() {
  const { state, answerMeet } = useStore();
  const c = useColors();
  return (
    <>
      {meetAsks(state).map((m) => {
        const host = findPerson(state, m.host)!;
        return (
          <View key={m.id} style={[s.card, { backgroundColor: c.soft, gap: 14 }]}>
            <View>
              <T kind="bold">{firstName(host)} invited you to a {meetTitle(m).toLowerCase()}</T>
              {m.size > 1 && <T>{goingLine(m)}.</T>}
            </View>
            <Bib race={`${meetTitle(m)} with ${firstName(host)}`} name={hour(m.time)} size={40} foot={when(m).split(' at ')[0]} />
            <View>
              <T kind="bold">{m.place}</T>
              {!!m.note && <T>“{m.note}”</T>}
            </View>
            <View style={s.pair}>
              <Button style={s.flex} title="I’m going" onPress={() => { answerMeet(m.id, true); success(); }} />
              <Button style={[s.flex, { backgroundColor: c.bg }]} quiet title="Can’t make it" onPress={() => { answerMeet(m.id, false); }} />
            </View>
            <T kind="small">Everyone going sees your name.</T>
          </View>
        );
      })}
    </>
  );
}

export function MeetCard({ meet: m }: { meet: Meet }) {
  const { state, answerMeet, cancelMeet } = useStore();
  const c = useColors();
  const waiting = meetWaiting(state, m), mine = m.host === ME;
  const drop = () =>
    mine ? ask('Call it off?', 'It disappears for everyone you asked, so let them know.', [{ text: 'Call it off', danger: true, onPress: () => { cancelMeet(m.id); } }])
      : ask('Can’t make it?', 'You come off the list.', [{ text: 'I can’t make it', danger: true, onPress: () => { answerMeet(m.id, false); } }]);
  return (
    <View style={[s.card, { borderWidth: 1.5, borderColor: c.rule, gap: 10 }]}>
      <View>
        <View style={s.between}>
          <T kind="sub" style={s.flex}>{meetTitle(m)}</T>
          <T kind="bold" color={c.red}>{when(m)}</T>
        </View>
        <T>{m.place}</T>
        {!!m.note && <T>“{m.note}”</T>}
        <T kind="small">{goingLine(m)}{waiting ? `. ${waiting}` : ''}.</T>
      </View>
      <View style={s.pair}>
        {isToday(m) && <Button style={s.flex} title="Log it" onPress={() => router.push({ pathname: '/extra', params: { kind: m.kind } })} />}
        <Button style={s.flex} quiet title={mine ? 'Call it off' : 'Can’t make it'} onPress={drop} />
      </View>
    </View>
  );
}

export function Meets() {
  const { state } = useStore();
  const list = myMeets(state);
  return (
    <View style={{ gap: 12 }}>
      <T kind="heading">Meetups</T>
      {!list.length && <T>Pick a time and place, and train with friends in person.</T>}
      {list.map((m) => <MeetCard key={m.id} meet={m} />)}
      <Button quiet title="Plan a meetup" onPress={() => router.push('/new-meet')} />
    </View>
  );
}

export const TodaysMeets = () => {
  const { state } = useStore();
  return <>{myMeets(state).filter((m) => isToday(m)).map((m) => <MeetCard key={m.id} meet={m} />)}</>;
};
