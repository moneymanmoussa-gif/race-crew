import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { useFaces } from '@/lib/faces';
import { declutter, focusPoints, linesFor, pinsFor, USA, type Pin, type Region } from '@/lib/map-model';
import { useStore } from '@/lib/store';
import { PinView } from './pin';
import { useColors } from './ui';

export type RaceMapProps = { onPin: (pin: Pin) => void };

/** Apple Maps with race bibs, name tags and a line from each person to each of their races. */
export function RaceMap({ onPin }: RaceMapProps) {
  const { state, filter, focus } = useStore();
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(USA);

  const { faces } = useFaces();
  const pins = useMemo(() => pinsFor(state, filter, focus, faces), [state, filter, focus, faces]);
  const lines = useMemo(() => linesFor(state, filter, focus), [state, filter, focus]);
  const shapes = useMemo(() => declutter(pins, region, width), [pins, region, width]);

  const { race, person } = focus;
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const pts = focusPoints(latest.current, { race, person });
    if (!pts.length) return;
    map.current?.fitToCoordinates(pts, { animated: true, edgePadding: { top: 190, left: 70, right: 70, bottom: height * 0.55 + 30 } });
  }, [race, person, height]);

  return (
    <MapView
      ref={map} style={StyleSheet.absoluteFill} initialRegion={USA} onRegionChangeComplete={setRegion}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'} showsPointsOfInterests={false}
      pitchEnabled={false} rotateEnabled={false} showsCompass={false}>
      {lines.map((l) => (
        <Polyline
          key={l.key} coordinates={l.points} strokeColor={l.mine ? c.red : l.focused ? c.line : `${c.line}59`}
          strokeWidth={l.mine ? 4 : l.focused ? 3 : 1.5} lineDashPattern={l.dashed ? [2, 7] : undefined} zIndex={l.mine ? 2 : 1}
        />
      ))}
      {pins.map((pin) => {
        const { shape, dy, dx = 0 } = shapes[pin.key];
        if (shape === 'hidden') return null;
        const bib = pin.kind === 'race' && shape === 'full';
        return (
          <Marker
            key={`${pin.key}-${shape}-${pin.mine}-${pin.faded}-${pin.title}`} coordinate={pin.at} anchor={{ x: 0.5, y: bib ? 1 : 0.5 }}
            centerOffset={{ x: dx, y: bib ? -pin.height / 2 : dy }} zIndex={shape === 'dot' ? 1 : pin.priority + 1000}
            accessibilityLabel={pin.label ?? pin.title} tracksViewChanges={Platform.OS === 'ios'} onPress={() => onPin(pin)}>
            <PinView pin={pin} shape={shape} />
          </Marker>
        );
      })}
    </MapView>
  );
}
