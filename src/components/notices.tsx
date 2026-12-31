import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LIVE } from '@/lib/backend';
import { demoNews, screenFor, words, type Said } from '@/lib/news';
import { friendsOf } from '@/lib/select';
import { useStore } from '@/lib/store';
import { Button, Icon, s, T, useColors } from './ui';

export const openNotifications = () => router.push('/notifications');

/** A notification the way an iPhone shows it */
export function Notice({ said, time = 'now' }: { said: Said; time?: string }) {
  const dark = useColorScheme() === 'dark', ink = dark ? '#ffffff' : '#0a0a0f';
  return (
    <View style={[n.box, { backgroundColor: dark ? '#26262c' : '#f4f4f8' }]}>
      <Image source={require('@/assets/images/icon.png')} style={n.icon} accessible={false} />
      <View style={s.flex}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text maxFontSizeMultiplier={1.4} numberOfLines={2} style={[n.text, { flex: 1, fontWeight: '600', color: ink }]}>{said.title}</Text>
          <Text maxFontSizeMultiplier={1.4} style={[n.text, { fontSize: 13, color: ink, opacity: 0.6 }]}>{time}</Text>
        </View>
        <Text maxFontSizeMultiplier={1.4} numberOfLines={3} style={[n.text, { color: ink }]}>{said.body}</Text>
      </View>
    </View>
  );
}
const n = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 22, paddingVertical: 12, paddingLeft: 12, paddingRight: 15 },
  icon: { width: 38, height: 38, borderRadius: 9 },
  text: { fontSize: 15, lineHeight: 20 },
});

/** Drops one in from the top. The demo has no server that sends them, and in the real app the iPhone does this itself. A tap opens it, and it goes by itself or with a flick up. */
export function Notices() {
  const { state } = useStore(), inset = useSafeAreaInsets();
  const was = useRef(state), away = useRef<ReturnType<typeof setTimeout>>(undefined), y = useRef(new Animated.Value(0)).current;
  const [said, setSaid] = useState<Said | null>(null);
  const hide = useRef((fast?: boolean) => { clearTimeout(away.current); Animated.timing(y, { toValue: 0, duration: fast ? 0 : 220, useNativeDriver: false }).start(() => setSaid(null)); }).current;
  const drag = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => g.dy < -6, onPanResponderRelease: () => hide() })).current;
  useEffect(() => {
    const before = was.current;
    was.current = state;
    if (LIVE) return;
    const next = demoNews(before, state).map(words).find(Boolean);
    if (!next) return;
    // Right after turning them on, it takes a moment, like the real thing.
    setTimeout(() => {
      setSaid(next);
      AccessibilityInfo.announceForAccessibility(`${next.title}. ${next.body}`);
      AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => (still ? y.setValue(1) : Animated.spring(y, { toValue: 1, friction: 9, useNativeDriver: false }).start()));
      clearTimeout(away.current);
      away.current = setTimeout(hide, 7000);
    }, before.push === 'on' ? 0 : 1400);
  }, [state, y, hide]);
  if (!said) return null;
  return (
    <Animated.View {...drag.panHandlers} style={{ position: 'absolute', top: inset.top + 8, left: 8, right: 8, maxWidth: 460, marginHorizontal: 'auto', transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-190, 0] }) }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Notification: ${said.title}. ${said.body}`} onPress={() => { hide(true); router.navigate(screenFor({ opens: said.opens })); }} style={{ borderRadius: 22, boxShadow: '0 8px 30px rgba(6,12,40,0.34)' }}>
        <Notice said={said} />
      </Pressable>
    </Animated.View>
  );
}

/** Asks once, as soon as there is someone to hear from: on the Friends tab, and right after calling a friend out. */
export function PushCard({ title = 'Hear it when it happens' }: { title?: string }) {
  const { state, setPush } = useStore();
  const c = useColors();
  if (state.push || !(friendsOf(state).length || state.asks.length || state.asked.length)) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ paddingTop: 2 }}><Icon ios="bell.badge.fill" web="notifications_active" size={26} color={c.red} /></View>
        <View style={s.flex}>
          <T kind="bold">{title}</T>
          <T kind="small">Get a notification when a friend calls you out, invites you or writes to you. Never ads.</T>
        </View>
      </View>
      <View style={s.pair}>
        <Button style={s.flex} title="Turn on" onPress={() => { setPush(true); }} />
        <Button style={s.flex} quiet title="Not now" onPress={() => { setPush(false); }} />
      </View>
    </View>
  );
}
