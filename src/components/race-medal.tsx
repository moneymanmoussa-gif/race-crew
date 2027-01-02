import { memo, useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { ClipPath, Defs, G, Image, Path, Rect } from 'react-native-svg';

import { box, o } from '@/lib/art/ink';
import { FRAME, framed, medal, ribbon, RIBBON, SHAPES, type Art, type Paint } from '@/lib/art/medal';
import { lookOf } from '@/lib/art/places';
import { usePhotos } from '@/lib/medal-photos';
import { RANKS } from '@/lib/medals';
import { TYPES, type Race, type RaceType, type Rank } from '@/lib/types';
import { LOOP, rack, RACK, WALL, type Hung, type Spot } from '@/lib/wall';
import { s, T, useColors } from './ui';

// The drawn medals, alone and hanging. What is on them is decided in lib/art, and where they hang in lib/wall.

const SHADE = '#0b0e1a';

export function Paints({ list }: { list: Paint[] }) {
  return list.map((p, i) => (
    <Path
      key={i} d={p.d} fill={p.fill ?? 'none'} stroke={p.line} strokeWidth={p.w} strokeDasharray={p.dash} strokeLinejoin="round"
      // Dashes of no length with round ends are the beads on the rim.
      strokeLinecap={p.dash?.startsWith('0.01') ? 'round' : 'butt'}
    />
  ));
}

/** One medal in a square of 100, with its loop on top. `clip` names the outline its drawing is cut to. */
export function Struck({ art, clip }: { art: Art; clip: string }) {
  const [dx, dy, k] = art.at;
  return (
    <>
      <Path d={art.back[2].d} fill={art.back[0].fill} transform="translate(1.3 2.4)" />
      <Paints list={art.back} />
      <G clipPath={`url(#${clip})`}>
        <Path d="M-10-10h120v120H-10z" fill={art.sky} />
        <G transform={`translate(${dx} ${dy}) scale(${k})`}><Paints list={art.scene} /></G>
        <Paints list={[art.ground]} />
      </G>
      <Paints list={art.front} />
    </>
  );
}

/** A photo of the real medal, in a frame of the metal that was earned */
function Shot({ photo, rank, clip }: { photo: string; rank: Rank; clip: string }) {
  const { back, front } = framed(rank);
  return (
    <>
      <Path d={back[2].d} fill={back[0].fill} transform="translate(1.3 2.4)" />
      <Paints list={back} />
      <G clipPath={`url(#${clip})`}><Image href={{ uri: photo }} x={5} y={5} width={90} height={90} preserveAspectRatio="xMidYMid slice" /></G>
      <Paints list={front} />
    </>
  );
}

/** A name for a cut-out that no other drawing on the screen uses */
export const useClip = () => `m${useId().replace(/\W/g, '')}`;

/** A race as far as its medal goes. The city is known for races in the app, and otherwise read from the name. */
export type Won = { type: RaceType; name: string; date: string; city?: string };
export const wonAt = (race: Race): Won => ({ type: race.type, name: race.name, date: race.start, city: race.city });

/** The medal of one race: its place drawn on it, in the metal that was earned. With the `id` of a medal of mine, or a `photo`, it shows that instead of the drawing. `size` is how wide it is, and `strap` how much ribbon shows above it, as part of that. */
export const RaceMedal = memo(function RaceMedal({ id, photo, type, name, date, city, rank, size = 64, strap = 0.3, label, style }: Won & { id?: string; photo?: string; rank: Rank; size?: number; strap?: number; /** What VoiceOver says. Empty when the words next to it say it all. */ label?: string; style?: StyleProp<ViewStyle> }) {
  const clip = useClip(), small = size < 80, long = strap * 112, kept = usePhotos()[id ?? ''], shot = photo ?? kept;
  const { art, cloth } = useMemo(() => {
    const look = lookOf({ type, name, date, city });
    return { art: medal(type, rank, look, date, small), cloth: long ? ribbon(look, date, long, [0, long - 4]) : [] };
  }, [type, name, date, city, rank, small, long]);
  const above = 8 + (long ? long - 5 : 0);
  return (
    <View {...(label === '' ? { accessible: false, importantForAccessibility: 'no-hide-descendants' as const } : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label ?? `${RANKS[rank]} medal, ${name || TYPES[type].name}` })} style={style}>
      <Svg width={size} height={(size * (above + 104)) / 112} viewBox={`-6 ${-above} 112 ${above + 104}`}>
        <Defs><ClipPath id={clip}><Path d={shot ? FRAME.field : SHAPES[type].field} /></ClipPath></Defs>
        <G transform={`translate(50 ${-above})`}><Paints list={cloth} /></G>
        {shot ? <Shot photo={shot} rank={rank} clip={clip} /> : <Struck art={art} clip={clip} />}
      </Svg>
    </View>
  );
});

/** Lets something that hangs swing for a moment and come to rest, as a medal does when you let go. It stays still for people who asked their phone for less motion. */
export function Swing({ by = 5, style, children }: { /** Degrees, and which way it starts */ by?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const turn = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!here) return;
      if (still) turn.setValue(0);
      else Animated.spring(turn, { toValue: 0, friction: 1.7, tension: 16, useNativeDriver: false }).start();
    });
    return () => { here = false; turn.stopAnimation(); };
  }, [turn]);
  return <Animated.View style={[style, { transformOrigin: 'top', transform: [{ rotate: turn.interpolate({ inputRange: [-1, 1], outputRange: [`${-by}deg`, `${by}deg`] }) }] }]}>{children}</Animated.View>;
}

