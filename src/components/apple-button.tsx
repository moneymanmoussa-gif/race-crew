import * as Apple from 'expo-apple-authentication';
import { useColorScheme } from 'react-native';

/** Apple's own button, which its design rules require. */
export function AppleButton({ onPress }: { onPress: () => void }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Apple.AppleAuthenticationButton
      buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={dark ? Apple.AppleAuthenticationButtonStyle.WHITE : Apple.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={14} style={{ height: 50, alignSelf: 'stretch' }} onPress={onPress}
    />
  );
}
