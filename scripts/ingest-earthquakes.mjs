import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const START_TIME = '2025-07-28T00:00:00.000Z';
const END_TIME = '2026-07-28T23:59:59.000Z';
const MINIMUM_MAGNITUDE = 4;
const ACCESSED_AT = '2026-07-28';
const GENERATED_AT = '2026-07-28T01:42:31.000Z';
const SOURCE_URL = 'https://earthquake.usgs.gov/fdsnws/event/1/';
const cacheDir = new URL('../data/sources/', import.meta.url);
const cacheFile = new URL(
  'usgs-earthquakes-m4-2025-07-28--2026-07-28.geojson',
  cacheDir,
);
const outputFile = new URL('../public/data/earthquakes.json', import.meta.url);
const platesFile = new URL('../public/data/plates.json', import.meta.url);
const offline = process.argv.includes('--offline');
const EARTH_RADIUS_KM = 6371;

function round(value, digits = 4) {
  const scale = 10 ** digits;
  return Math.round(Number(value) * scale) / scale;
}

function finiteOrNull(value) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

async function fetchCatalog() {
  if (offline) return JSON.parse(await readFile(cacheFile, 'utf8'));
  const query = new URLSearchParams({
    format: 'geojson',
    starttime: START_TIME,
    endtime: END_TIME,
    minmagnitude: String(MINIMUM_MAGNITUDE),
    eventtype: 'earthquake',
    orderby: 'time-asc',
    limit: '20000',
  });
  const response = await fetch(`${SOURCE_URL}query?${query}`, {
    headers: { 'user-agent': 'LITHOSPHERE data ingest/1.0' },
  });
  if (!response.ok) {
    throw new Error(`USGS request failed (${response.status})`);
  }
  const catalog = await response.json();
  await mkdir(cacheDir, { recursive: true });
  await writeFile(cacheFile, `${JSON.stringify(catalog)}\n`);
  return catalog;
}

function unitVector(point) {
  const latitude = (point.latitude * Math.PI) / 180;
  const longitude = (point.longitude * Math.PI) / 180;
  return {
    x: Math.cos(latitude) * Math.sin(longitude),
    y: Math.sin(latitude),
    z: Math.cos(latitude) * Math.cos(longitude),
  };
}

function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length,
  };
}

function longitudeFromUnit(vector) {
  return (Math.atan2(vector.x, vector.z) * 180) / Math.PI;
}

function latitudeFromUnit(vector) {
  return (Math.asin(Math.max(-1, Math.min(1, vector.y))) * 180) / Math.PI;
}

function chordDistanceKm(point, segment) {
  const p = unitVector(point);
  const a = segment.a;
  const b = segment.b;
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ap = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const denominator = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z || 1;
  const t = Math.max(
    0,
    Math.min(1, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / denominator),
  );
  const nearest = normalize({
    x: a.x + ab.x * t,
    y: a.y + ab.y * t,
    z: a.z + ab.z * t,
  });
  const angle = Math.acos(
    Math.max(-1, Math.min(1, p.x * nearest.x + p.y * nearest.y + p.z * nearest.z)),
  );
  return angle * EARTH_RADIUS_KM;
}

function bucketKey(longitude, latitude, bucketSize = 8) {
  const x = Math.floor((longitude + 180) / bucketSize);
  const y = Math.floor((latitude + 90) / bucketSize);
  return `${x}:${y}`;
}

function buildBoundaryIndex(boundaries) {
  const buckets = new Map();
  const all = [];
  for (const boundary of boundaries) {
    for (let index = 0; index < boundary.points.length - 1; index += 1) {
      const a = unitVector(boundary.points[index]);
      const b = unitVector(boundary.points[index + 1]);
      const midpoint = normalize({
        x: a.x + b.x,
        y: a.y + b.y,
        z: a.z + b.z,
      });
      const segment = {
        boundary,
        a,
        b,
        longitude: longitudeFromUnit(midpoint),
        latitude: latitudeFromUnit(midpoint),
      };
      all.push(segment);
      for (const point of [
        boundary.points[index],
        boundary.points[index + 1],
        { longitude: segment.longitude, latitude: segment.latitude },
      ]) {
        const key = bucketKey(point.longitude, point.latitude);
        const rows = buckets.get(key) ?? [];
        rows.push(segment);
        buckets.set(key, rows);
      }
    }
  }
  return { buckets, all };
}

