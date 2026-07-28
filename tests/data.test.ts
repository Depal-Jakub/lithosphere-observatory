import { describe, expect, it } from 'vitest';
import boreholes from '../public/data/boreholes.json';
import earthquakes from '../public/data/earthquakes.json';
import plates from '../public/data/plates.json';
import stations from '../public/data/stations.json';
import volume from '../public/data/volume-field.json';

describe('generated datasets', () => {
  it('meets required object counts', () => {
    expect(plates.plates.length).toBeGreaterThanOrEqual(12);
    expect(plates.boundaries.length).toBeGreaterThanOrEqual(40);
    expect(earthquakes.events.length).toBeGreaterThanOrEqual(2500);
    expect(stations.stations).toHaveLength(6);
    expect(boreholes.boreholes.length).toBeGreaterThanOrEqual(24);
  });

  it('keeps coordinates and depths in expected ranges', () => {
    for (const event of earthquakes.events) {
      expect(event.longitude).toBeGreaterThanOrEqual(-180);
      expect(event.longitude).toBeLessThanOrEqual(180);
      expect(event.latitude).toBeGreaterThanOrEqual(-90);
      expect(event.latitude).toBeLessThanOrEqual(90);
      expect(event.depthKm).toBeGreaterThanOrEqual(0);
      expect(event.depthKm).toBeLessThanOrEqual(700);
    }
  });

  it('describes the local volume asset', () => {
    expect(volume.binary).toBe('volume-temperature.bin');
    expect(volume.resolution.reduce((a, b) => a * b, 1)).toBe(10976);
  });

  it('exposes scientific provenance without fake global precision', () => {
    expect(plates.metadata.classification).toBe('interpretive-model');
    expect(plates.metadata.crs).toContain('EPSG:4326');
    expect(plates.metadata.interpretiveUncertainty).toContain('not 10 m');
    expect(earthquakes.metadata.classification).toBe('observational');
    expect(earthquakes.metadata.interpretiveUncertainty).toContain('No global 10 m');
    expect(stations.metadata.classification).toBe('observational');
    expect(stations.metadata.positionalPrecision).toContain('no universal survey accuracy');
  });
});
