import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';

import { openCallOut } from '@/components/callout';
import { DayOneCard } from '@/components/day-one';
import { InvitedBy } from '@/components/race-bits';
import { PuzzleCard } from '@/components/puzzle';
import { MedalCard } from '@/components/race-medal';
import { openShare } from '@/components/training';
import { Bib, Button, Faces, FIXED, IconButton, s, Screen, success, T, Tiles } from '@/components/ui';
import { dateRange, daysTo } from '@/lib/dates';
import { planFit } from '@/lib/first-race';
import { canAim } from '@/lib/pace';
import { committed, findRace, firstName, headcount, inviterOf, ME, nameList } from '@/lib/select';
import { sendText } from '@/lib/send-text';
import { crewWords } from '@/lib/share';
import { useStore } from '@/lib/store';

/** You’re in. The best moment in the app, and the best time to bring friends along. */
export default function Joined() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state, inviteTo } = useStore();
  const race = findRace(state, id);
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    success();
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => (still ? drop.setValue(1) : Animated.spring(drop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: false }).start()));
  }, [drop]);
  if (!race || !state.mine[race.id]) return <Screen sheet><View style={s.between}><T kind="title">Your race</T><IconButton ios="xmark" web="close" label="Close" onPress={() => router.back()} /></View><T>Pick a race on the map first.</T></Screen>;

  const n = daysTo(race), others = committed(state, race.id).filter((m) => m.person.id !== ME), more = headcount(state, race.id) - 1;
  const host = inviterOf(state, race.id), waiting = !!host && state.asked.includes(host.id);
  // Who invited me is named already, so say more only when there is someone else.
  const onlyHost = !!host && more === 1 && others.every((m) => m.person.id === host.id);
  const invite = () => {
    if (race.private) router.replace({ pathname: '/invite-race', params: { race: race.id } });
    // Only once it was really sent does the race show up for whoever types in the code.
    else sendText(crewWords(race, state.code)).then((sent) => { if (sent) inviteTo(race); });
  };
  return (
    <Screen
      sheet tone={FIXED.red}
      header={
        <View style={{ gap: 20, paddingBottom: 10 }}>
          <View style={s.between}>
            <T kind="hero" color={FIXED.white} style={{ fontSize: 64, lineHeight: 60 }}>You’re in.</T>
            <IconButton ios="xmark" web="close" label="Close" onPress={() => router.back()} />
          </View>
          <Animated.View style={{ transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) }, { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['-9deg', '-2deg'] }) }] }}>
            <Bib race={race.name} name={state.name || 'You'} foot={`${dateRange(race)} · ${race.city}`} rank={0} tone={FIXED.ink} />
          </Animated.View>
          <View style={[s.between, { justifyContent: 'flex-start' }]}>
            <T kind="hero" color={FIXED.white}>{n > 0 ? n : 'Today'}</T>
            <T color={FIXED.white} style={s.flex}>{n > 0 ? `${n === 1 ? 'day' : 'days'} to go. ` : ''}{planFit(race, state.mine[race.id].level)}.</T>
          </View>
        </View>
      }>
      <View style={{ gap: 12 }}>
        <InvitedBy race={race} />
        {waiting && <T kind="small">We sent {firstName(host)} a friend request. Once they say yes, you’ll see each other’s training.</T>}
        {!onlyHost && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {!!others.length && <Faces people={others.map((m) => m.person)} />}
            <T kind="bold" style={s.flex}>{more > 0 ? `${nameList(others, more)} ${more > 1 ? 'are' : 'is'} in too.` : 'You’re the first one in.'} It’s better with your people.</T>
          </View>
        )}
        <Button title="Bring your crew" onPress={invite} />
        {(!race.private || race.mine) && <Button quiet title="Call someone out" onPress={() => { router.back(); openCallOut({ race: race.id }); }} />}
      </View>
      <DayOneCard race={race} />
      {others.some((m) => m.person.friend)
        ? <PuzzleCard race={race} title="You just got a piece." text="Your friends on this race hold the rest. Finish, and yours clicks in." />
        : <MedalCard race={race} title="Finish, and this is yours." text="It hangs on your medal wall for your friends to see." />}
      <Tiles
        items={[
          { ios: 'checklist', web: 'checklist', label: 'My plan', onPress: () => router.dismissTo({ pathname: '/train', params: { race: race.id } }) },
          ...(canAim(race.type) ? [{ ios: 'stopwatch', web: 'timer', label: 'Goal time', onPress: () => router.replace({ pathname: '/goal-time', params: { race: race.id } }) }] : []),
          { ios: 'photo', web: 'image', label: 'Picture', onPress: () => openShare({ race: race.id }) },
        ]}
      />
      <T kind="small">Being in here doesn’t enter you in the race. Sign up with the organizer too. New to training, or have a health condition? Check with a doctor first.</T>
    </Screen>
  );
}
