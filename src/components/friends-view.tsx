import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { LIVE } from '@/lib/backend';
import { friendsOf, me, ME, nextRace, weekOf } from '@/lib/select';
import { describe } from '@/lib/social';
import { useStore } from '@/lib/store';
import { ActRow, AskCard, openPerson, PlanCard, WeekRow } from './friend-bits';
import { SampleNote } from './race-bits';
import { Button, FIXED, s, Screen, T } from './ui';

export function FriendsView({ top }: { top: ReactNode }) {
  const { state, refresh } = useStore();
  const friends = friendsOf(state);
  const board = [me(state), ...friends].map((person) => ({ person, week: weekOf(state, person) }))
    .sort((a, b) => b.week[0] - a.week[0] || Number(b.person.id === ME) - Number(a.person.id === ME));
  const total = board.reduce((n, x) => n + x.week[0], 0);
  const next = nextRace(state);
  const feed = state.feed.filter((a) => describe(state, a)).slice(0, 25);

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={
        <>
          <View style={s.between}>
            <T kind="title" color={FIXED.white}>Friends</T>
            <Button quiet title="Add friend" onPress={() => router.push('/add-friend')} />
          </View>
          <View style={[s.between, { justifyContent: 'flex-start' }]}>
            <T kind="huge" color={FIXED.white}>{total}</T>
            <T color={FIXED.white} style={s.flex}>{total === 1 ? 'session' : 'sessions'} done by you and your friends this week</T>
          </View>
        </>
      }>
      {top}
      {state.asks.map((a) => <AskCard key={a.id} ask={a} />)}
      {state.plans.map((p) => <PlanCard key={p.from + p.race} plan={p} />)}
      {friends.length ? (
        <View>
          <T kind="heading">This week</T>
          {board.map(({ person, week }, i) => <WeekRow key={person.id} first={!i} person={person} week={week} onPress={() => openPerson(person.id)} />)}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <T kind="heading">Train with people you know</T>
          <T>Add friends to see their races, send them your training plan and high five every session.</T>
          <Button title="Add your first friend" onPress={() => router.push('/add-friend')} />
        </View>
      )}
      {!!friends.length && next && (
        <Button quiet title={`Send my ${next.label} plan to friends`} onPress={() => router.push({ pathname: '/send-plan', params: { race: next.id } })} />
      )}
      {!!feed.length && (
        <View>
          <T kind="heading">Latest</T>
          {feed.map((a, i) => <ActRow key={`${a.who} ${a.item}`} act={a} first={!i} />)}
        </View>
      )}
      <SampleNote />
    </Screen>
  );
}
