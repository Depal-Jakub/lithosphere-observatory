import type { BoreholeDataset, EarthquakeDataset, ObservatoryData, PlatesDataset, StationDataset, VolumeMetadata } from '../types';
import { publicAsset } from '../utils/publicAsset';

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function loadObservatoryData(): Promise<ObservatoryData> {
  const [plates, earthquakes, stations, boreholes, volume] = await Promise.all([
    fetchJson<PlatesDataset>(publicAsset('data/plates.json')),
    fetchJson<EarthquakeDataset>(publicAsset('data/earthquakes.json')),
    fetchJson<StationDataset>(publicAsset('data/stations.json')),
    fetchJson<BoreholeDataset>(publicAsset('data/boreholes.json')),
    fetchJson<VolumeMetadata>(publicAsset('data/volume-field.json')),
  ]);
  const volumePath = publicAsset(`data/${volume.binary}`);
  const volumeResponse = await fetch(volumePath);
  if (!volumeResponse.ok) throw new Error(`Failed to load ${volumePath}`);
  const volumeValues = new Float32Array(await volumeResponse.arrayBuffer());
  return { plates, earthquakes, stations, boreholes, volume, volumeValues };
}
