import { router } from 'expo-router';
import { View } from 'react-native';

import { LIVE } from '@/lib/backend';
import { daysTo, format, isPast, parse, toGo } from '@/lib/dates';
import { raceFacts } from '@/lib/facts';
import { GEAR, TIPS } from '@/lib/gear';
import { committed, firstName, gearFor, gearKey, headcount, listNames, nameList, usedBy } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES, type Race } from '@/lib/types';
import { Button, Faces, FIXED, IconButton, Row, s, T, useColors } from './ui';

export function DateTile({ race, mine }: { race: Race; mine: boolean }) {
  const c = useColors();
  const d = parse(race.start);
  const ink = mine ? FIXED.white : c.ink;
  return (
    <View style={{ width: 52, borderRadius: 8, paddingVertical: 5, alignItems: 'center', backgroundColor: mine ? FIXED.red : c.soft }}>
      <T kind="small" maxFontSizeMultiplier={1.2} color={ink} style={{ fontSize: 13, lineHeight: 16 }}>{format(d, { month: 'short' })}</T>
      <T kind="heading" maxFontSizeMultiplier={1.2} color={ink} style={{ lineHeight: 25 }}>{d.getDate()}</T>
    </View>
  );
}

/** `away` is how far it is, when the list is about that. */
export function RaceRow({ race, first, away }: { race: Race; first?: boolean; away?: string }) {
  const { state } = useStore();
  const c = useColors();
  const mine = state.mine[race.id];
  const crew = committed(state, race.id), pals = crew.filter((m) => m.person.friend).map((m) => m.person), n = daysTo(race);
  const soon = isPast(race) ? '' : n < 14 ? toGo(race) : `In ${Math.round(n / 7)} weeks`;
  return (
    <Row
      first={first} title={race.name} sub={`${[race.private && 'Private', race.city, away].filter(Boolean).join(' · ')}\n${[soon, nameList(crew, headcount(state, race.id))].filter(Boolean).join(' · ')}`} left={<DateTile race={race} mine={!!mine} />}
      right={mine ? <T kind="bold" color={c.red} style={{ fontSize: 14 }}>{STAGES[mine.stage]}</T> : pals.length ? <Faces people={pals} size={28} most={3} /> : undefined}
      onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })}
    />
  );
}

/** Weather, rain, height and hills. Nothing for a race someone added. */
export function RaceFacts({ race }: { race: Race }) {
  const { state } = useStore();
  const c = useColors();
  const facts = raceFacts(race, state.units);
  if (!facts.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }]}>
        {facts.map((f) => (
          <View key={f.label} accessible accessibilityLabel={`${f.label}: ${f.value}`} style={{ width: facts.length === 3 ? '33%' : '50%' }}>
            <T kind="sub">{f.value}</T>
            <T kind="small">{f.label}</T>
          </View>
        ))}
      </View>
      {facts[0].label === 'Usual low and high' && <T kind="small">From past weather records, not a forecast.</T>}
    </View>
  );
}

/** The tip for this race and what friends use, with a way into the full gear screen. */
export function GearSummary({ race }: { race: Race }) {
  const { state } = useStore();
  const all = gearFor(state, race);
  // What friends use comes first, then what reviewers picked.
  const top = GEAR[race.type].flatMap((g) => {
    const [used] = usedBy(state, race.type, g.slot);
    const item = used?.[0] ?? g.picks[0];
    return item ? [{ item, sub: `${g.name}\n${used ? `${listNames(used[1].map(firstName))} ${used[1].length > 1 ? 'use' : 'uses'} this` : 'Picked by reviewers'}`, friends: used?.[1].length ?? 0 }] : [];
  }).sort((a, b) => Number(b.friends > 0) - Number(a.friends > 0)).slice(0, 3);
  const open = () => router.push({ pathname: '/gear/[id]', params: { id: race.id } });
  return (
    <View style={{ gap: 10 }}>
      <T kind="sub">Gear for {race.name}</T>
      {!!TIPS[race.id] && <T>{TIPS[race.id]}</T>}
      <View>{top.map((g, n) => <Row key={g.item} first={!n} title={g.item} sub={g.sub} onPress={open} />)}</View>
      <Button quiet title={`See the gear, ${all.filter((g) => state.gear[gearKey(race.id, g)]).length} of ${all.length} sorted`} onPress={open} />
    </View>
  );
}

export function SampleNote() {
  if (LIVE) return null;
  return <T kind="small">Demo. Everyone except you is a made-up sample.</T>;
}

export const Close = () => <IconButton ios="xmark" web="close" label="Close" onPress={() => router.back()} />;
