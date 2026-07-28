import { describe, expect, it } from 'vitest';
import earthquakes from '../public/data/earthquakes.json';
import { createHistogram, filterEarthquakes } from '../src/utils/filtering';

describe('seismic filters', () => {
  const currentTime = Date.parse(earthquakes.sampleWindow.end);

  it('filters by magnitude, depth, mechanism, and time', () => {
    const events = filterEarthquakes(earthquakes.events, {
      minMagnitude: 5.5,
      depthRange: [0, 120],
      timeRange: '30d',
      currentTime,
      mechanism: 'all',
      selectedPlate: 'all',
    });
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.magnitude >= 5.5 && event.depthKm <= 120)).toBe(true);
  });

  it('creates stable activity histograms', () => {
    const histogram = createHistogram(earthquakes.events, 24, currentTime, '7d');
    expect(histogram).toHaveLength(24);
    expect(histogram.some((value) => value > 0)).toBe(true);
  });

  it('treats ALL as the complete catalog snapshot', () => {
    const events = filterEarthquakes(earthquakes.events, {
      minMagnitude: 4,
      depthRange: [0, 700],
      timeRange: 'full',
      currentTime: Date.parse(earthquakes.sampleWindow.start),
      mechanism: 'all',
      selectedPlate: 'all',
    });
    expect(events).toHaveLength(earthquakes.events.length);
  });
});
