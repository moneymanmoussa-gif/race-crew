import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { box, o } from '@/lib/art/ink';
import { capital, line, measure, sizeFor, spell } from '@/lib/art/lettering';
import { calledMe, calloutKey, HOURS, hoursLeft, iCalled, leftWords, STAMPS, type Fate } from '@/lib/callout';
import { dateRange } from '@/lib/dates';
import { useStore } from '@/lib/store';
import type { Race } from '@/lib/types';
import { Avatar, Button, CONDENSED, FAST, FIXED, Icon, Mark, Row, s, success, T, useColors } from './ui';

type Called = ReturnType<typeof iCalled>[number];
export const openCallOut = (p: { race?: string; to?: string } = {}) => router.push({ pathname: '/call-out', params: p });
export const openCallout = (x: Called) => router.push({ pathname: '/call-out', params: { key: calloutKey(x.callout) } });

const RED = '#c9270a', PAPER = '#ffffff';
/** A safety pin, closed, lying flat */
const PIN = 'M3 8.2a3.1 3.1 0 1 1 3.1 3H23M6.1 5.1H23', CLASP = 'M21.500 3.200h4a2.600 2.600 0 0 1 2.600 2.600v4.700a2.600 2.600 0 0 1-2.600 2.600h-4z';
/** Where the ink of a stamp did not take, the same every time */
const SPECKS = Array.from({ length: 46 }, (_, i) => { const r = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; return o(-92 + r(1) * 184, -27 + r(2) * 54, 0.5 + r(3) * r(4) * 1.9); }).join('');

/** What became of it, stamped across the bib */
function Stamp({ fate }: { fate: Exclude<Fate, 'waiting'> }) {
  const { frame, letters, ink } = useMemo(() => {
    const text = spell('plain', STAMPS[fate]), size = sizeFor('plain', text, 164, 31, 1.6), wide = measure('plain', text, size, 1.6) + 30, tall = capital('plain', size) + 26;
    return { letters: line('plain', text, size, 0, capital('plain', size) / 2, { gap: 1.6 }), frame: { x: -wide / 2, y: -tall / 2, width: wide, height: tall }, ink: fate === 'in' ? FIXED.blue : RED };
  }, [fate]);
  return (
    <G>
      <Rect {...frame} rx={7} fill={PAPER} />
      <Rect {...frame} rx={7} fill="none" stroke={ink} strokeWidth={4.6} />
      <Path d={letters} fill={ink} />
      <Path d={SPECKS} fill={PAPER} />
    </G>
  );
}

const BIB = { w: 312, h: 196 };
/** One in every corner */
export const Pins = () => ([[9, 13], [BIB.w - 38, 13], [9, BIB.h - 24], [BIB.w - 38, BIB.h - 24]] as const).map(([x, y]) => (
  <G key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
    <Path d={PIN} fill="none" stroke="#0b133355" strokeWidth={1.7} transform="translate(0.8 1.4)" />
    <Path d={PIN} fill="none" stroke="#aeb6c6" strokeWidth={1.7} /><Path d={CLASP} fill="#c9d0dd" stroke="#8f99ad" strokeWidth={0.8} />
  </G>
));
/** A race bib with someone's name on it, pinned at the corners */
export function NameBib({ race, name, fate, width, hit }: { race: Race; name: string; fate: Fate; width: number; /** Lands the stamp while you watch */ hit?: boolean }) {
  const words = useMemo(() => {
    const text = spell('plain', name) || '?', size = sizeFor('plain', text, 272, 78), top = spell('plain', race.name), small = sizeFor('plain', top, 226, 13.5, 0.4);
    return { name: line('plain', text, size, BIB.w / 2, 101 + capital('plain', size) / 2), race: line('plain', top, small, BIB.w / 2, 20 + capital('plain', small) / 2, { gap: 0.4 }) };
  }, [name, race.name]);
  const foot = useMemo(() => { const text = spell('plain', `${dateRange(race)} · ${race.city}`.replace(/·/g, '-')), size = sizeFor('plain', text, 268, 10.5, 0.3); return line('plain', text, size, BIB.w / 2, 172, { gap: 0.3 }); }, [race]);
  const land = useRef(new Animated.Value(hit ? 0 : 1)).current, k = width / BIB.w;
  useEffect(() => {
    if (!hit || fate === 'waiting') return;
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => { if (!here) return; if (still) land.setValue(1); else Animated.spring(land, { toValue: 1, friction: 6, tension: 90, useNativeDriver: false }).start(); });
    return () => { here = false; land.stopAnimation(); };
  }, [hit, fate, land]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`A race bib for ${race.name} with the name ${name || 'left open'}${fate === 'waiting' ? '' : `, stamped ${STAMPS[fate]}`}`} style={{ width, height: BIB.h * k }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: PAPER, borderRadius: 9 * k, overflow: 'hidden', boxShadow: `0 ${5 * k}px 0 rgba(11,19,51,0.3)` }]}>
        <Svg width={width} height={BIB.h * k} viewBox={`0 0 ${BIB.w} ${BIB.h}`}>
          <Path d={box(0, 0, BIB.w, 40)} fill={FIXED.red} />
          <Path d={words.race} fill={PAPER} />
          {/* A name under a no goes faint, so the stamp can be read. */}
          <Path d={words.name} fill={FIXED.ink} opacity={!name || fate === 'dodged' || fate === 'late' ? 0.16 : 1} />
          <Path d={foot} fill={FIXED.ink} opacity={0.72} />
          <Pins />
        </Svg>
      </View>
      {fate !== 'waiting' && (
        <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, fate === 'in' && { left: width * 0.5, top: BIB.h * k * 0.52 }, { opacity: land.interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: land.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }, { rotate: '-11deg' }] }]}>
          <Svg width={(fate === 'in' ? 170 : 268) * k} height={(fate === 'in' ? 63 : 100) * k} viewBox="-105 -39 210 78"><Stamp fate={fate} /></Svg>
        </Animated.View>
      )}
    </View>
  );
}

