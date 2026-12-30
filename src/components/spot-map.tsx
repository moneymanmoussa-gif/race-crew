import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import type { LatLon } from '@/lib/map-model';
import { Icon, FIXED } from './ui';

export type SpotMapProps = { at: LatLon; onMove: (at: LatLon) => void };
const CLOSE = { latitudeDelta: 0.09, longitudeDelta: 0.09 };

/** The pin that stays in the middle while the map moves under it. Its point is the spot. */
export function SpotPin() {
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }]}>
      <View style={{ marginBottom: 34 }}><Icon ios="mappin" web="location_on" size={38} color={FIXED.red} /></View>
    </View>
  );
}

/** Slide the map until the pin stands on the spot. */
export function SpotMap({ at, onMove }: SpotMapProps) {
  const map = useRef<MapView>(null), sent = useRef(at);
  // The map also tells us about moves we make ourselves, and those are not someone choosing a spot.
  const touched = useRef(false);
  useEffect(() => {
    if (at.latitude === sent.current.latitude && at.longitude === sent.current.longitude) return;
    sent.current = at;
    touched.current = false;
    map.current?.animateToRegion({ ...at, ...CLOSE }, 400);
  }, [at]);
  return (
    <View style={{ height: 230, borderRadius: 16, overflow: 'hidden' }} onTouchStart={() => { touched.current = true; }}>
      <MapView
        ref={map} style={StyleSheet.absoluteFill} initialRegion={{ ...at, ...CLOSE }} pitchEnabled={false} rotateEnabled={false} accessibilityLabel="Map to put the pin on the start"
        onRegionChangeComplete={({ latitude, longitude }) => {
          if (!touched.current) return;
          sent.current = { latitude, longitude };
          onMove(sent.current);
        }}
      />
      <SpotPin />
    </View>
  );
}
