import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Wins } from '@/components/challenge-bits';
import { CompareSwitch, openAthletes } from '@/components/compare-bits';
import { TheirClubs } from '@/components/club-bits';
import { shareCode } from '@/components/friend-bits';
import { Cabinet, GearUsed } from '@/components/medals';
import { GearSummary, RaceRow, SampleNote } from '@/components/race-bits';
import { openConnect, openProgress, openSeason } from '@/components/training';
import { Bib, Button, Chips, CityField, Field, Row, Screen, T, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { profileRank } from '@/lib/medals';
import { friendsOf, listNames, mainRace, me, myRaces, nextRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Source } from '@/lib/types';
import { APPS } from '@/lib/workout';

export default function YouScreen() {
  const { state, saveProfile, setNudgeable, setBlock, signOut, deleteAccount, refresh } = useStore();
  const c = useColors();
  const [draft, setDraft] = useState(state.name);
  useEffect(() => setDraft(state.name), [state.name]);
  const next = nextRace(state);
  const races = myRaces(state);
  const friends = friendsOf(state).length;
  const bib = next && state.mine[next.id].bib;
  const name = state.name || 'You';
  const self = me(state), main = mainRace(state, self);
  const links = (Object.keys(state.links) as Source[]).map((k) => APPS[k]);

  const saveName = () => {
    if (!draft.trim()) setDraft(state.name);
    else if (draft.trim() !== state.name) saveProfile({ name: draft.trim() }).then((ok) => { if (!ok) setDraft(state.name); });
  };
  const remove = () =>
    ask(LIVE ? 'Delete your account?' : 'Start over?', LIVE ? 'Your profile, races, check-ins and posts are removed for good. Apple will ask you to confirm it’s you.' : 'This clears the demo on this phone.', [
      { text: LIVE ? 'Delete my account' : 'Start over', danger: true, onPress: () => { deleteAccount(); } },
    ]);

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={<Bib race={next?.name ?? 'No race yet'} name={bib || name} rank={profileRank(self.medals)} foot={[bib && name, state.home, next && toGo(next)].filter(Boolean).join(' · ')} />}>
      {state.reviewer && <Row first title="Results to check" sub={state.toCheck ? `${state.toCheck} waiting for you` : 'Nothing waiting'} onPress={() => router.push('/review')} />}
      <Cabinet person={self} />
      <Wins person={self} />
      <View>
        <Row first title="My progress" sub="Your weeks and best times" onPress={openProgress} />
        <Row title="My season" sub={main ? `Training for ${main.name}` : 'Your races, and the one to train for'} onPress={openSeason} />
        {!LIVE && <Row title="Connect Garmin or Strava" sub={links.length ? `${listNames(links)} connected` : 'So your workouts add themselves'} onPress={openConnect} />}
        <Row title="Compare" sub="With friends, people just ahead of you and top athletes" onPress={() => openAthletes()} />
      </View>
      <View>
        <T kind="heading">My races</T>
        {races.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        {!races.length && <T kind="small">None yet. Tap a bib on the map.</T>}
      </View>
      <TheirClubs person={self} title="My run clubs" />
      <Button quiet title={state.clubs.length ? 'Find another run club' : 'Find a run club near you'} onPress={() => router.navigate({ pathname: '/races', params: { clubs: 'near' } })} />
      <GearUsed person={self} />
      {next && <GearSummary race={next} />}
      <View>
        <T kind="heading">Friends</T>
        <Row first title={`Your friend code: ${state.code}`} sub="Send it to someone so they can add you" onPress={() => shareCode(state.code)} />
        <Row title="Add a friend" sub={friends === 1 ? '1 friend so far' : `${friends} friends so far`} onPress={() => router.push('/add-friend')} />
      </View>
      <T kind="heading">Your details</T>
      <Field label="Your name" value={draft} onChangeText={setDraft} onBlur={saveName} maxLength={24} autoComplete="given-name" returnKeyType="done" />
      <CityField label="Home city" value={state.home} onChange={(home) => { saveProfile({ home }); }} />
      <View style={{ gap: 8 }}>
        <T kind="bold" style={{ fontSize: 15 }}>Friends can nudge me to train</T>
        <Chips items={[['yes', 'Yes'], ['no', 'No']] as const} value={state.nudgeable ? 'yes' : 'no'} onChange={(v) => { setNudgeable(v === 'yes'); }} />
      </View>
      <CompareSwitch />
      <T kind="small">Only friends see you on the map. People on your races see your name in the race crew.</T>
      {!!state.blocked.length && (
        <View>
          <T kind="heading">Blocked people</T>
          {state.blocked.map((b, i) => (
            <Row key={b.id} first={!i} title={b.name} right={<Button quiet title="Unblock" onPress={() => { setBlock(b.id, b.name, false); }} />} />
          ))}
        </View>
      )}
      <View>
        <T kind="heading">{LIVE ? 'Account' : 'About'}</T>
        <Row first title="Rules and privacy" onPress={() => router.push('/rules')} />
        {LIVE && <Row title="Sign out" onPress={() => { signOut(); }} right={null} />}
        <Row title={LIVE ? 'Delete my account' : 'Start the demo over'} onPress={remove} right={<T kind="bold" color={c.red}>{LIVE ? 'Delete' : 'Reset'}</T>} />
      </View>
      <SampleNote />
    </Screen>
  );
}
