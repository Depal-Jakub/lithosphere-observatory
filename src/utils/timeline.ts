import type { EarthquakeEvent, TimelineRange } from '../types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const TIMELINE_RANGE_MS: Record<Exclude<TimelineRange, 'full'>, number> = {
  '1h': HOUR_MS,
  '6h': 6 * HOUR_MS,
  '24h': DAY_MS,
  '7d': 7 * DAY_MS,
  '30d': 30 * DAY_MS,
  '1y': 365 * DAY_MS,
};

export interface TimelineWindow {
  start: number;
  end: number;
  duration: number;
}

export function getTimelineRangeDuration(
  range: TimelineRange,
  sampleStart: number,
  sampleEnd: number,
): number {
  const sampleDuration = Math.max(1, sampleEnd - sampleStart);
  return range === 'full'
    ? sampleDuration
    : Math.min(sampleDuration, TIMELINE_RANGE_MS[range]);
}

export function getTimelineWindow(
  range: TimelineRange,
  currentTime: number,
  sampleStart: number,
  sampleEnd: number,
): TimelineWindow {
  const boundedEnd = clamp(currentTime, sampleStart, sampleEnd);
  if (range === 'full') {
    return {
      start: sampleStart,
      end: sampleEnd,
      duration: Math.max(1, sampleEnd - sampleStart),
    };
  }
  const duration = getTimelineRangeDuration(range, sampleStart, sampleEnd);
  const minimumEnd = Math.min(sampleEnd, sampleStart + duration);
  const end = Math.max(minimumEnd, boundedEnd);
  return {
    start: Math.max(sampleStart, end - duration),
    end,
    duration,
  };
}

export function clampTimelineEnd(
  value: number,
  range: TimelineRange,
  sampleStart: number,
  sampleEnd: number,
): number {
  if (range === 'full') return sampleEnd;
  const duration = getTimelineRangeDuration(range, sampleStart, sampleEnd);
  return clamp(value, Math.min(sampleEnd, sampleStart + duration), sampleEnd);
}

export function timelinePlaybackStep(
  range: TimelineRange,
  sampleStart: number,
  sampleEnd: number,
): number {
  const duration = getTimelineRangeDuration(range, sampleStart, sampleEnd);
  return clamp(duration / 240, 60 * 1000, DAY_MS);
}

export function sampleTimelineEvents(
  events: EarthquakeEvent[],
  maximum: number,
  selectedId?: string,
): EarthquakeEvent[] {
  const ordered = [...events].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  );
  if (ordered.length <= maximum) return ordered;

  const sampled: EarthquakeEvent[] = [];
  for (let index = 0; index < maximum; index += 1) {
    const from = Math.floor((index / maximum) * ordered.length);
    const to = Math.max(
      from + 1,
      Math.floor(((index + 1) / maximum) * ordered.length),
    );
    let representative = ordered[from];
    for (let eventIndex = from + 1; eventIndex < to; eventIndex += 1) {
      if (ordered[eventIndex].magnitude > representative.magnitude) {
        representative = ordered[eventIndex];
      }
    }
    sampled.push(representative);
  }

  const selected = selectedId
    ? ordered.find((event) => event.id === selectedId)
    : undefined;
  if (selected && !sampled.some((event) => event.id === selected.id)) {
    sampled.push(selected);
  }
  return sampled.sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  );
}

export function formatTimelineTick(
  timestamp: number,
  duration: number,
): string {
  const date = new Date(timestamp);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hour = String(date.getUTCHours()).padStart(2, '0');
  const minute = String(date.getUTCMinutes()).padStart(2, '0');
  if (duration <= DAY_MS) return `${hour}:${minute}`;
  if (duration <= 7 * DAY_MS) return `${month}-${day} ${hour}:00`;
  if (duration <= 60 * DAY_MS) return `${month}-${day}`;
  return `${year}-${month}`;
}

export function formatUtc(timestamp: number, includeSeconds = false): string {
  const iso = new Date(timestamp).toISOString();
  return `${iso.slice(0, includeSeconds ? 19 : 16).replace('T', ' ')} UTC`;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
