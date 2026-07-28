import type { GeoDepthPoint, GeoPoint } from '../types';
import { EARTH_RADIUS_KM } from '../data/layers';

export function degToRad(value: number): number {
  return (value * Math.PI) / 180;
}

export function radToDeg(value: number): number {
  return (value * 180) / Math.PI;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function wrapLongitude(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

export function radiusFromDepth(depthKm: number): number {
  return clamp((EARTH_RADIUS_KM - depthKm) / EARTH_RADIUS_KM, 0, 1.04);
}

export function lonLatDepthToArray(point: GeoDepthPoint): [number, number, number] {
  const lat = degToRad(point.latitude);
  const lon = degToRad(point.longitude);
  const r = radiusFromDepth(point.depthKm);
  return [Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r];
}

export function lonLatToSurfaceArray(point: GeoPoint, radius = 1): [number, number, number] {
  const [x, y, z] = lonLatDepthToArray({ ...point, depthKm: (1 - radius) * EARTH_RADIUS_KM });
  return [x, y, z];
}

export function vectorToLonLat(vector: { x: number; y: number; z: number }): GeoPoint {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  const x = vector.x / length;
  const y = vector.y / length;
  const z = vector.z / length;
  return {
    longitude: wrapLongitude(radToDeg(Math.atan2(x, z))),
    latitude: clamp(radToDeg(Math.asin(y)), -90, 90),
  };
}

export function vectorToLonLatDepth(vector: {
  x: number;
  y: number;
  z: number;
}): GeoDepthPoint {
  const position = vectorToLonLat(vector);
  const radius = Math.hypot(vector.x, vector.y, vector.z);
  return {
    ...position,
    depthKm: clamp((1 - radius) * EARTH_RADIUS_KM, -0.04 * EARTH_RADIUS_KM, EARTH_RADIUS_KM),
  };
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = degToRad(b.latitude - a.latitude);
  const dLon = degToRad(wrapLongitude(b.longitude - a.longitude));
  const latA = degToRad(a.latitude);
  const latB = degToRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function interpolateGreatCircle(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const av = lonLatToUnit(a);
  const bv = lonLatToUnit(b);
  const dot = clamp(av.x * bv.x + av.y * bv.y + av.z * bv.z, -1, 1);
  const omega = Math.acos(dot);
  if (omega < 1e-6) return { longitude: a.longitude, latitude: a.latitude };
  const sinOmega = Math.sin(omega);
  const s0 = Math.sin((1 - t) * omega) / sinOmega;
  const s1 = Math.sin(t * omega) / sinOmega;
  return vectorToLonLat({
    x: av.x * s0 + bv.x * s1,
    y: av.y * s0 + bv.y * s1,
    z: av.z * s0 + bv.z * s1,
  });
}

export function lonLatToUnit(point: GeoPoint): { x: number; y: number; z: number } {
  const [x, y, z] = lonLatToSurfaceArray(point, 1);
  return { x, y, z };
}

export function sphericalPath(points: GeoPoint[], subdivisions = 24): GeoPoint[] {
  if (points.length < 2) return points;
  const path: GeoPoint[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    for (let step = 0; step < subdivisions; step += 1) {
      path.push(interpolateGreatCircle(a, b, step / subdivisions));
    }
  }
  path.push(points[points.length - 1]);
  return path;
}

export function formatCoord(value: number, axis: 'lat' | 'lon'): string {
  const suffix = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(2)}° ${suffix}`;
}
