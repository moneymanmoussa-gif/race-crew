import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { MedalPicture, WallColors, type Paint } from '@/components/medal-wall';
import { Picture, useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Button, Check, Chips, Row, s, Screen, T } from '@/components/ui';
import { findRace } from '@/lib/select';
import { canShareRace, medalWords, raceWords, weekWords } from '@/lib/share';
import { useStore } from '@/lib/store';
import { dressed, hung } from '@/lib/wall';

const LOOKS = [['map', 'Map'], ['bib', 'My name']] as const;

/** A picture of a race, a medal or a week, ready to send. */
export default function ShareScreen() {
  const { race: raceId, medal: medalId, done } = useLocalSearchParams<{ race?: string; medal?: string; done?: string }>();
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const { view, busy, send } = useSend();
  const [look, setLook] = useState<'map' | 'bib'>('map');
  const [paint, setPaint] = useState<Paint>('white');
  const [showTime, setShowTime] = useState(true);
  const [withCode, setWithCode] = useState(false);

  const race = raceId ? findRace(state, raceId) : undefined;
  const medal = state.medals.find((m) => m.id === medalId);
  const code = withCode ? state.code : '';
  const words = race ? (canShareRace(state, race) ? raceWords(state, race, code) : null) : medal ? medalWords(state, medal, showTime, code) : raceId || medalId ? null : weekWords(state, code);
  if (!words) return <Screen sheet><View style={s.between}><T kind="title">Share a picture</T><Close /></View><T>{raceId ? 'Tap I’m in on the race first.' : medalId ? 'That medal is no longer here.' : 'Do a workout this week first, then come back to share it.'}</T></Screen>;

  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{done ? 'Your medal is up' : 'Share a picture'}</T>
        <Close />
      </View>
      {race && <Chips items={LOOKS} value={look} onChange={setLook} />}
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        {medal
          ? <MedalPicture ref={view} medal={dressed(state, state.medals).find((m) => m.id === medal.id)!} big={words.big} lines={words.lines} name={state.name} code={code} paint={paint} width={Math.min(width - 32, 400)} />
          : <Picture ref={view} words={words} code={code} width={Math.min(width - 32, 400)} face={race ? (look === 'map' ? { map: race } : { name: state.name || 'You' }) : null} />}
      </View>
      {medal && <WallColors value={paint} onChange={setPaint} />}
      <Button title="Share" disabled={busy} onPress={() => { send(words.message); }} />
      {medal && hung(state).length > 1 && <Button quiet title="See all your medals together" onPress={() => router.push('/medal-wall')} />}
      <View>
        {!!medal?.secs && <Row first title="Show my time" left={<Check on={showTime} />} checked={showTime} onPress={() => setShowTime(!showTime)} />}
        {!!state.code && <Row first={!medal?.secs} title="Add my friend code" sub="So friends can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
      </View>
      {(race ?? findRace(state, medal?.race ?? ''))?.private && <T kind="bold">This race is private, and the picture shows its name.</T>}
      {race && look === 'map' && <T kind="small">Your line starts in your home city. Pick My name to leave the map out.</T>}
    </Screen>
  );
}
