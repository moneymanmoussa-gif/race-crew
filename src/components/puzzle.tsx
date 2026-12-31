import { router } from 'expo-router';
import { useEffect, useMemo, useRef, type ComponentRef, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { capital, line, sizeFor, spell } from '@/lib/art/lettering';
import { medal, METAL, ribbon, SHAPES } from '@/lib/art/medal';
import { lookOf } from '@/lib/art/places';
import { dateRange } from '@/lib/dates';
import { cutIn, pieces, puzzleLabel, puzzleMessage, puzzleOf, puzzleWords, type Piece, type Puzzle } from '@/lib/puzzle';
import { useStore } from '@/lib/store';
import type { Race, Rank } from '@/lib/types';
import { LOOP, WALL } from '@/lib/wall';
import { Foot, PAINTS, SINGLE, type Paint } from './medal-wall';
import { Paints, useClip } from './race-medal';
import { CONDENSED, Icon, s, T, tap, useColors } from './ui';

export const openPuzzle = (race: string) => router.push({ pathname: '/puzzle', params: { race } });

const SHADE = '#0b0e1a';
/** What fits around a medal with its pieces pulled apart: where it starts, and how wide and tall it is */
const BOARD = { x: -17, y: -18, size: 134 };

type Look = { race: Race; bare: boolean };
const lookFor = (race: Race) => lookOf({ type: race.type, name: race.name, date: race.start, city: race.city });

/** The outlines every piece of this medal is cut to */
const Cuts = ({ race, clip, list }: { race: Race; clip: string; list: Piece[] }) => (
  <Defs>
    <ClipPath id={`${clip}field`}><Path d={SHAPES[race.type].field} /></ClipPath>
    <ClipPath id={`${clip}rim`}><Path d={SHAPES[race.type].outline} /></ClipPath>
    {list.map((p, i) => <ClipPath key={i} id={clip + i}><Path d={p.d} /></ClipPath>)}
  </Defs>
);

/** One piece, sawn out of the whole medal. `rank` is its metal, and 0 is steel. */
function Sawn({ race, bare, piece, clip, i, rank, faint, loop, shadow = 0.17 }: Look & { piece: Piece; clip: string; i: number; rank: Rank; /** Never finished */ faint?: boolean; /** The one the ribbon goes through */ loop?: boolean; shadow?: number }) {
  const art = useMemo(() => medal(race.type, rank, lookFor(race), race.start, bare), [race, rank, bare]);
  const [dx, dy, k] = art.at, { outline } = SHAPES[race.type], cut = `url(#${clip}${i})`, metal = METAL[rank];
  return (
    <>
      <G transform="translate(3 4.6)" opacity={shadow}><G clipPath={cut}><Path d={outline} fill={SHADE} /></G></G>
      <G transform="translate(1.3 2.4)"><G clipPath={cut}><Path d={outline} fill={metal.dark} /></G></G>
      {loop && <Paints list={art.back.slice(0, 2)} />}
      <G clipPath={cut}>
        <Paints list={art.back.slice(2)} />
        <G clipPath={`url(#${clip}field)`} opacity={faint ? 0.3 : 1}>
          <Path d="M-10-10h120v120H-10z" fill={art.sky} />
          <G transform={`translate(${dx} ${dy}) scale(${k})`}><Paints list={art.scene} /></G>
          <Paints list={[art.ground]} />
        </G>
        <G opacity={faint ? 0.45 : 1}><Paints list={art.front} /></G>
        <G clipPath={`url(#${clip}rim)`}><Path d={piece.edges} fill="none" stroke={metal.dark} strokeWidth={bare ? 2.2 : 1.5} /></G>
      </G>
    </>
  );
}

/** The place of a piece nobody holds yet */
function Hole({ race, piece, clip, i, ink }: { race: Race; piece: Piece; clip: string; i: number; ink: string }) {
  const { outline } = SHAPES[race.type], [x, y] = piece.at, line = { fill: 'none', stroke: ink, strokeWidth: 1.5, strokeDasharray: '3 2.6' };
  return (
    <>
      <G clipPath={`url(#${clip}${i})`}><Path d={outline} fill={ink} opacity={0.1} /><Path d={outline} {...line} strokeWidth={2.6} /></G>
      <G clipPath={`url(#${clip}rim)`}><Path d={piece.edges} {...line} /></G>
      <Path d={`M${x - 5} ${y}h10M${x} ${y - 5}v10`} stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
    </>
  );
}

const metalOf = (p: Puzzle, i: number): Rank => (p.holders[i]?.done ? p.holders[i].rank : 0);
/** From the bottom up: the hole, the loose pieces, then the ones that are in place */
const order = (p: Puzzle) => {
  const level = (i: number) => (!p.holders[i] ? 0 : p.holders[i].done ? 2 : 1);
  return Array.from({ length: cutIn(p) }, (_, i) => i).sort((a, b) => level(a) - level(b));
};

/** The medal in its pieces, on the table. The ones of people who finished lie in place, and the rest are pulled apart. `together` pushes them all in. */
export function PuzzleMedal({ puzzle, width, together, still }: { puzzle: Puzzle; width: number; together?: boolean; /** Small and without movement, for a card */ still?: boolean }) {
  const clip = useClip(), c = useColors(), n = cutIn(puzzle), { race } = puzzle, bare = width < 170, k = width / BOARD.size;
  const list = useMemo(() => pieces(race.type, n), [race.type, n]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={puzzleLabel(puzzle)} style={{ width, height: width }}>
      {order(puzzle).map((i) => (
        <Slide key={`${n} ${i}`} piece={list[i]} k={k} after={i * 70} still={still} rest={puzzle.holders[i]?.done || (together && !!puzzle.holders[i]) ? 0 : 1}>
          <Svg width={width} height={width} viewBox={`${BOARD.x} ${BOARD.y} ${BOARD.size} ${BOARD.size}`}>
            <Cuts race={race} clip={`${clip}${i}x`} list={list} />
            {puzzle.holders[i]
              ? <Sawn race={race} bare={bare} piece={list[i]} clip={`${clip}${i}x`} i={i} loop={!i} rank={together ? puzzle.holders[i].rank : metalOf(puzzle, i)} faint={puzzle.past && !puzzle.holders[i].done && !together} />
              : <Hole race={race} piece={list[i]} clip={`${clip}${i}x`} i={i} ink={c.dim} />}
          </Svg>
        </Slide>
      ))}
    </View>
  );
}

/** Slides a piece to where it rests: 0 is in place and 1 is loose. It starts far out, unless the phone asks for less motion. */
function Slide({ piece, k, rest, after, still, children }: { piece: Piece; k: number; rest: number; after: number; still?: boolean; children: ReactNode }) {
  const at = useRef(new Animated.Value(still ? rest : rest + 3.4)).current, first = useRef(true);
  useEffect(() => {
    if (still) { at.setValue(rest); return; }
    let here = true;
    const wait = first.current ? 160 + after : 0;
    first.current = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((calm) => {
      if (!here) return;
      if (calm) at.setValue(rest);
      else Animated.sequence([Animated.delay(wait), Animated.spring(at, { toValue: rest, friction: 7, tension: 46, useNativeDriver: false })]).start();
    });
    return () => { here = false; at.stopAnimation(); };
  }, [at, rest, after, still]);
  const move = (to: number) => at.interpolate({ inputRange: [0, 1], outputRange: [0, to * k] });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, {
        transformOrigin: [(piece.at[0] - BOARD.x) * k, (piece.at[1] - BOARD.y) * k, 0],
        transform: [{ translateX: move(piece.dx) }, { translateY: move(piece.dy) }, { rotate: at.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.turn}deg`] }) }],
      }]}>
      {children}
    </Animated.View>
  );
}

/** Just one piece, for next to a name. Nobody holds the last one yet when `i` is past the end. */
export function PieceIcon({ puzzle, i, size = 52 }: { puzzle: Puzzle; i: number; size?: number }) {
  const clip = useClip(), c = useColors(), n = cutIn(puzzle), piece = useMemo(() => pieces(puzzle.race.type, n)[i], [puzzle.race.type, n, i]), holder = puzzle.holders[i];
  const wide = [0, 124, 112, 92, 82, 72, 68][n] ?? 58, [x, y] = piece.at;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox={`${x - wide / 2} ${y - wide / 2} ${wide} ${wide}`}>
        <Cuts race={puzzle.race} clip={clip} list={[piece]} />
        {holder ? <Sawn race={puzzle.race} bare piece={piece} clip={clip} i={0} rank={metalOf(puzzle, i)} faint={puzzle.past && !holder.done} /> : <Hole race={puzzle.race} piece={piece} clip={clip} i={0} ink={c.dim} />}
      </Svg>
    </View>
  );
}

/** The way to the puzzle from a race: a small one, and how many pieces it has. Nothing while I am not on the race. */
export function PuzzleCard({ race, title, text }: { race: Race; title?: string; text?: string }) {
  const { state } = useStore();
  const c = useColors(), puzzle = puzzleOf(state, race);
  if (!puzzle) return null;
  const words = puzzleWords(puzzle);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title ?? words.title}. ${text ?? words.text}`} onPress={() => { tap(); openPuzzle(race.id); }}
      style={({ pressed }) => [s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }, pressed && { opacity: 0.7 }]}>
      <PuzzleMedal puzzle={puzzle} width={118} still />
      <View style={s.flex}>
        <T kind="sub">{title ?? words.title}</T>
        <T kind="small">{text ?? words.text}</T>
      </View>
      <Icon ios="chevron.right" web="chevron_right" size={18} color={c.dim} />
    </Pressable>
  );
}

