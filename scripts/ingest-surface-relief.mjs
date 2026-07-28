import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const WMS_BASE = 'https://wms.gebco.net/mapserv';
const ACCESSED_AT = '2026-07-28';
const assetDir = new URL('../public/assets/', import.meta.url);
const dataDir = new URL('../public/data/', import.meta.url);
const assetFile = new URL('gebco-2024-relief-2048.jpg', assetDir);
const metadataFile = new URL('surface-metadata.json', dataDir);
const query = new URLSearchParams({
  SERVICE: 'WMS',
  VERSION: '1.3.0',
  REQUEST: 'GetMap',
  LAYERS: 'GEBCO_LATEST',
  STYLES: 'default',
  CRS: 'EPSG:4326',
  BBOX: '-90,-180,90,180',
  WIDTH: '2048',
  HEIGHT: '1024',
  FORMAT: 'image/jpeg',
});
const sourceUrl = `${WMS_BASE}?${query}`;
const response = await fetch(sourceUrl, {
  headers: { 'user-agent': 'LITHOSPHERE surface ingest/1.0' },
});
if (!response.ok) {
  throw new Error(`GEBCO WMS request failed (${response.status})`);
}
const bytes = new Uint8Array(await response.arrayBuffer());
const sha256 = createHash('sha256').update(bytes).digest('hex');

await Promise.all([
  mkdir(assetDir, { recursive: true }),
  mkdir(dataDir, { recursive: true }),
]);
await writeFile(assetFile, bytes);
await writeFile(
  metadataFile,
  `${JSON.stringify(
    {
      schema: 'lithosphere.surface.provenance.v1',
      generatedAt: '2026-07-28T01:42:31.000Z',
      baseColor: {
        classification: 'observational-composite',
        title: 'NASA Blue Marble / Blue Marble Next Generation',
        runtimeResolution: '5400 x 2700 px in balanced and high modes',
        nominalPixelSpacing:
          'Approximately 7.4 km per pixel at the equator; lower toward the poles in equirectangular mapping.',
        purpose: 'Visual context only; not sampled as analytical terrain.',
        sourceUrl: 'https://visibleearth.nasa.gov/collection/1484/blue-marble',
      },
      relief: {
        classification: 'derived-visualization',
        title: 'GEBCO_2024 Grid shaded relief via official WMS',
        sourceGridInterval: '15 arc-seconds',
        runtimeResolution: '2048 x 1024 px WMS image',
        runtimePixelSpacing:
          'Approximately 19.5 km per pixel at the equator after downsampling.',
        interpretiveUncertainty:
          'The 15 arc-second grid interval is not source-data accuracy. Underlying bathymetry is heterogeneous and includes interpolated areas.',
        purpose:
          'Low-amplitude bump shading only; not exposed as analytical elevation values.',
        sourceUrl: WMS_BASE,
        citation:
          'GEBCO Compilation Group (2024) GEBCO 2024 Grid, doi:10.5285/1c44ce99-0a0d-5f4f-e063-7086abc0ea0f.',
        accessedAt: ACCESSED_AT,
        sha256,
      },
    },
    null,
    2,
  )}\n`,
);

console.log(`Stored GEBCO relief (${bytes.byteLength} bytes, sha256 ${sha256.slice(0, 12)}...).`);
