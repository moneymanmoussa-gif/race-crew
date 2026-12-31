import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { LIVE } from '@/lib/backend';
import { invites } from '@/lib/challenge';
import { raceAsks } from '@/lib/private';
import { extrasThisWeek, findPerson, findRace, firstName, friendsOf, hitGoal, mainRace, me, ME, nudgeRace, weekOf } from '@/lib/select';
import { describe, nudgeWorked } from '@/lib/social';
import { useStore } from '@/lib/store';
import { meetAsks, newComments } from '@/lib/together';
import { Challenges, InviteCard } from './challenge-bits';
import { ActRow, AskCard, Deck, openPerson, openTalk, PlanCard, RaceAskCard, WeekRow } from './friend-bits';
import { MeetAskCard, Meets } from './meet-bits';
import { SampleNote } from './race-bits';
import { MyRaceCards, RacingFriends } from './race-week';
import { Latest, NewFives } from './social-bits';
import { NudgeButton } from './training';
import { Avatar, Button, FIXED, Row, s, Screen, T } from './ui';

export function FriendsView({ top }: { top: ReactNode }) {
  const { state, refresh } = useStore();
  const friends = friendsOf(state);
  const board = [me(state), ...friends].map((person) => ({ person, week: weekOf(state, person), hit: hitGoal(state, person), extra: extrasThisWeek(state, person), race: nudgeRace(state, person) }))
    .sort((a, b) => b.week[0] + b.extra - a.week[0] - a.extra || Number(b.person.id === ME) - Number(a.person.id === ME));
  const total = board.reduce((n, x) => n + x.week[0] + x.extra, 0);
  const hits = board.filter((x) => x.hit).length;
  const next = mainRace(state, me(state));
  const worked = state.nudged.flatMap((n) => { const text = nudgeWorked(state, n), who = findPerson(state, n.to); return text && who ? [{ text, who }] : []; });
  const talk = newComments(state).flatMap(({ act, comment }) => { const text = describe(state, act), who = findPerson(state, comment.who); return text && who ? [{ act, comment, text, who }] : []; });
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
            <T color={FIXED.white} style={s.flex}>{total === 1 ? 'workout' : 'workouts'} done by you and your friends this week{hits ? `. ${hits} of ${board.length} hit their goal.` : ''}</T>
          </View>
        </>
      }>
      {top}
      {state.asks.map((a) => <AskCard key={a.id} ask={a} />)}
      <Deck
        cards={[
          ...state.plans.filter((p) => findRace(state, p.race) && findPerson(state, p.from)).map((p) => <PlanCard key={p.from + p.race} plan={p} />),
          ...raceAsks(state).map((x) => <RaceAskCard key={x.race.id} {...x} />),
          ...meetAsks(state).map((m) => <MeetAskCard key={m.id} meet={m} />),
          ...invites(state).map((x) => <InviteCard key={x.id} challenge={x} />),
        ]}
      />
      {!!talk.length && (
        <View>
          <T kind="heading">New comments</T>
          {talk.map(({ act, comment, text, who }, i) => <Row key={comment.id} first={!i} title={`${firstName(who)}: ${comment.text}`} sub={text.title} left={<Avatar person={who} />} onPress={() => openTalk(act)} />)}
        </View>
      )}
      <NewFives />
      <MyRaceCards />
      <RacingFriends />
      {friends.length ? (
        <>
          <View>
            <T kind="heading">This week</T>
            {board.map(({ person, week, hit, extra, race }, i) => (
              <WeekRow key={person.id} first={!i} person={person} week={week} hit={hit} note={extra ? `${extra} extra` : ''} onPress={() => openPerson(person.id)} right={race && <NudgeButton person={person} race={race} />} />
            ))}
            {worked.map(({ text, who }) => <Row key={who.id} title={text} left={<Avatar person={who} />} />)}
          </View>
          <Latest feed={feed} />
        </>
      ) : (
        <View style={{ gap: 12 }}>
          <T kind="heading">Train with people you know</T>
          <T>Add friends to see them on your map, send them your training plan and nudge each other through the week.</T>
          <Button title="Add your first friend" onPress={() => router.push('/add-friend')} />
        </View>
      )}
      {!!friends.length && <Meets />}
      {(!!friends.length || !!state.challenges.length) && <Challenges />}
      {!!friends.length && next && (
        <Button quiet title={`Send my ${next.label} plan to friends`} onPress={() => router.push({ pathname: '/send-plan', params: { race: next.id } })} />
      )}
      {!friends.length && !!feed.length && (
        <View>
          <T kind="heading">Latest</T>
          {feed.map((a, i) => <ActRow key={`${a.who} ${a.item}`} act={a} first={!i} />)}
        </View>
      )}
      <SampleNote />
    </Screen>
  );
}
