import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Fan, GoldenPicture, MiniGold, NIGHT } from '@/components/golden';
import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Button, Check, Field, FIXED, Row, s, Screen, success, T } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { format, isPast } from '@/lib/dates';
import { goldenLeft, goldenWords, isGold, myGolden } from '@/lib/golden';
import { mainRace, me } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Three golden bibs to give away, ever. */
export default function GoldenScreen() {
  const { state, getGolden, giveGolden, inviteTo } = useStore();
  const { width } = useWindowDimensions(), { view, busy, send } = useSend();
  const [pick, setPick] = useState(0), [name, setName] = useState(''), [withRace, setWithRace] = useState(true);
  const none = !state.golden.length;
  useEffect(() => { if (LIVE && none) getGolden(); }, [none, getGolden]);

  const bibs = myGolden(state), bib = bibs.find((g) => g.n === pick), by = state.name || 'Your friend', left = goldenLeft(state);
  const main = mainRace(state, me(state)), race = main && !main.private && !isPast(main) ? main : undefined;
  const open = (n: number, who: string) => { setPick(n); setName(who); };

  if (bib?.code) {
    const who = name.trim(), code = bib.code;
    const give = async () => {
      if (!(await send(goldenWords(who, code, withRace ? race : undefined)))) return;
      // Whoever types in the code then sees which race I’m on.
      if (race && withRace) inviteTo(race);
      giveGolden(bib.n, who);
      success();
      setPick(0);
    };
    return (
      <Screen sheet>
        <View style={s.between}>
          <T kind="title" style={s.flex}>Give a golden bib</T>
          <Close />
        </View>
        <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}><GoldenPicture ref={view} n={bib.n} name={who} by={by} code={code} width={Math.min(width - 32, 360)} /></View>
        <Field label="Who gets this one?" value={name} onChangeText={setName} placeholder="Their first name" maxLength={14} autoCorrect={false} returnKeyType="done" />
        {race && <Row first title={`Tell them you’re doing ${race.name}`} sub="So they can join you when they sign up" left={<Check on={withRace} />} checked={withRace} onPress={() => setWithRace(!withRace)} />}
        <Button title={who ? `Send ${who} the bib` : 'Type a name first'} disabled={busy || !who} onPress={() => { give(); }} />
        <Button quiet title="Not now" onPress={() => setPick(0)} />
        <T kind="small">The name stays on your phone. If they never sign up, the bib is still yours to give to someone else.</T>
      </Screen>
    );
  }
  return (
    <Screen
      sheet tone={NIGHT}
      header={
        <>
          <View style={s.between}>
            <T kind="title" color={FIXED.white} style={s.flex}>{left === 3 ? 'Three golden bibs' : left ? `${left === 1 ? 'One golden bib' : 'Two golden bibs'} left` : 'All three are gone'}</T>
            <Close />
          </View>
          <Fan bibs={bibs} by={by} width={Math.min(width - 32, 400)} />
          <T color={FIXED.onBlue}>You get three, and never more. Give them to people who should be out there with you.</T>
        </>
      }>
      {none && LIVE && <Button quiet title="Try again" onPress={() => { getGolden(); }} />}
      <View>
        {bibs.map((g, i) => (
          <Row
            key={g.n} first={!i} left={<MiniGold n={g.n} faded={g.state === 'used' && !g.person} />}
            title={g.state === 'used' ? g.name || 'Taken' : g.state === 'sent' ? `For ${g.name}` : 'Still yours to give'}
            sub={g.used ? `Joined on ${format(new Date(g.used), { month: 'long', day: 'numeric' })}` : g.state === 'sent' ? 'Waiting for them to sign up' : 'For someone who isn’t on Race Crew yet'}
            right={g.state === 'used' ? undefined : <Button quiet={g.state === 'sent'} title={g.state === 'sent' ? 'Send again' : 'Give'} onPress={() => open(g.n, g.name)} />}
            onPress={g.person ? () => router.push({ pathname: '/person/[id]', params: { id: g.person!.id } }) : undefined}
          />
        ))}
      </View>
      <View style={{ gap: 6 }}>
        <T kind="heading">What a golden bib does</T>
        <T>Whoever signs up with it is your friend right away. For a year their name is gold on their friends’ maps.</T>
        <T>{isGold(state) ? 'Yours is gold too.' : 'Once all three of yours have signed up, your name turns gold too.'}</T>
      </View>
    </Screen>
  );
}
