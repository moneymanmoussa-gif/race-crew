import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useColorScheme, useWindowDimensions, View,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BARE } from '@/lib/cities';
import { useFace } from '@/lib/faces';
import { growth, hint } from '@/lib/hint';
import { profileRank, RANKS } from '@/lib/medals';
import { bigNear } from '@/lib/places';
import { findCities, ME } from '@/lib/select';
import type { Medal, Person, Rank } from '@/lib/types';

const light = {
  bg: '#ffffff', soft: '#edf1ff', ink: '#0b1333', dim: '#4b5578', rule: '#d5dcf3', edge: '#c1cbeb', blue: '#1f4fe0', red: '#d92b0b', line: '#0b1333',
  // Two people side by side in a chart. Checked for color blindness on both backgrounds.
  me: '#d92b0b', them: '#1f4fe0',
};
const dark: typeof light = {
  bg: '#0d1440', soft: '#18225c', ink: '#f0f3ff', dim: '#b3bde6', rule: '#2b3878', edge: '#3d4c98', blue: '#8ea8ff', red: '#ff6a4a', line: '#dfe6ff',
  me: '#ea5a38', them: '#6f8af5',
};
/** Colours that stay the same in light and dark: bibs, buttons and the blue header. */
export const FIXED = { ink: '#0b1333', white: '#ffffff', blue: '#1f4fe0', red: '#d92b0b', onBlue: '#dbe4ff' };
/** Medal colours by rank: none, finisher, silver, gold, elite */
export const METALS = [
  { fill: FIXED.red, edge: FIXED.red, on: FIXED.white },
  { fill: '#a45f2c', edge: '#7d4419', on: '#ffffff' },
  { fill: '#c3cad8', edge: '#8a94aa', on: '#0b1333' },
  { fill: '#f0b51f', edge: '#b98405', on: '#0b1333' },
  { fill: '#0b1333', edge: '#f0b51f', on: '#ffd257' },
];
export const useColors = () => (useColorScheme() === 'dark' ? dark : light);

export const CONDENSED = 'BarlowCondensed_700Bold';
/** For the big moments: a race name, a countdown, being in. It leans forward, like everyone on a start line. */
export const FAST = 'BarlowCondensed_800ExtraBold_Italic';
/** Height of the system tab bar that floats over the content */
export const TAB_BAR = Platform.select({ ios: 50, android: 80 }) ?? 62;

export const tap = () => {
  if (Platform.OS === 'ios') Haptics.selectionAsync();
};
export const success = () => {
  if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
};

