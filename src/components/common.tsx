import type { ReactNode } from 'react';

export function ParameterTable({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="parameter-table">
      {rows.map(([label, value]) => (
        <div className="parameter-row" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function MiniSignal({ trace, color = '#55E6E0' }: { trace?: number[]; color?: string }) {
  const values = trace?.length ? trace : Array.from({ length: 56 }, (_, index) => Math.sin(index * 0.48) * Math.exp(-Math.abs(index - 34) / 18));
  const width = 240;
  const height = 56;
  const path = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height / 2 - value * 24;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg className="mini-signal" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Synthetic seismogram trace">
      <path d="M0 28H240" className="signal-axis" />
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

export function SkeletonStage({ stage }: { stage: string }) {
  return (
    <div className="loading-shell" role="status" aria-live="polite">
      <div className="loading-orbit" />
      <div>
        <h1>LITHOSPHERE</h1>
        <p>{stage}</p>
      </div>
    </div>
  );
}
