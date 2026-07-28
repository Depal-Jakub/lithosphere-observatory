import { useObservatoryStore } from '../store/observatoryStore';

export function PerformancePanel({ visiblePoints }: { visiblePoints: number }) {
  const debugOpen = useObservatoryStore((state) => state.debugOpen);
  const renderer = useObservatoryStore((state) => state.renderer);
  const quality = useObservatoryStore((state) => state.quality);
  const setQuality = useObservatoryStore((state) => state.setQuality);
  const telemetry = useObservatoryStore((state) => state.telemetry);

  if (!debugOpen) return null;
  return (
    <aside className="performance-panel" aria-label="Performance debug panel">
      <div>
        <span>FPS</span>
        <strong>{telemetry.fps || '—'}</strong>
      </div>
      <div>
        <span>Frame</span>
        <strong>{telemetry.frameMs ? telemetry.frameMs.toFixed(1) : '—'} ms</strong>
      </div>
      <div>
        <span>Renderer</span>
        <strong>{renderer}</strong>
      </div>
      <div>
        <span>DPR</span>
        <strong>{Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : quality === 'low' ? 1 : 1.35).toFixed(2)}</strong>
      </div>
      <div>
        <span>Draw calls</span>
        <strong>~{Math.ceil(visiblePoints / 450) + 90}</strong>
      </div>
      <div>
        <span>Triangles</span>
        <strong>~{(visiblePoints * 2 + 190000).toLocaleString('en-US')}</strong>
      </div>
      <label>
        Quality
        <select value={quality} onChange={(event) => setQuality(event.currentTarget.value as never)}>
          <option value="balanced">Balanced</option>
          <option value="low">Low</option>
          <option value="high">High</option>
        </select>
      </label>
    </aside>
  );
}
