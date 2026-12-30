import { useMemo, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Defs } from 'react-native-svg';

import type { Hung } from '@/lib/wall';
import { Cuts, Hanging, useClip } from './race-medal';
import { FIXED, T } from './ui';

/** Where the medals hang, 390 wide: the middle of the ribbon, how long it is and how big the medal is */
const SCENE: [x: number, long: number, size: number, medal: Omit<Hung, 'id' | 'secs'>][] = [
  [58, 74, 124, { type: 'half', rank: 2, name: 'Miami', date: '2027-02-01' }], [134, 206, 128, { type: 'marathon', rank: 3, name: 'Chicago', date: '2027-10-01' }],
  [207, 58, 126, { type: 'hyrox', rank: 3, name: 'Phoenix', date: '2027-02-01' }], [274, 190, 130, { type: 'half', rank: 1, name: 'Nashville', date: '2026-04-01' }],
  [342, 66, 118, { type: 'marathon', rank: 4, name: 'Boston', date: '2025-04-01' }],
];
const TALL = 356;

/** Medals hanging into the screen. `above` makes the ribbons longer, for the clock they come past and for a tall phone. */
function Medals({ above }: { above: number }) {
  const { width } = useWindowDimensions(), clip = useClip(), k = Math.min(1.2, width / 390), more = above / k;
  const list = useMemo(() => SCENE.map(([x, long, size, medal], i) => ({ medal: { ...medal, id: String(i), secs: null }, spot: { x, y: 0, long: long + more, size, tilt: [1.4, -1, 0.8, 1.2, -1.6][i], seen: [Math.min(more, 44), long + more - 10] as [number, number] } })), [more]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Medals from five races" style={{ alignSelf: 'center', marginHorizontal: -16, width: 390 * k, height: TALL * k + above }}>
      <Svg width={390 * k} height={TALL * k + above} viewBox={`0 0 390 ${TALL + more}`}>
        <Defs><Cuts clip={clip} /></Defs>
        <Hanging list={list} clip={clip} dark />
      </Svg>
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
