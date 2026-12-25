import { BarlowCondensed_700Bold, useFonts } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <StoreProvider>
      <Root />
    </StoreProvider>
  );
}

function Root() {
  const scheme = useColorScheme();
  const { ready, state } = useStore();
  const [fonts, fontError] = useFonts({ BarlowCondensed_700Bold });
  const show = ready && (fonts || !!fontError);
  useEffect(() => {
    if (show) SplashScreen.hideAsync();
  }, [show]);
  if (!show) return null;

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!state.onboarded}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={state.onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="race/[id]" options={sheet} />
          <Stack.Screen name="person/[id]" options={sheet} />
          <Stack.Screen name="add-race" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

// A half-height sheet that leaves the map behind it usable.
const sheet = {
  presentation: 'formSheet' as const,
  sheetAllowedDetents: [0.55, 1],
  sheetLargestUndimmedDetentIndex: 0,
  sheetGrabberVisible: true,
  sheetCornerRadius: 24,
};
