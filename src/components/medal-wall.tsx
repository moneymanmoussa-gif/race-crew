import { useMemo, type ComponentRef, type Ref } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Path } from 'react-native-svg';

import { o } from '@/lib/art/ink';
import { capital, line, measure, sizeFor, spell } from '@/lib/art/lettering';
import { clock, RANKS } from '@/lib/medals';
import { BAR, hang, LISTED, totals, WALL, type Hung } from '@/lib/wall';
import { Cuts, Hanging, Steel, useClip } from './race-medal';
import { CONDENSED, tap, useColors } from './ui';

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

const SHADE = '#0b0e1a';
/** The print of someone's picture, held on by a magnet */
const PRINT = { x: 283, y: 40, w: 58, h: 69 };

/** The name as steel letters that stand on the bar. A long one takes two lines. Null when these letters cannot spell it. */
function sign(name: string, room: number) {
  const plain = name.trim().toUpperCase(), words = spell('plain', plain);
  if ([...words].length !== [...plain.replace(/\s+/g, ' ')].length || !words) return null;
  const fit = (t: string, tall: number) => sizeFor('plain', t, room, tall), cut = words.indexOf(' ', Math.floor(words.length / 3)), one = fit(words, 66);
  if (capital('plain', one) >= 30 || cut < 0) return line('plain', words, one, 20, BAR.y + 3, { anchor: 0 });
  const [a, b] = [words.slice(0, cut), words.slice(cut + 1)], low = fit(b, 32);
  return line('plain', b, low, 20, BAR.y + 3, { anchor: 0 }) + line('plain', a, fit(a, 32), 20, BAR.y - capital('plain', low) + 1, { anchor: 0 });
}

/** Every medal in one picture, shaped for a story: a hanger with your name in steel, the medals on it, and your races printed below. */
export function MedalWall({ ref, name, face, medals, times, code, paint = 'white', plain, width, example }: {
  ref?: Ref<ComponentRef<typeof View>>; name: string; /** Their picture, on the wall next to the name */ face?: string; medals: Hung[]; times: boolean; code: string; paint?: Paint; /** Leaves out photos of real medals */ plain?: boolean; width: number;
  /** Made-up medals: says so where the number of races goes */
  example?: boolean;
}) {
  const clip = useClip(), k = width / WALL.w, u = (n: number) => n * k;
  const { wall, steel, soft, dark } = PAINTS[paint], count = medals.length;
  const sums = useMemo(() => totals(medals, times), [medals, times]);
  const lines = count > LISTED
    ? sums.map((t) => ({ key: t.type, left: `${t.n} ${t.kind}`, right: t.best ? `Best ${clock(t.best)}` : '' }))
    : medals.map((m) => ({ key: m.id, left: m.name, right: (times && clock(m.secs)) || m.date.slice(0, 4) }));
  const { bars, spots, list } = useMemo(() => hang(count, lines.length), [count, lines.length]);
  const letters = useMemo(() => sign(name, face ? 250 : 320), [name, face]);
  const hung = useMemo(() => {
    // The newest bar is on top, and on each bar the oldest hangs on the left.
    const order = bars.flatMap((y) => { const at = spots.findIndex((s) => s.y === y), many = spots.filter((s) => s.y === y).length; return medals.slice(at, at + many).reverse(); });
    return spots.map((spot, i) => ({ spot, medal: order[i] }));
  }, [medals, spots, bars]);
  const strip = example ? 'An example' : `${count} ${count === 1 ? 'race' : 'races'}`;
  const half = Math.ceil(lines.length / list.columns), print = list.columns === 1 ? 16 : count > LISTED ? 12.5 : 11.5;
  /** A long name is printed a little smaller, so all of it can be read. */
  const small = (left: string, right: string) => {
    const room = (list.columns === 1 ? 320 : 152) - 8 - measure('plain', spell('plain', right), print, 0.2);
    return Math.max(8, Math.min(print, (print * room) / Math.max(1, measure('plain', spell('plain', left), print, 0.2))));
  };
  const best = medals.reduce((a, b) => (b.rank > a.rank ? b : a));
  return (
    <View
      ref={ref} collapsable={false} accessible accessibilityRole="image"
      accessibilityLabel={`${example ? 'An example of a medal wall' : `Medal wall of ${name}`}: ${count} ${count === 1 ? 'race' : 'races'} finished. ${sums.map((t) => `${t.n} ${t.kind}${t.best ? `, best time ${clock(t.best)}` : ''}`).join('. ')}. Best medal: ${RANKS[best.rank]}.`}
      style={{ width, height: u(WALL.h), backgroundColor: wall, overflow: 'hidden' }}>
      <Svg width={width} height={u(WALL.h)} viewBox={`0 0 ${WALL.w} ${WALL.h}`} style={StyleSheet.absoluteFill}>
        <Defs><Cuts clip={clip} /></Defs>
        <Steel letters={letters ?? ''} bars={bars} thick={BAR.thick} color={steel} dark={dark} />
        <Hanging list={hung} clip={clip} dark={dark} plain={plain} />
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
      <Foot u={u} steel={steel} soft={soft} code={code} end={strip} />
    </View>
  );
}

