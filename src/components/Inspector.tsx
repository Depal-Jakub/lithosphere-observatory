import type { CSSProperties, ReactNode } from 'react';
import type { Borehole, EarthquakeEvent, ObservatoryData, PlateBoundary, SelectedObject, SeismicStation } from '../types';
import { layers } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';
import { formatCoord, haversineKm, wrapLongitude } from '../utils/coordinates';
import { publicAsset } from '../utils/publicAsset';
import { LAYER_BY_ID, type GeologicalLayerId } from '../scene/earth/layerModel';
import { MiniSignal, ParameterTable } from './common';
import { Icon } from './Icon';

interface InspectorProps {
  data: ObservatoryData;
  filteredEvents: EarthquakeEvent[];
}

export function Inspector({ data, filteredEvents }: InspectorProps) {
  const selected = useObservatoryStore((state) => state.selected);
  const tab = useObservatoryStore((state) => state.inspectorTab);
  const setTab = useObservatoryStore((state) => state.setInspectorTab);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const setCameraPreset = useObservatoryStore((state) => state.setCameraPreset);
  const startWave = useObservatoryStore((state) => state.startWave);
  const stopWave = useObservatoryStore((state) => state.stopWave);
  const wave = useObservatoryStore((state) => state.wave);
  const setBoreholeDescent = useObservatoryStore((state) => state.setBoreholeDescent);
  const setBoreholeDepth = useObservatoryStore((state) => state.setBoreholeDepth);
  const boreholeDescent = useObservatoryStore((state) => state.boreholeDescent);
  const saveToUrl = useObservatoryStore((state) => state.saveToUrl);
  const setExportOpen = useObservatoryStore((state) => state.setExportOpen);
  const selection = resolveSelection(selected, data);

  return (
    <aside className="inspector" aria-label="Dynamic inspector">
      <div className="inspector-title">
        <span>Inspector</span>
        <button onClick={() => setSelected(null)} disabled={!selected}>
          Clear
        </button>
      </div>
      <div className="tabs" role="tablist" aria-label="Inspector tabs">
        {(['overview', 'signals', 'context', 'method'] as const).map((item) => (
          <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="inspector-scroll">
          {selection ? (
            <>
              {selection.kind === 'earthquake' && selection.event ? (
                <EarthquakeOverview
                  event={selection.event}
                  events={filteredEvents}
                  boundaries={data.plates.boundaries}
                  stations={data.stations.stations}
                  onSelect={(event) => setSelected({ type: 'earthquake', id: event.id })}
                  onWave={() => selection.event && startWave(selection.event.id)}
                  onStop={stopWave}
                  waveActive={wave.active && wave.eventId === selection.event.id}
                  onFocus={() => setCameraPreset('earthquake')}
                  onSave={saveToUrl}
                />
              ) : (
                <>
                  <div className="selection-header">
                    <span className={`object-kind ${selection.kind}`}>{selection.kind}</span>
                    <h2>{selection.title}</h2>
                  </div>
                  <ParameterTable rows={selection.rows} />
                </>
              )}
              {selection.kind === 'borehole' && selection.borehole && (
                <BoreholeInspector
                  borehole={selection.borehole}
                  active={boreholeDescent.active}
                  depthKm={boreholeDescent.depthKm}
                  onToggle={(active) => setBoreholeDescent(active)}
                  onDepth={setBoreholeDepth}
                  onInterval={(intervalId) => selection.borehole && setSelected({ type: 'lithology', boreholeId: selection.borehole.id, intervalId })}
                />
              )}
              {selection.kind === 'station' && selection.station && <StationInspector station={selection.station} event={currentEvent(data, wave.eventId)} />}
              {selection.kind === 'transect' && data && <TransectSummary />}
              {selection.kind === 'fieldSample' && <p className="method-note">Probe value is sampled from the local synthetic anomaly volume.</p>}
            </>
          ) : (
            <EmptyInspector data={data} filteredEvents={filteredEvents} />
          )}
        </div>
      )}

      {tab === 'signals' && (
        <div className="inspector-scroll">
          <h2>Station Comparison</h2>
          <StationComparison />
          <h2>Wave Legend</h2>
          <ParameterTable
            rows={[
              ['P-wave', <span className="legend-cyan">Fast compressional path</span>],
              ['S-wave', <span className="legend-orange">Shear path, simplified shadow zone</span>],
              ['Surface', <span className="legend-lime">Surface-guided wavefront</span>],
              ['Clock', `${wave.elapsedSeconds.toFixed(1)} s`],
            ]}
          />
        </div>
      )}

      {tab === 'context' && (
        <div className="inspector-scroll">
          <h2>Layer Context</h2>
          {layers.slice(2).map((layer) => (
            <section className="thin-section" key={layer.id}>
              <div>
                <span className="layer-swatch" style={{ background: layer.color }} />
                <strong>{layer.name}</strong>
              </div>
              <p>{layer.description}</p>
              <code>
                {layer.depthRangeKm[0]}-{layer.depthRangeKm[1]} km
              </code>
            </section>
          ))}
        </div>
      )}

      {tab === 'method' && (
        <div className="inspector-scroll">
          <h2>Method</h2>
          <p className="method-note">
            LITHOSPHERE separates catalog observations, interpretive models, and schematic simulation layers. Stored coordinate digits are never presented as a global accuracy claim.
          </p>
          <ParameterTable
            rows={[
              ['Earth radius', '6371 km'],
              ['Surface color', 'NASA Blue Marble · 5400 × 2700 visual context'],
              ['Relief shading', 'GEBCO_2024 WMS · 2048 × 1024 derived image'],
              ['Relief source grid', '15 arc-sec; heterogeneous accuracy'],
              ['Crust display', '115 km when Exaggerated; data values remain physical'],
              ['Borehole display', 'Trajectory depth 14x; inspector values remain physical'],
              ['410 / 660', 'Canonical schematic depths; real discontinuities vary'],
              ['Core-mantle boundary', 'Canonical 2890 km depth / 3481 km radius'],
              ['Inner core radius', 'Canonical 1221 km'],
              ['P-wave model', 'Piecewise radial velocity approximation'],
              ['S-wave model', 'Zero velocity in liquid outer core'],
              ['Seismograms', 'Seeded synthetic P, S, and surface pulses'],
              ['Plate boundaries', `${data.plates.metadata.version} · interpretive model`],
              ['Boundary steps', `${data.plates.metadata.sourceFeatureCount.toLocaleString('en-US')} source steps`],
              ['Render resampling', `≤ ${data.plates.metadata.renderResamplingKm} km geodesic step`],
              ['Boundary accuracy', 'No global uncertainty supplied; not 10 m'],
              ['Earthquakes', `${data.earthquakes.metadata.version} · observational catalog`],
              ['Stations', `${data.stations.metadata.version} · observational metadata`],
              ['Field volume', 'Deterministic anomaly isosurfaces; not tomography'],
              ['Events', data.earthquakes.events.length.toLocaleString('en-US')],
              ['Boundaries', data.plates.boundaries.length],
              ['Boreholes', data.boreholes.boreholes.length],
              ['Volume samples', data.volumeValues.length.toLocaleString('en-US')],
              ['Renderer', 'Single WebGL2 canvas, ACES tone mapping'],
            ]}
          />
          <div className="button-row">
            <button onClick={() => setExportOpen(true)}>
              <Icon name="export" />
              Export PNG
            </button>
            <button onClick={saveToUrl}>
              <Icon name="target" />
              Save URL
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

type ResolvedSelection = {
  kind: string;
  title: string;
  rows: Array<[string, ReactNode]>;
  event?: EarthquakeEvent;
  boundary?: PlateBoundary;
  borehole?: Borehole;
  station?: SeismicStation;
};

function resolveSelection(selected: SelectedObject, data: ObservatoryData): ResolvedSelection | null {
  if (!selected) return null;
  if (selected.type === 'earthquake') {
    const event = data.earthquakes.events.find((item) => item.id === selected.id);
    if (!event) return null;
    return {
      kind: 'earthquake' as const,
      title: event.id,
      event,
      rows: [
        ['Magnitude', <strong className="value-hot">Mw {event.magnitude.toFixed(1)}</strong>],
        ['Depth', `${event.depthKm.toFixed(1)} km`],
        ['Location', `${formatCoord(event.latitude, 'lat')} ${formatCoord(event.longitude, 'lon')}`],
        ['Time', event.timestamp.replace('T', ' ').replace('.000Z', ' UTC')],
        ['Mechanism', event.mechanism],
        ['Nearest PB2002', `${event.plateBoundaryDistanceKm.toFixed(1)} km (derived)`],
        ['Catalog status', event.catalogStatus],
      ],
    };
  }
  if (selected.type === 'layer') {
    const layer = LAYER_BY_ID[selected.id as GeologicalLayerId];
    if (!layer) return null;
    return {
      kind: 'layer' as const,
      title: layer.label,
      rows: [
        ['Depth range', `${layer.topDepthKm}-${layer.bottomDepthKm} km`],
        ['Outer radius', `${(layer.physicalOuterRadius * 6371).toFixed(0)} km`],
        ['Inner radius', `${(layer.physicalInnerRadius * 6371).toFixed(0)} km`],
        ['Display scale', layer.id === 'surface' ? '115 km exaggerated crust' : 'Physical'],
        ['Material', layer.description],
      ],
    };
  }
  if (selected.type === 'boundary') {
    const boundary = data.plates.boundaries.find((item) => item.id === selected.id);
    if (!boundary) return null;
    return {
      kind: 'boundary' as const,
      title: boundary.name,
      boundary,
      rows: boundaryRows(boundary),
    };
  }
  if (selected.type === 'plate') {
    const plate = data.plates.plates.find((item) => item.id === selected.id);
    if (!plate) return null;
    return {
      kind: 'plate' as const,
      title: plate.name,
      rows: [
        [
          'Motion',
          plate.motion
            ? `${plate.motion.speedMmYr.toFixed(1)} mm/yr @ ${plate.motion.azimuthDeg}°`
            : 'Not exposed by this PB2002 layer',
        ],
        ['Center', `${formatCoord(plate.center.latitude, 'lat')} ${formatCoord(plate.center.longitude, 'lon')}`],
        ['Uncertainty', plate.confidence === null ? 'Not specified globally' : plate.confidence.toFixed(2)],
      ],
    };
  }
  if (selected.type === 'station') {
    const station = data.stations.stations.find((item) => item.id === selected.id);
    if (!station) return null;
    return {
      kind: 'station' as const,
      title: `${station.id} / ${station.name}`,
      station,
      rows: [
        ['Network', station.network],
        ['Location', `${formatCoord(station.latitude, 'lat')} ${formatCoord(station.longitude, 'lon')}`],
      ],
    };
  }
  if (selected.type === 'borehole') {
    const borehole = data.boreholes.boreholes.find((item) => item.id === selected.id);
    if (!borehole) return null;
    return {
      kind: 'borehole' as const,
      title: `${borehole.id} / ${borehole.name}`,
      borehole,
      rows: [
        ['Region', borehole.region],
        ['Max depth', `${borehole.maxDepthKm.toFixed(2)} km`],
        ['Path', borehole.deviated ? 'deviated' : 'vertical'],
        ['Intervals', borehole.intervals.length],
        ['Collar', `${formatCoord(borehole.collar.latitude, 'lat')} ${formatCoord(borehole.collar.longitude, 'lon')}`],
      ],
    };
  }
  if (selected.type === 'lithology') {
    const borehole = data.boreholes.boreholes.find((item) => item.id === selected.boreholeId);
    const interval = borehole?.intervals.find((item) => item.id === selected.intervalId);
    if (!borehole || !interval) return null;
    return {
      kind: 'lithology' as const,
      title: interval.lithology,
      rows: [
        ['Borehole', borehole.id],
        ['Interval', `${interval.fromKm.toFixed(2)}-${interval.toKm.toFixed(2)} km`],
        ['Temperature', `${interval.temperatureC.toFixed(1)} °C`],
        ['Porosity', `${interval.porosityPct.toFixed(1)} %`],
        ['Conductivity', `${interval.conductivityWmK.toFixed(2)} W/mK`],
        ['Quality', interval.qualityFlag],
      ],
    };
  }
  if (selected.type === 'fieldSample') {
    return {
      kind: 'fieldSample' as const,
      title: 'Volume probe',
      rows: [
        ['Longitude', formatCoord(selected.longitude, 'lon')],
        ['Latitude', formatCoord(selected.latitude, 'lat')],
        ['Depth', `${selected.depthKm.toFixed(1)} km`],
        ['Anomaly', `${selected.value.toFixed(1)} °C`],
      ],
    };
  }
  if (selected.type === 'transect') {
    return {
      kind: 'transect' as const,
      title: 'Active transect',
      rows: [['Status', 'Profile generated']],
    };
  }
  if (selected.type === 'measurement') {
    return {
      kind: 'measurement' as const,
      title: 'Great-circle measurement',
      rows: [
        ['Distance', `${selected.distanceKm.toFixed(1)} km`],
        [
          'Start',
          `${formatCoord(selected.start.latitude, 'lat')} ${formatCoord(selected.start.longitude, 'lon')}`,
        ],
        [
          'End',
          `${formatCoord(selected.end.latitude, 'lat')} ${formatCoord(selected.end.longitude, 'lon')}`,
        ],
      ],
    };
  }
  return null;
}

function boundaryRows(boundary: PlateBoundary): Array<[string, ReactNode]> {
  return [
    ['Type', boundary.type],
    ['PB2002 class', `${boundary.sourceClass} · ${boundary.sourceBoundaryType}`],
    ['Plates', `${boundary.plateA.toUpperCase()} / ${boundary.plateB.toUpperCase()}`],
    ['Relative velocity', `${boundary.speedMmYr.toFixed(1)} mm/yr`],
    ['Velocity azimuth', `${boundary.movementVector.azimuthDeg.toFixed(1)}°`],
    ['Source steps', boundary.sourceStepCount],
    ['Source length', `${boundary.sourceLengthKm.toFixed(1)} km`],
    ['Uncertainty', 'Not specified globally; model boundary'],
  ];
}

function EarthquakeOverview({
  event,
  events,
  boundaries,
  stations,
  onSelect,
  onWave,
  onStop,
  waveActive,
  onFocus,
  onSave,
}: {
  event: EarthquakeEvent;
  events: EarthquakeEvent[];
  boundaries: PlateBoundary[];
  stations: SeismicStation[];
  onSelect: (event: EarthquakeEvent) => void;
  onWave: () => void;
  onStop: () => void;
  waveActive: boolean;
  onFocus: () => void;
  onSave: () => void;
}) {
  const comparisonStations = stations.slice(0, 5);

  return (
    <div className="earthquake-overview">
      <ParameterTable
        rows={[
          ['Event ID', event.id],
          ['Origin time', event.timestamp.replace('T', ' ').replace('Z', ' UTC')],
          ['Location', `${formatCoord(event.latitude, 'lat')} ${formatCoord(event.longitude, 'lon')}`],
          ['Depth', `${event.depthKm.toFixed(1)} km`],
          ['Magnitude', `Mw ${event.magnitude.toFixed(1)}`],
          ['Type', 'Earthquake'],
        ]}
      />
      <section className="inspector-section">
        <h3>Location Map</h3>
        <LocationMap
          event={event}
          boundaries={boundaries}
          stations={stations}
        />
      </section>
      <section className="inspector-section event-parameters">
        <h3>Event Parameters</h3>
        <div className="event-parameter-grid">
          <table>
            <tbody>
              <tr>
                <th>Magnitude</th>
                <td>Mw</td>
                <td>{event.magnitude.toFixed(1)}</td>
              </tr>
              <tr>
                <th>Depth</th>
                <td>km</td>
                <td>{event.depthKm.toFixed(1)}</td>
              </tr>
              <tr>
                <th>Magnitude type</th>
                <td />
                <td>{event.magnitudeType.toUpperCase()}</td>
              </tr>
              <tr>
                <th>Mechanism</th>
                <td />
                <td>{event.mechanism === 'unreported' ? 'Not reported' : event.mechanism}</td>
              </tr>
              <tr>
                <th>Azimuthal gap</th>
                <td>°</td>
                <td>{event.quality.azimuthalGapDeg?.toFixed(0) ?? '—'}</td>
              </tr>
              <tr>
                <th>RMS Residual</th>
                <td>s</td>
                <td>{event.quality.rmsSeconds?.toFixed(2) ?? '—'}</td>
              </tr>
              <tr>
                <th># Stations</th>
                <td />
                <td>{event.quality.stationCount ?? '—'}</td>
              </tr>
              <tr>
                <th>Quality</th>
                <td />
                <td>{event.catalogStatus}</td>
              </tr>
            </tbody>
          </table>
          <div className="focal-mechanism-wrap mechanism-unavailable" aria-label="Focal mechanism not reported in catalog summary">
            <span>MT</span>
            <div className="focal-mechanism">
              <b>N/A</b>
            </div>
            <span>USGS</span>
          </div>
        </div>
      </section>
      <section className="inspector-section station-trace-section">
        <h3>Station Comparison (Mw {event.magnitude.toFixed(1)})</h3>
        <div className="station-trace-table">
          <div className="station-trace-head">
            <span>Station</span>
            <span>Dist. °</span>
            <span>P arr (s)</span>
            <span>S arr (s)</span>
            <span>Trace</span>
          </div>
          {comparisonStations.map((station, index) => {
            const distanceKm = haversineKm(event, station);
            return (
              <div className="station-trace-row" key={station.id}>
                <strong>{station.id}</strong>
                <span>{(distanceKm / 111.2).toFixed(1)}</span>
                <span>{(distanceKm / 8.1).toFixed(1)}</span>
                <span>{(distanceKm / 4.55).toFixed(1)}</span>
                <svg viewBox="0 0 118 22" aria-hidden="true">
                  <path d={stationTracePath(index)} className="station-trace-p" />
                  <path d={stationTracePath(index + 5)} className="station-trace-s" />
                </svg>
              </div>
            );
          })}
        </div>
      </section>
      <EarthquakeActions
        event={event}
        events={events}
        onSelect={onSelect}
        onWave={onWave}
        onStop={onStop}
        waveActive={waveActive}
        onFocus={onFocus}
        onSave={onSave}
      />
    </div>
  );
}

function LocationMap({
  event,
  boundaries,
  stations,
}: {
  event: EarthquakeEvent;
  boundaries: PlateBoundary[];
  stations: SeismicStation[];
}) {
  const latitudeScale = Math.max(
    0.42,
    Math.cos((event.latitude * Math.PI) / 180),
  );
  const halfLatitude = 25;
  const halfLongitude = Math.min(76, 38 / latitudeScale);
  const project = (longitude: number, latitude: number) => {
    const relativeLongitude = wrapLongitude(longitude - event.longitude);
    return {
      x: 180 + (relativeLongitude / halfLongitude) * 180,
      y: 63 - ((latitude - event.latitude) / halfLatitude) * 63,
      nearby:
        Math.abs(relativeLongitude) <= halfLongitude * 1.2 &&
        Math.abs(latitude - event.latitude) <= halfLatitude * 1.2,
    };
  };
  const boundaryPaths = boundaries.flatMap((boundary) => {
    const projected = boundary.points.map((point) =>
      project(point.longitude, point.latitude),
    );
    if (!projected.some((point) => point.nearby)) return [];
    return [
      {
        id: boundary.id,
        type: boundary.type,
        d: projected
          .map(
            (point, index) =>
              `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
          )
          .join(' '),
      },
    ];
  });
  const stationMarkers = stations
    .map((station) => ({ station, point: project(station.longitude, station.latitude) }))
    .filter(({ point }) => point.nearby);

  return (
    <div
      className="location-map"
      style={{
        backgroundPosition: `${((event.longitude + 180) / 360) * 100}% ${((90 - event.latitude) / 180) * 100}%`,
        '--location-map-image': `url("${publicAsset('assets/nasa-blue-marble-2048.png')}")`,
      } as CSSProperties}
    >
      <svg viewBox="0 0 360 126" aria-hidden="true">
        <path className="map-grid" d="M0 31.5H360M0 94.5H360M90 0V126M270 0V126" />
        {boundaryPaths.map((path) => (
          <path
            key={path.id}
            d={path.d}
            className={`map-boundary map-boundary-${path.type}`}
          />
        ))}
        <circle cx="180" cy="63" r="23" className="map-range-ring" />
        <circle cx="180" cy="63" r="13" className="map-range-ring" />
        <circle cx="180" cy="63" r="4.5" className="map-epicenter" />
        {stationMarkers.map(({ station, point }) => (
          <path
            key={`${station.network}.${station.id}`}
            d={`M${point.x.toFixed(1)} ${(point.y - 5).toFixed(1)}l5 9h-10z`}
            className="map-station"
          />
        ))}
      </svg>
      <span className="map-window-label">
        PB2002 · ±{halfLatitude}° lat
      </span>
    </div>
  );
}

function EarthquakeActions({
  event,
  events,
  onSelect,
  onWave,
  onStop,
  waveActive,
  onFocus,
  onSave,
}: {
  event: EarthquakeEvent;
  events: EarthquakeEvent[];
  onSelect: (event: EarthquakeEvent) => void;
  onWave: () => void;
  onStop: () => void;
  waveActive: boolean;
  onFocus: () => void;
  onSave: () => void;
}) {
  const index = Math.max(0, events.findIndex((item) => item.id === event.id));
  const previous = events[(index - 1 + events.length) % events.length];
  const next = events[(index + 1) % events.length];
  return (
    <div className="action-stack">
      <div className="button-row">
        <button onClick={() => previous && onSelect(previous)}>Previous</button>
        <button onClick={() => next && onSelect(next)}>Next</button>
      </div>
      <div className="button-row">
        <button onClick={waveActive ? onStop : onWave}>
          <Icon name={waveActive ? 'pause' : 'wave'} />
          {waveActive ? 'Stop wave' : 'Wave propagation'}
        </button>
        <button onClick={onFocus}>
          <Icon name="target" />
          Focus view
        </button>
      </div>
      <button onClick={onSave}>
        <Icon name="export" />
        Save selected state to URL
      </button>
    </div>
  );
}

function stationTracePath(seed: number): string {
  const points = Array.from({ length: 40 }, (_, index) => {
    const x = (index / 39) * 118;
    const envelope = Math.exp(-Math.abs(index - (24 + (seed % 7))) / 7.5);
    const y = 11 - Math.sin(index * (0.73 + seed * 0.027)) * envelope * (5.4 + (seed % 3));
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return points.join(' ');
}

function BoreholeInspector({
  borehole,
  active,
  depthKm,
  onToggle,
  onDepth,
  onInterval,
}: {
  borehole: Borehole;
  active: boolean;
  depthKm: number;
  onToggle: (active: boolean) => void;
  onDepth: (depth: number) => void;
  onInterval: (intervalId: string) => void;
}) {
  const selectedInterval = borehole.intervals.find((interval) => depthKm >= interval.fromKm && depthKm <= interval.toKm) ?? borehole.intervals[0];
  return (
    <div className="borehole-block">
      <div className="button-row">
        <button onClick={() => onToggle(!active)}>
          <Icon name={active ? 'pause' : 'borehole'} />
          {active ? 'Pause descent' : 'Enter descent'}
        </button>
      </div>
      <label className="range-field">
        Descent depth
        <input type="range" min="0" max={borehole.maxDepthKm} step="0.05" value={Math.min(depthKm, borehole.maxDepthKm)} onChange={(event) => onDepth(Number(event.currentTarget.value))} />
        <span>{Math.min(depthKm, borehole.maxDepthKm).toFixed(2)} km</span>
      </label>
      <div className="lithology-column" aria-label="Lithology intervals">
        {borehole.intervals.map((interval) => {
          const activeInterval = interval.id === selectedInterval?.id;
          const height = Math.max(20, ((interval.toKm - interval.fromKm) / borehole.maxDepthKm) * 190);
          return (
            <button
              key={interval.id}
              className={activeInterval ? 'interval active' : 'interval'}
              style={{ minHeight: height }}
              onClick={() => onInterval(interval.id)}
            >
              <span>{interval.lithology}</span>
              <code>
                {interval.fromKm.toFixed(1)}-{interval.toKm.toFixed(1)}
              </code>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StationInspector({ station, event }: { station: SeismicStation; event?: EarthquakeEvent }) {
  const rows: Array<[string, string]> = [
    ['Network', station.network],
    ['Coordinates', `${formatCoord(station.latitude, 'lat')} ${formatCoord(station.longitude, 'lon')}`],
  ];
  if (event) rows.push(['Epicentral distance', `${haversineKm(event, station).toFixed(1)} km`]);
  return (
    <>
      <ParameterTable rows={rows} />
      <MiniSignal color="#B8F26D" />
    </>
  );
}

function StationComparison() {
  const arrivals = useObservatoryStore((state) => state.wave.arrivals);
  const visible = arrivals.slice(0, 3);
  if (!visible.length) {
    return <p className="method-note">Select an earthquake and run Wave propagation to compare stations.</p>;
  }
  return (
    <div className="station-comparison">
      {visible.map((arrival) => (
        <section className="thin-section" key={arrival.stationId}>
          <div>
            <strong>{arrival.stationId}</strong>
            <span>{arrival.distanceKm.toFixed(0)} km</span>
          </div>
          <MiniSignal trace={arrival.trace} color={arrival.arrivedS ? '#FF6B35' : '#55E6E0'} />
          <ParameterTable
            rows={[
              ['P', `${arrival.pSeconds.toFixed(1)} s`],
              ['S', `${arrival.sSeconds.toFixed(1)} s`],
              ['Surface', `${arrival.surfaceSeconds.toFixed(1)} s`],
            ]}
          />
        </section>
      ))}
    </div>
  );
}

function TransectSummary() {
  const profile = useObservatoryStore((state) => state.transectProfile);
  if (!profile) return <p className="method-note">Draw two or more surface points to generate a profile.</p>;
  const maxHypocenters = Math.max(...profile.samples.map((sample) => sample.hypocenters));
  return (
    <ParameterTable
      rows={[
        ['Length', `${profile.lengthKm.toFixed(1)} km`],
        ['Samples', profile.samples.length],
        ['Vertical exaggeration', `${profile.verticalExaggeration.toFixed(1)}x`],
        ['Max hypocenter density', maxHypocenters],
      ]}
    />
  );
}

function EmptyInspector({ data, filteredEvents }: InspectorProps) {
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const largest = [...filteredEvents].sort((a, b) => b.magnitude - a.magnitude).slice(0, 5);
  return (
    <div className="empty-inspector">
      <h2>No object selected</h2>
      <p>Choose an event, boundary, station, borehole, field probe, or transect point.</p>
      <div className="quick-list">
        {largest.map((event) => (
          <button key={event.id} onClick={() => setSelected({ type: 'earthquake', id: event.id })}>
            <span>{event.id}</span>
            <strong>M {event.magnitude.toFixed(1)}</strong>
            <code>{event.depthKm.toFixed(0)} km</code>
          </button>
        ))}
        {data.boreholes.boreholes.slice(0, 3).map((borehole) => (
          <button key={borehole.id} onClick={() => setSelected({ type: 'borehole', id: borehole.id })}>
            <span>{borehole.id}</span>
            <strong>{borehole.region}</strong>
            <code>{borehole.maxDepthKm.toFixed(1)} km</code>
          </button>
        ))}
      </div>
    </div>
  );
}

function currentEvent(data: ObservatoryData, eventId: string | null): EarthquakeEvent | undefined {
  if (!eventId) return undefined;
  return data.earthquakes.events.find((event) => event.id === eventId);
}
