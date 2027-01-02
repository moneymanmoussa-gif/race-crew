import { createContext, use, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, Animated, AppState, Platform, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FIXED, IconButton, tap } from './ui';

// Pages that fill the screen and turn by themselves: tap to go on, tap the left side to go back, hold to stop.

/** Everything on a page is placed on a sheet of 360 by 640, the shape of a story, and drawn as big as fits. */
export const SHEET = { w: 360, h: 640 };
const FOOT = 60, LONG = 6800;

/** True for people who asked their phone for less motion. Then everything is in place at once and pages wait for a tap. */
const Still = createContext(false);
export const useStill = () => use(Still);

export type StoryPage = { key: string; /** Its color, also above and below it */ back: string; /** Of the bars and buttons on it */ on: string; /** For VoiceOver */ label: string; body: (u: number) => ReactNode };

export function Story({ ref, pages, foot, onClose }: { ref?: Ref<ComponentRef<typeof View>>; pages: StoryPage[]; /** What goes under a page: ways to share it */ foot: (at: number, go: (to: number) => void) => ReactNode; onClose: () => void }) {
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets();
  const [still, setStill] = useState<boolean | null>(null), [at, setAt] = useState(0), [held, setHeld] = useState(false), run = useRef(new Animated.Value(0)).current;
  const now = useRef(0), page = pages[Math.min(at, pages.length - 1)], last = at === pages.length - 1;
  const room = height - inset.top - Math.max(inset.bottom, 8) - FOOT, u = Math.min(width / SHEET.w, room / SHEET.h);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(setStill); }, []);
  // VoiceOver needs all the time it wants. The browser preview always says yes here, so it is not asked.
  const [read, setRead] = useState(false);
  useEffect(() => { if (Platform.OS !== 'web') AccessibilityInfo.isScreenReaderEnabled().catch(() => false).then(setRead); }, []);
  // Nothing turns while someone is in another app.
  const [away, setAway] = useState(false);
  useEffect(() => { const sub = AppState.addEventListener('change', (x) => setAway(x !== 'active')); return () => sub.remove(); }, []);

  const go = (to: number) => { if (to < 0 || to >= pages.length) return; now.current = 0; run.setValue(0); setAt(to); };
  useEffect(() => {
    if (still === null) return;
    if (still || read || last) { run.setValue(1); return; }
    if (held || away) return;
    const move = Animated.timing(run, { toValue: 1, duration: LONG * (1 - now.current), easing: (x) => x, useNativeDriver: false }), id = run.addListener(({ value }) => { now.current = value; });
    move.start(({ finished }) => { if (finished) { now.current = 0; run.setValue(0); setAt((x) => Math.min(x + 1, pages.length - 1)); } });
    return () => { move.stop(); run.removeListener(id); };
  }, [at, held, away, still, read, last, run, pages.length]);
  if (still === null) return <View style={{ flex: 1, backgroundColor: page.back }} />;

  return (
    <Still value={still}>
      <View style={{ flex: 1, backgroundColor: page.back }}>
        <View style={{ height: inset.top }} />
        <View ref={ref} collapsable={false} style={{ width: SHEET.w * u, height: SHEET.h * u, alignSelf: 'center', overflow: 'hidden', backgroundColor: page.back }}>
          <View key={page.key} accessible accessibilityRole="image" accessibilityLabel={page.label} style={StyleSheet.absoluteFill}>{page.body(u)}</View>
        </View>
        {/* The sides of the page, over everything on it */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: inset.top + 58, height: SHEET.h * u - 58, flexDirection: 'row' }}>
          {([['Back', -1, 0.3], ['Next', 1, 0.7]] as const).map(([label, by, wide]) => (
            <Pressable
              key={label} accessibilityRole="button" accessibilityLabel={label} disabled={by < 0 ? !at : last} style={{ flex: wide }} delayLongPress={260}
              onPressIn={() => setHeld(true)} onPressOut={() => setHeld(false)} onLongPress={() => {}} onPress={() => { tap(); go(at + by); }}
            />
          ))}
        </View>
        <View style={{ position: 'absolute', left: 10, right: 10, top: inset.top + 8, gap: 8 }}>
          <View accessible accessibilityLabel={`Page ${at + 1} of ${pages.length}`} style={{ flexDirection: 'row', gap: 4 }}>
            {pages.map((x, i) => (
              <View key={x.key} style={{ flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' }}>
                <View style={[StyleSheet.absoluteFill, { backgroundColor: page.on, opacity: 0.32 }]} />
                {i <= at && <Animated.View style={{ height: 3, borderRadius: 2, backgroundColor: page.on, width: i < at ? '100%' : run.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />}
              </View>
            ))}
          </View>
          <View style={{ alignSelf: 'flex-end' }}><IconButton ios="xmark" web="close" label="Close" onPress={onClose} /></View>
        </View>
        <View style={{ flex: 1, minHeight: FOOT, justifyContent: 'center', paddingHorizontal: 16, paddingBottom: Math.max(inset.bottom, 8) }}>{foot(at, go)}</View>
      </View>
    </Still>
  );
}

/** A value that goes from 0 to 1 once, a moment after the page opens */
export function useEnter(after = 0, ms?: number) {
  const still = useStill(), v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    const run = Animated.sequence([Animated.delay(after), ms ? Animated.timing(v, { toValue: 1, duration: ms, useNativeDriver: false }) : Animated.spring(v, { toValue: 1, friction: 7.5, tension: 58, useNativeDriver: false })]);
    run.start();
    return () => run.stop();
  }, [still, after, ms, v]);
  return v;
}

/** Comes in from below, or from above with a minus */
export function Rise({ after, by = 26, style, children }: { after?: number; by?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useEnter(after);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.45], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [by, 0] }) }] }]}>{children}</Animated.View>;
}

/** Counts up to a number, fast first and then slower */
export function Count({ to, after = 250, ms = 1500, children }: { to: number; after?: number; ms?: number; children: (n: string) => ReactNode }) {
  const still = useStill(), [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (still) { setN(to); return; }
    const v = new Animated.Value(0), id = v.addListener(({ value }) => setN(Math.round(to * (1 - (1 - value) ** 3)))), run = Animated.sequence([Animated.delay(after), Animated.timing(v, { toValue: 1, duration: ms, easing: (x) => x, useNativeDriver: false })]);
    run.start(({ finished }) => { if (finished) setN(to); });
    return () => { run.stop(); v.removeListener(id); };
  }, [to, after, ms, still]);
  return children(n.toLocaleString('en-US'));
}
