import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SELLING } from '@/components/plus-bits';
import { Rules } from '@/components/rules';
import { Button, Check, FIXED, Icon, IconButton, Row, s, Screen, success, T, tap, useColors } from '@/components/ui';
import { ask, tell } from '@/lib/ask';
import { format, midnight, parse } from '@/lib/dates';
import { openPage, pageUrl } from '@/lib/legal';
import { fineprint, OFFERS, PERKS, plusOf, TRIAL, type Offer, type Perk } from '@/lib/plus';
import { useStore } from '@/lib/store';

const day = (n: number) => { const d = midnight(); d.setDate(d.getDate() + n); return format(d, { month: 'long', day: 'numeric' }); };

/** What Plus is, what it costs, and exactly what happens when. */
export default function Plus() {
  const { perk } = useLocalSearchParams<{ perk?: Perk }>();
  const { state, startPlus, endPlus } = useStore();
  const c = useColors();
  const [offer, setOffer] = useState<Offer>('year');
  const [remind, setRemind] = useState(true);
  const [terms, setTerms] = useState(false);
  const plus = plusOf(state);
  // What brought someone here comes first.
  const perks = [...PERKS].sort((a, b) => Number(b.key === perk) - Number(a.key === perk));
  if (terms) return <Rules onClose={() => setTerms(false)} />;
  if (!SELLING) return <Screen sheet><View style={s.between}><T kind="title">Race Crew Plus</T><X /></View><T>Everything in the app is free for now.</T></Screen>;

  const start = async () => {
    await startPlus(offer, offer === 'year' && remind);
    success();
    router.back();
    tell('Welcome to Plus', offer === 'year' ? `This is the demo, so nothing was charged. In the real app it’s free until ${day(TRIAL)}.` : 'This is the demo, so nothing was charged.');
  };
  return (
    <Screen
      sheet tone={FIXED.ink}
      header={
        <>
          <View style={s.between}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon ios="bolt.fill" web="bolt" color="#ff6a4a" /><T kind="bold" color={FIXED.white}>Race Crew Plus</T></View>
            <X />
          </View>
          <T kind="hero" color={FIXED.white}>{plus ? 'You’ve got Plus.' : 'Race day is coming. Be ready.'}</T>
          <View style={{ gap: 16, paddingVertical: 6 }}>
            {perks.map((p) => (
              <View key={p.key} style={{ flexDirection: 'row', gap: 14 }}>
                <View style={u.badge}><Icon ios={p.ios} web={p.web} size={20} color={FIXED.white} /></View>
                <View style={s.flex}>
                  <T kind="bold" color={FIXED.white}>{p.title}</T>
                  <T kind="small" color={FIXED.onBlue}>{p.text}</T>
                </View>
              </View>
            ))}
          </View>
        </>
      }>
      {plus ? (
        <>
          <View>
            <T kind="heading">{plus.trial ? `Free until ${format(parse(plus.trial), { month: 'long', day: 'numeric' })}` : 'Your plan'}</T>
            <T>{OFFERS[plus.offer].price} {OFFERS[plus.offer].per}{plus.trial ? ' after that' : ''}. In the real app you change or cancel it in your Apple account settings.</T>
          </View>
          <Button quiet title="Cancel Plus" onPress={() => ask('Cancel Plus?', 'Your training, friends and medals stay. The extras lock again.', [{ text: 'Cancel Plus', danger: true, onPress: () => { endPlus(); router.back(); } }])} />
        </>
      ) : (
        <>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
            {(Object.keys(OFFERS) as Offer[]).map((k) => {
              const on = k === offer, o = OFFERS[k];
              return (
                <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tap(); setOffer(k); }} style={[u.offer, { borderColor: on ? FIXED.red : c.edge, backgroundColor: on ? c.soft : c.bg }]}>
                  <View style={s.between}><T kind="bold">{k === 'year' ? 'Yearly' : 'Monthly'}</T>{k === 'year' && <View style={u.save}><T kind="small" maxFontSizeMultiplier={1.2} color={FIXED.white} style={{ fontSize: 13, lineHeight: 16, fontWeight: '700' }}>Save 47%</T></View>}</View>
                  <T kind="title">{o.price}</T>
                  <T kind="small">{o.per}</T>
                  <T kind="small" style={{ fontWeight: '600' }}>{o.note}</T>
                </Pressable>
              );
            })}
          </View>
          {offer === 'year' && (
            <View>
              <Row first title="Today" sub="Everything unlocks. You pay nothing." />
              <Row title={day(TRIAL)} sub={`Your free week ends and ${OFFERS.year.price} is charged, unless you cancelled.`} />
              <Row title="Remind me two days before" checked={remind} right={<Check on={remind} />} onPress={() => setRemind(!remind)} />
            </View>
          )}
          <Button title={offer === 'year' ? `Start my ${TRIAL} free days` : `Pay ${OFFERS.month.price} a month`} onPress={() => { start(); }} />
          <T kind="small">{fineprint(offer)}</T>
          <View style={[s.wrap, { justifyContent: 'center', columnGap: 18 }]}>
            <Link text="Terms of use" onPress={() => (pageUrl('terms') ? openPage('terms') : setTerms(true))} />
            <Link text="Privacy policy" onPress={() => (pageUrl('privacy') ? openPage('privacy') : setTerms(true))} />
            <Link text="Restore purchase" onPress={() => tell('This is the demo', 'In the real app this finds a Plus you already paid for.')} />
          </View>
          <T kind="small" style={{ textAlign: 'center' }}>Friends, crews, races, plans, challenges and medals stay free.</T>
        </>
      )}
    </Screen>
  );
}

const X = () => <IconButton ios="xmark" web="close" label="Close" onPress={() => router.back()} />;
function Link({ text, onPress }: { text: string; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="link" onPress={() => { tap(); onPress(); }} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="small" color={c.blue} style={{ fontWeight: '600' }}>{text}</T></Pressable>;
}

const u = StyleSheet.create({
  badge: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#24306b' },
  offer: { flex: 1, minWidth: 0, borderWidth: 2, borderRadius: 16, padding: 14, gap: 2 },
  save: { backgroundColor: FIXED.red, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
});