/** The medal on a painted wall, with a hole in it for whoever is missing. A picture, so dark mode and text size change nothing. */
export function PuzzlePicture({ ref, puzzle, name, code, paint, width }: { ref?: Ref<ComponentRef<typeof View>>; puzzle: Puzzle; name: string; code: string; paint: Paint; width: number }) {
  const clip = useClip(), k = width / WALL.w, u = (x: number) => x * k, { wall, steel, soft, dark } = PAINTS[paint], { race } = puzzle, n = cutIn(puzzle), { big } = puzzleMessage(puzzle);
  const { list, cloth, letters } = useMemo(() => {
    const text = spell('plain', big), size = sizeFor('plain', text, 312, 50, 1);
    return { list: pieces(race.type, n), cloth: ribbon(lookFor(race), race.start, 42, [2, 34]), letters: line('plain', text, size, WALL.w / 2, 334 + capital('plain', size), { gap: 1 }) };
  }, [race, n, big]);
  const size = 2.12;
  return (
    <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={`${big}. ${puzzleLabel(puzzle)}`} style={{ width, height: u(SINGLE), backgroundColor: wall, overflow: 'hidden' }}>
      <Svg width={width} height={u(SINGLE)} viewBox={`0 0 ${WALL.w} ${SINGLE}`} style={StyleSheet.absoluteFill}>
        <Cuts race={race} clip={clip} list={list} />
        <G transform={`translate(${WALL.w / 2} -4) rotate(-1.4) scale(${size})`}>
          <G transform="translate(2 3)" opacity={dark ? 0.26 : 0.17}><Path d="M-14 0h28v42h-28z" fill={SHADE} /></G>
          <Paints list={cloth} />
          <G transform={`translate(-50 ${42 + LOOP * 100})`}>
            {order(puzzle).map((i) => (
              puzzle.holders[i] ? <Sawn key={i} race={race} bare={false} piece={list[i]} clip={clip} i={i} loop={!i} rank={puzzle.past ? metalOf(puzzle, i) : 1} faint={puzzle.past && !puzzle.holders[i].done} shadow={dark ? 0.26 : 0.17} />
                : <Hole key={i} race={race} piece={list[i]} clip={clip} i={i} ink={steel} />
            ))}
          </G>
        </G>
        <Path d={letters} fill={SHADE} opacity={dark ? 0.28 : 0.16} transform="translate(2.5 4)" /><Path d={letters} fill={steel} />
      </Svg>
      <View style={{ position: 'absolute', left: u(20), right: u(20), top: u(392), alignItems: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[p.word, { fontSize: u(17), lineHeight: u(20), color: steel }]}>{race.name}</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={[p.word, { fontSize: u(12.5), lineHeight: u(16), color: soft }]}>{dateRange(race)} · {race.city}</Text>
      </View>
      <Foot u={u} steel={steel} soft={soft} code={code} end={name} />
    </View>
  );
}
const p = StyleSheet.create({ word: { fontFamily: CONDENSED, textTransform: 'uppercase', letterSpacing: 0.2 } });
