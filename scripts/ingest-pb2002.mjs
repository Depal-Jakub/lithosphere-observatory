import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const SERVICE =
  'https://services.arcgis.com/jIL9msH9OI208GCb/arcgis/rest/services/Tectonic_Plates_Boundaries_and_Orogens/FeatureServer';
const SOURCE_URL = `${SERVICE}/4`;
const CACHE_VERSION = 'pb2002-arcgis-2026-07-28';
const ACCESSED_AT = '2026-07-28';
const GENERATED_AT = '2026-07-28T01:42:31.000Z';
const RENDER_RESAMPLING_KM = 28;
const cacheDir = new URL('../data/sources/', import.meta.url);
const cacheFile = new URL(`${CACHE_VERSION}.json`, cacheDir);
const outputFile = new URL('../public/data/plates.json', import.meta.url);
const offline = process.argv.includes('--offline');

const TYPE_MAP = {
  CCB: 'convergent',
  OCB: 'convergent',
  SUB: 'convergent',
  CRB: 'divergent',
  OSR: 'divergent',
  CTF: 'transform',
  OTF: 'transform',
};

const PLATE_COLORS = [
  '#55E6E0',
  '#F04B43',
  '#B8F26D',
  '#E7E2D8',
  '#D7A13D',
  '#FF8A3D',
  '#8EA4AA',
  '#B4D96A',
  '#F0C76A',
  '#E28A70',
  '#8EDBEA',
  '#D9DF68',
];

function round(value, digits = 5) {
  const scale = 10 ** digits;
  return Math.round(Number(value) * scale) / scale;
}

function params(values) {
  return new URLSearchParams(
    Object.entries(values).map(([key, value]) => [key, String(value)]),
  );
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'LITHOSPHERE data ingest/1.0' },
  });
  if (!response.ok) {
    throw new Error(`Source request failed (${response.status}): ${url}`);
  }
  return response.json();
}

async function fetchStepPages() {
  const features = [];
  const pageSize = 2000;
  for (let offset = 0; ; offset += pageSize) {
    const query = params({
      where: '1=1',
      outFields:
        'OBJECTID,BOUNDARY_TYPE,SEQUENCE_NUM,START_LONG,START_LAT,FINAL_LONG,FINAL_LAT,PLATE_BOUNDARY,PLATE_BOUNDARY_CONT,STEP_LENGTH_KM,PLATE_VELOCITY,PLATE_VELOCITY_AZIMUTH,PLATE_VELOCITY_DIV_COMP,PLATE_VELOCITY_RL_COMP,STEP_CLASS,STEP_CLASS_CONT,PLATE_CODE_A,PLATE_CODE_B,PLATE_NAME_A,PLATE_NAME_B,Source',
      returnGeometry: false,
      orderByFields: 'OBJECTID',
      resultOffset: offset,
      resultRecordCount: pageSize,
      f: 'json',
    });
    const page = await fetchJson(`${SOURCE_URL}/query?${query}`);
    if (page.error) throw new Error(JSON.stringify(page.error));
    const rows = page.features ?? [];
    features.push(...rows.map((feature) => feature.attributes));
    if (rows.length < pageSize) break;
  }
  return features;
}

async function fetchPlateCentroids() {
  const query = params({
    where: '1=1',
    outFields: 'OBJECTID,PLATE_CODE,PLATE_NAME',
    returnGeometry: false,
    returnCentroid: true,
    orderByFields: 'OBJECTID',
    resultRecordCount: 2000,
    f: 'json',
  });
  const result = await fetchJson(`${SERVICE}/6/query?${query}`);
  if (result.error) throw new Error(JSON.stringify(result.error));
  return (result.features ?? []).map((feature) => ({
    objectId: feature.attributes.OBJECTID,
    code: feature.attributes.PLATE_CODE,
    name: feature.attributes.PLATE_NAME,
    longitude: feature.centroid.x,
    latitude: feature.centroid.y,
  }));
}

