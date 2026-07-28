import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const SOURCE_URL = 'https://service.earthscope.org/fdsnws/station/1/query';
const ACCESSED_AT = '2026-07-28';
const offline = process.argv.includes('--offline');
const sourceDir = new URL('../data/sources/', import.meta.url);
const sourceCache = new URL(
  `earthscope-iu-stations-${ACCESSED_AT}.txt`,
  sourceDir,
);
const stationCodes = ['ANMO', 'PAYG', 'KIP', 'MAJO', 'NWAO', 'KONO'];
const query = new URLSearchParams({
  net: 'IU',
  sta: stationCodes.join(','),
  level: 'station',
  format: 'text',
  nodata: '404',
});
let text;
if (offline) {
  text = await readFile(sourceCache, 'utf8');
} else {
  const response = await fetch(`${SOURCE_URL}?${query}`, {
    headers: { 'user-agent': 'LITHOSPHERE station ingest/1.0' },
  });
  if (!response.ok) {
    throw new Error(`EarthScope station request failed (${response.status})`);
  }
  text = await response.text();
  await mkdir(sourceDir, { recursive: true });
  await writeFile(sourceCache, text);
}
const rows = text
  .split(/\r?\n/)
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const [network, station, latitude, longitude, elevation, siteName, startTime, endTime] =
      line.split('|').map((value) => value.trim());
    return {
      network,
      id: station,
      name: siteName,
      latitude: Number(latitude),
      longitude: Number(longitude),
      elevationM: Number(elevation),
      startTime,
      endTime: endTime || null,
    };
  });
const activeByCode = new Map();
for (const row of rows) {
  const existing = activeByCode.get(row.id);
  if (!existing || row.endTime === null || row.startTime > existing.startTime) {
    activeByCode.set(row.id, row);
  }
}
const stations = stationCodes
  .map((code) => activeByCode.get(code))
  .filter(Boolean);
const sha256 = createHash('sha256').update(text).digest('hex');
const output = {
  schema: 'lithosphere.earthscope.stations.v1',
  generatedAt: '2026-07-28T01:42:31.000Z',
  metadata: {
    classification: 'observational',
    title: 'EarthScope FDSN station metadata snapshot',
    version: `FDSN Station snapshot ${ACCESSED_AT}`,
    sourceUrl: SOURCE_URL,
    citation:
      'EarthScope Consortium, NSF SAGE Facility, FDSN Station Web Service.',
    crs: 'Geographic longitude/latitude as delivered by FDSN Station metadata',
    positionalPrecision:
      'Coordinate digits are retained from StationXML-derived text; no universal survey accuracy is inferred.',
    sourceResolution:
      'Station-level coordinates and elevation, one active epoch retained per selected station.',
    interpretiveUncertainty:
      'Station coordinates are observational metadata; site-specific survey uncertainty is not provided in this response.',
    processing: [
      'Only explicitly selected IU stations are requested.',
      'The active epoch is preferred; otherwise the latest available epoch is retained.',
      'No coordinate jitter or reprojection is applied before spherical rendering.',
      `Raw FDSN text response cached as ${sourceCache.pathname.split('/').at(-1)} for reproducible offline builds.`,
    ],
    accessedAt: ACCESSED_AT,
    license:
      'EarthScope data-service terms and network metadata attribution apply.',
    sourceSha256: sha256,
  },
  stations,
};
const outDir = new URL('../public/data/', import.meta.url);
await mkdir(outDir, { recursive: true });
await writeFile(
  new URL('stations.json', outDir),
  `${JSON.stringify(output, null, 2)}\n`,
);
console.log(`Ingested ${stations.length} active EarthScope stations.`);
