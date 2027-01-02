import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { box, INK as INKS, many, o, poly, rays, type Ink } from '@/lib/art/ink';
import { capital, line, sizeFor, spell } from '@/lib/art/lettering';
import { medal, ribbon, SHAPES } from '@/lib/art/medal';
import type { Look } from '@/lib/art/places';
import { CITIES } from '@/lib/cities';
import { cityName } from '@/lib/places';
import { drawing } from '@/lib/share';
import type { Units } from '@/lib/types';
import { bestDay, bestMonth, farWords, mainKind, mostMeters, nonstop, pagesOf, racerOf, type Page, type Racer, type Year } from '@/lib/year';
import { Pins } from './callout';
import { MedalWall } from './medal-wall';
import { Cuts, Hanging, Paints, Struck, useClip } from './race-medal';
import { Count, Rise, SHEET, useEnter, type StoryPage } from './story';
import { Avatar, CONDENSED, FAST, FIXED, Icon, s, T, tap } from './ui';

type Props = { y: Year; u: number; name: string; home: string; units: Units };
const { w: W, h: H } = SHEET, BLUE = FIXED.blue, INK = FIXED.ink, NIGHT = '#1b2132', YELLOW = '#f0bf3c', RED = '#c93a2c', CREAM = '#f4ead5', WATER = '#a9d3ee', WALL = '#eceae5', GOLD = '#ffd257', SHADE = '#0b0e1a';

/** Words on a page. They are part of a picture, so the phone's text size does not change them. */
function Say({ u, y, x = 24, w = 312, size, color = FIXED.white, fast, center, most = 1, children }: { u: number; y: number; x?: number; w?: number; size: number; color?: string; fast?: boolean; center?: boolean; most?: number; children: ReactNode }) {
  // One line gets room for the tails of its letters.
  const tall = most > 1 ? 1.08 : 1.24;
  return <Text allowFontScaling={false} numberOfLines={most} style={{ position: 'absolute', left: x * u, top: (y - ((tall - 1.08) / 2) * size) * u, width: w * u, fontFamily: fast ? FAST : CONDENSED, fontSize: size * u, lineHeight: size * tall * u, color, textAlign: center ? 'center' : 'left' }}>{children}</Text>;
}
/** The biggest size that fits, for letters about this wide */
const fit = (text: string, room: number, most: number, wide = 0.43) => Math.min(most, room / (Math.max(1, text.length) * wide));
const Art = ({ u, children, y = 0, h = H }: { u: number; children: ReactNode; y?: number; h?: number }) => <Svg width={W * u} height={h * u} viewBox={`0 0 ${W} ${h}`} style={{ position: 'absolute', left: 0, top: y * u }}>{children}</Svg>;

/** Miles for people who use miles, and yards in the pool */
export const amount = (meters: number, kind: 'run' | 'ride' | 'swim', units: Units): [number, string] => {
  const size = kind === 'swim' ? (units === 'mi' ? 0.9144 : 1) : units === 'mi' ? 1609.344 : 1000, n = Math.round(meters / size);
  return [n, kind === 'swim' ? (units === 'mi' ? 'yards' : 'meters') : units === 'mi' ? (n === 1 ? 'mile' : 'miles') : 'km'];
};
const count = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

