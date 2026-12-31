import { Image, StyleSheet, Text, View } from 'react-native';

import type { Pin, Shape } from '@/lib/map-model';
import { TYPES } from '@/lib/types';
import { CONDENSED, FIXED, Icon, METALS } from './ui';

/** A race bib, a name tag, a city or a city’s run clubs, drawn on the map. */
export function PinView({ pin, shape, group = 1 }: { pin: Pin; shape: Shape; /** How many races the dot stands for */ group?: number }) {
  const fill = pin.gold ? METALS[3].fill : pin.mine ? FIXED.red : pin.kind === 'race' ? FIXED.blue : FIXED.ink;
  const fade = pin.faded ? { opacity: 0.35 } : null;
  if (pin.kind === 'race') {
    const t = TYPES[pin.type!];
    if (shape === 'dot')
      return (
        <View style={[p.dot, fade, { backgroundColor: pin.mine ? FIXED.red : FIXED.white }]}>
          {group > 1 ? <Text style={p.many} allowFontScaling={false}>{group}</Text> : <Icon ios={t.ios} web={t.web} size={13} color={pin.mine ? FIXED.white : FIXED.ink} />}
        </View>
      );
    return (
      <View style={[p.stemBox, fade]}>
        <View style={[p.bib, { width: pin.width }]}>
          <View style={[p.top, { backgroundColor: fill }]}>
            <View style={p.hole} />
            <Text style={p.type} allowFontScaling={false}>{pin.top ?? t.short}</Text>
            <View style={p.hole} />
          </View>
          <Text style={p.label} allowFontScaling={false} numberOfLines={1}>{pin.title}</Text>
        </View>
        <View style={p.stem} />
      </View>
    );
  }
  if (pin.kind === 'city')
    return (
      <View style={[p.club, { backgroundColor: FIXED.white, borderColor: FIXED.ink }, shape === 'dot' && { paddingHorizontal: 4 }]}>
        <Icon ios="mappin" web="location_on" size={14} color={FIXED.blue} />
        {shape === 'full' && <Text style={[p.name, { color: FIXED.ink }]} allowFontScaling={false}>{pin.title}</Text>}
      </View>
    );
  if (pin.kind === 'clubs')
    return (
      <View style={[p.club, { backgroundColor: pin.mine ? FIXED.red : FIXED.blue }, shape === 'dot' && { paddingHorizontal: 4 }]}>
        <Icon ios="figure.run" web="directions_run" size={14} color={FIXED.white} />
        {shape === 'full' && <Text style={p.name} allowFontScaling={false}>{pin.title}</Text>}
      </View>
    );
  if (shape === 'dot' && pin.faces?.length && !pin.faded) return <Image source={{ uri: pin.faces[0] }} style={[p.alone, fade, { borderColor: fill }]} />;
  if (shape === 'dot') return <View style={[p.small, fade, { backgroundColor: fill }]} />;
  return (
    <View style={[p.tag, fade, { backgroundColor: fill }, !!pin.faces?.length && { height: 30, borderRadius: 15, paddingLeft: 3 }]}>
      {pin.faces?.map((uri, i) => <Image key={uri.slice(-40)} source={{ uri }} style={[p.face, { marginLeft: i ? -7 : 0 }]} />)}
      <Text style={[p.name, pin.gold && { color: METALS[3].on }]} allowFontScaling={false}>{pin.title}</Text>
    </View>
  );
}

const p = StyleSheet.create({
  stemBox: { alignItems: 'center' },
  bib: { backgroundColor: FIXED.white, borderRadius: 5, borderWidth: 1.5, borderColor: FIXED.ink, overflow: 'hidden', alignItems: 'center' },
  top: { alignSelf: 'stretch', height: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  hole: { width: 4, height: 4, borderRadius: 2, backgroundColor: FIXED.white },
  type: { color: FIXED.white, fontSize: 12, fontWeight: '700', lineHeight: 16 },
  label: { fontFamily: CONDENSED, fontSize: 19, lineHeight: 23, color: FIXED.ink },
  stem: { width: 2, height: 7, backgroundColor: FIXED.ink },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: FIXED.ink, alignItems: 'center', justifyContent: 'center' },
  many: { fontSize: 12, lineHeight: 15, fontWeight: '800', color: FIXED.ink },
  tag: { height: 24, borderRadius: 12, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: FIXED.white },
  face: { width: 23, height: 23, borderRadius: 12, marginRight: 5 },
  club: { height: 26, borderRadius: 13, paddingHorizontal: 9, gap: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: FIXED.white },
  name: { color: FIXED.white, fontSize: 13, fontWeight: '700', lineHeight: 17 },
  alone: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  small: { width: 13, height: 13, borderRadius: 7, borderWidth: 1.5, borderColor: FIXED.white },
});
