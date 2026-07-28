import { modeLabels } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';

export function TopTelemetry({ filteredCount }: { filteredCount: number }) {
  const mode = useObservatoryStore((state) => state.mode);
  const currentTime = useObservatoryStore((state) => state.currentTime);
  const playbackSpeed = useObservatoryStore((state) => state.playbackSpeed);
  const renderer = useObservatoryStore((state) => state.renderer);
  const telemetry = useObservatoryStore((state) => state.telemetry);
  const history = telemetry.frameHistory.length
    ? telemetry.frameHistory
    : [16.7, 16.2, 17.1, 16.5, 16.8];
  const maxFrame = Math.max(24, ...history);
  const sparkline = history
    .map((value, index) => {
      const x = (index / Math.max(1, history.length - 1)) * 180;
      const y = 24 - Math.min(22, (value / maxFrame) * 20);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join('');
  return (
    <header className="top-telemetry" aria-label="Camera and renderer telemetry">
      <div className="brand-mark">
        <span className="concentric" aria-hidden="true" />
        <div>
          <strong>LITHOSPHERE</strong>
          <span>Deep Earth Observatory</span>
        </div>
      </div>
      <TelemetryCell
        label="Camera"
        value={`lat ${telemetry.cameraLatitude.toFixed(3)}° lon ${telemetry.cameraLongitude.toFixed(3)}° alt ${Math.round(telemetry.cameraAltitudeKm).toLocaleString('en-US')} km`}
      />
      <TelemetryCell label="Renderer" value={renderer === 'WebGL2' ? 'WebGL 2.0' : `${renderer} 1.0`} />
      <TelemetryCell label="Mode" value={modeLabels[mode]} />
      <TelemetryCell label="Sim time" value={new Date(currentTime).toISOString().replace('T', ' ').replace('.000Z', ' UTC')} />
      <TelemetryCell label="ΔT" value={`${playbackSpeed.toFixed(2)}x`} />
      <div className="performance-telemetry" data-events={filteredCount}>
        <div>
          <span>FPS</span>
          <strong>{telemetry.fps || '—'}</strong>
        </div>
        <div>
          <span>MS</span>
          <strong>{telemetry.frameMs ? telemetry.frameMs.toFixed(1) : '—'}</strong>
        </div>
        <div>
          <span>MEM</span>
          <strong>
            {telemetry.memoryMb
              ? `${Math.round(telemetry.memoryMb)} MB`
              : 'N/A'}
          </strong>
        </div>
        <div>
          <span>EST VRAM</span>
          <strong>
            {telemetry.estimatedVramMb
              ? `${telemetry.estimatedVramMb} MB`
              : '—'}
          </strong>
        </div>
        <svg viewBox="0 0 180 28" aria-label="Renderer frame-time trace">
          <path d={sparkline} />
          <path d="M0 24H180M45 21V27M90 21V27M135 21V27M179 21V27" className="performance-axis" />
        </svg>
      </div>
    </header>
  );
}

function TelemetryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="telemetry-cell">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