type Kind = 'hero' | 'title' | 'heading' | 'sub' | 'huge' | 'body' | 'bold' | 'small';
/** How much iPhone's text size setting may grow each kind. Headings start big, so they grow less. */
const GROWS: Record<Kind, number> = { hero: 1.2, title: 1.4, heading: 1.4, sub: 1.4, huge: 1.4, body: 2, bold: 1.7, small: 2 };
export function T({ kind = 'body', color, style, ...rest }: TextProps & { kind?: Kind; color?: string }) {
  const c = useColors();
  return <Text maxFontSizeMultiplier={GROWS[kind]} {...rest} style={[type[kind], { color: color ?? (kind === 'small' ? c.dim : c.ink) }, style]} />;
}
const type = StyleSheet.create({
  // The lines sit close together, so the last one needs room below for the tail of a g.
  hero: { fontFamily: FAST, fontSize: 52, lineHeight: 50, paddingBottom: 8, marginBottom: -8 },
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
      style={({ pressed }) => [s.button, { backgroundColor: quiet ? c.bg : FIXED.red, borderColor: quiet ? c.edge : FIXED.red, opacity: disabled ? 0.55 : pressed ? 0.75 : 1 }, style]}>
      <Text maxFontSizeMultiplier={1.6} style={[type.bold, { color: quiet ? c.ink : FIXED.white, fontWeight: '700', textAlign: 'center' }]} numberOfLines={2}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, raised, onPress }: { label: string; on: boolean; raised?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }}
      style={[s.chip, { backgroundColor: on ? FIXED.ink : raised ? c.bg : c.soft, borderColor: on ? FIXED.white : 'transparent' }, raised && s.shadow]}>
      <Text maxFontSizeMultiplier={1.6} style={[type.bold, { fontSize: 15, color: on ? FIXED.white : c.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Chips<K extends string>({ items, value, onChange, raised }: {
  items: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void; raised?: boolean;
}) {
  const bar = useRef<ComponentRef<typeof ScrollView>>(null), at = useRef<Record<string, number>>({});
  // The picked one stays in view, with the one before it still showing. It may have been picked on another screen.
  const show = useCallback((animated: boolean) => bar.current?.scrollTo({ x: Math.max(0, (at.current[value] ?? 0) - 72), animated }), [value]);
  useEffect(() => { show(true); }, [show]);
  return (
    <ScrollView ref={bar} onLayout={() => show(false)} horizontal showsHorizontalScrollIndicator={false} style={s.chipBar} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
      {items.map(([k, label]) => (
        <View key={k} onLayout={(e) => { at.current[k] = e.nativeEvent.layout.x; if (k === value) show(false); }}>
          <Chip label={label} on={k === value} raised={raised} onPress={() => onChange(k)} />
        </View>
      ))}
    </ScrollView>
  );
}

export type Tile = { ios: string; web: string; label: string; onPress: () => void };
/** Two to four things to do, side by side. Easier to scan than a stack of buttons. */
export function Tiles({ items }: { items: Tile[] }) {
  const c = useColors(), { width } = useWindowDimensions();
  // What a tile has left for its words, beside the page's margins, the gaps and its own edges
  const room = (Math.min(width, 640) - 32 - 8 * (items.length - 1)) / items.length - 11;
  // They all grow alike, so they stay the same size side by side.
  const most = Math.min(...items.map((x) => growth(x.label, room, 14, 1.3)));
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map((x) => (
        <Pressable
          key={x.label} accessibilityRole="button" accessibilityLabel={x.label} onPress={() => { tap(); x.onPress(); }}
          style={({ pressed }) => [s.tile, { backgroundColor: c.bg, borderColor: c.edge }, pressed && { opacity: 0.6 }]}>
          <Icon ios={x.ios} web={x.web} size={24} color={c.blue} />
          <Text maxFontSizeMultiplier={most} numberOfLines={2} style={[type.bold, { fontSize: 14, lineHeight: 18, color: c.ink, textAlign: 'center' }]}>{x.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** One of two or three views of the same screen. */
export function Switch<K extends string>({ items, value, onChange }: { items: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 14, padding: 4, gap: 4 }}>
      {items.map(([k, label]) => (
        <Pressable
          key={k} accessibilityRole="tab" accessibilityState={{ selected: k === value }} onPress={() => { tap(); onChange(k); }}
          style={[{ flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, k === value && { backgroundColor: FIXED.ink }]}>
          <Text maxFontSizeMultiplier={1.4} style={[type.bold, { fontSize: 15, color: k === value ? FIXED.white : c.ink }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A few faces, overlapping, for who else is in. `on` is the color behind them. */
export function Faces({ people, on, size = 30, most = 4 }: { people: (Pick<Person, 'id' | 'name'> & { medals?: Medal[] })[]; on?: string; size?: number; most?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row' }} accessible={false} importantForAccessibility="no-hide-descendants">
      {people.slice(0, most).map((p, i) => (
        <View key={p.id} style={{ marginLeft: i ? -size * 0.28 : 0, borderRadius: size, borderWidth: 2, borderColor: on ?? c.bg }}><Avatar person={{ id: p.id, name: p.name }} size={size} /></View>
      ))}
    </View>
  );
}

/** The search field, the same everywhere: round, with a magnifying glass. */
export function Search({ value, onChange, placeholder }: { value: string; onChange: (text: string) => void; placeholder: string }) {
  const c = useColors(), { width, fontScale } = useWindowDimensions();
  // What is left beside the margins, the magnifying glass and the button that clears it
  const said = hint(placeholder, Math.min(width, 640) - 96, 16 * Math.min(1.5, fontScale));
  return (
    <View style={[s.search, { backgroundColor: c.bg }]}>
      <Icon ios="magnifyingglass" web="search" color={c.dim} />
      <TextInput
        maxFontSizeMultiplier={1.5} value={value} onChangeText={onChange} placeholder={said} placeholderTextColor={c.dim} accessibilityLabel={placeholder}
        autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" style={[s.searchText, { color: c.ink }]}
      />
    </View>
  );
}

/** A small picture in front of a row, so a list of places to go is quicker to scan. */
export function Mark({ ios, web }: { ios: string; web: string }) {
  const c = useColors();
  return <View style={[s.mark, { backgroundColor: c.soft }]}><Icon ios={ios} web={web} size={21} color={c.blue} /></View>;
}

/** Each person keeps their own color behind the initials. White is easy to read on all of them. Red is always me, and blue is the top of a page. */
const TINTS = ['#0b6b78', '#5b3fd6', '#8a2672', '#1d6b45', '#a3440b', '#7a5a00', '#0b1333'];
const tint = (id: string) => TINTS[[...id].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7) % TINTS.length];

/** Someone's picture, or their initials. Silver, gold and elite athletes get a ring in that metal, wherever they appear. */
export function Avatar({ person, size = 38 }: { person: Pick<Person, 'id' | 'name'> & { medals?: Medal[] }; size?: number }) {
  const rank = profileRank(person.medals ?? []), face = useFace(person.id);
  const initials = person.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const metal = METALS[rank];
  return (
    <View
      accessible accessibilityLabel={rank > 1 ? `${RANKS[rank]} athlete` : undefined}
      style={[s.avatar, { width: size, height: size, backgroundColor: person.id === ME ? FIXED.red : tint(person.id) }, rank > 1 && { borderWidth: size * 0.08, borderColor: rank === 4 ? metal.edge : metal.fill }]}>
      {face
        ? <Image source={{ uri: face }} style={[StyleSheet.absoluteFill, { borderRadius: size }]} />
        : <Text allowFontScaling={false} style={{ fontFamily: CONDENSED, fontSize: size * (rank > 1 ? 0.4 : 0.44), color: FIXED.white }}>{initials}</Text>}
      {rank > 2 && size >= 34 && (
        <View style={{ position: 'absolute', right: -size * 0.16, bottom: -size * 0.12, width: size * 0.42, height: size * 0.42, borderRadius: size, backgroundColor: metal.fill, borderWidth: 1, borderColor: metal.edge, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={rank === 4 ? 'crown.fill' : 'star.fill'} web={rank === 4 ? 'crown' : 'star'} size={size * 0.25} color={metal.on} />
        </View>
      )}
    </View>
  );
}

export function Row({ title, sub, below, left, right, onPress, first, checked }: {
  title: string; sub?: string; /** Under the text */ below?: ReactNode; left?: ReactNode; right?: ReactNode; onPress?: () => void; first?: boolean; checked?: boolean;
}) {
  const c = useColors();
  const inner = (
    <>
      {left}
      <View style={s.flex}>
        <T kind="bold">{title}</T>
        {!!sub && <T kind="small">{sub}</T>}
        {below}
      </View>
      {right === undefined && onPress && checked === undefined ? <Icon ios="chevron.right" web="chevron_right" size={16} color={c.dim} /> : right}
    </>
  );
  const box = [s.row, { borderTopColor: c.rule, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }];
  if (!onPress) return <View style={box}>{inner}</View>;
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'} accessibilityState={checked === undefined ? undefined : { checked }} aria-checked={checked}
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
    <View style={rest.multiline ? { gap: 6 } : s.field}>
      {!!label && <T kind="bold" maxFontSizeMultiplier={1.4} style={{ fontSize: 15 }}>{label}</T>}
      <TextInput
        maxFontSizeMultiplier={2} accessibilityLabel={label ?? rest.placeholder} placeholderTextColor={c.dim} {...rest}
        style={[s.input, rest.multiline && { minHeight: 92, paddingVertical: 12, textAlignVertical: 'top' }, { color: c.ink, borderColor: c.rule, backgroundColor: c.bg }]}
      />
    </View>
  );
}

export function CityField({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  // Before anything is typed, the places around the one that is picked are the likeliest.
  const hits = !open ? [] : q.trim() ? findCities(q) : bigNear(value, 6);
  return (
    <View style={{ gap: 6 }}>
      <T kind="bold" style={{ fontSize: 15 }}>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} onPress={() => setOpen(!open)} style={[s.input, s.between, { borderColor: c.rule, backgroundColor: c.bg }]}>
        <T>{value}</T>
        <Icon ios={open ? 'chevron.up' : 'chevron.down'} web={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />
      </Pressable>
      {open && (
        <View style={[s.card, { backgroundColor: c.soft, paddingVertical: 8 }]}>
          <Field placeholder="City or town, state or country" value={q} onChangeText={setQ} autoFocus autoCorrect={false} />
          {hits.map((n, i) => (
            <Row key={n} first={!i} title={n} sub={BARE[n]} onPress={() => { onChange(n); setOpen(false); setQ(''); }} right={null} />
          ))}
          {!hits.length && <T kind="small" style={{ paddingVertical: 12 }}>We don’t have that one. Check the spelling, or pick the nearest town.</T>}
        </View>
      )}
    </View>
  );
}

export function IconButton({ ios, web, label, on, onPress }: { ios: string; web: string; label: string; on?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} hitSlop={4} onPress={() => { tap(); onPress(); }} style={[s.iconButton, { backgroundColor: on ? FIXED.red : c.soft }]}>
      <Icon ios={ios} web={web} size={on === undefined ? 16 : 19} color={on ? FIXED.white : undefined} />
    </Pressable>
  );
}

/** `rank` turns the top strip into the metal you earned. `tone` is for a strip that has to stand out from red. `left` sits beside the name, like a picture. */
export function Bib({ race, name, foot, size = 76, rank = 0, tone, left }: { race: string; name: string; foot: string; size?: number; rank?: Rank; tone?: string; left?: ReactNode }) {
  const metal = METALS[rank > 1 ? rank : 0], align = left ? 'left' as const : 'center' as const;
  const words = (
    <>
      <Text allowFontScaling={false} style={[s.bibName, { fontSize: size, lineHeight: size * 1.1, marginTop: size < 76 && !left ? 8 : 0 }, !!left && { paddingHorizontal: 0 }]} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
      <Text maxFontSizeMultiplier={1.6} style={[type.bold, { color: FIXED.ink, textAlign: align }, !left && { paddingBottom: 12, paddingHorizontal: 12 }]}>{foot}</Text>
    </>
  );
  return (
    <View style={s.bib}>
      <View style={[s.bibTop, { backgroundColor: tone ?? metal.fill }]}>
        <View style={[s.hole, !!tone && { backgroundColor: FIXED.white }]} />
        <Text maxFontSizeMultiplier={1.4} style={[type.bold, { color: metal.on, fontWeight: '700', flexShrink: 1, textAlign: 'center' }]} numberOfLines={2}>{race}</Text>
        <View style={[s.hole, !!tone && { backgroundColor: FIXED.white }]} />
      </View>
      {left ? <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 }}>{left}<View style={s.flex}>{words}</View></View> : words}
    </View>
  );
}

/** A scrolling tab screen. iOS adds the status bar and tab bar insets by itself. */
export function Screen({ children, header, tone, sheet, onRefresh }: { children: ReactNode; header?: ReactNode; /** Color behind the header, blue unless it says otherwise */ tone?: string; sheet?: boolean; onRefresh?: () => Promise<void> }) {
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
        {/* A sheet starts below the clock, so it needs no room for it. */}
        {header && <View style={[s.header, { paddingTop: sheet ? 24 : inset.top + 16 }, !!tone && { backgroundColor: tone }]}>{header}</View>}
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
  button: { minHeight: 48, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, minWidth: 0, minHeight: 76, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 4, paddingVertical: 10, gap: 6, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chipBar: { flexGrow: 0, marginHorizontal: -16 },
  chips: { gap: 6, paddingHorizontal: 16, paddingBottom: 4 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 4, justifyContent: 'center', borderWidth: 1.5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  shadow: { boxShadow: '0 2px 5px rgba(11,19,51,0.28)' },
  avatar: { borderRadius: 99, borderWidth: 1.5, borderColor: 'rgba(179,189,230,0.55)', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 9 },
  check: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6, flex: 1 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 13, fontSize: 16 },
  card: { borderRadius: 16, padding: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 24, paddingHorizontal: 15 },
  // The browser preview draws its own box around a field. The round one is enough.
  searchText: { flex: 1, minHeight: 48, fontSize: 16, outlineStyle: 'solid', outlineWidth: 0 },
  mark: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bib: { backgroundColor: FIXED.white, borderRadius: 10, overflow: 'hidden', alignItems: 'center', boxShadow: '0 5px 0 rgba(11,19,51,0.35)' },
  bibTop: { backgroundColor: FIXED.red, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11, minHeight: 38, gap: 8 },
  hole: { width: 10, height: 10, borderRadius: 5, backgroundColor: FIXED.ink },
  bibName: { fontFamily: CONDENSED, color: FIXED.ink, paddingHorizontal: 12 },
});
