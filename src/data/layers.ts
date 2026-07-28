import type { LayerDefinition } from '../types';
import {
  EARTH_RADIUS_KM,
  GEOLOGICAL_LAYERS,
} from '../scene/earth/layerModel';

export { EARTH_RADIUS_KM };

export const layers: LayerDefinition[] = [
  {
    id: 'atmosphere',
    name: 'Atmosphere',
    depthRangeKm: [-80, 0],
    color: '#86DDF4',
    description: 'Subtle outer halo used for camera and station context.',
    radius: 1.058,
  },
  {
    id: 'clouds',
    name: 'Clouds',
    depthRangeKm: [-12, -2],
    color: '#DCE9EB',
    description: 'Independent NASA cloud shell with slow schematic advection.',
    radius: 1.008,
  },
  ...GEOLOGICAL_LAYERS.map((layer) => ({
    id: layer.id,
    name: layer.label,
    depthRangeKm: [layer.topDepthKm, layer.bottomDepthKm] as [number, number],
    color: layer.mineralColor,
    description: layer.description,
    radius: layer.displayOuterRadius,
  })),
];

export const modeLabels: Record<string, string> = {
  surface: 'Planet Overview',
  xray: 'Observatory',
  cutaway: 'Cutaway',
  exploded: 'Exploded Layers',
  seismic: 'Seismic',
  boreholes: 'Boreholes',
  field: 'Field Volume',
};