async function loadSnapshot() {
  if (offline) return JSON.parse(await readFile(cacheFile, 'utf8'));
  const [steps, plates] = await Promise.all([
    fetchStepPages(),
    fetchPlateCentroids(),
  ]);
  const snapshot = {
    schema: 'lithosphere.source.pb2002.arcgis.v1',
    sourceUrl: SOURCE_URL,
    accessedAt: ACCESSED_AT,
    steps,
    plates,
  };
  await mkdir(cacheDir, { recursive: true });
  await writeFile(cacheFile, `${JSON.stringify(snapshot, null, 2)}\n`);
  return snapshot;
}

function pointFromStep(step, prefix) {
  return {
    longitude: round(step[`${prefix}_LONG`]),
    latitude: round(step[`${prefix}_LAT`]),
  };
}

function wrappedDelta(a, b) {
  return Math.abs((((a - b + 180) % 360) + 360) % 360 - 180);
}

function pointsTouch(a, b) {
  return (
    Math.abs(a.latitude - b.latitude) < 0.002 &&
    wrappedDelta(a.longitude, b.longitude) < 0.002
  );
}

function averageAzimuth(steps) {
  let x = 0;
  let y = 0;
  for (const step of steps) {
    const weight = Math.max(0.001, Number(step.STEP_LENGTH_KM));
    const radians = (Number(step.PLATE_VELOCITY_AZIMUTH) * Math.PI) / 180;
    x += Math.sin(radians) * weight;
    y += Math.cos(radians) * weight;
  }
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

function weightedAverage(steps, field) {
  let total = 0;
  let weight = 0;
  for (const step of steps) {
    const stepWeight = Math.max(0.001, Number(step.STEP_LENGTH_KM));
    total += Number(step[field]) * stepWeight;
    weight += stepWeight;
  }
  return total / Math.max(weight, 0.001);
}

function buildBoundaryRuns(steps) {
  const runs = [];
  let active = null;

  const flush = () => {
    if (!active) return;
    runs.push(active);
    active = null;
  };

  for (const step of steps) {
    const start = pointFromStep(step, 'START');
    const end = pointFromStep(step, 'FINAL');
    const continuesClass = String(step.STEP_CLASS_CONT).toUpperCase() === 'TRUE';
    const continuesBoundary =
      String(step.PLATE_BOUNDARY_CONT).toUpperCase() === 'TRUE';
    const canAppend =
      active &&
      continuesClass &&
      continuesBoundary &&
      active.sourceClass === step.STEP_CLASS &&
      active.boundaryId === step.PLATE_BOUNDARY &&
      pointsTouch(active.points[active.points.length - 1], start);

    if (!canAppend) {
      flush();
      active = {
        boundaryId: step.PLATE_BOUNDARY,
        sourceClass: step.STEP_CLASS,
        sourceBoundaryType: step.BOUNDARY_TYPE,
        plateA: String(step.PLATE_CODE_A).toLowerCase(),
        plateB: String(step.PLATE_CODE_B).toLowerCase(),
        plateNameA: step.PLATE_NAME_A,
        plateNameB: step.PLATE_NAME_B,
        points: [start, end],
        steps: [step],
      };
    } else {
      active.points.push(end);
      active.steps.push(step);
    }
  }
  flush();

  return runs.map((run, index) => {
    const azimuthDeg = averageAzimuth(run.steps);
    const sourceLengthKm = run.steps.reduce(
      (sum, step) => sum + Number(step.STEP_LENGTH_KM),
      0,
    );
    return {
      id: `pb2002-${run.boundaryId.toLowerCase()}-${run.sourceClass.toLowerCase()}-${String(index + 1).padStart(4, '0')}`,
      boundaryId: run.boundaryId,
      name: `${run.plateNameA} / ${run.plateNameB} · ${run.sourceBoundaryType}`,
      type: TYPE_MAP[run.sourceClass] ?? 'uncertain',
      plateA: run.plateA,
      plateB: run.plateB,
      points: run.points,
      start: run.points[0],
      end: run.points[run.points.length - 1],
      movementVector: {
        azimuthDeg: round(azimuthDeg, 1),
        lon: round(Math.sin((azimuthDeg * Math.PI) / 180), 5),
        lat: round(Math.cos((azimuthDeg * Math.PI) / 180), 5),
      },
      speedMmYr: round(weightedAverage(run.steps, 'PLATE_VELOCITY'), 1),
      confidence: null,
      sourceClass: TYPE_MAP[run.sourceClass] ? run.sourceClass : 'UNK',
      sourceBoundaryType: run.sourceBoundaryType,
      sourceStepCount: run.steps.length,
      sourceLengthKm: round(sourceLengthKm, 1),
      sourceObjectIds: run.steps.map((step) => step.OBJECTID),
    };
  });
}

const snapshot = await loadSnapshot();
const cacheText = JSON.stringify(snapshot);
const cacheSha256 = createHash('sha256').update(cacheText).digest('hex');
const boundaries = buildBoundaryRuns(snapshot.steps);
const plates = snapshot.plates.map((plate, index) => ({
  id: String(plate.code).toLowerCase(),
  name: plate.name,
  shortName: plate.code,
  color: PLATE_COLORS[index % PLATE_COLORS.length],
  center: {
    longitude: round(plate.longitude),
    latitude: round(plate.latitude),
  },
  motion: null,
  confidence: null,
}));

const output = {
  schema: 'lithosphere.pb2002.boundaries.v2',
  generatedAt: GENERATED_AT,
  units: {
    longitude: 'decimal degrees',
    latitude: 'decimal degrees',
    speed: 'mm/year',
    length: 'km',
  },
  metadata: {
    classification: 'interpretive-model',
    title: 'PB2002 global plate boundary model',
    version: 'PB2002 / Bird 2003; ArcGIS service snapshot 2026-07-28',
    sourceUrl: SOURCE_URL,
    citation:
      'Bird, P. (2003), An updated digital model of plate boundaries, Geochemistry, Geophysics, Geosystems, 4(3), 1027.',
    doi: '10.1029/2001GC000252',
    crs: 'EPSG:4326 (service); rendered on a spherical Earth of radius 6371 km',
    positionalPrecision:
      'Decimal coordinates are retained to 5 places, but stored digits are not positional accuracy.',
    sourceResolution:
      'Source model digitization steps have published mean length 44.7 km and range 1-109 km.',
    interpretiveUncertainty:
      'No globally uniform positional uncertainty is supplied. Boundaries are model interpretations, not 10 m survey lines.',
    processing: [
      'ArcGIS PB2002 step attributes ingested without coordinate jitter.',
      'Only contiguous steps of the same source class are grouped.',
      'No geometric simplification is applied at ingest.',
      `Runtime geodesic interpolation targets at most ${RENDER_RESAMPLING_KM} km between rendered vertices.`,
    ],
    accessedAt: ACCESSED_AT,
    license:
      'Publicly queryable source with attribution text supplied by the service; retain Bird (2003) citation.',
    sourceFeatureCount: snapshot.steps.length,
    publishedFeatureCount: 5819,
    sourceFeatureCountNote:
      'The ArcGIS snapshot exposes 5 more records than the 5,819 steps described in the paper; no records are silently discarded.',
    renderResamplingKm: RENDER_RESAMPLING_KM,
    sourceStepLengthKm: {
      mean: 44.7,
      min: 1,
      max: 109,
    },
    cacheSha256,
  },
  plates,
  boundaries,
};

await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
await writeFile(outputFile, `${JSON.stringify(output, null, 2)}\n`);

console.log(
  `Ingested ${snapshot.steps.length} PB2002 steps into ${boundaries.length} semantic boundary runs and ${plates.length} plates.`,
);
