import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { LIVE } from '@/lib/backend';
import { canGo } from '@/lib/photo-store';
import { Button, Screen, T } from './ui';

/** What people see when a screen breaks: a way back in, not a closed app. */
export function Oops({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.warn('A screen broke', error);
    // It may have happened before the first screen was up.
    SplashScreen.hideAsync().catch(() => {});
  }, [error]);
  const fresh = async () => {
    // The saved copy itself may be the problem.
    const keys = await AsyncStorage.getAllKeys().catch(() => []);
    await AsyncStorage.multiRemove(keys.filter((k) => (LIVE ? canGo(k) : k.startsWith('race-crew/')))).catch(() => {});
    retry();
  };
  return (
    <Screen>
      <T kind="title" style={{ paddingTop: 48 }}>That wasn’t supposed to happen</T>
      <T>Something in the app broke. {LIVE ? 'Your account and your training are safe.' : 'Try again first.'}</T>
      <Button title="Try again" onPress={() => { retry(); }} />
      <Button quiet title={LIVE ? 'Load everything again' : 'Start the demo over'} onPress={() => { fresh(); }} />
      <T kind="small">{LIVE ? 'If it keeps breaking, load everything again. That clears this phone’s copy and gets a fresh one from your account.' : 'Starting over clears what you did in the demo.'}</T>
    </Screen>
  );
}
