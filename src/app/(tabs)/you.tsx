import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';

import { Wins } from '@/components/challenge-bits';
import { CompareSwitch, openAthletes } from '@/components/compare-bits';
import { TheirClubs } from '@/components/club-bits';
import { shareCode } from '@/components/friend-bits';
import { GoldLine, MiniGold, openGolden } from '@/components/golden';
import { Cabinet, GearUsed } from '@/components/medals';
import { openNotifications } from '@/components/notices';
import { PlusRow } from '@/components/plus-bits';
import { GearSummary, RaceRow, SampleNote } from '@/components/race-bits';
import { openConnect, openProgress, openSeason } from '@/components/training';
import { YearCard } from '@/components/year-pages';
import { Avatar, Bib, Button, Chips, CityField, Field, FIXED, Icon, Mark, Row, Screen, T, tap, useColors } from '@/components/ui';
import { ask, tell } from '@/lib/ask';
import { explain, LIVE } from '@/lib/backend';
import { toGo } from '@/lib/dates';
import { useFace } from '@/lib/faces';
import { GIVE, goldenLeft } from '@/lib/golden';
import { SUPPORT } from '@/lib/legal';
import { profileRank } from '@/lib/medals';
import { weeksBack } from '@/lib/progress';
import { friendsOf, lastWeeks, listNames, mainRace, ME, me, myRaces, nextRace, streak, workouts } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Source } from '@/lib/types';
import { APPS, kindOf } from '@/lib/workout';
import { ENOUGH, yearNow } from '@/lib/year';

/** Streak, workouts and distance: the numbers people come back for. */
function Numbers() {
  const { state } = useStore();
  const c = useColors();
  const self = me(state), main = mainRace(state, self), recent = weeksBack(state, 8).flatMap((w) => w.list);
  if (!recent.length) return null;
  const run = recent.reduce((n, w) => n + (kindOf(w.title) === 'run' ? w.log?.meters ?? 0 : 0), 0);
  const secs = recent.reduce((n, w) => n + (w.log?.secs ?? 0), 0);
  const list = [
    [String(main ? streak(lastWeeks(state, self, main)) : 0), 'weeks on goal'],
    [String(recent.length), 'workouts'],
    run ? [String(Math.round(run / (state.units === 'mi' ? 1609.344 : 1000))), `${state.units === 'mi' ? 'miles' : 'km'} run`] : [String(Math.round(secs / 3600)), 'hours'],
  ];
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row' }}>
        {list.map(([n, label], i) => (
          <View key={label} accessible style={{ flex: 1, borderLeftWidth: i ? 1.5 : 0, borderLeftColor: c.rule, paddingLeft: i ? 14 : 0 }}>
            <T kind="huge" color={i ? c.ink : c.red}>{n}</T>
            <T kind="small">{label}</T>
          </View>
        ))}
      </View>
      <T kind="small">In the last eight weeks</T>
    </View>
  );
}

