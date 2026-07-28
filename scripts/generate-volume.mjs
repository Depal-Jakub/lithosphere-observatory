import { mkdir, writeFile } from 'node:fs/promises';
import { createRng, round } from './lib/prng.mjs';

const rng = createRng('lithosphere-volume-v1');
const outDir = new URL('../public/data/', import.meta.url);
const resolution = [28, 14, 28];
const [nx, ny, nz] = resolution;
const values = new Float32Array(nx * ny * nz);
const anomalies = [
  { id: 'plume-andes', longitude: -71, latitude: -22, depthKm: 180, radiusKm: 420, deltaC: 240 },
  { id: 'ridge-iceland', longitude: -20, latitude: 64, depthKm: 95, radiusKm: 360, deltaC: 190 },
  { id: 'kermadec-slab-cool', longitude: -178, latitude: -29, depthKm: 360, radiusKm: 520, deltaC: -160 },
  { id: 'african-superplume', longitude: 28, latitude: -16, depthKm: 1450, radiusKm: 900, deltaC: 310 },
];

function angularDistanceKm(lonA, latA, lonB, latB) {
  const rad = Math.PI / 180;
  const dLat = (latB - latA) * rad;
  const dLon = (lonB - lonA) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

let index = 0;
for (let z = 0; z < nz; z += 1) {
  const longitude = -180 + (360 * z) / (nz - 1);
  for (let y = 0; y < ny; y += 1) {
    const latitude = -70 + (140 * y) / (ny - 1);
    for (let x = 0; x < nx; x += 1) {
      const depthKm = 20 + (2850 * x) / (nx - 1);
      let anomaly = Math.sin(x * 0.73) * 12 + Math.cos((y + z) * 0.41) * 9 + (rng() - 0.5) * 7;
      for (const blob of anomalies) {
        const lateral = angularDistanceKm(longitude, latitude, blob.longitude, blob.latitude);
        const vertical = Math.abs(depthKm - blob.depthKm);
        const dist = Math.sqrt(lateral * lateral + vertical * vertical);
        anomaly += blob.deltaC * Math.exp(-(dist * dist) / (2 * blob.radiusKm * blob.radiusKm));
      }
      values[index] = anomaly;
      index += 1;
    }
  }
}

await mkdir(outDir, { recursive: true });
await writeFile(new URL('volume-temperature.bin', outDir), Buffer.from(values.buffer));
await writeFile(
  new URL('volume-field.json', outDir),
  JSON.stringify({
    schema: 'lithosphere.synthetic.volume.v1',
    seed: 'lithosphere-volume-v1',
    generatedAt: '2026-07-28T01:42:31.000Z',
    field: 'temperature anomaly',
    units: {
      longitude: 'degrees',
      latitude: 'degrees',
      depth: 'km',
      value: 'C anomaly',
    },
    resolution,
    bounds: {
      longitude: [-180, 180],
      latitude: [-70, 70],
      depthKm: [20, 2870],
    },
    binary: 'volume-temperature.bin',
    anomalies: anomalies.map((item) => ({ ...item, deltaC: round(item.deltaC, 1) })),
    transferFunctions: [
      { id: 'magma', label: 'Magma +220 C', thresholdC: 120, color: '#FF6B35' },
      { id: 'cool-slab', label: 'Cool slab -110 C', thresholdC: -80, color: '#55E6E0' },
      { id: 'deep-plume', label: 'Deep plume +300 C', thresholdC: 210, color: '#B8F26D' },
    ],
  }, null, 2),
);

console.log(`Generated ${values.length} volume samples.`);
