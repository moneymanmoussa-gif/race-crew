import { StyleSheet, Text, View } from 'react-native';

import { CONDENSED, FIXED, s, T } from './ui';

const CREW = [['Maya', 'Salt Lake City', -8, 0], ['Theo', 'El Paso', 7, 1], ['You', 'Your next race', -2, 2]] as const;

/** The first thing anyone sees: three bibs on one line, and one of them is yours. */
export function Pitch() {
  return (
    <View style={{ gap: 26 }}>
      <View style={p.scene} accessible accessibilityLabel="Three race bibs: Maya, Theo and you">
        {CREW.map(([name, foot, turn, i]) => (
          <View key={name} style={[p.bib, { transform: [{ rotate: `${turn}deg` }], left: `${[-3, 43, 20][i]}%`, top: [22, 4, 150][i], zIndex: i }]}>
            <View style={[p.top, i === 2 && { backgroundColor: FIXED.red }]}><View style={s.hole} /><View style={s.hole} /></View>
            <Text allowFontScaling={false} style={p.name}>{name}</Text>
            <Text allowFontScaling={false} style={p.foot} numberOfLines={1}>{foot}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <T kind="hero" color={FIXED.white} style={{ fontSize: 60, lineHeight: 56 }}>Don’t race alone.</T>
        <T color={FIXED.onBlue} style={{ fontSize: 18, lineHeight: 25 }}>Pick a race, bring your crew, and train for it together.</T>
      </View>
    </View>
  );
}

const p = StyleSheet.create({
  scene: { height: 296, width: '100%', maxWidth: 420, alignSelf: 'center' },
  bib: { position: 'absolute', width: '60%', backgroundColor: FIXED.white, borderRadius: 12, overflow: 'hidden', alignItems: 'center', boxShadow: '0 8px 18px rgba(11,19,51,0.35)' },
  top: { backgroundColor: FIXED.ink, alignSelf: 'stretch', height: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11 },
  name: { fontFamily: CONDENSED, fontSize: 58, lineHeight: 64, color: FIXED.ink },
  foot: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: FIXED.ink, paddingBottom: 10, paddingHorizontal: 10 },
});
