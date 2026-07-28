import { useObservatoryStore } from '../store/observatoryStore';
import { Icon } from './Icon';

export function AboutPanel() {
  const aboutOpen = useObservatoryStore((state) => state.aboutOpen);
  const setAboutOpen = useObservatoryStore((state) => state.setAboutOpen);
  const debugOpen = useObservatoryStore((state) => state.debugOpen);
  const setDebugOpen = useObservatoryStore((state) => state.setDebugOpen);
  const resetAll = useObservatoryStore((state) => state.resetAll);
  const saveToUrl = useObservatoryStore((state) => state.saveToUrl);
  if (!aboutOpen) return null;
  return (
    <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <div className="modal-inner">
        <div className="modal-title">
          <h2 id="about-title">About / Methodology</h2>
          <button onClick={() => setAboutOpen(false)}>Close</button>
        </div>
        <p>
          LITHOSPHERE combines source-backed observations, the interpretive PB2002
          boundary model, and clearly labeled schematic simulations in one live
          WebGL observatory. Stored digits are not presented as survey accuracy.
        </p>
        <div className="method-grid">
          <section>
            <h3>Data Status</h3>
            <p>USGS events and EarthScope station metadata are observational. PB2002 is an interpretive model. Interior layers, boreholes, traces, and field anomalies are schematic or synthetic.</p>
          </section>
          <section>
            <h3>Wave Model</h3>
            <p>P, S, and surface arrivals use simplified velocity assumptions and shared simulation time. Shadow zones are visual teaching aids.</p>
          </section>
          <section>
            <h3>Coordinates</h3>
            <p>Events are placed at radius derived from depth in kilometers. Longitudes wrap at ±180° and transects use spherical interpolation.</p>
          </section>
          <section>
            <h3>Volume</h3>
            <p>Temperature anomaly uses a deterministic synthetic field with stable isosurface-style rendering. It is not measured tomography.</p>
          </section>
          <section>
            <h3>Accessibility</h3>
            <p>Keyboard navigation, focus states, text legends, a data table, reduced-motion handling, and aria-live status are included.</p>
          </section>
        </div>
        <div className="shortcut-grid">
          {[
            ['1-7', 'Switch mode'],
            ['Space', 'Play / pause'],
            ['W', 'Wave propagation'],
            ['T', 'Draw transect'],
            ['B', 'Borehole descent'],
            ['R', 'Reset view'],
            ['F', 'Fullscreen'],
            ['Esc', 'Close overlay'],
          ].map(([key, value]) => (
            <div key={key}>
              <code>{key}</code>
              <span>{value}</span>
            </div>
          ))}
        </div>
        <div className="button-row">
          <button onClick={saveToUrl}>
            <Icon name="target" />
            Save state to URL
          </button>
          <button onClick={() => setDebugOpen(!debugOpen)}>
            <Icon name="info" />
            {debugOpen ? 'Hide debug' : 'Show debug'}
          </button>
          <button onClick={resetAll}>
            <Icon name="reset" />
            Reset all local data
          </button>
        </div>
      </div>
    </section>
  );
}
