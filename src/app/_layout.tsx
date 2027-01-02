import { BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold_Italic, useFonts } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Agree } from '@/components/agree';
import { Notices } from '@/components/notices';
import { Offline } from '@/components/offline';

import { LIVE } from '@/lib/backend';
import { FacesProvider } from '@/lib/faces';
import { ClipsProvider } from '@/lib/clips';
import { PhotosProvider } from '@/lib/medal-photos';
import { usePush } from '@/lib/push';
import { TERMS } from '@/lib/terms';
import { StoreProvider, useStore } from '@/lib/store';

/** Anything that breaks while drawing a screen ends up here instead of closing the app. */
export { Oops as ErrorBoundary } from '@/components/oops';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <StoreProvider>
      <FacesProvider>
        <PhotosProvider>
          <ClipsProvider>
            <Root />
          </ClipsProvider>
        </PhotosProvider>
      </FacesProvider>
    </StoreProvider>
  );
}

function Root() {
  const scheme = useColorScheme();
  const { ready, state, uid, unreachable, refresh } = useStore();
  usePush(state, uid, refresh);
  const [fonts, fontError] = useFonts({ BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold_Italic });
  const show = ready && (fonts || !!fontError);
  useEffect(() => {
    if (show) SplashScreen.hideAsync();
  }, [show]);
  if (!show) return null;
  // Signed in, but we have never managed to load this person's profile
  if (LIVE && uid && !state.onboarded && unreachable) return <Offline />;
  if (LIVE && uid && state.onboarded && state.agreed !== null && state.agreed !== TERMS) return <Agree />;

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Every screen sits behind a guard: when a guard closes, the app lands on whatever is still open. */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!uid}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={!!uid && !state.onboarded}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={!!uid && state.onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="race/[id]" options={sheet} />
          <Stack.Screen name="person/[id]" options={sheet} />
          <Stack.Screen name="city/[id]" options={sheet} />
          <Stack.Screen name="club/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add-race" options={{ presentation: 'modal' }} />
          <Stack.Screen name="gear/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add-friend" options={{ presentation: 'modal' }} />
          <Stack.Screen name="send-plan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="call-out" options={{ presentation: 'modal' }} />
          <Stack.Screen name="puzzle" options={{ presentation: 'modal' }} />
          <Stack.Screen name="golden" options={{ presentation: 'modal' }} />
          <Stack.Screen name="day-one" options={{ presentation: 'modal' }} />
          <Stack.Screen name="year" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="invite-race" options={{ presentation: 'modal' }} />
          <Stack.Screen name="picture" options={{ presentation: 'modal' }} />
          <Stack.Screen name="log" options={{ presentation: 'modal' }} />
          <Stack.Screen name="medal" options={{ presentation: 'modal' }} />
          <Stack.Screen name="medal-wall" options={{ presentation: 'modal' }} />
          <Stack.Screen name="check" options={{ presentation: 'modal' }} />
          <Stack.Screen name="review" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="whole-plan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plans" options={{ presentation: 'modal' }} />
          <Stack.Screen name="session" options={{ presentation: 'modal' }} />
          {/* Swiping down by accident would lose a workout that is under way. */}
          <Stack.Screen name="follow" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="library" options={{ presentation: 'modal' }} />
          <Stack.Screen name="routine" options={{ presentation: 'modal' }} />
          <Stack.Screen name="workout" options={{ presentation: 'modal' }} />
          <Stack.Screen name="move" options={{ presentation: 'modal' }} />
          <Stack.Screen name="training-days" options={{ presentation: 'modal' }} />
          <Stack.Screen name="workouts" options={{ presentation: 'modal' }} />
          <Stack.Screen name="talk" options={{ presentation: 'modal' }} />
          <Stack.Screen name="new-meet" options={{ presentation: 'modal' }} />
          <Stack.Screen name="race-week" options={{ presentation: 'modal' }} />
          <Stack.Screen name="goal-time" options={{ presentation: 'modal' }} />
          <Stack.Screen name="progress" options={{ presentation: 'modal' }} />
          <Stack.Screen name="athletes" options={{ presentation: 'modal' }} />
          <Stack.Screen name="compare/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="season" options={{ presentation: 'modal' }} />
          <Stack.Screen name="share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="start" options={{ presentation: 'modal' }} />
          <Stack.Screen name="good-luck" options={{ presentation: 'modal' }} />
          <Stack.Screen name="extra" options={{ presentation: 'modal' }} />
          <Stack.Screen name="connect" options={{ presentation: 'modal' }} />
          <Stack.Screen name="joined" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plus" options={{ presentation: 'modal' }} />
          <Stack.Screen name="credits" options={{ presentation: 'modal' }} />
          <Stack.Screen name="challenge" options={{ presentation: 'modal' }} />
          <Stack.Screen name="new-challenge" options={{ presentation: 'modal' }} />
          <Stack.Screen name="rules" options={{ presentation: 'modal' }} />
          <Stack.Screen name="notifications" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
      <Notices />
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
