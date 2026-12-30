import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { format, parse } from '@/lib/dates';
import { best, canCheck, clock, profileRank, RANKS, STANDARDS, typeRank } from '@/lib/medals';
import { firstName, ME } from '@/lib/select';
import { slotName } from '@/lib/social';
import { useStore } from '@/lib/store';
import { hung } from '@/lib/wall';
import { TYPES, type Medal as MedalType, type Person, type RaceType, type Rank } from '@/lib/types';
import { Button, CONDENSED, FIXED, Icon, METALS, Row, s, T, tap, useColors } from './ui';

const KINDS = Object.keys(TYPES) as RaceType[];
/** What is stamped on the medal. Kinds without one distance get their symbol. */
export const STAMP: Partial<Record<RaceType, string>> = { marathon: '26.2', half: '13.1' };

/** A medal on its ribbon. Rank 0 is the empty hook for one you have not earned yet. */
export function Medal({ type, rank, size = 64 }: { type: RaceType; rank: Rank; size?: number }) {
  const c = useColors();
  const metal = METALS[rank];
  const color = rank ? metal.on : c.dim;
  const strap = { position: 'absolute' as const, top: 0, width: size * 0.26, height: size * 0.5, backgroundColor: rank ? FIXED.blue : c.rule };
  return (
    <View accessible accessibilityLabel={rank ? `${RANKS[rank]} medal, ${TYPES[type].name}` : `${TYPES[type].name}, not earned yet`} style={{ width: size, height: size * 1.28, alignItems: 'center' }}>
      <View style={[strap, { left: size * 0.17, transform: [{ rotate: '-18deg' }] }]} />
      <View style={[strap, { right: size * 0.17, transform: [{ rotate: '18deg' }] }, !!rank && { backgroundColor: FIXED.red }]} />
      <View style={{
        position: 'absolute', bottom: 0, width: size * 0.92, height: size * 0.92, borderRadius: size, alignItems: 'center', justifyContent: 'center',
        backgroundColor: rank ? metal.fill : c.bg, borderWidth: size * 0.06, borderColor: rank ? metal.edge : c.rule, borderStyle: rank ? 'solid' : 'dashed',
      }}>
        {rank === 4 && <Icon ios="crown.fill" web="crown" size={size * 0.2} color={color} />}
        {STAMP[type]
          ? <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: size * 0.36, lineHeight: size * 0.4, color }}>{STAMP[type]}</Text>
          : <Icon ios={TYPES[type].ios} web={TYPES[type].web} size={size * 0.38} color={color} />}
      </View>
    </View>
  );
}

const openLog = (person: string) => router.push({ pathname: '/log', params: { person } });
export const addMedal = (race?: string) => router.push({ pathname: '/medal', params: race ? { race } : {} });

/** The medal shelf on a profile: one medal for each kind of race, in the best metal earned. */
export function Cabinet({ person }: { person: Person }) {
  const { state } = useStore();
  const own = person.id === ME;
  const medals = own ? state.medals : person.medals;
  const rank = profileRank(person.medals);
  const kinds = own ? KINDS : KINDS.filter((k) => medals.some((m) => m.type === k));
  if (!own && !medals.length) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={s.between}>
        <T kind="heading">Medals</T>
        {rank > 0 && <RankTag rank={rank} />}
      </View>
      {own && !medals.length && <T>Finish a race, or add ones you’ve already done, and your medals hang here for your friends to see.</T>}
      <View style={m.shelf}>
        {kinds.map((k) => {
          const of = medals.filter((x) => x.type === k);
          const top = best(k, medals);
          return (
            <Pressable
              key={k} accessibilityRole="button" accessibilityLabel={`${TYPES[k].name}, ${of.length ? `${RANKS[typeRank(k, medals)]}${top ? `, best time ${clock(top.secs)}` : ''}` : 'not earned yet'}`}
              onPress={() => { tap(); if (of.length) openLog(person.id); else addMedal(); }} style={({ pressed }) => [m.hook, pressed && { opacity: 0.6 }]}>
              <Medal type={k} rank={typeRank(k, medals)} />
              <T kind="small" maxFontSizeMultiplier={1.2} numberOfLines={2} style={{ fontSize: 13, lineHeight: 16, minHeight: 32, marginTop: 6, textAlign: 'center' }}>{TYPES[k].name.replace(' ', '\n')}</T>
              {!!of.length && <T kind="bold" maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: 14 }}>{top ? clock(top.secs) : of.length > 1 ? `${of.length} done` : 'Done'}</T>}
            </Pressable>
          );
        })}
      </View>
      {own && hung(state).length > 0 && <Button title="Share my medals" onPress={() => router.push('/medal-wall')} />}
      <View style={s.pair}>
        {!!medals.length && <Button style={s.flex} quiet title={`Race log (${medals.length})`} onPress={() => openLog(person.id)} />}
        {own && <Button style={s.flex} quiet={!!medals.length} title={medals.length ? 'Add a race' : 'Add a race you’ve done'} onPress={() => addMedal()} />}
      </View>
      {own && !medals.length && <Button quiet title="See an example" onPress={() => router.push('/medal-wall')} />}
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
  const c = useColors();
  const isBest = all.filter((x) => x.type === medal.type && x.secs).length > 1 && best(medal.type, all)?.id === medal.id;
  // Courses without time ranks take the metal of that whole kind.
  const rank = STANDARDS[medal.type] ? medal.rank : typeRank(medal.type, all);
  return (
    <Row
      first={first} title={medal.name} left={<Medal type={medal.type} rank={rank} size={40} />} onPress={onPress}
      sub={[
        [format(parse(medal.date), { month: 'short', day: 'numeric', year: 'numeric' }), RANKS[rank], medal.shown ? '' : 'only you see this'].filter(Boolean).join(' · '),
        checkLine(medal),
      ].filter(Boolean).join('\n')}
      right={
        <View style={{ alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {medal.verified && <Seal />}
            <T kind="sub">{clock(medal.secs) || 'No time'}</T>
          </View>
          {isBest && <T kind="small" color={c.red} style={{ fontWeight: '600' }}>Personal best</T>}
        </View>
      }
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
  shelf: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  hook: { width: '25%', alignItems: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 4 },
});
