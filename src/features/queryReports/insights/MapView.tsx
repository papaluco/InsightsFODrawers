// Map widget: districts (or any ZIP-coded rows) as bubbles on a real map of the US states. react-simple-maps draws the states from
// us-atlas (TopoJSON, no tiles, no keys); the ZIP lookup (qr_app.zip_location) gives each bubble's latitude and longitude.
// The Albers USA projection puts Alaska and Hawaii in insets.

import { useMemo, useState } from 'react';
import { ComposableMap, Geographies, Geography, useMapContext } from 'react-simple-maps';
import statesTopology from 'us-atlas/states-10m.json';
import { formatNumber, type NumberFormatId } from '../engine/widget';
import type { MapPoint } from '../workspace/widgetData';

const W = 960;
const H = 560;

/** The bubbles, projected with the map's own projection. A point outside the map (no coordinates inside the US) is skipped. */
function Bubbles({ points, radius, color, format, valueLabel, onSelect, onHover }: {
  points: MapPoint[];
  radius: (v: number) => number;
  color: string;
  format: NumberFormatId;
  valueLabel: string;
  onSelect?: (p: MapPoint) => void;
  onHover: (p: MapPoint | null) => void;
}) {
  const { projection } = useMapContext();
  return (
    <g>
      {[...points].sort((a, b) => b.value - a.value).map((p) => {
        const xy = projection([p.lon, p.lat]);
        if (!xy) return null;
        return (
          <circle
            key={p.zip}
            cx={xy[0]} cy={xy[1]} r={radius(p.value)} fill={color} fillOpacity={0.45} stroke={color} strokeWidth={1.5}
            tabIndex={0}
            role="button"
            aria-label={`${p.label ? `${p.label}, ` : ''}${p.city}, ${p.state} ${p.zip}: ${formatNumber(p.value, format)}`}
            onMouseEnter={() => onHover(p)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(p)} onBlur={() => onHover(null)}
            onClick={() => onSelect?.(p)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(p); } }}
            style={{ cursor: onSelect ? 'pointer' : 'default' }}
          >
            <title>{`${p.label ? `${p.label} · ` : ''}${p.city}, ${p.state} ${p.zip}: ${valueLabel} ${formatNumber(p.value, format)}`}</title>
          </circle>
        );
      })}
    </g>
  );
}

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
      <div role="img" aria-label={`Map of ${points.length} ZIP codes, bubble size shows ${valueLabel}`} className="overflow-hidden rounded-lg bg-slate-50">
        <ComposableMap projection="geoAlbersUsa" width={W} height={H} style={{ width: '100%', height: 'auto' }}>
          <Geographies geography={statesTopology as never}>
            {({ geographies }) => geographies.map((g) => (
              <Geography key={g.rsmKey} geography={g} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} style={{ outline: 'none' }} />
            ))}
          </Geographies>
          <Bubbles points={points} radius={radius} color={color} format={format} valueLabel={valueLabel} onSelect={onSelect} onHover={setHover} />
        </ComposableMap>
      </div>
      {hover && (
        <div className="pointer-events-none absolute left-4 top-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] shadow-lg">
          {hover.label && <p className="font-semibold text-slate-900">{hover.label}</p>}
          <p className={hover.label ? 'text-slate-700' : 'font-semibold text-slate-900'}>ZIP {hover.zip} · {hover.city}, {hover.state}</p>
          <p className="text-slate-600">{valueLabel}: <span className="font-semibold text-slate-900">{formatNumber(hover.value, format)}</span></p>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2 text-[12px] text-slate-700" aria-label="Bubble size legend">
        <span className="font-semibold">Bubble size: {valueLabel}</span>
        {[0.25, 0.5, 1].map((f) => (
          <span key={f} className="flex items-end gap-1.5">
            <svg width={radius(max * f) * 2 + 2} height={radius(max * f) * 2 + 2} aria-hidden><circle cx={radius(max * f) + 1} cy={radius(max * f) + 1} r={radius(max * f)} fill={color} fillOpacity={0.45} stroke={color} strokeWidth={1.5} /></svg>
            {formatNumber(max * f, format)}
          </span>
        ))}
      </div>
      {missing > 0 && <p className="mt-2 text-[12px] text-slate-600">{missing} {missing === 1 ? 'ZIP code has' : 'ZIP codes have'} no coordinates in the prototype's ZIP lookup and {missing === 1 ? 'is' : 'are'} not shown.</p>}
    </div>
  );
}
