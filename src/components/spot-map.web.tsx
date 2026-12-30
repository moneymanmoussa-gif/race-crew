import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import type { Region } from '@/lib/map-model';
import type { SpotMapProps } from './spot-map';
import { FIXED, Icon } from './ui';
import { WebMap } from './web-map';

const H = 230;
/** The same as on the iPhone, on the drawn map. */
export function SpotMap({ at, onMove }: SpotMapProps) {
  const [w, setW] = useState(340);
  const [region, setRegion] = useState<Region>({ ...at, latitudeDelta: 0.7, longitudeDelta: 0.7 });
  const sent = useRef(at);
  useEffect(() => {
    if (at.latitude === sent.current.latitude && at.longitude === sent.current.longitude) return;
    sent.current = at;
    setRegion((r) => ({ ...r, ...at }));
  }, [at]);
  const move = (r: Region) => {
    setRegion(r);
    if (r.latitude === region.latitude && r.longitude === region.longitude) return;
    sent.current = { latitude: r.latitude, longitude: r.longitude };
    onMove(sent.current);
  };
  return (
    <View style={{ height: H, borderRadius: 16, overflow: 'hidden' }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      <WebMap region={region} onRegion={move} w={w} h={H} label="Map to put the pin on the start">
        {() => (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: H / 2 - 3, alignItems: 'center', pointerEvents: 'none' }}>
            <Icon ios="mappin" web="location_on" size={38} color={FIXED.red} />
          </View>
        )}
      </WebMap>
    </View>
  );
}
