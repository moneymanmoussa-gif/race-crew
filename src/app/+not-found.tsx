import { router } from 'expo-router';

import { Button, Screen, T } from '@/components/ui';

/** For a link that leads nowhere */
export default function NotFound() {
  return (
    <Screen>
      <T kind="title" style={{ paddingTop: 48 }}>Nothing here</T>
      <T>That link doesn’t lead anywhere. It may be from another version of the app.</T>
      <Button title="Open Race Crew" onPress={() => router.replace('/')} />
    </Screen>
  );
}
