import type {
  Borehole,
  EarthquakeEvent,
  GeoPoint,
  SeismicStation,
  StationArrival,
  TransectProfile,
  TransectProfileSample,
} from '../types';
import { haversineKm, interpolateGreatCircle } from './coordinates';
import { EARTH_RADIUS_KM } from '../scene/earth/layerModel';

export type BodyWaveType = 'p' | 's';

export function radialWaveVelocityKmS(
  type: BodyWaveType,
  depthKm: number,
): number {
  const depth = Math.max(0, Math.min(EARTH_RADIUS_KM, depthKm));
  if (type === 'p') {
    if (depth < 70) return 6.2;
    if (depth < 410) return 8.2;
    if (depth < 660) return 9.4;
    if (depth < 2890) return 11.1;
    if (depth < 5150) return 9.2;
    return 11.3;
  }
  if (depth < 70) return 3.55;
  if (depth < 410) return 4.6;
  if (depth < 660) return 5.05;
  if (depth < 2890) return 6.05;
  if (depth < 5150) return 0;
  return 3.65;
}

export function canWaveTraverseDepth(
  type: BodyWaveType,
  depthKm: number,
): boolean {
  return radialWaveVelocityKmS(type, depthKm) > 0;
}

export function approximateBodyWaveTravelTime(
  type: BodyWaveType,
  distanceKm: number,
  sourceDepthKm: number,
): number {
  const surfaceVelocity = radialWaveVelocityKmS(type, Math.min(sourceDepthKm, 660));
  if (surfaceVelocity <= 0) return Number.POSITIVE_INFINITY;
  const depthPenalty = sourceDepthKm * (type === 'p' ? 0.2 : 0.24);
  const pathKm = Math.hypot(distanceKm, depthPenalty);
  const mantleBoost = distanceKm > 5000 ? (type === 'p' ? 1.16 : 1.1) : 1;
  return pathKm / (surfaceVelocity * mantleBoost);
}

export function buildWaveArrivals(event: EarthquakeEvent, stations: SeismicStation[], elapsedSeconds = 0): StationArrival[] {
  return stations.map((station, stationIndex) => {
    const distanceKm = haversineKm(event, station);
    const pSeconds = approximateBodyWaveTravelTime(
      'p',
      distanceKm,
      event.depthKm,
    );
    const sSeconds = approximateBodyWaveTravelTime(
      's',
      distanceKm,
      event.depthKm,
    );
    const surfaceSeconds = distanceKm / 3.35;
    const trace = makeTrace(stationIndex, event.magnitude, pSeconds, sSeconds, surfaceSeconds);
    return {
      stationId: station.id,
      distanceKm,
      pSeconds,
      sSeconds,
      surfaceSeconds,
      arrivedP: elapsedSeconds >= pSeconds,
      arrivedS: elapsedSeconds >= sSeconds,
      arrivedSurface: elapsedSeconds >= surfaceSeconds,
      trace,
    };
  });
}

export function sampleBoreholeAtDepth(
  borehole: Borehole,
  depthKm: number,
): {
  point: Borehole['path'][number];
  interval: Borehole['intervals'][number] | undefined;
} {
  const depth = Math.max(0, Math.min(borehole.maxDepthKm, depthKm));
  const interval = borehole.intervals.find(
    (item) => depth >= item.fromKm && depth <= item.toKm,
  );
  if (borehole.path.length === 0) {
    return {
      point: { ...borehole.collar, depthKm: depth },
      interval,
    };
  }
  const upperIndex = borehole.path.findIndex((point) => point.depthKm >= depth);
  if (upperIndex <= 0) return { point: borehole.path[0], interval };
  if (upperIndex < 0) {
    return { point: borehole.path[borehole.path.length - 1], interval };
  }
  const a = borehole.path[upperIndex - 1];
  const b = borehole.path[upperIndex];
  const t = (depth - a.depthKm) / Math.max(1e-6, b.depthKm - a.depthKm);
  return {
    point: {
      longitude: a.longitude + (b.longitude - a.longitude) * t,
      latitude: a.latitude + (b.latitude - a.latitude) * t,
      depthKm: depth,
    },
    interval,
  };
}

