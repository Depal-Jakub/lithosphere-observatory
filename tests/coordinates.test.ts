import { describe, expect, it } from 'vitest';
import {
  haversineKm,
  lonLatDepthToArray,
  radiusFromDepth,
  vectorToLonLat,
  vectorToLonLatDepth,
  wrapLongitude,
} from '../src/utils/coordinates';

describe('coordinate transforms', () => {
  it('wraps longitudes into the canonical range', () => {
    expect(wrapLongitude(181)).toBe(-179);
    expect(wrapLongitude(-181)).toBe(179);
    expect(wrapLongitude(540)).toBe(-180);
  });

  it('maps depth to normalized radius', () => {
    expect(radiusFromDepth(0)).toBeCloseTo(1);
    expect(radiusFromDepth(6371)).toBeCloseTo(0);
    expect(radiusFromDepth(410)).toBeLessThan(1);
  });

  it('round-trips longitude, latitude, and depth', () => {
    const original = {
      longitude: 142.35,
      latitude: -38.72,
      depthKm: 512.4,
    };
    const [x, y, z] = lonLatDepthToArray(original);
    const restored = vectorToLonLatDepth({ x, y, z });
    expect(restored.longitude).toBeCloseTo(original.longitude, 4);
    expect(restored.latitude).toBeCloseTo(original.latitude, 4);
    expect(restored.depthKm).toBeCloseTo(original.depthKm, 4);
  });

  it('round-trips a surface vector to lon/lat', () => {
    const original = { longitude: -70.12, latitude: 23.41, depthKm: 0 };
    const [x, y, z] = lonLatDepthToArray(original);
    const restored = vectorToLonLat({ x, y, z });
    expect(restored.longitude).toBeCloseTo(original.longitude, 4);
    expect(restored.latitude).toBeCloseTo(original.latitude, 4);
  });

  it('computes plausible great-circle distance', () => {
    const km = haversineKm({ longitude: 0, latitude: 0 }, { longitude: 1, latitude: 0 });
    expect(km).toBeGreaterThan(110);
    expect(km).toBeLessThan(112);
  });
});
