// Map widget: districts (or any ZIP-coded rows) as bubbles on an outline of the lower 48. A prototype stand-in with no map
// library: the ZIP lookup gives latitude and longitude (qr_app.zip_location) and a hand-drawn outline gives the shape. The
// approved-library proposal (react-simple-maps with us-atlas, no tiles) is in the Prompt 3 report.

import { useMemo, useState } from 'react';
import { formatNumber, type NumberFormatId } from '../engine/widget';
import type { MapPoint } from '../workspace/widgetData';

// [longitude, latitude], clockwise from the northwest corner. Coarse on purpose.
const OUTLINE: Array<[number, number]> = [
  [-124.7, 48.4], [-123.0, 48.4], [-122.8, 49.0], [-95.2, 49.0], [-94.6, 48.7], [-93.0, 48.6], [-91.4, 48.1], [-89.6, 48.0], [-88.4, 48.3], [-84.9, 46.9],
  [-84.5, 46.5], [-83.6, 46.1], [-82.5, 45.3], [-82.1, 43.6], [-82.5, 42.6], [-83.1, 42.0], [-83.5, 41.7], [-81.0, 41.9], [-79.0, 42.8], [-79.0, 43.3],
  [-76.5, 43.6], [-76.3, 44.2], [-74.9, 45.0], [-71.5, 45.0], [-70.4, 45.8], [-69.2, 47.4], [-67.8, 47.1], [-67.0, 44.8], [-70.2, 43.6], [-70.7, 42.7],
  [-70.0, 41.8], [-71.0, 41.5], [-73.7, 40.9], [-74.0, 40.5], [-74.0, 39.5], [-75.5, 38.5], [-75.9, 37.0], [-76.0, 35.4], [-75.5, 35.2], [-77.0, 34.5],
  [-79.0, 33.5], [-80.9, 32.0], [-81.4, 30.7], [-80.5, 28.5], [-80.0, 26.8], [-80.4, 25.2], [-81.2, 25.2], [-81.8, 26.3], [-82.8, 27.8], [-82.8, 29.0],
  [-83.8, 29.9], [-85.2, 29.7], [-86.5, 30.4], [-88.0, 30.2], [-89.5, 30.2], [-89.2, 29.0], [-90.5, 29.1], [-92.0, 29.6], [-93.8, 29.7], [-94.8, 29.3],
  [-96.5, 28.3], [-97.4, 27.4], [-97.2, 25.9], [-98.5, 26.1], [-99.5, 27.5], [-100.8, 29.3], [-102.4, 29.8], [-103.2, 29.0], [-104.5, 29.6], [-106.5, 31.8],
  [-108.2, 31.8], [-108.2, 31.3], [-111.0, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.5, 34.0], [-120.6, 34.6], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.5],
  [-124.4, 40.4], [-124.1, 43.0], [-124.0, 46.2],
];

const W = 960;
const H = 560;
const LON0 = -125.5;
const LON1 = -66.5;
const LAT0 = 24;
const LAT1 = 49.8;
const K = Math.cos((37 * Math.PI) / 180);
const spanX = (LON1 - LON0) * K;
const spanY = LAT1 - LAT0;
const scale = Math.min(W / spanX, H / spanY);
const offX = (W - spanX * scale) / 2;
const offY = (H - spanY * scale) / 2;
const project = (lon: number, lat: number): [number, number] => [offX + (lon - LON0) * K * scale, offY + (LAT1 - lat) * scale];

const outlinePath = OUTLINE.map(([lon, lat], i) => `${i ? 'L' : 'M'}${project(lon, lat).map((n) => n.toFixed(1)).join(',')}`).join(' ') + ' Z';

export function MapView({ points, missing, format, color = '#4F46E5', valueLabel, onSelect }: {
  points: MapPoint[];
  missing: number;
  format: NumberFormatId;
  color?: string;
  valueLabel: string;
  onSelect?: (p: MapPoint) => void;
}) {
  const [hover, setHover] = useState<MapPoint | null>(null);
  const max = useMemo(() => Math.max(1, ...points.map((p) => p.value)), [points]);
  const radius = (v: number) => 5 + 22 * Math.sqrt(Math.max(0, v) / max);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Map of ${points.length} ZIP codes, bubble size shows ${valueLabel}`} className="w-full rounded-lg bg-slate-50">
        <path d={outlinePath} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.2} strokeLinejoin="round" />
        {[...points].sort((a, b) => b.value - a.value).map((p) => {
          const [x, y] = project(p.lon, p.lat);
          return (
            <circle
              key={p.zip}
              cx={x} cy={y} r={radius(p.value)} fill={color} fillOpacity={0.45} stroke={color} strokeWidth={1.5}
              tabIndex={0}
              role="button"
              aria-label={`${p.city}, ${p.state} ${p.zip}: ${formatNumber(p.value, format)}`}
              onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p)} onBlur={() => setHover(null)}
              onClick={() => onSelect?.(p)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(p); } }}
              style={{ cursor: onSelect ? 'pointer' : 'default' }}
            />
          );
        })}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute left-4 top-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] shadow-lg">
          <p className="font-semibold text-slate-900">{hover.city}, {hover.state} {hover.zip}</p>
          <p className="text-slate-600">{valueLabel}: <span className="font-semibold text-slate-900">{formatNumber(hover.value, format)}</span></p>
        </div>
      )}
      {missing > 0 && <p className="mt-2 text-[12px] text-slate-600">{missing} {missing === 1 ? 'ZIP code has' : 'ZIP codes have'} no coordinates in the prototype's ZIP lookup and {missing === 1 ? 'is' : 'are'} not shown.</p>}
    </div>
  );
}