/** My picture, and the way to change it */
function MyFace() {
  const { state } = useStore();
  const face = useFace(ME);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={face ? 'Change your picture' : 'Add a picture'} onPress={() => { tap(); router.push('/picture'); }} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <Avatar person={me(state)} size={80} />
      {!face && (
        <View style={{ position: 'absolute', left: -5, bottom: -5, width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: FIXED.white, backgroundColor: FIXED.blue, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="camera.fill" web="photo_camera" size={15} color={FIXED.white} />
        </View>
      )}
    </Pressable>
  );
}

export default function YouScreen() {
  const { state, saveProfile, setNudgeable, setBlock, signOut, deleteAccount, refresh, myData } = useStore();
  const c = useColors();
  const [draft, setDraft] = useState(state.name);
  useEffect(() => setDraft(state.name), [state.name]);
  const next = nextRace(state);
  const races = myRaces(state);
  const friends = friendsOf(state).length;
  const bib = next && state.mine[next.id].bib;
  const name = state.name || 'You';
  const self = me(state), main = mainRace(state, self);
  const links = (Object.keys(state.links) as Source[]).map((k) => APPS[k]), left = goldenLeft(state);
  // Only when there is enough to tell. The demo always has one to look at.
  const year = LIVE ? (workouts(state, self).length >= ENOUGH ? yearNow() : null) : yearNow() ?? new Date().getFullYear() - 1;

  const saveName = () => {
    if (!draft.trim()) setDraft(state.name);
    else if (draft.trim() !== state.name) saveProfile({ name: draft.trim() }).then((ok) => { if (!ok) setDraft(state.name); });
  };
  const sendData = async () => {
    try { await Share.share({ title: 'My Race Crew data', message: await myData() }); }
    catch (e) { if (LIVE) tell('That did not work', explain(e).replace(/ ?That was not saved\.|and that was not saved/, '').trim()); }
  };
  const contact = () => (SUPPORT ? Linking.openURL(`mailto:${SUPPORT}`).catch(() => tell('Write to us', SUPPORT)) : tell('This is the demo', 'In the real app this writes to the people who run Race Crew.'));
  const remove = () =>
    ask(LIVE ? 'Delete your account?' : 'Start over?', LIVE ? 'Your profile, races, check-ins and posts are removed for good. Apple will ask you to confirm it’s you.' : 'This clears the demo on this phone.', [
      { text: LIVE ? 'Delete my account' : 'Start over', danger: true, onPress: () => { deleteAccount(); } },
    ]);

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={
        <>
          <Bib
            race={next?.name ?? 'No race yet'} name={bib || name} size={Math.min(60, 540 / (bib || name).length)} rank={profileRank(self.medals)}
            foot={[bib && name, state.home, next && toGo(next)].filter(Boolean).join(' · ')} left={<MyFace />}
          />
          <GoldLine person={self} />
        </>
      }>
      {!!year && <YearCard year={year} />}
      {state.reviewer && <Row first title="Results to check" sub={state.toCheck ? `${state.toCheck} waiting for you` : 'Nothing waiting'} onPress={() => router.push('/review')} />}
      <Numbers />
      <PlusRow />
      <Cabinet person={self} />
      <Wins person={self} />
      <View>
        <Row first left={<Mark ios="chart.line.uptrend.xyaxis" web="trending_up" />} title="My progress" sub="Your weeks and best times" onPress={openProgress} />
        <Row left={<Mark ios="calendar" web="calendar_month" />} title="My season" sub={main ? `Training for ${main.name}` : 'Your races, and the one to train for'} onPress={openSeason} />
        {!LIVE && <Row left={<Mark ios="arrow.triangle.2.circlepath" web="sync" />} title="Connect Garmin" sub={links.length ? `${listNames(links)} connected` : 'So your workouts add themselves'} onPress={openConnect} />}
        <Row left={<Mark ios="arrow.left.arrow.right" web="compare_arrows" />} title="Compare" sub="With friends, people just ahead of you and top athletes" onPress={() => openAthletes()} />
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
        <Row first left={<Mark ios="square.and.arrow.up" web="ios_share" />} title={`Your friend code: ${state.code}`} sub="Send it to someone so they can add you" onPress={() => shareCode(state.code)} />
        <Row left={<MiniGold width={44} />} title="Golden bibs" sub={left ? `${left === GIVE ? 'Three' : left} left to give away` : 'You gave all three away'} onPress={openGolden} />
        <Row left={<Mark ios="person.badge.plus" web="person_add" />} title="Add a friend" sub={friends === 1 ? '1 friend so far' : `${friends} friends so far`} onPress={() => router.push('/add-friend')} />
      </View>
      <T kind="heading">Your details</T>
      <Field label="Your name" value={draft} onChangeText={setDraft} onBlur={saveName} maxLength={24} autoComplete="given-name" returnKeyType="done" />
      <CityField label="Home city" value={state.home} onChange={(home) => { saveProfile({ home }); }} />
      <View style={{ gap: 8 }}>
        <T kind="bold" style={{ fontSize: 15 }}>Friends can nudge me to train</T>
        <Chips items={[['yes', 'Yes'], ['no', 'No']] as const} value={state.nudgeable ? 'yes' : 'no'} onChange={(v) => { setNudgeable(v === 'yes'); }} />
      </View>
      <CompareSwitch />
      <Row first left={<Mark ios="bell.fill" web="notifications" />} title="Notifications" sub={state.push === 'on' ? 'On for this phone' : 'Hear from friends right away'} onPress={openNotifications} />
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
        <Row first title="Terms, rules and privacy" onPress={() => router.push('/rules')} />
        <Row title="Get a copy of my data" sub="Everything the app keeps about you, in one file" onPress={() => { sendData(); }} />
        {(!!SUPPORT || !LIVE) && <Row title="Contact us" sub="Questions, problems or ideas" onPress={contact} />}
        <Row title="Credits" onPress={() => router.push('/credits')} />
        {LIVE && <Row title="Sign out" onPress={() => { signOut(); }} right={null} />}
        <Row title={LIVE ? 'Delete my account' : 'Start the demo over'} onPress={remove} right={<T kind="bold" color={c.red}>{LIVE ? 'Delete' : 'Reset'}</T>} />
      </View>
      <SampleNote />
    </Screen>
  );
}
