import { router } from 'expo-router';
import { View } from 'react-native';

import { ask } from '@/lib/ask';
import { friendsRacing, justRaced, myRaceWeek, packed, raceWhen } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Race } from '@/lib/types';
import { openPerson } from './friend-bits';
import { addMedal } from './medals';
import { RaceMedal, wonAt } from './race-medal';
import { Avatar, Button, Row, s, T, useColors } from './ui';

export const openRaceWeek = (race: string) => router.push({ pathname: '/race-week', params: { race } });

/** "4 of 9 ready · 2 messages from friends" */
export function useWeekLine(race: Race) {
  const { state } = useStore();
  const [x, y] = packed(state, race), n = state.wishes.filter((w) => w.race === race.id).length;
  return `${x === y ? 'All packed' : `${x} of ${y} things packed`}${n ? ` · ${n} good luck ${n === 1 ? 'message' : 'messages'}` : ''}`;
}

function WeekCard({ race }: { race: Race }) {
  const c = useColors();
  const line = useWeekLine(race);
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View>
        <T kind="heading">{race.name} is {raceWhen(race)}</T>
        <T>{line}</T>
      </View>
      <Button title="Get race ready" onPress={() => openRaceWeek(race.id)} />
    </View>
  );
}

/** After race day, ask how it went. Nothing else would. */
function HowDidItGo({ race }: { race: Race }) {
  const { setStage } = useStore();
  const c = useColors();
  const missed = () => ask('You didn’t race?', `${race.name} goes back to Interested. Your training stays.`, [{ text: 'I didn’t race', onPress: () => { setStage(race.id, 0); } }]);
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={s.flex}>
          <T kind="heading">How did {race.name} go?</T>
          <T>Add your time and hang this on your profile.</T>
        </View>
        {/* It hangs from the edge of the card. */}
        <RaceMedal {...wonAt(race)} rank={1} size={84} strap={0.24} label="" style={{ marginTop: -14 }} />
      </View>
      <View style={s.pair}>
        <Button style={s.flex} title="I finished" onPress={() => { setStage(race.id, 3); addMedal(race.id); }} />
        <Button style={s.flex} quiet title="I didn’t race" onPress={missed} />
      </View>
    </View>
  );
}

/** My races that are this week or just done. */
export function MyRaceCards() {
  const { state } = useStore();
  return <>{justRaced(state).map((r) => <HowDidItGo key={r.id} race={r} />)}{myRaceWeek(state).map((r) => <WeekCard key={r.id} race={r} />)}</>;
}

export function RacingFriends() {
  const { state } = useStore();
  const list = friendsRacing(state);
  if (!list.length) return null;
  return (
    <View>
      <T kind="heading">Racing this week</T>
      {list.map(({ person, race }, i) => {
        const sent = state.wished.find((w) => w.to === person.id && w.race === race.id);
        return (
          <Row
            key={person.id + race.id} first={!i} title={person.name} sub={`${race.name}, ${raceWhen(race)}${sent ? `\nYou said “${sent.text}”` : ''}`} left={<Avatar person={person} />} onPress={() => openPerson(person.id)}
            right={<Button quiet={!!sent} title={sent ? 'Change' : 'Wish luck'} onPress={() => router.push({ pathname: '/good-luck', params: { to: person.id, race: race.id } })} />}
          />
        );
      })}
    </View>
  );
}