/** Forty-eight strokes, one for each hour, and the ones that are gone fade */
export function Hours({ left, width, color }: { left: number; width: number; color: string }) {
  const step = width / HOURS, mark = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => box((from + i) * step, 0, step * 0.62, 18)).join('');
  return (
    <Svg width={width} height={18} viewBox={`0 0 ${width} 18`} accessible={false}>
      <Path d={mark(0, left)} fill={color} />
      <Path d={mark(left, HOURS)} fill={color} opacity={0.2} />
    </Svg>
  );
}

const W = 360, H = 450;
const LOOK: Record<Fate, { back: string; on: string; title: string }> = {
  waiting: { back: '#f0bf3c', on: FIXED.ink, title: 'You’re up.' }, in: { back: FIXED.blue, on: PAPER, title: 'That’s a yes.' }, dodged: { back: '#1b2132', on: PAPER, title: 'Nice try.' }, late: { back: '#1b2132', on: PAPER, title: 'Time’s up.' },
};
/** The picture that goes to someone: their name on a bib, who put it there, and how long they have. A picture, so dark mode and text size change nothing. */
export function CalloutPicture({ ref, race, name, by, fate, left = HOURS, code, width }: { ref?: Ref<ComponentRef<typeof View>>; race: Race; name: string; by: string; fate: Fate; left?: number; code: string; width: number }) {
  const k = width / W, u = (n: number) => n * k, { back, on, title } = LOOK[fate], who = name || 'your friend';
  return (
    <View ref={ref} collapsable={false} style={{ width, height: u(H), backgroundColor: back, overflow: 'hidden' }}>
      <Text allowFontScaling={false} style={{ position: 'absolute', left: u(24), top: u(20), fontFamily: FAST, fontSize: u(66), lineHeight: u(68), color: on }}>{title}</Text>
      <Text allowFontScaling={false} numberOfLines={1} style={[p.word, { left: u(25), right: u(20), top: u(90), fontSize: u(20), lineHeight: u(24), color: on }]}>{fate === 'waiting' ? `${by} put your name on a bib` : `${by} called ${who} out`}</Text>
      <View style={{ position: 'absolute', left: u(24), top: u(134), transform: [{ rotate: '-2.5deg' }] }}><NameBib race={race} name={name} fate={fate} width={u(BIB.w)} /></View>
      {fate === 'waiting' ? (
        <View style={{ position: 'absolute', left: u(24), top: u(354), gap: u(6) }}>
          <Hours left={left} width={u(BIB.w)} color={on} />
          <Text allowFontScaling={false} style={[p.big, { fontSize: u(20), lineHeight: u(24), color: on }]}>{left === HOURS ? `${HOURS} hours to say you’re in` : leftWords(left)}</Text>
        </View>
      ) : (
        <Text allowFontScaling={false} numberOfLines={2} style={[p.word, { left: u(24), right: u(24), top: u(358), fontSize: u(21), lineHeight: u(25), color: on }]}>{fate === 'in' ? `${who} is in for ${race.name}` : fate === 'dodged' ? `${race.name} is still waiting for ${who}` : `${HOURS} hours, and not a word from ${who}`}</Text>
      )}
      <View style={{ position: 'absolute', left: u(24), right: u(24), bottom: u(13), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(6) }}>
          <Icon ios="flag.checkered" web="sports_score" size={u(17)} color={on} />
          <Text allowFontScaling={false} style={[p.big, { fontSize: u(18), lineHeight: u(22), color: on }]}>Race Crew</Text>
        </View>
        {!!code && fate === 'waiting' && <Text allowFontScaling={false} style={[p.big, { fontSize: u(16), lineHeight: u(20), color: on }]}>Friend code {code}</Text>}
      </View>
    </View>
  );
}
const p = StyleSheet.create({ word: { position: 'absolute', fontFamily: CONDENSED }, big: { fontFamily: CONDENSED } });

