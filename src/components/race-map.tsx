import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { useFaces } from '@/lib/faces';
import { cityBox, declutter, focusPoints, linesFor, openGroup, pinsFor, wide, type LatLon, type Pin, type Region } from '@/lib/map-model';
import { useStore } from '@/lib/store';
import { PinView } from './pin';
import { useColors } from './ui';

/** Around home, or everything. `n` goes up with each press, so pressing twice moves the map twice. */
export type Look = { at: 'home' | 'all'; n: number };
export type RaceMapProps = { onPin: (pin: Pin) => void; /** Races in one place, too close to tell apart */ onCity: (city: string) => void; look?: Look };

/** Apple Maps with race bibs, name tags and a line from each person to each of their races. */
export function RaceMap({ onPin, onCity, look }: RaceMapProps) {
  const { state, filter, focus } = useStore();
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const map = useRef<MapView>(null);
  const [first] = useState<Region>(() => wide(state.home));
  const [region, setRegion] = useState<Region>(first);

  const { faces } = useFaces();
  const pins = useMemo(() => pinsFor(state, filter, focus, faces), [state, filter, focus, faces]);
  const lines = useMemo(() => linesFor(state, filter, focus), [state, filter, focus]);
  const shapes = useMemo(() => declutter(pins, region, width), [pins, region, width]);

  const { race, person, city } = focus;
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const pts = focusPoints(latest.current, { race, person, city });
    if (!pts.length) return;
    map.current?.fitToCoordinates(pts, { animated: true, edgePadding: { top: 190, left: 70, right: 70, bottom: height * 0.55 + 30 } });
  }, [race, person, city, height]);
  const fit = (pts: LatLon[]) => map.current?.fitToCoordinates(pts, { animated: true, edgePadding: { top: 210, left: 60, right: 60, bottom: 230 } });
  useEffect(() => {
    if (!look) return;
    if (look.at === 'all') map.current?.animateToRegion(wide(latest.current.home), 500);
    else fit(cityBox(latest.current.home));
  }, [look]);

  const press = (pin: Pin, group?: string[]) => {
    if (!group) return onPin(pin);
    const open = openGroup(state, pins, group);
    if ('zoom' in open) fit(open.zoom); else onCity(open.city);
  };

  return (
    <MapView
      ref={map} style={StyleSheet.absoluteFill} initialRegion={first} onRegionChangeComplete={setRegion}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'} showsPointsOfInterests={false}
      pitchEnabled={false} rotateEnabled={false} showsCompass={false}>
      {lines.map((l) => (
        <Polyline
          key={l.key} coordinates={l.points} strokeColor={l.mine ? c.red : l.focused ? c.line : `${c.line}59`}
          strokeWidth={l.mine ? 4 : l.focused ? 3 : 1.5} lineDashPattern={l.dashed ? [2, 7] : undefined} zIndex={l.mine ? 2 : 1}
        />
      ))}
      {pins.map((pin) => {
        const { shape, dy, dx = 0, group } = shapes[pin.key];
        if (shape === 'hidden') return null;
        const bib = pin.kind === 'race' && shape === 'full';
        return (
          <Marker
            key={`${pin.key}-${shape}-${pin.mine}-${pin.gold}-${pin.faded}-${pin.title}-${group?.length ?? 1}`} coordinate={pin.at} anchor={{ x: 0.5, y: bib ? 1 : 0.5 }}
            centerOffset={{ x: dx, y: bib ? -pin.height / 2 : dy }} zIndex={shape === 'dot' ? 1 : pin.priority + 1000}
            accessibilityLabel={group ? `${group.length} races` : pin.label ?? pin.title} tracksViewChanges={Platform.OS === 'ios'} onPress={() => press(pin, group)}>
            <PinView pin={pin} shape={shape} group={group?.length} />
          </Marker>
        );
      })}
    </MapView>
  );
}
