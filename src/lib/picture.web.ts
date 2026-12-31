import type { ComponentRef, RefObject } from 'react';
import { Share, View } from 'react-native';

/** Browser preview only: shares the words without the picture. */
export async function sendPicture(_view: RefObject<ComponentRef<typeof View> | null>, message: string) {
  await Share.share({ message });
  return true;
}
