import { contours } from 'd3-contour';
import type { MouseEvent } from 'react';
import { useObservatoryStore } from '../store/observatoryStore';
import { Icon } from './Icon';

export function TransectProfilePanel() {
  const profile = useObservatoryStore((state) => state.transectProfile);
  const points = useObservatoryStore((state) => state.transectPoints);
  const verticalExaggeration = useObservatoryStore((state) => state.verticalExaggeration);
  const setVerticalExaggeration = useObservatoryStore((state) => state.setVerticalExaggeration);
  const clearTransect = useObservatoryStore((state) => state.clearTransect);
  const setActiveTool = useObservatoryStore((state) => state.setActiveTool);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const setTransectCursor = useObservatoryStore(
    (state) => state.setTransectCursor,
  );
  const mode = useObservatoryStore((state) => state.mode);

  if (mode === 'xray' || (!profile && points.length === 0)) return null;
  const samples = profile?.samples ?? [];
  const width = 960;
  const height = 190;
  const maxDistance = Math.max(profile?.lengthKm ?? 1, 1);
  const maxDepth = 6371;
  const depthBands = [
    { label: 'Crust', top: 0, bottom: 70, color: '#7f8177' },
    { label: 'Upper mantle', top: 70, bottom: 410, color: '#503020' },
    { label: 'Transition', top: 410, bottom: 660, color: '#8e5425' },
    { label: 'Lower mantle', top: 660, bottom: 2890, color: '#6b2e18' },
    { label: 'Outer core', top: 2890, bottom: 5150, color: '#c64a10' },
    { label: 'Inner core', top: 5150, bottom: 6371, color: '#ffc56a' },
  ];
  const boundaries = [
    { depth: 410, label: '410' },
    { depth: 660, label: '660' },
    { depth: 2890, label: 'CMB 2890' },
    { depth: 5150, label: 'ICB 5150' },
    { depth: 6371, label: '6371 km' },
  ];
  const gridValues = samples.length
    ? samples.flatMap((sample) => Array.from({ length: 18 }, (_, depthIndex) => sample.temperatureC - depthIndex * 21 + Math.sin(depthIndex + sample.distanceKm * 0.01) * 18))
    : [];
  const contourLines = samples.length
    ? contours()
        .size([samples.length, 18])
        .thresholds([90, 180, 270, 360, 450])(gridValues)
    : [];
  const updateCursor = (event: MouseEvent<SVGSVGElement>) => {
    if (!samples.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width),
    );
    const sample =
      samples[Math.min(samples.length - 1, Math.round(ratio * (samples.length - 1)))];
    setTransectCursor({
      longitude: sample.longitude,
      latitude: sample.latitude,
    });
  };

  return (
    <section className="transect-panel" aria-label="Transect profile">
      <div className="transect-toolbar">
        <div>
          <span>Transect builder</span>
          <strong>{profile ? `${profile.lengthKm.toFixed(0)} km / ${samples.length} samples` : `${points.length} point${points.length === 1 ? '' : 's'} placed`}</strong>
        </div>
        <label>
          Vertical exaggeration
          <input type="range" min="1" max="8" step="0.5" value={verticalExaggeration} onChange={(event) => setVerticalExaggeration(Number(event.currentTarget.value))} />
          <span>{verticalExaggeration.toFixed(1)}x</span>
        </label>
        <button onClick={() => setActiveTool('transect')}>
          <Icon name="transect" />
          Draw transect
        </button>
        <button onClick={() => setSelected({ type: 'transect', id: profile?.id ?? 'active' })} disabled={!profile}>
          Inspect
        </button>
        <button onClick={clearTransect}>
          <Icon name="reset" />
          Reset
        </button>
      </div>
      <svg
        className="transect-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Synthetic distance-depth transect profile"
        onMouseMove={updateCursor}
        onMouseLeave={() => setTransectCursor(null)}
      >
        <rect x="0" y="0" width={width} height={height} fill="rgba(13,17,20,.82)" />
        {depthBands.map((band) => {
          const y = profileDepthY(band.top, height);
          const bottom = profileDepthY(band.bottom, height);
          return (
            <g key={band.label}>
              <rect
                x="0"
                y={y}
                width={width}
                height={Math.max(1, bottom - y)}
                fill={band.color}
                opacity=".14"
              />
              <text x="8" y={Math.min(height - 4, y + 10)} fill="#aeb8b9" fontSize="8">
                {band.label}
              </text>
            </g>
          );
        })}
        {samples.map((sample, index) => {
          const x = (sample.distanceKm / maxDistance) * width;
          const topoY = 38 - sample.topographyKm * 6;
          const bathY = 38 + sample.bathymetryKm * 5;
          const mohoY = profileDepthY(
            Math.min(maxDepth, sample.mohoKm * verticalExaggeration),
            height,
          );
          const slabY = profileDepthY(
            Math.min(maxDepth, sample.slabKm * verticalExaggeration),
            height,
          );
          return (
            <g key={index}>
              <line x1={x} x2={x} y1={topoY} y2={height - 16} stroke="rgba(255,255,255,.035)" />
              <circle cx={x} cy={topoY} r="1.5" fill="#B8F26D" opacity=".72" />
              <circle cx={x} cy={bathY} r="1.2" fill="#55E6E0" opacity=".5" />
              <circle cx={x} cy={mohoY} r="1.3" fill="#E7E2D8" opacity=".5" />
              <circle cx={x} cy={slabY} r={Math.min(4, 1 + sample.hypocenters / 3)} fill="#E84A5F" opacity={sample.hypocenters ? 0.65 : 0.08} />
              {sample.boreholeIds.length > 0 && <rect x={x - 1.5} y="34" width="3" height="76" fill="#FF6B35" opacity=".72" />}
            </g>
          );
        })}
        {contourLines.map((contour, index) => (
          <path key={index} d={contourToPath(contour.coordinates, width, height, samples.length, 18)} fill="none" stroke="#55E6E0" strokeOpacity=".25" strokeWidth=".9" />
        ))}
        {boundaries.map((boundary) => {
          const y = profileDepthY(boundary.depth, height);
          return (
            <g key={boundary.depth}>
              <line
                x1="0"
                x2={width}
                y1={y}
                y2={y}
                stroke={boundary.depth >= 2890 ? '#ff9a3c' : '#d7e83e'}
                strokeOpacity=".42"
                strokeWidth=".7"
                strokeDasharray="4 4"
              />
              <text x={width - 8} y={y - 3} textAnchor="end" fill="#c7cecd" fontSize="8">
                {boundary.label}
              </text>
            </g>
          );
        })}
        <line x1="0" x2={width} y1="38" y2="38" stroke="rgba(231,226,216,.5)" />
        <text x="12" y="24" fill="#E7E2D8" fontSize="12">
          topography / bathymetry / Moho / slab / hypocenters / boreholes
        </text>
      </svg>
    </section>
  );
}

function profileDepthY(depthKm: number, height: number): number {
  const top = 38;
  const bottom = height - 10;
  const ratio = Math.sqrt(Math.max(0, Math.min(1, depthKm / 6371)));
  return top + ratio * (bottom - top);
}

function contourToPath(coordinates: number[][][][], width: number, height: number, nx: number, ny: number): string {
  return coordinates
    .flatMap((polygon) =>
      polygon.map((ring) =>
        ring
          .map(([x, y], index) => {
            const px = (x / Math.max(1, nx - 1)) * width;
            const py = 44 + (y / Math.max(1, ny - 1)) * (height - 62);
            return `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`;
          })
          .join(' '),
      ),
    )
    .join(' ');
}
