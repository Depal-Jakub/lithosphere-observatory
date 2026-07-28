import { describe, expect, it } from 'vitest';
import earthquakes from '../public/data/earthquakes.json';
import {
  clampTimelineEnd,
  formatTimelineTick,
  getTimelineWindow,
  sampleTimelineEvents,
  timelinePlaybackStep,
} from '../src/utils/timeline';

describe('timeline model', () => {
  const sampleStart = Date.parse(earthquakes.sampleWindow.start);
  const sampleEnd = Date.parse(earthquakes.sampleWindow.end);

  it('builds real one-hour and six-hour UTC windows', () => {
    const oneHour = getTimelineWindow(
      '1h',
      sampleEnd,
      sampleStart,
      sampleEnd,
    );
    const sixHours = getTimelineWindow(
      '6h',
      sampleEnd,
      sampleStart,
      sampleEnd,
    );
    expect(oneHour.duration).toBe(60 * 60 * 1000);
    expect(sixHours.duration).toBe(6 * 60 * 60 * 1000);
    expect(sixHours.start).toBe(sampleEnd - 6 * 60 * 60 * 1000);
    expect(sixHours.end).toBe(sampleEnd);
  });

  it('clamps a movable window inside the catalog snapshot', () => {
    const clampedStart = clampTimelineEnd(
      sampleStart,
      '24h',
      sampleStart,
      sampleEnd,
    );
    const clampedEnd = clampTimelineEnd(
      sampleEnd + 1000,
      '24h',
      sampleStart,
      sampleEnd,
    );
    expect(clampedStart).toBe(sampleStart + 24 * 60 * 60 * 1000);
    expect(clampedEnd).toBe(sampleEnd);
  });

  it('samples chronologically and retains the selected event', () => {
    const selected = earthquakes.events[137];
    const sampled = sampleTimelineEvents(
      earthquakes.events,
      120,
      selected.id,
    );
    expect(sampled.length).toBeLessThanOrEqual(121);
    expect(sampled.some((event) => event.id === selected.id)).toBe(true);
    for (let index = 1; index < sampled.length; index += 1) {
      expect(Date.parse(sampled[index].timestamp)).toBeGreaterThanOrEqual(
        Date.parse(sampled[index - 1].timestamp),
      );
    }
  });

  it('uses range-aware playback and UTC labels', () => {
    expect(timelinePlaybackStep('1h', sampleStart, sampleEnd)).toBe(
      60 * 1000,
    );
    expect(timelinePlaybackStep('1y', sampleStart, sampleEnd)).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(
      formatTimelineTick(
        Date.parse('2026-07-28T01:42:00.000Z'),
        60 * 60 * 1000,
      ),
    ).toBe('01:42');
  });
});
