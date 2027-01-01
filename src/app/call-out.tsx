import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { CalloutPicture } from '@/components/callout';
import { PushCard } from '@/components/notices';
import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Avatar, Button, Chips, Field, FIXED, Icon, s, Screen, success, T, tap, useColors } from '@/components/ui';
import { calloutKey, calloutOf, calloutRaces, calloutWords, HOURS, hoursLeft, leftWords, stampedWords, toCallOut } from '@/lib/callout';
import { findRace, firstName, mainRace, me } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Put someone's name on the bib of a race and send it, or see how one went. */
export default function CallOut() {
  const { race: raceId, to, key } = useLocalSearchParams<{ race?: string; to?: string; key?: string }>();
  const { state, callOut, noteCallout, inviteTo } = useStore();
  const { width } = useWindowDimensions(), c = useColors();
  const { view, busy, send } = useSend();
  const races = calloutRaces(state), first = races.find((r) => r.id === raceId) ?? races.find((r) => r.id === mainRace(state, me(state))?.id) ?? races[0];
  const [pick, setPick] = useState(first?.id ?? ''), [who, setWho] = useState(to ?? ''), [name, setName] = useState('');
  const [sent, setSent] = useState(key ?? '');
  const wide = Math.min(width - 32, 360), by = state.name || 'Your friend';

  // One that is on its way or done
  const found = state.callouts.find((x) => calloutKey(x) === sent), shown = found && calloutOf(state, found);
  if (shown) {
    const { race, fate, callout } = shown, out = !callout.to;
    const words = fate === 'waiting' ? calloutWords(shown.name, race, state.code) : stampedWords(shown);
    const settle = (answer: 1 | 2) => { noteCallout({ name: shown.name, race: race.id, at: callout.at, answer }); success(); };
    return (
      <Screen sheet>
        <View style={s.between}><T kind="title" style={s.flex}>{fate === 'waiting' ? `${shown.name} is up` : fate === 'in' ? `${shown.name} is in` : fate === 'dodged' ? `${shown.name} dodged it` : `${shown.name} ran out of time`}</T><Close /></View>
        <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
          <CalloutPicture ref={view} race={race} name={shown.name} by={by} fate={fate} left={hoursLeft(callout)} code={state.code} width={wide} />
        </View>
        {fate === 'waiting' && <T>{leftWords(hoursLeft(callout))}. {out ? `When you hear from ${shown.name}, say how it went.` : `${shown.name} sees it in Friends. You’ll see the answer here.`}</T>}
        {out && fate !== 'in' && fate !== 'dodged' && (
          <View style={s.pair}>
            <Button style={s.flex} title="They’re in" onPress={() => settle(1)} />
            <Button style={s.flex} quiet title="They dodged" onPress={() => settle(2)} />
          </View>
        )}
        <Button quiet={out && fate !== 'in' && fate !== 'dodged'} title="Send the picture" disabled={busy} onPress={() => { send(words); }} />
        <Button quiet title="Call out someone else" onPress={() => { setSent(''); setWho(''); setName(''); }} />
        {!out && fate === 'waiting' && <PushCard title={`Hear it when ${shown.name} answers`} />}
      </Screen>
    );
  }

  const race = findRace(state, pick);
  if (!race || !races.length) return <Screen sheet><View style={s.between}><T kind="title">Call someone out</T><Close /></View><T>Say you’re in for a race first. Then you can put a friend’s name on its bib.</T></Screen>;
  const friends = toCallOut(state, race), friend = friends.find((f) => f.person.id === who && !f.off), other = !friend;
  const shownName = friend ? firstName(friend.person) : name.trim();
  const go = async () => {
    if (friend) {
      const made = { from: 'me', to: friend.person.id, race: race.id, at: '', answer: 0 as const };
      success();
      setSent(calloutKey(made));
      if (!(await callOut(friend.person.id, race.id))) setSent('');
      return;
    }
    if (!(await send(calloutWords(shownName, race, state.code)))) return;
    inviteTo(race);
    noteCallout({ name: shownName, race: race.id, answer: 0 });
    setSent(calloutKey({ from: 'me', to: '', name: shownName, race: race.id, at: '', answer: 0 }));
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Call someone out</T>
        <Close />
      </View>
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        <CalloutPicture ref={view} race={race} name={shownName} by={by} fate="waiting" code={state.code} width={wide} />
      </View>
      {races.length > 1 && <Chips items={races.map((r) => [r.id, r.label] as const)} value={race.id} onChange={setPick} />}
      <View style={{ gap: 8 }}>
        <T kind="heading">Whose name goes on it?</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipBar} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>
          <Face on={other} label="Anyone" onPress={() => setWho('')}>
            <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.dim, alignItems: 'center', justifyContent: 'center' }}><Icon ios="plus" web="add" size={24} color={c.ink} /></View>
          </Face>
          {friends.map((f) => <Face key={f.person.id} on={f.person.id === friend?.person.id} off={f.off} label={firstName(f.person)} note={f.note} onPress={() => setWho(f.person.id)}><Avatar person={f.person} size={56} /></Face>)}
        </ScrollView>
        {other && <Field value={name} onChangeText={setName} placeholder="Their first name" accessibilityLabel="Their first name" maxLength={14} autoCorrect={false} returnKeyType="done" />}
      </View>
      <Button title={friend ? `Call out ${shownName}` : shownName ? `Send ${shownName} the bib` : 'Type a name first'} disabled={busy || (!friend && !shownName)} onPress={() => { go(); }} />
      <T kind="small">{friend ? `${shownName} sees it in Friends and has ${HOURS} hours. If they dodge, the bib gets stamped. In the app, only the two of you see that.` : `Opens your messages with the picture and your friend code. The name stays on your phone.`}{race.private ? ' This race is private, and the picture shows its name.' : ''}</T>
    </Screen>
  );
}

function Face({ on, off, label, note, onPress, children }: { on: boolean; off?: boolean; label: string; note?: string; onPress: () => void; children: React.ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on, disabled: off }} aria-checked={on} accessibilityLabel={note ? `${label}, ${note}` : label} disabled={off} onPress={() => { tap(); onPress(); }}
      style={{ width: 92, alignItems: 'center', gap: 4, paddingVertical: 6, opacity: off ? 0.5 : 1 }}>
      <View style={{ borderRadius: 40, borderWidth: 3, padding: 2, borderColor: on ? FIXED.red : 'transparent' }}>{children}</View>
      <T kind="bold" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 14, color: c.ink }}>{label}</T>
      {!!note && <T kind="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 12.5, lineHeight: 15 }}>{note}</T>}
    </Pressable>
  );
}
