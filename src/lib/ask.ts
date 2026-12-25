import { Alert } from 'react-native';

export type Choice = { text: string; danger?: boolean; onPress: () => void };

export const tell = (title: string, message?: string) => Alert.alert(title, message);
export const ask = (title: string, message: string | undefined, choices: Choice[]) =>
  Alert.alert(title, message, [
    ...choices.map((c) => ({ text: c.text, style: c.danger ? ('destructive' as const) : ('default' as const), onPress: c.onPress })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
