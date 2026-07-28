export type BoundaryType = 'divergent' | 'convergent' | 'transform' | 'uncertain';
export type RenderMode = 'surface' | 'xray' | 'cutaway' | 'exploded' | 'seismic' | 'boreholes' | 'field';
export type CameraPreset =
  | 'overview'
  | 'cutaway'
  | 'exploded'
  | 'earthquake'
  | 'borehole'
  | 'transect'
  | 'observatory';
export type QualityMode = 'auto' | 'low' | 'balanced' | 'high';
export type TimelineRange = '1h' | '6h' | '24h' | '7d' | '30d' | '1y' | 'full';
export type MechanismFilter = 'all' | 'normal' | 'reverse' | 'strike-slip' | 'thrust' | 'oblique';
export type InspectorTab = 'overview' | 'signals' | 'context' | 'method';
export type ActiveTool = 'select' | 'transect' | 'probe' | 'measure';

export interface GeoPoint {
  longitude: number;
  latitude: number;
}

export interface GeoDepthPoint extends GeoPoint {
  depthKm: number;
}

export interface DatasetMetadata {
  classification: 'observational' | 'interpretive-model' | 'synthetic' | 'schematic';
  title: string;
  version: string;
  sourceUrl: string;
  citation: string;
  doi?: string;
  crs: string;
  positionalPrecision: string;
  sourceResolution: string;
  interpretiveUncertainty: string;
  processing: string[];
  accessedAt: string;
  license: string;
}

export interface Plate {
  id: string;
  name: string;
  shortName: string;
  color: string;
  center: GeoPoint;
  motion: {
    azimuthDeg: number;
    speedMmYr: number;
    vectorLonLat: {
      lon: number;
      lat: number;
    };
  } | null;
  confidence: number | null;
}

export interface PlateBoundary {
  id: string;
  boundaryId: string;
  name: string;
  type: BoundaryType;
  plateA: string;
  plateB: string;
  points: GeoPoint[];
  start: GeoPoint;
  end: GeoPoint;
  movementVector: {
    azimuthDeg: number;
    lon: number;
    lat: number;
  };
  speedMmYr: number;
  confidence: number | null;
  sourceClass: 'CCB' | 'CRB' | 'CTF' | 'OCB' | 'OSR' | 'OTF' | 'SUB' | 'UNK';
  sourceBoundaryType: string;
  sourceStepCount: number;
  sourceLengthKm: number;
  sourceObjectIds: number[];
}

export interface PlatesDataset {
  schema: string;
  generatedAt: string;
  units: Record<string, string>;
  metadata: DatasetMetadata & {
    sourceFeatureCount: number;
    publishedFeatureCount: number;
    sourceFeatureCountNote: string;
    renderResamplingKm: number;
    sourceStepLengthKm: {
      mean: number;
      min: number;
      max: number;
    };
    cacheSha256: string;
  };
  plates: Plate[];
  boundaries: PlateBoundary[];
}

export interface EarthquakeEvent {
  id: string;
  longitude: number;
  latitude: number;
  depthKm: number;
  magnitude: number;
  timestamp: string;
  mechanism: string;
  confidence: number | null;
  plateBoundaryDistanceKm: number;
  clusterId: string;
  boundaryId: string;
  plateA: string;
  plateB: string;
  magnitudeType: string;
  locationName: string;
  catalogStatus: string;
  sourceUrl: string;
  quality: {
    stationCount: number | null;
    azimuthalGapDeg: number | null;
    minimumDistanceDeg: number | null;
    rmsSeconds: number | null;
  };
}

export interface EarthquakeDataset {
  schema: string;
  generatedAt: string;
  sampleWindow: {
    start: string;
    end: string;
  };
  units: Record<string, string>;
  metadata: DatasetMetadata & {
    minimumMagnitude: number;
    sourceEventCount: number;
    boundaryAssociation: string;
    cacheSha256: string;
  };
  events: EarthquakeEvent[];
}

export interface LithologyInterval {
  id: string;
  fromKm: number;
  toKm: number;
  lithology: string;
  temperatureC: number;
  porosityPct: number;
  conductivityWmK: number;
  sample: string;
  qualityFlag: string;
}

export interface Borehole {
  id: string;
  name: string;
  region: string;
  deviated: boolean;
  collar: GeoPoint;
  maxDepthKm: number;
  path: GeoDepthPoint[];
  intervals: LithologyInterval[];
}

export interface BoreholeDataset {
  schema: string;
  seed: string;
  generatedAt: string;
  units: Record<string, string>;
  boreholes: Borehole[];
}

export interface VolumeMetadata {
  schema: string;
  seed: string;
  generatedAt: string;
  field: string;
  units: Record<string, string>;
  resolution: [number, number, number];
  bounds: {
    longitude: [number, number];
    latitude: [number, number];
    depthKm: [number, number];
  };
  binary: string;
  anomalies: Array<{
    id: string;
    longitude: number;
    latitude: number;
    depthKm: number;
    radiusKm: number;
    deltaC: number;
  }>;
  transferFunctions: Array<{
    id: string;
    label: string;
    thresholdC: number;
    color: string;
  }>;
}

export interface ObservatoryData {
  plates: PlatesDataset;
  earthquakes: EarthquakeDataset;
  stations: StationDataset;
  boreholes: BoreholeDataset;
  volume: VolumeMetadata;
  volumeValues: Float32Array;
}

export interface SeismicStation {
  id: string;
  name: string;
  longitude: number;
  latitude: number;
  network: string;
  elevationM: number;
  startTime: string;
  endTime: string | null;
}

export interface StationDataset {
  schema: string;
  generatedAt: string;
  metadata: DatasetMetadata & {
    sourceSha256: string;
  };
  stations: SeismicStation[];
}

export interface StationArrival {
  stationId: string;
  distanceKm: number;
  pSeconds: number;
  sSeconds: number;
  surfaceSeconds: number;
  arrivedP: boolean;
  arrivedS: boolean;
  arrivedSurface: boolean;
  trace: number[];
}

export interface TransectProfileSample {
  distanceKm: number;
  longitude: number;
  latitude: number;
  topographyKm: number;
  bathymetryKm: number;
  mohoKm: number;
  slabKm: number;
  temperatureC: number;
  hypocenters: number;
  boreholeIds: string[];
}

export interface TransectProfile {
  id: string;
  points: GeoPoint[];
  lengthKm: number;
  verticalExaggeration: number;
  samples: TransectProfileSample[];
}

export type SelectedObject =
  | { type: 'earthquake'; id: string }
  | { type: 'layer'; id: string }
  | { type: 'plate'; id: string }
  | { type: 'boundary'; id: string }
  | { type: 'station'; id: string }
  | { type: 'borehole'; id: string }
  | { type: 'lithology'; boreholeId: string; intervalId: string }
  | { type: 'fieldSample'; longitude: number; latitude: number; depthKm: number; value: number }
  | { type: 'transect'; id: string }
  | { type: 'measurement'; start: GeoPoint; end: GeoPoint; distanceKm: number }
  | null;

export interface LayerSetting {
  visible: boolean;
  opacity: number;
  isolated: boolean;
  xray: boolean;
}

export interface LayerDefinition {
  id: string;
  name: string;
  depthRangeKm: [number, number];
  color: string;
  description: string;
  radius: number;
}