/** The medal of a race on the top of a tab: what it’s all for, hanging from the edge of the screen. */
export function TopMedal({ race }: { race: Race }) {
  const { top } = useSafeAreaInsets(), size = 104;
  return <Swing style={{ marginTop: -(top + 20) }}><RaceMedal {...wonAt(race)} rank={1} size={size} strap={(top + 34) / size} label="The medal we drew for this race" /></Swing>;
}

/** A card with the medal of a race hanging from its edge */
export function MedalCard({ race, title, text }: { race: Race; title: string; text: string }) {
  const c = useColors();
  return (
    <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 0, overflow: 'hidden' }]}>
      <Swing by={7} style={{ marginTop: -4 }}><RaceMedal {...wonAt(race)} rank={1} size={104} strap={0.34} label="" /></Swing>
      <View style={s.flex}>
        <T kind="sub">{title}</T>
        <T kind="small">{text}</T>
      </View>
    </View>
  );
}

const KINDS = Object.keys(SHAPES) as RaceType[];
/** The outlines that hanging medals are cut to. They go in the Defs of the same drawing. */
export const Cuts = ({ clip }: { clip: string }) => [...KINDS, 'photo' as const].map((x) => <ClipPath key={x} id={clip + x}><Path d={x === 'photo' ? FRAME.field : SHAPES[x].field} /></ClipPath>);

/** Medals on their ribbons, with their shadows on the wall behind them */
export function Hanging({ list, clip, dark, plain }: { list: { medal: Hung; spot: Spot }[]; clip: string; /** On a dark wall shadows have to be stronger */ dark?: boolean; /** Leaves out photos of real medals */ plain?: boolean }) {
  const photos = usePhotos();
  const drawn = useMemo(() => list.map(({ medal: m, spot }) => {
    const look = lookOf(m), k = spot.size / 100, long = spot.long / k, art = medal(m.type, m.rank, look, m.date, spot.size < 34);
    // Nobody can see a thin line on a medal this small, and hundreds of them would take the phone a while.
    if (spot.size < 30) art.scene = art.scene.filter((p) => !p.w);
    return { m, spot, k, long, art, cloth: ribbon(look, m.date, long, [spot.seen[0] / k, spot.seen[1] / k]) };
  // Lower bars first, and longer ribbons before the shorter ones that hang in front of them
  }).sort((a, b) => b.spot.y - a.spot.y || b.spot.long - a.spot.long), [list]);
  return drawn.map(({ m, spot, k, long, art, cloth }) => {
    const far = 3 / k, down = long + LOOP * 100, photo = plain ? undefined : photos[m.id];
    return (
      <G key={m.id} transform={`translate(${spot.x} ${spot.y - 4}) rotate(${spot.tilt}) scale(${k})`}>
        <G transform={`translate(${far} ${far * 1.45})`} opacity={dark ? 0.26 : 0.17}>
          <Path d={`${box(-RIBBON / 2, 0, RIBBON, long)}M-19 ${long}h38v12h-38z`} fill={SHADE} />
          <G transform={`translate(-50 ${down})`}><Path d={photo ? FRAME.outline : SHAPES[m.type].outline} fill={SHADE} /></G>
        </G>
        <Paints list={cloth} />
        <Rect x={-RIBBON / 2} width={RIBBON} height={5} fill={SHADE} opacity={0.2} />
        <G transform={`translate(-50 ${down})`}>{photo ? <Shot photo={photo} rank={m.rank} clip={`${clip}photo`} /> : <Struck art={art} clip={clip + m.type} />}</G>
      </G>
    );
  });
}

/** Steel: the bars, and whatever letters stand on them, with their shadow */
export function Steel({ letters = '', bars, thick, color, dark }: { letters?: string; bars: number[]; thick: number; color: string; dark?: boolean }) {
  const d = letters + bars.map((y) => box(-4, y - thick, WALL.w + 8, thick)).join('');
  return (
    <>
      <G transform="translate(3 5)" opacity={dark ? 0.28 : 0.16}><Path d={d} fill={SHADE} /></G>
      <Path d={d} fill={color} />
      {/* The screws that hold it up */}
      <Path d={bars.map((y) => o(9, y - thick / 2, 1.7) + o(WALL.w - 9, y - thick / 2, 1.7)).join('')} fill={dark ? '#000000' : '#ffffff'} opacity={0.25} />
    </>
  );
}

/** The hanger on a profile, with the newest medals on it. `next` ones are still to be earned, so they are faint. */
export function Rack({ medals, next }: { medals: Hung[]; next?: boolean }) {
  const c = useColors(), clip = useClip(), dark = useColorScheme() === 'dark';
  const { list, h } = useMemo(() => {
    const some = medals.slice(0, RACK.most).reverse(), { spots, h } = rack(some.length);
    return { h, list: some.map((m, i) => ({ medal: m, spot: spots[i] })) };
  }, [medals]);
  return (
    <View style={[r.rack, { backgroundColor: c.soft, aspectRatio: WALL.w / h }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 0 ${WALL.w} ${h}`}>
        <Defs><Cuts clip={clip} /></Defs>
        <Steel bars={[RACK.bar + RACK.thick]} thick={RACK.thick} color={dark ? '#ffffff' : '#17191f'} dark={dark} />
        <G opacity={next ? 0.42 : 1}><Hanging list={list} clip={clip} dark={dark} /></G>
      </Svg>
    </View>
  );
}

const r = StyleSheet.create({ rack: { width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: 18, overflow: 'hidden' } });
