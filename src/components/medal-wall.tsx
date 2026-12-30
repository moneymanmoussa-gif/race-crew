import { useId, useMemo, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { box, o } from '@/lib/art/ink';
import { FACES, line, measure, sizeFor, spell } from '@/lib/art/lettering';
import { medal, ribbon, RIBBON, SHAPES } from '@/lib/art/medal';
import { lookOf } from '@/lib/art/places';
import { clock, RANKS } from '@/lib/medals';
import type { RaceType } from '@/lib/types';
import { BAR, hang, LISTED, totals, WALL, type Hung } from '@/lib/wall';
import { Paints, Struck } from './race-medal';
import { CONDENSED } from './ui';

// A picture like the ones in pictures.tsx: nothing in it changes with dark mode or the phone's text size.

/** What the wall behind the hanger is painted, with the color of the steel and the print that go with it */
export const PAINTS = {
  white: { name: 'White', wall: '#eceae5', steel: '#17191f', soft: '#4a5061', dark: false },
  blue: { name: 'Blue', wall: '#1f4fe0', steel: '#ffffff', soft: '#d5dfff', dark: true },
  yellow: { name: 'Yellow', wall: '#f0bf3c', steel: '#17191f', soft: '#4b3f1c', dark: false },
  red: { name: 'Red', wall: '#c93a2c', steel: '#ffffff', soft: '#ffe1dc', dark: true },
  green: { name: 'Green', wall: '#2c5b47', steel: '#ffffff', soft: '#d3e6dc', dark: true },
  night: { name: 'Night', wall: '#1b2132', steel: '#ffffff', soft: '#c3cade', dark: true },
} as const;
export type Paint = keyof typeof PAINTS;

const SHADE = '#0b0e1a', KINDS = Object.keys(SHAPES) as RaceType[];
/** The print of someone's picture, held on by a magnet */
const PRINT = { x: 283, y: 40, w: 58, h: 69 };

/** The name as steel letters that stand on the bar. A long one takes two lines. Null when these letters cannot spell it. */
function sign(name: string, room: number) {
  const plain = name.trim().toUpperCase(), words = spell('plain', plain);
  if ([...words].length !== [...plain.replace(/\s+/g, ' ')].length || !words) return null;
  const fit = (t: string, tall: number) => sizeFor('plain', t, room, tall), cap = FACES.plain.cap / 360;
  const cut = words.indexOf(' ', Math.floor(words.length / 3)), one = fit(words, 66);
  if (one * cap >= 30 || cut < 0) return { d: line('plain', words, one, 20, BAR.y + 3, { anchor: 0 }), tall: one * cap };
  const [a, b] = [words.slice(0, cut), words.slice(cut + 1)], low = fit(b, 32), high = fit(a, 32), foot = BAR.y - low * cap;
  return { d: line('plain', b, low, 20, BAR.y + 3, { anchor: 0 }) + line('plain', a, high, 20, foot + 1, { anchor: 0 }), tall: (low + high) * cap };
}

/** Every medal in one picture, shaped for a story: a hanger with your name in steel, the medals on it, and your races printed below. */
export function MedalWall({ ref, name, face, medals, times, code, paint = 'white', width, example }: {
  ref?: Ref<ComponentRef<typeof View>>; name: string; /** Their picture, on the wall next to the name */ face?: string; medals: Hung[]; times: boolean; code: string; paint?: Paint; width: number;
  /** Made-up medals: says so where the number of races goes */
  example?: boolean;
}) {
  const id = `w${useId().replace(/\W/g, '')}`, k = width / WALL.w, u = (n: number) => n * k;
  const { wall, steel, soft, dark } = PAINTS[paint], count = medals.length;
  const sums = useMemo(() => totals(medals, times), [medals, times]);
  const lines = count > LISTED
    ? sums.map((t) => ({ key: t.type, left: `${t.n} ${t.kind}`, right: t.best ? `Best ${clock(t.best)}` : '' }))
    : medals.map((m) => ({ key: m.id, left: m.name, right: (times && clock(m.secs)) || m.date.slice(0, 4) }));
  const { bars, spots, list } = useMemo(() => hang(count, lines.length), [count, lines.length]);
  const letters = useMemo(() => sign(name, face ? 250 : 320), [name, face]);
  const hung = useMemo(() => {
    // Within a bar the oldest hangs on the left. The newest bar is on top.
    const rows = bars.map((y) => spots.filter((s) => s.y === y)), order: Hung[] = [];
    for (let i = 0, r = 0; r < rows.length; i += rows[r++].length) order.push(...medals.slice(i, i + rows[r].length).reverse());
    return spots.map((spot, i) => {
      const m = order[i], look = lookOf(m), s = spot.size / 100, long = spot.long / s, art = medal(m.type, m.rank, look, m.date, spot.size < 34);
      // Nobody can see a thin line on a medal this small, and hundreds of them would take the phone a while.
      if (spot.size < 30) art.scene = art.scene.filter((p) => !p.w);
      return { m, spot, s, long, art, cloth: ribbon(look, m.date, long, [spot.seen[0] / s, spot.seen[1] / s]) };
    // Lower bars first, and longer ribbons before the shorter ones that hang in front of them
    }).sort((a, b) => b.spot.y - a.spot.y || b.spot.long - a.spot.long);
  }, [medals, spots, bars]);
  const strip = example ? 'An example' : `${count} ${count === 1 ? 'race' : 'races'}`;
  const half = Math.ceil(lines.length / list.columns), print = list.columns === 1 ? 16 : count > LISTED ? 12.5 : 11.5;
  /** A long name is printed a little smaller, so all of it can be read. */
  const small = (left: string, right: string) => {
    const room = (list.columns === 1 ? 320 : 152) - 8 - measure('plain', spell('plain', right), print, 0.2);
    return Math.max(8, Math.min(print, (print * room) / Math.max(1, measure('plain', spell('plain', left), print, 0.2))));
  };
  const bar = bars.map((y) => box(-4, y - BAR.thick, WALL.w + 8, BAR.thick)).join('');
  const best = medals.reduce((a, b) => (b.rank > a.rank ? b : a));
  return (
    <View
      ref={ref} collapsable={false} accessible accessibilityRole="image"
      accessibilityLabel={`${example ? 'An example of a medal wall' : `Medal wall of ${name}`}: ${count} ${count === 1 ? 'race' : 'races'} finished. ${sums.map((t) => `${t.n} ${t.kind}${t.best ? `, best time ${clock(t.best)}` : ''}`).join('. ')}. Best medal: ${RANKS[best.rank]}.`}
      style={{ width, height: u(WALL.h), backgroundColor: wall, overflow: 'hidden' }}>
      <Svg width={width} height={u(WALL.h)} viewBox={`0 0 ${WALL.w} ${WALL.h}`} style={StyleSheet.absoluteFill}>
        <Defs>{KINDS.map((type) => <ClipPath key={type} id={id + type}><Path d={SHAPES[type].field} /></ClipPath>)}</Defs>
        <G transform="translate(3 5)" opacity={dark ? 0.28 : 0.16}><Path d={(letters?.d ?? '') + bar} fill={SHADE} /></G>
        <Path d={(letters?.d ?? '') + bar} fill={steel} />
        {/* The screws that hold it up */}
        <Path d={bars.map((y) => o(9, y - BAR.thick / 2, 1.7) + o(WALL.w - 9, y - BAR.thick / 2, 1.7)).join('')} fill={dark ? '#000000' : '#ffffff'} opacity={0.25} />
        {hung.map(({ m, spot, s, long, art, cloth }) => {
          const far = 3 / s;
          return (
            <G key={m.id} transform={`translate(${spot.x} ${spot.y - 4}) rotate(${spot.tilt}) scale(${s})`}>
              <G transform={`translate(${far} ${far * 1.45})`} opacity={dark ? 0.26 : 0.17}>
                <Path d={`${box(-RIBBON / 2, 0, RIBBON, long)}M-19 ${long}h38v12h-38z`} fill={SHADE} />
                <G transform={`translate(-50 ${long + 7})`}><Path d={SHAPES[m.type].outline} fill={SHADE} /></G>
              </G>
              <Paints list={cloth} />
              <Rect x={-RIBBON / 2} width={RIBBON} height={5} fill={SHADE} opacity={0.2} />
              <G transform={`translate(-50 ${long + 7})`}><Struck art={art} clip={id + m.type} /></G>
            </G>
          );
        })}
      </Svg>

      {!letters && <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', left: u(20), width: u(face ? 250 : 320), bottom: u(WALL.h - BAR.y + BAR.thick - 6), fontFamily: CONDENSED, fontSize: u(58), color: steel }}>{name}</Text>}

      {!!face && (
        <>
          <View style={[w.print, { left: u(PRINT.x), top: u(PRINT.y), width: u(PRINT.w), height: u(PRINT.h), padding: u(4), boxShadow: `${u(2)}px ${u(4)}px 0 rgba(11,14,26,${dark ? 0.28 : 0.16})` }]}>
            <Image source={{ uri: face }} style={{ width: u(PRINT.w - 8), height: u(PRINT.w - 8) }} />
          </View>
          <Svg width={u(18)} height={u(18)} viewBox="0 0 18 18" style={{ position: 'absolute', left: u(PRINT.x + PRINT.w / 2 - 6), top: u(PRINT.y - 6) }}>
            <Path d={o(9, 10.5, 6)} fill={SHADE} opacity={0.3} /><Path d={o(7.5, 7.5, 6)} fill="#d0362b" /><Path d={o(5.8, 5.8, 1.8)} fill="#ffffff" opacity={0.4} />
          </Svg>
        </>
      )}

      <View style={{ position: 'absolute', left: u(20), right: u(20), top: u(list.y), flexDirection: 'row', gap: u(16) }}>
        {Array.from({ length: list.columns }, (_, c) => (
          <View key={c} style={{ flex: 1 }}>
            {lines.slice(c * half, (c + 1) * half).map((x) => (
              <View key={x.key} style={{ height: u(list.tall), flexDirection: 'row', alignItems: 'center', gap: u(6) }}>
                <Text allowFontScaling={false} numberOfLines={1} style={[w.word, { flex: 1, fontSize: u(small(x.left, x.right)), lineHeight: u(list.tall), color: steel }]}>{x.left}</Text>
                <Text allowFontScaling={false} style={[w.word, { fontSize: u(print), lineHeight: u(list.tall), color: soft }]}>{x.right}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={{ position: 'absolute', left: u(20), right: u(20), bottom: u(12), flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text allowFontScaling={false} style={[w.word, { fontSize: u(12.5), lineHeight: u(16), color: steel }]}>Race Crew</Text>
        {!!code && <Text allowFontScaling={false} style={[w.word, { fontSize: u(12.5), lineHeight: u(16), color: steel }]}>Friend code {code}</Text>}
        <Text allowFontScaling={false} style={[w.word, { fontSize: u(12.5), lineHeight: u(16), color: soft }]}>{strip}</Text>
      </View>
    </View>
  );
}

const w = StyleSheet.create({
  word: { fontFamily: CONDENSED, textTransform: 'uppercase', letterSpacing: 0.2 },
  print: { position: 'absolute', backgroundColor: '#ffffff', transform: [{ rotate: '4deg' }] },
});
