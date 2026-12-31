import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { openCallOut } from '@/components/callout';
import { PieceIcon, PuzzleMedal, PuzzlePicture } from '@/components/puzzle';
import { WallColors, type Paint } from '@/components/medal-wall';
import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Avatar, Button, Check, Mark, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { pieceLine, puzzleMessage, puzzleOf, puzzleWords } from '@/lib/puzzle';
import { findRace, ME } from '@/lib/select';
import { useStore } from '@/lib/store';

/** The medal my friends and I hold together for one race, a piece each. */
export default function PuzzleScreen() {
  const { race: id } = useLocalSearchParams<{ race?: string }>();
  const { state, inviteTo } = useStore();
  const { width } = useWindowDimensions(), c = useColors();
  const { view, busy, send } = useSend();
  const [together, setTogether] = useState(false), [sharing, setSharing] = useState(false), [paint, setPaint] = useState<Paint>('yellow'), [withCode, setWithCode] = useState(true);
  const race = findRace(state, id), puzzle = race && puzzleOf(state, race);
  if (!race || !puzzle) return <Screen sheet><View style={s.between}><T kind="title">Puzzle medal</T><Close /></View><T>Say you’re in for a race first. Then you get a piece of its medal.</T></Screen>;

  const words = puzzleWords(puzzle), wide = Math.min(width - 32, 400);
  const loose = puzzle.holders.some((h) => !h.done);
  const code = puzzle.open && withCode ? state.code : '';
  const share = async () => {
    const sent = await send(puzzleMessage(puzzle, code).message);
    // Whoever types in my code then sees which race it is about.
    if (sent && code) inviteTo(race);
  };
  if (sharing) return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{puzzle.open ? 'Find the missing piece' : 'Share the medal'}</T>
        <Close />
      </View>
      <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden' }}>
        <PuzzlePicture ref={view} puzzle={puzzle} name={state.name} code={code} paint={paint} width={wide} />
      </View>
      <WallColors value={paint} onChange={setPaint} />
      <Button title={puzzle.open ? 'Send it to someone' : 'Share'} disabled={busy} onPress={() => { share(); }} />
      <Button quiet title="Back to the pieces" onPress={() => setSharing(false)} />
      {puzzle.open && !!state.code && <Row first title="Add my friend code" sub="So they can add you. Leave it off for public posts." left={<Check on={withCode} />} checked={withCode} onPress={() => setWithCode(!withCode)} />}
      <T kind="small">{race.private ? 'This race is private, and the picture shows its name. ' : ''}{puzzle.holders.length > 1 ? 'Your friends’ names aren’t on it.' : ''}</T>
    </Screen>
  );
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{words.title}</T>
        <Close />
      </View>
      <T>{words.text}{puzzle.more > 0 ? ` ${puzzle.more} more of your friends ${puzzle.more === 1 ? 'is' : 'are'} on this race too.` : ''}</T>
      <Pressable accessible={false} onPress={() => { if (loose) { setTogether(!together); success(); } }} style={{ backgroundColor: c.soft, borderRadius: 18, alignItems: 'center', overflow: 'hidden' }}>
        <PuzzleMedal puzzle={puzzle} width={Math.min(wide, 372)} together={together} />
      </Pressable>
      {loose && <Button quiet title={together ? 'Take it apart' : 'Put it together'} onPress={() => { setTogether(!together); success(); }} />}
      {(!puzzle.past || puzzle.done > 0) && <Button title={puzzle.open ? 'Find the missing piece' : 'Share the medal'} onPress={() => setSharing(true)} />}
      <View>
        {puzzle.holders.map((h, i) => (
          <Row
            key={h.person.id} first={!i} title={h.person.id === ME ? `${h.person.name} (you)` : h.person.name} sub={pieceLine(puzzle, h)} left={<Avatar person={h.person} />} right={<PieceIcon puzzle={puzzle} i={i} />}
            onPress={h.person.id === ME ? undefined : () => router.push({ pathname: '/person/[id]', params: { id: h.person.id } })}
          />
        ))}
        {puzzle.open && <Row title="Who’s missing?" sub="Call out a friend for this race" left={<Mark ios="megaphone.fill" web="campaign" />} right={<PieceIcon puzzle={puzzle} i={puzzle.holders.length} />} onPress={() => openCallOut({ race: race.id })} />}
      </View>
      <T kind="small">{puzzle.past ? 'Every piece is made of the medal its owner earned.' : 'After the race, every piece turns into the metal its owner earned.'} Only friends are on it, not everyone in the race’s crew.</T>
    </Screen>
  );
}
