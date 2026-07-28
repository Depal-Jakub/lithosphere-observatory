import type { CSSProperties } from 'react';
import { useObservatoryStore } from '../store/observatoryStore';

const shellRows = [
  { id: 'surface', label: 'Crust', color: '#55E6E0' },
  { id: 'clouds', label: 'Clouds', color: '#DCE9EB' },
  { id: 'upper-mantle', label: 'Upper Mantle', color: '#A8E65F' },
  { id: 'transition-zone', label: 'Transition Zone', color: '#D9E540' },
  { id: 'lower-mantle', label: 'Lower Mantle', color: '#FFB000' },
  { id: 'outer-core', label: 'Outer Core', color: '#FF781E' },
  { id: 'inner-core', label: 'Inner Core', color: '#F24D45' },
] as const;

const observationRows = [
  { id: 'plates', label: 'Tectonic Plates', color: '#F04B43' },
  { id: 'stations', label: 'Seismic Stations', color: '#D7D9D8' },
  { id: 'events', label: 'Earthquakes', color: '#D7D9D8' },
  { id: 'boreholes', label: 'Boreholes', color: '#D7D9D8' },
  { id: 'p-wave', label: 'Wavefronts (P)', color: '#55E6E0' },
  { id: 's-wave', label: 'Wavefronts (S)', color: '#55E6E0' },
] as const;

export function LayerPanel() {
  const mode = useObservatoryStore((state) => state.mode);
  const layerSettings = useObservatoryStore((state) => state.layerSettings);
  const setLayerSetting = useObservatoryStore((state) => state.setLayerSetting);
  const observationOpacity = useObservatoryStore((state) => state.observationOpacity);
  const setObservationOpacity = useObservatoryStore((state) => state.setObservationOpacity);
  const globalOpacity = useObservatoryStore((state) => state.globalOpacity);
  const setGlobalOpacity = useObservatoryStore((state) => state.setGlobalOpacity);
  const displayScale = useObservatoryStore((state) => state.displayScale);
  const setDisplayScale = useObservatoryStore((state) => state.setDisplayScale);
  const volume = useObservatoryStore((state) => state.volume);
  const setVolume = useObservatoryStore((state) => state.setVolume);

  return (
    <section className="layer-panel" aria-label="Layer controls">
      <div className="panel-title-row">
        <h2>Layer Controls</h2>
      </div>
      <div className="layer-list">
        {shellRows.map((row) => {
          const setting = layerSettings[row.id];
          return (
            <label className="layer-control-row" key={row.id}>
              <input
                type="checkbox"
                checked={setting.visible}
                onChange={(event) => setLayerSetting(row.id, { visible: event.currentTarget.checked })}
              />
              <span className="layer-switch" style={{ '--layer-color': row.color } as CSSProperties} />
              <span className="layer-name">{row.label}</span>
              <input
                aria-label={`${row.label} opacity`}
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={setting.opacity}
                onChange={(event) => setLayerSetting(row.id, { opacity: Number(event.currentTarget.value) })}
              />
              <output>{setting.opacity.toFixed(2)}</output>
            </label>
          );
        })}
      </div>
      <div className="layer-list observation-layers">
        {observationRows.map((row) => (
          <label className="layer-control-row" key={row.id}>
            <input
              type="checkbox"
              checked={observationOpacity[row.id] > 0}
              onChange={(event) => setObservationOpacity(row.id, event.currentTarget.checked ? Math.max(observationOpacity[row.id], 1) : 0)}
            />
            <span className="observation-symbol" style={{ '--layer-color': row.color } as CSSProperties} />
            <span className="layer-name">{row.label}</span>
            <input
              aria-label={`${row.label} opacity`}
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={observationOpacity[row.id]}
              onChange={(event) => setObservationOpacity(row.id, Number(event.currentTarget.value))}
            />
            <output>{observationOpacity[row.id].toFixed(2)}</output>
          </label>
        ))}
      </div>
      <label className="global-opacity">
        <span>Global Opacity</span>
        <input type="range" min="0" max="1" step="0.05" value={globalOpacity} onChange={(event) => setGlobalOpacity(Number(event.currentTarget.value))} />
        <output>{globalOpacity.toFixed(2)}</output>
      </label>
      <div className="display-scale-control" aria-label="Display scale">
        <span>Display Scale</span>
        <div className="segmented">
          <button
            className={displayScale === 'exaggerated' ? 'active' : ''}
            onClick={() => setDisplayScale('exaggerated')}
          >
            Exaggerated
          </button>
          <button
            className={displayScale === 'physical' ? 'active' : ''}
            onClick={() => setDisplayScale('physical')}
          >
            True
          </button>
        </div>
      </div>
      {mode === 'field' && (
        <div className="control-slab volume-controls">
          <label>
            Threshold
            <input type="range" min="-120" max="260" value={volume.threshold} onChange={(event) => setVolume({ threshold: Number(event.currentTarget.value) })} />
            <span>{volume.threshold} °C</span>
          </label>
          <label>
            Opacity
            <input type="range" min="0.1" max="0.9" step="0.05" value={volume.opacity} onChange={(event) => setVolume({ opacity: Number(event.currentTarget.value) })} />
            <span>{volume.opacity.toFixed(2)}</span>
          </label>
          <label>
            Maximum depth
            <input
              aria-label="Field maximum depth"
              type="range"
              min="100"
              max="6371"
              step="100"
              value={volume.maxDepthKm}
              onChange={(event) =>
                setVolume({ maxDepthKm: Number(event.currentTarget.value) })
              }
            />
            <span>{volume.maxDepthKm.toFixed(0)} km</span>
          </label>
          <div className="volume-legend" aria-label="Temperature anomaly legend">
            <span>Cool</span>
            <i />
            <span>Hot Δ°C</span>
          </div>
          <div className="segmented">
            {(['radial', 'x', 'y', 'z'] as const).map((axis) => (
              <button key={axis} className={volume.sliceAxis === axis ? 'active' : ''} onClick={() => setVolume({ sliceAxis: axis })}>
                {axis.toUpperCase()}
              </button>
            ))}
          </div>
          <label className="inline-check">
            <input type="checkbox" checked={volume.reduced} onChange={(event) => setVolume({ reduced: event.currentTarget.checked })} />
            Reduced volume
          </label>
        </div>
      )}
    </section>
  );
}
