import { Fragment, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { clock, RANKS } from '@/lib/medals';
import { TYPES, type RaceType, type Rank } from '@/lib/types';
import { hang, totals, WALL, years, type Hung } from '@/lib/wall';
import { STAMP } from './medals';
import { CONDENSED, FAST, FIXED, Icon, METALS } from './ui';

// A picture like the ones in pictures.tsx: nothing in it changes with dark mode or the phone's text size.

/** Light, middle and dark of each metal, by rank, so a medal looks struck instead of printed. The rim catches the light the other way. */
const SHINE = [
  { face: ['', '', ''], rim: ['', '', ''], ring: '' },
  { face: ['#eab184', '#b0672f', '#7d4419'], rim: ['#eab184', '#7d4419', '#b0672f'], ring: '#eab184' },
  { face: ['#ffffff', '#c3cad8', '#8a94aa'], rim: ['#ffffff', '#8a94aa', '#c3cad8'], ring: '#ffffff' },
  { face: ['#fff0b0', '#f0b51f', '#b98405'], rim: ['#fff0b0', '#b98405', '#f0b51f'], ring: '#fff0b0' },
  { face: ['#3a4a94', '#141d4d', '#070c24'], rim: ['#ffe39a', '#f0b51f', '#b98405'], ring: '#f0b51f' },
];
const SKY = '#6f8af5', SHADE = '#050920';
/** Each kind of race hangs on its own ribbon: left side, stripe, right side. */
const RIBBON: Record<RaceType, [string, string, string]> = {
  hyrox: [FIXED.red, FIXED.white, FIXED.red], marathon: [FIXED.blue, FIXED.white, FIXED.red], half: [FIXED.white, FIXED.blue, FIXED.onBlue],
  full: [SKY, FIXED.white, SKY], mid: [SKY, FIXED.ink, SKY], obstacle: ['#f0b51f', FIXED.ink, '#f0b51f'], ultra: [FIXED.white, FIXED.red, FIXED.onBlue],
};

/** One medal on its ribbon, drawn from the rail at `y` down. */
function Hanging({ x, y, size, ribbon, type, rank }: { x: number; y: number; size: number; ribbon: number; type: RaceType; rank: Rank }) {
  const r = size / 2, cy = y + ribbon + r, [left, stripe, right] = RIBBON[type];
  const wide = size * 0.2, apart = Math.min(size * 0.34, ribbon * 0.5), foot = y + ribbon + size * 0.1;
  const strap = (side: number, half: number) => {
    const a = x + side * apart, b = x + side * wide * 0.15;
    return `M${a - half} ${y - 3.5}L${a + half} ${y - 3.5}L${b + half} ${foot}L${b - half} ${foot}Z`;
  };
  const R = r * 0.87;
  return (
    <G>
      <Path d={strap(1, wide / 2)} fill={right} />
      <Path d={strap(1, wide * 0.13)} fill={stripe} />
      <Path d={strap(-1, wide / 2)} fill={left} />
      <Path d={strap(-1, wide * 0.13)} fill={stripe} />
      <Circle cx={x + size * 0.03} cy={cy + size * 0.06} r={r} fill={SHADE} opacity={0.22} />
      <Circle cx={x + size * 0.02} cy={cy + size * 0.035} r={r} fill={SHADE} opacity={0.3} />
      <Rect x={x - size * 0.1} y={y + ribbon - size * 0.045} width={size * 0.2} height={size * 0.1} rx={size * 0.05} fill={METALS[rank].edge} />
      <Circle cx={x} cy={cy} r={r} fill={`url(#rim${rank})`} />
      <Circle cx={x} cy={cy} r={R} fill={`url(#face${rank})`} />
      {size > 20 && <Circle cx={x} cy={cy} r={r * 0.76} fill="none" stroke={SHINE[rank].ring} strokeOpacity={0.7} strokeWidth={size * 0.012} />}
      {/* A curve of light on the ones big enough to show it */}
      {size > 60 && <Path d={`M${x - R * 0.94} ${cy - R * 0.34}A${R} ${R} 0 0 1 ${x + R * 0.34} ${cy - R * 0.94}A${R * 1.35} ${R * 1.35} 0 0 0 ${x - R * 0.94} ${cy - R * 0.34}Z`} fill={FIXED.white} opacity={rank === 4 ? 0.14 : 0.38} />}
    </G>
  );
}

/** Every medal in one picture, shaped for a story: your name on a bib, the medals on rails, your best times below. */
export function MedalWall({ ref, name, face, medals, times, code, width, example }: {
  ref?: Ref<ComponentRef<typeof View>>; name: string; /** Their picture, next to the name */ face?: string; medals: Hung[]; times: boolean; code: string; width: number;
  /** Made-up medals: says so where the number of races goes */
  example?: boolean;
}) {
  const k = width / WALL.w, u = (n: number) => n * k;
  const sums = medals.length > 3 ? totals(medals, times) : [];
  const { rails, board } = hang(medals.length, sums.length);
  const top = METALS[medals[0].rank > 1 ? medals[0].rank : 0], elite = medals[0].rank === 4;
  const strip = example ? 'An example' : `${medals.length} ${medals.length === 1 ? 'race' : 'races'} finished`;
  const spots = rails.flatMap((rail, row) => {
    const before = rails.slice(0, row).reduce((n, x) => n + x.xs.length, 0), mine = medals.slice(before, before + rail.xs.length);
    // On a podium the best one stands in the middle.
    const order = !row && mine.length === 3 ? [mine[1], mine[0], mine[2]] : mine;
    return order.map((medal, i) => ({ medal, rail, x: rail.xs[i] }));
  });
  // Beside a picture a long name takes two lines.
  const cut = name.indexOf(' ', Math.floor(name.length / 3)), called = face && name.length > 9 && cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name];
  const tall = Math.min(called.length > 1 ? 32 : 62, (face ? 192 : 266) / (Math.max(...called.map((x) => x.length)) * 0.47));
  const hole = { width: u(7), height: u(7), borderRadius: u(4), backgroundColor: elite ? FIXED.white : FIXED.ink };
  const half = Math.ceil(sums.length / 2), lines = sums.length > 4 ? [sums.slice(0, half), sums.slice(half)] : [sums];
  const said = totals(medals, times).map((t) => `${t.n} ${t.kind}${t.best ? `, best time ${clock(t.best)}` : ''}`).join('. ');
  return (
    <View
      ref={ref} collapsable={false} accessible accessibilityRole="image"
      accessibilityLabel={`${example ? 'An example of a medal wall' : `Medal wall of ${name}`}: ${strip}. ${said}. Best medal: ${RANKS[medals[0].rank]}.`}
      style={{ width, height: u(WALL.h), backgroundColor: FIXED.ink, overflow: 'hidden' }}>
      <Svg width={width} height={u(WALL.h)} viewBox={`0 0 ${WALL.w} ${WALL.h}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#2b52dc" /><Stop offset="0.5" stopColor="#17298a" /><Stop offset="1" stopColor={FIXED.ink} />
          </RadialGradient>
          <LinearGradient id="rail" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={FIXED.white} /><Stop offset="0.5" stopColor="#aab6dd" /><Stop offset="1" stopColor="#5f6da3" />
          </LinearGradient>
          {[1, 2, 3, 4].map((rank) => (
            <Fragment key={rank}>
              <RadialGradient id={`face${rank}`} cx="35%" cy="28%" r="80%">{SHINE[rank].face.map((c, i) => <Stop key={i} offset={[0, 0.45, 1][i]} stopColor={c} />)}</RadialGradient>
              <LinearGradient id={`rim${rank}`} x1="0" y1="0" x2="1" y2="1">{SHINE[rank].rim.map((c, i) => <Stop key={i} offset={i / 2} stopColor={c} />)}</LinearGradient>
            </Fragment>
          ))}
        </Defs>
        <Ellipse cx={WALL.w / 2} cy={WALL.h / 2} rx={182} ry={318} fill="url(#glow)" />
        {/* From the bottom rail up, so a medal hangs in front of the rail below it. */}
        {[...rails].reverse().map((rail) => {
          const thick = Math.max(2, Math.min(6, rail.size * 0.09));
          return (
            <G key={rail.y}>
              <Rect x={16} y={rail.y - thick / 2} width={328} height={thick} rx={thick / 2} fill="url(#rail)" />
              <Rect x={16} y={rail.y + thick * 0.7} width={328} height={thick * 0.7} rx={thick / 3} fill={SHADE} opacity={0.25} />
              {spots.filter((p) => p.rail === rail).map(({ medal, x }) => <Hanging key={medal.id} x={x} y={rail.y} size={rail.size} ribbon={rail.ribbon} type={medal.type} rank={medal.rank} />)}
            </G>
          );
        })}
      </Svg>

      {spots.map(({ medal, rail, x }) => {
        const { size, ribbon, label } = rail, on = METALS[medal.rank].on, big = medals.length < 3;
        const wide = rail.xs.length > 1 ? rail.xs[1] - rail.xs[0] : 300, time = times && medal.secs ? clock(medal.secs) : medal.date.slice(0, 4);
        return (
          <View key={medal.id} style={{ position: 'absolute', left: u(x - wide / 2), top: u(rail.y + ribbon), width: u(wide), alignItems: 'center' }}>
            <View style={{ height: u(size), alignItems: 'center', justifyContent: 'center' }}>
              {medal.rank === 4 && <Icon ios="crown.fill" web="crown" size={u(size * 0.19)} color={on} />}
              {STAMP[medal.type]
                ? <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: u(size * 0.37), lineHeight: u(size * 0.41), color: on }}>{STAMP[medal.type]}</Text>
                : <Icon ios={TYPES[medal.type].ios} web={TYPES[medal.type].web} size={u(size * 0.42)} color={on} />}
            </View>
            {label === 1 && <Text allowFontScaling={false} numberOfLines={1} style={[w.name, { fontSize: u(12), lineHeight: u(14), marginTop: u(3) }]}>{time}</Text>}
            {label === 2 && (
              <>
                <Text allowFontScaling={false} numberOfLines={1} style={[w.time, { fontSize: u(big ? 28 : 19), lineHeight: u(big ? 31 : 21), marginTop: u(big ? 6 : 4) }]}>{time}</Text>
                <Text allowFontScaling={false} numberOfLines={1} style={[w.name, { fontSize: u(Math.max(9, Math.min(big ? 15 : 11.5, (wide - 6) / (medal.name.length * 0.4)))), lineHeight: u(big ? 18 : 14) }]}>{medal.name}</Text>
              </>
            )}
          </View>
        );
      })}

      <View style={[w.bib, { left: u(34), top: u(42), width: u(292), height: u(102), borderRadius: u(9), boxShadow: `0 ${u(5)}px 0 rgba(5,9,32,0.4)` }]}>
        <View style={[w.strip, { height: u(26), paddingHorizontal: u(9), borderTopLeftRadius: u(9), borderTopRightRadius: u(9), backgroundColor: top.fill, borderBottomWidth: elite ? u(2) : 0, borderBottomColor: top.edge }]}>
          <View style={hole} />
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: CONDENSED, fontSize: u(15), lineHeight: u(18), color: top.on }}>{strip}</Text>
          <View style={hole} />
        </View>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: u(face ? 9 : 10), gap: u(9) }}>
          {!!face && <Image source={{ uri: face }} style={{ width: u(62), height: u(62), borderRadius: u(31), borderWidth: u(2.5), borderColor: elite ? top.edge : top.fill }} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            {called.map((line) => <Text key={line} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: FAST, fontSize: u(tall), lineHeight: u(Math.min(56, tall * (called.length > 1 ? 0.9 : 1.05))), paddingBottom: u(tall * 0.12), marginBottom: u(tall * -0.12), color: FIXED.ink, textAlign: 'center' }}>{line}</Text>)}
            <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: u(12.5), lineHeight: u(14), marginTop: u(called.length > 1 ? 3 : 0), color: '#4b5578', textAlign: 'center' }}>{years(medals)}</Text>
          </View>
        </View>
      </View>

      <View style={{ position: 'absolute', left: u(12), right: u(12), top: u(board), gap: u(5) }}>
        {lines.map((line, i) => (
          <View key={i} style={{ flexDirection: 'row', justifyContent: 'center' }}>
            {line.map((t, n) => (
              <View key={t.type} style={{ paddingHorizontal: u(line.length > 3 ? 7 : 13), borderLeftWidth: n ? StyleSheet.hairlineWidth * 2 : 0, borderLeftColor: 'rgba(255,255,255,0.3)', alignItems: 'center' }}>
                <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: FAST, fontSize: u(20), lineHeight: u(21), color: FIXED.white }}>{t.best ? clock(t.best) : t.n}</Text>
                <Text allowFontScaling={false} numberOfLines={1} style={[w.name, { fontSize: u(11), lineHeight: u(13) }]}>{t.best ? `${t.n} ${t.kind}` : t.kind}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      <View style={[w.foot, { bottom: u(9), gap: u(5) }]}>
        <Icon ios="flag.checkered" web="sports_score" size={u(17)} color={FIXED.white} />
        <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: u(18), lineHeight: u(22), color: FIXED.white }}>Race Crew</Text>
        {!!code && <Text allowFontScaling={false} style={[w.name, { fontSize: u(13), lineHeight: u(22), marginLeft: u(8) }]}>Friend code {code}</Text>}
      </View>
    </View>
  );
}

const w = StyleSheet.create({
  bib: { position: 'absolute', backgroundColor: FIXED.white, transform: [{ rotate: '-2deg' }] },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { fontFamily: CONDENSED, color: FIXED.white },
  name: { fontFamily: CONDENSED, color: FIXED.onBlue },
  foot: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
