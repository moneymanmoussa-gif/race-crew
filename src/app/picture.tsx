import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Close } from '@/components/race-bits';
import { Avatar, Button, s, Screen, success, T } from '@/components/ui';
import { tell } from '@/lib/ask';
import { useFace, useSetFace } from '@/lib/faces';
import { getPhoto } from '@/lib/photo';
import { ME } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Add, change or remove my profile picture. */
export default function PictureScreen() {
  const { state } = useStore();
  const face = useFace(ME), setFace = useSetFace();
  const [busy, setBusy] = useState(false);

  const add = async (from: 'library' | 'camera') => {
    setBusy(true);
    try {
      const photo = await getPhoto(from);
      if (photo && (await setFace(photo))) success();
    } catch (e) {
      console.warn('Could not use that photo', e);
      tell('That photo didn’t work', 'Please try another one.');
    }
    setBusy(false);
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Your picture</T>
        <Close />
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 14 }}><Avatar person={{ id: ME, name: state.name || 'You' }} size={184} /></View>
      <Button title={busy ? 'One moment…' : face ? 'Choose another photo' : 'Choose a photo'} disabled={busy} onPress={() => { add('library'); }} />
      {/* A browser offers the camera by itself. */}
      {Platform.OS !== 'web' && <Button quiet title="Take a photo" disabled={busy} onPress={() => { add('camera'); }} />}
      {!!face && <Button quiet title="Remove my picture" disabled={busy} onPress={() => { setFace(''); }} />}
      <View style={{ gap: 6 }}>
        <T kind="bold">Only your friends see it.</T>
        <T kind="small">Pick one of yourself that’s fine for anyone to see. Where and when it was taken is left out.</T>
      </View>
    </Screen>
  );
}
