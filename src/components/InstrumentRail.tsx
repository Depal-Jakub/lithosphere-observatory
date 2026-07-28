import type { RenderMode } from '../types';
import { modeLabels } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';
import { toggleFullscreen } from '../utils/export';
import { Icon } from './Icon';

const modeButtons: Array<{ mode: RenderMode; icon: Parameters<typeof Icon>[0]['name'] }> = [
  { mode: 'surface', icon: 'globe' },
  { mode: 'cutaway', icon: 'slice' },
  { mode: 'exploded', icon: 'layers' },
  { mode: 'seismic', icon: 'wave' },
  { mode: 'boreholes', icon: 'borehole' },
  { mode: 'field', icon: 'volume' },
];

export function InstrumentRail() {
  const mode = useObservatoryStore((state) => state.mode);
  const setMode = useObservatoryStore((state) => state.setMode);
  const activeTool = useObservatoryStore((state) => state.activeTool);
  const setActiveTool = useObservatoryStore((state) => state.setActiveTool);
  const resetView = useObservatoryStore((state) => state.resetView);
  const setDataTableOpen = useObservatoryStore((state) => state.setDataTableOpen);
  const setExportOpen = useObservatoryStore((state) => state.setExportOpen);

  return (
    <aside className="instrument-rail" aria-label="Mode and tool rail">
      <nav className="rail-modes" aria-label="Renderer modes">
        {modeButtons.map((item) => (
          <button
            key={item.mode}
            className={mode === item.mode ? 'rail-button active' : 'rail-button'}
            onClick={() => setMode(item.mode)}
            aria-pressed={mode === item.mode}
          >
            <Icon name={item.icon} />
            <span>{item.mode === 'surface' ? 'Planet Overview' : modeLabels[item.mode]}</span>
          </button>
        ))}
        <button
          className={activeTool === 'transect' ? 'rail-button active' : 'rail-button'}
          onClick={() => {
            setMode('cutaway');
            setActiveTool('transect');
          }}
          aria-pressed={activeTool === 'transect'}
        >
          <Icon name="transect" />
          <span>Transect</span>
        </button>
      </nav>
      <div className="rail-block">
        <span className="rail-label">Tools</span>
        <div className="tool-grid">
          <button className={activeTool === 'select' ? 'active' : ''} onClick={() => setActiveTool('select')} aria-label="Select objects">
            <Icon name="target" />
          </button>
          <button className={activeTool === 'transect' ? 'active' : ''} onClick={() => setActiveTool('transect')} aria-label="Draw transect">
            <Icon name="transect" />
          </button>
          <button
            className={activeTool === 'probe' ? 'active' : ''}
            onClick={() => {
              setMode('field');
              setActiveTool('probe');
            }}
            aria-label="Probe field volume"
          >
            <Icon name="probe" />
          </button>
          <button className={activeTool === 'measure' ? 'active' : ''} onClick={() => setActiveTool('measure')} aria-label="Measure distance">
            <Icon name="measure" />
          </button>
          <button onClick={() => void toggleFullscreen()} aria-label="Fullscreen">
            <Icon name="fullscreen" />
          </button>
          <button onClick={() => setDataTableOpen(true)} aria-label="Data table">
            <Icon name="table" />
          </button>
        </div>
      </div>
      <div className="rail-actions">
        <button onClick={resetView}>
          <Icon name="reset" />
          <span>Reset view</span>
        </button>
        <button onClick={() => setMode(mode === 'xray' ? 'cutaway' : 'xray')}>
          <Icon name="target" />
          <span>{mode === 'xray' ? 'Exit observatory' : 'Enter observatory'}</span>
        </button>
        <button onClick={() => setExportOpen(true)}>
          <Icon name="export" />
          <span>Export PNG</span>
        </button>
      </div>
      <div className="depth-ruler" aria-hidden="true">
        {Array.from({ length: 34 }, (_, index) => (
          <span key={index} />
        ))}
      </div>
    </aside>
  );
}
