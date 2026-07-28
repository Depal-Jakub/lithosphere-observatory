import { describe, expect, it } from 'vitest';
import boreholes from '../public/data/boreholes.json';
import earthquakes from '../public/data/earthquakes.json';
import stations from '../public/data/stations.json';
import {
  buildTransectProfile,
  buildWaveArrivals,
  canWaveTraverseDepth,
  radialWaveVelocityKmS,
  sampleBoreholeAtDepth,
  sampleVolumeAt,
} from '../src/utils/simulation';

describe('simulation helpers', () => {
  it('builds station arrivals in increasing wave order', () => {
    const event = earthquakes.events.find((item) => item.magnitude > 6)!;
    const arrivals = buildWaveArrivals(event, stations.stations, 0);
    expect(arrivals).toHaveLength(stations.stations.length);
    for (const arrival of arrivals) {
      expect(arrival.pSeconds).toBeLessThan(arrival.sSeconds);
      expect(arrival.sSeconds).toBeLessThan(arrival.surfaceSeconds);
      expect(arrival.trace.length).toBe(96);
    }
  });

  it('generates a transect profile with distance-depth samples', () => {
    const profile = buildTransectProfile(
      [
        { longitude: -90, latitude: -30 },
        { longitude: -70, latitude: -10 },
        { longitude: -48, latitude: 2 },
      ],
      earthquakes.events,
      boreholes.boreholes,
      4,
    );
    expect(profile.lengthKm).toBeGreaterThan(3000);
    expect(profile.samples.length).toBeGreaterThan(40);
    expect(profile.samples.some((sample) => sample.mohoKm > 20)).toBe(true);
  });

  it('samples volume arrays safely', () => {
    const values = new Float32Array(28 * 14 * 28);
    values[0] = 42;
    expect(sampleVolumeAt(values, [28, 14, 28], -180, -70, 20)).toBe(42);
    expect(Number.isFinite(sampleVolumeAt(values, [28, 14, 28], 180, 70, 2870))).toBe(true);
  });

  it('blocks S waves in the liquid outer core while allowing P waves', () => {
    expect(canWaveTraverseDepth('p', 3500)).toBe(true);
    expect(canWaveTraverseDepth('s', 2800)).toBe(true);
    expect(canWaveTraverseDepth('s', 3500)).toBe(false);
    expect(radialWaveVelocityKmS('s', 3500)).toBe(0);
  });

  it('samples directional borehole paths deterministically', () => {
    const borehole = boreholes.boreholes.find((item) => item.deviated)!;
    const sample = sampleBoreholeAtDepth(borehole, borehole.maxDepthKm * 0.55);
    expect(sample.point.depthKm).toBeCloseTo(borehole.maxDepthKm * 0.55, 4);
    expect(Number.isFinite(sample.point.longitude)).toBe(true);
    expect(sample.interval).toBeDefined();
  });
});
