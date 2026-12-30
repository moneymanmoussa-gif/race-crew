import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { box, o } from '@/lib/art/ink';
import { line } from '@/lib/art/lettering';
import type { Perk } from '@/lib/plus';
import { FIXED } from './ui';

// A look at what is behind each part of Plus. The numbers are examples.

const NIGHT = '#24306b', BLUE = '#6f8af5', RED = '#ff6a4a', PALE = '#dbe4ff';
const words = (text: string, size: number, x: number, y: number, anchor = 0) => line('plain', text, size, x, y, { anchor, gap: 0.3 });

/** The paper band runners wear on race day, with when to pass each point. A half marathon in 1:45:00 at an even pace. */
const Band = () => (
  <G transform="rotate(-7 60 42)">
    <Path d={box(18, -12, 84, 108)} fill="#000000" opacity={0.25} transform="translate(2 3)" />
    <Path d={box(18, -12, 84, 108)} fill={FIXED.white} />
    <Path d={box(18, 4, 84, 17)} fill={FIXED.red} />
    <Path d={words('HALF IN 1:45', 13, 60, 17, 0.5)} fill={FIXED.white} />
    <Path d={['5 MI', '10 MI', 'FINISH'].map((t, i) => words(t, 11.5, 24, 35 + i * 16)).join('')} fill="#4b5578" />
    <Path d={['40:03', '1:20:06', '1:45:00'].map((t, i) => words(t, 11.5, 96, 35 + i * 16, 1)).join('')} fill={FIXED.ink} />
    <Path d={[41, 57, 73].map((y) => box(22, y - 1.5, 76, 0.8)).join('')} fill="#d5dcf3" />
  </G>
);

/** Me and someone a little faster */
const Ahead = () => (
  <>
    <Path d={words('JUST AHEAD', 11, 12, 21)} fill={PALE} /><Path d={words('1:49:20', 14, 108, 22, 1)} fill={FIXED.white} />
    <Path d={box(12, 27, 96, 9)} fill={BLUE} />
    <Path d={words('YOU', 11, 12, 55)} fill={PALE} /><Path d={words('1:51:50', 14, 108, 56, 1)} fill={FIXED.white} />
    <Path d={box(12, 61, 88, 9)} fill={RED} />
  </>
);

/** Three levels, and the hardest one asks for the most */
const Levels = () => (
  <>
    {[2, 3, 5].map((n, i) => <Path key={n} d={Array.from({ length: n }, (_, k) => box(14 + i * 33, 61 - k * 11, 26, 8)).join('')} fill={i === 2 ? RED : BLUE} opacity={i === 2 ? 1 : 0.55 + i * 0.2} />)}
    <Path d={words('ADVANCED', 10.5, 106, 79, 1)} fill={FIXED.white} />
  </>
);

const WEEKS = [2, 3, 2, 4, 3, 1, 4, 4, 5, 3, 5, 4, 2, 5, 6, 5, 6, 4, 6, 7, 6, 3, 7, 7, 8, 7];
/** Twenty-six weeks, with an easy one now and then */
const Weeks = () => (
  <>
    <Path d={WEEKS.map((n, i) => box(9 + i * 3.95, 70 - n * 7, 2.9, n * 7)).join('')} fill={BLUE} />
    <Path d={WEEKS.map((n, i) => (i > 21 ? box(9 + i * 3.95, 70 - n * 7, 2.9, n * 7) : '')).join('')} fill={RED} />
    <Path d={box(8, 71, 104, 1)} fill={PALE} opacity={0.5} />
    <Path d={o(110, 11, 2.4)} fill={FIXED.white} /><Path d="M9 56C40 48 78 34 110 11" fill="none" stroke={FIXED.white} strokeWidth={1.6} strokeLinecap="round" />
  </>
);

const ART: Record<Perk, () => ReactNode> = { pace: Band, compare: Ahead, advanced: Levels, trends: Weeks };

/** One part of Plus as a small picture, `width` wide */
export function PerkArt({ perk, width = 116 }: { perk: Perk; width?: number }) {
  const Look = ART[perk], height = (width * 84) / 120;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width, height, borderRadius: 12, overflow: 'hidden', backgroundColor: NIGHT }}>
      <Svg width={width} height={height} viewBox="0 0 120 84"><Look /></Svg>
    </View>
  );
}
