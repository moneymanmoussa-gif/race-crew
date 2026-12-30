import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { MedalWall, PAINTS, type Paint } from '@/components/medal-wall';
import { addMedal } from '@/components/medals';
import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Button, Check, Row, s, Screen, T, tap, useColors } from '@/components/ui';
import { useFace } from '@/lib/faces';
import { ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { EXAMPLE, hung, WALL, wallMessage } from '@/lib/wall';

const COATS = Object.keys(PAINTS) as Paint[];

/** Every medal in one picture, to send, or to fill the screen with for a screenshot. */
export default function MedalWallScreen() {
  const { state } = useStore();
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const { view, busy, send } = useSend();
  const [paint, setPaint] = useState<Paint>('white');
  const [times, setTimes] = useState(true);
  const [withFace, setWithFace] = useState(true);
  const [withCode, setWithCode] = useState(false);
  const [full, setFull] = useState(false);

  const face = useFace(ME);
  const mine = hung(state), example = !mine.length, off = state.medals.length - mine.length;
  const code = withCode && !example ? state.code : '';
  const wall = { name: example ? 'Your name' : state.name || 'My medals', face: withFace && !example ? face : undefined, medals: example ? EXAMPLE : mine, times, code, paint, example };
  const timed = mine.some((m) => m.secs);
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Your medal wall</T>
        <Close />
      </View>
      {example && <T>Every race you finish hangs here, in one picture you can post. This one is an example.</T>}
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        <MedalWall ref={view} {...wall} width={Math.min(width - 32, 400)} />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Wall color" style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
        {COATS.map((k) => (
          <Pressable
            key={k} accessibilityRole="radio" accessibilityLabel={PAINTS[k].name} accessibilityState={{ checked: k === paint }} aria-checked={k === paint} hitSlop={4} onPress={() => { tap(); setPaint(k); }}
            style={{ width: 44, height: 44, borderRadius: 22, padding: 3, borderWidth: 2.5, borderColor: k === paint ? c.ink : 'transparent' }}>
            <View style={{ flex: 1, borderRadius: 18, borderWidth: 1, borderColor: c.edge, backgroundColor: PAINTS[k].wall }} />
          </Pressable>
        ))}
      </View>
      {example ? <Button title="Add a race you’ve done" onPress={() => addMedal()} /> : (
        <>
          <Button title="Share" disabled={busy} onPress={() => { send(wallMessage(mine, code)); }} />
          <Button quiet title="Fill the screen for a screenshot" onPress={() => setFull(true)} />
          <View>
            {timed && <Row first title="Show my times" left={<Check on={times} />} checked={times} onPress={() => setTimes(!times)} />}
            {!!face && <Row first={!timed} title="Show my picture" left={<Check on={withFace} />} checked={withFace} onPress={() => setWithFace(!withFace)} />}
            {!!state.code && <Row first={!timed && !face} title="Add my friend code" sub="So friends can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
          </View>
          <Button quiet title="Add another race you’ve done" onPress={() => addMedal()} />
        </>
      )}
      <T kind="small">We drew these medals ourselves, one for each place. They are not the medals the races give out.</T>
      {off > 0 && <T kind="small">{off === 1 ? '1 medal is' : `${off} medals are`} not on the wall, because you hide {off === 1 ? 'it or its' : 'them or their'} race is private.</T>}

      <Modal visible={full} animationType="fade" onRequestClose={() => setFull(false)}>
        <StatusBar hidden />
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => setFull(false)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PAINTS[paint].wall }}>
          <MedalWall {...wall} width={Math.min(width, (height * WALL.w) / WALL.h)} />
        </Pressable>
      </Modal>
    </Screen>
  );
}
