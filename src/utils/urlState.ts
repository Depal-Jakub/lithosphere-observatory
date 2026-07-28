import type { RenderMode, TimelineRange } from '../types';

export interface UrlState {
  mode: RenderMode;
  range: TimelineRange;
  magnitude: number;
  selected?: string;
}

const modes: RenderMode[] = ['surface', 'xray', 'cutaway', 'exploded', 'seismic', 'boreholes', 'field'];
const ranges: TimelineRange[] = ['1h', '6h', '24h', '7d', '30d', '1y', 'full'];

export function parseUrlState(hash: string): Partial<UrlState> {
  const clean = hash.replace(/^#/, '');
  if (!clean) return {};
  const params = new URLSearchParams(clean);
  const parsed: Partial<UrlState> = {};
  const mode = params.get('mode');
  const range = params.get('range');
  const magnitudeParam = params.get('mag');
  const magnitude = magnitudeParam === null ? Number.NaN : Number(magnitudeParam);
  const selected = params.get('selected');
  if (mode && modes.includes(mode as RenderMode)) parsed.mode = mode as RenderMode;
  if (range && ranges.includes(range as TimelineRange)) parsed.range = range as TimelineRange;
  if (Number.isFinite(magnitude)) parsed.magnitude = Math.min(8, Math.max(1, magnitude));
  if (selected) parsed.selected = selected;
  return parsed;
}

export function serializeUrlState(state: UrlState): string {
  const params = new URLSearchParams();
  params.set('mode', state.mode);
  params.set('range', state.range);
  params.set('mag', state.magnitude.toFixed(1));
  if (state.selected) params.set('selected', state.selected);
  return `#${params.toString()}`;
}
