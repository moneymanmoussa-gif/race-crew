import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Share, View } from 'react-native';

import { RaceMedal, Swing, wonAt } from '@/components/race-medal';
import { openShare } from '@/components/training';
import { Bib, Button, Faces, FIXED, IconButton, s, Screen, success, T, Tiles, useColors } from '@/components/ui';
import { dateRange, daysTo } from '@/lib/dates';
import { planFit } from '@/lib/first-race';
import { canAim } from '@/lib/pace';
import { committed, findRace, headcount, ME, nameList } from '@/lib/select';
import { crewWords } from '@/lib/share';
import { useStore } from '@/lib/store';

/** You’re in. The best moment in the app, and the best time to bring friends along. */
export default function Joined() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state } = useStore();
  const c = useColors();
  const race = findRace(state, id);
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    success();
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => (still ? drop.setValue(1) : Animated.spring(drop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: false }).start()));
  }, [drop]);
  if (!race || !state.mine[race.id]) return <Screen sheet><View style={s.between}><T kind="title">Your race</T><IconButton ios="xmark" web="close" label="Close" onPress={() => router.back()} /></View><T>Pick a race on the map first.</T></Screen>;

  const n = daysTo(race), others = committed(state, race.id).filter((m) => m.person.id !== ME), more = headcount(state, race.id) - 1;
  const invite = () => {
    if (race.private) router.replace({ pathname: '/invite-race', params: { race: race.id } });
    else Share.share({ message: crewWords(race, state.code) }).catch(() => {});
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {!!others.length && <Faces people={others.map((m) => m.person)} />}
          <T kind="bold" style={s.flex}>{more > 0 ? `${nameList(others, more)} ${more > 1 ? 'are' : 'is'} in too.` : 'You’re the first one in.'} It’s better with your people.</T>
        </View>
        <Button title="Bring your crew" onPress={invite} />
      </View>
      <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 0, overflow: 'hidden' }]}>
        <Swing by={7} style={{ marginTop: -4 }}><RaceMedal {...wonAt(race)} rank={1} size={104} strap={0.34} label="" /></Swing>
        <View style={s.flex}>
          <T kind="sub">Finish, and this is yours.</T>
          <T kind="small">It hangs on your medal wall for your friends to see.</T>
        </View>
      </View>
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
