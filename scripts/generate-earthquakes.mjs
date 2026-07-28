import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRng, between, choose, clamp, wrapLongitude, round, normalish } from './lib/prng.mjs';

const rng = createRng('lithosphere-earthquakes-v1');
const outDir = new URL('../public/data/', import.meta.url);
const platesData = JSON.parse(await readFile(new URL('plates.json', outDir), 'utf8'));
const mechanismsByType = {
  convergent: ['reverse', 'thrust', 'oblique-reverse'],
  divergent: ['normal', 'oblique-normal'],
  transform: ['strike-slip', 'oblique-strike-slip'],
};
const clusters = ['arc-west', 'ridge-north', 'ridge-south', 'slab-edge', 'transform-step', 'backarc', 'intraplate'];
const sampleStart = Date.parse('2025-07-28T01:42:31.000Z');
const sampleEnd = Date.parse('2026-07-28T01:42:31.000Z');

function depthForType(type) {
  if (type === 'convergent') {
    const slabMix = rng();
    if (slabMix > 0.72) return between(rng, 180, 690);
    if (slabMix > 0.38) return between(rng, 50, 180);
    return between(rng, 4, 55);
  }
  if (type === 'divergent') return between(rng, 1, 42);
  return between(rng, 3, 110);
}

function magnitude() {
  const u = rng();
  const mag = 2 + Math.pow(u, 2.7) * 5.6 + (rng() > 0.985 ? between(rng, 0.8, 1.4) : 0);
  return clamp(round(mag, 1), 1.9, 8.7);
}

const events = [];
for (let i = 0; i < 2500; i += 1) {
  const boundary = choose(rng, platesData.boundaries);
  const t = rng();
  const lonBase = boundary.start.longitude + (boundary.end.longitude - boundary.start.longitude) * t;
  const latBase = boundary.start.latitude + (boundary.end.latitude - boundary.start.latitude) * t;
  const boundaryDistance = Math.abs(normalish(rng)) * (boundary.type === 'convergent' ? 38 : 24);
  const jitterLon = normalish(rng) * boundaryDistance * 0.055;
  const jitterLat = normalish(rng) * boundaryDistance * 0.045;
  const depthKm = depthForType(boundary.type);
  const mag = magnitude();
  const timestamp = new Date(sampleStart + Math.floor(rng() * (sampleEnd - sampleStart))).toISOString();
  const clusterId = `${choose(rng, clusters)}-${boundary.boundaryId}`;
  events.push({
    id: `us${String(700000 + i).padStart(6, '0')}${clusterId.slice(0, 2)}`,
    longitude: wrapLongitude(lonBase + jitterLon),
    latitude: round(clamp(latBase + jitterLat, -88.5, 88.5), 4),
    depthKm: round(depthKm, 2),
    magnitude: mag,
    timestamp,
    mechanism: choose(rng, mechanismsByType[boundary.type]),
    confidence: round(between(rng, 0.58, 0.99), 2),
    plateBoundaryDistanceKm: round(boundaryDistance, 2),
    clusterId,
    boundaryId: boundary.id,
    plateA: boundary.plateA,
    plateB: boundary.plateB,
  });
}

events.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

await mkdir(outDir, { recursive: true });
await writeFile(
  new URL('earthquakes.json', outDir),
  JSON.stringify({
    schema: 'lithosphere.synthetic.earthquakes.v1',
    seed: 'lithosphere-earthquakes-v1',
    generatedAt: '2026-07-28T01:42:31.000Z',
    sampleWindow: {
      start: new Date(sampleStart).toISOString(),
      end: new Date(sampleEnd).toISOString(),
    },
    units: {
      longitude: 'degrees',
      latitude: 'degrees',
      depth: 'km',
      magnitude: 'Mw synthetic',
      timestamp: 'UTC',
    },
    events,
  }, null, 2),
);

console.log(`Generated ${events.length} synthetic seismic events.`);
