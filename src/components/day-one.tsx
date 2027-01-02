import { useVideoPlayer, VideoView } from 'expo-video';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { box, many, o, poly } from '@/lib/art/ink';
import { capital, line, sizeFor, spell } from '@/lib/art/lettering';
import { useClips } from '@/lib/clips';
import { format } from '@/lib/dates';
import { lockOf, opensOn, type Clip } from '@/lib/day-one';
import { filmAt } from '@/lib/clip-files';
import { useStore } from '@/lib/store';
import type { Race } from '@/lib/types';
import { useClip } from './race-medal';
import { FIXED, Icon, Mark, Row, s, T, tap, useColors } from './ui';

export const openDayOne = (race: string) => router.push({ pathname: '/day-one', params: { race } });

const TAPE = { w: 320, h: 206 }, CASE = '#232b45', DARK = '#10152a', CREAM = '#f4ead5', SEAL = '#f0bf3c';
/** The wheel inside a tape: a ring with six teeth */
const wheel = (x: number) => o(x, 150, 17) + many(6, (i) => { const a = (i * Math.PI) / 3, c = Math.cos(a), t = Math.sin(a); return poly(x + c * 6 - t * 2.4, 150 + t * 6 + c * 2.4, x + c * 12 - t * 2.4, 150 + t * 12 + c * 2.4, x + c * 12 + t * 2.4, 150 + t * 12 - c * 2.4, x + c * 6 + t * 2.4, 150 + t * 6 - c * 2.4); });

const TORN = { [-1]: 'M0 0H190l-7 7 9 8-10 7 8 8-9 6 6 6H0z', 1: 'M190 0H368V42H187l-6-6 9-6-8-8 10-7-9-8z' };