/** A friend called me out: my name on the bib, and two ways to answer */
export function CalledCard({ called, wide }: { called: Called; wide: number }) {
  const { setStage, dodge } = useStore();
  const c = useColors(), [out, setOut] = useState(false), { race, by, name, callout, person } = called, left = hoursLeft(callout), inside = Math.min(wide, 400) - 28;
  const yes = () => { setStage(race.id, 1); success(); router.push({ pathname: '/joined', params: { race: race.id } }); };
  // The stamp lands first, so you see what you did.
  const no = () => { setOut(true); success(); setTimeout(() => { dodge(callout.from, callout.race); }, 1500); };
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 14 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {person && <Avatar person={person} size={34} />}
        <T kind="bold" style={s.flex}>{by} called you out</T>
      </View>
      <NameBib race={race} name={name} fate={out ? 'dodged' : 'waiting'} hit={out} width={inside} />
      <View style={{ gap: 6 }}>
        <Hours left={left} width={inside} color={c.ink} />
        <T kind="bold">{out ? `${by} will see that.` : leftWords(left)}</T>
      </View>
      <View style={s.pair}>
        <Button style={s.flex} title="I’m in" disabled={out} onPress={yes} />
        <Button style={s.flex} quiet title="Dodge" disabled={out} onPress={no} />
      </View>
      <Button quiet title="See the race" onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })} />
    </View>
  );
}

const SAYS: Record<Fate, string> = { waiting: '', in: 'Said yes', dodged: 'Dodged it', late: 'Ran out of time' };
/** Everyone I called out, and how it went */
export function MyCallouts() {
  const { state } = useStore();
  const c = useColors(), all = iCalled(state);
  if (!all.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <T kind="heading">Called out</T>
      <View>
        {all.slice(0, 6).map((x, i) => (
          <Row
            key={calloutKey(x.callout)} first={!i} title={x.name} left={<Avatar person={x.person ?? { id: x.name, name: x.name }} />} onPress={() => openCallout(x)}
            sub={x.race.name} below={<T kind="small" color={x.fate === 'in' ? c.blue : x.fate === 'waiting' ? c.dim : c.red} style={{ fontWeight: '600' }}>{x.fate === 'waiting' ? leftWords(hoursLeft(x.callout)) : SAYS[x.fate]}</T>}
          />
        ))}
      </View>
      <Button quiet title="Call someone out" onPress={() => openCallOut()} />
    </View>
  );
}

/** The way in from a race of mine */
export const CallOutRow = ({ race, first }: { race: Race; first?: boolean }) => (
  <Row first={first} left={<Mark ios="megaphone.fill" web="campaign" />} title="Call someone out" sub={`Put their name on a bib. They get ${HOURS} hours to say yes.`} onPress={() => openCallOut({ race: race.id })} />
);

/** On the page of a race a friend called me out for */
export function CalledHere({ race }: { race: Race }) {
  const { state, dodge } = useStore();
  const c = useColors(), x = calledMe(state).find((y) => y.race.id === race.id);
  if (!x) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 10 }]}>
      <T kind="bold">{x.by} called you out for this one. {leftWords(hoursLeft(x.callout))}.</T>
      <Button quiet title="Dodge" onPress={() => { dodge(x.callout.from, x.callout.race); success(); }} />
    </View>
  );
}
