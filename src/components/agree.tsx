import { useStore } from '@/lib/store';
import { openPage, pageUrl } from '@/lib/legal';
import { Button, Screen, T } from './ui';

/** Shown once when the terms have changed since someone joined. */
export function Agree() {
  const { agree, signOut } = useStore();
  return (
    <Screen>
      <T kind="title" style={{ paddingTop: 48 }}>We’ve updated our terms</T>
      <T>Please read the terms of use and the privacy policy, then agree to carry on. Race Crew is for people 18 and over.</T>
      {!!pageUrl('terms') && <Button quiet title="Read the terms of use" onPress={() => openPage('terms')} />}
      {!!pageUrl('privacy') && <Button quiet title="Read the privacy policy" onPress={() => openPage('privacy')} />}
      <Button title="I’m 18 or older and I agree" onPress={() => { agree(); }} />
      <Button quiet title="Sign out" onPress={() => { signOut(); }} />
    </Screen>
  );
}
