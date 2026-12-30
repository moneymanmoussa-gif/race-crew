import { memo, useId, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { medal, ribbon, SHAPES, type Art, type Paint } from '@/lib/art/medal';
import { lookOf } from '@/lib/art/places';
import { RANKS } from '@/lib/medals';
import { TYPES, type RaceType, type Rank } from '@/lib/types';

// The drawn medals. What is on them is decided in lib/art.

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

/** A race as far as its medal goes. The city is known for races in the app, and otherwise read from the name. */
export type Won = { type: RaceType; name: string; date: string; city?: string };

/** The medal of one race: its place drawn on it, in the metal that was earned. `size` is how wide it is, and `strap` how much ribbon shows above it, as part of that. */
export const RaceMedal = memo(function RaceMedal({ type, name, date, city, rank, size = 64, strap = 0.3 }: Won & { rank: Rank; size?: number; strap?: number }) {
  const id = `m${useId().replace(/\W/g, '')}`, small = size < 84;
  const { art, cloth } = useMemo(() => {
    const look = lookOf({ type, name, date, city });
    return { art: medal(type, rank, look, date, small), cloth: strap ? ribbon(look, date, strap * 112) : [] };
  }, [type, name, date, city, rank, small, strap]);
  const above = 8 + strap * 112 - (strap ? 4 : 0);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${RANKS[rank]} medal, ${name || TYPES[type].name}`}>
      <Svg width={size} height={(size * (above + 104)) / 112} viewBox={`-6 ${-above} 112 ${above + 104}`}>
        <Defs><ClipPath id={id}><Path d={SHAPES[type].field} /></ClipPath></Defs>
        <G transform={`translate(50 ${-above})`}><Paints list={cloth} /></G>
        <Struck art={art} clip={id} />
      </Svg>
    </View>
  );
});
