import { memo, useMemo, useRef, type PointerEvent as Point, type ReactNode } from 'react';

import { CITIES, CITY_NAMES } from '@/lib/cities';
import { LAKES, LAND, STATES } from '@/lib/land';
import { mercator, project, type LatLon, type Region } from '@/lib/map-model';

const latOf = (y: number) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;
/** Move a map by some points on the screen */
export function shift(r: Region, dx: number, dy: number, w: number): Region {
  const k = w / r.longitudeDelta;
  return { ...r, longitude: ((r.longitude - dx / k + 540) % 360) - 180, latitude: Math.max(-78, Math.min(82, latOf(mercator(r.latitude) + dy / k))) };
}
/** Zoom so that the place under the finger stays under it. `x` and `y` are measured from the middle. */
export function zoom(r: Region, by: number, x: number, y: number, w: number, [least, most] = [0.08, 150]): Region {
  const next = Math.max(least, Math.min(most, r.longitudeDelta * by)), k = next / r.longitudeDelta;
  return { ...shift(r, x * (k - 1), y * (k - 1), w), longitudeDelta: next, latitudeDelta: r.latitudeDelta * k };
}
/** The region that shows all these places */
export function fitted(pts: LatLon[], w: number, h: number, least = 0.8): Region {
  const la = pts.map((p) => p.latitude), lo = pts.map((p) => p.longitude), top = mercator(Math.max(...la)), low = mercator(Math.min(...la));
  const span = Math.max(least, (Math.max(...lo) - Math.min(...lo)) * 1.5, ((top - low) * 1.5 * w) / h);
  return { latitude: latOf((top + low) / 2), longitude: (Math.max(...lo) + Math.min(...lo)) / 2, longitudeDelta: span, latitudeDelta: span };
}

const Outline = memo(function Outline({ line }: { line: number }) {
  return (
    <>
      <path d={LAND} fill="#f4f3ee" />
      <path d={LAKES} fill="#a9d3ee" />
      <path d={STATES} fill="none" stroke="#c9c7bd" strokeWidth={line} />
    </>
  );
});

/** The biggest places in view, with room between their names. Only up close, where the outline alone says little. */
function towns(region: Region, w: number, h: number, mid: number) {
  if (region.longitudeDelta > 9) return [];
  const boxes: [number, number, number][] = [], out: { name: string; x: number; y: number }[] = [];
  for (const name of CITY_NAMES) {
    const [latitude, longitude] = CITIES[name];
    if (Math.abs(longitude - region.longitude) > region.longitudeDelta * 0.6) continue;
    const q = project({ latitude, longitude }, region, w), y = q.y + mid, short = name.split(',')[0], long = short.length * 6.4 + 14;
    if (y < 6 || y > h - 6 || boxes.some(([bx, by, bw]) => Math.abs(by - y) < 22 && q.x < bx + bw + 8 && q.x + long + 8 > bx)) continue;
    boxes.push([q.x, y, long]); out.push({ name: short, x: q.x, y });
    if (out.length > 26) break;
  }
  return out;
}

/** A drawn map that can be dragged and zoomed, for trying the app in a browser. Only .web files use it. The iPhone app has Apple Maps instead. */
export function WebMap({ region, onRegion, w, h, mid = h / 2, label, lines, children }: {
  region: Region; onRegion: (r: Region) => void; w: number; h: number; /** How far down the middle of the region is */ mid?: number; label: string;
  lines?: (xy: (p: LatLon) => { x: number; y: number }) => ReactNode; children?: (xy: (p: LatLon) => { x: number; y: number }) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), held = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(false);
  const now = useRef(region);
  now.current = region;
  const set = (r: Region) => { now.current = r; onRegion(r); };
  const from = (x: number, y: number) => { const b = box.current!.getBoundingClientRect(); return [x - b.left - w / 2, y - b.top - mid] as const; };
  const k = (w / region.longitudeDelta) * (360 / 20000), o = project({ latitude: 0, longitude: -180 }, region, w);
  const xy = (p: LatLon) => { const q = project(p, region, w); return { x: q.x, y: q.y + mid }; };
  const names = useMemo(() => towns(region, w, h, mid), [region, w, h, mid]);
  const down = (e: Point) => { held.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (held.current.size === 1) moved.current = false; };
  const move = (e: Point) => {
    const was = held.current.get(e.pointerId);
    if (!was) return;
    const dx = e.clientX - was.x, dy = e.clientY - was.y;
    // A tap on a pin can wobble a little before it counts as a drag.
    if (!moved.current && held.current.size === 1 && Math.hypot(dx, dy) < 5) return;
    if (!moved.current) { moved.current = true; box.current?.setPointerCapture(e.pointerId); }
    const other = [...held.current].find(([id]) => id !== e.pointerId)?.[1];
    held.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!other) return set(shift(now.current, dx, dy, w));
    const before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
    if (before > 0 && after > 0) set(zoom(now.current, before / after, ...from((e.clientX + other.x) / 2, (e.clientY + other.y) / 2), w));
  };
  const up = (e: Point) => { held.current.delete(e.pointerId); };
  return (
    <div
      ref={box} role="group" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (!moved.current) up(e); }}
      onWheel={(e) => set(zoom(now.current, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.006), ...from(e.clientX, e.clientY), w))}
      style={{ position: 'absolute', inset: 0, background: '#a9d3ee', overflow: 'hidden', touchAction: 'none', cursor: 'grab', userSelect: 'none' }}>
      <svg width={w} height={h} style={{ position: 'absolute' }}>
        <g transform={`translate(${o.x} ${o.y + mid - 10000 * k}) scale(${k})`}><Outline line={1 / k} /></g>
        {names.map((t) => (
          <g key={`${t.name}${Math.round(t.x)}`} fontFamily="system-ui, sans-serif" fontSize="11">
            <circle cx={t.x} cy={t.y} r="2.5" fill="#8d8b80" />
            <text x={t.x + 6} y={t.y + 4} fill="#6b695f" stroke="#f4f3ee" strokeWidth="3" paintOrder="stroke">{t.name}</text>
          </g>
        ))}
        {lines?.(xy)}
      </svg>
      {children?.(xy)}
    </div>
  );
}
