import { router } from 'expo-router';
import { useEffect, useMemo, useRef, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { box, o, rays, star } from '@/lib/art/ink';
import { capital, line, sizeFor, spell } from '@/lib/art/lettering';
import { isGold, spaced, type myGolden } from '@/lib/golden';
import { useStore } from '@/lib/store';
import type { Person } from '@/lib/types';
import { Pins } from './callout';
import { Avatar, Button, CONDENSED, FAST, FIXED, Icon, METALS, s, T, useColors } from './ui';

export const openGolden = () => router.push('/golden');

/** Night behind it, so the gold is the only thing that shines */
export const NIGHT = '#131a30';
const GOLD = METALS[3].fill, PALE = '#ffd257', DARK = '#b98405', BIB = { w: 312, h: 196 };
/** Printed on every one: the sun coming up behind the name */
const SUN = rays(BIB.w / 2, 186, 24, 330, 20, 4.4, 180, 360), RIM = `M16 50h${BIB.w - 32}a8 8 0 0 0 8 8v${BIB.h - 76}a8 8 0 0 0-8 8H16a8 8 0 0 0-8-8V58a8 8 0 0 0 8-8z`;

/** One of three. `n` is which one, and `by` whose it was to give. */
export function GoldBib({ n, name, by, width, shine }: { n: number; name: string; by: string; width: number; /** Light runs over it now and then. Not on a picture, which would freeze it. */ shine?: boolean }) {
  const k = width / BIB.w;
  const words = useMemo(() => {
    const text = spell('plain', name) || '?', size = sizeFor('plain', text, 256, 70), foot = spell('plain', `From ${by} - ${n} of 3`), small = sizeFor('plain', foot, 230, 11, 0.6);
    return { top: line('plain', 'GOLDEN BIB', 17, BIB.w / 2, 26.5, { gap: 2.4 }), name: line('plain', text, size, BIB.w / 2, 106 + capital('plain', size) / 2), foot: line('plain', foot, small, BIB.w / 2, 172, { gap: 0.6 }) };
  }, [n, name, by]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Golden bib ${n} of 3, ${name ? `with the name ${name}` : 'no name yet'}, from ${by}`} style={{ width, height: BIB.h * k, borderRadius: 9 * k, backgroundColor: GOLD, overflow: 'hidden', boxShadow: `0 ${5 * k}px 0 ${DARK}` }}>
      <Svg width={width} height={BIB.h * k} viewBox={`0 0 ${BIB.w} ${BIB.h}`}>
        <Path d={SUN} fill={PALE} opacity={0.62} />
        <Path d={box(0, 0, BIB.w, 40)} fill={FIXED.ink} />
        <Path d={words.top} fill={PALE} />
        <Path d={RIM} fill="none" stroke={FIXED.ink} strokeWidth={1.5} />
        <Path d={words.name} fill={FIXED.ink} opacity={name ? 1 : 0.22} />
        <Path d={words.foot} fill={FIXED.ink} />
        <Pins />
        {/* Its edge, so the dark top doesn’t get lost on a dark page */}
        <Rect x={1} y={1} width={BIB.w - 2} height={BIB.h - 2} rx={8.4} fill="none" stroke={PALE} strokeWidth={2} />
      </Svg>
      {shine && <Shine width={width} height={BIB.h * k} />}
    </View>
  );
}

/** Two stripes of light that run across, and then rest for a while */
function Shine({ width, height }: { width: number; height: number }) {
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let here = true, run: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!here || still) return;
      run = Animated.loop(Animated.sequence([Animated.delay(900), Animated.timing(at, { toValue: 1, duration: 1100, useNativeDriver: false }), Animated.delay(2600)]));
      run.start();
    });
    return () => { here = false; run?.stop(); };
  }, [at]);
  return (
    <Animated.View style={{ position: 'absolute', top: -height * 0.3, height: height * 1.6, flexDirection: 'row', gap: width * 0.03, pointerEvents: 'none', transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.5, width * 1.3] }) }, { rotate: '18deg' }] }}>
      <View style={{ width: width * 0.13, backgroundColor: 'rgba(255,255,255,0.42)' }} /><View style={{ width: width * 0.04, backgroundColor: 'rgba(255,255,255,0.42)' }} />
    </Animated.View>
  );
}

/** A small one, for a list */
export function MiniGold({ n, faded, width = 52 }: { n?: number; faded?: boolean; width?: number }) {
  const mark = useMemo(() => (n ? line('plain', String(n), 25, 26, 17 + capital('plain', 25) / 2) : star(26, 17.6, 8.6)), [n]);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ opacity: faded ? 0.35 : 1 }}>
      <Svg width={width} height={width * 0.7} viewBox="0 0 52 36.4">
        <Rect y={0.6} width={52} height={35.8} rx={5} fill={DARK} /><Rect width={52} height={34} rx={5} fill={GOLD} />
        <Path d={rays(26, 34, 5, 60, 12, 6, 180, 360)} fill={PALE} opacity={0.62} />
        <Path d={o(5.4, 5.4, 1.6) + o(46.6, 5.4, 1.6) + o(5.4, 28.6, 1.6) + o(46.6, 28.6, 1.6)} fill={FIXED.ink} />
        <Path d={mark} fill={FIXED.ink} />
      </Svg>
    </View>
  );
}

/** The three of them, fanned out, with the next one to give in front */
export function Fan({ bibs, by, width }: { bibs: ReturnType<typeof myGolden>; by: string; width: number }) {
  const wide = width * 0.7, next = bibs.findIndex((g) => g.state === 'mine'), front = next < 0 ? 1 : next, [left, right] = [0, 1, 2].filter((i) => i !== front);
  return (
    <View style={{ width, height: wide * 0.63 + 54, alignSelf: 'center' }}>
      {([[left, -1], [right, 1], [front, 0]] as const).map(([i, side]) => (
        <View key={i} style={{ position: 'absolute', top: side ? 10 + side * 2 : 22, left: (width - wide) / 2 + side * width * 0.135, transform: [{ rotate: `${side * 9}deg` }] }}>
          <GoldBib n={i + 1} name={bibs[i]?.name ?? ''} by={by} width={wide} shine={!side} />
        </View>
      ))}
    </View>
  );
}

const W = 360, H = 450;
/** The picture that goes to whoever gets one. A picture, so dark mode and text size change nothing. */
export function GoldenPicture({ ref, n, name, by, code, width }: { ref?: Ref<ComponentRef<typeof View>>; n: number; name: string; by: string; code: string; width: number }) {
  const k = width / W, u = (x: number) => x * k;
  return (
    <View ref={ref} collapsable={false} style={{ width, height: u(H), backgroundColor: NIGHT, overflow: 'hidden' }}>
      <Svg width={width} height={u(H)} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}><Path d={rays(W / 2, 232, 60, 520, 26, 3.1)} fill="#ffffff" opacity={0.05} /></Svg>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', left: u(24), right: u(16), top: u(18), fontFamily: FAST, fontSize: u(58), lineHeight: u(60), color: PALE }}>One of three.</Text>
      <Text allowFontScaling={false} numberOfLines={1} style={[p.word, { position: 'absolute', left: u(25), right: u(20), top: u(80), fontSize: u(20), lineHeight: u(24), color: FIXED.white }]}>{by} gave you a golden bib</Text>
      <View style={{ position: 'absolute', left: u(24), top: u(122), transform: [{ rotate: '-2.5deg' }] }}><GoldBib n={n} name={name} by={by} width={u(BIB.w)} /></View>
      <View style={{ position: 'absolute', left: u(24), right: u(24), top: u(338), flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text allowFontScaling={false} style={[p.word, { fontSize: u(15), lineHeight: u(19), color: FIXED.white }]}>Type this in when you sign up</Text>
          <Text allowFontScaling={false} style={[p.word, { fontSize: u(40), lineHeight: u(46), letterSpacing: u(1.6), color: PALE }]}>{spaced(code)}</Text>
        </View>
        <Text allowFontScaling={false} style={[p.word, { fontSize: u(15), lineHeight: u(19), paddingBottom: u(6), color: FIXED.onBlue }]}>Works once</Text>
      </View>
      <View style={{ position: 'absolute', left: u(24), bottom: u(13), flexDirection: 'row', alignItems: 'center', gap: u(6) }}>
        <Icon ios="flag.checkered" web="sports_score" size={u(17)} color={FIXED.white} />
        <Text allowFontScaling={false} style={[p.word, { fontSize: u(18), lineHeight: u(22), color: FIXED.white }]}>Race Crew</Text>
      </View>
    </View>
  );
}
const p = StyleSheet.create({ word: { fontFamily: CONDENSED } });

/** A friend came in with one of my golden bibs */
export function GoldenCard({ bib }: { bib: ReturnType<typeof myGolden>[number] }) {
  const { sawGolden } = useStore();
  const c = useColors();
  if (!bib.person) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar person={bib.person} />
        <View style={s.flex}>
          <T kind="bold">{bib.name} is in</T>
          <T kind="small">They used your golden bib, so you’re friends already.</T>
        </View>
        <MiniGold n={bib.n} />
      </View>
      <View style={s.pair}>
        <Button style={s.flex} title={`See ${bib.name}`} onPress={() => { sawGolden(bib.n); router.push({ pathname: '/person/[id]', params: { id: bib.person!.id } }); }} />
        <Button style={s.flex} quiet title="Got it" onPress={() => sawGolden(bib.n)} />
      </View>
    </View>
  );
}

/** Under a name: this person has a golden bib */
export const GoldLine = ({ person, color = PALE }: { person: Pick<Person, 'gold'>; color?: string }) => (isGold(person) ? (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 3 }}><MiniGold width={26} /><T kind="bold" color={color} style={{ fontSize: 15 }}>Golden bib</T></View>
) : null);
