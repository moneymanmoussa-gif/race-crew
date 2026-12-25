import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import {
  Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CITY_NAMES } from '@/lib/cities';
import { ME } from '@/lib/select';
import type { Person } from '@/lib/types';

const light = {
  bg: '#ffffff', soft: '#edf1ff', ink: '#0b1333', dim: '#4b5578', rule: '#d5dcf3', blue: '#1f4fe0', red: '#d92b0b', line: '#0b1333',
};
const dark: typeof light = {
  bg: '#0d1440', soft: '#18225c', ink: '#f0f3ff', dim: '#b3bde6', rule: '#2b3878', blue: '#8ea8ff', red: '#ff6a4a', line: '#dfe6ff',
};
/** Colours that stay the same in light and dark: bibs, buttons and the blue header. */
export const FIXED = { ink: '#0b1333', white: '#ffffff', blue: '#1f4fe0', red: '#d92b0b', onBlue: '#dbe4ff' };
export const useColors = () => (useColorScheme() === 'dark' ? dark : light);

export const CONDENSED = 'BarlowCondensed_700Bold';
/** Height of the system tab bar that floats over the content */
export const TAB_BAR = Platform.select({ ios: 50, android: 80 }) ?? 62;

export const tap = () => {
  if (Platform.OS === 'ios') Haptics.selectionAsync();
};
export const success = () => {
  if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
};

type Kind = 'title' | 'heading' | 'sub' | 'huge' | 'body' | 'bold' | 'small';
export function T({ kind = 'body', color, style, ...rest }: TextProps & { kind?: Kind; color?: string }) {
  const c = useColors();
  return <Text {...rest} style={[type[kind], { color: color ?? (kind === 'small' ? c.dim : c.ink) }, style]} />;
}
const type = StyleSheet.create({
  title: { fontFamily: CONDENSED, fontSize: 34, lineHeight: 38 },
  heading: { fontFamily: CONDENSED, fontSize: 24, lineHeight: 28 },
  sub: { fontFamily: CONDENSED, fontSize: 19, lineHeight: 23 },
  huge: { fontFamily: CONDENSED, fontSize: 46, lineHeight: 48 },
  body: { fontSize: 16, lineHeight: 22 },
  bold: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 19 },
});

export function Icon({ ios, web, size = 20, color }: { ios: string; web: string; size?: number; color?: string }) {
  const c = useColors();
  const name = { ios, android: web, web } as SymbolViewProps['name'];
  return <SymbolView name={name} size={size} tintColor={color ?? c.ink} />;
}

export function Button({ title, onPress, quiet, disabled, style }: {
  title: string; onPress: () => void; quiet?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [s.button, { backgroundColor: quiet ? c.soft : FIXED.red, opacity: disabled ? 0.55 : pressed ? 0.75 : 1 }, style]}>
      <Text style={[type.bold, { color: quiet ? c.ink : FIXED.white, fontWeight: '700' }]} numberOfLines={1}>{title}</Text>
    </Pressable>
  );
}

