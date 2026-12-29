import type { ComponentRef, RefObject } from 'react';
import { Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Turn what is on screen into a picture and open the iPhone share sheet with it. */
export async function sendPicture(view: RefObject<ComponentRef<typeof View> | null>, message: string) {
  const path = await captureRef(view, { format: 'png', result: 'tmpfile' });
  await Share.share({ url: path.startsWith('/') ? `file://${path}` : path, message });
}
