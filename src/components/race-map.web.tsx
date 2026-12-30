import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions } from 'react-native';

import { useFaces } from '@/lib/faces';
import { cityBox, declutter, focusPoints, linesFor, openGroup, pinsFor, wide, type Pin, type Region } from '@/lib/map-model';
import { useStore } from '@/lib/store';
import { PinView } from './pin';
import type { RaceMapProps } from './race-map';
import { FIXED, useColors } from './ui';
import { fitted, WebMap } from './web-map';

/** The map in a browser. The iPhone app uses Apple Maps in race-map.tsx. */
export function RaceMap({ onPin, onCity, look }: RaceMapProps) {
  const { state, filter, focus } = useStore();
  const c = useColors();
  const { width: w, height: h } = useWindowDimensions();
  const [view, setView] = useState<{ region: Region; low?: boolean }>(() => ({ region: wide(state.home) }));
  const latest = useRef(state);
  latest.current = state;
  const { race, person, city } = focus;
  // A page covers the lower half while the map shows what it is about.
  useEffect(() => {
    const pts = focusPoints(latest.current, { race, person, city });
    if (pts.length) setView({ region: fitted(pts, w, h * 0.32, city ? 0.8 : 5), low: true });
    else setView((v) => (v.low ? { region: v.region } : v));
  }, [race, person, city, w, h]);
  useEffect(() => {
    if (look) setView({ region: look.at === 'all' ? wide(latest.current.home) : fitted(cityBox(latest.current.home), w, h * 0.5) });
  }, [look, w, h]);
  const { region, low } = view, mid = low ? h * 0.3 : h * 0.5;
  const pins = pinsFor(state, filter, focus, useFaces().faces);
  const shapes = useMemo(() => declutter(pins, region, w), [pins, region, w]);
  const press = (pin: Pin, group?: string[]) => {
    if (!group) return onPin(pin);
    const open = openGroup(state, pins, group);
    if ('zoom' in open) setView({ region: fitted(open.zoom, w, h * 0.45) }); else onCity(open.city);
  };
  return (
    <WebMap
      region={region} onRegion={(r) => setView((v) => ({ ...v, region: r }))} w={w} h={h} mid={mid} label="Map"
      lines={(xy) => linesFor(state, filter, focus).map((l) => (
        <polyline
          key={l.key} points={l.points.map(xy).map((q) => `${q.x},${q.y}`).join(' ')} fill="none" strokeDasharray={l.dashed ? '2 7' : undefined}
          stroke={l.mine ? c.red : FIXED.ink} strokeWidth={l.mine ? 4 : l.focused ? 3 : 1.5} opacity={l.mine || l.focused ? 1 : 0.35}
        />
      ))}>
      {(xy) => [...pins].reverse().map((pin) => {
        const q = xy(pin.at), { shape, dy, dx = 0, group } = shapes[pin.key];
        if (shape === 'hidden' || q.x < -120 || q.x > w + 120 || q.y < -60 || q.y > h + 60) return null;
        const bib = pin.kind === 'race' && shape === 'full';
        return (
          <Pressable key={pin.key} accessibilityRole="button" accessibilityLabel={group ? `${group.length} races` : pin.label ?? pin.title} onPress={() => press(pin, group)} style={{ position: 'absolute', width: 'max-content' as never, left: q.x + dx, top: q.y + dy, transform: [{ translateX: '-50%' }, { translateY: bib ? '-100%' : '-50%' }] }}>
            <PinView pin={pin} shape={shape} group={group?.length} />
          </Pressable>
        );
      })}
    </WebMap>
  );
}