/** A race bib with the year on it falls onto the page. */
function Cover({ y, u, name }: Props) {
  const v = useEnter(350);
  const ink = useMemo(() => {
    const who = spell('plain', name) || 'YOU', size = sizeFor('plain', who, 230, 15, 2);
    return { top: line('plain', who, size, 156, 20 + capital('plain', size) / 2, { gap: 2 }), year: line('plain', String(y.year), 118, 156, 118 + capital('plain', 118) / 2) };
  }, [name, y.year]);
  const bits = [count(y.total, 'workout'), y.medals.length ? count(y.medals.length, 'finish line') : '', y.fans.length ? count(y.got, 'high five') : ''].filter(Boolean);
  return (
    <>
      <Art u={u}><Path d={rays(180, 700, 60, 900, 22, 3.6, 180, 360)} fill="#ffffff" opacity={0.06} /></Art>
      <Rise after={80}><Say u={u} y={74} size={84} fast>What</Say><Say u={u} y={150} size={84} fast>a year.</Say></Rise>
      <Animated.View style={{ position: 'absolute', left: 24 * u, top: 268 * u, width: 312 * u, height: 206 * u, opacity: v.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-260 * u, 0] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '-3deg'] }) }] }}>
        <Svg width={312 * u} height={206 * u} viewBox="0 0 312 206">
          <Rect y={6} width={312} height={200} rx={9} fill={SHADE} opacity={0.3} /><Rect width={312} height={200} rx={9} fill={FIXED.white} />
          <Path d="M9 0h294a9 9 0 0 1 9 9v31H0V9a9 9 0 0 1 9-9z" fill={FIXED.red} /><Path d={ink.top} fill={FIXED.white} /><Path d={ink.year} fill={INK} />
          <Pins />
        </Svg>
      </Animated.View>
      <Rise after={900}>
        <Say u={u} y={506} size={25} most={3} color={FIXED.white}>{bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits.at(-1)}.` : `${bits[0]}.`}</Say>
        <Say u={u} y={572} size={16} most={2} color={FIXED.onBlue}>{y.made ? 'This is a demo, so these numbers are made up.' : 'Tap to go on. Hold to stop.'}</Say>
      </Rise>
    </>
  );
}

const Line = Animated.createAnimatedComponent(Path);
const VERB = { run: 'You ran', ride: 'You rode', swim: 'You swam' };
/** Everything they covered, as one line on the map from home */
function Far({ y, u, name, home, units }: Props) {
  const kind = mainKind(y), [n, unit] = amount(mostMeters(y), kind, units), { city, text } = farWords(y, home), v = useEnter(900, 2300), big = n.toLocaleString('en-US'), size = fit(big, 216, 124, 0.45);
  const map = useMemo(() => {
    const at = (c: string) => { const [latitude, longitude] = CITIES[c] ?? CITIES.Denver; return { latitude, longitude }; };
    if (!city) return null;
    const d = drawing(at(home), at(city), W, 372), pts = [...d.line.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    return { ...d, long: pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0) };
  }, [home, city]);
  const rest = (['run', 'ride', 'swim'] as const).filter((k) => k !== kind && y.meters[k] > 0).map((k) => { const [m, w] = amount(y.meters[k], k, units); return `${m.toLocaleString('en-US')} ${w} ${{ run: 'run', ride: 'ridden', swim: 'swum' }[k]}`; });
  const label = (who: string, p: { x: number; y: number }, red?: boolean) => (
    <View style={{ position: 'absolute', left: (p.x - 80) * u, width: 160 * u, top: (268 + p.y + (red ? -47 : 13)) * u, alignItems: 'center' }}>
      <View style={{ backgroundColor: red ? FIXED.red : INK, borderRadius: 14 * u, paddingHorizontal: 11 * u, height: 27 * u, justifyContent: 'center', borderWidth: 1.5 * u, borderColor: FIXED.white }}><Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: CONDENSED, fontSize: 17 * u, lineHeight: 21 * u, color: FIXED.white }}>{who}</Text></View>
    </View>
  );
  return (
    <>
      <Say u={u} y={66} size={27}>{VERB[kind]}</Say>
      <Count to={n}>{(x) => (
        <View style={{ position: 'absolute', left: 24 * u, top: (90 + (124 - size) * 0.5) * u, flexDirection: 'row', alignItems: 'baseline', gap: 9 * u }}>
          <Text allowFontScaling={false} style={{ fontFamily: FAST, fontSize: size * u, lineHeight: size * 1.02 * u, color: GOLD }}>{x}</Text><Text allowFontScaling={false} style={{ fontFamily: FAST, fontSize: 42 * u, lineHeight: 46 * u, color: GOLD }}>{unit}</Text>
        </View>
      )}</Count>
      <Rise after={700}><Say u={u} y={222} size={fit(text, 312, 25, 0.44)}>{text}</Say></Rise>
      {map ? (
        <>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 268 * u, bottom: 0, backgroundColor: WATER }} />
          <Art u={u} y={268} h={372}>
            <G transform={`translate(${map.dx} ${map.dy}) scale(${map.k})`}><Path d={map.land} fill="#f4f3ee" /><Path d={map.lakes} fill={WATER} /><Path d={map.states} fill="none" stroke="#c9c7bd" strokeWidth={1 / map.k} /></G>
            <Line d={map.line} fill="none" stroke={FIXED.red} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${map.long} ${map.long}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [map.long, 0] })} />
            <Path d={o(map.home.x, map.home.y, 7)} fill={FIXED.white} stroke={INK} strokeWidth={3.5} /><Path d={o(map.race.x, map.race.y, 7)} fill={FIXED.white} stroke={FIXED.red} strokeWidth={3.5} />
          </Art>
          {label(name, map.home)}
          <Rise after={2700} by={-30}>{label(cityName(city!), map.race, true)}</Rise>
        </>
      ) : <Art u={u} y={268} h={372}><Path d="M0 372L150 40h60l150 332z" fill="#39415a" /><Path d={many(6, (i) => poly(176 - i * 1.6, 60 + i * i * 9 + i * 8, 184 + i * 1.6, 60 + i * i * 9 + i * 8, 186 + i * 2.4, 76 + i * i * 9 + i * 13, 174 - i * 2.4, 76 + i * i * 9 + i * 13))} fill={GOLD} /></Art>}
      {!!rest.length && <Rise after={1500}><View style={{ position: 'absolute', left: 0, right: 0, top: 606 * u, alignItems: 'center' }}><Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 16 * u, lineHeight: 20 * u, color: map ? INK : FIXED.white, backgroundColor: map ? 'rgba(255,255,255,0.86)' : 'transparent', paddingHorizontal: 10 * u, borderRadius: 10 * u, overflow: 'hidden' }}>Plus {rest.join(' and ')}</Text></View></Rise>}
    </>
  );
}

const CLOTHS: [Ink, Ink][] = [['night', 'cream'], ['red', 'cream'], ['teal', 'sun'], ['cream', 'red'], ['plum', 'pink'], ['forest', 'sun'], ['brick', 'cream'], ['sky', 'white'], ['ink', 'mustard'], ['rust', 'cream'], ['sea', 'cream'], ['red', 'night']];
/** Twelve ribbons on a bar, one for each month, as long as the month was busy */
function Months({ y, u }: Props) {
  const best = bestMonth(y), most = Math.max(1, best.n), step = 312 / 12;
  return (
    <>
      <Count to={y.total}>{(n) => <Say u={u} y={58} size={fit(n, 300, 136, 0.46)} color={INK} fast>{n}</Say>}</Count>
      <Say u={u} y={186} size={40} color={INK} fast>{y.total === 1 ? 'workout' : 'workouts'}</Say>
      <Art u={u}><Path d={box(-4, 254, 368, 8)} fill={SHADE} opacity={0.16} transform="translate(3 5)" /><Path d={box(-4, 254, 368, 8)} fill="#17191f" /></Art>
      {y.months.map((n, i) => <Strip key={i} n={n} i={i} long={n ? 26 + (n / most) * 236 : 0} x={24 + i * step + 1.5} wide={step - 3} u={u} best={i === best.i} />)}
      <Art u={u}><Path d={many(12, (i) => line('plain', 'JFMAMJJASOND'[i], 12, 24 + (i + 0.5) * step, 247))} fill={INK} /></Art>
      <Rise after={1500}><Say u={u} y={576} size={25} color={INK} most={2}>{best.name} was your month.</Say></Rise>
    </>
  );
}
function Strip({ n, i, long, x, wide, u, best }: { n: number; i: number; long: number; x: number; wide: number; u: number; best: boolean }) {
  const v = useEnter(300 + i * 70), [cloth, stripe] = CLOTHS[i];
  if (!long) return null;
  return (
    <Animated.View style={{ position: 'absolute', left: x * u, top: 260 * u, width: wide * u, overflow: 'hidden', height: v.interpolate({ inputRange: [0, 1], outputRange: [0, (long + 6) * u], extrapolateRight: 'extend' }) }}>
      <Svg width={wide * u} height={(long + 40) * u} viewBox={`0 0 ${wide} ${long + 40}`}>
        <Path d={`M0 0h${wide}v${long}l${-wide / 2}-8${-wide / 2} 8z`} fill={INKS[cloth]} />
        <Path d={box(wide / 2 - 2.6, 0, 5.2, long - 8)} fill={INKS[stripe]} />
        {best && <><Path d={o(wide / 2, long - 30, 11.2)} fill="#f0b51f" stroke="#17191f" strokeWidth={1.4} /><Path d={line('plain', String(n), n > 99 ? 9 : 13, wide / 2, long - 30 + capital('plain', n > 99 ? 9 : 13) / 2)} fill="#17191f" /></>}
      </Svg>
    </Animated.View>
  );
}

const PETALS = ['#d0362b', '#e2702a', '#f3c550', '#4aa396', '#86bcd8', '#b0412b', '#6f9a4c'];
/** A stopwatch whose face shows which days they trained on */
function Hours({ y, u }: Props) {
  const hours = Math.round(y.secs / 3600), day = bestDay(y), most = Math.max(...y.days, 1), v = useEnter(400, 2200), grow = useEnter(500);
  const petal = (i: number) => { const a = ((i * 360) / 7 - 90) * (Math.PI / 180), half = (Math.PI / 7) * 0.8, r = 26 + (y.days[i] / most) * 66, p = (t: number, q: number) => `${(180 + Math.cos(t) * q).toFixed(1)} ${(386 + Math.sin(t) * q).toFixed(1)}`; return `M${p(a - half, 14)}L${p(a - half, r)}A${r} ${r} 0 0 1 ${p(a + half, r)}L${p(a + half, 14)}z`; };
  return (
    <>
      <Count to={hours}>{(n) => <Say u={u} y={60} size={108} color={GOLD} fast>{n}</Say>}</Count>
      <Say u={u} y={164} size={38} color={GOLD} fast>{hours === 1 ? 'hour of training' : 'hours of training'}</Say>
      {hours >= 24 && <Rise after={700}><Say u={u} y={210} size={22}>That’s {nonstop(y.secs)}, nonstop.</Say></Rise>}
      <Art u={u}>
        <Path d={box(168, 246, 24, 18) + box(158, 240, 44, 11)} fill="#aeb6c6" /><Path d={o(180, 390, 128)} fill="#0e1220" /><Path d={o(180, 386, 128)} fill="#c9d0dd" /><Path d={o(180, 386, 116)} fill={CREAM} />
        <Path d={many(60, (i) => { const a = (i * Math.PI) / 30, r = i % 5 ? 106 : 101, c = Math.cos(a), t = Math.sin(a); return `M${(180 + c * r).toFixed(1)} ${(386 + t * r).toFixed(1)}L${(180 + c * 111).toFixed(1)} ${(386 + t * 111).toFixed(1)}`; })} stroke={INK} strokeWidth={1.6} />
      </Art>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [180 * u, 386 * u, 0], transform: [{ scale: grow }] }]}>
        <Art u={u}>{y.days.map((_, i) => <Path key={i} d={petal(i)} fill={PETALS[i]} opacity={i === day.i ? 1 : 0.62} />)}</Art>
      </Animated.View>
      <Art u={u}><Path d={many(7, (i) => { const a = ((i * 360) / 7 - 90) * (Math.PI / 180), r = 24; return line('plain', 'MTWTFSS'[i], 12, 180 + Math.cos(a) * r, 386 + Math.sin(a) * r + capital('plain', 12) / 2); })} fill={INK} /></Art>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [180 * u, 386 * u, 0], transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1062deg'] }) }] }]}>
        <Art u={u}><Path d={poly(178.6, 410, 181.4, 410, 180.8, 284, 179.2, 284)} fill="#d0362b" /><Path d={o(180, 386, 6)} fill="#d0362b" /></Art>
      </Animated.View>
      <Rise after={1300}><Say u={u} y={540} size={44} fast>{day.name}s.</Say><Say u={u} y={588} size={20} color="#c3cade">Your day. {Math.round(day.share * 100)}% of it happened then.</Say></Rise>
    </>
  );
}

/** Whoever gave the most high fives, on a podium. This page has names on it, so it cannot be shared. */
function Fans({ y, u }: Props) {
  const spots = [{ x: 126, w: 108, h: 176, size: 92, i: 0 }, { x: 18, w: 108, h: 124, size: 78, i: 1 }, { x: 234, w: 108, h: 92, size: 70, i: 2 }].filter((p) => y.fans[p.i]), first = y.fans[0].name.split(' ')[0];
  return (
    <>
      <Say u={u} y={66} size={62} fast most={2}>Your loudest fans.</Say>
      {spots.map((p) => <Step key={p.i} {...p} u={u} fan={y.fans[p.i]} />)}
      <Rise after={1500}><Say u={u} y={566} size={22} most={2}>{first} high-fived you {y.fans[0].n === 1 ? 'once' : `${y.fans[0].n} times`}. You gave out {y.gave.toLocaleString('en-US')} yourself.</Say></Rise>
    </>
  );
}
function Step({ x, w, h, size, i, u, fan }: { x: number; w: number; h: number; size: number; i: number; u: number; fan: Year['fans'][number] }) {
  const v = useEnter(250 + (2 - i) * 320), base = 548;
  return (
    <Animated.View style={{ position: 'absolute', left: x * u, width: w * u, top: (base - h - size - 44) * u, height: (h + size + 44) * u, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [(h + 60) * u, 0] }) }], opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
      <View style={{ alignItems: 'center', height: (size + 44) * u, justifyContent: 'flex-end', paddingBottom: 6 * u }}>
        <Avatar person={fan} size={size * u} />
        <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: CONDENSED, fontSize: 21 * u, lineHeight: 26 * u, color: FIXED.white }}>{fan.name.split(' ')[0]}</Text>
      </View>
      <View style={{ height: h * u, backgroundColor: CREAM, borderTopWidth: 7 * u, borderTopColor: '#dfbf8b', alignItems: 'center', paddingTop: 4 * u }}>
        <Text allowFontScaling={false} style={{ fontFamily: FAST, fontSize: 52 * u, lineHeight: 54 * u, color: INK }}>{i + 1}</Text>
        <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 17 * u, lineHeight: 21 * u, color: '#5a4a3a' }}>{count(fan.n, 'high five')}</Text>
      </View>
    </Animated.View>
  );
}

/** The medal wall of just this year */
const Medals = ({ y, u }: Props) => <Rise by={-46}><MedalWall name={count(y.medals.length, 'finish line')} medals={y.medals} times code="" paint="white" width={W * u} room={274} /></Rise>;

/** The colors around each shield */
const COATS: Record<string, { back: string; look: Omit<Look, 'scene' | 'words' | 'face'> }> = {
  collector: { back: '#5d2c4f', look: { sky: 'pink', plate: 'red', cloth: 'cream', stripe: 'red', print: 'ink', weave: 0 } }, whale: { back: '#1f7a78', look: { sky: 'pale', plate: 'night', cloth: 'cream', stripe: 'sea', print: 'ink', weave: 1 } },
  all: { back: BLUE, look: { sky: 'sun', plate: 'red', cloth: 'cream', stripe: 'night', print: 'ink', weave: 0 } }, bison: { back: '#8a4a2b', look: { sky: 'sun', plate: 'ink', cloth: 'cream', stripe: 'brown', print: 'ink', weave: 0 } },
  bear: { back: '#1f4d3a', look: { sky: 'pale', plate: 'brick', cloth: 'cream', stripe: 'leaf', print: 'ink', weave: 1 } }, rocket: { back: '#22345a', look: { sky: 'plum', plate: 'red', cloth: 'cream', stripe: 'orange', print: 'ink', weave: 2 } },
  lighthouse: { back: '#c93a2c', look: { sky: 'night', plate: 'sun', cloth: 'cream', stripe: 'red', print: 'ink', weave: 1 } }, clock: { back: '#2a2b2f', look: { sky: 'sky', plate: 'red', cloth: 'cream', stripe: 'mustard', print: 'ink', weave: 0 } },
  engine: { back: '#b0412b', look: { sky: 'cream', plate: 'ink', cloth: 'cream', stripe: 'ink', print: 'ink', weave: 2 } }, bee: { back: '#2c5b47', look: { sky: 'sky', plate: 'ink', cloth: 'cream', stripe: 'mustard', print: 'ink', weave: 1 } }, road: { back: BLUE, look: { sky: 'orange', plate: 'ink', cloth: 'cream', stripe: 'red', print: 'ink', weave: 0 } },
};
/** A gold shield on a ribbon, with what kind of racer they were on it. `size` is how wide it is and `long` its ribbon, on a sheet of 360. */
function Shield({ r, year, x, size, long, clip }: { r: Racer; year: number; x: number; size: number; long: number; clip: string }) {
  const { art, cloth, k } = useMemo(() => {
    const words = spell('slab', r.words), look: Look = { ...COATS[r.key].look, scene: r.scene, face: 'slab', words }, k = size / 100;
    return { art: medal('obstacle', 3, look, `${year}-01-01`), cloth: ribbon({ ...look, words: '' }, '', long / k, [0, 0]), k };
  }, [r, year, size, long]);
  return (
    <G transform={`translate(${x} -4) scale(${k})`}>
      <G transform="translate(3 4)" opacity={0.26}><Path d={box(-14, 0, 28, long / k)} fill={SHADE} /><G transform={`translate(-50 ${long / k + 7})`}><Path d={SHAPES.obstacle.outline} fill={SHADE} /></G></G>
      <Paints list={cloth.slice(0, 2)} />
      <G transform={`translate(-50 ${long / k + 7})`}><Struck art={art} clip={clip} /></G>
    </G>
  );
}
const Cut = ({ id }: { id: string }) => <Defs><ClipPath id={id}><Path d={SHAPES.obstacle.field} /></ClipPath></Defs>;

/** What kind of racer they were. First the question, then the shield comes down. */
function Type({ y, u }: Props) {
  const r = useMemo(() => racerOf(y), [y]), clip = useClip(), v = useEnter(1100), ask = useEnter(0, 260), name = `${r.name}.`;
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(ask, v.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' })) }]}><Say u={u} y={236} size={52} fast most={3}>So what does that make you?</Say></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'top', transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-420 * u, 0] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['9deg', '-1.2deg'] }) }] }]}>
        <Art u={u}><Cut id={clip} /><Shield r={r} year={y.year} x={180} size={226} long={92} clip={clip} /></Art>
      </Animated.View>
      <Rise after={1700}>
        <Say u={u} y={378} size={27}>You’re</Say><Say u={u} y={404} size={fit(name, 312, 72, 0.41)} fast>{name}</Say>
        <Say u={u} y={486} size={22} most={3}>{r.line}</Say>
        <View style={{ position: 'absolute', left: 24 * u, top: 580 * u, borderRadius: 14 * u, paddingHorizontal: 12 * u, height: 29 * u, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' }}><Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 17 * u, lineHeight: 21 * u, color: FIXED.white }}>{r.why}</Text></View>
      </Rise>
    </>
  );
}

/** Everything on one page, made to be posted */
export function Poster({ y, u, name, units }: Props) {
  const r = useMemo(() => racerOf(y), [y]), clip = useClip(), kind = mainKind(y), [n, unit] = amount(mostMeters(y), kind, units), hours = Math.round(y.secs / 3600);
  // The two best of the year next to the shield
  const best = useMemo(() => [...y.medals].sort((a, b) => b.rank - a.rank || b.date.localeCompare(a.date)).slice(0, 2).map((m, i, all) => {
    const size = all.length > 1 ? 82 : 100, long = [34, 58][i];
    return { medal: m, spot: { x: all.length > 1 ? [223, 303][i] : 262, y: 124, long, size, tilt: [1.4, -1.6][i], seen: [4, long - 8] as [number, number] } };
  }), [y.medals]);
  const facts: [string, string][] = [
    ...(n >= 10 ? [[n.toLocaleString('en-US'), `${unit} ${{ run: 'run', ride: 'ridden', swim: 'swum' }[kind]}`] as [string, string]] : []), [y.total.toLocaleString('en-US'), y.total === 1 ? 'workout' : 'workouts'],
    ...(hours >= 10 ? [[hours.toLocaleString('en-US'), 'hours'] as [string, string]] : []), ...(y.medals.length ? [[String(y.medals.length), y.medals.length === 1 ? 'finish line' : 'finish lines'] as [string, string]] : []),
  ];
  const ink = useMemo(() => {
    const who = spell('plain', name) || 'YOU', size = sizeFor('plain', who, 274, 58, 0.5), year = String(y.year);
    return { who: line('plain', who, size, 24, 119, { anchor: 0, gap: 0.5 }), year: line('plain', year, 78, 336, 344, { anchor: 1 }), kindOf: line('plain', spell('plain', r.words), sizeFor('plain', spell('plain', r.words), 148, 24, 0.5), 336, 372, { anchor: 1, gap: 0.5 }) };
  }, [name, y.year, r.words]);
  return (
    <>
      <Art u={u}>
        <Cut id={clip} /><Defs><Cuts clip={`${clip}x`} /></Defs>
        <Path d={ink.who + box(-4, 116, 368, 8)} fill={SHADE} opacity={0.16} transform="translate(3 5)" /><Path d={ink.who + box(-4, 116, 368, 8)} fill="#17191f" />
        <G transform="translate(0 124)"><Shield r={r} year={y.year} x={98} size={158} long={62} clip={clip} /></G>
        <Hanging list={best} clip={`${clip}x`} plain />
        <Path d={ink.year} fill={SHADE} opacity={0.16} transform="translate(3 5)" /><Path d={ink.year} fill="#17191f" /><Path d={ink.kindOf} fill="#c93a2c" />
        <Path d={box(24, 398, 312, 2.4)} fill="#17191f" />
      </Art>
      {!best.length && <Say u={u} y={158} x={196} w={148} size={23} most={4} color={INK}>{r.why}</Say>}
      {facts.map(([a, b], i) => (
        <View key={b} style={{ position: 'absolute', left: (24 + (i % 2) * 160) * u, top: (412 + Math.floor(i / 2) * 88) * u, width: 152 * u }}>
          <Text allowFontScaling={false} style={{ fontFamily: FAST, fontSize: fit(a, 146, 56, 0.46) * u, lineHeight: 56 * u, color: INK }}>{a}</Text>
          <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 19 * u, lineHeight: 22 * u, color: '#4b3f1c' }}>{b}</Text>
        </View>
      ))}
      <View style={{ position: 'absolute', left: 24 * u, right: 24 * u, bottom: 16 * u, flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}><Icon ios="flag.checkered" web="sports_score" size={17 * u} color={INK} /><Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 18 * u, lineHeight: 22 * u, color: INK }}>Race Crew</Text></View>
        <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: 18 * u, lineHeight: 22 * u, color: '#4b3f1c' }}>My {y.year}</Text>
      </View>
    </>
  );
}

const LOOK: Record<Page, { top: string; on?: string; body: (p: Props) => ReactNode }> = {
  cover: { top: BLUE, body: (p) => <Cover {...p} /> }, far: { top: NIGHT, body: (p) => <Far {...p} /> }, months: { top: YELLOW, on: INK, body: (p) => <Months {...p} /> }, hours: { top: NIGHT, body: (p) => <Hours {...p} /> },
  fans: { top: RED, body: (p) => <Fans {...p} /> }, medals: { top: WALL, on: INK, body: (p) => <Medals {...p} /> }, type: { top: BLUE, body: (p) => <Type {...p} /> }, poster: { top: YELLOW, on: INK, body: (p) => <Poster {...p} /> },
};
/** What each page says, for VoiceOver and for the message when it is shared. Empty for the page with friends on it. */
export function pageWords(page: Page, { y, home, units }: Omit<Props, 'u'>): { label: string; message: string } {
  const kind = mainKind(y), [n, unit] = amount(mostMeters(y), kind, units), far = `${VERB[kind].slice(4)} ${n.toLocaleString('en-US')} ${unit}`, r = racerOf(y), m = bestMonth(y), d = bestDay(y), hours = Math.round(y.secs / 3600);
  switch (page) {
    case 'cover': return { label: `What a year. ${count(y.total, 'workout')} in ${y.year}.`, message: `My ${y.year}: ${count(y.total, 'workout')}.` };
    case 'far': return { label: `You ${far}. ${farWords(y, home).text}`, message: `I ${far} in ${y.year}. ${farWords(y, home).text}` };
    case 'months': return { label: `${count(y.total, 'workout')}. ${m.name} was your month, with ${m.n}.`, message: `${count(y.total, 'workout')} in ${y.year}. ${m.name} was my month.` };
    case 'hours': return { label: `${hours} hours of training. ${d.name} was your day.`, message: `${hours} hours of training in ${y.year}, mostly on ${d.name}s.` };
    case 'fans': return { label: `Your loudest fans: ${y.fans.map((f) => `${f.name}, ${count(f.n, 'high five')}`).join('. ')}. You gave out ${y.gave}.`, message: '' };
    case 'medals': return { label: `${count(y.medals.length, 'finish line')}: ${y.medals.map((x) => x.name).join(', ')}.`, message: `${count(y.medals.length, 'finish line')} in ${y.year}.` };
    case 'type': return { label: `You’re ${r.name}. ${r.line} ${r.why}.`, message: `My ${y.year} says I’m ${r.name}. ${r.why}.` };
    case 'poster': return { label: `Your ${y.year} on one page: ${count(y.total, 'workout')}, ${n} ${unit}, ${hours} hours, ${count(y.medals.length, 'finish line')}. ${r.words}.`, message: `My ${y.year}: ${count(y.total, 'workout')}${n >= 10 ? `, ${n.toLocaleString('en-US')} ${unit}` : ''}${y.medals.length ? ` and ${count(y.medals.length, 'finish line')}` : ''}. What was yours?` };
  }
}
export const storyOf = (p: Omit<Props, 'u'>): (StoryPage & { page: Page })[] => pagesOf(p.y).map((page) => {
  const look = LOOK[page], top = page === 'type' ? COATS[racerOf(p.y).key].back : look.top;
  return { key: page, page, back: top, on: look.on ?? FIXED.white, label: pageWords(page, p).label, body: (u) => look.body({ ...p, u }) };
});

export const openYear = () => router.push('/year');
/** On the You tab in December and January */
export function YearCard({ year }: { year: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Your ${year} is ready. Watch it.`} onPress={() => { tap(); openYear(); }} style={({ pressed }) => [s.card, { backgroundColor: YELLOW, overflow: 'hidden', minHeight: 132, paddingRight: 150, justifyContent: 'center', gap: 4 }, pressed && { opacity: 0.8 }]}>
      <Svg width={140} height={150} viewBox="0 0 140 150" style={{ position: 'absolute', right: 0, top: 0 }}>
        <Path d={box(0, 12, 140, 5)} fill="#17191f" />
        {[46, 70, 96, 80, 106, 90, 60].map((h, i) => <G key={i} transform={`translate(${6 + i * 19} 17)`}><Path d={`M0 0h15v${h}l-7.5-6-7.500 6z`} fill={INKS[CLOTHS[(i * 5) % 12][0]]} /><Path d={box(5.6, 0, 3.8, h - 6)} fill={INKS[CLOTHS[(i * 5) % 12][1]]} /></G>)}
      </Svg>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FAST, fontSize: 40, lineHeight: 42, color: INK }}>Your {year}</Text>
      <T kind="bold" color={INK}>Tap to watch it</T>
    </Pressable>
  );
}
