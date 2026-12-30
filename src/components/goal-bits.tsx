import { router } from 'expo-router';
import { View } from 'react-native';

import { isPast } from '@/lib/dates';
import { clock } from '@/lib/medals';
import { aimLine, canAim, paceNotes, racePlan, sessionPace } from '@/lib/pace';
import type { Session } from '@/lib/plan';
import { useStore } from '@/lib/store';
import type { Race } from '@/lib/types';
import { useLocked } from './plus-bits';
import { Row, T } from './ui';

export const openGoalTime = (race: string) => router.push({ pathname: '/goal-time', params: { race } });

/** 13500 → "3:45", 13530 → "3:45:30" */
export const short = (secs: number) => clock(secs).replace(/:00$/, '');

/** My goal time for a race, or a way to set one. */
export function GoalTimeRow({ race }: { race: Race }) {
  const { state } = useStore();
  const mine = state.mine[race.id];
  if (!mine?.stage || mine.stage === 3 || !canAim(race.type) || isPast(race)) return null;
  return (
    <Row
      first title={mine.aim ? `Goal time ${short(mine.aim)}` : 'Set a goal time'} onPress={() => openGoalTime(race.id)}
      sub={mine.aim ? aimLine(race.type, mine.aim, state.units) : 'You get the pace to hold, and how fast to do your training.'}
    />
  );
}

/** How fast to do a session of my plan */
export function usePace(race: Race | undefined) {
  const { state } = useStore(), locked = useLocked();
  return (q: Session) => (!locked && race && state.mine[race.id]?.stage ? sessionPace(race, q.title, q.detail, state.mine[race.id].aim ?? null, state.medals, state.units) : '');
}

/** Where to be when, for one goal time. */
export function RacePlan({ race, aim }: { race: Race; aim: number }) {
  const { state } = useStore();
  const rows = racePlan(race, aim, state.units), notes = paceNotes(race, state.units);
  return (
    <View style={{ gap: 8 }}>
      <View>
        {rows.map((r, i) => <Row key={r.at} first={!i} title={r.at} sub={r.sub} right={<T kind="sub">{r.time}</T>} />)}
      </View>
      {notes.map((n) => <T key={n}>{n}</T>)}
    </View>
  );
}
