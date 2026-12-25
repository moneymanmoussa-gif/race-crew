import { useState } from 'react';
import { View } from 'react-native';

import { VisibilityChoice } from '@/components/visibility';
import { Bib, Button, CityField, Field, FIXED, Screen, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { getFirstName } from '@/lib/first-name';
import { useStore } from '@/lib/store';

export default function Welcome() {
  const { saveProfile } = useStore();
  const [name, setName] = useState(getFirstName);
  const [home, setHome] = useState('Denver');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await saveProfile({ name: name.trim(), home, open });
    setBusy(false);
  };
  return (
    <Screen
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>{LIVE ? 'Make your bib' : 'Race Crew'}</T>
            <T color={FIXED.onBlue}>{LIVE ? 'This is how your crew will see you.' : 'Pick a race, commit with your crew, and train for it together.'}</T>
          </View>
          <Bib race="Your first race" name={name.trim() || 'You'} foot={home} />
        </>
      }>
      <Field label="Name on your bib" value={name} onChangeText={setName} placeholder="First name" maxLength={24} autoComplete="given-name" returnKeyType="done" />
      <CityField label="Home city" value={home} onChange={setHome} />
      <T kind="small">Your city puts you on the map. We never ask for your exact location.</T>
      {LIVE && <VisibilityChoice open={open} onChange={setOpen} />}
      <Button title="Show me the races" disabled={!name.trim() || busy} onPress={save} />
    </Screen>
  );
}
