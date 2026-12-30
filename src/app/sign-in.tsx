import { useState } from 'react';
import { Modal, View } from 'react-native';

import { AppleButton } from '@/components/apple-button';
import { Rules } from '@/components/rules';
import { Bib, Button, Check, FIXED, Row, Screen, T } from '@/components/ui';
import { isAdult } from '@/lib/age';
import { signInWithApple } from '@/lib/apple';
import { tell } from '@/lib/ask';
import { setFirstName } from '@/lib/first-name';

export default function SignIn() {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rules, setRules] = useState(false);
  const start = async () => {
    if (!agreed) return tell('One thing first', 'Tick the box to say you’re 18 or older and agree to the terms and community rules.');
    if (busy) return;
    setBusy(true);
    try {
      if (!(await isAdult())) {
        setBusy(false);
        return tell('Race Crew is for adults', 'It’s for people 18 and over, so we can’t make an account for you.');
      }
      const r = await signInWithApple();
      if (r) setFirstName(r.firstName);
    } catch (e) {
      console.warn('Sign-in failed', e);
      tell('We could not sign you in', 'Check your connection and try again.');
    }
    setBusy(false);
  };
  return (
    <Screen
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>Race Crew</T>
            <T color={FIXED.onBlue}>Pick a race, commit with your crew, and train for it together.</T>
          </View>
          <Bib race="Your first race" name="You" foot="On the map" />
        </>
      }>
      <Row first title="I’m 18 or older, and I agree to the terms of use and community rules" left={<Check on={agreed} />} checked={agreed} onPress={() => setAgreed(!agreed)} />
      <AppleButton onPress={start} />
      <Button quiet title="Read the terms, rules and privacy notes" onPress={() => setRules(true)} />
      <Modal visible={rules} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setRules(false)}>
        <Rules onClose={() => setRules(false)} />
      </Modal>
    </Screen>
  );
}
