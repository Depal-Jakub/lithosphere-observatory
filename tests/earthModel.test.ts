import { describe, expect, it } from 'vitest';
import {
  CORE_MANTLE_BOUNDARY_RADIUS,
  DISPLAY_CRUST_DEPTH_KM,
  EARTH_RADIUS_KM,
  GEOLOGICAL_LAYERS,
  INNER_CORE_RADIUS,
  displayRadiusForDepth,
  geologicalLayerAtDepth,
  physicalRadiusForDepth,
} from '../src/scene/earth/layerModel';

describe('canonical Earth layer model', () => {
  it('uses physical core boundaries', () => {
    expect(EARTH_RADIUS_KM).toBe(6371);
    expect(CORE_MANTLE_BOUNDARY_RADIUS).toBeCloseTo(3481 / 6371, 3);
    expect(INNER_CORE_RADIUS).toBeCloseTo(1221 / 6371, 3);
  });

  it('keeps neighboring display shells contiguous', () => {
    for (let index = 0; index < GEOLOGICAL_LAYERS.length - 1; index += 1) {
      expect(GEOLOGICAL_LAYERS[index].displayInnerRadius).toBeCloseTo(
        GEOLOGICAL_LAYERS[index + 1].displayOuterRadius,
        8,
      );
      expect(GEOLOGICAL_LAYERS[index].displayInnerRadius).toBeLessThan(
        GEOLOGICAL_LAYERS[index].displayOuterRadius,
      );
    }
  });

  it('contains crust exaggeration only in display space', () => {
    const crust = GEOLOGICAL_LAYERS[0];
    expect(DISPLAY_CRUST_DEPTH_KM).toBeGreaterThan(crust.bottomDepthKm);
    expect(crust.physicalInnerRadius).toBeCloseTo(
      physicalRadiusForDepth(70),
      8,
    );
    expect(crust.displayInnerRadius).toBeCloseTo(
      physicalRadiusForDepth(DISPLAY_CRUST_DEPTH_KM),
      8,
    );
    expect(displayRadiusForDepth(0)).toBe(1);
    expect(geologicalLayerAtDepth(5200).id).toBe('inner-core');
  });
});
