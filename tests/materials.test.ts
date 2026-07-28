import { describe, expect, it } from 'vitest';
import {
  createGeologicalMaterial,
  createEarthSurfaceMaterial,
} from '../src/scene/earth/materials/geologicalMaterials';
import { LAYER_BY_ID } from '../src/scene/earth/layerModel';
import * as THREE from 'three';

describe('real renderer material controls', () => {
  it('maps a hidden layer to a transparent zero-opacity geological material', () => {
    const hidden = createGeologicalMaterial(LAYER_BY_ID['outer-core'], 0);
    const visible = createGeologicalMaterial(
      LAYER_BY_ID['outer-core'],
      0.9,
    );

    expect(hidden.opacity).toBe(0);
    expect(hidden.transparent).toBe(true);
    expect(hidden.depthWrite).toBe(false);
    expect(visible.opacity).toBe(0.9);
    expect(visible.depthWrite).toBe(true);
    expect(hidden.customProgramCacheKey()).not.toBe(
      visible.customProgramCacheKey(),
    );

    hidden.dispose();
    visible.dispose();
  });

  it('applies surface opacity to the real textured Earth material', () => {
    const texture = new THREE.Texture();
    const material = createEarthSurfaceMaterial(texture, 0.42);

    expect(material.map).toBe(texture);
    expect(material.bumpMap).toBe(texture);
    expect(material.opacity).toBe(0.42);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);

    material.dispose();
    texture.dispose();
  });

  it('provides a lightweight LOW material without losing layer identity', () => {
    const outerCore = createGeologicalMaterial(
      LAYER_BY_ID['outer-core'],
      0.9,
      'cap',
      'low',
    );
    const lowerMantle = createGeologicalMaterial(
      LAYER_BY_ID['lower-mantle'],
      0.9,
      'cap',
      'low',
    );

    expect(outerCore.emissiveIntensity).toBeGreaterThan(
      lowerMantle.emissiveIntensity,
    );
    expect(outerCore.color.getHex()).not.toBe(lowerMantle.color.getHex());
    expect(outerCore.customProgramCacheKey()).toContain('-low-');

    outerCore.dispose();
    lowerMantle.dispose();
  });
});
