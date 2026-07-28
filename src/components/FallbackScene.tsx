import type { ObservatoryData } from '../types';
import { useObservatoryStore } from '../store/observatoryStore';
import { useEffect } from 'react';

export function FallbackScene({ data }: { data: ObservatoryData }) {
  const setDataTableOpen = useObservatoryStore((state) => state.setDataTableOpen);
  const setRenderer = useObservatoryStore((state) => state.setRenderer);
  useEffect(() => {
    setRenderer('Static fallback');
  }, [setRenderer]);
  return (
    <section className="fallback-scene" role="img" aria-label="Static fallback observatory">
      <div className="fallback-globe" />
      <div className="fallback-copy">
        <h1>LITHOSPHERE</h1>
        <p>WebGL is unavailable, so the observatory is running in data-first fallback mode.</p>
        <dl>
          <div>
            <dt>Events</dt>
            <dd>{data.earthquakes.events.length.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Boundaries</dt>
            <dd>{data.plates.boundaries.length}</dd>
          </div>
          <div>
            <dt>Boreholes</dt>
            <dd>{data.boreholes.boreholes.length}</dd>
          </div>
        </dl>
        <button onClick={() => setDataTableOpen(true)}>Open data table</button>
      </div>
    </section>
  );
}
