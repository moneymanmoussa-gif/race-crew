import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, useWindowDimensions, View } from 'react-native';

import { Film, Tape, useFilm } from '@/components/day-one';
import { Close } from '@/components/race-bits';
import { Button, FIXED, Icon, s, Screen, success, T, useColors } from '@/components/ui';
import { ask, tell } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { film } from '@/lib/clip-files';
import { useClips } from '@/lib/clips';
import { daysTo, format } from '@/lib/dates';
import { clipWords, lockOf, opensOn, PROMPTS } from '@/lib/day-one';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Race } from '@/lib/types';

/** Ten seconds from day one, locked until the finish. */
export default function DayOne() {
  const { race: id } = useLocalSearchParams<{ race?: string }>();
  const { state } = useStore(), race = findRace(state, id);
  if (!race || !state.mine[race.id]?.stage) return <Screen sheet><View style={s.between}><T kind="title">Message from day one</T><Close /></View><T>Say you’re in for a race first. Then you can leave yourself a message for the finish.</T></Screen>;
  return <Message race={race} />;
}

function Message({ race }: { race: Race }) {
  const { state } = useStore(), { clips, keep, unseal, drop } = useClips();
  const c = useColors(), { width } = useWindowDimensions(), wide = Math.min(width - 32, 440);
  const kept = clips[race.id], [early, setEarly] = useState(false), lock = lockOf(race, early ? 3 : state.mine[race.id].stage, kept), n = daysTo(race);
  /** Just filmed and not kept yet */
  const [draft, setDraft] = useState<{ uri: string; secs: number } | null>(null), [busy, setBusy] = useState(false), [tear, setTear] = useState(false), [turn, setTurn] = useState<'start' | 'finish' | ''>(''), [go, setGo] = useState(0);
  const start = useFilm(kept?.start), finish = useFilm(kept?.finish), which = lock === 'open' ? 'finish' : 'start', by = state.name || 'You';

  const shoot = async () => {
    setBusy(true);
    try { const got = await film(); if (got) setDraft(got); }
    catch (e) { console.warn('Could not film', e); tell('That didn’t work', 'Please try again.'); }
    setBusy(false);
  };
  const save = async () => {
    if (!draft) return;
    setBusy(true);
    if (await keep(race.id, which, draft.uri, draft.secs)) { success(); setDraft(null); }
    setBusy(false);
  };
  const remove = () => ask('Delete this message?', 'It’s gone for good, and you won’t have seen it.', [{ text: 'Delete it', danger: true, onPress: () => { drop(race.id); } }]);
  // The iPhone hands over the film. A browser only gets the words.
  const share = (x: 'start' | 'finish') => { const url = x === 'start' ? start : finish; Share.share(LIVE || url?.startsWith('file') ? { url: url ?? '', message: clipWords(race, x) } : { message: clipWords(race, x) }).catch(() => {}); };
  const head = (title: string) => <View style={s.between}><T kind="title" style={s.flex}>{title}</T><Close /></View>;
  const tall = { width: Math.min(wide, 300), aspectRatio: 3 / 4, alignSelf: 'center' as const };

  if (draft) return (
    <Screen sheet>
      {head(which === 'start' ? 'One look, then it’s locked' : 'Your answer')}
      <Film key={draft.uri} uri={draft.uri} play={1} loop style={tall} label="What you just filmed" />
      <Button title={busy ? 'One moment…' : which === 'start' ? 'Lock it away' : 'Keep it'} disabled={busy} onPress={() => { save(); }} />
      <Button quiet title="Film it again" disabled={busy} onPress={() => { shoot(); }} />
      <Button quiet title="Never mind" disabled={busy} onPress={() => setDraft(null)} />
    </Screen>
  );

  if (lock === 'empty' || lock === 'late') return (
    <Screen sheet>
      {head(lock === 'late' ? 'No message this time' : 'Ten seconds for finish-line you')}
      <View style={{ backgroundColor: c.soft, borderRadius: 18, padding: 22, alignItems: 'center' }}><Tape race={race} by={by} width={Math.min(wide - 44, 320)} /></View>
      {lock === 'late' ? <T>This one is over, so day one has passed. Leave yourself a message when you join your next race.</T> : (
        <>
          <T>Film yourself today. Nobody can watch it until {race.name} is done, not even you.</T>
          <View>
            <T kind="heading">Not sure what to say?</T>
            {PROMPTS.map((x) => <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FIXED.red }} /><T style={s.flex}>{x}</T></View>)}
          </View>
          <Button title={busy ? 'One moment…' : 'Film it'} disabled={busy} onPress={() => { shoot(); }} />
          <T kind="small">Only you can see it. It stays on this phone, and it’s gone if you delete the app.{LIVE ? '' : ' This is a demo: a phone opens its camera, and a computer asks for a video.'}</T>
        </>
      )}
    </Screen>
  );

  if (lock !== 'open') return (
    <Screen sheet>
      {head(lock === 'locked' ? 'Locked' : 'You’ve got a message')}
      <View style={{ backgroundColor: c.soft, borderRadius: 18, padding: 22, paddingVertical: 34, alignItems: 'center', overflow: 'hidden' }}>
        <Tape race={race} by={by} at={kept?.start?.at} width={Math.min(wide - 44, 320)} sealed tear={tear} onTorn={() => { unseal(race.id).then(() => { setTurn('start'); setGo((x) => x + 1); }); }} />
      </View>
      {lock === 'locked' && <T>It opens in {n} {n === 1 ? 'day' : 'days'}, once {race.name} is done. No peeking.</T>}
      {lock === 'today' && <T>It’s race day. Come back when you’re across the line.</T>}
      {lock === 'ready' && <T>From you, on {format(new Date(kept?.start?.at ?? ''), { weekday: 'long', month: 'long', day: 'numeric' })}. You hadn’t done any of it yet.</T>}
      {lock !== 'locked' && <Button title={lock === 'today' ? 'I’m across the line' : 'Break the seal'} disabled={tear} onPress={() => { setEarly(true); setTear(true); success(); }} />}
      {!LIVE && lock === 'locked' && <Button quiet title="Demo: jump to the finish" onPress={() => setEarly(true)} />}
      <Button quiet title="Delete this message" onPress={remove} />
      <T kind="small">Only you can see it. It stays on this phone, and it’s gone if you delete the app.</T>
    </Screen>
  );

  const play = (x: 'start' | 'finish') => { setTurn(x); setGo((y) => y + 1); };
  const both = !!kept?.finish, half = { flex: 1, aspectRatio: 3 / 4 };
  const pane = (x: 'start' | 'finish', uri: string | null | undefined, at: string | undefined, title: string) => (
    <View style={[both ? s.flex : { alignSelf: 'center', width: tall.width }, { gap: 8 }]}>
      {uri ? <Film key={uri} uri={uri} play={turn === x ? go : 0} onEnd={() => { if (x === 'start' && both && turn === 'start') play('finish'); }} style={both ? { width: '100%', aspectRatio: 9 / 14 } : tall} label={title} />
        : <View style={[both ? half : tall, { backgroundColor: c.soft, borderRadius: 18, alignItems: 'center', justifyContent: 'center', padding: 12 }]}>{uri === null && <T kind="small">This video is no longer on the phone.</T>}</View>}
      <View><T kind="sub">{title}</T>{!!at && <T kind="small">{format(new Date(at), { month: 'long', day: 'numeric', year: 'numeric' })}</T>}</View>
    </View>
  );
  return (
    <Screen sheet>
      {head(both ? 'Then and now' : 'From day one')}
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {pane('start', start, kept?.start?.at, 'Day one')}
        {both && pane('finish', finish, kept?.finish?.at, 'The finish')}
      </View>
      {both && <Button title="Play one after the other" onPress={() => play('start')} />}
      {!both && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon ios="video.fill" web="videocam" size={26} color={c.blue} /><View style={s.flex}><T kind="bold">Answer yourself</T><T kind="small">Ten seconds from the finish line, next to day one.</T></View></View>
          <Button title={busy ? 'One moment…' : 'Film your answer'} disabled={busy} onPress={() => { shoot(); }} />
        </View>
      )}
      <View style={s.pair}>
        {!!start && <Button style={s.flex} quiet title="Share day one" onPress={() => share('start')} />}
        {!!finish && <Button style={s.flex} quiet title="Share the finish" onPress={() => share('finish')} />}
      </View>
      <Button quiet title={both ? 'Delete both' : 'Delete it'} onPress={() => ask(both ? 'Delete both videos?' : 'Delete this video?', 'They only exist on this phone, so they’re gone for good.', [{ text: 'Delete', danger: true, onPress: () => { drop(race.id); } }])} />
      <T kind="small">Only you can see {both ? 'them' : 'it'}, unless you share {both ? 'them' : 'it'}.</T>
    </Screen>
  );
}
