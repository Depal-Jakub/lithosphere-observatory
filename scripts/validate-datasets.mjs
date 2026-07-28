import { readFile } from 'node:fs/promises';

const dataDir = new URL('../public/data/', import.meta.url);
const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function inRange(value, min, max, label) {
  assert(Number.isFinite(value) && value >= min && value <= max, `${label} out of range: ${value}`);
}

const plates = JSON.parse(await readFile(new URL('plates.json', dataDir), 'utf8'));
const earthquakes = JSON.parse(await readFile(new URL('earthquakes.json', dataDir), 'utf8'));
const stations = JSON.parse(await readFile(new URL('stations.json', dataDir), 'utf8'));
const boreholes = JSON.parse(await readFile(new URL('boreholes.json', dataDir), 'utf8'));
const volume = JSON.parse(await readFile(new URL('volume-field.json', dataDir), 'utf8'));
const volumeBin = await readFile(new URL(volume.binary, dataDir));

assert(plates.plates.length >= 12, 'expected at least 12 plates');
assert(plates.boundaries.length >= 40, 'expected at least 40 boundary segments');
assert(plates.metadata?.classification === 'interpretive-model', 'plate metadata classification missing');
assert(plates.metadata?.crs?.includes('EPSG:4326'), 'plate CRS metadata missing');
for (const plate of plates.plates) {
  inRange(plate.center.longitude, -180, 180, `${plate.id}.center.longitude`);
  inRange(plate.center.latitude, -90, 90, `${plate.id}.center.latitude`);
  if (plate.motion) inRange(plate.motion.speedMmYr, 0, 400, `${plate.id}.motion.speedMmYr`);
}
for (const boundary of plates.boundaries) {
  assert(['divergent', 'convergent', 'transform', 'uncertain'].includes(boundary.type), `${boundary.id}.type invalid`);
  assert(boundary.points.length >= 2, `${boundary.id}.points too short`);
  for (const [index, point] of boundary.points.entries()) {
    inRange(point.longitude, -180, 180, `${boundary.id}.points[${index}].longitude`);
    inRange(point.latitude, -90, 90, `${boundary.id}.points[${index}].latitude`);
  }
  for (const key of ['start', 'end']) {
    inRange(boundary[key].longitude, -180, 180, `${boundary.id}.${key}.longitude`);
    inRange(boundary[key].latitude, -90, 90, `${boundary.id}.${key}.latitude`);
  }
  inRange(boundary.speedMmYr, 0, 400, `${boundary.id}.speed`);
  assert(boundary.confidence === null, `${boundary.id}.confidence should remain unspecified`);
  inRange(boundary.sourceLengthKm, 0.1, 100000, `${boundary.id}.sourceLengthKm`);
  inRange(boundary.sourceStepCount, 1, 10000, `${boundary.id}.sourceStepCount`);
}

assert(earthquakes.events.length >= 2500, 'expected at least 2500 earthquake events');
assert(earthquakes.metadata?.classification === 'observational', 'event metadata classification missing');
for (const event of earthquakes.events) {
  inRange(event.longitude, -180, 180, `${event.id}.longitude`);
  inRange(event.latitude, -90, 90, `${event.id}.latitude`);
  inRange(event.depthKm, 0, 700, `${event.id}.depthKm`);
  inRange(event.magnitude, 1, 9, `${event.id}.magnitude`);
  assert(event.confidence === null, `${event.id}.confidence should remain unspecified`);
  inRange(event.plateBoundaryDistanceKm, 0, 20050, `${event.id}.boundaryDistance`);
  assert(!Number.isNaN(Date.parse(event.timestamp)), `${event.id}.timestamp invalid`);
  assert(Boolean(event.sourceUrl), `${event.id}.sourceUrl missing`);
}

assert(stations.metadata?.classification === 'observational', 'station metadata classification missing');
assert(stations.stations.length === 6, 'expected the six selected EarthScope stations');
assert(
  new Set(stations.stations.map((station) => station.id)).size === stations.stations.length,
  'station identifiers must be unique',
);
for (const station of stations.stations) {
  inRange(station.longitude, -180, 180, `${station.id}.longitude`);
  inRange(station.latitude, -90, 90, `${station.id}.latitude`);
  inRange(station.elevationM, -500, 9000, `${station.id}.elevationM`);
  assert(station.network === 'IU', `${station.id}.network should be IU`);
  assert(!Number.isNaN(Date.parse(station.startTime)), `${station.id}.startTime invalid`);
  if (station.endTime) {
    assert(!Number.isNaN(Date.parse(station.endTime)), `${station.id}.endTime invalid`);
  }
}

assert(boreholes.boreholes.length >= 24, 'expected at least 24 boreholes');
for (const borehole of boreholes.boreholes) {
  inRange(borehole.collar.longitude, -180, 180, `${borehole.id}.collar.longitude`);
  inRange(borehole.collar.latitude, -90, 90, `${borehole.id}.collar.latitude`);
  inRange(borehole.maxDepthKm, 1, 20, `${borehole.id}.maxDepthKm`);
  let lastTo = 0;
  for (const interval of borehole.intervals) {
    assert(Math.abs(interval.fromKm - lastTo) < 0.01, `${interval.id} interval continuity`);
    inRange(interval.toKm, interval.fromKm, borehole.maxDepthKm + 0.01, `${interval.id}.toKm`);
    lastTo = interval.toKm;
  }
  assert(Math.abs(lastTo - borehole.maxDepthKm) < 0.01, `${borehole.id} intervals do not cover depth`);
}

const expectedVolumeBytes = volume.resolution.reduce((a, b) => a * b, 1) * Float32Array.BYTES_PER_ELEMENT;
assert(volumeBin.byteLength === expectedVolumeBytes, `volume binary byte length ${volumeBin.byteLength} != ${expectedVolumeBytes}`);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('Datasets validated.');
