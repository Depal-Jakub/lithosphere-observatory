export const EARTH_RADIUS_KM = 6371;
export const DISPLAY_CRUST_DEPTH_KM = 115;
export const BOREHOLE_DISPLAY_EXAGGERATION = 14;

export type GeologicalLayerId =
  | 'surface'
  | 'upper-mantle'
  | 'transition-zone'
  | 'lower-mantle'
  | 'outer-core'
  | 'inner-core';

export interface GeologicalLayerModel {
  id: GeologicalLayerId;
  label: string;
  topDepthKm: number;
  bottomDepthKm: number;
  physicalOuterRadius: number;
  physicalInnerRadius: number;
  displayOuterRadius: number;
  displayInnerRadius: number;
  baseColor: string;
  mineralColor: string;
  thermalColor: string;
  roughness: number;
  emissiveStrength: number;
  structureScale: number;
  description: string;
}

export function physicalRadiusForDepth(depthKm: number): number {
  return Math.max(0, Math.min(1, (EARTH_RADIUS_KM - depthKm) / EARTH_RADIUS_KM));
}

function displayRadiusForBoundary(depthKm: number): number {
  if (depthKm === 70) return physicalRadiusForDepth(DISPLAY_CRUST_DEPTH_KM);
  return physicalRadiusForDepth(depthKm);
}

function defineLayer(
  layer: Omit<
    GeologicalLayerModel,
    'physicalOuterRadius' | 'physicalInnerRadius' | 'displayOuterRadius' | 'displayInnerRadius'
  >,
): GeologicalLayerModel {
  return {
    ...layer,
    physicalOuterRadius: physicalRadiusForDepth(layer.topDepthKm),
    physicalInnerRadius: physicalRadiusForDepth(layer.bottomDepthKm),
    displayOuterRadius: displayRadiusForBoundary(layer.topDepthKm),
    displayInnerRadius: displayRadiusForBoundary(layer.bottomDepthKm),
  };
}

export const GEOLOGICAL_LAYERS: readonly GeologicalLayerModel[] = [
  defineLayer({
    id: 'surface',
    label: 'Crust',
    topDepthKm: 0,
    bottomDepthKm: 70,
    baseColor: '#292824',
    mineralColor: '#777063',
    thermalColor: '#b46b34',
    roughness: 0.96,
    emissiveStrength: 0.025,
    structureScale: 24,
    description:
      'Oceanic and continental crust. Display thickness is exaggerated to 115 km while inspector values remain physical.',
  }),
  defineLayer({
    id: 'upper-mantle',
    label: 'Upper Mantle',
    topDepthKm: 70,
    bottomDepthKm: 410,
    baseColor: '#2c201b',
    mineralColor: '#72503c',
    thermalColor: '#d96028',
    roughness: 0.93,
    emissiveStrength: 0.12,
    structureScale: 13,
    description: 'Solid upper mantle with compact mineral structure and sparse warm shear zones.',
  }),
  defineLayer({
    id: 'transition-zone',
    label: 'Transition Zone',
    topDepthKm: 410,
    bottomDepthKm: 660,
    baseColor: '#452719',
    mineralColor: '#a05a29',
    thermalColor: '#f07a20',
    roughness: 0.9,
    emissiveStrength: 0.2,
    structureScale: 10,
    description: 'Mineral phase transition band bounded by the 410 km and 660 km discontinuities.',
  }),
  defineLayer({
    id: 'lower-mantle',
    label: 'Lower Mantle',
    topDepthKm: 660,
    bottomDepthKm: 2890,
    baseColor: '#402116',
    mineralColor: '#98451c',
    thermalColor: '#f56d18',
    roughness: 0.88,
    emissiveStrength: 0.42,
    structureScale: 6.5,
    description: 'Massive solid lower mantle with slow schematic thermal convection structures.',
  }),
  defineLayer({
    id: 'outer-core',
    label: 'Outer Core',
    topDepthKm: 2890,
    bottomDepthKm: 5150,
    baseColor: '#9f2606',
    mineralColor: '#eb5608',
    thermalColor: '#ff981d',
    roughness: 0.48,
    emissiveStrength: 1.02,
    structureScale: 4.2,
    description: 'Liquid iron-rich outer core. P waves traverse it; S waves are blocked.',
  }),
  defineLayer({
    id: 'inner-core',
    label: 'Inner Core',
    topDepthKm: 5150,
    bottomDepthKm: 6371,
    baseColor: '#dc4207',
    mineralColor: '#ff9d20',
    thermalColor: '#fff2bd',
    roughness: 0.62,
    emissiveStrength: 1.28,
    structureScale: 18,
    description: 'Solid inner core with a dense, slowly varying granular structure.',
  }),
] as const;

export const LAYER_BY_ID = Object.fromEntries(
  GEOLOGICAL_LAYERS.map((layer) => [layer.id, layer]),
) as Record<GeologicalLayerId, GeologicalLayerModel>;

export const CORE_MANTLE_BOUNDARY_RADIUS = physicalRadiusForDepth(2890);
export const INNER_CORE_RADIUS = physicalRadiusForDepth(5150);

export function geologicalLayerAtDepth(depthKm: number): GeologicalLayerModel {
  const clamped = Math.max(0, Math.min(EARTH_RADIUS_KM, depthKm));
  return (
    GEOLOGICAL_LAYERS.find(
      (layer) => clamped >= layer.topDepthKm && clamped <= layer.bottomDepthKm,
    ) ?? GEOLOGICAL_LAYERS[GEOLOGICAL_LAYERS.length - 1]
  );
}

export function displayRadiusForDepth(depthKm: number): number {
  const layer = geologicalLayerAtDepth(depthKm);
  if (layer.id !== 'surface') return physicalRadiusForDepth(depthKm);
  const t = Math.max(0, Math.min(1, depthKm / Math.max(1, layer.bottomDepthKm)));
  return 1 + (layer.displayInnerRadius - 1) * t;
}
