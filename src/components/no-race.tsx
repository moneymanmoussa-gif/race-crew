import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { Button, Screen, T } from './ui';

export function NoRace({ title, top }: { title: string; top?: ReactNode }) {
  return (
    <Screen>
      <T kind="title">{title}</T>
      {top}
      <T>Commit to a race first. Tap a bib on the map and press I’m in.</T>
      <Button title="Open the map" onPress={() => router.navigate('/')} />
    </Screen>
  );
}
