import { useMemo, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Defs } from 'react-native-svg';

import { LOOP, type Hung } from '@/lib/wall';
import { Cuts, Hanging, Swing, useClip } from './race-medal';
import { FIXED, T } from './ui';

/** Where the medals hang, 390 wide: the middle of the ribbon, how long it is and how big the medal is */
const SCENE: [x: number, long: number, size: number, medal: Omit<Hung, 'id' | 'secs'>][] = [
  [58, 74, 124, { type: 'half', rank: 2, name: 'Miami', date: '2027-02-01' }], [134, 206, 128, { type: 'marathon', rank: 3, name: 'Chicago', date: '2027-10-01' }],
  [207, 58, 126, { type: 'hyrox', rank: 3, name: 'Phoenix', date: '2027-02-01' }], [274, 190, 130, { type: 'half', rank: 1, name: 'Nashville', date: '2026-04-01' }],
  [342, 66, 118, { type: 'marathon', rank: 4, name: 'Boston', date: '2025-04-01' }],
];
const TALL = 356;

/** One of them, in a drawing of its own so it can swing. `k` is the scale of the phone and `more` the extra ribbon. */
function One({ at: [x, long, size, medal], id, k, more }: { at: (typeof SCENE)[number]; id: number; k: number; more: number }) {
  const clip = useClip(), wide = size + 16, tall = long + more + size * (1 + LOOP) + 12;
  const list = useMemo(() => [{ medal: { ...medal, id: String(id), secs: null }, spot: { x: wide / 2, y: 0, long: long + more, size, tilt: 0, seen: [Math.min(more, 44), long + more - 10] as [number, number] } }], [medal, id, wide, long, more, size]);
  return (
    <Swing by={[4, -3, 5, 3.5, -4.5][id]} style={{ position: 'absolute', left: (x - wide / 2) * k, top: -6 }}>
      <Svg width={wide * k} height={tall * k} viewBox={`0 0 ${wide} ${tall}`}>
        <Defs><Cuts clip={clip} /></Defs>
        <Hanging list={list} clip={clip} dark plain />
      </Svg>
    </Swing>
  );
}

/** Medals hanging into the screen. `above` makes the ribbons longer, for the clock they come past and for a tall phone. */
function Medals({ above }: { above: number }) {
  const { width } = useWindowDimensions(), k = Math.min(1.2, width / 390);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Medals from five races" style={{ alignSelf: 'center', marginHorizontal: -16, width: 390 * k, height: TALL * k + above }}>
      {/* Longer ribbons first, so the shorter ones hang in front. */}
      {SCENE.map((at, id) => ({ at, id })).sort((a, b) => b.at[1] - a.at[1]).map(({ at, id }) => <One key={id} at={at} id={id} k={k} more={above / k} />)}
    </View>
  );
}

/** The first thing anyone sees: medals from all over, and what this is for. What comes under it goes in `children`. */
export function Pitch({ above = 0, children }: { above?: number; children?: ReactNode }) {
  return (
    <View style={{ flexGrow: 1, justifyContent: 'space-between', gap: 22 }}>
      <Medals above={above} />
      <View style={{ gap: 10 }}>
        <T kind="hero" color={FIXED.white} style={{ fontSize: 60, lineHeight: 56 }}>Don’t race alone.</T>
        <T color={FIXED.onBlue} style={{ fontSize: 18, lineHeight: 25 }}>Pick a race, bring your crew, and train for it together.</T>
        {children}
      </View>
    </View>
  );
}
