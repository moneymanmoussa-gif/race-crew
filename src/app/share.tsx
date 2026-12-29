import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Picture } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Button, Check, Chips, Row, s, Screen, T } from '@/components/ui';
import { tell } from '@/lib/ask';
import { sendPicture } from '@/lib/picture';
import { findRace } from '@/lib/select';
import { canShareRace, medalWords, raceWords, weekWords } from '@/lib/share';
import { useStore } from '@/lib/store';

const LOOKS = [['map', 'Map'], ['bib', 'My name']] as const;

/** A picture of a race, a medal or a week, ready to send. */
export default function ShareScreen() {
  const { race: raceId, medal: medalId, done } = useLocalSearchParams<{ race?: string; medal?: string; done?: string }>();
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const view = useRef<ComponentRef<typeof View>>(null);
  const [look, setLook] = useState<'map' | 'bib'>('map');
  const [showTime, setShowTime] = useState(true);
  const [withCode, setWithCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const race = raceId ? findRace(state, raceId) : undefined;
  const medal = state.medals.find((m) => m.id === medalId);
  const code = withCode ? state.code : '';
  const words = race ? (canShareRace(state, race) ? raceWords(state, race, code) : null) : medal ? medalWords(state, medal, showTime, code) : raceId || medalId ? null : weekWords(state, code);
  if (!words) return <Screen sheet><View style={s.between}><T kind="title">Share a picture</T><Close /></View><T>{raceId ? 'Tap I’m in on the race first.' : medalId ? 'That medal is no longer here.' : 'Do a workout this week first, then come back to share it.'}</T></Screen>;

  const send = async () => {
    setBusy(true);
    try {
      await sendPicture(view, words.message);
    } catch (e) {
      console.warn('Could not share', e);
      tell('The picture did not work', 'Please try again. A screenshot works too.');
    }
    setBusy(false);
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{done ? 'Your medal is up' : 'Share a picture'}</T>
        <Close />
      </View>
      {race && <Chips items={LOOKS} value={look} onChange={setLook} />}
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        <Picture ref={view} words={words} code={code} width={Math.min(width - 32, 400)} face={race ? (look === 'map' ? { map: race } : { name: state.name || 'You' }) : medal ? { medal: medal.type } : null} />
      </View>
      <Button title="Share" disabled={busy} onPress={() => { send(); }} />
      <View>
        {!!medal?.secs && <Row first title="Show my time" left={<Check on={showTime} />} checked={showTime} onPress={() => setShowTime(!showTime)} />}
        {!!state.code && <Row first={!medal?.secs} title="Add my friend code" sub="So friends can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
      </View>
      {(race ?? findRace(state, medal?.race ?? ''))?.private && <T kind="bold">This race is private, and the picture shows its name.</T>}
      {race && look === 'map' && <T kind="small">Your line starts in your home city. Pick My name to leave the map out.</T>}
    </Screen>
  );
}