/** One medal in one picture, with its time in steel. `big` is the time, or a word when there is none to show. */
export function MedalPicture({ ref, medal, big, lines, name, code, paint, plain, width }: {
  ref?: Ref<ComponentRef<typeof View>>; medal: Hung; big: string; lines: string[]; name: string; code: string; paint: Paint; plain?: boolean; width: number;
}) {
  const clip = useClip(), k = width / WALL.w, u = (n: number) => n * k, { wall, steel, soft, dark } = PAINTS[paint];
  const list = useMemo(() => [{ medal, spot: { x: WALL.w / 2, y: 0, long: 76, size: 206, tilt: -1.4, seen: [4, 62] as [number, number] } }], [medal]);
  const letters = useMemo(() => { const text = spell('plain', big); return line('plain', text, sizeFor('plain', text, 300, 54, 1), WALL.w / 2, 372, { gap: 1 }); }, [big]);
  return (
    <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={[`${RANKS[medal.rank]} medal`, medal.name, big, ...lines].join(', ')} style={{ width, height: u(SINGLE), backgroundColor: wall, overflow: 'hidden' }}>
      <Svg width={width} height={u(SINGLE)} viewBox={`0 0 ${WALL.w} ${SINGLE}`} style={StyleSheet.absoluteFill}>
        <Defs><Cuts clip={clip} /></Defs>
        <Hanging list={list} clip={clip} dark={dark} plain={plain} />
        <Path d={letters} fill={SHADE} opacity={dark ? 0.28 : 0.16} transform="translate(2.5 4)" /><Path d={letters} fill={steel} />
      </Svg>
      <View style={{ position: 'absolute', left: u(20), right: u(20), top: u(382), alignItems: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[w.word, { fontSize: u(19), lineHeight: u(23), color: steel }]}>{medal.name}</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={[w.word, { fontSize: u(13), lineHeight: u(17), color: soft }]}>{lines.join(' · ')}</Text>
      </View>
      <Foot u={u} steel={steel} soft={soft} code={code} end={name} />
    </View>
  );
}
const SINGLE = 460;

/** The last line of a picture */
function Foot({ u, steel, soft, code, end }: { u: (n: number) => number; steel: string; soft: string; code: string; end: string }) {
  const size = { fontSize: u(12.5), lineHeight: u(16) };
  return (
    <View style={{ position: 'absolute', left: u(20), right: u(20), bottom: u(12), flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text allowFontScaling={false} style={[w.word, size, { color: steel }]}>Race Crew</Text>
      {!!code && <Text allowFontScaling={false} style={[w.word, size, { color: steel }]}>Friend code {code}</Text>}
      <Text allowFontScaling={false} style={[w.word, size, { color: soft }]}>{end}</Text>
    </View>
  );
}

const COATS = Object.keys(PAINTS) as Paint[];
/** Pick what the wall is painted */
export function WallColors({ value, onChange }: { value: Paint; onChange: (paint: Paint) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Wall color" style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
      {COATS.map((k) => (
        <Pressable
          key={k} accessibilityRole="radio" accessibilityLabel={PAINTS[k].name} accessibilityState={{ checked: k === value }} aria-checked={k === value} hitSlop={4} onPress={() => { tap(); onChange(k); }}
          style={{ width: 44, height: 44, borderRadius: 22, padding: 3, borderWidth: 2.5, borderColor: k === value ? c.ink : 'transparent' }}>
          <View style={{ flex: 1, borderRadius: 18, borderWidth: 1, borderColor: c.edge, backgroundColor: PAINTS[k].wall }} />
        </Pressable>
      ))}
    </View>
  );
}

const w = StyleSheet.create({
  word: { fontFamily: CONDENSED, textTransform: 'uppercase', letterSpacing: 0.2 },
  print: { position: 'absolute', backgroundColor: '#ffffff', transform: [{ rotate: '4deg' }] },
});
