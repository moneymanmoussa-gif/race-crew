import { useMemo } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useFaces } from '@/lib/faces';
import { declutter, focusPoints, linesFor, pinsFor, project, USA, type Region } from '@/lib/map-model';
import { useStore } from '@/lib/store';
import { PinView } from './pin';
import { LAKES, LAND, STATES } from '@/lib/land';
import type { RaceMapProps } from './race-map';
import { FIXED, useColors } from './ui';

/** A still map for checking screens in a browser. The iPhone app uses Apple Maps in race-map.tsx. */
export function RaceMap({ onPin }: RaceMapProps) {
  const { state, filter, focus } = useStore();
  const c = useColors();
  const { width: w, height: h } = useWindowDimensions();
  const pts = focusPoints(state, focus);
  let region: Region = USA;
  if (pts.length) {
    const la = pts.map((p) => p.latitude), lo = pts.map((p) => p.longitude);
    const span = Math.max(16, (Math.max(...lo) - Math.min(...lo)) * 1.7, (Math.max(...la) - Math.min(...la)) * 2.6);
    region = { latitude: (Math.max(...la) + Math.min(...la)) / 2, longitude: (Math.max(...lo) + Math.min(...lo)) / 2, latitudeDelta: span, longitudeDelta: span };
  }
  const mid = pts.length ? h * 0.3 : h * 0.5;
  const pins = pinsFor(state, filter, focus, useFaces().faces);
  const shapes = useMemo(() => declutter(pins, region, w), [pins, region, w]);
  const k = (w / region.longitudeDelta) * (360 / 20000);
  const o = project({ latitude: 0, longitude: -180 }, region, w);
  const xy = (p: { latitude: number; longitude: number }) => { const q = project(p, region, w); return { x: q.x, y: q.y + mid }; };
  return (
    <View style={{ position: 'absolute', inset: 0, backgroundColor: '#a9d3ee', overflow: 'hidden' }}>
      <svg width={w} height={h} style={{ position: 'absolute' }}>
        <g transform={`translate(${o.x} ${o.y + mid - 10000 * k}) scale(${k})`}>
          <path d={LAND} fill="#f4f3ee" />
          <path d={LAKES} fill="#a9d3ee" />
          <path d={STATES} fill="none" stroke="#c9c7bd" strokeWidth={1 / k} />
        </g>
        {linesFor(state, filter, focus).map((l) => (
          <polyline
            key={l.key} points={l.points.map(xy).map((q) => `${q.x},${q.y}`).join(' ')} fill="none" strokeDasharray={l.dashed ? '2 7' : undefined}
            stroke={l.mine ? c.red : FIXED.ink} strokeWidth={l.mine ? 4 : l.focused ? 3 : 1.5} opacity={l.mine || l.focused ? 1 : 0.35}
          />
        ))}
      </svg>
      {[...pins].reverse().map((pin) => {
        const q = xy(pin.at), { shape, dy, dx = 0 } = shapes[pin.key];
        if (shape === 'hidden') return null;
        const bib = pin.kind === 'race' && shape === 'full';
        return (
          <Pressable key={pin.key} accessibilityLabel={pin.label ?? pin.title} onPress={() => onPin(pin)} style={{ position: 'absolute', width: 'max-content' as never, left: q.x + dx, top: q.y + dy, transform: [{ translateX: '-50%' }, { translateY: bib ? '-100%' : '-50%' }] }}>
            <PinView pin={pin} shape={shape} />
          </Pressable>
        );
      })}
    </View>
  );
}
