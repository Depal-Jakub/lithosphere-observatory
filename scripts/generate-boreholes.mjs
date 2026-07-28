import { mkdir, writeFile } from 'node:fs/promises';
import { createRng, between, choose, clamp, wrapLongitude, round } from './lib/prng.mjs';

const rng = createRng('lithosphere-boreholes-v1');
const outDir = new URL('../public/data/', import.meta.url);
const regions = [
  ['Atacama Shear', -70.15, -23.48],
  ['Iceland Ridge', -18.64, 64.98],
  ['Cascadia Forearc', -124.45, 44.31],
  ['East African Rift', 36.78, -2.18],
  ['Zagros Fold Belt', 51.82, 30.15],
  ['Kermadec Arc', -178.2, -29.5],
  ['Himalayan Foreland', 84.8, 28.4],
  ['Caribbean Transform', -72.5, 18.3],
];
const lithologies = ['Basalt', 'Gabbro', 'Granodiorite', 'Serpentinite', 'Peridotite', 'Schist', 'Eclogite', 'Metasediment'];
const flags = ['A', 'A-', 'B', 'C'];

const boreholes = [];
for (let i = 0; i < 24; i += 1) {
  const [region, baseLon, baseLat] = regions[i % regions.length];
  const maxDepthKm = round(between(rng, 3.2, 13.8), 2);
  const deviated = rng() > 0.42;
  const azimuth = between(rng, 0, 360);
  const drift = deviated ? between(rng, 0.05, 0.42) : between(rng, 0, 0.05);
  const longitude = wrapLongitude(baseLon + between(rng, -3.2, 3.2));
  const latitude = round(clamp(baseLat + between(rng, -2.3, 2.3), -83, 83), 4);
  const path = [];
  for (let step = 0; step <= 8; step += 1) {
    const t = step / 8;
    path.push({
      longitude: wrapLongitude(longitude + Math.sin((azimuth * Math.PI) / 180) * drift * t * t),
      latitude: round(clamp(latitude + Math.cos((azimuth * Math.PI) / 180) * drift * t * t, -83, 83), 4),
      depthKm: round(maxDepthKm * t, 3),
    });
  }
  const intervals = [];
  let current = 0;
  while (current < maxDepthKm - 0.05) {
    const thickness = Math.min(maxDepthKm - current, between(rng, 0.45, 2.2));
    const to = round(current + thickness, 3);
    const mid = (current + to) / 2;
    intervals.push({
      id: `bh-${String(i + 1).padStart(2, '0')}-int-${String(intervals.length + 1).padStart(2, '0')}`,
      fromKm: round(current, 3),
      toKm: to,
      lithology: choose(rng, lithologies),
      temperatureC: round(18 + mid * between(rng, 24, 41), 1),
      porosityPct: round(clamp(18 - mid * between(rng, 0.75, 1.3) + between(rng, -2, 3), 0.4, 23), 1),
      conductivityWmK: round(between(rng, 1.8, 5.4), 2),
      sample: `${region} ${choose(rng, ['core', 'cuttings', 'log', 'thin-section'])}`,
      qualityFlag: choose(rng, flags),
    });
    current = to;
  }
  boreholes.push({
    id: `BH-${String(i + 1).padStart(2, '0')}`,
    name: `${region} ${String.fromCharCode(65 + (i % 3))}`,
    region,
    deviated,
    collar: { longitude, latitude },
    maxDepthKm,
    path,
    intervals,
  });
}

await mkdir(outDir, { recursive: true });
await writeFile(
  new URL('boreholes.json', outDir),
  JSON.stringify({
    schema: 'lithosphere.synthetic.boreholes.v1',
    seed: 'lithosphere-boreholes-v1',
    generatedAt: '2026-07-28T01:42:31.000Z',
    units: {
      longitude: 'degrees',
      latitude: 'degrees',
      depth: 'km',
      temperature: 'C',
      porosity: 'percent',
      conductivity: 'W/mK',
    },
    boreholes,
  }, null, 2),
);

console.log(`Generated ${boreholes.length} boreholes.`);