function nearestBoundary(point, index) {
  const bucketSize = 8;
  const originX = Math.floor((point.longitude + 180) / bucketSize);
  const originY = Math.floor((point.latitude + 90) / bucketSize);
  const candidates = new Set();
  for (let ring = 0; ring <= 5 && candidates.size < 24; ring += 1) {
    for (let x = originX - ring; x <= originX + ring; x += 1) {
      for (let y = originY - ring; y <= originY + ring; y += 1) {
        if (
          ring > 0 &&
          x > originX - ring &&
          x < originX + ring &&
          y > originY - ring &&
          y < originY + ring
        ) {
          continue;
        }
        const wrappedX = ((x % 45) + 45) % 45;
        for (const segment of index.buckets.get(`${wrappedX}:${y}`) ?? []) {
          candidates.add(segment);
        }
      }
    }
  }
  const search = candidates.size ? candidates : index.all;
  let nearest = null;
  let minimumDistance = Number.POSITIVE_INFINITY;
  for (const segment of search) {
    const distance = chordDistanceKm(point, segment);
    if (distance < minimumDistance) {
      minimumDistance = distance;
      nearest = segment.boundary;
    }
  }
  return { boundary: nearest, distanceKm: minimumDistance };
}

const [catalog, plates] = await Promise.all([
  fetchCatalog(),
  JSON.parse(await readFile(platesFile, 'utf8')),
]);
const cacheSha256 = createHash('sha256')
  .update(JSON.stringify(catalog))
  .digest('hex');
const boundaryIndex = buildBoundaryIndex(plates.boundaries);

const events = catalog.features
  .filter(
    (feature) =>
      feature.geometry?.type === 'Point' &&
      feature.geometry.coordinates?.length >= 3 &&
      Number.isFinite(feature.properties?.mag),
  )
  .map((feature) => {
    const [longitude, latitude, depthKm] = feature.geometry.coordinates;
    const nearest = nearestBoundary({ longitude, latitude }, boundaryIndex);
    const boundary = nearest.boundary;
    return {
      id: feature.id,
      longitude: round(longitude, 5),
      latitude: round(latitude, 5),
      depthKm: round(Math.max(0, depthKm), 2),
      magnitude: round(feature.properties.mag, 1),
      timestamp: new Date(feature.properties.time).toISOString(),
      mechanism: 'unreported',
      confidence: null,
      plateBoundaryDistanceKm: round(nearest.distanceKm, 1),
      clusterId: boundary?.boundaryId ?? 'intraplate',
      boundaryId: boundary?.id ?? 'unresolved',
      plateA: boundary?.plateA ?? 'unknown',
      plateB: boundary?.plateB ?? 'unknown',
      magnitudeType: feature.properties.magType ?? 'unknown',
      locationName: feature.properties.place ?? 'Location not supplied',
      catalogStatus: feature.properties.status ?? 'unknown',
      sourceUrl: feature.properties.url ?? `${SOURCE_URL}query`,
      quality: {
        stationCount: finiteOrNull(feature.properties.nst),
        azimuthalGapDeg: finiteOrNull(feature.properties.gap),
        minimumDistanceDeg: finiteOrNull(feature.properties.dmin),
        rmsSeconds: finiteOrNull(feature.properties.rms),
      },
    };
  })
  .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

const output = {
  schema: 'lithosphere.usgs.earthquakes.v2',
  generatedAt: GENERATED_AT,
  sampleWindow: {
    start: START_TIME,
    end: END_TIME,
  },
  units: {
    longitude: 'decimal degrees',
    latitude: 'decimal degrees',
    depth: 'km below reference surface',
    magnitude: 'catalog magnitude; type stored per event',
    timestamp: 'UTC',
    plateBoundaryDistance: 'km, derived against PB2002',
  },
  metadata: {
    classification: 'observational',
    title: 'USGS ComCat earthquake catalog snapshot',
    version: `FDSN snapshot ${ACCESSED_AT}`,
    sourceUrl: `${SOURCE_URL}query`,
    citation: 'U.S. Geological Survey Earthquake Catalog (ComCat), FDSN Event Web Service.',
    crs: 'WGS84-style geographic longitude/latitude; depth in kilometers',
    positionalPrecision:
      'Coordinates retain catalog digits. Numeric precision is not location accuracy.',
    sourceResolution:
      'Per-event network geometry and review state vary; summary feed quality fields are retained when present.',
    interpretiveUncertainty:
      'Horizontal and depth uncertainty are event-specific and are not guaranteed in the summary response. No global 10 m claim is made.',
    processing: [
      'Earthquake events are not spatially jittered or repositioned.',
      'Nearest PB2002 boundary association is derived with a spherical chord projection over source steps.',
      'Focal mechanisms are not invented when absent from the catalog summary.',
    ],
    accessedAt: ACCESSED_AT,
    license:
      'USGS-authored or produced data are generally public domain; catalog terms and partner-source notices still apply.',
    minimumMagnitude: MINIMUM_MAGNITUDE,
    sourceEventCount: events.length,
    boundaryAssociation:
      'Derived nearest PB2002 source step; association is contextual and does not establish causality.',
    cacheSha256,
  },
  events,
};

await writeFile(outputFile, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Ingested ${events.length} USGS earthquake events.`);
