import { Share } from 'react-native';

/** Opens the share menu with these words. False when it was closed without sending. A browser says nothing, which counts as sent. */
export const sendText = (message: string): Promise<boolean> =>
  Share.share({ message }).then((r) => r?.action !== Share.dismissedAction, () => false);