export function Chips<K extends string>({ items, value, onChange, raised }: {
  items: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void; raised?: boolean;
}) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipBar} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
      {items.map(([k, label]) => {
        const on = k === value;
        return (
          <Pressable
            key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onChange(k); }}
            style={[s.chip, { backgroundColor: on ? FIXED.ink : raised ? c.bg : c.soft, borderColor: on ? FIXED.white : 'transparent' }, raised && s.shadow]}>
            <Text style={[type.bold, { fontSize: 15, color: on ? FIXED.white : c.ink }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Avatar({ person, size = 38 }: { person: Person; size?: number }) {
  const initials = person.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <View style={[s.avatar, { width: size, height: size, backgroundColor: person.id === ME ? FIXED.red : FIXED.ink }]}>
      <Text style={{ fontFamily: CONDENSED, fontSize: size * 0.44, color: FIXED.white }}>{initials}</Text>
    </View>
  );
}

export function Row({ title, sub, left, right, onPress, first, checked }: {
  title: string; sub?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; first?: boolean; checked?: boolean;
}) {
  const c = useColors();
  const inner = (
    <>
      {left}
      <View style={s.flex}>
        <T kind="bold">{title}</T>
        {!!sub && <T kind="small">{sub}</T>}
      </View>
      {right === undefined && onPress && checked === undefined ? <Icon ios="chevron.right" web="chevron_right" size={16} color={c.dim} /> : right}
    </>
  );
  const box = [s.row, { borderTopColor: c.rule, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }];
  if (!onPress) return <View style={box}>{inner}</View>;
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'} accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={() => { tap(); onPress(); }} style={({ pressed }) => [box, pressed && { opacity: 0.6 }]}>
      {inner}
    </Pressable>
  );
}

export function Check({ on }: { on: boolean }) {
  const c = useColors();
  return (
    <View style={[s.check, { borderColor: on ? FIXED.red : c.dim, backgroundColor: on ? FIXED.red : 'transparent' }]}>
      {on && <Icon ios="checkmark" web="check" size={15} color={FIXED.white} />}
    </View>
  );
}

export function Field({ label, ...rest }: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={s.field}>
      {!!label && <T kind="bold" style={{ fontSize: 15 }}>{label}</T>}
      <TextInput
        accessibilityLabel={label ?? rest.placeholder} placeholderTextColor={c.dim} {...rest}
        style={[s.input, { color: c.ink, borderColor: c.rule, backgroundColor: c.bg }]}
      />
    </View>
  );
}

export function CityField({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const hits = CITY_NAMES.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6);
  return (
    <View style={s.field}>
      <T kind="bold" style={{ fontSize: 15 }}>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} onPress={() => setOpen(!open)} style={[s.input, s.between, { borderColor: c.rule, backgroundColor: c.bg }]}>
        <T>{value}</T>
        <Icon ios={open ? 'chevron.up' : 'chevron.down'} web={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />
      </Pressable>
      {open && (
        <View style={[s.card, { backgroundColor: c.soft, paddingVertical: 8 }]}>
          <Field placeholder="Search cities" value={q} onChangeText={setQ} autoFocus autoCorrect={false} />
          {hits.map((n, i) => (
            <Row key={n} first={!i} title={n} onPress={() => { onChange(n); setOpen(false); setQ(''); }} right={null} />
          ))}
          {!hits.length && <T kind="small" style={{ paddingVertical: 12 }}>That city is not on the list yet. Pick the nearest one.</T>}
        </View>
      )}
    </View>
  );
}

export function IconButton({ ios, web, label, onPress }: { ios: string; web: string; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={() => { tap(); onPress(); }} style={[s.iconButton, { backgroundColor: c.soft }]}>
      <Icon ios={ios} web={web} size={16} />
    </Pressable>
  );
}

export function Bib({ race, name, foot }: { race: string; name: string; foot: string }) {
  return (
    <View style={s.bib}>
      <View style={s.bibTop}>
        <View style={s.hole} />
        <Text style={[type.bold, { color: FIXED.white, fontWeight: '700', flexShrink: 1 }]} numberOfLines={1}>{race}</Text>
        <View style={s.hole} />
      </View>
      <Text style={s.bibName} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
      <Text style={[type.bold, { color: FIXED.ink, paddingBottom: 12 }]}>{foot}</Text>
    </View>
  );
}

/** A scrolling tab screen. iOS adds the status bar and tab bar insets by itself. */
export function Screen({ children, header, sheet, onRefresh }: { children: ReactNode; header?: ReactNode; sheet?: boolean; onRefresh?: () => Promise<void> }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const native = Platform.OS === 'ios';
  const [pulling, setPulling] = useState(false);
  const pull = async () => {
    setPulling(true);
    await onRefresh?.();
    setPulling(false);
  };
  return (
    <View style={[s.flex, { backgroundColor: c.bg }]}>
      <ScrollView
        contentInsetAdjustmentBehavior={header ? 'never' : 'automatic'} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets refreshControl={onRefresh ? <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={header ? FIXED.white : c.dim} /> : undefined}
        contentContainerStyle={{ paddingBottom: (sheet ? 24 : native && !header ? 24 : TAB_BAR + 24) + (header || sheet ? inset.bottom : 0) }}>
        {header && <View style={[s.header, { paddingTop: inset.top + 16 }]}>{header}</View>}
        <View style={[s.content, { paddingTop: sheet ? 24 : 16 }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

export const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, gap: 18, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { backgroundColor: FIXED.blue, paddingHorizontal: 16, paddingBottom: 18, gap: 14 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  pair: { flexDirection: 'row', gap: 10 },
  button: { minHeight: 48, borderRadius: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chipBar: { flexGrow: 0, marginHorizontal: -16 },
  chips: { gap: 6, paddingHorizontal: 16, paddingBottom: 4 },
  chip: { height: 44, borderRadius: 22, paddingHorizontal: 15, justifyContent: 'center', borderWidth: 1.5 },
  shadow: { boxShadow: '0 2px 5px rgba(11,19,51,0.28)' },
  avatar: { borderRadius: 99, borderWidth: 1.5, borderColor: 'rgba(179,189,230,0.55)', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 9 },
  check: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6, flex: 1 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 13, fontSize: 16 },
  card: { borderRadius: 16, padding: 14 },
  bib: { backgroundColor: FIXED.white, borderRadius: 10, overflow: 'hidden', alignItems: 'center', boxShadow: '0 5px 0 rgba(11,19,51,0.35)' },
  bibTop: { backgroundColor: FIXED.red, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11, height: 38, gap: 8 },
  hole: { width: 10, height: 10, borderRadius: 5, backgroundColor: FIXED.ink },
  bibName: { fontFamily: CONDENSED, fontSize: 76, lineHeight: 84, color: FIXED.ink, paddingHorizontal: 12 },
});
