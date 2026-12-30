import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { LIVE } from '@/lib/backend';
import { daysTo, format, isPast, parse, toGo } from '@/lib/dates';
import { raceFacts } from '@/lib/facts';
import { GEAR, TIPS } from '@/lib/gear';
import { committed, firstName, gearFor, gearKey, headcount, inviterOf, listNames, nameList, usedBy } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES, TYPES, type Race } from '@/lib/types';
import { RaceMedal, wonAt } from './race-medal';
import { Avatar, Button, Faces, FIXED, IconButton, Row, s, T, useColors } from './ui';

/** Blue for a race on offer and red for one of mine, the same as the bibs on the map. */
export function TinyBib({ top, mine, width = 52, children }: { top: string; mine: boolean; width?: number; children: ReactNode }) {
  const c = useColors(), tone = mine ? FIXED.red : FIXED.blue;
  return (
    <View style={{ width, borderRadius: 9, overflow: 'hidden', borderWidth: 1.5, borderColor: tone, backgroundColor: c.bg }}>
      <View style={{ backgroundColor: tone, alignItems: 'center', paddingBottom: 1 }}>
        <T kind="small" maxFontSizeMultiplier={1.2} numberOfLines={1} color={FIXED.white} style={{ fontSize: 13, lineHeight: 17, fontWeight: '700' }}>{top}</T>
      </View>
      <View style={{ minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}

export function DateTile({ race, mine }: { race: Race; mine: boolean }) {
  const d = parse(race.start);
  return <TinyBib top={format(d, { month: 'short' })} mine={mine}><T kind="heading" maxFontSizeMultiplier={1.2}>{d.getDate()}</T></TinyBib>;
}

/** `away` is how far it is, when the list is about that. */
export function RaceRow({ race, first, away }: { race: Race; first?: boolean; away?: string }) {
  const { state } = useStore();
  const mine = state.mine[race.id];
  const crew = committed(state, race.id), pals = crew.filter((m) => m.person.friend).map((m) => m.person), n = daysTo(race);
  const soon = isPast(race) ? '' : n < 14 ? toGo(race) : `In ${Math.round(n / 7)} weeks`;
  const line = [away, soon, mine ? STAGES[mine.stage] : nameList(crew, headcount(state, race.id))].filter(Boolean).join(' · ');
  const medal = state.medals.find((m) => m.race === race.id);
  return (
    <Row
      first={first} title={race.name} left={<DateTile race={race} mine={!!mine} />}
      sub={[race.private && 'Private', TYPES[race.type].name, race.city].filter(Boolean).join(' · ')}
      below={!!line && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {!!pals.length && <Faces people={pals} size={22} most={3} />}
          <T kind="small" style={s.flex}>{line}</T>
        </View>
      )}
      right={<RaceMedal {...wonAt(race)} id={medal?.id} rank={medal?.rank ?? 1} size={56} strap={0.12} label="" />}
      onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })}
    />
  );
}

/** Weather, rain, height and hills. Nothing for a race someone added. */
/** The friend who brought me to this race, on their race */
export function InvitedBy({ race, color }: { race: Race; color?: string }) {
  const { state } = useStore();
  const who = inviterOf(state, race.id);
  if (!who) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Avatar person={who} />
      <T kind="bold" color={color} style={s.flex}>{firstName(who)} invited you to this one</T>
    </View>
  );
}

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
