import type { KeyboardEvent } from 'react';
import type { EarthquakeEvent, ObservatoryData } from '../types';
import { useObservatoryStore } from '../store/observatoryStore';
import { EarthScene } from './EarthScene';

interface EarthCutawayStageProps {
  data: ObservatoryData;
  filteredEvents: EarthquakeEvent[];
}

export function EarthCutawayStage({ data, filteredEvents }: EarthCutawayStageProps) {
  const mode = useObservatoryStore((state) => state.mode);
  const resetView = useObservatoryStore((state) => state.resetView);
  const showDepthScale = mode === 'cutaway' || mode === 'seismic' || mode === 'field' || mode === 'boreholes' || mode === 'exploded';

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key.toLowerCase() !== 'r') return;
    event.preventDefault();
    resetView();
  };

  return (
    <div
      className="earth-scene real-earth-engine"
      role="application"
      aria-label="Interactive WebGL cutaway Earth engine"
      tabIndex={0}
      onDoubleClick={resetView}
      onKeyDown={onKeyDown}
    >
      <div className="engine-canvas-shell">
        <EarthScene data={data} filteredEvents={filteredEvents} />
      </div>
      {showDepthScale ? <DepthScale /> : null}
      <OrientationCompass />
      <div className="scene-scale" aria-hidden="true">
        <span>2000 km</span>
        <i />
      </div>
      <p className="scene-hint">Drag to orbit. Scroll to zoom. Double-click to reset.</p>
    </div>
  );
}

function DepthScale() {
  const ticks = [0, 100, 410, 660, 1000, 2900, 4000, 5150, 6000, 6371];
  return (
    <div className="scene-depth-scale" aria-label="Depth scale from 0 to 6371 kilometers">
      <div className="depth-scale-title">
        <span>Depth</span>
        <strong>km</strong>
      </div>
      <div className="depth-scale-track">
        {ticks.map((tick) => (
          <span key={tick} style={{ top: `${(tick / 6371) * 100}%` }}>
            {tick}
          </span>
        ))}
      </div>
    </div>
  );
}

function OrientationCompass() {
  return (
    <div className="orientation-compass" aria-hidden="true">
      <svg viewBox="0 0 84 84">
        <circle cx="42" cy="42" r="30" />
        <circle cx="42" cy="42" r="17" />
        <path d="M42 5V79M5 42H79M25 42a17 17 0 0 0 34 0M42 25a17 17 0 0 0 0 34" />
        <circle cx="42" cy="12" r="2.5" className="compass-dot" />
        <circle cx="72" cy="42" r="2.5" />
        <circle cx="42" cy="72" r="2.5" />
        <circle cx="12" cy="42" r="2.5" />
      </svg>
      <b>N</b>
    </div>
  );
}