function makeTrace(index: number, magnitude: number, p: number, s: number, surface: number): number[] {
  const samples = 96;
  const out: number[] = [];
  const duration = Math.max(surface + 90, 210);
  for (let i = 0; i < samples; i += 1) {
    const t = (i / (samples - 1)) * duration;
    const pPulse = pulse(t, p, 8) * 0.42;
    const sPulse = pulse(t, s, 12) * 0.88;
    const surfacePulse = pulse(t, surface, 20) * 0.58;
    const carrier = Math.sin(i * 1.71 + index) * 0.26 + Math.sin(i * 0.47 + magnitude) * 0.18;
    out.push((pPulse + sPulse + surfacePulse) * carrier * (0.45 + magnitude / 8));
  }
  return out;
}

function pulse(t: number, center: number, width: number): number {
  const normalized = (t - center) / width;
  return Math.exp(-normalized * normalized);
}

export function buildTransectProfile(
  points: GeoPoint[],
  events: EarthquakeEvent[],
  boreholes: Borehole[],
  verticalExaggeration = 3,
): TransectProfile {
  if (points.length < 2) {
    return {
      id: 'transect-empty',
      points,
      lengthKm: 0,
      verticalExaggeration,
      samples: [],
    };
  }

  const segmentLengths: number[] = [];
  let totalKm = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const length = haversineKm(points[i], points[i + 1]);
    segmentLengths.push(length);
    totalKm += length;
  }

  const sampleCount = Math.max(40, Math.min(180, Math.round(totalKm / 55)));
  const samples: TransectProfileSample[] = [];
  for (let i = 0; i < sampleCount; i += 1) {
    const distanceKm = (i / (sampleCount - 1)) * totalKm;
    const position = pointAtDistance(points, segmentLengths, distanceKm);
    const influence = Math.sin(position.longitude * 0.051) + Math.cos(position.latitude * 0.083);
    const topographyKm = Math.max(0, influence * 1.1 + Math.sin(distanceKm / 380) * 0.45);
    const bathymetryKm = Math.max(0, -influence * 1.4 + Math.cos(distanceKm / 420) * 0.7);
    const mohoKm = 22 + Math.abs(Math.sin(position.longitude * 0.031) * 24) + Math.max(0, topographyKm) * 4;
    const slabKm = 80 + ((distanceKm / Math.max(totalKm, 1)) ** 1.15) * 520 + Math.max(0, -influence) * 90;
    const temperatureC = 80 + slabKm * 0.56 + topographyKm * 15 - bathymetryKm * 9;
    const hypocenters = events.reduce((count, event) => {
      const dist = haversineKm(position, event);
      return count + (dist < 85 && event.depthKm < 700 ? 1 : 0);
    }, 0);
    const boreholeIds = boreholes
      .filter((borehole) => haversineKm(position, borehole.collar) < 110)
      .slice(0, 4)
      .map((borehole) => borehole.id);
    samples.push({
      distanceKm,
      longitude: position.longitude,
      latitude: position.latitude,
      topographyKm,
      bathymetryKm,
      mohoKm,
      slabKm,
      temperatureC,
      hypocenters,
      boreholeIds,
    });
  }

  return {
    id: `transect-${Math.round(totalKm)}-${points.length}`,
    points,
    lengthKm: totalKm,
    verticalExaggeration,
    samples,
  };
}

function pointAtDistance(points: GeoPoint[], segmentLengths: number[], targetKm: number): GeoPoint {
  let walked = 0;
  for (let i = 0; i < segmentLengths.length; i += 1) {
    const segment = segmentLengths[i];
    if (walked + segment >= targetKm) {
      return interpolateGreatCircle(points[i], points[i + 1], (targetKm - walked) / segment);
    }
    walked += segment;
  }
  return points[points.length - 1];
}

export function sampleVolumeAt(
  value: Float32Array,
  resolution: [number, number, number],
  longitude: number,
  latitude: number,
  depthKm: number,
): number {
  const [nx, ny, nz] = resolution;
  const x = Math.min(nx - 1, Math.max(0, Math.round(((depthKm - 20) / 2850) * (nx - 1))));
  const y = Math.min(ny - 1, Math.max(0, Math.round(((latitude + 70) / 140) * (ny - 1))));
  const z = Math.min(nz - 1, Math.max(0, Math.round(((longitude + 180) / 360) * (nz - 1))));
  return value[z * ny * nx + y * nx + x] ?? 0;
}
