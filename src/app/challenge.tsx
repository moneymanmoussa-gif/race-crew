import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Board, dates, newChallenge, waitingFor } from '@/components/challenge-bits';
import { FriendPicker } from '@/components/friend-picker';
import { Close } from '@/components/race-bits';
import { Button, s, Screen, success, T } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { isOver, MEASURES, status } from '@/lib/challenge';
import { firstName, friendsOf, ME } from '@/lib/select';
import { useStore } from '@/lib/store';

export default function ChallengeSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, refresh, inviteChallenge, answerChallenge } = useStore();
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const [picked, setPicked] = useState<string[]>([]);
  const c = state.challenges.find((x) => x.id === id && x.state === 1);
  if (!c) return <Screen sheet><View style={s.between}><T kind="title">Challenge</T><Close /></View><T>This challenge is over, or no longer there.</T></Screen>;

  const over = isOver(c), measure = MEASURES[c.measure];
  const others = friendsOf(state).filter((p) => !c.board.some((b) => b.id === p.id));
  const free = others.filter((p) => !c.asked.includes(p.id));
  const ready = picked.filter((x) => free.some((p) => p.id === x));
  const leave = () => ask('Leave this challenge?', 'Your total comes off the board, and you can’t join it again.', [{ text: 'Leave', danger: true, onPress: () => { answerChallenge(c.id, false); router.back(); } }]);
  const again = () => {
    router.back();
    newChallenge({ measure: c.measure, weeks: String(c.weeks), to: c.board.filter((b) => b.id !== ME).map((b) => b.id).join(',') });
  };

  return (
    <Screen sheet onRefresh={LIVE ? refresh : undefined}>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{measure.name(state.units)}</T>
          <T kind="bold">{status(c)}</T>
          <T kind="small">{dates(c)}</T>
        </View>
        <Close />
      </View>
      <Board challenge={c} />
      {!!waitingFor(state, c) && <T>{waitingFor(state, c)}</T>}
      <T kind="small">{over && !c.done ? 'You have until tomorrow to log a workout you missed.' : measure.how}</T>
      {over ? <Button title="Go again" onPress={again} /> : (
        <>
          {!!free.length && (
            <View style={{ gap: 10 }}>
              <T kind="heading">Ask more friends</T>
              <FriendPicker choices={free.map((person) => ({ person, note: `From ${person.home}` }))} picked={ready} onChange={setPicked} />
              <Button
                disabled={!ready.length} title={ready.length === 1 ? `Ask ${firstName(free.find((p) => p.id === ready[0])!)}` : ready.length ? `Ask ${ready.length} friends` : 'Pick who to ask'}
                onPress={() => { inviteChallenge(c.id, ready); setPicked([]); success(); }}
              />
            </View>
          )}
          <Button quiet title="Leave challenge" onPress={leave} />
        </>
      )}
    </Screen>
  );
}
