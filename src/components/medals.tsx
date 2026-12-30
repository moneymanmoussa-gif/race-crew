import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { format, isPast, parse } from '@/lib/dates';
import { best, canCheck, clock, profileRank, RANKS, STANDARDS, typeRank } from '@/lib/medals';
import { findRace, firstName, ME, myCommitted } from '@/lib/select';
import { slotName } from '@/lib/social';
import { useStore } from '@/lib/store';
import { dressed, EXAMPLE, hung } from '@/lib/wall';
import { TYPES, type Medal as MedalType, type Person, type RaceType, type Rank } from '@/lib/types';
import { RaceMedal, Rack, wonAt } from './race-medal';
import { Button, Icon, METALS, Row, s, T, tap, useColors } from './ui';

const KINDS = Object.keys(TYPES) as RaceType[];

const openLog = (person: string) => router.push({ pathname: '/log', params: { person } });
export const addMedal = (race?: string) => router.push({ pathname: '/medal', params: race ? { race } : {} });

/** The medals on a profile: a hanger with the newest ones, and the best time in each kind of race. */
export function Cabinet({ person }: { person: Person }) {
  const { state } = useStore();
  const own = person.id === ME;
  const medals = own ? state.medals : person.medals;
  const rank = profileRank(person.medals), many = medals.length;
  if (!own && !many) return null;
  // Before the first medal, the ones of my next races hang there, faint. Those are mine as soon as I finish.
  const coming = own && !many ? myCommitted(state).filter((r) => !isPast(r)).slice(0, 5) : [];
  const list = many ? dressed(state, medals) : coming.length ? coming.map((r) => ({ ...wonAt(r), id: r.id, secs: null, rank: 1 as const })).reverse() : EXAMPLE.slice(0, 5);
  const row = <Rack medals={list} next={!many} />;
  return (
    <View style={{ gap: 14 }}>
      <View style={s.between}>
        <T kind="heading">Medals</T>
        {rank > 0 && <RankTag rank={rank} />}
      </View>
      {many
        ? <Pressable accessibilityRole="button" accessibilityLabel={`${many} ${many === 1 ? 'medal' : 'medals'}. Open the race log`} onPress={() => { tap(); openLog(person.id); }} style={({ pressed }) => pressed && { opacity: 0.8 }}>{row}</Pressable>
        : row}
      {!many && <T>{coming.length ? `Finish ${coming[0].name} and its medal hangs here${coming.length > 1 ? ', with the rest to follow' : ''}.` : 'Finish a race, or add ones you’ve already done, and your medals hang here for your friends to see.'}</T>}
      {!!many && (
        <View style={m.bests}>
          {KINDS.filter((k) => medals.some((x) => x.type === k)).map((k) => {
            const of = medals.filter((x) => x.type === k).length, top = best(k, medals);
            return (
              <View key={k} accessible style={m.best}>
                <T kind="heading" maxFontSizeMultiplier={1.2}>{top ? clock(top.secs) : `${of} done`}</T>
                <T kind="small" maxFontSizeMultiplier={1.3}>{TYPES[k].name}{top && of > 1 ? `, best of ${of}` : ''}</T>
              </View>
            );
          })}
        </View>
      )}
      {own && hung(state).length > 0 && <Button title="Share my medals" onPress={() => router.push('/medal-wall')} />}
      <View style={s.pair}>
        {!!many && <Button style={s.flex} quiet title={`Race log (${many})`} onPress={() => openLog(person.id)} />}
        {own && <Button style={s.flex} quiet={!!many} title={many ? 'Add a race' : 'Add a race you’ve done'} onPress={() => addMedal()} />}
      </View>
      {own && !many && <Button quiet title="See an example" onPress={() => router.push('/medal-wall')} />}
    </View>
  );
}

export function RankTag({ rank }: { rank: Rank }) {
  const metal = METALS[rank];
  return (
    <View style={[m.tag, { backgroundColor: metal.fill, borderColor: metal.edge }]}>
      {rank > 2 && <Icon ios={rank === 4 ? 'crown.fill' : 'star.fill'} web={rank === 4 ? 'crown' : 'star'} size={14} color={metal.on} />}
      <T kind="bold" color={metal.on} style={{ fontSize: 14 }}>{RANKS[rank]}</T>
    </View>
  );
}

/** The blue tick on a result we matched. */
export function Seal({ size = 18 }: { size?: number }) {
  const c = useColors();
  return <View accessible accessibilityLabel="Verified result"><Icon ios="checkmark.seal.fill" web="verified" size={size} color={c.blue} /></View>;
}

/** Where a medal stands with its check, in one line. Only my own medals carry more than "Verified". */
export function checkLine(m: MedalType) {
  if (m.verified) return 'Verified result';
  if (m.waiting) return `Checking your result${(m.goal ?? 0) > 2 ? ` for ${RANKS[m.goal!].toLowerCase()}` : ''}`;
  if (m.note) return `Result not matched: ${m.note}`;
  return canCheck(m) && (m.goal ?? 0) > 2 ? `Get it checked to turn it ${m.goal === 4 ? 'elite' : 'gold'}` : '';
}

/** One finished race in the log. */
export function MedalRow({ medal, all, first, onPress }: { medal: MedalType; all: MedalType[]; first?: boolean; onPress?: () => void }) {
  const { state } = useStore();
  const c = useColors();
  const isBest = all.filter((x) => x.type === medal.type && x.secs).length > 1 && best(medal.type, all)?.id === medal.id;
  // Courses without time ranks take the metal of that whole kind.
  const rank = STANDARDS[medal.type] ? medal.rank : typeRank(medal.type, all);
  const time = clock(medal.secs) || 'No time';
  // With large text the time goes under the name, so the name keeps its room.
  const large = useWindowDimensions().fontScale > 1.25;
  return (
    <Row
      first={first} title={medal.name} left={<RaceMedal {...medal} city={findRace(state, medal.race ?? '')?.city} rank={rank} size={54} strap={0.14} label="" />} onPress={onPress}
      sub={[
        large && `${time}${isBest ? ', personal best' : ''}`,
        [format(parse(medal.date), { month: 'short', day: 'numeric', year: 'numeric' }), RANKS[rank], medal.shown ? '' : 'only you see this'].filter(Boolean).join(' · '),
        checkLine(medal),
      ].filter(Boolean).join('\n')}
      right={large ? medal.verified && <Seal /> : (
        <View style={{ alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {medal.verified && <Seal />}
            <T kind="sub">{time}</T>
          </View>
          {isBest && <T kind="small" color={c.red} style={{ fontWeight: '600' }}>Personal best</T>}
        </View>
      )}
    />
  );
}

/** What someone races in, from their gear picks. */
export function GearUsed({ person }: { person: Pick<Person, 'id' | 'name' | 'gear'> }) {
  const gear = Object.entries(person.gear).flatMap(([key, item]) => {
    const [type, slot] = key.split('|') as [RaceType, string];
    return TYPES[type] ? [{ key, item, about: `${TYPES[type].name}: ${slotName(type, slot)}` }] : [];
  });
  if (!gear.length) return null;
  return (
    <View>
      <T kind="heading">What {person.id === ME ? 'you use' : `${firstName(person)} uses`}</T>
      {gear.map((g, i) => <Row key={g.key} first={!i} title={g.item} sub={g.about} />)}
    </View>
  );
}

const m = StyleSheet.create({
  bests: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  best: { width: '33.33%', paddingRight: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 4 },
});
