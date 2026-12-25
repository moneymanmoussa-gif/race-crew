import { Button, Screen, T } from './ui';

import { useStore } from '@/lib/store';

export function Offline() {
  const { refresh, signOut } = useStore();
  return (
    <Screen>
      <T kind="title" style={{ paddingTop: 48 }}>We can’t reach Race Crew</T>
      <T>Check your connection, then try again.</T>
      <Button title="Try again" onPress={refresh} />
      <Button quiet title="Sign out" onPress={signOut} />
    </Screen>
  );
}
