import type { EarthquakeEvent, MechanismFilter, TimelineRange } from '../types';
import { TIMELINE_RANGE_MS } from './timeline';

export interface EventFilters {
  minMagnitude: number;
  depthRange: [number, number];
  timeRange: TimelineRange;
  currentTime: number;
  mechanism: MechanismFilter;
  selectedPlate: string;
}

const rangeMs: Record<TimelineRange, number> = {
  ...TIMELINE_RANGE_MS,
  full: Number.POSITIVE_INFINITY,
};

export function filterEarthquakes(events: EarthquakeEvent[], filters: EventFilters): EarthquakeEvent[] {
  const end =
    filters.timeRange === 'full'
      ? Number.POSITIVE_INFINITY
      : filters.currentTime;
  const start = Number.isFinite(rangeMs[filters.timeRange]) ? end - rangeMs[filters.timeRange] : -Infinity;
  return events.filter((event) => {
    const time = Date.parse(event.timestamp);
    if (event.magnitude < filters.minMagnitude) return false;
    if (event.depthKm < filters.depthRange[0] || event.depthKm > filters.depthRange[1]) return false;
    if (time < start || time > end) return false;
    if (filters.selectedPlate !== 'all' && event.plateA !== filters.selectedPlate && event.plateB !== filters.selectedPlate) return false;
    if (filters.mechanism === 'all') return true;
    if (filters.mechanism === 'oblique') return event.mechanism.includes('oblique');
    return event.mechanism.includes(filters.mechanism);
  });
}

export function createHistogram(events: EarthquakeEvent[], bins: number, endTime: number, timeRange: TimelineRange): number[] {
  const width = rangeMs[timeRange];
  const effectiveEnd =
    timeRange === 'full'
      ? Math.max(...events.map((event) => Date.parse(event.timestamp)))
      : endTime;
  const start = Number.isFinite(width) ? effectiveEnd - width : Math.min(...events.map((event) => Date.parse(event.timestamp)));
  const actualWidth = effectiveEnd - start || 1;
  const histogram = Array.from({ length: bins }, () => 0);
  for (const event of events) {
    const t = Date.parse(event.timestamp);
    if (t < start || t > effectiveEnd) continue;
    const index = Math.min(bins - 1, Math.floor(((t - start) / actualWidth) * bins));
    histogram[index] += Math.max(1, event.magnitude - 1.5);
  }
  return histogram;
}

export function depthColor(depthKm: number): string {
  if (depthKm < 70) return '#B8F26D';
  if (depthKm < 300) return '#FFD029';
  if (depthKm < 700) return '#FF6B35';
  return '#9A6CFF';
}

export function magnitudeSize(magnitude: number): number {
  return 3.5 + Math.max(0, magnitude - 2) ** 1.45 * 1.7;
}
