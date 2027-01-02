import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { DayOneCard } from '@/components/day-one';
import { MedalPicture, WallColors, WeekPicture, type Paint } from '@/components/medal-wall';
import { Picture, useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { wonAt } from '@/components/race-medal';
import { Button, Check, Chips, Row, s, Screen, T } from '@/components/ui';
import { monday } from '@/lib/dates';
import { findRace, mainRace, me, workouts } from '@/lib/select';
import { canShareRace, medalWords, raceWords, weekDays, weekWords } from '@/lib/share';
import { useStore } from '@/lib/store';
import { dressed, hung, type Hung } from '@/lib/wall';
import { totalsLine } from '@/lib/workout';

const LOOKS = [['medal', 'Medal'], ['map', 'Map'], ['bib', 'My name']] as const;

/** A picture of a race, a medal or a week, ready to send. */
export default function ShareScreen() {
  const { race: raceId, medal: medalId, done } = useLocalSearchParams<{ race?: string; medal?: string; done?: string }>();
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const { view, busy, send } = useSend();
  const [look, setLook] = useState<(typeof LOOKS)[number][0]>('medal');
  const [paint, setPaint] = useState<Paint>('white');
  const [showTime, setShowTime] = useState(true);
  const [withCode, setWithCode] = useState(false);

  const race = raceId ? findRace(state, raceId) : undefined;
  const medal = state.medals.find((m) => m.id === medalId);
  const code = withCode ? state.code : '';
  const words = race ? (canShareRace(state, race) ? raceWords(state, race, code) : null) : medal ? medalWords(state, medal, showTime, code) : raceId || medalId ? null : weekWords(state, code);
  if (!words) return <Screen sheet><View style={s.between}><T kind="title">Share a picture</T><Close /></View><T>{raceId ? 'Tap I’m in on the race first.' : medalId ? 'That medal is no longer here.' : 'Do a workout this week first, then come back to share it.'}</T></Screen>;

  const wide = Math.min(width - 32, 400), main = mainRace(state, me(state));
  const sums = totalsLine(workouts(state, me(state)).filter((x) => x.week === monday()), state.units);
  const picture = { ref: view, name: state.name, code, paint, width: wide };
  const raced = findRace(state, medal?.race ?? '');
  // One medal, or the one waiting at the finish of a race
  const won: Hung | undefined = medal ? dressed(state, state.medals).find((m) => m.id === medal.id)
    : race && look === 'medal' ? { ...wonAt(race), id: race.id, secs: null, rank: state.medals.find((m) => m.race === race.id)?.rank ?? 1 } : undefined;
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{done ? 'Your medal is up' : 'Share a picture'}</T>
        <Close />
      </View>
      {/* Right after someone says they finished */}
      {!!done && raced && <DayOneCard race={raced} />}
      {race && <Chips items={LOOKS} value={look} onChange={setLook} />}
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        {won ? <MedalPicture {...picture} medal={won} coming={!medal} big={words.big} lines={words.lines} />
          : race ? <Picture ref={view} words={words} code={code} width={wide} face={look === 'map' ? { map: race } : { name: state.name || 'You' }} />
          : <WeekPicture {...picture} title={words.strip} days={weekDays(state)} totals={sums ? sums.split(' · ') : []} lines={words.lines.slice(1).filter((x) => x !== sums)} race={main && wonAt(main)} />}
      </View>
      {(won || !race) && <WallColors value={paint} onChange={setPaint} />}
      <Button title="Share" disabled={busy} onPress={() => { send(words.message); }} />
      {medal && hung(state).length > 1 && <Button quiet title="See all your medals together" onPress={() => router.push('/medal-wall')} />}
      <View>
        {!!medal?.secs && <Row first title="Show my time" left={<Check on={showTime} />} checked={showTime} onPress={() => setShowTime(!showTime)} />}
        {!!state.code && <Row first={!medal?.secs} title="Add my friend code" sub="So friends can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
      </View>
      {(race ?? raced)?.private && <T kind="bold">This race is private, and the picture shows its name.</T>}
      {race && look === 'map' && <T kind="small">Your line starts in your home city. Pick another look to leave the map out.</T>}
    </Screen>
  );
}
