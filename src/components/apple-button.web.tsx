import { Pressable } from 'react-native';

import { T } from './ui';

/** Browser stand-in for Apple's button. */
export function AppleButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ height: 50, borderRadius: 14, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
      <T kind="bold" color="#fff">Continue with Apple</T>
    </Pressable>
  );
}
