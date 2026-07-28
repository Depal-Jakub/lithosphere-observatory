import { mkdir, writeFile } from 'node:fs/promises';
import { createRng, between, clamp, wrapLongitude, round } from './lib/prng.mjs';

const rng = createRng('lithosphere-plates-v1');
const outDir = new URL('../public/data/', import.meta.url);

const plates = [
  ['pac', 'Pacific', [-145, 5], '#55E6E0', 292, 83],
  ['naz', 'Nazca', [-92, -18], '#E84A5F', 78, 68],
  ['sam', 'South American', [-58, -18], '#B8F26D', 275, 31],
  ['nam', 'North American', [-104, 45], '#E7E2D8', 248, 19],
  ['eur', 'Eurasian', [68, 48], '#7E898E', 92, 22],
  ['afr', 'African', [22, 1], '#FF6B35', 34, 27],
  ['ant', 'Antarctic', [30, -72], '#90A4AE', 12, 14],
  ['aus', 'Indo-Australian', [116, -23], '#C7F970', 18, 58],
  ['ind', 'Indian', [78, 14], '#F6C85F', 29, 43],
  ['ara', 'Arabian', [46, 24], '#F28C6B', 19, 24],
  ['phi', 'Philippine Sea', [134, 17], '#9BE7FF', 296, 72],
  ['car', 'Caribbean', [-76, 16], '#E8F26D', 82, 21],
].map(([id, name, center, color, azimuthDeg, speedMmYr]) => ({
  id,
  name,
  shortName: String(name).split(' ')[0].toUpperCase(),
  center: { longitude: center[0], latitude: center[1] },
  color,
  motion: {
    azimuthDeg,
    speedMmYr,
    vectorLonLat: {
      lon: round(Math.sin((Number(azimuthDeg) * Math.PI) / 180) * Number(speedMmYr) / 80, 4),
      lat: round(Math.cos((Number(azimuthDeg) * Math.PI) / 180) * Number(speedMmYr) / 80, 4),
    },
  },
  confidence: round(between(rng, 0.76, 0.98), 2),
}));

const arcs = [
  ['pac-naz', 'Pacific Rise / Nazca Trench', 'convergent', 'pac', 'naz', [-114, -54], [-79, 11], 7],
  ['naz-sam', 'Andean Subduction Front', 'convergent', 'naz', 'sam', [-82, -55], [-70, 11], 7],
  ['car-nam', 'Caribbean Transform Step', 'transform', 'car', 'nam', [-91, 8], [-61, 21], 5],
  ['nam-pac', 'Cascadia-Aleutian Composite', 'convergent', 'nam', 'pac', [-158, 53], [-124, 37], 5],
  ['afr-sam', 'Mid Atlantic Ridge South', 'divergent', 'afr', 'sam', [-36, -55], [-18, 4], 7],
  ['nam-eur', 'Mid Atlantic Ridge North', 'divergent', 'nam', 'eur', [-43, 18], [-20, 67], 6],
  ['afr-eur', 'Mediterranean Collision Belt', 'convergent', 'afr', 'eur', [-8, 34], [43, 39], 5],
  ['ara-eur', 'Zagros-Taurus Compression', 'convergent', 'ara', 'eur', [36, 29], [63, 37], 4],
  ['ind-eur', 'Himalayan Underthrust', 'convergent', 'ind', 'eur', [67, 28], [99, 31], 5],
  ['aus-pac', 'Tonga-Kermadec Arc', 'convergent', 'aus', 'pac', [152, -48], [-174, -13], 6],
  ['phi-eur', 'Ryukyu-Izu Arc', 'convergent', 'phi', 'eur', [121, 25], [150, 36], 4],
  ['ant-aus', 'Southeast Indian Ridge', 'divergent', 'ant', 'aus', [65, -58], [145, -48], 5],
].map(([id, name, type, plateA, plateB, start, end, count]) => ({
  id,
  name,
  type,
  plateA,
  plateB,
  start,
  end,
  count,
}));

const typeBase = {
  divergent: { speed: [14, 68], depth: [12, 90], phase: 1.7 },
  convergent: { speed: [28, 104], depth: [120, 700], phase: 2.8 },
  transform: { speed: [9, 55], depth: [18, 130], phase: 3.6 },
};

const boundaries = [];
for (const arc of arcs) {
  const settings = typeBase[arc.type];
  for (let i = 0; i < arc.count; i += 1) {
    const t0 = i / arc.count;
    const t1 = (i + 1) / arc.count;
    const curve = Math.sin((t0 + rng() * 0.12) * Math.PI * settings.phase) * 2.6;
    const curveNext = Math.sin((t1 + rng() * 0.12) * Math.PI * settings.phase) * 2.6;
    const lon0 = wrapLongitude(arc.start[0] + (arc.end[0] - arc.start[0]) * t0 + curve + between(rng, -1.5, 1.5));
    const lat0 = clamp(arc.start[1] + (arc.end[1] - arc.start[1]) * t0 + curve * 0.45 + between(rng, -1.2, 1.2), -82, 82);
    const lon1 = wrapLongitude(arc.start[0] + (arc.end[0] - arc.start[0]) * t1 + curveNext + between(rng, -1.5, 1.5));
    const lat1 = clamp(arc.start[1] + (arc.end[1] - arc.start[1]) * t1 + curveNext * 0.45 + between(rng, -1.2, 1.2), -82, 82);
    const azimuthDeg = round((Math.atan2(lon1 - lon0, lat1 - lat0) * 180) / Math.PI + 360, 1) % 360;
    boundaries.push({
      id: `${arc.id}-${String(i + 1).padStart(2, '0')}`,
      boundaryId: arc.id,
      name: `${arc.name} ${i + 1}`,
      type: arc.type,
      plateA: arc.plateA,
      plateB: arc.plateB,
      start: { longitude: lon0, latitude: round(lat0, 4) },
      end: { longitude: lon1, latitude: round(lat1, 4) },
      movementVector: {
        azimuthDeg,
        lon: round(Math.sin((azimuthDeg * Math.PI) / 180), 4),
        lat: round(Math.cos((azimuthDeg * Math.PI) / 180), 4),
      },
      speedMmYr: round(between(rng, settings.speed[0], settings.speed[1]), 1),
      confidence: round(between(rng, 0.68, 0.98), 2),
      influenceDepthKm: round(between(rng, settings.depth[0], settings.depth[1]), 1),
      strain: round(between(rng, 0.15, 1), 3),
    });
  }
}

await mkdir(outDir, { recursive: true });
await writeFile(
  new URL('plates.json', outDir),
  JSON.stringify({
    schema: 'lithosphere.synthetic.plates.v1',
    seed: 'lithosphere-plates-v1',
    generatedAt: '2026-07-28T01:42:31.000Z',
    units: {
      longitude: 'degrees',
      latitude: 'degrees',
      speed: 'mm/year',
      depth: 'km',
    },
    plates,
    boundaries,
  }, null, 2),
);

console.log(`Generated ${plates.length} plates and ${boundaries.length} boundary segments.`);