/** A video tape with the race on its label. Shut, it has a band around it that says when it opens. `tear` pulls the band off. */
export function Tape({ race, by, at, width, sealed, tear, onTorn }: { race: Race; by: string; /** When it was filmed. Empty for a blank one. */ at?: string; width: number; sealed?: boolean; tear?: boolean; onTorn?: () => void }) {
  const clip = useClip(), k = width / TAPE.w, off = useRef(new Animated.Value(0)).current, torn = useRef(onTorn);
  torn.current = onTorn;
  const ink = useMemo(() => {
    const name = spell('plain', race.name), size = sizeFor('plain', name, 236, 25, 0.4), foot = spell('plain', at ? `${by} - ${format(new Date(at), { month: 'short', day: 'numeric', year: 'numeric' })}` : 'Nothing on it yet'), small = sizeFor('plain', foot, 230, 12, 0.5);
    return { top: line('plain', 'DAY ONE', 13, 34, 35.5, { anchor: 0, gap: 2 }), name: line('plain', name, size, 34, 66 + capital('plain', size) / 2, { anchor: 0, gap: 0.4 }), foot: line('plain', foot, small, 34, 98, { anchor: 0, gap: 0.5 }) };
  }, [race.name, by, at]);
  const band = useMemo(() => { const text = spell('plain', `Do not open before ${opensOn(race)}`), size = sizeFor('plain', text, 262, 17, 1); return line('plain', text, size, 184, 21 + capital('plain', size) / 2, { gap: 1 }); }, [race]);
  useEffect(() => {
    if (!tear) return;
    let here = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!here) return;
      if (still) { off.setValue(1); torn.current?.(); } else Animated.timing(off, { toValue: 1, duration: 620, useNativeDriver: false }).start(() => torn.current?.());
    });
    return () => { here = false; };
  }, [tear, off]);
  const half = (side: -1 | 1) => (
    <Animated.View style={{ position: 'absolute', left: -24 * k, top: 84 * k, width: 368 * k, height: 42 * k, opacity: off.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }), transform: [{ rotate: '-7deg' }, { translateX: off.interpolate({ inputRange: [0, 1], outputRange: [0, side * width * 0.9] }) }, { rotate: off.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${side * 24}deg`] }) }] }}>
      <Svg width={368 * k} height={42 * k} viewBox="0 0 368 42">
        {/* Torn down the middle, so the two halves fit until it opens */}
        <Defs><ClipPath id={clip + side}><Path d={TORN[side]} /></ClipPath></Defs>
        <G clipPath={`url(#${clip}${side})`}>
          <Path d="M0 0H368V42H0z" fill={SEAL} />
          <Path d={many(5, (i) => (side < 0 ? poly(4 + i * 9, 0, 9 + i * 9, 0, -3 + i * 9, 42, -8 + i * 9, 42) : poly(328 + i * 9, 0, 333 + i * 9, 0, 321 + i * 9, 42, 316 + i * 9, 42)))} fill={FIXED.ink} opacity={0.9} />
          <Path d={band} fill={FIXED.ink} />
        </G>
      </Svg>
    </Animated.View>
  );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={at ? `A video tape for ${race.name}, filmed on ${format(new Date(at), { month: 'long', day: 'numeric' })}${sealed ? `. Do not open before ${opensOn(race)}` : ''}` : `An empty video tape for ${race.name}`} style={{ width, height: TAPE.h * k }}>
      <Svg width={width} height={TAPE.h * k} viewBox={`0 0 ${TAPE.w} ${TAPE.h}`}>
        <Rect y={8} width={TAPE.w} height={TAPE.h - 8} rx={11} fill={DARK} />
        <Rect width={TAPE.w} height={TAPE.h - 8} rx={11} fill={CASE} />
        {/* Ridges to hold it by */}
        <Path d={many(7, (i) => box(5, 128 + i * 8, 11, 3) + box(TAPE.w - 16, 128 + i * 8, 11, 3))} fill={DARK} />
        <Rect x={22} y={12} width={276} height={100} rx={4} fill={CREAM} />
        <Path d={box(22, 20, 276, 21)} fill="#d0362b" /><Path d={box(22, 41, 276, 4)} fill="#e2702a" /><Path d={box(22, 45, 276, 4)} fill="#f3c550" />
        <Path d={box(34, 82.5, 252, 1) + box(34, 102.5, 252, 1)} fill="#15203a" opacity={0.18} />
        <Path d={ink.top} fill={CREAM} /><Path d={ink.name} fill="#15203a" /><Path d={ink.foot} fill="#15203a" opacity={0.75} />
        <Rect x={78} y={125} width={164} height={50} rx={7} fill={DARK} />
        <Path d={box(118, 136, 84, 28)} fill="#3a2a22" />
        <Path d={wheel(112) + wheel(208)} fill={CREAM} fillRule="evenodd" />
        <Path d={o(11, 11, 2.6) + o(TAPE.w - 11, 11, 2.6) + o(11, TAPE.h - 19, 2.6) + o(TAPE.w - 11, TAPE.h - 19, 2.6)} fill="#59648a" />
      </Svg>
      {sealed && <>{half(1)}{half(-1)}</>}
    </View>
  );
}

/** Plays a film from this phone. Tap to stop and go on. `play` changes to start it from the beginning. */
export function Film({ uri, play, loop, onEnd, style, label }: { uri: string; play?: number; loop?: boolean; onEnd?: () => void; style?: StyleProp<ViewStyle>; label: string }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = !!loop; if (play) p.play(); });
  // Whether it really plays, because a phone can say no to sound nobody asked for
  const [on, setOn] = useState(false), end = useRef(onEnd), first = useRef(true);
  end.current = onEnd;
  useEffect(() => {
    const a = player.addListener('playToEnd', () => { if (!loop) { setOn(false); end.current?.(); } }), b = player.addListener('playingChange', (e) => setOn(e.isPlaying));
    return () => { a.remove(); b.remove(); };
  }, [player, loop]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (play) player.replay(); else player.pause();
  }, [play, player]);
  const press = () => { tap(); if (player.playing) player.pause(); else if (player.duration && player.currentTime >= player.duration - 0.05) player.replay(); else player.play(); };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}. ${on ? 'Playing' : 'Play'}`} onPress={press} style={[{ backgroundColor: '#0b1020', borderRadius: 18, overflow: 'hidden' }, style]}>
      <VideoView player={player} nativeControls={false} contentFit="cover" allowsPictureInPicture={false} playsInline style={{ position: 'absolute', width: '100%', height: '100%' }} />
      {!on && <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: 'rgba(11,16,32,0.72)', alignItems: 'center', justifyContent: 'center' }}><Icon ios="play.fill" web="play_arrow" size={30} color={FIXED.white} /></View></View>}
    </Pressable>
  );
}
/** Where a kept film is: nothing while looking, and null when it is gone */
export function useFilm(clip: Clip | undefined) {
  const [uri, setUri] = useState<string | null>();
  const file = clip?.file;
  useEffect(() => { let here = true; setUri(undefined); if (file) filmAt(file).then((u) => { if (here) setUri(u); }, () => { if (here) setUri(null); }); return () => { here = false; }; }, [file]);
  return uri;
}

/** On a race of mine: film it, how long it stays shut, or that it can be opened. Nothing once it is too late for one. */
export function DayOneRow({ race, first }: { race: Race; first?: boolean }) {
  const { state } = useStore(), { clips } = useClips();
  const lock = lockOf(race, state.mine[race.id]?.stage ?? 0, clips[race.id]);
  if (lock === 'late' || !state.mine[race.id]?.stage) return null;
  const [title, sub] = {
    empty: ['Film a message for the finish', 'Ten seconds now, locked until you’re done.'], locked: ['Your message from day one', `Locked until ${opensOn(race)}`], today: ['Your message from day one', 'It opens when you cross the line.'],
    ready: ['Your message from day one', 'It’s ready to open.'], open: ['Your message from day one', 'Watch it again'],
  }[lock];
  return <Row first={first} left={<Mark ios={lock === 'locked' ? 'lock.fill' : 'video.fill'} web={lock === 'locked' ? 'lock' : 'videocam'} />} title={title} sub={sub} onPress={() => openDayOne(race.id)} />;
}

/** On the page of a race: the tape once it can be opened, and until then one line */
export function DayOneHere({ race }: { race: Race }) {
  const { state } = useStore(), { clips } = useClips();
  return lockOf(race, state.mine[race.id]?.stage ?? 0, clips[race.id]) === 'ready' ? <DayOneCard race={race} /> : <DayOneRow race={race} />;
}

/** The same with the tape on it, for the day someone joins and the day they finish */
export function DayOneCard({ race }: { race: Race }) {
  const { state } = useStore(), { clips } = useClips();
  const c = useColors(), kept = clips[race.id], lock = lockOf(race, state.mine[race.id]?.stage ?? 0, kept);
  if (lock !== 'empty' && lock !== 'ready') return null;
  const [title, text] = lock === 'empty' ? ['Leave yourself a message', 'Film ten seconds today. It stays locked until you finish.'] : ['You’ve got a message', 'From you, on day one. It’s ready to open.'];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} onPress={() => { tap(); openDayOne(race.id); }} style={({ pressed }) => [s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed && { opacity: 0.7 }]}>
      <View style={{ transform: [{ rotate: '-4deg' }] }}><Tape race={race} by={state.name || 'You'} at={kept?.start?.at} width={116} /></View>
      <View style={s.flex}><T kind="sub">{title}</T><T kind="small">{text}</T></View>
      <Icon ios="chevron.right" web="chevron_right" size={18} color={c.dim} />
    </Pressable>
  );
}
