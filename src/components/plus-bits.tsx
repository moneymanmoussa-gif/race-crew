import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LIVE } from '@/lib/backend';
import { format, parse } from '@/lib/dates';
import { PERKS, plusOf, TRIAL, type Perk } from '@/lib/plus';
import { myCommitted } from '@/lib/select';
import { useStore } from '@/lib/store';
import { Button, FIXED, Icon, Row, s, T } from './ui';

/** The iPhone app sells nothing until payments are set up, so until then nothing in it is locked. See docs/making-money.md. */
export const SELLING = !LIVE;

export const openPlus = (perk?: Perk) => router.push({ pathname: '/plus', params: perk ? { perk } : {} });
export function useLocked() {
  const { state } = useStore();
  return SELLING && !plusOf(state);
}

/** Says what is behind the lock, right where someone would use it. */
export function PlusCard({ perk, title, text }: { perk: Perk; title?: string; text?: string }) {
  const it = PERKS.find((p) => p.key === perk)!;
  return (
    <View style={[s.card, b.card]}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={b.badge}><Icon ios={it.ios} web={it.web} size={22} color={FIXED.white} /></View>
        <View style={s.flex}>
          <T kind="sub" color={FIXED.white}>{title ?? it.title}</T>
          <T kind="small" color={FIXED.onBlue}>{text ?? it.text}</T>
        </View>
      </View>
      <Button title={`Try Plus free for ${TRIAL} days`} onPress={() => openPlus(perk)} />
    </View>
  );
}

/** Plus on the You tab: an invitation, or how things stand. */
export function PlusRow() {
  const { state } = useStore();
  if (!SELLING) return null;
  const plus = plusOf(state);
  // Someone without a race has nothing to get better at yet.
  if (!plus && !myCommitted(state).length) return null;
  if (!plus) return <PlusCard perk="pace" title="Race smarter with Plus" text="A pace for every session, who’s just ahead of you, advanced plans and more." />;
  return <Row first title="Race Crew Plus" sub={plus.trial ? `Free until ${format(parse(plus.trial), { month: 'long', day: 'numeric' })}` : `Since ${format(parse(plus.since), { month: 'long', day: 'numeric', year: 'numeric' })}`} left={<View style={[b.badge, { width: 38, height: 38 }]}><Icon ios="bolt.fill" web="bolt" size={20} color={FIXED.white} /></View>} onPress={() => openPlus()} />;
}

const b = StyleSheet.create({
  card: { backgroundColor: FIXED.ink, gap: 14, borderWidth: 1.5, borderColor: '#2b3878' },
  badge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: FIXED.red },
});
