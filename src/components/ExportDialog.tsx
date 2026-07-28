import { useEffect, useMemo, useState } from 'react';
import { modeLabels } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';
import {
  exportCurrentView,
  type ExportBackground,
  type ExportScope,
} from '../utils/export';
import { Icon } from './Icon';

export function ExportDialog() {
  const open = useObservatoryStore((state) => state.exportOpen);
  const setOpen = useObservatoryStore((state) => state.setExportOpen);
  const mode = useObservatoryStore((state) => state.mode);
  const selected = useObservatoryStore((state) => state.selected);
  const currentTime = useObservatoryStore((state) => state.currentTime);
  const timelineRange = useObservatoryStore((state) => state.timelineRange);
  const [scope, setScope] = useState<ExportScope>('scene');
  const [scale, setScale] = useState<1 | 2>(2);
  const [background, setBackground] =
    useState<ExportBackground>('black');
  const [includeLegend, setIncludeLegend] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const metadata = useMemo(
    () => [
      `USGS catalog + PB2002 / ${modeLabels[mode]} / ${timelineRange.toUpperCase()}`,
      `Simulation time ${new Date(currentTime).toISOString()}`,
      selected
        ? `Selected ${selected.type}${
            'id' in selected ? ` / ${selected.id}` : ''
          }`
        : 'No selected object',
    ],
    [currentTime, mode, selected, timelineRange],
  );

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [busy, open, setOpen]);

  if (!open) return null;

  const runExport = async () => {
    setBusy(true);
    setError(null);
    try {
      await exportCurrentView({
        scope,
        scale,
        background,
        includeLegend,
        metadata,
      });
      setOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'PNG export failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="modal-panel export-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
      data-export-ui="true"
    >
      <div className="modal-inner export-dialog-inner" aria-busy={busy}>
        <div className="modal-title">
          <h2 id="export-title">Export PNG</h2>
          <button disabled={busy} onClick={() => setOpen(false)}>
            Close
          </button>
        </div>

        <fieldset className="export-fieldset">
          <legend>Capture</legend>
          <div className="segmented">
            <button
              type="button"
              className={scope === 'scene' ? 'active' : ''}
              aria-pressed={scope === 'scene'}
              onClick={() => setScope('scene')}
            >
              3D scene
            </button>
            <button
              type="button"
              className={scope === 'dashboard' ? 'active' : ''}
              aria-pressed={scope === 'dashboard'}
              onClick={() => setScope('dashboard')}
            >
              Full dashboard
            </button>
          </div>
        </fieldset>

        <fieldset className="export-fieldset">
          <legend>Resolution</legend>
          <div className="segmented">
            {[1, 2].map((value) => (
              <button
                key={value}
                type="button"
                className={scale === value ? 'active' : ''}
                aria-pressed={scale === value}
                onClick={() => setScale(value as 1 | 2)}
              >
                {value}x
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="export-fieldset">
          <legend>Background</legend>
          <div className="segmented">
            <button
              type="button"
              className={background === 'black' ? 'active' : ''}
              aria-pressed={background === 'black'}
              onClick={() => setBackground('black')}
            >
              Black
            </button>
            <button
              type="button"
              className={background === 'transparent' ? 'active' : ''}
              aria-pressed={background === 'transparent'}
              onClick={() => setBackground('transparent')}
            >
              Transparent
            </button>
          </div>
        </fieldset>

        <label className="export-check">
          <input
            type="checkbox"
            checked={includeLegend}
            onChange={(event) => setIncludeLegend(event.currentTarget.checked)}
          />
          <span>Include model, time range, and selection legend</span>
        </label>

        <div className="export-summary">
          {metadata.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>

        {error ? <p className="export-error">{error}</p> : null}
        <div className="button-row export-actions">
          <button onClick={() => void runExport()} disabled={busy}>
            <Icon name="export" />
            {busy ? 'Rendering PNG...' : 'Render and download'}
          </button>
        </div>
      </div>
    </section>
  );
}
