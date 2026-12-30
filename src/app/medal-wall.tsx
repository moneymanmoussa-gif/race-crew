import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { MedalWall, PAINTS, WallColors, type Paint } from '@/components/medal-wall';
import { addMedal } from '@/components/medals';
import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Button, Check, Row, s, Screen, T } from '@/components/ui';
import { useFace } from '@/lib/faces';
import { usePhotos } from '@/lib/medal-photos';
import { ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { EXAMPLE, hung, WALL, wallMessage } from '@/lib/wall';

/** Every medal in one picture, to send, or to fill the screen with for a screenshot. */
export default function MedalWallScreen() {
  const { state } = useStore();
  const { width, height } = useWindowDimensions();
  const { view, busy, send } = useSend();
  const [paint, setPaint] = useState<Paint>('white');
  const [times, setTimes] = useState(true);
  const [withFace, setWithFace] = useState(true);
  const [real, setReal] = useState(true);
  const [withCode, setWithCode] = useState(false);
  const [full, setFull] = useState(false);

  const face = useFace(ME);
  const mine = hung(state), example = !mine.length, off = state.medals.length - mine.length;
  const code = withCode && !example ? state.code : '';
  const wall = { name: example ? 'Your name' : state.name || 'My medals', face: withFace && !example ? face : undefined, medals: example ? EXAMPLE : mine, times, code, paint, plain: !real, example };
  const timed = mine.some((m) => m.secs), photos = usePhotos(), shot = mine.some((m) => photos[m.id]);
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
      <WallColors value={paint} onChange={setPaint} />
      {example ? <Button title="Add a race you’ve done" onPress={() => addMedal()} /> : (
        <>
          <Button title="Share" disabled={busy} onPress={() => { send(wallMessage(mine, code)); }} />
          <Button quiet title="Fill the screen for a screenshot" onPress={() => setFull(true)} />
          <View>
            {timed && <Row first title="Show my times" left={<Check on={times} />} checked={times} onPress={() => setTimes(!times)} />}
            {shot && <Row first={!timed} title="Show photos of my medals" left={<Check on={real} />} checked={real} onPress={() => setReal(!real)} />}
            {!!face && <Row first={!timed && !shot} title="Show my picture" left={<Check on={withFace} />} checked={withFace} onPress={() => setWithFace(!withFace)} />}
            {!!state.code && <Row first={!timed && !shot && !face} title="Add my friend code" sub="So friends can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
          </View>
          <Button quiet title="Add another race you’ve done" onPress={() => addMedal()} />
        </>
      )}
      <T kind="small">We drew these medals ourselves, one for each place. They are not the ones the races give out.{example ? '' : ' Want yours up there? Tap a race in your race log and use a photo of the real medal.'}</T>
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
