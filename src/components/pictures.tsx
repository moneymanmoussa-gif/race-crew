import { useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { tell } from '@/lib/ask';
import { homeOf } from '@/lib/map-model';
import { sendPicture } from '@/lib/picture';
import { me } from '@/lib/select';
import { drawing, type Words } from '@/lib/share';
import { useStore } from '@/lib/store';
import { TYPES, type Race, type RaceType } from '@/lib/types';
import { Medal } from './medals';
import { PinView } from './pin';
import { CONDENSED, FIXED, Icon, METALS, s } from './ui';

// These are pictures, so nothing in them changes with dark mode or the phone's text size.

/** Send whatever `view` holds as a picture. */
export function useSend() {
  const view = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const send = async (message: string) => {
    setBusy(true);
    try {
      await sendPicture(view, message);
    } catch (e) {
      console.warn('Could not share', e);
      tell('The picture did not work', 'Please try again. A screenshot works too.');
    }
    setBusy(false);
  };
  return { view, busy, send };
}

/** A red line from home to the race, on a map. My name marks home, and the city is not spelled out. */
function MiniMap({ race, w, h }: { race: Race; w: number; h: number }) {
  const { state } = useStore();
  const d = useMemo(() => drawing(homeOf(me(state)), { latitude: race.lat, longitude: race.lon }, w, h), [state, race, w, h]);
  const place = `translate(${d.dx} ${d.dy}) scale(${d.k})`;
  // My name moves under the race when the two would sit on top of each other.
  const close = Math.abs(d.home.x - d.race.x) < 96 && Math.abs(d.home.y - d.race.y) < 40;
  return (
    <View style={{ width: w, height: h, backgroundColor: '#a9d3ee', overflow: 'hidden' }}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <G transform={place}>
          <Path d={d.land} fill="#f4f3ee" />
          <Path d={d.lakes} fill="#a9d3ee" />
          <Path d={d.states} fill="none" stroke="#c9c7bd" strokeWidth={1 / d.k} />
        </G>
        {!d.near && <Path d={d.line} fill="none" stroke={FIXED.red} strokeWidth={5} strokeLinecap="round" />}
      </Svg>
      <View style={[p.spot, { left: d.home.x, top: close ? Math.max(d.home.y, d.race.y) + 18 : d.home.y, transform: [{ translateX: '-50%' }, { translateY: '-50%' }] }]}>
        <PinView shape="full" pin={{ ...PIN, kind: 'people', title: state.name || 'You' }} />
      </View>
      <View style={[p.spot, { left: d.race.x, top: d.race.y, transformOrigin: 'bottom', transform: [{ translateX: '-50%' }, { translateY: '-100%' }, { scale: 1.2 }] }]}>
        <PinView shape="full" pin={{ ...PIN, kind: 'race', type: race.type, title: race.label, width: Math.max(66, race.label.length * 8.6 + 18, TYPES[race.type].short.length * 7 + 32) }} />
      </View>
    </View>
  );
}
const PIN = { key: '', at: { latitude: 0, longitude: 0 }, target: '', count: 0, mine: true, faded: false, priority: 0, width: 0, height: 0 };

/** The picture people send: a race bib on blue. `face` is what fills the middle. */
export function Picture({ ref, words, width, face, code }: {
  ref: Ref<ComponentRef<typeof View>>; words: Words; width: number; code: string;
  face: { map: Race } | { name: string } | { medal: RaceType } | null;
}) {
  const metal = METALS[words.rank > 1 ? words.rank : 0];
  const inner = width - PAD * 2, tall = width * 1.25;
  return (
    <View ref={ref} collapsable={false} style={{ width, height: tall, backgroundColor: FIXED.blue, padding: PAD, gap: 10 }}>
      <View style={p.bib}>
        <View style={[s.bibTop, { backgroundColor: metal.fill, height: 42 }]}>
          <View style={s.hole} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 17, fontWeight: '700', color: metal.on, flexShrink: 1 }}>{words.strip}</Text>
          <View style={s.hole} />
        </View>
        {!!face && 'map' in face && <MiniMap race={face.map} w={inner} h={tall * 0.46} />}
        {!!face && 'name' in face && (
          <View style={p.middle}><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[p.big, { fontSize: 120, lineHeight: 132 }]}>{face.name}</Text></View>
        )}
        {!!face && 'medal' in face && <View style={p.middle}><Medal type={face.medal} rank={words.rank} size={132} /></View>}
        <View style={[p.words, !face && p.middle, !!face && !('map' in face) && { flexGrow: 0, paddingBottom: 22 }]}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[p.big, !face && { fontSize: 150, lineHeight: 150 }]}>{words.big}</Text>
          {words.lines.map((l, i) => <Text key={l} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[p.line, !face && !i && { fontSize: 26, lineHeight: 32 }]}>{l}</Text>)}
        </View>
      </View>
      <View style={p.foot}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon ios="flag.checkered" web="sports_score" size={18} color={FIXED.white} />
          <Text allowFontScaling={false} style={p.brand}>Race Crew</Text>
        </View>
        {!!code && <Text allowFontScaling={false} style={p.code}>Friend code {code}</Text>}
      </View>
    </View>
  );
}

const PAD = 14;
const p = StyleSheet.create({
  spot: { position: 'absolute' },
  bib: { flex: 1, backgroundColor: FIXED.white, borderRadius: 14, overflow: 'hidden' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  words: { paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexGrow: 1 },
  big: { fontFamily: CONDENSED, fontSize: 58, lineHeight: 62, color: FIXED.ink },
  line: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: FIXED.ink, textAlign: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: CONDENSED, fontSize: 22, lineHeight: 26, color: FIXED.white },
  code: { fontSize: 14, fontWeight: '700', color: FIXED.white },
});
