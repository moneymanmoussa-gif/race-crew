import { useState } from 'react';
import { View } from 'react-native';

import { Bib, Button, CityField, Field, FIXED, Screen, T } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Welcome() {
  const { patch } = useStore();
  const [name, setName] = useState('');
  const [home, setHome] = useState('Denver');
  return (
    <Screen
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>Race Crew</T>
            <T color={FIXED.onBlue}>Pick a race, commit with your crew, and train for it together.</T>
          </View>
          <Bib race="Your first race" name={name.trim() || 'You'} foot={home} />
        </>
      }>
      <Field label="Name on your bib" value={name} onChangeText={setName} placeholder="First name" maxLength={24} autoComplete="given-name" returnKeyType="done" />
      <CityField label="Home city" value={home} onChange={setHome} />
      <T kind="small">Your city puts you on the map. We never ask for your exact location.</T>
      <Button title="Show me the races" disabled={!name.trim()} onPress={() => patch({ name: name.trim(), home, onboarded: true })} />
    </Screen>
  );
}
